'use strict';
/* SUITE SHELL — Login: password, team PIN, admin PIN, Service Hub SSO, sign out · shell/core.js ke globals use karta hai · index.html me isi order me load */

  /* ---------------- AUTH ---------------- */
  /* Screen pe dikhne wale naam (ERP / IMS / PLT / SOMS jaise short forms nahi) */
  var APPNAMES = { erp: { label: 'Opportunities' }, ims: { label: 'Inventory' }, pltScan: { label: 'Line Scan' }, pltAdmin: { label: 'Battery Production' }, soms: { label: 'Purchase' } };
  function showLogin() {
    $('#appShell').classList.add('hidden');
    $('#loginScreen').classList.remove('hidden');
    var h = new Date().getHours();
    $('#loginHello').textContent = h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
    var saved = ''; try { saved = localStorage.getItem('suite_user') || ''; } catch (e) {}
    if (saved) { $('#userInput').value = saved; $('#rememberUser').checked = true; }
    loginMode('pw');
    TL.teams = null; $('#adminBtn').classList.add('hidden');
    authApi('suiteLoginTeams').then(function (r) {   // CENTRAL_STAFF = ON → team / naam / PIN
      if (!r.on || !r.teams) return;
      TL.teams = r.teams;
      $('#adminBtn').classList.remove('hidden');
      var last = ''; try { last = localStorage.getItem('suite_team') || ''; } catch (e) {}
      $('#teamSel').innerHTML = '<option value="">Pick your team</option>' + r.teams.map(function (t) {
        return '<option value="' + esc(t.key) + '"' + (t.key === last ? ' selected' : '') + '>' + esc(t.label) + '</option>'; }).join('');
      if ($('#loginScreen').classList.contains('hidden') || TL.mode === 'admin') return;
      loginMode('team'); teamPeople();
    }).catch(function () {});
    setTimeout(function () { (saved ? $('#pinInput') : $('#userInput')).focus(); }, 50);
  }

  /* ---------- Team login: team → naam → 4 digit PIN (taala). 👑 Admin = 4 digit PIN ---------- */
  var TL = { teams: null, emp: '', mode: 'pw' };
  function loginMode(m) {                                  // team | admin | pw (CENTRAL_STAFF OFF → purana)
    TL.mode = m;
    $('#teamLogin').classList.toggle('hidden', m !== 'team');
    $('#adminLogin').classList.toggle('hidden', m !== 'admin');
    $('#pwLogin').classList.toggle('hidden', m !== 'pw');
    $('#adminBtn').classList.toggle('on', m === 'admin');
    $('#pwBack').classList.toggle('hidden', !(m === 'pw' && TL.teams));
    $('#loginTitle').textContent = m === 'admin' ? 'Admin sign in' : 'Sign in to your workspace';
    if (m === 'admin') { $('#adminErr').textContent = ''; LK.admin.clear(); setTimeout(LK.admin.focus, 60); }
  }
  /* 4 digit taala: upar shackle, neeche 4 khaane. 4th digit pe onFull(pin) */
  function makeLock(root, onFull) {
    root.innerHTML = '<svg class="lk-shackle" viewBox="0 0 120 72" aria-hidden="true"><path d="M30 72V42a30 30 0 0 1 60 0v30"/></svg>' +
      '<div class="lk-body"><input class="lk-in" type="tel" inputmode="numeric" pattern="[0-9]*" maxlength="4" autocomplete="one-time-code" aria-label="4 digit PIN">' +
      '<span class="lk-c"><b></b></span><span class="lk-c"><b></b></span><span class="lk-c"><b></b></span><span class="lk-c"><b></b></span></div>';
    var inp = root.querySelector('.lk-in'), cells = root.querySelectorAll('.lk-c'), shown = -1, tm;
    function state(x) { root.setAttribute('data-state', x || ''); }
    function paint() {
      var v = inp.value, foc = document.activeElement === inp;
      for (var i = 0; i < 4; i++) {
        var c = cells[i], b = c.firstChild;
        c.classList.toggle('fill', i < v.length);
        c.classList.toggle('cur', foc && i === v.length && root.getAttribute('data-state') !== 'busy');
        b.textContent = i < v.length ? (i === shown ? v[i] : '•') : '';
      }
    }
    inp.addEventListener('input', function () {
      var old = Number(root.dataset.len || 0);
      inp.value = inp.value.replace(/\D/g, '').slice(0, 4);
      root.dataset.len = inp.value.length;
      state('');
      if (inp.value.length > old) {                          // naya digit: ghoom ke aaye, phir • ban jaye
        shown = inp.value.length - 1;
        var c = cells[shown]; c.classList.remove('roll'); void c.offsetWidth; c.classList.add('roll');
        clearTimeout(tm); tm = setTimeout(function () { shown = -1; paint(); }, 650);
      }
      paint();
      if (inp.value.length === 4) onFull(inp.value);
    });
    inp.addEventListener('focus', paint); inp.addEventListener('blur', paint);
    root.addEventListener('click', function () { if (!inp.disabled) inp.focus(); });
    return {
      focus: function () { inp.focus(); },
      clear: function () { inp.disabled = false; inp.value = ''; root.dataset.len = 0; shown = -1; state(''); paint(); },
      busy: function () { inp.disabled = true; state('busy'); paint(); },
      ok: function () { state('ok'); paint(); },
      error: function () {
        inp.disabled = false; state(''); void root.offsetWidth; state('error');
        setTimeout(function () { inp.value = ''; root.dataset.len = 0; shown = -1; paint(); inp.focus(); }, 520);
      }
    };
  }
  var LK = {};
  function teamCur() { var k = $('#teamSel').value; return (TL.teams || []).filter(function (t) { return t.key === k; })[0] || null; }
  function teamPeople() {
    var t = teamCur(), box = $('#teamPeople');
    TL.emp = ''; $('#teamErr').textContent = ''; $('#teamPin').value = ''; $('#teamPin').type = 'password'; $('#teamEye').classList.remove('on');
    $('#teamPinBox').classList.add('hidden'); $('#teamLockBox').classList.add('hidden'); $('#teamBtn').classList.add('hidden');
    if (!t) { box.innerHTML = ''; return; }
    try { localStorage.setItem('suite_team', t.key); } catch (e) {}
    if (!t.staff.length) {                                   // is team me abhi koi staff nahi → team ka password
      box.innerHTML = '';
      $('#teamPinLbl').textContent = t.label + ' team password';
      $('#teamPinBox').classList.remove('hidden'); $('#teamBtn').classList.remove('hidden');
      $('#teamPin').focus(); return;
    }
    box.innerHTML = t.staff.map(function (p) {
      return '<button type="button" class="tl-p" role="radio" aria-checked="false" data-id="' + esc(p.id) + '">' +
        '<i class="av av' + avIdx(p.name) + '">' + esc(ini(p.name)) + '</i><span class="tl-who"><b>' + esc(p.name) + '</b><small>Emp ID · ' + esc(p.id) + '</small></span>' +
        '<span class="tl-tick" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg></span></button>';
    }).join('');
    $$('#teamPeople .tl-p').forEach(function (b) {
      b.onclick = function () {
        TL.emp = b.dataset.id;
        $$('#teamPeople .tl-p').forEach(function (x) { x.classList.toggle('on', x === b); x.setAttribute('aria-checked', String(x === b)); });
        $('#teamLockLbl').innerHTML = 'PIN for <b>' + esc(b.querySelector('b').textContent) + '</b>';
        $('#teamLockBox').classList.remove('hidden'); $('#teamErr').textContent = '';
        LK.team.clear(); LK.team.focus();
      };
    });
    if (t.staff.length === 1) box.querySelector('.tl-p').click();
  }
  function avIdx(n) { var h = 0; String(n).split('').forEach(function (c) { h = (h * 31 + c.charCodeAt(0)) % 997; }); return h % 6; }
  function ini(n) { return String(n || '?').trim().split(/\s+/).slice(0, 2).map(function (w) { return w.charAt(0); }).join('').toUpperCase(); }
  /* taala khula → thoda ruk ke andar */
  function unlockThen(L, d) { L.ok(); return new Promise(function (res) { setTimeout(res, 750); }).then(function () { return loggedIn(d); }); }
  function teamPinLogin(pin) {
    var t = teamCur();
    if (!t || !TL.emp) return;
    $('#teamErr').textContent = ''; LK.team.busy();
    authApi('suiteTeamLogin', { key: t.key, empId: TL.emp, pin: pin }).then(function (d) { return unlockThen(LK.team, d); })
      .catch(function (e) { $('#teamErr').textContent = e.message; LK.team.error(); });
  }
  function teamPwLogin() {                                   // staff nahi wali team: team password
    var t = teamCur(), pw = $('#teamPin').value, btn = $('#teamBtn');
    $('#teamErr').textContent = '';
    if (!t) { $('#teamErr').textContent = 'Pick your team'; return; }
    if (!pw) { $('#teamErr').textContent = 'Enter the team password'; return; }
    busy(btn, true, '<span class="spin"></span><span>Signing in…</span>');
    authApi('suiteTeamLogin', { key: t.key, password: pw }).then(loggedIn)
      .catch(function (e) { $('#teamErr').textContent = e.message; $('#teamPin').value = ''; $('#teamPin').focus(); })
      .then(function () { busy(btn, false); });
  }
  function adminPinLogin(pin) {
    $('#adminErr').textContent = ''; LK.admin.busy();
    authApi('suiteLogin', { username: 'admin', password: pin }).then(function (d) { return unlockThen(LK.admin, d); })
      .catch(function (e) { $('#adminErr').textContent = /password|wrong|invalid/i.test(e.message) ? 'Wrong PIN' : e.message; LK.admin.error(); });
  }
  var STAFF_KEYS = ['suite_staff', 'suite_staffs', 'erp_staff', 'ims_staff', 'suite_mods', 'suite_cfg'];   // pichle insaan ka naam agle ko na mile
  function loggedIn(d) {
    S.token = d.token;
    try {
      sessionStorage.setItem('suite_token', d.token);
      if (d.viaEmp) { sessionStorage.setItem('via_emp', '1'); sessionStorage.setItem('via_emp_go', d.viaEmp); } else { sessionStorage.removeItem('via_emp'); sessionStorage.removeItem('via_emp_go'); }
      STAFF_KEYS.forEach(function (k) { sessionStorage.removeItem(k); });
      sessionStorage.removeItem('emp_shell');                                    // Suite login → Employee mode khatam
      if (!d.viaEmp) { sessionStorage.removeItem('emp_token'); sessionStorage.removeItem('emp_user'); }   // pichhle employee ka My Space na khule
      if (d.staff) sessionStorage.setItem('suite_staff', JSON.stringify(d.staff));
      if (d.staffs) sessionStorage.setItem('suite_staffs', JSON.stringify(d.staffs));   // person session: har app ka apna pass (CorePerson.gs)
      if (d.sessions && d.sessions.erp_staff) sessionStorage.setItem('erp_staff', JSON.stringify(d.sessions.erp_staff));
    } catch (e) {}
    return Promise.all([svcSso(), repCheck(), orgMods(), cfgLoad()]).then(repOnly).then(function () { start(d); });   // Service Hub + Advance Replacement bhi isi login se
  }
  
  /** Org Setup ke module ticks (Core, backup EMP GAS) → sessionStorage 'suite_mods' = { ERP:[...], IMS:[...] }.
   *  Sirf wahi apps aate hain jinke ticks Org Setup me save hain; baaki app apna purana menu chalate hain.
   *  Fail ho / EMP_URL na ho → kuch nahi (login kabhi nahi rukta, signOut nahi hota). */
  /** Suite Config (lists + settings) → sessionStorage 'suite_cfg' (saari apps padhti hain). Fail → purana (kabhi login nahi rukta) */
  function cfgLoad() {
    return authApi('suiteConfig').then(function (r) {
      try { sessionStorage.setItem('suite_cfg', JSON.stringify({ lists: r.lists || {}, settings: r.settings || {}, apps: r.apps || [] })); } catch (e) {}
    }).catch(function () {});
  }
  function orgMods() {
    try { sessionStorage.removeItem('suite_mods'); } catch (e) {}
    if (!S.token) return Promise.resolve();
    var st = null; try { st = JSON.parse(sessionStorage.getItem('suite_staff') || 'null'); } catch (e) {}
    var body = { action: 'orgMyModules', token: S.token, emp: (st && st.id) || '' };
    var post = function (url) {
      if (!url || /^PASTE_/.test(url)) return Promise.reject(new Error('no url'));
      return fetch(url, { method: 'POST', body: JSON.stringify(body), redirect: 'follow' }).then(function (r) { return r.json(); })
        .then(function (j) { if (!j || !j.ok) throw new Error('bad'); return j; });
    };
    return post(SUITE.CORE_URL).catch(function () { return post(SUITE.EMP_URL); })   // Core pehle, EMP backup
      .then(function (j) { if (j.modules && Object.keys(j.modules).length) sessionStorage.setItem('suite_mods', JSON.stringify(j.modules)); })
      .catch(function () {});
  }

  function doLogin() {
    var un = $('#userInput').value.trim(), pw = $('#pinInput').value, btn = $('#loginBtn');
    $('#loginError').textContent = '';
    if (!un || !pw) { $('#loginError').textContent = 'Enter username and password'; return; }
    try { if ($('#rememberUser').checked) localStorage.setItem('suite_user', un); else localStorage.removeItem('suite_user'); } catch (e) {}
    busy(btn, true, '<span class="spin"></span><span>Signing in…</span>');
    authApi('suiteLogin', { username: un, password: pw }).then(loggedIn).catch(function (e) { $('#loginError').textContent = e.message; })
      .then(function () { busy(btn, false); $('#pinInput').value = ''; });
  }

  /* ---------- Service Hub: sirf Suite ke login se (Service GAS → suiteLogin) ---------- */
  function svcSso() {
    svcClear();
    if (!SUITE.SERVICE_URL || !S.token) return Promise.resolve();
    return api('SERVICE', 'suiteLogin', { suiteToken: S.token, dev: 'Litpax Suite' }).then(function (r) {
      if (r && r.ok && r.token && SUITE.SERVICE.ROLES[r.role]) svcSave(r, r.user || '');
    }).catch(function () {});   // Service band ho to bhi baaki Suite chale
  }
    /* ---------- Advance Replacement (alag GAS): Roles tab me role ho to hi sidebar me ---------- */
  function repCheck() {
    S.rep = null;
    try { sessionStorage.removeItem('rep_ok'); } catch (e) {}
    if (!SUITE.REPLACE_URL || /^PASTE_/.test(SUITE.REPLACE_URL) || !S.token) return Promise.resolve();
    var st = null; try { st = JSON.parse(sessionStorage.getItem('suite_staff') || 'null'); } catch (e) {}
    return api('REPLACE', 'repMe', st && st.token ? { sfa: st.app, sfi: st.id, sft: st.token } : {}).then(function (r) {
      if (r && r.ok && r.access) { S.rep = r.me; try { sessionStorage.setItem('rep_ok', r.me.perms.Create ? 'create' : 'view'); } catch (e) {} }
    }).catch(function () {});   // Replacement GAS band ho to bhi baaki Suite chale
  }
  /** Service Hub ka role nahi par Replacement ka role hai (Sales / Production) → Service Hub me sirf Advance Replacement tab */
  function repOnly() {
    if (svcRole() === 'replace' && !S.rep) svcClear();
    if (!svcRole() && S.rep) svcSave({ role: 'replace', token: 'replace-only' }, S.rep.name || '');
  }
