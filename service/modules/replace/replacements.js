/* SERVICE — Repair report, replacements, refurbished stock · core.js ke globals use karta hai · index.html me isi order me load */

/* ============================================================
   v10 — REPAIR REPORT · REPLACEMENTS · REFURBISHED STOCK
   ============================================================ */
const RESULTS = [['Repaired', '✅'], ['Replace', '🔁'], ['No fault found', '⚪'], ['Not repairable', '⛔']];
const ITEM_DONE = { 'dispatched': 1, 'in refurb stock': 1, 'returned to production': 1, 'scrapped': 1 };
const itemDone = st => !!ITEM_DONE[String(st || '').toLowerCase()];
const partOf = v => { const s = String(v || ''), i = s.lastIndexOf('|'); return i < 0 ? { name: s.trim(), rate: '' } : { name: s.slice(0, i).trim(), rate: s.slice(i + 1).replace(/[₹,\s]/g, '') }; };
let RPT = null;   // repair report being edited: {itemId, ticketId, item, parts}

// ---------- REPAIR REPORT (repair team) ----------
async function reportOpen(itemId, ticketId) {
  ticketId = ticketId || String(itemId).replace(/-\d+$/, '');
  await ensureMasters();
  let data = CUR && CUR.ticket && CUR.ticket['Ticket ID'] === ticketId ? CUR : null;
  if (!data) {
    modalOpen('🧾 Repair Report — ' + itemId, '<div class="skeleton sk-block"></div>');
    try { const r = await api({ action: 'getTicket', ticketId }); if (r && r.ok) data = r; } catch (e) {}
    if (!data) return modalClose(), toast('❌ Could not load the item');
  }
  const it = (data.items || []).find(x => x['Item ID'] === itemId);
  if (!it) return toast('❌ Item not found');
  const parts = (data.parts || []).filter(p => p['Item ID'] === itemId);
  RPT = { itemId, ticketId, item: it };
  const bmsOld = parts.find(p => p['New Serial']) || null;   // v24 — BMS change saved earlier
  const res = it['Repair Result'] || '', causes = String(it['Root Cause'] || '').split(/\s*,\s*/).filter(Boolean);
  const rc = (M().rootCause || []).concat(causes.filter(c => (M().rootCause || []).indexOf(c) === -1));
  modalOpen('🧾 Repair Report — ' + itemId,
    '<div class="rpt-item">' + (it['Item Type'] === 'Charger' ? '⚡ ' : '🔋 ') + esc([it['Category'], it['Model']].filter(Boolean).join(' · ')) +
      (it['Serial No'] ? ' · SN ' + esc(it['Serial No']) : '') + (it['Warranty'] ? ' · <b>' + esc(it['Warranty']) + '</b>' : '') + '</div>' +
    '<div class="fg full"><label>Result <b>*</b></label><div class="rpt-res" id="rp_res">' + RESULTS.map(([v, ico]) =>
      '<button type="button" data-v="' + esc(v) + '" class="' + (res === v ? 'on' : '') + '" onclick="rptResult(this)">' + ico + ' ' + esc(v) + '</button>').join('') + '</div></div>' +
    '<div id="rp_replNote" class="note" hidden></div>' +
    '<div class="fg full"><label>Root cause — what was faulty <b id="rp_rcReq">*</b></label><div class="chk-list" id="rp_rc">' +
      rc.map(c => '<label class="set-chk"><input type="checkbox" value="' + esc(c) + '"' + (causes.indexOf(c) !== -1 ? ' checked' : '') + ' onchange="rptBms()"> ' + esc(c) + '</label>').join('') + '</div></div>' +
    rptBmsHtml(bmsOld) +
    '<div class="fg full"><label>Details <span class="opt" id="rp_notesHint">(what you found / did)</span></label><textarea id="rp_notes" maxlength="500" placeholder="e.g. 2 cells dead in group 4, BMS MOSFET burnt">' + esc(it['Repair Notes'] || '') + '</textarea></div>' +
    '<div class="fg full" id="rp_partsBox"><label>Parts used</label>' +
      '<div class="rpt-parts"><div class="rpt-ph"><span>Part</span><span>Qty</span><span>Rate ₹</span><span>Amount</span><span></span></div><div id="rp_parts"></div></div>' +
      '<button type="button" class="link-btn" onclick="rptAddPart()">＋ Add part</button>' +
      '<datalist id="dl_parts">' + (M().sparePart || []).map(v => '<option value="' + esc(partOf(v).name) + '">').join('') + '</datalist></div>' +
    '<div class="form-grid"><div class="fg"><label>Labour (₹)</label><input id="rp_labour" type="number" min="0" step="1" value="' + esc(it['Labour'] || '') + '" oninput="rptTotal()"></div>' +
      '<div class="fg"><label>Repair cost</label><div class="rpt-total" id="rp_total">₹0</div></div></div>' +
    '<button class="btn btn-primary btn-block" onclick="rptSave(this)">Save report ✓</button>');
  parts.filter(p => !p['New Serial']).forEach(p => rptAddPart(p['Part'], p['Qty'], p['Rate']));
  rptResult(null); rptBms(); rptTotal();
}
function rptResult(btn) {
  if (btn) document.querySelectorAll('#rp_res button').forEach(b => b.classList.toggle('on', b === btn));
  const v = (document.querySelector('#rp_res button.on') || {}).dataset ? document.querySelector('#rp_res button.on').dataset.v : '';
  const n = $('rp_replNote'), w = RPT && RPT.item['Warranty'];
  $('rp_partsBox').hidden = v === 'No fault found';
  $('rp_rcReq').hidden = v === 'No fault found';
  $('rp_notesHint').textContent = v === 'Replace' || v === 'Not repairable' ? '* — reason' : '(what you found / did)';
  if (v === 'Replace') {
    n.hidden = false;
    n.className = 'note' + (w === 'Out of Warranty' ? ' note-red' : '');
    n.innerHTML = RPT.item['Replacement ID'] ? '🔁 Replacement <b>' + esc(RPT.item['Replacement ID']) + '</b> already exists for this battery.'
      : '🔁 A <b>replacement request</b> will be created. The new battery is sent from the Dispatch screen; this battery then goes to stock / production / scrap.' +
        (w === 'Out of Warranty' ? '<br><b>Out of warranty</b> — admin must approve first.' : '');
  } else n.hidden = true;
  if ($('rp_bmsBox')) rptBms();   // v24
}
function rptAddPart(name, qty, rate) {
  const d = document.createElement('div');
  d.className = 'rpt-row';
  d.innerHTML = '<input class="rp-part" list="dl_parts" maxlength="100" placeholder="Part" value="' + esc(name || '') + '" onchange="rptPart(this)">' +
    '<input class="rp-qty" type="number" min="0" step="1" value="' + esc(qty || 1) + '" oninput="rptTotal()">' +
    '<input class="rp-rate" type="number" min="0" step="1" value="' + esc(rate === undefined ? '' : rate) + '" oninput="rptTotal()">' +
    '<span class="rp-amt">₹0</span><button type="button" class="rp-del" onclick="this.parentNode.remove();rptTotal()">✕</button>';
  $('rp_parts').appendChild(d);
  if (!name) d.querySelector('.rp-part').focus();
  rptTotal();
}
function rptPart(inp) {   // rate from the Masters list ("Part | rate")
  const m = (M().sparePart || []).map(partOf).find(p => p.name.toLowerCase() === inp.value.trim().toLowerCase());
  const r = inp.parentNode.querySelector('.rp-rate');
  if (m && m.rate !== '' && !r.value) r.value = m.rate;
  rptTotal();
}
function rptRows() {
  return Array.from(document.querySelectorAll('#rp_parts .rpt-row')).map(r => ({
    part: r.querySelector('.rp-part').value.trim(), qty: r.querySelector('.rp-qty').value, rate: r.querySelector('.rp-rate').value, el: r }));
}
function rptTotal() {
  let t = 0;
  rptRows().forEach(p => { const a = (Number(p.qty) || 0) * (Number(p.rate) || 0); t += a; p.el.querySelector('.rp-amt').textContent = rupee(Math.round(a)) || '₹0'; });
  const bl = rptBmsLine(); if (bl) t += Number(bl.rate) || 0;   // v24
  t += Number($('rp_labour').value) || 0;
  $('rp_total').textContent = rupee(Math.round(t)) || '₹0';
}
async function rptSave(btn) {
  const res = document.querySelector('#rp_res button.on');
  if (!res) return toast('⚠️ Select the result');
  const result = res.dataset.v;
  const rootCause = Array.from(document.querySelectorAll('#rp_rc input:checked')).map(i => i.value);
  const notes = $('rp_notes').value.trim();
  if (result !== 'No fault found' && !rootCause.length) return toast('⚠️ Select the root cause');
  if ((result === 'Replace' || result === 'Not repairable') && !notes) return toast('⚠️ Write the reason in Details');
  const parts = result === 'No fault found' ? [] : rptRows().filter(p => p.part).map(p => ({ part: p.part, qty: p.qty, rate: p.rate }));
  if (parts.some(p => !(Number(p.qty) > 0))) return toast('⚠️ Enter the quantity of every part');
  // v24 — BMS change box
  if (rptBmsOn()) {
    const yn = document.querySelector('#rp_bmsYN button.on');
    if (!yn) return toast('⚠️ BMS change: batao nayi BMS lagayi ya nahi');
    const bl = rptBmsLine();
    if (bl) {
      if (!/bms/i.test(bl.part)) return toast('⚠️ Nayi BMS ka model chuno');
      if (!bl.newSerial || !bl.oldSerial) return toast('⚠️ Nayi aur purani BMS dono ka serial likho');
      if (!bl.oldAction) return toast('⚠️ Purani BMS ka kya hoga, chuno');
      if (parts.some(p => /bms/i.test(p.part))) return toast('⚠️ BMS sirf "BMS change" box me — Parts list se BMS ki line hatao');
      parts.push(bl);
    }
  }
  const r = await run({ action: 'saveRepairReport', itemId: RPT.itemId, result, rootCause: rootCause.join(','), notes, labour: $('rp_labour').value, parts: JSON.stringify(parts) }, btn);
  if (!r) return;
  modalClose();
  toast('✅ Report saved' + (r.repairCost !== '' && r.repairCost != null ? ' · repair cost ' + rupee(r.repairCost) : '') + (r.replacementId ? ' · replacement ' + r.replacementId + ' created' : ''));
  if (r.warnings && r.warnings.length) setTimeout(() => toast('⚠️ ' + r.warnings.join(' · ')), 2500);   // v24 — repeat BMS
  afterChange(); cacheDel('board_items');
  const bi = (typeof boardItems !== 'undefined' ? boardItems : []).find(x => x.itemId === RPT.itemId);
  if (bi) { bi.result = result; bi.cost = r.repairCost; bi.replacementId = bi.replacementId || r.replacementId || ''; if (CURRENT === 'board') boardRender(); }
  if ($('drawer').classList.contains('open')) drawerReload();
}

