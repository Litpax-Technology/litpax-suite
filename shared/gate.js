/* =============================================================
 * shared/gate.js — kis user ko kaunsa module dikhe (Org Setup ke hisaab se)
 *   LPX.gate.allowed('ERP', user, fallback)  → ['orders','crm',...]
 *   LPX.gate.can('ERP', 'dispatch', user)     → true / false
 * user.modules = { ERP: [...], CASH: [...] }  (GAS login par bhejega — Phase G)
 * Jab tak GAS modules na bheje: app ka apna purana list (fallback) hi chalta hai — kuch nahi tootta.
 * Admin ko hamesha sab.
 * ============================================================= */
(function (W) {
  'use strict';
  var L = W.LPX = W.LPX || {};

  function isAdmin(user) {
    var r = (user && (user.roles || (user.role ? [user.role] : []))) || [];
    return r.indexOf('Admin') !== -1;
  }

  L.gate = {
    /** app ke saare module keys registry.json se (L.registry load hone ke baad) */
    all: function (app) {
      var a = L.registry && L.registry.apps && L.registry.apps[app];
      return a ? a.modules.map(function (m) { return m.key; }) : [];
    },
    /** is user ko is app ke kaunse modules. fallback = app ka purana hardcoded list */
    allowed: function (app, user, fallback) {
      if (isAdmin(user)) { var all = L.gate.all(app); return all.length ? all : (fallback || []); }
      var m = user && user.modules && user.modules[app];
      if (Array.isArray(m)) return m.slice();             // Org Setup ka faisla
      return (fallback || []).slice();                    // abhi ka purana tareeka
    },
    can: function (app, key, user, fallback) { return L.gate.allowed(app, user, fallback).indexOf(key) !== -1; },
    isAdmin: isAdmin
  };
})(window);
