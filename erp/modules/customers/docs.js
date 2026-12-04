/* ERP — Customer docs · core.js ke globals (user, API, nav…) use karta hai · erp/app.html me isi order me load */

// ========== CUSTOMER DOCS ==========
let currentCustName = '';

function openCustDocs(custName) {
  currentCustName = custName;
  document.getElementById('custDocsTitle').textContent = '📎 ' + custName + ' — Documents';
  document.getElementById('custDocStatus').style.display = 'none';
  document.getElementById('custDocPreviewWrap').style.display = 'none';
  document.getElementById('custDocFileInput').value = '';
  openModal('custDocsModal');
  loadCustDocs(custName);
}

function loadCustDocs(custName) {
  const el = document.getElementById('custDocsList');
  el.innerHTML = '<div class="loading"><div class="spin"></div></div>';
  api({ action: 'getCustomerDocs', customerName: custName }, r => {
    if (!r.success || !r.data.length) { el.innerHTML = '<div style="font-size:12px;color:var(--text3);text-align:center;padding:12px;">No documents uploaded yet</div>'; return; }
    el.innerHTML = r.data.map(d => `
      <div style="display:flex;align-items:center;justify-content:space-between;padding:8px 12px;background:var(--surface2);border:1px solid var(--border);border-radius:8px;margin-bottom:6px;">
        <div>
          <div style="font-size:12px;font-weight:500;color:var(--text);">📄 ${d.name}</div>
          <div style="font-size:11px;color:var(--text3);">Uploaded: ${d.date}</div>
        </div>
        <a href="${d.url}" target="_blank" class="btn btn-sm btn-info" style="text-decoration:none;">View</a>
      </div>`).join('');
  });
}

function previewCustDoc() {
  const file = document.getElementById('custDocFileInput').files[0];
  if (!file) return;
  const wrap = document.getElementById('custDocPreviewWrap');
  const prev = document.getElementById('custDocPreview');
  wrap.style.display = 'block';
  if (file.type.startsWith('image/')) {
    const reader = new FileReader();
    reader.onload = e => { prev.innerHTML = `<img src="${e.target.result}" style="max-width:100%;max-height:120px;border-radius:8px;">`; };
    reader.readAsDataURL(file);
  } else { prev.innerHTML = `<div style="padding:10px;background:var(--surface2);border-radius:8px;font-size:12px;">📄 ${file.name}</div>`; }
  document.getElementById('custDocUploadBtn').style.display = 'inline-flex';
}

function uploadCustDoc() {
  const file = document.getElementById('custDocFileInput').files[0];
  if (!file || !currentCustName) return;
  const status = document.getElementById('custDocStatus');
  const btn    = document.getElementById('custDocUploadBtn');
  status.style.display = 'block'; status.style.color = 'var(--warning)'; status.textContent = '⏳ Uploading...';
  if (btn) { btn.disabled = true; btn.textContent = 'Uploading...'; }
  if (file.size > 4 * 1024 * 1024) { status.style.color = 'var(--error)'; status.textContent = '❌ File is larger than 4MB'; if (btn) { btn.disabled = false; btn.textContent = '⬆ Upload'; } return; }
  const mimeType     = file.type || 'application/pdf';
  const custFileName = currentCustName.replace(/[^a-zA-Z0-9]/g, '_') + '_' + file.name;
  api({ action: 'getAccessToken' }, tokenRes => {
    const token = tokenRes?.token || '';
    if (!token) { status.style.color = 'var(--error)'; status.textContent = '❌ Token not found'; if (btn) { btn.disabled = false; btn.textContent = '⬆ Upload'; } return; }
    api({ action: 'getCustFolderId' }, folderRes => {
      if (!folderRes.success || !folderRes.folderId) { status.style.color = 'var(--error)'; status.textContent = '❌ Folder error: ' + (folderRes.message || 'Unknown'); if (btn) { btn.disabled = false; btn.textContent = '⬆ Upload'; } return; }
      const folderId = folderRes.folderId;
      const meta = JSON.stringify({ name: custFileName, parents: [folderId] });
      const form = new FormData();
      form.append('metadata', new Blob([meta], { type: 'application/json' }));
      form.append('file', new Blob([file], { type: mimeType }));
      fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart', { method: 'POST', headers: { 'Authorization': 'Bearer ' + token }, body: form })
      .then(r => r.json())
      .then(data => {
        if (btn) { btn.disabled = false; btn.textContent = '⬆ Upload'; }
        if (data.id) {
          fetch('https://www.googleapis.com/drive/v3/files/' + data.id + '/permissions', { method: 'POST', headers: { 'Authorization': 'Bearer ' + token, 'Content-Type': 'application/json' }, body: JSON.stringify({ role: 'reader', type: 'anyone' }) });
          status.style.color = 'var(--success)'; status.textContent = '✅ Uploaded!';
          loadCustDocs(currentCustName);
          document.getElementById('custDocFileInput').value = '';
          document.getElementById('custDocPreviewWrap').style.display = 'none';
        } else { status.style.color = 'var(--error)'; status.textContent = '❌ Upload failed: ' + (data.error?.message || JSON.stringify(data)); }
      })
      .catch(err => { if (btn) { btn.disabled = false; btn.textContent = '⬆ Upload'; } status.style.color = 'var(--error)'; status.textContent = '❌ ' + err.message; });
    });
  });
}
