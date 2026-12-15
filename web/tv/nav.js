/*
 * Tubotì - navigazione col telecomando.
 * Gli elementi con classe "focusable" dentro la schermata attiva si raggiungono con le frecce:
 * si sceglie il più vicino nella direzione premuta, in base alla posizione sullo schermo.
 */
(function (root) {
  "use strict";

  var KEYS = {
    37: "left", 38: "up", 39: "right", 40: "down", 13: "enter",
    10009: "back", 27: "back", 8: "back",          // 10009 = Indietro sul telecomando Samsung
    10252: "playpause", 415: "play", 19: "pause", 413: "stop",
    417: "ff", 412: "rw", 32: "playpause"
  };

  /** Traduce un evento tastiera in un nome di tasto ("left", "enter", "back", ...) o null. */
  function keyName(e) {
    return KEYS[e.keyCode] || null;
  }

  /**
   * Posizione dell'elemento: x come si vede sullo schermo, y come se la pagina non fosse scorsa.
   * Così una riga finita sotto l'intestazione (scorrimento verticale) resta "sopra" e non viene saltata.
   */
  function rectOf(el) {
    var r = el.getBoundingClientRect(), scrolled = 0, p = el.parentElement;
    while (p) {
      if (p.classList.contains("vscroll")) scrolled += p.scrollTop;
      p = p.parentElement;
    }
    return { left: r.left, top: r.top + scrolled, width: r.width, height: r.height };
  }

  function center(r) {
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }

  /**
   * @param {function():Element} getScope restituisce il contenitore in cui cercare
   */
  function FocusNavigator(getScope) {
    this.getScope = getScope;
    this.current = null;
  }

  FocusNavigator.prototype.items = function () {
    var scope = this.getScope();
    if (!scope) return [];
    return Array.prototype.filter.call(scope.querySelectorAll(".focusable"), function (el) {
      return el.offsetParent !== null; // solo quelli visibili
    });
  };

  FocusNavigator.prototype.focus = function (el) {
    if (!el) return;
    if (this.current) this.current.classList.remove("focused");
    el.classList.add("focused");
    this.current = el;
    ensureVisible(el);
  };

  /** Mette il focus sull'elemento con data-key, altrimenti su `fallbackKey`, altrimenti sul primo. */
  FocusNavigator.prototype.focusKey = function (key, fallbackKey) {
    var items = this.items();
    var find = function (k) {
      for (var i = 0; i < items.length && k; i++) {
        if (items[i].getAttribute("data-key") === k) return items[i];
      }
      return null;
    };
    this.focus(find(key) || find(fallbackKey) || items[0] || null);
  };

  FocusNavigator.prototype.currentKey = function () {
    return this.current ? this.current.getAttribute("data-key") : null;
  };

  /** Sposta il focus nella direzione indicata. Restituisce true se si è mosso. */
  FocusNavigator.prototype.move = function (dir) {
    var items = this.items();
    if (!this.current || items.indexOf(this.current) < 0) {
      this.focus(items[0]);
      return !!items[0];
    }
    var cur = rectOf(this.current), from = center(cur);
    var best = null, bestScore = Infinity, near = null, nearScore = Infinity;
    for (var i = 0; i < items.length; i++) {
      var el = items[i];
      if (el === this.current) continue;
      var r = rectOf(el), c = center(r);
      var dx = c.x - from.x, dy = c.y - from.y, score;
      if (dir === "left" || dir === "right") {
        var px = dir === "right" ? dx : -dx;
        if (px <= 1) continue;
        // Di riserva: il più vicino in quella direzione anche su un'altra riga
        // (es. dalla tastiera della ricerca, con tasti piccoli, ai risultati grandi).
        var ns = px + 2 * Math.abs(dy);
        if (ns < nearScore) { nearScore = ns; near = el; }
        // Prima scelta: restare sulla stessa riga (centro allineato o elementi che si sovrappongono in altezza).
        var overlap = r.top < cur.top + cur.height && r.top + r.height > cur.top;
        if (Math.abs(dy) > cur.height / 2 && !overlap) continue;
        score = px + Math.abs(dy);
      } else {
        // Centri, non bordi: l'elemento col focus è ingrandito e il suo bordo si sposta.
        var py = dir === "down" ? dy : -dy;
        if (py <= Math.min(cur.height, r.height) / 2) continue;
        score = py * 10 + Math.abs(dx); // prima la riga più vicina, poi la colonna più vicina
      }
      if (score < bestScore) { bestScore = score; best = el; }
    }
    // Solo dalla tastiera della ricerca: altrove, a fine riga, il focus resta dov'è.
    if (!best && (dir === "left" || dir === "right") && this.current.classList.contains("key")) best = near;
    if (best) this.focus(best);
    return !!best;
  };

  /** Fa scorrere le righe (orizzontali) e le pagine (verticali) per mostrare l'elemento. */
  function ensureVisible(el) {
    var pad = 60;
    var p = el.parentElement;
    while (p) {
      var pr = p.getBoundingClientRect(), r = el.getBoundingClientRect();
      if (p.classList.contains("hscroll")) {
        if (r.left < pr.left + pad) p.scrollLeft -= (pr.left + pad - r.left);
        else if (r.right > pr.right - pad) p.scrollLeft += (r.right - pr.right + pad);
      }
      if (p.classList.contains("vscroll")) {
        if (r.top < pr.top + pad) p.scrollTop -= (pr.top + pad - r.top);
        else if (r.bottom > pr.bottom - pad) p.scrollTop += (r.bottom - pr.bottom + pad);
      }
      p = p.parentElement;
    }
  }

  root.TuboNav = { FocusNavigator: FocusNavigator, keyName: keyName, ensureVisible: ensureVisible };
})(window);
