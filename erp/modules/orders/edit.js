/* ERP — Edit order (+ charger section) · core.js ke globals (user, API, nav…) use karta hai · erp/app.html me isi order me load */

// ========== EDIT ORDER ==========
let currentEditOrder = null;
let editItemRowCount = 0;

function addEditItemRow(model='', btype='', qty='', price='', total='', crm='', remarks='', isExisting=false, itemID='', volt='', amp='', priceType='', warranty='', perwatt='') {
  editItemRowCount++;
  const id     = 'e' + editItemRowCount;
  const crmVal = crm || document.getElementById('e-crm').value || '';

  const btypeOptions = ['2 Wheeler Battery','3 Wheeler Battery','Inverter Battery','Solar Battery','E-Rikshaw Battery','E-Cycle Battery']
    .map(o => `<option ${btype===o?'selected':''}>${o}</option>`).join('');

  const lbl = (t, req) => `<label style="font-size:10px;font-weight:600;color:var(--text3);text-transform:uppercase;letter-spacing:0.5px;display:block;margin-bottom:5px;">${t}${req ? ' <span class="req-mark">*</span>' : ''}</label>`;

  const div = document.createElement('div');
  div.id = `edit-item-row-${id}`;
  div.dataset.existing = isExisting ? 'true' : 'false';
  div.dataset.itemid   = itemID;
  div.style.cssText = 'background:var(--surface);border:1.5px solid var(--border);border-radius:12px;padding:14px 16px;margin-bottom:10px;position:relative;';

  div.innerHTML = `
    <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;">
      <span style="font-size:11px;font-weight:600;color:${isExisting?'var(--success)':'var(--accent)'};">${isExisting?'✏️ Existing Item':'New Item'}</span>
      <button class="btn btn-sm btn-danger" onclick="removeEditItemRow('${id}')">✕ Remove</button>
    </div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:10px;">
      <div>${lbl('Product Model')}${isExisting
        ? `<input class="form-control" id="eim-model-${id}" value="${model}" readonly style="background:var(--accent-dim);color:var(--accent);font-weight:600;font-size:13px;">`
        : `${modelPickerHTML('eim', id)}<input type="hidden" id="eim-model-${id}">`}</div>
      <div>${lbl('Battery Type', true)}<select class="form-control" id="eim-btype-${id}" style="font-size:13px;"><option value="">Select type</option>${btypeOptions}</select></div>
    </div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:10px;">
      <div>${lbl('Price Type', true)}
        <select class="form-control" id="eim-pricetype-${id}" style="font-size:13px;" onchange="onEditItemPriceTypeChange('${id}')">
          <option value="">Select</option>
          <option ${priceType==='Absolute'?'selected':''}>Absolute</option>
          <option ${priceType==='Per Watt'?'selected':''}>Per Watt</option>
          <option ${priceType==='Last Price'?'selected':''}>Last Price</option>
        </select>
      </div>
      <div>${lbl('Voltage (V)')}<input class="form-control" id="eim-volt-${id}" type="number" value="${volt}" placeholder="48" oninput="calcEditItemAuto('${id}')" style="font-size:13px;"></div>
    </div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:10px;">
      <div>${lbl('Ampere (Ah)')}<input class="form-control" id="eim-amp-${id}" type="number" value="${amp}" placeholder="20" oninput="calcEditItemAuto('${id}')" style="font-size:13px;"></div>
      <div>${lbl('Qty', true)}<input class="form-control" id="eim-qty-${id}" type="number" value="${qty}" placeholder="0" oninput="calcEditItemAuto('${id}')" style="font-size:13px;"></div>
      <div id="eim-pricefield-${id}">
        ${lbl('Rate/Unit (₹)', true)}<input class="form-control" id="eim-price-${id}" type="number" value="${price}" placeholder="0" oninput="calcEditItemAuto('${id}')" style="font-size:13px;">
      </div>
      <div id="eim-pwfield-${id}" style="display:none;">
        ${lbl('Per Watt Price (₹)', true)}<input class="form-control" id="eim-perwatt-${id}" type="number" value="${perwatt}" placeholder="e.g. 12" oninput="calcEditItemAuto('${id}')" style="font-size:13px;">
      </div>
    </div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
      <div>${lbl('Total (₹)')}<input class="form-control" id="eim-total-${id}" readonly value="${total}" placeholder="Auto" style="background:var(--success-dim);color:var(--success);font-weight:600;font-size:13px;"></div>
      <div>${lbl('Warranty')}<input class="form-control" id="eim-warranty-${id}" value="${warranty}" placeholder="e.g. 1 Year" style="font-size:13px;"></div>
      <div>${lbl('Assigned CRM')}<input class="form-control" id="eim-crm-${id}" value="${crmVal}" placeholder="CRM name" style="font-size:13px;"></div>
      <div>${lbl('Remarks')}<input class="form-control" id="eim-remarks-${id}" value="${remarks}" placeholder="Remarks..." style="font-size:13px;"></div>
    </div>`;

  document.getElementById('editItemsBody').appendChild(div);

  // Master model = lock | purana model (48V 20Ah) = pehle jaisa | naya row = picker se
  const eModelEl = document.getElementById(`eim-model-${id}`);
  const eVoltEl  = document.getElementById(`eim-volt-${id}`);
  const eAmpEl   = document.getElementById(`eim-amp-${id}`);
  const inMaster = isExisting && masterModels.some(x => x.code.toLowerCase() === String(model).trim().toLowerCase());
  eModelEl.dataset.source = isExisting ? (inMaster ? 'Master' : 'Legacy') : '';
  if (!isExisting || inMaster) [eVoltEl, eAmpEl].forEach(el => { el.readOnly = true; el.style.background = 'var(--surface2)'; });

  // Agar priceType set hai to show/hide fields
  if (priceType === 'Per Watt') {
    document.getElementById(`eim-pwfield-${id}`).style.display = 'block';
    document.getElementById(`eim-pricefield-${id}`).style.display = 'none';
  }
  calcEditItemAuto(id);
}

