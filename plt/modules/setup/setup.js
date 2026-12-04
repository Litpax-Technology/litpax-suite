/* PLT — Setup · admin-core.js ke globals use karta hai · admin.html me isi order me load */

/* ---------------- Setup ---------------- */


function hallOptions(sel, allowNew) {
  var opts = '<option value="">-- pick hall --</option>';
  state.halls.forEach(function (h) {
    opts += '<option value="' + esc(h) + '"' + (sel === h ? ' selected' : '') + '>' + esc(h) + '</option>';
  });
  if (allowNew) opts += '<option value="__new__">+ new hall...</option>';
  return opts;
}

function hallFromField(selId, newId) {
  var sel = document.getElementById(selId);
  var v = sel ? sel.value : '';
  if (v === '__new__') {
    var nv = document.getElementById(newId);
    return nv ? nv.value.trim() : '';
  }
  return v;
}

function onHallSelect(selId, newWrapId) {
  var sel = document.getElementById(selId);
  var wrap = document.getElementById(newWrapId);
  if (wrap) wrap.style.display = (sel && sel.value === '__new__') ? 'flex' : 'none';
}

function addStaff() {
  var nameEl = document.getElementById('staffName'), idEl = document.getElementById('staffId');
  var name = nameEl.value.trim(), id = idEl.value.trim();
  var hall = hallFromField('staffHall', 'staffHallNew');
  if (!name || !id) { alert('Name and Badge ID are both required.'); return; }
  if (/\s/.test(id)) { alert('Badge ID cannot contain spaces. Check that Name and Badge ID are not swapped.'); return; }
  if (!hall) { alert('Pick or type the hall for this employee.'); return; }
  var empId = (document.getElementById('staffEmp').value || '').trim();
  var role = '';   // role Org Setup se aata hai
  var station = document.getElementById('staffStation').value;
  if (!role) { alert('Pick a role for this employee.'); return; }
  call('addStaff', { id: id, name: name, hall: hall, empId: empId, role: role, station: station }).then(function () {
    state.staff.push({ id: id, name: name, hall: hall, empId: empId, role: role, station: station });
    if (state.halls.indexOf(hall) < 0) state.halls.push(hall);
    nameEl.value = ''; idEl.value = '';
    renderContentOnly();
  }, function (err) { alert(err.message); });
}

function addRoleName() {
  var el = document.getElementById('roleNew'), name = (el.value || '').trim();
  if (!name) { alert('Role ka naam likho.'); return; }
  call('addRole', { name: name }).then(function (res) {
    state.roles = res.roles || state.roles; el.value = ''; renderContentOnly();
  }, function (err) { alert(err.message); });
}
function renameRoleAt(i) {
  var old = staffRoles()[i]; if (!old) return;
  var name = prompt('"' + old + '" ka naya naam:', old);
  if (name === null) return;
  name = name.trim();
  if (!name || name === old) return;
  call('renameRole', { old: old, name: name }).then(function (res) {
    state.roles = res.roles || state.roles;
    state.staff.forEach(function (s) { if (s.role === old) s.role = name; });
    renderContentOnly();
    if (res.moved) alert(res.moved + ' employee ka role "' + name + '" ho gaya.');
  }, function (err) { alert(err.message); });
}
function removeRoleAt(i) {
  var r = staffRoles()[i]; if (!r) return;
  var n = state.staff.filter(function (s) { return s.role === r; }).length;
  if (n) { alert('"' + r + '" par ' + n + ' employee hain. Pehle unka role badlo, phir hatao.'); return; }
  if (!confirm('Role "' + r + '" hata do?')) return;
  call('delRole', { name: r }).then(function (res) {
    state.roles = res.roles || []; renderContentOnly();
  }, function (err) { alert(err.message); });
}

function setStaffAccess(i, field, value) {
  var s = state.staff[i]; if (!s) return;
  var prev = s[field]; s[field] = value;
  call('setStaffAccess', { id: s.id, empId: s.empId || '', role: s.role || '', station: s.station || '' }).then(null, function (err) {
    s[field] = prev; alert('Not saved: ' + err.message); renderContentOnly();
  });
}
function removeStaffAt(i) {
  var s = state.staff[i];
  if (!s || !confirm('Remove ' + s.name + '? Past scan history is kept.')) return;
  call('delStaff', { id: s.id }).then(function () {
    state.staff.splice(i, 1); renderContentOnly();
  }, function (err) { alert(err.message); });
}

function addStation() {
  var el = document.getElementById('stationName');
  var codeEl = document.getElementById('stationCode');
  var name = el.value.trim();
  var code = codeEl ? codeEl.value.trim().toUpperCase() : '';
  var hall = hallFromField('stationHall', 'stationHallNew');
  if (!name) return;
  if (!code) { alert('Enter a short Code (scanner prefix, e.g. SPOT2W).'); return; }
  if (!hall) { alert('Pick or type the hall for this station.'); return; }
  call('addStation', { name: name, hall: hall, code: code }).then(function () {
    state.stations.push(name);
    state.stationRows.push({ name: name, hall: hall, code: code });
    if (state.halls.indexOf(hall) < 0) state.halls.push(hall);
    el.value = ''; if (codeEl) codeEl.value = '';
    renderContentOnly();
  }, function (err) { alert(err.message); });
}

