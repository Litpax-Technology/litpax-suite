'use strict';
/* SUITE SHELL — Org Setup (Admin) · shell/core.js ke globals use karta hai · index.html me isi order me load */

  /* =============================================================
   * ORG SETUP (Admin) — Departments → Job Roles → Employee role (EMP GAS, master sheet ke 3 tabs)
   * Yahan jo role set hota hai wahi Tasks (checklists), PLT aur My Space use karte hain.
   * ============================================================= */
  var ORG = { d: null, q: '', f: 'all', sel: {}, st: null, stErr: '' };
  /* Apps ki list + naam server (Core → Links → Cfg_Apps) se aati hai. Ye sirf tab, jab server purana ho */
  var ORG_APPS = ['ERP', 'IMS', 'SOMS', 'SERVICE'];                       // Staff PIN login wale apps
  var ORG_ACC_APPS = ORG_APPS.concat(['CASH', 'TASKS', 'PLT']);
  var ORG_NOTEAM = { CASH: 1 };                                           // in apps me alag role/team nahi — sirf module ticks
  var ORG_APP_TXT = { ERP: 'Opportunities', IMS: 'Inventory', SOMS: 'Purchase', SERVICE: 'Service Hub', CASH: 'Cash', TASKS: 'Tasks', PLT: 'Battery Production' };
  function orgApplyApps(d) {
    if (!d || !Array.isArray(d.apps) || !d.apps.length) return;
    ORG_ACC_APPS = d.apps.map(function (a) { return a.app; });
    ORG_APPS = d.apps.filter(function (a) { return a.login; }).map(function (a) { return a.app; });
    ORG_NOTEAM = {}; ORG_APP_TXT = {};
    d.apps.forEach(function (a) { if (a.noTeam) ORG_NOTEAM[a.app] = 1; ORG_APP_TXT[a.app] = a.label || a.app; });
  }
  /** Org Setup → pehle Litpax_Suite_Core, wo na mile / purana ho (Unknown action) to EMP GAS (backup). POST JSON.
   *  api() "VALIDATION" jaisa code dikhata hai, isliye yahan message seedha nikalte hain. */
  function orgPost(url, body) {
    return fetch(url, { method: 'POST', body: JSON.stringify(body), redirect: 'follow' }).then(function (r) { return r.text(); })
      .then(function (t) { try { return JSON.parse(t); } catch (e) { throw { fallback: true }; } }, function () { throw { fallback: true }; })
      .then(function (j) { if (j && j.success === false && /^Unknown action/.test(j.message || '')) throw { fallback: true }; return j; });
  }
  function orgCall(action, data) {
    var body = Object.assign({ action: action, token: S.token }, data || {});
    var core = SUITE.CORE_URL, emp = SUITE.EMP_URL;
    var viaEmp = function () {
      if (!emp || /^PASTE_/.test(emp)) return Promise.reject(new Error('EMP_URL is not set in config.js'));
      return orgPost(emp, body).catch(function (e) { throw new Error(e && e.fallback ? 'Org Setup server did not respond. Check your connection.' : (e && e.message) || 'Request failed'); });
    };
    var p = core ? orgPost(core, body).catch(function (e) { if (e && e.fallback) return viaEmp(); throw e; }) : viaEmp();
    return p.then(function (j) {
      if (j && j.ok === false) { if (j.error === 'LOGIN') signOut(); throw new Error(j.message || j.error || 'Request failed'); }
      return j;
    });
  }
  function orgRun(action, data, msg) {
    return orgCall(action, data).then(function (r) {
      toast(typeof msg === 'function' ? msg(r) : (msg || 'Saved'), 'ok');
      return orgCall('orgGet');
    }).then(function (d) { ORG.d = d; orgApplyApps(d); ORG.sel = {}; orgDraw(); return true; })
      .catch(function (e) { toast(e.message, 'bad'); return false; });
  }
  /** Settings → Staff ki list (teams + kaun already hai). Fail ho to Org Setup chalta rahe, bas Login wala hissa band. */
  function orgLoadStaff() {
    return authApi('suiteStaff').then(function (r) { ORG.st = r && r.teams ? r : null; ORG.stErr = ORG.st ? '' : 'Staff list nahi mili'; })
      .catch(function (e) { ORG.st = null; ORG.stErr = e.message || 'Staff list nahi mili'; });
  }
  function orgStaffOf(id) { return ORG.st && (ORG.st.staff || []).filter(function (x) { return String(x.id) === String(id); })[0]; }
  function orgEmpOf(id) { return ORG.d.employees.filter(function (x) { return String(x.id) === String(id); })[0]; }
  function orgOwnAcc(id) { return (ORG.d.access || {})[id] || {}; }
  /** Role ka asli access = department ka access, uske upar role ka apna (role jeetta hai). */
  function orgAccOf(rid) {
    var r = ORG.d.roles.filter(function (x) { return x.id === rid; })[0];
    return Object.assign({}, r ? orgOwnAcc(r.deptId) : {}, orgOwnAcc(rid));
  }
  function orgHasAcc(rid) { return Object.keys(orgAccOf(rid)).length > 0; }
  /** Ek insaan ke liye Settings → Staff save (wahi suiteStaffSave jo Settings use karta hai).
   *  Naye role ki team lagti hai; purane role ki team tabhi hatti hai jab wo abhi bhi wahi ho (haath se di hui extra team nahi chhoone). */
  function orgLoginSave(id, rid, oldRid, pin, oldAccOverride) {
    var s = orgStaffOf(id), e = orgEmpOf(id), na = orgAccOf(rid), oa = oldAccOverride || orgAccOf(oldRid);
    var d = { isNew: String(!s), empId: String(id), active: s ? String(s.active !== false) : 'true', pin: pin || '', salesName: (s && s.salesName) || '' };
    ORG_APPS.forEach(function (a) {
      var cur = (s && s.teams && s.teams[a]) || '';
      d[a] = na[a] ? na[a] : (oa[a] && cur === oa[a] ? '' : cur);
    });
    if (d.ERP === 'Sales' && !d.salesName) d.salesName = e ? e.name : '';
    return authApi('suiteStaffSave', d);
  }
  /** Role milne ke baad: jo Staff me pehle se hain unka login role ke hisaab se apne aap; naye ke liye PIN chahiye. */
  function orgAfterRole(ids, rid, oldMap) {
    if (!ORG.st) return Promise.resolve();
    var need = [], errs = [], chain = Promise.resolve();
    ids.forEach(function (id) {
      var old = oldMap[id] || '';
      if (!orgHasAcc(rid) && !orgHasAcc(old)) return;
      if (orgStaffOf(id)) chain = chain.then(function () { return orgLoginSave(id, rid, old, '').catch(function (e) { errs.push(id + ': ' + e.message); }); });
      else if (orgHasAcc(rid)) need.push(id);
    });
    return chain.then(function () {
      if (need.length === 1 && ids.length === 1) {
        var pin = prompt('Is role se login bhi milega. ' + need[0] + ' ke liye 4 digit PIN daalo (khali = baad me):', '');
        if (pin && /^\d{4}$/.test(pin.trim())) return orgLoginSave(need[0], rid, '', pin.trim()).then(function () { toast('Login ready — PIN batana mat bhoolna', 'ok'); }, function (e) { errs.push(need[0] + ': ' + e.message); });
        if (pin) toast('PIN 4 digit ka hona chahiye. Baad me "Login" button dabao.', 'bad');
        else toast('Login baaki hai — employee ki row me "Login" dabao', 'ok');
      } else if (need.length) toast(need.length + ' employee ka login baaki hai (PIN chahiye) — row me "Login" dabao', 'ok');
    }).then(function () { if (errs.length) toast(errs.join(' · '), 'bad'); return orgLoadStaff(); }).then(function () { if (ORG.d) orgDraw(); });
  }
  VIEWS.org = function () {
    var el = $('#view-org');
    if (!ORG.d) el.innerHTML = '<div class="wrap"><div class="loading">Loading Org Setup…</div></div>';
    Promise.all([orgCall('orgGet'), orgLoadStaff()]).then(function (r) { ORG.d = r[0]; orgApplyApps(ORG.d); orgDraw(); })
      .catch(function (e) { el.innerHTML = '<div class="wrap"><div class="notice bad">' + esc(e.message) + '</div></div>'; });
  };
  function orgRoleOpts(sel, withNone) {
    var d = ORG.d, h = withNone ? '<option value="">— no role —</option>' : '';
    d.departments.forEach(function (dp) {
      var rs = d.roles.filter(function (r) { return r.deptId === dp.id && (r.active || r.id === sel); });
      if (!rs.length) return;
      h += '<optgroup label="' + esc(dp.name) + '">' + rs.map(function (r) {
        return '<option value="' + esc(r.id) + '"' + (r.id === sel ? ' selected' : '') + '>' + esc(r.name) + (r.active ? '' : ' (closed)') + '</option>';
      }).join('') + '</optgroup>';
    });
    return h;
  }
  function orgDraw() {
    var d = ORG.d, el = $('#view-org'), keepQ = ORG.q;
    var html = '<div class="wrap"><div class="notice">Create departments and the job roles inside them here, then give each employee a role. ' +
      'Tasks (checklists), Battery Production and My Space read this one list. Rename a role once and it changes everywhere. ' +
      'The employee\'s Department in the master sheet is filled automatically. Use <b>App access</b> on a department to say which apps its people work in; a role\'s <b>Access</b> only overrides it. Login follows automatically.</div>' +
      (ORG.stErr ? '<div class="notice bad">Login part is off: ' + esc(ORG.stErr) + '</div>' : '') + '<div id="orgAccess"></div>' +
      '<div class="card"><div class="card-h"><div><div class="card-t">Departments &amp; roles</div></div></div><div class="card-b"><div class="row">' +
      '<input id="orgNewDept" placeholder="New department, e.g. Production" maxlength="40" style="max-width:300px">' +
      '<button class="btn btn-primary btn-sm" data-dadd="1">+ Add department</button></div></div></div>';
    d.departments.forEach(function (dp) {
      var rs = d.roles.filter(function (r) { return r.deptId === dp.id; });
      html += '<div class="card"><div class="card-h"><div><div class="card-t">' + esc(dp.name) + (dp.active ? '' : ' <span class="chip chip-off">Closed</span>') + '</div>' +
        '<div class="card-s">' + rs.length + ' role' + (rs.length === 1 ? '' : 's') + '</div></div><div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">' +
        '<label class="hint" style="display:flex;gap:6px;align-items:center" title="Who approves Leave and Gate Pass requests of this department in My Space">Approver' +
        '<select data-dappr="' + esc(dp.id) + '"><option value="">Admin</option>' + orgRoleOpts(dp.approverRoleId || '', false) + '</select></label>' +
        '<button class="btn btn-sm" data-dacc="' + esc(dp.id) + '"' + (ORG.st ? '' : ' disabled') + '>App access</button>' +
        '<button class="btn btn-sm" data-dren="' + esc(dp.id) + '">Rename</button>' +
        '<button class="btn btn-sm" data-dtog="' + esc(dp.id) + '">' + (dp.active ? 'Close' : 'Reopen') + '</button>' +
        (rs.length ? '' : '<button class="btn btn-sm" data-ddel="' + esc(dp.id) + '">Delete</button>') + '</div></div>';
      if (rs.length) {
        html += '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Role</th><th>Employees</th><th>Department</th><th title="Who approves Leave and Gate Pass of this role in My Space">Approved by</th><th>Status</th><th></th></tr></thead><tbody>' +
          rs.map(function (r) {
            var ac = orgAccOf(r.id), acs = ORG_APPS.filter(function (a) { return ac[a]; }).map(function (a) { return esc(ORG_APP_TXT[a]) + ': ' + esc(ac[a]); }).join(' · ');
            return '<tr><td><b>' + esc(r.name) + '</b><div class="hint">' + (acs || 'No app access set') + '</div></td><td>' + r.count + '</td>' +
              '<td><select data-rmove="' + esc(r.id) + '">' + d.departments.map(function (x) { return '<option value="' + esc(x.id) + '"' + (x.id === r.deptId ? ' selected' : '') + '>' + esc(x.name) + '</option>'; }).join('') + '</select></td>' +
              '<td><select data-rappr="' + esc(r.id) + '"><option value="">Dept approver</option><option value="ADMIN"' + (r.approverRoleId === 'ADMIN' ? ' selected' : '') + '>Admin</option>' +
                d.roles.filter(function (x) { return x.id !== r.id && (x.active || x.id === r.approverRoleId); }).map(function (x) {
                  return '<option value="' + esc(x.id) + '"' + (x.id === r.approverRoleId ? ' selected' : '') + '>' + esc(x.name) + (x.dept ? ' · ' + esc(x.dept) : '') + '</option>'; }).join('') + '</select></td>' +
              '<td>' + (r.active ? '<span class="chip chip-ok">Active</span>' : '<span class="chip chip-off">Closed</span>') + '</td>' +
              '<td style="white-space:nowrap"><button class="btn btn-sm" data-racc="' + esc(r.id) + '"' + (ORG.st ? '' : ' disabled') + '>Access</button> <button class="btn btn-sm" data-rren="' + esc(r.id) + '">Rename</button> ' +
              '<button class="btn btn-sm" data-rtog="' + esc(r.id) + '">' + (r.active ? 'Close' : 'Reopen') + '</button>' +
              (r.used ? '' : ' <button class="btn btn-sm" data-rdel="' + esc(r.id) + '">Delete</button>') + '</td></tr>';
          }).join('') + '</tbody></table></div>';
      }
      html += '<div class="card-b"' + (rs.length ? ' style="border-top:1px solid var(--line)"' : '') + '><div class="row">' +
        '<input data-rnew="' + esc(dp.id) + '" placeholder="New role in ' + esc(dp.name) + ', e.g. Spot Welding Operator" maxlength="40" style="max-width:340px"' + (dp.active ? '' : ' disabled') + '>' +
        '<button class="btn btn-sm btn-primary" data-radd="' + esc(dp.id) + '"' + (dp.active ? '' : ' disabled') + '>+ Add role</button></div></div></div>';
    });
    if (!d.departments.length) html += '<div class="card"><div class="card-b hint">No departments yet. Add the first one above.</div></div>';
    html += '<div class="card"><div class="card-h"><div><div class="card-t">Employees</div><div class="card-s" id="orgEmpCount"></div></div></div>' +
      '<div class="card-b"><div class="row" style="flex-wrap:wrap;gap:8px">' +
      '<input id="orgQ" placeholder="Search name / Emp ID" value="' + esc(keepQ) + '" style="max-width:260px">' +
      '<select id="orgF"><option value="all">All employees</option><option value="norole"' + (ORG.f === 'norole' ? ' selected' : '') + '>Without a role</option></select>' +
      '<span class="hint" style="margin-left:auto">Selected:</span><select id="orgBulk">' + orgRoleOpts('', true) + '</select>' +
      '<button class="btn btn-sm btn-primary" data-eapply="1">Apply to selected</button></div></div>' +
      '<div class="tbl-wrap"><table class="tbl"><thead><tr><th style="width:34px"><input type="checkbox" id="orgAll"></th><th>Emp ID</th><th>Name</th><th>Department (master)</th><th>Role</th><th>Login</th></tr></thead><tbody id="orgEmps"></tbody></table></div></div></div>';
    el.innerHTML = html;
    orgDrawEmps();
  }
  function orgLoginCell(e) {
    if (!ORG.st) return '<span class="muted">—</span>';
    var s = orgStaffOf(e.id);
    if (s) return '<span class="chip chip-ok">In Staff</span> <button class="btn btn-sm" data-elogin="' + esc(e.id) + '">PIN / Sync</button>';
    if (e.roleId && orgHasAcc(e.roleId)) return '<button class="btn btn-sm btn-primary" data-elogin="' + esc(e.id) + '">Set up login</button>';
    return '<span class="muted">—</span>';
  }

    /** Ek app ke modules ka checkbox box. Ticks = is role/dept ka apna override; reset = team default par wapas. */
  function orgModBox(a, id, team) {
    var list = (ORG.d.modules || {})[a] || [];
    if (!list.length) return '';
    var own = ((ORG.d.modAccess || {})[id] || {})[a];                       // undefined = override nahi
    var dflt = (((ORG.d.modDefaults || {})[a] || {})[team]) || [];
    var on = own === undefined ? dflt : (own === '-' ? [] : String(own).split(','));
    return '<div class="hint" style="margin:8px 0 4px">Modules ' + (own === undefined ? (ORG_NOTEAM[a] ? '(not set: purana access chalega)' : '(team default)') : '(custom)') + '</div>' +
      '<div id="orgMod' + a + '" data-own="' + (own === undefined ? '' : '1') + '" style="display:flex;flex-wrap:wrap;gap:4px 12px">' +
      list.map(function (m) {
        return '<label style="display:flex;align-items:center;gap:4px;font-size:12px"><input type="checkbox" data-modk="' + esc(m.k) + '" data-modapp="' + a + '"' + (on.indexOf(m.k) !== -1 ? ' checked' : '') + '> ' + esc(m.l) + '</label>';
      }).join('') + '</div>' +
      '<button type="button" class="btn btn-sm" style="margin-top:6px" data-modreset="' + a + '" data-modid="' + esc(id) + '">Reset to team default</button>';
  }
  /** Sirf wahi apps save jinke ticks badle (data-dirty) — baaki ko chhedta nahi */
  function orgSaveMods(id) {
    var chain = Promise.resolve(), idKey = id.charAt(0) === 'D' ? 'deptId' : 'roleId';
    ORG_ACC_APPS.forEach(function (a) {
      var box = $('#orgMod' + a); if (!box || box.dataset.dirty !== '1') return;
      var ks = $$('input[data-modk]', box).filter(function (c) { return c.checked; }).map(function (c) { return c.dataset.modk; });
      var pl = { modules: ks.length ? ks.join(',') : '-', app: a }; pl[idKey] = id;
      chain = chain.then(function () { return orgCall('orgSaveModules', pl); });
    });
    return chain;
  }
  
  function orgAccessForm(id) {
    var isD = id.charAt(0) === 'D', r = isD ? ORG.d.departments.filter(function (x) { return x.id === id; })[0] : ORG.d.roles.filter(function (x) { return x.id === id; })[0];
    var rid = id, ac = orgOwnAcc(id), inh = isD ? {} : orgOwnAcc(r.deptId), T = (ORG.st && ORG.st.teams) || {};
    $('#orgAccess').innerHTML = '<div class="card"><div class="card-h"><div><div class="card-t">App access for ' + (isD ? 'department' : 'role') + ' "' + esc(r.name) + '"</div>' +
      '<div class="card-s">Teams come from Settings → Staff. ' + (isD ? 'Everyone in this department gets these app teams. A role can override one app.' : 'Blank = same as the department. Fill only to override.') + '</div></div></div><div class="card-b">' +
      '<div class="grid g2">' + ORG_ACC_APPS.map(function (a) {
        if (ORG_NOTEAM[a]) return '<div class="field"><label class="lbl">' + esc(ORG_APP_TXT[a]) + '</label>' + orgModBox(a, id, '') + '</div>';   // Cash: alag role nahi, sirf ticks
        return '<div class="field"><label class="lbl" for="orgAcc' + a + '">' + esc(ORG_APP_TXT[a]) + ' team</label><select id="orgAcc' + a + '" data-accapp="' + a + '"><option value="">' + (isD ? '— no access —' : (inh[a] ? '— same as department (' + esc(inh[a]) + ') —' : '— no access —')) + '</option>' +
          (T[a] || (ORG.d.teams || {})[a] || []).map(function (t) { return '<option' + (ac[a] === t ? ' selected' : '') + '>' + esc(t) + '</option>'; }).join('') + '</select>' +
          orgModBox(a, id, ac[a] || '') + '</div>';
      }).join('') + '</div><div class="row" style="margin-top:12px"><button class="btn btn-primary btn-sm" data-accsave="' + esc(rid) + '">Save access</button> ' +
      '<button class="btn btn-sm" data-acccancel="1">Cancel</button></div></div></div>';
    $('#orgAccess').scrollIntoView && $('#orgAccess').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
  function orgDrawEmps() {
    var d = ORG.d, q = (ORG.q || '').trim().toLowerCase();
    var L = d.employees.filter(function (e) {
      if (!e.active) return false;
      if (ORG.f === 'norole' && e.roleId) return false;
      return !q || (e.id + ' ' + e.name).toLowerCase().indexOf(q) !== -1;
    });
    var shown = L.slice(0, 300);
    $('#orgEmps').innerHTML = shown.map(function (e) {
      return '<tr><td><input type="checkbox" data-esel="' + esc(e.id) + '"' + (ORG.sel[e.id] ? ' checked' : '') + '></td><td class="mono">' + esc(e.id) + '</td>' +
        '<td><b>' + esc(e.name) + '</b>' + (e.designation ? '<div class="hint">' + esc(e.designation) + '</div>' : '') + '</td>' +
        '<td>' + esc(e.masterDept || '—') + '</td><td><select data-erole="' + esc(e.id) + '">' + orgRoleOpts(e.roleId, true) + '</select></td>' +
        '<td>' + orgLoginCell(e) + '</td></tr>';
    }).join('') || '<tr><td colspan="6" class="hint" style="padding:16px">No employees match.</td></tr>';
    var withRole = d.employees.filter(function (e) { return e.active && e.roleId; }).length, total = d.employees.filter(function (e) { return e.active; }).length;
    $('#orgEmpCount').textContent = withRole + ' of ' + total + ' have a role' + (L.length > shown.length ? ' · showing first 300, search to narrow' : '');
  }
  document.addEventListener('click', function (ev) {
    var b = ev.target.closest && ev.target.closest('#view-org button'); if (!b || !ORG.d) return;
    var d = ORG.d, ds = b.dataset, dep = function (id) { return d.departments.filter(function (x) { return x.id === id; })[0]; }, role = function (id) { return d.roles.filter(function (x) { return x.id === id; })[0]; };
    if (ds.dadd) { var n = $('#orgNewDept').value; orgRun('orgSaveDept', { name: n }, 'Department added'); return; }
    if (ds.dren) { var x = dep(ds.dren), nn = prompt('New name for "' + x.name + '":', x.name); if (nn === null) return;
      orgRun('orgSaveDept', { id: x.id, name: nn, active: x.active }, function (r) { return 'Renamed' + (r.moved ? ' · ' + r.moved + ' employees updated in master' : ''); }); return; }
    if (ds.dtog) { var y = dep(ds.dtog); orgRun('orgSaveDept', { id: y.id, name: y.name, active: !y.active }, y.active ? 'Department closed' : 'Department reopened'); return; }
    if (ds.ddel) { var z = dep(ds.ddel); if (!confirm('Delete department "' + z.name + '"?')) return; orgRun('orgDelete', { kind: 'dept', id: z.id }, 'Deleted'); return; }
    if (ds.radd) { var inp = $('#view-org input[data-rnew="' + ds.radd + '"]'); orgRun('orgSaveRole', { deptId: ds.radd, name: inp.value }, 'Role added'); return; }
    if (ds.rren) { var r = role(ds.rren), rn = prompt('New name for "' + r.name + '":', r.name); if (rn === null) return;
      orgRun('orgSaveRole', { id: r.id, deptId: r.deptId, name: rn, active: r.active }, 'Renamed everywhere'); return; }
    if (ds.rtog) { var r2 = role(ds.rtog); orgRun('orgSaveRole', { id: r2.id, deptId: r2.deptId, name: r2.name, active: !r2.active }, r2.active ? 'Role closed (existing holders keep it)' : 'Role reopened'); return; }
    if (ds.rdel) { var r3 = role(ds.rdel); if (!confirm('Delete role "' + r3.name + '"? If a checklist uses it, close it instead.')) return; orgRun('orgDelete', { kind: 'role', id: r3.id }, 'Deleted'); return; }
    if (ds.racc) { orgAccessForm(ds.racc); return; }
    if (ds.dacc) { orgAccessForm(ds.dacc); return; }
        if (ds.acccancel) { $('#orgAccess').innerHTML = ''; return; }
    if (ds.modreset) {
      if (!confirm('Reset ' + ORG_APP_TXT[ds.modreset] + ' modules to team default?')) return;
      var pr = { app: ds.modreset, reset: 1 }; pr[ds.modid.charAt(0) === 'D' ? 'deptId' : 'roleId'] = ds.modid;
      orgCall('orgSaveModules', pr).then(function () { return orgCall('orgGet'); })
        .then(function (dd) { ORG.d = dd; orgAccessForm(ds.modid); toast('Reset to team default', 'ok'); })
        .catch(function (e) { toast(e.message, 'bad'); });
      return;
    }
    if (ds.accsave) {
      var rid0 = ds.accsave, isD0 = rid0.charAt(0) === 'D', teams = {};
      function affected() { return ORG.d.employees.filter(function (e) {
        var r = ORG.d.roles.filter(function (x) { return x.id === e.roleId; })[0];
        return r && (isD0 ? r.deptId === rid0 : r.id === rid0) && orgStaffOf(e.id); }); }
      var oldBy = {}; affected().forEach(function (e) { oldBy[e.id] = orgAccOf(e.roleId); });
      ORG_ACC_APPS.forEach(function (a) { var el = $('#orgAcc' + a); if (el) teams[a] = el.value; });
      var pl = { teams: teams }; pl[isD0 ? 'deptId' : 'roleId'] = rid0;
      orgSaveMods(rid0).catch(function (e) { toast('Modules save nahi hue: ' + e.message, 'bad'); throw e; }).then(function () { return orgRun('orgSaveAccess', pl, 'Access saved'); }).then(function (okk) {
        if (!okk) return;
        var holders = affected();
        if (!holders.length || !confirm('Apply this to ' + holders.length + ' employee(s) who already have a login?')) return;
        var errs = [], chain = Promise.resolve();
        holders.forEach(function (e) { chain = chain.then(function () { return orgLoginSave(e.id, e.roleId, e.roleId, '', oldBy[e.id]).catch(function (x) { errs.push(e.id + ': ' + x.message); }); }); });
        chain.then(function () { toast(errs.length ? errs.join(' · ') : 'Logins updated', errs.length ? 'bad' : 'ok'); return orgLoadStaff(); }).then(function () { orgDraw(); });
      }).catch(function () {});
      return;
    }
    if (ds.elogin) {
      var eid = ds.elogin, em = orgEmpOf(eid), st0 = orgStaffOf(eid);
      var pin2 = prompt(st0 ? 'New PIN for ' + em.name + ' (4 digits, blank = keep as is):' : 'PIN for ' + em.name + ' (4 digits):', '');
      if (pin2 === null) return; pin2 = String(pin2).trim();
      if (pin2 && !/^\d{4}$/.test(pin2)) return toast('PIN must be 4 digits', 'bad');
      if (!st0 && !pin2) return toast('A new login needs a PIN', 'bad');
      orgLoginSave(eid, em.roleId, em.roleId, pin2).then(function () { toast(pin2 ? 'Login saved — tell them the PIN' : 'Login synced', 'ok'); return orgLoadStaff(); })
        .then(function () { orgDraw(); }, function (e) { toast(e.message, 'bad'); });
      return;
    }
    if (ds.eapply) {
      var ids = Object.keys(ORG.sel).filter(function (k) { return ORG.sel[k]; });
      if (!ids.length) return toast('Tick the employees first', 'bad');
      var rid = $('#orgBulk').value;
      if (!confirm((rid ? 'Give the selected role to ' : 'Remove the role from ') + ids.length + ' employee(s)?')) return;
      var oldM = {}; ids.forEach(function (i) { var e0 = orgEmpOf(i); oldM[i] = e0 ? e0.roleId : ''; });
      orgRun('orgSetEmpRole', { emp: ids.join(','), roleId: rid }, 'Updated ' + ids.length + ' employee(s)').then(function (okk) { if (okk) return orgAfterRole(ids, rid, oldM); });
    }
  });
  document.addEventListener('change', function (ev) {
    var t = ev.target; if (!t || !ORG.d || !t.closest || !t.closest('#view-org')) return;
    var ds = t.dataset;
    if (ds.erole !== undefined && ds.erole !== '') {
      var e1 = orgEmpOf(ds.erole), om = {}; om[ds.erole] = e1 ? e1.roleId : '';
      orgRun('orgSetEmpRole', { emp: ds.erole, roleId: t.value }, 'Role saved').then(function (okk) { if (okk) return orgAfterRole([ds.erole], t.value, om); });
      return;
    }
    if (ds.modk !== undefined) { var bx = $('#orgMod' + ds.modapp); if (bx) { bx.dataset.dirty = '1'; bx.dataset.own = '1'; } return; }
    if (ds.accapp) {                                                 // team badli aur modules custom nahi → naye team ka default tick karo
      var bx2 = $('#orgMod' + ds.accapp);
      if (bx2 && bx2.dataset.own !== '1') {
        var dd2 = (((ORG.d.modDefaults || {})[ds.accapp] || {})[t.value]) || [];
        $$('input[data-modk]', bx2).forEach(function (c) { c.checked = dd2.indexOf(c.dataset.modk) !== -1; });
      }
      return;
    }
    if (ds.dappr) { var da = ORG.d.departments.filter(function (x) { return x.id === ds.dappr; })[0]; if (!da) return; orgRun('orgSaveDept', { id: da.id, name: da.name, active: da.active, approverRoleId: t.value }, t.value ? 'Approver set for ' + da.name : da.name + ' requests now go to Admin'); return; }
    if (ds.rappr) { var ra = ORG.d.roles.filter(function (x) { return x.id === ds.rappr; })[0]; if (!ra) return;
      orgRun('orgSaveRole', { id: ra.id, deptId: ra.deptId, name: ra.name, active: ra.active, approverRoleId: t.value },
        t.value === 'ADMIN' ? ra.name + ' requests now go to Admin' : t.value ? 'Approver set for ' + ra.name : ra.name + ' requests now go to the department approver'); return; }
    if (ds.rmove) { var r = ORG.d.roles.filter(function (x) { return x.id === ds.rmove; })[0]; orgRun('orgSaveRole', { id: r.id, deptId: t.value, name: r.name, active: r.active }, function (res) { return 'Moved' + (res.moved ? ' · ' + res.moved + ' employees updated in master' : ''); }); return; }
    if (t.id === 'orgF') { ORG.f = t.value; orgDrawEmps(); return; }
    if (t.id === 'orgAll') { $$('#orgEmps input[data-esel]').forEach(function (c) { c.checked = t.checked; ORG.sel[c.dataset.esel] = t.checked; }); return; }
    if (ds.esel !== undefined) ORG.sel[ds.esel] = t.checked;
  });
  document.addEventListener('input', function (ev) {
    if (ev.target && ev.target.id === 'orgQ') { ORG.q = ev.target.value; orgDrawEmps(); }
  });