function removeEditItemRow(id) {
  const row = document.getElementById(`edit-item-row-${id}`);
  if (!row) return;
  const itemID  = row.dataset.itemid;
  const isExist = row.dataset.existing === 'true';
  const orderID = document.getElementById('e-orderid')?.value || '';

  // Naya (abhi tak save nahi hua) item — sirf screen se hatao
  if (!isExist || !itemID) { row.remove(); return; }

  // Existing item — backend se bhi delete karo
  if (!confirm('Remove this item from the order? (It will also be removed from Production/Accounts)')) return;
  row.remove();
  api({ action: 'deleteOrderItem', 'Item ID': itemID, 'Order ID': orderID }, r => {
    if (r.success) toast('Item removed');
    else toast(r.message || 'Delete failed', 'e');
  });
}

function onEditItemPriceTypeChange(id) {
  const pt = document.getElementById(`eim-pricetype-${id}`)?.value || '';
  const pwField = document.getElementById(`eim-pwfield-${id}`);
  const prField = document.getElementById(`eim-pricefield-${id}`);
  if (pt === 'Per Watt') {
    if (pwField) pwField.style.display = 'block';
    if (prField) prField.style.display = 'none';
  } else {
    if (pwField) pwField.style.display = 'none';
    if (prField) prField.style.display = 'block';
  }
  calcEditItemAuto(id);
}

function calcEditItemAuto(id) {
  const pt   = document.getElementById(`eim-pricetype-${id}`)?.value || '';
  const volt = parseFloat(document.getElementById(`eim-volt-${id}`)?.value) || 0;
  const amp  = parseFloat(document.getElementById(`eim-amp-${id}`)?.value) || 0;
  const qty  = parseFloat(document.getElementById(`eim-qty-${id}`)?.value) || 0;

  const modelEl = document.getElementById(`eim-model-${id}`);
  if (modelEl) {
    const src = modelEl.dataset.source;
    if (src === 'Other') modelEl.value = (volt && amp) ? `${volt}V-${amp}AH` : '';
    else if (src === 'Legacy' && volt && amp) modelEl.value = `${volt}V ${amp}Ah`;   // purane items pehle jaisa
  }

  let total = 0;
  if (pt === 'Per Watt') {
    const pw = parseFloat(document.getElementById(`eim-perwatt-${id}`)?.value) || 0;
    total = volt * amp * qty * pw;
  } else {
    const rate = parseFloat(document.getElementById(`eim-price-${id}`)?.value) || 0;
    total = qty * rate;
  }
  const totalEl = document.getElementById(`eim-total-${id}`);
  if (totalEl) totalEl.value = total ? total.toFixed(2) : '';
}

