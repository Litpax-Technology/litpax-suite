/* ERP — Payments modal · core.js ke globals (user, API, nav…) use karta hai · erp/app.html me isi order me load */

// ========== PAYMENTS MODAL ==========
let currentPaymentOrderID = '';
let currentPaymentCustName = '';


function openPaymentModal(orderID, custName) {
  currentPaymentOrderID = orderID;
  currentPaymentCustName = custName;
  document.getElementById('pm-orderid-display').textContent = orderID;
  document.getElementById('pm-cust-display').textContent = custName;
  document.getElementById('pm-amount').value = '';
  document.getElementById('pm-date').value = new Date().toISOString().split('T')[0];
  document.getElementById('pm-mode').value = '';
  document.getElementById('pm-ref').value = '';
  document.getElementById('pm-remarks').value = '';
  document.getElementById('pm-total-received').textContent = '₹0';
  document.getElementById('pm-balance').textContent = '—';
  document.getElementById('pm-orderval-display').textContent = '—';
  openModal('paymentModal');
  const orderData = allOrders.find(o => o['Order ID'] === orderID);
  if (orderData && orderData['Total Order Value']) {
    document.getElementById('pm-orderval-display').textContent = '₹' + fmt(orderData['Total Order Value']);
    loadPaymentsList(orderID);
  } else {
    api({ action: 'getOrders' }, r => {
      const o = (r.data||[]).find(x => x['Order ID'] === orderID);
      if (o) document.getElementById('pm-orderval-display').textContent = '₹' + fmt(o['Total Order Value']||0);
      loadPaymentsList(orderID);
    });
  }
}

function loadPaymentsList(orderID) {
  const el = document.getElementById('pm-payments-list');
  el.innerHTML = '<div class="loading"><div class="spin"></div></div>';
  api({ action: 'getPayments', 'Order ID': orderID }, r => {
    if (!r.success || !r.data.length) {
      el.innerHTML = '<div style="text-align:center;padding:16px;color:var(--text3);font-size:13px;">No payment entries yet</div>';
      document.getElementById('pm-total-received').textContent = '₹0';
      document.getElementById('pm-balance').textContent = document.getElementById('pm-orderval-display').textContent;
      return;
    }
    const total = r.totalReceived || 0;
    document.getElementById('pm-total-received').textContent = '₹' + fmt(total);
    const orderVal = parseFloat((document.getElementById('pm-orderval-display').textContent||'').replace(/[₹,]/g,'')) || 0;
    const balance = orderVal - total;
    document.getElementById('pm-balance').textContent = orderVal ? '₹' + fmt(balance) : '—';
    el.innerHTML = r.data.map(p => `
      <div style="display:flex;align-items:center;justify-content:space-between;padding:10px 12px;border:1px solid var(--border);border-radius:8px;margin-bottom:6px;background:var(--surface);">
        <div style="display:flex;align-items:center;gap:10px;">
          <span style="font-size:18px;">💵</span>
          <div>
            <div style="font-size:13px;font-weight:600;color:var(--success);">₹${fmt(p['Amount']||0)}</div>
            <div style="font-size:11px;color:var(--text3);">${p['Date']||''} · ${p['Mode']||''} ${p['Reference']?'· '+p['Reference']:''}</div>
            ${p['Remarks']?`<div style="font-size:11px;color:var(--text3);">${p['Remarks']}</div>`:''}
          </div>
        </div>
        <div style="display:flex;align-items:center;gap:8px;">
          <span style="font-size:10px;font-family:'JetBrains Mono',monospace;color:var(--text3);">${p['Payment ID']||''}</span>
          <button class="btn btn-sm btn-danger" title="Delete payment" onclick="deletePayment('${p['Payment ID']||''}','${orderID}','${fmt(p['Amount']||0)}')">🗑️</button>
        </div>
      </div>`).join('');
  });
}

