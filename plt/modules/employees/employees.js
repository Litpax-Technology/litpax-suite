/* PLT — Employees · admin-core.js ke globals use karta hai · admin.html me isi order me load */

/* ---------------- Employees ---------------- */

function rangeStartMs(range) {
  if (range === 'custom') {
    if (!state.empFrom) return 0;
    var f = new Date(state.empFrom); f.setHours(0, 0, 0, 0);
    return f.getTime();
  }
  var d = new Date(); d.setHours(0, 0, 0, 0);
  if (range === 'today') return d.getTime();
  if (range === 'week') return d.getTime() - 6 * 86400000;
  if (range === 'month') return d.getTime() - 29 * 86400000;
  return 0;
}

function rangeEndMs(range) {
  if (range === 'custom' && state.empTo) {
    var t = new Date(state.empTo); t.setHours(23, 59, 59, 999);
    return t.getTime();
  }
  return Infinity;
}

function rangeLabel() {
  if (state.empRange !== 'custom') return state.empRange;
  return (state.empFrom || 'start') + ' to ' + (state.empTo || 'today');
}

function setCustomFrom(v) { state.empFrom = v; state.empRange = 'custom'; renderContentOnly(); }
function setCustomTo(v) { state.empTo = v; state.empRange = 'custom'; renderContentOnly(); }

function dayKey(ts) {
  var d = new Date(ts);
  return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
}

/** Average minutes between consecutive scans, ignoring break-length gaps. */
function paceMinutes(times) {
  if (!times || times.length < 3) return null;
  var t = times.slice().sort(function (a, b) { return a - b; });
  var sum = 0, n = 0;
  for (var i = 1; i < t.length; i++) {
    var gap = t[i] - t[i - 1];
    if (gap > 0 && gap <= breakGapMs()) { sum += gap; n++; }
  }
  if (n < 2) return null;
  return (sum / n) / 60000;
}

function computeEmployeeStats() {
  var from = rangeStartMs(state.empRange);
  var to = rangeEndMs(state.empRange);
  var byEmp = {};

  state.logs.forEach(function (r) {
    if (r[0] < from || r[0] > to) return;
    var id = r[4];
    if (!id) return;
    if (!byEmp[id]) byEmp[id] = { id: id, name: r[5] || id, total: 0, packs: {}, days: {}, stages: {}, times: [], pass: 0, fail: 0, rework: 0 };
    var e = byEmp[id];
    e.total++;
    e.packs[r[2]] = true;
    e.days[dayKey(r[0])] = true;
    e.times.push(r[0]);
    if (r[6] === 'pass') e.pass++;
    else if (r[6] === 'fail') e.fail++;
    else if (r[6] === 'rework') e.rework++;
    if (!e.stages[r[3]]) e.stages[r[3]] = { name: r[3], count: 0, times: [] };
    e.stages[r[3]].count++;
    e.stages[r[3]].times.push(r[0]);
  });

  return Object.keys(byEmp).map(function (id) {
    var e = byEmp[id];
    e.uniquePacks = Object.keys(e.packs).length;
    e.daysWorked = Object.keys(e.days).length;
    e.avgPerDay = e.daysWorked ? e.total / e.daysWorked : 0;
    e.pace = paceMinutes(e.times);
    e.stageList = Object.keys(e.stages).map(function (k) {
      var st = e.stages[k];
      st.pace = paceMinutes(st.times);
      return st;
    }).sort(function (a, b) { return b.count - a.count; });
    return e;
  }).sort(function (a, b) { return b.total - a.total; });
}

function setEmpRange(r) { state.empRange = r; state.expandedEmp = null; renderContentOnly(); }
function toggleEmp(id) { state.expandedEmp = state.expandedEmp === id ? null : id; renderContentOnly(); }
function fmtPace(p) { return p === null ? '&ndash;' : p.toFixed(1) + ' min'; }