// ========== EDIT ORDER — CHARGER SECTION (dynamically injected) ==========
function ensureEditChargerSection() {
  if (document.getElementById('edit-charger-section')) return;
  const itemsBody = document.getElementById('editItemsBody');
  if (!itemsBody) return;
  const html = `
    <div id="edit-charger-section" style="margin-top:16px;">
      <div style="font-size:11px;font-weight:650;color:var(--text2);text-transform:uppercase;letter-spacing:0.5px;margin-bottom:8px;">⚡ Charger</div>
      <div id="edit-existing-chargers" style="margin-bottom:10px;"></div>
      <div style="background:var(--surface);border:1.5px solid var(--border);border-radius:12px;padding:14px 16px;">
        <div style="font-size:11px;font-weight:600;color:var(--accent);margin-bottom:10px;">+ Add New Charger</div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:10px;">
          <div><label class="form-label">Charger Model</label><input class="form-control" id="ec-model" placeholder="e.g. 48V 5A Charger" style="font-size:13px;margin-top:5px;"></div>
          <div><label class="form-label">Qty</label><input class="form-control" id="ec-qty" type="number" placeholder="0" oninput="calcEditCharger()" style="font-size:13px;margin-top:5px;"></div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
          <div><label class="form-label">Price/Unit (₹)</label><input class="form-control" id="ec-price" type="number" placeholder="0" oninput="calcEditCharger()" style="font-size:13px;margin-top:5px;"></div>
          <div><label class="form-label">Total incl. 5% GST (₹)</label><input class="form-control" id="ec-total" readonly placeholder="Auto" style="background:var(--success-dim);color:var(--success);font-weight:600;font-size:13px;margin-top:5px;"></div>
        </div>
        <button class="btn btn-sm btn-primary" id="ec-save-btn" style="margin-top:10px;" onclick="saveEditCharger()">+ Add Charger to Order</button>
      </div>
    </div>`;
  itemsBody.insertAdjacentHTML('afterend', html);
}

function calcEditCharger() {
  const qty   = parseFloat(document.getElementById('ec-qty')?.value) || 0;
  const price = parseFloat(document.getElementById('ec-price')?.value) || 0;
  const total = qty * price * 1.05;
  const el = document.getElementById('ec-total');
  if (el) el.value = total ? total.toFixed(2) : '';
}

function renderEditChargers(chargers) {
  const el = document.getElementById('edit-existing-chargers');
  if (!el) return;
  if (!chargers.length) { el.innerHTML = '<div style="font-size:12px;color:var(--text3);padding:4px 0 2px;">No chargers in this order yet</div>'; return; }
  el.innerHTML = chargers.map(c => {
    const cid = c['Charger ID'] || '';
    return `
    <div id="echg-row-${cid}" style="border:1px solid var(--border);border-radius:8px;margin-bottom:6px;background:var(--surface2);padding:8px 12px;">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
        <div>
          <span style="font-size:12px;font-weight:600;color:var(--text);">${c['Charger Model']||'—'}</span>
          <span style="font-size:11px;color:var(--text3);margin-left:8px;">Qty: ${c['Qty']||0} · ₹${fmt(c['Price/Unit']||0)}/unit · Total ₹${fmt(c['Total']||0)}</span>
        </div>
        <div style="display:flex;gap:6px;flex-shrink:0;">
          <button class="btn btn-sm btn-warning" onclick="toggleChargerEdit('${cid}')">✏️</button>
          <button class="btn btn-sm btn-danger" onclick="deleteEditCharger('${cid}')">🗑️</button>
        </div>
      </div>
      <div id="echg-edit-${cid}" style="display:none;margin-top:10px;padding-top:10px;border-top:1px dashed var(--border);">
        <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;">
          <div><label style="font-size:10px;color:var(--text3);">Model</label><input class="form-control" id="echg-model-${cid}" value="${(c['Charger Model']||'').replace(/"/g,'&quot;')}" style="font-size:12px;margin-top:3px;"></div>
          <div><label style="font-size:10px;color:var(--text3);">Qty</label><input class="form-control" id="echg-qty-${cid}" type="number" value="${c['Qty']||0}" oninput="calcEditChargerRow('${cid}')" style="font-size:12px;margin-top:3px;"></div>
          <div><label style="font-size:10px;color:var(--text3);">Price/Unit (₹)</label><input class="form-control" id="echg-price-${cid}" type="number" value="${c['Price/Unit']||0}" oninput="calcEditChargerRow('${cid}')" style="font-size:12px;margin-top:3px;"></div>
        </div>
        <div style="display:flex;align-items:center;justify-content:space-between;margin-top:8px;">
          <span style="font-size:11px;color:var(--text3);">Total incl. 5% GST: <b id="echg-total-${cid}" style="color:var(--success);">₹${fmt(c['Total']||0)}</b></span>
          <button class="btn btn-sm btn-primary" onclick="saveEditChargerRow('${cid}')">💾 Save</button>
        </div>
      </div>
    </div>`;
  }).join('');
}

