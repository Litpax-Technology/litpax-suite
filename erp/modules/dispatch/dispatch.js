/* ERP — Dispatch · core.js ke globals (user, API, nav…) use karta hai · erp/app.html me isi order me load */

// ========== DISPATCH ==========
// ========== DISPATCH ==========
let allDspItems = [], dspTotals = {}, dspBilled = {}, dspPayMap = {}, dspOrderMap = {};
let currentDispatchData = null;
let dspFilter = 'all';

function dspStatus(p) {
  const qty  = parseFloat(p['Qty'])||0;
  const disp = dspTotals[p['Item ID']]||0;
  const prod = parseFloat(p['Produced Qty'])||0;
  if (disp >= qty && qty > 0) return 'done';
  if (disp > 0)               return 'partial';
  if (prod > 0)               return 'ready';
  return 'waiting';
}

function filterDispatch(f, el) {
  dspFilter = f;
  document.querySelectorAll('#dspPipeline .pipe-node').forEach(n => n.classList.remove('active'));
  if (el) el.classList.add('active');
  renderDispatch();
}

function loadDispatch() {
  document.getElementById('dispatchTable').innerHTML = '<tr><td colspan="17"><div class="loading"><div class="spin"></div> Loading...</div></td></tr>';
  api({ action: 'getDispatchBundle' }, r => {
    if (!r.success) { document.getElementById('dispatchTable').innerHTML = '<tr><td colspan="17"><div class="empty"><div class="empty-txt">Load failed</div></div></td></tr>'; return; }
    allDspItems = r.production || [];
    dspOrderMap = r.orderMap || {};
    dspTotals   = r.dispTotals || {};
    dspBilled   = r.billed || {};
    const payTotals = r.payTotals || {};
    dspPayMap = {};
    [...new Set(allDspItems.map(p => p['Order ID']))].forEach(oid => {
      const ov = parseFloat(dspOrderMap[oid]?.['Total Order Value']) || 0;
      const received = payTotals[oid] || 0;
      dspPayMap[oid] = { received, orderVal: ov, balance: ov - received };
    });
    renderDispatch();
  });
  loadScanPending();
}

function renderDispatch() {
  const q = (document.getElementById('dspSearch')?.value||'').toLowerCase();
  let data = allDspItems;
  if (q) data = data.filter(p => (p['Order ID']||'').toLowerCase().includes(q) || (p['Customer Name']||'').toLowerCase().includes(q));

  // Stats
  let ready = 0, partial = 0, done = 0;
  allDspItems.forEach(p => {
    const qty  = parseFloat(p['Qty'])||0;
    const disp = dspTotals[p['Item ID']]||0;
    if (disp >= qty && qty > 0) done++;
    else if (disp > 0) partial++;
    else if ((parseFloat(p['Produced Qty'])||0) > 0) ready++;
  });
  setText('dsp-total', allDspItems.length);
  setText('dsp-ready', ready);
  setText('dsp-partial', partial);
  setText('dsp-done', done);

  // Pipeline counts — hamesha full set pe (search ke andar bhi sahi rahe)
  setText('dpc-all', allDspItems.length);
  setText('dpc-waiting', allDspItems.filter(p => dspStatus(p) === 'waiting').length);
  setText('dpc-ready',   allDspItems.filter(p => dspStatus(p) === 'ready').length);
  setText('dpc-partial', allDspItems.filter(p => dspStatus(p) === 'partial').length);
  setText('dpc-done',    allDspItems.filter(p => dspStatus(p) === 'done').length);

  // Status filter
  if (dspFilter !== 'all') data = data.filter(p => dspStatus(p) === dspFilter);

  if (!data.length) { document.getElementById('dispatchTable').innerHTML = '<tr><td colspan="19"><div class="empty"><div class="empty-ico">🚚</div><div class="empty-txt">No records match this filter</div></div></td></tr>'; return; }

  // Order-wise grouping (Production jaisa)
  const groups = {}, seq = [];
  data.forEach(p => {
    const oid = p['Order ID']||'';
    if (!groups[oid]) { groups[oid] = []; seq.push(oid); }
    groups[oid].push(p);
  });

  let rows = '', sr = 1;
  seq.forEach(orderID => {
    const items = groups[orderID];
    const count = items.length;
    const first = items[0];
    const o = dspOrderMap[orderID] || {};
    const pay = dspPayMap[orderID] || {};
    const bal = pay.balance || 0;
    const payCell = pay.orderVal
      ? `<div style="font-size:11px;">Rcvd: <b style="color:var(--success);">₹${fmt(pay.received)}</b></div>
         <div style="font-size:11px;">Bal: <b style="color:${bal<=0?'var(--success)':'var(--error)'};">₹${fmt(bal)}</b></div>`
      : '—';

    items.forEach((p, idx) => {
      const isFirst = idx === 0;
      const bt = (isFirst && sr > 1) ? 'border-top:2px solid var(--border2);' : '';
      const qty      = parseFloat(p['Qty'])||0;
      const produced = parseFloat(p['Produced Qty'])||0;
      const billed   = dspBilled[p['Item ID']]||0;
      const disp     = dspTotals[p['Item ID']]||0;
      const pend     = qty - disp;
      const statusBadge = disp >= qty && qty > 0
        ? '<span class="badge b-dispatched">🚚 Dispatched</span>'
        : disp > 0
        ? '<span class="badge b-processing">Partial</span>'
        : produced > 0
        ? '<span class="badge b-ready">Ready</span>'
        : '<span class="badge b-pending">Waiting</span>';

      const orderCells = isFirst ? `
        <td class="td-id" rowspan="${count}" style="vertical-align:middle;${bt}">${orderID}</td>
        <td rowspan="${count}" style="vertical-align:middle;${bt}">${fmtDisplayDate(first['Order Date']||'')}</td>
        <td class="td-bold" rowspan="${count}" style="vertical-align:middle;${bt}">${first['Customer Name']||''}</td>
        <td rowspan="${count}" style="vertical-align:middle;${bt}">${o['City']||''}</td>
        <td rowspan="${count}" style="vertical-align:middle;${bt}">${first['Charger Model']||'—'}</td>
        <td rowspan="${count}" style="vertical-align:middle;${bt}">${first['Charger Qty']||'—'}</td>
        <td rowspan="${count}" style="vertical-align:middle;${bt}">${payCell}</td>
        <td rowspan="${count}" style="vertical-align:middle;${bt}">${fmtDisplayDate(o['Plan Dispatch Date']||'') || '—'}</td>
      ` : '';

      rows += `<tr>
        <td style="${bt}">${sr++}</td>
        <td class="td-id" style="${bt}">${p['Item ID']||''}</td>
        ${orderCells}
        <td style="${bt}">${p['Product Model']||''}${modelSub(p['Product Model'])}</td>
        <td style="${bt}">${p['Battery Type']||''}</td>
        <td style="${bt}">${qty}</td>
        <td style="${bt};color:var(--success);font-weight:600;">${produced}</td>
        <td style="${bt};color:var(--purple);font-weight:600;">${billed || '—'}</td>
        <td style="${bt};color:var(--warning);font-weight:600;">${disp || '—'}</td>
        <td style="${bt};font-weight:600;color:${pend<=0?'var(--success)':'var(--warning)'};">${pend<=0?'0 ✅':pend}</td>
        <td style="${bt}">${statusBadge}</td>
        <td style="${bt}"><button class="btn btn-sm btn-primary" onclick='openDispatchModal(${JSON.stringify(p)})'>🚚 Dispatch</button></td>
      </tr>`;
    });
  });
  document.getElementById('dispatchTable').innerHTML = rows;
}

