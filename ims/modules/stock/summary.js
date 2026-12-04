/* IMS — Stock summary + non-moving · core.js ke globals use karta hai · index.html me isi order me load */

// ── STOCK SUMMARY ──
async function loadStock() {
  document.getElementById('stock-tb').innerHTML = `<tr class="lrow"><td colspan="9"><span class="loader"></span></td></tr>`;
  try {
    _stocks = await api('getStockSummary');
    filterStock();
  } catch(e) { toast(e.message, 'err'); }
}
function filterStock() {
  const s   = document.getElementById('stock-search').value.toLowerCase();
  const sf  = document.getElementById('stock-status-f').value;
  const scf = document.getElementById('stock-cat-f').value;
  const fl  = _stocks.filter(i =>
    (!s   || i.name.toLowerCase().includes(s)) &&
    (!sf  || i.status === sf) &&
    (!scf || i.cat === scf)
  );
  const tb = document.getElementById('stock-tb');
  const em = document.getElementById('stock-empty');
  if (!fl.length) { tb.innerHTML = ''; em.style.display = 'block'; return; }
  em.style.display = 'none';
  if (_stockViewMode === 'tree') { renderStockTree(fl); return; }
  tb.innerHTML = fl.map(item => {
    const brand = parseBrand(item);
    const pct = item.maxL > 0 ? Math.min(100, Math.round(item.currentStock / item.maxL * 100)) : 0;
    const bc  = item.status === 'OK' ? 'var(--green)' : item.status === 'Reorder' ? 'var(--orange)' : 'var(--red)';
    return `<tr>
      <td style="font-weight:600;color:var(--navy);">${item.name}</td>
      <td>${catBadge(item.cat)}</td>
      <td><span style="font-size:11px;font-weight:600;color:var(--teal);">${brand}</span></td>
      <td style="color:var(--muted);font-size:12px;">${item.unit || '—'}</td>
      <td style="font-family:var(--mono);color:var(--orange);font-weight:600;">${item.reorderPoint}</td>
      <td>${(item.mit||0) > 0 ? `<span style="font-family:var(--mono);color:var(--purple);">🚚${item.mit}</span>` : '—'}</td>
      <td>
        <span style="font-family:var(--mono);font-weight:700;font-size:16px;">${item.currentStock}</span>
        <div class="sbw"><div class="sbf" style="width:${pct}%;background:${bc};"></div></div>
      </td>
      <td style="font-family:var(--mono);color:${item.stockToOrder > 0 ? 'var(--red)' : 'var(--green)'};font-weight:600;">
        ${item.stockToOrder > 0 ? item.stockToOrder : '—'}
      </td>
      <td>${stBadge(item.status)}</td>
    </tr>`;
  }).join('');
}

// ── NON-MOVING HELPER — 30 din se koi IN/OUT nahi ──
let _nonMovingSet = null;   // Set of item names jo non-moving hain

async function computeNonMoving() {
  const [inRows, outRows] = await Promise.all([
    api('getInward', {}),
    api('getOutward', {}),
  ]);
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - 30);

  // har item ki last movement date
  const lastMove = {};
  const bump = (name, dateStr) => {
    const d = new Date(dateStr);
    if (isNaN(d)) return;
    if (!lastMove[name] || d > lastMove[name]) lastMove[name] = d;
  };
  inRows.forEach(r => bump(r.itemName, r.date));
  outRows.forEach(r => bump(r.itemName, r.date));

  const set = new Set();
  const lastMap = {};
  _stocks.forEach(s => {
    const lm = lastMove[s.name];
    lastMap[s.name] = lm || null;
    // non-moving = koi movement 30 din ke andar nahi (kabhi na hui ho to bhi)
    if (!lm || lm < cutoff) set.add(s.name);
  });
  _nonMovingSet = set;
  _nonMovingLast = lastMap;
  return set;
}

let _nonMovingLast = {};
