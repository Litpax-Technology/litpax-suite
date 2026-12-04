/* =============================================================
 * shared/loader.js — module ki js / css tabhi load karo jab wo khule (Suite tez rahe)
 *   LPX.load('erp/modules/dispatch/dispatch.js')          → Promise (ek file ek hi baar)
 *   LPX.loadModule('erp', { dir:'dispatch', css:true })   → js + css dono
 *   LPX.loadRegistry()                                   → registry.json → LPX.registry
 * Cache version: SUITE.VERSION (config.js) har URL ke peeche ?v= ban ke judta hai —
 * deploy ke baad version badlo to browser purani file nahi pakdega.
 * ============================================================= */
(function (W) {
  'use strict';
  var L = W.LPX = W.LPX || {};
  var done = {};

  /** shared/ folder se repo ka root (apps alag folder me hain, isliye path khud nikalo) */
  function root() {
    var s = document.querySelector('script[src*="shared/loader.js"]');
    return s ? s.getAttribute('src').replace(/shared\/loader\.js.*$/, '') : '';
  }
  function ver(u) { var v = W.SUITE && W.SUITE.VERSION; return v ? u + (u.indexOf('?') < 0 ? '?' : '&') + 'v=' + encodeURIComponent(v) : u; }

  L.load = function (path) {
    var url = ver(/^(https?:)?\//.test(path) ? path : root() + path);
    if (done[url]) return done[url];
    done[url] = new Promise(function (res, rej) {
      var el;
      if (/\.css(\?|$)/.test(path)) { el = document.createElement('link'); el.rel = 'stylesheet'; el.href = url; }
      else { el = document.createElement('script'); el.src = url; el.async = false; }
      el.onload = function () { res(url); };
      el.onerror = function () { delete done[url]; rej(new Error('File load nahi hui: ' + path)); };
      document.head.appendChild(el);
    });
    return done[url];
  };

  /** app = 'erp', m = { dir:'dispatch', file?:'dispatch', css?:true } */
  L.loadModule = function (app, m) {
    var base = app + '/modules/' + m.dir + '/' + (m.file || m.dir);
    var list = [L.load(base + '.js')];
    if (m.css) list.push(L.load(base + '.css'));
    return Promise.all(list);
  };

  L.loadRegistry = function () {
    if (L.registry) return Promise.resolve(L.registry);
    return fetch(ver(root() + 'registry.json')).then(function (r) { return r.json(); })
      .then(function (j) { L.registry = j; return j; });
  };
})(window);
