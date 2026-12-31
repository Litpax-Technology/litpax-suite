/* =============================================================
 * Litpax Suite — shell + native screens
 * Login → sessions set → sidebar → module (iframe) ya native screen
 * ============================================================= */
'use strict';

  var $ = function (s, el) { return (el || document).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); };
  var esc = function (v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };

  var S = { token: '', user: null, sessions: {}, hidePages: [], view: '', frames: {}, pending: 0, appNav: {}, open: {}, apr: 0 };
  var SESSION_KEYS = ['erp_user', 'lpx_role', 'lpx_name', 'sms_session', 'plt_sup', 'plt_role', 'suite_bridge'];
  var HUB_KEYS = ['hub_token', 'hub_role', 'hub_user', 'hub_last_act', 'hub_idle', 'hub_staff', 'suite_svc_only'];   // Service Hub ka login — sessionStorage (har tab ka apna)   // suite_svc_only: purana, sirf saaf karne ke liye

  /* ---------------- API (4 alag GAS) ----------------
   * ERP / IMS: POST JSON  ·  PLT: GET (JSONP text)  — URLs root config.js (SUITE) se */
  function api(app, action, data) {
    var url = SUITE[app + '_URL'];
    if (!url || /^PASTE_/.test(url)) return Promise.reject(new Error(app + '_URL is not set in config.js'));
    var body = Object.assign({ action: action, token: S.token }, data || {});
    var ctrl = window.AbortController ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, SUITE.TIMEOUT_MS);
    var req;
    if (app === 'PLT' || app === 'SERVICE' || app === 'REPLACE') {
      var q = Object.keys(body).map(function (k) { return encodeURIComponent(k) + '=' + encodeURIComponent(Array.isArray(body[k]) ? body[k].join(',') : body[k]); }).join('&');
      req = fetch(url + '?' + q + '&callback=cb', { redirect: 'follow', signal: ctrl ? ctrl.signal : undefined });
    } else {
      req = fetch(url, { method: 'POST', body: JSON.stringify(body), redirect: 'follow', signal: ctrl ? ctrl.signal : undefined });
    }
    return req.then(function (r) { return r.text(); }).then(function (t) {
      clearTimeout(timer);
      var j;
      try {
        t = t.trim();
        if (t.charAt(0) !== '{' && t.charAt(0) !== '[') t = t.substring(t.indexOf('(') + 1, t.lastIndexOf(')'));
        j = JSON.parse(t);
      } catch (e) { throw new Error(app + ' did not respond correctly. Check ' + app + '_URL in config.js.'); }
      var err = (j && j.ok === false && j.error) || (j && j.success === false && (j.message || 'Request failed')) || (j && j.error) || '';
      if (err) {
        err = String(err).replace(/^Error:\s*/, '');
        if (/^LOGIN:/.test(err)) { signOut(); err = err.replace(/^LOGIN:\s*/, ''); }
        throw new Error(err);
      }
      return j;
    }, function (e) {
      clearTimeout(timer);
      throw new Error(e && e.name === 'AbortError' ? 'Request timed out. Please try again.' : 'Network error. Check your connection.');
    });
  }

  /* Login + Settings wale calls: pehle Litpax_Suite_Core, wo na mile / band ho to purana ERP (backup).
     Galat PIN jaisa jawab Core se aaye to ERP pe dobara NAHI jaata. */
  var AUTH_FALLBACK = /^(Network error|Request timed out|CORE did not respond|CORE_URL is not set|Unknown action)/;
  function authApi(action, data) {
    if (!SUITE.CORE_URL) return api('ERP', action, data);
    return api('CORE', action, data).catch(function (e) {
      if (!AUTH_FALLBACK.test(String(e && e.message || ''))) throw e;
      return api('ERP', action, data);
    });
  }

  function toast(msg, kind) {
    var t = $('#toast');
    t.textContent = msg; t.className = 'toast show ' + (kind || '');
    clearTimeout(toast._t); toast._t = setTimeout(function () { t.className = 'toast'; }, kind === 'bad' ? 6000 : 3200);
  }
  function busy(btn, on, label) {
    if (!btn) return;
    if (on) { btn._label = btn.innerHTML; btn.disabled = true; btn.innerHTML = label || 'Please wait…'; }
    else { btn.disabled = false; if (btn._label) btn.innerHTML = btn._label; }
  }
  function has(role) { return S.user && (S.user.roles.indexOf('Admin') !== -1 || S.user.roles.indexOf(role) !== -1); }
  function fmtN(n) { n = Number(n) || 0; return n.toLocaleString('en-IN'); }
  function today() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function modeChip(m) { var c = m === 'LIVE' ? 'chip-live' : m === 'SHADOW' ? 'chip-shadow' : 'chip-off'; return '<span class="chip ' + c + '">' + esc(m) + '</span>'; }
