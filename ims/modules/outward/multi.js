/* IMS — Outward: kai items + photo · core.js ke globals use karta hai · index.html me isi order me load */

// ── Outward: kai items + photo ──
let _outRows   = [];
let _outPhotos = [];
function outCatOpts(sel) {
  const cats = (_config.catOrder && _config.catOrder.length)
    ? _config.catOrder : [...new Set(_stocks.map(s => s.cat).filter(Boolean))];
  return '<option value="">-- Category --</option>' +
    cats.map(c => `<option value="${htmlEnc(c)}" ${c === sel ? 'selected' : ''}>${htmlEnc(c)}</option>`).join('');
}
function outItemOpts(cat, sel) {
  if (!cat) return '<option value="">-- Select Category first --</option>';
  return '<option value="">-- Select Item --</option>' +
    _stocks.filter(s => s.cat === cat)
      .sort((a, b) => a.name.localeCompare(b.name))
      .map(s => `<option value="${htmlEnc(s.name)}" ${s.name === sel ? 'selected' : ''}>${htmlEnc(s.name)}</option>`).join('');
}
function renderOutRows() {
  const wrap = document.getElementById('out-rows');
  if (!wrap) return;
  const single = _outRows.length === 1;
  wrap.innerHTML = _outRows.map((r, i) => `
    <div class="out-row">
      <select class="inp" onchange="setOutCat(${i}, this.value)">${outCatOpts(r.cat)}</select>
      <select class="inp" onchange="setOutItem(${i}, this.value)">${outItemOpts(r.cat, r.item)}</select>
      <input class="inp" type="number" min="0" step="any" placeholder="Qty" value="${htmlEnc(r.qty)}"
        oninput="setOutQty(${i}, this.value)" style="font-family:var(--mono);font-weight:600;">
      <button type="button" class="btn brd bsm" onclick="removeOutRow(${i})" ${single ? 'disabled style="opacity:.35;"' : ''}>✕</button>
      <div class="out-row-info" id="out-info-${i}"></div>
    </div>`).join('');
  updAllOutInfo();
}
function updOutRowInfo(i) {
  const el = document.getElementById('out-info-' + i);
  const r  = _outRows[i];
  if (!el || !r) return;
  if (!r.item) { el.innerHTML = ''; return; }
  const s = _stocks.find(x => x.name === r.item);
  if (!s) { el.innerHTML = '<span style="color:var(--red);">Item not found in stock</span>'; return; }
  const q   = Number(r.qty) || 0;
  const dup = _outRows.some((x, j) => j !== i && x.item === r.item);
  let h = `Available: <b style="color:var(--navy);font-family:var(--mono);">${s.currentStock} ${htmlEnc(s.unit || '')}</b>`;
  if (s.imgId) h += ` · <span style="color:var(--accent);cursor:pointer;" data-n="${htmlEnc(s.name)}" onclick="viewItem(this.dataset.n)">📷 Photo</span>`;
  if (dup) h += ` · <b style="color:var(--red);">⚠ This item is also in another row</b>`;
  else if (q > s.currentStock) h += ` · <b style="color:var(--red);">⛔ More than stock</b>`;
  el.innerHTML = h;
}
function updAllOutInfo() {
  _outRows.forEach((_, i) => updOutRowInfo(i));
  const n = _outRows.filter(r => r.item && Number(r.qty) > 0).length;
  setEl('out-row-count', n ? `${n} item ready` : '');
}
function setOutCat(i, v)  { _outRows[i].cat = v; _outRows[i].item = ''; renderOutRows(); }
function setOutItem(i, v) { _outRows[i].item = v; updAllOutInfo(); }
function setOutQty(i, v)  { _outRows[i].qty = v; updAllOutInfo(); }
function addOutRow() {
  const last = _outRows[_outRows.length - 1];
  _outRows.push({ cat: last ? last.cat : '', item: '', qty: '' });   // pichhli row ki category carry
  renderOutRows();
}
function removeOutRow(i) {
  if (_outRows.length <= 1) return;
  _outRows.splice(i, 1);
  renderOutRows();
}
function addOutwardPhotos(input) {
  const files = [...(input.files || [])];
  input.value = '';
  for (const f of files) {
    if (_outPhotos.length >= IN_PHOTO_MAX) { toast(`Max ${IN_PHOTO_MAX} photos`, 'warn'); break; }
    if (f.type && !f.type.startsWith('image/')) continue;
    _outPhotos.push({ file: f, url: URL.createObjectURL(f) });
  }
  renderOutPhotos();
}
function removeOutwardPhoto(i) {
  const p = _outPhotos[i];
  if (p) URL.revokeObjectURL(p.url);
  _outPhotos.splice(i, 1);
  renderOutPhotos();
}
function renderOutPhotos() {
  const list = document.getElementById('out-photo-list');
  if (!list) return;
  list.innerHTML = _outPhotos.map((p, i) =>
    `<div class="in-photo-th"><img src="${p.url}" alt=""><button type="button" onclick="removeOutwardPhoto(${i})">✕</button></div>`
  ).join('');
  document.getElementById('out-photo-add').style.display = _outPhotos.length >= IN_PHOTO_MAX ? 'none' : '';
}
function resetOutPhotos() {
  _outPhotos.forEach(p => URL.revokeObjectURL(p.url));
  _outPhotos = [];
  renderOutPhotos();
}
