/* ERP — IMS Inward Approval (Accountant). Existing LitpaxERP se. IMS ka har Raw Material inward pehle yahan approve hota hai. */
let iaAll = [], iaFilter = 'Pending', iaRejectId = '';

function iaEsc(v) { return String(v == null ? '' : v).replace(/[<>&"']/g, c => ({ '<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;' }[c])); }

// IMS GAS ko call — Suite token saath jaata hai (approve/reject sirf Accounts team / Admin)
function iaSuiteTok() { try { return sessionStorage.getItem('suite_token') || ''; } catch (e) { return ''; } }
async function imsPost(action, body, isRead) {
  if (!window.IMS_URL) throw new Error('IMS_URL is missing in config.js');
  for (let a = 1; a <= (isRead ? 2 : 1); a++) {
    const r = await fetch(window.IMS_URL, {
      method: 'POST', redirect: 'follow',
      headers: { 'Content-Type': 'text/plain' },
      body: JSON.stringify(Object.assign({ action, token: iaSuiteTok() }, body || {}))
    });
    const t = (await r.text()).trim();
    if (t.startsWith('{') || t.startsWith('[')) {
      const d = JSON.parse(t);
      if (d && d.error) throw new Error(d.error);
      return d;
    }
  }
  throw new Error('No response from IMS — please try again');
}

function iaSetBadge(n) {
  const b = document.getElementById('iaBadge');
  if (b) { b.textContent = n; b.style.display = n > 0 ? 'inline-block' : 'none'; }
}

function iaSetCounts() {
  const c = s => iaAll.filter(p => p.status === s).length;
  setText('iac-pending', c('Pending'));
  setText('iac-approved', c('Approved'));
  setText('iac-rejected', c('Rejected'));
  setText('iac-all', iaAll.length);
  iaSetBadge(c('Pending'));
}

async function loadInwardApproval() {
  const el = document.getElementById('ia-list');
  if (el) el.innerHTML = '<div class="loading"><div class="spin"></div> Loading from IMS...</div>';
  try {
    const d = await imsPost('getPendingInwards', {}, true);
    iaAll = d.data || [];
    iaSetCounts();
    renderInwardApproval();
  } catch (e) {
    if (el) el.innerHTML = `<div class="empty"><div class="empty-ico">⚠️</div><div class="empty-txt">${iaEsc(e.message)}</div></div>`;
  }
}

function filterInwardApproval(f, el) {
  iaFilter = f;
  document.querySelectorAll('#iaPipeline .pipe-node').forEach(n => n.classList.remove('active'));
  if (el) el.classList.add('active');
  renderInwardApproval();
}

function iaFmtTs(v) {
  if (!v) return '';
  const d = new Date(v);
  return isNaN(d) ? String(v) : d.toLocaleString('en-IN', { day:'2-digit', month:'short', hour:'2-digit', minute:'2-digit' });
}

function renderInwardApproval() {
  const el = document.getElementById('ia-list');
  if (!el) return;
  let list = iaFilter === 'all' ? iaAll : iaAll.filter(p => p.status === iaFilter);
  const q = (document.getElementById('iaSearch')?.value || '').trim().toLowerCase();
  if (q) list = list.filter(p => [p.itemName, p.invoice, p.poId, p.supplier, p.id].some(v => String(v || '').toLowerCase().includes(q)));
  if (!list.length) {
    el.innerHTML = `<div class="empty"><div class="empty-ico">${iaFilter === 'Pending' ? '✅' : '📭'}</div><div class="empty-txt">${iaFilter === 'Pending' ? 'No pending approvals' : 'No records'}</div></div>`;
    return;
  }
  el.innerHTML = list.map(p => {
    const photos = String(p.photos || '').split(',').filter(Boolean);
    const photoHTML = photos.length
      ? photos.map(id => `<a href="https://drive.google.com/file/d/${iaEsc(id)}/view" target="_blank" rel="noopener" title="Open full photo"><img src="https://drive.google.com/thumbnail?id=${iaEsc(id)}&sz=w300" style="width:92px;height:92px;object-fit:cover;border-radius:8px;border:1px solid var(--border);display:block;" alt="Bill"></a>`).join('')
      : `<div style="font-size:12px;color:var(--error);font-weight:600;padding:8px 10px;background:var(--error-dim);border-radius:8px;">⚠ No bill photo attached</div>`;
    const st = p.status === 'Approved' ? '<span class="badge b-ready">✓ Approved</span>'
             : p.status === 'Rejected' ? '<span class="badge b-delay">✕ Rejected</span>'
             : '<span class="badge b-pending">⏳ Pending</span>';
    const src = p.source === 'PO' ? `<span class="badge b-processing">PO ${iaEsc(p.poId)}</span>` : '<span class="badge b-advance">Direct Inward</span>';
    const f = (l, v) => `<div><div style="font-size:10px;color:var(--text3);text-transform:uppercase;font-weight:600;letter-spacing:0.4px;">${l}</div><div style="font-size:12.5px;font-weight:600;color:var(--text);">${v || '—'}</div></div>`;
    const info = p.status === 'Approved'
      ? `<div style="margin-top:10px;font-size:12px;color:var(--success);">✓ Approved by ${iaEsc(p.actionBy)} · ${iaFmtTs(p.actionAt)}</div>`
      : p.status === 'Rejected'
      ? `<div style="margin-top:10px;font-size:12px;color:var(--error);">✕ ${iaEsc(p.actionBy)} · ${iaFmtTs(p.actionAt)} — <b>${iaEsc(p.reason)}</b></div>` : '';
    const actions = p.status === 'Pending' ? `
      <div style="display:flex;flex-direction:column;gap:8px;min-width:120px;">
        <button class="btn btn-success" id="ia-ok-${iaEsc(p.id)}" onclick="iaApprove('${iaEsc(p.id)}')">✓ Approve</button>
        <button class="btn btn-danger" onclick="iaOpenReject('${iaEsc(p.id)}')">✕ Reject</button>
      </div>` : '';
    return `<div style="border:1px solid var(--border);border-radius:12px;padding:14px 16px;margin-bottom:12px;background:var(--surface);">
      <div style="display:flex;gap:16px;flex-wrap:wrap;align-items:flex-start;">
        <div style="flex:1;min-width:240px;">
          <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin-bottom:8px;">
            <span class="td-id">${iaEsc(p.id)}</span>${st}${src}<span class="badge" style="background:var(--surface2);color:var(--text2);">${iaEsc(p.cat)}</span>
          </div>
          <div style="font-size:15px;font-weight:700;color:var(--text);">${iaEsc(p.itemName)}</div>
          <div style="font-size:20px;font-weight:800;color:var(--accent);margin:2px 0 10px;">${iaEsc(p.qty)} <span style="font-size:12px;font-weight:600;color:var(--text3);">${iaEsc(p.unit)}</span></div>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:10px;">
            ${f('Supplier', iaEsc(p.supplier))}${f('Invoice No', iaEsc(p.invoice))}${f('Entry Date', fmtDisplayDate(p.date))}${f('Entered By', iaEsc(p.by))}
          </div>
          ${p.remarks ? `<div style="margin-top:8px;font-size:12px;color:var(--text2);">📝 ${iaEsc(p.remarks)}</div>` : ''}
          ${info}
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;max-width:300px;">${photoHTML}</div>
        ${actions}
      </div>
    </div>`;
  }).join('');
}

function iaFail(e) { toast(e.message || 'Failed', 'e'); }

// ---- APPROVE ----
function iaApprove(id) {
  const p = iaAll.find(x => x.id === id);
  if (!p) return;
  (async () => {
    if (!confirm(`${p.itemName}\nQty: ${p.qty} ${p.unit}\n\nApprove? It will be added to IMS stock with the date ${fmtDisplayDate(p.date)}.`)) return;
    const btn = document.getElementById('ia-ok-' + id);
    if (btn) { btn.disabled = true; btn.textContent = 'Approving...'; }
    try {
      await imsPost('approveInward', { id });
      toast('Approved — inward added in IMS ✓');
      loadInwardApproval();
    } catch (e) {
      iaFail(e);
      if (btn) { btn.disabled = false; btn.textContent = '✓ Approve'; }
    }
  })();
}

// ---- REJECT ----
function iaOpenReject(id) {
  const p = iaAll.find(x => x.id === id);
  if (!p) return;
  {
    iaRejectId = id;
    document.getElementById('ia-rej-info').innerHTML =
      `<b>${iaEsc(p.itemName)}</b> — ${iaEsc(p.qty)} ${iaEsc(p.unit)}<div style="font-size:11px;color:var(--text3);">${iaEsc(p.id)} · Invoice: ${iaEsc(p.invoice || '—')}</div>`;
    document.getElementById('ia-rej-reason').value = '';
    openModal('iaRejectModal');
  }
}

async function submitIAReject() {
  const reason = document.getElementById('ia-rej-reason').value.trim();
  if (!reason) { toast('Enter a reason for rejecting', 'e'); return; }
  const btn = document.getElementById('ia-rej-btn');
  btn.disabled = true; btn.textContent = 'Rejecting...';
  try {
    await imsPost('rejectInward', { id: iaRejectId, reason });
    toast('Rejected — the store will see it in IMS', 'w');
    closeModal('iaRejectModal');
    loadInwardApproval();
  } catch (e) { iaFail(e); }
  finally { btn.disabled = false; btn.textContent = '✕ Reject'; }
}

// Sidebar badge — Accounts / Admin ko login par hi pending count
(function () {
  const nav = document.getElementById('nav-inwardapproval');
  if (!nav || nav.style.display === 'none') return;
  imsPost('getPendingInwards', { status: 'Pending' }, true)
    .then(d => iaSetBadge((d.data || []).length)).catch(() => {});
})();
