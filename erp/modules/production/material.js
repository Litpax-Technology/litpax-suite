/* ERP — Material check (IMS stock vs planned) · core.js ke globals (user, API, nav…) use karta hai · erp/app.html me isi order me load */

// ========== MATERIAL CHECK (IMS stock vs planned) ==========
let _mcTimer = null, _mcSeq = 0, _mcLastKey = '', _mcLast = null, _mcAnyShort = false;

function scheduleMaterialCheck() {
  clearTimeout(_mcTimer);
  _mcTimer = setTimeout(runMaterialCheck, 600);
}

function planModelTotals() {
  const agg = {};
  Object.keys(plannedSel).forEach(iid => {
    const q = slotTotal(plannedSel[iid]);
    if (q <= 0) return;
    const p = plannedPickerItems.find(x => (x['Item ID']||'') === iid);
    const m = p ? String(p['Product Model']||'').trim() : '';
    if (m) agg[m] = (agg[m] || 0) + q;
  });
  return Object.keys(agg).sort().map(m => ({ model: m, qty: agg[m] }));
}

async function runMaterialCheck() {
  const box = document.getElementById('ps-material-check');
  if (!box) return;
  const items = planModelTotals();
  if (!items.length) { box.innerHTML = ''; box.style.display = 'none'; _mcAnyShort = false; applyMcBadges(null); return; }

  const key = JSON.stringify(items);
  if (key === _mcLastKey && _mcLast) { renderMaterialCheck(_mcLast); return; }   // same plan — dobara call nahi

  if (!window.IMS_URL) {
    box.style.display = 'block';
    box.innerHTML = '<div style="padding:10px;color:var(--error);font-size:12px;">⚠ IMS_URL is missing in config.js</div>';
    return;
  }
  const seq = ++_mcSeq;
  box.style.display = 'block';
  box.innerHTML = '<div class="loading"><div class="spin"></div> Checking stock in IMS...</div>';
  try {
    let d = null;
    for (let attempt = 1; attempt <= 2 && !d; attempt++) {
      const r = await fetch(window.IMS_URL, {
        method: 'POST', redirect: 'follow',
        headers: { 'Content-Type': 'text/plain' },
        body: JSON.stringify({ action: 'checkPlanStock', items, token: erpTok() })
      });
      const t = (await r.text()).trim();
      if (t.startsWith('{')) d = JSON.parse(t);        // HTML/404 aaya to ek baar retry
    }
    if (seq !== _mcSeq) return;
    if (!d || d.error || !d.success) throw new Error((d && (d.error || d.message)) || 'No response from IMS');
    _mcLastKey = key; _mcLast = d;
    renderMaterialCheck(d);
  } catch (e) {
    if (seq !== _mcSeq) return;
    _mcAnyShort = false;
    box.innerHTML = `<div style="padding:10px;color:var(--error);font-size:12px;">⚠ Material check failed: ${e.message}</div>`;
  }
}

