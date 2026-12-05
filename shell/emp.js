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
  }
  function empNavItems() {
    var items = [
      { id: 'm-me', sec: 'Apps', label: 'My Space', ic: '☺', mod: 'me' },
      { id: 'm-tasks', sec: 'Apps', label: SUITE.MODULES.tasks.label, ic: '☑', mod: 'tasks' },
      { id: 'm-cash', sec: 'Apps', label: SUITE.MODULES.cash.label, ic: '₹', mod: 'cash' }
    ];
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
    try { ['emp_token', 'emp_user', 'emp_shell', 'emp_handoff', 'cash_handoff', 'suite_bridge', 'suite_can'].forEach(function (k) { sessionStorage.removeItem(k); }); } catch (e) {}
    S.emp = false; S.user = null;
    location.href = 'emp/index.html';
  }
