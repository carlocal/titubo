/*
 * Tubotì - costruzione del catalogo della TV.
 * Dal profilo (canali + serie approvate + video singoli + bloccati) ricava l'elenco dei
 * video visibili. Gli episodi nuovi di una serie approvata entrano da soli al prossimo
 * aggiornamento, perché si rilegge la playlist. Una cache locale limita le chiamate a YouTube.
 */
(function (root) {
  "use strict";

  var PLAYLIST_MAX_VIDEOS = 200;              // oltre, le serie sono troppo lunghe per un bambino
  var VIDEO_TTL_MS = 7 * 24 * 3600 * 1000;    // titolo e durata cambiano raramente
  var FULL_RELOAD_MS = 7 * 24 * 3600 * 1000;  // con il feed, rilettura completa una volta a settimana

  // --- Cache --- //
  /**
   * Cache chiave/valore con data, su localStorage (o un oggetto con la stessa interfaccia).
   * @param {Storage} storage
   * @param {string} prefix
   */
  function LocalCache(storage, prefix) {
    this.storage = storage;
    this.prefix = prefix || "tubo-c:";
  }
  LocalCache.prototype.get = function (key) {
    var raw = this.storage.getItem(this.prefix + key);
    return raw ? JSON.parse(raw) : null;
  };
  LocalCache.prototype.set = function (key, value, at) {
    var entry = { at: at, value: value };
    try {
      this.storage.setItem(this.prefix + key, JSON.stringify(entry));
    } catch (e) {
      // Memoria piena: svuotiamo la cache (si ricostruisce da YouTube) e riproviamo una volta.
      this.clear();
      this.storage.setItem(this.prefix + key, JSON.stringify(entry));
    }
  };
  LocalCache.prototype.clear = function () {
    var keys = [];
    for (var i = 0; i < this.storage.length; i++) {
      var k = this.storage.key(i);
      if (k && k.indexOf(this.prefix) === 0) keys.push(k);
    }
    var self = this;
    keys.forEach(function (k) { self.storage.removeItem(k); });
  };

  // --- Builder --- //
  /**
   * @param {object} yt client YouTube (vero o finto)
   * @param {LocalCache} cache
   * @param {function():number} now orologio iniettato (ms)
   * @param {number} playlistTtlMs ogni quanto rileggere una playlist
   */
  /**
   * @param {object} [feed] lettore del feed pubblico ({feedVideoIds(playlistId)}): se c'è, prima di
   *   rileggere una playlist con l'API (quota) si guarda il feed (gratis) e si rilegge solo se è
   *   comparso un video nuovo. In ogni caso ogni FULL_RELOAD_MS si rilegge tutto con l'API.
   */
  function CatalogBuilder(yt, cache, now, playlistTtlMs, feed) {
    this.yt = yt;
    this.cache = cache;
    this.now = now;
    this.playlistTtlMs = playlistTtlMs;
    this.feed = feed || null;
    this.apiReads = 0; // quante playlist sono state rilette con l'API (per i test)
  }

  /** Voce di cache di una playlist: { ids, fullAt } (le versioni vecchie erano solo la lista). */
  function playlistEntry(cached) {
    if (!cached) return null;
    var v = cached.value;
    return Array.isArray(v) ? { ids: v, fullAt: cached.at, at: cached.at } : { ids: v.ids, fullAt: v.fullAt, at: cached.at };
  }

  CatalogBuilder.prototype._playlistIds = async function (playlistId, errors) {
    var key = "pl:" + playlistId, now = this.now();
    var entry = playlistEntry(this.cache.get(key));
    if (entry && now - entry.at < this.playlistTtlMs) return entry.ids;

    // Tappa 5: il feed dice se c'è qualcosa di nuovo, senza consumare quota.
    if (entry && this.feed && now - entry.fullAt < FULL_RELOAD_MS) {
      try {
        var latest = await this.feed.feedVideoIds(playlistId);
        var known = {};
        entry.ids.forEach(function (id) { known[id] = true; });
        if (latest.every(function (id) { return known[id]; })) {
          this.cache.set(key, { ids: entry.ids, fullAt: entry.fullAt }, now);
          return entry.ids;
        }
      } catch (e) {
        // Feed non raggiungibile (es. dal browser): si usa l'API come prima.
      }
    }

    try {
      var ids = await this.yt.listPlaylistVideoIds(playlistId, PLAYLIST_MAX_VIDEOS);
      this.apiReads++;
      this.cache.set(key, { ids: ids, fullAt: now }, now);
      return ids;
    } catch (e) {
      errors.push(e.message);
      return entry ? entry.ids : []; // meglio la lista vecchia che niente
    }
  };

  CatalogBuilder.prototype._videos = async function (ids, errors) {
    var self = this, found = {}, missing = [];
    ids.forEach(function (id) {
      var c = self.cache.get("v:" + id);
      if (c && self.now() - c.at < VIDEO_TTL_MS) found[id] = c.value;
      else missing.push(id);
    });
    if (missing.length) {
      try {
        var fresh = await this.yt.getVideos(missing);
        fresh.forEach(function (v) {
          found[v.id] = v;
          self.cache.set("v:" + v.id, v, self.now());
        });
      } catch (e) {
        errors.push(e.message);
      }
    }
    return ids.map(function (id) { return found[id]; }).filter(Boolean);
  };

  /**
   * Costruisce il catalogo di un profilo.
   * @returns {Promise<{builtAt:number, channels:Array, videos:Array, errors:Array<string>}>}
   */
  CatalogBuilder.prototype.build = async function (profile) {
    var R = root.TuboRules;
    var p = R.withDefaults(profile);
    var errors = [], channels = [], byId = {};
    for (var i = 0; i < p.channels.length; i++) {
      var ch = p.channels[i];
      var series = [];
      var approved = ch.series || [];
      for (var s = 0; s < approved.length; s++) {
        var ids = await this._playlistIds(approved[s].id, errors);
        var vis = R.visibleVideos(await this._videos(ids, errors), p);
        // "label": il nome scelto dal genitore (se l'ha rinominata); altrimenti quello di YouTube.
        if (vis.length) series.push({ id: approved[s].id, title: approved[s].label || approved[s].title, thumb: approved[s].thumb, home: !!approved[s].home, theme: approved[s].theme || "", videos: vis });
      }
      var singleIds = (ch.videos || []).map(function (v) { return v.id; });
      var extra = R.visibleVideos(await this._videos(singleIds, errors), p);
      if (!series.length && !extra.length) continue;
      series.concat([{ videos: extra }]).forEach(function (sr) {
        sr.videos.forEach(function (v) { byId[v.id] = v; });
      });
      channels.push({ id: ch.id, title: ch.label || ch.title, thumb: ch.thumb, series: series, extra: extra });
    }
    var videos = Object.keys(byId).map(function (k) { return byId[k]; });
    return { builtAt: this.now(), channels: channels, videos: videos, errors: errors };
  };

  // Loghi pronti per le serie mostrate in home (disegni in common/themes, nomi in i18n "theme.<id>").
  var SERIES_THEMES = ["tech", "vehicles", "science", "sport", "geography", "curiosity", "art",
    "music", "animals", "space", "history", "cooking", "nature", "stories"];

  /** Immagine del logo a tema (le pagine di TV e telefono stanno entrambe un livello sotto la radice). */
  function themeImage(theme) {
    return SERIES_THEMES.indexOf(theme) >= 0 ? "../common/themes/" + theme + ".svg" : "";
  }

  /**
   * I riquadri della home della TV. Di base un canale = un riquadro con tutte le sue serie.
   * Una serie con "Mostra in home" diventa un riquadro a sé (con la sua immagine); il canale resta
   * solo se ha ancora altre serie o video singoli.
   * @returns {Array<{id, kind:("channel"|"series"), title, thumb, series:Array, extra:Array}>}
   */
  function homeTiles(channels) {
    var tiles = [];
    (channels || []).forEach(function (c) {
      var rest = [];
      c.series.forEach(function (s) {
        if (s.home) tiles.push({ id: "sr:" + s.id, kind: "series", title: s.title, thumb: themeImage(s.theme) || s.thumb, series: [s], extra: [] });
        else rest.push(s);
      });
      if (rest.length || c.extra.length) {
        tiles.push({ id: c.id, kind: "channel", title: c.title, thumb: c.thumb, series: rest, extra: c.extra });
      }
    });
    return tiles;
  }

  root.TuboCatalog = { LocalCache: LocalCache, CatalogBuilder: CatalogBuilder, homeTiles: homeTiles,
    SERIES_THEMES: SERIES_THEMES, themeImage: themeImage };
})(window);
