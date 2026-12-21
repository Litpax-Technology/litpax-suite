/* SERVICE — Dispatch · core.js ke globals use karta hai · index.html me isi order me load */

/* ============================================================
   PHASE 3 — DISPATCH
   ============================================================ */
let dispItems = [];
let dispSel = {};

function openDispatch() {
  $('d_date').value = todayStr();
  $('d_by').innerHTML = optList(M().dispatchedBy, $('d_by').value, '-- Select name --');
  ensureMasters().then(() => { $('d_by').innerHTML = optList(M().dispatchedBy, $('d_by').value, '-- Select name --'); });
  dispLoad(true);
  replLoadDispatch();
}

async function dispLoad() {
  $('dList').innerHTML = '<div class="skeleton sk-card"></div>';
  try {
    const r = await api({ action: 'getItems' });
    if (!r || !r.ok) { toast('❌ ' + ((r && r.msg) || 'Could not load')); return; }
    dispItems = (r.items || []).map(mapItem).filter(it => it.status === lastOf(it) && !it.replacementId);   // exchanged batteries go to stock, not to the customer
    dispSel = {}; dispRender();
  } catch (e) { if (e !== 'auth') $('dList').innerHTML = '<div class="empty">Could not load data ❌</div>'; }
}

function dispRender() {
  const q = $('dSearch').value.toLowerCase().trim();
  const rows = dispItems.filter(it => !q || (it.itemId + ' ' + it.ticketId + ' ' + it.customer + ' ' + it.category + ' ' + it.model + ' ' + it.serial).toLowerCase().indexOf(q) !== -1);
  $('dList').innerHTML = rows.length ? rows.map(it =>
    '<label class="ms-opt"><input type="checkbox" data-id="' + esc(it.itemId) + '"' + (dispSel[it.itemId] ? ' checked' : '') + ' onchange="dispToggle(this)">' +
    '<span class="ms-main"><b>' + esc(it.itemId) + '</b> · ' + esc(it.customer) + ' ' + repeatTag(it.repeat) + '<br><small>' + itemDesc(it) + (it.serial ? ' · SN ' + esc(it.serial) : '') + '</small>' +
    '<button type="button" class="bc-fault' + (it.fault ? '' : ' empty') + '" data-id="' + esc(it.itemId) + '" onclick="event.preventDefault();itemInfoOpen(this.dataset.id)">' +
      (it.fault ? '🔎 ' + esc(it.fault) + (it.cost !== '' ? ' · ' + rupee(it.cost) : '') : '⚠️ No fault code — add') + '</button></span></label>'
  ).join('') : '<div class="empty">' + (dispItems.length ? 'No matches 🔍' : 'No items ready for dispatch ✅') + '</div>';
  $('dSelCount').textContent = Object.keys(dispSel).filter(k => dispSel[k]).length;
}

function dispToggle(el) {
  const id = el.dataset.id;
  if (el.checked) {
    // one dispatch = one ticket (single address / transport)
    const tid = (dispItems.find(x => x.itemId === id) || {}).ticketId;
    const other = Object.keys(dispSel).filter(k => dispSel[k]).map(k => (dispItems.find(x => x.itemId === k) || {}).ticketId).find(x => x !== tid);
    if (other) { el.checked = false; return toast('⚠️ One dispatch can only include items from one ticket — dispatch ' + other + ' first'); }
  }
  dispSel[id] = el.checked;
  $('dSelCount').textContent = Object.keys(dispSel).filter(k => dispSel[k]).length;
}

