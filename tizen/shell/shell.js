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
   * Con TizenBrew installato lasciamo fare a lui: TizenBrew permette alle altre app di aprire
   * direttamente un suo modulo ("app control" con i dati "module"). Se TizenBrew non c'è, Tubotì si
   * apre qui come sempre.
   * Nota: TizenBrew 2.0.5 ufficiale ha un bug per cui la prima apertura dopo l'accensione fallisce;
   * tools\tizenbrew-patch.js lo corregge (vedi README, Samsung con TizenBrew).
   */
  var TIZENBREW_APP = "xvvl3S1bvH.TizenBrewStandalone";

  function openWithTizenBrew() {
    var mod = window.TITUBO_TIZENBREW_MODULE || "";
    if (!/^(gh|npm)\//.test(mod) || !window.tizen || !tizen.application || !tizen.ApplicationControl) return false;
    try { tizen.application.getAppInfo(TIZENBREW_APP); } catch (e) { return false; } // non installato
    try {
      var slash = mod.indexOf("/");
      var data = new tizen.ApplicationControlData("module", [JSON.stringify({
        moduleType: mod.slice(0, slash), moduleName: mod.slice(slash + 1), args: "from=tuboti"
      })]);
      var ctrl = new tizen.ApplicationControl("http://tizen.org/appcontrol/operation/view", null, null, null, [data]);
      tizen.application.launchAppControl(ctrl, TIZENBREW_APP,
        function () { try { tizen.application.getCurrentApplication().exit(); } catch (e) { /* nulla */ } },
        function () { load(); });
      return true;
    } catch (e) { return false; }
  }

  frame.addEventListener("load", focusApp);
  document.addEventListener("visibilitychange", function () {
    if (frame.contentWindow) frame.contentWindow.postMessage({ titubo: document.hidden ? "hidden" : "visible" }, "*");
    if (!document.hidden) focusApp();
  });

  if (!openWithTizenBrew()) load();
})();
