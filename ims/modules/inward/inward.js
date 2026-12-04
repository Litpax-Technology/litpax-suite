/* IMS — Inward + SOMS lines + photos · core.js ke globals use karta hai · index.html me isi order me load */

// ── INWARD ──
async function loadInward() {
  if (suiteTok()) loadInwardApprovals();
  const dateF = document.getElementById('in-date-f').value;
  document.getElementById('in-tb').innerHTML = `<tr class="lrow"><td colspan="9"><span class="loader"></span></td></tr>`;
  try {
    const rows = await api('getInward', dateF ? { date: dateF } : {});
    renderInward(rows);
  } catch(e) { toast(e.message, 'err'); }
}
function renderInward(rows) {
  const tb = document.getElementById('in-tb');
  const em = document.getElementById('in-empty');
  if (!rows.length) { tb.innerHTML = ''; em.style.display = 'block'; return; }
  em.style.display = 'none';
  tb.innerHTML = rows.map(r => `<tr>
    <td style="color:var(--muted);font-size:12px;">${fmtD(r.date)}</td>
    <td style="font-weight:500;">${r.itemName}</td>
    <td style="font-family:var(--mono);font-weight:700;color:var(--green);">+${r.qty}</td>
    <td style="color:var(--muted);font-size:12px;">${r.unit || '—'}</td>
    <td>${r.supplier || '—'}</td>
    <td style="font-family:var(--mono);font-size:11px;color:var(--muted);">${r.invoice || '—'}</td>
    <td style="font-size:12px;color:var(--muted);">${r.by || '—'}</td>
    <td style="font-size:12px;color:var(--muted);">${r.remarks || '—'}</td>
    <td>${photoBtn(r)}</td>
  </tr>`).join('');
}

function openInwardModal() {
  _reqIds.inward = newReqId();
  if (!_stocks.length) {
    api('getStockSummary').then(d => { _stocks = d; _items = d; }).catch(() => {});
  }
  document.getElementById('in-cat').value = '';
  document.getElementById('in-item').innerHTML = '<option value="">-- Select Category first --</option>';
  document.getElementById('in-qty').value = '';
  document.getElementById('in-date').value = today();
  document.getElementById('in-supplier').value = '';
  document.getElementById('in-invoice').value = '';
  document.getElementById('in-by').value = byName('Store');
  handledFill('in-handled');
  document.getElementById('in-remarks').value = '';
  document.getElementById('in-stock-info').style.display = 'none';
  resetInPhotos();
  _inLine = null;
  const rm = document.querySelector('input[name="in-purpose"][value="Raw Material"]');
  if (rm) rm.checked = true;
  updInwardPurpose();
  _inRows = [{ cat: '', item: '', qty: '' }];
  renderInRows();
  if (suiteTok()) loadInwardPO();
  document.getElementById('inward-modal').classList.add('open');
}

