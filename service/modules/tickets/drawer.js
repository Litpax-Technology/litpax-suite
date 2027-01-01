/* SERVICE — Ticket drawer (edit, call log, pickup, received, slips) · core.js ke globals use karta hai · index.html me isi order me load */

/* ============================================================
   TICKET DRAWER (Phase 2 actions live here)
   ============================================================ */
let CUR = null; // {ticket, calls, items}

function drawerClose() { $('drawer').classList.remove('open'); $('drawerOv').classList.remove('show'); }

function kv(rows) {
  return rows.map(r => '<div class="kv"><span>' + esc(r[0]) + '</span><span>' + esc(r[1] || '—') + '</span></div>').join('');
}
function sec(title, inner) { return '<div class="dsec"><div class="dsec-title">' + title + '</div>' + inner + '</div>'; }

function stepper(t) {
  const s = t['Status'], solved = t['Outcome'] === 'Solved on Call';
  const steps = solved
    ? [['New', 'New'], ['In Follow-up', 'Service Call'], ['Closed', 'Solved ✅']]
    : [['New', 'New'], ['In Follow-up', 'Service Call'], ['In Transit', 'In Transit'], ['Received', 'Received'], ['In Repair', 'Repair'], ['Closed', 'Closed']];
  const order = { 'New': 0, 'In Follow-up': 1, 'In Transit': 2, 'Received': 3, 'In Repair': 4, 'Partial Dispatch': 4, 'Closed': 9 };
  let cur = order[s] != null ? order[s] : 0;
  if (solved) cur = 9;
  return '<div class="stepper">' + steps.map(([k, l], i) => {
    const idx = solved ? i : (order[k] != null ? order[k] : i);
    const cls = idx < cur || (k === 'Closed' && s === 'Closed') ? 'done' : (idx === cur ? 'now' : '');
    return '<div class="step ' + cls + '"><span class="dot"></span><span class="lbl">' + l + '</span></div>';
  }).join('') + '</div>';
}


/* ---- Edit / Cancel / Reopen ---- */
function editOpen() {
  const t = CUR.ticket;
  modalOpen('✏️ Edit ticket — ' + t['Ticket ID'],
    '<div class="form-grid">' +
      '<div class="fg full"><label>Customer Company Name <b>*</b></label><input id="e_company" maxlength="150" value="' + esc(t['Company Name']) + '"></div>' +
      fg('Contact Person <b>*</b>', 'e_person', 'text', t['Contact Person'], ' maxlength="100"') +
      fg('Phone <b>*</b>', 'e_phone', 'text', t['Phone'], ' maxlength="10" inputmode="numeric"') +
      '<div class="fg full"><label>Dealer</label><select id="e_brand">' + optList(dealerList(), dealerOf(t), '-- No dealer --') + '</select></div>' +
      fg('City', 'e_city', 'text', t['City'], ' maxlength="80"') +
      '<div class="fg"><label>State</label><select id="e_state">' + optList(CONFIG.STATES || [], t['State'] || '', '-- Select state --') + '</select></div>' +
      '<div class="fg full"><label>Complaint</label><select id="e_complaint">' + optList(M().complaint, t['Complaint'] || '', '-- Select complaint --') + '</select></div>' +
      '<div class="fg"><label>Customer Type</label><select id="e_ctype">' + optList(M().customerType, t['Customer Type'] || '', '-- Select --') + '</select></div>' +
      '<div class="fg"><label>Source</label><select id="e_source">' + optList(M().source, t['Source'] || '', '-- Select --') + '</select></div>' +
      fg('Vehicle Model', 'e_vehicle', 'text', t['Vehicle Model'], ' maxlength="80"') +
      fg('Invoice No', 'e_invoice', 'text', t['Invoice No'], ' maxlength="60"') +
      fg('Purchase Date', 'e_pdate', 'date', String(t['Purchase Date'] || '').substring(0, 10), ' max="' + todayStr() + '"') + '<div class="fg"></div>' +
      fg('Batteries expected', 'e_expB', 'number', t['Exp Battery Qty'], ' min="0" max="50"') +
      fg('Chargers expected', 'e_expC', 'number', t['Exp Charger Qty'], ' min="0" max="50"') +
    '</div><div class="muted-sm" style="margin:-4px 0 14px">Company, contact, phone, dealer, city, state and customer type are saved on the customer' +
      (t['Customer ID'] ? ' <b>' + esc(t['Customer ID']) + '</b>' : '') + ' — every ticket of this customer shows the change. ' +
      'Typing the phone of another customer moves this ticket to that customer. Every change is saved in the ticket history.</div>' +
    '<button class="btn btn-primary btn-block" onclick="editSave(this)">Save changes ✓</button>');
}
async function editSave(btn) {
  const v = id => $(id).value.trim();
  const d = { action: 'editTicket', ticketId: CUR.ticket['Ticket ID'], company: v('e_company'), person: v('e_person'), phone: v('e_phone'),
    brand: v('e_brand'), city: v('e_city'), state: v('e_state'), complaint: v('e_complaint'),
    customerType: v('e_ctype'), source: v('e_source'), vehicle: v('e_vehicle'), invoice: v('e_invoice'), purchaseDate: v('e_pdate'),
    expB: v('e_expB'), expC: v('e_expC') };
  if (d.purchaseDate && d.purchaseDate > todayStr()) return toast('⚠️ Purchase date cannot be in the future');
  if (!d.company || !d.person) return toast('⚠️ Company and contact person are required');
  if (!/^\d{10}$/.test(d.phone)) return toast('⚠️ Phone must be 10 digits');
  const r = await run(d, btn); if (!r) return;
  modalClose(); toast(r.changed ? '✅ ' + r.changed + ' change(s) saved' : 'ℹ️ Nothing changed'); afterChange(); drawerReload();
}
function cancelOpen() {
  modalOpen('🚫 Cancel ticket — ' + CUR.ticket['Ticket ID'],
    '<div class="note note-red">Use this for duplicate or wrong tickets. The ticket stays in records as <b>Cancelled</b> and admin can reopen it.</div>' +
    '<div class="fg full" style="margin-bottom:14px"><label>Reason <b>*</b></label><textarea id="x_reason" maxlength="300" placeholder="e.g. Duplicate of LTX-R-0042 / customer called by mistake"></textarea></div>' +
    '<button class="btn btn-danger-solid btn-block" onclick="cancelSave(this)">Cancel this ticket</button>');
  setTimeout(() => $('x_reason').focus(), 50);
}
async function cancelSave(btn) {
  const reason = $('x_reason').value.trim();
  if (!reason) return toast('⚠️ Enter the reason');
  const r = await run({ action: 'cancelTicket', ticketId: CUR.ticket['Ticket ID'], reason }, btn); if (!r) return;
  modalClose(); toast('🚫 Ticket cancelled'); afterChange(); drawerReload();
}
async function ticketReopen(btn) {
  if (!confirm('Reopen this cancelled ticket?')) return;
  const r = await run({ action: 'reopenTicket', ticketId: CUR.ticket['Ticket ID'] }, btn); if (!r) return;
  toast('↩️ Reopened — status: ' + r.status); afterChange(); drawerReload();
}

