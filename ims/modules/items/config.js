/* IMS — Category / brand config · core.js ke globals use karta hai · index.html me isi order me load */

// ── CATEGORY / BRAND CONFIG ──
let _config = {
  categories:  ['Cells','BMS','Charger','Nickel/Busbar','Box','Wire','Consumables','Tools','Packaging'],
  brands:      { 'Cells':['DMEGC','EVE','CATL','Other'], 'BMS':['JK','JBD','Daly','Solar','Other'], 'Charger':['Charge Q','Litpax','Indian','AXIOM','SHAKTI','XSTRONG POWER','Other'], 'Nickel/Busbar':['Nickel','Busbar'], 'Box':['Prismatic','Cylindrical','Other'], 'Wire':['—'], 'Consumables':['—'], 'Tools':['—'], 'Packaging':['—'] },
  units:       ['Pcs','Kg','g','L','ml','Roll','Set','m','Bucket','Meter'],
  departments: ['Volt Wing','Ampere Wing','Volt x Ampere Wing','Mega Grid','Cathodic Wing','Future Cell','Phoenix Wing','Other'],
  catUnits:    { 'Cells':'Pcs','BMS':'Pcs','Charger':'Pcs','Nickel/Busbar':'Kg','Box':'Pcs','Wire':'m','Consumables':'Pcs','Tools':'Pcs','Packaging':'Pcs' },
  catOrder:    ['Cells','BMS','Charger','Nickel/Busbar','Box','Wire','Consumables','Tools','Packaging'],
  noBrandCats: ['Wire','Consumables','Tools','Packaging'],
};

const CAT_BRANDS = new Proxy({}, { get: (_, k) => _config.brands[k] });
const CAT_UNITS  = new Proxy({}, { get: (_, k) => _config.catUnits[k] });

async function loadConfig() {
  try {
    const cfg = await api('getConfig');
    if (cfg && Array.isArray(cfg.catOrder) && cfg.catOrder.length) {
      _config = { ..._config, ...cfg };
    }
    applyConfigToUI();
  } catch(e) {
    applyConfigToUI();
  }
}

function applyConfigToUI() {
  const catGrid = document.getElementById('cat-grid');
  if (catGrid) {
    const icons = { 'BMS':'⚡','Cells':'🔋','Charger':'🔌','Wire':'🔩','Nickel/Busbar':'🪙','Box':'📦','Consumables':'🧰','Tools':'🔧','Packaging':'📦' };
    catGrid.innerHTML = _config.catOrder.map(cat =>
      `<button type="button" class="cat-btn" onclick="selectCat('${cat}')">${icons[cat]||'📦'} ${cat}</button>`
    ).join('');
  }

  document.querySelectorAll('.unit-select').forEach(sel => {
    const cur = sel.value;
    sel.innerHTML = _config.units.map(u => `<option value="${u}">${u}</option>`).join('');
    if (cur) sel.value = cur;
  });

  const catOpts = `<option value="">All Categories</option>` +
    _config.catOrder.map(c => `<option>${c}</option>`).join('');
  document.querySelectorAll('.cat-filter-select').forEach(sel => {
    const cur = sel.value;
    sel.innerHTML = catOpts;
    if (cur) sel.value = cur;
  });

  const catOptsNoAll = _config.catOrder.map(c => `<option>${c}</option>`).join('');
  document.querySelectorAll('.cat-select').forEach(sel => {
    const cur = sel.value;
    sel.innerHTML = `<option value="">-- Select Category --</option>` + catOptsNoAll;
    if (cur) sel.value = cur;
  });

  const deptOpts = `<option value="">-- Select --</option>` +
    _config.departments.map(d => `<option>${d}</option>`).join('');
  document.querySelectorAll('.dept-select').forEach(sel => {
    const cur = sel.value;
    sel.innerHTML = deptOpts;
    if (cur) sel.value = cur;
  });
}

let _selCat = '', _selBrand = '';

function selectCat(cat) {
  _selCat = cat; _selBrand = '';
  document.querySelectorAll('.cat-btn').forEach(b => b.classList.remove('active'));
  event.target.classList.add('active');
  const brands = (_config.brands[cat] || ['Other']);
  const brandGrid = document.getElementById('brand-grid');
  const brandCustom = document.getElementById('f-brand-custom');
  const noBrandCats = _config.noBrandCats || ['Wire','Consumables','Tools','Packaging'];

  if (brands.length === 1 && brands[0] === '—' || noBrandCats.includes(cat)) {
    document.getElementById('brand-section').style.display = 'none';
    document.getElementById('model-section').style.display = 'block';
    document.getElementById('item-details').style.display = 'block';
    const unitSel = document.getElementById('f-unit');
    if (unitSel) unitSel.value = CAT_UNITS[cat] || 'Pcs';
    _selBrand = cat;
    updItemName();
  } else {
    brandGrid.innerHTML = brands.map(b =>
      `<button type="button" class="brand-btn" onclick="selectBrand('${b}')">${b}</button>`
    ).join('');
    brandCustom.style.display = 'none';
    document.getElementById('brand-section').style.display = 'block';
    document.getElementById('model-section').style.display = 'none';
    document.getElementById('item-details').style.display = 'none';
    document.getElementById('name-preview').style.display = 'none';
  }
}

