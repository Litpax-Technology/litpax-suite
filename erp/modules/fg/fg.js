/* ERP — FG (Finished Goods: batteries) · core.js ke globals (api, toast, setText, openModal, closeModal) use karta hai
 * GAS: FgStock.gs (ledger) + FgPlt.gs (Line par / Prepacking / FG — PLT se apne aap, Stock_Count)
 * FG me 2 Wheeler + Prismatic Battery Packing scan se apne aap aati hain · manual hall (E-Cycle) "+ FG In" se
 * Entry: Dispatch + Admin · Cancel / Adjust / dobara Opening: sirf Admin (backend bhi yahi check karta hai) */
let FG = { rows: [], stock: [], holds: [], counts: [], models: [], reasons: [], openingDone: [], canWrite: false, isAdmin: false, view: 'on', model: '',
  plt: null, pltErr: '' };
const FG_AREAS = [['Line', '🔧 Line par'], ['Prepacking', '🟡 Prepacking'], ['FG', '📦 FG']];

function fgCode(m) { return typeof m === 'string' ? m : (m && m.code) || ''; }
function fgInfo(code) { const k = String(code || '').toLowerCase(); return FG.models.find(m => fgCode(m).toLowerCase() === k) || null; }
function fgMeta(code) { const m = fgInfo(code); return m && typeof m === 'object' ? [m.category, m.chemistry].filter(Boolean).join(' · ') : ''; }
function fgEsc(v) { return String(v == null ? '' : v).replace(/[<>&"']/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&#39;' }[c])); }
function fgToday() { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
function fgDmy(s) { const m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? `${m[3]}/${m[2]}/${m[1]}` : fgEsc(s); }
function fgMk(m) { return String(m || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); }
const FG_TYPE_BADGE = { 'Opening': 'b-advance', 'In': 'b-ready', 'Auto': 'b-ready', 'Return': 'b-pdc', 'Release': 'b-ready', 'To Service': 'b-credit', 'Out': 'b-dispatched', 'Adjust': 'b-pending' };
const FG_TYPE_LABEL = { 'In': 'From Production', 'Auto': 'Packed (auto)', 'Return': 'Customer Return', 'Release': 'Hold → Ready', 'To Service': 'Hold → Service' };

/* ---------------- load: ledger (getFG) + teeno dabbe (getFGPlt) ek saath ---------------- */
function loadFG() {
  const box = document.getElementById('fg-body');
  if (box) box.innerHTML = '<div class="loading"><div class="spin"></div> Loading...</div>';
  let left = 2, fail = '';
  const done = () => { if (--left) return;
    if (fail) { if (box) box.innerHTML = `<div class="empty"><div class="empty-ico">⚠️</div><div class="empty-txt">${fgEsc(fail)}</div></div>`; return; }
    fgStats(); fgButtons(); fgRender(); };
  api({ action: 'getFG' }, r => {
    if (!r || !r.success) fail = (r && r.message) || 'Load failed';
    else Object.assign(FG, { rows: r.rows || [], stock: r.stock || [], holds: r.holds || [], counts: r.counts || [], models: r.models || [],
      reasons: r.reasons || [], openingDone: r.openingDone || [], canWrite: !!r.canWrite, isAdmin: !!r.isAdmin });
    done();
  });
  api({ action: 'getFGPlt' }, r => {
    if (!r || !r.success) { FG.plt = null; FG.pltErr = (r && r.message) || 'Could not load Line / Prepacking data'; }
    else { FG.plt = r; FG.pltErr = r.err || ''; }
    done();
  });
}

function fgBuckets() { return (FG.plt && FG.plt.buckets) || []; }
function fgSum(list, k) { return list.reduce((s, x) => s + (Number(x[k]) || 0), 0); }
/** Aaj: bani = auto packing (PLT) + haath wali FG In · gayi = FG Out */
function fgTodayNums() {
  const t = fgToday(), act = FG.rows.filter(r => r.Status !== 'Cancelled' && r.Date === t);
  const auto = fgSum(fgBuckets(), 'today');
  const manual = act.filter(r => r.Type === 'In' && r.Ref !== 'PLT').reduce((s, r) => s + r.Qty, 0);
  return { made: auto + manual, out: act.filter(r => r.Type === 'Out').reduce((s, r) => s + r.Qty, 0) };
}

function fgStats() {   // purane box ab page pe nahi — jo id mile wahi bharo
  const B = fgBuckets(), t = fgTodayNums(), has = !!FG.plt;
  const setText = (id, v) => { const e = document.getElementById(id); if (e) e.textContent = v; };
  setText('fg-line', has ? fgSum(B, 'line') : '—');
  setText('fg-prepack', has ? fgSum(B, 'prepack') : '—');
  setText('fg-ready', FG.stock.reduce((s, x) => s + (x.ready || 0), 0));
  setText('fg-hold', FG.stock.reduce((s, x) => s + (x.hold || 0), 0));
  setText('fg-in-today', t.made);
  setText('fg-out-today', t.out);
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
  if (v !== 'ledger') FG.model = '';
  document.querySelectorAll('#fgTabs .btn').forEach(b => b.classList.toggle('btn-primary', b.dataset.v === v));
  fgRender();
}

/* "More ▾" menu */
function fgMore(ev) {
  ev.stopPropagation();
  const m = document.getElementById('fgMoreMenu');
  const open = m.style.display !== 'block';
  m.style.display = open ? 'block' : 'none';
  if (open) setTimeout(() => document.addEventListener('click', function close() { m.style.display = 'none'; document.removeEventListener('click', close); }), 0);
}

function fgRender() {
  const box = document.getElementById('fg-body');
  if (!box) return;
  document.getElementById('fg-ledger-tools').style.display = FG.view === 'ledger' ? 'flex' : 'none';
  if (FG.view === 'day') { FG.view = 'on'; FG.onMode = 'date'; box.innerHTML = fgOnClear(); }
  else if (FG.view === 'man') box.innerHTML = fgManTab();
  else if (FG.view === 'on') box.innerHTML = fgOnSimple();
  else if (FG.view === 'onfull') box.innerHTML = fgOnTab();
  else if (FG.view === 'cmp') box.innerHTML = fgCmpTab();
  else if (FG.view === 'led') box.innerHTML = fgLedgerBook();
  else if (FG.view === 'stock') box.innerHTML = fgStockHtml();
  else if (FG.view === 'hold') box.innerHTML = fgHoldHtml();
  else if (FG.view === 'ledger') box.innerHTML = fgLedgerHtml();
  else if (FG.view === 'manual') box.innerHTML = fgCmpTab();
  else box.innerHTML = fgCountHtml();
}

function fgSub(code) { const t = fgMeta(code); return t ? `<div style="font-size:11px;color:var(--muted);">${fgEsc(t)}</div>` : ''; }
function fgEmpty(t) { return `<div class="empty"><div class="empty-ico">📦</div><div class="empty-txt">${fgEsc(t)}</div></div>`; }
function fgNote(t, warn) { return `<div style="padding:8px 12px;border-radius:8px;background:${warn ? 'var(--warn-soft,#fff7e6)' : 'var(--accent-dim,#eef2ff)'};color:${warn ? 'var(--warn,#b45309)' : 'inherit'};font-size:12.5px;margin-bottom:10px;">${t}</div>`; }

/* ---------------- Stock: model-wise Line par · Prepacking · FG ---------------- */
function fgStockRows() {
  const map = {};
  fgBuckets().forEach(b => { map[fgMk(b.model)] = Object.assign({}, b); });
  if (!FG.plt) FG.stock.forEach(s => { map[fgMk(s.model)] = { model: s.model, line: 0, prepack: 0, fg: s.ready, hold: s.hold, today: 0, hall: '', manual: false }; });
  return Object.values(map).map(r => Object.assign(r, { cat: (fgInfo(r.model) || {}).category || '' }));
}
function fgStockHtml() {
  const P = FG.plt, rowsAll = fgStockRows(), cat = FG.cat || '', q = (FG.q || '').toLowerCase();
  let h = '';
  if (FG.pltErr) h += fgNote('⚠️ ' + fgEsc(FG.pltErr) + ' — FG numbers may be missing today\'s packing.', true);
  if (P && P.noLineOpening) h += fgNote('Line opening count is not saved yet — Line par / Prepacking cannot be worked out.', true);
  const t = fgTodayNums();
  h += `<div style="display:flex;gap:14px;flex-wrap:wrap;align-items:center;margin-bottom:10px;font-size:13px;">
    <span>Today: <b>Made ${t.made}</b> · <b>Out ${t.out}</b></span>
    ${P && P.from ? `<span style="color:var(--muted);">Counting from ${fgEsc(P.from)} (physical count)</span>` : ''}
    ${P && P.manualHalls && P.manualHalls.length ? `<span style="color:var(--muted);">Manual FG In: ${fgEsc(P.manualHalls.join(', '))}</span>` : ''}</div>`;
  const cats = [...new Set(rowsAll.map(r => r.cat).filter(Boolean))].sort();
  h += `<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px;">
    <input class="search-input" placeholder="Search model..." value="${fgEsc(FG.q || '')}" oninput="FG.q=this.value;fgRenderSoon()" style="width:200px;padding:6px 10px;font-size:12px;">
    ${cats.length ? `<select class="form-control" style="width:auto;padding:5px 8px;font-size:12px;" onchange="FG.cat=this.value;fgRender()">
      <option value="">All categories</option>${cats.map(c => `<option${c === cat ? ' selected' : ''}>${fgEsc(c)}</option>`).join('')}</select>` : ''}</div>`;
  const list = rowsAll.filter(r => (!cat || r.cat === cat) && (!q || r.model.toLowerCase().includes(q)));
  if (!list.length) return h + fgEmpty(FG.rows.length ? 'No stock' : 'No FG entries yet — start with Opening');
  const n = (v, man) => man ? '<span style="color:var(--muted);" title="Manual hall — physical count only">—</span>' : (v ? `<b>${v}</b>` : '<span style="color:var(--muted);">0</span>');
  h += `<div class="table-wrap"><table><thead><tr><th>Model</th><th>Category</th><th>🔧 Line par</th><th>🟡 Prepacking</th><th>📦 FG ready</th><th>Hold</th><th>Total</th><th>Made today</th><th></th></tr></thead><tbody>${
    list.map(r => `<tr><td><a href="javascript:void(0)" data-m="${fgEsc(r.model)}" onclick="fgStageModal(this.dataset.m)" title="Where are these batteries?"><b>${fgEsc(r.model)}</b></a>${r.hall ? `<div style="font-size:11px;color:var(--muted);">${fgEsc(r.hall)}${r.manual ? ' · manual' : ''}</div>` : ''}</td>
      <td>${fgEsc(r.cat)}</td><td>${n(r.line, r.manual)}</td><td>${n(r.prepack, r.manual)}</td><td>${n(r.fg)}</td>
      <td>${r.hold ? `<span class="badge b-pending">${r.hold}</span>` : '<span style="color:var(--muted);">0</span>'}</td>
      <td>${(r.line || 0) + (r.prepack || 0) + (r.fg || 0) + (r.hold || 0)}</td><td>${r.today ? '+' + r.today : '<span style="color:var(--muted);">·</span>'}</td>
      <td><button class="btn btn-sm" data-m="${fgEsc(r.model)}" onclick="fgShowModel(this.dataset.m)">Entries</button></td></tr>`).join('')
  }<tr style="font-weight:700;"><td>Total</td><td></td><td>${fgSum(list, 'line')}</td><td>${fgSum(list, 'prepack')}</td><td>${fgSum(list, 'fg')}</td><td>${fgSum(list, 'hold')}</td>
    <td>${fgSum(list, 'line') + fgSum(list, 'prepack') + fgSum(list, 'fg') + fgSum(list, 'hold')}</td><td>${fgSum(list, 'today')}</td><td></td></tr></tbody></table></div>`;
  return h;
}
let fgRenderT = 0;
function fgRenderSoon() {
  clearTimeout(fgRenderT);
  fgRenderT = setTimeout(() => { const a = document.activeElement, pos = a && a.selectionStart; fgRender();
    const s = document.querySelector('#fg-body .search-input'); if (s) { s.focus(); try { s.setSelectionRange(pos, pos); } catch (e) {} } }, 200);
}

function fgShowModel(m) {
  FG.model = m;
  fgView('ledger');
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

/* ---------------- History: ledger + auto packing (din + model wise) ---------------- */
function fgAllRows() {
  const auto = ((FG.plt && FG.plt.autoDays) || []).map(a => ({ 'FG ID': 'AUTO', Date: a.date, Type: 'Auto', Model: a.model, Qty: a.qty, Status: 'Active',
    Remarks: 'Battery Packing scans (last ' + (a.last || '').slice(11) + ')', By: 'PLT', _auto: 1 }));
  // purani "Receive" wali In (Ref PLT) ab auto me gini jaati hai — dikhti hai par stock me dobara nahi
  return FG.rows.map(r => (r.Type === 'In' && r.Ref === 'PLT' && r.Status !== 'Cancelled') ? Object.assign({}, r, { _old: 1 }) : r)
    .concat(auto).sort((a, b) => a.Date < b.Date ? 1 : a.Date > b.Date ? -1 : 0);
}
function fgLedgerRows() {
  const q = (document.getElementById('fgSearch')?.value || '').toLowerCase();
  const ty = document.getElementById('fgType')?.value || '';
  const from = document.getElementById('fgFrom')?.value || '', to = document.getElementById('fgTo')?.value || '';
  const st = document.getElementById('fgStatus')?.value || 'Active';
  return fgAllRows().filter(r => (!FG.model || fgMk(r.Model) === fgMk(FG.model)) && (!ty || r.Type === ty) && (!from || r.Date >= from) && (!to || r.Date <= to)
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
      return `<tr style="${off ? 'opacity:.5;text-decoration:line-through;' : r._old ? 'opacity:.6;' : ''}"><td class="td-id">${fgEsc(r['FG ID'])}</td><td>${fgDmy(r.Date)}</td>
        <td><span class="badge ${FG_TYPE_BADGE[r.Type] || ''}">${fgEsc(FG_TYPE_LABEL[r.Type] || r.Type)}</span></td><td>${fgEsc(r.Model)}${fgSub(r.Model)}</td>
        <td><b>${sign}${r.Qty}</b></td><td>${r.Condition === 'Hold' ? 'Needs check' : fgEsc(r.Condition || '')}</td><td>${fgEsc(r.Customer || '')}</td><td>${fgEsc(r['Order ID'] || '')}</td>
        <td style="max-width:160px;word-break:break-all;">${fgEsc(r.Barcode || '')}</td>
        <td style="max-width:220px;">${fgEsc([r.Reason, r.Remarks, r.Ref && 'Ref ' + r.Ref].filter(Boolean).join(' · '))}${r._old ? '<div style="color:var(--muted);">Old receive — now counted by the auto packing row</div>' : ''}${off ? `<div style="color:var(--error);text-decoration:none;">Cancelled: ${fgEsc(r['Cancel Reason'])} (${fgEsc(r['Cancelled By'])})</div>` : ''}</td>
        <td>${fgEsc(r.By || '')}</td><td>${off ? 'Cancelled' : 'Active'}</td>
        <td>${FG.isAdmin && !off && !r._auto ? `<button class="btn btn-sm" onclick="fgCancelModal('${fgEsc(r['FG ID'])}')">Cancel</button>` : ''}</td></tr>`;
    }).join('')
  }</tbody></table></div>`;
}

/* ---------------- Counts: har area ki aakhri ginti + farak, phir poori history ---------------- */
function fgCountRows() { return (FG.plt && FG.plt.counts) || []; }
function fgCountHtml() {
  const C = fgCountRows();
  let h = '';
  if (!C.length && !FG.counts.length) return fgEmpty('No physical counts yet — use "Physical Count"');
  // har area ki sabse nayi count (Count ID) ka saar
  const last = {};
  C.forEach(c => { if (!last[c.Area]) last[c.Area] = c['Count ID']; });
  h += `<div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:16px;">${FG_AREAS.map(([a, lbl]) => {
    const id = last[a]; if (!id) return `<div style="flex:1;min-width:200px;border:1px solid var(--border);border-radius:10px;padding:10px 12px;"><div style="font-weight:700;">${lbl}</div><div style="font-size:12px;color:var(--muted);margin-top:4px;">Not counted yet</div></div>`;
    const rows = C.filter(c => c['Count ID'] === id), off = rows.filter(c => c.Difference !== '' && Number(c.Difference) !== 0);
    return `<div style="flex:1;min-width:200px;border:1px solid var(--border);border-radius:10px;padding:10px 12px;">
      <div style="font-weight:700;">${lbl} <span style="font-weight:400;font-size:12px;color:var(--muted);">${fgDmy(rows[0].Date)} · ${fgEsc(rows[0].By)}</span></div>
      <div style="font-size:13px;margin-top:4px;">${off.length ? `<span style="color:var(--error);font-weight:700;">${off.length} model(s) don't match</span>` : '<span style="color:var(--success);font-weight:700;">All match ✓</span>'} · ${rows.length} counted</div>
      ${off.slice(0, 8).map(c => `<div style="font-size:12px;">${fgEsc(c.Model)}: counted ${fgEsc(c.Physical)}, system ${fgEsc(c.System)} (<b style="color:var(--error);">${Number(c.Difference) > 0 ? '+' : ''}${fgEsc(c.Difference)}</b>)</div>`).join('')}
      ${off.length > 8 ? `<div style="font-size:12px;color:var(--muted);">+${off.length - 8} more below</div>` : ''}</div>`;
  }).join('')}</div>`;
  if (C.length) h += `<div class="table-wrap"><table><thead><tr><th>Count ID</th><th>Date</th><th>Area</th><th>Model</th><th>Counted</th><th>System</th><th>Difference</th><th>Remarks</th><th>By</th></tr></thead><tbody>${
    C.map(c => { const blank = c.Difference === '', d = Number(c.Difference) || 0; return `<tr><td class="td-id">${fgEsc(c['Count ID'])}</td><td>${fgDmy(c.Date)}</td><td>${fgEsc(c.Area)}</td><td>${fgEsc(c.Model)}</td>
      <td><b>${fgEsc(c.Physical)}</b></td><td>${blank ? '—' : fgEsc(c.System)}</td>
      <td style="font-weight:700;color:${blank ? 'var(--muted)' : d ? 'var(--error)' : 'var(--success)'};">${blank ? '—' : (d > 0 ? '+' : '') + d}</td><td>${fgEsc(c.Remarks)}</td><td>${fgEsc(c.By)}</td></tr>`; }).join('')
  }</tbody></table></div>`;
  if (FG.counts.length) h += `<div style="font-weight:700;margin:16px 0 6px;">Older FG counts</div><div class="table-wrap"><table><thead><tr><th>Count ID</th><th>Date</th><th>Model</th><th>Physical</th><th>System Ready</th><th>System Hold</th><th>Difference</th><th>By</th></tr></thead><tbody>${
    FG.counts.map(c => { const d = Number(c.Difference) || 0; return `<tr><td class="td-id">${fgEsc(c['Count ID'])}</td><td>${fgDmy(c.Date)}</td><td>${fgEsc(c.Model)}</td>
      <td><b>${fgEsc(c.Physical)}</b></td><td>${fgEsc(c['System Ready'])}</td><td>${fgEsc(c['System Hold'])}</td>
      <td style="font-weight:700;color:${d ? 'var(--error)' : 'var(--success)'};">${d > 0 ? '+' : ''}${d}</td><td>${fgEsc(c.By)}</td></tr>`; }).join('')
  }</tbody></table></div>`;
  return h;
}

/* ---------------- CSV export (history, jo filter laga hai wahi) ---------------- */
function fgExport() {
  const H = ['FG ID', 'Date', 'Type', 'Model', 'Qty', 'Condition', 'Customer', 'Order ID', 'Barcode', 'Reason', 'Remarks', 'Ref', 'By', 'Status', 'Cancel Reason'];
  const cell = v => { const s = String(v == null ? '' : v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  const csv = [H.join(',')].concat(fgLedgerRows().map(r => H.map(h => cell(r[h])).join(','))).join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv' }));
  a.download = 'FG_History_' + fgToday() + '.csv';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

/* ---------------- forms (ek hi modal, andar ka form badalta hai) ---------------- */
function fgModelOptions() {
  const set = new Set(FG.models.map(fgCode).concat(FG.stock.map(s => s.model), fgBuckets().map(b => b.model)));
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
  const known = new Set(FG.models.map(fgCode).concat(FG.stock.map(s => s.model), fgBuckets().map(b => b.model)));
  if (known.size && !known.has(m)) { toast('Pick a model from the list', 'e'); return false; }
  return true;
}
const fgDateField = id => `<div class="form-group"><label class="form-label">Date</label><input class="form-control" type="date" id="${id}" value="${fgToday()}"></div>`;
const fgModelField = id => `<div class="form-group"><label class="form-label">Model</label><input class="form-control" id="${id}" list="fgModelList" placeholder="Search model" autocomplete="off"></div>`;

function fgInModal() {
  const mh = (FG.plt && FG.plt.manualHalls || []).join(', ') || 'manual halls';
  fgOpen('FG In — From Production (manual)', `<p style="margin:0 0 12px;font-size:12px;color:var(--muted);">Only for ${fgEsc(mh)} (no scanner yet). Other halls reach FG automatically from the Battery Packing scan — do not add them here.</p><div class="form-grid">${fgDateField('fgf-date')}${fgModelField('fgf-model')}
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


/* Physical Count: ek area (Line par / Prepacking / FG) ki ginti → sirf farak dikhta hai, stock nahi badalta */
function fgSys(b, area) { return area === 'Line' ? b.line : area === 'Prepacking' ? b.prepack : (b.fg || 0) + (b.hold || 0); }
function fgCountModal(area) {
  area = area || FG.countArea || 'FG';
  FG.countArea = area;
  const tabs = FG_AREAS.map(([a, l]) => `<button type="button" class="btn btn-sm${a === area ? ' btn-primary' : ''}" onclick="fgCountModal('${a}')">${l}</button>`).join('');
  fgOpen('Physical Count', `<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px;">${tabs}</div>
    <p style="margin:0 0 12px;font-size:12px;color:var(--muted);">Count what is physically ${area === 'Line' ? 'on the line' : area === 'Prepacking' ? 'in the prepacking area' : 'in FG (ready + on hold)'}. This only records the count and shows the difference — stock does not change.</p>
    <div class="form-grid">${fgDateField('fgf-date')}<div class="form-group"><label class="form-label">Remarks</label><input class="form-control" id="fgf-rem"></div></div>` + fgLinesHtml('Counted qty'), btn => {
    const lines = fgReadLines('physical'); if (!lines) return;
    btn.disabled = true; btn.textContent = 'Saving...';
    api({ action: 'fgStockCount', area, date: fgVal('fgf-date'), remarks: fgVal('fgf-rem'), items: JSON.stringify(lines) }, r => {
      btn.disabled = false; btn.textContent = 'Save';
      if (!r || !r.success) { toast((r && r.message) || 'Save failed', 'e'); return; }
      toast(r.mismatched ? r.mismatched + ' model(s) don\'t match — see Counts' : 'Count saved — all match', r.mismatched ? 'e' : 's');
      closeModal('fgModal');
      FG.view = 'counts';
      document.querySelectorAll('#fgTabs .btn').forEach(b => b.classList.toggle('btn-primary', b.dataset.v === 'counts'));
      loadFG();
    });
  });
  fgBuckets().filter(b => fgSys(b, area) && !(b.manual && area !== 'FG')).forEach(b => {
    fgAddLine('Counted qty');
    const d = document.querySelector('#fgLines .fg-line:last-child');
    d.querySelector('.fgl-m').value = b.model;
    d.querySelectorAll('.form-label')[1].textContent = 'Counted qty (system ' + fgSys(b, area) + ')';
  });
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

/* ---------------- Daily Entry (manual) + Manual vs Online ----------------
 * GAS: FgPlt.gs (fgManualSave / fgManualCancel) · tab FG_Manual · sirf record, stock nahi badalta
 * Manual FG = FG Opening (aaj ki ginti) + roz bani − roz gayi (haath se) · Online FG = system (scans + entries) */
function fgManRows() { return ((FG.plt && FG.plt.manual) || []).filter(r => r.Status !== 'Cancelled'); }
function fgDailyModal() {
  fgOpen('📝 Daily Entry — made & dispatched today', `<p style="margin:0 0 12px;font-size:12px;color:var(--muted);">Write how many of each model were made today and how many were dispatched. This is only compared with the scanner — stock does not change.</p>
    <div class="form-grid">${fgDateField('fgf-date')}<div class="form-group"><label class="form-label">Remarks</label><input class="form-control" id="fgf-rem"></div></div>
    <div style="font-weight:700;margin:6px 0;">✅ Made today</div><div id="fgLinesMade"></div><button type="button" class="btn btn-sm" onclick="fgManLine('Made')">+ Add model</button>
    <div style="font-weight:700;margin:16px 0 6px;">🚚 Dispatched today</div><div id="fgLinesOut"></div><button type="button" class="btn btn-sm" onclick="fgManLine('Out')">+ Add model</button>`, btn => {
    const items = [], seen = new Set();
    for (const t of ['Made', 'Out']) for (const d of document.querySelectorAll('#fgLines' + t + ' .fg-line')) {
      const m = d.querySelector('.fgl-m').value.trim(), q = d.querySelector('.fgl-q').value.trim();
      if (!m && !q) continue;
      if (!m) { toast('Pick a model', 'e'); return; }
      if (!FG.models.some(x => fgCode(x) === m)) { toast(m + ' is not in the Common Sheet models', 'e'); return; }
      if (!(Number(q) > 0) || Math.floor(Number(q)) !== Number(q)) { toast('Qty must be a whole number above 0 for ' + m, 'e'); return; }
      if (seen.has(t + m)) { toast('Model repeated: ' + m, 'e'); return; }
      seen.add(t + m);
      items.push({ type: t, model: m, qty: q });
    }
    if (!items.length) { toast('Add at least one model', 'e'); return; }
    btn.disabled = true; btn.textContent = 'Saving...';
    api({ action: 'fgManualSave', date: fgVal('fgf-date'), remarks: fgVal('fgf-rem'), items: JSON.stringify(items) }, r => {
      btn.disabled = false; btn.textContent = 'Save';
      if (!r || !r.success) { toast((r && r.message) || 'Save failed', 'e'); return; }
      toast('Daily entry saved', 's');
      closeModal('fgModal');
      FG.manDate = fgVal('fgf-date') || FG.manDate;
      fgView('man');
      loadFG();
    });
  });
  FG.manOpts = fgManOptions();
  for (let i = 0; i < 2; i++) { fgManLine('Made'); fgManLine('Out'); }
}
/** Daily Entry ka model dropdown: sirf Common Sheet (Master → Models, Active) ke models */
function fgManOptions() {
  const names = [...new Set(FG.models.map(fgCode).filter(Boolean))].sort();
  return '<option value="">Select model</option>' + names.map(m => { const t = fgMeta(m);
    return `<option value="${fgEsc(m)}">${fgEsc(m)}${t ? ' (' + fgEsc(t) + ')' : ''}</option>`; }).join('');
}
function fgManLine(t) {
  const box = document.getElementById('fgLines' + t), d = document.createElement('div');
  d.className = 'form-grid fg-line'; d.style.marginBottom = '8px';
  d.innerHTML = `<div class="form-group"><label class="form-label">Model</label><select class="form-control fgl-m">${FG.manOpts || (FG.manOpts = fgManOptions())}</select></div>
    <div class="form-group"><label class="form-label">Qty</label><input class="form-control fgl-q" type="number" min="1" step="1"></div>`;
  box.appendChild(d);
}

/** Model-wise: manual (opening + bani − gayi) vs online, kul aur ek din ka */
/** Manual vs Online — model-wise, jagah ka farak nahi (Line + Prepacking + FG sab ek).
 *  Dono ki shuruaat = 24-Dec ki poori ginti.
 *  Manual: + Daily Entry "bani" · − Daily Entry "dispatch"
 *  Online: + Prepacking scan (bina prepacking wale hall me Packing scan) · − Dispatched scan  (FgPlt.gs → onDays, haath ki entry nahi)
 *  day khaali = shuruaat se ab tak · day = sirf us din */
function fgManData(day) {
  const M = {}, inDay = d => !day || d === day;
  const R = m => M[fgMk(m)] || (M[fgMk(m)] = { model: m, open: 0, mMade: 0, mOut: 0, oIn: 0, oOut: 0 });
  FG.rows.filter(r => r.Status !== 'Cancelled' && r.Type === 'Opening').forEach(r => { R(r.Model).open += r.Qty; });
  fgBuckets().forEach(b => { R(b.model).open += (b.openLine || 0) + (b.openPack || 0); });
  fgManRows().filter(r => inDay(r.Date)).forEach(r => { const o = R(r.Model); if (r.Type === 'Made') o.mMade += r.Qty; else o.mOut += r.Qty; });
  ((FG.plt && FG.plt.onDays) || []).filter(x => inDay(x.date)).forEach(x => { const o = R(x.model); o.oIn += x.in || 0; o.oOut += x.out || 0; });
  if (!day) fgBuckets().forEach(b => { const o = R(b.model); o.loc = b.loc || {}; o.lT = 0; o.lD = 0;
    Object.values(o.loc).forEach(st => Object.entries(st).forEach(([n, l]) => { if (n === 'Dispatched') o.lD += l.length; else o.lT += l.length; })); });
  return Object.values(M).map(o => Object.assign(o, { mStock: o.open + o.mMade - o.mOut, oStock: o.open + o.oIn - o.oOut }, { lT: o.lT || 0, lD: o.lD || 0, loc: o.loc || {} }))
    .map(o => Object.assign(o, { lOld: Math.max(0, o.oStock - o.lT) }))
    .filter(o => day ? (o.mMade || o.mOut || o.oIn || o.oOut) : (o.open || o.mMade || o.mOut || o.oIn || o.oOut))
    .sort((a, b) => a.model < b.model ? -1 : 1);
}
function fgDiff(a, b) { const d = a - b; return `<td style="font-weight:700;color:${d ? 'var(--error)' : 'var(--success)'};">${d ? (d > 0 ? '+' : '') + d : '✓'}</td>`; }
function fgN(v, sign) { return v ? (sign && v > 0 ? sign : '') + v : '<span style="color:var(--muted);">·</span>'; }
function fgManCancel(id) {
  fgOpen('Cancel daily entry ' + id, `<p style="margin:0 0 12px;">The row stays, marked Cancelled, and stops counting.</p>
    <div class="form-group"><label class="form-label">Reason</label><input class="form-control" id="fgf-rem"></div>`, btn => {
    if (!fgVal('fgf-rem')) { toast('Write the reason', 'e'); return; }
    fgSend(btn, { action: 'fgManualCancel', id, reason: fgVal('fgf-rem') }, id + ' cancelled');
  });
}

/* ---------------- Model → kahan tak pahuchi (aakhri scan wala stage) ----------------
 * GAS: FgPlt.gs buckets[].stages (BatteryMaster se, sirf padha) · aaj ki ginti ke baad hili / bani batteries hi */
function fgStageModal(model) {
  const b = fgBuckets().find(x => fgMk(x.model) === fgMk(model));
  if (!b) { toast('No line data for ' + model, 'e'); return; }
  const S = b.stages || [], name = st => st ? (st === 'Prepacking' ? 'In Prepacking' : 'After ' + st) : 'Label made, not scanned yet';
  const rows = S.map((x, i) => `<tr><td>${fgEsc(name(x.stage))}</td><td><b>${x.serials.length}</b></td>
      <td><a href="javascript:void(0)" onclick="var e=document.getElementById('fgSt${i}');e.style.display=e.style.display==='none'?'':'none'">Serials</a></td></tr>
    <tr id="fgSt${i}" style="display:none;"><td colspan="3"><div style="font-size:12px;line-height:1.8;font-family:var(--mono,monospace);max-height:220px;overflow:auto;">${
      x.serials.map(s => `${fgEsc(s[0])} <span style="color:var(--muted);">· ${fgEsc(s[1])}</span>`).join('<br>')}</div></td></tr>`).join('');
  fgOpen('Where are the ' + model + ' batteries?', `<p style="margin:0 0 10px;font-size:12px;color:var(--muted);">Each battery is shown at the last station where it was scanned — e.g. "After Par" means scanned at Par, not yet at the next scanned station. Only batteries made or moved after the physical count (${fgEsc((FG.plt && FG.plt.from) || '')}) are tracked.</p>
    <div class="table-wrap"><table><thead><tr><th>Where</th><th>Qty</th><th></th></tr></thead><tbody>${rows}
    ${b.unknown ? `<tr><td>Older batteries — stage not known (from the physical count)</td><td><b>${b.unknown}</b></td><td></td></tr>` : ''}
    <tr><td>Packed → FG (after the count)</td><td><b>${b.packed || 0}</b></td><td></td></tr>
    <tr style="font-weight:700;"><td>FG now (ready + hold)</td><td>${(b.fg || 0) + (b.hold || 0)}</td><td></td></tr></tbody></table></div>
    ${b.manual ? '<p style="font-size:12px;color:var(--warn,#b45309);margin-top:8px;">Manual hall — line stages are not tracked.</p>' : ''}`, () => closeModal('fgModal'));
  document.getElementById('fgModalSave').textContent = 'Close';
}

/* Online: ek model + hall + station ke barcode (FgPlt.gs → buckets[].loc) */
function fgLocModal(model, hall, st) {
  const b = fgBuckets().find(x => fgMk(x.model) === fgMk(model)) || {}, L = (((b.loc || {})[hall] || {})[st]) || [];
  const name = st === '' ? 'Label only (not scanned yet)' : st;
  fgOpen(`${model} — ${hall} · ${name} (${L.length})`, `<div class="table-wrap" style="max-height:60vh;overflow:auto;"><table><thead><tr><th>#</th><th>Barcode</th><th>${st === 'Dispatched' ? 'Dispatch scan' : 'Last scan'}</th></tr></thead><tbody>${
    L.map((x, i) => `<tr><td>${i + 1}</td><td style="font-family:var(--mono,monospace);"><b>${fgEsc(x[0])}</b></td><td>${fgEsc(x[1])}</td></tr>`).join('')
  }</tbody></table></div>`, () => closeModal('fgModal'));
  document.getElementById('fgModalSave').textContent = 'Close';
}

/* ---------------- 📒 Ledger: manual / online — Opening, In (credit), Out (debit), Balance, Closing ----------------
 * Manual = Daily Entry rows · Online = din-wise first scans / dispatch scans (FgPlt.gs → onDays) · Opening = 24-Dec ginti */
function fgLedOpen() {   // model-wise opening (Line + Prepacking + FG)
  const O = {};
  const add = (m, q) => { const k = fgMk(m); (O[k] || (O[k] = { model: m, q: 0 })).q += q; };
  FG.rows.filter(r => r.Status !== 'Cancelled' && r.Type === 'Opening').forEach(r => add(r.Model, r.Qty));
  fgBuckets().forEach(b => add(b.model, (b.openLine || 0) + (b.openPack || 0)));
  return O;
}
function fgLedEvents(side) {   // [{date, model, ref, text, inQ, outQ}]
  if (side === 'on') return ((FG.plt && FG.plt.onDays) || []).flatMap(x => [
    x.in ? { date: x.date, model: x.model, ref: '', text: 'First scans (scanner)', inQ: x.in, outQ: 0, scan: 'in' } : null,
    x.out ? { date: x.date, model: x.model, ref: '', text: 'Dispatch scans (scanner)', inQ: 0, outQ: x.out, scan: 'out' } : null].filter(Boolean));
  return fgManRows().map(r => ({ date: r.Date, model: r.Model, ref: r['Entry ID'], text: r.Type === 'Made' ? 'Made' : 'Dispatched',
    inQ: r.Type === 'Made' ? r.Qty : 0, outQ: r.Type === 'Made' ? 0 : r.Qty, by: r.By, rem: r.Remarks }));
}
function fgLedgerBook() {
  const side = FG.ledSide || 'man', from = FG.ledFrom || '', to = FG.ledTo || '', mk = FG.ledModel || '';
  const O = fgLedOpen(), E = fgLedEvents(side).sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : String(a.ref).localeCompare(String(b.ref)));
  const start = ((FG.plt && FG.plt.from) || '').slice(0, 10);
  const models = [...new Set(Object.values(O).map(o => o.model).concat(E.map(e => e.model)))].sort();
  const btn = (v, l) => `<button class="btn btn-sm${side === v ? ' btn-primary' : ''}" onclick="FG.ledSide='${v}';fgRender()">${l}</button>`;
  let h = `<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:10px;">
    <button class="btn btn-sm" onclick="fgView(FG.ledBack || 'man')">← Back</button>
    <b style="font-size:13px;">📒 Ledger</b><span style="width:8px;"></span>${btn('man', '📝 Manual')}${btn('on', '💻 Online')}
    <select class="form-control" style="width:auto;padding:5px 8px;font-size:12px;" onchange="FG.ledModel=this.value;fgRender()">
      <option value="">All models</option>${models.map(m => `<option value="${fgEsc(fgMk(m))}"${fgMk(m) === mk ? ' selected' : ''}>${fgEsc(m)}</option>`).join('')}</select>
    <label style="font-size:12px;">From <input type="date" class="form-control" style="width:auto;display:inline-block;padding:4px 8px;font-size:12px;" value="${fgEsc(from)}" onchange="FG.ledFrom=this.value;fgRender()"></label>
    <label style="font-size:12px;">To <input type="date" class="form-control" style="width:auto;display:inline-block;padding:4px 8px;font-size:12px;" value="${fgEsc(to)}" max="${fgToday()}" onchange="FG.ledTo=this.value;fgRender()"></label>
    ${from || to ? `<button class="btn btn-sm" onclick="FG.ledFrom='';FG.ledTo='';fgRender()">✕ Dates</button>` : ''}
    <button class="btn btn-sm" style="margin-left:auto;" onclick="fgLedCsv()">⬇ Export CSV</button></div>`;
  const before = e => from && e.date < from, inside = e => (!from || e.date >= from) && (!to || e.date <= to);
  const sideName = side === 'on' ? 'Online (scanner)' : 'Manual (Daily Entry)';
  FG.ledRows = [];
  if (!mk) {   // sab models: summary
    const S = {};
    models.forEach(m => { S[fgMk(m)] = { model: m, open: (O[fgMk(m)] || {}).q || 0, inQ: 0, outQ: 0 }; });
    E.forEach(e => { const o = S[fgMk(e.model)]; if (!o) return; if (before(e)) o.open += e.inQ - e.outQ; else if (inside(e)) { o.inQ += e.inQ; o.outQ += e.outQ; } });
    const L = Object.values(S).map(o => Object.assign(o, { close: o.open + o.inQ - o.outQ })).filter(o => o.open || o.inQ || o.outQ);
    const T = k => L.reduce((a, o) => a + o[k], 0);
    FG.ledRows = [['Model', 'Opening', 'In', 'Out', 'Closing']].concat(L.map(o => [o.model, o.open, o.inQ, o.outQ, o.close]), [['Total', T('open'), T('inQ'), T('outQ'), T('close')]]);
    return h + `<div style="font-weight:700;margin-bottom:6px;">📒 ${sideName} — all models ${from || to ? `(${from ? fgDmy(from) : fgDmy(start)} → ${to ? fgDmy(to) : 'today'})` : ''}</div>
    <div class="table-wrap"><table><thead><tr><th>Model</th><th>Opening</th><th>In (credit)</th><th>Out (debit)</th><th>Closing</th></tr></thead><tbody>${
      L.map(o => `<tr><td><a href="javascript:void(0)" data-m="${fgEsc(fgMk(o.model))}" onclick="FG.ledModel=this.dataset.m;fgRender()"><b>${fgEsc(o.model)}</b></a></td><td>${o.open}</td><td>${fgN(o.inQ, '+')}</td><td>${o.outQ ? '−' + o.outQ : fgN(0)}</td><td><b>${o.close}</b></td></tr>`).join('')
    }<tr style="font-weight:700;"><td>Total</td><td>${T('open')}</td><td>${T('inQ')}</td><td>${T('outQ')}</td><td>${T('close')}</td></tr></tbody></table></div>`;
  }
  // ek model: bahi-khata
  const name = (models.find(m => fgMk(m) === mk)) || mk;
  let bal = (O[mk] || {}).q || 0;
  const mine = E.filter(e => fgMk(e.model) === mk);
  mine.filter(before).forEach(e => { bal += e.inQ - e.outQ; });
  const rows = [], openBal = bal; let tin = 0, tout = 0;
  mine.filter(inside).forEach(e => { bal += e.inQ - e.outQ; tin += e.inQ; tout += e.outQ; rows.push(Object.assign({ bal }, e)); });
  FG.ledRows = [['Date', 'Particulars', 'Ref', 'In', 'Out', 'Balance']].concat([[from || start, from ? 'Opening (balance brought forward)' : 'Opening (physical count)', '', '', '', openBal]],
    rows.map(r => [r.date, r.text, r.ref, r.inQ || '', r.outQ || '', r.bal]), [['', 'Closing', '', tin, tout, bal]]);
  return h + `<div style="font-weight:700;margin-bottom:6px;">📒 ${sideName} — ${fgEsc(name)} <button class="btn btn-sm" onclick="FG.ledModel='';fgRender()">✕ All models</button></div>
  <div class="table-wrap"><table><thead><tr><th>Date</th><th>Particulars</th><th>Ref</th><th>In (credit)</th><th>Out (debit)</th><th>Balance</th></tr></thead><tbody>
    <tr style="background:var(--accent-dim,#eef2ff);"><td>${fgDmy(from || start)}</td><td><b>${from ? 'Opening (balance brought forward)' : 'Opening (physical count)'}</b></td><td></td><td></td><td></td><td><b>${openBal}</b></td></tr>
    ${rows.map(r => `<tr><td>${fgDmy(r.date)}</td><td>${fgEsc(r.text)}${r.rem ? `<div style="font-size:11px;color:var(--muted);">${fgEsc(r.rem)}</div>` : ''}</td><td class="td-id">${fgEsc(r.ref)}</td>
      <td>${r.inQ ? fgLedQty(r, '<b style="color:var(--success);">+' + r.inQ + '</b>') : ''}</td><td>${r.outQ ? fgLedQty(r, '<b style="color:var(--error);">−' + r.outQ + '</b>') : ''}</td><td><b>${r.bal}</b></td></tr>`).join('')}
    ${rows.length ? '' : '<tr><td colspan="6" style="color:var(--muted);">No entries in this period</td></tr>'}
    <tr style="font-weight:700;background:var(--accent-dim,#eef2ff);"><td>${to ? fgDmy(to) : 'Today'}</td><td>Closing</td><td></td><td>${tin}</td><td>${tout}</td><td>${bal}</td></tr>
  </tbody></table></div>`;
}
/* Online ledger: In / Out number pe click → us din, us model ke barcode (FgPlt.gs → onDays[].inS / outS) */
function fgLedQty(r, html) {
  if (!r.scan) return html;
  return `<a href="javascript:void(0)" title="Show barcodes" data-d="${fgEsc(r.date)}" data-m="${fgEsc(fgMk(r.model))}" onclick="fgLedScans(this.dataset.d,this.dataset.m,'${r.scan}')" style="text-decoration:underline dotted;">${html}</a>`;
}
function fgLedScans(date, mk, kind) {
  const days = ((FG.plt && FG.plt.onDays) || []).filter(x => x.date === date && fgMk(x.model) === mk);
  const L = days.flatMap(x => (kind === 'in' ? x.inS : x.outS) || []).sort((a, b) => String(a[1]).localeCompare(String(b[1])));
  const model = (days[0] || {}).model || mk, total = days.reduce((a, x) => a + (x[kind] || 0), 0);
  const title = `${model} — ${fgDmy(date)} · ${kind === 'in' ? 'First scans (In)' : 'Dispatch scans (Out)'} (${total})`;
  const out = kind === 'out', DL = fgDispMap();
  const cu = x => DL[String(x[0]).toUpperCase()] || [];
  FG.scanRows = [['#', 'Barcode', out ? 'Dispatch scan' : 'First scan', 'Hall', 'Station'].concat(out ? ['Party', 'Order ID', 'Sticker barcode'] : [])]
    .concat(L.map((x, i) => [i + 1, x[0], x[1], x[2], x[3]].concat(out ? [cu(x)[3] || '', cu(x)[2] || '', cu(x)[1] || ''] : [])));
  const body = !L.length
    ? `<p style="color:var(--muted);">Barcode list is not coming from the server yet. Deploy the latest FgPlt.gs (New version) and refresh.</p>`
    : `<div style="display:flex;justify-content:flex-end;margin-bottom:8px;"><button class="btn btn-sm" onclick="fgScanCsv('${fgEsc(model)}_${date}_${kind}')">⬇ Export CSV</button></div>
      <div class="table-wrap" style="max-height:60vh;overflow:auto;"><table><thead><tr><th>#</th><th>Barcode</th><th>${kind === 'in' ? 'First scan' : 'Dispatch scan'}</th><th>Hall</th><th>Station</th>${out ? '<th>Party</th><th>Order ID</th><th>Sticker barcode</th>' : ''}</tr></thead><tbody>${
        L.map((x, i) => `<tr><td>${i + 1}</td><td style="font-family:var(--mono,monospace);"><b>${fgEsc(x[0])}</b></td><td>${fgEsc(x[1])}</td><td>${fgEsc(x[2] || '')}</td><td>${fgEsc(x[3] || '')}</td>${out ? fgDispCells(cu(x)) : ''}</tr>`).join('')
      }</tbody></table></div>${out ? fgDispNote() : ''}`;
  fgOpen(title, body, () => closeModal('fgModal'));
  document.getElementById('fgModalSave').textContent = 'Close';
}
/* ---------------- 👥 Kis customer ko kaunsi battery (FgDispLink.gs → dispLinks) ----------------
 * [LP serial, sticker barcode, order, party, model, dispatch time, how]  how: pair = dono barcode jude · near = sirf order/party (≈) */
function fgDispLinks() { return (FG.plt && FG.plt.dispLinks) || []; }
function fgDispMap() { const M = {}; fgDispLinks().forEach(x => { M[String(x[0]).toUpperCase()] = x; if (x[1]) M[String(x[1]).toUpperCase()] = x; }); return M; }
function fgDispCells(x) {
  if (!x || !x.length) return '<td colspan="3" style="color:var(--muted);">—</td>';
  const near = x[6] !== 'pakka' ? ' <span title="Older scan — matched by time (not a saved link)" style="color:var(--warn,#b45309);">≈</span>' : '';
  return `<td><b>${fgEsc(x[3] || '—')}</b>${near}</td><td>${fgEsc(x[2] || '')}</td><td style="font-family:var(--mono,monospace);">${fgEsc(x[1] || '')}</td>`;
}
function fgDispNote() {
  const err = FG.plt && FG.plt.dispLinkErr;
  if (err) return `<p style="font-size:12px;color:var(--warn,#b45309);margin-top:8px;">⚠️ ${fgEsc(err)}</p>`;
  return `<p style="font-size:12px;color:var(--muted);margin-top:8px;">Party / Order come from the Dispatch scan sheet, saved at the dispatch scan. ≈ = older scan (before saved links started), matched by time.</p>`;
}
function fgDispFind(q) {
  q = String(q || '').trim().toUpperCase(); FG.dispQ = q;
  const box = document.getElementById('fgDispRes'); if (!box) return;
  if (!q) { box.innerHTML = ''; return; }
  const L = fgDispLinks().filter(x => String(x[0]).toUpperCase() === q || String(x[1]).toUpperCase() === q);
  const part = fgDispLinks().filter(x => !L.includes(x) && (String(x[0]).toUpperCase().includes(q) || String(x[1]).toUpperCase().includes(q))).slice(0, 10);
  const row = x => `<tr><td style="font-family:var(--mono,monospace);"><a href="javascript:void(0)" onclick="openBattery360('${fgEsc(x[0])}')"><b>${fgEsc(x[0])}</b></a></td><td>${fgEsc(x[4])}</td><td>${fgEsc(x[5])}</td>${fgDispCells(x)}</tr>`;
  const all = L.concat(part);
  box.innerHTML = all.length ? `<div class="table-wrap" style="margin-top:6px;"><table><thead><tr><th>LP barcode</th><th>Model</th><th>Dispatch scan</th><th>Party</th><th>Order ID</th><th>Sticker barcode</th></tr></thead><tbody>${all.map(row).join('')}</tbody></table></div>`
    : `<p style="font-size:12px;color:var(--muted);margin:6px 0 0;">Not found in dispatch scans after ${fgEsc((FG.plt && FG.plt.from) || 'the count')}.</p>`;
}
function fgDispModal() {
  const G = {};
  fgDispLinks().forEach(x => { const k = (x[3] || '(party not known)') + '|' + (x[2] || ''); (G[k] || (G[k] = { party: x[3] || '(party not known)', order: x[2] || '', rows: [] })).rows.push(x); });
  const list = Object.values(G).sort((a, b) => b.rows[b.rows.length - 1][5].localeCompare(a.rows[a.rows.length - 1][5]));
  FG.dispGroups = list;
  const body = !list.length ? fgDispNote() + '<p style="color:var(--muted);">No dispatch scans yet.</p>'
    : `<div class="table-wrap" style="max-height:60vh;overflow:auto;"><table><thead><tr><th>Party</th><th>Order ID</th><th>Models</th><th>Batteries</th><th>Last scan</th></tr></thead><tbody>${
      list.map((g, i) => { const M = {}; g.rows.forEach(x => { M[x[4]] = (M[x[4]] || 0) + 1; });
        return `<tr><td><b>${fgEsc(g.party)}</b></td><td>${fgEsc(g.order)}</td><td style="font-size:12px;">${Object.keys(M).map(m => fgEsc(m) + ' × ' + M[m]).join('<br>')}</td>
          <td><a href="javascript:void(0)" onclick="fgDispGroup(${i})"><b>${g.rows.length}</b></a></td><td>${fgEsc(g.rows[g.rows.length - 1][5])}</td></tr>`; }).join('')
    }</tbody></table></div>${fgDispNote()}`;
  fgOpen('👥 Dispatched — by customer (LP barcodes)', body, () => closeModal('fgModal'));
  document.getElementById('fgModalSave').textContent = 'Close';
}
function fgDispGroup(i) {
  const g = (FG.dispGroups || [])[i]; if (!g) return;
  FG.scanRows = [['#', 'LP barcode', 'Model', 'Dispatch scan', 'Party', 'Order ID', 'Sticker barcode']].concat(g.rows.map((x, j) => [j + 1, x[0], x[4], x[5], x[3], x[2], x[1]]));
  fgOpen(`${g.party} — Order ${g.order || '?'} (${g.rows.length})`, `<div style="display:flex;justify-content:space-between;margin-bottom:8px;"><button class="btn btn-sm" onclick="fgDispModal()">← Back</button><button class="btn btn-sm" onclick="fgScanCsv('${fgEsc(String(g.party).replace(/'/g, ''))}_${fgEsc(g.order)}')">⬇ Export CSV</button></div>
    <div class="table-wrap" style="max-height:60vh;overflow:auto;"><table><thead><tr><th>#</th><th>LP barcode</th><th>Model</th><th>Dispatch scan</th><th>Sticker barcode</th></tr></thead><tbody>${
      g.rows.map((x, j) => `<tr><td>${j + 1}</td><td style="font-family:var(--mono,monospace);"><b>${fgEsc(x[0])}</b>${x[6] !== 'pakka' ? ' <span style="color:var(--warn,#b45309);" title="Older scan — matched by time">≈</span>' : ''}</td><td>${fgEsc(x[4])}</td><td>${fgEsc(x[5])}</td><td style="font-family:var(--mono,monospace);">${fgEsc(x[1] || '')}</td></tr>`).join('')
    }</tbody></table></div>`, () => closeModal('fgModal'));
  document.getElementById('fgModalSave').textContent = 'Close';
}
function fgScanCsv(name) {
  const R = FG.scanRows || []; if (!R.length) return;
  const cell = v => { const s = String(v == null ? '' : v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['\ufeff' + R.map(r => r.map(cell).join(',')).join('\n')], { type: 'text/csv' }));
  a.download = 'FG_Barcodes_' + String(name).replace(/[^A-Za-z0-9_.-]/g, '') + '.csv';
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
function fgLedCsv() {
  const R = FG.ledRows || []; if (!R.length) return;
  const cell = v => { const s = String(v == null ? '' : v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['\ufeff' + R.map(r => r.map(cell).join(',')).join('\n')], { type: 'text/csv' }));
  a.download = 'FG_Ledger_' + ((FG.ledSide || 'man') === 'on' ? 'Online' : 'Manual') + (FG.ledModel ? '_' + FG.ledModel : '') + '_' + fgToday() + '.csv';
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

/* =====================================================================
 * SIMPLE FG PAGE — 3 tabs: 📝 Manual · 💻 Online · ⚖️ Milaan
 * Shuruaat = 24-Dec ki poori ginti (Line + Prepacking + FG), model-wise
 * ===================================================================== */
function fgBox(items) {
  return `<div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:14px;">${items.map(([l, v, c]) =>
    `<div style="flex:1;min-width:140px;border:1px solid var(--border);border-radius:12px;padding:10px 14px;">
      <div style="font-size:12px;color:var(--muted);">${l}</div><div style="font-size:26px;font-weight:700;color:${c || 'inherit'};">${v}</div></div>`).join('')}</div>`;
}
function fgOpenLed(model, side) { FG.ledBack = FG.view; FG.ledModel = fgMk(model); FG.ledSide = side; FG.ledFrom = ''; FG.ledTo = ''; fgView('led'); }
function fgMlink(o, side) { return `<a href="javascript:void(0)" data-m="${fgEsc(o.model)}" onclick="fgOpenLed(this.dataset.m,'${side}')" title="Open ledger"><b>${fgEsc(o.model)}</b></a>`; }
function fgQ(list) { const q = (FG.q2 || '').toLowerCase(); return list.filter(o => !q || o.model.toLowerCase().includes(q)); }
function fgSearch() { return `<input class="search-input" placeholder="Search model..." value="${fgEsc(FG.q2 || '')}" oninput="FG.q2=this.value;fgRenderSoon()" style="width:200px;padding:6px 10px;font-size:12px;margin-bottom:10px;">`; }
function fgWarn() { return FG.pltErr ? fgNote('⚠️ ' + fgEsc(FG.pltErr), true) : ''; }

/* =====================================================================
 * 📅 DAILY — ek din ki seedhi kahani (FgDaily.gs → getFGDaily, sirf padhta hai)
 * Plan → Barcode bane → Scan hue → Abhi kahan (aakhri scan wala station) → FG tak → Dispatched
 * ===================================================================== */
FG.day = FG.day || {};
function fgDayRange() { const f = FG.dayFrom || fgToday(), t = FG.dayTo || f; return t < f ? [t, f] : [f, t]; }
function fgDayKey() { return fgDayRange().join('|'); }
function fgDayLbl() { const [f, t] = fgDayRange(); return f === t ? fgDmy(f) : fgDmy(f) + ' → ' + fgDmy(t); }
function fgDayLoad(key, force) {
  if (!force && FG.day[key] && (FG.day[key].loading || Date.now() - FG.day[key].at < 60000)) return;
  FG.day[key] = { loading: true, at: Date.now() };
  const [f, t] = key.split('|');
  api({ action: 'getFGDaily', from: f, to: t }, r => {
    FG.day[key] = (r && r.success) ? { res: r, at: Date.now() } : { err: (r && (r.message || r.error)) || 'Could not load', at: Date.now() };
    if (FG.view === 'day' && fgDayKey() === key) fgRender();
  });
}
function fgDaySet(kind) {
  const d = new Date(), iso = x => x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0');
  if (kind === 'today') { FG.dayFrom = FG.dayTo = ''; }
  else if (kind === 'yday') { d.setDate(d.getDate() - 1); FG.dayFrom = FG.dayTo = iso(d); }
  else if (kind === 'week') { const s = new Date(d); s.setDate(d.getDate() - ((d.getDay() + 6) % 7)); FG.dayFrom = iso(s); FG.dayTo = iso(d); }
  else if (kind === 'month') { FG.dayFrom = iso(new Date(d.getFullYear(), d.getMonth(), 1)); FG.dayTo = iso(d); }
  fgRender();
}
function fgDayList(title, L, timeLbl) {
  FG.scanRows = [['#', 'Barcode', timeLbl || 'Last scan']].concat(L.map((x, i) => [i + 1, x[0], x[1] || '']));
  fgOpen(`${title} (${L.length})`, !L.length ? '<p style="color:var(--muted);">None</p>' :
    `<div style="display:flex;justify-content:flex-end;margin-bottom:8px;"><button class="btn btn-sm" onclick="fgScanCsv('${fgEsc(String(title).replace(/[^A-Za-z0-9 _-]/g, ''))}')">⬇ Export CSV</button></div>
    <div class="table-wrap" style="max-height:60vh;overflow:auto;"><table><thead><tr><th>#</th><th>Barcode</th><th>${fgEsc(timeLbl || 'Last scan')}</th></tr></thead><tbody>${
      L.map((x, i) => `<tr><td>${i + 1}</td><td style="font-family:var(--mono,monospace);"><a href="javascript:void(0)" onclick="openBattery360('${fgEsc(x[0])}')"><b>${fgEsc(x[0])}</b></a></td><td>${fgEsc(x[1] || '')}</td></tr>`).join('')
    }</tbody></table></div><p style="font-size:12px;color:var(--muted);margin-top:8px;">Click a barcode to see every scan (station, worker, time).</p>`, () => closeModal('fgModal'));
  document.getElementById('fgModalSave').textContent = 'Close';
}
function fgDayPick(kind, i, st) {
  const r = (FG.day[fgDayKey()] || {}).res; if (!r) return;
  const o = (kind === 'old' ? r.old : r.models)[i]; if (!o) return;
  const day = fgDayLbl();
  if (kind === 'plan') {
    fgOpen(`${o.model} — plan ${day} (${o.plan})`, `<div class="table-wrap"><table><thead><tr><th>Plan date</th><th>Order ID</th><th>Customer</th><th>Planned Qty</th></tr></thead><tbody>${
      o.orders.map(x => `<tr><td>${fgDmy(x[3] || '')}</td><td>${typeof ordLink === 'function' ? ordLink(x[0]) : fgEsc(x[0])}</td><td>${fgEsc(x[1])}</td><td><b>${x[2]}</b></td></tr>`).join('')}</tbody></table></div>`, () => closeModal('fgModal'));
    document.getElementById('fgModalSave').textContent = 'Close'; return;
  }
  if (kind === 'made') return fgDayList(`${o.model} — barcodes made ${day}`, o.made.map(s => [s, '']), '');
  if (kind === 'none') return fgDayList(`${o.model} — made ${day}, not scanned yet`, o.none.map(s => [s, '']), '');
  if (kind === 'scan') return fgDayList(`${o.model} — scanned`, [].concat(...Object.values(o.at)), 'Last scan');
  if (kind === 'at') return fgDayList(`${o.model} — now at ${st}`, o.at[st] || [], st === 'Dispatched' ? 'Dispatch scan' : 'Scanned at ' + st);
  if (kind === 'old') return fgDayList(`${o.model} — older barcodes, last scanned ${day} at ${st}`, o.at[st] || [], 'Scan time');
}
function fgDayTab() {
  const [f, t] = fgDayRange(), key = fgDayKey(), slot = FG.day[key], one = f === t;
  const di = 'style="width:auto;display:inline-block;padding:4px 8px;font-size:12px;"';
  const pre = (k, l) => `<button class="btn btn-sm" onclick="fgDaySet('${k}')">${l}</button>`;
  const head = `<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:12px;">
    <b style="font-size:13px;">📅</b>
    <label style="font-size:12px;">From <input type="date" class="form-control" ${di} value="${fgEsc(f)}" max="${fgToday()}" onchange="FG.dayFrom=this.value;if(!FG.dayTo||FG.dayTo<this.value)FG.dayTo=this.value;fgRender()"></label>
    <label style="font-size:12px;">To <input type="date" class="form-control" ${di} value="${fgEsc(t)}" max="${fgToday()}" onchange="FG.dayTo=this.value;if(!FG.dayFrom)FG.dayFrom=fgToday();fgRender()"></label>
    ${pre('today', 'Today')}${pre('yday', 'Yesterday')}${pre('week', 'This week')}${pre('month', 'This month')}
    <button class="btn btn-sm" onclick="fgDayLoad('${key}',true);fgRender()" title="Refresh">↻</button>
    <span style="font-size:12px;color:var(--muted);">Only from the scanner — nothing here is typed by hand.</span></div>`;
  const d = f;
  if (!slot || (!slot.res && !slot.err)) { fgDayLoad(key); return head + '<div class="loading"><div class="spin"></div> Loading...</div>'; }
  if (slot.err) return head + fgNote('⚠️ ' + fgEsc(slot.err) + ' — deploy FgDaily.gs (New version) if this is new.', true);
  fgDayLoad(key);   // 1 min purana ho to chupchap naya
  const r = slot.res, M = r.models || [], O = r.old || [];
  const T = f => M.reduce((a, o) => a + f(o), 0), n = (o, st) => ((o.at || {})[st] || []).length;
  const tot = { plan: T(o => o.plan), made: T(o => o.made.length), scan: T(o => o.scanned), fg: T(o => o.fg), disp: T(o => n(o, 'Dispatched')) };
  let h = head + (r.err ? fgNote('⚠️ ' + fgEsc(r.err), true) : '') + fgBox([['📋 Plan', tot.plan], ['🏷️ Barcodes made', tot.made], ['🔍 Scanned', tot.scan + (tot.made ? ` <span style="font-size:13px;color:var(--muted);">/ ${tot.made}</span>` : ''), 'var(--accent)'],
    ['📦 Reached FG', tot.fg, 'var(--success)'], ['🚚 Dispatched', tot.disp]]);
  h += `<div style="font-size:12px;color:var(--muted);margin:-4px 0 10px;">Rows = barcodes made ${one ? 'on' : 'in'} ${fgDayLbl()}. "Now at" = the last station where each battery was scanned (till now). Click any number for the barcodes.</div>`;
  if (!M.length) h += fgNote('No plan and no barcodes made in this period.');
  const link = (n, kind, i, st) => n ? `<a href="javascript:void(0)" onclick="fgDayPick('${kind}',${i},${st === undefined ? "''" : `'${fgEsc(st).replace(/'/g, '')}'`})"><b>${n}</b></a>` : fgN(0);
  const halls = (r.halls || []).map(x => x.hall); M.forEach(o => { if (halls.indexOf(o.hall || '') < 0) halls.push(o.hall || ''); });
  halls.forEach(hall => {
    const rows = M.map((o, i) => [o, i]).filter(([o]) => (o.hall || '') === hall); if (!rows.length) return;
    const cfg = (r.halls || []).find(x => x.hall === hall) || { stations: [], complete: '' };
    const extra = [...new Set(rows.flatMap(([o]) => Object.keys(o.at)))].filter(x => x !== 'Dispatched' && cfg.stations.indexOf(x) < 0);
    const st = cfg.stations.concat(extra, ['Dispatched']);
    const lbl = x => x === 'Dispatched' ? '🚚 Dispatched' : x === cfg.complete ? `📦 ${fgEsc(x)} (FG)` : fgEsc(x);
    const S = k => rows.reduce((a, [o]) => a + k(o), 0);
    h += `<div style="font-weight:700;margin:14px 0 4px;">🏭 ${hall ? fgEsc(hall) : 'Hall not known'}</div><div class="table-wrap"><table><thead><tr>
      <th>Model</th><th>📋 Plan</th><th>🏷️ Made</th><th>🔍 Scanned</th><th>Not scanned</th>${st.map(x => `<th style="background:var(--accent-dim,#eef2ff);">${lbl(x)}</th>`).join('')}</tr>
      <tr><th colspan="5"></th><th colspan="${st.length}" style="font-size:11px;font-weight:500;color:var(--muted);text-align:left;">Now at (last scan) →</th></tr></thead><tbody>${
      rows.map(([o, i]) => `<tr><td><b>${fgEsc(o.model)}</b></td><td>${link(o.plan, 'plan', i)}</td><td>${link(o.made.length, 'made', i)}</td><td>${link(o.scanned, 'scan', i)}</td>
        <td>${o.none.length ? `<a href="javascript:void(0)" onclick="fgDayPick('none',${i})" style="color:var(--warning);"><b>${o.none.length}</b></a>` : fgN(0)}</td>${st.map(x => `<td>${link(n(o, x), 'at', i, x)}</td>`).join('')}</tr>`).join('')
    }<tr style="font-weight:700;"><td>Total</td><td>${S(o => o.plan)}</td><td>${S(o => o.made.length)}</td><td>${S(o => o.scanned)}</td><td>${S(o => o.none.length)}</td>${st.map(x => `<td>${S(o => n(o, x))}</td>`).join('')}</tr></tbody></table></div>`;
  });
  if (O.length) {
    const st = [...new Set(O.flatMap(o => Object.keys(o.at)))].sort((a, b) => (a === 'Dispatched') - (b === 'Dispatched'));
    const tO = O.reduce((a, o) => a + Object.values(o.at).reduce((x, l) => x + l.length, 0), 0);
    h += `<div style="font-weight:700;margin:20px 0 4px;">↩️ Older barcodes scanned ${one ? 'on' : 'in'} ${fgDayLbl()} (${tO})</div>
      <div style="font-size:12px;color:var(--muted);margin-bottom:6px;">Made before ${fgDmy(f)}, but scanned in this period — shown at their last scan in the period. Not counted in the boxes above.</div>
      <div class="table-wrap"><table><thead><tr><th>Model</th><th>Hall</th>${st.map(x => `<th>${x === 'Dispatched' ? '🚚 Dispatched' : fgEsc(x)}</th>`).join('')}<th>Total</th></tr></thead><tbody>${
      O.map((o, i) => `<tr><td><b>${fgEsc(o.model)}</b></td><td>${fgEsc(o.hall)}</td>${st.map(x => `<td>${link(((o.at[x]) || []).length, 'old', i, x)}</td>`).join('')}<td><b>${Object.values(o.at).reduce((a, l) => a + l.length, 0)}</b></td></tr>`).join('')
    }</tbody></table></div>`;
  }
  return h;
}

/* =====================================================================
 * 💻 ONLINE (clear) — sabse upar 🔎 Track any battery · phir 2 view:
 *   📅 Date wise   : Plan → Barcode bane → Shuru hui → Pack (FG) → Dispatch (FgDaily.gs)
 *   🏭 Right now   : abhi kaunse hall, kaunse station pe kitni, FG me kitni (FgPlt.gs buckets[].loc)
 * Purani badi table: ⋯ More → Full stock by station (fgOnTab)
 * ===================================================================== */
function fgTrackBox() {
  return `<div style="border:2px solid var(--accent);border-radius:12px;padding:14px 16px;margin-bottom:16px;background:var(--accent-dim,#eef2ff);">
    <div style="font-weight:700;font-size:15px;margin-bottom:8px;color:var(--accent);">🔎 Track any battery</div>
    <div style="display:flex;gap:8px;flex-wrap:wrap;">
      <input id="fgTrackIn" class="form-control" style="flex:1;min-width:240px;font-size:14px;" placeholder="Scan or type a barcode — LP serial or sticker" value="${fgEsc(FG.trackQ || '')}" onkeydown="if(event.key==='Enter')fgTrack()">
      <button class="btn btn-primary" onclick="fgTrack()">Track</button></div>
    <div id="fgTrackRes">${FG.trackHtml || ''}</div></div>`;
}
function fgTrack() {
  const el = document.getElementById('fgTrackIn'), q = String((el && el.value) || '').trim(); FG.trackQ = q;
  const box = document.getElementById('fgTrackRes'); if (!box) return;
  if (!q) { FG.trackHtml = ''; box.innerHTML = ''; return; }
  box.innerHTML = '<div style="margin-top:10px;font-size:13px;color:var(--muted);">Looking up ' + fgEsc(q) + '…</div>';
  api({ action: 'getBattery360', code: q }, r => {
    let h;
    if (!r || !r.success) h = `<div style="margin-top:10px;padding:10px 12px;background:var(--bg,#fff);border:1px solid var(--border);border-radius:8px;font-size:13px;color:var(--error);">${fgEsc((r && (r.message || r.error)) || 'Not found')}</div>`;
    else {
      const b = r.info || {}, L = r.link, ord = L && typeof dlOrderOf === 'function' ? dlOrderOf(L) : '';
      const where = L ? `<span style="color:var(--success);font-weight:700;">🚚 Dispatched ${fgEsc(L[5])}</span> → <b>${fgEsc(L[3] || 'party not known')}</b>${L[6] !== 'pakka' ? ' ≈' : ''} · ${ord && typeof ordLink === 'function' ? ordLink(ord) : fgEsc(L[2] || '')}${L[1] ? ' · sticker ' + fgEsc(L[1]) : ''}`
        : `<span style="font-weight:700;color:var(--accent);">📍 Now at: ${fgEsc(b.stage || 'label made, not scanned')}</span>${b.hall ? ' · ' + fgEsc(b.hall) : ''}`;
      const path = (r.steps || []).map(s => `${fgEsc(s.station)} <span style="color:var(--muted);">${fgEsc(s.time)}${s.worker ? ' · ' + fgEsc(s.worker) : ''}</span>`).join(' &nbsp;→&nbsp; ');
      h = `<div style="margin-top:10px;padding:10px 12px;background:var(--bg,#fff);border:1px solid var(--border);border-radius:8px;font-size:13px;line-height:1.9;">
        <b style="font-family:var(--mono,monospace);font-size:14px;">${fgEsc(r.serial)}</b> · ${fgEsc(b.model || '')} &nbsp; ${where}
        <div style="font-size:12px;">${path || '<span style="color:var(--muted);">No station scans yet</span>'}</div>
        <a href="javascript:void(0)" style="font-size:12px;" onclick="openBattery360('${fgEsc(r.serial)}')">Open full details →</a></div>`;
    }
    FG.trackHtml = h; const bx = document.getElementById('fgTrackRes'); if (bx) bx.innerHTML = h;
    const inp = document.getElementById('fgTrackIn'); if (inp) { inp.select(); inp.focus(); }
  });
}
function fgOnClear() {
  const mode = FG.onMode || 'date';
  const btn = (v, l) => `<button class="btn${mode === v ? ' btn-primary' : ''}" onclick="FG.onMode='${v}';fgRender()">${l}</button>`;
  return fgTrackBox() + `<div style="display:flex;gap:8px;margin-bottom:14px;">${btn('date', '📅 Date wise')}${btn('now', '🏭 Right now (till date)')}
    <button class="btn btn-sm" style="margin-left:auto;" onclick="fgDispModal()">👥 Dispatched by customer</button></div>` + (mode === 'now' ? fgNowView() : fgDateView());
}
/* 📅 Date wise — FgDaily.gs (getFGDaily) */
function fgDateView() {
  const [f, t] = fgDayRange(), key = fgDayKey(), slot = FG.day[key], one = f === t, today = fgToday();
  const lbl = one ? `${fgDmy(f)}${f === today ? ' (Today)' : ''}` : `${fgDmy(f)} → ${fgDmy(t)}`;
  const di = 'style="width:auto;display:inline-block;padding:4px 8px;font-size:12px;"';
  const pre = (k, l) => `<button class="btn btn-sm" onclick="fgDaySet('${k}')">${l}</button>`;
  let h = `<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:12px;">
    <span style="font-size:18px;font-weight:700;">Showing: ${lbl}</span><span style="flex:1;"></span>
    ${pre('today', 'Today')}${pre('yday', 'Yesterday')}${pre('week', 'This week')}${pre('month', 'This month')}
    <label style="font-size:12px;">From <input type="date" class="form-control" ${di} value="${fgEsc(f)}" max="${today}" onchange="FG.dayFrom=this.value;if(!FG.dayTo||FG.dayTo<this.value)FG.dayTo=this.value;fgRender()"></label>
    <label style="font-size:12px;">To <input type="date" class="form-control" ${di} value="${fgEsc(t)}" max="${today}" onchange="FG.dayTo=this.value;if(!FG.dayFrom)FG.dayFrom=fgToday();fgRender()"></label>
    <button class="btn btn-sm" onclick="fgDayLoad('${key}',true);fgRender()" title="Refresh">↻</button></div>`;
  if (!slot || (!slot.res && !slot.err)) { fgDayLoad(key); return h + '<div class="loading"><div class="spin"></div> Loading...</div>'; }
  if (slot.err) return h + fgNote('⚠️ ' + fgEsc(slot.err) + ' — deploy FgDaily.gs (New version) if this is new.', true);
  fgDayLoad(key);
  const r = slot.res, M = r.models || [], O = r.old || [];
  const cplOf = hall => ((r.halls || []).find(x => x.hall === hall) || {}).complete || '';
  const n = (o, st) => ((o.at || {})[st] || []).length;
  const fgNow = o => n(o, cplOf(o.hall)), disp = o => n(o, 'Dispatched'), line = o => o.scanned - fgNow(o) - disp(o);
  const T = fn => M.reduce((a, o) => a + fn(o), 0);
  const box = (no, l, v, c) => `<div style="flex:1;min-width:130px;border:1px solid var(--border);border-radius:12px;padding:10px 14px;">
    <div style="font-size:12px;color:var(--muted);">${no}. ${l}</div><div style="font-size:26px;font-weight:700;color:${c || 'inherit'};">${v}</div></div>`;
  const arrow = '<div style="align-self:center;color:var(--muted);font-size:18px;">→</div>';
  h += `<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:6px;">${[box(1, '📋 Planned', T(o => o.plan)), box(2, '🏷️ Barcodes made', T(o => o.made.length)),
    box(3, '🔍 Started (scanned)', T(o => o.scanned), 'var(--accent)'), box(4, '📦 Packed (FG)', T(o => o.fg), 'var(--success)'), box(5, '🚚 Dispatched', T(disp))].join(arrow)}</div>
    <div style="font-size:12px;color:var(--muted);margin-bottom:12px;">Batteries whose barcode was made ${one ? 'on' : 'in'} ${lbl}, and where they are right now. Click any number for the barcodes.</div>`;
  if (!M.length) h += fgNote('No plan and no barcodes made in this period.');
  else {
    const link = (v, kind, i, st, color) => v ? `<a href="javascript:void(0)" ${color ? `style="color:${color};"` : ''} onclick="fgDayPick('${kind}',${i},'${fgEsc(st || '').replace(/'/g, '')}')"><b>${v}</b></a>` : fgN(0);
    const rows = M.map((o, i) => [o, i]).sort((a, b) => (a[0].hall || 'zz').localeCompare(b[0].hall || 'zz') || a[0].model.localeCompare(b[0].model));
    let lastHall = null;
    h += `<div class="table-wrap"><table><thead><tr><th>Model</th><th>📋 Planned</th><th>🏷️ Made</th>
      <th style="background:var(--accent-dim,#eef2ff);">Not started</th><th style="background:var(--accent-dim,#eef2ff);">🔧 On line</th><th style="background:var(--accent-dim,#eef2ff);">📦 In FG</th><th style="background:var(--accent-dim,#eef2ff);">🚚 Dispatched</th></tr>
      <tr><th colspan="3"></th><th colspan="4" style="font-size:11px;font-weight:500;color:var(--muted);text-align:left;">Where those batteries are now →</th></tr></thead><tbody>${
      rows.map(([o, i]) => { const hd = o.hall !== lastHall ? `<tr><td colspan="7" style="font-weight:700;background:var(--bg-2,#f8fafc);">🏭 ${fgEsc(o.hall || 'Hall not known')}</td></tr>` : ''; lastHall = o.hall;
        return hd + `<tr><td><b>${fgEsc(o.model)}</b></td><td>${link(o.plan, 'plan', i)}</td><td>${link(o.made.length, 'made', i)}</td>
          <td>${link(o.none.length, 'none', i, '', 'var(--warning,#b45309)')}</td><td>${line(o) ? `<a href="javascript:void(0)" onclick="fgDayLine(${i})"><b>${line(o)}</b></a>` : fgN(0)}</td>
          <td>${link(fgNow(o), 'at', i, cplOf(o.hall), 'var(--success)')}</td><td>${link(disp(o), 'at', i, 'Dispatched')}</td></tr>`; }).join('')
    }<tr style="font-weight:700;"><td>Total</td><td>${T(o => o.plan)}</td><td>${T(o => o.made.length)}</td><td>${T(o => o.none.length)}</td><td>${T(line)}</td><td>${T(fgNow)}</td><td>${T(disp)}</td></tr></tbody></table></div>`;
  }
  if (O.length) {
    const tot = O.reduce((a, o) => a + Object.values(o.at).reduce((x, l) => x + l.length, 0), 0);
    h += `<div style="margin-top:16px;padding:10px 14px;border:1px dashed var(--border);border-radius:10px;font-size:13px;">
      ↩️ <b>${tot}</b> older batteries (barcode made before ${fgDmy(f)}) were also scanned ${one ? 'on this day' : 'in this period'}:
      ${O.map((o, i) => `<a href="javascript:void(0)" onclick="fgDayOld(${i})">${fgEsc(o.model)} (${Object.values(o.at).reduce((x, l) => x + l.length, 0)})</a>`).join(' · ')}</div>`;
  }
  return h;
}
/* On line → station-wise */
function fgDayLine(i) {
  const r = (FG.day[fgDayKey()] || {}).res; if (!r) return;
  const o = r.models[i], cfg = (r.halls || []).find(x => x.hall === o.hall) || { stations: [], complete: '' };
  const sts = Object.keys(o.at).filter(x => x !== 'Dispatched' && x !== cfg.complete).sort((a, b) => cfg.stations.indexOf(a) - cfg.stations.indexOf(b));
  fgOpen(`${o.model} — on the line, by station`, `<div class="table-wrap"><table><thead><tr><th>Station (last scan)</th><th>Batteries</th></tr></thead><tbody>${
    sts.map(x => `<tr><td><b>${fgEsc(x)}</b></td><td><a href="javascript:void(0)" onclick="fgDayPick('at',${i},'${fgEsc(x).replace(/'/g, '')}')"><b>${o.at[x].length}</b></a></td></tr>`).join('')
  }</tbody></table></div><p style="font-size:12px;color:var(--muted);margin-top:8px;">Each battery is shown at the last station where it was scanned.</p>`, () => closeModal('fgModal'));
  document.getElementById('fgModalSave').textContent = 'Close';
}
function fgDayOld(i) {
  const r = (FG.day[fgDayKey()] || {}).res; if (!r) return;
  const o = r.old[i];
  fgOpen(`${o.model} — older barcodes scanned (${fgDayLbl()})`, `<div class="table-wrap"><table><thead><tr><th>Last scan at</th><th>Batteries</th></tr></thead><tbody>${
    Object.keys(o.at).map(x => `<tr><td><b>${x === 'Dispatched' ? '🚚 Dispatched' : fgEsc(x)}</b></td><td><a href="javascript:void(0)" onclick="fgDayPick('old',${i},'${fgEsc(x).replace(/'/g, '')}')"><b>${o.at[x].length}</b></a></td></tr>`).join('')
  }</tbody></table></div>`, () => closeModal('fgModal'));
  document.getElementById('fgModalSave').textContent = 'Close';
}
/* 🏭 Right now — FgPlt.gs buckets[].loc (aakhri scan) + 24-Dec ginti wali jo tab se scan nahi hui */
function fgNowView() {
  const all = fgManData(''), H = (FG.plt && FG.plt.halls) || [], now = new Date();
  const stamp = `${fgDmy(fgToday())}, ${now.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}`;
  const hallOf = {}; fgBuckets().forEach(b => { hallOf[fgMk(b.model)] = b.hall || Object.keys(b.loc || {})[0] || ''; });
  let h = `<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:6px;">
    <span style="font-size:18px;font-weight:700;">Right now — ${stamp}</span><span style="flex:1;"></span>${fgSearch().replace('margin-bottom:10px;', '')}</div>
    <div style="font-size:12px;color:var(--muted);margin-bottom:12px;">Every battery is counted at the last station where it was scanned. Dispatched batteries have left and are not counted. Click any number for the barcodes.</div>` + fgWarn();
  const list = fgQ(all.filter(o => o.oStock > 0 || o.lT));
  const groups = H.map(x => x.hall); list.forEach(o => { const hh = hallOf[fgMk(o.model)]; if (hh && groups.indexOf(hh) < 0) groups.push(hh); }); groups.push('');
  const cnt = (o, hall, st) => ((o.loc[hall] || {})[st] || []).length;
  groups.forEach(hall => {
    const rows = list.filter(o => (hallOf[fgMk(o.model)] || '') === hall); if (!rows.length) return;
    const cfg = H.find(x => x.hall === hall) || { stations: [], complete: '' };
    const used = [...new Set(rows.flatMap(o => Object.keys(o.loc[hall] || {})))].filter(x => x !== 'Dispatched');
    const lineSt = cfg.stations.filter(x => x !== cfg.complete && used.indexOf(x) !== -1).concat(used.filter(x => x !== cfg.complete && cfg.stations.indexOf(x) < 0));
    const fgOf = o => cfg.complete ? cnt(o, hall, cfg.complete) : 0;
    const lineOf = o => lineSt.reduce((a, x) => a + cnt(o, hall, x), 0);
    const S = fn => rows.reduce((a, o) => a + fn(o), 0);
    const nm = x => x === '' ? 'Label only' : fgEsc(x);
    const c = (o, x) => { const v = cnt(o, hall, x); return v ? `<a href="javascript:void(0)" data-m="${fgEsc(o.model)}" data-h="${fgEsc(hall)}" data-s="${fgEsc(x)}" onclick="fgLocModal(this.dataset.m,this.dataset.h,this.dataset.s)"><b>${v}</b></a>` : fgN(0); };
    h += `<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:18px 0 8px;">
      <span style="font-weight:700;font-size:15px;">🏭 ${hall ? fgEsc(hall) : 'Hall not known'}</span>
      <span style="border:1px solid var(--border);border-radius:10px;padding:4px 12px;font-size:13px;">🔧 On line <b>${S(lineOf)}</b></span>
      <span style="border:1px solid var(--border);border-radius:10px;padding:4px 12px;font-size:13px;color:var(--success);">📦 In FG <b>${S(fgOf)}</b></span>
      ${S(o => o.lOld) ? `<span style="border:1px dashed var(--border);border-radius:10px;padding:4px 12px;font-size:13px;color:var(--muted);">Counted 24-Dec, not scanned since <b>${S(o => o.lOld)}</b></span>` : ''}</div>
      <div class="table-wrap"><table><thead><tr><th>Model</th>${lineSt.map(x => `<th>${nm(x)}</th>`).join('')}<th style="background:var(--accent-dim,#eef2ff);">🔧 On line</th>
        ${cfg.complete ? `<th style="background:var(--success-dim,#ecfdf5);">📦 FG (${fgEsc(cfg.complete)})</th>` : ''}<th>Counted 24-Dec,<br>not scanned since</th><th>Total</th></tr></thead><tbody>${
      rows.map(o => `<tr><td>${fgMlink(o, 'on')}</td>${lineSt.map(x => `<td>${c(o, x)}</td>`).join('')}<td><b>${lineOf(o) || fgN(0)}</b></td>
        ${cfg.complete ? `<td>${c(o, cfg.complete)}</td>` : ''}<td style="color:var(--muted);">${fgN(o.lOld)}</td><td><b>${o.oStock}</b></td></tr>`).join('')
    }<tr style="font-weight:700;"><td>Total</td>${lineSt.map(x => `<td>${S(o => cnt(o, hall, x))}</td>`).join('')}<td>${S(lineOf)}</td>${cfg.complete ? `<td>${S(fgOf)}</td>` : ''}<td>${S(o => o.lOld)}</td><td>${S(o => o.oStock)}</td></tr></tbody></table></div>`;
  });
  return h + `<p style="font-size:12px;color:var(--muted);margin-top:12px;">Opening / In / Out for a model: click the model name (ledger). Old detailed table: ⋯ More → Full stock by station.</p>`;
}

/* =====================================================================
 * 💻 ONLINE (simple) — ek hi table, aaj tak ka:
 *   Opening (24-Dec ginti) + Credit (pehla scan, jaise Par) − Dispatch (dispatch scan) = Closing
 *   Closing kahan hai: Line pe · Prepacking · FG · Opening wali jo tab se scan nahi hui
 *   Model pe click → 📒 Ledger (date-wise credit / dispatch) · har number pe click → barcodes
 * Sirf wahi models jinki opening thi ya jinka barcode bana / scan hua.
 * ===================================================================== */
function fgOnRows() {
  const H = (FG.plt && FG.plt.halls) || [], cplOf = {}; H.forEach(x => { cplOf[x.hall] = x.complete; });
  const base = fgManData(''), have = {}; base.forEach(o => { have[fgMk(o.model)] = 1; });
  fgBuckets().forEach(b => { if (!have[fgMk(b.model)] && Object.keys(b.loc || {}).length) { have[fgMk(b.model)] = 1; base.push({ model: b.model, open: 0, oIn: 0, oOut: 0, oStock: 0, loc: b.loc }); } });
  return base.map(o => {
    const L = { line: [], prep: [], fg: [], halls: {} };
    Object.entries(o.loc || {}).forEach(([hall, st]) => Object.entries(st).forEach(([n, list]) => {
      if (n === 'Dispatched' || n === '') return;
      L.halls[hall] = 1;
      const k = n === cplOf[hall] ? 'fg' : /prepack/i.test(n) ? 'prep' : 'line';
      list.forEach(x => L[k].push([x[0], x[1], hall, n]));
    }));
    const tracked = L.line.length + L.prep.length + L.fg.length;
    const hall = Object.keys(L.halls)[0] || ((fgBuckets().find(b => fgMk(b.model) === fgMk(o.model)) || {}).hall) || '';
    return Object.assign({}, o, { L, hall, old: Math.max(0, o.oStock - tracked), newLbl: ((Object.values(o.loc || {}).map(st => (st[''] || []).length)).reduce((a, b) => a + b, 0)) });
  }).filter(o => o.open || o.oIn || o.oOut || o.L.line.length + o.L.prep.length + o.L.fg.length || o.newLbl).sort((a, b) => a.model < b.model ? -1 : 1);
}
function fgOnSimple() {
  const rows = fgQ(fgOnRows()), now = new Date();
  const stamp = `${fgDmy(fgToday())}, ${now.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}`;
  const T = fn => rows.reduce((a, o) => a + fn(o), 0);
  const lk = (v, fn, color) => v ? `<a href="javascript:void(0)" ${color ? `style="color:${color};"` : ''} onclick="${fn}"><b>${v}</b></a>` : fgN(0);
  const q = m => fgEsc(m).replace(/'/g, '');
  let h = fgWarn() + fgBox([['Opening (count)', T(o => o.open)], ['Credit — first scans', '+' + T(o => o.oIn), 'var(--success)'], ['Dispatched — dispatch scans', '−' + T(o => o.oOut), 'var(--error)'], ['Stock', T(o => o.oStock)]])
    + `<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:6px;">
    <span style="font-size:17px;font-weight:700;">Online stock — till now (${stamp})</span><span style="flex:1;"></span>
    <input class="search-input" style="width:260px;padding:7px 12px;font-size:13px;border:2px solid var(--accent);" placeholder="🔎 Track a barcode (LP or sticker)" onkeydown="if(event.key==='Enter'&&this.value.trim())openBattery360(this.value.trim())">
    ${fgSearch().replace('margin-bottom:10px;', '')}</div>
    <div style="font-size:12px;color:var(--muted);margin-bottom:12px;">From the scanner only. Opening = physical count on 24-Dec. Credit = battery's first scan (e.g. Par) after the count. Dispatch = dispatch scan.
    Click a model for its date-wise ledger, any number for the barcodes.</div>
    <div class="table-wrap"><table><thead>
      <tr><th rowspan="2">Model</th><th rowspan="2">Opening<br><span style="font-weight:400;font-size:11px;">24-Dec count</span></th><th rowspan="2" style="color:var(--success);">+ Credit</th><th rowspan="2" style="color:var(--error);">− Dispatch</th>
        <th rowspan="2">= Closing</th><th colspan="4" style="text-align:center;background:var(--accent-dim,#eef2ff);">Where the closing is now</th></tr>
      <tr><th style="background:var(--accent-dim,#eef2ff);">🔧 Line</th><th style="background:var(--accent-dim,#eef2ff);">🟡 Prepacking</th><th style="background:var(--accent-dim,#eef2ff);">📦 FG</th>
        <th style="background:var(--accent-dim,#eef2ff);font-weight:500;">From count,<br>no scan yet</th></tr></thead><tbody>${
    rows.map(o => `<tr><td>${fgMlink(o, 'on')}${o.hall ? `<div style="font-size:11px;color:var(--muted);">${fgEsc(o.hall)}</div>` : ''}</td>
      <td>${o.open || fgN(0)}</td>
      <td>${lk(o.oIn, `fgOnList('${q(o.model)}','in')`, 'var(--success)')}</td>
      <td>${lk(o.oOut, `fgOnList('${q(o.model)}','out')`, 'var(--error)')}</td>
      <td><b>${o.oStock}</b></td>
      <td>${lk(o.L.line.length, `fgOnList('${q(o.model)}','line')`)}</td>
      <td>${lk(o.L.prep.length, `fgOnList('${q(o.model)}','prep')`)}</td>
      <td>${lk(o.L.fg.length, `fgOnList('${q(o.model)}','fg')`, 'var(--success)')}</td>
      <td style="color:var(--muted);">${fgN(o.old)}</td></tr>`).join('')
    }<tr style="font-weight:700;"><td>Total</td><td>${T(o => o.open)}</td><td>${T(o => o.oIn)}</td><td>${T(o => o.oOut)}</td><td>${T(o => o.oStock)}</td>
      <td>${T(o => o.L.line.length)}</td><td>${T(o => o.L.prep.length)}</td><td>${T(o => o.L.fg.length)}</td><td>${T(o => o.old)}</td></tr></tbody></table></div>`;
  return h;
}
/* number pe click → barcodes (Line pe ho to pehle station-wise ginti) */
function fgOnList(model, kind) {
  const o = fgOnRows().find(x => fgMk(x.model) === fgMk(model)); if (!o) return;
  const days = ((FG.plt && FG.plt.onDays) || []).filter(x => fgMk(x.model) === fgMk(model));
  let L, title, tl = 'Last scan', st = true;
  if (kind === 'in') { L = days.flatMap(x => (x.inS || []).map(y => [y[0], y[1], y[2], y[3]])); title = 'Credit — first scans after the count'; tl = 'First scan'; }
  else if (kind === 'out') { L = days.flatMap(x => (x.outS || []).map(y => [y[0], y[1], y[2], y[3]])); title = 'Dispatched'; tl = 'Dispatch scan'; st = false; }
  else { L = o.L[kind]; title = { line: 'On the line', prep: 'In prepacking', fg: 'In FG' }[kind]; }
  L = (L || []).slice().sort((a, b) => String(a[1]).localeCompare(String(b[1])));
  const C = {}; L.forEach(x => { const k = x[3] || '—'; C[k] = (C[k] || 0) + 1; });
  const DL = kind === 'out' && typeof fgDispMap === 'function' ? fgDispMap() : {};
  FG.scanRows = [['#', 'Barcode', tl, 'Hall', 'Station'].concat(kind === 'out' ? ['Party', 'Order'] : [])]
    .concat(L.map((x, i) => [i + 1, x[0], x[1], x[2] || '', x[3] || ''].concat(kind === 'out' ? [((DL[String(x[0]).toUpperCase()] || [])[3]) || '', ((DL[String(x[0]).toUpperCase()] || [])[2]) || ''] : [])));
  const summary = st && Object.keys(C).length > 1 ? `<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px;">${Object.entries(C).map(([k, v]) => `<span style="border:1px solid var(--border);border-radius:8px;padding:3px 10px;font-size:12px;">${fgEsc(k)} <b>${v}</b></span>`).join('')}</div>` : '';
  const none = (kind === 'in' || kind === 'out') && L.length < (kind === 'in' ? o.oIn : o.oOut) ? '<p style="font-size:12px;color:var(--warning,#b45309);">Barcode list is not coming from the server yet — deploy the latest FgPlt.gs (New version).</p>' : '';
  fgOpen(`${o.model} — ${title} (${L.length})`, summary + none + (L.length ? `<div style="display:flex;justify-content:flex-end;margin-bottom:8px;"><button class="btn btn-sm" onclick="fgScanCsv('${fgEsc(model)}_${kind}')">⬇ Export CSV</button></div>
    <div class="table-wrap" style="max-height:60vh;overflow:auto;"><table><thead><tr><th>#</th><th>Barcode</th><th>${tl}</th><th>Hall</th><th>Station</th>${kind === 'out' ? '<th>Party</th><th>Order</th>' : ''}</tr></thead><tbody>${
      L.map((x, i) => { const d = DL[String(x[0]).toUpperCase()] || [];
        return `<tr><td>${i + 1}</td><td style="font-family:var(--mono,monospace);"><a href="javascript:void(0)" onclick="openBattery360('${fgEsc(x[0])}')"><b>${fgEsc(x[0])}</b></a></td><td>${fgEsc(x[1])}</td><td>${fgEsc(x[2] || '')}</td><td>${fgEsc(x[3] || '')}</td>${kind === 'out' ? `<td><b>${fgEsc(d[3] || '—')}</b></td><td>${fgEsc(d[2] || '')}</td>` : ''}</tr>`; }).join('')
    }</tbody></table></div><p style="font-size:12px;color:var(--muted);margin-top:8px;">Click a barcode to see every scan (station, employee, time).</p>` : ''), () => closeModal('fgModal'));
  document.getElementById('fgModalSave').textContent = 'Close';
}

