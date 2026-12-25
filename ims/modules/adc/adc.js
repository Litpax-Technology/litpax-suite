/* IMS — ADC calculate · core.js ke globals use karta hai · index.html me isi order me load */

// ── ADC CALCULATE ──
function initADC() {
  const today = new Date();
  const weekAgo = new Date(today);
  weekAgo.setDate(today.getDate() - 6);
  const fmt = d => d.toISOString().split('T')[0];
  const fromEl = document.getElementById('adc-from');
  const toEl   = document.getElementById('adc-to');
  if (fromEl && !fromEl.value) fromEl.value = fmt(weekAgo);
  if (toEl   && !toEl.value)   toEl.value   = fmt(today);

  const catEl = document.getElementById('adc-cat');
  if (catEl && catEl.options.length <= 1 && _config.categories) {
    _config.categories.forEach(c => {
      const o = document.createElement('option');
      o.value = c; o.textContent = c;
      catEl.appendChild(o);
    });
  }
}

function downloadADCPdf() {
  const from = document.getElementById('adc-from').value;
  const to   = document.getElementById('adc-to').value;
  const cat  = document.getElementById('adc-cat').value;
  const rows = document.getElementById('adc-tb').innerHTML;

  const win = window.open('', '_blank');
  win.document.write(`<!DOCTYPE html><html><head>
    <title>ADC Report — ${from} to ${to}</title>
    <style>
      body { font-family: 'Segoe UI', sans-serif; padding: 24px; color: #1a1a2e; }
      h2 { font-size: 18px; margin-bottom: 4px; }
      p  { font-size: 12px; color: #666; margin-bottom: 16px; }
      table { width: 100%; border-collapse: collapse; font-size: 12px; }
      thead th { background: #0d1f3c; color: #fff; padding: 8px 12px; text-align: left; font-size: 11px; text-transform: uppercase; letter-spacing: .5px; }
      thead th:last-child { background: #b45309; }
      tbody td { padding: 8px 12px; border-bottom: 1px solid #e5e7eb; }
      tbody tr:nth-child(even) { background: #f9fafb; }
      .footer { margin-top: 20px; font-size: 10px; color: #999; text-align: right; }
    </style>
  </head><body>
    <h2>ADC Report — Average Daily Consumption</h2>
    <p>Period: <b>${from}</b> to <b>${to}</b>${cat ? ' &nbsp;|&nbsp; Category: <b>'+cat+'</b>' : ''} &nbsp;|&nbsp; Generated: <b>${new Date().toLocaleDateString('en-IN')}</b></p>
    <table>
      <thead><tr>
        <th>Item</th><th>Category</th><th>Unit</th>
        <th>Total Inward</th><th>Total Outward</th><th>Days</th><th>ADC (/day)</th>
      </tr></thead>
      <tbody>${rows}</tbody>
    </table>
    <div class="footer">Litpax Technology Pvt. Ltd. — IMS Report</div>
  </body></html>`);
  win.document.close();
  setTimeout(() => { win.print(); }, 400);
}