// ── SUITE: SOMS order lines (jo maal aana baaki hai) ──
let _inLines = [], _inLine = null;
async function loadInwardPO() {
  const sel = document.getElementById('in-po');
  sel.innerHTML = '<option value="">Loading SOMS orders…</option>';
  document.getElementById('in-po-hint').textContent = '';
  try {
    const r = await api('suitePendingPO', { token: suiteTok() });
    _inLines = r.lines || [];
    if (!_inLines.length) {
      sel.innerHTML = '<option value="">Nothing pending for inward</option>';
      document.getElementById('in-po-hint').textContent = 'Orders appear here once Purchase receives the material in SOMS → Receiving.';
      return;
    }
    sel.innerHTML = '<option value="">-- Select order --</option>' + _inLines.map((L, i) =>
      `<option value="${i}">${htmlEnc(L.poId)} · ${htmlEnc(L.item)} · ${htmlEnc(L.supplier || '')} · to inward: ${L.pendingQty} ${htmlEnc(L.unit || '')}</option>`).join('');
  } catch (e) { sel.innerHTML = '<option value="">Error</option>'; toast(e.message, 'err'); }
}
function selInwardPO() {
  const i = document.getElementById('in-po').value;
  _inLine = i === '' ? null : _inLines[Number(i)];
  const hint = document.getElementById('in-po-hint');
  if (!_inLine) { hint.textContent = ''; document.getElementById('in-stock-info').style.display = 'none'; return; }
  hint.textContent = `Ordered ${_inLine.orderedQty} · Received by Purchase ${_inLine.somsReceived ?? _inLine.receivedQty} · Already sent by Store ${_inLine.inwarded || 0} · Available to inward ${_inLine.pendingQty} ${_inLine.unit || ''}` + (_inLine.imsPo ? ` · IMS PO ${_inLine.imsPo}` : '');
  document.getElementById('in-supplier').value = _inLine.supplier || '';
  document.getElementById('in-qty').value = _inLine.pendingQty;
  const sel = document.getElementById('in-item');
  sel.innerHTML = `<option value="${htmlEnc(_inLine.item)}">${htmlEnc(_inLine.item)}</option>`;
  sel.value = _inLine.item;
  updInwardInfo();
}
async function loadInwardApprovals() {
  const card = document.getElementById('in-apr-card');
  if (!card) return;
  card.style.display = '';
  const h = document.getElementById('in-stock-h'); if (h) h.style.display = '';
  const tb = document.getElementById('in-apr-tb');
  tb.innerHTML = `<tr class="lrow"><td colspan="8"><span class="loader"></span></td></tr>`;
  try {
    const r = await api('suiteMyInwards', { token: suiteTok() });
    const list = r.list || [];
    document.getElementById('in-apr-empty').style.display = list.length ? 'none' : 'block';
    const col = { Pending: 'var(--amber,#b45309)', Approved: 'var(--green,#16a34a)', Rejected: 'var(--red,#dc2626)' };
    tb.innerHTML = list.map(a => {
      const st = String(a.Status || '');
      const c = col[st] || (st.indexOf('Approved') === 0 ? col.Approved : 'var(--muted)');
      return `<tr>
        <td style="color:var(--muted);font-size:12px;">${htmlEnc(a['Raised At'] || '')}</td>
        <td style="font-weight:500;">${htmlEnc(a.Item || '')}</td>
        <td style="font-family:var(--mono);font-weight:700;">${htmlEnc(a.Qty)} ${htmlEnc(a.Unit || '')}</td>
        <td style="font-family:var(--mono);font-size:11px;">${htmlEnc(a['PO ID'] || '—')}</td>
        <td style="font-family:var(--mono);font-size:11px;color:var(--muted);">${htmlEnc(a.Invoice || '—')}</td>
        <td><span style="font-weight:700;color:${c};">${st === 'Pending' ? '⏳ Pending approval' : htmlEnc(st)}</span></td>
        <td style="font-family:var(--mono);">${a['Accepted Qty'] !== '' && a['Accepted Qty'] != null ? htmlEnc(a['Accepted Qty']) : '—'}</td>
        <td style="font-size:12px;color:var(--muted);">${htmlEnc(a['Decision Note'] || a.Result || '')}</td>
      </tr>`;
    }).join('');
  } catch (e) { tb.innerHTML = ''; toast(e.message, 'err'); }
}

function filterInwardItems() {
  const cat = document.getElementById('in-cat').value;
  const sel = document.getElementById('in-item');
  sel.innerHTML = '<option value="">-- Select Item --</option>';
  document.getElementById('in-stock-info').style.display = 'none';
  if (!cat) return;
  const filtered = _items.filter(i => i.cat === cat);
  const addOpt = (name) => { const o = document.createElement('option'); o.value = name; o.textContent = name; sel.appendChild(o); };
  if (!filtered.length && _stocks.length) {
    _stocks.filter(s => s.cat === cat).forEach(s => addOpt(s.name));
  } else {
    filtered.forEach(i => addOpt(i.name));
  }
}

async function updInwardInfo() {
  const name = document.getElementById('in-item').value;
  const inf  = document.getElementById('in-stock-info');
  if (!name) { inf.style.display = 'none'; return; }
  const s = _stocks.find(x => x.name === name);
  if (s) {
    document.getElementById('in-cs').textContent  = `${s.currentStock} ${s.unit || ''}`;
    document.getElementById('in-rp').textContent  = `${s.reorderPoint} ${s.unit || ''}`;
    document.getElementById('in-mit').textContent = `${s.mit || 0} ${s.unit || ''}`;
    renderItemPic('in-item-pic', s);
    inf.style.display = 'block';
  }
}

