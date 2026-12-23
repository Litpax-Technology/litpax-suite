/* ERP — Delivery challan · core.js ke globals (user, API, nav…) use karta hai · erp/app.html me isi order me load */

// ========== DELIVERY CHALLAN ==========
// 👇 Apni asli company details bhar do (photo wale challan se)
const CHALLAN_HEADER = {
  company: 'Litpax Technology Pvt. Ltd.',
  gstin:   '06AAECL9497K1ZR',
  address: 'Sirsa, Haryana',   // 👈 poora address
  phones:  ''                  // 👈 phone number(s)
};

let allDC = [];               // saare challan rows
let dcSentMap = {};           // Item ID -> total qty already bheji
let dcItems = [];             // production rows (item list)
let dcOrderMap = {};          // Order ID -> order row
let currentChallanItems = []; // abhi fetch kiye gaye order ke items

function loadDeliveryChallan() {
  const rec = document.getElementById('dcRecent');
  if (rec) rec.innerHTML = '<div class="loading"><div class="spin"></div></div>';
  api({ action: 'getDispatchBundle' }, r => {
    dcItems    = (r.success && r.production) ? r.production : [];
    dcOrderMap = (r.success && r.orderMap) ? r.orderMap : {};
    buildOrderDatalist();
    reloadDCTotals(renderRecentChallans);
  });
}

function buildOrderDatalist() {
  const seen = {}, opts = [];
  dcItems.forEach(p => {
    const oid = String(p['Order ID'] || '').trim();
    if (!oid || seen[oid]) return;
    const o = dcOrderMap[oid] || {};
    const st = String(o['Order Status'] || o['Status'] || '');
    // status pata ho aur "complete" na ho to skip; warna list me rakho
    if (st && !st.toLowerCase().includes('complet')) return;
    seen[oid] = true;
    opts.push(`<option value="${oid}">${(p['Customer Name'] || '')}</option>`);
  });
  const dl = document.getElementById('dc-orderlist');
  if (dl) dl.innerHTML = opts.join('');
}

function reloadDCTotals(cb) {
  api({ action: 'getDeliveryChallans' }, r => {
    allDC = (r.success && r.data) ? r.data : [];
    dcSentMap = {};
    allDC.forEach(d => {
      const iid = String(d['Item ID'] || '').trim();
      if (!iid) return;
      dcSentMap[iid] = (dcSentMap[iid] || 0) + (parseFloat(d['Qty']) || 0);
    });
    if (cb) cb();
  });
}

function fetchChallanOrder() {
  const oid = (document.getElementById('dc-orderid').value || '').trim();
  const wrap = document.getElementById('dc-items-wrap');
  const meta = document.getElementById('dc-order-meta');
  if (!oid) { toast('Enter an Order ID', 'e'); return; }
  const items = dcItems.filter(p => String(p['Order ID']).trim().toLowerCase() === oid.toLowerCase());
  if (!items.length) {
    wrap.style.display = 'none';
    meta.innerHTML = '';
    toast('No items found for this Order ID', 'e');
    return;
  }
  const orderID = items[0]['Order ID'];
  const o = dcOrderMap[String(orderID).trim()] || {};
  document.getElementById('dc-address').value = o['Shipping Address'] || o['Billing Address'] || '';
  document.getElementById('dc-note').value = '';
  document.getElementById('dc-date').value = '';

  // Charger bhi laao — alag row ki tarah dikhega
  api({ action: 'getChargersByOrder', 'Order ID': orderID }, cr => {
    const chargers = (cr.success && cr.data) ? cr.data : [];
    const chargerItems = chargers.map(c => ({
      'Item ID':       c['Charger ID'] || '',
      'Order ID':      orderID,
      'Customer Name': items[0]['Customer Name'] || '',
      'Product Model': c['Charger Model'] || 'Charger',
      'Battery Type':  'Charger',
      'Qty':           c['Qty'] || 0,
      '_isCharger':    true
    }));
    const all = items.concat(chargerItems);
    currentChallanItems = all;
    meta.innerHTML = `Customer: ${items[0]['Customer Name'] || '—'} &nbsp;·&nbsp; ${items.length} item(s)` +
      (chargerItems.length ? ` <span style="color:var(--warning);">+ ${chargerItems.length} charger</span>` : '');
    renderChallanItems(all);
    wrap.style.display = 'block';
  });
}

