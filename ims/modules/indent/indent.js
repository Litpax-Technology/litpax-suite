/* IMS — Material requests (indent) · core.js ke globals use karta hai · index.html me isi order me load */

// ── MATERIAL REQUESTS ──
let _requests = [];

async function loadRequests() {
  document.getElementById('req-tb').innerHTML = `<tr class="lrow"><td colspan="10"><span class="loader"></span></td></tr>`;
  const statusF = document.getElementById('req-status-f').value;
  try {
    const body = statusF ? { status: statusF } : {};
    _requests = await api('getRequests', body);
    renderRequests();
  } catch(e) { toast(e.message, 'err'); }
}

function renderRequests() {
  const tb = document.getElementById('req-tb');
  const em = document.getElementById('req-empty');
  if (!_requests.length) { tb.innerHTML = ''; em.style.display = 'block'; return; }
  em.style.display = 'none';
  tb.innerHTML = _requests.map(r => {
    const stColor = r.status === 'Closed' ? 'b-ok' : r.status === 'Cancelled' ? 'b-ro' : 'b-dep';
    const isPending = r.status === 'Pending';
    return `<tr ${isPending ? 'style="background:#f0f7ff;"' : ''}>
      <td style="font-size:12px;color:var(--muted);">${fmtD(r.date)}</td>
      <td style="font-family:var(--mono);font-size:12px;color:var(--muted);">${r.time}</td>
      <td style="font-weight:600;color:var(--navy);">${r.itemName}</td>
      <td style="font-family:var(--mono);font-weight:700;font-size:16px;color:var(--accent);">${r.qty}</td>
      <td style="color:var(--muted);font-size:12px;">${r.unit||'—'}</td>
      <td>${depBadge(r.department)}</td>
      <td style="font-size:12px;">${r.requestedBy||'—'}</td>
      <td style="font-size:12px;color:var(--muted);">${r.remarks||'—'}</td>
      <td><span class="badge ${stColor}">${r.status}</span></td>
      <td style="white-space:nowrap;">
        ${isPending ? `
          <button class="btn bgn bsm" onclick="fulfillRequest('${r.id}','${r.itemName.replace(/'/g,"\\'")}',${r.qty},'${r.department||''}','${(r.requestedBy||'').replace(/'/g,"\\'")}')">✓ Issue</button>
          <button class="btn brd bsm" onclick="cancelRequest('${r.id}')">✕</button>
        ` : `<span style="font-size:11px;color:var(--muted);">${r.closedBy||'—'}</span>`}
      </td>
    </tr>`;
  }).join('');
}

function fulfillRequest(reqId, itemName, qty, department, requestedBy) {
  window._pendingReqId = reqId;
  showPage('outward');
  openOutwardModal({ itemName, qty, department, issuedTo: requestedBy, remarks: 'Req: ' + reqId });
}

async function cancelRequest(id) {
  if (!confirm('Cancel this request?')) return;
  try {
    await api('cancelRequest', { id });
    toast('Request cancelled', 'warn');
    loadRequests();
    loadDash();
  } catch(e) { toast(e.message, 'err'); }
}