function toggleChargerEdit(cid) {
  const el = document.getElementById(`echg-edit-${cid}`);
  if (el) el.style.display = el.style.display === 'none' ? 'block' : 'none';
}

function calcEditChargerRow(cid) {
  const qty   = parseFloat(document.getElementById(`echg-qty-${cid}`)?.value) || 0;
  const price = parseFloat(document.getElementById(`echg-price-${cid}`)?.value) || 0;
  const total = qty * price * 1.05;
  const el = document.getElementById(`echg-total-${cid}`);
  if (el) el.textContent = '₹' + fmt(total.toFixed(2));
}

function saveEditChargerRow(cid) {
  const orderID = document.getElementById('e-orderid').value;
  const model = document.getElementById(`echg-model-${cid}`)?.value?.trim();
  const qty   = parseFloat(document.getElementById(`echg-qty-${cid}`)?.value) || 0;
  const price = parseFloat(document.getElementById(`echg-price-${cid}`)?.value) || 0;
  if (!model) { toast('Enter the Charger Model', 'e'); return; }
  if (qty <= 0) { toast('Qty must be greater than 0', 'e'); return; }
  if (price <= 0) { toast('Price must be greater than 0', 'e'); return; }
  const total = parseFloat((qty * price * 1.05).toFixed(2));
  api({ action: 'updateChargerItem', 'Charger ID': cid, 'Order ID': orderID, 'Charger Model': model, 'Qty': qty, 'Price/Unit': price, 'Total': total }, r => {
    if (r.success) { toast('Charger updated!'); loadEditChargers(orderID); }
    else toast(r.message || 'Update failed', 'e');
  });
}

function deleteEditCharger(cid) {
  const orderID = document.getElementById('e-orderid').value;
  if (!confirm('Delete this charger?')) return;
  api({ action: 'deleteChargerItem', 'Charger ID': cid, 'Order ID': orderID }, r => {
    if (r.success) { toast('Charger deleted'); loadEditChargers(orderID); }
    else toast(r.message || 'Delete failed', 'e');
  });
}

function loadEditChargers(orderID) {
  api({ action: 'getChargersByOrder', 'Order ID': orderID }, r => {
    renderEditChargers(r.success ? (r.data || []) : []);
  });
}

function saveEditCharger() {
  const orderID = document.getElementById('e-orderid').value;
  if (!orderID) return;
  const modelEl = document.getElementById('ec-model');
  const qtyEl   = document.getElementById('ec-qty');
  const priceEl = document.getElementById('ec-price');
  const model = modelEl?.value?.trim();
  clearErr(modelEl); clearErr(qtyEl); clearErr(priceEl);
  if (!model) { markErr(modelEl); toast('Enter the Charger Model', 'e'); return; }
  const qty = parseFloat(qtyEl?.value) || 0;
  if (qty <= 0) { markErr(qtyEl); toast('Charger Qty must be greater than 0', 'e'); return; }
  const price = parseFloat(priceEl?.value) || 0;
  if (price <= 0) { markErr(priceEl); toast('Charger Price must be greater than 0', 'e'); return; }
  const total = parseFloat((qty * price * 1.05).toFixed(2));
  const btn = document.getElementById('ec-save-btn');
  if (btn) { btn.disabled = true; btn.textContent = 'Saving...'; }
  api({ action: 'addChargerItem', 'Order ID': orderID, 'Charger Model': model, 'Qty': qty, 'Price/Unit': price, 'Total': total }, r => {
    if (btn) { btn.disabled = false; btn.textContent = '+ Add Charger to Order'; }
    if (r.success) {
      toast('Charger added to the order!');
      modelEl.value = ''; qtyEl.value = ''; priceEl.value = '';
      document.getElementById('ec-total').value = '';
      loadEditChargers(orderID);
    } else {
      toast(r.message || 'Could not add the charger', 'e');
    }
  });
}