function removeStationAt(i) {
  var s = state.stationRows[i];
  if (!s || !confirm('Remove station "' + s.name + '"? Past scan history is kept.')) return;
  call('delStation', { code: s.code, name: s.name }).then(function () {
    state.stationRows.splice(i, 1);
    state.stations = state.stationRows.map(function (r) { return r.name; });
    renderContentOnly();
  }, function (err) { alert(err.message); });
}

function changeStationHall(code, hall) {
  call('setStationHall', { code: code, hall: hall }).then(function () {
    state.stationRows.forEach(function (r) { if (r.code === code) r.hall = hall; });
    if (hall && state.halls.indexOf(hall) < 0) { state.halls.push(hall); renderContentOnly(); }
  }, function (err) { alert(err.message); });
}

function moveStation(i, dir) {
  var j = i + dir;
  if (j < 0 || j >= state.stationRows.length) return;
  var tmp = state.stationRows[i]; state.stationRows[i] = state.stationRows[j]; state.stationRows[j] = tmp;
  state.stations = state.stationRows.map(function (r) { return r.name; });
  renderContentOnly();
  var codes = state.stationRows.map(function (r) { return r.code || r.name; });
  call('reorderStations', { stations: JSON.stringify(codes) }).then(null, function (err) {
    alert('Order not saved: ' + err.message); loadAll();
  });
}