function renderMaterialCheck(d) {
  const box = document.getElementById('ps-material-check');
  if (!box) return;
  const esc = v => String(v == null ? '' : v).replace(/[<>&]/g, c => ({ '<':'&lt;','>':'&gt;','&':'&amp;' }[c]));
  const comps  = d.components || [];
  const models = d.models || [];
  comps.forEach(c => { c.storeShort = Math.max(0, (c.required || 0) - (c.store || 0)); });
  const anyTotalShort = comps.some(c => c.short > 0);
  const anyStoreShort = comps.some(c => c.storeShort > 0);
  _mcAnyShort = anyTotalShort || anyStoreShort;

  const rows = comps.map(c => {
    const bk = (c.storeShort > 0 && c.backups && c.backups.length)
      ? `<div style="font-size:10.5px;color:var(--text2);margin-top:3px;">↳ Backup: ${c.backups.map(b => `${esc(b.component)} — Store ${fmt(b.store)} / WIP ${fmt(b.wip)}`).join(' · ')}</div>`
      : '';
    const miss = c.inItems ? '' : '<div style="font-size:10.5px;color:var(--error);">Name not found in IMS Items</div>';
    let shortCell;
    if (c.short > 0) {
      shortCell = `<span style="color:var(--error);">⛔ ${fmt(c.storeShort)}</span>
        <div style="font-size:10px;color:var(--error);font-weight:500;">Short by ${fmt(c.short)} even after WIP</div>`;
    } else if (c.storeShort > 0) {
      shortCell = `<span style="color:var(--warning);">⚠ ${fmt(c.storeShort)}</span>
        <div style="font-size:10px;color:var(--text3);font-weight:500;">Above store stock — covered by WIP</div>`;
    } else {
      shortCell = `<span style="color:var(--success);">✓</span>`;
    }
    return `<tr>
      <td><div style="font-weight:600;">${esc(c.component)}</div>
          <div style="font-size:10.5px;color:var(--text3);">${esc(c.models.join(', '))}</div>${miss}${bk}</td>
      <td style="text-align:right;font-weight:600;">${fmt(c.required)}</td>
      <td style="text-align:right;">${fmt(c.store)}</td>
      <td style="text-align:right;">${fmt(c.wip)}</td>
      <td style="text-align:right;font-weight:700;">${shortCell}</td>
    </tr>`;
  }).join('');

  const notes = models
    .filter(m => m.status === 'notInMaster' || m.status === 'noBom')
    .map(m => `<div>• <b>${esc(m.model)}</b> — ${m.status === 'noBom' ? 'Master BOM not filled' : 'Not in master, not checked'}</div>`)
    .join('');

  const badge = anyTotalShort ? ['b-delay', '⛔ Stock short']
              : anyStoreShort ? ['b-pending', '⚠ Above store stock']
              : ['b-ready', '✓ Stock OK'];

  box.innerHTML = `
    <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;">
      <div style="font-size:12px;font-weight:700;color:var(--text);">📦 Material Check (IMS)</div>
      <span class="badge ${badge[0]}">${badge[1]}</span>
    </div>
    ${rows ? `<div class="table-wrap" style="border:1px solid var(--border);border-radius:10px;">
      <table><thead><tr><th>Component</th><th style="text-align:right;">Required</th><th style="text-align:right;">Store</th><th style="text-align:right;">WIP</th><th style="text-align:right;">Short (Store)</th></tr></thead>
      <tbody>${rows}</tbody></table></div>` : ''}
    ${notes ? `<div style="margin-top:8px;font-size:11.5px;color:var(--warning);line-height:1.6;">${notes}</div>` : ''}`;

  applyMcBadges(models, comps);
}

function mcKey(s) { return String(s || '').trim().replace(/\s+/g, '-').toLowerCase(); }   // "60V 32Ah" = "60V-32AH"

function applyMcBadges(models, comps) {
  const lvl = {};
  (models || []).forEach(m => {
    lvl[mcKey(m.model)] = m.status === 'short' ? 'short' : m.status === 'ok' ? 'ok' : '';
  });
  (comps || []).forEach(c => {
    const storeShort = Math.max(0, (c.required || 0) - (c.store || 0));
    if (storeShort > 0 && !(c.short > 0)) {
      (c.models || []).forEach(mc => { const k = mcKey(mc); if (lvl[k] === 'ok') lvl[k] = 'warn'; });
    }
  });
  plannedPickerItems.forEach(p => {
    const iid = p['Item ID'] || '';
    const el = document.getElementById('ps-mc-' + iid);
    if (!el) return;
    const selected = plannedSel[iid] !== undefined && slotTotal(plannedSel[iid]) > 0;
    const s = selected ? lvl[mcKey(p['Product Model'])] : '';
    el.textContent = s === 'ok' ? '✓' : s === 'warn' ? '⚠' : s === 'short' ? '⛔' : '';
    el.style.color = s === 'ok' ? 'var(--success)' : s === 'warn' ? 'var(--warning)' : 'var(--error)';
  });
}

