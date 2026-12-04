/* IMS — Items · core.js ke globals use karta hai · index.html me isi order me load */

// ── ITEMS ──
async function loadItems() {
  document.getElementById('items-tb').innerHTML = `<tr class="lrow"><td colspan="13"><span class="loader"></span></td></tr>`;
  try {
    const d = await api('getDashboard');
    _stocks = d.stocks || [];
    _items  = _stocks.map(s => s);
    filterItems();
  } catch(e) { toast(e.message, 'err'); }
}

function filterItems() {
  const s  = document.getElementById('item-search').value.toLowerCase();
  const cf = document.getElementById('item-cat-f').value;
  const fl = _items.filter(i =>
    (!s  || i.name.toLowerCase().includes(s)) &&
    (!cf || i.cat === cf)
  );
  const tb = document.getElementById('items-tb');
  const em = document.getElementById('items-empty');
  if (!fl.length) { tb.innerHTML = ''; em.style.display = 'block'; return; }
  em.style.display = 'none';
  tb.innerHTML = fl.map(item => {
    const pct = item.maxL > 0 ? Math.min(100, Math.round(item.currentStock / item.maxL * 100)) : 0;
    const bc  = item.status === 'OK' ? 'var(--green)' : item.status === 'Reorder' ? 'var(--orange)' : 'var(--red)';
    return `<tr>
      <td><div class="item-cell" data-n="${htmlEnc(item.name)}" onclick="viewItem(this.dataset.n)">
        ${item.imgId ? `<img class="item-thumb" src="${imgUrl(item.imgId, 120)}" loading="lazy" alt="">` : `<span class="item-thumb ph">📦</span>`}
        <div>
          <div style="font-weight:600;color:var(--navy);">${item.name}</div>
          ${item.desc ? `<div class="item-desc-mini">${htmlEnc(item.desc)}</div>` : ''}
        </div>
      </div></td>
      <td>${catBadge(item.cat)}</td>
      <td style="color:var(--muted);font-size:12px;">${item.unit || '—'}</td>
      <td style="font-family:var(--mono);">${item.adc || 0}</td>
      <td style="font-family:var(--mono);">${item.lt || 0}d</td>
      <td style="font-family:var(--mono);">${item.sf || 1}</td>
      <td style="font-family:var(--mono);">${item.moq || 0}</td>
      <td style="font-family:var(--mono);">${item.maxL || 0}</td>
      <td style="font-family:var(--mono);color:var(--orange);font-weight:600;">${item.reorderPoint}</td>
      <td>${(item.mit || 0) > 0 ? `<span style="font-family:var(--mono);color:var(--purple);">🚚${item.mit}</span>` : '—'}</td>
      <td>
        <span style="font-family:var(--mono);font-weight:700;font-size:15px;">${item.currentStock}</span>
        <div class="sbw"><div class="sbf" style="width:${pct}%;background:${bc};"></div></div>
      </td>
      <td>${stBadge(item.status)}</td>
      <td style="white-space:nowrap;">
        <button class="btn bg bsm" onclick="editItem('${item.name.replace(/'/g,"\\'")}')">Edit</button>
        <button class="btn bg bsm" onclick="openRename('${item.name.replace(/'/g,"\\'")}')">Rename</button>
        <button class="btn brd bsm" onclick="delItem('${item.name.replace(/'/g,"\\'")}')">Del</button>
      </td>
    </tr>`;
  }).join('');
}
