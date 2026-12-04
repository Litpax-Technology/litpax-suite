/* =============================================================
 * shared/ui.js — chhote common helpers (poore Suite ke liye ek hi jagah)
 * Sab kuch window.LPX ke andar, taaki kisi app ke apne function se naam na takraye.
 * Load order: config.js → shared/ui.js → shared/api.js → shared/gate.js → shared/loader.js
 * ============================================================= */
(function (W) {
  'use strict';
  var L = W.LPX = W.LPX || {};

  L.$ = function (s, el) { return (el || document).querySelector(s); };
  L.$$ = function (s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); };

  /** HTML me daalne se pehle text saaf karo (XSS se bachav) */
  L.esc = function (v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };

  /** Number ko Indian format me: 125000 → 1,25,000 */
  L.fmtN = function (n) { n = Number(n) || 0; return n.toLocaleString('en-IN'); };
  /** ₹ ke saath */
  L.money = function (n) { return '₹' + L.fmtN(Math.round((Number(n) || 0) * 100) / 100); };

  /** Aaj ki date YYYY-MM-DD (browser ka local time) */
  L.today = function () {
    var d = new Date();
    return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
  };

  /** Toast message. kind: '' | 'ok' | 'bad'. Page me #toast na ho to khud bana leta hai. */
  L.toast = function (msg, kind) {
    var t = document.getElementById('toast');
    if (!t) { t = document.createElement('div'); t.id = 'toast'; t.className = 'toast'; document.body.appendChild(t); }
    t.textContent = msg; t.className = 'toast show ' + (kind || '');
    clearTimeout(L.toast._t);
    L.toast._t = setTimeout(function () { t.className = 'toast'; }, kind === 'bad' ? 6000 : 3200);
  };

  /** Button ko "Please wait…" banao (on=true) aur wapas (on=false) — double click se bachav */
  L.busy = function (btn, on, label) {
    if (!btn) return;
    if (on) { btn._label = btn.innerHTML; btn.disabled = true; btn.innerHTML = label || 'Please wait…'; }
    else { btn.disabled = false; if (btn._label) btn.innerHTML = btn._label; }
  };

  /** localStorage / sessionStorage bina error ke (private mode me bhi na toote) */
  L.store = {
    get: function (k, session) { try { return (session ? sessionStorage : localStorage).getItem(k); } catch (e) { return null; } },
    set: function (k, v, session) { try { (session ? sessionStorage : localStorage).setItem(k, v); } catch (e) {} },
    del: function (k, session) { try { (session ? sessionStorage : localStorage).removeItem(k); } catch (e) {} },
    json: function (k, session) { try { return JSON.parse(L.store.get(k, session) || 'null'); } catch (e) { return null; } }
  };
})(window);