function renderSetup() {
  var staffRows = state.staff.map(function (s, i) {
    var hall = s.hall ? '<span class="hall-tag">' + esc(s.hall) + '</span>' : '<span class="hall-tag warn">no hall</span>';
    // Role Org Setup se aata hai (Emp ID se) — PLT me alag role list nahi
    var roleSel = s.role ? '<span class="hall-tag">' + esc(s.role) + '</span>' : '<span class="hall-tag warn">no Org role</span>';
    var stSel = '<select class="hall-inline" onchange="setStaffAccess(' + i + ',\'station\',this.value)"><option value="">any station</option>' +
      state.stationRows.map(function (r) { return '<option' + (s.station === r.name ? ' selected' : '') + '>' + esc(r.name) + '</option>'; }).join('') + '</select>';
    return '<div class="list-row"><div><div class="name">' + esc(s.name) + ' ' + hall + '</div>' +
           '<div class="sub">Badge ' + esc(s.id) + (s.empId ? ' · Emp ' + esc(s.empId) : ' · <span style="color:var(--danger)">no Emp ID</span>') + '</div></div>' +
           '<div style="display:flex;gap:6px;align-items:center;">' + roleSel + stSel +
           '<button class="icon-btn danger" onclick="removeStaffAt(' + i + ')">X</button></div></div>';
  }).join('');

var stationRows = state.stationRows.map(function (r, i) {
    var curHall = r.hall || '';
    var codeStr = String(r.code || '').replace(/'/g, '');
    var hallSel = '<select class="hall-inline" onchange="changeStationHall(\'' + codeStr + '\', this.value)">' +
      '<option value="">no hall</option>' +
      state.halls.map(function (h) {
        return '<option value="' + esc(h) + '"' + (curHall === h ? ' selected' : '') + '>' + esc(h) + '</option>';
      }).join('') + '</select>';
    return '<div class="list-row"><div><span class="mono" style="color:var(--accent)">' + (i + 1) + '</span> &nbsp; ' +
      '<span class="name">' + esc(r.name) + '</span> ' +
      (r.code ? '<span class="hall-tag">' + esc(r.code) + '</span>' : '<span class="hall-tag warn">no code</span>') +
      '</div><div style="display:flex;gap:6px;align-items:center;">' +
      hallSel +
      '<button class="icon-btn" onclick="moveStation(' + i + ',-1)">Up</button>' +
      '<button class="icon-btn" onclick="moveStation(' + i + ',1)">Dn</button>' +
      '<button class="icon-btn danger" onclick="removeStationAt(' + i + ')">X</button></div></div>';
  }).join('');

  var st = CONFIG.SETTINGS || {};
  var settingRows = Object.keys(st).filter(function (k) { return k !== 'PinRequired'; })
    .map(function (k) {
      return '<tr><td class="mono">' + esc(k) + '</td><td class="mono">' + esc(st[k]) + '</td></tr>';
    }).join('');

  var settingsPanel = '<div class="panel"><div class="panel-title">Settings (edit in the Sheet)</div>' +
    '<p style="color:var(--text-muted);font-size:13.5px;margin-top:-6px;">These come from the Settings tab of the ' +
    'Google Sheet. Change a value there, then reload this page. Nothing here needs a code change.</p>' +
    '<div class="table-wrap"><table><thead><tr><th>Key</th><th>Current value</th></tr></thead><tbody>' +
    settingRows + '</tbody></table></div></div>';

  var modelRows = state.models.map(function (m) {
    var cell = (m.cellOptions || []).map(function (o) {
      return esc(o.item) + ' ×' + o.qty + ' <span class="hall-tag">' + esc(o.opt) + '</span>';
    }).join('<br>') || '<span class="hall-tag warn">no cell</span>';
    var bms = (m.bmsOptions || []).map(function (o) {
      return esc(o.item) + ' <span class="hall-tag">' + esc(o.opt) + '</span>';
    }).join('<br>') || '<span class="hall-tag warn">no BMS</span>';
    return '<div class="list-row" style="flex-wrap:wrap;gap:10px;align-items:flex-start;">' +
      '<div style="flex:1 1 170px;"><div class="name">' + esc(m.name) + '</div>' +
      '<div class="sub">Serial code: ' + esc(m.code) + '</div></div>' +
      '<div style="flex:1 1 240px;font-size:12px;line-height:1.7;">' + cell + '</div>' +
      '<div style="flex:1 1 200px;font-size:12px;line-height:1.7;">' + bms + '</div></div>';
  }).join('');

  var modelsPanel = '<div class="panel"><div class="panel-title">Battery models (from the Master Sheet)</div>' +
    (state.modelsError ? '<div class="empty" style="color:var(--danger);">' + esc(state.modelsError) + '</div>' : '') +
    (modelRows || '<div class="empty">No active models found in the Master Sheet.</div>') +
    '<p style="font-size:12px;color:var(--text-muted);margin:10px 0 0;">Create or change Models, Cells and BMS only in the <b>Master Sheet</b> ' +
    '(Models + BOM tab). This view is read-only. Master changes show up here within 5 minutes. Serial pattern: ' +
    esc(CONFIG.SETTINGS && CONFIG.SETTINGS.SerialPrefix || 'LP-') + '&lt;serial code&gt;-00001.</p>' +
    '</div>';

   return settingsPanel + modelsPanel +
    '<div class="panel"><div class="panel-title">Employees</div>' +
      (staffRows || '<div class="empty">No employees added yet.</div>') +
      '<div class="row" style="margin-top:12px;">' +
        '<div class="field"><label>Name</label><input id="staffName" placeholder="Full name"></div>' +
        '<div class="field"><label>Badge ID (goes on the barcode)</label><input id="staffId" placeholder="OP-101"></div>' +
                '<div class="field"><label>Hall</label><select id="staffHall" onchange="onHallSelect(\'staffHall\',\'staffHallNewWrap\')">' + hallOptions('', true) + '</select></div>' +
      '</div>' +
      '<div class="row" style="margin-top:8px;">' +
        '<div class="field"><label>Emp ID (same as Suite / My Space)</label><input id="staffEmp" placeholder="e.g. 96"></div>' +
        '<div class="field"><label>Station (optional)</label><select id="staffStation"><option value="">any station</option>' +
          state.stationRows.map(function (r) { return '<option>' + esc(r.name) + '</option>'; }).join('') + '</select></div>' +
      '</div>' +
      '<div class="row" id="staffHallNewWrap" style="display:none;margin-top:8px;"><div class="field"><label>New hall name</label><input id="staffHallNew" placeholder="2 Wheeler"></div></div>' +
      '<div style="margin-top:10px;"><button class="btn" onclick="addStaff()">Add employee</button></div>' +
      '<p style="font-size:12px;color:var(--text-muted);margin:10px 0 0;">The card below shows the name in bold and the badge ID underneath. If they look swapped, remove and re-add.</p>' +
    '</div>' +
    '<div class="panel"><div class="panel-title">Stations (order = line sequence, grouped by hall)</div>' +
      (stationRows || '<div class="empty">No stations added yet.</div>') +
      '<div class="row" style="margin-top:12px;">' +
        '<div class="field"><label>New station name</label><input id="stationName" placeholder="Spot"></div>' +
        '<div class="field"><label>Code (scanner prefix)</label><input id="stationCode" placeholder="SPOT2W"></div>' +
        '<div class="field"><label>Hall</label><select id="stationHall" onchange="onHallSelect(\'stationHall\',\'stationHallNewWrap\')">' + hallOptions('', true) + '</select></div>' +
      '</div>' +
      '<div class="row" id="stationHallNewWrap" style="display:none;margin-top:8px;"><div class="field"><label>New hall name</label><input id="stationHallNew" placeholder="Prismatic"></div></div>' +
      '<div style="margin-top:10px;"><button class="btn" onclick="addStation()">Add station</button></div>' +
      '<p style="font-size:12px;color:var(--text-muted);margin:10px 0 0;">Each station has a unique Code that the scanner sends as a prefix. Station names can repeat across halls; Codes cannot.</p>' +
    '</div>';
}
