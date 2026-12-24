/* ERP — FG (Finished Goods: batteries) · core.js ke globals (api, toast, setText, openModal, closeModal) use karta hai
 * GAS: FgStock.gs · Data: ERP Dispatch sheet ke FG_Ledger / FG_Count tabs
 * Entry: Dispatch + Admin · Cancel / Adjust / dobara Opening: sirf Admin (backend bhi yahi check karta hai) */
let FG = { rows: [], stock: [], holds: [], counts: [], models: [], reasons: [], openingDone: [], canWrite: false, isAdmin: false, view: 'stock', model: '' };

function fgCode(m) { return typeof m === 'string' ? m : (m && m.code) || ''; }
function fgInfo(code) { const k = String(code || '').toLowerCase(); return FG.models.find(m => fgCode(m).toLowerCase() === k) || null; }
function fgMeta(code) { const m = fgInfo(code); return m && typeof m === 'object' ? [m.category, m.chemistry].filter(Boolean).join(' · ') : ''; }
function fgEsc(v) { return String(v == null ? '' : v).replace(/[<>&"']/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&#39;' }[c])); }
function fgToday() { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
function fgDmy(s) { const m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? `${m[3]}/${m[2]}/${m[1]}` : fgEsc(s); }
const FG_TYPE_BADGE = { 'Opening': 'b-advance', 'In': 'b-ready', 'Return': 'b-pdc', 'Release': 'b-ready', 'To Service': 'b-credit', 'Out': 'b-dispatched', 'Adjust': 'b-pending' };
const FG_TYPE_LABEL = { 'In': 'From Production', 'Return': 'Customer Return', 'Release': 'Hold → Ready', 'To Service': 'Hold → Service' };

function loadFG() {
  const box = document.getElementById('fg-body');
  if (box) box.innerHTML = '<div class="loading"><div class="spin"></div> Loading...</div>';
  api({ action: 'getFG' }, r => {
    if (!r || !r.success) { if (box) box.innerHTML = `<div class="empty"><div class="empty-ico">⚠️</div><div class="empty-txt">${fgEsc((r && r.message) || 'Load failed')}</div></div>`; return; }
    Object.assign(FG, { rows: r.rows || [], stock: r.stock || [], holds: r.holds || [], counts: r.counts || [], models: r.models || [],
      reasons: r.reasons || [], openingDone: r.openingDone || [], canWrite: !!r.canWrite, isAdmin: !!r.isAdmin });
    fgStats();
    fgButtons();
    fgRender();
    if (FG.view === 'full') fgLoadPlt();
  });
}

function fgStats() {
  const t = fgToday(), act = FG.rows.filter(r => r.Status !== 'Cancelled');
  setText('fg-ready', FG.stock.reduce((s, x) => s + (x.ready || 0), 0));
  setText('fg-hold', FG.stock.reduce((s, x) => s + (x.hold || 0), 0));
  setText('fg-in-today', act.filter(r => r.Date === t && (r.Type === 'In' || r.Type === 'Return')).reduce((s, r) => s + r.Qty, 0));
  setText('fg-out-today', act.filter(r => r.Date === t && r.Type === 'Out').reduce((s, r) => s + r.Qty, 0));
  const hb = document.getElementById('fg-hold-badge');
  if (hb) { hb.textContent = FG.holds.length; hb.style.display = FG.holds.length ? 'inline-block' : 'none'; }
}

function fgButtons() {
  const w = FG.canWrite, a = FG.isAdmin;
  document.querySelectorAll('.fg-w').forEach(b => { b.style.display = w ? '' : 'none'; });
  document.querySelectorAll('.fg-a').forEach(b => { b.style.display = a ? '' : 'none'; });
}

function fgView(v, el) {
  FG.view = v;
  if (v === 'full' && !FG.plt && !FG.pltBusy) fgLoadPlt();
  if (v !== 'ledger') FG.model = '';
  document.querySelectorAll('#fgTabs .btn').forEach(b => b.classList.remove('btn-primary'));
  if (el) el.classList.add('btn-primary');
  fgRender();
}

function fgRender() {
  const box = document.getElementById('fg-body');
  if (!box) return;
  document.getElementById('fg-ledger-tools').style.display = FG.view === 'ledger' ? 'flex' : 'none';
  if (FG.view === 'stock') box.innerHTML = fgStockHtml();
  else if (FG.view === 'full') box.innerHTML = fgFullHtml();
  else if (FG.view === 'hold') box.innerHTML = fgHoldHtml();
  else if (FG.view === 'ledger') box.innerHTML = fgLedgerHtml();
  else box.innerHTML = fgCountHtml();
}

function fgSub(code) { const t = fgMeta(code); return t ? `<div style="font-size:11px;color:var(--muted);">${fgEsc(t)}</div>` : ''; }
function fgEmpty(t) { return `<div class="empty"><div class="empty-ico">📦</div><div class="empty-txt">${fgEsc(t)}</div></div>`; }

function fgStockHtml() {
  const cat = FG.cat || '';
  const cats = [...new Set(FG.stock.map(s => (fgInfo(s.model) || {}).category || '').filter(Boolean))].sort();
  const filt = cats.length ? `<div style="margin-bottom:10px;"><select class="form-control" style="width:auto;padding:5px 8px;font-size:12px;display:inline-block;" onchange="FG.cat=this.value;fgRender()">
    <option value="">All categories</option>${cats.map(c => `<option${c === cat ? ' selected' : ''}>${fgEsc(c)}</option>`).join('')}</select></div>` : '';
  const list = FG.stock.filter(s => (s.ready || s.hold || s.in || s.out) && (!cat || ((fgInfo(s.model) || {}).category || '') === cat));
  if (!list.length) return filt + fgEmpty(FG.rows.length ? 'No stock' : 'No FG entries yet — start with Opening');
  return filt + `<div class="table-wrap"><table><thead><tr><th>Model</th><th>Category</th><th>Chemistry</th><th>Ready</th><th>Hold (needs check)</th><th>Total</th><th>In (production)</th><th>Returns</th><th>Out</th><th></th></tr></thead><tbody>${
    list.map(s => { const mi = fgInfo(s.model) || {}; return `<tr><td><b>${fgEsc(s.model)}</b></td><td>${fgEsc(mi.category || '')}</td><td>${fgEsc(mi.chemistry || '')}</td><td><b>${s.ready}</b></td><td>${s.hold ? `<span class="badge b-pending">${s.hold}</span>` : '0'}</td>
      <td>${s.ready + s.hold}</td><td>${s.in}</td><td>${s.ret}</td><td>${s.out}</td>
      <td><button class="btn btn-sm" data-m="${fgEsc(s.model)}" onclick="fgShowModel(this.dataset.m)">Entries</button></td></tr>`; }).join('')
  }</tbody></table></div>`;
}

function fgShowModel(m) {
  FG.model = m;
  FG.view = 'ledger';
  document.querySelectorAll('#fgTabs .btn').forEach(b => b.classList.toggle('btn-primary', b.dataset.v === 'ledger'));
  fgRender();
}

function fgHoldHtml() {
  if (!FG.holds.length) return fgEmpty('Nothing on hold');
  return `<div class="table-wrap"><table><thead><tr><th>Return ID</th><th>Date</th><th>Model</th><th>On hold</th><th>Customer</th><th>Order ID</th><th>Reason</th><th></th></tr></thead><tbody>${
    FG.holds.map(h => `<tr><td class="td-id">${fgEsc(h.id)}</td><td>${fgDmy(h.date)}</td><td>${fgEsc(h.model)}${fgSub(h.model)}</td><td><b>${h.left}</b></td>
      <td>${fgEsc(h.customer)}</td><td>${fgEsc(h.orderId)}</td><td>${fgEsc(h.reason)}</td>
      <td style="white-space:nowrap;">${FG.canWrite ? `<button class="btn btn-sm btn-primary" onclick="fgHoldModal('${fgEsc(h.id)}','release')">OK → FG</button>
        <button class="btn btn-sm" onclick="fgHoldModal('${fgEsc(h.id)}','service')">Send to Service</button>` : ''}</td></tr>`).join('')
  }</tbody></table></div>`;
}

function fgLedgerRows() {
  const q = (document.getElementById('fgSearch')?.value || '').toLowerCase();
  const ty = document.getElementById('fgType')?.value || '';
  const from = document.getElementById('fgFrom')?.value || '', to = document.getElementById('fgTo')?.value || '';
  const st = document.getElementById('fgStatus')?.value || 'Active';
  return FG.rows.filter(r => (!FG.model || r.Model === FG.model) && (!ty || r.Type === ty) && (!from || r.Date >= from) && (!to || r.Date <= to)
    && (st === 'all' || (st === 'Cancelled' ? r.Status === 'Cancelled' : r.Status !== 'Cancelled'))
    && (!q || [r['FG ID'], r.Model, r.Customer, r['Order ID'], r.Barcode, r.Reason, r.Remarks, r.By].join(' ').toLowerCase().includes(q)));
}

function fgLedgerHtml() {
  const list = fgLedgerRows();
  const chip = FG.model ? `<div style="margin-bottom:10px;">Model: <b>${fgEsc(FG.model)}</b> <button class="btn btn-sm" onclick="FG.model='';fgRender()">✕ All models</button></div>` : '';
  if (!list.length) return chip + fgEmpty('No entries');
  return chip + `<div class="table-wrap"><table><thead><tr><th>FG ID</th><th>Date</th><th>Type</th><th>Model</th><th>Qty</th><th>Condition</th><th>Customer</th><th>Order ID</th><th>Barcode</th><th>Reason / Remarks</th><th>By</th><th>Status</th><th></th></tr></thead><tbody>${
    list.map(r => {
      const off = r.Status === 'Cancelled';
      const sign = (r.Type === 'Out' || r.Type === 'To Service') ? '−' : (r.Type === 'Adjust' && r.Qty < 0 ? '' : '+');
      return `<tr style="${off ? 'opacity:.5;text-decoration:line-through;' : ''}"><td class="td-id">${fgEsc(r['FG ID'])}</td><td>${fgDmy(r.Date)}</td>
        <td><span class="badge ${FG_TYPE_BADGE[r.Type] || ''}">${fgEsc(FG_TYPE_LABEL[r.Type] || r.Type)}</span></td><td>${fgEsc(r.Model)}${fgSub(r.Model)}</td>
        <td><b>${sign}${r.Qty}</b></td><td>${r.Condition === 'Hold' ? 'Needs check' : fgEsc(r.Condition)}</td><td>${fgEsc(r.Customer)}</td><td>${fgEsc(r['Order ID'])}</td>
        <td style="max-width:160px;word-break:break-all;">${fgEsc(r.Barcode)}</td>
        <td style="max-width:220px;">${fgEsc([r.Reason, r.Remarks, r.Ref && 'Ref ' + r.Ref].filter(Boolean).join(' · '))}${off ? `<div style="color:var(--error);text-decoration:none;">Cancelled: ${fgEsc(r['Cancel Reason'])} (${fgEsc(r['Cancelled By'])})</div>` : ''}</td>
        <td>${fgEsc(r.By)}</td><td>${off ? 'Cancelled' : 'Active'}</td>
        <td>${FG.isAdmin && !off ? `<button class="btn btn-sm" onclick="fgCancelModal('${fgEsc(r['FG ID'])}')">Cancel</button>` : ''}</td></tr>`;
    }).join('')
  }</tbody></table></div>`;
}

function fgCountHtml() {
  if (!FG.counts.length) return fgEmpty('No physical counts yet');
  return `<div class="table-wrap"><table><thead><tr><th>Count ID</th><th>Date</th><th>Model</th><th>Physical</th><th>System Ready</th><th>System Hold</th><th>Difference</th><th>Remarks</th><th>By</th></tr></thead><tbody>${
    FG.counts.map(c => { const d = Number(c.Difference) || 0; return `<tr><td class="td-id">${fgEsc(c['Count ID'])}</td><td>${fgDmy(c.Date)}</td><td>${fgEsc(c.Model)}</td>
      <td><b>${fgEsc(c.Physical)}</b></td><td>${fgEsc(c['System Ready'])}</td><td>${fgEsc(c['System Hold'])}</td>
      <td style="font-weight:700;color:${d ? 'var(--error)' : 'var(--success)'};">${d > 0 ? '+' : ''}${d}</td><td>${fgEsc(c.Remarks)}</td><td>${fgEsc(c.By)}</td></tr>`; }).join('')
  }</tbody></table></div>`;
}

/* ---------------- CSV export (ledger, jo filter laga hai wahi) ---------------- */
function fgExport() {
  const H = ['FG ID', 'Date', 'Type', 'Model', 'Qty', 'Condition', 'Customer', 'Order ID', 'Barcode', 'Reason', 'Remarks', 'Ref', 'By', 'Status', 'Cancel Reason'];
  const cell = v => { const s = String(v == null ? '' : v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  const csv = [H.join(',')].concat(fgLedgerRows().map(r => H.map(h => cell(r[h])).join(','))).join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv' }));
  a.download = 'FG_Ledger_' + fgToday() + '.csv';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

/* ---------------- forms (ek hi modal, andar ka form badalta hai) ---------------- */
function fgModelOptions() {
  const set = new Set(FG.models.map(fgCode).concat(FG.stock.map(s => s.model)));
  return [...set].sort().map(m => { const t = fgMeta(m); return `<option value="${fgEsc(m)}"${t ? ` label="${fgEsc(t)}"` : ''}>${t ? fgEsc(t) : ''}</option>`; }).join('');
}
function fgOpen(title, html, onSave) {
  document.getElementById('fgModalTitle').textContent = title;
  document.getElementById('fgModalBody').innerHTML = `<datalist id="fgModelList">${fgModelOptions()}</datalist>` + html;
  const b = document.getElementById('fgModalSave');
  b.disabled = false; b.textContent = 'Save';
  b.onclick = () => onSave(b);
  openModal('fgModal');
}
function fgVal(id) { const e = document.getElementById(id); return e ? e.value.trim() : ''; }
function fgSend(btn, params, okMsg) {
  btn.disabled = true; btn.textContent = 'Saving...';
  api(params, r => {
    btn.disabled = false; btn.textContent = 'Save';
    if (!r || !r.success) { toast((r && r.message) || 'Save failed', 'e'); return; }
    toast(okMsg, 's');
    closeModal('fgModal');
    loadFG();
  });
}
function fgModelOk(m) {
  if (!m) { toast('Pick a model', 'e'); return false; }
  const known = new Set(FG.models.map(fgCode).concat(FG.stock.map(s => s.model)));
  if (known.size && !known.has(m)) { toast('Pick a model from the list', 'e'); return false; }
  return true;
}
const fgDateField = id => `<div class="form-group"><label class="form-label">Date</label><input class="form-control" type="date" id="${id}" value="${fgToday()}"></div>`;
const fgModelField = id => `<div class="form-group"><label class="form-label">Model</label><input class="form-control" id="${id}" list="fgModelList" placeholder="Search model" autocomplete="off"></div>`;

function fgInModal() {
  fgOpen('FG In — From Production', `<div class="form-grid">${fgDateField('fgf-date')}${fgModelField('fgf-model')}
    <div class="form-group"><label class="form-label">Qty</label><input class="form-control" type="number" min="1" step="1" id="fgf-qty"></div>
    <div class="form-group"><label class="form-label">Barcode(s) — optional</label><input class="form-control" id="fgf-bc" placeholder="Scan or type, comma separated"></div>
    <div class="form-group" style="grid-column:1/-1;"><label class="form-label">Remarks</label><input class="form-control" id="fgf-rem"></div></div>`, btn => {
    const m = fgVal('fgf-model'); if (!fgModelOk(m)) return;
    fgSend(btn, { action: 'fgIn', kind: 'production', date: fgVal('fgf-date'), model: m, qty: fgVal('fgf-qty'), barcode: fgVal('fgf-bc'), remarks: fgVal('fgf-rem') }, 'Added to FG');
  });
}

function fgReturnModal() {
  const rs = FG.reasons.map(r => `<option>${fgEsc(r)}</option>`).join('');
  fgOpen('Customer Return', `<div class="form-grid">${fgDateField('fgf-date')}${fgModelField('fgf-model')}
    <div class="form-group"><label class="form-label">Qty</label><input class="form-control" type="number" min="1" step="1" id="fgf-qty"></div>
    <div class="form-group"><label class="form-label">Customer</label><input class="form-control" id="fgf-cust" placeholder="Customer name"></div>
    <div class="form-group"><label class="form-label">Order ID — optional</label><input class="form-control" id="fgf-order" placeholder="ORD-0000"></div>
    <div class="form-group"><label class="form-label">Reason</label><select class="form-control" id="fgf-reason"><option value="">Select</option>${rs}</select></div>
    <div class="form-group"><label class="form-label">Condition</label><select class="form-control" id="fgf-cond"><option value="">Select</option><option value="OK">OK — add to ready stock</option><option value="Hold">Needs check — keep on hold</option></select></div>
    <div class="form-group"><label class="form-label">Barcode(s) — optional</label><input class="form-control" id="fgf-bc"></div>
    <div class="form-group" style="grid-column:1/-1;"><label class="form-label">Remarks</label><input class="form-control" id="fgf-rem"></div></div>`, btn => {
    const m = fgVal('fgf-model'); if (!fgModelOk(m)) return;
    if (!fgVal('fgf-cust')) { toast('Customer is required', 'e'); return; }
    if (!fgVal('fgf-reason')) { toast('Pick a reason', 'e'); return; }
    if (!fgVal('fgf-cond')) { toast('Pick the condition', 'e'); return; }
    fgSend(btn, { action: 'fgIn', kind: 'return', date: fgVal('fgf-date'), model: m, qty: fgVal('fgf-qty'), customer: fgVal('fgf-cust'), orderId: fgVal('fgf-order'),
      reason: fgVal('fgf-reason'), condition: fgVal('fgf-cond'), barcode: fgVal('fgf-bc'), remarks: fgVal('fgf-rem') }, 'Return saved');
  });
}

function fgOutModal() {
  fgOpen('FG Out', `<div class="form-grid">${fgDateField('fgf-date')}${fgModelField('fgf-model')}
    <div class="form-group"><label class="form-label">Qty</label><input class="form-control" type="number" min="1" step="1" id="fgf-qty"><div id="fgf-avail" style="font-size:12px;color:var(--muted);margin-top:4px;"></div></div>
    <div class="form-group"><label class="form-label">Customer</label><input class="form-control" id="fgf-cust" placeholder="Customer name"></div>
    <div class="form-group"><label class="form-label">Order ID — optional</label><input class="form-control" id="fgf-order" placeholder="ORD-0000"></div>
    <div class="form-group"><label class="form-label">Barcode(s) — optional</label><input class="form-control" id="fgf-bc"></div>
    <div class="form-group" style="grid-column:1/-1;"><label class="form-label">Remarks</label><input class="form-control" id="fgf-rem"></div></div>`, btn => {
    const m = fgVal('fgf-model'); if (!fgModelOk(m)) return;
    if (!fgVal('fgf-cust')) { toast('Customer is required', 'e'); return; }
    const s = FG.stock.find(x => x.model === m), q = Number(fgVal('fgf-qty')) || 0;
    if (q > (s ? s.ready : 0)) { toast('Only ' + (s ? s.ready : 0) + ' ready for ' + m, 'e'); return; }
    fgSend(btn, { action: 'fgOut', date: fgVal('fgf-date'), model: m, qty: fgVal('fgf-qty'), customer: fgVal('fgf-cust'), orderId: fgVal('fgf-order'),
      barcode: fgVal('fgf-bc'), remarks: fgVal('fgf-rem') }, 'FG out saved');
  });
  document.getElementById('fgf-model').addEventListener('input', e => {
    const s = FG.stock.find(x => x.model === e.target.value.trim());
    document.getElementById('fgf-avail').textContent = e.target.value.trim() ? 'Ready: ' + (s ? s.ready : 0) : '';
  });
}

function fgHoldModal(id, act) {
  const h = FG.holds.find(x => x.id === id); if (!h) return;
  fgOpen(act === 'release' ? 'Checked OK → move to ready stock' : 'Send to Service', `<p style="margin:0 0 12px;">${fgEsc(h.id)} · ${fgEsc(h.model)} · on hold: <b>${h.left}</b></p>
    <div class="form-grid">${fgDateField('fgf-date')}
    <div class="form-group"><label class="form-label">Qty</label><input class="form-control" type="number" min="1" max="${h.left}" step="1" id="fgf-qty" value="${h.left}"></div>
    <div class="form-group" style="grid-column:1/-1;"><label class="form-label">${act === 'service' ? 'Why it goes to Service' : 'Remarks'}</label><input class="form-control" id="fgf-rem"></div></div>`, btn => {
    if (act === 'service' && !fgVal('fgf-rem')) { toast('Write why it goes to Service', 'e'); return; }
    fgSend(btn, { action: 'fgHold', ref: id, act, date: fgVal('fgf-date'), qty: fgVal('fgf-qty'), remarks: fgVal('fgf-rem') }, act === 'release' ? 'Moved to ready stock' : 'Sent to Service');
  });
}

/* Opening + Physical Count: kai models ek saath (har line: model + qty) */
function fgLinesHtml(qtyLabel) {
  return `<div id="fgLines"></div><button type="button" class="btn btn-sm" onclick="fgAddLine('${qtyLabel}')">+ Add model</button>`;
}
function fgAddLine(qtyLabel) {
  const box = document.getElementById('fgLines'), i = box.children.length;
  const d = document.createElement('div');
  d.className = 'form-grid fg-line';
  d.style.marginBottom = '8px';
  d.innerHTML = `<div class="form-group"><label class="form-label">Model ${i + 1}</label><input class="form-control fgl-m" list="fgModelList" autocomplete="off"></div>
    <div class="form-group"><label class="form-label">${qtyLabel}</label><input class="form-control fgl-q" type="number" min="0" step="1"></div>`;
  box.appendChild(d);
}
function fgReadLines(qtyKey) {
  const out = [], seen = new Set();
  for (const d of document.querySelectorAll('#fgLines .fg-line')) {
    const m = d.querySelector('.fgl-m').value.trim(), q = d.querySelector('.fgl-q').value.trim();
    if (!m && !q) continue;
    if (!fgModelOk(m)) return null;
    if (q === '') { toast('Qty missing for ' + m, 'e'); return null; }
    if (seen.has(m)) { toast('Model repeated: ' + m, 'e'); return null; }
    seen.add(m);
    out.push({ model: m, [qtyKey]: q });
  }
  if (!out.length) { toast('Add at least one model', 'e'); return null; }
  return out;
}

function fgOpeningModal() {
  const done = FG.openingDone.length ? `<p style="margin:0 0 12px;font-size:12px;color:var(--muted);">Opening already saved for ${FG.openingDone.length} model(s). ${FG.isAdmin ? 'As Admin you can add again (cancel the old one first).' : 'Only Admin can change those.'}</p>` : '';
  fgOpen('FG Opening Stock (one time, after physical count)', done + `<div class="form-grid">${fgDateField('fgf-date')}<div class="form-group"><label class="form-label">Remarks</label><input class="form-control" id="fgf-rem"></div></div>` + fgLinesHtml('Qty'), btn => {
    const lines = fgReadLines('qty'); if (!lines) return;
    if (lines.some(l => !(Number(l.qty) > 0))) { toast('Opening qty must be above 0', 'e'); return; }
    if (!confirm('Save opening for ' + lines.length + ' model(s)? After saving, only Admin can change it.')) return;
    fgSend(btn, { action: 'fgOpening', date: fgVal('fgf-date'), remarks: fgVal('fgf-rem'), items: JSON.stringify(lines) }, 'Opening saved');
  });
  for (let i = 0; i < 3; i++) fgAddLine('Qty');
}

function fgCountModal() {
  fgOpen('Physical Count', `<p style="margin:0 0 12px;font-size:12px;color:var(--muted);">Count ready + on-hold batteries together. This only records the count — stock does not change.</p>
    <div class="form-grid">${fgDateField('fgf-date')}<div class="form-group"><label class="form-label">Remarks</label><input class="form-control" id="fgf-rem"></div></div>` + fgLinesHtml('Counted qty'), btn => {
    const lines = fgReadLines('physical'); if (!lines) return;
    fgSend(btn, { action: 'fgCount', date: fgVal('fgf-date'), remarks: fgVal('fgf-rem'), items: JSON.stringify(lines) }, 'Count saved');
  });
  FG.stock.filter(s => s.ready || s.hold).forEach(s => { fgAddLine('Counted qty'); const l = document.querySelector('#fgLines .fg-line:last-child .fgl-m'); l.value = s.model; });
  if (!document.querySelectorAll('#fgLines .fg-line').length) fgAddLine('Counted qty');
}

function fgAdjustModal() {
  fgOpen('Adjust FG Stock (Admin)', `<div class="form-grid">${fgDateField('fgf-date')}${fgModelField('fgf-model')}
    <div class="form-group"><label class="form-label">Qty (+ add / − remove)</label><input class="form-control" type="number" step="1" id="fgf-qty" placeholder="e.g. -2"></div>
    <div class="form-group"><label class="form-label">Reason</label><input class="form-control" id="fgf-rem" placeholder="e.g. Physical count difference"></div></div>`, btn => {
    const m = fgVal('fgf-model'); if (!fgModelOk(m)) return;
    if (!fgVal('fgf-rem')) { toast('Write the reason', 'e'); return; }
    fgSend(btn, { action: 'fgAdjust', date: fgVal('fgf-date'), model: m, qty: fgVal('fgf-qty'), remarks: fgVal('fgf-rem') }, 'Stock adjusted');
  });
}

function fgCancelModal(id) {
  fgOpen('Cancel entry ' + id, `<p style="margin:0 0 12px;">The entry stays in the ledger, marked Cancelled, and stops counting in stock.</p>
    <div class="form-group"><label class="form-label">Reason</label><input class="form-control" id="fgf-rem"></div>`, btn => {
    if (!fgVal('fgf-rem')) { toast('Write the reason', 'e'); return; }
    fgSend(btn, { action: 'fgCancel', id, reason: fgVal('fgf-rem') }, id + ' cancelled');
  });
}


/* ---------------- Full Stock: FG + Packed (PLT) + On the line (PLT) ----------------
 * GAS: FgPlt.gs (getFGPlt / fgReceive) · PLT se sirf padhta hai · Receive = normal FG In (Ref PLT) */
function fgLoadPlt() {
  FG.pltBusy = true; FG.pltErr = '';
  if (FG.view === 'full') fgRender();
  api({ action: 'getFGPlt' }, r => {
    FG.pltBusy = false;
    if (!r || !r.success) FG.pltErr = (r && r.message) || 'Could not load Battery Production data';
    else FG.plt = r;
    if (FG.view === 'full') fgRender();
  });
}
function fgFullHtml() {
  const P = FG.plt;
  const ready = FG.stock.reduce((s, x) => s + (x.ready || 0), 0), hold = FG.stock.reduce((s, x) => s + (x.hold || 0), 0);
  const packedN = P ? P.packed.reduce((s, x) => s + x.qty, 0) : 0;
  const lineN = P ? (P.line || []).reduce((s, x) => s + x.pending, 0) : 0;
  const box = (ico, lbl, val, sub) => `<div style="flex:1;min-width:170px;border:1px solid var(--border);border-radius:10px;padding:12px 14px;">
    <div style="font-size:12px;color:var(--muted);">${ico} ${lbl}</div><div style="font-size:26px;font-weight:700;margin-top:2px;">${val}</div>
    <div style="font-size:11px;color:var(--muted);">${sub}</div></div>`;
  let h = `<div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:14px;">
    ${box('📦', 'In FG (Ready)', ready, hold ? hold + ' more on hold' : 'From the FG ledger')}
    ${box('✅', 'Packed, not received in FG', P ? packedN : '…', 'Packed on the line after the FG opening')}
    ${box('🔧', 'On the line', P ? lineN : '…', P && P.lineFrom ? 'From the ' + fgEsc(P.lineFrom.slice(0, 10)) + ' count + new labels − packed' : 'Not packed yet')}</div>`;
  if (FG.pltBusy && !P) return h + '<div class="loading"><div class="spin"></div> Loading Battery Production data...</div>';
  if (FG.pltErr) h += `<div class="empty"><div class="empty-ico">⚠️</div><div class="empty-txt">${fgEsc(FG.pltErr)}</div></div>`;
  if (!P) return h;
  if (P.noOpening) h += `<div style="padding:10px 12px;border-radius:8px;background:var(--warn-soft);color:var(--warn);font-size:13px;margin-bottom:12px;">Save the FG Opening first. Packed batteries are counted only after the opening.</div>`;
  h += fgPackedHtml(P) + fgPendingHtml(P) + fgLineHtml(P);
  return h + `<div style="margin-top:10px;"><button class="btn btn-sm" onclick="fgLoadPlt()">↻ Refresh line data</button></div>`;
}
function fgPackedHtml(P) {
  let h = `<div class="card-t" style="margin:6px 0 8px;font-weight:700;">✅ Packed — waiting to be received in FG</div>`;
  if (!P.packed.length) return h + `<div style="font-size:13px;color:var(--muted);margin-bottom:16px;">Nothing waiting.${P.openingFrom ? ' (Counting from ' + fgEsc(P.openingFrom) + ')' : ''}</div>`;
  return h + `<div class="table-wrap" style="margin-bottom:18px;"><table><thead><tr><th>Model</th><th>Hall</th><th>Qty</th><th>Oldest packed</th><th></th></tr></thead><tbody>${
    P.packed.map((x, i) => `<tr><td><b>${fgEsc(x.model)}</b>${fgSub(x.model)}</td><td>${fgEsc(x.hall)}</td><td><b>${x.qty}</b></td><td>${fgEsc(x.since)}</td>
      <td style="white-space:nowrap;"><button class="btn btn-sm" onclick="fgPackedSerials(${i})">Serials</button>
      ${P.canWrite ? `<button class="btn btn-sm btn-primary" onclick="fgReceiveModal(${i})">Receive</button>` : ''}</td></tr>`).join('')
  }</tbody></table></div>`;
}
function fgPackedSerials(i) {
  const x = FG.plt.packed[i]; if (!x) return;
  fgOpen('Packed — ' + x.model, `<div style="font-size:13px;line-height:1.9;font-family:var(--mono,monospace);">${x.serials.map(fgEsc).join('<br>')}</div>`, () => closeModal('fgModal'));
  const b = document.getElementById('fgModalSave'); b.textContent = 'Close';
}
function fgReceiveModal(i) {
  const x = FG.plt.packed[i]; if (!x) return;
  fgOpen('Receive in FG — ' + x.model, `<div class="form-grid">${fgDateField('fgr-date')}
    <div class="form-group"><label class="form-label">Qty (waiting: ${x.qty})</label><input class="form-control" type="number" min="1" max="${x.qty}" step="1" id="fgr-qty" value="${x.qty}"></div>
    <div class="form-group" style="grid-column:1/-1;"><label class="form-label">Remarks</label><input class="form-control" id="fgr-rem" placeholder="Optional"></div></div>
    <div style="font-size:12px;color:var(--muted);margin-top:6px;">Count the batteries before saving. The oldest packed serials are received first.</div>`, btn => {
    const q = Number(fgVal('fgr-qty'));
    if (!q || q < 1 || q > x.qty || Math.floor(q) !== q) { toast('Qty must be 1 to ' + x.qty, 'e'); return; }
    btn.disabled = true; btn.textContent = 'Saving...';
    api({ action: 'fgReceive', date: fgVal('fgr-date'), model: x.model, qty: q, remarks: fgVal('fgr-rem') }, r => {
      btn.disabled = false; btn.textContent = 'Save';
      if (!r || !r.success) { toast((r && r.message) || 'Save failed', 'e'); return; }
      toast('Received in FG', 's');
      closeModal('fgModal');
      FG.plt = null;
      loadFG();
    });
  });
}
function fgPendingHtml(P) {
  const L = P.line || [];
  let h = `<div class="card-t" style="margin:6px 0 8px;font-weight:700;">🔧 On the line — pending, by model</div>`;
  if (!P.lineFrom) return h + `<div style="font-size:13px;color:var(--muted);margin-bottom:16px;">No line opening count saved yet.</div>`;
  if (!L.length) return h + `<div style="font-size:13px;color:var(--muted);margin-bottom:16px;">Nothing pending on the line.</div>`;
  const t = k => L.reduce((s, x) => s + (x[k] || 0), 0);
  return h + `<div style="font-size:12px;color:var(--muted);margin-bottom:6px;">Counted from ${fgEsc(P.lineFrom)}. Pending = count (waiting pack + on line) + new labels − packed since.</div>
  <div class="table-wrap" style="margin-bottom:18px;"><table><thead><tr><th>Model</th><th>Waiting pack (count)</th><th>On line (count)</th><th>New labels since</th><th>Packed since</th><th>Pending now</th></tr></thead><tbody>${
    L.map(x => `<tr><td><b>${fgEsc(x.model)}</b>${fgSub(x.model)}${x.remarks && !/^Physical count/.test(x.remarks) ? `<div style="font-size:11px;color:var(--warn);">${fgEsc(x.remarks)}</div>` : ''}</td>
      <td>${x.openPack || '·'}</td><td>${x.openLine || '·'}</td><td>${x.newLabels ? '+' + x.newLabels : '·'}</td><td>${x.packedSince ? '−' + x.packedSince : '·'}</td><td><b>${x.pending}</b></td></tr>`).join('')
  }<tr><td><b>Total</b></td><td><b>${t('openPack')}</b></td><td><b>${t('openLine')}</b></td><td><b>${t('newLabels')}</b></td><td><b>${t('packedSince')}</b></td><td><b>${t('pending')}</b></td></tr></tbody></table></div>`;
}
function fgLineHtml(P) {
  let h = `<div class="card-t" style="margin:6px 0 4px;font-weight:700;">📍 Stage detail — batteries scanned after the count</div>
    <div style="font-size:12px;color:var(--muted);margin-bottom:8px;">Older Battery Production data is left out because it was not scanned at packing.</div>`;
  if (!P.online.length) return h + `<div style="font-size:13px;color:var(--muted);">No scans on the line yet after the count.</div>`;
  const halls = P.online.map(x => x.hall);
  if (!FG.lineHall || halls.indexOf(FG.lineHall) < 0) FG.lineHall = halls[0];
  h += `<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px;">${P.online.map(x => {
    const n = Object.keys(x.cells).reduce((a, k) => a + x.cells[k].length, 0);
    return `<button class="btn btn-sm${x.hall === FG.lineHall ? ' btn-primary' : ''}" data-h="${fgEsc(x.hall)}" onclick="FG.lineHall=this.dataset.h;FG.lineCell='';fgRender()">${fgEsc(x.hall)} (${n})</button>`;
  }).join('')}</div>`;
  const H = P.online.find(x => x.hall === FG.lineHall);
  const stages = H.stages.filter(st => Object.keys(H.cells).some(k => k.indexOf(st + '|') === 0));
  const models = [...new Set(Object.keys(H.cells).map(k => k.slice(k.indexOf('|') + 1)))].sort();
  const cnt = (st, m) => (H.cells[st + '|' + m] || []).length;
  h += `<div class="table-wrap"><table><thead><tr><th>Model</th>${stages.map(st => `<th>${fgEsc(st)}</th>`).join('')}<th>Total</th></tr></thead><tbody>${
    models.map(m => `<tr><td><b>${fgEsc(m)}</b>${fgSub(m)}</td>${stages.map(st => { const n = cnt(st, m);
      return `<td>${n ? `<a href="javascript:void(0)" data-k="${fgEsc(st + '|' + m)}" onclick="FG.lineCell=this.dataset.k;fgRender()" style="font-weight:600;">${n}</a>` : '<span style="color:var(--muted);">·</span>'}</td>`; }).join('')}
      <td><b>${stages.reduce((a, st) => a + cnt(st, m), 0)}</b></td></tr>`).join('')
  }<tr><td><b>Total</b></td>${stages.map(st => `<td><b>${models.reduce((a, m) => a + cnt(st, m), 0)}</b></td>`).join('')}<td><b>${models.reduce((a, m) => a + stages.reduce((b, st) => b + cnt(st, m), 0), 0)}</b></td></tr></tbody></table></div>`;
  const L = FG.lineCell && H.cells[FG.lineCell];
  if (L) {
    const [st, m] = [FG.lineCell.slice(0, FG.lineCell.indexOf('|')), FG.lineCell.slice(FG.lineCell.indexOf('|') + 1)];
    h += `<div style="margin-top:12px;"><div style="font-weight:600;font-size:13px;margin-bottom:6px;">${fgEsc(m)} at ${fgEsc(st)} — ${L.length} (oldest first)
      <a href="javascript:void(0)" onclick="FG.lineCell='';fgRender()" style="margin-left:8px;font-weight:400;">close</a></div>
      <div class="table-wrap"><table><thead><tr><th>Serial</th><th>Last moved</th></tr></thead><tbody>${
      L.map(s => `<tr><td style="font-family:var(--mono,monospace);">${fgEsc(s[0])}</td><td>${fgEsc(s[1] || '—')}</td></tr>`).join('')}</tbody></table></div></div>`;
  }
  return h;
}
