/* IMS — Opening stock · core.js ke globals use karta hai · index.html me isi order me load */

// ============================================================
// OPENING STOCK
// ============================================================
let _openingData = [];

async function loadOpeningStock() {
  document.getElementById('opening-tb').innerHTML = `<tr class="lrow"><td colspan="5"><span class="loader"></span></td></tr>`;
  try {
    if (!_items.length) {
      const d = await api('getDashboard');
      _stocks = d.stocks || []; _items = _stocks;
    }
    _openingData = await api('getOpeningStock');
    filterOpeningStock();
  } catch(e) { toast(e.message, 'err'); }
}

function filterOpeningStock() {
  const cat = (document.getElementById('opening-cat-f') || {}).value || '';
  const openMap = {};
  _openingData.forEach(o => { openMap[o.name] = o; });

  const filtered = cat ? _items.filter(i => i.cat === cat) : _items;
  const countEl = document.getElementById('opening-count');
  if (countEl) countEl.textContent = filtered.length ? `${filtered.length} items` : '';

  const safeId = (name) => name.replace(/[^a-zA-Z0-9]/g, '_');
  const tb = document.getElementById('opening-tb');

  if (!filtered.length) {
    tb.innerHTML = '<tr><td colspan="5" style="text-align:center;padding:20px;color:var(--muted);">No items in this category</td></tr>';
    return;
  }

  tb.innerHTML = filtered.map(item => {
    const existing = openMap[item.name] || {};
    const sid = safeId(item.name);
    const isLocked = existing.qty !== undefined && existing.qty !== '';

    const lockedStyle = 'background:var(--s2);color:var(--muted);cursor:not-allowed;';
    const lockedAttr  = 'readonly onclick="toast(\'Opening stock is locked — it cannot be changed\',\'warn\')"';

    return `<tr>
      <td style="font-weight:600;color:var(--navy);">
        ${item.name} <span style="font-size:10px;color:var(--muted);">${item.unit||''}</span>
        ${isLocked ? '<span class="badge b-ok" style="font-size:9px;margin-left:4px;">🔒 Locked</span>' : ''}
      </td>
      <td><input class="inp" id="sku-${sid}" value="${existing.sku||''}" placeholder="SKU001"
        style="width:100px;${isLocked ? lockedStyle : ''}" ${isLocked ? lockedAttr : ''}></td>
      <td style="color:var(--muted);font-size:12px;">${item.unit||'—'}</td>
      <td><input class="inp" id="op-${sid}" type="number" min="0" value="${existing.qty||0}"
        style="width:110px;font-family:var(--mono);font-weight:600;${isLocked ? lockedStyle : ''}" ${isLocked ? lockedAttr : ''}></td>
      <td><input class="inp" id="rem-${sid}" value="${existing.remarks||''}" placeholder="Optional"
        style="width:150px;${isLocked ? lockedStyle : ''}" ${isLocked ? lockedAttr : ''}></td>
    </tr>`;
  }).join('');
}

async function saveOpeningStock() {
  if (!_items.length) { toast('Items not loaded', 'err'); return; }
  const safeId = (name) => name.replace(/[^a-zA-Z0-9]/g, '_');
  const items = _items.map(item => {
    const key = safeId(item.name);
    return {
      name: item.name,
      sku:  (document.getElementById('sku-'+key)||{}).value || '',
      qty:  Number((document.getElementById('op-'+key)||{}).value) || 0,
      unit: item.unit || '',
      remarks: (document.getElementById('rem-'+key)||{}).value || '',
    };
  }).filter(i => i.qty > 0 || i.sku);
  if (!items.length) { toast('No data entered', 'warn'); return; }
  try {
    await api('setOpeningStock', { items });
    toast(`Opening stock saved ✓ — ${items.length} items`, 'ok');
    _stocks = []; _items = [];
    loadDash();
  } catch(e) { toast(e.message, 'err'); }
}
