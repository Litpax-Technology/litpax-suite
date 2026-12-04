/* ERP — Billing · core.js ke globals (user, API, nav…) use karta hai · erp/app.html me isi order me load */

// ========== BILLING ==========
let currentBillingData = {};

function openBillingModal(a) {
  currentBillingData = a;
  document.getElementById('bl-orderid-display').textContent  = a['Order ID'] || '';
  document.getElementById('bl-itemid-display').textContent   = a['Item ID'] || '';
  document.getElementById('bl-product-display').textContent  = a['Product Model'] || '';
  document.getElementById('bl-total-qty').textContent        = a['Qty'] || 0;
  document.getElementById('bl-produced-qty').textContent     = a['Produced Qty'] || 0;
  document.getElementById('bl-invoice-date').value           = '';
  document.getElementById('bl-invoice-no').value             = '';
  document.getElementById('bl-billed-qty-input').value       = a['Produced Qty'] || '';
  document.getElementById('bl-invoice-amount').value         = '';
  document.getElementById('bl-remarks').value                = '';
  document.getElementById('bl-billed-qty').textContent       = a['Billed Qty'] || 0;
  document.getElementById('bl-fms-chk').checked              = false;
  openModal('billingModal');
  loadBillingHistory(a['Order ID'], a['Item ID']);
}

function toggleBillingFMS() {
  const chk    = document.getElementById('bl-fms-chk');
  const dateEl = document.getElementById('bl-invoice-date');
  if (!chk || !dateEl) return;
  if (chk.checked) {
    if (!dateEl.value) dateEl.value = new Date().toISOString().split('T')[0];
  } else {
    dateEl.value = '';
  }
}

function loadBillingHistory(orderID, itemID) {
  const el = document.getElementById('bl-history');
  el.innerHTML = '<div class="loading"><div class="spin"></div></div>';
  api({ action: 'getBillings', 'Order ID': orderID, 'Item ID': itemID }, r => {
    if (!r.success || !r.data.length) {
      el.innerHTML = '<div style="text-align:center;padding:10px;color:var(--text3);font-size:12px;">No billing entries yet</div>';
      return;
    }
    el.innerHTML = '<div style="font-size:11px;font-weight:600;color:var(--text3);text-transform:uppercase;letter-spacing:0.5px;margin-bottom:6px;">Previous Billings</div>' +
      r.data.map(b => `
        <div style="display:flex;align-items:center;justify-content:space-between;padding:8px 12px;border:1px solid var(--border);border-radius:8px;margin-bottom:5px;background:var(--surface);">
          <div>
            <div style="font-size:12px;font-weight:600;color:var(--text);">Invoice: ${b['Invoice No']||'—'} &nbsp;|&nbsp; Qty: ${b['Billed Qty']||0} &nbsp;|&nbsp; ₹${fmt(b['Invoice Amount']||0)}</div>
            <div style="font-size:11px;color:var(--text3);">${b['Invoice Date']||''} ${b['Remarks']?'· '+b['Remarks']:''}</div>
          </div>
          <span style="font-size:10px;font-family:'JetBrains Mono',monospace;color:var(--text3);">${b['Billing ID']||''}</span>
        </div>`).join('');
  });
}

function submitBilling() {
  const btn = document.getElementById('bl-submit-btn');
  const invoiceNo = document.getElementById('bl-invoice-no').value.trim();
  if (!invoiceNo) { toast('Enter the Invoice No', 'e'); return; }
  const billedQty = parseFloat(document.getElementById('bl-billed-qty-input').value) || 0;
  if (!billedQty) { toast('Enter the Billed Qty', 'e'); return; }
  const amount = parseFloat(document.getElementById('bl-invoice-amount').value) || 0;
  if (!amount) { toast('Enter the Invoice Amount', 'e'); return; }

  if (btn) { btn.disabled = true; btn.textContent = 'Saving...'; }
  api({
    action: 'addBilling',
    'Order ID':       currentBillingData['Order ID'] || '',
    'Item ID':        currentBillingData['Item ID'] || '',
    'Invoice No':     invoiceNo,
    'Invoice Date':   document.getElementById('bl-invoice-date').value,
    'Billed Qty':     billedQty,
    'Invoice Amount': amount,
    'Remarks':        document.getElementById('bl-remarks').value,
    'Added By':       user.name || ''
  }, r => {
    if (btn) { btn.disabled = false; btn.textContent = '🧾 Save Billing'; }
    if (r.success) {
      // FMS: Billing checkbox ticked hai to us step ko Done karo
      if (document.getElementById('bl-fms-chk')?.checked) {
        api({ action: 'markFMSProductionDone', 'Item ID': currentBillingData['Item ID'] || '', 'Step': 'billing', 'Actual': fmtDisplayDate(document.getElementById('bl-invoice-date').value) }, () => {});
      }
      toast('Billing saved! ' + r.billingID);
      document.getElementById('bl-invoice-no').value    = '';
      document.getElementById('bl-billed-qty-input').value = '';
      document.getElementById('bl-invoice-amount').value = '';
      document.getElementById('bl-remarks').value        = '';
      loadBillingHistory(currentBillingData['Order ID'], currentBillingData['Item ID']);
      loadAccounts();
    } else {
      toast(r.message || 'Failed', 'e');
    }
  });
}

function searchAccounts() {
  const q = (document.getElementById('accSearch').value||'').toLowerCase();
  if (!q) { loadAccounts(); return; }
  const filtered = allAccounts.filter(a =>
    (a['Order ID']||'').toLowerCase().includes(q) ||
    (a['Customer Name']||'').toLowerCase().includes(q) ||
    (a['Product Model']||'').toLowerCase().includes(q)
  );
  renderAccounts(filtered, accProdMap, accOrderValMap);
}