function renderEmployees() {
  var stats = computeEmployeeStats();
  var ranges = [['today', 'Today'], ['week', 'Last 7 days'], ['month', 'Last 30 days'],
                ['all', 'All time'], ['custom', 'Custom dates']];
  var bar = '<div class="range-bar">' + ranges.map(function (r) {
    return '<button class="range-btn ' + (state.empRange === r[0] ? 'active' : '') +
           '" onclick="setEmpRange(\'' + r[0] + '\')">' + r[1] + '</button>';
  }).join('') + '</div>';

  if (state.empRange === 'custom') {
    bar += '<div class="panel" style="padding:16px;"><div class="row" style="max-width:520px;">' +
      '<div class="field"><label>From</label><input type="date" value="' + esc(state.empFrom) +
      '" onchange="setCustomFrom(this.value)"></div>' +
      '<div class="field"><label>To</label><input type="date" value="' + esc(state.empTo) +
      '" onchange="setCustomTo(this.value)"></div>' +
      '</div><p style="font-size:12px;color:var(--text-muted);margin:10px 0 0;">Leave a box empty for an open end. ' +
      'Only scans still within LogLimit are available - raise it in the Settings sheet to look further back.</p></div>';
  }

  if (!stats.length) {
    return bar + '<div class="panel"><div class="empty"><div class="big">No scans in this period</div>' +
           'Pick a wider date range.</div></div>';
  }

  var totalScans = stats.reduce(function (a, e) { return a + e.total; }, 0);
  var summary = '<div class="stat-grid">' +
    '<div class="stat-card"><div class="num">' + stats.length + '</div><div class="lbl">Employees active</div></div>' +
    '<div class="stat-card"><div class="num">' + totalScans + '</div><div class="lbl">Total scans</div></div>' +
    '<div class="stat-card"><div class="num" style="font-size:20px;">' + esc(stats[0].name) + '</div><div class="lbl">Highest output</div></div>' +
    '</div>';

  var rows = '';
  stats.forEach(function (e) {
    rows += '<tr style="cursor:pointer" onclick="toggleEmp(\'' + esc(e.id).replace(/'/g, '') + '\')">' +
      '<td><div class="name">' + esc(e.name) + '</div><div class="sub">' + esc(e.id) + '</div></td>' +
      '<td class="mono">' + e.total + '</td>' +
      '<td class="mono">' + e.uniquePacks + '</td>' +
      '<td class="mono">' + e.daysWorked + '</td>' +
      '<td class="mono">' + e.avgPerDay.toFixed(1) + '</td>' +
      '<td class="mono">' + fmtPace(e.pace) + '</td></tr>';

    if (state.expandedEmp === e.id) {
      var inner = e.stageList.map(function (st) {
        return '<div class="history-item">' +
          '<span style="min-width:160px;">' + esc(st.name) + '</span>' +
          '<span class="mono">' + st.count + ' scans</span>' +
          '<span class="mono">' + fmtPace(st.pace) + ' per battery</span></div>';
      }).join('');
      var qc = (e.pass + e.fail + e.rework)
        ? '<div class="history-item"><span style="min-width:160px;">QC outcomes</span>' +
          '<span class="badge pass">' + e.pass + ' pass</span>' +
          '<span class="badge fail">' + e.fail + ' fail</span>' +
          '<span class="badge pending">' + e.rework + ' rework</span></div>' : '';
      rows += '<tr><td colspan="6"><div class="history-detail">' + inner + qc + '</div></td></tr>';
    }
  });

  return bar + summary +
    '<div class="panel"><div class="panel-title">Output by employee</div>' +
    '<div class="table-wrap"><table><thead><tr>' +
    '<th>Employee</th><th>Scans</th><th>Batteries</th><th>Days</th><th>Avg / day</th><th>Pace</th>' +
    '</tr></thead><tbody>' + rows + '</tbody></table></div>' +
    '<p style="font-size:12px;color:var(--text-muted);margin:14px 0 0;">Click a row for the stage-wise breakdown. ' +
    'Pace is the average time between an employee\'s consecutive scans; gaps over ' + (CONFIG.BREAK_GAP_MINUTES || 30) + ' minutes count as breaks and are excluded. ' +
    'Shown after at least 3 readings.</p>' +
    '<div style="margin-top:14px;"><button class="btn secondary" onclick="exportEmployeeCSV()">Export employee CSV</button></div>' +
    '</div>';
}

function exportEmployeeCSV() {
  var stats = computeEmployeeStats();
  var rows = [['Employee ID', 'Name', 'Stage', 'Scans', 'Pace (min)', 'Period']];
  stats.forEach(function (e) {
    rows.push([e.id, e.name, 'ALL STAGES', e.total, e.pace === null ? '' : e.pace.toFixed(1), rangeLabel()]);
    e.stageList.forEach(function (st) {
      rows.push([e.id, e.name, st.name, st.count, st.pace === null ? '' : st.pace.toFixed(1), rangeLabel()]);
    });
  });
  downloadCSV(rows, 'employee-output-' + rangeLabel().replace(/[^0-9a-zA-Z-]+/g, '_') + '.csv');
}
