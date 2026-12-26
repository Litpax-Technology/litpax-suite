/* ERP — Orders: new order, delete, models, items, validation, save · core.js ke globals (user, API, nav…) use karta hai · erp/app.html me isi order me load */

// ========== CUSTOMER AUTOFILL (New Order) ==========
let custCache = [];

function loadCustCache() {
  api({ action: 'getCustomers' }, r => {
    custCache = (r.success && r.data) ? r.data : [];
    accFromCustomers(r); accFillDatalist();   // Accounts mode + types (neeche ACCOUNTS)
  });
}

function onCustNameInput() {
  const val = (document.getElementById('o-cust')?.value || '').trim().toLowerCase();
  const match = val ? custCache.find(c => (c.CompanyName||'').trim().toLowerCase() === val) : null;
  accOrderPick(match);   // Account ID + contacts (ACCOUNTS)
  if (!match) return;
  const phoneEl = document.getElementById('o-phone');
  const cityEl  = document.getElementById('o-city');
  if (phoneEl && match.Phone) { phoneEl.value = match.Phone; clearErr(phoneEl); }
  if (cityEl && match.City)   { cityEl.value  = match.City;  clearErr(cityEl); }
  toast('Customer details filled in ✓');
}

// ========== ORDERS ==========
let allOrders = [], orderFilter = 'all';

function loadOrders() {
  api({ action: 'getOrders' }, r => {
    if (!r.success) { document.getElementById('ordersTable').innerHTML = `<tr><td colspan="13"><div class="empty"><div class="empty-ico">📋</div><div class="empty-txt">No orders found</div></div></td></tr>`; return; }
    let data = r.data || [];
    if (user.role === 'Sales' && user.salesName) {
      data = data.filter(o => (o['Sales Person Name']||'') === user.salesName);
    }
    allOrders = data;
    renderOrders();
  });
}

function isOrderCompleted(o) {
  const s = String(o['Final Status'] || '').toLowerCase();
  return s.includes('production complete') || s.includes('dispatched');
}

function renderOrders() {
  let data = allOrders;
  if (orderFilter === 'advance') data = allOrders.filter(o => (o['Order Status']||'').startsWith('Advance'));
  else if (orderFilter === 'pdc') data = allOrders.filter(o => (o['Order Status']||'').startsWith('PDC'));
  else if (orderFilter === 'credit') data = allOrders.filter(o => (o['Order Status']||'').startsWith('Credit'));
  else if (orderFilter === 'dispatched') data = allOrders.filter(o => (o['Order Status']||'').includes('Dispatched'));
  else if (orderFilter === 'completed') data = allOrders.filter(o => isOrderCompleted(o));
  else if (orderFilter === 'pending') data = allOrders.filter(o => !isOrderCompleted(o));

  const adv = allOrders.filter(o => (o['Order Status']||'').startsWith('Advance')).length;
  const dis = allOrders.filter(o => (o['Order Status']||'').includes('Dispatched')).length;
  const completed = allOrders.filter(o => isOrderCompleted(o)).length;
  document.getElementById('pc-all').textContent = allOrders.length;
  document.getElementById('pc-pending').textContent = allOrders.length - completed;
  document.getElementById('pc-completed').textContent = completed;
  document.getElementById('pc-adv').textContent = adv;
  document.getElementById('pc-dis').textContent = dis;

  const srch = (document.getElementById('orderSearch').value||'').toLowerCase();
  if (srch) data = data.filter(o => (o['Order ID']||'').toLowerCase().includes(srch) || (o['Customer Name']||'').toLowerCase().includes(srch) || (o['Sales Person Name']||'').toLowerCase().includes(srch));

  if (!data.length) { document.getElementById('ordersTable').innerHTML = `<tr><td colspan="13"><div class="empty"><div class="empty-ico">📋</div><div class="empty-txt">No orders found</div></div></td></tr>`; return; }

  document.getElementById('ordersTable').innerHTML = data.map(o => `
    <tr>
      <td class="td-id">${ordLink(o['Order ID'])}</td>
      <td>${fmtDisplayDate(o['Date']||'')}</td>
      <td class="td-bold">${o['Sales Person Name']||''}</td>
      <td class="td-bold">${custLink(o['Customer Name'], o['Customer Phone'], o['Customer ID'])}</td>
      <td>${o['City']||''}</td>
      <td style="text-align:right;">${fmt(o['Total Qty'])}</td>
      <td style="font-weight:600;color:var(--accent);">₹${fmt(o['Total Order Value']||0)}</td>
      <td>${o['Payment Mode']||''}</td>
      <td>${orderStatusBadge(o['Order Status'])}</td>
      <td>${payStatusBadge(o['Payment Status'])}</td>
      <td>${corridorBadge(o['Corridor']||o['Priority'])}</td>
      <td>${o['Assigned CRM']||''}</td>
      <td>${o['Final Status'] ? `<span class="badge b-processing">${o['Final Status']}</span>` : '—'}</td>
      <td style="display:flex;gap:4px;">
        <button class="btn btn-sm btn-info" onclick='viewOrder(${JSON.stringify(o)})'>View</button>
        <button class="btn btn-sm" style="background:var(--accent-dim);color:var(--accent);border-color:var(--accent-b);" onclick='openTrackModal("${o['Order ID']||''}")'>🔍 Track</button>
        <button class="btn btn-sm btn-success" onclick='openPaymentModal("${o['Order ID']||''}","${(o['Customer Name']||'').replace(/"/g,'&quot;')}")' title="Payment Entry">💰</button>
        <button class="btn btn-sm" onclick='openPayDrawer(${JSON.stringify(o)})' title="Payment Slips">💳</button>
        <button class="btn btn-sm" onclick='printOrderRow(${JSON.stringify(o)})' title="Print / PDF">🖨️</button>
        ${(user.role === 'Admin' || user.role === 'Sales') ? `<button class="btn btn-sm btn-danger" onclick='confirmDeleteOrder("${o['Order ID']||''}")' title="Delete Order">🗑️</button>` : ''}
      </td>
    </tr>`).join('');
}

