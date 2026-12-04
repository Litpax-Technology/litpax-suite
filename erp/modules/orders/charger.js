/* ERP — Orders: charger · core.js ke globals (user, API, nav…) use karta hai · erp/app.html me isi order me load */

// ========== CHARGER ==========
let savedChargersData = [];

function toggleCharger() {
  const checked = document.getElementById('chargerCheck').checked;
  document.getElementById('chargerFields').style.display = checked ? 'block' : 'none';
}

function calcCharger() {
  const qty   = parseFloat(document.getElementById('charger-qty')?.value) || 0;
  const price = parseFloat(document.getElementById('charger-price')?.value) || 0;
  const total = qty * price * 1.05;
  const el    = document.getElementById('charger-total');
  if (el) el.value = total ? total.toFixed(2) : '';
}

function saveAndAddMoreCharger() {
  const model = document.getElementById('charger-model')?.value?.trim();
  if (!model) { toast('Enter the Charger Model', 'e'); return; }
  const qty   = parseFloat(document.getElementById('charger-qty')?.value) || 0;
  if (!qty) { toast('Enter the Charger Qty', 'e'); return; }
  const price = parseFloat(document.getElementById('charger-price')?.value) || 0;
  if (!price) { toast('Enter the Charger Price', 'e'); return; }
  const total = parseFloat((qty * price * 1.05).toFixed(2));

  savedChargersData.push({ model, qty, price, total });
  renderSavedChargers();

  // Reset fields
  document.getElementById('charger-model').value = '';
  document.getElementById('charger-qty').value   = '';
  document.getElementById('charger-price').value = '';
  document.getElementById('charger-total').value = '';
  toast('Charger saved!');
}

function renderSavedChargers() {
  const list = document.getElementById('savedChargersList');
  if (!list) return;
  if (!savedChargersData.length) { list.style.display = 'none'; return; }
  list.style.display = 'block';
  list.innerHTML = '<div style="padding:6px 14px;background:var(--warning-dim);border-bottom:1px solid var(--warning-b);font-size:11px;font-weight:600;color:var(--warning);text-transform:uppercase;">⚡ Saved Chargers</div>' +
    savedChargersData.map((c, i) => `
      <div style="display:flex;align-items:center;justify-content:space-between;padding:7px 14px;border-bottom:1px solid var(--border);">
        <div>
          <span style="font-size:11px;font-weight:700;color:var(--warning);background:var(--warning-dim);padding:2px 7px;border-radius:10px;">#${i+1}</span>
          <span style="font-size:13px;font-weight:600;color:var(--text);margin-left:8px;">${c.model}</span>
          <span style="font-size:11px;color:var(--text3);margin-left:8px;">Qty: ${c.qty} | ₹${fmt(c.total)}</span>
        </div>
        <span style="font-size:11px;color:var(--success);">✓ Saved</span>
      </div>`).join('') +
    `<div style="padding:5px 14px;font-size:11px;color:var(--text3);">Total ${savedChargersData.length} charger(s)</div>`;
}

function getChargerData() {
  // Abhi current form ka data lo agar kuch fill hai
  const model = document.getElementById('charger-model')?.value?.trim();
  const qty   = parseFloat(document.getElementById('charger-qty')?.value) || 0;
  const price = parseFloat(document.getElementById('charger-price')?.value) || 0;
  if (model && qty && price) {
    return { model, qty, price, total: parseFloat((qty * price * 1.05).toFixed(2)) };
  }
  return null;
}

function getAllChargersData() {
  const allChargers = [...savedChargersData];
  const current = getChargerData();
  if (current) allChargers.push(current);
  return allChargers;
}

function onItemPriceTypeChange(id) {
  const pt      = document.getElementById(`im-pricetype-${id}`)?.value || '';
  const pwField = document.getElementById(`im-pwfield-${id}`);
  const prField = document.getElementById(`im-pricefield-${id}`);
  if (pt === 'Per Watt') {
    if (pwField) pwField.style.display = 'block';
    if (prField) prField.style.display = 'none';
  } else {
    if (pwField) pwField.style.display = 'none';
    if (prField) prField.style.display = 'block';
  }
  calcItemAuto(id);
}

