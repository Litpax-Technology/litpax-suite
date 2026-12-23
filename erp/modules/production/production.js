/* ERP — Production, battery spec view, planned slip · core.js ke globals (user, API, nav…) use karta hai · erp/app.html me isi order me load */

// ========== PRODUCTION ==========
// ========== PRODUCTION ==========
let allProd = [], prodFilter = 'all', prodBilledMap = {};

function prodLiveStatus(p) {
  const t = parseFloat(p['Qty']) || 0, q = parseFloat(p['Produced Qty']) || 0;
  return (t > 0 && q >= t) ? 'Completed' : (q > 0 || p['Production Start Actual']) ? 'In Progress' : 'Pending';
}

function loadProduction() {
  api({ action: 'getProductionBundle' }, r => {
    if (!r.success) { document.getElementById('prodTable').innerHTML = `<tr><td colspan="22"><div class="empty"><div class="empty-ico">⚙️</div><div class="empty-txt">No production records</div></div></td></tr>`; return; }
    allProd = r.production || [];
    prodBilledMap = r.billed || {};
    const pendingCount = allProd.filter(p => prodLiveStatus(p) === 'Pending').length;
    const inprogCount  = allProd.filter(p => prodLiveStatus(p) === 'In Progress').length;
    const doneCount    = allProd.filter(p => prodLiveStatus(p) === 'Completed').length;
    document.getElementById('prod-total').textContent = allProd.length;
    document.getElementById('prod-inprog').textContent = inprogCount;
    document.getElementById('prod-done').textContent = doneCount;
    document.getElementById('prod-delayed').textContent = allProd.filter(p => p['Production Delay']).length;
    setText('ppc-all', allProd.length);
    setText('ppc-pending', pendingCount);
    setText('ppc-inprog', inprogCount);
    setText('ppc-completed', doneCount);
    if (!allProd.length) { document.getElementById('prodTable').innerHTML = `<tr><td colspan="22"><div class="empty"><div class="empty-ico">⚙️</div><div class="empty-txt">No records yet</div></div></td></tr>`; return; }
    renderProduction(prodBilledMap);
  });
}

function filterProduction(f, el) {
  prodFilter = f;
  document.querySelectorAll('#prodPipeline .pipe-node').forEach(n => n.classList.remove('active'));
  if (el) el.classList.add('active');
  renderProduction(prodBilledMap);
}

const OVERDUE_DAYS = 5;   // itne din se purana + incomplete = overdue highlight

function isProdOverdue(p) {
  if (prodLiveStatus(p) === 'Completed') return false;   // ban gaya to overdue nahi
  const t = parseDMY(fmtDisplayDate(p['Order Date'] || ''));
  if (!t) return false;
  const days = (Date.now() - t) / (1000 * 60 * 60 * 24);
  return days > OVERDUE_DAYS;
}