function renderChallanItems(items) {
  let rows = '';
  items.forEach((p, i) => {
    const iid = String(p['Item ID'] || '').trim();
    const qty = parseFloat(p['Qty']) || 0;
    const sent = dcSentMap[iid] || 0;
    const pend = qty - sent;
    const sentDisp = sent > 0 ? `<span style="color:var(--warning);font-weight:600;">${sent}</span>` : '<span style="color:var(--text3);">—</span>';
    const penDisp  = pend <= 0 ? '<span style="color:var(--success);font-weight:600;">0 ✅</span>' : `<span style="color:var(--warning);font-weight:600;">${pend}</span>`;
    const partic = p['_isCharger']
      ? (p['Product Model'] || 'Charger')
      : ((p['Product Model'] || '') + ' ' + (p['Battery Type'] || '')).trim();
    rows += `<tr>
      <td><input type="checkbox" id="dc-chk-${i}" ${pend > 0 ? 'checked' : ''} style="width:16px;height:16px;cursor:pointer;"></td>
      <td class="td-id">${iid}</td>
      <td>${p['Product Model'] || ''}${modelSub(p['Product Model'])}</td>
      <td>${p['_isCharger'] ? '⚡ Charger' : (p['Battery Type'] || '')}</td>
      <td>${qty}</td>
      <td>${sentDisp}</td>
      <td>${penDisp}</td>
      <td><input class="form-control" type="number" id="dc-qty-${i}" value="${pend > 0 ? pend : ''}" style="padding:5px 8px;font-size:12px;"></td>
      <td><input class="form-control" type="number" id="dc-amt-${i}" placeholder="0" style="padding:5px 8px;font-size:12px;"></td>
      <td><input class="form-control" id="dc-part-${i}" value="${partic.replace(/"/g,'&quot;')}" style="padding:5px 8px;font-size:12px;"></td>
    </tr>`;
  });
  document.getElementById('dc-item-rows').innerHTML = rows;
}

function submitChallan() {
  const lines = [];
  currentChallanItems.forEach((p, i) => {
    const chk = document.getElementById('dc-chk-' + i);
    if (!chk || !chk.checked) return;
    const q = parseFloat(document.getElementById('dc-qty-' + i).value) || 0;
    if (q <= 0) return;
    lines.push({
      itemId: String(p['Item ID'] || '').trim(),
      qty: q,
      amount: parseFloat(document.getElementById('dc-amt-' + i).value) || 0,
      particulars: document.getElementById('dc-part-' + i).value.trim(),
      _total: parseFloat(p['Qty']) || 0,
      _sent: dcSentMap[String(p['Item ID'] || '').trim()] || 0
    });
  });
  if (!lines.length) { toast('Select at least one item and enter a qty', 'e'); return; }

  const address = document.getElementById('dc-address').value.trim();
  if (!address) { toast('Enter the Name & Address', 'e'); return; }

  const over = lines.filter(l => l.qty > (l._total - l._sent));
  if (over.length) {
    if (!confirm(`⚠ ${over.length} item(s) have a challan qty above pending. Create anyway?`)) return;
  }

  const oid = String(currentChallanItems[0]['Order ID']).trim();
  const cust = currentChallanItems[0]['Customer Name'] || '';
  const note = document.getElementById('dc-note').value.trim();
  const billNo = document.getElementById('dc-billno').value.trim();
  const dateVal = document.getElementById('dc-date').value; // yyyy-mm-dd or ''

  const btn = document.getElementById('dc-save-btn');
  if (btn) { btn.disabled = true; btn.textContent = 'Saving...'; }
  const win = window.open('', '_blank', 'width=820,height=700');
  if (win) win.document.write('<p style="font-family:Arial;padding:24px;color:#555;">Creating challan...</p>');

  api({
    action: 'addDeliveryChallan',
    'Order ID': oid,
    'Customer Name': cust,
    'Address': address,
    'Note': note,
    'Bill No': billNo,
    'Date': dateVal,
    'Items': JSON.stringify(lines.map(l => ({ itemId: l.itemId, qty: l.qty, amount: l.amount, particulars: l.particulars }))),
    'Created By': (typeof user !== 'undefined' && user.name) ? user.name : ''
  }, r => {
    if (btn) { btn.disabled = false; btn.textContent = '💾 Save & Print Challan'; }
    if (r && r.success) {
      toast(`Challan saved — DC #${r.dcNo} (${r.lines} item)`);
      const ch = {
        dcNo: r.dcNo,
        date: fmtDisplayDate(dateVal || new Date().toISOString().split('T')[0]),
        orderId: oid, customer: cust, address: address, note: note, billNo: billNo,
        items: lines.map(l => ({ itemId: l.itemId, particulars: l.particulars, qty: l.qty, amount: l.amount }))
      };
      const html = buildChallanPrint(ch);
      if (win) { win.document.open(); win.document.write(html); win.document.close(); }
      document.getElementById('dc-items-wrap').style.display = 'none';
      document.getElementById('dc-orderid').value = '';
      document.getElementById('dc-billno').value = '';
      document.getElementById('dc-order-meta').innerHTML = '';
      reloadDCTotals(renderRecentChallans);
    } else {
      if (win) win.close();
      toast((r && r.message) || 'Save failed', 'e');
    }
  });
}

