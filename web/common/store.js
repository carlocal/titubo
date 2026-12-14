/*
 * Tubotì - archivio condiviso tra telefono (genitore) e TV.
 *
 * I dati stanno nel Google Drive della famiglia, nella cartella "Tubotì" creata dall'app.
 * Con il permesso drive.file l'app vede solo i file che ha creato lei, non il resto del Drive.
 * (La cartella nascosta "appDataFolder" non si può usare: l'accesso con codice dalla TV non la permette.)
 * Nessun server nostro: telefono e TV parlano direttamente con Google.
 *
 *   config.json          { config: {profiles, youtubeApiKey, revokedTvs}, updatedAt }   (scrive il telefono)
 *   activity-<prof>.json cronologia, minuti, progressi, preferiti                     (scrive la TV)
 *   tv-<id>.json         { id, name, lastSeen }                                       (scrive la TV)
 *
 * Accesso:
 *   - telefono: Google Identity Services (finestra "Accedi con Google"), token di un'ora;
 *   - TV: "device flow" (codice da scrivere su google.com/device), token rinnovabile.
 * Telefono e TV usano due client OAuth dello stesso progetto Google, quindi vedono la stessa cartella.
 *
 * LocalStore offre gli stessi metodi tenendo tutto nel browser (modalità prova).
 */