function filterOrders(f, el) {
  orderFilter = f;
  document.querySelectorAll('.pipe-node').forEach(n => n.classList.remove('active'));
  if (el) el.classList.add('active');
  renderOrders();
}

function searchOrders() { renderOrders(); }

// ========== DELETE ORDER (permanent) ==========
let pendingDeleteOrderID = '';

function confirmDeleteOrder(orderID) {
  pendingDeleteOrderID = orderID;
  document.getElementById('del-order-id-display').textContent = orderID;
  document.getElementById('del-order-id-input').value = '';
  document.getElementById('del-order-btn').disabled = true;
  openModal('deleteOrderModal');
}

function onDeleteOrderIdInput() {
  const val = document.getElementById('del-order-id-input').value.trim();
  document.getElementById('del-order-btn').disabled = (val !== pendingDeleteOrderID);
}

function submitDeleteOrder() {
  const typed = document.getElementById('del-order-id-input').value.trim();
  if (typed !== pendingDeleteOrderID) { toast('Order ID does not match', 'e'); return; }
  const btn = document.getElementById('del-order-btn');
  btn.disabled = true; btn.textContent = 'Deleting...';
  api({ action: 'deleteOrder', 'Order ID': pendingDeleteOrderID }, r => {
    btn.textContent = '🗑️ Delete Permanently';
    if (r.success) {
      toast('Order deleted: ' + pendingDeleteOrderID);
      closeModal('deleteOrderModal');
      pendingDeleteOrderID = '';
      loadOrders();
    } else {
      btn.disabled = false;
      toast(r.message || 'Delete failed', 'e');
    }
  });
}