function renderProduction(billedMap) {
    billedMap = billedMap || {};
    let list = allProd;
    if (prodFilter === 'pending')         list = allProd.filter(p => prodLiveStatus(p) === 'Pending');
    else if (prodFilter === 'inprogress') list = allProd.filter(p => prodLiveStatus(p) === 'In Progress');
    else if (prodFilter === 'completed')  list = allProd.filter(p => prodLiveStatus(p) === 'Completed');
    if (!list.length) { document.getElementById('prodTable').innerHTML = `<tr><td colspan="22"><div class="empty"><div class="empty-ico">⚙️</div><div class="empty-txt">No items match this filter</div></div></td></tr>`; return; }
    const prodGroups = {};
    const prodSeq = [];
    list.forEach(p => {
      const oid = p['Order ID'] || '';
      if (!prodGroups[oid]) { prodGroups[oid] = []; prodSeq.push(oid); }
      prodGroups[oid].push(p);
    });

    let prodRows = '';
    let prodSr = 1;
    prodSeq.forEach(orderID => {
      const items = prodGroups[orderID];
      const count = items.length;
      const first = items[0];

      items.forEach((p, idx) => {
        const isFirst = idx === 0;
        let bt = (isFirst && prodSr > 1) ? 'border-top:2px solid var(--border2);' : '';
        if (isProdOverdue(p)) bt += 'background:#FEF2F2;';   // 5+ din purana + incomplete → halka red
        const _tQty = parseFloat(p['Qty']) || 0;
        const _pQty = parseFloat(p['Produced Qty']) || 0;
        const liveStatus = (_tQty > 0 && _pQty >= _tQty) ? 'Completed'
                         : (_pQty > 0 || p['Production Start Actual']) ? 'In Progress'
                         : 'Pending';
        const statusBadge = `<span class="badge ${liveStatus==='Completed'?'b-ready':liveStatus==='In Progress'?'b-processing':'b-pending'}">${liveStatus}</span>`;
        const delayBadge  = p['Production Delay'] ? `<span class="badge b-delay">${p['Production Delay']}</span>` : '';

        const orderCells = isFirst ? `
          <td class="td-id" rowspan="${count}" style="vertical-align:middle;${bt}">${orderID}</td>
          <td rowspan="${count}" style="vertical-align:middle;${bt}">${fmtDisplayDate(first['Order Date']||'')}</td>
          <td class="td-bold" rowspan="${count}" style="vertical-align:middle;${bt}">
            <div>${first['Customer Name']||''}</div>
            <button class="btn btn-sm" style="margin-top:6px;white-space:nowrap;background:var(--warning-dim);color:var(--warning);border-color:var(--warning-b);" onclick='showProdSpec(${JSON.stringify(first['Customer Name']||'')})' title="View this customer's battery spec">🔋 Spec</button>
          </td>
          <td rowspan="${count}" style="vertical-align:middle;${bt}">${first['Charger Model']||'—'}</td>
          <td rowspan="${count}" style="vertical-align:middle;${bt}">${first['Charger Qty']||'—'}</td>
          <td rowspan="${count}" style="vertical-align:middle;${bt}">${first['Sales Person']||''}</td>
          <td rowspan="${count}" style="vertical-align:middle;${bt}">${first['Assigned CRM']||''}</td>
        ` : '';

        const producedQty = parseFloat(p['Produced Qty']) || 0;
        const totalQty    = parseFloat(p['Qty']) || 0;
        const pendingQty  = parseFloat(p['Pending Qty']) || (totalQty - producedQty);
        const billedQty   = billedMap[p['Item ID']] || 0;
        const qtyDisplay  = producedQty > 0
          ? `<span style="color:var(--success);font-weight:600;">${producedQty}</span>/<span style="font-weight:600;">${totalQty}</span>`
          : `${totalQty}`;
        const pendDisplay = pendingQty > 0
          ? `<span style="color:var(--warning);font-weight:600;">${pendingQty}</span>`
          : `<span style="color:var(--success);font-weight:600;">0 ✅</span>`;
        const billedDisplay = billedQty > 0
          ? `<span style="color:var(--purple);font-weight:600;">🧾 ${billedQty}</span>`
          : `<span style="color:var(--text3);">—</span>`;

        prodRows += `<tr>
          <td style="${bt}">${prodSr++}</td>
          <td class="td-id" style="${bt}">${p['Item ID']||''}</td>
          ${orderCells}
          <td style="${bt}">${p['Sales Remarks']||''}</td>
          <td style="${bt}">${p['Product Model']||''}${modelSub(p['Product Model'])}</td>
          <td style="${bt}">${p['Battery Type']||''}</td>
          <td style="${bt}">${qtyDisplay}</td>
          <td style="${bt}">${pendDisplay}</td>
          <td style="${bt}">${billedDisplay}</td>
          <td style="${bt}">${fmtDisplayDate(p['Production Start Actual']||'')}</td>
          <td style="${bt}">${fmtDisplayDate(p['Production Complete Actual']||'')}</td>
          <td style="${bt}">${delayBadge}</td>
          <td style="${bt}">${statusBadge}</td>
          <td style="${bt}">${p['Remarks']||''}</td>
          <td style="${bt};white-space:nowrap;">
            <button class="btn btn-sm btn-warning" onclick='openProdUpdate(${JSON.stringify(p)})'>Update</button>
            <button class="btn btn-sm" style="margin-left:6px;background:var(--surface2);border-color:var(--border2);color:var(--text2);" onclick='printProdSlip(${JSON.stringify(p)},${JSON.stringify(first)})'>🖨️ Print</button>
          </td>
        </tr>`;
      });
    });
    document.getElementById('prodTable').innerHTML = prodRows;
}

