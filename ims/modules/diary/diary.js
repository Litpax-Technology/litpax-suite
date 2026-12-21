// ============================================================
// DIARY — notes / tasks / outward drafts (Store) — existing IMS app se
// ============================================================
let _diaryCommitIds = [];
let _diary = [], _diaryTab = 'all', _diaryType = 'Note';
let _dCat = '', _dItem = '';
const _dSel = {};                       // outward draft id -> false agar untick
const DY_ICON = { Note: '📝', Task: '✅', Outward: '📤' };

async function loadDiary() {
  renderDiaryForm();
  try {
    const [d, st] = await Promise.all([
      api('getDiary'),
      _stocks.length ? Promise.resolve(_stocks) : api('getStockSummary'),
    ]);
    _diary = d.data || [];
    _stocks = st; _items = st;
    renderDiaryForm();
    renderDiary();
  } catch (e) { toast(e.message, 'err'); }
}

function setDiaryType(t) { _diaryType = t; _dCat = ''; _dItem = ''; renderDiaryForm(); }
function setDiaryTab(t)  { _diaryTab = t; renderDiary(); }

function renderDiaryForm() {
  document.getElementById('dy-types').innerHTML = ['Note', 'Task', 'Outward'].map(t =>
    `<button type="button" class="btn ${t === _diaryType ? 'brd' : 'bg'} bsm" onclick="setDiaryType('${t}')">${DY_ICON[t]} ${t}</button>`).join('');
  const out = _diaryType === 'Outward';
  document.getElementById('dy-out-fields').style.display = out ? 'flex' : 'none';
  document.getElementById('dy-due').style.display = _diaryType === 'Task' ? '' : 'none';
  document.getElementById('dy-text').placeholder =
    out ? 'Note (optional) — to whom / why' : _diaryType === 'Task' ? 'Write the task...' : 'Write a note...';
  if (out) {
    document.getElementById('dy-cat').innerHTML  = outCatOpts(_dCat);
    document.getElementById('dy-item').innerHTML = outItemOpts(_dCat, _dItem);
  }
  updDiaryInfo();
}

function updDiaryInfo() {
  const el = document.getElementById('dy-info');
  if (!el) return;
  const s = (_diaryType === 'Outward' && _dItem) ? _stocks.find(x => x.name === _dItem) : null;
  if (!s) { el.innerHTML = ''; return; }
  const q = Number(document.getElementById('dy-qty').value) || 0;
  el.innerHTML = `Available: <b style="font-family:var(--mono);">${s.currentStock} ${htmlEnc(s.unit || '')}</b>` +
    (q > s.currentStock ? ' · <b style="color:var(--red);">⚠ More than stock — the draft will save, Outward will stop it</b>' : '');
}

async function saveDiaryEntry() {
  const text = document.getElementById('dy-text').value.trim();
  const body = { type: _diaryType, text, by: sessionStorage.getItem('lpx_name') || (ROLES[_currentRole] || {}).name || 'Store' };
  if (_diaryType === 'Outward') {
    const q = Number(document.getElementById('dy-qty').value) || 0;
    if (!_dItem) { toast('Select an item', 'err'); return; }
    if (q <= 0)  { toast('Enter a valid qty', 'err'); return; }
    body.item = _dItem; body.qty = q;
  } else {
    if (!text) { toast('Write something', 'err'); return; }
    if (_diaryType === 'Task') body.due = document.getElementById('dy-due').value || '';
  }
  const btn = document.getElementById('dy-add-btn');
  btn.disabled = true;
  try {
    await api('addDiary', body);
    document.getElementById('dy-text').value = '';
    document.getElementById('dy-qty').value = '';
    document.getElementById('dy-due').value = '';
    _dItem = '';                                   // category carry rehti hai
    await loadDiary();
    toast('Added to Diary ✓', 'ok');
  } catch (e) { toast(e.message, 'err'); }
  finally { btn.disabled = false; }
}