async function loadADC() {
  const fromVal = document.getElementById('adc-from').value;
  const toVal   = document.getElementById('adc-to').value;
  const catVal  = document.getElementById('adc-cat').value;
  if (!fromVal || !toVal) { toast('Select a date range', 'err'); return; }

  const tb = document.getElementById('adc-tb');
  const em = document.getElementById('adc-empty');
  tb.innerHTML = `<tr class="lrow"><td colspan="7"><span class="loader"></span></td></tr>`;
  em.style.display = 'none';

  try {
    const [inRows, outRows] = await Promise.all([
      api('getInward', {}),
      api('getOutward', {}),
    ]);

    const from = new Date(fromVal); from.setHours(0,0,0,0);
    const to   = new Date(toVal);   to.setHours(23,59,59,999);
    const days = Math.max(1, Math.round((to - from) / (1000*60*60*24)) + 1);

    const inFiltered  = inRows.filter(r => { const d = new Date(r.date); return d >= from && d <= to; });
    const outFiltered = outRows.filter(r => { const d = new Date(r.date); return d >= from && d <= to; });

    const map = {};
    const addItem = (name, unit, cat) => {
      if (!map[name]) map[name] = { name, unit, cat: cat||'', inQty: 0, outQty: 0 };
    };
    inFiltered.forEach(r => { addItem(r.itemName, r.unit, r.cat); map[r.itemName].inQty += r.qty||0; });
    outFiltered.forEach(r => { addItem(r.itemName, r.unit, r.cat); map[r.itemName].outQty += r.qty||0; });

    if (_stocks.length) {
      _stocks.forEach(s => { if (map[s.name]) map[s.name].cat = s.cat||map[s.name].cat; });
    } else {
      const st = await api('getStockSummary');
      st.forEach(s => { if (map[s.name]) map[s.name].cat = s.cat||map[s.name].cat; });
    }

    let rows = Object.values(map).sort((a,b) => b.outQty - a.outQty);
    if (catVal) rows = rows.filter(r => r.cat === catVal);

    if (!rows.length) { tb.innerHTML = ''; em.style.display = 'block'; return; }

    const pdfBtn = document.getElementById('adc-pdf-btn');
    if (pdfBtn) pdfBtn.style.display = '';

    tb.innerHTML = rows.map(r => {
      const adc = r.outQty > 0 ? (r.outQty / days).toFixed(2) : '0.00';
      const adcColor = Number(adc) > 0 ? 'var(--orange)' : 'var(--muted)';
      return `<tr>
        <td style="font-weight:600;color:var(--navy);">${r.name}</td>
        <td>${catBadge(r.cat)}</td>
        <td style="color:var(--muted);font-size:12px;">${r.unit||'—'}</td>
        <td style="font-family:var(--mono);color:var(--green);font-weight:600;">${r.inQty}</td>
        <td style="font-family:var(--mono);color:var(--red);font-weight:600;">${r.outQty}</td>
        <td style="font-family:var(--mono);color:var(--muted);">${days}</td>
        <td style="background:#fffbeb;">
          <span style="font-family:var(--mono);font-weight:800;font-size:15px;color:${adcColor};">${adc}</span>
          <span style="font-size:10px;color:var(--muted);margin-left:3px;">/day</span>
        </td>
      </tr>`;
    }).join('');
  } catch(e) { toast(e.message, 'err'); }
}

let _sbOutData = [];

async function loadSbActivity() {
  if (_currentRole !== 'admin') return;
  try {
    const [inRows, outRows] = await Promise.all([
      api('getInward', { date: today() }),
      api('getOutward', { date: today() }),
    ]);
    const inMap = {};
    inRows.forEach(r => {
      if (!inMap[r.itemName]) inMap[r.itemName] = { qty: 0, unit: r.unit };
      inMap[r.itemName].qty += r.qty;
    });
    _sbInData = Object.entries(inMap).sort((a,b) => a[0].localeCompare(b[0]));

    const outMap = {};
    outRows.filter(r => !(r.remarks||'').startsWith('Dispatch:')).forEach(r => {
      if (!outMap[r.itemName]) outMap[r.itemName] = { qty: 0, unit: r.unit };
      outMap[r.itemName].qty += r.qty;
    });
    _sbOutData = Object.entries(outMap).sort((a,b) => a[0].localeCompare(b[0]));

    const inC = document.getElementById('sb-in-count');
    if (inC) inC.textContent = _sbInData.length ? _sbInData.length + ' items' : '';
    const outC = document.getElementById('sb-out-count');
    if (outC) outC.textContent = _sbOutData.length ? _sbOutData.length + ' items' : '';

    if (_sbInOpen)  renderSbIn();
    if (_sbOutOpen) renderSbOut();
  } catch(e) {}
}