function groupDC() {
  const g = {};
  allDC.forEach(d => {
    const no = String(d['DC No']);
if (!g[no]) g[no] = { dcNo: d['DC No'], date: d['Date'], orderId: d['Order ID'], customer: d['Customer Name'], address: d['Address'], note: d['Note'], billNo: d['Bill No'], items: [] };
    g[no].items.push({ itemId: d['Item ID'], particulars: d['Particulars'], qty: d['Qty'], amount: d['Amount'] });
  });
  return g;
}

function renderRecentChallans() {
  const el = document.getElementById('dcRecent');
  setText('dc-count', Object.keys(groupDC()).length);
  if (!el) return;
  const g = groupDC();
  const nos = Object.keys(g).sort((a, b) => Number(b) - Number(a)).slice(0, 30);
  if (!nos.length) { el.innerHTML = '<div style="text-align:center;padding:14px;color:var(--text3);font-size:13px;">No challans yet</div>'; return; }
  el.innerHTML = nos.map(no => {
    const c = g[no];
    const totQty = c.items.reduce((s, x) => s + (parseFloat(x.qty) || 0), 0);
    const totAmt = c.items.reduce((s, x) => s + (parseFloat(x.amount) || 0), 0);
    return `<div style="display:flex;align-items:center;justify-content:space-between;padding:9px 12px;border:1px solid var(--border);border-radius:8px;margin-bottom:6px;background:var(--surface);">
      <div>
        <div style="font-size:13px;font-weight:600;color:var(--text);">📄 DC #${c.dcNo} <span style="font-size:11px;color:var(--text3);font-weight:400;margin-left:6px;">${c.orderId || ''} · ${c.items.length} item</span></div>
        <div style="font-size:11px;color:var(--text3);">${fmtDisplayDate(c.date || '')} · ${c.customer || ''} · Qty: ${totQty}${totAmt ? ' · ₹' + fmt(totAmt) : ''}${c.note ? ' · ' + c.note : ''}</div>
      </div>
      <button class="btn btn-sm btn-info" onclick="reprintChallan('${no}')">🖨️ Reprint</button>
    </div>`;
  }).join('');
}

function reprintChallan(no) {
  const c = groupDC()[String(no)];
  if (!c) { toast('Challan not found', 'e'); return; }
  const win = window.open('', '_blank', 'width=820,height=700');
  if (!win) { toast('Popup blocked — please allow it', 'e'); return; }
  win.document.write(buildChallanPrint(c));
  win.document.close();
}