function viewOrder(o) {
  currentEditOrder = o;
  document.getElementById('detailOrderID').textContent = 'Order: ' + (o['Order ID'] || '');
  const fields = [
    ['Order ID', o['Order ID']], ['Date', fmtDisplayDate(o['Date']||'')], ['Sales Person', o['Sales Person Name']],
    ['Customer Name', custLink(o['Customer Name'], o['Customer Phone'], o['Customer ID'])], ['Customer Phone', o['Customer Phone']], ['City', o['City']],
    ['Total Qty', o['Total Qty']], ['Charger Qty', o['Charger Qty']||'—'],
    ['Total Order Value', o['Total Order Value'] ? '₹'+Number(o['Total Order Value']).toLocaleString('en-IN') : '—'],
    ['Payment Mode', o['Payment Mode']], ['Order Status', o['Order Status']],
    ['Payment Status', o['Payment Status']],
    ['Corridor', o['Corridor']||o['Priority']||'—'],
    ['Suggested Transport', o['Suggested Transport']], ['Plan Dispatch Date', fmtDisplayDate(o['Plan Dispatch Date']||'')],
    ['Transport Charges', o['Transportation Charges']],
    ['Assigned CRM', o['Assigned CRM']], ['Final Status', o['Final Status']], ['Remarks', o['Order Remarks']]
  ];
  if (o['Lead ID']) fields.push(['Lead', recA('lead', o['Lead ID'], o['Lead ID'])]);   // kis lead se bana
  document.getElementById('orderDetailBody').innerHTML = `
    <div class="detail-grid">${fields.map(([l,v]) => `<div class="detail-item"><div class="detail-lbl">${l}</div><div class="detail-val">${v||'—'}</div></div>`).join('')}</div>
    <div style="font-size:12px;font-weight:600;color:var(--accent);text-transform:uppercase;letter-spacing:0.5px;margin-bottom:10px;">Order Items</div>
    <div id="detailItems"><div class="loading"><div class="spin"></div></div></div>`;
  openModal('orderDetailModal');
  loadSlips(o['Order ID']);

  api({ action: 'getItemsByOrder', 'Order ID': o['Order ID'] }, r => {
    if (!r.success || !r.data.length) { document.getElementById('detailItems').innerHTML = '<div class="empty"><div class="empty-txt">No items found</div></div>'; return; }
    const batteryItems = r.data.filter(i => (i['Battery Type']||'') !== 'Charger');
    let html = `<table class="items-table"><thead><tr><th>Item ID</th><th>Product Model</th><th>Battery Type</th><th>Price Type</th><th>Qty</th><th>Price/Unit (Ex GST)</th><th>Total (incl. 18% GST)</th><th>CRM</th></tr></thead><tbody>
      ${batteryItems.map(i=>`<tr><td class="td-id">${i['Item ID']||''}</td><td>${i['Product Model']||''}${modelSub(i['Product Model'])}</td><td>${i['Battery Type']||''}</td><td>${i['Price Type']||'—'}</td><td>${i['Qty']||''}</td><td>₹${fmt(i['Price Unit (Excluding GST)'])}</td><td style="font-weight:600;color:var(--accent);">₹${fmt(Math.round(parseFloat(i['Total']||0)*1.18))}</td><td>${i['Assigned CRM']||''}</td></tr>`).join('')}
    </tbody></table>`;
    document.getElementById('detailItems').innerHTML = html + '<div id="detailBatteries"></div>';
    if (typeof dlOrderSection === 'function') dlOrderSection(o, batteryItems);

    api({ action: 'getChargersByOrder', 'Order ID': o['Order ID'] }, cr => {
      if (cr.success && cr.data.length) {
        let chargerHTML = `<div style="margin-top:14px;">
          <div style="font-size:11px;font-weight:600;color:var(--warning);text-transform:uppercase;letter-spacing:0.5px;margin-bottom:8px;">⚡ Charger Details</div>
          <table class="items-table">
            <thead><tr><th>Charger ID</th><th>Model</th><th>Qty</th><th>Price/Unit (₹)</th><th>Total incl. 5% GST (₹)</th><th>Date</th></tr></thead>
            <tbody>
              ${cr.data.map(c => `<tr>
                <td class="td-id">${c['Charger ID']||''}</td>
                <td>${c['Charger Model']||'—'}</td>
                <td>${c['Qty']||''}</td>
                <td>₹${fmt(c['Price/Unit']||0)}</td>
                <td>₹${fmt(c['Total']||0)}</td>
                <td>${fmtDisplayDate(c['Date']||'')}</td>
              </tr>`).join('')}
            </tbody>
          </table>
        </div>`;
        document.getElementById('detailItems').innerHTML += chargerHTML;
      }
    });
  });
}

// ========== MASTER MODELS (Common Sheet) ==========
let masterModels = [];

function loadMasterModels(cb) {
  if (masterModels.length) { if (cb) cb(); return; }
  api({ action: 'getMasterModels' }, r => {
    masterModels = (r.success && r.data) ? r.data : [];
    if (!r.success) toast('Could not load master models — only Other is available', 'w');
    if (cb) cb();
  });
}

function catToBtype(cat) {
  const c = String(cat || '').toLowerCase();
  if (c.includes('cycle'))                        return 'E-Cycle Battery';
  if (c.includes('rick') || c.includes('riksh'))  return 'E-Rikshaw Battery';
  if (c.includes('solar'))                        return 'Solar Battery';
  if (c.includes('invert'))                       return 'Inverter Battery';
  if (c.startsWith('3') || c.includes('three'))   return '3 Wheeler Battery';
  if (c.startsWith('2') || c.includes('two'))     return '2 Wheeler Battery';
  return cat ? String(cat).trim() + ' Battery' : '';
}

