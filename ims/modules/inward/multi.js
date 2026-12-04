/* IMS — Inward: kai items + receive photo · core.js ke globals use karta hai · index.html me isi order me load */

// ── Inward: kai items ek saath (purane IMS jaisa) ──
let _inRows = [];
function renderInRows() {
  const wrap = document.getElementById('in-rows');
  if (!wrap) return;
  const single = _inRows.length === 1;
  wrap.innerHTML = _inRows.map((r, i) => `
    <div class="out-row">
      <select class="inp" onchange="setInCat(${i}, this.value)">${outCatOpts(r.cat)}</select>
      <select class="inp" onchange="setInItem(${i}, this.value)">${outItemOpts(r.cat, r.item)}</select>
      <input class="inp" type="number" min="0" step="any" placeholder="Qty" value="${htmlEnc(r.qty)}"
        oninput="setInQty(${i}, this.value)" style="font-family:var(--mono);font-weight:600;">
      <button type="button" class="btn brd bsm" onclick="removeInRow(${i})" ${single ? 'disabled style="opacity:.35;"' : ''}>✕</button>
      <div class="out-row-info" id="in-info-${i}"></div>
    </div>`).join('');
  updAllInInfo();
}
function updAllInInfo() {
  _inRows.forEach((r, i) => {
    const el = document.getElementById('in-info-' + i);
    if (!el) return;
    const s = r.item ? _stocks.find(x => x.name === r.item) : null;
    if (!s) { el.innerHTML = ''; return; }
    const u = htmlEnc(s.unit || '');
    let h = `Stock: <b style="font-family:var(--mono);">${s.currentStock} ${u}</b> · ROP: <b style="font-family:var(--mono);">${s.reorderPoint} ${u}</b> · In Transit: <b style="font-family:var(--mono);">${s.mit || 0} ${u}</b>`;
    if (_inRows.some((x, j) => j !== i && x.item === r.item)) h += ` · <b style="color:var(--red);">⚠ This item is also in another row</b>`;
    el.innerHTML = h;
  });
  const n = _inRows.filter(r => r.item && Number(r.qty) > 0).length;
  setEl('in-row-count', n ? `${n} item ready` : '');
}
function setInCat(i, v)  { _inRows[i].cat = v; _inRows[i].item = ''; renderInRows(); }
function setInItem(i, v) { _inRows[i].item = v; updAllInInfo(); }
function setInQty(i, v)  { _inRows[i].qty = v; updAllInInfo(); }
function addInRow() {
  const last = _inRows[_inRows.length - 1];
  _inRows.push({ cat: last ? last.cat : '', item: '', qty: '' });   // pichhli row ki category carry
  renderInRows();
}
function removeInRow(i) {
  if (_inRows.length <= 1) return;
  _inRows.splice(i, 1);
  renderInRows();
}
function needsApprovalUI(cat, purpose) { return (purpose || 'Raw Material') === 'Raw Material'; }
function updInwardBillHint() {
  const cat = document.getElementById('in-cat')?.value || '';
  const purpose = document.querySelector('input[name="in-purpose"]:checked')?.value || 'Raw Material';
  const el = document.getElementById('in-bill-hint');
  if (el) el.style.display = needsApprovalUI(cat, purpose) ? '' : 'none';
}

// ── Receive: bill / stock photo ──
let _recvPhotos = [];
function addRecvPhotos(input) {
  const files = [...(input.files || [])];
  input.value = '';
  for (const f of files) {
    if (_recvPhotos.length >= IN_PHOTO_MAX) { toast(`Max ${IN_PHOTO_MAX} photos`, 'warn'); break; }
    if (f.type && !f.type.startsWith('image/')) continue;
    _recvPhotos.push({ file: f, url: URL.createObjectURL(f) });
  }
  renderRecvPhotos();
}
function removeRecvPhoto(i) {
  const p = _recvPhotos[i];
  if (p) URL.revokeObjectURL(p.url);
  _recvPhotos.splice(i, 1);
  renderRecvPhotos();
}
function renderRecvPhotos() {
  const list = document.getElementById('recv-photo-list');
  if (!list) return;
  list.innerHTML = _recvPhotos.map((p, i) =>
    `<div class="in-photo-th"><img src="${p.url}" alt=""><button type="button" onclick="removeRecvPhoto(${i})">✕</button></div>`
  ).join('');
  document.getElementById('recv-photo-add').style.display = _recvPhotos.length >= IN_PHOTO_MAX ? 'none' : '';
}
function resetRecvPhotos() {
  _recvPhotos.forEach(p => URL.revokeObjectURL(p.url));
  _recvPhotos = [];
  renderRecvPhotos();
}
function updRecvBillHint(itemName) {
  const el = document.getElementById('recv-bill-hint');
  const show = cat => {
    if (_currentPOReceive && _currentPOReceive.itemName === itemName) _currentPOReceive.cat = cat || '';
    if (el) el.style.display = needsApprovalUI(cat, 'Raw Material') ? '' : 'none';
  };
  const it = _stocks.find(s => s.name === itemName) || _items.find(s => s.name === itemName);
  if (it) { show(it.cat); return; }
  if (el) el.style.display = 'none';
  api('getStockSummary').then(d => { _stocks = d; _items = d; const x = d.find(s => s.name === itemName); show(x ? x.cat : ''); }).catch(() => {});
}