// ---------- MOVE TO STOCK (exchanged battery) ----------
function stockOpen(itemId) {
  modalOpen('📦 ' + itemId + ' — where does it go?',
    '<div class="muted-sm" style="margin-bottom:12px">The customer already got a new battery for this one, so it is not sent back.</div>' +
    '<div class="rpt-res" id="mv_out">' + [['Refurbished Stock', '♻️', 'Repaired & passed QC — keep for future replacements'], ['Returned to Production', '🏭', 'Send back to production'], ['Scrap', '🗑️', 'Cannot be used']]
      .map(([v, i, s]) => '<button type="button" data-v="' + v + '" onclick="document.querySelectorAll(\'#mv_out button\').forEach(b=>b.classList.toggle(\'on\',b===this))">' + i + ' ' + v + '<small>' + s + '</small></button>').join('') + '</div>' +
    '<div class="fg full" style="margin-top:12px"><label>Remarks</label><input id="mv_rem" maxlength="300"></div>' +
    '<button class="btn btn-primary btn-block" data-id="' + esc(itemId) + '" onclick="stockSave(this)">Save ✓</button>');
}
async function stockSave(btn) {
  const o = document.querySelector('#mv_out button.on');
  if (!o) return toast('⚠️ Select where the battery goes');
  const r = await run({ action: 'moveToStock', itemId: btn.dataset.id, outcome: o.dataset.v, remarks: $('mv_rem').value.trim() }, btn);
  if (!r) return;
  modalClose(); toast('✅ ' + btn.dataset.id + ' → ' + o.dataset.v + (r.stockId ? ' (' + r.stockId + ')' : ''));
  afterChange(); cacheDel('board_items');
  if (CURRENT === 'dispatch') openDispatch();
  if ($('drawer').classList.contains('open')) drawerReload();
}