// Battery Type list — Master sheet ki categories se (cur = purane order ki value)
function btypeList(cur) {
  const list = [...new Set(masterModels.map(m => catToBtype(m.category)).filter(Boolean))];
  if (cur && !list.includes(cur)) list.push(cur);
  return list;
}

function modelPickerOptions() {
  const groups = {};
  masterModels.forEach(m => { const g = m.category || 'Other'; (groups[g] = groups[g] || []).push(m); });
  return '<option value="">Select model</option>' +
    Object.keys(groups).map(g => `<optgroup label="${g}">` +
      groups[g].map(m => `<option value="${m.code}">${m.code}${m.chemistry ? ' · ' + m.chemistry : ''}</option>`).join('') +
    '</optgroup>').join('') +
    '<option value="__other__">➕ Other (not in master)</option>';
}

function modelPickerHTML(prefix, id) {
  return `<select class="form-control" id="${prefix}-msel-${id}" onchange="onModelPick('${prefix}','${id}')" style="font-size:13px;">${modelPickerOptions()}</select>`;
}

function refreshModelPickers() {
  document.querySelectorAll('select[id*="-msel-"]').forEach(sel => {
    if (!sel.value) sel.innerHTML = modelPickerOptions();
  });
}

function onModelPick(prefix, id) {
  const sel     = document.getElementById(`${prefix}-msel-${id}`);
  const voltEl  = document.getElementById(`${prefix}-volt-${id}`);
  const ampEl   = document.getElementById(`${prefix}-amp-${id}`);
  const btEl    = document.getElementById(`${prefix}-btype-${id}`);
  const modelEl = document.getElementById(`${prefix}-model-${id}`);
  if (!sel || !modelEl) return;
  const val = sel.value;
  const isOther = val === '__other__';
  const m = masterModels.find(x => x.code === val);

  [voltEl, ampEl].forEach(el => {
    if (!el) return;
    el.readOnly = !isOther;
    el.style.background = isOther ? '' : 'var(--surface2)';
    if (!m) el.value = '';
  });
  modelEl.value = '';
  modelEl.dataset.source = isOther ? 'Other' : (m ? 'Master' : '');
  if (btEl) btEl.disabled = false;

  if (m) {
    voltEl.value  = m.voltage;
    ampEl.value   = m.capacity;
    modelEl.value = m.code;
    const bt = catToBtype(m.category);
    if (bt && btEl) { btEl.value = bt; btEl.disabled = true; }   // Master → lock
  }
  if (prefix === 'im') calcItemAuto(id); else calcEditItemAuto(id);
}

// ========== ORDER ITEMS LOGIC ==========
let itemRowCount = 1;

// ========== VALIDATION ==========
function markErr(el) { if (el) el.classList.add('field-error'); }
function clearErr(el) { if (el) el.classList.remove('field-error'); }
function clearErrIds(ids) { ids.forEach(id => clearErr(document.getElementById(id))); }
function isValidPhone(v) { return /^[6-9]\d{9}$/.test((v||'').trim()); }

// Order-level required fields check (Date, Sales Person, Customer Name/Phone/City, Payment Mode, Order Status, Payment Status)
function validateOrderMeta() {
  const fields = [
    ['o-date','Date'],
    ['o-sales','Sales Person'],
    ['o-cust','Customer Name'],
    ['o-phone','Customer Phone'],
    ['o-city','City'],
    ['o-paymode','Payment Mode'],
    ['o-status','Order Status'],
    ['o-paystatus','Payment Status']
  ];
  clearErrIds(fields.map(f => f[0]));
  clearErr(document.getElementById('o-plandispatch'));
  let firstBad = null;
  fields.forEach(([id, label]) => {
    const el = document.getElementById(id);
    const val = (el?.value || '').trim();
    if (!val) { markErr(el); if (!firstBad) firstBad = { el, msg: label + ' is required' }; }
  });
  const phoneEl  = document.getElementById('o-phone');
  const phoneVal = (phoneEl?.value || '').trim();
  if (phoneVal && !isValidPhone(phoneVal)) {
    markErr(phoneEl);
    if (!firstBad) firstBad = { el: phoneEl, msg: 'Enter a valid 10-digit phone number (starting with 6-9)' };
  }
  const dateVal     = document.getElementById('o-date')?.value;
  const dispatchVal = document.getElementById('o-plandispatch')?.value;
  if (dateVal && dispatchVal && dispatchVal < dateVal) {
    markErr(document.getElementById('o-plandispatch'));
    if (!firstBad) firstBad = { el: document.getElementById('o-plandispatch'), msg: 'Plan Dispatch Date cannot be before the Order Date' };
  }
  const planPayVal = document.getElementById('o-planpay')?.value;
  clearErr(document.getElementById('o-planpay'));
  if (dateVal && planPayVal && planPayVal < dateVal) {
    markErr(document.getElementById('o-planpay'));
    if (!firstBad) firstBad = { el: document.getElementById('o-planpay'), msg: 'Plan Payment Date cannot be before the Order Date' };
  }
  const transEl  = document.getElementById('o-transchg');
  clearErr(transEl);
  if (transEl && transEl.value !== '' && (parseFloat(transEl.value) < 0)) {
    markErr(transEl);
    if (!firstBad) firstBad = { el: transEl, msg: 'Transportation Charges cannot be negative' };
  }
  if (firstBad) { toast(firstBad.msg, 'e'); firstBad.el?.focus(); return false; }
  if (!accOrderCheck()) return false;   // Accounts: customer list se chuna ho
  return true;
}