async function saveInward() {
  const itemName = document.getElementById('in-item').value;
  const qty      = Number(document.getElementById('in-qty').value);
  const date     = document.getElementById('in-date').value;
  const suiteRM  = suiteTok() && (document.querySelector('input[name="in-purpose"]:checked')?.value || 'Raw Material') === 'Raw Material';
  let rows = [];
  if (suiteRM) {   // SOMS order wala inward: ek order line = ek item
    if (!_inLine) { toast('Select a SOMS order', 'err'); return; }
    if (qty > _inLine.pendingQty) { toast(`Only ${_inLine.pendingQty} ${_inLine.unit || ''} received by Purchase is available to inward`, 'err'); return; }
    if (!itemName) { toast('Please select an item', 'err'); return; }
    if (!qty || qty <= 0) { toast('Enter a valid quantity', 'err'); return; }
  } else {         // baaki: kai items ek saath (purane IMS jaisa)
    rows = _inRows.filter(r => r.item || String(r.qty).trim() !== '');
    if (!rows.length) { toast('Add at least one item', 'err'); return; }
    const seen = new Set();
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i], q = Number(r.qty) || 0;
      if (!r.item)          { toast(`Row ${i + 1}: select an item`, 'err'); return; }
      if (q <= 0)           { toast(`${r.item}: enter a valid qty`, 'err'); return; }
      if (seen.has(r.item)) { toast(`${r.item} is added twice`, 'err'); return; }
      seen.add(r.item);
    }
  }
  const inPurposeChk = document.querySelector('input[name="in-purpose"]:checked')?.value || 'Raw Material';
  const invoiceVal   = document.getElementById('in-invoice').value.trim();
  if (inPurposeChk === 'Raw Material' && !invoiceVal) {
    toast('PO / Invoice No. is required', 'err');
    document.getElementById('in-invoice').focus();
    return;
  }
  if (needsApprovalUI('', inPurposeChk) && !_inPhotos.length &&
      !confirm('📄 No bill photo uploaded — the approver will find it hard to verify.\n\nSend without a photo anyway?')) return;

  const btn = document.getElementById('in-btn');
  btn.disabled = true; btn.textContent = 'Saving...';
  try {
    const photoIds = [];
    for (let i = 0; i < _inPhotos.length; i++) {
      btn.textContent = `Photo ${i + 1}/${_inPhotos.length} upload...`;
      const data = await compressImage(_inPhotos[i].file, 1200, 0.75);
      const up = await api('uploadInwardPhoto', { data, mime: 'image/jpeg' });
      photoIds.push(up.id);
    }
    btn.textContent = 'Saving...';
    const inPurpose = document.querySelector('input[name="in-purpose"]:checked')?.value || 'Raw Material';
    if (suiteRM) {
      // Stock abhi nahi badhega — SOMS → Inward Approvals me Purchase approve karega
      const r = await api('suiteSubmitInward', {
        token: suiteTok(), item: itemName, qty, poId: _inLine.poId, supplier: _inLine.supplier || '',
        invoice: invoiceVal, photos: photoIds.join(','), remarks: document.getElementById('in-remarks').value,
        handledBy: document.getElementById('in-handled').value,
      });
      toast(`Sent for approval ✓ (${r.id || ''}). Purchase will approve it in SOMS.`, 'ok');
      closeM('inward-modal');
      loadInward();
      return;
    }
    // Har item purane addInward se alag jaata hai (same bill/photo) — backend me koi change nahi
    let pending = 0, saved = 0;
    for (let i = 0; i < rows.length; i++) {
      btn.textContent = `Saving ${i + 1}/${rows.length}...`;
      try {
        const res = await api('addInward', {
          reqId: _reqIds.inward + '-' + i,   // har item ka alag reqId (double-save guard)
          itemName: rows[i].item, qty: Number(rows[i].qty), date,
          purpose:  inPurpose,
          supplier: inPurpose === 'Raw Material' ? document.getElementById('in-supplier').value : '',
          invoice:  invoiceVal,
          by:       document.getElementById('in-by').value || byName('Store'),
          remarks:  document.getElementById('in-remarks').value,
          photos:   photoIds.join(','),
          handledBy: document.getElementById('in-handled').value,
        });
        if (res && res.pending) pending++; else saved++;
      } catch (e) {
        // Jo pehle chale gaye wo ho gaye; baaki ke liye bata do
        throw new Error(`${rows[i].item}: ${e.message} — ${i} item(s) were already sent, re-enter the rest`);
      }
    }
    if (pending) toast(`⏳ ${pending} item(s) sent for approval — they will be added to stock once approved`, 'warn');
    else toast(`Inward saved ✓ — ${saved} item`, 'ok');
    closeM('inward-modal');
    _stocks = [];
    loadInward();
    loadDash();
  } catch(e) { toast(e.message, 'err'); }
  finally { btn.disabled = false; btn.textContent = (suiteTok() && (document.querySelector('input[name="in-purpose"]:checked')?.value || 'Raw Material') === 'Raw Material') ? 'Send for Approval' : 'Save Inward'; }
}

