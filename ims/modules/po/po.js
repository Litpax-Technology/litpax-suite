/* IMS — PO list / receive / from reorder · core.js ke globals use karta hai · index.html me isi order me load */

// ============================================================
// PO SYSTEM
// ============================================================

// ── PO STATE ──
let _pos = [];
let _expandedPO = null;
let _poTrack = {};   // Suite: IMS PO → SOMS status
const PO_STAGE = {
  'Ordered':              { t: '🛒 Ordered',                 c: 'b-in'  },
  'Received by Purchase': { t: '📦 Received by Purchase', c: 'b-dep' },
  'Approval Pending':     { t: '📝 Approval pending',        c: 'b-dep' },
  'Partly In Stock':      { t: '◐ Partly in stock',          c: 'b-dep' },
  'In Stock':             { t: '✅ In stock',       c: 'b-ok'  },
};

// ── LOAD POs ──
async function loadIndents() {
  document.getElementById('indent-tb').innerHTML = `<tr class="lrow"><td colspan="7"><span class="loader"></span></td></tr>`;
  const statusF = document.getElementById('indent-status-f').value;
  try {
    const body = statusF ? { status: statusF } : {};
    _pos = await api('getPOs', body);
    renderPOs();
    if (suiteTok()) {   // SOMS order / receiving / stock status
      try { _poTrack = (await api('suitePoTrack', { token: suiteTok() })).track || {}; renderPOs(); } catch (e) { toast('Could not load SOMS status: ' + e.message, 'err'); }
    }
  } catch(e) { toast(e.message, 'err'); }
}

// ── RENDER PO LIST ──
function renderPOs() {
  const tb = document.getElementById('indent-tb');
  const em = document.getElementById('indent-empty');
  if (!_pos.length) { tb.innerHTML = ''; em.style.display = 'block'; return; }
  em.style.display = 'none';

  tb.innerHTML = _pos.map(po => {
    const stColor = po.status === 'Completed' ? 'b-ok'
                  : po.status === 'Cancelled'  ? 'b-ro'
                  : po.status === 'Partial'     ? 'b-dep'
                  : 'b-in';
    const isExpanded = _expandedPO === po.poId;
    const T = _poTrack[po.poId];
    const live = T && po.status !== 'Cancelled' && po.status !== 'Completed';
    const stage = live ? (PO_STAGE[T.stage] || { t: T.stage, c: 'b-in' }) : null;
    const supplier = po.supplier || (T && T.vendors.join(', ')) || '—';
    const expDate = po.expectedDate || (T && T.expected) || '';
    const statusCell = stage
      ? `<span class="badge ${stage.c}">${stage.t}</span>
         <div style="font-size:11px;color:var(--muted);margin-top:4px;line-height:1.5;">
           SOMS: <span style="font-family:var(--mono);">${htmlEnc(T.orders.join(', '))}</span><br>
           Ordered ${T.ordered} · Received ${T.somsReceived} · In stock ${T.inStock}${T.waiting ? ` · Awaiting approval ${T.waiting}` : ''}
         </div>`
      : (suiteTok() && po.status === 'Pending' ? `<span class="badge b-in">⏳ Not ordered yet (SOMS)</span>` : `<span class="badge ${stColor}">${po.status}</span>`);
    return `
      <tr style="cursor:pointer;" onclick="togglePOExpand('${po.poId}')">
        <td style="font-family:var(--mono);font-size:11px;color:var(--accent);font-weight:700;">${po.poId}</td>
        <td style="font-size:12px;color:var(--muted);">${fmtD(po.date)}</td>
        <td style="font-weight:600;">${htmlEnc(supplier)}</td>
        <td style="font-size:12px;color:${expDate && String(expDate).slice(0,10) < today() && po.status==='Pending' ? 'var(--red)' : 'var(--muted)'};">${fmtD(String(expDate).slice(0,10)) || '—'}</td>
        <td>${statusCell}</td>
        <td style="font-family:var(--mono);font-size:12px;">${po.totalItems} items</td>
        <td style="white-space:nowrap;">
          <button class="btn bg bsm" style="font-size:11px;padding:4px 8px;" title="Print PO" onclick="event.stopPropagation();printPOById('${po.poId}','${po.supplier||''}','${po.expectedDate||''}')">🖨</button>
          ${po.status !== 'Completed' && po.status !== 'Cancelled' ? `
            <button class="btn brd bsm" style="font-size:11px;padding:4px 8px;margin-left:4px;" onclick="event.stopPropagation();cancelPOConfirm('${po.poId}')">✕</button>
          ` : ''}
          <span style="font-size:11px;color:var(--muted);margin-left:6px;">${isExpanded ? '▲' : '▼'}</span>
        </td>
      </tr>
      ${isExpanded ? `
      <tr id="po-expand-${po.poId}">
        <td colspan="7" style="padding:0;background:#f8faff;border-bottom:2px solid var(--accent);">
          <div id="po-items-wrap-${po.poId}" style="padding:12px 20px;">
            <div style="color:var(--muted);font-size:12px;padding:8px 0;"><span class="loader"></span> Loading items...</div>
          </div>
        </td>
      </tr>` : ''}
    `;
  }).join('');

  if (_expandedPO) loadPOItems(_expandedPO);
}

