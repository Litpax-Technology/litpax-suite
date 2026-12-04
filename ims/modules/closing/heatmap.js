/* IMS — Monthly stock heatmap · core.js ke globals use karta hai · index.html me isi order me load */

// ── MONTHLY STOCK HEATMAP ──
async function loadHeatmapItems() { /* not needed */ }

async function genHeatmap() {
  const month = document.getElementById('hm-month').value;
  const cat   = (document.getElementById('hm-cat') || {}).value || '';
  const wrap  = document.getElementById('hm-content');

  if (!month) { toast('Select a month', 'err'); return; }

  wrap.innerHTML = `<div class="empty"><div class="ei">⏳</div><div class="et">Calculating${cat ? ' — '+cat : ' all items'}...</div></div>`;

  try {
    if (!_stocks.length) _stocks = await api('getStockSummary');

    const data = await api('getMonthlyStockAll', { month });

    const days  = data.days;
    const items = cat
      ? data.items.filter(i => { const s = _stocks.find(x => x.name === i.name); return s ? s.cat === cat : false; })
      : data.items;

    if (!days.length || !items.length) {
      wrap.innerHTML = `<div class="empty"><div class="ei">📭</div><div class="et">No data</div></div>`;
      return;
    }

    const monthName = new Date(month + '-01').toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });

    function getColor(stock, maxL) {
      if (stock === null || stock === undefined) return { bg: '#f3f4f6', text: '#d1d5db' };
      if (stock === 0) return { bg: '#f3f4f6', text: '#9ca3af' };
      if (maxL <= 0) return { bg: '#e5e7eb', text: '#6b7280' };
      const pct = stock / maxL * 100;
      if (stock > maxL) return { bg: '#7c3aed', text: '#fff' };
      if (pct >= 66)    return { bg: '#f97316', text: '#fff' };
      if (pct >= 33)    return { bg: '#eab308', text: '#1a1a1a' };
      return              { bg: '#ef4444', text: '#fff' };
    }

    const dateLabels = days.map(d => {
      const dt = new Date(d + 'T00:00:00');
      return { date: d, day: dt.getDate(), dow: dt.toLocaleDateString('en-IN', { weekday: 'short' }) };
    });

    let html = `
      <div class="card">
        <div class="ch" style="background:linear-gradient(90deg,#f8faff,#f0f4ff);">
          <h2>📅 ${monthName} — All Items Stock Heatmap</h2>
          <span style="font-size:11px;color:var(--muted);">${items.length} items · ${days.length} days</span>
        </div>
        <div style="padding:16px 18px;overflow-x:auto;">
          <table style="border-collapse:collapse;font-size:11px;width:100%;">
            <thead>
              <tr>
                <th style="text-align:left;padding:6px 10px;background:var(--s2);border:1px solid var(--border);min-width:160px;font-size:10px;color:var(--muted);text-transform:uppercase;letter-spacing:.7px;position:sticky;left:0;z-index:2;">Item</th>
                <th style="padding:6px 8px;background:var(--s2);border:1px solid var(--border);min-width:60px;font-size:10px;color:var(--muted);text-transform:uppercase;letter-spacing:.7px;text-align:center;">Max</th>
                ${dateLabels.map(dl => `
                  <th style="padding:4px 2px;background:var(--s2);border:1px solid var(--border);min-width:38px;text-align:center;">
                    <div style="font-size:9px;color:var(--muted);">${dl.dow}</div>
                    <div style="font-size:11px;font-weight:700;color:var(--navy);">${dl.day}</div>
                  </th>`).join('')}
              </tr>
            </thead>
            <tbody>
              ${items.map(item => `
                <tr>
                  <td style="padding:5px 10px;border:1px solid var(--border);font-weight:600;color:var(--navy);font-size:12px;white-space:nowrap;background:#fff;position:sticky;left:0;z-index:1;">${item.name}</td>
                  <td style="padding:5px 8px;border:1px solid var(--border);text-align:center;font-family:var(--mono);font-size:11px;font-weight:700;color:var(--orange);background:#fffbf5;">${item.maxL || '—'}</td>
                  ${item.closings.map(stock => {
                    const c = getColor(stock, item.maxL);
                    const label = stock === null || stock === undefined ? '—' : stock;
                    return `<td style="padding:0;border:1px solid rgba(0,0,0,.06);">
                      <div style="background:${c.bg};color:${c.text};font-family:var(--mono);font-size:11px;font-weight:700;text-align:center;padding:6px 2px;min-height:32px;display:flex;align-items:center;justify-content:center;" title="${item.name}: ${label} ${item.unit}">
                        ${label}
                      </div>
                    </td>`;
                  }).join('')}
                </tr>`).join('')}
            </tbody>
          </table>
        </div>
      </div>`;

    wrap.innerHTML = html;
  } catch(e) {
    toast(e.message, 'err');
    wrap.innerHTML = `<div class="empty"><div class="ei">❌</div><div class="et">${e.message}</div></div>`;
  }
}

async function populateBomSelect(id) {
  const sel = document.getElementById(id);
  try {
    if (!_boms.length) _boms = await api('getBomModels');
    const list = _boms.filter(b => b.source === 'Master' && b.active === 'YES');
    sel.innerHTML = list.map(b => `<option value="${htmlEnc(b.bomName)}">${b.bomName}${b.alias ? ' — ' + b.alias : ''}</option>`).join('');
    if (list.length) updDispatchPreview();
  } catch(e) {
    sel.innerHTML = '<option>No BOM models found</option>';
  }
}

function closeM(id) { document.getElementById(id).classList.remove('open'); }

let _tt;
function toast(msg, type) {
  const t = document.getElementById('toast');
  t.innerHTML = `<span>${type === 'ok' ? '✓' : type === 'err' ? '✕' : '!'}</span> ${msg}`;
  t.className = `show ${type || 'ok'}`;
  clearTimeout(_tt);
  _tt = setTimeout(() => t.className = '', 3500);
}