function updInwardPurpose() {
  const purpose = document.querySelector('input[name="in-purpose"]:checked')?.value;
  const supWrap = document.getElementById('in-supplier-wrap');
  if (supWrap) supWrap.style.display = purpose === 'From Production' ? 'none' : '';
  const suiteRM = !!suiteTok() && purpose !== 'From Production';
  const show = (id, on) => { const el = document.getElementById(id); if (el) el.style.display = on ? '' : 'none'; };
  show('in-po-wrap', suiteRM);
  show('in-cat-wrap', false);            // category/item ab rows me (neeche)
  show('in-item-wrap', suiteRM);         // SOMS order: ek item + qty
  show('in-qty-wrap', suiteRM);
  show('in-rows-wrap', !suiteRM);        // baaki: kai items ek saath
  if (!suiteRM) show('in-stock-info', false);
  updInwardBillHint();
  const sup = document.getElementById('in-supplier'); if (sup) sup.readOnly = suiteRM;
  const btn = document.getElementById('in-btn'); if (btn) btn.textContent = suiteRM ? 'Send for Approval' : 'Save Inward';
  if (!suiteRM) {   // From Production → purana tareeka (category → item)
    _inLine = null;
    document.getElementById('in-cat').value = '';
    document.getElementById('in-item').innerHTML = '<option value="">-- Select Category first --</option>';
    document.getElementById('in-stock-info').style.display = 'none';
  } else if (!_inLine) {
    document.getElementById('in-item').innerHTML = '<option value="">-- Select an order above --</option>';
  }
}

// ── INWARD PHOTOS ──
let _inPhotos = [];               // [{ file, url }]
const IN_PHOTO_MAX = 3;

function renderInPhotos() {
  const list = document.getElementById('in-photo-list');
  if (!list) return;
  list.innerHTML = _inPhotos.map((p, i) =>
    `<div class="in-photo-th"><img src="${p.url}" alt=""><button type="button" onclick="removeInwardPhoto(${i})">✕</button></div>`
  ).join('');
  document.getElementById('in-photo-add').style.display = _inPhotos.length >= IN_PHOTO_MAX ? 'none' : '';
}

function addInwardPhotos(input) {
  const files = [...(input.files || [])];
  input.value = '';
  for (const f of files) {
    if (_inPhotos.length >= IN_PHOTO_MAX) { toast(`Max ${IN_PHOTO_MAX} photos`, 'warn'); break; }
    if (f.type && !f.type.startsWith('image/')) continue;
    _inPhotos.push({ file: f, url: URL.createObjectURL(f) });
  }
  renderInPhotos();
}

function removeInwardPhoto(i) {
  const p = _inPhotos[i];
  if (p) URL.revokeObjectURL(p.url);
  _inPhotos.splice(i, 1);
  renderInPhotos();
}

function resetInPhotos() {
  _inPhotos.forEach(p => URL.revokeObjectURL(p.url));
  _inPhotos = [];
  renderInPhotos();
}

// Table / Ledger ke liye 📷 button
function photoBtn(r) {
  const ids = String(r.photos || '').split(',').filter(Boolean);
  if (!ids.length) return '<span style="color:var(--light);">—</span>';
  return `<button class="ph-btn" data-ids="${htmlEnc(ids.join(','))}" data-t="${htmlEnc((r.itemName || '') + ' · ' + fmtD(r.date))}" onclick="openPhotos(this.dataset.ids,this.dataset.t)">📷 ${ids.length}</button>`;
}

// ── PHOTO GALLERY ──
let _pvIds = [], _pvIdx = 0;

function openPhotos(ids, title) {
  _pvIds = String(ids || '').split(',').filter(Boolean);
  if (!_pvIds.length) return;
  _pvIdx = 0;
  document.getElementById('pv-title').textContent = title || 'Photos';
  pvShow();
  document.getElementById('photo-view').classList.add('open');
}

function pvShow() {
  const id = _pvIds[_pvIdx];
  document.getElementById('pv-img').src = imgUrl(id, 1600);
  const multi = _pvIds.length > 1;
  document.getElementById('pv-prev').style.display = multi ? '' : 'none';
  document.getElementById('pv-next').style.display = multi ? '' : 'none';
  document.getElementById('pv-meta').innerHTML =
    `${_pvIdx + 1} / ${_pvIds.length} &nbsp;·&nbsp; <a href="https://drive.google.com/file/d/${id}/view" target="_blank" rel="noopener">Full size ↗</a>`;
}

function pvMove(d) {
  _pvIdx = (_pvIdx + d + _pvIds.length) % _pvIds.length;
  pvShow();
}