function searchDispatch() { renderDispatch(); }


/* =====================================================================
 * 📦 SCANNED — ERP ENTRY BAAKI (ScanDispatch.gs)
 * Common page pe jo batteries scan ho gayi (pakka link: LP ↔ Busy ↔ Order), unki ERP Dispatch entry
 * yahin se ek click me: form me Order, Item, Qty, barcodes pehle se — sirf Transport + LR daalo.
 * ===================================================================== */
let SCP = [], SCP_CUR = null;
const scpEsc = v => String(v == null ? '' : v).replace(/[<>&"']/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&#39;' }[c]));
function loadScanPending() {
  const box = document.getElementById('dspScanPending'); if (!box) return;
  api({ action: 'getScanPending' }, r => {
    SCP = (r && r.success && r.groups) || [];
    if (!r || !r.success) { box.innerHTML = ''; return; }
    if (!SCP.length) { box.innerHTML = ''; return; }
    const n = SCP.reduce((a, g) => a + g.rows.length, 0);
    box.innerHTML = `<div class="card" style="margin-bottom:14px;border:2px solid var(--accent);">
      <div class="card-head"><div class="card-title">📦 Scanned at dispatch — ERP entry pending (${n} batteries)</div>
        <div class="card-actions"><button class="btn btn-sm" onclick="loadScanPending()">↻</button></div></div>
      <div class="table-wrap"><table><thead><tr><th>Order</th><th>Customer</th><th>Model</th><th>Scanned</th><th>Last scan</th><th></th></tr></thead><tbody>${
        SCP.map((g, i) => `<tr><td class="td-id">${scpEsc(g.erpOrder || g.order || '—')}</td>
          <td class="td-bold">${scpEsc(g.customer || g.party || '—')}${g.party && g.customer && g.party.toUpperCase() !== g.customer.toUpperCase() ? `<div style="font-size:11px;color:var(--text3);">Dispatch sheet: ${scpEsc(g.party)}</div>` : ''}</td>
          <td>${scpEsc(g.model)}</td><td><b>${g.rows.length}</b></td><td style="font-size:12px;">${scpEsc(g.last)}</td>
          <td>${g.problem ? `<span style="font-size:12px;color:var(--error);">⚠ ${scpEsc(g.problem)}</span>` : `<button class="btn btn-sm btn-primary" onclick="openScanDispatch(${i})">🚚 Create dispatch</button>`}</td></tr>`).join('')
      }</tbody></table></div></div>`;
  });
}
function openScanDispatch(i) {
  const g = SCP[i]; if (!g) return; SCP_CUR = g;
  let m = document.getElementById('scpModal');
  if (!m) {
    m = document.createElement('div'); m.className = 'modal-overlay'; m.id = 'scpModal';
    m.innerHTML = `<div class="modal" style="max-width:720px;"><div class="modal-head"><div class="modal-title" id="scpTitle"></div><button class="modal-close" onclick="closeModal('scpModal')">✕</button></div>
      <div class="modal-body" id="scpBody"></div>
      <div class="modal-foot"><button class="btn" onclick="closeModal('scpModal')">Cancel</button><button class="btn btn-primary" id="scpSave" onclick="saveScanDispatch()">🚚 Save Dispatch</button></div></div>`;
    document.body.appendChild(m);
  }
  const today = new Date(), iso = today.getFullYear() + '-' + String(today.getMonth() + 1).padStart(2, '0') + '-' + String(today.getDate()).padStart(2, '0');
  const items = g.items || [];
  document.getElementById('scpTitle').textContent = `🚚 ${g.erpOrder} — ${g.model} (${g.rows.length} batteries)`;
  document.getElementById('scpBody').innerHTML = `
    <div style="font-size:13px;margin-bottom:10px;"><b>${scpEsc(g.customer)}</b>${g.party ? ` <span style="color:var(--text3);">· Dispatch sheet: ${scpEsc(g.party)}</span>` : ''}</div>
    <div class="form-group"><label class="form-label">Order item</label>
      <select class="form-control" id="scp-item">${items.map(x => `<option value="${scpEsc(x.iid)}">${scpEsc(x.iid)} · ${scpEsc(x.model)} ${scpEsc(x.type)} · Qty ${x.qty} · already dispatched ${x.done}</option>`).join('')}</select></div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
      <div class="form-group"><label class="form-label">Dispatch date</label><input class="form-control" type="date" id="scp-date" value="${iso}"></div>
      <div class="form-group"><label class="form-label">Transport Name <span class="req-mark">*</span></label><input class="form-control" id="scp-transport"></div>
      <div class="form-group"><label class="form-label">LR / Bilty No <span class="req-mark">*</span></label><input class="form-control" id="scp-lr"></div>
      <div class="form-group"><label class="form-label">Vehicle No</label><input class="form-control" id="scp-vehicle"></div>
      <div class="form-group"><label class="form-label">Driver No</label><input class="form-control" id="scp-driver"></div>
      <div class="form-group"><label class="form-label">Remarks</label><input class="form-control" id="scp-remarks"></div>
    </div>
    <div style="font-size:12px;font-weight:600;margin:6px 0;">Batteries (${g.rows.length}) — untick any that did not go</div>
    <div style="max-height:220px;overflow:auto;border:1px solid var(--border);border-radius:8px;padding:6px 10px;">${
      g.rows.map((x, j) => `<label style="display:flex;gap:8px;align-items:center;font-size:12px;padding:3px 0;"><input type="checkbox" class="scp-chk" value="${scpEsc(x[0])}" checked>
        <b style="font-family:'JetBrains Mono',monospace;">${scpEsc(x[0])}</b> <span style="color:var(--text3);">Busy ${scpEsc(x[1] || '—')} · ${scpEsc(x[2])}</span></label>`).join('')
    }</div>`;
  openModal('scpModal');
  setTimeout(() => document.getElementById('scp-transport')?.focus(), 150);
}
function saveScanDispatch() {
  const g = SCP_CUR; if (!g) return;
  const v = id => (document.getElementById(id)?.value || '').trim();
  const serials = [...document.querySelectorAll('.scp-chk:checked')].map(x => x.value);
  if (!serials.length) { toast('Tick at least one battery', 'e'); return; }
  if (!v('scp-transport')) { toast('Enter the Transport Name', 'e'); return; }
  if (!v('scp-lr')) { toast('Enter the LR / Bilty No', 'e'); return; }
  const it = (g.items || []).find(x => x.iid === v('scp-item'));
  if (it && it.done + serials.length > it.qty && !confirm(`Order qty is ${it.qty}, already dispatched ${it.done}. This makes ${it.done + serials.length}. Save anyway?`)) return;
  const btn = document.getElementById('scpSave'); btn.disabled = true; btn.textContent = 'Saving...';
  api({ action: 'postScanDispatch', orderId: g.erpOrder, itemId: v('scp-item'), serials: serials.join(','), date: v('scp-date'),
        transport: v('scp-transport'), lr: v('scp-lr'), vehicle: v('scp-vehicle'), driver: v('scp-driver'), remarks: v('scp-remarks') }, r => {
    btn.disabled = false; btn.textContent = '🚚 Save Dispatch';
    if (!r || !r.success) { toast((r && (r.message || r.error)) || 'Dispatch failed', 'e'); return; }
    toast(`Dispatch saved! ${r.dispatchID} · ${r.count} batteries`);
    closeModal('scpModal');
    loadDispatch();
  });
}