// ---------- REPLACEMENTS ----------
// naya Advance Replacement app (alag GAS) — Suite me access ho to wahan form khulta hai (ticket ki details bhari), warna purana tareeka
function arFromTicket() {
  if (repOk() !== 'create') return replOpen();
  const t = CUR.ticket || {};
  try { sessionStorage.setItem('rep_prefill', JSON.stringify({ ticketId: t['Ticket ID'], name: t['Company Name'] || t['Contact Person'],
    phone: t['Phone'], city: t['City'], state: t['State'], dealer: t['Dealer'], complaint: t['Complaint'], model: t['Battery Model'] })); } catch (e) {}
  drawerClose();
  go('replace');
}
// Advance Replacement tab — apni files service/replace/ me, yahan iframe me khulta hai.
// Access Suite login pe root repCheck() deta hai (sessionStorage rep_ok = 'create' / 'view')
function repOk() { try { return sessionStorage.getItem('rep_ok') || ''; } catch (e) { return ''; } }
function openReplace() {
  const f = $('arFrame');
  if (!f.getAttribute('src')) { f.src = 'replace/index.html?v=lk1'; return; }   // pehli baar — load hote hi prefill khud uthata hai
  try { f.contentWindow.postMessage({ source: 'litpax-suite', type: 'rep-new' }, location.origin); } catch (e) {}   // ticket se aaya to form
}
function replOpen() {   // advance replacement from the ticket (before the old battery arrives)
  const t = CUR.ticket;
  ensureModels();
  modalOpen('🔁 Advance Replacement — ' + t['Ticket ID'],
    '<div class="note">The new battery is sent <b>now</b>; the old one comes later and goes to stock after repair.</div>' +
    '<div class="form-grid">' +
      '<div class="fg"><label>Warranty <b>*</b></label><select id="rq_war">' + optList(CONFIG.WARRANTY || [], 'In Warranty', '-- Select --') + '</select></div>' +
      fg('How many batteries', 'rq_qty', 'number', 1, ' min="1" max="20"') +
      '<div class="fg"><label>Battery type <b>*</b></label><select id="rq_cat">' + optList(M().batteryType, '', '-- Select --') + '</select></div>' +
      fg('Model <b>*</b>', 'rq_model', 'text', '', ' maxlength="100" list="dl_models"') +
      fg('Old serial no <span class="opt">(if known)</span>', 'rq_serial', 'text', '', ' maxlength="60"') +
      '<div class="fg full"><label>Reason <b>*</b></label><textarea id="rq_reason" maxlength="500" placeholder="e.g. No backup, battery 8 months old, in warranty"></textarea></div>' +
    '</div><div class="muted-sm" style="margin:-4px 0 12px">Out of warranty → admin approves first (charge can be set).</div>' +
    '<button class="btn btn-primary btn-block" onclick="replSave(this)">Request replacement ✓</button>');
}
async function replSave(btn) {
  const d = { action: 'requestReplacement', ticketId: CUR.ticket['Ticket ID'], warranty: $('rq_war').value, qty: $('rq_qty').value,
    category: $('rq_cat').value, model: $('rq_model').value.trim(), serial: $('rq_serial').value.trim(), reason: $('rq_reason').value.trim() };
  if (!d.warranty || !d.category || !d.model || !d.reason) return toast('⚠️ Fill warranty, type, model and reason');
  const m = modelOf(d.model); if (m) d.model = m.code;
  const r = await run(d, btn); if (!r) return;
  modalClose(); toast('✅ ' + r.ids.join(', ') + (r.approval ? ' — waiting for admin approval' : ' — shows in Dispatch → Replacements to send'));
  DR_TAB = 'replacements'; afterChange(); drawerReload();
}
async function replDecide(btn, decision) {
  const id = btn.dataset.id;
  let charge = '', remarks = '';
  if (decision === 'approve') { charge = prompt('Charge to the customer (₹) — leave empty if free', ''); if (charge === null) return; }
  else { remarks = prompt('Reason for rejecting', ''); if (remarks === null) return; }
  const r = await run({ action: 'approveReplacement', replacementId: id, decision, charge, remarks }, btn); if (!r) return;
  toast(decision === 'approve' ? '✅ ' + id + ' approved' : '🚫 ' + id + ' rejected'); afterChange(); drawerReload();
}
async function replCancel(btn) {
  const reason = prompt('Why cancel ' + btn.dataset.id + '?', ''); if (!reason) return;
  const r = await run({ action: 'cancelReplacement', replacementId: btn.dataset.id, reason }, btn); if (!r) return;
  toast('🚫 ' + btn.dataset.id + ' cancelled'); afterChange(); drawerReload();
}
// send the new battery (repair / dispatch team)
let REPL_STOCK = [];
async function replSendOpen(id) {
  await Promise.all([ensureMasters(), ensureModels()]);
  modalOpen('🚚 Send replacement — ' + id, '<div class="skeleton sk-block"></div>');
  let rp = null;
  try {
    const [a, b] = await Promise.all([api({ action: 'listRecords', type: 'replacements' }), api({ action: 'listRecords', type: 'stock' })]);
    rp = a && a.ok ? a.rows.find(x => x['Replacement ID'] === id) : null;
    REPL_STOCK = b && b.ok ? b.rows.filter(x => x['Status'] === 'Available') : [];
  } catch (e) {}
  if (!rp) return modalClose(), toast('❌ Could not load ' + id);
  REPL_CUR = rp;
  const same = REPL_STOCK.filter(s => modelKey(s['Model']) === modelKey(rp['Old Model']));
  const stockOpts = REPL_STOCK.map(s => '<option value="' + esc(s['Stock ID']) + '">' + esc(s['Stock ID'] + ' · ' + s['Model'] + ' · SN ' + (s['Serial No'] || '—')) +
    (modelKey(s['Model']) === modelKey(rp['Old Model']) ? ' ✓ same model' : '') + '</option>').join('');
  $('mdBody').innerHTML =
    '<div class="rpt-item">For <b>' + esc(rp['Customer'] || '') + '</b> · ' + esc(rp['Ticket ID']) + ' · old: ' + esc([rp['Old Model'], rp['Old Serial'] && 'SN ' + rp['Old Serial']].filter(Boolean).join(' · ')) + '</div>' +
    '<div class="fg full"><label>New battery from <b>*</b></label><div class="seg" id="rs_src">' +
      '<button type="button" data-v="New from Production" class="on" onclick="segPick(this);replSrc()">🏭 New from Production</button>' +
      '<button type="button" data-v="Refurbished Stock" onclick="segPick(this);replSrc()">♻️ Refurbished stock (' + REPL_STOCK.length + ')</button></div></div>' +
    '<div id="rs_new" class="form-grid">' +
      '<div class="fg"><label>Type</label><select id="rs_cat">' + optList(M().batteryType, rp['Old Category'] || '', '-- Select --') + '</select></div>' +
      fg('Model <b>*</b>', 'rs_model', 'text', rp['Old Model'] || '', ' maxlength="100" list="dl_models"') +
      fg('New serial no <b>*</b>', 'rs_serial', 'text', '', ' maxlength="60"') + '</div>' +
    '<div id="rs_stk" class="fg full" hidden><label>Pick from refurbished stock <b>*</b></label><select id="rs_stock"><option value="">-- Select --</option>' + stockOpts + '</select>' +
      (REPL_STOCK.length && !same.length ? '<div class="muted-sm">No stock of the same model — pick carefully</div>' : '') + '</div>' +
    '<div class="form-grid">' + fg('Dispatch date <b>*</b>', 'rs_date', 'date', todayStr()) +
      '<div class="fg"><label>Dispatched by <b>*</b></label><select id="rs_by">' + optList(M().dispatchedBy, '', '-- Select --') + '</select></div>' +
      fg('Transport', 'rs_tr', 'text', '', ' maxlength="150"') + fg('LR / docket no', 'rs_lr', 'text', '', ' maxlength="60"') +
      '<div class="fg full"><label>Tracking Detail</label><input id="rs_track" maxlength="300"></div>' +
      '<div class="fg full"><label>Delivery address (for challan)</label><input id="rs_addr" maxlength="300"></div>' +
      fg('Charges (₹)', 'rs_ch', 'number', '', ' min="0"') + fg('Remarks', 'rs_rem', 'text', '', ' maxlength="500"') + '</div>' +
    '<button class="btn btn-primary btn-block" data-id="' + esc(id) + '" onclick="replSend(this)">Dispatch new battery 🚚</button>';
}
function replSrc() { const s = segVal('rs_src'); $('rs_new').hidden = s !== 'New from Production'; $('rs_stk').hidden = s !== 'Refurbished Stock'; }
async function replSend(btn) {
  const d = { action: 'dispatchReplacement', replacementId: btn.dataset.id, source: segVal('rs_src'), stockId: $('rs_stock').value,
    category: $('rs_cat').value, model: $('rs_model').value.trim(), serial: $('rs_serial').value.trim(), dispatchDate: $('rs_date').value,
    dispatchedBy: $('rs_by').value, transport: $('rs_tr').value.trim(), lr: $('rs_lr').value.trim(), trackInfo: $('rs_track').value.trim(),
    address: $('rs_addr').value.trim(), charges: $('rs_ch').value, remarks: $('rs_rem').value.trim() };
  if (d.source === 'New from Production' && (!d.model || !d.serial)) return toast('⚠️ Enter model and new serial no');
  if (d.source === 'Refurbished Stock' && !d.stockId) return toast('⚠️ Pick the stock battery');
  if (!d.dispatchedBy) return toast('⚠️ Select Dispatched By');
  const m = modelOf(d.model); if (m) d.model = m.code;
  const r = await run(d, btn); if (!r) return;
  const stk = REPL_STOCK.find(s => s['Stock ID'] === d.stockId) || {};
  const chl = Object.assign({}, REPL_CUR, { 'Dispatch ID': r.dispatchId, 'New Model': d.model || stk['Model'], 'New Serial': d.serial || stk['Serial No'],
    'Dispatch Date': d.dispatchDate, 'Dispatched By': d.dispatchedBy, 'Transport': d.transport, 'LR No': d.lr, 'Tracking Detail': d.trackInfo, 'Address': d.address });
  toast('✅ Replacement dispatched — ' + r.dispatchId); afterChange();
  replChallan(chl);
  if (CURRENT === 'dispatch') openDispatch();
  if ($('drawer').classList.contains('open')) drawerReload();
}

