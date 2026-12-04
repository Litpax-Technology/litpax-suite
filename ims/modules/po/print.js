/* IMS — PO print · core.js ke globals use karta hai · index.html me isi order me load */

// ── PO PRINT ──
function printPO(items, supplier, expDate, poId) {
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

  const poNumber = poId || ('PO-' + new Date().toISOString().slice(0,10).replace(/-/g,'') + '-' + Math.floor(Math.random()*900+100));
  const dateStr  = new Date().toLocaleDateString('en-IN', { day:'2-digit', month:'short', year:'numeric' });

  let itemsHTML = '';
  catOrder.forEach(cat => {
    if (!grouped[cat]) return;
    const rows = grouped[cat];
    itemsHTML += `
      <tr class="cat-row">
        <td colspan="4">${catIcons[cat]||'📦'} ${cat}</td>
      </tr>
      ${rows.map((item, i) => `
        <tr>
          <td class="sl">${i+1}</td>
          <td class="iname">${item.itemName}</td>
          <td class="center">${item.unit}</td>
          <td class="center qty">${item.qty}</td>
        </tr>
      `).join('')}
    `;
  });

  const win = window.open('', '_blank');
  win.document.write(`<!DOCTYPE html>
<html>
<head>
  <title>Purchase Order — ${poNumber}</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: 'Segoe UI', Arial, sans-serif; color: #1a1a2e; padding: 32px; font-size: 13px; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 24px; padding-bottom: 16px; border-bottom: 2px solid #0d1f3c; }
    .company-name { font-size: 22px; font-weight: 800; color: #0d1f3c; }
    .company-sub { font-size: 11px; color: #6b7280; margin-top: 3px; }
    .po-title { text-align: right; }
    .po-title h2 { font-size: 20px; font-weight: 800; color: #0d1f3c; }
    .po-number { font-size: 13px; color: #2558e8; font-weight: 600; margin-top: 4px; }
    .meta-grid { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 14px; margin-bottom: 22px; }
    .meta-box { background: #f8faff; border: 1px solid #e5e7eb; border-radius: 8px; padding: 10px 14px; }
    .meta-label { font-size: 9px; font-weight: 700; color: #6b7280; text-transform: uppercase; letter-spacing: .7px; margin-bottom: 4px; }
    .meta-value { font-size: 13px; font-weight: 600; color: #0d1f3c; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 24px; }
    thead th { background: #0d1f3c; color: #fff; padding: 10px 14px; text-align: left; font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: .6px; }
    thead th.center { text-align: center; }
    .cat-row td { background: #f0f4ff; color: #2558e8; font-weight: 700; font-size: 12px; padding: 8px 14px; border-bottom: 1px solid #e5e7eb; }
    tbody tr td { padding: 9px 14px; border-bottom: 1px solid #f0f2f5; }
    tbody tr:hover td { background: #fafbff; }
    .sl { color: #9ca3af; font-size: 11px; width: 36px; }
    .iname { font-weight: 500; }
    .center { text-align: center; }
    .qty { font-weight: 700; color: #0d1f3c; font-size: 14px; }
    .footer { display: flex; justify-content: space-between; align-items: flex-end; margin-top: 32px; padding-top: 16px; border-top: 1px solid #e5e7eb; }
    .sign-box { text-align: center; }
    .sign-line { width: 160px; border-top: 1.5px solid #374151; margin: 40px auto 6px; }
    .sign-label { font-size: 11px; color: #6b7280; font-weight: 600; }
    .footer-note { font-size: 10px; color: #9ca3af; text-align: center; margin-top: 8px; }
    @media print { body { padding: 16px; } .no-print { display: none; } }
  </style>
</head>
<body>
  <div class="no-print" style="background:#0d1f3c;color:#fff;padding:10px 20px;margin:-32px -32px 24px;display:flex;justify-content:space-between;align-items:center;">
    <span style="font-weight:700;">Purchase Order Preview</span>
    <button onclick="window.print()" style="background:#1D9E75;color:#fff;border:none;padding:8px 20px;border-radius:6px;font-weight:700;cursor:pointer;font-size:13px;">🖨 Print / Save PDF</button>
  </div>
  <div class="header">
    <div>
      <div class="company-name">Litpax Technology Pvt. Ltd.</div>
      <div class="company-sub">Lithium Battery Manufacturer</div>
    </div>
    <div class="po-title">
      <h2>PURCHASE ORDER</h2>
      <div class="po-number">${poNumber}</div>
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
  <div class="footer">
    <div class="sign-box"><div class="sign-line"></div><div class="sign-label">Prepared By</div></div>
    <div class="sign-box"><div class="sign-line"></div><div class="sign-label">Authorized By</div></div>
    <div class="sign-box"><div class="sign-line"></div><div class="sign-label">Supplier Acknowledgement</div></div>
  </div>
  <div class="footer-note">This is a computer generated Purchase Order — Litpax Technology Pvt. Ltd.</div>
</body>
</html>`);
  win.document.close();
  setTimeout(() => win.print(), 500);
}

function openAddPOItemModal(poId) {
  _reqIds.poi = newReqId();
  document.getElementById('add-poi-id').value = poId;
  document.getElementById('add-poi-cat').value = '';
  document.getElementById('add-poi-item').innerHTML = '<option value="">-- Select Category first --</option>';
  document.getElementById('add-poi-qty').value = '';
  document.getElementById('add-po-item-modal').classList.add('open');
}

function filterAddPOItems() {
  const cat = document.getElementById('add-poi-cat').value;
  const sel = document.getElementById('add-poi-item');
  sel.innerHTML = '<option value="">-- Select Item --</option>';
  if (!cat) return;
  const src = _stocks.length ? _stocks : _items;
  src.filter(s => s.cat === cat).forEach(s => {
    const o = document.createElement('option');
    o.value = s.name; o.textContent = s.name;
    sel.appendChild(o);
  });
}

async function saveAddPOItem() {
  const poId     = document.getElementById('add-poi-id').value;
  const itemName = document.getElementById('add-poi-item').value;
  const qty      = Number(document.getElementById('add-poi-qty').value);
  if (!itemName) { toast('Select an item', 'err'); return; }
  if (!qty || qty <= 0) { toast('Enter a valid qty', 'err'); return; }
  const btn = document.getElementById('add-poi-btn');
  btn.disabled = true; btn.textContent = 'Adding...';
  try {
    await api('addPOItem', { reqId: _reqIds.poi, poId, itemName, qty });
    toast('Item added ✓', 'ok');
    closeM('add-po-item-modal');
    loadPOItems(poId);
    loadIndents();
  } catch(e) { toast(e.message, 'err'); }
  finally { btn.disabled = false; btn.textContent = 'Add Item'; }
}