async function togglePOExpand(poId) {
  _expandedPO = (_expandedPO === poId) ? null : poId;
  renderPOs();
}

async function loadPOItems(poId) {
  const wrap = document.getElementById('po-items-wrap-' + poId);
  if (!wrap) return;
  try {
    const po = _pos.find(p => p.poId === poId);
    const [items, pend] = await Promise.all([
      api('getPOItems', { poId }),
      api('getPendingInwards', { poId, status: 'Pending' }).catch(() => ({ data: [] })),
    ]);
    const pendSet = new Set((pend.data || []).map(p => String(p.itemName).toLowerCase()));
    if (!items.length) {
      wrap.innerHTML = `
        <div style="color:var(--muted);font-size:12px;padding:8px 0;">No items found</div>
        ${po && po.status !== 'Completed' && po.status !== 'Cancelled' ? `
          <div style="margin-top:12px;">
            <button class="btn bg bsm" onclick="openAddPOItemModal('${poId}')">+ Add Item</button>
          </div>
        ` : ''}
      `;
      return;
    }

    const pendingCount   = items.filter(i => i.status === 'Pending').length;
    const partialCount   = items.filter(i => i.status === 'Partial').length;
    const shortCount     = items.filter(i => i.status === 'Short Closed').length;
    const receivedCount  = items.filter(i => i.status === 'Received').length;
    const cancelledCount = items.filter(i => i.status === 'Cancelled').length;

    wrap.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;">
        <div style="display:flex;gap:12px;font-size:12px;">
          <span style="color:var(--orange);">⏳ Pending: <b>${pendingCount}</b></span>
          ${partialCount > 0 ? `<span style="color:var(--accent);">◐ Partial: <b>${partialCount}</b></span>` : ''}
          <span style="color:var(--green);">✓ Received: <b>${receivedCount}</b></span>
          ${shortCount > 0 ? `<span style="color:var(--red);">⛔ Short Closed: <b>${shortCount}</b></span>` : ''}
          ${cancelledCount > 0 ? `<span style="color:var(--muted);">✕ Cancelled: <b>${cancelledCount}</b></span>` : ''}
        </div>
      </div>
      <table style="width:100%;border-collapse:collapse;font-size:13px;">
        <thead>
          <tr style="background:var(--s2);">
            <th style="text-align:left;padding:8px 12px;font-size:10px;font-weight:700;color:var(--muted);text-transform:uppercase;letter-spacing:.7px;border-bottom:1px solid var(--border);">Item</th>
            <th style="padding:8px 12px;font-size:10px;font-weight:700;color:var(--muted);text-transform:uppercase;letter-spacing:.7px;border-bottom:1px solid var(--border);text-align:center;">Ordered</th>
            <th style="padding:8px 12px;font-size:10px;font-weight:700;color:var(--muted);text-transform:uppercase;letter-spacing:.7px;border-bottom:1px solid var(--border);text-align:center;">Received</th>
                        <th style="padding:8px 12px;font-size:10px;font-weight:700;color:var(--muted);text-transform:uppercase;letter-spacing:.7px;border-bottom:1px solid var(--border);text-align:center;">Balance</th>
            <th style="padding:8px 12px;font-size:10px;font-weight:700;color:var(--muted);text-transform:uppercase;letter-spacing:.7px;border-bottom:1px solid var(--border);text-align:center;">Status</th>
            <th style="padding:8px 12px;font-size:10px;font-weight:700;color:var(--muted);text-transform:uppercase;letter-spacing:.7px;border-bottom:1px solid var(--border);">Invoice / Date</th>
            <th style="padding:8px 12px;border-bottom:1px solid var(--border);"></th>
          </tr>
        </thead>
        <tbody>
          ${items.map(item => {
            const isOpen = item.status === 'Pending' || item.status === 'Partial';
            const bal = item.balance != null ? item.balance : Math.max(0, item.orderedQty - item.receivedQty);
            const nm  = item.itemName.replace(/'/g,"\\'");
            const sup = ((po && po.supplier) || '').replace(/'/g,"\\'");
            const stBadgeStr = item.status === 'Received'     ? '<span class="badge b-ok">✓ Received</span>'
                          : item.status === 'Partial'      ? '<span class="badge b-in">◐ Partial</span>'
                          : item.status === 'Short Closed' ? '<span class="badge b-ro">⛔ Short Closed</span>'
                          : item.status === 'Cancelled'    ? '<span class="badge b-ro">✕ Cancelled</span>'
                          : '<span class="badge b-dep">⏳ Pending</span>';
            const hist = (item.receipts || []).map(rc =>
              `<div>📥 ${fmtD(rc.date)} · <b style="font-family:var(--mono);">${rc.qty}</b>${rc.invoice ? ' · ' + rc.invoice : ''}${rc.by ? ' · ' + rc.by : ''}</div>`).join('');
            let action = '—';
            if (isOpen && pendSet.has(item.itemName.toLowerCase())) {
              action = '<span class="badge b-dep">⏳ Approval Pending</span>';
            } else if (isOpen) {
              action = `<button class="btn bgn bsm" style="font-size:11px;padding:4px 10px;" onclick="openReceivePOItemModal('${poId}','${nm}',${item.orderedQty},'${sup}',${bal},${item.receivedQty})">📥 Receive</button>`;
              if (item.status === 'Pending')
                action += `<button class="btn brd bsm" style="font-size:11px;padding:4px 8px;margin-left:4px;" title="Cancel item" onclick="cancelPOItemConfirm('${poId}','${nm}')">✕</button>`;
              if (item.status === 'Partial' && _currentRole === 'admin')
                action += `<button class="btn brd bsm" style="font-size:11px;padding:4px 8px;margin-left:4px;" title="Close the balance qty" onclick="shortClosePOItemConfirm('${poId}','${nm}',${bal})">⛔ Short Close</button>`;
            }
            const balCell = isOpen ? `<span style="color:var(--orange);">${bal}</span>`
                          : item.status === 'Short Closed' ? `<span style="color:var(--red);font-size:11px;">${item.shortQty || (item.orderedQty - item.receivedQty)} short</span>`
                          : '—';
            return `<tr style="border-bottom:1px solid var(--border);">
              <td style="padding:10px 12px;font-weight:600;color:var(--navy);">${item.itemName}
                <div style="font-size:11px;font-weight:400;color:var(--muted);">${item.unit}</div>
                ${hist ? `<div style="font-size:11px;font-weight:400;color:var(--muted);margin-top:4px;line-height:1.6;">${hist}</div>` : ''}
              </td>
              <td style="padding:10px 12px;text-align:center;font-family:var(--mono);font-weight:700;">${item.orderedQty}</td>
              <td style="padding:10px 12px;text-align:center;font-family:var(--mono);font-weight:700;color:var(--green);">${item.receivedQty > 0 ? item.receivedQty : '—'}</td>
              <td style="padding:10px 12px;text-align:center;font-family:var(--mono);font-weight:700;">${balCell}</td>
              <td style="padding:10px 12px;text-align:center;">${stBadgeStr}</td>
              <td style="padding:10px 12px;font-size:11px;color:var(--muted);">
                ${item.invoice ? `<div>${item.invoice}</div>` : ''}
                ${item.receivedDate ? `<div>${fmtD(item.receivedDate)}</div>` : '—'}
              </td>
              <td style="padding:10px 12px;white-space:nowrap;">${action}</td>
            </tr>`;
          }).join('')}
        </tbody>
      </table>
      ${po && po.status !== 'Completed' && po.status !== 'Cancelled' ? `
        <div style="margin-top:12px;padding-bottom:4px;">
          <button class="btn bg bsm" onclick="openAddPOItemModal('${poId}')">+ Add Item</button>
        </div>
      ` : ''}
    `;
  } catch(e) {
    if (wrap) wrap.innerHTML = `<div style="color:var(--red);font-size:12px;padding:8px 0;">Error: ${e.message}</div>`;
  }
}

// ── RECEIVE PO ITEM MODAL ──
let _currentPOReceive = null;

function openReceivePOItemModal(poId, itemName, orderedQty, supplier, balance, receivedQty) {
  _reqIds.recv = newReqId();
  const bal = (balance != null) ? Number(balance) : Number(orderedQty);
  _currentPOReceive = { poId, itemName, orderedQty, supplier, balance: bal };
  document.getElementById('recv-info').innerHTML = `
    <div style="font-weight:600;font-size:14px;margin-bottom:4px;">${itemName}</div>
    <div style="color:var(--muted);font-size:12px;">PO: <b style="color:var(--accent);">${poId}</b> &nbsp;|&nbsp; Ordered: <b style="font-family:var(--mono);color:var(--navy);">${orderedQty}</b>
      &nbsp;|&nbsp; Received: <b style="font-family:var(--mono);color:var(--green);">${Number(receivedQty) || 0}</b>
      &nbsp;|&nbsp; Balance: <b style="font-family:var(--mono);color:var(--orange);">${bal}</b></div>`;
  const rq = document.getElementById('recv-qty');
  rq.value = bal;
  rq.removeAttribute('max');                       // more than ordered can also be received
  rq.oninput = updRecvExcess;
  let ex = document.getElementById('recv-excess');
  if (!ex) {                                       // index.html chhede bina warning box
    ex = document.createElement('div');
    ex.id = 'recv-excess';
    ex.style.cssText = 'display:none;margin-top:8px;padding:7px 10px;border-radius:6px;background:#fff7ed;border:1px solid #fed7aa;color:#b45309;font-size:12px;font-weight:600;';
    document.getElementById('recv-info').after(ex);
  }
  updRecvExcess();
  document.getElementById('recv-m-date').value   = today();
  document.getElementById('recv-invoice').value  = '';
  document.getElementById('recv-supplier').value = supplier || '';
  document.getElementById('recv-by').value       = byName('Production');
  resetRecvPhotos();
  updRecvBillHint(itemName);
  document.getElementById('receive-modal').classList.add('open');
}
function updRecvExcess() {
  const ex = document.getElementById('recv-excess');
  if (!ex || !_currentPOReceive) return;
  const q = Number(document.getElementById('recv-qty').value) || 0;
  const extra = q - _currentPOReceive.balance;
  if (extra > 0) {
    ex.textContent = `⚠ ${extra} more than ordered — it will be marked "Excess +${extra}" on the PO`;
    ex.style.display = 'block';
  } else ex.style.display = 'none';
}

async function confirmReceive() {
  if (!_currentPOReceive) return;
  const qty      = Number(document.getElementById('recv-qty').value);
  const date     = document.getElementById('recv-m-date').value;
  const invoice  = document.getElementById('recv-invoice').value;
  const supplier = document.getElementById('recv-supplier').value;
  const by       = document.getElementById('recv-by').value || byName('Production');
  if (!qty || qty <= 0) { toast('Enter a valid qty', 'err'); return; }
  if (needsApprovalUI(_currentPOReceive.cat, 'Raw Material') && !_recvPhotos.length &&
      !confirm('📄 No bill photo uploaded — the Accountant will find it hard to verify.\n\nSend without a photo anyway?')) return;
  const btn = document.getElementById('recv-btn');
  btn.disabled = true; btn.textContent = 'Processing...';
  try {
    const photoIds = [];
    for (let i = 0; i < _recvPhotos.length; i++) {
      btn.textContent = `Photo ${i + 1}/${_recvPhotos.length} upload...`;
      const data = await compressImage(_recvPhotos[i].file, 1200, 0.75);
      const up = await api('uploadInwardPhoto', { data, mime: 'image/jpeg' });
      photoIds.push(up.id);
    }
    btn.textContent = 'Processing...';
    const res = await api('receivePOItem', {
      reqId: _reqIds.recv,
      poId:     _currentPOReceive.poId,
      itemName: _currentPOReceive.itemName,
      qty, date, invoice, supplier, by,
      photos:   photoIds.join(','),
    });
    if (res && res.pending) toast(`⏳ ${_currentPOReceive.itemName} — sent for Accountant approval`, 'warn');
    else toast(`✓ ${_currentPOReceive.itemName} received — stock updated`, 'ok');
    closeM('receive-modal');
    _currentPOReceive = null;
    _stocks = [];
    loadIndents();
    loadDash();
  } catch(e) { toast(e.message, 'err'); }
  finally { btn.disabled = false; btn.textContent = 'Receive & Add to Stock'; }
}

async function cancelPOConfirm(poId) {
  if (!confirm(`Cancel PO "${poId}"? All pending items will be cancelled.`)) return;
  try {
    await api('cancelPO', { poId });
    toast('PO cancelled ✓', 'warn');
    _stocks = [];
    loadIndents();
    loadDash();
  } catch(e) { toast(e.message, 'err'); }
}

async function cancelPOItemConfirm(poId, itemName) {
  if (!confirm(`Cancel "${itemName}" from this PO?`)) return;
  try {
    await api('cancelPOItem', { poId, itemName });
    toast(`${itemName} cancelled ✓`, 'warn');
    _stocks = [];
    loadPOItems(poId);
    loadIndents();
  } catch(e) { toast(e.message, 'err'); }
}

async function printPOById(poId, supplier, expDate) {
  try {
    const items = await api('getPOItems', { poId });
    const poItems = items.map(i => ({ itemName: i.itemName, qty: i.orderedQty, unit: i.unit }));
    printPO(poItems, supplier, expDate, poId);
  } catch(e) { toast(e.message, 'err'); }
}

// ── CREATE PO FROM REORDER ──
async function saveCreatePO() {
  if (!_stocks.length) return;
  const reorderItems = _stocks.filter(s => s.status === 'Critical' || s.status === 'Reorder');
  const supplier = document.getElementById('po-supplier').value;
  const expDate  = document.getElementById('po-exp-date').value;

  const toCreate = [];
  reorderItems.forEach(s => {
    const key = s.name.replace(/\s/g,'_');
    const chk = document.getElementById('po-chk-'+key);
    const qty = Number((document.getElementById('po-qty-'+key)||{}).value) || 0;
    if (chk && chk.checked && qty > 0) {
      toCreate.push({ itemName: s.name, qty });
    }
  });

  const manualRows = document.getElementById('po-manual-rows');
  if (manualRows) {
    const n = manualRows.children.length;
    for (let i = 0; i < n; i++) {
      const itemEl = document.getElementById('po-manual-item-'+i);
      const qtyEl  = document.getElementById('po-manual-qty-'+i);
      if (!itemEl || !qtyEl) continue;
      const itemName = itemEl.value;
      const qty = Number(qtyEl.value) || 0;
      if (itemName && qty > 0) toCreate.push({ itemName, qty });
    }
  }

  if (!toCreate.length) { toast('No item selected', 'err'); return; }

  // Save nahi — pehle preview dikhao
  _pendingPOData = { supplier, expDate, items: toCreate };
  previewPOBeforeSave(toCreate, supplier, expDate);
}

// ============================================================
// PO SHORT CLOSE — Admin only, reason required
// ============================================================
async function shortClosePOItemConfirm(poId, itemName, bal) {
  const reason = prompt(`Close the balance ${bal} of "${itemName}" (Short Close).\n\nReason (e.g. supplier has no stock):`);
  if (reason === null) return;
  if (!reason.trim()) { toast('Reason is required', 'err'); return; }
  try {
    await api('shortClosePOItem', { poId, itemName, reason: reason.trim(), by: sessionStorage.getItem('lpx_name') || 'Admin' });
    toast(`⛔ ${itemName} — balance ${bal} short closed`, 'warn');
    loadIndents();
  } catch (e) { toast(e.message, 'err'); }
}
