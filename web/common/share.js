/*
 * Tubotì - condividere i contenuti di un bambino con un'altra famiglia, con un semplice link.
 * Nessun server: le scelte (canali, serie, video, nascosti) stanno compresse dentro il link,
 * dopo il "#", quindi non arrivano nemmeno a GitHub. Chi apre il link le aggiunge come nuovo bambino.
 * Non si condividono orari e minuti (sono abitudini di casa) né cronologia e preferiti.
 */
(function (root) {
  "use strict";

  var VERSION = 1;
  var ID = /^[\w-]{6,64}$/;
  // Immagini accettate da un link ricevuto: solo quelle di YouTube (niente indirizzi a caso).
  var IMG = /^https:\/\/(i\.ytimg\.com|yt3\.ggpht\.com|yt3\.googleusercontent\.com)\//;
  var THEMES = ["tech", "vehicles", "science", "sport", "geography", "curiosity", "art",
    "music", "animals", "space", "history", "cooking", "nature", "stories"];

  // --- base64url <-> byte --- //
  function toB64url(bytes) {
    var s = "";
    for (var i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
    return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }
  function fromB64url(text) {
    var s = atob(text.replace(/-/g, "+").replace(/_/g, "/"));
    var out = new Uint8Array(s.length);
    for (var i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
    return out;
  }

  async function pipe(bytes, stream) {
    var res = new Response(new Blob([bytes]).stream().pipeThrough(stream));
    return new Uint8Array(await res.arrayBuffer());
  }

  // --- Pulizia (vale sia in uscita sia, soprattutto, per i link ricevuti) --- //
  function str(v, max) { return typeof v === "string" ? v.slice(0, max || 200) : ""; }
  function img(v) { return typeof v === "string" && IMG.test(v) ? v.slice(0, 300) : ""; }

  function cleanSeries(s) {
    if (!s || !ID.test(s.id)) return null;
    var out = { id: s.id, title: str(s.title), thumb: img(s.thumb) };
    if (str(s.label)) out.label = str(s.label);
    if (s.home) out.home = true;
    if (s.all) out.all = true; // "tutti i video del canale"
    if (THEMES.indexOf(s.theme) >= 0) out.theme = s.theme;
    return out;
  }
  function cleanVideo(v) {
    return v && ID.test(v.id) ? { id: v.id, title: str(v.title), thumb: img(v.thumb) } : null;
  }
  function list(arr, fn, max) {
    return (Array.isArray(arr) ? arr : []).slice(0, max).map(fn).filter(Boolean);
  }

  /** Solo i contenuti: canali, serie, video singoli, nascosti, filtro Shorts e taglio finale. */
  function clean(p) {
    p = p || {};
    var out = {
      v: VERSION,
      name: str(p.name, 40),
      channels: list(p.channels, function (c) {
        if (!c || !/^UC[\w-]{22}$/.test(c.id)) return null;
        var ch = { id: c.id, title: str(c.title), thumb: img(c.thumb), uploads: /^UU[\w-]{22}$/.test(c.uploads) ? c.uploads : "",
          series: list(c.series, cleanSeries, 300), videos: list(c.videos, cleanVideo, 300) };
        if (str(c.label)) ch.label = str(c.label);
        return ch;
      }, 200),
      blocked: list(p.blocked, cleanVideo, 1000)
    };
    if (typeof p.shortsMaxSeconds === "number") out.shortsMaxSeconds = Math.max(0, Math.min(600, p.shortsMaxSeconds));
    if (typeof p.endCutSec === "number") out.endCutSec = [0, 10, 20].indexOf(p.endCutSec) >= 0 ? p.endCutSec : 20;
    return out;
  }

  /** Profilo -> testo per il link ("z" = compresso, "j" = senza compressione per i browser vecchi). */
  async function encode(profile) {
    var bytes = new TextEncoder().encode(JSON.stringify(clean(profile)));
    if (root.CompressionStream) return "z" + toB64url(await pipe(bytes, new CompressionStream("deflate-raw")));
    return "j" + toB64url(bytes);
  }

  /** Testo del link -> contenuti puliti. Lancia un errore se il link è rovinato. */
  async function decode(text) {
    var kind = String(text || "").charAt(0), body = String(text || "").slice(1);
    var bytes = fromB64url(body);
    if (kind === "z") bytes = await pipe(bytes, new DecompressionStream("deflate-raw"));
    else if (kind !== "j") throw new Error("link non valido");
    var data = JSON.parse(new TextDecoder().decode(bytes));
    if (!data || data.v !== VERSION) throw new Error("link di una versione diversa");
    return clean(data);
  }

  /** Il link completo da mandare: apre la pagina del genitore con i contenuti dopo "#import=". */
  async function link(profile, baseUrl) {
    return baseUrl.split("#")[0] + "#import=" + await encode(profile);
  }

  /** Il testo da importare se l'indirizzo contiene "#import=...", altrimenti null. */
  function fromHash(hash) {
    var m = /[#&]import=([\w-]+)/.exec(hash || "");
    return m ? m[1] : null;
  }

  root.TuboShare = { encode: encode, decode: decode, link: link, fromHash: fromHash, clean: clean };
})(window);
