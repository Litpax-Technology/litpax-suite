/* IMS — Settings (category, brand, unit) · core.js ke globals use karta hai · index.html me isi order me load */

// ── Settings (Admin): category, brand, unit ──
let _setCats  = [];
let _setDirty = false;
async function loadSettings() {
  document.getElementById('set-list').innerHTML = `<div class="empty"><div class="ei">⏳</div><div class="et">Loading...</div></div>`;
  await loadConfig();
  if (!_stocks.length) { try { _stocks = await api('getStockSummary'); } catch (e) { toast(e.message, 'err'); } }
  _setCats = (_config.catOrder || []).map(c => ({
    name: c,
    brands: [...(_config.brands[c] || ['Other'])],
    unit: _config.catUnits[c] || 'Pcs',
    noBrand: (_config.noBrandCats || []).includes(c),
    isNew: false,
  }));
  _setDirty = false;
  document.getElementById('set-new-unit').innerHTML = _config.units.map(u => `<option>${htmlEnc(u)}</option>`).join('');
  renderSettings();
}
function renderSettings() {
  const wrap = document.getElementById('set-list');
  setEl('set-dirty', _setDirty ? '● Unsaved changes' : '');
  if (!_setCats.length) { wrap.innerHTML = `<div class="empty"><div class="et">No categories</div></div>`; return; }
  const unitOpts = sel => [...new Set([..._config.units, sel])]
    .map(u => `<option ${u === sel ? 'selected' : ''}>${htmlEnc(u)}</option>`).join('');

  wrap.innerHTML = _setCats.map((c, i) => {
    const used = setCatUse(c.name);
    const chips = c.noBrand
      ? `<span style="font-size:11px;color:var(--muted);">No brand — the item name is taken from the model</span>`
      : c.brands.map((b, j) => {
          const bu = setBrandUse(c.name, b);
          return `<span class="set-chip">${htmlEnc(b)}${bu ? ` <b>${bu}</b>` : ''}<button type="button" onclick="setDelBrand(${i},${j})" ${bu ? 'disabled title="This brand has items"' : ''}>✕</button></span>`;
        }).join('') +
        `<span class="set-add"><input class="inp" id="set-b-${i}" placeholder="+ Brand" onkeydown="if(event.key==='Enter')setAddBrand(${i})"><button type="button" class="btn bg bsm" onclick="setAddBrand(${i})">Add</button></span>`;
    return `<div class="set-row">
      <div class="set-move">
        <button type="button" onclick="setMove(${i},-1)" ${i === 0 ? 'disabled' : ''}>▲</button>
        <button type="button" onclick="setMove(${i},1)" ${i === _setCats.length - 1 ? 'disabled' : ''}>▼</button>
      </div>
      <div class="set-main">
        <div class="set-head">
          <span class="set-name">${getCatIcon(c.name)} ${htmlEnc(c.name)}</span>
          ${c.isNew ? '<span class="badge b-dep">New</span>' : ''}
          <span style="font-size:11px;color:var(--muted);">${used} items</span>
          <select class="inp" style="width:95px;font-size:12px;padding:4px 8px;" onchange="setUnit(${i},this.value)">${unitOpts(c.unit)}</select>
          <label style="font-size:12px;display:flex;align-items:center;gap:4px;"><input type="checkbox" ${c.noBrand ? 'checked' : ''} onchange="setNoBrand(${i},this.checked)"> No brand</label>
          <button type="button" class="btn brd bsm" style="margin-left:auto;" onclick="setDelCat(${i})" ${used ? 'disabled title="This category has items"' : ''}>Delete</button>
        </div>
        <div class="set-chips">${chips}</div>
      </div>
    </div>`;
  }).join('');
}
function setMark() { _setDirty = true; renderSettings(); }
function setMove(i, d) {
  const j = i + d;
  if (j < 0 || j >= _setCats.length) return;
  [_setCats[i], _setCats[j]] = [_setCats[j], _setCats[i]];
  setMark();
}
function setUnit(i, v)    { _setCats[i].unit = v; setMark(); }
function setNoBrand(i, v) { _setCats[i].noBrand = v; if (!_setCats[i].brands.length) _setCats[i].brands = ['Other']; setMark(); }
function setAddBrand(i) {
  const v = (document.getElementById('set-b-' + i).value || '').trim();
  if (!v) return;
  if (v.includes(',')) { toast('Brand name cannot contain a comma', 'err'); return; }
  const c = _setCats[i];
  if (c.brands.some(b => b.toLowerCase() === v.toLowerCase())) { toast(`${v} already exists`, 'warn'); return; }
  const oi = c.brands.indexOf('Other');              // 'Other' hamesha aakhir me rahe
  if (oi === -1) c.brands.push(v); else c.brands.splice(oi, 0, v);
  setMark();
  setTimeout(() => { const n = document.getElementById('set-b-' + i); if (n) n.focus(); }, 0);
}
function setDelBrand(i, j) {
  const c = _setCats[i];
  if (setBrandUse(c.name, c.brands[j])) { toast('This brand has items — it cannot be removed', 'err'); return; }
  c.brands.splice(j, 1);
  setMark();
}
function setBrandUse(cat, brand) {
  const pre = (cat + ' ' + brand + ' ').toLowerCase();
  return _stocks.filter(s => s.cat === cat && s.name.toLowerCase().startsWith(pre)).length;
}
function setCatUse(cat) { return _stocks.filter(s => s.cat === cat).length; }
function setAddCat() {
  const name = document.getElementById('set-new-name').value.trim();
  if (!name) { toast('Enter a category name', 'err'); return; }
  if (name.includes(',')) { toast('Name cannot contain a comma', 'err'); return; }
  if (_setCats.some(c => c.name.toLowerCase() === name.toLowerCase())) { toast(`${name} already exists`, 'warn'); return; }
  _setCats.push({
    name, brands: ['Other'],
    unit: document.getElementById('set-new-unit').value || 'Pcs',
    noBrand: document.getElementById('set-new-nobrand').checked,
    isNew: true,
  });
  document.getElementById('set-new-name').value = '';
  document.getElementById('set-new-nobrand').checked = false;
  setMark();
}
function setDelCat(i) {
  const c = _setCats[i];
  if (setCatUse(c.name)) { toast('This category has items — it cannot be deleted', 'err'); return; }
  if (!confirm(`Remove the "${c.name}" category?`)) return;
  _setCats.splice(i, 1);
  setMark();
}
async function saveSettings() {
  // Suite ka Admin login hi kaafi hai — alag PIN nahi
  const btn = document.getElementById('set-save-btn');
  btn.disabled = true; btn.textContent = 'Saving...';
  try {
    const r = await api('saveConfig', {
      categories: _setCats.map(c => ({ name: c.name, brands: c.brands, unit: c.unit, noBrand: c.noBrand })),
    });
    toast(`Settings saved ✓ — ${r.count} categories`, 'ok');
    await loadSettings();               // loadConfig → saare dropdown bhi refresh
  } catch (e) { toast(e.message, 'err'); }
  finally { btn.disabled = false; btn.textContent = '💾 Save Changes'; }
}