function calcItemAuto(id) {
  const pt   = document.getElementById(`im-pricetype-${id}`)?.value || '';
  const volt = parseFloat(document.getElementById(`im-volt-${id}`)?.value) || 0;
  const amp  = parseFloat(document.getElementById(`im-amp-${id}`)?.value) || 0;
  const qty  = parseFloat(document.getElementById(`im-qty-${id}`)?.value) || 0;

  const modelEl = document.getElementById(`im-model-${id}`);
  if (modelEl && modelEl.dataset.source === 'Other') modelEl.value = (volt && amp) ? `${volt}V-${amp}AH` : '';

  let total = 0;
  if (pt === 'Per Watt') {
    const pw = parseFloat(document.getElementById(`im-perwatt-${id}`)?.value) || 0;
    total = volt * amp * qty * pw;
  } else {
    const rate = parseFloat(document.getElementById(`im-price-${id}`)?.value) || 0;
    total = qty * rate;
  }

  const totalEl = document.getElementById(`im-total-${id}`);
  if (totalEl) totalEl.value = total ? total.toFixed(2) : '';
  updateOrderTotals();
}

function autoGST(id) { calcVAItem(id); }

function calcVAItem(id) {
  const volt = parseFloat(document.getElementById(`im-volt-${id}`)?.value) || 0;
  const amp  = parseFloat(document.getElementById(`im-amp-${id}`)?.value) || 0;
  const modelEl = document.getElementById(`im-model-${id}`);
  if (modelEl && modelEl.dataset.source === 'Other') modelEl.value = (volt && amp) ? `${volt}V-${amp}AH` : '';
  calcAbsoluteItem(id);
  updateOrderTotals();
}

function calcAbsoluteItem(id) {
  const qty   = parseFloat(document.getElementById(`im-qty-${id}`)?.value) || 0;
  const rate  = parseFloat(document.getElementById(`im-price-${id}`)?.value) || 0;
  const total = qty * rate;
  const totalEl = document.getElementById(`im-total-${id}`);
  if (totalEl) totalEl.value = total ? total.toFixed(2) : '';
  updateOrderTotals();
}

function updateOrderTotals() {
  let totalQty = 0, totalAmt = 0;
  document.querySelectorAll('[id^="im-qty-"]').forEach(el => {
    const id = el.id.replace('im-qty-', '');
    const row = document.getElementById(`item-row-${id}`);
    if (row) { totalQty += parseFloat(el.value) || 0; totalAmt += parseFloat(document.getElementById(`im-total-${id}`)?.value) || 0; }
  });
  document.getElementById('totalQtyDisplay').textContent = totalQty;
  document.getElementById('totalAmtDisplay').textContent = '₹' + fmt(totalAmt.toFixed(2));
}

function getItemRows() {
  const items = [];
  document.querySelectorAll('[id^="item-row-"]').forEach(row => {
    if (!row.id.startsWith('item-row-')) return;
    const id = row.id.replace('item-row-', '');
    const model = document.getElementById(`im-model-${id}`)?.value?.trim();
    if (model) {
      const pt = document.getElementById(`im-pricetype-${id}`)?.value || '';
      const volt = parseFloat(document.getElementById(`im-volt-${id}`)?.value) || 0;
      const amp  = parseFloat(document.getElementById(`im-amp-${id}`)?.value) || 0;
      let pricePerUnit = 0;
      if (pt === 'Per Watt') {
        const pw = parseFloat(document.getElementById(`im-perwatt-${id}`)?.value) || 0;
        pricePerUnit = volt * amp * pw;
      } else {
        pricePerUnit = parseFloat(document.getElementById(`im-price-${id}`)?.value) || 0;
      }
      items.push({
        'Product Model': model,
        'Battery Type': document.getElementById(`im-btype-${id}`)?.value || '',
        'Qty': document.getElementById(`im-qty-${id}`)?.value || 0,
        'Price Unit (Excluding GST)': pricePerUnit.toFixed ? pricePerUnit.toFixed(2) : pricePerUnit,
        'Total': document.getElementById(`im-total-${id}`)?.value || 0,
        'Assigned CRM': document.getElementById(`im-crm-${id}`)?.value || '',
        'Remarks': document.getElementById(`im-remarks-${id}`)?.value || '',
        'Voltage': volt || '',
        'Ampere': amp || '',
        'Per Watt Price': pt === 'Per Watt' ? (document.getElementById(`im-perwatt-${id}`)?.value || '') : '',
        'Model Source': document.getElementById(`im-model-${id}`)?.dataset.source || ''
      });
    }
  });
  return items;
}

