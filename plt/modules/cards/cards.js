/* PLT — Print cards · admin-core.js ke globals use karta hai · admin.html me isi order me load */

/* ---------------- Print cards ---------------- */

function isSel(type, i) { return state.sel[type][i] !== false; }

function toggleCard(type, i, el) {
  state.sel[type][i] = !!el.checked;
  var card = document.getElementById('card-' + type + '-' + i);
  if (card) card.className = 'print-card' + (el.checked ? '' : ' unselected');
  updatePrintCount();
}

function selectAllCards(v) {
  state.stations.forEach(function (s, i) { state.sel.station[i] = v; });
  state.staff.forEach(function (s, i) { state.sel.staff[i] = v; });
  ['station', 'staff'].forEach(function (type) {
    var list = type === 'station' ? state.stations : state.staff;
    list.forEach(function (s, i) {
      var box = document.getElementById('chk-' + type + '-' + i);
      var card = document.getElementById('card-' + type + '-' + i);
      if (box) box.checked = v;
      if (card) card.className = 'print-card' + (v ? '' : ' unselected');
    });
  });
  updatePrintCount();
}

function countSelected() {
  var n = 0;
  state.stations.forEach(function (s, i) { if (isSel('station', i)) n++; });
  state.staff.forEach(function (s, i) { if (isSel('staff', i)) n++; });
  return n;
}

function updatePrintCount() {
  var el = document.getElementById('printCount');
  if (el) el.textContent = countSelected();
}

function printSelected() {
  if (!countSelected()) { alert('Nothing selected. Tick at least one card to print.'); return; }
  window.print();
}

function renderCards() {
  return '<div class="panel"><div class="panel-title">Station cards and employee badges</div>' +
    '<p style="color:var(--text-muted);font-size:13.5px;margin-top:-6px;">Untick anything you do not need, then print. ' +
    'Added one new employee? Clear all, tick just that badge, and print a single card.</p>' +
    '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">' +
      '<button class="btn" onclick="printSelected()">Print selected (<span id="printCount">0</span>)</button>' +
      '<button class="btn secondary" onclick="selectAllCards(true)">Select all</button>' +
      '<button class="btn secondary" onclick="selectAllCards(false)">Clear all</button>' +
    '</div></div>' +
    '<div id="printArea">' +
      '<div class="panel"><div class="panel-title">Station cards</div><div class="card-grid" id="stationCards"></div></div>' +
      '<div class="panel"><div class="panel-title">Employee badges</div><div class="card-grid" id="staffCards"></div></div>' +
    '</div>';
}

function ensureJsBarcode(cb) {
  if (typeof JsBarcode !== 'undefined') { cb(true); return; }
  // Primary CDN blocked or slow - try a second one before giving up.
  var s = document.createElement('script');
  s.src = 'https://cdn.jsdelivr.net/npm/jsbarcode@3.11.5/dist/JsBarcode.all.min.js';
  s.onload = function () { cb(typeof JsBarcode !== 'undefined'); };
  s.onerror = function () { cb(false); };
  document.head.appendChild(s);
}

function drawBarcodes() {
  if (state.tab !== 'cards') return;
  var stEl = document.getElementById('stationCards');
  var stfEl = document.getElementById('staffCards');
  if (!stEl || !stfEl) return;

  // Draw the cards first, so labels are visible even if barcodes fail.
  stEl.innerHTML = state.stations.length
    ? state.stations.map(function (s, i) {
        var on = isSel('station', i);
        return '<div class="print-card' + (on ? '' : ' unselected') + '" id="card-station-' + i + '">' +
               '<input type="checkbox" class="card-check" id="chk-station-' + i + '"' + (on ? ' checked' : '') +
               ' onchange="toggleCard(\'station\',' + i + ',this)">' +
               '<div class="label">' + esc(s) + '</div>' +
               '<svg id="stc' + i + '"></svg><div class="sub">STATION:' + esc(s) + '</div></div>';
      }).join('')
    : '<div class="empty">No stations added yet. Add them on the Setup tab.</div>';

  stfEl.innerHTML = state.staff.length
    ? state.staff.map(function (s, i) {
        var on = isSel('staff', i);
        return '<div class="print-card' + (on ? '' : ' unselected') + '" id="card-staff-' + i + '">' +
               '<input type="checkbox" class="card-check" id="chk-staff-' + i + '"' + (on ? ' checked' : '') +
               ' onchange="toggleCard(\'staff\',' + i + ',this)">' +
               '<div class="label">' + esc(s.name) + '</div>' +
               '<svg id="stfc' + i + '"></svg><div class="sub">' + esc(s.id) + '</div></div>';
      }).join('')
    : '<div class="empty">No employees added yet. Add them on the Setup tab.</div>';

  updatePrintCount();

  ensureJsBarcode(function (ok) {
    if (!ok) {
      var msg = '<div class="panel" style="border-color:var(--danger-border);background:var(--danger-dim);">' +
        '<div class="panel-title" style="color:var(--danger);">Barcode library did not load</div>' +
        'The barcode generator is fetched from the internet. This PC could not reach it - check the connection ' +
        'or the network filter, then reload the page. Card names are shown above without barcodes.</div>';
      var area = document.getElementById('printArea');
      if (area && !document.getElementById('bcWarn')) {
        var d = document.createElement('div');
        d.id = 'bcWarn';
        d.innerHTML = msg;
        area.insertBefore(d, area.firstChild);
      }
      return;
    }
    var opts = { format: 'CODE128', width: 2, height: 60, displayValue: false, margin: 6 };
    state.stations.forEach(function (s, i) {
      try { JsBarcode('#stc' + i, 'STATION:' + s, opts); } catch (e) {}
    });
    state.staff.forEach(function (s, i) {
      try { JsBarcode('#stfc' + i, 'STAFF:' + s.id, opts); } catch (e) {}
    });
  });
}