function selectBrand(brand) {
  _selBrand = brand;
  document.querySelectorAll('.brand-btn').forEach(b => b.classList.remove('active'));
  event.target.classList.add('active');
  const brandCustom = document.getElementById('f-brand-custom');
  if (brand === 'Other') { brandCustom.style.display = 'block'; brandCustom.focus(); }
  else brandCustom.style.display = 'none';
  document.getElementById('model-section').style.display = 'block';
  document.getElementById('item-details').style.display = 'block';
  const unitSel = document.getElementById('f-unit');
  if (unitSel) unitSel.value = CAT_UNITS[_selCat] || 'Pcs';
  updROP();
  updItemName();
}

function updItemName() {
  const brand = _selBrand === 'Other'
    ? (document.getElementById('f-brand-custom').value.trim() || 'Other')
    : _selBrand;
  const model = (document.getElementById('f-model').value || '').trim();
  let name = '';
  if ((_config.noBrandCats || ['Wire','Consumables','Tools','Packaging']).includes(_selCat)) {
    name = model || _selCat;
  } else {
    name = [_selCat, brand, model].filter(Boolean).join(' ');
  }
  const preview = document.getElementById('f-name-preview');
  const nameInput = document.getElementById('f-name');
  const namePreviewDiv = document.getElementById('name-preview');
  if (name && model) {
    preview.textContent = name;
    if (nameInput) nameInput.value = name;
    namePreviewDiv.style.display = 'block';
  } else {
    namePreviewDiv.style.display = 'none';
  }
}

function openItemModal(name) {
  _editItemName = name || null;
  _selCat = ''; _selBrand = '';
  if (name) {
    const item = _items.find(i => i.name === name);
    if (!item) return;
    document.getElementById('im-title').textContent = 'Edit Item';
    document.getElementById('cat-grid').style.display = 'none';
    document.getElementById('brand-section').style.display = 'none';
    document.getElementById('model-section').style.display = 'none';
    document.getElementById('name-preview').style.display = 'block';
    document.getElementById('item-details').style.display = 'block';
    document.getElementById('f-name-preview').textContent = item.name;
    document.getElementById('f-name').value = item.name;
    document.getElementById('f-unit').value  = item.unit || 'Pcs';
    document.getElementById('f-adc').value   = item.adc || 0;
    document.getElementById('f-lt').value    = item.lt || 0;
    document.getElementById('f-sf').value    = item.sf || 1.2;
    document.getElementById('f-mit').value   = item.mit || 0;
    document.getElementById('f-remarks').value = item.remarks || '';
    setItemImgFields(item);
  } else {
    document.getElementById('im-title').textContent = 'Add Item';
    document.getElementById('cat-grid').style.display = 'grid';
    document.getElementById('brand-section').style.display = 'none';
    document.getElementById('model-section').style.display = 'none';
    document.getElementById('name-preview').style.display = 'none';
    document.getElementById('item-details').style.display = 'none';
    document.querySelectorAll('.cat-btn').forEach(b => b.classList.remove('active'));
    document.getElementById('f-model').value   = '';
    document.getElementById('f-adc').value     = '0';
    document.getElementById('f-lt').value      = '0';
    document.getElementById('f-sf').value      = '1.2';
    document.getElementById('f-mit').value     = '0';
    document.getElementById('f-remarks').value = '';
    setItemImgFields(null);
  }
  updROP();
  document.getElementById('item-modal').classList.add('open');
}
function editItem(name) { openItemModal(name); }