async function openOutwardModal(pre) {
  pre = pre || {};
  _diaryCommitIds = pre.diaryIds || [];
  _reqIds.outward = newReqId();
  document.getElementById('out-date').value     = today();
  document.getElementById('out-dept').value     = pre.department || '';
  issuedFill('out-issuedto', pre.issuedTo || '');
  document.getElementById('out-by').value       = byName('Store');
  handledFill('out-handled');
  document.getElementById('out-remarks').value  = pre.remarks || '';
  const prod = document.querySelector('input[name="out-purpose"][value="Production"]');
  if (prod) prod.checked = true;
  resetOutPhotos();
  document.getElementById('out-rows').innerHTML =
    '<div style="padding:12px 4px;font-size:12px;color:var(--muted);"><span class="loader"></span> Loading stock...</div>';
  document.getElementById('outward-modal').classList.add('open');
  if (!_stocks.length) {
    try { _stocks = await api('getStockSummary'); _items = _stocks; }
    catch (e) { toast(e.message, 'err'); }
  }
  if (pre.rows && pre.rows.length) {            // Diary ke outward drafts
    _outRows = pre.rows.map(r => {
      const st = _stocks.find(x => x.name === r.item);
      return { cat: st ? st.cat : '', item: st ? st.name : r.item, qty: r.qty };
    });
  } else {
    const s = pre.itemName ? _stocks.find(x => x.name === pre.itemName) : null;
    _outRows = [{ cat: s ? s.cat : '', item: s ? s.name : '', qty: pre.qty || '' }];
  }
  renderOutRows();
}

async function saveOutward() {
  const department = document.getElementById('out-dept').value;
  if (!department) { toast('Select a department', 'err'); return; }
  const rows = _outRows.filter(r => r.item || String(r.qty).trim() !== '');
  if (!rows.length) { toast('Add at least one item', 'err'); return; }

  const seen = new Set();
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i], q = Number(r.qty) || 0;
    if (!r.item)          { toast(`Row ${i + 1}: select an item`, 'err'); return; }
    if (q <= 0)           { toast(`${r.item}: enter a valid qty`, 'err'); return; }
    if (seen.has(r.item)) { toast(`${r.item} is added twice`, 'err'); return; }
    seen.add(r.item);
    const s = _stocks.find(x => x.name === r.item);
    if (s && q > s.currentStock) { toast(`${r.item}: only ${s.currentStock} ${s.unit || ''} available`, 'err'); return; }
  }

  const btn = document.getElementById('out-btn');
  btn.disabled = true; btn.textContent = 'Saving...';
  try {
    const photoIds = [];
    for (let i = 0; i < _outPhotos.length; i++) {
      btn.textContent = `Photo ${i + 1}/${_outPhotos.length} upload...`;
      const data = await compressImage(_outPhotos[i].file, 1200, 0.75);
      const up = await api('uploadOutwardPhoto', { data, mime: 'image/jpeg' });
      photoIds.push(up.id);
    }
    btn.textContent = 'Saving...';
    const res = await api('addOutwardBulk', {
      reqId:    _reqIds.outward,
      department,
      purpose:  document.querySelector('input[name="out-purpose"]:checked')?.value || 'Production',
      issuedTo: issuedName('out-issuedto'),
      issuedToId: issuedId('out-issuedto'),
      by:       document.getElementById('out-by').value || byName('Store'),
      handledBy: document.getElementById('out-handled').value,
      remarks:  document.getElementById('out-remarks').value,
      photos:   photoIds.join(','),
      items:    rows.map(r => ({ itemName: r.item, qty: Number(r.qty) })),
    });
    toast(`Outward saved ✓ — ${res.count} items`, 'ok');
    if (_diaryCommitIds.length) {
      try { await api('markDiaryDone', { ids: _diaryCommitIds, batchId: res.batchId }); }
      catch (e) { toast('Outward saved, but the Diary was not updated — refresh the Diary', 'warn'); }
      _diaryCommitIds = [];
      loadDiary();
    }
    closeM('outward-modal');
    resetOutPhotos();
    _stocks = [];
    loadOutward();
    loadDash();
  } catch (e) { toast(e.message, 'err'); }
  finally { btn.disabled = false; btn.textContent = 'Save Outward'; }
}