// Edit Order modal validation (Customer Name/Phone/City, Payment Mode, Order/Payment Status, dispatch date, transport charges)
function validateEditOrderMeta() {
  const fields = [
    ['e-cust','Customer Name'],
    ['e-phone','Customer Phone'],
    ['e-city','City'],
    ['e-paymode','Payment Mode'],
    ['e-status','Order Status'],
    ['e-paystatus','Payment Status']
  ];
  clearErrIds(fields.map(f => f[0]));
  clearErr(document.getElementById('e-plandispatch'));
  clearErr(document.getElementById('e-transchg'));
  let firstBad = null;
  fields.forEach(([id, label]) => {
    const el = document.getElementById(id);
    const val = (el?.value || '').trim();
    if (!val) { markErr(el); if (!firstBad) firstBad = { el, msg: label + ' is required' }; }
  });
  const phoneEl  = document.getElementById('e-phone');
  const phoneVal = (phoneEl?.value || '').trim();
  if (phoneVal && !isValidPhone(phoneVal)) {
    markErr(phoneEl);
    if (!firstBad) firstBad = { el: phoneEl, msg: 'Enter a valid 10-digit phone number (starting with 6-9)' };
  }
  const origDate    = currentEditOrder ? toInputDate(currentEditOrder['Date'] || '') : '';
  const dispatchVal = document.getElementById('e-plandispatch')?.value;
  if (origDate && dispatchVal && dispatchVal < origDate) {
    markErr(document.getElementById('e-plandispatch'));
    if (!firstBad) firstBad = { el: document.getElementById('e-plandispatch'), msg: 'Plan Dispatch Date cannot be before the Order Date' };
  }
  const transEl = document.getElementById('e-transchg');
  if (transEl && transEl.value !== '' && (parseFloat(transEl.value) < 0)) {
    markErr(transEl);
    if (!firstBad) firstBad = { el: transEl, msg: 'Transportation Charges cannot be negative' };
  }
  if (firstBad) { toast(firstBad.msg, 'e'); firstBad.el?.focus(); return false; }
  return true;
}

// Item card-level validation used in saveAndAddMore() and submitOrder() last-card flow
function validateItemCard(id, prefix) {
  prefix = prefix || 'im';
  const qtyEl = document.getElementById(`${prefix}-qty-${id}`);
  const qty   = parseFloat(qtyEl?.value) || 0;
  clearErr(qtyEl);
  if (qty <= 0) { markErr(qtyEl); toast('Qty must be greater than 0', 'e'); qtyEl?.focus(); return false; }

  const ptEl = document.getElementById(`${prefix}-pricetype-${id}`);
  const pt   = ptEl?.value || '';
  if (pt === 'Per Watt') {
    const pwEl = document.getElementById(`${prefix}-perwatt-${id}`);
    clearErr(pwEl);
    if ((parseFloat(pwEl?.value)||0) <= 0) { markErr(pwEl); toast('Per Watt Price must be greater than 0', 'e'); pwEl?.focus(); return false; }
  } else {
    const priceEl = document.getElementById(`${prefix}-price-${id}`);
    clearErr(priceEl);
    if ((parseFloat(priceEl?.value)||0) <= 0) { markErr(priceEl); toast('Rate/Unit must be greater than 0', 'e'); priceEl?.focus(); return false; }
  }
  return true;
}