function renderSbIn() {
  const list = document.getElementById('sb-in-list');
  if (!list) return;
  if (!_sbInData.length) {
    list.innerHTML = `<div style="padding:8px 4px;text-align:center;font-size:11px;color:rgba(255,255,255,.3);">No inward today</div>`;
    return;
  }
  list.innerHTML = _sbInData.map(([name, v]) => `
    <div style="padding:6px 4px;border-bottom:1px solid rgba(255,255,255,.06);display:flex;justify-content:space-between;align-items:center;gap:4px;">
      <div style="font-size:11px;color:rgba(255,255,255,.7);flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${name}</div>
      <span style="font-size:10px;font-weight:700;color:rgba(34,197,94,.9);flex-shrink:0;">+${v.qty} <span style="font-weight:400;opacity:.6;">${v.unit||''}</span></span>
    </div>`).join('');
}

function renderSbOut() {
  const list = document.getElementById('sb-out-list');
  if (!list) return;
  if (!_sbOutData.length) {
    list.innerHTML = `<div style="padding:8px 4px;text-align:center;font-size:11px;color:rgba(255,255,255,.3);">No outward today</div>`;
    return;
  }
  list.innerHTML = _sbOutData.map(([name, v]) => `
    <div style="padding:6px 4px;border-bottom:1px solid rgba(255,255,255,.06);display:flex;justify-content:space-between;align-items:center;gap:4px;">
      <div style="font-size:11px;color:rgba(255,255,255,.7);flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${name}</div>
      <span style="font-size:10px;font-weight:700;color:rgba(234,88,12,.9);flex-shrink:0;">-${v.qty} <span style="font-weight:400;opacity:.6;">${v.unit||''}</span></span>
    </div>`).join('');
}

let _pendingPOData = null;