function openEditOrder() {
  if (!currentEditOrder) return;
  const o = currentEditOrder;
  ['e-cust','e-phone','e-city','e-paymode','e-status','e-paystatus','e-plandispatch','e-transchg'].forEach(id => clearErr(document.getElementById(id)));
  document.getElementById('e-orderid').value = o['Order ID'] || '';
  document.getElementById('e-cust').value = o['Customer Name'] || '';
  document.getElementById('e-phone').value = o['Customer Phone'] || '';
  document.getElementById('e-city').value = o['City'] || '';
  document.getElementById('e-priority').value = o['Priority'] || '';
  document.getElementById('e-paymode').value = o['Payment Mode'] || '';
  document.getElementById('e-status').value = o['Order Status'] || '';
  document.getElementById('e-paystatus').value = o['Payment Status'] || '';
  document.getElementById('e-transport').value = o['Suggested Transport'] || '';
  document.getElementById('e-plandispatch').value = toInputDate(o['Plan Dispatch Date'] || '');
  document.getElementById('e-transchg').value = o['Transportation Charges'] || '';
  document.getElementById('e-crm').value = o['Assigned CRM'] || '';
  document.getElementById('e-finalstatus').value = o['Final Status'] || '';
  document.getElementById('e-remarks').value = o['Order Remarks'] || '';
  document.getElementById('e-billing').value = o['Billing Address'] || '';
  document.getElementById('e-shipping').value = o['Shipping Address'] || '';
  closeModal('orderDetailModal');
  openModal('editOrderModal');
  ensureEditChargerSection();
  ['ec-model','ec-qty','ec-price','ec-total'].forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; });
  ['ec-model','ec-qty','ec-price'].forEach(id => clearErr(document.getElementById(id)));
  loadEditChargers(o['Order ID']);
  editItemRowCount = 0;
  document.getElementById('editItemsBody').innerHTML = '';
  loadMasterModels(() => api({ action: 'getItemsByOrder', 'Order ID': o['Order ID'] }, r => {
    if (r.success && r.data.length) {
      r.data.forEach(item => {
        addEditItemRow(
          item['Product Model']||'',
          item['Battery Type']||'',
          item['Qty']||'',
          item['Price Unit (Excluding GST)']||'',
          item['Total']||'',
          item['Assigned CRM']||'',
          item['Remarks']||'',
          true,
          item['Item ID']||'',
          item['Voltage']||'',
          item['Ampere']||'',
          item['Price Type']||'',
          item['Warranty']||'',
          item['Per Watt Price']||''
        );
      });
    }
    addEditItemRow('','','','','','','', false, '');
  }));
}