/* ---- Call log ---- */
function callFormHtml(t) {
  const ages = CONFIG.PURCHASE_AGE.map(a => '<option' + (a === t['Purchase Age'] ? ' selected' : '') + '>' + esc(a) + '</option>').join('');
  return '<div id="callForm" class="call-form" style="display:none"><div class="form-grid">' +
    '<div class="fg"><label>Attended By <b>*</b></label><select id="c_by">' + optList(M().attendedBy, t['Attended By'] || '', '-- Select name --') + '</select></div>' +
    '<div class="fg"><label>Battery Purchase Age</label><select id="c_age"><option value="">-- Select --</option>' + ages + '</select></div>' +
    '<div class="fg full"><label>Troubleshooting done</label><div id="c_checks" class="chk-list">' +
      ((M().checks || []).length ? M().checks.map(x => '<label class="set-chk"><input type="checkbox" value="' + esc(x) + '"> ' + esc(x) + '</label>').join('') : '<span class="muted-sm">No checklist — admin can add it in Masters → Troubleshooting</span>') + '</div></div>' +
    '<div class="fg full"><label>Call notes <b>*</b></label><textarea id="c_notes" maxlength="1000" placeholder="Problem, what the customer said, what you advised..."></textarea></div>' +
    '<div class="fg"><label>Next Follow-up</label><input type="date" id="c_next"></div>' +
    '</div><button class="btn btn-primary btn-block" onclick="callSave(this)">Save Call ✓</button></div>';
}
function callFormToggle() { const f = $('callForm'); if (f) { f.style.display = f.style.display === 'none' ? 'block' : 'none'; if (f.style.display === 'block') $('c_notes').focus(); } }

async function callSave(btn) {
  const d = {
    action: 'addCall', ticketId: CUR.ticket['Ticket ID'], attendedBy: $('c_by').value.trim(),
    purchaseAge: $('c_age').value, notes: $('c_notes').value.trim(), nextFollowUp: $('c_next').value,
    checks: Array.from(document.querySelectorAll('#c_checks input:checked')).map(i => i.value).join(',')
  };
  if (!d.attendedBy) return toast('⚠️ Select Attended By');
  if (!d.notes) return toast('⚠️ Please add call notes');
  const r = await run(d, btn); if (!r) return;
  toast('✅ Call log saved' + (r.callId ? ' — ' + r.callId : '') + ((r.callbacksDone || []).length ? ' · call-back ' + r.callbacksDone.join(', ') + ' closed' : '')); DR_TAB = 'calls'; afterChange(); drawerReload();
}

