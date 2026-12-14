/*
 * Tubotì - crea la chiave YouTube della famiglia, nel SUO account Google.
 *
 * Con un permesso temporaneo (cloud-platform), al posto del genitore:
 *   1. crea un progetto Google Cloud "Tubotì";
 *   2. attiva "YouTube Data API v3";
 *   3. crea una chiave limitata a YouTube;
 *   4. controlla che funzioni.
 * Poi il permesso va ritirato (lo fa l'app del genitore).
 * Ogni famiglia ha così la propria quota gratuita (10.000 unità al giorno).
 *
 * Per usare queste API, nel progetto Google dell'app (quello dei client OAuth) vanno attivate:
 * Cloud Resource Manager API, Service Usage API, API Keys API.
 */
(function (root) {
  "use strict";

  var CRM = "https://cloudresourcemanager.googleapis.com/v3/";
  var SU = "https://serviceusage.googleapis.com/v1/";
  var KEYS = "https://apikeys.googleapis.com/v2/";
  var YT = "https://www.googleapis.com/youtube/v3/";

  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  function SetupError(message, reason) {
    var e = new Error(message);
    e.reason = reason || "";
    return e;
  }

  /**
   * @param {string} token token OAuth con permesso cloud-platform
   * @param {function} fetchFn
   * @param {object} [opts] { sleep, pollMs, maxPolls } (per i test)
   */
  function KeySetup(token, fetchFn, opts) {
    opts = opts || {};
    this.token = token;
    this.fetch = fetchFn;
    this.sleep = opts.sleep || sleep;
    this.pollMs = opts.pollMs || 2000;
    this.maxPolls = opts.maxPolls || 60;
  }

  KeySetup.prototype._call = async function (method, url, body) {
    var res = await this.fetch(url, {
      method: method,
      headers: { "Authorization": "Bearer " + this.token, "Content-Type": "application/json" },
      body: body ? JSON.stringify(body) : undefined
    });
    var data = await res.json().catch(function () { return {}; });
    if (!res.ok) throw explain(data && data.error ? data.error : { message: String(res.status) }, res.status);
    return data;
  };

  /** Traduce gli errori di Google Cloud in un motivo che l'app sa spiegare. */
  function explain(err, status) {
    var msg = err.message || "";
    if (/terms of service|tos/i.test(msg)) return SetupError(msg, "tos");
    if (/has not been used|is disabled|SERVICE_DISABLED/i.test(msg + JSON.stringify(err.details || ""))) return SetupError(msg, "api-disabled");
    if (/quota|limit/i.test(msg) && /project/i.test(msg)) return SetupError(msg, "project-quota");
    if (status === 403) return SetupError(msg, "forbidden");
    return SetupError(msg, "");
  }

  /** Aspetta la fine di un'operazione lunga di Google Cloud. */
  KeySetup.prototype._wait = async function (base, op) {
    for (var i = 0; !op.done && i < this.maxPolls; i++) {
      await this.sleep(this.pollMs);
      op = await this._call("GET", base + op.name);
    }
    if (!op.done) throw SetupError("Google Cloud è lento a rispondere, riprova tra poco.", "timeout");
    if (op.error) throw explain(op.error, 400);
    return op.response || {};
  };

  /** Ripete `fn` qualche volta: un progetto appena creato ci mette un po' a essere pronto. */
  KeySetup.prototype._retry = async function (fn, times) {
    for (var i = 0; ; i++) {
      try { return await fn(); } catch (e) {
        if (i >= times || e.reason === "tos" || e.reason === "api-disabled") throw e;
        await this.sleep(this.pollMs * 2);
      }
    }
  };

  function newProjectId() {
    var chars = "abcdefghijklmnopqrstuvwxyz0123456789", s = "";
    for (var i = 0; i < 8; i++) s += chars[Math.floor(Math.random() * chars.length)];
    return "tuboti-" + s;
  }

  /**
   * Esegue tutti i passi. onStep(n) viene chiamata all'inizio di ogni passo (1-4).
   * @returns {Promise<{key:string, projectId:string}>}
   */
  KeySetup.prototype.run = async function (onStep) {
    var self = this, step = onStep || function () {};

    step(1);
    var projectId = newProjectId();
    var op = await this._call("POST", CRM + "projects", { projectId: projectId, displayName: "Tuboti" });
    await this._wait(CRM, op);

    step(2);
    await this._retry(async function () {
      var en = await self._call("POST", SU + "projects/" + projectId + "/services/youtube.googleapis.com:enable", {});
      if (en.name && !en.done) await self._wait(SU, en);
    }, 5);

    step(3);
    var keyResp = await this._retry(async function () {
      var k = await self._call("POST", KEYS + "projects/" + projectId + "/locations/global/keys", {
        displayName: "Tuboti YouTube",
        restrictions: { apiTargets: [{ service: "youtube.googleapis.com" }] }
      });
      return self._wait(KEYS, k);
    }, 5);
    var key = keyResp.keyString;
    if (!key && keyResp.name) key = (await this._call("GET", KEYS + keyResp.name + "/keyString")).keyString;
    if (!key) throw SetupError("Google non ha restituito la chiave.", "");

    step(4);
    await this._retry(function () { return verifyKey(key, self.fetch); }, 15);
    return { key: key, projectId: projectId };
  };

  /** Controlla una chiave con una richiesta che costa 1 unità. */
  async function verifyKey(key, fetchFn) {
    var res = await fetchFn(YT + "channels?part=id&forHandle=%40YouTube&key=" + encodeURIComponent(key));
    var data = await res.json().catch(function () { return {}; });
    if (!res.ok) throw SetupError(data && data.error ? data.error.message : String(res.status), "bad-key");
    return true;
  }

  root.TuboKeySetup = { KeySetup: KeySetup, verifyKey: verifyKey };
})(window);
