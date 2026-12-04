/* IMS — Dispatch · core.js ke globals use karta hai · index.html me isi order me load */

// ── DISPATCH ──
async function loadDispatch() {
  document.getElementById('dis-tb').innerHTML = `<tr class="lrow"><td colspan="9"><span class="loader"></span></td></tr>`;
  try {
    const dateEl = document.getElementById('dis-filter-date');
    const date = dateEl ? dateEl.value : '';
    const params = date ? { date } : {};
    const rows = await api('getDispatch', params);
    renderDispatch(rows);
  } catch(e) { toast(e.message, 'err'); }
}

function renderDispatch(rows) {
  const tb = document.getElementById('dis-tb');
  const em = document.getElementById('dis-empty');
  if (!rows.length) { tb.innerHTML = ''; em.style.display = 'block'; return; }
  em.style.display = 'none';
  tb.innerHTML = rows.map(r => `<tr>
    <td style="color:var(--muted);font-size:12px;">${fmtD(r.date)}</td>
    <td style="font-weight:600;">${r.bomModel}</td>
    <td style="font-family:var(--mono);font-weight:700;color:var(--accent);">${r.qtyProduced}</td>
    <td>${r.dispatchTo || '—'}</td>
    <td style="font-family:var(--mono);font-size:11px;">${r.orderRef || '—'}</td>
    <td style="font-size:12px;color:var(--muted);">${r.by || '—'}</td>
    <td>${r.bomVerified === 'YES' || r.bomVerified === 'Direct' ? '<span class="badge b-ok">✓ Yes</span>' : '<span class="badge b-ro">Pending</span>'}</td>
    <td style="font-size:12px;color:var(--muted);">${r.remarks || '—'}</td>
    <td style="white-space:nowrap;">
      <button class="btn bg bsm" style="font-size:11px;padding:4px 8px;" onclick="openEditDispatch(${JSON.stringify(r).replace(/"/g,'&quot;')})">✏️</button>
      <button class="btn brd bsm" style="font-size:11px;padding:4px 8px;margin-left:4px;" onclick="deleteDispatch('${r.id}','${r.bomModel}')">🗑</button>
    </td>
  </tr>`).join('');
}

function openEditDispatch(r) {
  document.getElementById('edit-dis-id').value      = r.id;
  document.getElementById('edit-dis-model').value   = r.bomModel;
  document.getElementById('edit-dis-qty').value     = r.qtyProduced;
  document.getElementById('edit-dis-date').value    = r.date;
  document.getElementById('edit-dis-to').value      = r.dispatchTo || '';
  document.getElementById('edit-dis-ref').value     = r.orderRef || '';
  document.getElementById('edit-dis-remarks').value = r.remarks || '';
  document.getElementById('edit-dispatch-modal').classList.add('open');
}

async function saveEditDispatch() {
  const id = document.getElementById('edit-dis-id').value;
  const body = {
    id,
    qtyProduced: Number(document.getElementById('edit-dis-qty').value),
    date:        document.getElementById('edit-dis-date').value,
    dispatchTo:  document.getElementById('edit-dis-to').value,
    orderRef:    document.getElementById('edit-dis-ref').value,
    remarks:     document.getElementById('edit-dis-remarks').value,
  };
  try {
    await api('updateDispatch', body);
    toast('Dispatch updated ✓', 'ok');
    closeM('edit-dispatch-modal');
    loadDispatch();
  } catch(e) { toast(e.message, 'err'); }
}

async function deleteDispatch(id, model) {
  if (!confirm(`Delete the "${model}" dispatch?`)) return;
  try {
    await api('deleteDispatch', { id });
    toast('Dispatch deleted ✓', 'ok');
    loadDispatch();
  } catch(e) { toast(e.message, 'err'); }
}