function ticketSolve() {
  modalOpen('✅ Solved on Call — ' + CUR.ticket['Ticket ID'],
    '<div class="fg full" style="margin-bottom:8px"><label>What solved the problem? <b>*</b></label><select id="s_fix">' + optList(M().callFix, '', '-- Select --') + '</select></div>' +
    '<div class="muted-sm" style="margin:0 0 14px">The ticket will be closed. Save a call log first if you want to note details.</div>' +
    '<button class="btn btn-green btn-block" onclick="solveSave(this)">Close ticket — Solved on Call</button>');
}
async function solveSave(btn) {
  const fix = $('s_fix').value;
  if (!fix) return toast('⚠️ Select what solved the problem');
  const r = await run({ action: 'solveTicket', ticketId: CUR.ticket['Ticket ID'], fix }, btn); if (!r) return;
  modalClose(); toast('✅ Ticket closed — Solved on Call'); afterChange(); drawerReload();
}

/* ---- Modal ---- */
function modalOpen(title, body) { $('mdTitle').textContent = title; $('mdBody').innerHTML = body; $('modalOv').classList.add('show'); }
function modalClose() { $('modalOv').classList.remove('show'); }
function fg(label, id, type, val, extra) {
  return '<div class="fg"><label>' + label + '</label><input id="' + id + '" type="' + type + '" value="' + esc(val == null ? '' : val) + '"' + (extra || '') + '></div>';
}

/* ---- Pickup ---- */
function pickupOpen() {
  const t0 = CUR.ticket, op = openPickup(), first = !(CUR.items || []).length && !(CUR.pickups || []).length;
  // edit the open pickup, or a new one (first pickup pre-fills the quantities from the ticket)
  const t = op || (first ? { 'Pickup By': t0['Pickup By'], 'No. of Boxes': t0['No. of Boxes'], 'Pickup Date': t0['Pickup Date'], 'Pickup Place': t0['Pickup Place'],
    'Transport Name': t0['Transport Name'], 'LR No': t0['LR No'], 'Builty URL': t0['Builty URL'], 'Exp Battery Qty': t0['Exp Battery Qty'], 'Exp Charger Qty': t0['Exp Charger Qty'] } : {});
  const cur = safeUrl(t['Builty URL']);
  modalOpen(op ? '🚚 Edit Pickup — ' + op['Pickup ID'] : (first ? '🚚 Arrange Pickup' : '🚚 Another Pickup — next lot of items'),
    '<div class="fg"><label>Pickup arranged by <b>*</b></label><div class="seg" id="p_bySeg">' +
      ['Company', 'Customer'].map(v => '<button type="button" data-v="' + v + '" class="' + (t['Pickup By'] === v ? 'on' : '') + '" onclick="segPick(this)">' +
        (v === 'Company' ? '🏢 Company' : '👤 Customer (self)') + '</button>').join('') + '</div></div>' +
    '<div class="form-grid">' +
      fg('🔋 Batteries coming', 'p_expB', 'number', t['Exp Battery Qty'], ' min="0" max="50" placeholder="0"') +
      fg('⚡ Chargers coming', 'p_expC', 'number', t['Exp Charger Qty'], ' min="0" max="50" placeholder="0"') +
      fg('No. of Boxes', 'p_boxes', 'number', t['No. of Boxes'], ' min="0" max="999"') +
      fg('Pickup Date <b>*</b>', 'p_date', 'date', t['Pickup Date'] || todayStr(),
         ' min="' + String(t0['Created At'] || '').substring(0, 10) + '"') +
      fg('Place', 'p_place', 'text', t['Pickup Place'], ' maxlength="150"') +
      fg('Transport Name', 'p_transport', 'text', t['Transport Name'], ' maxlength="100"') +
      fg('LR No', 'p_lr', 'text', t['LR No'], ' maxlength="60"') +
      fg('💰 Pickup Cost (₹)', 'p_cost', 'number', t['Pickup Cost'], ' min="0" max="1000000" step="1" placeholder="0"') +
      '<div class="fg full"><label>Tracking Detail</label><input id="p_track" maxlength="300" value="' + esc(t['Tracking Detail'] || '') + '" placeholder="Tracking no. / link / driver contact"></div>' +
      '<div class="fg full"><label>Builty (photo or PDF, max ' + CONFIG.BUILTY_MAX_MB + ' MB)</label>' +
        '<label class="file-drop" for="p_file"><span id="p_fileName">📎 ' + (cur ? 'Replace builty' : 'Choose file') + '</span>' +
        '<input type="file" id="p_file" accept="image/jpeg,image/png,image/webp,application/pdf" onchange="pickupFilePick(this)"></label>' +
        (cur ? '<a class="call-link" href="' + esc(cur) + '" target="_blank" rel="noopener">View current builty ↗</a>' : '') +
      '</div>' +
    '</div><button class="btn btn-primary btn-block" onclick="pickupSave(this)">' + (op ? 'Save pickup ✓' : 'Save pickup — items on the way ✓') + '</button>');
}
function pickupFilePick(inp) {
  const f = inp.files && inp.files[0];
  $('p_fileName').textContent = f ? '📎 ' + f.name + ' (' + (f.size / 1048576).toFixed(1) + ' MB)' : '📎 Choose file';
}
async function pickupSave(btn) {
  const id = CUR.ticket['Ticket ID'];
  const d = {
    action: 'arrangePickup', ticketId: id, pickupBy: segVal('p_bySeg'),
    boxes: $('p_boxes').value, pickupDate: $('p_date').value, place: $('p_place').value.trim(),
    expB: $('p_expB').value, expC: $('p_expC').value,
    transport: $('p_transport').value.trim(), lr: $('p_lr').value.trim(), trackInfo: $('p_track').value.trim(),
    cost: $('p_cost').value.trim()
  };
  if (!d.pickupBy) return toast('⚠️ Select Company or Customer');
  if (d.cost !== '' && !(+d.cost >= 0)) return toast('⚠️ Pickup cost must be a number (₹)');
  const _tc = String(CUR.ticket['Created At'] || '').substring(0, 10);
  if (_tc && d.pickupDate && d.pickupDate < _tc) return toast('⚠️ Pickup date cannot be before the ticket date (' + _tc + ')');
  if (!d.pickupDate) return toast('⚠️ Enter pickup date');
  const file = $('p_file').files[0];
  if (file) {
    if (file.size > CONFIG.BUILTY_MAX_MB * 1048576) return toast('⚠️ Builty file is too large (max ' + CONFIG.BUILTY_MAX_MB + ' MB)');
    if (!/^(image\/(jpeg|png|webp)|application\/pdf)$/.test(file.type)) return toast('⚠️ Builty must be a JPG, PNG, WEBP or PDF');
  }
  const r = await run(d, btn); if (!r) return;
  if (file) {
    let data = '';
    try { data = await fileToB64(file); } catch (e) { toast('⚠️ Pickup saved, but the builty file could not be read'); }
    if (data) {
      const u = await run({ action: 'uploadBuilty', ticketId: id, mimeType: file.type, data }, btn, true, '⏳ Uploading builty...');
      if (!u) { toast('⚠️ Pickup saved, but builty upload failed — use Edit Pickup to retry'); afterChange(); drawerReload(); return; }
    }
  }
  modalClose(); toast('✅ Pickup saved' + (r.pickupId ? ' — ' + r.pickupId : '') + (file ? ' with builty' : '')); DR_TAB = 'pickups'; afterChange(); drawerReload();
}