// ========== PRODUCTION — CUSTOMER BATTERY SPEC (read-only view) ==========
function ensureProdSpecModal() {
  if (document.getElementById('prodSpecModal')) return;
  const html = `
  <div id="prodSpecModal" style="display:none;position:fixed;inset:0;z-index:9999;background:rgba(15,23,42,0.55);align-items:flex-start;justify-content:center;padding:40px 16px;overflow-y:auto;">
    <div style="background:var(--surface,#fff);border-radius:14px;max-width:840px;width:100%;box-shadow:0 20px 60px rgba(0,0,0,0.25);overflow:hidden;">
      <div style="display:flex;align-items:center;justify-content:space-between;padding:16px 20px;border-bottom:1px solid var(--border,#e5e7eb);">
        <div id="prodSpecTitle" style="font-size:15px;font-weight:700;color:var(--text,#111);">🔋 Battery Spec</div>
        <button onclick="closeProdSpec()" style="background:none;border:none;font-size:20px;cursor:pointer;color:var(--text3,#888);">✕</button>
      </div>
      <div style="padding:16px 20px;">
        <div style="font-size:12px;color:var(--text3,#888);margin-bottom:12px;">What goes on this customer's battery — sticker, BMS, connector, box, etc. (view only)</div>
        <div id="prodSpecBody" style="overflow-x:auto;"></div>
      </div>
      <div style="display:flex;justify-content:flex-end;padding:12px 20px;border-top:1px solid var(--border,#e5e7eb);">
        <button class="btn" onclick="closeProdSpec()">Close</button>
      </div>
    </div>
  </div>`;
  document.body.insertAdjacentHTML('beforeend', html);
  document.getElementById('prodSpecModal').addEventListener('click', function (e) {
    if (e.target === this) closeProdSpec();
  });
}

function closeProdSpec() {
  const m = document.getElementById('prodSpecModal');
  if (m) m.style.display = 'none';
}

