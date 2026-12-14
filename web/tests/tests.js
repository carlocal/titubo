/*
 * Tubotì - test automatici (si aprono nel browser: /tests/). Dati sintetici, nessuna rete.
 */
(function () {
  "use strict";
  const R = window.TuboRules;
  const tests = [];
  const test = (name, fn) => tests.push({ name, fn });
  function eq(actual, expected, msg) {
    const a = JSON.stringify(actual), e = JSON.stringify(expected);
    if (a !== e) throw new Error((msg || "") + " atteso " + e + ", ricevuto " + a);
  }
  function ok(cond, msg) { if (!cond) throw new Error(msg || "condizione falsa"); }

  /** localStorage finto, isolato per ogni test. */
  class MemoryStorage {
    constructor() { this.m = new Map(); }
    get length() { return this.m.size; }
    key(i) { return Array.from(this.m.keys())[i]; }
    getItem(k) { return this.m.has(k) ? this.m.get(k) : null; }
    setItem(k, v) { this.m.set(k, String(v)); }
    removeItem(k) { this.m.delete(k); }
  }

  const video = (id, durationSec, extra) => Object.assign({ id, title: "Video " + id, durationSec, channelTitle: "Canale" }, extra);

  // --- Lingue --- //
  test("lingue: tutte con le stesse frasi", () => {
    const D = window.TuboI18n.DICT, base = Object.keys(D.it).sort();
    Object.keys(D).forEach((code) => {
      eq(Object.keys(D[code]).sort(), base, "lingua " + code + ":");
      Object.keys(D[code]).forEach((k) => {
        const vars = (s) => (s.match(/\{\w+\}/g) || []).sort();
        eq(vars(D[code][k]), vars(D.it[k]), "segnaposto di " + k + " in " + code + ":");
      });
    });
  });

  test("lingue: segnaposto e ripiego sull'italiano", () => {
    const I = window.TuboI18n;
    eq(I.t("tv.minutesLeft", { n: 5 }).indexOf("5") >= 0, true);
    eq(I.t("chiave.che.non.esiste"), "chiave.che.non.esiste");
  });

  // --- Regole --- //
  test("durata ISO 8601", () => {
    eq(R.parseIsoDuration("PT1H2M3S"), 3723);
    eq(R.parseIsoDuration("PT45S"), 45);
    eq(R.parseIsoDuration("P0D"), 0);
    eq(R.formatDuration(3723), "1:02:03");
    eq(R.formatDuration(754), "12:34");
  });

  test("il blocco vince anche dentro una serie approvata", () => {
    const p = { blocked: [{ id: "b" }], shortsMaxSeconds: 60 };
    eq(R.visibleVideos([video("a", 300), video("b", 300)], p).map((v) => v.id), ["a"]);
  });

  test("home TV: una serie con \"Mostra in home\" diventa un riquadro, il canale resta solo se ha altro", () => {
    const H = window.TuboCatalog.homeTiles;
    const v = [{ id: "v1" }];
    const geo = { id: "UCgeo", title: "Geo", thumb: "g", series: [{ id: "PLa", title: "A", videos: v }], extra: [] };
    const priv = { id: "UCpriv", title: "Privato", thumb: "p", series: [{ id: "PLart", title: "Art", thumb: "t", home: true, videos: v }], extra: [] };
    const mix = { id: "UCmix", title: "Misto", thumb: "m", series: [{ id: "PLh", title: "H", home: true, videos: v }, { id: "PLk", title: "K", videos: v }], extra: [] };
    eq(H([geo, priv, mix]).map((t) => t.kind + ":" + t.id), ["channel:UCgeo", "series:sr:PLart", "series:sr:PLh", "channel:UCmix"]);
    eq(H([mix])[1].series.map((s) => s.id), ["PLk"], "nel canale restano solo le altre serie");
    eq(H([priv])[0].thumb, "t", "il riquadro della serie usa la sua immagine");
    const two = { id: "UCbig", title: "Grande", thumb: "b", extra: [],
      series: [{ id: "PL1", title: "Uno", home: true, videos: v }, { id: "PL2", title: "Due", home: true, videos: v }] };
    eq(H([two]).map((t) => t.id), ["sr:PL1", "sr:PL2"], "due serie dello stesso canale = due riquadri, e niente canale");
    const themed = { id: "UCt", title: "T", thumb: "x", extra: [], series: [{ id: "PLt", title: "Com'è fatto", thumb: "cover", home: true, theme: "tech", videos: v }] };
    eq(H([themed])[0].thumb, "../common/themes/tech.svg", "logo a tema al posto della copertina");
    eq(window.TuboCatalog.themeImage("inventato"), "", "tema sconosciuto = copertina");
    window.TuboCatalog.SERIES_THEMES.forEach((t) => ok(window.TuboI18n.t("theme." + t) !== "theme." + t, "nome del tema " + t));
  });

  test("approva tutti i video: arriva tutto il canale, ma senza Shorts e senza i nascosti", async () => {
    const yt = new window.TuboYouTube.FakeYouTubeClient();
    const ch = await yt.getChannel((await yt.findChannels("animali"))[0].id);
    const all = await yt.getVideos(await yt.listPlaylistVideoIds(ch.uploads, 200));
    const hidden = all.find((v) => v.durationSec > 65);
    const b = new window.TuboCatalog.CatalogBuilder(yt, new window.TuboCatalog.LocalCache(new MemoryStorage(), "t:"), () => 1, 1000);
    const cat = await b.build({ channels: [{ id: ch.id, title: ch.title, thumb: ch.thumb, uploads: ch.uploads,
      series: [{ id: ch.uploads, title: "Tutti i video", all: true }], videos: [] }], blocked: [{ id: hidden.id }], shortsMaxSeconds: 65 });
    const got = cat.channels[0].series[0].videos.map((v) => v.id);
    const expected = all.filter((v) => v.durationSec > 65 && v.id !== hidden.id).map((v) => v.id);
    eq(got.slice().sort(), expected.slice().sort());
    ok(expected.length > 5 && all.length > expected.length, "c'erano Shorts e un nascosto da togliere");
  });

  test("nomi scelti dal genitore per canali e serie arrivano sulla TV", async () => {
    const yt = new window.TuboYouTube.FakeYouTubeClient();
    const ch = (await yt.findChannels("scienza"))[0];
    const pls = await yt.listPlaylists(ch.id);
    const b = new window.TuboCatalog.CatalogBuilder(yt, new window.TuboCatalog.LocalCache(new MemoryStorage(), "t:"), () => 1, 1000);
    const cat = await b.build({ channels: [{ id: ch.id, title: ch.title, label: "Scienza!", thumb: ch.thumb,
      series: [{ id: pls[0].id, title: pls[0].title, label: "Cucina", thumb: pls[0].thumb }], videos: [] }], blocked: [], shortsMaxSeconds: 0 });
    eq(cat.channels[0].title, "Scienza!");
    eq(cat.channels[0].series[0].title, "Cucina");
  });

  test("ricerca per serie: per link (list=) o per nome, con il canale di appartenenza", async () => {
    const yt = new window.TuboYouTube.FakeYouTubeClient();
    const byName = await yt.findPlaylists("dinosauri");
    eq(byName.length, 1);
    eq(byName[0].channelTitle, "Scienza Demo");
    const byLink = await yt.findPlaylists("https://www.youtube.com/watch?v=x&list=" + byName[0].id);
    eq(byLink.map((p) => p.id), [byName[0].id]);
    eq((await yt.findPlaylists("caricamenti")).length, 0, "i caricamenti non sono una serie");
  });

  test("condivisione: il link porta canali e serie, non orari e cronologia", async () => {
    const S = window.TuboShare;
    const p = { id: "p1", name: "Andy", avatar: "🦊",
      channels: [{ id: "UC" + "a".repeat(22), title: "Art Attack", label: "Art Attack Rai", thumb: "https://yt3.ggpht.com/x",
        uploads: "UU" + "a".repeat(22), series: [{ id: "PLAeAAHtwOTvhGcio1zW", title: "Stagione 5", home: true, theme: "art", thumb: "https://i.ytimg.com/vi/x/mq.jpg" }],
        videos: [{ id: "abcdefghijk", title: "Un video" }] }],
      blocked: [{ id: "zzzzzzzzzzz", title: "No" }], shortsMaxSeconds: 65, endCutSec: 10,
      limits: { enabled: true, dailyMinutes: 30 } };
    const url = await S.link(p, "https://carlocal.github.io/tubotv/genitore/");
    ok(url.indexOf("/genitore/#import=") > 0 && url.length < 2000, "link corto: " + url.length);
    const back = await S.decode(S.fromHash("#import=" + url.split("#import=")[1]));
    eq(back.name, "Andy");
    eq(back.channels[0].label, "Art Attack Rai");
    eq(back.channels[0].series[0].theme, "art");
    eq(back.channels[0].series[0].home, true);
    eq(back.channels[0].videos[0].id, "abcdefghijk");
    eq(back.blocked[0].id, "zzzzzzzzzzz");
    eq(back.endCutSec, 10);
    ok(!("limits" in back) && !("avatar" in back), "orari e avatar restano a casa");
  });

  test("condivisione: un link manomesso non fa entrare indirizzi o dati strani", async () => {
    const S = window.TuboShare;
    const bad = { v: 1, name: "<b>x</b>".repeat(20), channels: [
      { id: "UC" + "b".repeat(22), title: "Ok", thumb: "https://evil.example/pixel.gif", series: [{ id: "PLok123456", theme: "javascript:alert(1)", thumb: "http://i.ytimg.com/x" }, { id: "bad id!" }] },
      { id: "non-un-canale", title: "No" }] };
    const text = "j" + btoa(JSON.stringify(bad)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    const got = await S.decode(text);
    eq(got.channels.length, 1, "solo canali con ID valido");
    eq(got.channels[0].thumb, "", "immagini solo da YouTube");
    eq(got.channels[0].series.length, 1);
    eq(got.channels[0].series[0].thumb, "", "niente http");
    ok(!("theme" in got.channels[0].series[0]), "solo temi conosciuti");
    eq(got.name.length, 40, "nome accorciato");
    let err = null;
    try { await S.decode("zQUFB"); } catch (e) { err = e; }
    ok(err, "link rovinato = errore chiaro");
  });

  test("taglio finale: prima delle schede di YouTube, mai sui video corti", () => {
    eq(R.endCutAt(1269, 20), 1249);
    eq(R.endCutAt(1269, 0), null);
    eq(R.endCutAt(50, 20), null);
    eq(R.endCutAt(0, 20), null);
    eq(R.withDefaults({}).endCutSec, 20);
    eq(R.withDefaults({ endCutSec: 0 }).endCutSec, 0);
  });

  test("filtro Shorts per durata, 0 = spento", () => {
    const vids = [video("lungo", 300), video("short", 45)];
    eq(R.visibleVideos(vids, { shortsMaxSeconds: 60 }).map((v) => v.id), ["lungo"]);
    eq(R.visibleVideos(vids, { shortsMaxSeconds: 0 }).map((v) => v.id), ["lungo", "short"]);
  });

  test("video non incorporabili e dirette esclusi", () => {
    const vids = [video("a", 300, { embeddable: false }), video("live", 0, { live: true }), video("ok", 200)];
    eq(R.visibleVideos(vids, {}).map((v) => v.id), ["ok"]);
  });

  test("ricerca senza accenti e su più parole", () => {
    const vids = [video("1", 100, { title: "Perché il cielo è blu?" }), video("2", 100, { title: "Cani e gatti" })];
    eq(R.searchVideos(vids, "perche CIELO").map((v) => v.id), ["1"]);
    eq(R.searchVideos(vids, "canale").length, 2, "cerca anche nel nome del canale");
    eq(R.searchVideos(vids, "  ").length, 0);
  });

  test("limiti: spenti = sempre permesso", () => {
    eq(R.checkWatchAllowed({ enabled: false }, 99999, new Date(2026, 11, 10, 3, 0)).allowed, true);
  });

  test("limiti: fuori orario feriale, con orario di riapertura", () => {
    const L = { enabled: true, dailyMinutes: 60, weekday: { from: "16:00", to: "19:30" } };
    const r = R.checkWatchAllowed(L, 0, new Date(2026, 11, 10, 9, 0)); // giovedì
    eq([r.allowed, r.reason, r.opensAt], [false, "schedule", "16:00"]);
    eq(R.checkWatchAllowed(L, 0, new Date(2026, 11, 10, 19, 30)).allowed, false, "alle 19:30 è già chiuso");
  });

  test("limiti: minuti finiti e tempo rimasto", () => {
    const L = { enabled: true, dailyMinutes: 60, weekday: { from: "16:00", to: "19:30" } };
    const now = new Date(2026, 11, 10, 17, 0);
    eq(R.checkWatchAllowed(L, 3600, now).reason, "limit");
    eq(R.checkWatchAllowed(L, 3000, now).remainingSec, 600);
    eq(R.checkWatchAllowed(L, 0, new Date(2026, 11, 10, 19, 25)).remainingSec, 300, "limitato dalla chiusura");
  });

  test("limiti: weekend usa i suoi orari", () => {
    const L = { enabled: true, dailyMinutes: 0, weekend: { from: "09:00", to: "12:00" } };
    eq(R.checkWatchAllowed(L, 0, new Date(2026, 11, 12, 10, 0)).allowed, true); // sabato
    eq(R.checkWatchAllowed(L, 0, new Date(2026, 11, 12, 13, 0)).allowed, false);
  });

  test("orario sbagliato = errore chiaro", () => {
    let msg = "";
    try { R.minutesOf("25"); } catch (e) { msg = e.message; }
    ok(/HH:MM/.test(msg), msg);
  });

  // --- Catalogo --- //
  async function demoProfile(yt) {
    const ch = (await yt.findChannels("scienza"))[0];
    const pls = await yt.listPlaylists(ch.id);
    return { id: "p1", channels: [{ id: ch.id, title: ch.title, thumb: ch.thumb, series: [pls[0]], videos: [] }], blocked: [], shortsMaxSeconds: 65 };
  }

  test("catalogo: solo le serie approvate, senza Shorts", async () => {
    const yt = new window.TuboYouTube.FakeYouTubeClient();
    const p = await demoProfile(yt);
    const b = new window.TuboCatalog.CatalogBuilder(yt, new window.TuboCatalog.LocalCache(new MemoryStorage()), () => 1000, 60000);
    const cat = await b.build(p);
    eq(cat.channels.length, 1);
    eq(cat.channels[0].series.length, 1);
    eq(cat.videos.length, 5, "6 episodi meno 1 Short");
    ok(cat.videos.every((v) => !/#shorts/.test(v.title)));
  });

  test("catalogo: canale senza serie con video singoli approvati", async () => {
    const yt = new window.TuboYouTube.FakeYouTubeClient();
    const ch = (await yt.findChannels("senza serie"))[0];
    const full = await yt.getChannel(ch.id);
    const ids = await yt.listPlaylistVideoIds(full.uploads, 2);
    // shortsMaxSeconds 0: qui verifichiamo i video singoli, non il filtro Shorts.
    const p = { channels: [{ id: ch.id, title: ch.title, series: [], videos: ids.map((id) => ({ id })) }], shortsMaxSeconds: 0 };
    const b = new window.TuboCatalog.CatalogBuilder(yt, new window.TuboCatalog.LocalCache(new MemoryStorage()), () => 0, 60000);
    const cat = await b.build(p);
    eq(cat.channels[0].extra.map((v) => v.id), ids);
  });

  test("catalogo: canale senza nulla di approvato non compare", async () => {
    const yt = new window.TuboYouTube.FakeYouTubeClient();
    const p = await demoProfile(yt);
    p.channels[0].series = [];
    const b = new window.TuboCatalog.CatalogBuilder(yt, new window.TuboCatalog.LocalCache(new MemoryStorage()), () => 0, 60000);
    eq((await b.build(p)).channels.length, 0);
  });

  test("catalogo: la cache evita chiamate, poi scade e rilegge (episodi nuovi)", async () => {
    const yt = new window.TuboYouTube.FakeYouTubeClient();
    const p = await demoProfile(yt);
    let now = 0;
    const b = new window.TuboCatalog.CatalogBuilder(yt, new window.TuboCatalog.LocalCache(new MemoryStorage()), () => now, 60000);
    await b.build(p);
    const calls = yt.calls;
    await b.build(p);
    eq(yt.calls, calls, "seconda costruzione tutta dalla cache");
    now = 120000;
    await b.build(p);
    eq(yt.calls, calls + 1, "dopo la scadenza rilegge solo la playlist");
  });

  test("catalogo: se YouTube non risponde usa la copia vecchia", async () => {
    const yt = new window.TuboYouTube.FakeYouTubeClient();
    const p = await demoProfile(yt);
    let now = 0;
    const b = new window.TuboCatalog.CatalogBuilder(yt, new window.TuboCatalog.LocalCache(new MemoryStorage()), () => now, 60000);
    const first = await b.build(p);
    yt.listPlaylistVideoIds = async () => { throw new Error("rete assente"); };
    now = 999999;
    const second = await b.build(p);
    eq(second.videos.length, first.videos.length);
    eq(second.errors, ["rete assente"]);
  });

  // --- Feed (tappa 5) --- //
  test("feed: senza episodi nuovi non si consuma quota", async () => {
    const yt = new window.TuboYouTube.FakeYouTubeClient();
    const p = await demoProfile(yt);
    let now = 0;
    const b = new window.TuboCatalog.CatalogBuilder(yt, new window.TuboCatalog.LocalCache(new MemoryStorage()), () => now, 60000, yt);
    await b.build(p);
    eq(b.apiReads, 1, "prima lettura con l'API");
    now = 120000;
    await b.build(p);
    eq(b.apiReads, 1, "dopo la scadenza basta il feed");
  });

  test("feed: episodio nuovo = rilettura con l'API", async () => {
    const yt = new window.TuboYouTube.FakeYouTubeClient();
    const p = await demoProfile(yt);
    let now = 0;
    const b = new window.TuboCatalog.CatalogBuilder(yt, new window.TuboCatalog.LocalCache(new MemoryStorage()), () => now, 60000, yt);
    await b.build(p);
    yt.feedVideoIds = async () => ["nuovo-video-1"]; // nel feed compare un video che non conosciamo
    now = 120000;
    await b.build(p);
    eq(b.apiReads, 2);
  });

  test("feed: dal testo XML agli ID", () => {
    const xml = "<feed><entry><yt:videoId>abcDEF12345</yt:videoId></entry><entry><yt:videoId>zzz-_999999</yt:videoId></entry></feed>";
    eq(window.TuboYouTube.parseFeedIds(xml), ["abcDEF12345", "zzz-_999999"]);
  });

  // --- Archivio locale (modalità prova) --- //
  test("prova: accesso della TV approvato dal telefono, poi scollegata", async () => {
    const storage = new MemoryStorage();
    const s = new window.TuboStore.LocalStore(storage);
    let err = null;
    try { await s.loadFamilyAsTv(); } catch (e) { err = e; }
    eq(err && err.status, 404, "telefono non ancora preparato");
    const login = await s.tvStartLogin();
    ok(/^DEMO-/.test(login.userCode));
    eq(await s.tvPollLogin(), "pending");
    ok(s.demoTvWaiting());
    s.demoApproveTv();
    eq(await s.tvPollLogin(), "ok");
    ok(s.tvSignedIn());
    const fam = await s.loadFamily();
    eq(fam.config.youtubeApiKey, "demo");
    await s.tvHeartbeat("TV prova");
    const tvs = await s.listTvs();
    eq(tvs.map((t) => t.name), ["TV prova"]);
    await s.unpairTv(fam, tvs[0].id);
    err = null;
    try { await s.loadFamilyAsTv(); } catch (e) { err = e; }
    eq(err && err.status, 403, "TV scollegata");
  });

  // --- Google Drive e accesso TV con un Google finto --- //
  /** Imita quanto basta: device flow, token, Drive (cartella dell'app). */
  function fakeGoogle() {
    const files = {}; // id -> { name, body }
    let n = 0, pending = 1, issued = 0;
    const valid = new Set();
    const res = (status, body) => ({
      ok: status < 300, status, statusText: "",
      json: async () => body, text: async () => (typeof body === "string" ? body : JSON.stringify(body))
    });
    const form = (b) => Object.fromEntries(new URLSearchParams(b));
    const g = {
      files, valid, calls: [],
      fetch: async (url, opts) => {
        opts = opts || {};
        const method = opts.method || "GET";
        g.calls.push(method + " " + url);
        if (url.includes("/device/code")) return res(200, { device_code: "dc", user_code: "ABCD-EFGH", verification_url: "https://www.google.com/device", expires_in: 1800, interval: 5 });
        if (url.includes("oauth2.googleapis.com/token")) {
          const f = form(opts.body);
          if (f.grant_type.includes("device_code")) {
            if (pending-- > 0) return res(428, { error: "authorization_pending" });
          } else if (f.refresh_token !== "rt") return res(400, { error: "invalid_grant" });
          const t = "at" + (++issued);
          valid.add(t);
          return res(200, { access_token: t, refresh_token: "rt", expires_in: 3600 });
        }
        const auth = (opts.headers && opts.headers.Authorization || "").replace("Bearer ", "");
        if (!valid.has(auth)) return res(401, { error: { message: "token" } });
        const u = new URL(url);
        const id = (u.pathname.match(/files\/([^/]+)$/) || [])[1];
        if (method === "GET" && !id) {
          const q = u.searchParams.get("q") || "";
          const names = [...q.matchAll(/name = '([^']+)'/g)].map((m) => m[1]);
          const eqName = names.length ? names : null;
          const has = (q.match(/name contains '([^']+)'/) || [])[1];
          const parent = (q.match(/'([^']+)' in parents/) || [])[1];
          const wantFolder = q.includes("mimeType = 'application/vnd.google-apps.folder'");
          const list = Object.keys(files).filter((k) => {
            const f = files[k];
            return (!eqName || eqName.includes(f.name)) && (!has || f.name.includes(has)) &&
              (!parent || f.parent === parent) && (!wantFolder || f.folder);
          }).map((k) => ({ id: k, name: files[k].name, modifiedTime: "x" }));
          return res(200, { files: list });
        }
        if (method === "GET") return files[id] ? res(200, files[id].body) : res(404, { error: { message: "nf" } });
        if (method === "DELETE") { delete files[id]; return res(204, null); }
        if (method === "PATCH") {
          if (!files[id]) return res(404, { error: { message: "nf" } });
          if (!url.includes("/upload/")) { files[id].name = JSON.parse(opts.body).name; return res(200, { id }); } // rinomina
          files[id].body = opts.body;
          return res(200, { id });
        }
        const newId = "f" + (++n);
        if (!url.includes("/upload/")) {
          // Cartella "Tubotì"
          const meta = JSON.parse(opts.body);
          ok(meta.mimeType === "application/vnd.google-apps.folder");
          files[newId] = { name: meta.name, folder: true };
          return res(200, { id: newId });
        }
        // POST multipart: metadati + contenuto
        const parts = opts.body.split(/--titubo\w+/).filter((p) => p.includes("{"));
        const meta = JSON.parse(parts[0].slice(parts[0].indexOf("{")).trim());
        const body = parts[1].slice(parts[1].indexOf("\r\n\r\n") + 4).trim();
        ok(files[meta.parents[0]] && files[meta.parents[0]].folder, "sempre dentro la cartella Tubotì");
        files[newId] = { name: meta.name, body, parent: meta.parents[0] };
        return res(200, { id: newId });
      }
    };
    return g;
  }

  /** Accesso del genitore finto (il vero usa la finestra di Google). */
  function fakeParentAuth(g) {
    let token = "parent";
    g.valid.add(token);
    return {
      session: () => ({ email: "genitore@example.com" }),
      accessToken: async () => token,
      invalidate: () => {},
      signedIn: () => true
    };
  }

  function driveStores() {
    const g = fakeGoogle();
    const S = window.TuboStore;
    const pa = fakeParentAuth(g);
    const parent = new S.DriveStore("parent", pa, new S.AppDataDrive(pa, g.fetch), new MemoryStorage());
    const tvStorage = new MemoryStorage();
    const dev = new S.DeviceAuth("tv-client", "tv-secret", tvStorage, g.fetch);
    const tv = new S.DriveStore("tv", dev, new S.AppDataDrive(dev, g.fetch), tvStorage);
    return { g, parent, tv, dev };
  }

  test("Drive: accesso TV con il codice (device flow)", async () => {
    const { tv } = driveStores();
    ok(!tv.tvSignedIn());
    const login = await tv.tvStartLogin();
    eq(login.userCode, "ABCD-EFGH");
    eq(login.intervalMs, 5000);
    eq(await tv.tvPollLogin(), "pending");
    eq(await tv.tvPollLogin(), "ok");
    ok(tv.tvSignedIn());
  });

  test("Drive: famiglia creata dal telefono, letta dalla TV, chiave obbligatoria", async () => {
    const { g, parent, tv } = driveStores();
    await tv.tvStartLogin(); await tv.tvPollLogin(); await tv.tvPollLogin();
    let err = null;
    try { await tv.loadFamilyAsTv(); } catch (e) { err = e; }
    eq(err && err.status, 404, "prima il telefono deve preparare tutto");
    const fam = await parent.loadFamily();
    eq(fam.config.youtubeApiKey, "", "nuova famiglia senza chiave: va creata");
    fam.config.youtubeApiKey = "AIza-famiglia";
    await parent.saveFamily(fam);
    const seen = await tv.loadFamilyAsTv();
    eq(seen.config.youtubeApiKey, "AIza-famiglia");
    eq(Object.values(g.files).map((f) => f.name), ["Tubotì", "config.json"], "una cartella e un file, niente duplicati");
  });

  test("Drive: la cartella col vecchio nome Titubo viene ritrovata e rinominata", async () => {
    const { g, parent } = driveStores();
    g.files.old = { name: "Titubo", folder: true };
    g.files.cfg = { name: "config.json", parent: "old",
      body: JSON.stringify({ config: { profiles: [{ id: "p1", name: "Anna", avatar: "🦊", channels: [] }], youtubeApiKey: "AIza-vecchia" }, updatedAt: 5 }) };
    const fam = await parent.loadFamily();
    eq(fam.config.profiles[0].name, "Anna", "dati della vecchia cartella");
    eq(fam.config.youtubeApiKey, "AIza-vecchia");
    eq(g.files.old.name, "Tubotì", "cartella rinominata");
    eq(Object.values(g.files).filter((f) => f.folder).length, 1, "nessuna cartella nuova");
  });

  test("Drive: la cartella col vecchio nome TuboTV viene ritrovata e rinominata", async () => {
    const { g, parent } = driveStores();
    g.files.old = { name: "TuboTV", folder: true };
    g.files.cfg = { name: "config.json", parent: "old",
      body: JSON.stringify({ config: { profiles: [{ id: "p1", name: "Andy", avatar: "🦊", channels: [] }], youtubeApiKey: "AIza-tubotv" }, updatedAt: 5 }) };
    const fam = await parent.loadFamily();
    eq(fam.config.profiles[0].name, "Andy", "dati della vecchia cartella");
    eq(fam.config.youtubeApiKey, "AIza-tubotv");
    eq(g.files.old.name, "Tubotì", "cartella rinominata");
    eq(Object.values(g.files).filter((f) => f.folder).length, 1, "nessuna cartella nuova");
  });

  test("Drive: attività della TV visibile al telefono", async () => {
    const { parent, tv } = driveStores();
    await tv.tvStartLogin(); await tv.tvPollLogin(); await tv.tvPollLogin();
    const act = window.TuboStore.emptyActivity();
    act.usage["2026-12-11"] = 300;
    await tv.saveActivity(null, "p1", act);
    act.usage["2026-12-11"] = 360;
    await tv.saveActivity(null, "p1", act); // seconda volta: aggiorna, non duplica
    eq((await parent.loadActivity(null, "p1")).usage["2026-12-11"], 360);
  });

  test("Drive: TV nell'elenco del telefono, poi scollegata", async () => {
    const { parent, tv } = driveStores();
    await tv.tvStartLogin(); await tv.tvPollLogin(); await tv.tvPollLogin();
    const fam = await parent.loadFamily();
    await tv.tvHeartbeat("Samsung TV");
    const tvs = await parent.listTvs();
    eq(tvs.map((t) => t.name), ["Samsung TV"]);
    await parent.unpairTv(fam, tvs[0].id);
    eq((await parent.listTvs()).length, 0);
    let err = null;
    try { await tv.loadFamilyAsTv(); } catch (e) { err = e; }
    eq(err && err.status, 403);
  });

  test("Drive: token scaduto rinnovato da solo; accesso ritirato = 403", async () => {
    const { g, parent, tv, dev } = driveStores();
    await tv.tvStartLogin(); await tv.tvPollLogin(); await tv.tvPollLogin();
    await parent.loadFamily();
    g.valid.clear(); g.valid.add("parent"); // il token della TV non vale più
    await tv.loadFamilyAsTv();             // 401 → rinnovo con il refresh token → riprova
    ok(g.calls.some((c) => c.includes("oauth2.googleapis.com/token")), "token rinnovato");
    const s = JSON.parse(dev.storage.getItem("titubo-auth-tv"));
    s.refreshToken = "revocato"; s.expiresAt = 0;
    dev.storage.setItem("titubo-auth-tv", JSON.stringify(s));
    let err = null;
    try { await tv.loadFamilyAsTv(); } catch (e) { err = e; }
    eq(err && err.status, 403);
    ok(!tv.tvSignedIn(), "la TV torna al codice");
  });

  // --- Chiave YouTube automatica (tappa 4) --- //
  function fakeCloud(opts) {
    opts = opts || {};
    const res = (status, body) => ({ ok: status < 300, status, json: async () => body });
    const seen = [];
    return {
      seen,
      fetch: async (url, o) => {
        seen.push(((o && o.method) || "GET") + " " + url.replace(/\?.*/, ""));
        if (url.includes("cloudresourcemanager") && o && o.method === "POST") {
          if (opts.tos) return res(400, { error: { message: "Callers must accept Terms of Service" } });
          return res(200, { name: "operations/cp.1", done: false });
        }
        if (url.includes("operations/cp.1")) return res(200, { name: "operations/cp.1", done: true, response: {} });
        if (url.includes(":enable")) return res(200, { name: "operations/su.1", done: true });
        if (url.includes("apikeys") && o && o.method === "POST") return res(200, { name: "operations/k.1", done: false });
        if (url.includes("operations/k.1")) return res(200, { name: "operations/k.1", done: true, response: { name: "projects/x/locations/global/keys/k1" } });
        if (url.includes("/keyString")) return res(200, { keyString: "AIza-nuova" });
        if (url.includes("youtube/v3/channels")) return res(200, { items: [] });
        return res(404, { error: { message: "?" } });
      }
    };
  }

  test("chiave automatica: progetto, API, chiave, verifica", async () => {
    const c = fakeCloud();
    const steps = [];
    const r = await new window.TuboKeySetup.KeySetup("tok", c.fetch, { sleep: async () => {} }).run((n) => steps.push(n));
    eq(r.key, "AIza-nuova");
    ok(/^tuboti-[a-z0-9]{8}$/.test(r.projectId), r.projectId);
    eq(steps, [1, 2, 3, 4]);
    ok(c.seen.some((s) => s.includes("youtube.googleapis.com:enable")));
  });

  test("chiave automatica: termini di Google Cloud da accettare", async () => {
    const c = fakeCloud({ tos: true });
    let err = null;
    try { await new window.TuboKeySetup.KeySetup("tok", c.fetch, { sleep: async () => {} }).run(); } catch (e) { err = e; }
    eq(err && err.reason, "tos");
  });

  // --- Esecuzione --- //
  (async () => {
    const out = document.getElementById("out");
    let failed = 0;
    for (const t of tests) {
      const li = document.createElement("li");
      try {
        await t.fn();
        li.className = "ok";
        li.textContent = "✔ " + t.name;
      } catch (e) {
        failed++;
        li.className = "ko";
        li.textContent = "✘ " + t.name + " — " + e.message;
      }
      out.appendChild(li);
    }
    const s = document.getElementById("summary");
    s.textContent = failed ? `${failed} test falliti su ${tests.length}` : `Tutti i ${tests.length} test superati`;
    s.className = failed ? "ko" : "ok";
    window.TUBO_TEST_RESULT = { total: tests.length, failed };
  })();
})();