function updROP() {
  const a   = Number(document.getElementById('f-adc').value) || 0;
  const l   = Number(document.getElementById('f-lt').value)  || 0;
  const s   = Number(document.getElementById('f-sf').value)  || 1;
  const u   = document.getElementById('f-unit').value || 'units';
  const max = Math.ceil(a * l * s);
  const rop = Math.ceil(max / 2);
  document.getElementById('f-max-val').value = max;
  document.getElementById('f-rop-val').value = rop;
  document.getElementById('rop-prev').innerHTML = `
    <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:10px;margin-top:4px;">
      <div>
        <div style="font-size:10px;color:var(--muted);margin-bottom:2px;">MAX LEVEL</div>
        <div style="font-family:var(--mono);font-size:18px;font-weight:700;color:var(--green);">${max} <span style="font-size:11px;">${u}</span></div>
        <div style="font-size:10px;color:var(--muted);">${a} × ${l} × ${s}</div>
      </div>
      <div>
        <div style="font-size:10px;color:var(--muted);margin-bottom:2px;">REORDER POINT (AUTO)</div>
        <div style="font-family:var(--mono);font-size:18px;font-weight:700;color:var(--accent);">${rop} <span style="font-size:11px;">${u}</span></div>
        <div style="font-size:10px;color:var(--muted);">= Max ÷ 2</div>
      </div>
      <div>
        <div style="font-size:10px;color:var(--muted);margin-bottom:2px;">MOQ</div>
        <input class="inp" id="f-moq" type="number" min="0" placeholder="Enter MOQ" style="font-family:var(--mono);font-size:14px;font-weight:700;margin-top:2px;">
      </div>
    </div>`;
}

async function saveItem() {
  const name = (document.getElementById('f-name').value || '').trim();
  if (!name) { toast('Please select Category → Brand → Model first', 'err'); return; }
  const btn = document.getElementById('im-btn');
  btn.disabled = true; btn.textContent = 'Saving...';
  const adc  = Number(document.getElementById('f-adc').value) || 0;
  const lt   = Number(document.getElementById('f-lt').value)  || 0;
  const sf   = Number(document.getElementById('f-sf').value)  || 1.2;
  const maxL = Number(document.getElementById('f-max-val').value) || Math.ceil(adc * lt * sf);
  const rop  = Number(document.getElementById('f-rop-val').value) || Math.ceil(maxL / 2);
  const moqEl = document.getElementById('f-moq');
  const moq  = moqEl && moqEl.value ? Number(moqEl.value) : rop;
  const payload = {
    name, cat: _selCat || (_editItemName && (_items.find(i=>i.name===_editItemName)||{}).cat) || 'Other',
    unit: document.getElementById('f-unit').value,
    adc, lt, sf, moq, maxL,
    mit:  Number(document.getElementById('f-mit').value) || 0,
    remarks: document.getElementById('f-remarks').value,
    desc:    (document.getElementById('f-desc') || {}).value || '',
  };
  if (_editItemName) payload.originalName = _editItemName;
  try {
    await api(_editItemName ? 'updateItem' : 'addItem', payload);
    let imgErr = '';
    const imgFile = document.getElementById('f-img')?.files?.[0];
    if (imgFile) {
      btn.textContent = 'Photo upload...';
      try {
        const data = await compressImage(imgFile);
        await api('uploadItemImage', { name, data, mime: 'image/jpeg' });
      } catch (ie) { imgErr = ie.message; }
    }
    if (imgErr) toast('Item saved, but the photo failed: ' + imgErr, 'warn');
    else toast(_editItemName ? 'Item updated ✓' : 'Item added ✓', 'ok');
    closeM('item-modal');
    _items = []; _stocks = [];
    loadItems();
    loadDash();
  } catch(e) { toast(e.message, 'err'); }
  finally { btn.disabled = false; btn.textContent = 'Save Item'; }
}

async function delItem(name) {
  if (!confirm(`Delete "${name}"?`)) return;
  try {
    await api('deleteItem', { name });
    toast('Deleted', 'err');
    _items = []; _stocks = [];
    loadItems();
  } catch(e) { toast(e.message, 'err'); }
}

function openRename(name) {
  document.getElementById('rn-old').value = name;
  document.getElementById('rn-new').value = name;
  document.getElementById('rename-modal').classList.add('open');
}

async function saveRename() {
  const oldName = document.getElementById('rn-old').value.trim();
  const newName = document.getElementById('rn-new').value.trim();
  if (!newName)            { toast('Enter the new name', 'err'); return; }
  if (oldName === newName) { toast('Same name — nothing to change', 'warn'); return; }
  const btn = document.getElementById('rn-btn');
  btn.disabled = true; btn.textContent = 'Renaming...';
  try {
    const r = await api('renameItemEverywhere', { oldName, newName });
    toast(`✓ Renamed — updated in ${r.cellsUpdated} places`, 'ok');
    closeM('rename-modal');
    _items = []; _stocks = [];
    loadItems();
  } catch(e) { toast(e.message, 'err'); }
  finally { btn.disabled = false; btn.textContent = 'Rename Everywhere'; }
}
