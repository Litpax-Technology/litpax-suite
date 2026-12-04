/* =============================================================
 * shared/api.js — har app ke GAS se baat karne ka EK tareeka
 *   LPX.api('ERP', 'getOrders', { page: 1 })              → Promise<json>
 *   LPX.api('SERVICE', 'tickets', {}, { mode: 'get' })     → GET (JSONP text) wale GAS
 * URL config.js se: SUITE[APP + '_URL']. Token apne aap: LPX.api.token (ya sessionStorage suite_token).
 * - Timeout (SUITE.TIMEOUT_MS), 1 baar chupke se retry (sirf padhne wale calls par, likhne par kabhi nahi)
 * - Error hamesha ek jaisa: throw new Error('saaf message'), e.code = 'LOGIN' | 'TIMEOUT' | 'NETWORK' | 'SERVER' | ...
 * ============================================================= */
(function (W) {
  'use strict';
  var L = W.LPX = W.LPX || {};
  var GET_APPS = { PLT: 1, SERVICE: 1, REPLACE: 1, CASH: 1 };   // ye GAS GET + callback se chalte hain

  function urlOf(app) {
    var S = W.SUITE || {}, u = S[app + '_URL'];
    if (!u || /^PASTE_/.test(u)) throw mkErr(app + '_URL config.js me set nahi hai', 'CONFIG');
    return u;
  }
  function mkErr(msg, code) { var e = new Error(msg); e.code = code || 'ERROR'; return e; }
  function token() { return L.api.token || L.store && L.store.get('suite_token', true) || ''; }

  /** JSON ya callback(...) dono ko padh leta hai */
  function parse(app, t) {
    t = String(t || '').trim();
    if (t.charAt(0) !== '{' && t.charAt(0) !== '[') t = t.substring(t.indexOf('(') + 1, t.lastIndexOf(')'));
    try { return JSON.parse(t); } catch (e) { throw mkErr(app + ' ne sahi jawab nahi diya. config.js me ' + app + '_URL check karo.', 'BAD_REPLY'); }
  }
  /** Har GAS ka error alag shape me aata hai — yahan ek jaisa */
  function errOf(j) {
    if (!j) return '';
    if (j.ok === false) return j.message || j.error || 'Request failed';
    if (j.success === false) return j.message || 'Request failed';
    return j.error && typeof j.error === 'string' && !j.ok ? j.error : '';
  }

  function once(app, action, data, opt) {
    var url = urlOf(app), mode = opt.mode || (GET_APPS[app] ? 'get' : 'post');
    var body = Object.assign({ action: action, token: token() }, data || {});
    var ctrl = W.AbortController ? new AbortController() : null;
    var ms = opt.timeout || (W.SUITE && W.SUITE.TIMEOUT_MS) || 45000;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, ms);
    var req;
    if (mode === 'get') {
      var q = Object.keys(body).map(function (k) {
        var v = body[k]; return encodeURIComponent(k) + '=' + encodeURIComponent(Array.isArray(v) ? v.join(',') : (v == null ? '' : v));
      }).join('&');
      req = fetch(url + '?' + q + '&callback=cb', { redirect: 'follow', signal: ctrl ? ctrl.signal : undefined });
    } else {
      req = fetch(url, { method: 'POST', body: JSON.stringify(body), redirect: 'follow', signal: ctrl ? ctrl.signal : undefined });
    }
    return req.then(function (r) { return r.text(); }).then(function (t) {
      clearTimeout(timer);
      var j = parse(app, t), err = errOf(j);
      if (err) {
        err = String(err).replace(/^Error:\s*/, '');
        var code = /^LOGIN/.test(err) || j.error === 'LOGIN' || j.error === 'AUTH' ? 'LOGIN' : (j.error || 'SERVER');
        throw mkErr(err.replace(/^LOGIN:\s*/, ''), code);
      }
      return j;
    }, function (e) {
      clearTimeout(timer);
      throw e && e.name === 'AbortError' ? mkErr('Request time out ho gayi. Dobara try karo.', 'TIMEOUT') : mkErr('Network error. Internet check karo.', 'NETWORK');
    });
  }

  /** opt: { mode:'get'|'post', timeout:ms, write:true (retry nahi), onLogin: fn } */
  L.api = function (app, action, data, opt) {
    opt = opt || {};
    var write = opt.write || /^(add|save|update|delete|create|confirm|approve|reject|set|mark|close|cancel|remove)/i.test(action);
    return once(app, action, data, opt).catch(function (e) {
      if (e.code === 'LOGIN' && typeof (opt.onLogin || L.api.onLogin) === 'function') (opt.onLogin || L.api.onLogin)(e);
      if (!write && (e.code === 'NETWORK' || e.code === 'BAD_REPLY')) return once(app, action, data, opt);   // padhne wala: ek baar aur
      throw e;
    });
  };
  L.api.token = '';          // app login ke baad set kare: LPX.api.token = d.token
  L.api.onLogin = null;      // app chahe to: LPX.api.onLogin = signOut
})(window);