/* ---- Received (one row per unit: type + model) ---- */
// which pickup these items came with + what it said was coming
let RECV = { pid: '', eb: 0, ec: 0, from: '', start: 1 };
async function receiveOpen(pickupId) {
  await Promise.all([ensureMasters(), ensureModels()]);
  const t = CUR.ticket, items = CUR.items || [];
  const pk = pickupId ? (CUR.pickups || []).find(p => p['Pickup ID'] === pickupId) : openPickup();
  let eb = pk ? +pk['Exp Battery Qty'] || 0 : 0, ec = pk ? +pk['Exp Charger Qty'] || 0 : 0, from = pk && (eb || ec) ? 'pickup ' + pk['Pickup ID'] : '';
  if (!eb && !ec && !items.length) { eb = +t['Exp Battery Qty'] || 0; ec = +t['Exp Charger Qty'] || 0; from = (eb || ec) ? 'ticket' : ''; }
  const start = items.reduce((m, i) => Math.max(m, parseInt(String(i['Item ID']).split('-').pop(), 10) || 0), 0) + 1;
  RECV = { pid: pk ? pk['Pickup ID'] : '', eb, ec, from, start };
  modalOpen('📥 Mark Received' + (pk ? ' — ' + pk['Pickup ID'] : ''),
    '<div class="form-grid">' +
      fg('Received Date <b>*</b>', 'r_date', 'date', todayStr(),
         ' min="' + String(t['Created At'] || '').substring(0, 10) + '" max="' + todayStr() + '"') +
      '<div class="fg"><label>Expected' + (from ? ' (from ' + esc(from) + ')' : '') + '</label><div class="r-exp">' + ((eb || ec) ? esc(itemsText(eb, ec)) : 'Not given') + '</div></div>' +
      fg('Battery Qty', 'r_bq', 'number', eb, ' min="0" max="50" oninput="recvUnits()"') +
      fg('Charger Qty', 'r_cq', 'number', ec, ' min="0" max="50" oninput="recvUnits()"') +
    '</div>' +
    (!pk ? arrivalHtml() : '') +
    '<div id="r_units"></div>' +
    '<div class="fg full" style="margin-bottom:12px"><label>Received along with the items</label><div id="r_acc" class="chk-list">' +
      ((M().accessory || []).length ? M().accessory.map(x => '<label class="set-chk"><input type="checkbox" value="' + esc(x) + '"> ' + esc(x) + '</label>').join('') : '<span class="muted-sm">Admin can add these in Masters → Accessory</span>') + '</div></div>' +
    '<div class="fg full" style="margin-bottom:12px"><label>Remarks</label><textarea id="r_rem" maxlength="500"></textarea></div>' +
    '<div id="r_prev" class="note">Enter quantities — a detail row opens for every unit</div>' +
    '<button class="btn btn-teal btn-block" onclick="recvSave(this)">Mark Received ✓</button>');
  if (eb || ec) recvUnits();
}