// Aakhri item card adhoora to nahi? (kuch bhara hai lekin complete nahi)
function hasPartialItemCard() {
  const cards = document.querySelectorAll('#itemsBody [id^="item-row-"]');
  if (!cards.length) return false;
  const card = cards[cards.length - 1];
  const id   = card.id.replace('item-row-', '');

  const model = document.getElementById(`im-model-${id}`)?.value?.trim() || '';
  const btype = document.getElementById(`im-btype-${id}`)?.value || '';
  const pt    = document.getElementById(`im-pricetype-${id}`)?.value || '';
  const volt  = parseFloat(document.getElementById(`im-volt-${id}`)?.value) || 0;
  const amp   = parseFloat(document.getElementById(`im-amp-${id}`)?.value) || 0;
  const qty   = parseFloat(document.getElementById(`im-qty-${id}`)?.value) || 0;
  const price = parseFloat(document.getElementById(`im-price-${id}`)?.value) || 0;
  const pw    = parseFloat(document.getElementById(`im-perwatt-${id}`)?.value) || 0;

  const anyFilled = model || btype || pt || volt || amp || qty || price || pw;
  if (!anyFilled) return false;   // bilkul khaali card = theek hai, skip hoga

  // Kuch bhara hai — to poora complete hona chahiye
  const complete = model && btype && pt && qty > 0 && (pt === 'Per Watt' ? pw > 0 : price > 0);
  return !complete;
}

function submitOrder() {
  const btn = document.getElementById('submitOrderBtn');
  if (btn && btn.disabled) return;
  if (itemSaveInProgress) { toast('Saving item — wait a second', 'w'); return; }
  if (hasPartialItemCard()) {
    toast('The last item is incomplete — fill it in fully (or leave it blank), then click Create Order', 'e');
    return;
  }

  if (currentOrderID) {
    if (btn) { btn.disabled = true; btn.textContent = 'Creating...'; }
    if (!validateChargerFields()) { if (btn) { btn.disabled = false; btn.textContent = 'Create Order'; } return; }
    const cards = document.querySelectorAll('#itemsBody [id^="item-row-"]');
    const finishOrder = () => {
      const chargers = getAllChargersData();
      if (chargers.length) {
        let pendingC = chargers.length;
        chargers.forEach(charger => {
          api({ action: 'addChargerItem', 'Order ID': currentOrderID, 'Charger Model': charger.model, 'Qty': charger.qty, 'Price/Unit': charger.price, 'Total': charger.total }, () => {
            pendingC--;
            if (pendingC === 0) {
              toast('Order complete: ' + currentOrderID);
              currentOrderID = null; closeModal('orderModal'); resetOrderForm(); loadOrders();
            }
          });
        });
      } else {
        toast('Order complete: ' + currentOrderID);
        currentOrderID = null; closeModal('orderModal'); resetOrderForm(); loadOrders();
      }
    };

    if (cards.length) {
      const card = cards[cards.length - 1];
      const id = card.id.replace('item-row-', '');
      const model = document.getElementById(`im-model-${id}`)?.value?.trim();
      if (model) {
        if (!validateItemCard(id, 'im')) { if (btn) { btn.disabled = false; btn.textContent = 'Create Order'; } return; }
        const btypeChk = document.getElementById(`im-btype-${id}`)?.value || '';
        const isDup = savedItemsData.some(it => (it['Product Model']||'').trim().toLowerCase() === model.toLowerCase() && (it['Battery Type']||'') === btypeChk);
        if (isDup) { toast('This item (Model + Battery Type) is already in the order — increase its Qty instead', 'e'); if (btn) { btn.disabled = false; btn.textContent = 'Create Order'; } return; }
        if (btn) { btn.disabled = true; btn.textContent = 'Saving...'; }
        const pt = document.getElementById(`im-pricetype-${id}`)?.value || '';
        const volt = parseFloat(document.getElementById(`im-volt-${id}`)?.value) || 0;
        const amp  = parseFloat(document.getElementById(`im-amp-${id}`)?.value) || 0;
        let pricePerUnit = pt === 'Per Watt'
          ? volt * amp * (parseFloat(document.getElementById(`im-perwatt-${id}`)?.value) || 0)
          : parseFloat(document.getElementById(`im-price-${id}`)?.value) || 0;
        const itemData = {
          'Product Model': model,
          'Battery Type': document.getElementById(`im-btype-${id}`)?.value || '',
          'Qty': document.getElementById(`im-qty-${id}`)?.value || 0,
          'Price Unit (Excluding GST)': pricePerUnit.toFixed(2),
          'Total': document.getElementById(`im-total-${id}`)?.value || 0,
          'Assigned CRM': document.getElementById(`im-crm-${id}`)?.value || '',
          'Remarks': document.getElementById(`im-remarks-${id}`)?.value || '',
          'Voltage': volt || '',
          'Ampere': amp || '',
          'Price Type': pt,
          'Warranty': document.getElementById(`im-warranty-${id}`)?.value || '',
          'Model Source': document.getElementById(`im-model-${id}`)?.dataset.source || ''
        };
        api({ action: 'addOrderItem', 'Order ID': currentOrderID, ...itemData }, () => {
          finishOrder();
        });
        return;
      }
    }
    finishOrder();
    return;
  }

  if (!validateOrderMeta()) return;
  if (!validateChargerFields()) return;
  const cust = document.getElementById('o-cust').value.trim();
  let itemsValid = true;
  const seenCombos = [];
  document.querySelectorAll('[id^="item-row-"]').forEach(row => {
    if (!row.id.startsWith('item-row-') || !itemsValid) return;
    const id = row.id.replace('item-row-', '');
    const model = document.getElementById(`im-model-${id}`)?.value?.trim();
    if (model && !validateItemCard(id, 'im')) { itemsValid = false; return; }
    if (model) {
      const btypeChk = document.getElementById(`im-btype-${id}`)?.value || '';
      const comboKey = model.toLowerCase() + '|' + btypeChk;
      if (seenCombos.includes(comboKey)) { toast('This item (Model + Battery Type) is already in the order — increase its Qty instead', 'e'); itemsValid = false; return; }
      seenCombos.push(comboKey);
    }
  });
  if (!itemsValid) return;
  const todayVal2 = document.getElementById('o-date')?.value;
  const possibleDup2 = (allOrders||[]).find(o => (o['Customer Name']||'').trim().toLowerCase() === cust.toLowerCase() && toInputDate(o['Date']||'') === todayVal2);
  if (possibleDup2) toast(`⚠ ${cust} already has an order today (${possibleDup2['Order ID']}) — check for a duplicate`, 'w');
  const items = getItemRows();
  if (items.length === 0) { toast('Save at least one item first', 'e'); return; }

  if (btn) { btn.disabled = true; btn.textContent = 'Creating...'; }

  let totalQty = 0;
  document.querySelectorAll('[id^="im-qty-"]').forEach(el => { totalQty += parseFloat(el.value) || 0; });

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
    'Assigned CRM': document.getElementById('o-crm').value,
    'Final Status': document.getElementById('o-finalstatus').value
  };

  api(orderData, r => {
    if (!r.success) { toast(r.message, 'e'); return; }
    const orderID = r.orderID;
    toast('Order created: ' + orderID);

    if (items.length === 0) { closeModal('orderModal'); resetOrderForm(); loadOrders(); return; }

    let pending = items.length;
    let firstItem = true;
    items.forEach(item => {
      api({ action: 'addOrderItem', 'Order ID': orderID, ...item }, ir => {
        pending--;
        if (firstItem && ir.success) {
          firstItem = false;
        }
        if (pending === 0) {
          const charger = getChargerData();
          if (charger) {
            api({ action: 'addChargerItem', 'Order ID': orderID, 'Charger Model': charger.model, 'Qty': charger.qty, 'Price/Unit': charger.price, 'Total': charger.total }, () => { closeModal('orderModal'); resetOrderForm(); loadOrders(); });
          } else {
            closeModal('orderModal'); resetOrderForm(); loadOrders();
          }
        }
      });
    });
  });
}