async function openDispatchModal() {
  _reqIds.dis = newReqId(); _reqIds.dd = newReqId();
  resetDispatchType();
  if (!_stocks.length) {
    try { const d = await api('getDashboard'); _stocks = d.stocks || []; _items = _stocks; } catch(e) {}
  }
  document.getElementById('dispatch-modal').classList.add('open');
}

function resetDispatchType() {
  document.getElementById('dis-type-step').style.display    = 'block';
  document.getElementById('dis-battery-step').style.display = 'none';
  document.getElementById('dis-charger-step').style.display = 'none';
  document.getElementById('dis-btn').style.display = 'none';
  document.getElementById('dd-btn').style.display  = 'none';
}

async function selectDispatchType(type) {
  document.getElementById('dis-type-step').style.display = 'none';

  if (type === 'battery') {
    document.getElementById('dis-battery-step').style.display = 'block';
    document.getElementById('dis-btn').style.display = 'block';
    document.getElementById('dd-btn').style.display  = 'none';
    _disCellVar = 'Main'; _disBmsVar = 'Main'; _disLastModel = '';
    await populateBomSelect('dis-bom');
    document.getElementById('dis-qty').value  = 1;
    document.getElementById('dis-date').value = today();
    document.getElementById('dis-by').value   = byName('Production');
    document.getElementById('dis-to').value   = '';
    document.getElementById('dis-ref').value  = '';
    document.getElementById('dis-remarks').value = '';
    document.getElementById('dis-preview').innerHTML = '';

  } else {
    document.getElementById('dis-charger-step').style.display = 'block';
    document.getElementById('dd-btn').style.display  = 'block';
    document.getElementById('dis-btn').style.display = 'none';
    document.getElementById('dd-date').value = today();
    document.getElementById('dd-by').value   = byName('Production');
    document.getElementById('dd-qty').value  = '';
    document.getElementById('dd-to').value   = '';
    document.getElementById('dd-invoice').value = '';
    document.getElementById('dd-ref').value  = '';
    document.getElementById('dd-remarks').value = '';
    document.getElementById('dd-wip-info').style.display = 'none';
    document.getElementById('dd-summary').style.display  = 'none';
    document.getElementById('dd-error').style.display    = 'none';
    document.getElementById('dd-btn').disabled = true;

    const chargerWip = _stocks.filter(s => s.cat === 'Charger' && (s.wip || 0) > 0);
    const sel = document.getElementById('dd-item');
    if (chargerWip.length) {
      sel.innerHTML = '<option value="">-- Select Charger --</option>' +
        chargerWip.map(s => `<option value="${s.name}">${s.name} (WIP: ${s.wip} ${s.unit})</option>`).join('');
    } else {
      sel.innerHTML = '<option value="">-- No chargers in WIP --</option>';
      const errEl = document.getElementById('dd-error');
      errEl.style.display = 'block';
      errEl.textContent = '⚠ No chargers in WIP — issue them from the Store first';
    }
  }
}

function updDirectDispatchInfo() {
  const itemName = document.getElementById('dd-item').value;
  const wip = document.getElementById('dd-wip-info');
  const btn = document.getElementById('dd-btn');
  const err = document.getElementById('dd-error');
  const sum = document.getElementById('dd-summary');
  err.style.display = 'none'; sum.style.display = 'none';
  if (!itemName) { wip.style.display = 'none'; btn.disabled = true; return; }
  const stock = _stocks.find(s => s.name === itemName);
  if (stock) {
    document.getElementById('dd-wip-qty').textContent  = stock.wip || 0;
    document.getElementById('dd-wip-unit').textContent = stock.unit || 'Pcs';
    wip.style.display = 'block';
    btn.disabled = false;
  }
  updDirectDispatchQty();
}

