'use strict';
/* SUITE SHELL — Staff (Emp ID, teams, PIN) · shell/core.js ke globals use karta hai · index.html me isi order me load */

  /* ---------- Staff: har insaan ek baar (Emp ID), apps me team, ek PIN — Links → Staff ---------- */
  var SET = { U: null, ST: null };
  var APP_TXT = { ERP: 'Opportunities', IMS: 'Inventory', SOMS: 'Purchase', SERVICE: 'Service Hub' };
  var APP_ORDER = ['ERP', 'IMS', 'SOMS', 'SERVICE'];
  function staffCard(ST) {
    if (!ST || !ST.success) return '<div class="card"><div class="card-h"><div class="card-t">Staff</div></div><div class="card-b"><div class="notice">' +
      esc((ST && ST.err) || 'Staff list not available') + ' — deploy the latest ERP script and run <b>suiteCentralSetup</b> once.</div></div></div>';
    var noPin = ST.staff.filter(function (s) { return s.active && !s.hasPin; }).length;
    return '<div class="card"><div class="card-h"><div><div class="card-t">Staff <span class="muted">(' + ST.staff.length + ')</span></div>' +
      '<div class="card-s">Each person once, by Emp ID, with one PIN for every app. Department + job role → app teams come from <b>Org Setup</b>.</div></div>' +
      '<div class="row"><input id="stQ" placeholder="Search name / Emp ID" style="width:200px"><button class="btn btn-sm btn-primary" id="stAdd">+ Add person</button></div></div>' +
      '<div class="card-b" style="padding-top:0"><div class="notice' + (ST.on ? '' : ' warn') + '" style="display:flex;gap:12px;align-items:center;flex-wrap:wrap">' +
        '<span style="flex:1;min-width:220px">' + (ST.on
          ? '<b>Central staff is ON</b> — every app reads names, PINs and writes the Work Log here.'
          : '<b>Central staff is OFF</b> — apps still use their own Staff tabs. Set everyone&#39;s PIN first, then switch ON.') +
        (noPin ? ' <span class="chip chip-warn">' + noPin + ' without PIN</span>' : '') + '</span>' +
        '<button class="btn btn-sm" id="stToggle">' + (ST.on ? 'Switch OFF' : 'Switch ON') + '</button></div></div>' +
      '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Emp ID</th><th>Name</th>' + APP_ORDER.map(function (a) { return '<th>' + esc(APP_TXT[a]) + '</th>'; }).join('') +
        '<th>PIN</th><th>Active</th><th></th></tr></thead><tbody id="stRows"></tbody></table></div><div id="staffForm"></div></div>';
  }
  function staffRows() {
    var ST = SET.ST, q = (($('#stQ') || {}).value || '').trim().toLowerCase();
    var L = ST.staff.filter(function (s) { return !q || (s.id + ' ' + s.name + ' ' + s.salesName).toLowerCase().indexOf(q) !== -1; });
    $('#stRows').innerHTML = L.length ? L.map(function (s) {
      return '<tr><td class="mono">' + esc(s.id) + '</td><td><b>' + esc(s.name) + '</b>' + (s.salesName ? '<div class="hint">Sales Name: ' + esc(s.salesName) + '</div>' : '') +
        (s.teamSrc === 'org' ? '<div class="hint">Org: ' + esc([s.orgDept, s.orgRole].filter(Boolean).join(' · ')) + '</div>' : '<div class="hint" style="color:var(--warn,#b45309)">Org Setup me job role nahi — purani team</div>') + '</td>' +
        APP_ORDER.map(function (a) { return '<td>' + (s.teams[a] ? '<span class="chip">' + esc(s.teams[a]) + '</span>' : '<span class="muted">—</span>') + '</td>'; }).join('') +
        '<td>' + (s.hasPin ? '<span class="chip chip-ok">Set</span>' : '<span class="chip chip-warn">Not set</span>') + '</td>' +
        '<td>' + (s.active ? '<span class="chip chip-ok">Yes</span>' : '<span class="chip chip-off">No</span>') + '</td>' +
        '<td style="white-space:nowrap"><button class="btn btn-sm" data-st="' + esc(s.id) + '">Edit</button> <button class="btn btn-sm" data-sdel="' + esc(s.id) + '">Delete</button></td></tr>';
    }).join('') : '<tr><td colspan="9" class="muted">No staff yet — click “Add person”.</td></tr>';
    $$('#stRows [data-st]').forEach(function (b) { b.onclick = function () { staffForm(ST.staff.filter(function (s) { return s.id === b.dataset.st; })[0]); }; });
        $$('#stRows [data-sdel]').forEach(function (b) { b.onclick = function () { delRow(b, { kind: 'staff', empId: b.dataset.sdel }, b.closest('tr').querySelector('b').textContent + ' (' + b.dataset.sdel + ')'); }; });
  }
    function delRow(btn, d, what) {
    if (!confirm('Delete ' + what + '?\n\nThis cannot be undone. Old Work Log entries stay.')) return;
    busy(btn, true, '…');
    authApi('suiteDelete', d).then(function () { toast('Deleted ' + what, 'ok'); VIEWS.settings(); })
      .catch(function (e) { toast(e.message, 'bad'); busy(btn, false); });
  }
  function staffWire() {
    var ST = SET.ST;
    if (!ST || !ST.success) return;
    staffRows();
    $('#stQ').oninput = staffRows;
    $('#stAdd').onclick = function () { staffForm(null); };
    $('#stToggle').onclick = function () {
      var btn = this, on = !ST.on;
      if (on && !confirm('Switch central staff ON?\n\nAll 4 apps will use these names and PINs from now on. People need their NEW PIN.')) return;
      if (!on && !confirm('Switch OFF? Apps go back to their own old Staff tabs.')) return;
      busy(btn, true, 'Saving…');
      authApi('suiteCentralToggle', { on: String(on) }).then(done, function (e) {
        if (on && /no PIN yet/.test(e.message) && confirm(e.message + '\n\nThey cannot pick their name until a PIN is set. Switch ON anyway?'))
          return authApi('suiteCentralToggle', { on: 'true', force: 'true' }).then(done);
        throw e;
      }).catch(function (e) { toast(e.message, 'bad'); busy(btn, false); });
      function done() { toast('Central staff ' + (on ? 'ON' : 'OFF') + ' — apps pick it up within about 5 minutes', 'ok'); VIEWS.settings(); }
    };
  }
  function staffForm(s) {
    var ST = SET.ST, isNew = !s;
    s = s || { id: '', name: '', teams: {}, salesName: '', active: true };
    var emp = (ST.employees || []).filter(function (e) { return !ST.staff.some(function (x) { return x.id === e.id; }); });
    var html = '<div class="card-b" style="border-top:1px solid var(--line)"><div class="card-t" style="margin-bottom:12px">' + (isNew ? 'Add person' : esc(s.name) + ' <span class="muted mono">' + esc(s.id) + '</span>') + '</div>' +
      (isNew ? '<div class="field" style="max-width:420px"><label class="lbl" for="sfEmp">Employee <span class="hint">(Common Employees sheet)</span></label>' +
        (ST.empError ? '<div class="err">' + esc(ST.empError) + '</div>' : '') +
        '<input id="sfEmp" list="sfEmpList" placeholder="Type name or Emp ID" autocomplete="off"><datalist id="sfEmpList">' +
        emp.map(function (e) { return '<option value="' + esc(e.id + ' — ' + e.name) + '">' + esc([e.dept, e.desig].filter(Boolean).join(' · ')) + '</option>'; }).join('') + '</datalist></div>' : '') +
      (s.teamSrc === 'org' ? '<div class="notice" style="margin-top:8px">Teams <b>Org Setup</b> se aati hain — ' + esc([s.orgDept, s.orgRole].filter(Boolean).join(' · ')) + '. Badalni ho to Org Setup me job role ka access badlo.</div>' : '') +
      '<div class="grid g2" style="margin-top:8px">' + APP_ORDER.map(function (a) {
        return '<div class="field"><label class="lbl" for="sfT' + a + '">' + esc(APP_TXT[a]) + ' team</label><select id="sfT' + a + '" class="sfTeam" data-app="' + a + '"' + (s.teamSrc === 'org' ? ' disabled' : '') + '><option value="">— not in this app —</option>' +
          (ST.teams[a] || []).map(function (t) { return '<option' + (s.teams[a] === t ? ' selected' : '') + '>' + esc(t) + '</option>'; }).join('') + '</select></div>';
      }).join('') + '</div>' +
      '<div class="grid g3" style="margin-top:8px">' +
        '<div class="field" id="sfSalesBox"><label class="lbl" for="sfSales">Sales Name <span class="hint">(name on orders)</span></label><input id="sfSales" list="sfSalesList" value="' + esc(s.salesName) + '">' +
          '<datalist id="sfSalesList">' + (ST.salesNames || []).map(function (n) { return '<option value="' + esc(n) + '">'; }).join('') + '</datalist></div>' +
        '<div class="field"><label class="lbl" for="sfPin">' + (isNew || !s.hasPin ? 'PIN (4 digits)' : 'New PIN <span class="hint">(4 digits · blank = no change)</span>') + '</label><input id="sfPin" inputmode="numeric" pattern="[0-9]*" maxlength="4" autocomplete="off"></div>' +
        '<div class="field"><label class="lbl" for="sfActive">Active</label><select id="sfActive"><option value="true">Yes</option><option value="false"' + (s.active ? '' : ' selected') + '>No</option></select></div></div>' +
      '<div class="row" style="margin-top:14px"><button class="btn btn-primary" id="sfSave">Save</button><button class="btn btn-ghost" id="sfCancel">Cancel</button><span class="err" id="sfErr"></span></div></div>';
    $('#staffForm').innerHTML = html;
    var salesToggle = function () {
      var on = $('#sfTERP').value === 'Sales';
      $('#sfSalesBox').style.display = on ? '' : 'none';
    };
    $$('.sfTeam').forEach(function (c) { c.onchange = salesToggle; });
    salesToggle();
    $('#sfCancel').onclick = function () { $('#staffForm').innerHTML = ''; };
    $('#sfSave').onclick = function () {
      var btn = this, d = { isNew: String(isNew), empId: s.id, active: $('#sfActive').value, pin: $('#sfPin').value.trim(), salesName: $('#sfSales').value.trim() };
      if (isNew) {
        var v = ($('#sfEmp').value || '').trim(), m = v.split(' — ')[0].trim().toUpperCase();
        if (!(ST.employees || []).some(function (e) { return e.id === m; })) { $('#sfErr').textContent = 'Pick an employee from the list'; return; }
        d.empId = m;
      }
      APP_ORDER.forEach(function (a) { d[a] = $('#sfT' + a).value; });
      busy(btn, true, 'Saving…');
      authApi('suiteStaffSave', d).then(function () { toast('Saved' + (d.pin ? ' — tell them the new PIN' : ''), 'ok'); VIEWS.settings(); })
        .catch(function (e) { $('#sfErr').textContent = e.message; busy(btn, false); });
    };
    $('#staffForm').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