function submitPayment() {
  const btn = document.getElementById('pm-submit-btn');
  const amount = parseFloat(document.getElementById('pm-amount').value) || 0;
  if (!amount) { toast('Enter the amount', 'e'); return; }
  const mode = document.getElementById('pm-mode').value;
  if (!mode) { toast('Select a payment mode', 'e'); return; }
  if (btn) { btn.disabled = true; btn.textContent = 'Saving...'; }
  api({
    action: 'addPayment',
    'Order ID': currentPaymentOrderID,
    'Amount': amount,
    'Date': document.getElementById('pm-date').value,
    'Mode': mode,
    'Reference': document.getElementById('pm-ref').value,
    'Remarks': document.getElementById('pm-remarks').value,
    'Added By': user.name || ''
  }, r => {
    if (btn) { btn.disabled = false; btn.textContent = '+ Add Payment'; }
    if (r.success) {
      toast('Payment added!');
      document.getElementById('pm-amount').value = '';
      document.getElementById('pm-ref').value = '';
      document.getElementById('pm-remarks').value = '';
      loadPaymentsList(currentPaymentOrderID);
    } else {
      toast(r.message || 'Failed', 'e');
    }
  });
}

function deletePayment(paymentID, orderID, amountLabel) {
  if (!paymentID) { toast('Payment ID not found', 'e'); return; }
  if (!confirm(`Delete payment ₹${amountLabel} (${paymentID})? This cannot be undone.`)) return;
  api({ action: 'deletePayment', 'Payment ID': paymentID, 'Order ID': orderID }, r => {
    if (r.success) {
      toast('Payment deleted');
      loadPaymentsList(orderID);   // list + Total Received + Balance refresh
    } else {
      toast(r.message || 'Delete failed', 'e');
    }
  });
}

function uploadPaymentSlip(file, orderID, custName, cb) {
  const status = document.getElementById('pm-slip-status');
  const zone   = document.getElementById('pm-slip-zone');
  if (status) { status.style.display = 'block'; status.style.color = 'var(--warning)'; status.textContent = 'Uploading screenshot...'; }
  const ext      = file.name.split('.').pop();
  const fileName = orderID + '_' + (custName||'').replace(/[^a-zA-Z0-9]/g,'') + '_' + Date.now() + '.' + ext;
  const mimeType = file.type || 'image/jpeg';
  api({ action: 'getAccessToken' }, tokenRes => {
    const token = tokenRes?.token || '';
    if (!token) { if (status) { status.style.color = 'var(--error)'; status.textContent = 'Auth error'; } if (cb) cb(); return; }
    api({ action: 'getUploadUrl', orderID, fileName, mimeType }, folderRes => {
      if (!folderRes.success) { if (status) { status.style.color = 'var(--error)'; status.textContent = 'Folder error'; } if (cb) cb(); return; }
      const folderId = folderRes.folderId;
      const meta = JSON.stringify({ name: fileName, parents: [folderId] });
      const form = new FormData();
      form.append('metadata', new Blob([meta], { type: 'application/json' }));
      form.append('file', new Blob([file], { type: mimeType }));
      fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart', {
        method: 'POST', headers: { 'Authorization': 'Bearer ' + token }, body: form
      })
      .then(r => r.json())
      .then(data => {
        if (data.id) {
          fetch('https://www.googleapis.com/drive/v3/files/' + data.id + '/permissions', {
            method: 'POST', headers: { 'Authorization': 'Bearer ' + token, 'Content-Type': 'application/json' },
            body: JSON.stringify({ role: 'reader', type: 'anyone' })
          });
          if (status) { status.style.display = 'block'; status.style.color = 'var(--success)'; status.textContent = '✅ Uploaded!'; }
          document.getElementById('pm-slip-input').value = '';
          const nameEl = document.getElementById('pm-slip-name');
          const uploadBtn = document.getElementById('pm-slip-upload-btn');
          if (nameEl) nameEl.textContent = '';
          if (uploadBtn) uploadBtn.style.display = 'none';
        } else {
          if (status) { status.style.color = 'var(--error)'; status.textContent = 'Upload failed'; }
        }
        if (cb) cb();
      })
      .catch(err => { if (status) { status.style.color = 'var(--error)'; status.textContent = err.message; } if (cb) cb(); });
    });
  });
}

function onPmSlipSelect() {
  const file = document.getElementById('pm-slip-input').files[0];
  if (!file) return;
  const nameEl = document.getElementById('pm-slip-name');
  const uploadBtn = document.getElementById('pm-slip-upload-btn');
  const status = document.getElementById('pm-slip-status');
  if (nameEl) nameEl.textContent = file.name;
  if (uploadBtn) uploadBtn.style.display = 'inline-flex';
  if (status) { status.style.display = 'none'; status.textContent = ''; }
}

function uploadPmSlipNow() {
  const file = document.getElementById('pm-slip-input').files[0];
  if (!file) return;
  uploadPaymentSlip(file, currentPaymentOrderID, currentPaymentCustName, () => {});
}