function resetOrderForm() {
  currentOrderID = null;
  LD_ORDER_FOR = ''; const ldn = document.getElementById('ldOrderNote'); if (ldn) ldn.remove();
  accOrderPick(null);
  savedItemsData = [];
  document.querySelectorAll('.field-error').forEach(el => el.classList.remove('field-error'));
  const badge = document.getElementById('currentOrderBadge');
  if (badge) badge.style.display = 'none';
  const savedList = document.getElementById('savedItemsList');
  if (savedList) savedList.style.display = 'none';
  const btn = document.getElementById('submitOrderBtn');
  if (btn) { btn.disabled = false; btn.textContent = 'Create Order'; }
  ['o-cust','o-sales'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.disabled = false;
  });
  document.getElementById('perWattField').style.display = 'none';
  savedChargersData = [];
  const savedChargersList = document.getElementById('savedChargersList');
  if (savedChargersList) savedChargersList.style.display = 'none';
  const chargerCheck = document.getElementById('chargerCheck');
  if (chargerCheck) chargerCheck.checked = false;
  document.getElementById('chargerFields').style.display = 'none';
  document.getElementById('charger-model').value = '';
  document.getElementById('charger-qty').value = '';
  document.getElementById('charger-price').value = '';
  document.getElementById('charger-total').value = '';
  ['o-date','o-sales','o-cust','o-phone','o-city','o-paymode','o-planpay',
   'o-status','o-paystatus','o-transport','o-plandispatch','o-transchg',
  'o-crm','o-finalstatus','o-remarks','o-billing','o-shipping'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = '';
  });
  document.getElementById('itemsBody').innerHTML = '';
  itemRowCount = 0;
  addItemRow();
  document.getElementById('totalQtyDisplay').textContent = '0';
  document.getElementById('totalAmtDisplay').textContent = '₹0';
}
