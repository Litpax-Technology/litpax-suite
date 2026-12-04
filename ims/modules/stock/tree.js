/* IMS — Stock tree view · core.js ke globals use karta hai · index.html me isi order me load */

// ── STOCK TREE VIEW ──
let _stockViewMode = 'table';

function toggleStockView() {
  _stockViewMode = _stockViewMode === 'table' ? 'tree' : 'table';
  const btn = document.getElementById('stock-view-btn');
  if (_stockViewMode === 'tree') {
    btn.textContent = '📋 Table View';
    document.getElementById('stock-table-wrap').style.display = 'none';
    document.getElementById('stock-tree').style.display = 'block';
    renderStockTree(_stocks);
  } else {
    btn.textContent = '🌳 Tree View';
    document.getElementById('stock-table-wrap').style.display = 'block';
    document.getElementById('stock-tree').style.display = 'none';
    filterStock();
  }
}

function parseBrand(item) {
  const noBrandCats = _config.noBrandCats || ['Wire','Consumables','Tools','Packaging'];
  if (noBrandCats.includes(item.cat)) return item.name;
  const parts = item.name.split(' ');
  if (parts.length >= 2) return parts[1];
  return item.cat || 'Other';
}

function renderStockTree(stocks) {
  const wrap = document.getElementById('stock-tree');
  if (!stocks || !stocks.length) {
    wrap.innerHTML = `<div class="empty"><div class="ei">📈</div><div class="et">No data</div></div>`;
    return;
  }
  const tree = {};
  stocks.forEach(s => {
    const cat   = s.cat || 'Other';
    const noBrandCats = ['Wire','Consumables','Tools','Packaging'];
    const brand = noBrandCats.includes(cat) ? '__direct__' : parseBrand(s);
    if (!tree[cat]) tree[cat] = {};
    if (!tree[cat][brand]) tree[cat][brand] = [];
    tree[cat][brand].push(s);
  });
  let html = '';
  const CAT_ORDER = _config.catOrder || ['Cells','BMS','Charger','Nickel/Busbar','Box','Wire','Consumables','Tools','Packaging'];
  const sortedCats = [...Object.keys(tree)].sort((a,b) => {
    const ai = CAT_ORDER.indexOf(a); const bi = CAT_ORDER.indexOf(b);
    if (ai === -1 && bi === -1) return a.localeCompare(b);
    if (ai === -1) return 1; if (bi === -1) return -1;
    return ai - bi;
  });
  sortedCats.forEach(cat => {
    const brands = tree[cat];
    const catTotal  = Object.values(brands).flat().reduce((s,i) => s + i.currentStock, 0);
    const catAlerts = Object.values(brands).flat().filter(i => i.status !== 'OK').length;
    const catItems  = Object.values(brands).flat().length;
    html += `<div class="tree-cat">
      <div class="tree-cat-header" onclick="toggleTree('cat-${cat}')">
        <div class="tree-cat-title">
          <span style="font-size:16px;">${getCatIcon(cat)}</span>
          <h3>${cat}</h3>
          <span class="tree-cat-count">${catItems} models</span>
          ${catAlerts > 0 ? `<span class="badge b-ro">⚠ ${catAlerts}</span>` : '<span class="badge b-ok">✓ OK</span>'}
        </div>
        <div class="tree-cat-meta">
          <span class="tree-cat-stock">${catTotal} total</span>
          <span class="tree-arrow" id="arr-cat-${cat}">▼</span>
        </div>
      </div>
      <div id="cat-${cat}" style="display:none;">`;
    Object.keys(brands).sort().forEach(brand => {
      const models = brands[brand];
      const brandTotal  = models.reduce((s,i) => s + i.currentStock, 0);
      const brandAlerts = models.filter(i => i.status !== 'OK').length;

      if (brand === '__direct__') {
        html += `<div class="tree-brand">
          <div class="tree-model-headers">
            <span>Item</span><span>Unit</span><span>ROP</span><span>Max</span><span>MIT</span><span>Store Stock</span><span>WIP</span><span>Status</span>
          </div>
          <div class="tree-models">
            ${models.map(m => {
              const pct = m.maxL > 0 ? Math.min(100, Math.round(m.currentStock/m.maxL*100)) : 0;
              const bc = m.status==='OK' ? 'var(--green)' : m.status==='Reorder' ? 'var(--orange)' : 'var(--red)';
              return `<div class="tree-model-row">
                <span class="tree-model-name" style="cursor:pointer;" data-n="${htmlEnc(m.name)}" onclick="viewItem(this.dataset.n)">${m.imgId ? '📷 ' : ''}${m.name}</span>
                <span style="color:var(--muted);">${m.unit||'—'}</span>
                <span style="font-family:var(--mono);color:var(--orange);">${m.reorderPoint}</span>
                <span style="font-family:var(--mono);color:var(--navy);">${m.maxL||0}</span>
                <span style="font-family:var(--mono);color:var(--purple);">${m.mit||0}</span>
                <span>
                  <span style="font-family:var(--mono);font-weight:700;font-size:14px;">${m.currentStock}</span>
                  <div style="height:3px;background:var(--border);border-radius:2px;margin-top:3px;width:60px;">
                    <div style="height:100%;width:${pct}%;background:${bc};border-radius:2px;"></div>
                  </div>
                </span>
                <span style="font-family:var(--mono);font-weight:700;font-size:14px;color:${m.wip>0?'var(--purple)':'var(--light)'};">
                  ${m.wip > 0 ? m.wip : '—'}
                </span>
                <span>${stBadge(m.status)}</span>
              </div>`;
            }).join('')}
          </div>
        </div>`;
        return;
      }
      html += `<div class="tree-brand">
        <div class="tree-brand-header" onclick="toggleTree('brand-${cat}-${brand}')">
          <div class="tree-brand-title">
            <span style="font-size:13px;">🏷</span>
            <h4>${brand}</h4>
            <span style="font-size:11px;color:var(--muted);">${models.length} models</span>
            ${brandAlerts > 0 ? `<span class="badge b-ro" style="font-size:9px;">⚠ ${brandAlerts}</span>` : ''}
          </div>
          <div style="display:flex;align-items:center;gap:10px;">
            <span class="tree-brand-stock">${brandTotal}</span>
            <span class="tree-arrow" id="arr-brand-${cat}-${brand}">▼</span>
          </div>
        </div>
        <div id="brand-${cat}-${brand}" style="display:none;">
          <div class="tree-model-headers">
            <span>Model</span><span>Unit</span><span>ROP</span><span>Max</span><span>MIT</span><span>Store Stock</span><span>WIP</span><span>Status</span>
          </div>
          <div class="tree-models">
            ${models.map(m => {
              const pct = m.maxL > 0 ? Math.min(100, Math.round(m.currentStock/m.maxL*100)) : 0;
              const bc = m.status==='OK' ? 'var(--green)' : m.status==='Reorder' ? 'var(--orange)' : 'var(--red)';
              return `<div class="tree-model-row">
                <span class="tree-model-name" style="cursor:pointer;" data-n="${htmlEnc(m.name)}" onclick="viewItem(this.dataset.n)">${m.imgId ? '📷 ' : ''}${m.name}</span>
                <span style="color:var(--muted);">${m.unit||'—'}</span>
                <span style="font-family:var(--mono);color:var(--orange);">${m.reorderPoint}</span>
                <span style="font-family:var(--mono);color:var(--navy);">${m.maxL||0}</span>
                <span style="font-family:var(--mono);color:var(--purple);">${m.mit||0}</span>
                <span>
                  <span style="font-family:var(--mono);font-weight:700;font-size:14px;">${m.currentStock}</span>
                  <div style="height:3px;background:var(--border);border-radius:2px;margin-top:3px;width:60px;">
                    <div style="height:100%;width:${pct}%;background:${bc};border-radius:2px;"></div>
                  </div>
                </span>
                <span style="font-family:var(--mono);font-weight:700;font-size:14px;color:${m.wip>0?'var(--purple)':'var(--light)'};">
                  ${m.wip > 0 ? m.wip : '—'}
                </span>
                <span>${stBadge(m.status)}</span>
              </div>`;
            }).join('')}
          </div>
        </div>
      </div>`;
    });
    html += `</div></div>`;
  });
  wrap.innerHTML = html;
}

function toggleTree(id) {
  const el = document.getElementById(id);
  const arr = document.getElementById('arr-' + id);
  if (!el) return;
  if (el.style.display === 'none') { el.style.display = 'block'; if (arr) arr.classList.add('open'); }
  else { el.style.display = 'none'; if (arr) arr.classList.remove('open'); }
}

function getCatIcon(cat) {
  const icons = {'Cells':'🔋','BMS':'⚡','Charger':'🔌','Nickel/Busbar':'🪙','Box':'📦','Wire':'🔩','Consumables':'🧰','Tools':'🔧','Packaging':'📦'};
  return icons[cat] || '📦';
}
