/* ERP — Payment slips + drawers · core.js ke globals (user, API, nav…) use karta hai · erp/app.html me isi order me load */

// ========== PAYMENT SLIPS (legacy) ==========
function loadSlips(orderID) {
  const el = document.getElementById('slipsList');
  if (!el) return;
  el.innerHTML = '<div style="font-size:12px;color:var(--text3);">Loading...</div>';
  api({ action: 'getSlips', orderID }, r => {
    if (!r.success) { el.innerHTML = '<div style="font-size:12px;color:var(--text3);">No slips found</div>'; return; }
    if (!r.data.length) { el.innerHTML = '<div style="font-size:12px;color:var(--text3);">No slips uploaded yet</div>'; return; }
    el.innerHTML = r.data.map(s => `
      <div style="display:flex;align-items:center;justify-content:space-between;padding:8px 12px;background:var(--surface2);border:1px solid var(--border);border-radius:8px;margin-bottom:6px;">
        <div>
          <div style="font-size:12px;font-weight:500;color:var(--text);">📎 ${s.name}</div>
          <div style="font-size:11px;color:var(--text3);">Uploaded: ${s.date}</div>
        </div>
        <a href="${s.url}" target="_blank" class="btn btn-sm btn-info" style="text-decoration:none;">View</a>
      </div>`).join('');
  });
}

// ========== ACCOUNTS SLIPS DRAWER ==========
function openAccSlipsDrawer(orderID, custName) {
  document.getElementById('payDrawerTitle').textContent = '📎 ' + orderID + ' Slips';
  document.getElementById('payDrawerSub').textContent   = custName;
  // Hide upload section for accounts role
  const uploadSection = document.getElementById('payUploadZone');
  const uploadStatus  = document.getElementById('payUploadStatus');
  const uploadBtn     = document.getElementById('payUploadBtn');
  const uploadLabel   = uploadBtn ? uploadBtn.parentElement.querySelector('[style*="Upload"]') : null;
  if (user.role === 'Accounts') {
    if (uploadSection) uploadSection.style.display = 'none';
    if (uploadBtn) uploadBtn.style.display = 'none';
    if (uploadStatus) uploadStatus.style.display = 'none';
    // Hide "Upload New Proof" label
    document.querySelectorAll('.pay-drawer-body > div[style*="font-size:11px"]').forEach(el => {
      if (el.textContent.includes('Upload New Proof')) el.style.display = 'none';
    });
  }
  loadPaySlips(orderID, custName);
  document.getElementById('payDrawer').classList.add('open');
  document.getElementById('payDrawerOverlay').classList.add('show');
}

// ========== PAYMENT DRAWER ==========
let currentPayOrder = null;

function openPayDrawerFromDetail() {
  if (!currentEditOrder) return;
  closeModal('orderDetailModal');
  openPayDrawer(currentEditOrder);
}

function openPayDrawer(o) {
  currentPayOrder = o;
  const orderID  = o['Order ID'] || '';
  const custName = o['Customer Name'] || '';
  const total    = o['Total Order Value'] ? '₹' + Number(o['Total Order Value']).toLocaleString('en-IN') : '';
  document.getElementById('payDrawerTitle').textContent = '💳 ' + orderID;
  document.getElementById('payDrawerSub').textContent   = custName + (total ? ' | ' + total : '');
  document.getElementById('paySlipInput').value = '';
  document.getElementById('paySlipNote').value = '';
  document.getElementById('payUploadPrompt').style.display = 'block';
  document.getElementById('payFilePreview').style.display  = 'none';
  document.getElementById('payUploadBtn').disabled = true;
  document.getElementById('payUploadStatus').style.display = 'none';
  document.getElementById('payUploadZone').classList.remove('has-file');
  document.getElementById('payDrawer').classList.add('open');
  document.getElementById('payDrawerOverlay').classList.add('show');
  loadPaySlips(orderID, custName);
}

function closePayDrawer() {
  document.getElementById('payDrawer').classList.remove('open');
  document.getElementById('payDrawerOverlay').classList.remove('show');
  currentPayOrder = null;
}

function loadPaySlips(orderID, custName) {
  const el = document.getElementById('payDrawerSlips');
  el.innerHTML = '<div class="loading"><div class="spin"></div></div>';
  api({ action: 'getSlips', orderID }, r => {
    if (!r.success || !r.data.length) {
      el.innerHTML = '<div style="text-align:center;padding:20px;color:var(--text3);font-size:13px;">No payments uploaded yet</div>';
      return;
    }
    el.innerHTML = r.data.map(s => `
      <div class="slip-item">
        <span class="slip-icon">${s.name.endsWith('.pdf') ? '📄' : '🖼️'}</span>
        <div class="slip-info">
          <div class="slip-name">${s.name}</div>
          <div class="slip-date">${s.date}</div>
          ${s.note ? `<div style="font-size:11px;color:var(--text2);margin-top:3px;padding:4px 8px;background:var(--surface2);border-radius:4px;border-left:2px solid var(--accent);">📝 ${s.note}</div>` : ''}
        </div>
        <a href="${s.url}" target="_blank" class="btn btn-sm btn-info" style="text-decoration:none;flex-shrink:0;">View</a>
      </div>`).join('');
  });
}

