'use strict';
/* SUITE SHELL — Employee mode · shell/core.js ke globals use karta hai · index.html me boot.js se PEHLE load
 * Employee My Space (emp/index.html) me Emp ID + PIN se login karta hai → yahi Suite shell khulta hai,
 * sirf uske apne apps ke saath: My Space · Company Tasks · Cash Ledger. Har app ke pages Suite ke sidebar me
 * (suite-bridge.js), alag header / tabs nahi. Tasks + Cash My Space ke 5-min handoff se bina login ke khulte hain. */

  function empShellOn() {
    try { return !!(sessionStorage.getItem('emp_shell') && sessionStorage.getItem('emp_token') && sessionStorage.getItem('emp_user')); } catch (e) { return false; }
  }
  function empStart() {
    var eu = {}; try { eu = JSON.parse(sessionStorage.getItem('emp_user') || '{}'); } catch (e) {}
    S.emp = true; S.token = ''; S.sessions = {}; S.hidePages = [];
    S.user = { name: eu.name || 'Employee', username: '', roles: [], empId: eu.empId || '' };
    try { sessionStorage.setItem('suite_bridge', JSON.stringify({ hidePages: [] })); } catch (e) {}
    $('#loginScreen').classList.add('hidden');
    $('#appShell').classList.remove('hidden');
    var who = S.user.name;
    $('#userName').innerHTML = '<i class="tu-av av' + avIdx(who) + '">' + esc(ini(who)) + '</i><span class="tu-t"><b>' + esc(who) + '</b>' +
      '<small>' + esc(['Emp ' + S.user.empId, eu.designation].filter(Boolean).join(' · ')) + '</small></span>';
    buildNav();
    var want = location.hash.replace('#', '');
    go(empNavItems().some(function (n) { return n.id === want; }) ? want : 'm-me');
    promoStart();
    empPerson(want);
  }
  /** Org Setup job role → us insaan ke baaki apps (ERP / IMS / Purchase / Service / PLT) bhi isi sidebar me.
   *  My Space ka 2-min pass → Core suiteEmpLogin → person session. Fail → sirf My Space · Tasks · Cash */
  function empPerson(want) {
    var tok = ''; try { tok = sessionStorage.getItem('emp_token') || ''; } catch (e) {}
    if (!tok || !SUITE.EMP_URL) return;
    var had = null; try { had = JSON.parse(sessionStorage.getItem('emp_person') || 'null'); } catch (e) {}
    if (had && had.token && had._t && Date.now() - had._t < 6 * 3600e3) { empApplyPerson(had, want); return; }   // isi tab me pehle mil chuka (reload) → turant
    fetch(SUITE.EMP_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'suiteHandoff', token: tok }) })
      .then(function (r) { return r.json(); })
      .then(function (h) {
        if (!h || !h.ok || !h.handoff) throw new Error((h && (h.message || h.error)) || 'no pass');
        return authApi('suiteEmpLogin', { emp: h.handoff, app: '' });
      })
      .then(function (d) {
        if (!S.emp || !d || !d.token) return;
        try { sessionStorage.setItem('emp_person', JSON.stringify(Object.assign({ _t: Date.now() }, d))); } catch (e) {}   // F5 pe dobara 2 server call na hon
        return empApplyPerson(d, want);
      })
      .catch(function () {});   // Org job role nahi / Core band → My Space · Tasks · Cash hi
  }
  /** suiteEmpLogin ka result lagao → us insaan ke baaki apps sidebar me */
  function empApplyPerson(d, want) {
        S.token = d.token; S.sessions = d.sessions || {}; S.hidePages = d.hidePages || [];
        S.user = Object.assign({}, d.user || {}, { name: S.user.name, empId: S.user.empId });
        try {
          sessionStorage.setItem('suite_token', d.token);
          ['suite_staff', 'suite_staffs', 'erp_staff'].forEach(function (k) { sessionStorage.removeItem(k); });
          if (d.staff) sessionStorage.setItem('suite_staff', JSON.stringify(d.staff));
          if (d.staffs) sessionStorage.setItem('suite_staffs', JSON.stringify(d.staffs));
          if (d.sessions && d.sessions.erp_staff) sessionStorage.setItem('erp_staff', JSON.stringify(d.sessions.erp_staff));
        } catch (e) {}
        applySessions(S.sessions);
        return Promise.all([svcSso(), repCheck(), orgMods(), cfgLoad()]).then(repOnly).then(function () {
          buildNav();
          if (want && want !== S.view && empNavItems().some(function (n) { return n.id === want; })) go(want);   // reload pe wahi app
        });
  }
  function empNavItems() {
    var items = [{ id: 'm-me', sec: 'Apps', label: 'My Space', ic: '☺', mod: 'me' }];
    if (S.token && S.user && S.user.username) {                // person session aa gaya → Org wale apps (sirf modules wale, Admin screens nahi)
      navItemsBase_().forEach(function (n) {
        if (n.mod && ['me', 'tasks', 'cash', 'agent'].indexOf(n.mod) === -1) items.push(n);
      });
    }
    items.push({ id: 'm-tasks', sec: 'Apps', label: SUITE.MODULES.tasks.label, ic: '☑', mod: 'tasks' });
    items.push({ id: 'm-cash', sec: 'Apps', label: SUITE.MODULES.cash.label, ic: '₹', mod: 'cash' });
    try { sessionStorage.setItem('suite_can', items.map(function (x) { return x.id; }).join(',')); } catch (e) {}
    return items;
  }
  /** iframe ka src. Employee mode me Tasks / Cash: pehle My Space se handoff (Emp ID wala 5-min pass), phir khulta hai */
  var EMP_HANDOFF_KEY = { tasks: 'emp_handoff', cash: 'cash_handoff' };
  function empFrameSrc(f, mod) {
    var path = SUITE.MODULES[mod].path;
    if (!S.emp || !EMP_HANDOFF_KEY[mod]) { f.src = path; return; }
    empHandoff().then(function (h) {
      try { sessionStorage.setItem(EMP_HANDOFF_KEY[mod], h); } catch (e) {}
    }).catch(function (e) { toast((e && e.message) || 'Login pass nahi mila', 'bad'); })
      .then(function () { f.src = path; });
  }
  function empHandoff() {
    var tok = ''; try { tok = sessionStorage.getItem('emp_token') || ''; } catch (e) {}
    if (!tok || !SUITE.EMP_URL) return Promise.reject(new Error('My Space session nahi mila'));
    return fetch(SUITE.EMP_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'handoff', token: tok }) })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        if (!d || !d.ok || !d.handoff) {
          var m = (d && (d.message || d.error)) || 'Login pass nahi mila';
          if (/token|session|expired|login/i.test(m)) { empSignOut(); }
          throw new Error(m);
        }
        return d.handoff;
      });
  }
  function empSignOut() {
    try { ['emp_token', 'emp_user', 'emp_shell', 'emp_handoff', 'cash_handoff', 'suite_bridge', 'suite_can', 'suite_token', 'emp_person', 'ocl_session', 'ocl_boot'].concat(SESSION_KEYS, STAFF_KEYS).forEach(function (k) { sessionStorage.removeItem(k); }); } catch (e) {}
    svcClear();
    S.emp = false; S.user = null;
    location.href = 'emp/index.html';
  }
