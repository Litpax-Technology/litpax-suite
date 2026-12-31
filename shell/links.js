'use strict';
/* SUITE SHELL — Linked records: kisi bhi app se record kholo · shell/core.js ke globals use karta hai · index.html me isi order me load */

  /* ---------- LINKED RECORDS: kisi bhi app se "ye record kholo" → sahi app + record ----------
   * customer / order / lead → ERP · ticket / case (Advance Replacement) → Service Hub */
  var REC_APP = { customer: 'erp', order: 'erp', lead: 'erp', page: 'erp', ticket: 'service', 'case': 'service' };
  function openRecordX(rtype, id) {
    var mod = REC_APP[rtype];
    if (!mod || !id) return;
    if (!navItems().some(function (x) { return x.id === 'm-' + mod; })) return toast('You do not have access to this record', 'bad');
    var had = !!S.frames[mod];
    try { sessionStorage.setItem('suite_open', JSON.stringify({ app: mod, rtype: rtype, id: String(id), t: Date.now() })); } catch (e) {}
    go('m-' + mod);   // frame pehli baar bana to app khud suite_open padh ke record kholega
    if (had) try { S.frames[mod].contentWindow.postMessage({ source: 'litpax-suite', type: 'open-record', rtype: rtype, id: String(id) }, location.origin); } catch (e) {}
  }
  /** ERP "Advance Battery Replacement" → Service Hub → Advance Replacement tab */
  function openReplace() {
    if (!S.rep || !svcRole()) return toast('No access to Advance Replacement — ask the Admin', 'bad');
    var had = !!S.frames.service;
    go('m-service');
    if (!had) { S.frames.service.src = SUITE.MODULES.service.path + '#replace'; return; }
    try { S.frames.service.contentWindow.postMessage({ source: 'litpax-suite', type: 'nav-go', k: 'replace' }, location.origin); } catch (e) {}
  }
  function svcSave(r, un) {
    try {
      sessionStorage.setItem('hub_role', r.role); sessionStorage.setItem('hub_token', r.token); sessionStorage.setItem('hub_user', un.toLowerCase());
      if (r.idleMin != null) sessionStorage.setItem('hub_idle', String(r.idleMin));
    } catch (e) {}
  }
  function svcClear() { try { HUB_KEYS.forEach(function (k) { sessionStorage.removeItem(k); }); } catch (e) {} }   // Service Hub login sirf is tab ka (doosre tab ka login/logout ise nahi chhedta)
  function svcRole() {
    try { return sessionStorage.getItem('hub_token') ? (sessionStorage.getItem('hub_role') || '') : ''; } catch (e) { return ''; }
  }
  function signOut() {
    if (S.emp) return empSignOut();                           // Employee mode → My Space login
    var htk = ''; try { htk = sessionStorage.getItem('hub_token') || ''; } catch (e) {}
    if (htk && svcRole() !== 'replace') api('SERVICE', 'logout', { token: htk }).catch(function () {});
    try { SESSION_KEYS.concat(['suite_token', 'via_emp', 'via_emp_go', 'ocl_session', 'ocl_boot'], STAFF_KEYS).forEach(function (k) { sessionStorage.removeItem(k); }); localStorage.removeItem('erp_user'); } catch (e) {}
    svcClear();
    try { sessionStorage.removeItem('rep_ok'); sessionStorage.removeItem('rep_prefill'); } catch (e) {}
    promoStop();
    S.token = ''; S.user = null; S.rep = null;
    Object.keys(S.frames).forEach(function (k) { S.frames[k].remove(); });
    S.frames = {}; S.appNav = {}; S.open = {}; S.apr = 0;
    if ($('#snSearch')) $('#snSearch').value = '';
    $$('.view').forEach(function (v) { v.classList.add('hidden'); });
    showLogin();
  }

  /** Har module ka apna session key — unke apne login jaisa hi */
  function applySessions(s) {
    try {
      SESSION_KEYS.forEach(function (k) { sessionStorage.removeItem(k); });
      if (s.erp_user) sessionStorage.setItem('erp_user', JSON.stringify(s.erp_user));
      if (s.ims) { sessionStorage.setItem('lpx_role', s.ims.role); sessionStorage.setItem('lpx_name', s.ims.name); }
      if (s.sms_session) sessionStorage.setItem('sms_session', JSON.stringify(s.sms_session));
      if (s.plt_sup) sessionStorage.setItem('plt_sup', s.plt_sup);
      var jr = (S.user && S.user.roles) || [];
      sessionStorage.setItem('plt_role', jr.indexOf('Admin') !== -1 ? 'Admin' : jr.indexOf('Production') !== -1 ? 'Supervisor' : jr.indexOf('Dispatch') !== -1 ? 'Dispatch' : '');
      sessionStorage.setItem('suite_bridge', JSON.stringify({ hidePages: S.hidePages }));
    } catch (e) {}
    var w = $('#sessionWarn');
    if (s.errors && s.errors.length) { w.textContent = '⚠ ' + s.errors.length + ' app sign-in issue'; w.title = s.errors.join('\n'); w.classList.remove('hidden'); }
    else w.classList.add('hidden');
  }

  function start(d) {
    S.user = d.user; S.sessions = d.sessions || {}; S.hidePages = d.hidePages || [];
    // Dispatch job → ERP ka sirf Dispatch page (backend ne ERP session na bheja ho tab bhi)
    if (!(S.sessions.erp_user && S.sessions.erp_user.role) && (S.user.roles || []).indexOf('Dispatch') !== -1) {
      S.sessions.erp_user = { name: S.user.name, username: S.user.username, role: 'Dispatch' };
    }
    applySessions(S.sessions);
    $('#loginScreen').classList.add('hidden');
    $('#appShell').classList.remove('hidden');
    var me = null; try { me = JSON.parse(sessionStorage.getItem('suite_staff') || 'null'); } catch (e) {}   // PIN se aaya insaan
    var who = me ? me.name : S.user.name;
    if (d.person) me = { name: d.person.name, team: [d.person.dept, d.person.role].filter(Boolean).join(' · ') || 'Staff', id: d.person.empId };   // Org job role wala insaan
    $('#userName').innerHTML = '<i class="tu-av av' + avIdx(who) + '">' + esc(ini(who)) + '</i><span class="tu-t"><b>' + esc(who) + '</b>' +
      '<small>' + esc(me ? (me.team === 'System Incharge' ? 'Store' : me.team) + ' · ' + me.id : (S.user.roles || []).slice(0, 2).join(' · ') || S.user.username) + '</small></span>';
    buildNav();
    var want = location.hash.replace('#', '');
    if (!want) { try { var vg = sessionStorage.getItem('via_emp_go'); if (vg && vg !== 'x') { sessionStorage.removeItem('via_emp_go'); want = 'm-' + vg; } } catch (e) {} }   // My Space ke button se seedha us app me
    var first = navItems().filter(function (n) { return n.id !== 'accounts'; })[0] || {};   // Accounts upar hai, par login pe apna app khule
    go(navItems().some(function (n) { return n.id === want; }) ? want : first.id);
    refreshBadge();
    promoStart();
  }