function confirmPlannedSlip() {
  const planDate = document.getElementById('ps-plan-date').value;
  if (!planDate) { toast('Select a Plan Date', 'e'); return; }
  const ids = Object.keys(plannedSel);

  const rows = [], warns = [], remarkMap = {};
  for (const iid of ids) {
    const p = plannedPickerItems.find(x => (x['Item ID']||'') === iid);
    if (!p) continue;
    const sel = plannedSel[iid];
    const planned = slotTotal(sel);
    if (planned <= 0) continue;   // kisi slot me qty nahi → skip
    const pend = plannedPending(p);
    if (planned > pend) warns.push(`${p['Product Model']||iid}: planned ${planned} > pending ${pend}`);
    const row = {
      'Plan Date': fmtDisplayDate(planDate),
      'Order ID': p['Order ID']||'',
      'Item ID': iid,
      'Customer Name': p['Customer Name']||'',
      'Product Model': p['Product Model']||'',
      'Battery Type': p['Battery Type']||'',
      'Total Qty': parseFloat(p['Qty'])||0,
      'Produced Qty': parseFloat(p['Produced Qty'])||0,
      'Planned Qty': planned
    };
    PLAN_SLOTS.forEach(s => { row[s.col] = parseFloat(sel[s.key]) || 0; });
    remarkMap[iid] = p['Sales Remarks'] || '';
    rows.push(row);
  }
  if (!rows.length) { toast('Enter a qty in at least one slot of one item', 'e'); return; }
  if (_mcAnyShort) warns.push('Material Check: some components need more than the IMS store stock');

  if (warns.length) {
    const ok = confirm('⚠ Please note:\n\n• ' + warns.join('\n• ') + '\n\nCreate the slip anyway?');
    if (!ok) return;
  }

  const btn = document.getElementById('ps-confirm-btn');
  if (btn) { btn.disabled = true; btn.textContent = 'Saving...'; }

  // popup CLICK ke saath kholo — warna browser block karta hai
  const win = window.open('', '_blank', 'width=900,height=680');
  if (win) win.document.write('<p style="font-family:Arial;padding:24px;color:#555;">Creating planned slip...</p>');

  const planDateDisp = fmtDisplayDate(planDate);

  // Charger data ABHI nikaal lo (allProd se) — taaki print ke waqt available rahe
  const orderIDsInSlip = [...new Set(rows.map(r => String(r['Order ID']||'').trim()).filter(Boolean))];
  const chgSeen = {};
  const chargerList = [];
  (allProd || []).forEach(p => {
    const oid = String(p['Order ID']||'').trim();
    if (!oid || chgSeen[oid] || orderIDsInSlip.indexOf(oid) === -1) return;
    const cQty = parseFloat(p['Charger Qty']) || 0;
    if (cQty > 0) {
      chgSeen[oid] = true;
      chargerList.push({
        'Order ID': oid,
        'Customer Name': p['Customer Name'] || '',
        'Charger Model': p['Charger Model'] || 'Charger',
        'Charger Qty': cQty
      });
    }
  });

  // Slip me jitne unique customer hain — unki battery spec bulk laani hai
  const uniqueCusts = [...new Set(rows.map(r => String(r['Customer Name']||'').trim()).filter(Boolean))];

  let pending = rows.length, failed = 0;
  rows.forEach(r => {
    api({ action: 'addPlannedProduction', ...r, 'Added By': user.name || '' }, res => {
      if (!res || !res.success) failed++;
      if (--pending === 0) {
        if (btn) { btn.disabled = false; btn.textContent = '✓ Confirm & Generate Slip'; }
        if (failed) toast(failed + ' item(s) failed to save (the rest were saved)', 'w');
        else toast('Planned production saved!');
        closeModal('plannedSlipModal');

        // Spec bulk laao, phir slip banao (spec na aaye to bhi slip ban jaayegi)
        api({ action: 'getBatterySpecsBulk', customerNames: JSON.stringify(uniqueCusts) }, sr => {
          const specCols = (sr && sr.success && sr.columns) ? sr.columns : [];
          const specMap  = (sr && sr.success && sr.specs)   ? sr.specs   : {};
          const html = buildPlannedSlipPrint(rows, planDateDisp, chargerList, specCols, specMap, remarkMap);
          if (win) { win.document.open(); win.document.write(html); win.document.close(); }
        });
      }
    });
  });
}

