/*
 * Titubo - guscio per Samsung TV: apre l'app da GitHub Pages in un riquadro a tutto schermo,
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

  // Tasti del telecomando: chiediamo alla TV di passarci tutti quelli disponibili (multimediali,
  // numeri, colori, canale...), tranne quelli che la TV deve continuare a gestire da sé.
  var KEEP_FOR_TV = /^(VolumeUp|VolumeDown|VolumeMute|Exit|Source|PowerOff|Power|Menu|Home|Tools)$/;
  if (window.tizen && tizen.tvinputdevice) {
    var keys = [];
    try { keys = tizen.tvinputdevice.getSupportedKeys().map(function (k) { return k.name; }); } catch (e) {
      keys = ["MediaPlayPause", "MediaPlay", "MediaPause", "MediaStop", "MediaFastForward", "MediaRewind"];
    }
    keys.forEach(function (k) {
      if (KEEP_FOR_TV.test(k)) return;
      try { tizen.tvinputdevice.registerKey(k); } catch (e) { /* tasto non registrabile */ }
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

  frame.addEventListener("load", focusApp);
  document.addEventListener("visibilitychange", function () {
    if (frame.contentWindow) frame.contentWindow.postMessage({ titubo: document.hidden ? "hidden" : "visible" }, "*");
    if (!document.hidden) focusApp();
  });

  load();
})();