/* 📝 MANUAL — opening + Daily Entry (bani, dispatch) */
function fgManTab() {
  const all = fgManData(''), L = fgQ(all.filter(o => o.open || o.mMade || o.mOut)), T = k => fgSum(L, k);
  let h = fgWarn() + fgBox([['Opening (count)', fgSum(all, 'open')], ['Made', '+' + fgSum(all, 'mMade'), 'var(--success)'], ['Dispatched', '−' + fgSum(all, 'mOut'), 'var(--error)'], ['Stock', fgSum(all, 'mStock')]]);
  h += fgSearch() + `<div class="table-wrap"><table><thead><tr><th>Model</th><th>Opening</th><th>Made</th><th>Dispatched</th><th>Stock</th></tr></thead><tbody>${
    L.map(o => `<tr><td>${fgMlink(o, 'man')}</td><td>${o.open}</td><td>${fgN(o.mMade, '+')}</td><td>${o.mOut ? '−' + o.mOut : fgN(0)}</td><td><b>${o.mStock}</b></td></tr>`).join('')
  }<tr style="font-weight:700;"><td>Total</td><td>${T('open')}</td><td>${T('mMade')}</td><td>${T('mOut')}</td><td>${T('mStock')}</td></tr></tbody></table></div>
  <div style="font-size:12px;color:var(--muted);margin-top:6px;">Click a model for its ledger (date-wise, balance, closing).</div>`;
  const E = ((FG.plt && FG.plt.manual) || []).slice().reverse().slice(0, 60);
  if (E.length) h += `<div style="font-weight:700;margin:18px 0 6px;">🧾 Latest Daily Entries</div><div class="table-wrap"><table><thead><tr><th>Entry ID</th><th>Date</th><th>Type</th><th>Model</th><th>Qty</th><th>Remarks</th><th>By</th><th>Status</th><th></th></tr></thead><tbody>${
    E.map(r => { const c = r.Status === 'Cancelled'; return `<tr style="${c ? 'opacity:.5;text-decoration:line-through;' : ''}"><td class="td-id">${fgEsc(r['Entry ID'])}</td><td>${fgDmy(r.Date)}</td><td>${r.Type === 'Made' ? 'Made' : 'Dispatched'}</td>
      <td>${fgEsc(r.Model)}</td><td><b>${r.Qty}</b></td><td>${fgEsc(r.Remarks)}${c ? `<div style="color:var(--error);text-decoration:none;">Cancelled: ${fgEsc(r['Cancel Reason'])}</div>` : ''}</td><td>${fgEsc(r.By)}</td><td>${c ? 'Cancelled' : 'Active'}</td>
      <td>${FG.isAdmin && !c ? `<button class="btn btn-sm" onclick="fgManCancel('${fgEsc(r['Entry ID'])}')">Cancel</button>` : ''}</td></tr>`; }).join('')
  }</tbody></table></div>`;
  return h;
}