// Charger fields - agar checkbox ticked hai to model+qty+price sab bharna zaroori hai
function validateChargerFields() {
  const checkEl = document.getElementById('chargerCheck');
  if (!checkEl || !checkEl.checked) return true;
  const modelEl = document.getElementById('charger-model');
  const qtyEl   = document.getElementById('charger-qty');
  const priceEl = document.getElementById('charger-price');
  const model = modelEl?.value?.trim();
  const qty   = parseFloat(qtyEl?.value) || 0;
  const price = parseFloat(priceEl?.value) || 0;
  const anyFilled  = model || qty || price;
  const allFilled  = model && qty > 0 && price > 0;
  if (anyFilled && !allFilled) {
    if (!model) markErr(modelEl); else clearErr(modelEl);
    if (qty <= 0) markErr(qtyEl); else clearErr(qtyEl);
    if (price <= 0) markErr(priceEl); else clearErr(priceEl);
    toast('Fill in all charger details (Model, Qty, Price) or untick the checkbox', 'e');
    return false;
  }
  return true;
}

function markRequired(ids) {
  ids.forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    const grp = el.closest('.form-group');
    const lbl = grp ? grp.querySelector('.form-label') : null;
    if (lbl && !lbl.querySelector('.req-mark')) lbl.innerHTML += ' <span class="req-mark">*</span>';
  });
}

// ========== SAVE + ADD MORE ==========
let currentOrderID = null;
let savedItemsData = [];
let itemSaveInProgress = false;