function submitEditOrder() {
  const orderID = document.getElementById('e-orderid').value;
  if (!orderID) return;
  if (!validateEditOrderMeta()) return;

  const preRows = document.querySelectorAll('[id^="edit-item-row-"]');
  let editItemsValid = true;
  const editSeenCombos = [];
  preRows.forEach(row => {
    if (!editItemsValid) return;
    const id = row.id.replace('edit-item-row-', '');
    const model = document.getElementById(`eim-model-${id}`)?.value?.trim();
    if (!model) return;
    if (!validateItemCard(id, 'eim')) { editItemsValid = false; return; }
    const btypeChk = document.getElementById(`eim-btype-${id}`)?.value || '';
    const comboKey = model.toLowerCase() + '|' + btypeChk;
    if (editSeenCombos.includes(comboKey)) {
      toast('This item (Model + Battery Type) is already in the order — increase its Qty instead', 'e');
      editItemsValid = false; return;
    }
    editSeenCombos.push(comboKey);
  });
  if (!editItemsValid) return;

  const params = {
    action: 'updateOrder', 'Order ID': orderID,
    'Customer Name': document.getElementById('e-cust').value,
    'Customer Phone': document.getElementById('e-phone').value,
    'City': document.getElementById('e-city').value,
    'Priority': document.getElementById('e-priority').value,
    'Corridor': document.getElementById('e-priority').value,
    'Payment Mode': document.getElementById('e-paymode').value,
    'Order Status': document.getElementById('e-status').value,
    'Payment Status': document.getElementById('e-paystatus').value,
    'Suggested Transport': document.getElementById('e-transport').value,
    'Plan Dispatch Date': fmtDisplayDate(document.getElementById('e-plandispatch').value),
    'Transportation Charges': document.getElementById('e-transchg').value,
    'Assigned CRM': document.getElementById('e-crm').value,
    'Final Status': document.getElementById('e-finalstatus').value,
    'Order Remarks': document.getElementById('e-remarks').value,
    'Billing Address': document.getElementById('e-billing').value,
    'Shipping Address': document.getElementById('e-shipping').value
  };
  
  const editBtn = document.getElementById('submitEditBtn');
  if (editBtn) { editBtn.disabled = true; editBtn.textContent = 'Saving...'; }

  api(params, r => {
    if (!r.success) { toast(r.message, 'e'); if (editBtn) { editBtn.disabled = false; editBtn.textContent = 'Save Changes'; } return; }
    const allRows = document.querySelectorAll('[id^="edit-item-row-"]');
    const updateTasks = [], addTasks = [];
    allRows.forEach(row => {
      const id = row.id.replace('edit-item-row-', '');
      const model = document.getElementById(`eim-model-${id}`)?.value?.trim();
      if (!model) return;
      const ePT   = document.getElementById(`eim-pricetype-${id}`)?.value || '';
      const eVolt = parseFloat(document.getElementById(`eim-volt-${id}`)?.value) || 0;
      const eAmp  = parseFloat(document.getElementById(`eim-amp-${id}`)?.value) || 0;
      let ePricePerUnit = ePT === 'Per Watt'
        ? eVolt * eAmp * (parseFloat(document.getElementById(`eim-perwatt-${id}`)?.value) || 0)
        : parseFloat(document.getElementById(`eim-price-${id}`)?.value) || 0;

      const itemData = {
        'Product Model': model,
        'Battery Type': document.getElementById(`eim-btype-${id}`)?.value || '',
        'Qty': document.getElementById(`eim-qty-${id}`)?.value || 0,
        'Price Unit (Excluding GST)': ePricePerUnit ? ePricePerUnit.toFixed(2) : (document.getElementById(`eim-price-${id}`)?.value || 0),
        'Total': document.getElementById(`eim-total-${id}`)?.value || 0,
        'Assigned CRM': document.getElementById(`eim-crm-${id}`)?.value || '',
        'Remarks': document.getElementById(`eim-remarks-${id}`)?.value || '',
        'Voltage': eVolt || '',
        'Ampere': eAmp || '',
        'Price Type': ePT,
        'Warranty': document.getElementById(`eim-warranty-${id}`)?.value || '',
        'Model Source': document.getElementById(`eim-model-${id}`)?.dataset.source || ''
      };
      if (row.dataset.existing === 'true' && row.dataset.itemid) updateTasks.push({ ...itemData, 'Item ID': row.dataset.itemid, 'Order ID': orderID });
      else addTasks.push({ ...itemData, 'Order ID': orderID });
    });

    let total = updateTasks.length + addTasks.length;
    let done = 0;
    const finish = () => {
      done++;
      if (done >= total) {
        let totalQty = 0;
        allRows.forEach(row => {
          const id = row.id.replace('edit-item-row-', '');
          const qty = parseFloat(document.getElementById('eim-qty-' + id)?.value) || 0;
          const model = document.getElementById('eim-model-' + id)?.value?.trim();
          const btype = document.getElementById('eim-btype-' + id)?.value || '';
          if (qty > 0 && (model || btype)) totalQty += qty;   // model ya btype koi bhi ho, qty count karo
        });
        api({ action: 'updateOrder', 'Order ID': orderID, 'Total Qty': String(totalQty) }, () => {
          toast('Order updated!');
          if (editBtn) { editBtn.disabled = false; editBtn.textContent = 'Save Changes'; }
          closeModal('editOrderModal');
          loadOrders();
        });
      }
    };

    if (total === 0) {
      let totalQty = 0;
      allRows.forEach(row => {
        const id = row.id.replace('edit-item-row-', '');
        const qty = parseFloat(document.getElementById('eim-qty-' + id)?.value) || 0;
        const model = document.getElementById('eim-model-' + id)?.value?.trim();
        if (model) totalQty += qty;
      });
      api({ action: 'updateOrder', 'Order ID': orderID, 'Total Qty': String(totalQty) }, () => {
        toast('Order updated!');
        if (editBtn) { editBtn.disabled = false; editBtn.textContent = 'Save Changes'; }
        closeModal('editOrderModal');
        loadOrders();
      });
      return;
    }

    updateTasks.forEach(item => { api({ action: 'updateOrderItem', ...item }, finish); });
    addTasks.forEach(item => {
      api({ action: 'addOrderItem', ...item }, ir => {
        finish();
      });
    });
  });
}