function previewPOBeforeSave(items, supplier, expDate) {
  // Store team: pehle "Who is working?" — preview window se save me bhi wahi naam jaata hai (ImsStaff gate)
  if (!stfMe() && (STF.list || []).some(x => x.active !== false)) { staffNeed('Pick your name first, then open the PO preview again'); return; }
  const catOrder = _config.catOrder || [];
  const sorted = [...items].sort((a, b) => {
    const sa = _stocks.find(s => s.name === a.itemName);
    const sb = _stocks.find(s => s.name === b.itemName);
    const ca = sa ? sa.cat : 'Other';
    const cb = sb ? sb.cat : 'Other';
    const ia = catOrder.indexOf(ca);
    const ib = catOrder.indexOf(cb);
    if (ia !== ib) return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    return a.itemName.localeCompare(b.itemName);
  });

  const grouped = {};
  sorted.forEach(item => {
    const s = _stocks.find(x => x.name === item.itemName);
    const cat = s ? s.cat : 'Other';
    if (!grouped[cat]) grouped[cat] = [];
    grouped[cat].push({ ...item, unit: s ? s.unit : 'Pcs' });
  });

  const catIcons = {
    'Cells':'🔋','BMS':'⚡','Charger':'🔌','Nickel/Busbar':'🪙',
    'Box':'📦','Wire':'🔩','Consumables':'🧰','Tools':'🔧','Packaging':'📦'
  };

  const dateStr = new Date().toLocaleDateString('en-IN', { day:'2-digit', month:'short', year:'numeric' });

  let itemsHTML = '';
  catOrder.forEach(cat => {
    if (!grouped[cat]) return;
    itemsHTML += `
      <tr class="cat-row"><td colspan="4">${catIcons[cat]||'📦'} ${cat}</td></tr>
      ${grouped[cat].map((item, i) => `
        <tr>
          <td class="sl">${i+1}</td>
          <td class="iname">${item.itemName}</td>
          <td class="center">${item.unit}</td>
          <td class="center qty">${item.qty}</td>
        </tr>
      `).join('')}
    `;
  });

  const apiUrl  = API;
  const itemsJson    = JSON.stringify(items);
  const supplierJson = JSON.stringify(supplier);
  const expDateJson  = JSON.stringify(expDate);
  const poReqIdJson  = JSON.stringify(newReqId());
  let _ptk = ''; try { _ptk = sessionStorage.getItem('ims_token') || sessionStorage.getItem('suite_token') || ''; } catch (e) {}
  const poTokJson    = JSON.stringify(_ptk);
  const _pst = stfMe();
  const poStaffJson  = JSON.stringify((_pst && _pst.token) || '');   // chuna hua naam (staffToken) — iske bina Store pe "Pick your name first"

  const win = window.open('', '_blank');
  win.document.write(`<!DOCTYPE html>
<html>
<head>
  <title>PO Preview — Approval Pending</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: 'Segoe UI', Arial, sans-serif; color: #1a1a2e; padding: 32px; font-size: 13px; }
    .topbar { background: #0d1f3c; color: #fff; padding: 12px 24px; margin: -32px -32px 24px; display: flex; justify-content: space-between; align-items: center; }
    .topbar-title { font-weight: 700; font-size: 14px; }
    .topbar-note  { font-size: 11px; opacity: .7; }
    .btn-row { display: flex; gap: 10px; }
    .btn-confirm { background: #1D9E75; color: #fff; border: none; padding: 10px 24px; border-radius: 6px; font-weight: 700; cursor: pointer; font-size: 13px; }
    .btn-cancel  { background: #dc2626; color: #fff; border: none; padding: 10px 24px; border-radius: 6px; font-weight: 700; cursor: pointer; font-size: 13px; }
    .btn-print   { background: transparent; color: #fff; border: 1.5px solid rgba(255,255,255,.4); padding: 10px 20px; border-radius: 6px; font-weight: 600; cursor: pointer; font-size: 12px; }
    .warning-banner { background: #fff7ed; border: 1.5px solid #fed7aa; border-radius: 8px; padding: 12px 18px; margin-bottom: 20px; font-size: 13px; color: #92400e; font-weight: 600; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 24px; padding-bottom: 16px; border-bottom: 2px solid #0d1f3c; }
    .company-name { font-size: 22px; font-weight: 800; color: #0d1f3c; }
    .company-sub  { font-size: 11px; color: #6b7280; margin-top: 3px; }
    .po-title h2  { font-size: 20px; font-weight: 800; color: #0d1f3c; text-align: right; }
    .draft-badge  { font-size: 12px; color: #dc2626; font-weight: 700; text-align: right; margin-top: 4px; border: 1.5px solid #dc2626; padding: 2px 10px; border-radius: 20px; display: inline-block; }
    .meta-grid { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 14px; margin-bottom: 22px; }
    .meta-box { background: #f8faff; border: 1px solid #e5e7eb; border-radius: 8px; padding: 10px 14px; }
    .meta-label { font-size: 9px; font-weight: 700; color: #6b7280; text-transform: uppercase; letter-spacing: .7px; margin-bottom: 4px; }
    .meta-value { font-size: 13px; font-weight: 600; color: #0d1f3c; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 24px; }
    thead th { background: #0d1f3c; color: #fff; padding: 10px 14px; text-align: left; font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: .6px; }
    thead th.center { text-align: center; }
    .cat-row td { background: #f0f4ff; color: #2558e8; font-weight: 700; font-size: 12px; padding: 8px 14px; border-bottom: 1px solid #e5e7eb; }
    tbody tr td { padding: 9px 14px; border-bottom: 1px solid #f0f2f5; }
    .sl { color: #9ca3af; font-size: 11px; width: 36px; }
    .iname { font-weight: 500; }
    .center { text-align: center; }
    .qty { font-weight: 700; color: #0d1f3c; font-size: 14px; }
    .total-row { font-size: 13px; color: #6b7280; text-align: right; margin-top: -16px; margin-bottom: 20px; }
    @media print { .topbar { display: none; } .warning-banner { display: none; } body { padding: 16px; } }
  </style>
</head>
<body>
  <div class="topbar">
    <div>
      <div class="topbar-title">⚠ DRAFT — Owner Approval Pending</div>
      <div class="topbar-note">The PO is saved once approved</div>
    </div>
    <div class="btn-row">
      <button class="btn-print" onclick="window.print()">🖨 Print Draft</button>
      <button class="btn-cancel" onclick="window.close()">✕ Cancel</button>
      <button class="btn-confirm" onclick="confirmAndSavePO()">✓ Approve & Save PO</button>
    </div>
  </div>

  <div class="warning-banner">
    ⚠ Yeh sirf PREVIEW hai — PO abhi save nahi hua. "Approve & Save PO" click karne par PO confirm hoga.
  </div>

  <div class="header">
    <div>
      <div class="company-name">Litpax Technology Pvt. Ltd.</div>
      <div class="company-sub">Lithium Battery Manufacturer</div>
    </div>
    <div class="po-title">
      <h2>PURCHASE ORDER</h2>
      <div class="draft-badge">🕐 DRAFT — Approval Pending</div>
    </div>
  </div>

  <div class="meta-grid">
    <div class="meta-box"><div class="meta-label">PO Date</div><div class="meta-value">${dateStr}</div></div>
    <div class="meta-box"><div class="meta-label">Supplier</div><div class="meta-value">${supplier || '—'}</div></div>
    <div class="meta-box"><div class="meta-label">Expected Delivery</div><div class="meta-value">${expDate ? new Date(expDate+'T00:00:00').toLocaleDateString('en-IN',{day:'2-digit',month:'short',year:'numeric'}) : '—'}</div></div>
  </div>

  <table>
    <thead>
      <tr>
        <th style="width:36px;">#</th>
        <th>Item Name</th>
        <th class="center" style="width:80px;">Unit</th>
        <th class="center" style="width:80px;">Qty</th>
      </tr>
    </thead>
    <tbody>${itemsHTML}</tbody>
  </table>
  <div class="total-row">Total Items: <b style="color:#0d1f3c;">${items.length}</b></div>

  <script>
    async function confirmAndSavePO() {
      const btn = document.querySelector('.btn-confirm');
      btn.disabled = true;
      btn.textContent = '⏳ Saving...';
      try {
        const resp = await fetch('${apiUrl}', {
          method: 'POST',
          redirect: 'follow',
          headers: { 'Content-Type': 'text/plain' },
          body: JSON.stringify({
            action: 'createPO',
            reqId: ${poReqIdJson},
            token: ${poTokJson},
            staffToken: ${poStaffJson},
            supplier: ${supplierJson},
            expectedDate: ${expDateJson},
            items: ${itemsJson},
            remarks: 'Auto PO from Reorder',
          }),
        });
        const text = await resp.text();
        const data = JSON.parse(text);
        if (data.error) throw new Error(data.needStaff ? data.error + ' — go back to the IMS tab, pick your name and open the preview again' : data.error);
        document.querySelector('.warning-banner').style.background = '#f0fdf4';
        document.querySelector('.warning-banner').style.borderColor = '#86efac';
        document.querySelector('.warning-banner').style.color = '#166534';
        document.querySelector('.warning-banner').innerHTML = '✅ PO Saved! PO ID: <b>' + data.poId + '</b> (' + data.itemCount + ' items)';
        document.querySelector('.draft-badge').textContent = '✓ CONFIRMED — ' + data.poId;
        document.querySelector('.draft-badge').style.color = '#166534';
        document.querySelector('.draft-badge').style.borderColor = '#166534';
        btn.textContent = '✓ Saved!';
        setTimeout(() => window.print(), 600);
      } catch(e) {
        btn.disabled = false;
        btn.textContent = '✓ Approve & Save PO';
        alert('Error: ' + e.message);
      }
    }
  <\/script>
</body>
</html>`);
  win.document.close();
}