/* 💻 ONLINE — scanner only: pehla scan = in, Dispatched = out · closing kahan hai (hall → station, barcode) */
function fgOnTab() {
  const all = fgManData(''), H = (FG.plt && FG.plt.halls) || [];
  const hallOf = {}; fgBuckets().forEach(b => { hallOf[fgMk(b.model)] = b.hall || Object.keys(b.loc || {})[0] || ''; });
  let h = fgWarn() + fgBox([['Opening (count)', fgSum(all, 'open')], ['In — first scans', '+' + fgSum(all, 'oIn'), 'var(--success)'], ['Out — dispatch scans', '−' + fgSum(all, 'oOut'), 'var(--error)'], ['Closing', fgSum(all, 'oStock')]]);
  h += `<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:6px;">
    <input class="search-input" placeholder="🔎 Barcode → which customer (LP or sticker)" value="${fgEsc(FG.dispQ || '')}" onkeydown="if(event.key==='Enter')fgDispFind(this.value)" onchange="fgDispFind(this.value)" style="width:300px;padding:6px 10px;font-size:12px;">
    <button class="btn btn-sm" onclick="fgDispModal()">👥 Dispatched by customer</button></div><div id="fgDispRes" style="margin-bottom:10px;"></div>`;
  if (FG.dispQ) setTimeout(() => fgDispFind(FG.dispQ), 0);
  h += fgSearch() + `<div style="font-size:12px;color:var(--muted);margin:-4px 0 8px;">Closing is split by where each battery is now (its last scan). Click a number for the barcodes, a model for its ledger. "Not scanned yet" = from the count, no scan since.</div>`;
  const list = fgQ(all.filter(o => o.open || o.oIn || o.oOut || o.lT));
  const groups = H.map(x => x.hall);
  list.forEach(o => { const hh = hallOf[fgMk(o.model)]; if (hh && groups.indexOf(hh) < 0) groups.push(hh); });
  groups.push('');
  const cell = (o, hall, st) => { const n = ((o.loc[hall] || {})[st] || []).length;
    return n ? `<a href="javascript:void(0)" data-m="${fgEsc(o.model)}" data-h="${fgEsc(hall)}" data-s="${fgEsc(st)}" onclick="fgLocModal(this.dataset.m,this.dataset.h,this.dataset.s)"><b>${n}</b></a>` : fgN(0); };
  groups.forEach(hall => {
    const rows = list.filter(o => (hallOf[fgMk(o.model)] || '') === hall);
    if (!rows.length) return;
    const cfg = H.find(x => x.hall === hall) || { stations: [], complete: '' };
    const extra = hall ? [...new Set(rows.flatMap(o => Object.keys(o.loc[hall] || {})))].filter(n => n !== 'Dispatched' && n !== '' && cfg.stations.indexOf(n) < 0) : [];
    const st = hall ? (rows.some(o => ((o.loc[hall] || {})[''] || []).length) ? [''] : []).concat(cfg.stations, extra) : [];
    const lbl = n => n === '' ? 'Label only' : n === cfg.complete ? `📦 ${fgEsc(n)} (FG)` : fgEsc(n);
    const T = k => rows.reduce((a, o) => a + o[k], 0), TS = n => rows.reduce((a, o) => a + (((o.loc[hall] || {})[n] || []).length), 0);
    h += `<div style="font-weight:700;margin:14px 0 4px;">🏭 ${hall ? fgEsc(hall) : 'Hall not known yet'}</div><div class="table-wrap"><table><thead><tr><th>Model</th><th>Opening</th><th>In</th><th>Out</th><th>Closing</th>${st.map(n => `<th style="background:var(--accent-dim,#eef2ff);">${lbl(n)}</th>`).join('')}<th>Not scanned yet</th></tr></thead><tbody>${
      rows.map(o => `<tr><td>${fgMlink(o, 'on')}</td><td>${o.open}</td><td>${fgN(o.oIn, '+')}</td><td>${o.oOut ? '−' + o.oOut : fgN(0)}</td><td><b>${o.oStock}</b></td>${st.map(n => `<td>${cell(o, hall, n)}</td>`).join('')}<td>${fgN(o.lOld)}</td></tr>`).join('')
    }<tr style="font-weight:700;"><td>Total</td><td>${T('open')}</td><td>${T('oIn')}</td><td>${T('oOut')}</td><td>${T('oStock')}</td>${st.map(n => `<td>${TS(n)}</td>`).join('')}<td>${T('lOld')}</td></tr></tbody></table></div>`;
  });
  return h;
}

