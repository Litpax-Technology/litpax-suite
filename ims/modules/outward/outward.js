/* IMS — Outward · core.js ke globals use karta hai · index.html me isi order me load */

// ── OUTWARD ──
async function loadOutward() {
  const dateF    = document.getElementById('out-date-f').value;
  const deptF    = document.getElementById('out-dept-f').value;
  const itemF    = document.getElementById('out-item-f')?.value || '';
  const purposeF = document.getElementById('out-purpose-f')?.value || '';
  document.getElementById('out-tb').innerHTML = `<tr class="lrow"><td colspan="10"><span class="loader"></span></td></tr>`;
  try {
    const body = {};
    if (dateF) body.date = dateF;
    if (deptF) body.department = deptF;
    let rows = await api('getOutward', body);
    const itemF_el = document.getElementById('out-item-f');
    if (itemF_el && itemF_el.options.length <= 1) {
      const allItems = [...new Set(rows.map(r => r.itemName).filter(Boolean))].sort();
      allItems.forEach(i => { const o = document.createElement('option'); o.value = i; o.textContent = i; itemF_el.appendChild(o); });
      if (itemF) itemF_el.value = itemF;
    }
    if (itemF) rows = rows.filter(r => r.itemName === itemF);
    if (purposeF) rows = rows.filter(r => (r.purpose||'Production') === purposeF);
    renderOutward(rows);
  } catch(e) { toast(e.message, 'err'); }
}
/* My Space confirmation (Outward_Ack) — sirf Emp ID wale naye outward pe */
function outAckChip(r) {
  const st = r.ackStatus; if (!st) return '';
  const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const k = st === 'Received' ? ['✓ Confirmed', 'var(--green,#2e7d32)'] : st === 'Not received' ? ['✗ Disputed', 'var(--red,#c62828)'] : ['⏳ Pending', 'var(--muted,#888)'];
  const tip = st === 'Pending' ? 'Waiting for confirmation in My Space' : st + (r.ackAt ? ' · ' + r.ackAt : '') + (r.ackNote ? ' · ' + r.ackNote : '');
  return `<div title="${esc(tip)}" style="font-size:11px;font-weight:600;color:${k[1]};margin-top:2px;">${k[0]}</div>`;
}
function renderOutward(rows) {
  const tb = document.getElementById('out-tb');
  const em = document.getElementById('out-empty');
  if (!rows.length) { tb.innerHTML = ''; em.style.display = 'block'; return; }
  em.style.display = 'none';
  tb.innerHTML = rows.map(r => {
    const purpose = r.purpose || 'Production';
    const purBadge = purpose === 'Production'
      ? `<span class="badge b-in">🏭 Production</span>`
      : `<span class="badge b-con">🔧 Repair</span>`;
    return `<tr>
    <td style="color:var(--muted);font-size:12px;">${fmtD(r.date)}</td>
    <td style="font-weight:500;">${r.itemName}</td>
    <td style="font-family:var(--mono);font-weight:700;color:var(--red);">-${r.qty}</td>
    <td style="color:var(--muted);font-size:12px;">${r.unit || '—'}</td>
    <td>${purBadge}</td>
    <td>${depBadge(r.department)}</td>
    <td style="font-size:12px;">${r.issuedTo || '—'}${outAckChip(r)}</td>
    <td style="font-size:12px;color:var(--muted);">${r.by || '—'}</td>
    <td style="font-size:12px;color:var(--muted);">${r.remarks || '—'}</td>
    <td>${photoBtn(r)}</td>
  </tr>`;}).join('');
}
function clearOutFilters() {
  document.getElementById('out-date-f').value = '';
  document.getElementById('out-dept-f').value = '';
  const itemF = document.getElementById('out-item-f');
  if (itemF) { itemF.innerHTML = '<option value="">All Items</option>'; }
  const purF = document.getElementById('out-purpose-f');
  if (purF) purF.value = '';
  loadOutward();
}