const qtyVal = id => Math.max(0, Math.min(50, parseInt($(id).value, 10) || 0));

function recvUnits() {
  // keep what was already typed when quantities change
  const keep = k => Array.from(document.querySelectorAll('.u-row[data-u="' + k + '"]'))
    .map(r => ({ c: r.querySelector('.u-type').value, m: r.querySelector('.u-model').value, s: r.querySelector('.u-serial').value, w: r.querySelector('.u-war').value,
      cond: r.querySelector('.u-cond').value, v: r.querySelector('.u-volt').value, mfg: r.querySelector('.u-mfg').value, b: r.querySelector('.u-batch').value,
      src: r.dataset.src || '', br: (r.querySelector('.u-brand') || {}).value || '' }));
  const kb = keep('B'), kc = keep('C');
  const bq = qtyVal('r_bq'), cq = qtyVal('r_cq');

  const block = (k, label, n, list, prev, ico) => {
    if (!n) return '';
    let s = '<div class="u-block"><div class="u-head"><span>' + ico + ' ' + (label === 'Battery' ? 'Batteries' : label + 's') + ' (' + n + ')</span>' +
      (n > 1 ? '<button type="button" class="link-btn" onclick="recvCopy(\'' + k + '\')">Copy #1 to all (not serial / voltage)</button>' : '') + '</div>' +
      '<div class="u-cols"><span></span><div><span>Type / Condition *</span><span>Model * / Voltage (V)</span><span>Serial No / Mfg month</span><span>Warranty / Batch No</span></div></div>';
    for (let i = 0; i < n; i++) {
      const p = prev[i] || {};
      s += '<div class="u-row u-card" data-u="' + k + '" data-src="' + esc(p.src || '') + '"><span class="u-no">#' + (i + 1) + '</span><div class="u-fields">' +
        '<select class="u-type">' + optList(list, p.c || '', '-- ' + label + ' type --') + '</select>' +
        (k === 'B'
          ? '<input class="u-model" maxlength="100" list="dl_models" placeholder="' + (p.src === 'Other' ? 'Other company model *' : 'Model * — search') + '" value="' + esc(p.m || '') + '" onchange="unitModel(this)">'
          : '<input class="u-model" maxlength="100" placeholder="' + label + ' model *" value="' + esc(p.m || '') + '">') +
        '<input class="u-serial" maxlength="60" placeholder="Serial No" value="' + esc(p.s || '') + '">' +
        '<select class="u-war">' + optList(CONFIG.WARRANTY || [], p.w || '', 'Warranty?') + '</select>' +
        '<select class="u-cond">' + optList(M().condition, p.cond || '', 'Condition *') + '</select>' +
        '<input class="u-volt" type="number" min="0" step="0.1" inputmode="decimal" placeholder="Voltage (V)" value="' + esc(p.v || '') + '">' +
        '<input class="u-mfg" type="month" title="Manufacturing month" value="' + esc(p.mfg || '') + '">' +
        '<input class="u-batch" maxlength="60" placeholder="Batch No" value="' + esc(p.b || '') + '">' +
        (k === 'B' ? '<input class="u-brand" maxlength="60" placeholder="Brand of the other company *" value="' + esc(p.br || '') + '"' + (p.src === 'Other' ? '' : ' hidden') + '>' : '') +
        '</div></div>';
    }
    return s + '</div>';
  };
  $('r_units').innerHTML =
    block('B', 'Battery', bq, M().batteryType, kb, '🔋') +
    block('C', 'Charger', cq, M().chargerType, kc, '⚡');

  const n = bq + cq, id = CUR.ticket['Ticket ID'], eb = RECV.eb, ec = RECV.ec;
  const miss = (eb || ec) && (eb !== bq || ec !== cq);
  $('r_prev').className = 'note' + (miss ? ' note-red' : '');
  $('r_prev').innerHTML = (n
    ? '📦 New Repair Job with <b>' + n + '</b> items: ' + esc(id) + '-' + pad2(RECV.start) + (n > 1 ? ' … ' + esc(id) + '-' + pad2(RECV.start + n - 1) : '')
    : 'Enter quantities — a detail row opens for every unit') +
    (miss ? '<br>⚠️ Expected ' + esc(itemsText(eb, ec)) + ' (' + esc(RECV.from) + ') — the shortfall will be recorded.' : '');
}