function onPaySlipSelect() {
  const file = document.getElementById('paySlipInput').files[0];
  if (!file) return;
  document.getElementById('payUploadPrompt').style.display = 'none';
  document.getElementById('payFilePreview').style.display  = 'block';
  document.getElementById('payFileName').textContent = file.name;
  document.getElementById('payUploadZone').classList.add('has-file');
  document.getElementById('payUploadBtn').disabled = false;
  const thumb = document.getElementById('payFileThumb');
  if (file.type.startsWith('image/')) {
    const reader = new FileReader();
    reader.onload = e => { thumb.innerHTML = `<img src="${e.target.result}" style="max-width:100%;max-height:120px;border-radius:8px;margin:0 auto;display:block;">`; };
    reader.readAsDataURL(file);
  } else {
    thumb.innerHTML = '<div style="font-size:36px;text-align:center;">📄</div>';
  }
}

function uploadPaySlip() {
  const file = document.getElementById('paySlipInput').files[0];
  if (!file || !currentPayOrder) return;
  const orderID  = currentPayOrder['Order ID'] || '';
  const custName = (currentPayOrder['Customer Name'] || '').replace(/[^a-zA-Z0-9]/g, '');
  const ext      = file.name.split('.').pop();
  const fileName = orderID + '_' + custName + '_' + Date.now() + '.' + ext;
  const mimeType = file.type || 'image/jpeg';
  const btn    = document.getElementById('payUploadBtn');
  const status = document.getElementById('payUploadStatus');
  btn.disabled = true; btn.textContent = 'Uploading...';
  status.style.display = 'block'; status.style.color = 'var(--warning)'; status.textContent = '⏳ Uploading...';
  if (file.size > 4 * 1024 * 1024) { status.style.color = 'var(--error)'; status.textContent = '❌ File is larger than 4MB'; btn.disabled = false; btn.textContent = '⬆ Upload Payment Proof'; return; }

  api({ action: 'getAccessToken' }, tokenRes => {
    const token = tokenRes?.token || '';
    if (!token) { status.style.color = 'var(--error)'; status.textContent = '❌ Auth error'; btn.disabled = false; btn.textContent = '⬆ Upload Payment Proof'; return; }
    api({ action: 'getUploadUrl', orderID, fileName, mimeType }, folderRes => {
      if (!folderRes.success) { status.style.color = 'var(--error)'; status.textContent = '❌ Folder error'; btn.disabled = false; btn.textContent = '⬆ Upload Payment Proof'; return; }
      const folderId = folderRes.folderId;
      const note = (document.getElementById('paySlipNote')?.value || '').trim();
      const meta = JSON.stringify({ name: fileName, parents: [folderId], description: note });
      const form = new FormData();
      form.append('metadata', new Blob([meta], { type: 'application/json' }));
      form.append('file', new Blob([file], { type: mimeType }));
      fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart', { method: 'POST', headers: { 'Authorization': 'Bearer ' + token }, body: form })
      .then(r => r.json())
      .then(data => {
        btn.disabled = false; btn.textContent = '⬆ Upload Payment Proof';
        if (data.id) {
          fetch('https://www.googleapis.com/drive/v3/files/' + data.id + '/permissions', { method: 'POST', headers: { 'Authorization': 'Bearer ' + token, 'Content-Type': 'application/json' }, body: JSON.stringify({ role: 'reader', type: 'anyone' }) });
          status.style.color = 'var(--success)'; status.textContent = '✅ Uploaded successfully!';
          document.getElementById('paySlipInput').value = '';
          document.getElementById('paySlipNote').value = '';
          document.getElementById('payUploadPrompt').style.display = 'block';
          document.getElementById('payFilePreview').style.display  = 'none';
          document.getElementById('payUploadZone').classList.remove('has-file');
          btn.disabled = true;
          setTimeout(() => loadPaySlips(orderID, custName), 500);
        } else { status.style.color = 'var(--error)'; status.textContent = '❌ Upload failed'; }
      })
      .catch(err => { btn.disabled = false; btn.textContent = '⬆ Upload Payment Proof'; status.style.color = 'var(--error)'; status.textContent = '❌ ' + err.message; });
    });
  });
}