// ---------- Dispatch screen: replacements to send + exchanged batteries ----------
async function replLoadDispatch() {
  const box = $('rsList'), ex = $('exList');
  if (!box) return;
  try {
    const [a, it] = await Promise.all([api({ action: 'listRecords', type: 'replacements' }), api({ action: 'getItems' })]);
    const L = a && a.ok ? a.rows.filter(x => x['Status'] === 'Requested' || x['Status'] === 'Pending Approval') : [];
    $('rsCount').textContent = L.filter(x => x['Status'] === 'Requested').length;
    box.innerHTML = L.length ? L.map(x => '<div class="rs-row">' + idChip(x['Replacement ID']) +
      '<span class="as-main"><b>' + esc(x['Customer'] || x['Ticket ID']) + '</b><small>' + esc([x['Ticket ID'], x['Old Model'], x['Type'], x['Warranty']].filter(Boolean).join(' · ')) + '</small></span>' +
      (x['Status'] === 'Pending Approval' ? '<span class="pill pill-amber">Needs approval</span>'
        : '<button class="btn btn-primary btn-sm" data-id="' + esc(x['Replacement ID']) + '" onclick="replSendOpen(this.dataset.id)">Send 🚚</button>') + '</div>').join('')
      : '<div class="empty sm">No replacements to send ✅</div>';
    const E = it && it.ok ? (it.items || []).filter(i => i['Replacement ID'] && !itemDone(i['Item Status'])) : [];
    $('exCount').textContent = E.length;
    ex.innerHTML = E.length ? E.map(i => '<div class="rs-row">' + '<span class="im-id">' + esc(i['Item ID']) + '</span>' +
      '<span class="as-main"><b>' + esc(i['Customer'] || '') + '</b><small>' + esc([i['Model'], i['Serial No'] && 'SN ' + i['Serial No'], i['Item Status'], i['Repair Result'] || 'no report yet'].filter(Boolean).join(' · ')) + '</small></span>' +
      (can('repair') ? '<button class="btn btn-ghost btn-sm" data-id="' + esc(i['Item ID']) + '" onclick="stockOpen(this.dataset.id)">📦 Move to stock</button>' : '') + '</div>').join('')
      : '<div class="empty sm">No exchanged batteries waiting</div>';
  } catch (e) { box.innerHTML = '<div class="empty sm">Could not load ❌</div>'; }
}