function renderDiary() {
  document.getElementById('dy-tabs').innerHTML =
    [['all', 'All'], ['Task', '✅ Tasks'], ['Note', '📝 Notes'], ['Outward', '📤 Outward drafts']].map(([k, l]) =>
      `<button type="button" class="btn ${k === _diaryTab ? 'brd' : 'bg'} bsm" onclick="setDiaryTab('${k}')">${l}</button>`).join('');
  const vis    = d => _diaryTab === 'all' || d.type === _diaryTab;
  const open   = _diary.filter(d => d.status === 'Open' && vis(d));
  const done   = _diary.filter(d => d.status === 'Done' && vis(d));
  const drafts = _diary.filter(d => d.type === 'Outward' && d.status === 'Open');
  const nSel   = drafts.filter(d => _dSel[d.id] !== false).length;
  const cb = document.getElementById('dy-commit-btn');
  cb.style.display = drafts.length ? '' : 'none';
  cb.disabled = !nSel;
  setEl('dy-commit-n', nSel);
  document.getElementById('dy-list').innerHTML = open.length ? open.map(dyRow).join('')
    : '<div style="padding:18px;font-size:12px;color:var(--muted);">No open entries</div>';
  document.getElementById('dy-hist').innerHTML = done.length ? done.map(dyRow).join('')
    : '<div style="padding:18px;font-size:12px;color:var(--muted);">Nothing done yet</div>';
}

function dyRow(d) {
  const isDone = d.status === 'Done';
  let left, body;
  if (d.type === 'Outward') {
    const s = _stocks.find(x => x.name === d.item);
    left = isDone ? '✔' :
      `<input type="checkbox" ${_dSel[d.id] === false ? '' : 'checked'} onchange="_dSel['${d.id}']=this.checked;renderDiary()">`;
    body = `<b>${htmlEnc(d.item)}</b> — <span style="font-family:var(--mono);font-weight:600;">${d.qty} ${htmlEnc(d.unit)}</span>`;
    if (d.text) body += `<br>${htmlEnc(d.text)}`;
    if (!isDone && s) body += `<br><small>Available: ${s.currentStock} ${htmlEnc(s.unit || '')}` +
      (d.qty > s.currentStock ? ' · <b style="color:var(--red);">⛔ More than stock</b>' : '') + '</small>';
    if (isDone) body += `<br><small>Outward done · ${htmlEnc(d.batchId)}</small>`;
  } else if (d.type === 'Task') {
    left = `<input type="checkbox" ${isDone ? 'checked' : ''} onchange="dyStatus('${d.id}', this.checked ? 'Done' : 'Open')">`;
    body = htmlEnc(d.text);
    if (d.due) body += `<br><small style="${!isDone && d.due < today() ? 'color:var(--red);font-weight:600;' : ''}">Due: ${htmlEnc(d.due)}</small>`;
  } else {
    left = '📝';
    body = htmlEnc(d.text);
  }
  body += `<br><small>${htmlEnc(d.date)}</small>`;
  const right = isDone && d.type === 'Outward' ? '' :
    (isDone ? '' : `<button type="button" class="btn bg bsm" onclick="editDiary('${d.id}')">✏</button>`) +
    `<button type="button" class="btn bg bsm" onclick="delDiary('${d.id}')">✕</button>`;
  return `<div class="dy-row ${isDone ? 'dy-done' : ''}"><div class="dy-l">${left}</div><div class="dy-b">${body}</div><div class="dy-r">${right}</div></div>`;
}

async function dyStatus(id, st) {
  try { await api('setDiaryStatus', { id, status: st }); await loadDiary(); }
  catch (e) { toast(e.message, 'err'); loadDiary(); }
}

async function delDiary(id) {
  if (!confirm('Delete this entry?')) return;
  await dyStatus(id, 'Deleted');
}

async function editDiary(id) {
  const d = _diary.find(x => x.id === id);
  if (!d) return;
  const body = { id };
  if (d.type === 'Outward') {
    const q = prompt(`${d.item} — new qty:`, d.qty);
    if (q === null) return;
    body.qty = q;
  } else {
    const t = prompt('Edit:', d.text);
    if (t === null) return;
    body.text = t;
  }
  try { await api('updateDiary', body); await loadDiary(); }
  catch (e) { toast(e.message, 'err'); }
}

// Selected outward drafts → prefill the Outward modal (same item qty is added up)
function commitDiaryOutward() {
  const sel = _diary.filter(d => d.type === 'Outward' && d.status === 'Open' && _dSel[d.id] !== false);
  if (!sel.length) { toast('No outward line is selected', 'warn'); return; }
  const m = {};
  sel.forEach(d => { (m[d.item] = m[d.item] || { item: d.item, qty: 0 }).qty += d.qty; });
  openOutwardModal({ rows: Object.values(m), diaryIds: sel.map(d => d.id) });
}
