'use strict';
/* SUITE SHELL — Approvals · shell/core.js ke globals use karta hai · index.html me isi order me load */

  /* ---------- Approvals ---------- */
  var APR = { tab: 'Pending' };
  VIEWS.approvals = function () {
    var el = $('#view-approvals');
    el.innerHTML = '<div class="wrap"><div class="card"><div class="card-h"><div class="tabs">' +
      ['Pending', 'Done'].map(function (t) { return '<div class="tab' + (APR.tab === t ? ' active' : '') + '" data-t="' + t + '">' + (t === 'Done' ? 'History' : t) + '</div>'; }).join('') +
      '</div></div><div id="aprList"><div class="loading">Loading…</div></div></div></div>';
    $$('#view-approvals .tab').forEach(function (t) { t.onclick = function () { APR.tab = t.dataset.t; VIEWS.approvals(); }; });
    api('IMS', 'suiteListApprovals', { status: APR.tab }).then(function (r) {
      var list = r.list;
      if (APR.tab === 'Pending') { var b = $('#aprBadge'); if (b) { b.textContent = list.length; b.classList.toggle('hidden', !list.length); } }
      $('#aprList').innerHTML = list.length ? list.map(aprCard).join('') : '<div class="empty">' + (APR.tab === 'Pending' ? 'Nothing waiting for approval' : 'No history yet') + '</div>';
      $$('#aprList [data-act]').forEach(function (b) { b.onclick = function () { decide(b.dataset.id, b.dataset.act); }; });
    }).catch(function (e) { $('#aprList').innerHTML = '<div class="empty">' + esc(e.message) + '</div>'; });
  };
  function aprCard(r) {
    var photos = String(r.Photos || '').split(',').filter(String);
    var pending = r.Status === 'Pending';
    return '<div class="apr"><div><div class="apr-title">' + esc(r.Item) + ' · ' + esc(r.Qty) + ' ' + esc(r.Unit) + '</div>' +
      '<div class="apr-meta"><span>ID <b class="mono">' + esc(r['Approval ID']) + '</b></span><span>By <b>' + esc(r['Raised By']) + '</b></span><span>' + esc(r['Raised At']) + '</span>' +
      (r['PO ID'] ? '<span>PO <b>' + esc(r['PO ID']) + '</b></span>' : '<span>Direct inward</span>') +
      (r.Supplier ? '<span>Supplier <b>' + esc(r.Supplier) + '</b></span>' : '') + (r.Invoice ? '<span>Invoice <b>' + esc(r.Invoice) + '</b></span>' : '') + '</div>' +
      (r.Remarks ? '<div class="hint" style="margin-top:6px">' + esc(r.Remarks) + '</div>' : '') +
      (photos.length ? '<div class="photos">' + photos.map(function (id) {
        return '<a href="https://drive.google.com/file/d/' + encodeURIComponent(id) + '/view" target="_blank" rel="noopener"><img src="https://drive.google.com/thumbnail?id=' + encodeURIComponent(id) + '&sz=w200" alt="Inward photo"></a>';
      }).join('') + '</div>' : '') +
      (!pending ? '<div class="apr-meta" style="margin-top:10px">' + statusChip(r.Status) + '<span>by <b>' + esc(r['Decided By']) + '</b> ' + esc(r['Decided At']) + '</span>' +
        (r['Accepted Qty'] !== '' ? '<span>Accepted <b>' + esc(r['Accepted Qty']) + '</b></span>' : '') + (r['Decision Note'] ? '<span>' + esc(r['Decision Note']) + '</span>' : '') + '</div>' +
        (r.Result ? '<div class="hint" style="margin-top:4px">' + esc(r.Result) + '</div>' : '') : '') +
      '</div>' +
      (pending ? '<div class="apr-actions"><div class="field"><label class="lbl" for="acc-' + esc(r['Approval ID']) + '">Accepted qty</label><input type="number" min="0" step="any" id="acc-' + esc(r['Approval ID']) + '" value="' + esc(r.Qty) + '"></div>' +
        '<input id="note-' + esc(r['Approval ID']) + '" placeholder="Note (required to reject)">' +
        '<div class="row"><button class="btn btn-primary btn-sm" data-act="approve" data-id="' + esc(r['Approval ID']) + '">Approve</button>' +
        '<button class="btn btn-danger btn-sm" data-act="reject" data-id="' + esc(r['Approval ID']) + '">Reject</button></div></div>' : '<div></div>') + '</div>';
  }
  function decide(id, act) {
    var acc = $('#acc-' + CSS.escape(id)), note = $('#note-' + CSS.escape(id));
    if (act === 'reject' && !note.value.trim()) { toast('Enter a reason to reject', 'bad'); note.focus(); return; }
    var btns = $$('#aprList [data-id="' + id + '"]');
    btns.forEach(function (b) { b.disabled = true; });
    api('IMS', 'suiteDecideApproval', { id: id, decision: act, acceptedQty: acc ? acc.value : '', note: note.value.trim() })
      .then(function (r) { toast(id + ': ' + r.status, 'ok'); VIEWS.approvals(); })
      .catch(function (e) { toast(e.message, 'bad'); btns.forEach(function (b) { b.disabled = false; }); });
  }