function buildChallanPrint(ch) {
  const esc = v => String(v == null ? '' : v).replace(/[<>&]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' }[c]));
  const dateDisp = fmtDisplayDate(ch.date || '') || new Date().toLocaleDateString('en-IN');
  const H = CHALLAN_HEADER;
  let totQty = 0, totAmt = 0, body = '';
  ch.items.forEach((it, idx) => {
    const q = parseFloat(it.qty) || 0, a = parseFloat(it.amount) || 0;
    totQty += q; totAmt += a;
    body += `<tr><td>${idx + 1}</td><td>${esc(it.particulars) || esc(it.itemId) || '—'}</td><td class="r">${q}</td><td class="r">${a ? '₹' + fmt(a) : '—'}</td></tr>`;
  });
  return `<!DOCTYPE html><html><head><meta charset="UTF-8">
<title>Delivery Challan #${esc(ch.dcNo)}</title>
<style>
  *{margin:0;padding:0;box-sizing:border-box;}
  body{font-family:Arial,Helvetica,sans-serif;padding:22px 26px;color:#1a1a1a;font-size:13px;}
  .no-print{margin-bottom:14px;}
  .no-print button{padding:9px 20px;border-radius:6px;font-size:12px;font-weight:600;cursor:pointer;margin-right:8px;border:none;}
  .b-print{background:#b91c5c;color:#fff;}
  .b-close{background:#f0f0f0;color:#333;border:1px solid #ccc !important;}
  .box{border:2px solid #b91c5c;border-radius:6px;padding:16px 18px;}
  .head{text-align:center;border-bottom:2px solid #b91c5c;padding-bottom:10px;margin-bottom:12px;}
  .company{font-size:22px;font-weight:800;color:#b91c5c;letter-spacing:0.5px;}
  .cinfo{font-size:12px;color:#444;margin-top:4px;line-height:1.6;}
  .title{text-align:center;font-size:14px;font-weight:700;letter-spacing:2px;margin:6px 0 12px;color:#333;text-transform:uppercase;}
  .meta{display:flex;justify-content:space-between;font-size:13px;margin-bottom:12px;}
  .meta b{color:#b91c5c;}
  .addr{border:1px solid #ddd;border-radius:5px;padding:10px 12px;margin-bottom:14px;font-size:13px;white-space:pre-wrap;min-height:52px;}
  .addr .lbl{font-size:10px;color:#888;text-transform:uppercase;font-weight:600;display:block;margin-bottom:4px;}
  table{width:100%;border-collapse:collapse;font-size:13px;margin-bottom:4px;}
  th,td{border:1px solid #ccc;padding:8px 10px;}
  thead tr{background:#fce7f0;}
  th{text-align:left;font-size:12px;color:#333;}
  .r{text-align:right;}
  .warn{margin:14px 0;font-size:13px;font-weight:700;color:#b91c5c;text-align:center;letter-spacing:0.5px;}
  .sign{display:flex;justify-content:space-between;margin-top:48px;font-size:12px;color:#555;}
  .sign div{border-top:1px solid #999;padding-top:5px;width:190px;text-align:center;}
  @media print{.no-print{display:none!important;}body{padding:12px 16px;}}
</style></head><body>
<div class="no-print">
  <button class="b-print" onclick="window.print()">🖨️ Print / Save as PDF</button>
  <button class="b-close" onclick="window.close()">✕ Close</button>
</div>
<div class="box">
  <div class="head">
    <div class="company">${esc(H.company)}</div>
    <div class="cinfo">${H.gstin ? 'GSTIN: ' + esc(H.gstin) : ''}${H.address ? ' &nbsp;|&nbsp; ' + esc(H.address) : ''}${H.phones ? '<br>' + esc(H.phones) : ''}</div>
  </div>
  <div class="title">Delivery Challan</div>
  <div class="meta">
    <div>Challan No: <b>${esc(ch.dcNo)}</b></div>
    <div>Order ID: <b>${esc(ch.orderId)}</b></div>
    ${ch.billNo ? `<div>Bill No: <b>${esc(ch.billNo)}</b></div>` : ''}
    <div>Date: <b>${esc(dateDisp)}</b></div>
  </div>
  <div class="addr"><span class="lbl">Name &amp; Address</span>${esc(ch.address)}</div>
  <table>
    <thead><tr><th style="width:44px;">#</th><th>Particulars</th><th class="r" style="width:90px;">Qty</th><th class="r" style="width:130px;">Amount (₹)</th></tr></thead>
    <tbody>
      ${body}
      <tr><td></td><td class="r" style="font-weight:700;">Total</td><td class="r" style="font-weight:700;">${totQty}</td><td class="r" style="font-weight:700;">${totAmt ? '₹' + fmt(totAmt) : '—'}</td></tr>
    </tbody>
  </table>
  ${ch.note ? `<div style="font-size:12px;color:#666;margin-bottom:4px;">Note: ${esc(ch.note)}</div>` : ''}
  <div class="warn">Only for Warranty — not for Sale</div>
  <div class="sign">
    <div>Customer Signature</div>
    <div>For ${esc(H.company)}<br>Manager / Prop.</div>
  </div>
</div>
</body></html>`;
}

function toggleDispatchFMS() {
  const chk    = document.getElementById('dsp-fms-chk');
  const dateEl = document.getElementById('dsp-date');
  if (!chk || !dateEl) return;
  if (chk.checked) {
    if (!dateEl.value) dateEl.value = new Date().toISOString().split('T')[0];
  } else {
    dateEl.value = '';
  }
}

function openDispatchModal(p) {
  const oid  = p['Order ID']||'';
  const iid  = p['Item ID']||'';
  const qty      = parseFloat(p['Qty'])||0;
  const produced = parseFloat(p['Produced Qty'])||0;
  const billed   = dspBilled[iid]||0;
  const disp     = dspTotals[iid]||0;
  const pay      = dspPayMap[oid]||{};
  currentDispatchData = { p, oid, iid, qty, produced, billed, disp, balance: pay.balance||0 };

  document.getElementById('dsp-orderid-display').textContent = oid;
  document.getElementById('dsp-itemid-display').textContent  = iid;
  document.getElementById('dsp-product-display').textContent = p['Product Model']||'';
  document.getElementById('dsp-m-total').textContent      = qty;
  document.getElementById('dsp-m-produced').textContent   = produced;
  document.getElementById('dsp-m-billed').textContent     = billed;
  document.getElementById('dsp-m-dispatched').textContent = disp;

  const warnEl = document.getElementById('dsp-pay-warning');
  if ((pay.balance||0) > 0) {
    warnEl.style.display = 'block';
    warnEl.textContent = '⚠ Payment pending: ₹' + fmt(pay.balance) + ' balance on this order';
  } else warnEl.style.display = 'none';

  document.getElementById('dsp-qty').value      = (qty - disp) > 0 ? (qty - disp) : '';
  document.getElementById('dsp-date').value     = '';
  document.getElementById('dsp-fms-chk').checked = false;
  document.getElementById('dsp-transport').value= dspOrderMap[oid]?.['Suggested Transport'] || '';
  document.getElementById('dsp-vehicle').value  = '';
  document.getElementById('dsp-lr').value       = '';
  document.getElementById('dsp-driver').value   = '';
  document.getElementById('dsp-remarks').value  = '';
  openModal('dispatchModal');
  dscReset();
  loadDispatchHistory(oid, iid);
}

function loadDispatchHistory(orderID, itemID) {
  const el = document.getElementById('dsp-history');
  el.innerHTML = '<div class="loading"><div class="spin"></div></div>';
  api({ action: 'getAllDispatches' }, r => {
    const list = (r.data||[]).filter(d => d['Order ID'] === orderID && d['Item ID'] === itemID);
    if (!list.length) { el.innerHTML = '<div style="text-align:center;padding:8px;color:var(--text3);font-size:12px;">No dispatch entries yet</div>'; return; }
    el.innerHTML = '<div style="font-size:11px;font-weight:600;color:var(--text3);text-transform:uppercase;letter-spacing:0.5px;margin-bottom:6px;">Previous Dispatches</div>' +
      list.map(d => `
        <div style="display:flex;align-items:center;justify-content:space-between;padding:8px 12px;border:1px solid var(--border);border-radius:8px;margin-bottom:5px;background:var(--surface);">
          <div>
            <div style="font-size:12px;font-weight:600;color:var(--text);">Qty: ${d['Dispatch Qty']||0} &nbsp;|&nbsp; ${d['Transport Name']||'—'} ${d['LR No']?'· LR: '+d['LR No']:''}</div>
            <div style="font-size:11px;color:var(--text3);">${fmtDisplayDate(d['Dispatch Date']||'')} ${d['Vehicle No']?'· '+d['Vehicle No']:''} ${d['Remarks']?'· '+d['Remarks']:''}</div>
          </div>
          <span style="font-size:10px;font-family:'JetBrains Mono',monospace;color:var(--text3);">${d['Dispatch ID']||''}</span>
        </div>`).join('');
  });
}
