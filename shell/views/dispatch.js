'use strict';
/* SUITE SHELL — Serial dispatch · shell/core.js ke globals use karta hai · index.html me isi order me load */

  /* ---------- Serial dispatch ---------- */
  var DSP = { items: [], item: null, eligible: {}, picked: [], q: '' };
  VIEWS.dispatch = function () {
    var el = $('#view-dispatch');
    DSP.item = null; DSP.picked = [];
    el.innerHTML = '<div class="wrap"><div class="card"><div class="card-h"><div><div class="card-t">Ready to dispatch</div><div class="card-s">ERP order items with finished packs from the line</div></div>' +
      '<div class="right"><input id="dspSearch" placeholder="Search order, customer, model…" style="width:260px"></div></div><div id="dspItems"><div class="loading">Loading…</div></div></div>' +
      '<div id="dspPanel"></div></div>';
    $('#dspSearch').value = DSP.q;
    $('#dspSearch').oninput = function () { DSP.q = this.value; drawItems(); };
    api('PLT', 'suiteDispatchItems').then(function (r) { DSP.items = r.items; drawItems(); })
      .catch(function (e) { $('#dspItems').innerHTML = '<div class="empty">' + esc(e.message) + '</div>'; });
  };
  function drawItems() {
    var q = DSP.q.toLowerCase(), list = DSP.items.filter(function (r) {
      return !q || [r.itemId, r.orderId, r.customer, r.model].join(' ').toLowerCase().indexOf(q) !== -1;
    });
    $('#dspItems').innerHTML = list.length ? '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Order</th><th>Item</th><th>Customer</th><th>Model</th><th class="num">Qty</th><th class="num">Dispatched</th><th class="num">Ready serials</th></tr></thead><tbody>' +
      list.map(function (r) {
        return '<tr class="click' + (DSP.item && DSP.item.itemId === r.itemId ? ' sel' : '') + '" data-id="' + esc(r.itemId) + '"><td class="mono">' + esc(r.orderId) + '</td><td class="mono">' + esc(r.itemId) + '</td><td>' + esc(r.customer) +
          '</td><td>' + esc(r.model) + '</td><td class="num">' + fmtN(r.qty) + '</td><td class="num">' + fmtN(r.dispatched) + '</td><td class="num">' + fmtN(r.readySerials) +
          (r.sameModelUnlinked ? ' <span class="muted">+' + fmtN(r.sameModelUnlinked) + ' unlinked</span>' : '') + '</td></tr>';
      }).join('') + '</tbody></table></div>' : '<div class="empty">No items ready for dispatch</div>';
    $$('#dspItems tr.click').forEach(function (tr) { tr.onclick = function () { pickItem(tr.dataset.id); }; });
  }
  function pickItem(id) {
    DSP.picked = [];
    $('#dspPanel').innerHTML = '<div class="card"><div class="loading">Loading serials…</div></div>';
    api('PLT', 'suiteDispatchSerials', { itemId: id }).then(function (d) {
      DSP.item = d.item; DSP.eligible = {};
      d.serials.forEach(function (s) { DSP.eligible[s.serial.toUpperCase()] = s; });
      drawItems(); drawPanel(d);
    }).catch(function (e) { $('#dspPanel').innerHTML = '<div class="notice bad">' + esc(e.message) + '</div>'; });
  }
  function drawPanel(d) {
    var it = d.item, n = Object.keys(DSP.eligible).length;
    $('#dspPanel').innerHTML = '<div class="card"><div class="card-h"><div><div class="card-t">' + esc(it.customer) + ' · ' + esc(it.model) + '</div>' +
      '<div class="card-s">Order ' + esc(it.orderId) + ' · Item ' + esc(it.itemId) + ' · Qty ' + fmtN(it.qty) + ' · Already dispatched ' + fmtN(d.dispatched) + ' · ' + fmtN(n) + ' serials ready</div></div></div>' +
      '<div class="card-b"><div class="grid g2">' +
      '<div class="field span2"><label class="lbl" for="dspScan">Scan battery serial</label><input id="dspScan" class="scan-box" autocomplete="off" placeholder="Scan or type serial, then Enter">' +
      '<div class="row" style="justify-content:space-between"><span class="hint" id="dspCount">0 scanned</span><button class="btn btn-ghost btn-sm" id="dspAll">Add all ready serials</button></div><div class="serials" id="dspSerials"></div><div class="hint">* not yet linked to this order item; it gets linked when dispatched</div></div>' +
      '<div class="field"><label class="lbl req" for="dspTransport">Transport name</label><input id="dspTransport"></div>' +
      '<div class="field"><label class="lbl req" for="dspLr">LR / Bilty no.</label><input id="dspLr"></div>' +
      '<div class="field"><label class="lbl" for="dspVehicle">Vehicle no.</label><input id="dspVehicle"></div>' +
      '<div class="field"><label class="lbl" for="dspDriver">Driver no.</label><input id="dspDriver" inputmode="tel"></div>' +
      '<div class="field"><label class="lbl" for="dspDate">Dispatch date</label><input id="dspDate" type="date" value="' + today() + '" max="' + today() + '"></div>' +
      '<div class="field"><label class="lbl" for="dspRemarks">Remarks</label><input id="dspRemarks"></div>' +
      '</div><div class="row" style="margin-top:14px"><button class="btn btn-primary" id="dspSubmit">Dispatch</button><span class="err" id="dspErr"></span></div></div></div>';
    var box = $('#dspScan');
    box.focus();
    box.onkeydown = function (e) { if (e.key === 'Enter') { e.preventDefault(); addSerial(box.value); box.value = ''; } };
    $('#dspAll').onclick = function () { Object.keys(DSP.eligible).forEach(function (k) { if (DSP.picked.indexOf(DSP.eligible[k].serial) === -1) DSP.picked.push(DSP.eligible[k].serial); }); drawSerials(); };
    $('#dspSubmit').onclick = submitDispatch;
    drawSerials();
  }
  function addSerial(raw) {
    var box = $('#dspScan'), s = String(raw || '').trim();
    if (!s) return;
    var hit = DSP.eligible[s.toUpperCase()];
    box.classList.remove('flash-ok', 'flash-bad'); void box.offsetWidth;
    if (!hit) { box.classList.add('flash-bad'); toast(s + ' is not ready for this item', 'bad'); return; }
    if (DSP.picked.indexOf(hit.serial) !== -1) { box.classList.add('flash-bad'); toast(s + ' already scanned', 'bad'); return; }
    DSP.picked.push(hit.serial); box.classList.add('flash-ok'); drawSerials();
  }
  function drawSerials() {
    $('#dspCount').textContent = DSP.picked.length + ' scanned';
    $('#dspSerials').innerHTML = DSP.picked.map(function (s, i) {
      var x = DSP.eligible[s.toUpperCase()] || {};
      return '<span class="serial" title="' + esc((x.cellOpt || '') + ' cell · ' + (x.bmsOpt || '') + ' BMS' + (x.linked ? '' : ' · not yet linked to this item')) + '">' + esc(s) + (x.linked ? '' : ' *') + '<button data-i="' + i + '" title="Remove">×</button></span>';
    }).join('');
    $$('#dspSerials button').forEach(function (b) { b.onclick = function () { DSP.picked.splice(Number(b.dataset.i), 1); drawSerials(); }; });
  }
  function submitDispatch() {
    var btn = $('#dspSubmit'), err = $('#dspErr');
    err.textContent = '';
    if (!DSP.picked.length) { err.textContent = 'Scan at least one serial'; return; }
    if (!$('#dspTransport').value.trim()) { err.textContent = 'Transport name is required'; return; }
    if (!$('#dspLr').value.trim()) { err.textContent = 'LR / Bilty number is required'; return; }
    var it = DSP.item, already = (DSP.items.filter(function (x) { return x.itemId === it.itemId; })[0] || {}).dispatched || 0;
    if (it.qty && already + DSP.picked.length > it.qty && !confirm('This will dispatch more than the order quantity (' + it.qty + '). Continue?')) return;
    if (!confirm('Dispatch ' + DSP.picked.length + ' batteries for ' + it.customer + '?')) return;
    busy(btn, true, 'Dispatching…');
    api('PLT', 'suiteSubmitDispatch', { itemId: it.itemId, serials: DSP.picked.join(','), transport: $('#dspTransport').value.trim(), lr: $('#dspLr').value.trim(),
      vehicle: $('#dspVehicle').value.trim(), driver: $('#dspDriver').value.trim(), date: $('#dspDate').value, remarks: $('#dspRemarks').value.trim() })
      .then(function (r) {
        var imsBad = Object.keys(r.ims).some(function (k) { return /^FAIL/.test(r.ims[k]); });
        toast(r.ref + ': ' + r.count + ' dispatched' + (r.mode === 'SHADOW' ? ' (shadow)' : '') + (imsBad ? ', IMS will retry' : ''), imsBad ? 'bad' : 'ok');
        VIEWS.dispatch();
      })
      .catch(function (e) { err.textContent = e.message; busy(btn, false); });
  }
