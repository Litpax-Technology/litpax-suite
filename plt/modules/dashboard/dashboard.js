/* PLT — Dashboard (batteries) · admin-core.js ke globals use karta hai · admin.html me isi order me load */

/* ---------------- Dashboard ---------------- */

function setTab(t) {
  if (!tabAllowed(t)) return;
  state.tab = t; state.expandedPack = null; state.expandedEmp = null;
  if (t === 'manual' && state.sup) state.sup.loaded = false;
  if (t === 'labels') state.labelPlansLoaded = false;
  render();
}
function setSearch(v) { state.search = v; renderContentOnly(); }
function togglePack(i) {
  var p = state.viewPacks[i];
  if (!p) return;
  state.expandedPack = state.expandedPack === p.id ? null : p.id;
  renderContentOnly();
}

function packState(p) {
  var h = p.history;
  var lastResult = String(h[h.length - 1].result || '').toLowerCase();
  if (lastResult === 'fail')   return { key: 'fail',     label: 'Fail',        cls: 'fail' };
  if (lastResult === 'rework') return { key: 'rework',   label: 'Rework',      cls: 'pending' };
  var flagged = (state.stationRows || []).filter(function (r) { return r.complete; })
                                         .map(function (r) { return r.name; });
  var done;
  if (flagged.length) {
    done = h.some(function (x) { return flagged.indexOf(x.station) >= 0; });
  } else {
    var completeStage = (CONFIG.SETTINGS && CONFIG.SETTINGS.CompleteStage) ||
                        (state.stations.length ? state.stations[state.stations.length - 1] : '');
    done = completeStage && h.some(function (x) { return x.station === completeStage; });
  }
  if (done) return { key: 'complete', label: 'Complete', cls: 'pass' };
  return { key: 'progress', label: 'In progress', cls: 'pending' };
}

function renderDashboard() {
  var list = Object.keys(state.packs).map(function (k) { return state.packs[k]; });
  var q = state.search.toLowerCase();
  state.viewPacks = list.filter(function (p) { return !q || p.id.toLowerCase().indexOf(q) >= 0; })
                        .sort(function (a, b) {
                          return b.history[b.history.length - 1].timestamp - a.history[a.history.length - 1].timestamp;
                        });

 var cnt = { progress: 0, complete: 0, fail: 0, rework: 0 };
  list.forEach(function (p) { cnt[packState(p).key]++; });
  var stats = '<div class="stat-grid">' +
    '<div class="stat-card"><div class="num">' + list.length + '</div><div class="lbl">Batteries tracked</div></div>' +
    '<div class="stat-card"><div class="num">' + cnt.progress + '</div><div class="lbl">In progress</div></div>' +
    '<div class="stat-card"><div class="num">' + cnt.complete + '</div><div class="lbl">Complete</div></div>' +
    '<div class="stat-card"><div class="num">' + (cnt.fail + cnt.rework) + '</div><div class="lbl">Fail / Rework</div></div>' +
    '</div>';

  var rows = '';
  state.viewPacks.forEach(function (p, i) {
     var last = p.history[p.history.length - 1];
    var ps = packState(p);
    rows += '<tr style="cursor:pointer" onclick="togglePack(' + i + ')">' +
      '<td class="mono">' + esc(p.id) + '</td>' +
      '<td>' + esc(p.currentStage) + '</td>' +
      '<td>' + esc(last.operatorName) + '</td>' +
      '<td class="mono">' + fmtTime(last.timestamp) + '</td>' +
      '<td><span class="badge ' + ps.cls + '">' + ps.label + '</span></td></tr>';

    if (state.expandedPack === p.id) {
      var items = p.history.map(function (h, idx) {
        var res = String(h.result || '').toLowerCase();
        var badgeCls, badgeTxt;
        if (res === 'fail')        { badgeCls = 'fail';    badgeTxt = 'Fail'; }
        else if (res === 'rework') { badgeCls = 'pending'; badgeTxt = 'Rework'; }
        else                       { badgeCls = 'pass';    badgeTxt = 'Done'; }
        return '<div class="history-item">' +
          '<span class="step-num">' + (idx + 1) + '</span>' +
          '<span style="min-width:150px;">' + esc(h.station) + '</span>' +
          '<span class="mono">' + esc(h.operatorName) + '</span>' +
          '<span class="mono">' + fmtTime(h.timestamp) + '</span>' +
          '<span class="badge ' + badgeCls + '">' + badgeTxt + '</span></div>';
      }).join('');
      rows += '<tr><td colspan="5"><div class="history-detail">' + items + '</div></td></tr>';
    }
  });

  return stats +
    '<div class="panel"><div class="panel-title">Every battery</div>' +
    '<div style="margin-bottom:14px;"><input class="search-input" placeholder="Search a battery serial..." ' +
    'oninput="setSearch(this.value)" value="' + esc(state.search) + '"></div>' +
    (state.viewPacks.length
      ? '<div class="table-wrap"><table><thead><tr><th>Battery</th><th>Current stage</th><th>Last employee</th><th>Last scan</th><th>Status</th></tr></thead><tbody>' + rows + '</tbody></table></div>'
      : '<div class="empty">No scans recorded yet.</div>') +
    '<p style="font-size:12px;color:var(--text-muted);margin:14px 0 0;">Click any battery to see every stage it passed through and who worked on it.</p>' +
    (list.length ? '<div style="margin-top:14px;display:flex;gap:8px;flex-wrap:wrap;">' +
      '<button class="btn secondary" onclick="exportTraceCSV()">Export traceability CSV</button>' +
      '<button class="btn secondary" onclick="refreshAll()">Refresh</button></div>' : '') +
    '</div>';
}

function exportTraceCSV() {
  var rows = [['Battery', 'Stage', 'Employee ID', 'Employee', 'Timestamp', 'Result', 'Floor']];
  Object.keys(state.packs).forEach(function (pid) {
    state.packs[pid].history.forEach(function (h) {
      rows.push([pid, h.station, h.operatorId, h.operatorName,
                 new Date(h.timestamp).toISOString(), h.result, CONFIG.FLOOR || '']);
    });
  });
  downloadCSV(rows, 'battery-traceability-' + (CONFIG.FLOOR || 'export') + '.csv');
}
