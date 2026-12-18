/*
 * Tubotì - guscio per Samsung TV: apre l'app da GitHub Pages in un riquadro a tutto schermo,
 * registra i tasti multimediali, inoltra i tasti che arrivano qui e chiude l'app su richiesta.
 */
(function () {
  "use strict";
  var APP_URL = window.TITUBO_APP_URL;
  var READY_TIMEOUT_MS = 25000;
  var frame = document.getElementById("app");
  var offline = document.getElementById("offline");
  var ready = false, timer = null;

  var MSG = {
    it: "Non riesco a collegarmi a Internet. Riprovo da solo tra poco…",
    en: "I can't reach the Internet. I'll try again shortly…"
  };
  function lang() { return (navigator.language || "it").slice(0, 2) === "it" ? "it" : "en"; }

  function load() {
    ready = false;
    offline.style.display = "none";
    frame.style.display = "block";
    frame.src = APP_URL + "tv/?shell=tizen&t=" + Date.now();
    clearTimeout(timer);
    timer = setTimeout(function () { if (!ready) showOffline(); }, READY_TIMEOUT_MS);
  }

  function showOffline() {
    frame.style.display = "none";
    document.getElementById("offline-msg").textContent = MSG[lang()];
    offline.style.display = "block";
    setTimeout(load, 15000);
  }

  function focusApp() {
    try { frame.focus(); if (frame.contentWindow) frame.contentWindow.focus(); } catch (e) { /* nulla */ }
  }

  // Tasti multimediali del telecomando (play/pausa, avanti, indietro...).
  if (window.tizen && tizen.tvinputdevice) {
    ["MediaPlayPause", "MediaPlay", "MediaPause", "MediaStop", "MediaFastForward", "MediaRewind"].forEach(function (k) {
      try { tizen.tvinputdevice.registerKey(k); } catch (e) { /* tasto non presente */ }
    });
  }

  // Messaggi dall'app: pronta, oppure "chiudi".
  window.addEventListener("message", function (e) {
    if (e.source !== frame.contentWindow || !e.data || !e.data.titubo) return;
    if (e.data.titubo === "ready") { ready = true; clearTimeout(timer); focusApp(); }
    if (e.data.titubo === "exit" && window.tizen && tizen.application) tizen.application.getCurrentApplication().exit();
  });

  // Un tasto arrivato qui invece che all'app (focus perso): lo inoltriamo e ridiamo il focus all'app.
  document.addEventListener("keydown", function (e) {
    if (!ready || !frame.contentWindow) return;
    e.preventDefault();
    frame.contentWindow.postMessage({ titubo: "key", keyCode: e.keyCode, key: e.key }, "*");
    focusApp();
  });

  /**
   * Con TizenBrew installato (e il modulo Tubotì aggiunto) lasciamo fare a lui: TizenBrew permette
   * alle altre app di aprire direttamente un suo modulo. Se non c'è, Tubotì si apre qui come sempre.
   */
  var TIZENBREW_APP = "xvvl3S1bvH.TizenBrewStandalone";
  var TIZENBREW_SERVICE = "xvvl3S1bvH.StandaloneService";
  var TIZENBREW_WS = "ws://127.0.0.1:8081";   // il servizio di TizenBrew
  var TB_GET_MODULES = 4;                       // stesso numero usato da TizenBrew
  var TB_WAIT_MS = 20000;
  var WAIT_MSG = { it: "Un attimo…", en: "Just a moment…" };

  function launchModule(mod) {
    var slash = mod.indexOf("/");
    var data = new tizen.ApplicationControlData("module", [JSON.stringify({
      moduleType: mod.slice(0, slash), moduleName: mod.slice(slash + 1), args: "from=tuboti"
    })]);
    var ctrl = new tizen.ApplicationControl("http://tizen.org/appcontrol/operation/view", null, null, null, [data]);
    tizen.application.launchAppControl(ctrl, TIZENBREW_APP,
      function () { try { tizen.application.getCurrentApplication().exit(); } catch (e) { /* nulla */ } },
      function () { load(); });
  }

  /**
   * TizenBrew trova il modulo solo se il suo servizio è acceso e ha già caricato la lista dei moduli
   * (da Internet, qualche secondo). Altrimenti, la prima volta, dà errore. Quindi: accendiamo noi il
   * servizio, aspettiamo che la lista contenga Tubotì e solo allora chiediamo di aprirlo.
   */
  function openWithTizenBrew() {
    var mod = window.TITUBO_TIZENBREW_MODULE || "";
    if (!/^(gh|npm)\//.test(mod) || !window.tizen || !tizen.application || !tizen.ApplicationControl) return false;
    try { tizen.application.getAppInfo(TIZENBREW_APP); } catch (e) { return false; } // non installato

    frame.style.display = "none";
    document.getElementById("offline-msg").textContent = WAIT_MSG[lang()];
    offline.style.display = "block";

    var done = false, serviceStarted = false, deadline = Date.now() + TB_WAIT_MS;
    function finish(ok) {
      if (done) return;
      done = true;
      if (ok) launchModule(mod);
      else { offline.style.display = "none"; load(); } // TizenBrew non risponde: Tubotì normale
    }
    function startService() {
      if (serviceStarted) return;
      serviceStarted = true;
      try {
        tizen.application.launchAppControl(
          new tizen.ApplicationControl("http://tizen.org/appcontrol/operation/service"),
          TIZENBREW_SERVICE, function () { /* acceso */ }, function () { /* ci riproviamo col collegamento */ });
      } catch (e) { /* nulla */ }
    }
    function attempt() {
      if (done) return;
      if (Date.now() > deadline) return finish(false);
      var ws;
      try { ws = new WebSocket(TIZENBREW_WS); } catch (e) { startService(); return setTimeout(attempt, 1000); }
      var answered = false;
      ws.onopen = function () { ws.send(JSON.stringify({ type: TB_GET_MODULES, payload: false })); };
      ws.onmessage = function (ev) {
        var msg;
        try { msg = JSON.parse(ev.data); } catch (e) { return; }
        if (!msg || msg.type !== TB_GET_MODULES) return;
        answered = true;
        var list = msg.payload || [], found = false;
        for (var i = 0; i < list.length; i++) if (list[i] && list[i].fullName === mod) found = true;
        try { ws.close(); } catch (e) { /* nulla */ }
        if (found) finish(true);
        else setTimeout(attempt, 700); // lista non ancora caricata
      };
      ws.onerror = function () { startService(); };
      ws.onclose = function () { if (!answered && !done) setTimeout(attempt, 1000); };
    }
    attempt();
    return true;
  }

  frame.addEventListener("load", focusApp);
  document.addEventListener("visibilitychange", function () {
    if (frame.contentWindow) frame.contentWindow.postMessage({ titubo: document.hidden ? "hidden" : "visible" }, "*");
    if (!document.hidden) focusApp();
  });

  if (!openWithTizenBrew()) load();
})();