(function (root) {
  "use strict";

  // drive.file: l'app vede solo i file che ha creato lei (vale per tutti i client dello stesso
  // progetto Google). È anche l'unico permesso Drive ammesso per l'accesso con codice dalla TV.
  var DRIVE_SCOPE = "https://www.googleapis.com/auth/drive.file";
  var FOLDER_NAME = "Tubotì";
  var OLD_FOLDER_NAMES = ["TuboTV", "Titubo"]; // nomi precedenti dell'app
  var FOLDER_MIME = "application/vnd.google-apps.folder";
  var CLOUD_SCOPE = "https://www.googleapis.com/auth/cloud-platform";
  var TOKEN_MARGIN_MS = 60 * 1000;
  var DRIVE = "https://www.googleapis.com/drive/v3/files";
  var DRIVE_UPLOAD = "https://www.googleapis.com/upload/drive/v3/files";
  var GIS_SRC = "https://accounts.google.com/gsi/client";

  function T(key, vars) { return root.TuboI18n ? root.TuboI18n.t(key, vars) : key; }

  function httpError(message, status, reason) {
    var e = new Error(message);
    e.status = status;
    if (reason) e.reason = reason;
    return e;
  }

  // --- Dati iniziali --- //
  function newProfile(name, avatar) {
    return {
      id: "p" + Date.now().toString(36) + Math.floor(Math.random() * 1000),
      name: name, avatar: avatar,
      channels: [], blocked: [],
      limits: JSON.parse(JSON.stringify(root.TuboRules.DEFAULT_LIMITS)),
      shortsMaxSeconds: root.TuboRules.DEFAULT_SHORTS_MAX_SECONDS
    };
  }

  function emptyFamily() {
    return { config: { version: 2, youtubeApiKey: "", revokedTvs: [], profiles: [newProfile(T("p.defaultChild"), "🦊")] }, updatedAt: 0 };
  }

  function emptyActivity() {
    return { history: [], usage: {}, progress: {}, favorites: [] };
  }

  function randomId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  /** Completa una famiglia letta da Drive (o da una versione vecchia). */
  function normalizeFamily(data) {
    var fam = data && data.config ? data : emptyFamily();
    var c = fam.config;
    if (!c.profiles || !c.profiles.length) c.profiles = emptyFamily().config.profiles;
    if (typeof c.youtubeApiKey !== "string") c.youtubeApiKey = "";
    if (!Array.isArray(c.revokedTvs)) c.revokedTvs = [];
    fam.updatedAt = fam.updatedAt || 0;
    return fam;
  }

  function formBody(obj) {
    return Object.keys(obj).map(function (k) { return encodeURIComponent(k) + "=" + encodeURIComponent(obj[k]); }).join("&");
  }

  // --- Accesso dal telefono: Google Identity Services --- //
  var gisPromise = null;
  function loadGis() {
    if (root.google && root.google.accounts && root.google.accounts.oauth2) return Promise.resolve();
    if (!gisPromise) {
      gisPromise = new Promise(function (resolve, reject) {
        var s = document.createElement("script");
        s.src = GIS_SRC;
        s.async = true;
        s.onload = function () { resolve(); };
        s.onerror = function () { gisPromise = null; reject(new Error(T("s.gisError"))); };
        document.head.appendChild(s);
      });
    }
    return gisPromise;
  }

  /**
   * Token d'accesso del genitore (dura un'ora; poi si tocca di nuovo "Accedi").
   * @param {string} clientId client OAuth "Applicazione web"
   * @param {Storage} storage
   * @param {function} fetchFn
   */
  function WebAuth(clientId, storage, fetchFn) {
    this.clientId = clientId;
    this.storage = storage;
    this.fetch = fetchFn;
    this.key = "titubo-auth-parent";
  }

  WebAuth.prototype.session = function () {
    var raw = this.storage.getItem(this.key);
    return raw ? JSON.parse(raw) : null;
  };

  /** Chiede un token per `scope`. Va chiamata dopo un tocco dell'utente (apre una finestra Google). */
  WebAuth.prototype._token = async function (scope, prompt, hint) {
    await loadGis();
    var self = this;
    return new Promise(function (resolve, reject) {
      var client = root.google.accounts.oauth2.initTokenClient({
        client_id: self.clientId,
        scope: scope,
        prompt: prompt,
        login_hint: hint || undefined,
        callback: function (r) {
          if (r.error) reject(httpError(T("s.loginFailed", { msg: r.error_description || r.error }), 401));
          else resolve(r);
        },
        error_callback: function (e) { reject(httpError(T("s.loginFailed", { msg: e.message || e.type }), 401)); }
      });
      client.requestAccessToken();
    });
  };

  WebAuth.prototype.signIn = async function () {
    var old = this.session();
    var r = await this._token("openid email " + DRIVE_SCOPE, old ? "" : "select_account", old ? old.email : "");
    if (!root.google.accounts.oauth2.hasGrantedAllScopes(r, DRIVE_SCOPE)) throw httpError(T("s.needDrive"), 401);
    var who = await (await this.fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
      headers: { "Authorization": "Bearer " + r.access_token }
    })).json();
    var s = { accessToken: r.access_token, expiresAt: Date.now() + Number(r.expires_in) * 1000, email: who.email || "" };
    this.storage.setItem(this.key, JSON.stringify(s));
    return s;
  };

  WebAuth.prototype.accessToken = async function () {
    var s = this.session();
    if (!s || Date.now() > s.expiresAt - TOKEN_MARGIN_MS) throw httpError(T("s.sessionExpired"), 401);
    return s.accessToken;
  };

  WebAuth.prototype.invalidate = function () {
    var s = this.session();
    if (s) { s.expiresAt = 0; this.storage.setItem(this.key, JSON.stringify(s)); }
  };

  /** Token temporaneo con un permesso in più (es. creare la chiave YouTube). Non viene salvato. */
  WebAuth.prototype.extraToken = async function (scope) {
    var s = this.session();
    var r = await this._token(scope, "consent", s ? s.email : "");
    if (!root.google.accounts.oauth2.hasGrantedAllScopes(r, scope)) throw httpError(T("s.needCloud"), 401);
    return r.access_token;
  };

  /**
   * Esce solo da questo telefono. Non "restituiamo" il permesso a Google: per Google vorrebbe dire
   * togliere a Tubotì l'accesso a tutto l'account, e anche la TV dovrebbe ricollegarsi.
   * Chi vuole lo toglie da myaccount.google.com → Sicurezza → App di terze parti.
   */
  WebAuth.prototype.signOut = function () {
    this.storage.removeItem(this.key);
  };

  // --- Accesso dalla TV: device flow --- //
  /**
   * La TV mostra un codice; il genitore lo scrive su google.com/device con il suo account.
   * @param {string} clientId client OAuth "TV e dispositivi con input limitato"
   * @param {string} clientSecret segreto di quel client (per questo tipo di client non è un vero segreto)
   */
  function DeviceAuth(clientId, clientSecret, storage, fetchFn) {
    this.clientId = clientId;
    this.clientSecret = clientSecret;
    this.storage = storage;
    this.fetch = fetchFn;
    this.key = "titubo-auth-tv";
    this.pending = null;
  }

  DeviceAuth.prototype._post = async function (url, params) {
    var res = await this.fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: formBody(params)
    });
    var data = await res.json().catch(function () { return {}; });
    return { ok: res.ok, status: res.status, data: data };
  };

  DeviceAuth.prototype.session = function () {
    var raw = this.storage.getItem(this.key);
    return raw ? JSON.parse(raw) : null;
  };

  DeviceAuth.prototype.signedIn = function () { return !!this.session(); };

  /** Chiede a Google un codice da mostrare sullo schermo. */
  DeviceAuth.prototype.start = async function () {
    var r = await this._post("https://oauth2.googleapis.com/device/code", { client_id: this.clientId, scope: DRIVE_SCOPE });
    if (!r.ok) throw httpError(T("s.deviceError", { msg: r.data.error_description || r.data.error || r.status }), r.status);
    this.pending = { deviceCode: r.data.device_code, expiresAt: Date.now() + r.data.expires_in * 1000 };
    return {
      userCode: r.data.user_code,
      url: r.data.verification_url || r.data.verification_uri || "https://www.google.com/device",
      intervalMs: Math.max(5, r.data.interval || 5) * 1000,
      expiresAt: this.pending.expiresAt
    };
  };

  /** "ok" | "pending" | "slow" | "denied" | "expired" */
  DeviceAuth.prototype.poll = async function () {
    if (!this.pending || Date.now() > this.pending.expiresAt) return "expired";
    var r = await this._post("https://oauth2.googleapis.com/token", {
      client_id: this.clientId, client_secret: this.clientSecret, device_code: this.pending.deviceCode,
      grant_type: "urn:ietf:params:oauth:grant-type:device_code"
    });
    if (r.ok && r.data.access_token) {
      this._save(r.data.access_token, r.data.refresh_token, r.data.expires_in);
      this.pending = null;
      return "ok";
    }
    var e = r.data.error;
    if (e === "authorization_pending") return "pending";
    if (e === "slow_down") return "slow";
    if (e === "access_denied") return "denied";
    if (e === "expired_token") return "expired";
    throw httpError(T("s.deviceError", { msg: r.data.error_description || e || r.status }), r.status);
  };

  DeviceAuth.prototype._save = function (accessToken, refreshToken, expiresIn) {
    var old = this.session() || {};
    var s = { accessToken: accessToken, refreshToken: refreshToken || old.refreshToken,
      expiresAt: Date.now() + Number(expiresIn) * 1000 };
    this.storage.setItem(this.key, JSON.stringify(s));
  };

  DeviceAuth.prototype.accessToken = async function () {
    var s = this.session();
    if (!s) throw httpError(T("s.sessionExpired"), 401);
    if (Date.now() < s.expiresAt - TOKEN_MARGIN_MS) return s.accessToken;
    var r = await this._post("https://oauth2.googleapis.com/token", {
      client_id: this.clientId, client_secret: this.clientSecret, refresh_token: s.refreshToken, grant_type: "refresh_token"
    });
    if (!r.ok) {
      // invalid_grant = accesso ritirato dall'account Google: la TV deve ricollegarsi.
      if (r.data.error === "invalid_grant") { this.signOut(); throw httpError(T("s.sessionExpired"), 403, "revoked"); }
      throw httpError(T("s.deviceError", { msg: r.data.error_description || r.data.error || r.status }), r.status);
    }
    this._save(r.data.access_token, r.data.refresh_token, r.data.expires_in);
    return r.data.access_token;
  };

  DeviceAuth.prototype.invalidate = function () {
    var s = this.session();
    if (s) { s.expiresAt = 0; this.storage.setItem(this.key, JSON.stringify(s)); }
  };

  DeviceAuth.prototype.signOut = function () { this.storage.removeItem(this.key); this.pending = null; };

  // --- Google Drive, cartella dell'app --- //
  /**
   * File JSON nella cartella nascosta dell'app.
   * @param {WebAuth|DeviceAuth} auth
   * @param {function} fetchFn
   */
  function AppDataDrive(auth, fetchFn) {
    this.auth = auth;
    this.fetch = fetchFn;
    this.ids = {}; // nome -> id del file, per non cercarlo ogni volta
  }

  AppDataDrive.prototype._req = async function (method, url, body, contentType, retried) {
    var token = await this.auth.accessToken();
    var headers = { "Authorization": "Bearer " + token };
    if (contentType) headers["Content-Type"] = contentType;
    var res = await this.fetch(url, { method: method, headers: headers, body: body });
    if (res.status === 401 && !retried) {
      this.auth.invalidate();
      return this._req(method, url, body, contentType, true);
    }
    if (res.status === 204) return null;
    var text = await res.text();
    var data = null;
    try { data = text ? JSON.parse(text) : null; } catch (e) { data = text; }
    if (!res.ok) {
      var msg = data && data.error ? data.error.message : res.status;
      var reason = data && data.error && data.error.errors && data.error.errors[0] ? data.error.errors[0].reason : "";
      throw httpError("Google Drive: " + msg, res.status, reason);
    }
    return data;
  };

  function quote(s) { return "'" + String(s).replace(/\\/g, "\\\\").replace(/'/g, "\\'") + "'"; }

  /**
   * La cartella "Tubotì" nel Drive (creata dall'app; con drive.file l'app vede solo ciò che ha creato).
   * @param {boolean} create crearla se manca
   * @returns {Promise<string|null>} id della cartella
   */
  AppDataDrive.prototype._folder = async function (create) {
    if (this.folderId) return this.folderId;
    // Cerca anche le cartelle coi vecchi nomi dell'app ("TuboTV", "Titubo"): le famiglie già configurate non perdono nulla.
    var names = [FOLDER_NAME].concat(OLD_FOLDER_NAMES).map(function (n) { return "name = " + quote(n); }).join(" or ");
    var data = await this._req("GET", DRIVE + "?pageSize=10&orderBy=createdTime&fields=files(id,name)&q=" + encodeURIComponent(
      "mimeType = '" + FOLDER_MIME + "' and (" + names + ") and trashed = false"));
    var list = (data && data.files) || [];
    var f = list.filter(function (x) { return x.name === FOLDER_NAME; })[0] || list[0];
    if (f) {
      this.folderId = f.id;
      if (f.name !== FOLDER_NAME) {
        // Rinomina la vecchia cartella; se non riesce si continua a usarla così com'è.
        try { await this._req("PATCH", DRIVE + "/" + f.id + "?fields=id", JSON.stringify({ name: FOLDER_NAME }), "application/json"); }
        catch (e) { /* nulla */ }
      }
      return f.id;
    }
    if (!create) return null;
    var made = await this._req("POST", DRIVE + "?fields=id",
      JSON.stringify({ name: FOLDER_NAME, mimeType: FOLDER_MIME }), "application/json");
    this.folderId = made.id;
    return made.id;
  };

  /** Elenco dei file della cartella il cui nome inizia con `prefix` (tutti se vuoto). */
  AppDataDrive.prototype.list = async function (prefix) {
    var folder = await this._folder(false);
    if (!folder) return [];
    var q = quote(folder) + " in parents and trashed = false" + (prefix ? " and name contains " + quote(prefix) : "");
    var data = await this._req("GET", DRIVE + "?pageSize=100&fields=files(id,name,modifiedTime)&q=" + encodeURIComponent(q));
    var self = this, files = (data && data.files) || [];
    files.forEach(function (f) { self.ids[f.name] = f.id; });
    return files.filter(function (f) { return !prefix || f.name.indexOf(prefix) === 0; });
  };

  AppDataDrive.prototype._id = async function (name) {
    if (this.ids[name]) return this.ids[name];
    var folder = await this._folder(false);
    if (!folder) return null;
    var data = await this._req("GET", DRIVE + "?fields=files(id,name)&q=" + encodeURIComponent(
      quote(folder) + " in parents and name = " + quote(name) + " and trashed = false"));
    var f = data && data.files && data.files[0];
    if (f) this.ids[name] = f.id;
    return f ? f.id : null;
  };

  /** Legge un file JSON; null se non esiste. */
  AppDataDrive.prototype.read = async function (name) {
    var id = await this._id(name);
    if (!id) return null;
    try {
      return await this._req("GET", DRIVE + "/" + id + "?alt=media");
    } catch (e) {
      if (e.status === 404) { delete this.ids[name]; return null; }
      throw e;
    }
  };

  /** Scrive (crea o sostituisce) un file JSON. */
  AppDataDrive.prototype.write = async function (name, obj) {
    var json = JSON.stringify(obj);
    var id = await this._id(name);
    if (id) {
      try {
        await this._req("PATCH", DRIVE_UPLOAD + "/" + id + "?uploadType=media", json, "application/json");
        return;
      } catch (e) {
        if (e.status !== 404) throw e;
        delete this.ids[name]; // cancellato nel frattempo: lo ricreo
      }
    }
    var folder = await this._folder(true);
    var boundary = "titubo" + randomId();
    var body = "--" + boundary + "\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n" +
      JSON.stringify({ name: name, parents: [folder] }) + "\r\n--" + boundary +
      "\r\nContent-Type: application/json\r\n\r\n" + json + "\r\n--" + boundary + "--";
    var created = await this._req("POST", DRIVE_UPLOAD + "?uploadType=multipart&fields=id", body, "multipart/related; boundary=" + boundary);
    this.ids[name] = created.id;
  };

  AppDataDrive.prototype.remove = async function (name) {
    var id = await this._id(name);
    if (!id) return;
    delete this.ids[name];
    try { await this._req("DELETE", DRIVE + "/" + id); } catch (e) { if (e.status !== 404) throw e; }
  };

  // --- Archivio su Drive --- //
  /**
   * @param {"parent"|"tv"} who
   * @param {WebAuth|DeviceAuth} auth
   * @param {AppDataDrive} drive
   * @param {Storage} storage
   */
  function DriveStore(who, auth, drive, storage) {
    this.who = who;
    this.auth = auth;
    this.drive = drive;
    this.storage = storage;
    this.isDemo = false;
  }

  // Genitore
  DriveStore.prototype.getUser = function () {
    var s = this.auth.session();
    return s ? { email: s.email || "" } : null;
  };
  DriveStore.prototype.signIn = function () { return this.auth.signIn(); };
  DriveStore.prototype.signOut = function () { this.auth.signOut(); };
  DriveStore.prototype.cloudToken = function () { return this.auth.extraToken(CLOUD_SCOPE); };

  /** Genitore: legge (o crea) la configurazione della famiglia. */
  DriveStore.prototype.loadFamily = async function () {
    var data = await this.drive.read("config.json");
    if (data) return normalizeFamily(data);
    var fam = emptyFamily();
    await this.saveFamily(fam);
    return fam;
  };

  DriveStore.prototype.saveFamily = async function (fam) {
    fam.updatedAt = Date.now();
    await this.drive.write("config.json", { config: fam.config, updatedAt: fam.updatedAt });
  };

  DriveStore.prototype.loadActivity = async function (familyId, profileId) {
    return (await this.drive.read("activity-" + profileId + ".json")) || emptyActivity();
  };

  DriveStore.prototype.saveActivity = async function (familyId, profileId, act) {
    await this.drive.write("activity-" + profileId + ".json", act);
  };

  /** Genitore: le TV che si sono collegate. */
  DriveStore.prototype.listTvs = async function () {
    var files = await this.drive.list("tv-");
    var out = [];
    for (var i = 0; i < files.length; i++) {
      var tv = await this.drive.read(files[i].name);
      if (tv && tv.id) out.push(tv);
    }
    return out;
  };

  /** Genitore: scollega una TV (al prossimo controllo chiederà di nuovo l'accesso). */
  DriveStore.prototype.unpairTv = async function (fam, tvId) {
    if (fam.config.revokedTvs.indexOf(tvId) < 0) fam.config.revokedTvs.push(tvId);
    await this.saveFamily(fam);
    await this.drive.remove("tv-" + tvId + ".json");
  };

  // TV
  DriveStore.prototype.tvId = function () {
    var id = this.storage.getItem("titubo-tv-id");
    if (!id) { id = randomId(); this.storage.setItem("titubo-tv-id", id); }
    return id;
  };
  DriveStore.prototype.tvSignedIn = function () { return this.auth.signedIn(); };
  DriveStore.prototype.tvStartLogin = function () { return this.auth.start(); };
  DriveStore.prototype.tvPollLogin = function () { return this.auth.poll(); };
  DriveStore.prototype.tvForget = function () {
    this.auth.signOut();
    this.storage.removeItem("titubo-tv-id"); // una TV scollegata riparte con un'identità nuova
  };

  /** TV: annuncia la propria presenza (il genitore la vede nella scheda TV). */
  DriveStore.prototype.tvHeartbeat = async function (name) {
    var id = this.tvId();
    await this.drive.write("tv-" + id + ".json", { id: id, name: name, lastSeen: Date.now() });
  };

  /**
   * TV: legge la configurazione.
   * Errore 403 = TV scollegata (va rifatto l'accesso); 404 = il telefono non ha ancora preparato nulla.
   */
  DriveStore.prototype.loadFamilyAsTv = async function () {
    var data = await this.drive.read("config.json");
    if (!data) throw httpError(T("s.notReady"), 404);
    var fam = normalizeFamily(data);
    if (fam.config.revokedTvs.indexOf(this.tvId()) >= 0) throw httpError(T("s.unpaired"), 403, "unpaired");
    return fam;
  };

  // --- Archivio locale (modalità prova) --- //
  /**
   * Tutto nel localStorage: telefono e TV devono essere due schede dello stesso browser.
   * L'accesso della TV viene "approvato" dal pulsante nella scheda TV del telefono.
   */
  function LocalStore(storage) {
    this.storage = storage;
    this.isDemo = true;
  }
  LocalStore.prototype._read = function (k, fallback) {
    var raw = this.storage.getItem("titubo-demo:" + k);
    return raw ? JSON.parse(raw) : fallback;
  };
  LocalStore.prototype._write = function (k, v) { this.storage.setItem("titubo-demo:" + k, JSON.stringify(v)); };
  LocalStore.prototype._del = function (k) { this.storage.removeItem("titubo-demo:" + k); };

  LocalStore.prototype.getUser = function () { return { email: T("p.demo") }; };
  LocalStore.prototype.signIn = async function () { return this.getUser(); };
  LocalStore.prototype.signOut = function () {};
  LocalStore.prototype.cloudToken = async function () { return "demo-token"; };

  LocalStore.prototype.loadFamily = async function () {
    var fam = this._read("family", null);
    if (!fam) { fam = emptyFamily(); fam.config.youtubeApiKey = "demo"; this._write("family", fam); }
    return normalizeFamily(fam);
  };
  LocalStore.prototype.saveFamily = async function (fam) { fam.updatedAt = Date.now(); this._write("family", fam); };
  LocalStore.prototype.loadActivity = async function (fid, pid) { return this._read("activity:" + pid, emptyActivity()); };
  LocalStore.prototype.saveActivity = async function (fid, pid, act) { this._write("activity:" + pid, act); };

  LocalStore.prototype.listTvs = async function () {
    var tvs = this._read("tvs", {});
    return Object.keys(tvs).map(function (k) { return tvs[k]; });
  };
  LocalStore.prototype.unpairTv = async function (fam, tvId) {
    if (fam.config.revokedTvs.indexOf(tvId) < 0) fam.config.revokedTvs.push(tvId);
    await this.saveFamily(fam);
    var tvs = this._read("tvs", {});
    delete tvs[tvId];
    this._write("tvs", tvs);
  };
  /** Solo in prova: il telefono approva la TV in attesa (al posto di google.com/device). */
  LocalStore.prototype.demoApproveTv = function () { this._write("tv-approved", true); };
  LocalStore.prototype.demoTvWaiting = function () { return !!this._read("tv-waiting", false); };

  LocalStore.prototype.tvId = function () {
    var id = this.storage.getItem("titubo-demo:tv-id");
    if (!id) { id = "tv-" + randomId(); this.storage.setItem("titubo-demo:tv-id", id); }
    return id;
  };
  LocalStore.prototype.tvSignedIn = function () { return !!this._read("tv-signed-in", false); };
  LocalStore.prototype.tvStartLogin = async function () {
    this._write("tv-waiting", true);
    this._del("tv-approved");
    return { userCode: "DEMO-" + String(1000 + Math.floor(Math.random() * 9000)), url: "google.com/device",
      intervalMs: 2000, expiresAt: Date.now() + 30 * 60 * 1000 };
  };
  LocalStore.prototype.tvPollLogin = async function () {
    if (!this._read("tv-approved", false)) return "pending";
    this._write("tv-signed-in", true);
    this._del("tv-waiting");
    this._del("tv-approved");
    return "ok";
  };
  LocalStore.prototype.tvForget = function () {
    this._del("tv-signed-in");
    this.storage.removeItem("titubo-demo:tv-id");
  };
  LocalStore.prototype.tvHeartbeat = async function (name) {
    var tvs = this._read("tvs", {}), id = this.tvId();
    tvs[id] = { id: id, name: name, lastSeen: Date.now() };
    this._write("tvs", tvs);
  };
  LocalStore.prototype.loadFamilyAsTv = async function () {
    var fam = this._read("family", null);
    if (!fam) throw httpError(T("s.notReady"), 404);
    fam = normalizeFamily(fam);
    if (fam.config.revokedTvs.indexOf(this.tvId()) >= 0) throw httpError(T("s.unpaired"), 403, "unpaired");
    return fam;
  };

  root.TuboStore = {
    WebAuth: WebAuth,
    DeviceAuth: DeviceAuth,
    AppDataDrive: AppDataDrive,
    DriveStore: DriveStore,
    LocalStore: LocalStore,
    newProfile: newProfile,
    emptyActivity: emptyActivity,
    emptyFamily: emptyFamily,
    normalizeFamily: normalizeFamily,
    /**
     * Sceglie l'archivio in base alla configurazione (senza client Google = modalità prova).
     * @param {object} config TUBO_CONFIG
     * @param {"parent"|"tv"} who
     */
    create: function (config, who, storage, fetchFn) {
      var g = config.google || {};
      if (who === "tv") {
        if (!g.tvClientId) return new LocalStore(storage);
        var dev = new DeviceAuth(g.tvClientId, g.tvClientSecret || "", storage, fetchFn);
        return new DriveStore("tv", dev, new AppDataDrive(dev, fetchFn), storage);
      }
      if (!g.webClientId) return new LocalStore(storage);
      var web = new WebAuth(g.webClientId, storage, fetchFn);
      return new DriveStore("parent", web, new AppDataDrive(web, fetchFn), storage);
    }
  };
})(window);
