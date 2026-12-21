/* Service — Opening stock (Refurbished Stock me pehle se pada maal) — existing Service app se */
let OS_ROWS = [];
function stockAddOpen() {
  ensureModels(); OS_ROWS = [{ category: '', model: '', serials: '', qty: '' }];
  modalOpen('♻️ Add opening stock — refurbished batteries',
    '<div class="note">For batteries already lying repaired / ready <b>before</b> this app. Add <b>all models together</b> and save once — each battery gets its own STK id and shows in <b>Send replacement → Refurbished stock</b>.</div>' +
    '<div class="fg full"><label>Paste from Excel <span class="opt">(2 columns: Model · Serial no — all models together)</span></label><textarea id="os_paste" rows="4" placeholder="LTX-48V-30&#9;SN001&#10;LTX-48V-30&#9;SN002&#10;LTX-60V-40&#9;SN101"></textarea>' +
      '<button type="button" class="btn btn-ghost btn-sm" style="margin-top:6px" onclick="stockPaste()">Fill the list below ↓</button></div>' +
    '<div id="os_rows"></div>' +
    '<button type="button" class="btn btn-ghost btn-sm" onclick="stockRowAdd()">＋ Add another model</button>' +
    '<div class="form-grid" style="margin-top:10px">' + fg('Remarks <span class="opt">(for all)</span>', 'os_rem', 'text', '', ' maxlength="300" placeholder="e.g. godown, repaired in Oct"') + '</div>' +
    '<div class="muted-sm" id="os_tot" style="margin:6px 0 10px"></div>' +
    '<button class="btn btn-primary btn-block" onclick="stockAddSave(this)">Add all to refurbished stock ✓</button>');
  stockRowsDraw();
}
function stockSerialsOf(r) { const seen = {}, out = []; String(r.serials || '').split(/[\n\r,;]+/).forEach(x => { const t = x.trim(), k = t.replace(/\s+/g, '').toUpperCase(); if (k && !seen[k]) { seen[k] = 1; out.push(t); } }); return out; }
function stockRowsDraw() {
  $('os_rows').innerHTML = OS_ROWS.map((r, i) =>
    '<div class="os-row"><div class="os-top"><select onchange="stockSet(' + i + ',\'category\',this.value)">' + optList(M().batteryType, r.category, '-- Type --') + '</select>' +
      '<input maxlength="100" list="dl_models" placeholder="Model *" value="' + esc(r.model) + '" oninput="stockSet(' + i + ',\'model\',this.value)">' +
      '<button type="button" class="btn btn-ghost btn-sm" title="Remove this model" onclick="stockRowDel(' + i + ')">✕</button></div>' +
      '<textarea rows="3" placeholder="Serial numbers — one per line (or leave empty and enter the quantity)" oninput="stockSet(' + i + ',\'serials\',this.value)">' + esc(r.serials) + '</textarea>' +
      '<div class="os-bot"><label>Quantity <span class="opt">(only if no serial numbers)</span></label><input type="number" min="1" max="500" value="' + esc(r.qty) + '" oninput="stockSet(' + i + ',\'qty\',this.value)"></div></div>').join('');
  stockTotal();
}
function stockSet(i, k, v) { if (OS_ROWS[i]) OS_ROWS[i][k] = v; stockTotal(); }
function stockRowAdd() { OS_ROWS.push({ category: '', model: '', serials: '', qty: '' }); stockRowsDraw(); }
function stockRowDel(i) { OS_ROWS.splice(i, 1); if (!OS_ROWS.length) OS_ROWS.push({ category: '', model: '', serials: '', qty: '' }); stockRowsDraw(); }
function stockTotal() {
  let n = 0, m = 0; OS_ROWS.forEach(r => { const c = stockSerialsOf(r).length || Number(r.qty) || 0; if (c && String(r.model || '').trim()) { n += c; m++; } });
  $('os_tot').textContent = n ? n + ' batter' + (n === 1 ? 'y' : 'ies') + ' · ' + m + ' model' + (m === 1 ? '' : 's') + ' will be added' : 'Nothing to add yet';
}
function stockPaste() {   // Excel → one row per model (serials grouped)
  const map = {}, order = []; let skipped = 0;
  ($('os_paste').value || '').split(/\r?\n/).forEach((line, n) => {
    if (!line.trim()) return;
    const parts = line.split(line.indexOf('\t') >= 0 ? '\t' : ','), model = (parts[0] || '').trim(), ser = (parts[1] || '').trim();
    if (n === 0 && /^model/i.test(model)) return;                       // header line
    if (!model || !ser) { skipped++; return; }
    const m = modelOf(model), code = m ? m.code : model, k = modelKey(code);
    if (!map[k]) { map[k] = { category: '', model: code, serials: [], qty: '' }; order.push(k); }
    map[k].serials.push(ser);
  });
  if (!order.length) return toast('⚠️ Paste two columns: Model and Serial no');
  OS_ROWS = OS_ROWS.filter(r => String(r.model || '').trim() || r.serials || r.qty).concat(order.map(k => Object.assign({}, map[k], { serials: map[k].serials.join('\n') })));
  $('os_paste').value = ''; stockRowsDraw();
  toast('✅ ' + order.length + ' model' + (order.length === 1 ? '' : 's') + ' filled — check the list' + (skipped ? ' · ' + skipped + ' line(s) skipped (no serial)' : ''));
}
async function stockAddSave(btn) {
  const rows = OS_ROWS.map(r => { const m = modelOf(r.model), sr = stockSerialsOf(r); return { category: r.category, model: m ? m.code : String(r.model || '').trim(), serials: sr.join('\n'), qty: sr.length ? '' : (Number(r.qty) || '') }; })
    .filter(r => r.model || r.serials || r.qty);
  if (!rows.length) return toast('⚠️ Enter the model and the serial numbers (or the quantity)');
  for (let i = 0; i < rows.length; i++) {
    if (!rows[i].model) return toast('⚠️ Row ' + (i + 1) + ': enter the model');
    if (!rows[i].serials && !(rows[i].qty >= 1)) return toast('⚠️ Row ' + (i + 1) + ' (' + rows[i].model + '): enter the serial numbers, or the quantity');
  }
  const total = rows.reduce((t, r) => t + (r.serials ? r.serials.split('\n').length : r.qty), 0);
  if (total > 500) return toast('⚠️ Add at most 500 at a time (this is ' + total + ')');
  const r = await run({ action: 'addOpeningStock', rows: JSON.stringify(rows), remarks: $('os_rem').value.trim() }, btn, true);
  if (!r) return;
  modalClose(); toast('✅ ' + r.count + ' batter' + (r.count === 1 ? 'y' : 'ies') + ' · ' + (r.summary || []).length + ' model' + ((r.summary || []).length === 1 ? '' : 's') + ' added — ' + r.first + (r.count > 1 ? ' … ' + r.last : ''));
  afterChange(); recLoad(true);
}
function stockView(id) {
  const r = (REC_ROWS.stock || []).find(x => x['Stock ID'] === id); if (!r) return;
  modalOpen('♻️ ' + id, kvh([['Battery', tv([r['Category'], r['Model']].filter(Boolean).join(' · '))], ['Serial', tv(r['Serial No'])], ['Status', pill(r['Status'])],
    ['Sent as', r['Issued RPL'] ? esc(r['Issued RPL']) + (r['Issued At'] ? ' · ' + esc(niceDate(r['Issued At'])) : '') : ''],
    ['Added', tv(niceDate(r['Added At']) + (r['Added By'] ? ' · ' + r['Added By'] : ''))], ['Remarks', tv(r['Remarks'])]]));
}

// ---------- ⚠️ ALERTS — the app scans its own data and lists what looks wrong ----------