async function dispSubmit() {
  const ids = Object.keys(dispSel).filter(k => dispSel[k]);
  if (!ids.length) return toast('⚠️ Select at least one item');
  const d = {
    action: 'dispatch', itemIds: JSON.stringify(ids), dispatchDate: $('d_date').value, dispatchedBy: $('d_by').value.trim(),
    transport: $('d_transport').value.trim(), lr: $('d_lr').value.trim(), trackInfo: $('d_track').value.trim(), charges: $('d_cost').value.trim(), actualProblem: $('d_problem').value.trim(),
    address: $('d_address').value.trim(), remarks: $('d_remarks').value.trim()
  };
  if (!d.dispatchDate) return toast('⚠️ Enter dispatch date');
  if (!d.dispatchedBy) return toast('⚠️ Select Dispatched By');
  if (d.charges !== '' && !(Number(d.charges) >= 0)) return toast('⚠️ Dispatch charges must be a number');
  const noFault = dispItems.filter(it => dispSel[it.itemId] && !it.fault).length;
  if (!confirm((noFault ? '⚠️ ' + noFault + ' item(s) have no fault code — the fault report will miss them.\n\n' : '') + ids.length + ' item(s) will be dispatched. Continue?')) return;
  const r = await run(d, $('dSubmit')); if (!r) return;

const sel = dispItems.filter(it => dispSel[it.itemId]);
  let tk = null;
  try { const g = await api({ action: 'getTicket', ticketId: (r.tickets || [])[0] }); if (g && g.ok) tk = g.ticket; } catch (e) {}
  dispSlip(sel, d, r, tk);
  ['d_transport', 'd_lr', 'd_track', 'd_cost', 'd_problem', 'd_address', 'd_remarks'].forEach(id => { $(id).value = ''; });
  cacheDel('board_items'); cacheDel('tickets'); cacheDel('tracker');
  dispLoad();
}

function dispSlip(sel, d, r, tk) {
  let wa = '';
  if (tk) {
    const nb = sel.filter(i => i.itemType === 'Battery').length;
    wa = waBtn(tk['Ticket ID'], 'dispatched', waUrl(tk['Phone'], waFill((CONFIG.WA_TEMPLATES || {}).dispatched, {
      name: tk['Contact Person'], id: tk['Ticket ID'], items: itemsText(nb, sel.length - nb),
      date: niceDate(d.dispatchDate), transport: d.transport, link: trackLink(tk)
    })), 'Send "Dispatched" on WhatsApp', '');
  }
  const html =
    '<div class="slip" id="slip">' +
      slipHead('Delivery Challan', niceDate(d.dispatchDate)) +
      '<div class="slip-sec">' + ((r.dispatchIds || [])[0] ? 'Challan No: <b>' + esc(r.dispatchIds[0]) + '</b> · ' : '') +
        'Ticket: <b>' + esc((r.tickets || []).join(', ')) + '</b> · ' + esc(sel[0] ? sel[0].customer : '') + '</div>' +
      kv([['Dispatched By', d.dispatchedBy], ['Transport', d.transport], ['LR / Docket', d.lr], ['Tracking', d.trackInfo], ['Address', d.address], ['Charges', rupee(d.charges)], ['Problem Found', d.actualProblem]]) +
      '<table class="slip-table"><tr><th>#</th><th>Item ID</th><th>Item</th><th>Type</th><th>Model</th><th>Serial No</th><th>Fault</th></tr>' +
      sel.map((it, i) => '<tr><td>' + (i + 1) + '</td><td>' + esc(it.itemId) + '</td><td>' + esc(it.itemType) + '</td><td>' + esc(it.category || '—') + '</td><td>' + esc(it.model || '—') +
        '</td><td>' + esc(it.serial || '—') + '</td><td>' + esc(it.fault || '—') + '</td></tr>').join('') +
      '</table>' +
'<div class="slip-sign"><div>Dispatched by (Litpax)</div><div>Received by (Customer / Transporter)</div></div>' +
    '</div><button class="btn btn-primary btn-block" onclick="slipPrint()">🖨️ Print Slip</button>' +
    (wa ? '<div class="wa-after">' + wa + '</div>' : '');
  modalOpen(r.reprint ? '🧾 Delivery Challan — ' + ((r.dispatchIds || [])[0] || '') : '✅ ' + r.dispatched + ' item(s) dispatched', html);
}

function slipPrint() {
  const w = window.open('', '_blank'); if (!w) return toast('⚠️ Popup blocked — allow popups to print');
  const css = Array.from(document.styleSheets).map(s => { try { return Array.from(s.cssRules).map(r => r.cssText).join(''); } catch (e) { return ''; } }).join('');
  w.document.write('<!DOCTYPE html><html><head><meta charset="UTF-8"><title>Dispatch Slip</title><style>' + css + 'body{background:#fff;padding:24px}</style></head><body>' + $('slip').outerHTML + '</body></html>');
  w.document.close(); w.focus(); setTimeout(() => w.print(), 300);
}

