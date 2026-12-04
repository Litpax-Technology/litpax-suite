/* IMS — Reorder · core.js ke globals use karta hai · index.html me isi order me load */

// ── REORDER ──
async function loadReorder() {
  document.getElementById('ro-content').innerHTML = `<div class="empty"><div class="ei">⏳</div><div class="et">Loading...</div></div>`;
  try {
    if (!_stocks.length) _stocks = await api('getStockSummary');
    await computeNonMoving();
    const nm = _nonMovingSet || new Set();

    // Critical/Reorder me se non-moving HATA do
    const cr  = _stocks.filter(s => s.status === 'Critical' && !nm.has(s.name));
    const ro  = _stocks.filter(s => s.status === 'Reorder'  && !nm.has(s.name));
    const ok  = _stocks.filter(s => s.status === 'OK'       && !nm.has(s.name));
    // Non-moving = saare items jo 30 din se static
    const nmItems = _stocks.filter(s => nm.has(s.name))
                           .sort((a,b) => a.name.localeCompare(b.name));

    let html  = '';
    if (!cr.length && !ro.length) {
      html = `<div class="empty"><div class="ei">✅</div><div class="et">All stocks healthy!</div><div class="es">${ok.length} items — nothing to reorder</div></div>`;
    } else {
      if (cr.length) html += `<div class="sdiv" style="color:var(--red);">🔴 Critical — Out of Stock (${cr.length})</div><div class="ro-grid">${cr.map(roCard).join('')}</div>`;
      if (ro.length) html += `<div class="sdiv" style="color:var(--orange);margin-top:18px;">🟠 Reorder Required (${ro.length})</div><div class="ro-grid">${ro.map(roCard).join('')}</div>`;
      if (ok.length) html += `<div class="sdiv" style="color:var(--green);margin-top:18px;">✅ Healthy (${ok.length} items)</div>`;
    }

    // ── NON-MOVING SECTION ──
    if (nmItems.length) {
      html += `<div class="sdiv" style="color:var(--muted);margin-top:24px;">💤 Non-Moving Items — no IN/OUT for 1 month (${nmItems.length})</div>`;
      html += `<div class="card"><div class="tw"><table>
        <thead><tr><th>Item Name</th><th>Category</th><th>Current Stock</th><th>Last Movement</th></tr></thead>
        <tbody>${nmItems.map(s => {
          const lm = _nonMovingLast[s.name];
          const lmStr = lm ? lm.toLocaleDateString('en-IN',{day:'2-digit',month:'short',year:'numeric'}) : '<span style="color:var(--red);">Never</span>';
          return `<tr>
            <td style="font-weight:600;color:var(--navy);">${s.name}</td>
            <td>${catBadge(s.cat)}</td>
            <td style="font-family:var(--mono);font-weight:700;">${s.currentStock} <span style="font-size:10px;color:var(--muted);">${s.unit||''}</span></td>
            <td style="font-size:12px;color:var(--muted);">${lmStr}</td>
          </tr>`;
        }).join('')}</tbody>
      </table></div></div>`;
    }

    document.getElementById('ro-content').innerHTML = html;
  } catch(e) { toast(e.message, 'err'); }
}
function roCard(s) {
  const isCr = s.status === 'Critical';
  const pct  = s.maxL > 0 ? Math.min(100, Math.round(s.currentStock / s.maxL * 100)) : 0;
  const bc   = isCr ? 'var(--red)' : 'var(--orange)';
  return `<div class="ro-card ${isCr ? 'cr' : 'ro'}">
    <div class="ro-left">
      <div class="iname">${s.name} ${catBadge(s.cat)}</div>
      <div class="imeta">
        <span>ADC: <b>${s.adc || 0}/day</b></span>
        <span>Lead: <b>${s.lt || 0}d</b></span>
        <span>ROP: <b>${s.reorderPoint}</b></span>
        <span>MOQ: <b>${s.moq || 0}</b></span>
        <span>MIT: <b>${s.mit || 0}</b></span>
      </div>
      <div class="sbw" style="width:180px;margin-top:7px;"><div class="sbf" style="width:${pct}%;background:${bc};"></div></div>
    </div>
    <div class="ro-right">
      <div class="snum ${isCr ? 'cr' : 'ro'}">${s.currentStock} <span style="font-size:12px;color:var(--muted);">${s.unit || ''}</span></div>
      <div class="sug">Order: <b style="color:var(--navy);">${s.stockToOrder > 0 ? s.stockToOrder : s.moq || '—'}</b></div>
      ${stBadge(s.status)}
    </div>
  </div>`;
}