// ---------- record page: Replacement ----------
function renderReplacement() {
  const x = (CUR.replacements || []).find(r => r['Replacement ID'] === REC.id); if (!x) return notFound();
  const st = x['Status'], tone = { 'Pending Approval': 'amber', 'Requested': 'blue', 'Dispatched': 'violet', 'Closed': 'green', 'Cancelled': 'gray' }[st] || 'blue';
  let h = recHead('replacement', x['Replacement ID'], '<span class="pill pill-' + tone + '">' + esc(st) + '</span>',
    [['Ticket', tkLk()], ['Customer', custLk()], ['Old battery', x['Against Item ID'] ? lk('item', x['Against Item ID'], REC.tid) : tv('not received yet')],
     ['Dispatch', x['Dispatch ID'] ? lk('dispatch', x['Dispatch ID'], REC.tid) : tv('')]], esc(x['Type'] + ' · ' + (x['Warranty'] || '')));
  const b = [];
  if (st === 'Pending Approval' && can('admin')) b.push('<button class="btn btn-green btn-sm" data-id="' + esc(x['Replacement ID']) + '" onclick="replDecide(this,\'approve\')">✅ Approve</button>',
    '<button class="btn btn-ghost btn-sm btn-danger" data-id="' + esc(x['Replacement ID']) + '" onclick="replDecide(this,\'reject\')">Reject</button>');
  if (st === 'Requested' && can('dispatch')) b.push('<button class="btn btn-primary btn-sm" data-id="' + esc(x['Replacement ID']) + '" onclick="replSendOpen(this.dataset.id)">🚚 Send new battery</button>');
  if ((st === 'Requested' || st === 'Pending Approval') && can('service')) b.push('<button class="btn btn-ghost btn-sm btn-danger" data-id="' + esc(x['Replacement ID']) + '" onclick="replCancel(this)">Cancel</button>');
  if (x['Dispatch ID']) b.push('<button class="btn btn-ghost btn-sm" onclick="replChallan(Object.assign({}, CUR.replacements.find(r => r[\'Replacement ID\'] === REC.id), { City: CUR.ticket[\'City\'], State: CUR.ticket[\'State\'] }))">🧾 Challan</button>');
  if (b.length) h += '<div class="rp-actions">' + b.join('') + '</div>';
  h += sec('🔁 Request', kvh([['Reason', tv(x['Reason'])], ['Old battery', tv([x['Old Category'], x['Old Model'], x['Old Serial'] && 'SN ' + x['Old Serial']].filter(Boolean).join(' · '))],
    ['Chargeable', tv(x['Chargeable'] === 'Yes' ? 'Yes' + (x['Charge Amount'] !== '' ? ' · ' + rupee(x['Charge Amount']) : '') : 'No')],
    ['Requested', tv(x['Requested At'] + ' · ' + x['Requested By'])], ['Approved', tv(x['Approved At'] ? x['Approved At'] + ' · ' + x['Approved By'] : '')]]));
  h += sec('📦 New battery', kvh([['From', tv(x['Source'])], ['Stock', x['Stock ID'] ? esc(x['Stock ID']) : tv('')], ['Model', tv([x['New Category'], x['New Model']].filter(Boolean).join(' · '))],
    ['Serial no', tv(x['New Serial'])], ['Dispatched', tv(x['Dispatch Date'] ? niceDate(x['Dispatch Date']) + ' · ' + x['Dispatched By'] : '')], ['Transport', tv([x['Transport'], x['LR No'] && 'LR ' + x['LR No']].filter(Boolean).join(' · '))]]));
  h += sec('♻️ Old battery', kvh([['Received', tv(x['Old Received At'])], ['Went to', tv(x['Old Outcome'])], ['Closed', tv(x['Closed At'])], ['Remarks', tv(x['Remarks'])]]));
  h += sec('🕘 History', histList(recHistory(x['Replacement ID'])));
  $('drBody').innerHTML = h;
}

