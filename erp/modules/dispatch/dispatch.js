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