function saveAndAddMore() {
  const btn = document.getElementById('saveAddMoreBtn');
  const cards = document.querySelectorAll('#itemsBody [id^="item-row-"]');
  if (!cards.length) { toast('No items', 'e'); return; }
  const card = cards[cards.length - 1];
  const id   = card.id.replace('item-row-', '');

  const model = document.getElementById(`im-model-${id}`)?.value?.trim();
  if (!model) { toast('Select a model (for Other, fill in Voltage + Ampere)', 'e'); return; }

  const btype = document.getElementById(`im-btype-${id}`)?.value || '';
  if (!btype) { toast('Select a Battery Type', 'e'); return; }

  const pt      = document.getElementById(`im-pricetype-${id}`)?.value || '';
  if (!pt) { toast('Select a Price Type', 'e'); return; }
  if (!validateItemCard(id, 'im')) return;
  const isDup = savedItemsData.some(it => (it['Product Model']||'').trim().toLowerCase() === model.toLowerCase() && (it['Battery Type']||'') === btype);
  if (isDup) { toast('This item (Model + Battery Type) is already in the order — increase its Qty instead', 'e'); return; }
  const perWatt = pt === 'Per Watt';
  const volt    = parseFloat(document.getElementById(`im-volt-${id}`)?.value) || 0;
  const amp     = parseFloat(document.getElementById(`im-amp-${id}`)?.value) || 0;
  const pwPrice = perWatt ? (parseFloat(document.getElementById(`im-perwatt-${id}`)?.value) || 0) : 0;
  let pricePerUnit = 0;
  if (perWatt) pricePerUnit = volt * amp * pwPrice;
  else pricePerUnit = parseFloat(document.getElementById(`im-price-${id}`)?.value) || 0;

  const itemData = {
    'Product Model': model,
    'Battery Type':  document.getElementById(`im-btype-${id}`)?.value || '',
    'Qty':           document.getElementById(`im-qty-${id}`)?.value || 0,
    'Price Unit (Excluding GST)': pricePerUnit.toFixed ? pricePerUnit.toFixed(2) : pricePerUnit,
    'Total':         document.getElementById(`im-total-${id}`)?.value || 0,
    'Assigned CRM':  document.getElementById(`im-crm-${id}`)?.value || '',
    'Remarks':       document.getElementById(`im-remarks-${id}`)?.value || '',
    'Voltage':       volt || '',
    'Ampere':        amp || '',
    'Per Watt Price': perWatt ? (document.getElementById(`im-perwatt-${id}`)?.value || '') : '',
    'Price Type':    pt,
    'Warranty':      document.getElementById(`im-warranty-${id}`)?.value || '',
    'Model Source':  document.getElementById(`im-model-${id}`)?.dataset.source || ''
  };

  if (btn) { btn.disabled = true; btn.textContent = 'Saving...'; }
  itemSaveInProgress = true;

  const doSave = (orderID) => {
    api({ action: 'addOrderItem', 'Order ID': orderID, ...itemData }, r => {
      if (r.success) {
        savedItemsData.push({ ...itemData, itemID: r.itemID });
        renderSavedItems();
        card.remove();
        itemRowCount = 0;
        addItemRow();
        if (btn) { btn.disabled = false; btn.textContent = '✓ Save + Add More Item'; }
        itemSaveInProgress = false;
        toast('Item saved!');
        
        setTimeout(() => { document.getElementById('itemsBody')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }, 100);
      } else {
        itemSaveInProgress = false;
        toast(r.message || 'Save failed', 'e');
        if (btn) { btn.disabled = false; btn.textContent = '✓ Save + Add More Item'; }
      }
    });
  };

  if (!currentOrderID) {
    if (!validateOrderMeta()) { itemSaveInProgress = false; if (btn) { btn.disabled = false; btn.textContent = '✓ Save + Add More Item'; } return; }
    const cust = document.getElementById('o-cust').value.trim();
    const todayVal = document.getElementById('o-date')?.value;
    const possibleDup = (allOrders||[]).find(o => (o['Customer Name']||'').trim().toLowerCase() === cust.toLowerCase() && toInputDate(o['Date']||'') === todayVal);
    if (possibleDup) toast(`⚠ ${cust} already has an order today (${possibleDup['Order ID']}) — check for a duplicate`, 'w');

    let totalQty = 0;
    savedItemsData.forEach(i => { totalQty += parseFloat(i['Qty']) || 0; });
    totalQty += parseFloat(document.getElementById(`im-qty-${id}`)?.value) || 0;

    const orderData = {
      action: 'addOrder',
      'Date': document.getElementById('o-date').value,
      'Sales Person Name': document.getElementById('o-sales').value,
      'Customer Name': cust, 'Lead ID': LD_ORDER_FOR || '',
      'Customer ID': document.getElementById('o-custid')?.value || '', 'Contact ID': document.getElementById('o-contact')?.value || '',
      'Customer Phone': document.getElementById('o-phone').value,
      'City': document.getElementById('o-city').value,
      'Total Qty': totalQty,
      'Payment Mode': document.getElementById('o-paymode').value,
      'Plan Payment Date': document.getElementById('o-planpay').value,
      'Order Status': document.getElementById('o-status').value,
      'Payment Status': document.getElementById('o-paystatus').value,
      'Suggested Transport': document.getElementById('o-transport').value,
      'Plan Dispatch Date': document.getElementById('o-plandispatch').value,
      'Order Remarks': document.getElementById('o-remarks').value,
      'Transportation Charges': document.getElementById('o-transchg').value,
      'Billing Address': document.getElementById('o-billing').value,
      'Shipping Address': document.getElementById('o-shipping').value,
      'Priority': document.getElementById('o-priority').value,
      'Corridor': document.getElementById('o-priority').value,
      'Assigned CRM': document.getElementById('o-crm').value,
      'Final Status': document.getElementById('o-finalstatus').value
    };

    api(orderData, r => {
      if (!r.success) {
        itemSaveInProgress = false;
        if (!r.success) { toast(r.message, 'e'); if (btn) { btn.disabled = false; btn.textContent = 'Create Order'; } return; }
        if (btn) { btn.disabled = false; btn.textContent = '✓ Save + Add More Item'; }
        return;
      }
      currentOrderID = r.orderID;
      const badge = document.getElementById('currentOrderBadge');
      if (badge) { badge.style.display = 'inline-flex'; badge.textContent = '📋 ' + currentOrderID; }
      doSave(currentOrderID);
    });
  } else {
    doSave(currentOrderID);
  }
}

function renderSavedItems() {
  const list = document.getElementById('savedItemsList');
  const table = document.getElementById('savedItemsTable');
  if (!list || !table) return;
  if (!savedItemsData.length) { list.style.display = 'none'; return; }
  list.style.display = 'block';
  table.innerHTML = savedItemsData.map((item, i) => `
    <div style="display:flex;align-items:center;justify-content:space-between;padding:8px 14px;border-bottom:1px solid var(--border);">
      <div style="display:flex;align-items:center;gap:10px;">
        <span style="font-size:11px;font-weight:700;color:var(--success);background:var(--success-dim);padding:2px 7px;border-radius:10px;">#${i+1}</span>
        <div>
          <div style="font-size:13px;font-weight:600;color:var(--text);">${item['Product Model']}</div>${modelSub(item['Product Model'])}
          <div style="font-size:11px;color:var(--text3);">${item['Battery Type']||''} | Qty: ${item['Qty']} | ₹${Number(item['Total']||0).toLocaleString('en-IN')}</div>
        </div>
      </div>
      <span style="font-size:11px;color:var(--success);">✓ Saved</span>
    </div>`).join('') + `<div style="padding:6px 14px;font-size:11px;color:var(--text3);">Total ${savedItemsData.length} item(s) saved</div>`;
}