function recvCopy(k) {
  const rows = document.querySelectorAll('.u-row[data-u="' + k + '"]');
  if (!rows.length) return;
  ['.u-type', '.u-model', '.u-war', '.u-cond', '.u-mfg', '.u-batch'].forEach(sel => {
    const v = rows[0].querySelector(sel).value;
    rows.forEach(r => { r.querySelector(sel).value = v; });
  });
  const b0 = rows[0].querySelector('.u-brand');
  rows.forEach(r => {
    r.dataset.src = rows[0].dataset.src || '';
    const b = r.querySelector('.u-brand');
    if (b0 && b) { b.value = b0.value; b.hidden = b0.hidden; }
  });
}

async function recvSave(btn) {
  const id = CUR.ticket['Ticket ID'];
  const items = [];
  for (const [k, type] of [['B', 'Battery'], ['C', 'Charger']]) {
    const rows = document.querySelectorAll('.u-row[data-u="' + k + '"]');
    for (let i = 0; i < rows.length; i++) {
      const c = rows[i].querySelector('.u-type').value;
      let m = rows[i].querySelector('.u-model').value.trim();
      // Other company battery: model box khaali ho to brand wala text hi model maano
      if (k === 'B' && rows[i].dataset.src === 'Other' && !m) m = ((rows[i].querySelector('.u-brand') || {}).value || '').trim();
      const sn = rows[i].querySelector('.u-serial').value.trim(), w = rows[i].querySelector('.u-war').value;
      const cond = rows[i].querySelector('.u-cond').value, volt = rows[i].querySelector('.u-volt').value.trim();
      const mfg = rows[i].querySelector('.u-mfg').value, batch = rows[i].querySelector('.u-batch').value.trim();
      if (!c || !m) return toast('⚠️ ' + type + ' #' + (i + 1) + ': select type and enter model');
      if (!cond) return toast('⚠️ ' + type + ' #' + (i + 1) + ': select the condition it arrived in');
      let src = '', brand = '';
      if (k === 'B') {
        src = rows[i].dataset.src === 'Other' ? 'Other' : 'Litpax';
        brand = src === 'Other' ? rows[i].querySelector('.u-brand').value.trim() : '';
        if (src === 'Litpax' && (MODELS || []).length && !modelOf(m)) return toast('⚠️ Battery #' + (i + 1) + ': pick the model from the list, or choose "' + OTHER_MODEL + '"');
        if (src === 'Other' && !brand) return toast('⚠️ Battery #' + (i + 1) + ': enter the brand of the other company');
      }
      if (volt !== '' && !(Number(volt) >= 0)) return toast('⚠️ ' + type + ' #' + (i + 1) + ': voltage must be a number');
      items.push({ type, category: c, model: m, serial: sn, warranty: w, condition: cond, voltage: volt, mfg, batch, source: src, brand });
    }
  }
  if (!items.length) return toast('⚠️ Enter battery or charger quantity');
  if (!$('r_date').value) return toast('⚠️ Enter received date');
  const _created = String(CUR.ticket['Created At'] || '').substring(0, 10);
  if (_created && $('r_date').value < _created) return toast('⚠️ Received date cannot be before the ticket date (' + _created + ')');
  if ($('r_date').value > todayStr()) return toast('⚠️ Received date cannot be in the future');
  let arr = {};
  if ($('r_arrSeg')) {
    const a = segVal('r_arrSeg');
    if (!a) return toast('⚠️ Select how the items reached us');
    arr = { arrivedBy: a, arrTransport: a === 'By hand' ? '' : $('r_arrTr').value.trim(),
            arrLr: a === 'By hand' ? '' : $('r_arrLr').value.trim(), arrBoxes: $('r_arrBoxes').value };
    if (a !== 'By hand' && !arr.arrTransport) return toast('⚠️ Enter the transport / courier name');
  }
  if (!confirm(items.length + ' items will be received and sent to Repair. Continue?')) return;

  const accessories = Array.from(document.querySelectorAll('#r_acc input:checked')).map(i => i.value);
  const r = await run(Object.assign({ action: 'markReceived', ticketId: id, pickupId: RECV.pid, receivedDate: $('r_date').value, items, accessories, remarks: $('r_rem').value.trim() }, arr), btn, true);
  if (!r) return;
  afterChange();
  const rep = r.repeats || [];
  toast(rep.length ? '🔁 ' + rep.length + ' repeat batter' + (rep.length > 1 ? 'ies' : 'y') + ' found: ' + rep.map(x => x.serial + ' (×' + x.count + ')').join(', ')
                   : r.qtyNote ? '⚠️ Received — ' + r.qtyNote : '✅ ' + (r.receiptId ? r.receiptId + ' · ' : '') + r.items + ' items moved to Repair');
  DR_TAB = 'jobs';
  try {
    const t = await api({ action: 'getTicket', ticketId: id });
    if (t && t.ok) { CUR = t; renderRecord(); recvSlip(r.receiptId); return; }
  } catch (e) {}
  modalClose(); drawerReload();
}