function showProdSpec(custName) {
  ensureProdSpecModal();
  const box = document.getElementById('prodSpecBody');
  document.getElementById('prodSpecTitle').textContent = '🔋 ' + custName + ' — Battery Spec';
  box.innerHTML = '<div class="loading"><div class="spin"></div></div>';
  document.getElementById('prodSpecModal').style.display = 'flex';

  api({ action: 'getBatterySpec', customerName: custName }, r => {
    const cols = (r.success && r.columns) ? r.columns : [];
    const rows = (r.success && r.data) ? r.data : [];
    if (!cols.length || !rows.length) {
      box.innerHTML = '<div style="text-align:center;padding:24px;color:var(--text3,#888);font-size:13px;">No battery spec has been set for this customer yet.</div>';
      return;
    }
    const esc = v => String(v == null ? '' : v).replace(/[<>&]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' }[c]));
    let html = '<table style="width:100%;border-collapse:collapse;font-size:12.5px;"><thead><tr>' +
      cols.map(c => `<th style="text-align:left;padding:8px 10px;border-bottom:2px solid var(--border,#e5e7eb);white-space:nowrap;color:var(--text3,#888);text-transform:uppercase;font-size:10px;letter-spacing:0.4px;">${esc(c)}</th>`).join('') +
      '</tr></thead><tbody>';
    html += rows.map(row => '<tr>' + cols.map(c =>
      `<td style="padding:8px 10px;border-bottom:1px solid var(--border,#eee);color:var(--text,#111);">${esc(row[c]) || '—'}</td>`
    ).join('') + '</tr>').join('');
    html += '</tbody></table>';
    box.innerHTML = html;
  });
}

// ========== PLANNED PRODUCTION SLIP ==========
let plannedPickerItems = [];
let plannedSel = {};   // Item ID -> planned qty (string)

function plannedPending(p) {
  const t = parseFloat(p['Qty']) || 0;
  const pr = parseFloat(p['Produced Qty']) || 0;
  const pend = parseFloat(p['Pending Qty']);
  return isNaN(pend) ? (t - pr) : pend;
}

function openPlannedSlip() {
  if (!allProd || !allProd.length) { toast('Load the Production data first', 'w'); return; }
  plannedPickerItems = allProd.filter(p => plannedPending(p) > 0);
  plannedSel = {};
  const d = new Date();
  document.getElementById('ps-plan-date').value =
    d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0');
  document.getElementById('ps-search').value = '';
  const sa = document.getElementById('ps-select-all'); if (sa) sa.checked = false;
  _mcLastKey = ''; _mcLast = null; _mcAnyShort = false;
  const mcBox = document.getElementById('ps-material-check');
  if (mcBox) { mcBox.innerHTML = ''; mcBox.style.display = 'none'; }
  openModal('plannedSlipModal');
  renderPlannedPicker();
}

function plannedFiltered() {
  const q = (document.getElementById('ps-search')?.value || '').toLowerCase();
  if (!q) return plannedPickerItems;
  return plannedPickerItems.filter(p =>
    String(p['Order ID']||'').toLowerCase().includes(q) ||
    String(p['Customer Name']||'').toLowerCase().includes(q) ||
    String(p['Item ID']||'').toLowerCase().includes(q) ||
    String(p['Product Model']||'').toLowerCase().includes(q));
}

// Production planning: time slots (purane LitpaxERP jaisa)
const PLAN_SLOTS = [
  { key: 's1', label: '9-12', col: 'Slot 9-12' },
  { key: 's2', label: '12-3', col: 'Slot 12-3' },
  { key: 's3', label: '3-6',  col: 'Slot 3-6'  },
  { key: 'ot', label: 'OT',   col: 'Slot OT'   }
];
function emptySlots() { return { s1: '', s2: '', s3: '', ot: '' }; }
function slotTotal(sel) { return sel ? PLAN_SLOTS.reduce((t, s) => t + (parseFloat(sel[s.key]) || 0), 0) : 0; }

function renderPlannedPicker() {
  const data = plannedFiltered();
  const body = document.getElementById('ps-picker-body');
  if (!data.length) { body.innerHTML = '<tr><td colspan="17"><div class="empty"><div class="empty-txt">No pending items</div></div></td></tr>'; updatePlannedSummary(); return; }
  body.innerHTML = data.map(p => {
    const iid = p['Item ID'] || '';
    const pend = plannedPending(p);
    const sel = plannedSel[iid];
    const checked = sel !== undefined;
    const tot = checked ? slotTotal(sel) : 0;
    const over = tot > pend;
    const cModel = p['Charger Model'] || '';
    const cQty   = parseFloat(p['Charger Qty']) || 0;
    const slotInputs = PLAN_SLOTS.map(s => `<td><input class="form-control" type="number" min="0" value="${checked ? (sel[s.key] || '') : ''}" placeholder="0" oninput="setPlannedSlot('${iid}','${s.key}',this.value)" style="font-size:12px;padding:5px 6px;width:62px;" ${checked ? '' : 'disabled'}></td>`).join('');
    return `<tr>
      <td><input type="checkbox" ${checked?'checked':''} onchange="togglePlannedItem('${iid}',this)" style="width:15px;height:15px;accent-color:var(--accent);cursor:pointer;"></td>
      <td class="td-id">${p['Order ID']||''}</td>
      <td class="td-id">${iid}</td>
      <td class="td-bold">${p['Customer Name']||''}</td>
      <td>${p['Product Model']||''} <span id="ps-mc-${iid}" style="font-size:12px;font-weight:700;"></span>${modelSub(p['Product Model'])}</td>
      <td>${p['Battery Type']||''}</td>
      <td style="font-size:12px;color:var(--text2);">${p['Sales Remarks']||'<span style="color:var(--text3);">—</span>'}</td>
      <td>${cModel ? '⚡ '+cModel : '<span style="color:var(--text3);">—</span>'}</td>
      <td>${cQty > 0 ? '<span style="color:var(--warning);font-weight:600;">'+cQty+'</span>' : '<span style="color:var(--text3);">—</span>'}</td>
      <td>${parseFloat(p['Qty'])||0}</td>
      <td style="color:var(--success);font-weight:600;">${parseFloat(p['Produced Qty'])||0}</td>
      <td style="color:var(--warning);font-weight:600;">${pend}</td>
      ${slotInputs}
      <td id="ps-tot-${iid}" style="font-weight:700;color:${over ? 'var(--error)' : 'var(--accent)'};" title="${over ? 'Pending (' + pend + ') exceeded' : ''}">${tot || '—'}</td>
    </tr>`;
  }).join('');
  updatePlannedSummary();
}

function togglePlannedItem(iid, el) {
  const row = el.closest('tr');
  const inputs = row ? row.querySelectorAll('input[type="number"]') : [];
  if (el.checked) {
    plannedSel[iid] = emptySlots();
    inputs.forEach(i => { i.disabled = false; i.value = ''; });
    if (inputs[0]) inputs[0].focus();
  } else {
    delete plannedSel[iid];
    inputs.forEach(i => { i.disabled = true; i.value = ''; });
  }
  refreshPlannedTotal(iid);
  updatePlannedSummary();
}

function setPlannedSlot(iid, key, val) {
  if (plannedSel[iid] === undefined) return;
  plannedSel[iid][key] = val;
  refreshPlannedTotal(iid);
  updatePlannedSummary();
}

function refreshPlannedTotal(iid) {
  const cell = document.getElementById('ps-tot-' + iid);
  if (!cell) return;
  const p = plannedPickerItems.find(x => (x['Item ID']||'') === iid);
  const tot = slotTotal(plannedSel[iid]);
  const over = p && tot > plannedPending(p);
  cell.textContent = tot || '—';
  cell.style.color = over ? 'var(--error)' : 'var(--accent)';
  cell.title = over ? 'Pending (' + plannedPending(p) + ') exceeded' : '';
}

function togglePlannedSelectAll() {
  const on = document.getElementById('ps-select-all').checked;
  plannedFiltered().forEach(p => {
    const iid = p['Item ID'] || '';
    if (on) { if (!plannedSel[iid]) plannedSel[iid] = emptySlots(); }
    else delete plannedSel[iid];
  });
  renderPlannedPicker();
}

function updatePlannedSummary() {
  const ids = Object.keys(plannedSel);
  const qty = ids.reduce((t, iid) => t + slotTotal(plannedSel[iid]), 0);
  document.getElementById('ps-sel-count').textContent = ids.length;
  document.getElementById('ps-sel-qty').textContent = qty;
  const sumEl = document.getElementById('ps-slot-sum');
  if (sumEl) sumEl.innerHTML = PLAN_SLOTS.map(s => {
    const t = ids.reduce((a, iid) => a + (parseFloat(plannedSel[iid][s.key]) || 0), 0);
    return `⏰ ${s.label}: <b>${t}</b>`;
  }).join(' &nbsp;·&nbsp; ');
  scheduleMaterialCheck();
}
