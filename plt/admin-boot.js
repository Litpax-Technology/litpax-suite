/* PLT — Shell (tabs) + boot · admin-core.js ke globals use karta hai · admin.html me isi order me load */

/* ---------------- Shell ---------------- */

function renderTabs() {
  var el = document.getElementById('tabs');
  if (!state.unlocked) { el.innerHTML = ''; return; }
 var tabs = [['dashboard', 'Batteries', '🔋'], ['employees', 'Employees', '👥'], ['labels', 'Battery Labels', '🏷️'],
                            ['manual', 'Manual Entry', '✍️'], ['setup', 'Setup', '⚙️'], ['cards', 'Print Cards', '🖨️']]
    .filter(function (t) { return tabAllowed(t[0]); });
  if (!tabAllowed(state.tab)) state.tab = allowedTabs()[0];
  el.innerHTML = tabs.map(function (t) {
    return '<button class="tab ' + (state.tab === t[0] ? 'active' : '') + '" onclick="setTab(\'' + t[0] + '\')">' +
           '<span class="tab-ic">' + t[2] + '</span><span>' + t[1] + '</span></button>';
  }).join('');
  var cur = tabs.filter(function (t) { return t[0] === state.tab; })[0];
  var pt = document.getElementById('pageTitle');
  if (pt && cur) pt.textContent = cur[1];
}

function renderContextBar() {
  var el = document.getElementById('contextBar');
  el.innerHTML = '<div class="context-pill floor">' + esc(CONFIG.FLOOR || 'NO FLOOR') + '</div>';
}

function renderContentOnly() {
  var c = document.getElementById('content');
  if (state.tab === 'dashboard') c.innerHTML = renderDashboard();
  else if (state.tab === 'employees') c.innerHTML = renderEmployees();
  else if (state.tab === 'setup') c.innerHTML = renderSetup();
  else if (state.tab === 'labels') { c.innerHTML = renderLabels(); setTimeout(drawLabels, 30); }
  else if (state.tab === 'cards') { c.innerHTML = renderCards(); setTimeout(drawBarcodes, 30); }
  else if (state.tab === 'manual') c.innerHTML = renderManual();
}

function render() {
  renderTabs();
  renderContextBar();
  updateConn();
  var c = document.getElementById('content');

  if (state.loading) { c.innerHTML = '<div class="empty">Loading from the Sheet...</div>'; return; }
  if (state.statusMsg && !state.stations.length) {
    c.innerHTML = '<div class="panel"><div class="empty"><div class="big">Could not reach the Sheet</div>' +
                  esc(state.statusMsg) + '</div></div>';
    state.statusMsg = '';
    return;
  }
  renderContentOnly();
}

/* ---------------- Boot ---------------- */

render();

// No PIN gate - just fetch settings and load.
call('settings', {}).then(function (res) {
  applySettings(res.settings);
  render();
  loadAll();
  if (CONFIG.POLL_MS) setInterval(refreshAll, Math.max(CONFIG.POLL_MS, 20000));
}, function (err) {
  state.statusMsg = err.message;
  render();
});