/* ---------- v24 BMS change · part claims (existing Service app se) ---------- */
const isBmsCause = c => /bms/i.test(String(c || ''));
function rptBmsHtml(b) {
  b = b || {};
  const bmsParts = (M().sparePart || []).map(partOf).filter(p => /bms/i.test(p.name));
  const sel = (id, list, v) => '<select id="' + id + '">' + optList(list || [], v || '', '-- Select --') + '</select>';
  const clean = v => esc(String(v || '').replace(/^'/, ''));
  return '<div class="fg full" id="rp_bmsBox" hidden><label>🔋 BMS change</label><div class="note">' +
    '<div class="rpt-res" id="rp_bmsYN">' + [['yes', 'Nayi BMS lagayi'], ['no', 'BMS nahi badli']].map(([v, t]) =>
      '<button type="button" data-v="' + v + '" class="' + ((b['New Serial'] ? 'yes' : '') === v ? 'on' : '') + '" onclick="rptBmsYN(this)">' + t + '</button>').join('') + '</div>' +
    '<div id="rp_bmsForm" class="form-grid" hidden>' +
      '<div class="fg"><label>Nayi BMS (model) <b>*</b></label><input id="rp_bmsPart" list="dl_bms" maxlength="100" value="' + esc(b['Part'] || '') + '" onchange="rptBmsPart()"></div>' +
      '<div class="fg"><label>Rate ₹</label><input id="rp_bmsRate" type="number" min="0" step="1" value="' + esc(b['Rate'] === undefined ? '' : b['Rate']) + '" oninput="rptTotal()"></div>' +
      '<div class="fg"><label>Nayi BMS serial <b>*</b></label><input id="rp_bmsNew" maxlength="60" value="' + clean(b['New Serial']) + '"></div>' +
      '<div class="fg"><label>Purani BMS serial <b>*</b></label><input id="rp_bmsOld" maxlength="60" value="' + clean(b['Old Serial']) + '"></div>' +
      '<div class="fg"><label>Purani BMS me kya kharabi</label>' + sel('rp_bmsFault', M().oldPartFault, b['Old Part Fault']) + '</div>' +
      '<div class="fg"><label>Purani BMS ka kya hoga <b>*</b></label>' + sel('rp_bmsAct', M().oldPartAction, b['Old Part Action']) + '</div>' +
    '</div><datalist id="dl_bms">' + bmsParts.map(p => '<option value="' + esc(p.name) + '">').join('') + '</datalist></div></div>';
}
function rptBmsOn() {
  const res = document.querySelector('#rp_res button.on'), v = res ? res.dataset.v : '';
  return v !== 'No fault found' && Array.from(document.querySelectorAll('#rp_rc input:checked')).some(i => isBmsCause(i.value));
}
function rptBms() {
  const box = $('rp_bmsBox'); if (!box) return;
  box.hidden = !rptBmsOn();
  const yn = document.querySelector('#rp_bmsYN button.on');
  $('rp_bmsForm').hidden = box.hidden || !yn || yn.dataset.v !== 'yes';
  rptTotal();
}
function rptBmsYN(btn) { document.querySelectorAll('#rp_bmsYN button').forEach(b => b.classList.toggle('on', b === btn)); rptBms(); }
function rptBmsPart() {
  const inp = $('rp_bmsPart'), m = (M().sparePart || []).map(partOf).find(p => p.name.toLowerCase() === inp.value.trim().toLowerCase());
  if (m && m.rate !== '' && !$('rp_bmsRate').value) $('rp_bmsRate').value = m.rate;
  rptTotal();
}
function rptBmsLine() {   // the BMS line to save, or null
  if (!$('rp_bmsForm') || $('rp_bmsForm').hidden) return null;
  return { part: $('rp_bmsPart').value.trim(), qty: 1, rate: $('rp_bmsRate').value, bms: true, newSerial: $('rp_bmsNew').value.trim(),
    oldSerial: $('rp_bmsOld').value.trim(), oldFault: $('rp_bmsFault').value, oldAction: $('rp_bmsAct').value };
}

function rptRows() {
  return Array.from(document.querySelectorAll('#rp_parts .rpt-row')).map(r => ({
    part: r.querySelector('.rp-part').value.trim(), qty: r.querySelector('.rp-qty').value, rate: r.querySelector('.rp-rate').value, el: r }));
}
function rptTotal() {
  let t = 0;
  rptRows().forEach(p => { const a = (Number(p.qty) || 0) * (Number(p.rate) || 0); t += a; p.el.querySelector('.rp-amt').textContent = rupee(Math.round(a)) || '₹0'; });
  const bl = rptBmsLine(); if (bl) t += Number(bl.rate) || 0;   // v24
  t += Number($('rp_labour').value) || 0;
  $('rp_total').textContent = rupee(Math.round(t)) || '₹0';
}
async function rptSave(btn) {
  const res = document.querySelector('#rp_res button.on');
  if (!res) return toast('⚠️ Select the result');
  const result = res.dataset.v;
  const rootCause = Array.from(document.querySelectorAll('#rp_rc input:checked')).map(i => i.value);
  const notes = $('rp_notes').value.trim();
  if (result !== 'No fault found' && !rootCause.length) return toast('⚠️ Select the root cause');
  if ((result === 'Replace' || result === 'Not repairable') && !notes) return toast('⚠️ Write the reason in Details');
  const parts = result === 'No fault found' ? [] : rptRows().filter(p => p.part).map(p => ({ part: p.part, qty: p.qty, rate: p.rate }));
  if (parts.some(p => !(Number(p.qty) > 0))) return toast('⚠️ Enter the quantity of every part');
  // v24 — BMS change box
  if (rptBmsOn()) {
    const yn = document.querySelector('#rp_bmsYN button.on');
    if (!yn) return toast('⚠️ BMS change: batao nayi BMS lagayi ya nahi');
    const bl = rptBmsLine();
    if (bl) {
      if (!/bms/i.test(bl.part)) return toast('⚠️ Nayi BMS ka model chuno');
      if (!bl.newSerial || !bl.oldSerial) return toast('⚠️ Nayi aur purani BMS dono ka serial likho');
      if (!bl.oldAction) return toast('⚠️ Purani BMS ka kya hoga, chuno');
      if (parts.some(p => /bms/i.test(p.part))) return toast('⚠️ BMS sirf "BMS change" box me — Parts list se BMS ki line hatao');
      parts.push(bl);
    }
  }
  const r = await run({ action: 'saveRepairReport', itemId: RPT.itemId, result, rootCause: rootCause.join(','), notes, labour: $('rp_labour').value, parts: JSON.stringify(parts) }, btn);
  if (!r) return;
  modalClose();
  toast('✅ Report saved' + (r.repairCost !== '' && r.repairCost != null ? ' · repair cost ' + rupee(r.repairCost) : '') + (r.replacementId ? ' · replacement ' + r.replacementId + ' created' : ''));
  if (r.warnings && r.warnings.length) setTimeout(() => toast('⚠️ ' + r.warnings.join(' · ')), 2500);   // v24 — repeat BMS
  afterChange(); cacheDel('board_items');
  const bi = (typeof boardItems !== 'undefined' ? boardItems : []).find(x => x.itemId === RPT.itemId);
  if (bi) { bi.result = result; bi.cost = r.repairCost; bi.replacementId = bi.replacementId || r.replacementId || ''; if (CURRENT === 'board') boardRender(); }
  if ($('drawer').classList.contains('open')) drawerReload();
}

// ---------- v24 — BMS change on the item page + vendor claim ----------
const CLAIM_STATUS = ['Pending', 'Sent to vendor', 'Approved', 'Rejected'];
function bmsChangeHtml(parts) {
  const clean = v => esc(String(v || '').replace(/^'/, ''));
  return (parts || []).filter(p => p['New Serial']).map(p => {
    const claim = /vendor claim/i.test(p['Old Part Action'] || ''), st = p['Claim Status'] || (claim ? 'Pending' : '');
    const rows = [['Nayi BMS', esc(p['Part']) + ' · SN <b>' + clean(p['New Serial']) + '</b>'],
      ['Purani BMS', 'SN <b>' + clean(p['Old Serial']) + '</b>' + (p['Old Part Fault'] ? ' · ' + esc(p['Old Part Fault']) : '')],
      ['Purani ka kya hua', tv(p['Old Part Action'])]];
    if (claim) rows.push(['Vendor claim', pill(st) + (p['Claim At'] ? ' <span class="muted-sm">' + esc(p['Claim At'] + ' · ' + (p['Claim By'] || '')) + '</span>' : '') +
      (p['Claim Remarks'] ? '<div class="muted-sm">' + esc(p['Claim Remarks']) + '</div>' : '')]);
    const btn = claim && st !== 'Approved' && st !== 'Rejected' && can('repair')
      ? '<button class="btn btn-ghost btn-sm" data-id="' + esc(p['Part Use ID']) + '" onclick="claimOpen(this.dataset.id)">📤 Update vendor claim</button>' : '';
    return sec('🔋 BMS change', kvh(rows) + btn);
  }).join('');
}
function claimOpen(id) {
  modalOpen('📤 Vendor claim — ' + id,
    '<div class="fg full"><label>Status <b>*</b></label><select id="cl_st">' + optList(CLAIM_STATUS, '', '-- Select --') + '</select></div>' +
    '<div class="fg full"><label>Remarks</label><input id="cl_rem" maxlength="300" placeholder="e.g. courier no, vendor reply"></div>' +
    '<button class="btn btn-primary btn-block" data-id="' + esc(id) + '" onclick="claimSave(this)">Save ✓</button>');
}
async function claimSave(btn) {
  const st = $('cl_st').value;
  if (!st) return toast('⚠️ Select the status');
  const r = await run({ action: 'updatePartClaim', partUseId: btn.dataset.id, status: st, remarks: $('cl_rem').value.trim() }, btn);
  if (!r) return;
  modalClose(); toast('✅ Claim updated'); afterChange();
  if ($('drawer').classList.contains('open')) drawerReload();
}