function buildPlannedSlipPrint(rows, planDateDisp, chargerList, specCols, specMap, remarkMap) {
  chargerList = chargerList || [];
  remarkMap = remarkMap || {};
  specCols = specCols || [];
  specMap  = specMap || {};
  const esc = v => String(v == null ? '' : v).replace(/[<>&]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' }[c]));

  const totPlanned = rows.reduce((s,r)=> s + (parseFloat(r['Planned Qty'])||0), 0);
  const slotStrip = `<div class="slot-strip">${PLAN_SLOTS.map(s => {
    const t = rows.reduce((a,r)=> a + (parseFloat(r[s.col])||0), 0);
    return `<div class="slot-box"><div class="t">⏰ ${s.label}</div><div class="v">${t}</div></div>`;
  }).join('')}</div>`;

  // Order-wise group
  const groups = {}, seq = [];
  rows.forEach(r => {
    const oid = String(r['Order ID']||'').trim() || '—';
    if (!groups[oid]) { groups[oid] = { custName: r['Customer Name']||'', items: [] }; seq.push(oid); }
    groups[oid].items.push(r);
  });

  // Charger order-wise
  const chgByOrder = {};
  chargerList.forEach(c => {
    const oid = String(c['Order ID']||'').trim() || '—';
    (chgByOrder[oid] = chgByOrder[oid] || []).push(c);
  });

  function itemsTable(items) {
    const two = items.filter(r => (r['Battery Type']||'').toLowerCase().includes('2 wheeler'));
    const oth = items.filter(r => !(r['Battery Type']||'').toLowerCase().includes('2 wheeler'));
    const ordered = two.concat(oth);
    const body = ordered.map((r,i) => `
      <tr>
        <td>${i+1}</td>
        <td>${esc(r['Item ID'])||'—'}</td>
        <td>${esc(r['Product Model'])||'—'}${modelSub(r['Product Model'])}</td>
        <td>${esc(r['Battery Type'])||'—'}</td>
        <td>${esc(remarkMap[r['Item ID']])||'—'}</td>
        <td class="c">${r['Total Qty']||'—'}</td>
        ${PLAN_SLOTS.map(s => `<td class="c sl">${parseFloat(r[s.col]) || '—'}</td>`).join('')}
        <td class="pq">${r['Planned Qty']||'—'}</td>
      </tr>`).join('');
    return `<table>
      <thead><tr><th style="width:36px;">#</th><th>Item ID</th><th>Product Model</th><th>Battery Type</th><th>Remarks</th><th class="c">Total</th>${PLAN_SLOTS.map(s => `<th class="c">⏰ ${s.label}</th>`).join('')}<th class="c">Planned</th></tr></thead>
      <tbody>${body}</tbody></table>`;
  }

  function chargerStrip(chgs) {
    if (!chgs || !chgs.length) return '';
    const parts = chgs.map(c => `${esc(c['Charger Model']||'Charger')} × ${c['Charger Qty']||0}`).join('  ·  ');
    return `<div class="charger-line">⚡ Charger: ${parts}</div>`;
  }

  function specBlock(custName) {
    const key = String(custName||'').trim();
    const sRows = specMap[key];
    if (!sRows || !sRows.length) {
      return `<div class="spec-none">🔋 <b>Battery Spec:</b> Not set</div>`;
    }
    const head = specCols.map(c => `<th>${esc(c)}</th>`).join('');
    const body = sRows.map(row => '<tr>' + specCols.map(c => `<td>${esc(row[c])||'—'}</td>`).join('') + '</tr>').join('');
    return `<div class="spec-wrap">
      <div class="spec-title">🔋 Battery Spec</div>
      <div class="spec-scroll"><table class="spec-table"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div>
    </div>`;
  }

  const blocks = seq.map(oid => {
    const g = groups[oid];
    const plannedSum = g.items.reduce((s,r)=> s + (parseFloat(r['Planned Qty'])||0), 0);
    return `<div class="order-block">
      <div class="order-head">
        <span class="oid">📋 ${esc(oid)}</span>
        <span class="ocust">${esc(g.custName)||'—'}</span>
        <span class="ocount">${g.items.length} item · ${plannedSum} planned</span>
      </div>
      <div class="order-body">
        ${itemsTable(g.items)}
        ${chargerStrip(chgByOrder[oid])}
        ${specBlock(g.custName)}
      </div>
    </div>`;
  }).join('');

  return `<!DOCTYPE html><html><head><meta charset="UTF-8">
  <title>Planned Production Slip — ${planDateDisp}</title>
  <style>
    *{margin:0;padding:0;box-sizing:border-box;}
    body{font-family:Arial,sans-serif;padding:18px 22px;color:#111;}
    .header{display:flex;justify-content:space-between;align-items:center;border-bottom:3px solid #1e1b4b;padding-bottom:10px;margin-bottom:16px;}
    .brand{font-size:20px;font-weight:800;color:#1e1b4b;}.brand span{color:#6366f1;}
    .meta{text-align:right;font-size:12px;color:#444;line-height:1.8;}.meta strong{font-size:14px;color:#1e1b4b;}
    .no-print{margin-bottom:14px;}
    .no-print button{padding:9px 22px;border-radius:7px;font-size:13px;font-weight:600;cursor:pointer;margin-right:8px;border:none;}
    .btn-print{background:#1e1b4b;color:#fff;}.btn-close{background:#f0f0f0;color:#333;border:1px solid #ccc !important;}

    .order-block{border:1.5px solid #d9d6f0;border-radius:9px;margin-bottom:16px;overflow:hidden;page-break-inside:avoid;}
    .order-head{display:flex;align-items:center;gap:14px;flex-wrap:wrap;background:#1e1b4b;color:#fff;padding:9px 14px;}
    .order-head .oid{font-size:14px;font-weight:800;letter-spacing:0.3px;}
    .order-head .ocust{font-size:13px;font-weight:600;color:#c7c3f0;}
    .order-head .ocount{margin-left:auto;background:#6366f1;font-size:11px;font-weight:600;padding:2px 10px;border-radius:10px;}
    .order-body{padding:12px 14px;}

    table{width:100%;border-collapse:collapse;font-size:12px;}
    thead tr{background:#ede9fe;}thead th{padding:7px 9px;text-align:left;font-size:10.5px;font-weight:700;color:#1e1b4b;text-transform:uppercase;letter-spacing:0.3px;}
    thead th.c{text-align:center;}
    tbody td{padding:7px 9px;border-bottom:1px solid #eee;}
    tbody td.c{text-align:center;}
    tbody td.pq{text-align:center;font-weight:700;font-size:14px;color:#6366f1;}
    tbody td.sl{text-align:center;font-weight:600;font-size:13px;}
    .slot-strip{display:flex;gap:10px;margin-bottom:16px;}
    .slot-box{flex:1;border:1.5px solid #d9d6f0;border-radius:8px;padding:8px 12px;text-align:center;}
    .slot-box .t{font-size:11px;font-weight:700;color:#555;}
    .slot-box .v{font-size:22px;font-weight:800;color:#6366f1;}

    .charger-line{margin-top:9px;font-size:12px;font-weight:600;color:#b45309;background:#fef3c7;border-left:3px solid #f59e0b;padding:6px 11px;border-radius:4px;}

    .spec-wrap{margin-top:12px;border-top:1px dashed #cbd5e1;padding-top:10px;}
    .spec-title{font-size:12px;font-weight:700;color:#047857;margin-bottom:6px;}
    .spec-scroll{overflow-x:auto;}
    .spec-table thead tr{background:#d1fae5;}
    .spec-table thead th{color:#065f46;}
    .spec-none{margin-top:12px;border-top:1px dashed #cbd5e1;padding-top:10px;font-size:12px;color:#b91c1c;}

    .footer{margin-top:16px;display:flex;justify-content:space-between;font-size:11px;color:#999;border-top:1px solid #e0e0e0;padding-top:10px;}
    @media print{.no-print{display:none!important;}body{padding:10px 14px;}}
  </style></head><body>
  <div class="header">
    <div><div class="brand">Litpax<span>ERP</span></div>
    <div style="font-size:12px;color:#666;margin-top:2px;">Planned Production Slip</div></div>
    <div class="meta"><strong>📅 ${planDateDisp}</strong><br>
    Orders: <strong>${seq.length}</strong> · Items: <strong>${rows.length}</strong> · Planned Qty: <strong>${totPlanned}</strong></div>
  </div>
  <div class="no-print">
    <button class="btn-print" onclick="window.print()">🖨️ Print</button>
    <button class="btn-close" onclick="window.close()">✕ Close</button>
  </div>
  ${slotStrip}
  ${blocks}
  <div class="footer"><span>Litpax Technology Pvt. Ltd.</span><span>LitpaxERP v3.0 — ${planDateDisp}</span></div>
  </body></html>`;
}
function printOrderRow(o) { currentEditOrder = o; printOrder(); }

function printAccountsOrder(orderID) {
  const o = accOrderFull[orderID];
  if (!o) { toast('Order data not found — refresh the page', 'e'); return; }
  currentEditOrder = o;
  printOrder();   // wahi Sales waala PDF/print
}
