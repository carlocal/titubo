/*
 * Tubotì - regole pure (nessuna rete, nessun DOM): cosa si vede, ricerca, limiti di tempo.
 * Scritto in ES2017 senza `?.`, `??` e spread di oggetti: i televisori Samsung 2018-2019
 * hanno un Chromium vecchio (56-63) che non li capisce.
 */
(function (root) {
  "use strict";

  // --- Costanti --- //
  var DEFAULT_SHORTS_MAX_SECONDS = 65; // gli Shorts durano fino a 60 s (alcuni 3 min): stima prudente
  // Le schede finali di YouTube (altri video da guardare) durano al massimo 20 s: la TV si ferma prima.
  var DEFAULT_END_CUT_SECONDS = 20;
  var END_CUT_CHOICES = [0, 10, 20];
  var DEFAULT_LIMITS = {
    enabled: false,
    dailyMinutes: 60,
    weekday: { from: "16:00", to: "19:30" },
    weekend: { from: "09:00", to: "20:00" }
  };

  // --- Utilità --- //
  function pad2(n) {
    return n < 10 ? "0" + n : String(n);
  }

  /** Chiave del giorno locale, es. "2026-12-10". */
  function dayKey(date) {
    return date.getFullYear() + "-" + pad2(date.getMonth() + 1) + "-" + pad2(date.getDate());
  }

  /** "16:30" -> 990 minuti dalla mezzanotte. Lancia un errore se il formato è sbagliato. */
  function minutesOf(hhmm) {
    var m = /^(\d{1,2}):(\d{2})$/.exec(String(hhmm || ""));
    if (!m) throw new Error("Orario non valido, atteso HH:MM, ricevuto " + JSON.stringify(hhmm));
    return Number(m[1]) * 60 + Number(m[2]);
  }

  /** Minuscolo e senza accenti, per una ricerca tollerante. */
  function normalize(text) {
    var s = String(text || "").toLowerCase();
    if (s.normalize) s = s.normalize("NFD").replace(/[̀-ͯ]/g, "");
    return s;
  }

  /** Durata ISO 8601 di YouTube ("PT1H2M3S") in secondi. */
  function parseIsoDuration(iso) {
    var m = /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/.exec(String(iso || ""));
    if (!m) return 0;
    return (Number(m[1] || 0) * 86400) + (Number(m[2] || 0) * 3600) +
      (Number(m[3] || 0) * 60) + Number(m[4] || 0);
  }

  /** 754 -> "12:34", 3723 -> "1:02:03". */
  function formatDuration(sec) {
    sec = Math.max(0, Math.round(sec || 0));
    var h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
    return h > 0 ? h + ":" + pad2(m) + ":" + pad2(s) : m + ":" + pad2(s);
  }

  // --- Profili --- //
  /** Completa un profilo con i valori di default, senza modificare l'originale. */
  function withDefaults(profile) {
    var p = Object.assign({ channels: [], blocked: [], shortsMaxSeconds: DEFAULT_SHORTS_MAX_SECONDS,
      endCutSec: DEFAULT_END_CUT_SECONDS }, profile);
    p.limits = Object.assign({}, DEFAULT_LIMITS, p.limits || {});
    p.limits.weekday = Object.assign({}, DEFAULT_LIMITS.weekday, p.limits.weekday || {});
    p.limits.weekend = Object.assign({}, DEFAULT_LIMITS.weekend, p.limits.weekend || {});
    return p;
  }

  function blockedSet(profile) {
    var set = {};
    (profile.blocked || []).forEach(function (b) { set[b.id] = true; });
    return set;
  }

  function isShort(video, maxSeconds) {
    return video.durationSec > 0 && video.durationSec <= maxSeconds;
  }

  /**
   * Filtra i video che il bambino può vedere. Il blocco vince sempre, anche dentro
   * una serie approvata. Toglie anche Shorts (per durata) e video non incorporabili.
   */
  function visibleVideos(videos, profile) {
    var p = withDefaults(profile);
    var blocked = blockedSet(p);
    return videos.filter(function (v) {
      if (blocked[v.id]) return false;
      if (v.embeddable === false) return false;
      if (v.durationSec === 0 && v.live) return false;
      return !isShort(v, p.shortsMaxSeconds);
    });
  }

  /** Ricerca solo tra i video già approvati: ogni parola deve comparire nel titolo o nel canale. */
  function searchVideos(videos, query) {
    var words = normalize(query).split(/\s+/).filter(Boolean);
    if (!words.length) return [];
    return videos.filter(function (v) {
      var hay = normalize(v.title + " " + (v.channelTitle || ""));
      return words.every(function (w) { return hay.indexOf(w) >= 0; });
    });
  }

  // --- Limiti di tempo --- //
  /**
   * Dice se adesso si può guardare la TV.
   * @param {object} limits limiti del profilo (vedi DEFAULT_LIMITS)
   * @param {number} usedSec secondi già guardati oggi
   * @param {Date} now
   * @returns {{allowed:boolean, reason:(string|null), remainingSec:number, opensAt:(string|null)}}
   */
  function checkWatchAllowed(limits, usedSec, now) {
    var l = Object.assign({}, DEFAULT_LIMITS, limits || {});
    if (!l.enabled) return { allowed: true, reason: null, remainingSec: Infinity, opensAt: null };
    var weekend = now.getDay() === 0 || now.getDay() === 6;
    var win = Object.assign({}, weekend ? DEFAULT_LIMITS.weekend : DEFAULT_LIMITS.weekday,
      weekend ? l.weekend : l.weekday);
    var nowMin = now.getHours() * 60 + now.getMinutes();
    var from = minutesOf(win.from), to = minutesOf(win.to);
    if (nowMin < from || nowMin >= to) {
      return { allowed: false, reason: "schedule", remainingSec: 0, opensAt: nowMin < from ? win.from : null };
    }
    var dailySec = Number(l.dailyMinutes) > 0 ? Number(l.dailyMinutes) * 60 : Infinity;
    var untilClose = (to - nowMin) * 60 - now.getSeconds();
    var remaining = Math.min(dailySec - (usedSec || 0), untilClose);
    if (dailySec - (usedSec || 0) <= 0) {
      return { allowed: false, reason: "limit", remainingSec: 0, opensAt: null };
    }
    return { allowed: true, reason: null, remainingSec: Math.max(0, remaining), opensAt: null };
  }

  /**
   * Secondo a cui la TV chiude il video, prima delle schede finali di YouTube.
   * Null se non si taglia: taglio a 0, durata sconosciuta o video troppo corto (meno di 3 volte il taglio).
   */
  function endCutAt(durationSec, cutSec) {
    var cut = Number(cutSec) || 0;
    if (cut <= 0 || !(durationSec > 0) || durationSec < cut * 3) return null;
    return durationSec - cut;
  }

  root.TuboRules = {
    DEFAULT_SHORTS_MAX_SECONDS: DEFAULT_SHORTS_MAX_SECONDS,
    DEFAULT_END_CUT_SECONDS: DEFAULT_END_CUT_SECONDS,
    END_CUT_CHOICES: END_CUT_CHOICES,
    endCutAt: endCutAt,
    DEFAULT_LIMITS: DEFAULT_LIMITS,
    dayKey: dayKey,
    minutesOf: minutesOf,
    normalize: normalize,
    parseIsoDuration: parseIsoDuration,
    formatDuration: formatDuration,
    withDefaults: withDefaults,
    isShort: isShort,
    visibleVideos: visibleVideos,
    searchVideos: searchVideos,
    checkWatchAllowed: checkWatchAllowed
  };
})(window);
