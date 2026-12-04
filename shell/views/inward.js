'use strict';
/* SUITE SHELL — Inward entry (Store) · shell/core.js ke globals use karta hai · index.html me isi order me load */

  /* ---------- Inward entry (Store) ---------- */
  var IN = { items: [], photos: [], lines: [] };
  VIEWS.inward = function () {
    var el = $('#view-inward');
    IN.photos = [];
    el.innerHTML = '<div class="wrap">' +
      '<div class="card"><div class="card-h"><div><div class="card-t">New inward</div><div class="card-s">Goes to Purchase (SOMS → Inward Approvals) first. Stock is added in IMS only after approval.</div></div></div>' +
      '<div class="card-b"><div class="grid g2">' +
      '<div class="field span2"><label class="lbl req" for="inItem">Item</label><input id="inItem" list="inItemList" placeholder="Search item…" autocomplete="off"><datalist id="inItemList"></datalist><div class="hint" id="inItemHint"></div></div>' +
      '<div class="field"><label class="lbl" for="inPO">Against SOMS order</label><select id="inPO"><option value="">No order (direct inward)</option></select><div class="hint" id="inPOHint"></div></div>' +
      '<div class="field"><label class="lbl req" for="inQty">Quantity received</label><input id="inQty" type="number" min="0" step="any" inputmode="decimal"></div>' +
      '<div class="field"><label class="lbl" for="inSupplier">Supplier</label><input id="inSupplier"></div>' +
      '<div class="field"><label class="lbl" id="inInvLbl" for="inInvoice">Invoice no.</label><input id="inInvoice"></div>' +
      '<div class="field span2"><label class="lbl" id="inPhotoLbl">Photos (up to 3)</label><div class="row"><label class="btn btn-sm" for="inPhoto">📷 Add photo</label>' +
      '<input id="inPhoto" type="file" accept="image/*" capture="environment" class="hidden"><span class="hint" id="inPhotoHint"></span></div><div class="photos" id="inPhotos"></div></div>' +
      '<div class="field span2"><label class="lbl" for="inRemarks">Remarks</label><textarea id="inRemarks" rows="2"></textarea></div>' +
      '</div><div class="row" style="margin-top:14px"><button class="btn btn-primary" id="inSubmit">Submit for approval</button><span class="err" id="inErr"></span></div></div></div>' +
      '<div class="card"><div class="card-h"><div class="card-t">My recent entries</div></div><div id="inMine"><div class="loading">Loading…</div></div></div></div>';

    var loadItems = IN.items.length ? Promise.resolve(IN.items) : api('IMS', 'suiteItems').then(function (r) { return r.items; });
    loadItems.then(function (list) {
      IN.items = list;
      $('#inItemList').innerHTML = list.map(function (x) { return '<option value="' + esc(x.name) + '">' + esc(x.cat) + '</option>'; }).join('');
    }).catch(function (e) { toast(e.message, 'bad'); });

    $('#inItem').addEventListener('change', onItem);
    $('#inPO').addEventListener('change', syncPoUI);
    $('#inPhoto').addEventListener('change', addPhoto);
    $('#inSubmit').addEventListener('click', submitInward);
    syncPoUI();
    loadMine();
  };
  function onItem() {
    var name = $('#inItem').value.trim(), it = IN.items.filter(function (x) { return x.name.toLowerCase() === name.toLowerCase(); })[0];
    $('#inItemHint').textContent = it ? 'Unit: ' + (it.unit || '—') + ' · Category: ' + (it.cat || '—') : (name ? 'Pick an item from the list' : '');
    var sel = $('#inPO');
    sel.innerHTML = '<option value="">No order (direct inward)</option>';
    IN.lines = [];
    if (!it) return syncPoUI();
    api('IMS', 'suitePendingPO', { item: it.name }).then(function (r) {
      var pos = r.lines;
      IN.lines = pos;
      sel.innerHTML = '<option value="">No order (direct inward)</option>' + pos.map(function (p) {
        return '<option value="' + esc(p.poId) + '" data-supplier="' + esc(p.supplier) + '">' + esc(p.poId + ' · ' + p.supplier + ' · pending ' + p.pendingQty + ' ' + p.unit) + '</option>';
      }).join('');
      if (pos.length === 1) { sel.value = pos[0].poId; }
      syncPoUI();
    }).catch(function () {});
  }
  function syncPoUI() {
    var sel = $('#inPO'), po = sel.value, opt = sel.options[sel.selectedIndex];
    $('#inInvLbl').classList.toggle('req', !po);
    $('#inPhotoLbl').classList.toggle('req', !po);
    if (po && opt && opt.dataset.supplier && !$('#inSupplier').value) $('#inSupplier').value = opt.dataset.supplier;
    var L = (IN.lines || []).filter(function (x) { return x.poId === po; })[0];
    $('#inPOHint').textContent = L ? ('Ordered ' + L.orderedQty + ' · already received ' + L.receivedQty + ' · pending ' + L.pendingQty + ' ' + L.unit + (L.imsPo ? ' · IMS ' + L.imsPo : '')) : '';
  }
  function addPhoto(ev) {
    var f = ev.target.files && ev.target.files[0];
    ev.target.value = '';
    if (!f) return;
    if (IN.photos.length >= 3) { toast('Maximum 3 photos', 'bad'); return; }
    $('#inPhotoHint').textContent = 'Uploading…';
    compress(f).then(function (b64) { return api('IMS', 'uploadInwardPhoto', { data: b64, mime: 'image/jpeg' }); })
      .then(function (r) { IN.photos.push(r.id); drawPhotos(); $('#inPhotoHint').textContent = ''; })
      .catch(function (e) { $('#inPhotoHint').textContent = ''; toast(e.message, 'bad'); });
  }
  function drawPhotos() {
    $('#inPhotos').innerHTML = IN.photos.map(function (id, i) {
      return '<div class="photo-prev"><img src="https://drive.google.com/thumbnail?id=' + encodeURIComponent(id) + '&sz=w200" alt="Photo ' + (i + 1) + '"><button data-i="' + i + '" title="Remove">×</button></div>';
    }).join('');
    $$('#inPhotos button').forEach(function (b) { b.onclick = function () { IN.photos.splice(Number(b.dataset.i), 1); drawPhotos(); }; });
  }
  /** Photo ko max 1600px JPEG me chhota karo (upload fast) */
  function compress(file) {
    return new Promise(function (res, rej) {
      var img = new Image(), url = URL.createObjectURL(file);
      img.onload = function () {
        var k = Math.min(1, 1600 / Math.max(img.width, img.height)), c = document.createElement('canvas');
        c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        res(c.toDataURL('image/jpeg', 0.8).split(',')[1]);
      };
      img.onerror = function () { rej(new Error('Could not read this image')); };
      img.src = url;
    });
  }
  function submitInward() {
    var btn = $('#inSubmit'), err = $('#inErr');
    err.textContent = '';
    var item = $('#inItem').value.trim(), qty = Number($('#inQty').value), po = $('#inPO').value;
    if (!IN.items.some(function (x) { return x.name.toLowerCase() === item.toLowerCase(); })) { err.textContent = 'Pick an item from the list'; return; }
    if (!(qty > 0)) { err.textContent = 'Enter the quantity received'; return; }
    var L = (IN.lines || []).filter(function (x) { return x.poId === po; })[0];
    if (L && qty > L.pendingQty) { err.textContent = 'Only ' + L.pendingQty + ' ' + L.unit + ' is pending on ' + po; return; }
    if (!po && !$('#inInvoice').value.trim()) { err.textContent = 'Invoice number is required without an order'; return; }
    if (!po && !IN.photos.length) { err.textContent = 'Add at least one photo for a direct inward'; return; }
    busy(btn, true, 'Submitting…');
    api('IMS', 'suiteSubmitInward', { item: item, qty: qty, poId: po, supplier: $('#inSupplier').value.trim(), invoice: $('#inInvoice').value.trim(),
      photos: IN.photos.join(','), remarks: $('#inRemarks').value.trim() })
      .then(function (r) { toast('Sent for approval: ' + r.id, 'ok'); VIEWS.inward(); })
      .catch(function (e) { err.textContent = e.message; busy(btn, false); });
  }
  function loadMine() {
    api('IMS', 'suiteMyInwards').then(function (r) {
      var list = r.list;
      $('#inMine').innerHTML = list.length ? '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>ID</th><th>Raised</th><th>Item</th><th class="num">Qty</th><th>PO / Invoice</th><th>Status</th><th>Note</th></tr></thead><tbody>' +
        list.map(function (r) {
          return '<tr><td class="mono">' + esc(r['Approval ID']) + '</td><td class="muted">' + esc(r['Raised At']) + '</td><td>' + esc(r.Item) + '</td><td class="num">' + esc(r.Qty) +
            (r['Accepted Qty'] !== '' && r['Accepted Qty'] != r.Qty ? ' <span class="muted">(acc ' + esc(r['Accepted Qty']) + ')</span>' : '') + '</td><td>' + esc(r['PO ID'] || r.Invoice) + '</td><td>' +
            statusChip(r.Status) + '</td><td>' + esc(r['Decision Note'] || '') + '</td></tr>';
        }).join('') + '</tbody></table></div>' : '<div class="empty">No entries yet</div>';
    }).catch(function (e) { $('#inMine').innerHTML = '<div class="empty">' + esc(e.message) + '</div>'; });
  }
  function statusChip(s) {
    var c = /^Approved/.test(s) ? 'chip-ok' : s === 'Rejected' ? 'chip-bad' : 'chip-warn';
    return '<span class="chip ' + c + '">' + esc(s) + '</span>';
  }
