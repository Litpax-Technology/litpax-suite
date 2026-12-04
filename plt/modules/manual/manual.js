/* PLT — Manual entry · admin-core.js ke globals use karta hai · admin.html me isi order me load */

/* ---------------- Manual Entry (Task 0) ---------------- */

state.sup = { token: '', plans: [], warn: '', today: [], pick: '', loaded: false, loading: false, busy: false, date: supToday() };

function supToday() {
  var d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
function supSetDate(v) { state.sup.date = v || supToday(); state.sup.pick = ''; state.sup.loaded = false; renderContentOnly(); }
try { state.sup.token = sessionStorage.getItem('plt_sup') || ''; } catch (e) {}

function supByVal() { try { return localStorage.getItem('plt_sup_by') || ''; } catch (e) { return ''; } }
function supBy() {
  var el = document.getElementById('supBy');
  var v = el ? el.value.trim() : '';
  try { localStorage.setItem('plt_sup_by', v); } catch (e) {}
  return v;
}

function supLogout() {
  state.sup.token = ''; state.sup.loaded = false; state.sup.plans = []; state.sup.today = []; state.sup.pick = '';
  try { sessionStorage.removeItem('plt_sup'); } catch (e) {}
  renderContentOnly();
}

function supErr(err) {
  var m = (err && err.message) || String(err);
  alert(m);
  if (/login|session/i.test(m)) supLogout();
}

function supLogin() {
  var el = document.getElementById('supPin');
  var pin = el ? el.value.trim() : '';
  if (!pin) { alert('Enter the PIN'); return; }
  call('supLogin', { pin: pin }).then(function (res) {
    state.sup.token = res.token;
    try { sessionStorage.setItem('plt_sup', res.token); } catch (e) {}
    state.sup.loaded = false;
    renderContentOnly();
  }, function (err) { alert(err.message); });
}

function supLoad() {
  if (!state.sup.token || state.sup.loading) return;
  state.sup.loading = true;
  call('pendingPlans', { token: state.sup.token, date: state.sup.date }).then(function (r1) {
    state.sup.plans = r1.plans || [];
    state.sup.warn = r1.warn || '';
    return call('todayCompletions', { token: state.sup.token });
  }).then(function (r2) {
    state.sup.today = (r2 && r2.rows) || [];
    state.sup.loaded = true; state.sup.loading = false;
    if (state.tab === 'manual') renderContentOnly();
  }, function (err) {
    state.sup.loading = false; state.sup.loaded = true;
    supErr(err);
  });
}

function supRefresh() { state.sup.loaded = false; renderContentOnly(); }
function supPickPlan(id) { state.sup.pick = id; renderContentOnly(); }

/* Mode A — 10-10 ke batch me bhejta hai, taaki scanner ka lock zyada der na ruke */
function supBulk() {
  if (state.sup.busy) return;
  var pl = state.sup.plans.filter(function (p) { return p.key === state.sup.pick; })[0];
  if (!pl) { alert('Choose a plan above first'); return; }
  var qty = parseInt(document.getElementById('supQty').value, 10) || 0;
  var worker = document.getElementById('supWorkerA').value;
  var by = supBy();
  if (!by) { alert('Enter the Entered By name'); return; }
  if (qty < 1) { alert('Enter a qty'); return; }
  if (qty > pl.pending) { alert('Only ' + pl.pending + ' pending in this plan'); return; }
  if (qty > pl.available) { alert('Only ' + pl.available + ' serials left for ' + pl.model + ' — generate labels first'); return; }
  if (!confirm(pl.planId + ' (' + pl.model + ') — ' + qty + ' batteries: mark as Complete?')) return;

  state.sup.busy = true;
  var btn = document.getElementById('supBulkBtn');
  var left = qty, doneAll = [], skippedAll = [];

  function finish(err) {
    state.sup.busy = false;
    var m = doneAll.length + ' batteries marked Complete.';
    if (skippedAll.length) m += '\n\nSkipped:\n' + skippedAll.join('\n');
    if (err) m += '\n\nStopped: ' + err.message;
    alert(m);
    if (err && /login|session/i.test(err.message)) { supLogout(); return; }
    state.sup.loaded = false;
    renderContentOnly();
  }

  function next() {
    if (left <= 0) { finish(); return; }
    var n = Math.min(10, left);
    if (btn) { btn.disabled = true; btn.textContent = 'Saving... ' + doneAll.length + '/' + qty; }
    call('manualComplete', {
      token: state.sup.token, planKey: pl.key, qty: n, enteredBy: by, workerId: worker
    }).then(function (res) {
      doneAll = doneAll.concat(res.completed || []);
      skippedAll = skippedAll.concat(res.skipped || []);
      left -= n;
      if ((res.skipped || []).length) left = 0;      // hall set nahi to aage mat badho
      next();
    }, function (err) { finish(err); });
  }
  next();
}

/* Mode B — ek serial, ek station */
function supSerial() {
  var serial = document.getElementById('supSerial').value.trim();
  var station = document.getElementById('supStation').value;
  var worker = document.getElementById('supWorkerB').value;
  var by = supBy();
  if (!by) { alert('Enter the Entered By name'); return; }
  if (!serial || !station || !worker) { alert('Serial, Station and Worker are all required'); return; }
  call('manualScan', {
    token: state.sup.token, serial: serial, station: station, workerId: worker, enteredBy: by
  }).then(function () {
    alert('Saved: ' + serial + ' @ ' + station);
    state.sup.loaded = false;
    renderContentOnly();
  }, supErr);
}

function supUndo(serial) {
  var by = supBy();
  if (!by) { alert('Enter the Entered By name'); return; }
  if (!confirm('Undo Complete: ' + serial + '?\nThe battery will go back to "In progress".')) return;
  call('undoComplete', { token: state.sup.token, serial: serial, enteredBy: by })
    .then(function () { state.sup.loaded = false; renderContentOnly(); }, supErr);
}

function renderManual() {
  var s = state.sup;

  if (!s.token) {
    return '<div class="panel" style="max-width:420px;"><div class="panel-title">Supervisor login</div>' +
      '<p style="color:var(--text-muted);font-size:13.5px;margin-top:-6px;">Manual Entry is for supervisors only.</p>' +
      '<div class="field"><label>Supervisor PIN</label>' +
      '<input id="supPin" type="password" onkeydown="if(event.key===\'Enter\')supLogin()"></div>' +
      '<div style="margin-top:10px;"><button class="btn" onclick="supLogin()">Login</button></div></div>';
  }

  if (!s.loaded) { setTimeout(supLoad, 10); return '<div class="empty">Loading plans...</div>'; }

  var workerOpts = function (optional) {
    return '<option value="">' + (optional ? '-- (optional) --' : '-- choose worker --') + '</option>' +
      state.staff.map(function (w) {
        return '<option value="' + esc(w.id) + '">' + esc(w.name) + ' (' + esc(w.id) + ')' +
               (w.hall ? ' · ' + esc(w.hall) : '') + '</option>';
      }).join('');
  };
  var stationOpts = '<option value="">-- choose station --</option>' + state.stationRows.map(function (r) {
    return '<option value="' + esc(r.name) + '">' + esc(r.name) + (r.hall ? ' · ' + esc(r.hall) : '') +
           (r.complete ? ' (Complete)' : '') + '</option>';
  }).join('');

  var top = '<div class="panel"><div style="display:flex;gap:10px;flex-wrap:wrap;align-items:flex-end;">' +
    '<div class="field"><label>Plan Date</label>' +
    '<input type="date" value="' + esc(s.date) + '" onchange="supSetDate(this.value)"></div>' +
    '<div class="field" style="min-width:220px;"><label>Entered By (your name)</label>' +
    '<input id="supBy" value="' + esc(supByVal()) + '" placeholder="Supervisor name"></div>' +
    '<button class="btn secondary" onclick="supRefresh()">Refresh</button>' +
    '<button class="btn secondary" onclick="supLogout()">Logout</button></div></div>';

  // Mode A
  var planRows = s.plans.map(function (p) {
    var on = s.pick === p.key;
    if (p.pending <= 0) {
      return '<tr style="opacity:.55;">' +
        '<td><span class="badge pass">✓ Done</span></td>' +
        '<td class="mono">' + esc(p.planId) + '</td><td>' + esc(p.date) + '</td>' +
        '<td class="mono">' + esc(p.orderId) + '</td><td>' + esc(p.customer) + '</td>' +
        '<td>' + esc(p.model) + '</td><td class="mono">' + p.planned + '</td>' +
        '<td class="mono">' + p.done + '</td><td class="mono">0</td><td class="mono">—</td></tr>';
    }
    return '<tr style="cursor:pointer;' + (on ? 'background:rgba(99,102,241,.10);' : '') + '" ' +
      'data-p="' + esc(p.key) + '" onclick="supPickPlan(this.dataset.p)">' +
      '<td><input type="radio"' + (on ? ' checked' : '') + '></td>' +
      '<td class="mono">' + esc(p.planId) + '</td><td>' + esc(p.date) + '</td>' +
      '<td class="mono">' + esc(p.orderId) + '</td><td>' + esc(p.customer) + '</td>' +
      '<td>' + esc(p.model) + '</td><td class="mono">' + p.planned + '</td>' +
      '<td class="mono">' + p.done + '</td><td class="mono"><b>' + p.pending + '</b></td>' +
      '<td class="mono"' + (p.available < p.pending ? ' style="color:var(--danger);"' : '') + '>' + p.available + '</td></tr>';
  }).join('');

  var modeA = '<div class="panel"><div class="panel-title">A · Bulk Complete (plan-wise)</div>' +
    (s.warn ? '<div style="color:var(--danger);font-size:13px;margin-bottom:8px;">⚠ ' + esc(s.warn) + '</div>' : '') +
    (s.plans.length
      ? '<div class="table-wrap"><table><thead><tr><th></th><th>Plan</th><th>Date</th><th>Order</th><th>Customer</th>' +
        '<th>Model</th><th>Planned</th><th>Done</th><th>Pending</th><th>Serials left</th></tr></thead><tbody>' +
        planRows + '</tbody></table></div>'
      : '<div class="empty">No Planned Slip in ERP for ' + esc(s.date) + '.</div>') +
    '<div class="row" style="margin-top:12px;max-width:640px;">' +
      '<div class="field"><label>Qty completed</label><input id="supQty" type="number" min="1" value="1"></div>' +
      '<div class="field"><label>Worker</label><select id="supWorkerA">' + workerOpts(true) + '</select></div>' +
    '</div>' +
    '<div style="margin-top:10px;"><button class="btn" id="supBulkBtn" onclick="supBulk()"' +
      (s.pick ? '' : ' disabled') + '>Mark Complete</button></div>' +
    '<p style="font-size:12px;color:var(--text-muted);margin:10px 0 0;">The oldest remaining serials of that plan\'s model ' +
    'will be marked Complete and linked to the plan. If "Serials left" is low, generate more from Battery Labels first.</p></div>';

  // Mode B
  var modeB = '<div class="panel"><div class="panel-title">B · Serial-wise (for a missed scan)</div>' +
    '<div class="row" style="max-width:860px;">' +
      '<div class="field"><label>Serial</label><input id="supSerial" placeholder="LP-6040-00001"></div>' +
      '<div class="field"><label>Station</label><select id="supStation">' + stationOpts + '</select></div>' +
      '<div class="field"><label>Worker</label><select id="supWorkerB">' + workerOpts(false) + '</select></div>' +
    '</div>' +
    '<div style="margin-top:10px;"><button class="btn" onclick="supSerial()">Save</button></div></div>';

  // Aaj ke Completions
  var todayRows = s.today.map(function (r) {
    var src = r.source === 'Manual' ? '<span class="badge pending">Manual</span>' : '<span class="badge pass">Scanner</span>';
    var st = r.status === 'Active' ? '<span class="badge pass">Active</span>' : '<span class="badge fail">' + esc(r.status) + '</span>';
    var act = r.status === 'Active'
      ? '<button class="icon-btn danger" data-s="' + esc(r.serial) + '" onclick="supUndo(this.dataset.s)">Undo</button>' : '';
    return '<tr><td class="mono">' + esc(r.time) + '</td><td class="mono">' + esc(r.serial) + '</td>' +
      '<td>' + esc(r.model) + '</td><td class="mono">' + esc(r.planId || '—') + '</td>' +
      '<td class="mono">' + esc(r.orderId || '—') + '</td><td>' + src + '</td><td>' + esc(r.by || '—') + '</td>' +
      '<td>' + st + '</td><td>' + act + '</td></tr>';
  }).join('');

  var today = '<div class="panel"><div class="panel-title">Batteries completed today (' + s.today.length + ')</div>' +
    (s.today.length
      ? '<div class="table-wrap"><table><thead><tr><th>Time</th><th>Serial</th><th>Model</th><th>Plan</th>' +
        '<th>Order</th><th>Source</th><th>Entered By</th><th>Status</th><th></th></tr></thead><tbody>' +
        todayRows + '</tbody></table></div>'
      : '<div class="empty">No batteries completed today yet.</div>') + '</div>';

  return top + modeA + modeB + today;
}