function updDirectDispatchQty() {
  const itemName = document.getElementById('dd-item').value;
  const qty      = Number(document.getElementById('dd-qty').value) || 0;
  const btn      = document.getElementById('dd-btn');
  const sum      = document.getElementById('dd-summary');
  const err      = document.getElementById('dd-error');
  if (!itemName || !qty) { sum.style.display = 'none'; return; }
  const stock = _stocks.find(s => s.name === itemName);
  if (!stock) return;
  const wipQty = stock.wip || 0;
  if (qty > wipQty) {
    err.style.display = 'block';
    err.textContent = `⛔ Only ${wipQty} ${stock.unit} in WIP — cannot dispatch ${qty}`;
    sum.style.display = 'none';
    btn.disabled = true;
  } else {
    err.style.display = 'none';
    sum.style.display = 'block';
    sum.innerHTML = `✓ <b>${qty} ${stock.unit}</b> will be dispatched &nbsp;|&nbsp; Left in WIP: <b>${wipQty - qty} ${stock.unit}</b>`;
    btn.disabled = false;
  }
}

async function saveDirectDispatch() {
  const itemName   = document.getElementById('dd-item').value;
  const qty        = Number(document.getElementById('dd-qty').value);
  const dispatchTo = document.getElementById('dd-to').value.trim();
  const date       = document.getElementById('dd-date').value;
  if (!itemName)       { toast('Select an item', 'err'); return; }
  if (!qty || qty <= 0){ toast('Enter a qty', 'err'); return; }
  if (!dispatchTo)     { toast('Dispatch To is required', 'err'); return; }
  if (!date)           { toast('Enter a date', 'err'); return; }
  const btn = document.getElementById('dd-btn');
  btn.disabled = true; btn.textContent = 'Processing...';
  try {
    const r = await api('addDirectDispatch', {
      reqId: _reqIds.dd,
      itemName, qty, date, dispatchTo,
      invoiceNo: document.getElementById('dd-invoice').value,
      orderRef:  document.getElementById('dd-ref').value,
      by:        document.getElementById('dd-by').value || byName('Production'),
      remarks:   document.getElementById('dd-remarks').value,
    });
    toast(`✓ ${r.itemName} — ${r.qty} dispatched | WIP remaining: ${r.remaining}`, 'ok');
    closeM('dispatch-modal');
    _stocks = [];
    loadDispatch();
    loadDash();
  } catch(e) {
    toast('⛔ ' + e.message, 'err');
  } finally {
    btn.disabled = false;
    btn.textContent = 'Confirm Charger Dispatch';
  }
}

let _disPreviewSeq = 0;
let _disCellVar = 'Main', _disBmsVar = 'Main', _disLastModel = '';

function setDisVar(kind, val) {
  if (kind === 'cell') _disCellVar = val; else _disBmsVar = val;
  updDispatchPreview();
}

