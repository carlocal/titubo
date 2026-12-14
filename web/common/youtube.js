/*
 * Tubotì - accesso a YouTube.
 *  - YouTubeClient: YouTube Data API v3 (serve una chiave API).
 *  - FakeYouTubeClient: dati finti per provare tutto sul computer senza chiave.
 * Le due classi hanno gli stessi metodi, così il resto dell'app non sa quale sta usando.
 * Costo in "unità" di quota (10.000 al giorno gratis): search.list = 100, tutto il resto = 1.
 */
(function (root) {
  "use strict";

  var API = "https://www.googleapis.com/youtube/v3/";
  var PAGE = 50; // massimo consentito dall'API per pagina

  function pickThumb(thumbs) {
    thumbs = thumbs || {};
    var t = thumbs.medium || thumbs.high || thumbs.standard || thumbs["default"];
    return t ? t.url : "";
  }

  function chunk(list, size) {
    var out = [];
    for (var i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
    return out;
  }

  // --- Client reale --- //
  /**
   * Client per YouTube Data API v3.
   * @param {string} apiKey chiave API (Google Cloud Console)
   * @param {function} fetchFn funzione fetch iniettata (window.fetch nel browser)
   */
  function YouTubeClient(apiKey, fetchFn) {
    if (!apiKey) throw new Error("YouTubeClient: manca la chiave API");
    this.apiKey = apiKey;
    this.fetch = fetchFn;
  }

  YouTubeClient.prototype._get = async function (path, params) {
    var qs = Object.keys(params).map(function (k) {
      return encodeURIComponent(k) + "=" + encodeURIComponent(params[k]);
    }).join("&");
    var res = await this.fetch(API + path + "?" + qs + "&key=" + encodeURIComponent(this.apiKey));
    var body = await res.json();
    if (!res.ok) {
      var msg = body && body.error ? body.error.message : res.statusText;
      var reason = body && body.error && body.error.errors && body.error.errors[0] ? body.error.errors[0].reason : "";
      var err = new Error("YouTube " + path + ": " + msg);
      err.reason = reason;
      throw err;
    }
    return body;
  };

  YouTubeClient.prototype._channelsBy = async function (params) {
    var body = await this._get("channels", Object.assign({ part: "snippet,contentDetails" }, params));
    return (body.items || []).map(function (c) {
      return {
        id: c.id,
        title: c.snippet.title,
        thumb: pickThumb(c.snippet.thumbnails),
        handle: c.snippet.customUrl || "",
        uploads: c.contentDetails && c.contentDetails.relatedPlaylists ? c.contentDetails.relatedPlaylists.uploads : ""
      };
    });
  };

  /**
   * Cerca canali. Accetta un link, un @nome (costo 1) o un testo libero (costo 100).
   * @returns {Promise<Array<{id,title,thumb,handle}>>}
   */
  YouTubeClient.prototype.findChannels = async function (query) {
    var q = String(query || "").trim();
    if (!q) return [];
    var idMatch = /(UC[\w-]{22})/.exec(q);
    if (idMatch) return this._channelsBy({ id: idMatch[1] });
    var handleMatch = /(?:^|\/)@([\w.\-]+)/.exec(q);
    if (handleMatch) {
      var byHandle = await this._channelsBy({ forHandle: "@" + handleMatch[1] });
      if (byHandle.length) return byHandle;
    } else if (/^[\w.\-]+$/.test(q)) {
      // Una sola parola: proviamo prima come @nome, costa 1 invece di 100.
      var guess = await this._channelsBy({ forHandle: "@" + q });
      if (guess.length) return guess;
    }
    var body = await this._get("search", { part: "snippet", type: "channel", maxResults: 8, q: q, safeSearch: "strict" });
    return (body.items || []).map(function (it) {
      return { id: it.snippet.channelId, title: it.snippet.title, thumb: pickThumb(it.snippet.thumbnails), handle: "" };
    });
  };

  /** Dettagli di un canale (titolo, immagine, playlist "caricamenti"). */
  YouTubeClient.prototype.getChannel = async function (channelId) {
    var list = await this._channelsBy({ id: channelId });
    if (!list.length) throw new Error("Canale non trovato: " + channelId);
    return list[0];
  };

  /** Le playlist (serie) di un canale. */
  YouTubeClient.prototype.listPlaylists = async function (channelId) {
    var out = [], token = "";
    do {
      var params = { part: "snippet,contentDetails", channelId: channelId, maxResults: PAGE };
      if (token) params.pageToken = token;
      var body = await this._get("playlists", params);
      (body.items || []).forEach(function (p) {
        out.push({ id: p.id, title: p.snippet.title, thumb: pickThumb(p.snippet.thumbnails), count: p.contentDetails.itemCount });
      });
      token = body.nextPageToken || "";
    } while (token && out.length < 500);
    return out;
  };

  function playlistOf(p) {
    return {
      id: p.id, title: p.snippet.title, thumb: pickThumb(p.snippet.thumbnails),
      count: p.contentDetails ? p.contentDetails.itemCount : 0,
      channelId: p.snippet.channelId, channelTitle: p.snippet.channelTitle
    };
  }

  /**
   * Cerca serie (playlist) di qualsiasi canale. Accetta un link con "list=" o l'ID (costo 1)
   * oppure un testo libero (costo 101: ricerca + dettagli per il numero di video).
   * @returns {Promise<Array<{id,title,thumb,count,channelId,channelTitle}>>}
   */
  YouTubeClient.prototype.findPlaylists = async function (query) {
    var q = String(query || "").trim();
    if (!q) return [];
    var idMatch = /[?&]list=([\w-]{10,64})/.exec(q) || /^((?:PL|OL|FL)[\w-]{10,62})$/.exec(q);
    var ids;
    if (idMatch) ids = [idMatch[1]];
    else {
      var found = await this._get("search", { part: "snippet", type: "playlist", maxResults: 8, q: q, safeSearch: "strict" });
      ids = (found.items || []).map(function (it) { return it.id && it.id.playlistId; }).filter(Boolean);
    }
    if (!ids.length) return [];
    var body = await this._get("playlists", { part: "snippet,contentDetails", id: ids.join(","), maxResults: PAGE });
    var byId = {};
    (body.items || []).forEach(function (p) { byId[p.id] = playlistOf(p); });
    return ids.map(function (id) { return byId[id]; }).filter(Boolean);
  };

  /** Gli ID dei video di una playlist (al massimo `max`), dal più recente nella lista. */
  YouTubeClient.prototype.listPlaylistVideoIds = async function (playlistId, max) {
    var ids = [], token = "";
    max = max || 200;
    do {
      var params = { part: "contentDetails,status", playlistId: playlistId, maxResults: PAGE };
      if (token) params.pageToken = token;
      var body = await this._get("playlistItems", params);
      (body.items || []).forEach(function (it) {
        if (it.status && it.status.privacyStatus === "private") return;
        ids.push(it.contentDetails.videoId);
      });
      token = body.nextPageToken || "";
    } while (token && ids.length < max);
    return ids.slice(0, max);
  };

  /** Dettagli dei video: titolo, immagine, durata, se è incorporabile. */
  YouTubeClient.prototype.getVideos = async function (ids) {
    var self = this, out = [];
    var groups = chunk(ids.filter(Boolean), PAGE);
    for (var i = 0; i < groups.length; i++) {
      var body = await self._get("videos", { part: "snippet,contentDetails,status", id: groups[i].join(",") });
      (body.items || []).forEach(function (v) {
        out.push({
          id: v.id,
          title: v.snippet.title,
          thumb: pickThumb(v.snippet.thumbnails),
          channelId: v.snippet.channelId,
          channelTitle: v.snippet.channelTitle,
          publishedAt: v.snippet.publishedAt,
          durationSec: root.TuboRules.parseIsoDuration(v.contentDetails.duration),
          embeddable: v.status ? v.status.embeddable !== false : true,
          live: v.snippet.liveBroadcastContent === "live" || v.snippet.liveBroadcastContent === "upcoming"
        });
      });
    }
    return out;
  };

  // --- Client finto (modalità prova) --- //
  function svgThumb(color, emoji, text) {
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180" viewBox="0 0 320 180">' +
      '<rect width="320" height="180" fill="' + color + '"/>' +
      '<text x="160" y="100" font-size="72" text-anchor="middle">' + emoji + "</text>" +
      '<text x="160" y="158" font-size="20" font-family="sans-serif" fill="white" text-anchor="middle">' + text + "</text></svg>";
    return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
  }

  var DEMO = [
    { id: "UCdemoScienza0000000000a", title: "Scienza Demo", emoji: "🔬", color: "#3366cc",
      playlists: [
        { title: "Esperimenti in cucina", emoji: "🧪", n: 6 },
        { title: "Viaggio nello spazio", emoji: "🚀", n: 5 },
        { title: "Dinosauri", emoji: "🦖", n: 4 }
      ] },
    { id: "UCdemoAnimali0000000000a", title: "Animali Demo", emoji: "🐾", color: "#2e9d57",
      playlists: [
        { title: "Il mondo dei cani", emoji: "🐶", n: 5 },
        { title: "Gatti curiosi", emoji: "🐱", n: 4 },
        { title: "Animali del mare", emoji: "🐬", n: 6 }
      ] },
    { id: "UCdemoSenzaSerie000000a0", title: "Canale senza serie", emoji: "🎨", color: "#c0582b",
      playlists: [], uploads: 8 }
  ];

  /** Dati finti e sempre uguali: 3 canali, serie con qualche "Short" da filtrare. */
  function FakeYouTubeClient() {
    var channels = {}, playlists = {}, videos = {};
    DEMO.forEach(function (c, ci) {
      var ch = { id: c.id, title: c.title, thumb: svgThumb(c.color, c.emoji, c.title), handle: "@" + c.title.replace(/\s/g, "").toLowerCase(),
        uploads: "UU" + c.id.slice(2), playlists: [] };
      channels[c.id] = ch;
      var all = [];
      var makeVideos = function (plTitle, emoji, n, pi) {
        var ids = [];
        for (var k = 0; k < n; k++) {
          var id = "demo-" + ci + "-" + pi + "-" + k;
          var short = k === n - 1 && n > 4; // l'ultimo delle serie lunghe è uno "Short"
          videos[id] = {
            id: id, title: plTitle + " - episodio " + (k + 1) + (short ? " #shorts" : ""),
            thumb: svgThumb(c.color, emoji, "Ep. " + (k + 1)), channelId: c.id, channelTitle: c.title,
            publishedAt: new Date(Date.UTC(2026, 10, 1 + k + pi * 3)).toISOString(),
            durationSec: short ? 45 : 240 + k * 95, embeddable: true, live: false
          };
          ids.push(id);
        }
        all = all.concat(ids);
        return ids;
      };
      c.playlists.forEach(function (p, pi) {
        var pid = "PLdemo" + ci + pi;
        playlists[pid] = { id: pid, title: p.title, thumb: svgThumb(c.color, p.emoji, p.title), count: p.n, ids: makeVideos(p.title, p.emoji, p.n, pi),
          channelId: c.id, channelTitle: c.title };
        ch.playlists.push(pid);
      });
      if (c.uploads) makeVideos("Disegno facile", "✏️", c.uploads, 9);
      playlists[ch.uploads] = { id: ch.uploads, title: "Caricamenti", thumb: ch.thumb, count: all.length, ids: all.slice().reverse() };
    });
    this._channels = channels;
    this._playlists = playlists;
    this._videos = videos;
    this.calls = 0; // per i test: quante "chiamate API" sono state fatte
  }

  FakeYouTubeClient.prototype.findChannels = async function (query) {
    this.calls++;
    var q = root.TuboRules.normalize(query);
    var self = this;
    return Object.keys(this._channels).map(function (k) { return self._channels[k]; }).filter(function (c) {
      return !q || root.TuboRules.normalize(c.title + " " + c.handle + " demo").indexOf(q.replace(/^@/, "")) >= 0;
    }).map(function (c) { return { id: c.id, title: c.title, thumb: c.thumb, handle: c.handle }; });
  };

  FakeYouTubeClient.prototype.findPlaylists = async function (query) {
    this.calls++;
    var q = String(query || "").trim(), self = this;
    var idMatch = /[?&]list=([\w-]+)/.exec(q);
    var norm = root.TuboRules.normalize(q);
    return Object.keys(this._playlists).map(function (k) { return self._playlists[k]; }).filter(function (p) {
      if (!p.channelId) return false; // i "caricamenti" non sono serie
      return idMatch ? p.id === idMatch[1] : p.id === q || root.TuboRules.normalize(p.title).indexOf(norm) >= 0;
    }).map(function (p) {
      return { id: p.id, title: p.title, thumb: p.thumb, count: p.count, channelId: p.channelId, channelTitle: p.channelTitle };
    });
  };

  FakeYouTubeClient.prototype.getChannel = async function (channelId) {
    this.calls++;
    var c = this._channels[channelId];
    if (!c) throw new Error("Canale non trovato: " + channelId);
    return { id: c.id, title: c.title, thumb: c.thumb, handle: c.handle, uploads: c.uploads };
  };

  FakeYouTubeClient.prototype.listPlaylists = async function (channelId) {
    this.calls++;
    var self = this, c = this._channels[channelId];
    return c ? c.playlists.map(function (id) {
      var p = self._playlists[id];
      return { id: p.id, title: p.title, thumb: p.thumb, count: p.count };
    }) : [];
  };

  FakeYouTubeClient.prototype.listPlaylistVideoIds = async function (playlistId, max) {
    this.calls++;
    var p = this._playlists[playlistId];
    return p ? p.ids.slice(0, max || 200) : [];
  };

  FakeYouTubeClient.prototype.getVideos = async function (ids) {
    this.calls++;
    var self = this;
    return ids.map(function (id) { return self._videos[id]; }).filter(Boolean).map(function (v) {
      return Object.assign({}, v);
    });
  };

  /** Feed finto: restituisce gli stessi video della playlist (niente di nuovo). */
  FakeYouTubeClient.prototype.feedVideoIds = async function (playlistId) {
    var p = this._playlists[playlistId];
    return p ? p.ids.slice(0, FEED_MAX) : [];
  };

  // --- Feed pubblico (tappa 5: risparmio di quota) --- //
  var FEED_MAX = 15; // YouTube mette nel feed solo gli ultimi 15 video

  /**
   * Legge il feed pubblico di una playlist: nessuna chiave e nessuna quota.
   * Funziona sulla TV; dal browser del telefono di solito è bloccato (CORS) e si usa l'API.
   * @param {function} fetchFn
   */
  function FeedReader(fetchFn) {
    this.fetch = fetchFn;
  }

  /** Gli ID degli ultimi video (al massimo 15) della playlist. */
  FeedReader.prototype.feedVideoIds = async function (playlistId) {
    var res = await this.fetch("https://www.youtube.com/feeds/videos.xml?playlist_id=" + encodeURIComponent(playlistId));
    if (!res.ok) throw new Error("Feed YouTube " + res.status);
    return parseFeedIds(await res.text());
  };

  function parseFeedIds(xml) {
    var ids = [], re = /<yt:videoId>([\w-]{6,20})<\/yt:videoId>/g, m;
    while ((m = re.exec(xml))) ids.push(m[1]);
    return ids;
  }

  /** La chiave "demo" (o nessuna chiave) usa i dati finti della modalità prova. */
  function isDemoKey(key) {
    return !key || key === "demo";
  }

  root.TuboYouTube = {
    YouTubeClient: YouTubeClient,
    FakeYouTubeClient: FakeYouTubeClient,
    FeedReader: FeedReader,
    parseFeedIds: parseFeedIds,
    isDemoKey: isDemoKey,
    /** Client per la chiave della famiglia (finto in modalità prova). */
    create: function (apiKey, fetchFn) {
      return isDemoKey(apiKey) ? new FakeYouTubeClient() : new YouTubeClient(apiKey, fetchFn);
    },
    /** Lettore del feed adatto al client (quello finto per le prove). */
    feedFor: function (client, fetchFn) {
      return client instanceof FakeYouTubeClient ? client : new FeedReader(fetchFn);
    }
  };
})(window);