/* ---- Correct a received item (service) — type, model, serial, condition ... ---- */
function itemEditOpen(itemId) {
  const it = (CUR.items || []).find(x => x['Item ID'] === itemId);
  if (!it) return;
  const isC = it['Item Type'] === 'Charger';
  ensureModels();
  modalOpen('✏️ ' + itemId + ' — correct details',
    '<div class="form-grid">' +
      '<div class="fg"><label>Item <b>*</b></label><select id="ie_type" onchange="itemEditType()"><option' + (!isC ? ' selected' : '') + '>Battery</option><option' + (isC ? ' selected' : '') + '>Charger</option></select></div>' +
      '<div class="fg"><label>Type <b>*</b></label><select id="ie_cat">' + optList(isC ? M().chargerType : M().batteryType, it['Category'] || '', '-- Select --') + '</select></div>' +
      fg('Model <b>*</b>', 'ie_model', 'text', it['Model'], ' maxlength="100" list="dl_models"') +
      fg('Serial No', 'ie_serial', 'text', it['Serial No'], ' maxlength="60"') +
      '<div class="fg"><label>Warranty</label><select id="ie_war">' + optList(CONFIG.WARRANTY || [], it['Warranty'] || '', '-- Select --') + '</select></div>' +
      '<div class="fg"><label>Condition at receipt</label><select id="ie_cond">' + optList(M().condition, it['Condition'] || '', '-- Select --') + '</select></div>' +
      fg('Voltage (V)', 'ie_volt', 'number', it['Voltage'], ' min="0" step="0.1"') +
      fg('Mfg month', 'ie_mfg', 'month', it['Mfg Month'], '') +
      fg('Batch No', 'ie_batch', 'text', it['Batch No'], ' maxlength="60"') +
      fg('Brand <span class="opt">(other company only)</span>', 'ie_brand', 'text', it['Brand'], ' maxlength="60"') +
    '</div><div class="muted-sm" style="margin:-4px 0 14px">Every change is saved in the ticket history.</div>' +
    '<button class="btn btn-primary btn-block" data-id="' + esc(itemId) + '" onclick="itemEditSave(this)">Save ✓</button>');
}
function itemEditType() {
  const list = $('ie_type').value === 'Charger' ? M().chargerType : M().batteryType;
  $('ie_cat').innerHTML = optList(list, '', '-- Select --');
}
async function itemEditSave(btn) {
  const v = id => $(id).value.trim();
  const d = { action: 'editItem', itemId: btn.dataset.id, type: v('ie_type'), category: v('ie_cat'), model: v('ie_model'), serial: v('ie_serial'),
    warranty: v('ie_war'), condition: v('ie_cond'), voltage: v('ie_volt'), mfg: v('ie_mfg'), batch: v('ie_batch') };
  if (!d.category || !d.model) return toast('⚠️ Select the type and enter the model');
  if (d.model === OTHER_MODEL) return toast('⚠️ Type the model of the other company battery');
  if (d.type === 'Battery') {
    const lit = modelOf(d.model);
    d.source = lit || !(MODELS || []).length ? 'Litpax' : 'Other';
    if (lit) d.model = lit.code;
    d.brand = d.source === 'Other' ? v('ie_brand') : '';
    if (d.source === 'Other' && !d.brand) return toast('⚠️ "' + d.model + '" is not a Litpax model — enter the brand of the other company');
  } else { d.source = ''; d.brand = ''; }
  const r = await run(d, btn); if (!r) return;
  modalClose(); toast(r.changed ? '✅ ' + r.changed + ' change(s) saved' : 'ℹ️ Nothing changed');
  ['board_items', 'tracker'].forEach(cacheDel); drawerReload();
}

/* ---- Slips (receiving + dispatch) ---- */
function slipHead(title, date) {
  const logo = (document.querySelector('.card-logo') || {}).src || '';
  return '<div class="slip-head"><div>' +
    (logo ? '<img class="slip-logo-img" src="' + logo + '" alt="Litpax">' : '<div class="slip-logo">LITPAX</div>') +
    '<div class="slip-sub">Battery / Charger Service Center</div></div>' +
    '<div class="slip-right"><b>' + esc(title) + '</b><br>' + esc(date || '') + '</div></div>';
}