/* ⚖️ MILAAN — manual vs online, model-wise · ab tak / ek din */
function fgCmpTab() {
  const day = FG.cmpMode === 'day' ? (FG.manDate || fgToday()) : '', all = !day;
  const L = fgQ(fgManData(day)), T = k => fgSum(L, k);
  const bad = o => o.mMade !== o.oIn || o.mOut !== o.oOut || (all && o.mStock !== o.oStock);
  const off = L.filter(bad).length;
  let h = fgWarn() + `<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:10px;">
    <button class="btn btn-sm${all ? ' btn-primary' : ''}" onclick="FG.cmpMode='all';fgRender()">Till now</button>
    <button class="btn btn-sm${all ? '' : ' btn-primary'}" onclick="FG.cmpMode='day';fgRender()">One day</button>
    ${all ? '' : `<input class="form-control" type="date" value="${fgEsc(day)}" max="${fgToday()}" onchange="FG.manDate=this.value;fgRender()" style="width:auto;padding:4px 8px;font-size:12px;">`}
    <span style="font-size:13px;">${off ? `<b style="color:var(--error);">${off} model(s) don't match</b>` : '<b style="color:var(--success);">All match ✓</b>'}</span></div>`;
  h += fgSearch();
  if (!L.length) return h + fgEmpty(all ? 'No data yet' : 'Nothing on ' + fgDmy(day));
  h += `<div class="table-wrap"><table><thead><tr><th>Model</th><th>Made<div style="font-weight:400;font-size:11px;">manual / first scans</div></th><th>Diff</th><th>Dispatched<div style="font-weight:400;font-size:11px;">manual / dispatch scans</div></th><th>Diff</th>${all ? '<th>Stock<div style="font-weight:400;font-size:11px;">manual / online</div></th><th>Diff</th>' : ''}</tr></thead><tbody>${
    L.map(o => `<tr style="${bad(o) ? 'background:rgba(220,38,38,.06);' : ''}"><td>${fgMlink(o, 'man')}</td><td>${o.mMade} / ${o.oIn}</td>${fgDiff(o.mMade, o.oIn)}<td>${o.mOut} / ${o.oOut}</td>${fgDiff(o.mOut, o.oOut)}${all ? `<td>${o.mStock} / ${o.oStock}</td>${fgDiff(o.mStock, o.oStock)}` : ''}</tr>`).join('')
  }<tr style="font-weight:700;"><td>Total</td><td>${T('mMade')} / ${T('oIn')}</td>${fgDiff(T('mMade'), T('oIn'))}<td>${T('mOut')} / ${T('oOut')}</td>${fgDiff(T('mOut'), T('oOut'))}${all ? `<td>${T('mStock')} / ${T('oStock')}</td>${fgDiff(T('mStock'), T('oStock'))}` : ''}</tr></tbody></table></div>
  <div style="font-size:11.5px;color:var(--muted);margin-top:4px;">+ = manual is more (a battery was not scanned) · − = online is more (scanned twice, or Daily Entry missed it) · click a model for its ledger</div>`;
  return h;
}
