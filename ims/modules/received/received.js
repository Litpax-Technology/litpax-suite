/* IMS — Received from store (Production) · core.js ke globals use karta hai · index.html me isi order me load */

// ── RECEIVED FROM STORE (Production) ──
async function loadReceived() {
  const dateEl = document.getElementById('recv-date');
  const catEl  = document.getElementById('recv-cat');
  if (!dateEl.value) dateEl.value = today();
  const date    = dateEl.value;
  const catFilter = catEl ? catEl.value : '';
  const wrap = document.getElementById('recv-content');
  wrap.innerHTML = `<div class="empty"><div class="ei">⏳</div><div class="et">Loading...</div></div>`;

  try {
    if (!_stocks.length) _stocks = await api('getStockSummary');
    const rows = await api('getOutward', { date });
    let received = rows.filter(r => !String(r.remarks||'').startsWith('Dispatch:') && !String(r.remarks||'').startsWith('Direct Dispatch:'));

    if (catFilter) {
      received = received.filter(r => {
        const stock = _stocks.find(s => s.name === r.itemName);
        return stock ? stock.cat === catFilter : false;
      });
    }

    if (!received.length) {
      wrap.innerHTML = `<div class="empty"><div class="ei">📭</div><div class="et">No material received on this date</div></div>`;
      return;
    }

    const catMap = {};
    received.forEach(r => {
      const stock = _stocks.find(s => s.name === r.itemName);
      const cat = stock ? stock.cat : 'Other';
      if (!catMap[cat]) catMap[cat] = [];
      catMap[cat].push(r);
    });

    const cats = Object.keys(catMap).sort();

    let html = `
      <div style="display:flex;gap:10px;margin-bottom:16px;flex-wrap:wrap;">
        <div class="card" style="flex:1;min-width:140px;padding:14px 18px;">
          <div style="font-size:10px;font-weight:700;color:var(--muted);text-transform:uppercase;letter-spacing:.7px;">Total Items</div>
          <div style="font-size:28px;font-weight:700;color:var(--navy);font-family:var(--mono);margin-top:4px;">${received.length}</div>
        </div>
        <div class="card" style="flex:1;min-width:140px;padding:14px 18px;">
          <div style="font-size:10px;font-weight:700;color:var(--muted);text-transform:uppercase;letter-spacing:.7px;">Categories</div>
          <div style="font-size:28px;font-weight:700;color:var(--accent);font-family:var(--mono);margin-top:4px;">${cats.length}</div>
        </div>
      </div>`;

    cats.forEach(cat => {
      const items = catMap[cat];
      const catTotal = items.reduce((s, r) => s + r.qty, 0);
      const icon = getCatIcon(cat);

      html += `<div class="card" style="margin-bottom:12px;">
        <div style="padding:12px 16px;background:#f8faff;border-bottom:1px solid var(--border);display:flex;align-items:center;justify-content:space-between;">
          <div style="display:flex;align-items:center;gap:8px;">
            <span style="font-size:16px;">${icon}</span>
            <span style="font-weight:700;color:var(--navy);font-size:14px;">${cat}</span>
            <span style="font-size:11px;color:var(--muted);">${items.length} items</span>
          </div>
          <span style="font-family:var(--mono);font-weight:700;color:var(--accent);">${catTotal} total</span>
        </div>
        <div class="tw"><table>
          <thead><tr>
            <th>Item</th><th>Qty</th><th>Unit</th><th>Issued By</th><th>Time</th><th>Remarks</th>
          </tr></thead>
          <tbody>
            ${items.map(r => `<tr>
              <td style="font-weight:600;color:var(--navy);">${r.itemName}</td>
              <td style="font-family:var(--mono);font-weight:700;color:var(--orange);">${r.qty}</td>
              <td style="color:var(--muted);">${r.unit||'—'}</td>
              <td>${r.by||'—'}</td>
              <td style="color:var(--muted);font-size:11px;">${r.ts ? new Date(r.ts).toLocaleTimeString('en-IN',{hour:'2-digit',minute:'2-digit'}) : '—'}</td>
              <td style="font-size:11px;color:var(--muted);">${r.remarks||'—'}</td>
            </tr>`).join('')}
          </tbody>
        </table></div>
      </div>`;
    });

    wrap.innerHTML = html;
  } catch(e) {
    toast(e.message, 'err');
    wrap.innerHTML = `<div class="empty"><div class="ei">❌</div><div class="et">${e.message}</div></div>`;
  }
}

let _wipData = [];

async function loadWip() {
  const tb = document.getElementById('wip-tb');
  const em = document.getElementById('wip-empty');
  if (tb) tb.innerHTML = `<tr class="lrow"><td colspan="6"><span class="loader"></span></td></tr>`;
  try {
    const d = await api('getDashboard');
    const stocks = d.stocks || [];
    _wipData = stocks
      .filter(s => (s.totalOut || 0) > 0)
      .map(s => ({
        name: s.name, cat: s.cat, unit: s.unit,
        totalOut: s.totalOut || 0,
        dispUsed: s.dispUsed || 0,
        wip: s.wip || 0,
      }))
      .sort((a,b) => b.wip - a.wip);

    const catF = document.getElementById('wip-cat-f');
    if (catF) {
      const cats = [...new Set(_wipData.map(s => s.cat).filter(Boolean))].sort();
      const curVal = catF.value;
      catF.innerHTML = '<option value="">All Categories</option>' + cats.map(c => `<option value="${c}">${c}</option>`).join('');
      if (curVal) catF.value = curVal;
    }

    filterWip();
  } catch(e) { toast(e.message, 'err'); }
}

function filterWip() {
  const tb = document.getElementById('wip-tb');
  const em = document.getElementById('wip-empty');
  const catF = document.getElementById('wip-cat-f');
  const cf = catF ? catF.value : '';
  const fl = _wipData.filter(s => !cf || s.cat === cf);
  if (!fl.length) { if (tb) tb.innerHTML = ''; if (em) em.style.display = 'block'; return; }
  if (em) em.style.display = 'none';
  if (tb) tb.innerHTML = fl.map(s => `<tr>
      <td style="font-weight:600;color:var(--navy);">${s.name}</td>
      <td>${catBadge(s.cat)}</td>
      <td style="color:var(--muted);font-size:12px;">${s.unit||'—'}</td>
      <td style="font-family:var(--mono);color:var(--orange);font-weight:600;">${s.totalOut}</td>
      <td style="font-family:var(--mono);color:var(--green);font-weight:600;">${s.dispUsed}</td>
      <td>
        <span style="font-family:var(--mono);font-weight:800;font-size:16px;color:${s.wip>0?'var(--purple)':'var(--muted)'};">${s.wip}</span>
        ${s.wip > 0 ? `<span style="font-size:10px;color:var(--purple);margin-left:4px;">In Production</span>` : ''}
      </td>
    </tr>`).join('');
}