function autoFillCRM() {
  const crmVal = document.getElementById('o-crm').value;
  document.querySelectorAll('[id^="im-crm-"]').forEach(el => { el.value = crmVal; });
}

function addItemRow() {
  itemRowCount++;
  const id     = itemRowCount;
  const crmVal = document.getElementById('o-crm').value;
  const body   = document.getElementById('itemsBody');
  const div    = document.createElement('div');
  div.id = `item-row-${id}`;
  div.style.cssText = 'background:var(--surface);border:1.5px solid var(--border);border-radius:12px;padding:14px 16px 14px 14px;position:relative;transition:border-color 0.15s;overflow:hidden;';

  const btypeOptions = btypeList()
    .map(o => `<option>${o}</option>`).join('');

  const lbl = (t, req) => `<label style="font-size:10px;font-weight:600;color:var(--text3);text-transform:uppercase;letter-spacing:0.5px;display:block;margin-bottom:5px;">${t}${req ? ' <span class="req-mark">*</span>' : ''}</label>`;

  div.innerHTML = `
    <div style="margin-bottom:10px;">
      <span style="font-size:11px;font-weight:600;color:var(--accent);">New Item</span>
    </div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:10px;">
      <div>${lbl('Product Model', true)}${modelPickerHTML('im', id)}<input type="hidden" id="im-model-${id}"></div>
      <div>${lbl('Battery Type', true)}<select class="form-control" id="im-btype-${id}" style="font-size:13px;" onchange="autoGST(${id})"><option value="">Select type</option>${btypeOptions}</select></div>
    </div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:10px;">
      <div>${lbl('Price Type', true)}
        <select class="form-control" id="im-pricetype-${id}" style="font-size:13px;" onchange="onItemPriceTypeChange(${id})">
          <option value="">Select</option>
          <option>Absolute</option>
          <option>Per Watt</option>
          <option>Last Price</option>
        </select>
      </div>
      <div>${lbl('Voltage (V)')}<input class="form-control" id="im-volt-${id}" type="number" placeholder="48" oninput="calcItemAuto(${id})" readonly style="font-size:13px;background:var(--surface2);"></div>
    </div>
    <div style="display:grid;grid-template-columns:repeat(2,1fr);gap:10px;margin-bottom:10px;">
      <div>${lbl('Ampere (Ah)')}<input class="form-control" id="im-amp-${id}" type="number" placeholder="20" oninput="calcItemAuto(${id})" readonly style="font-size:13px;background:var(--surface2);"></div>
      <div>${lbl('Qty', true)}<input class="form-control" id="im-qty-${id}" type="number" placeholder="0" oninput="calcItemAuto(${id})" style="font-size:13px;"></div>
      <div id="im-pricefield-${id}">
        ${lbl('Rate/Unit (₹)', true)}<input class="form-control" id="im-price-${id}" type="number" placeholder="0" oninput="calcItemAuto(${id})" style="font-size:13px;">
      </div>
      <div id="im-pwfield-${id}" style="display:none;">
        ${lbl('Per Watt Price (₹)', true)}<input class="form-control" id="im-perwatt-${id}" type="number" placeholder="e.g. 12" oninput="calcItemAuto(${id})" style="font-size:13px;">
      </div>
    </div>
    <div style="display:grid;grid-template-columns:repeat(2,1fr);gap:10px;">
      <div>${lbl('Total (₹)')}<input class="form-control" id="im-total-${id}" readonly placeholder="Auto" style="background:var(--success-dim);color:var(--success);font-weight:600;font-size:13px;"></div>
      <div>${lbl('Warranty')}<input class="form-control" id="im-warranty-${id}" placeholder="e.g. 1 Year" style="font-size:13px;"></div>
      <div>${lbl('Assigned CRM')}<input class="form-control" id="im-crm-${id}" value="${crmVal}" placeholder="CRM name" style="font-size:13px;"></div>
      <div>${lbl('Remarks')}<input class="form-control" id="im-remarks-${id}" placeholder="Remarks..." style="font-size:13px;"></div>
    </div>`;

  body.appendChild(div);
}
