/* My Space — employee dashboard + employee access (JSON POST to Employee GAS) · Advance: Cash Ledger → My Advance */
(function () {
  'use strict';
  var CFG = window.CONFIG || {};
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var inSuite = window.parent !== window;
  var inShell = false;   // Suite shell ke andar (Employee mode) — parent = Suite ka index, My Space page nahi
  try { inShell = inSuite && !/\/emp\//.test(window.parent.location.pathname); } catch (e) {}
  var SKEL = '<div class="skel"><i></i><i></i><i></i></div>';
  var S = { token: '', mode: '', user: null, tab: '', dash: null };

  /* ---------- helpers ---------- */
  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function pick(o, keys) { for (var i = 0; i < keys.length; i++) { if (o && o[keys[i]] != null && o[keys[i]] !== '') return o[keys[i]]; } return ''; }
  function money(n) { n = Number(n); return isNaN(n) ? '—' : '₹' + n.toLocaleString('en-IN', { maximumFractionDigits: 0 }); }
  function dt(v) {
    if (!v) return '—'; var d = new Date(v);
    return isNaN(d) ? esc(v) : d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  }
  function toast(msg, bad) {
    var t = $('#toast'); t.textContent = msg; t.className = 'toast show' + (bad ? ' bad' : '');
    clearTimeout(toast._t); toast._t = setTimeout(function () { t.className = 'toast'; }, 3200);
  }
  function busy(btn, on, txt) { if (!btn) return; if (on) { btn._t = btn.innerHTML; btn.textContent = txt || 'Please wait…'; } else if (btn._t) btn.innerHTML = btn._t; btn.disabled = !!on; }
  function chipFor(st) {
    var c = /given|recovered|approved/i.test(st) ? 'ok' : /reject|cancel/i.test(st) ? 'bad' : /pending/i.test(st) ? 'warn' : '';
    return '<span class="chip ' + c + '">' + esc(st || '—') + '</span>';
  }

  /* ---------- API ---------- */
  function api(action, data, useSuiteToken) {
    var body = Object.assign({ action: action }, data || {});
    var tok = useSuiteToken ? sessionStorage.getItem('suite_token') : S.token;
    if (tok) body.token = tok;
    var ctl = window.AbortController ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctl) ctl.abort(); }, CFG.TIMEOUT_MS || 25000);
    return fetch(CFG.API_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body), signal: ctl ? ctl.signal : undefined })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        clearTimeout(timer);
        if (!d || !d.ok) {
          var e = new Error((d && (d.message || d.error)) || 'Request failed'); e.code = d && d.error; e.data = d;
          if (/token|session|expired|unauth|login|sign in/i.test((d && (d.error + ' ' + d.message)) || '') && !useSuiteToken) { e.auth = true; }
          throw e;
        }
        return d;
      }, function (e) { clearTimeout(timer); throw new Error(e && e.name === 'AbortError' ? 'Server slow hai, dobara try karo' : 'Network error — internet check karo'); });
  }
  function call(action, data) {   // staff mode me Suite token, employee mode me employee token
    return api(action, data, S.mode === 'staff').catch(function (e) { if (e.auth) { toast('Session expire ho gaya', true); signOut(true); } throw e; });
  }

  /* ---------- boot ---------- */
  function boot() {
    if (!CFG.API_URL) { $('#loginView').classList.remove('hidden'); $('#loginErr').textContent = 'EMP_URL config.js me set nahi hai'; return; }
    if (inSuite) document.body.classList.add('in-suite');
    var et = sessionStorage.getItem('emp_token'), eu = null;
    try { eu = JSON.parse(sessionStorage.getItem('emp_user') || 'null'); } catch (e) {}
    if (et && eu && !inSuite) return toShell();               // akela khola + login hai → Suite shell me
    if (et && eu) { S.token = et; S.user = eu; S.mode = 'emp'; return enter(); }
    if (inSuite && sessionStorage.getItem('suite_token')) { S.mode = 'staff'; return enter(); }
    showLogin();
  }
  function showLogin() {
    $('#appView').classList.add('hidden'); $('#loginView').classList.remove('hidden');
    $('#loginForm').classList.remove('hidden'); $('#setupForm').classList.add('hidden');
    $('#lgHello').textContent = 'Welcome back';
    $('#lgTitle').textContent = 'Sign in to My Space'; $('#lgSub').textContent = 'Enter your Employee ID and 4-digit PIN.';
    ['pin', 'pin1', 'pin2'].forEach(function (id) { $('#' + id).value = ''; pinDraw(id); });
    setTimeout(function () { $('#emp').focus(); }, 50);
  }

  /* ---------- PIN boxes (4 alag box; asli input upar invisible) ---------- */
  function pinBox(id) { return document.querySelector('.pinbox[data-pin="' + id + '"]'); }
  function pinDraw(id) {
    var box = pinBox(id), inp = $('#' + id); if (!box || !inp) return;
    var v = inp.value, show = inp.type === 'text', cells = box.querySelectorAll('span');
    for (var i = 0; i < cells.length; i++) {
      var c = cells[i], f = i < v.length;
      c.className = (f ? 'f' + (show ? '' : ' dot') : '') + (i === Math.min(v.length, 3) ? ' cur' : '');
      c.textContent = f && show ? v.charAt(i) : '';
    }
  }
  function pinBad(id) { var b = pinBox(id); if (!b) return; b.classList.remove('bad'); void b.offsetWidth; b.classList.add('bad'); setTimeout(function () { b.classList.remove('bad'); }, 600); }
  ['pin', 'pin1', 'pin2'].forEach(function (id) {
    var inp = $('#' + id), box = pinBox(id); if (!inp || !box) return;
    inp.addEventListener('input', function (e) {
      inp.value = inp.value.replace(/\D/g, '').slice(0, 4); pinDraw(id);
      if (id === 'pin') $('#loginErr').textContent = ''; else $('#setupErr').textContent = '';
      if (inp.value.length === 4) {
        if (id === 'pin' && $('#emp').value.trim() && e.inputType === 'insertText') $('#loginBtn').click();   // khud type kiya → seedha sign in (browser autofill pe nahi)
        else if (id === 'pin1') $('#pin2').focus();
      }
    });
    inp.addEventListener('focus', function () { box.classList.add('focus'); pinDraw(id); });
    inp.addEventListener('blur', function () { box.classList.remove('focus'); });
  });
  Array.prototype.forEach.call(document.querySelectorAll('[data-eye]'), function (b) {
    b.addEventListener('click', function () {
      var ids = b.dataset.eye.split(','), show = $('#' + ids[0]).type === 'password';
      ids.forEach(function (id) { $('#' + id).type = show ? 'text' : 'password'; pinDraw(id); });
      b.textContent = show ? 'Hide' : 'Show';
    });
  });
  $('#emp').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); $('#pin').focus(); } });
  (function heroTilt() {                                            // login hero: mouse ke saath halka 3D tilt (Suite jaisa)
    var h = $('#lgHero'); if (!h || !window.matchMedia || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    h.addEventListener('mousemove', function (e) {
      var r = h.getBoundingClientRect();
      h.style.setProperty('--mx', (((e.clientX - r.left) / r.width) - .5).toFixed(3));
      h.style.setProperty('--my', (((e.clientY - r.top) / r.height) - .5).toFixed(3));
    });
    h.addEventListener('mouseleave', function () { h.style.setProperty('--mx', 0); h.style.setProperty('--my', 0); });
  })();
  /* ---- FAST: pichhla data is browser me (sirf isi employee ka) → screen turant, peeche se naya ---- */
  function fastKey(k) { return 'emp_fast_' + k + '_' + ((S.user && S.user.empId) || 'x'); }
  function fastGet(k) { try { var v = JSON.parse(localStorage.getItem(fastKey(k)) || 'null'); return v && v.d; } catch (e) { return null; } }
  function fastPut(k, d) { try { localStorage.setItem(fastKey(k), JSON.stringify({ t: Date.now(), d: d })); } catch (e) {} }
  function fastClear() { try { Object.keys(localStorage).forEach(function (k) { if (k.indexOf('emp_fast_') === 0) localStorage.removeItem(k); }); } catch (e) {} }
  function signOut(silent) {
    fastClear();
    ['emp_token', 'emp_user'].forEach(function (k) { sessionStorage.removeItem(k); });
    S.token = ''; S.user = null; S.dash = null;
    if (S.mode === 'staff' || inShell) { try { window.parent.postMessage({ source: 'litpax-suite', type: 'logout' }, location.origin); } catch (e) {} return; }
    showLogin();
  }

  /* ---------- login / PIN setup ---------- */
  $('#loginForm').addEventListener('submit', function (ev) {
    ev.preventDefault();
    var emp = $('#emp').value.trim(), pin = $('#pin').value.trim(), err = $('#loginErr'), btn = $('#loginBtn');
    err.textContent = '';
    if (!emp) { err.textContent = 'Enter your Employee ID'; $('#emp').focus(); return; }
    busy(btn, true, 'Signing in…');
    api('empLogin', { emp: emp, pin: pin }).then(function (d) {
      busy(btn, false);
      if (d.needSetup) { return startSetup(emp, d); }
      done(d);
    }).catch(function (e) {
      busy(btn, false);
      if ((e.data && e.data.needSetup) || /need.?setup|first time|set your pin/i.test((e.code || '') + ' ' + e.message)) return startSetup(emp, e.data);   // PIN abhi set nahi → setup screen
      err.textContent = e.message; $('#pin').value = ''; pinDraw('pin'); pinBad('pin');
    });
  });
  function startSetup(emp, d) {
    S._setupEmp = emp; S._setupOpen = !!(d && d.open);           // activateAllEmployees(): code ki zaroorat nahi
    $('#loginForm').classList.add('hidden'); $('#setupForm').classList.remove('hidden');
    $('#lgHello').textContent = 'First time';
    $('#lgTitle').textContent = 'Set your PIN'; $('#lgSub').textContent = 'Employee ID ' + emp + ' · choose a 4-digit PIN you will remember.';
    $('#verifyWrap').classList.toggle('hidden', S._setupOpen);
    $('#setupNote').classList.toggle('hidden', S._setupOpen);      // subtitle hi kaafi hai
    (S._setupOpen ? $('#pin1') : $('#verify')).focus();
  }
  $('#setupBack').addEventListener('click', showLogin);
  $('#setupForm').addEventListener('submit', function (ev) {
    ev.preventDefault();
    var v = $('#verify').value.trim(), p1 = $('#pin1').value.trim(), p2 = $('#pin2').value.trim(), err = $('#setupErr'), btn = $('#setupBtn');
    err.textContent = '';
    if (!/^\d{4}$/.test(p1)) { err.textContent = 'PIN must be 4 digits'; pinBad('pin1'); return; }
    if (p1 !== p2) { err.textContent = 'PINs do not match'; $('#pin2').value = ''; pinDraw('pin2'); pinBad('pin2'); return; }
    var data = { emp: S._setupEmp, pin: p1 };
    if (!S._setupOpen) {
      if (!v) { err.textContent = 'Enter the one-time code or the last 4 digits of your mobile'; return; }
      if (/^\d{6}$/.test(v)) data.code = v; else data.mobile4 = v;
    }
    busy(btn, true, 'Saving…');
    api('setPin', data).then(function (d) { busy(btn, false); done(d); })
      .catch(function (e) { busy(btn, false); err.textContent = e.message; });
  });
  function done(d) {
    S.token = d.token; S.user = d.user; S.mode = 'emp';
    try { sessionStorage.setItem('emp_token', d.token); sessionStorage.setItem('emp_user', JSON.stringify(d.user)); } catch (e) {}
    ['pin', 'pin1', 'pin2', 'verify'].forEach(function (i) { $('#' + i).value = ''; });
    if (!inSuite) return toShell();
    enter();
  }
  /** Employee ka ghar ab Suite shell hai (ek sidebar: My Space · Tasks · Cash Ledger) */
  function toShell() {
    try {
      sessionStorage.setItem('emp_shell', '1');
      ['suite_token', 'via_emp', 'via_emp_go', 'suite_staff', 'erp_staff', 'suite_mods', 'emp_person'].forEach(function (k) { sessionStorage.removeItem(k); });   // pichhla Suite login nahi — ab ye employee
    } catch (e) {}
    location.href = '../index.html#m-me';
  }

  /* ---------- shell ---------- */
  function enter() {
    $('#loginView').classList.add('hidden'); $('#appView').classList.remove('hidden');
    if (S.mode === 'staff') {
      $('#hello').textContent = 'Employees'; $('#whoSub').textContent = 'Team & employee access';
      $('#outBtn').classList.add('hidden');
      tabs(['team', 'access'], 'team');
      return lgTabs();
    }
    var u = S.user || {};
    $('#hello').textContent = 'Hi, ' + (u.name || 'Employee');
    $('#whoSub').textContent = ['Emp ' + u.empId, u.designation, u.department].filter(Boolean).join(' · ');
    $('#outBtn').classList.toggle('hidden', inShell);
    tabs((inShell ? ['home'] : ['home', 'tasks', 'cash']).concat(['leaves', 'gatepass']), 'home');
    lgTabs();
    taskNew(); if (!S.tnTimer) S.tnTimer = setInterval(taskNew, 120000);
  }
  /* Company Tasks: naye assign hue / @mention (unread) ka count → Suite sidebar ke "Company Tasks" par badge (aur Tasks tab par) */
  function taskNew() {
    if (S.mode !== 'emp') return;
    if (S.taskNew === undefined) { var tc = fastGet('tn'); if (tc != null) { S.taskNew = tc; tnBadge(); } }
    call('taskNew').then(function (r) {
      S.taskNew = r.unread || 0; fastPut('tn', S.taskNew);
      try { window.parent.postMessage({ source: 'litpax-suite', type: 'app-badge', app: 'tasks', n: S.taskNew }, location.origin); } catch (e) {}
      tnBadge();
    }).catch(function () {});
  }
  function tnBadge() {
    var b = document.querySelector('.tab[data-t="tasks"]');
    if (b) b.innerHTML = TAB_L.tasks + (S.taskNew ? ' <span class="count">' + S.taskNew + '</span>' : '');
  }
  var TAB_L = { home: 'Dashboard', access: 'Employee Access', team: 'Team', tasks: 'Tasks', cash: 'Cash Ledger',
    leaves: 'Leaves', gatepass: 'Gate Pass', approvals: 'Approvals', gate: 'Gate' };
  /* Leaves + Gate Pass (leavegate.js): Approvals / Gate tab sirf jinko server haan bole · count badge */
  /* Leaves / Gate Pass / Approvals / Gate — modules/<naam>/<naam>.js (window.EMP_MODS) · common helpers yahan (LGH) */
  function ymd(d) { d = d || new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function dmy(v) {
    if (!v) return '—'; var d = new Date(String(v).slice(0, 10) + 'T00:00:00');
    return isNaN(d) ? esc(v) : d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  }
  function tm(v) { return v ? esc(String(v).slice(11, 16)) : '—'; }
  function hm12(v) {
    if (!v) return '—'; var p = String(v).split(':'), h = Number(p[0]);
    return ((h % 12) || 12) + ':' + p[1] + (h < 12 ? ' AM' : ' PM');
  }
  function ref() { return 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function chip(st) {
    var c = /approved|returned/i.test(st) ? 'ok' : /reject|cancel/i.test(st) ? 'bad' : /pending|out/i.test(st) ? 'warn' : '';
    return '<span class="chip ' + c + '">' + esc(st || '—') + '</span>';
  }
  function late(min) { return min ? '<span class="chip bad">' + (min >= 60 ? Math.floor(min / 60) + 'h ' + (min % 60) + 'm' : min + ' min') + ' late</span>' : '<span class="chip ok">On time</span>'; }
  function opts(list, ph) { return '<option value="">' + esc(ph) + '</option>' + list.map(function (v) { return '<option>' + esc(v) + '</option>'; }).join(''); }
  function empty(t) { return '<div class="card empty">' + esc(t) + '</div>'; }
  function leaveWhen(l) { return dmy(l.from) + (l.to && l.to !== l.from ? ' → ' + dmy(l.to) : '') + ' · ' + (l.half ? 'Half day' : l.days + ' day' + (l.days === 1 ? '' : 's')); }
  function decided(x) {
    if (!x.by) return '';
    var st = /^(out|returned)$/i.test(x.status) ? 'Approved' : x.status;          // gate pass OUT/IN ke baad bhi "Approved by"
    return '<div class="req-m">' + esc(st) + ' by ' + esc(x.by) + (x.at ? ' · ' + dmy(x.at) + ' ' + tm(x.at) : '') + '</div>' +
      (x.note ? '<div class="req-note">' + esc(x.note) + '</div>' : '');
  }

  function cancel(m, kind, id, again) {
    ask('Cancel this request?', 'It will be withdrawn. You can apply again later.', null, function (_, close) {
      call('lgCancel', { kind: kind, id: id }).then(function () { close(); toast('Request cancelled'); lgTabs(); again(m); })
        .catch(function (x) { toast(x.message, true); });
    }, 'Cancel request');
  }
  var LGH = { call: function (a, d) { return call(a, d); }, esc: esc, toast: toast, busy: busy, SKEL: SKEL, $: $,
    ask: function () { return ask.apply(null, arguments); }, refresh: function () { lgTabs(); },
    ymd: ymd, dmy: dmy, tm: tm, hm12: hm12, ref: ref, chip: chip, late: late, opts: opts, fail: fail, empty: empty,
    leaveWhen: leaveWhen, decided: decided, cancel: cancel };
  var LG = {};
  Object.keys(window.EMP_MODS || {}).forEach(function (k) { LG[k] = window.EMP_MODS[k](LGH); });
  function lgTabs() {
    if (!Object.keys(LG).length) return;
    var lgApply = function (r) {
      var base = (S.tabList || []).filter(function (t) { return t !== 'approvals' && t !== 'gate'; });
      if (r.can.approve) base.push('approvals');
      if (r.can.gate) base.push('gate');
      tabs(base, S.tab, true);
      var badge = function (t, n) { var b = document.querySelector('.tab[data-t="' + t + '"]'); if (b && n) b.innerHTML = TAB_L[t] + ' <span class="count">' + n + '</span>'; };
      badge('approvals', r.counts.toApprove); badge('gate', r.counts.toOut + r.counts.outNow); tnBadge();
    };
    var lc = fastGet('lg'); if (lc && lc.can) lgApply(lc);
    call('lgCan').then(function (r) { fastPut('lg', r); lgApply(r); }).catch(function () {});
  }
  function tabs(list, cur, keep) {
    S.tabList = list;
    $('#tabs').innerHTML = list.map(function (t) {
      return '<button class="tab" data-t="' + t + '" data-nav="' + t + '">' + TAB_L[t] + '</button>';
    }).join('');
    if (!keep) go(cur); else mark();
  }
  function mark() { [].forEach.call(document.querySelectorAll('.tab'), function (b) { b.classList.toggle('on', b.dataset.t === S.tab); b.classList.toggle('active', b.dataset.t === S.tab); }); }
  $('#tabs').addEventListener('click', function (e) { var b = e.target.closest('.tab'); if (b) go(b.dataset.t); });
  $('#outBtn').addEventListener('click', function () { signOut(); });
  function go(t, cashPage) {
    if (t === 'cash') { try { sessionStorage.setItem('cash_go', cashPage || ''); } catch (e) {} }   // Cash Ledger seedha us page pe (My Advance)
    if (inShell && (t === 'tasks' || t === 'cash')) { try { window.parent.postMessage({ source: 'litpax-suite', type: 'go-app', app: t, page: t === 'cash' ? (cashPage || '') : '' }, location.origin); } catch (e) {} return; }
    S.tab = t; mark();
    var m = $('#main'); m.onclick = function (e) { var ak = e.target.closest('[data-ack]'); if (ak) return ackDo(ak); var ob = e.target.closest('[data-openapp]'); if (ob) return openApp(ob.dataset.openapp, ob); var b = e.target.closest('[data-go]'); if (b) go(b.dataset.go, b.dataset.page); }; m.classList.toggle('wide', t === 'tasks' || t === 'cash'); m.innerHTML = SKEL;
    m.onclick = LG && LG[t] ? null : m.onclick;
    ({ home: viewHome, tasks: viewTasks, cash: viewCash, access: viewAccess, team: viewTeam,
      leaves: LG && LG.leaves, gatepass: LG && LG.gatepass, approvals: LG && LG.approvals, gate: LG && LG.gate })[t](m);
  }
  /** My Space → Suite me bina dobara login ke (2-min signed token) */
  function openApp(app, btn) {
    btn.disabled = true;
    call('suiteHandoff').then(function (r) {
      (inShell ? window.top : window).location.href = new URL('../index.html?emp=' + encodeURIComponent(r.handoff) + '&app=' + encodeURIComponent(app), location.href).href;
    }).catch(function (e) { btn.disabled = false; toast(e.message || 'Nahi khul paya', true); });
  }
  function fail(m, e) { m.innerHTML = '<div class="card empty">' + esc(e.message) + '</div>'; }

  /* ---------- dashboard ---------- */
  function loadDash() {   // dono ek saath (pehle ek ke baad ek tha)
    var org = call('orgMine').catch(function () { return null; });   // Org role card optional
    var ack = S.mode === 'emp' ? call('outAckMine').catch(function () { return null; }) : Promise.resolve(null);   // IMS se mila material (confirm karna)
    return call('myDashboard').then(function (d) {
      S.dash = d;
      return Promise.all([org, ack]).then(function (x) { if (x[0]) d.org = x[0]; if (x[1]) d.outAck = x[1]; fastPut('dash', d); return d; });
    });
  }
  function section(title, body, act) { return '<div class="sec-h"><div class="sec-t">' + esc(title) + '</div>' + (act || '') + '</div>' + body; }
  function unavail(x) { return x && x.unavailable ? '<div class="card unavail">' + esc(x.message || 'Abhi available nahi') + '</div>' : ''; }
  function kpi(k, v, cls) { return '<div class="kpi ' + (cls || '') + '"><div class="k">' + esc(k) + '</div><div class="v">' + v + '</div></div>'; }

  function dashHtml(d, own) {
      var p = d.profile || {}, h = '';
      var nm = p.name || (S.user && S.user.name) || 'Employee', ini = nm.split(/\s+/).slice(0, 2).map(function (w) { return w.charAt(0); }).join('').toUpperCase();
      var meta = ['Emp ' + (p.empId || (S.user && S.user.empId)), p.designation, p.department, p.manager ? 'Reports to ' + p.manager : '', p.phone].filter(Boolean).map(esc).join(' · ');
      h += '<div class="hero"><div class="av">' + esc(ini) + '</div><div class="hero-t"><div class="hn">' + esc(nm) + '</div><div class="hs">' + meta + '</div></div>' +
        (own ? '<button class="btn sm" data-go="cash" data-page="myadvance" type="button">Request advance →</button>' : '') + '</div>';
      if (d.org && d.org.role) h += '<div class="card" style="padding:12px 16px;margin:0 0 12px"><div class="req-m">Where I work</div><div style="font-weight:600;margin-top:2px">' +
        esc(d.org.role) + (d.org.dept ? ' <span style="font-weight:400;opacity:.7">· ' + esc(d.org.dept) + '</span>' : '') + '</div></div>';
      var oa = d.outAck;
      if (own && oa && (oa.pending || []).length) {
        h += section('Material to confirm', '<div class="card"><div class="tbl-wrap"><table><thead><tr><th>Date</th><th>Items</th><th>Given by</th><th></th></tr></thead><tbody>' +
          oa.pending.map(function (x) {
            return '<tr><td>' + esc(x.date) + '</td><td>' + esc(x.items) + '<div class="req-m">' + esc([x.dept, x.purpose].filter(Boolean).join(' · ')) + '</div></td><td>' + esc(x.handled || x.by || '—') + '</td>' +
              '<td class="r" style="white-space:nowrap"><button class="btn sm" type="button" data-ack="received" data-batch="' + esc(x.batch) + '">✓ Received</button> ' +
              '<button class="btn ghost sm" type="button" data-ack="not" data-batch="' + esc(x.batch) + '">✗ Not received</button></td></tr>';
          }).join('') + '</tbody></table></div></div>');
      }
      var APPN = { ERP: 'ERP', IMS: 'Inventory (IMS)', SOMS: 'Store orders (SOMS)', SERVICE: 'Service Hub' };
      if (own && d.apps && !d.apps.unavailable && d.apps.length) h += '<div class="card" style="padding:12px 16px;margin:0 0 12px"><div class="req-m">Meri apps</div><div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:8px">' +
        d.apps.map(function (a) { return '<button class="btn sm" type="button" data-openapp="' + esc(a.app) + '">' + esc(APPN[a.app] || a.app) + ' · ' + esc(a.team) + ' →</button>'; }).join('') + '</div></div>';

      var sl = d.sales;
      if (sl && !sl.unavailable && sl.team) {
        var sr = (sl.recent || []).map(function (x) {
          return '<tr><td class="mono">' + esc(x.id) + '</td><td>' + esc(String(x.date).slice(0, 10)) + '</td><td>' + esc(x.customer) + '</td><td class="r">' + money(x.value) + '</td><td>' + chipFor(x.status) + '</td></tr>';
        }).join('');
        h += section('ERP · ' + sl.team + ' (' + sl.salesName + ')', '<div class="grid">' + kpi('My orders', sl.orders) + kpi('Open orders', sl.open, sl.open ? 'warn' : '') +
          kpi('This month', sl.monthOrders + ' · ' + money(sl.monthValue)) + kpi('Total value', money(sl.value)) + '</div>' +
          '<div class="card" style="margin-top:12px"><div class="tbl-wrap"><table><thead><tr><th>Order</th><th>Date</th><th>Customer</th><th class="r">Value</th><th>Status</th></tr></thead><tbody>' + (sr || '<tr><td colspan="5" class="empty">Is naam pe koi order nahi mila — Sales Name check karo</td></tr>') + '</tbody></table></div></div>');
      }
      var w = d.work;
      if (w && !w.unavailable && (w.month || (w.recent || []).length)) {
        var apps = Object.keys(w.byApp || {}).sort(function (x, y) { return w.byApp[y] - w.byApp[x]; }).map(function (k) { return '<span class="chip">' + esc(k) + ' · ' + esc(w.byApp[k]) + '</span>'; }).join(' ');
        var wr = (w.recent || []).map(function (x) {
          return '<tr><td>' + esc(String(x.time).slice(5, 16)) + '</td><td>' + esc(x.app) + '</td><td>' + esc([x.action, x.record, x.party].filter(Boolean).join(' · ')) + '</td><td class="r">' + (x.amount !== '' ? money(x.amount) : '') + '</td></tr>';
        }).join('');
        h += section('My work in Suite', '<div class="grid">' + kpi('Today', w.today || 0) + kpi('This week', w.week || 0) + kpi('This month', w.month || 0, 'ok') + '</div>' +
          (apps ? '<div style="margin:10px 0 0">' + apps + '</div>' : '') +
          '<div class="card" style="margin-top:12px"><div class="tbl-wrap"><table><thead><tr><th>When</th><th>App</th><th>What</th><th class="r">Amount</th></tr></thead><tbody>' + (wr || '<tr><td colspan="4" class="empty">Abhi kuch nahi</td></tr>') + '</tbody></table></div></div>');
      }
      var cs = d.cash;
      if (cs && !cs.unavailable && (cs.openEntries || cs.pending || cs.monthSpent || (cs.tickets && cs.tickets.open))) {
        var tk = (cs.tickets && cs.tickets.list || []).map(function (x) {
          return '<tr><td class="mono">' + esc(x.id) + '</td><td>' + esc(x.customer) + '</td><td>' + chipFor(x.status) + '</td><td>' + esc(x.priority) + '</td></tr>';
        }).join('');
        h += section('Cash & field tickets', '<div class="grid">' + kpi(cs.net < 0 ? 'Company owes me' : 'Cash in hand', money(Math.abs(cs.net)), cs.net < 0 ? 'warn' : '') +
          kpi('Waiting for Owner', cs.pending || 0, cs.pending ? 'warn' : '') + kpi('Spent this month', money(cs.monthSpent)) + kpi('Open tickets', (cs.tickets && cs.tickets.open) || 0) + '</div>' +
          (tk ? '<div class="card" style="margin-top:12px"><div class="tbl-wrap"><table><thead><tr><th>Ticket</th><th>Customer</th><th>Status</th><th>Priority</th></tr></thead><tbody>' + tk + '</tbody></table></div></div>' : ''));
      }

      var kp = d.kpa;
      if (kp && !kp.unavailable && kp.configured) {
        var kr = (kp.items || []).map(function (x) {
          var bar = x.pct === null ? '<span class="muted">data nahi</span>' : '<div style="background:#e9ecef;border-radius:6px;height:8px;min-width:90px"><div style="width:' + x.pct + '%;height:8px;border-radius:6px;background:' + (x.pct >= 80 ? '#2e7d32' : x.pct >= 50 ? '#f9a825' : '#c62828') + '"></div></div>';
          return '<tr><td>' + esc(x.name) + '</td><td class="r">' + (x.achieved === null ? '—' : esc(x.achieved)) + ' / ' + esc(x.target) + '</td><td>' + bar + '</td><td class="r">' + (x.pct === null ? '—' : esc(x.pct) + '%') + '</td><td class="r">' + esc(x.weight) + '</td></tr>';
        }).join('');
        h += section('My Scorecard · ' + esc(kp.month), '<div class="grid">' + kpi('Overall score', kp.score === null ? '—' : kp.score + '%', kp.score === null ? '' : kp.score >= 80 ? 'ok' : kp.score >= 50 ? 'warn' : 'bad') + '</div>' +
          '<div class="card" style="margin-top:12px"><div class="tbl-wrap"><table><thead><tr><th>KPA</th><th class="r">Achieved / Target</th><th>Progress</th><th class="r">%</th><th class="r">Weight</th></tr></thead><tbody>' + kr + '</tbody></table></div></div>');
      }

      var pl = d.plt;
      if (pl && !pl.unavailable && pl.linked) {
        var ps = (pl.stations || []).map(function (x) { return '<tr><td>' + esc(x.station) + '</td><td class="r">' + esc(x.scans) + '</td></tr>'; }).join('');
        var pr = (pl.recent || []).map(function (x) { return '<tr><td>' + esc(x.time) + '</td><td class="mono">' + esc(x.pack) + '</td><td>' + esc(x.station) + '</td></tr>'; }).join('');
        h += section('Production (PLT)', '<div class="grid">' + kpi('Today · scans', pl.today.scans) + kpi('Today · packs', pl.today.packs) + kpi('7 days · scans', pl.week.scans) +
          kpi('This month · scans', pl.month.scans, 'ok') + kpi('This month · packs', pl.month.packs) + '</div>' +
          '<div class="two" style="margin-top:12px"><div class="card"><div class="tbl-wrap"><table><thead><tr><th>Station (month)</th><th class="r">Scans</th></tr></thead><tbody>' + (ps || '<tr><td colspan="2" class="empty">Is mahine koi scan nahi</td></tr>') + '</tbody></table></div></div>' +
          '<div class="card"><div class="tbl-wrap"><table><thead><tr><th>When</th><th>Pack</th><th>Station</th></tr></thead><tbody>' + (pr || '<tr><td colspan="3" class="empty">Koi scan nahi</td></tr>') + '</tbody></table></div></div></div>');
      }

      var t = d.tasks;
      if (t && !t.unavailable) {
        h += section('Company Tasks', '<div class="grid">' + kpi('Open', t.open || 0) + kpi('Overdue', t.overdue || 0, t.overdue ? 'bad' : '') +
          kpi('Due today', t.dueToday || 0, t.dueToday ? 'warn' : '') + kpi('Done this week', t.doneThisWeek || 0, 'ok') + '</div>', own ? '<button class="btn ghost sm" data-go="tasks" type="button">Open Tasks →</button>' : '');
        var tl = (t.list || []).map(function (x) {
          return '<tr' + (x.overdue ? ' class="od"' : '') + '><td>' + esc(pick(x, ['title', 'task', 'name'])) + '</td><td>' + esc(x.priority || '') + '</td><td>' + dt(pick(x, ['due', 'dueDate', 'deadline'])) + '</td><td>' + (x.overdue ? '<span class="chip bad">Overdue</span>' : chipFor(x.status)) + '</td></tr>';
        }).join('');
        var sc = (t.scores || []).map(function (x) {
          return '<tr><td>' + dt(x.week) + '</td><td>' + esc(x.done) + ' / ' + esc(x.planned) + ' done</td><td class="r">' + esc(x.weightedPct) + '%</td></tr>';
        }).join('');
        h += '<div class="two" style="margin-top:14px"><div class="card"><div class="tbl-wrap"><table><thead><tr><th>Open tasks</th><th>Priority</th><th>Due</th><th>Status</th></tr></thead><tbody>' +
          (tl || '<tr><td colspan="4" class="empty">Koi open task nahi</td></tr>') + '</tbody></table></div></div>' +
          '<div class="card"><table><thead><tr><th>Week</th><th>Tasks</th><th class="r">Score</th></tr></thead><tbody>' + (sc || '<tr><td colspan="3" class="empty">Abhi koi score nahi</td></tr>') + '</tbody></table></div></div>';
      } else h += section('Company Tasks', unavail(t) || '');

      var a = d.advance;
      if (a && !a.unavailable) {
        var tt = a.totals || {};
        h += section('Advance', '<div class="grid">' + kpi('Taken', money(tt.taken)) + kpi('Recovered', money(tt.recovered), 'ok') + kpi('Outstanding', money(tt.outstanding), tt.outstanding ? 'warn' : '') + '</div>', own ? '<button class="btn sm" data-go="cash" data-page="myadvance" type="button">My Advance →</button>' : '');
        var ar = (a.advances || []).map(function (x) {
          return '<tr><td>' + dt(x.date) + '</td><td>' + chipFor(x.status) + '<div class="req-m">Recovered ' + money(x.recovered) + '</div></td><td class="r">' + money(x.amount) + '<div class="req-m">Due ' + money(x.outstanding) + '</div></td></tr>';
        }).join('');
        var rr = (a.recoveries || []).map(function (x) {
          return '<tr><td>' + dt(pick(x, ['date'])) + '</td><td>' + esc([x.mode, x.month, x.remarks].filter(Boolean).join(' · ')) + '</td><td class="r">' + money(pick(x, ['amount'])) + '</td></tr>';
        }).join('');
        h += '<div class="two" style="margin-top:14px"><div class="card"><table><thead><tr><th>Advances</th><th>Status</th><th class="r">Amount</th></tr></thead><tbody>' + (ar || '<tr><td colspan="3" class="empty">Koi advance nahi</td></tr>') + '</tbody></table></div>' +
          '<div class="card"><table><thead><tr><th>Recoveries</th><th>Details</th><th class="r">Amount</th></tr></thead><tbody>' + (rr || '<tr><td colspan="3" class="empty">Koi recovery nahi</td></tr>') + '</tbody></table></div></div>';
      } else h += section('Advance', unavail(a) || '');
      return h;
  }
  /* IMS outward: mujhe diya gaya material → Received / Not received (EMP GAS → IMS Outward_Ack) */
  function ackDo(b) {
    var rec = b.dataset.ack === 'received', batch = b.dataset.batch;
    ask(rec ? 'Material received?' : 'Not received?', rec ? 'This confirms you took this material from the store.' : 'Write what is wrong (not received, short qty…).',
      rec ? null : { note: 'What is wrong' },
      function (v, close) {
        var ok = $('#mOk'); busy(ok, true);
        call('outAckSet', { batch: batch, decision: rec ? 'received' : 'not', note: v.note || '' }).then(function () {
          close(); toast(rec ? 'Confirmed ✓' : 'Marked as not received');
          var mm = $('#main'); if (S.tab === 'home') viewHome(mm);
        }).catch(function (x) { busy(ok, false); $('#mErr').textContent = x.message; });
      }, rec ? '✓ Yes, received' : 'Save', rec ? null : function (v) { return v.note ? '' : 'Write what is wrong'; });
  }
  function viewHome(m) {
    var old = fastGet('dash');
    if (old) m.innerHTML = '<div class="req-m" id="dashUpd" style="text-align:right;margin:-4px 0 6px">Updating…</div>' + dashHtml(old, true);   // turant pichhla
    loadDash().then(function (d) { if (S.tab === 'home') m.innerHTML = dashHtml(d, true); })
      .catch(function (e) { if (!old) fail(m, e); else { var u = document.getElementById('dashUpd'); if (u) u.textContent = 'Could not refresh — showing last data'; } });
  }

  /* ---------- Tasks (Company Tasks app, same login) ---------- */
  function viewTasks(m) {
    m.innerHTML = SKEL;
    call('handoff').then(function (d) {   // chhota 5-min signed token: Tasks isse bina ID/PIN ke login karta hai
      try { sessionStorage.setItem('emp_handoff', d.handoff); } catch (e) {}
      if (S.tab === 'tasks') m.innerHTML = '<iframe class="tasks-frame" src="../tasks/index.html" title="Company Tasks"></iframe>';
    }).catch(function (e) { fail(m, e); });
  }
  /* ---------- Cash Ledger (same login — Emp ID se seedha) ---------- */
  function viewCash(m) {
    m.innerHTML = SKEL;
    call('handoff').then(function (d) {   // wahi 5-min handoff — Cash Ledger ise empSso se maanta hai
      try { sessionStorage.setItem('cash_handoff', d.handoff); } catch (e) {}
      if (S.tab === 'cash') m.innerHTML = '<iframe class="tasks-frame" src="../cash/index.html" title="Cash Ledger"></iframe>';
    }).catch(function (e) { fail(m, e); });
  }
  window.addEventListener('message', function (e) {   // Tasks ke andar Sign out → My Space se bhi sign out
    if (e.origin !== location.origin || !e.data || e.data.source !== 'litpax-suite') return;
    if (e.data.type === 'logout' && S.mode === 'emp') signOut();
  });

  /* ---------- Admin/HR: employee access ---------- */
  function viewAccess(m) {
    m.innerHTML = '<div class="form"><h2 style="margin-bottom:6px">Employee access</h2><p class="hint" style="margin:0 0 18px">Naye employee ke liye one-time code banao, ya bhule hue PIN ko reset karo.</p>' +
      '<label class="lbl" for="acEmp">Employee ID</label><input id="acEmp" inputmode="numeric" placeholder="e.g. 12" />' +
      '<div class="err" id="acErr"></div>' +
      '<div style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn" id="acCode" type="button">Issue one-time code</button><button class="btn ghost" id="acReset" type="button">Reset PIN</button></div></div>';
    function emp() { var v = $('#acEmp').value.trim(); $('#acErr').textContent = v ? '' : 'Employee ID daalo'; return v; }
    $('#acCode').onclick = function () {
      var e = emp(); if (!e) return; var b = this; busy(b, true);
      call('issueCode', { emp: e }).then(function (d) {
        busy(b, false);
        ask('Code for Emp ' + e, '7 din valid, sirf ek baar chalega. Employee ko My Space me PIN set karte waqt dena hai.', null, null, 'Done', null, '<div class="code-big">' + esc(d.code) + '</div>');
      }).catch(function (x) { busy(b, false); $('#acErr').textContent = x.message; });
    };
    $('#acReset').onclick = function () {
      var e = emp(); if (!e) return;
      ask('Reset PIN?', 'Emp ' + e + ' ka PIN hat jayega; use naya code se set karna hoga.', null, function (_, close) {
        call('resetPin', { emp: e }).then(function () { close(); toast('PIN reset ho gaya'); }).catch(function (x) { toast(x.message, true); });
      }, 'Reset PIN');
    };
  }


  /* ---------- Team (Admin/HR/Owner): har employee ki performance ---------- */
  var T = { rows: [], q: '', sort: 'overdue', dir: -1 };
  var TCOLS = [['name', 'Employee'], ['department', 'Dept'], ['open', 'Open'], ['overdue', 'Overdue'], ['doneThisWeek', 'Done (wk)'], ['lastScore', 'Last score'], ['outstanding', 'Advance due']];
  function viewTeam(m) {
    call('listEmployees').then(function (d) { T.rows = d.employees || []; drawTeam(m); }).catch(function (e) { fail(m, e); });
  }
  function drawTeam(m) {
    var q = T.q.toLowerCase(), k = T.sort;
    var rows = T.rows.filter(function (r) { return !q || (String(r.name) + ' ' + r.empId + ' ' + (r.department || '')).toLowerCase().indexOf(q) !== -1; });
    rows.sort(function (a, b) {
      var x = a[k], y = b[k]; if (x == null || x === '') x = -1e9; if (y == null || y === '') y = -1e9;
      return (typeof x === 'string' ? x.localeCompare(y) : x - y) * T.dir;
    });
    var th = TCOLS.map(function (c) { return '<th class="srt' + (c[0] === k ? ' on' : '') + (c[0] !== 'name' && c[0] !== 'department' ? ' r' : '') + '" data-s="' + c[0] + '">' + c[1] + (c[0] === k ? (T.dir < 0 ? ' ↓' : ' ↑') : '') + '</th>'; }).join('');
    var tr = rows.map(function (r) {
      return '<tr class="clk" data-emp="' + esc(r.empId) + '"><td><b>' + esc(r.name) + '</b><div class="req-m">Emp ' + esc(r.empId) + (r.designation ? ' · ' + esc(r.designation) : '') + (r.hasPin === false ? ' · PIN set nahi' : '') + (r.active === false ? ' · inactive' : '') + '</div></td><td>' + esc(r.department || '—') + '</td>' +
        '<td class="r">' + (r.open == null ? '—' : r.open) + '</td><td class="r">' + (r.overdue ? '<span class="chip bad">' + r.overdue + '</span>' : (r.overdue == null ? '—' : 0)) + '</td>' +
        '<td class="r">' + (r.doneThisWeek == null ? '—' : r.doneThisWeek) + '</td><td class="r">' + (r.lastScore == null || r.lastScore === '' ? '—' : esc(r.lastScore) + '%') + '</td>' +
        '<td class="r">' + (r.outstanding ? '<span class="chip warn">' + money(r.outstanding) + '</span>' : (r.outstanding == null ? '—' : '₹0')) + '</td></tr>';
    }).join('');
    var tot = T.rows.reduce(function (a, r) { a.o += Number(r.overdue) || 0; a.a += Number(r.outstanding) || 0; return a; }, { o: 0, a: 0 });
    m.innerHTML = '<div class="grid" style="margin-bottom:16px">' + kpi('Employees', T.rows.length) + kpi('Overdue tasks', tot.o, tot.o ? 'bad' : '') + kpi('Advance outstanding', money(tot.a), tot.a ? 'warn' : '') + '</div>' +
      '<input id="tmQ" placeholder="Search name / Emp ID / department" value="' + esc(T.q) + '" /><div class="card"><div class="tbl-wrap"><table><thead><tr>' + th + '</tr></thead><tbody>' +
      (tr || '<tr><td colspan="7" class="empty">Koi employee nahi mila</td></tr>') + '</tbody></table></div></div>';
    var qi = $('#tmQ'); qi.addEventListener('input', function () { T.q = qi.value; var p = qi.selectionStart; drawTeam(m); var n = $('#tmQ'); n.focus(); n.setSelectionRange(p, p); });
    m.onclick = function (e) {
      var h = e.target.closest('th[data-s]');
      if (h) { if (T.sort === h.dataset.s) T.dir = -T.dir; else { T.sort = h.dataset.s; T.dir = (T.sort === 'name' || T.sort === 'department') ? 1 : -1; } return drawTeam(m); }
      var r = e.target.closest('tr[data-emp]'); if (r) viewEmpDash(m, r.dataset.emp);
    };
  }
  function viewEmpDash(m, emp) {
    m.onclick = null; m.innerHTML = SKEL;
    call('empDashboard', { emp: emp }).then(function (d) {
      m.innerHTML = '<button class="btn ghost sm" id="tmBack" type="button" style="margin-bottom:14px">← Team</button>' + dashHtml(d);
      $('#tmBack').onclick = function () { viewTeam(m); };
    }).catch(function (e) { fail(m, e); });
  }

  /* ---------- modal ---------- */
  function ask(title, sub, fields, onOk, okLabel, validate, extraHtml) {
    var root = $('#modalRoot'), h = '<div class="modal-bg"><div class="modal"><h3>' + esc(title) + '</h3><p class="hint" style="margin:0 0 14px">' + esc(sub || '') + '</p>' + (extraHtml || '');
    Object.keys(fields || {}).forEach(function (k) { h += '<label class="lbl">' + esc(fields[k]) + '</label><input data-k="' + k + '" />'; });
    h += '<div class="err" id="mErr"></div><div class="row">' + (onOk ? '<button class="btn ghost sm" id="mNo" type="button">Back</button>' : '') + '<button class="btn sm" id="mOk" type="button">' + esc(okLabel || 'OK') + '</button></div></div></div>';
    root.innerHTML = h;
    function close() { root.innerHTML = ''; }
    var first = root.querySelector('input'); if (first) first.focus();
    if ($('#mNo')) $('#mNo').onclick = close;
    $('#mOk').onclick = function () {
      if (!onOk) return close();
      var v = {}; [].forEach.call(root.querySelectorAll('input[data-k]'), function (i) { v[i.dataset.k] = i.value.trim(); });
      var msg = validate ? validate(v) : ''; if (msg) { $('#mErr').textContent = msg; return; }
      onOk(v, close);
    };
    root.querySelector('.modal-bg').addEventListener('mousedown', function (e) { if (e.target === this) close(); });
  }

  boot();
})();