async function updDispatchPreview() {
  const bomName = document.getElementById('dis-bom').value;
  const preview = document.getElementById('dis-preview');
  const btn     = document.getElementById('dis-btn');
  if (!bomName) { preview.innerHTML = ''; return; }
  if (bomName !== _disLastModel) { _disCellVar = 'Main'; _disBmsVar = 'Main'; _disLastModel = bomName; }
  const seq = ++_disPreviewSeq;
  try {
    const items = await api('getBomItems', { bomName, cellVar: _disCellVar, bmsVar: _disBmsVar });
    if (seq !== _disPreviewSeq) return;                        // purani call — naya keystroke aa chuka, skip
    const qty = Number(document.getElementById('dis-qty').value) || 1;   // await ke BAAD padho

    // Main/Backup toggle — sirf tab jab Master me backup ho
    const mdl = _boms.find(x => x.bomName === bomName) || {};
    const tog = (kind, label, mainN, backN, cur) => backN ? `
      <div style="display:flex;align-items:center;gap:8px;margin-top:6px;font-size:12px;">
        <span style="min-width:40px;color:var(--muted);font-weight:600;">${label}</span>
        <select class="inp" style="font-size:12px;padding:4px 8px;" onchange="setDisVar('${kind}',this.value)">
          <option value="Main" ${cur === 'Main' ? 'selected' : ''}>Main — ${htmlEnc(mainN || '—')}</option>
          <option value="Backup" ${cur === 'Backup' ? 'selected' : ''}>Backup — ${htmlEnc(backN)}</option>
        </select>
      </div>` : '';
    const varHtml = tog('cell', 'Cell', mdl.cell1, mdl.cell2, _disCellVar) + tog('bms', 'BMS', mdl.bms1, mdl.bms2, _disBmsVar);

    if (!items.length) { preview.innerHTML = varHtml + '<div style="color:var(--red);font-size:12px;margin-top:10px;">Cell/BMS for this model is not filled in the Master</div>'; if (btn) btn.disabled = true; return; }
        const normKey = (str) => String(str || '')
      .replace(/[\u2018\u2019\u2032]/g, "'")
      .replace(/[\u201C\u201D\u2033]/g, '"')
      .replace(/\u00A0/g, ' ')
      .replace(/\s+/g, ' ')
      .trim().toLowerCase();

    const stockMap = {};
    _stocks.forEach(s => { stockMap[normKey(s.name)] = s; });

    let hasShortage = false;
    const rows = items.map(bi => {
      const needed = bi.qty * qty;
      const s = stockMap[normKey(bi.component)];
      const storeQty = s ? s.currentStock : 0;
      const wipQty   = s ? (s.wip || 0) : 0;
      const avail    = storeQty + wipQty;
      const ok = avail >= needed;
      if (!ok) hasShortage = true;
      return `<div class="bom-preview-row">
        <span class="comp">${bi.component}</span>
        <span class="qty" style="color:${ok ? 'var(--green)' : 'var(--red)'}">
          ${needed} ${bi.unit} ${ok ? '✓' : `⚠ (avail: ${avail})`}
        </span>
      </div>`;
    });

    preview.innerHTML = varHtml + `<div class="bom-preview">
      <div class="bp-title">Components required (×${qty})</div>
      ${rows.join('')}
      ${hasShortage ? `<div style="margin-top:10px;padding:8px 10px;background:#fef2f2;border:1px solid #fecaca;border-radius:6px;font-size:12px;color:var(--red);font-weight:600;">⛔ Insufficient stock — cannot dispatch</div>` : ''}
    </div>`;

    if (btn) {
      btn.disabled = hasShortage;
      btn.style.opacity = hasShortage ? '0.4' : '1';
      btn.style.cursor  = hasShortage ? 'not-allowed' : 'pointer';
    }
  } catch(e) { preview.innerHTML = ''; }
}

async function saveDispatch() {
  const bomModel    = document.getElementById('dis-bom').value;
  const qtyProduced = Number(document.getElementById('dis-qty').value);
  const date        = document.getElementById('dis-date').value;
  if (!bomModel) { toast('Select a BOM model', 'err'); return; }
  if (!qtyProduced || qtyProduced <= 0) { toast('Enter a valid quantity', 'err'); return; }
  const btn = document.getElementById('dis-btn');
  if (btn.disabled) { toast('Insufficient stock — cannot dispatch', 'err'); return; }
  btn.disabled = true; btn.textContent = 'Processing...';
  try {
    const r = await api('addDispatch', {
      reqId: _reqIds.dis,
      bomModel, qtyProduced, date,
      cellVar: _disCellVar, bmsVar: _disBmsVar,
      dispatchTo: document.getElementById('dis-to').value,
      orderRef:   document.getElementById('dis-ref').value,
      by:         document.getElementById('dis-by').value || byName('Production'),
      remarks:    document.getElementById('dis-remarks').value,
    });
    toast(`Dispatch saved ✓ — ${r.componentsConsumed} components deducted`, 'ok');
    closeM('dispatch-modal');
    _stocks = [];
    loadDispatch();
    loadDash();
  } catch(e) { toast('⛔ ' + e.message, 'err'); }
  finally { btn.disabled = false; btn.style.opacity = '1'; btn.textContent = 'Confirm Dispatch'; }
}
