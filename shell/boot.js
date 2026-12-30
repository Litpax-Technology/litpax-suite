'use strict';
/* SUITE SHELL — Boot (sabse aakhir) · shell/core.js ke globals use karta hai · index.html me isi order me load */

  /* =============================================================
   * BOOT
   * ============================================================= */
  function boot() {
    $('#loginBtn').onclick = doLogin;
    $('#teamSel').onchange = teamPeople;
    $('#teamBtn').onclick = teamPwLogin;
    $('#teamPin').addEventListener('keydown', function (e) { if (e.key === 'Enter') teamPwLogin(); });
    LK.team = makeLock($('#teamLock'), teamPinLogin);
    LK.admin = makeLock($('#adminLock'), adminPinLogin);
    $('#adminBtn').onclick = function () {                       // 👑 Admin: 4 digit PIN
      if (TL.mode === 'admin') { loginMode('team'); teamPeople(); } else loginMode('admin');
    };
    $('#adminBack').onclick = function () { loginMode('team'); teamPeople(); };
    $('#pwBack').onclick = $('#adminBack').onclick;
    $('#adminPw').onclick = function () { loginMode('pw'); $('#userInput').focus(); };   // admin PIN 4 digit nahi hai to bhi andar aa sake
    $('#teamEye').onclick = function () {
      var i = $('#teamPin'), show = i.type === 'password';
      i.type = show ? 'text' : 'password'; this.classList.toggle('on', show); i.focus();
    };
    $('#pwToggle').onclick = function () {
      var i = $('#pinInput'), show = i.type === 'password';
      i.type = show ? 'text' : 'password'; this.classList.toggle('on', show);
      this.title = show ? 'Hide password' : 'Show password'; i.focus();
    };
    $('#pinInput').addEventListener('keyup', function (e) {
      if (e.getModifierState) $('#capsWarn').classList.toggle('hidden', !e.getModifierState('CapsLock'));
    });
    $('#pinInput').addEventListener('keydown', function (e) { if (e.key === 'Enter') doLogin(); });
    $('#userInput').addEventListener('keydown', function (e) { if (e.key === 'Enter') $('#pinInput').focus(); });
    $('#logoutBtn').onclick = function () { if (confirm('Sign out of all apps?')) signOut(); };
    $('#reloadBtn').onclick = reloadCurrent;
    // ---- sidebar: search, chhota/bada, mobile drawer ----
    $('#snSearch').addEventListener('input', buildNav);
    $('#snSearch').addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { this.value = ''; buildNav(); this.blur(); }
      if (e.key === 'Enter') { var f = $('#nav .sn-page, #nav .nav-item'); if (f) { f.click(); this.value = ''; buildNav(); this.blur(); } }
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === '/' && S.user && !/^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName || '')) { e.preventDefault(); $('#snSearch').focus(); }
    });
    try { if (localStorage.getItem('sn_mini') === '1') $('#appShell').classList.add('sn-mini'); } catch (e) {}
    $('#snMini').onclick = function () {
      var on = $('#appShell').classList.toggle('sn-mini');
      try { localStorage.setItem('sn_mini', on ? '1' : '0'); } catch (e) {}
    };
    $('#snMenu').onclick = function () { $('#appShell').classList.toggle('sn-open'); };
    $('#snScrim').onclick = snClose;
    // module iframes se logout message
    window.addEventListener('message', function (e) {
      if (e.origin !== location.origin || !e.data || e.data.source !== 'litpax-suite') return;
      if (e.data.type === 'logout') signOut();
      if (e.data.type === 'agent') openAgent();   // kisi app me Ctrl+K
      if (e.data.type === 'litu-close') lituChatClose();   // Litu chat ke andar Esc
      if (e.data.type === 'agent-busy') lituThink(true);                    // Ask Litpax soch raha hai
      if (e.data.type === 'agent-answer') lituReact(!!e.data.warn);         // jawab aaya — khush / pareshan
      if (e.data.type === 'agent-done') lituConfetti();                     // Confirm se save hua — confetti
      if (e.data.type === 'open-replace') openReplace();   // ERP → Service Hub → Advance Replacement
      if (e.data.type === 'open-record') openRecordX(e.data.rtype, e.data.id);   // kisi bhi app ka linked record
      if (e.data.type === 'nav') onAppNav(e);     // app ke pages → common sidebar
      if (e.data.type === 'app-badge' && e.data.app) {   // My Space: Company Tasks ke naye (unread) tasks ka count
        S.appBadge = S.appBadge || {}; var bn = Math.max(0, Number(e.data.n) || 0);
        if ((S.appBadge[e.data.app] || 0) !== bn) { S.appBadge[e.data.app] = bn; buildNav(); }
      }
      if (e.data.type === 'go-app' && e.data.app) {   // My Space ka "Cash Ledger →" / "Advance maango →" button
        var gApp = String(e.data.app), gHad = !!S.frames[gApp];
        go('m-' + gApp);
        if (gHad && e.data.page) try { S.frames[gApp].contentWindow.postMessage({ source: 'litpax-suite', type: 'go-page', page: String(e.data.page) }, location.origin); } catch (x) {}   // pehle se khula: seedha us page pe
      }
      // Service Hub ka session server pe gaya → Suite ke token se chupchaap naya token, page reload nahi (Service Hub wahi request dobara chalata hai)
      if (e.data.type === 'svc-renew') {
        var rnSrc = e.source, rnReply = function (ok) { try { rnSrc.postMessage({ source: 'litpax-suite', type: 'svc-renewed', ok: !!ok }, location.origin); } catch (x) {} };
        if (!SUITE.SERVICE_URL || !S.token) rnReply(false);
        else api('SERVICE', 'suiteLogin', { suiteToken: S.token, dev: 'Litpax Suite' }).then(function (r) {
          if (r && r.ok && r.token && SUITE.SERVICE.ROLES[r.role] && r.role === svcRole()) { svcSave(r, r.user || ''); rnReply(true); } else rnReply(false);
        }).catch(function () { rnReply(false); });
      }
      // Service Hub ka session (idle) khatam → Suite ke token se chupchaap naya, warna poora sign out
      if (e.data.type === 'svc-relogin') {
                Promise.all([svcSso(), repCheck()]).then(repOnly).then(function () {
          if (svcRole() && S.frames.service) S.frames.service.src = SUITE.MODULES.service.path;
          else signOut();
        });
      }
    });
    setInterval(function () { if (S.user) refreshBadge(); }, 120000);
    // Ctrl+K → Ask Litpax (sirf Admin)
    document.addEventListener('keydown', function (e) {
      if ((e.ctrlKey || e.metaKey) && String(e.key).toLowerCase() === 'k' && S.user) { e.preventDefault(); openAgent(); }
    });

    if (/^PASTE_/.test(SUITE.ERP_URL || 'PASTE_')) {
      showLogin(); $('#loginError').textContent = 'GAS URLs are not set in config.js'; return;
    }
    var qs = new URLSearchParams(location.search), empTok = qs.get('emp'), goApp = (qs.get('app') || '').toLowerCase();
    if (empTok) {                                             // My Space se aaya — Emp login hi PIN hai, dobara nahi poochna
      try { history.replaceState(null, '', location.pathname); } catch (e) {}
      S.token = '';
      return authApi('suiteEmpLogin', { emp: empTok, app: goApp.toUpperCase() }).then(function (d) {
        d.viaEmp = goApp || 'x';
        return loggedIn(d);
      }).catch(function (e) { showLogin(); $('#loginError').textContent = e.message; });
    }
    var tok = '';
    try { tok = sessionStorage.getItem('suite_token') || ''; } catch (e) {}
    if (empShellOn()) return empStart();                       // My Space (Emp ID + PIN) se aaya → Employee mode (Suite login pe ye saaf ho jaata hai)
    if (!tok) { svcClear(); return showLogin(); }
    S.token = tok;
    authApi('suiteMe').then(function (d) { return Promise.all([svcRole() && svcRole() !== 'replace' ? Promise.resolve() : svcSso(), repCheck(), orgMods(), cfgLoad()]).then(repOnly).then(function () { start(d); }); })
      .catch(function () { signOut(); });
  }
  document.addEventListener('DOMContentLoaded', boot);