/* ---------- Delivery challan · dispatch transport edit (existing Service app se) ---------- */
function dispChallan() {
  const d = (CUR.dispatches || []).find(x => x['Dispatch ID'] === REC.id); if (!d) return;
  const t = CUR.ticket || {};
  let L = (CUR.items || []).filter(i => i['Dispatch ID'] === d['Dispatch ID']);
  if (!L.length) L = String(d['Item IDs'] || '').split(/\s*,\s*/).filter(Boolean)
    .map(id => (CUR.items || []).find(i => i['Item ID'] === id) || { 'Item ID': id });   // very old dispatch: match by Item IDs
  const sel = L.map(i => ({ itemId: i['Item ID'], itemType: i['Item Type'] || '', category: i['Category'] || '', model: i['Model'] || '',
    serial: i['Serial No'] || '', fault: i['Fault Code'] || '', customer: t['Company Name'] || '' }));
  dispSlip(sel,
    { dispatchDate: String(d['Dispatch Date'] || '').substring(0, 10), dispatchedBy: d['Dispatched By'], transport: d['Transport'], lr: d['LR No'],
      trackInfo: d['Tracking Detail'], address: d['Address'], charges: d['Charges'], actualProblem: d['Problem Found'] },
    { tickets: [d['Ticket ID']], dispatchIds: [d['Dispatch ID']], dispatched: sel.length, reprint: true },
    t['Ticket ID'] ? t : null);
}

function dispEditOpen() {
  const d = (CUR.dispatches || []).find(x => x['Dispatch ID'] === REC.id); if (!d) return;
  modalOpen('✏️ Edit transport — ' + d['Dispatch ID'],
    '<div class="form-grid">' +
      fg('Transport Name', 'de_tr', 'text', d['Transport'], ' maxlength="150"') +
      fg('LR / Docket No', 'de_lr', 'text', d['LR No'], ' maxlength="60"') +
      '<div class="fg full"><label>Tracking Detail</label><input id="de_track" maxlength="300" value="' + esc(d['Tracking Detail'] || '') + '"></div>' +
    '</div><button class="btn btn-primary btn-block" data-id="' + esc(d['Dispatch ID']) + '" onclick="dispEditSave(this)">Save ✓</button>');
}
async function dispEditSave(btn) {
  const r = await run({ action: 'editDispatchTransport', dispatchId: btn.dataset.id,
    transport: $('de_tr').value.trim(), lr: $('de_lr').value.trim(), trackInfo: $('de_track').value.trim() }, btn);
  if (!r) return;
  modalClose(); toast('✅ Transport updated'); cacheDel('tickets'); drawerReload();
}

/* ---------- Advance Replacement: Delivery Challan ---------- */
function replChallan(x) {
  modalOpen('🧾 Delivery Challan — ' + (x['Dispatch ID'] || x['Replacement ID']),
    '<div class="slip" id="slip">' + slipHead('Delivery Challan', niceDate(x['Dispatch Date'])) +
      '<div class="slip-sec">Challan No: <b>' + esc(x['Dispatch ID'] || x['Replacement ID']) + '</b> · Ticket: <b>' + esc(x['Ticket ID']) + '</b> · ' + esc(x['Customer'] || '') + '</div>' +
      kv([['Type', 'Advance Replacement'], ['Delivery address', x['Address'] || [x['City'], x['State']].filter(Boolean).join(', ')],
          ['Dispatched By', x['Dispatched By']], ['Transport', x['Transport']], ['LR / Docket', x['LR No']], ['Tracking', x['Tracking Detail']]]) +
      '<table class="slip-table"><tr><th>#</th><th>Item</th><th>Model</th><th>Serial No</th><th>Qty</th></tr>' +
        '<tr><td>1</td><td>Battery (replacement)</td><td>' + esc(x['New Model'] || '—') + '</td><td>' + esc(x['New Serial'] || '—') + '</td><td>1</td></tr></table>' +
      '<div class="slip-sec">Old battery to be returned: ' + esc([x['Old Model'], x['Old Serial'] && 'SN ' + x['Old Serial']].filter(Boolean).join(' · ') || '—') + '</div>' +
      '<div class="slip-sign"><div>Dispatched by (Litpax)</div><div>Received by (Customer / Transporter)</div></div></div>' +
    '<button class="btn btn-primary btn-block" onclick="slipPrint()">🖨️ Print Challan</button>');
}