function recvSlip(rid) {
  if (!CUR) return;
  const t0 = CUR.ticket, rcs = receiptsOf();
  const rc = (rid && rcs.find(x => x['Receipt ID'] === rid)) || rcs[rcs.length - 1] || {};
  const pk = (CUR.pickups || []).find(p => p['Pickup ID'] === rc['Pickup ID']) || {};
  const items = rc['Receipt ID'] ? itemsOfReceipt(rc) : (CUR.items || []);
  // the slip reads the repair job + its pickup, falling back to the ticket view
  const t = Object.assign({}, t0, rc['Receipt ID'] ? { 'Received Date': rc['Received Date'], 'Received By': rc['Received By'], 'Accessories': rc['Accessories'],
    'Qty Note': rc['Qty Note'], 'Receive Remarks': rc['Remarks'] } : {}, pk['Pickup ID'] ? { 'Pickup By': pk['Pickup By'], 'Transport Name': pk['Transport Name'],
    'LR No': pk['LR No'], 'No. of Boxes': pk['No. of Boxes'] } : {});
const nb = items.filter(i => i['Item Type'] === 'Battery').length, nc = items.length - nb;
  const link = trackLink(t);
  const track = link ? '<div class="slip-track">' + qrImg(link, 110) +
    '<div><b>Track your service online</b><br>Scan the QR code, or open<br><span class="slip-url">' + esc(CONFIG.TRACK_URL) +
    '</span><br>and enter Ticket ID <b>' + esc(t['Ticket ID']) + '</b> + last 4 digits of your phone.</div></div>' : '';
  const wa = waBtn(t['Ticket ID'], 'received', waUrl(t['Phone'], waFill((CONFIG.WA_TEMPLATES || {}).received,
    { name: t['Contact Person'], id: t['Ticket ID'], items: itemsText(nb, nc), link })), 'Send "Items Received" on WhatsApp', '');
  const html =
    '<div class="slip" id="slip">' + slipHead('Receiving Slip', t['Received Date']) +
      '<div class="slip-sec">Ticket: <b>' + esc(t['Ticket ID']) + '</b>' + (rc['Receipt ID'] ? ' · Repair Job: <b>' + esc(rc['Receipt ID']) + '</b>' : '') +
        (pk['Pickup ID'] ? ' · Pickup: <b>' + esc(pk['Pickup ID']) + '</b>' : '') + '</div>' +
      kv([
        ['Company', t['Company Name']], ['Contact', [t['Contact Person'], t['Phone']].filter(Boolean).join(' · ')],
        ['Dealer', dealerOf(t)], ['Received By', t['Received By']],
        ['Pickup By', t['Pickup By']], ['Transport', t['Transport Name']], ['LR No', t['LR No']],
        ['No. of Boxes', t['No. of Boxes']], ['Received with items', t['Accessories']], ['Quantity check', t['Qty Note']], ['Remarks', t['Receive Remarks']]
      ]) +
      '<table class="slip-table"><tr><th>#</th><th>Item ID</th><th>Item</th><th>Model</th><th>Serial No</th><th>Warranty</th><th>Condition</th><th>Volt</th></tr>' +
      items.map((it, i) => '<tr><td>' + (i + 1) + '</td><td>' + esc(it['Item ID']) + '</td><td>' + esc(it['Item Type'] + (it['Category'] ? ' · ' + it['Category'] : '')) +
        '</td><td>' + esc(it['Model'] || '—') + '</td><td>' + esc(it['Serial No'] || '—') +
        ((parseInt(it['Repeat Count'], 10) || 0) ? ' 🔁' : '') + '</td><td>' + esc(it['Warranty'] || '—') + '</td><td>' + esc(it['Condition'] || '—') +
        '</td><td>' + esc(it['Voltage'] === '' || it['Voltage'] == null ? '—' : it['Voltage']) + '</td></tr>').join('') +
      '</table>' +
      '<div class="slip-total">Total: ' + nb + ' batter' + (nb === 1 ? 'y' : 'ies') + ', ' + nc + ' charger' + (nc === 1 ? '' : 's') + '</div>' +
 track +
      '<div class="slip-sign"><div>Received by (Litpax)</div><div>Customer / Transporter</div></div>' +
    '</div><button class="btn btn-primary btn-block" onclick="slipPrint()">🖨️ Print Slip</button>' +
    '<div class="wa-after">' + wa + '</div>';
  modalOpen('📥 Receiving Slip — ' + t['Ticket ID'], html);
}

/* ---------- Arrival (kaise aaya) (existing Service app se) ---------- */
function arrivalHtml() {
  return '<div class="fg full" style="margin-bottom:12px"><label>How did the items reach us? <b>*</b></label>' +
    '<div class="seg" id="r_arrSeg">' +
      '<button type="button" data-v="By hand" onclick="segPick(this);arrToggle()">🚶 By hand</button>' +
      '<button type="button" data-v="Transport" onclick="segPick(this);arrToggle()">🚚 Transport</button>' +
      '<button type="button" data-v="Courier" onclick="segPick(this);arrToggle()">📦 Courier</button>' +
    '</div></div>' +
    '<div id="r_arrBox" class="form-grid" style="display:none">' +
      fg('Transport / Courier name <b>*</b>', 'r_arrTr', 'text', '', ' maxlength="100"') +
      fg('LR / Docket No', 'r_arrLr', 'text', '', ' maxlength="60"') +
      fg('No. of Boxes', 'r_arrBoxes', 'number', '', ' min="0" max="999"') +
    '</div>';
}
function arrToggle() {
  const v = segVal('r_arrSeg');
  $('r_arrBox').style.display = v && v !== 'By hand' ? '' : 'none';
}
