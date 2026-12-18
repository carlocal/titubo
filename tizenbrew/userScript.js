/*
 * Tubotì - modulo TizenBrew (Samsung TV).
 *
 * TizenBrew apre l'app TV di Tubotì ed esegue questo file in ogni pagina e in ogni riquadro (frame)
 * che si crea. Il file capisce da solo dove si trova:
 *  - nelle pagine di Tubotì: segnala che il modulo è attivo (window.TUBOTI_TIZENBREW);
 *  - nel lettore di YouTube (youtube.com/embed/...): gestisce la pubblicità e avvisa Tubotì,
 *    che copre il video con la sua schermata "Un attimo… arriva il video!".
 *
 * Pubblicità, due livelli:
 *  1. toglie le pubblicità dai dati che YouTube manda al lettore (se arriviamo in tempo);
 *  2. se una pubblicità parte comunque: la silenzia, salta alla sua fine (o la velocizza molto)
 *     e prova a premere "Salta".
 *
 * Scritto da zero per Tubotì. JavaScript prudente (ES5): le Samsung hanno browser vecchi.
 */
(function () {
  "use strict";
  var VERSION = "0.2.0";
  if (window.__tubotiTB) return; // già eseguito in questo contesto
  window.__tubotiTB = VERSION;

  var host = location.hostname;
  var isYouTube = /(^|\.)youtube(-nocookie)?\.com$/.test(host);

  if (!isYouTube) {
    // Pagina di Tubotì (o altro): basta segnalare che il modulo c'è.
    window.TUBOTI_TIZENBREW = VERSION;
    return;
  }
  if (location.pathname.indexOf("/embed/") !== 0) return; // solo il lettore dentro Tubotì

  var AD_RATE = 8;            // velocità di riserva (tanto è coperta e senza audio)
  var CHECK_MS = 300;
  var AD_KEYS = ["adPlacements", "playerAds", "adSlots", "adBreakHeartbeatParams"];
  var SKIP_SELECTORS = [
    ".ytp-ad-skip-button", ".ytp-ad-skip-button-modern", ".ytp-skip-ad-button",
    ".ytp-ad-skip-button-slot button", "button[class*='skip']"
  ];
  // stripped = tolte prima di partire; ads = partite comunque; jumps = saltate alla fine; skips = "Salta" premuto
  var stats = { stripped: 0, ads: 0, jumps: 0, skips: 0 };

  function toParent(msg) {
    msg.tubotiTB = VERSION;
    try { window.parent.postMessage(msg, "*"); } catch (e) { /* niente */ }
  }

  // --- 1. Togliere le pubblicità dai dati del lettore --- //
  function strip(o, depth) {
    if (!o || typeof o !== "object" || depth > 4) return false;
    var hit = false;
    for (var i = 0; i < AD_KEYS.length; i++) {
      if (o[AD_KEYS[i]]) { delete o[AD_KEYS[i]]; hit = true; }
    }
    if (o.playerResponse && strip(o.playerResponse, depth + 1)) hit = true;
    if (o.embedded_player_response && typeof o.embedded_player_response === "object" &&
        strip(o.embedded_player_response, depth + 1)) hit = true;
    return hit;
  }
  function counted(o) {
    try {
      if (strip(o, 0)) { stats.stripped++; toParent({ type: "stats", stats: stats }); }
    } catch (e) { /* dati inattesi: si lasciano come sono */ }
    return o;
  }
  var origParse = JSON.parse;
  JSON.parse = function () { return counted(origParse.apply(this, arguments)); };
  if (window.Response && Response.prototype.json) {
    var origJson = Response.prototype.json;
    Response.prototype.json = function () { return origJson.apply(this, arguments).then(counted); };
  }
  // Dati già presenti nella pagina quando arriviamo
  ["ytInitialPlayerResponse", "ytplayer"].forEach(function (k) {
    try { if (window[k]) counted(window[k].config ? window[k].config : window[k]); } catch (e) { /* niente */ }
  });

  // --- 2. Pubblicità che parte comunque --- //
  var inAd = false, saved = null, jumped = false, clicked = false;

  // Ogni pubblicità si conta una volta sola (il controllo gira ogni 0,3 s).
  function clickSkip(player) {
    for (var i = 0; i < SKIP_SELECTORS.length; i++) {
      var b = player.querySelector(SKIP_SELECTORS[i]);
      if (b && b.offsetParent !== null) {
        try { b.click(); } catch (e) { /* niente */ }
        if (!clicked) { clicked = true; stats.skips++; toParent({ type: "stats", stats: stats }); }
        return;
      }
    }
  }

  // Porta la pubblicità al suo ultimo istante: YouTube la considera finita e passa al video.
  function jumpToEnd(video) {
    var d = video.duration;
    if (!d || !isFinite(d) || video.currentTime >= d - 0.3) return;
    try { video.currentTime = d - 0.1; } catch (e) { return; }
    if (!jumped) { jumped = true; stats.jumps++; toParent({ type: "stats", stats: stats }); }
  }

  setInterval(function () {
    var player = document.querySelector(".html5-video-player");
    if (!player) return;
    var ad = /\bad-(showing|interrupting)\b/.test(player.className);
    var video = player.querySelector("video");
    if (ad) {
      if (!inAd) {
        inAd = true;
        jumped = false;
        clicked = false;
        stats.ads++;
        saved = video ? { muted: video.muted, rate: video.playbackRate || 1 } : null;
        toParent({ type: "ad", on: true, stats: stats });
      }
      if (video) {
        video.muted = true;
        if (video.playbackRate !== AD_RATE) { try { video.playbackRate = AD_RATE; } catch (e) { /* niente */ } }
        jumpToEnd(video);
      }
      clickSkip(player);
    } else if (inAd) {
      inAd = false;
      if (video && saved) {
        video.muted = saved.muted;
        try { video.playbackRate = saved.rate; } catch (e) { /* niente */ }
      }
      toParent({ type: "ad", on: false, stats: stats });
    }
  }, CHECK_MS);

  // Per la prova: Tubotì mostra che il modulo è arrivato fin dentro il lettore di YouTube.
  toParent({ type: "probe", where: host, stats: stats });
})();
