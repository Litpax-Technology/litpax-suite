/* SERVICE — Repair board · core.js ke globals use karta hai · index.html me isi order me load */

/* ============================================================
   PHASE 3 — REPAIR BOARD
   ============================================================ */
let boardItems = [];
let boardSel = {};
const STAGES = CONFIG.STAGES;
// a charger has only Check → Repair (then Dispatch or Replace); a battery has the 5 repair stages
if (!CONFIG.CHARGER_STAGES) CONFIG.CHARGER_STAGES = ['Check & Diagnose', 'Repair'];
const isChg = t => /charg/i.test(String(t || ''));
const stagesFor = it => isChg(it && (it.itemType || it.type || it['Item Type'])) ? CONFIG.CHARGER_STAGES : STAGES;
const lastOf = it => { const l = stagesFor(it); return l[l.length - 1]; };

function mapItem(it) {
  return {
    itemId: it['Item ID'], ticketId: it['Ticket ID'], itemType: it['Item Type'], model: it['Model'],
    status: it['Item Status'], planDate: String(it['Plan Date'] || '').substring(0, 10), planned: it['Planned'] === 'Yes',
    stageAt: it['Stage Updated At'], customer: it['Customer'] || '', category: it['Category'] || '',
    serial: it['Serial No'] || '', warranty: it['Warranty'] || '', repeat: parseInt(it['Repeat Count'], 10) || 0,
    fault: it['Fault Code'] || '', cost: it['Repair Cost'] === '' || it['Repair Cost'] == null ? '' : it['Repair Cost'],
    result: it['Repair Result'] || '', replacementId: it['Replacement ID'] || '',
    assignedTo: it['Assigned To'] || '', assignedId: String(it['Assigned ID'] || '').toUpperCase()   // v13
  };
}
// "🔋 Battery · 2 Wheeler · LFP-48V"
const itemDesc = it => typeIco(it.itemType) + ' ' + esc([it.itemType, it.category, it.model].filter(Boolean).join(' · '));
const typeIco = t => String(t).toLowerCase().indexOf('charg') !== -1 ? '⚡' : '🔋';

// upar ke search box se filter (ID ka hissa, customer, serial, model)
let BRD_Q = '';
const brdHit = it => !BRD_Q || (it.itemId + ' ' + it.ticketId + ' ' + it.customer + ' ' + it.serial + ' ' + it.model + ' ' + it.category).toLowerCase().indexOf(BRD_Q) !== -1;
function openBoard() { BRD_Q = (($('gSearch') || {}).value || '').trim().toLowerCase(); if (!$('boardDateFilter').value) $('boardDateFilter').value = todayStr(); boardLoad(true); if (!STF.loaded) staffLoad().then(boardRender); }

async function boardLoad(force) {
  const c = cacheGet('board_items');
  if (c && !force) { boardItems = c.val || []; boardRender(); if (c.fresh) return; }
  else if (!boardItems.length) { $('boardPending').innerHTML = '<div class="skeleton sk-card"></div>'; $('boardActive').innerHTML = ''; }
  try {
    const r = await api({ action: 'getItems' });
    if (!r || !r.ok) { toast('❌ ' + ((r && r.msg) || 'Could not load items')); return; }
    boardItems = (r.items || []).map(mapItem); cacheSet('board_items', boardItems); boardRender();
  } catch (e) { if (e !== 'auth') $('boardPending').innerHTML = '<div class="empty">Could not load data ❌</div>'; }
}

function boardRender() {
  const live = it => !itemDone(it.status) && brdHit(it);
  const pending = boardItems.filter(it => live(it) && !it.planned);
  const df = $('boardDateFilter').value;
  const techs = staffOf('repair'), mineOn = BRD_MINE && !!me();                    // v13
  const active = boardItems.filter(it => live(it) && it.planned && (!df || it.planDate === df) && (!mineOn || itMine(it)));
  $('pendCount').textContent = pending.length; $('repairCount').textContent = active.length;

  // pending list
  if (!pending.length) $('boardPending').innerHTML = '<div class="empty">' + (BRD_Q ? 'No matches 🔍' : 'No pending items ✅') + '</div>';
  else {
    const n = Object.keys(boardSel).filter(k => boardSel[k]).length;
    $('boardPending').innerHTML =
      '<div class="ms-list">' + pending.map(it =>
        '<label class="ms-opt"><input type="checkbox" data-id="' + esc(it.itemId) + '"' + (boardSel[it.itemId] ? ' checked' : '') + ' onchange="boardToggle(this)">' +
        '<span><b>' + esc(it.itemId) + '</b> · ' + esc(it.customer) + ' ' + repeatTag(it.repeat) + whoTag(it.assignedTo) + '<br><small>' + itemDesc(it) + (it.serial ? ' · SN ' + esc(it.serial) : '') + '</small></span></label>'
      ).join('') + '</div>' +
      '<div class="board-pick"><input type="date" id="boardPlanDate" value="' + todayStr() + '">' +
      (techs.length ? '<select id="boardAssignTo" title="Technician">' + staffOptions('repair', '', 'Technician (optional)') + '</select>' : '') +
      '<button class="btn btn-primary" onclick="boardAddSelected(this)">➕ Plan (<span id="selN">' + n + '</span>)</button></div>';
  }

  // planned cards
  const card = it => {
    const SL = stagesFor(it), chg = isChg(it.itemType);
    const idx = SL.indexOf(it.status), inPlan = idx === -1, last = SL.length - 1;
    const pct = inPlan ? 0 : Math.round((idx + 1) / SL.length * 100);
    const opts = SL.map(s => '<option value="' + esc(s) + '"' + (s === it.status ? ' selected' : '') + '>' + esc(s) + '</option>').join('');
    return '<div class="board-card' + (idx === last ? ' ready' : '') + '">' +
      '<div class="bc-top"><span class="bc-id">' + esc(it.itemId) + '</span>' +
        '<button class="bc-remove" title="Move back to Pending" data-id="' + esc(it.itemId) + '" onclick="boardRemovePlan(this.dataset.id)">✕</button></div>' +
      '<div class="bc-cust">' + esc(it.customer || '—') + '</div>' +
      '<div class="bc-meta">' + itemDesc(it) + ' · 📅 ' + esc(it.planDate) + '</div>' +
      (techs.length ? '<label class="bc-tech">🧑‍🔧 <select data-id="' + esc(it.itemId) + '" onchange="boardAssign(this.dataset.id, this.value, this)">' +
        staffOptions('repair', it.assignedId, 'Assign technician') + '</select></label>' : whoTag(it.assignedTo)) +
      '<div class="bc-info">' + (it.serial ? '<span>SN ' + esc(it.serial) + '</span>' : '') + repeatTag(it.repeat) +
        (it.warranty ? '<span>' + esc(it.warranty) + '</span>' : '') + '</div>' +
      '<button type="button" class="bc-fault' + (it.fault ? '' : ' empty') + '" data-id="' + esc(it.itemId) + '" onclick="itemInfoOpen(this.dataset.id)">' +
        (it.fault ? '🔎 ' + esc(it.fault) + (it.cost !== '' ? ' · ' + rupee(it.cost) : '') : '＋ Add fault code &amp; cost') + '</button>' +
      '<button type="button" class="bc-fault bc-report' + (it.result ? '' : ' empty') + '" data-id="' + esc(it.itemId) + '" data-t="' + esc(it.ticketId) + '" onclick="reportOpen(this.dataset.id, this.dataset.t)">' +
        (it.result ? '🧾 ' + esc(it.result) + (it.cost !== '' && it.cost != null ? ' · ' + rupee(it.cost) : '') : (chg ? '🧾 Repair report (optional)' : '🧾 Repair report — needed before ' + esc(SL[last]))) + '</button>' +
      (it.replacementId ? '<div class="bc-info"><span class="tag tag-violet">🔁 Exchange · ' + esc(it.replacementId) + '</span></div>' : '') +
      '<div class="bc-prog"><div style="width:' + pct + '%"></div></div>' +
      '<div class="bc-lbl">' + (inPlan ? 'In Planning — pick a stage' : 'Stage ' + (idx + 1) + '/' + SL.length + (idx === last ? ' · Ready ✅' : '')) + '</div>' +
      '<select data-id="' + esc(it.itemId) + '" onchange="boardSetStage(this.dataset.id, this.value)">' +
        (inPlan ? '<option value="" selected disabled>-- Select stage --</option>' : '') + opts + '</select>' +
      (it.stageAt ? '<div class="bc-at">Updated: ' + esc(it.stageAt) + '</div>' : '') +
    '</div>';
  };
  const mineBar = me() && role() === 'repair' || techs.length ? '<div class="brd-mine vt-toggle">' +
    '<button type="button" class="' + (mineOn ? 'on' : '') + '" onclick="brdSetMine(true)"' + (me() ? '' : ' disabled title="Pick your name to see your own work"') + '>👤 Mine</button>' +
    '<button type="button" class="' + (mineOn ? '' : 'on') + '" onclick="brdSetMine(false)">All</button></div>' : '';
  $('boardActive').innerHTML = mineBar + (active.length ? active.map(card).join('') : '<div class="empty">' + (mineOn ? 'Nothing assigned to you' + (df ? ' for this date' : '') + ' 👍' : df ? 'No items planned for this date 📅' : 'No planned items') + '</div>');

  const prev = df ? boardItems.filter(it => live(it) && it.planned && it.planDate && it.planDate < df && (!mineOn || itMine(it)))
                      .sort((a, b) => a.planDate < b.planDate ? -1 : 1) : [];
  $('prevCount').textContent = prev.length;
  $('boardPrev').innerHTML = prev.length ? prev.map(card).join('') : '<div class="empty">No previous pending ✅</div>';
}

/* ---- item details: fault code, repair cost, serial, warranty ---- */
function itemInfoOpen(itemId) {
  const it = boardItems.find(x => x.itemId === itemId) || dispItems.find(x => x.itemId === itemId);
  if (!it) return;
  modalOpen('🔎 ' + it.itemId + ' — fault & cost',
    '<div class="muted-sm" style="margin:0 0 14px">' + itemDesc(it) + ' · ' + esc(it.customer) + '</div>' +
    '<div class="form-grid">' +
      '<div class="fg full"><label>Fault Code</label><select id="i_fault">' + optList(M().faultCode, it.fault, '-- Select fault found --') + '</select></div>' +
      fg('Repair Cost (₹)', 'i_cost', 'number', it.cost, ' min="0" step="1" inputmode="decimal" placeholder="0"') +
      '<div class="fg"><label>Warranty</label><select id="i_war">' + optList(CONFIG.WARRANTY || [], it.warranty, '-- Select --') + '</select></div>' +
      fg('Serial No', 'i_serial', 'text', it.serial, ' maxlength="60"') +
    '</div><button class="btn btn-primary btn-block" data-id="' + esc(it.itemId) + '" onclick="itemInfoSave(this)">Save ✓</button>');
}
async function itemInfoSave(btn) {
  const itemId = btn.dataset.id;
  const d = { action: 'setItemInfo', itemId, fault: $('i_fault').value, cost: $('i_cost').value.trim(), warranty: $('i_war').value, serial: $('i_serial').value.trim() };
  if (d.cost !== '' && !(Number(d.cost) >= 0)) return toast('⚠️ Repair cost must be a number');
  // turant card pe dikhao, save peeche se — fail hua to purani value wapas
  const back = [], rerender = () => { if (CURRENT === 'board') boardRender(); else if (CURRENT === 'dispatch') dispRender(); };
  [boardItems, dispItems].forEach(list => {
    const it = list.find(x => x.itemId === itemId); if (!it) return;
    back.push([it, { fault: it.fault, cost: it.cost, warranty: it.warranty, serial: it.serial }]);
    Object.assign(it, { fault: d.fault, cost: d.cost === '' ? '' : Number(d.cost), warranty: d.warranty, serial: d.serial });
  });
  modalClose(); rerender();
  const r = await run(d);
  if (!r) { back.forEach(x => Object.assign(x[0], x[1])); rerender(); toast('❌ ' + itemId + ' — not saved, please try again'); return; }
  if (r.repeat !== undefined) back.forEach(x => { if (d.serial !== x[1].serial) x[0].repeat = r.repeat; });
  cacheDel('board_items'); cacheDel('tracker');
  toast(r.changed ? '✅ Saved' + (r.repeat ? ' — 🔁 this serial came ' + r.repeat + ' time(s) before' : '') : 'ℹ️ Nothing changed');
  rerender();
}

function boardToggle(el) {
  boardSel[el.dataset.id] = el.checked;
  const s = $('selN'); if (s) s.textContent = Object.keys(boardSel).filter(k => boardSel[k]).length;
}

async function boardAddSelected(btn) {
  const ids = Object.keys(boardSel).filter(k => boardSel[k]);
  if (!ids.length) return toast('⚠️ Select at least one item');
  const planDate = $('boardPlanDate').value || todayStr(), tech = $('boardAssignTo') ? $('boardAssignTo').value : '';
  const r = await run({ action: 'markPlanning', itemIds: JSON.stringify(ids), planDate }, btn);
  if (!r) return;
  // v13 — same items → technician
  const a = tech ? await run({ action: 'assignItems', itemIds: JSON.stringify(ids), empId: tech }) : null;
  boardSel = {}; toast('✅ ' + r.updated + ' item(s) planned for ' + planDate + (a && a.to ? ' → ' + a.to.name : ''));
  $('boardDateFilter').value = planDate; cacheDel('tickets'); cacheDel('tracker'); boardLoad(true);
}

async function boardRemovePlan(itemId) {
  if (!confirm(itemId + ' — move back to Pending?')) return;
  const r = await run({ action: 'removePlanning', itemId }); if (!r) return;
  toast('↩️ ' + itemId + ' moved back to Pending'); boardLoad(true);
}

async function boardSetStage(itemId, stage) {
  if (!stage) return;
  const it = boardItems.find(x => x.itemId === itemId);
  if (it && !isChg(it.itemType) && stage === lastOf(it) && !it.result) {   // battery: report first (charger has no gate)
    boardRender(); toast('🧾 Fill the Repair Report first'); return reportOpen(itemId, it.ticketId);
  }
  const prev = it ? it.status : '';
  if (it) { it.status = stage; it.stageAt = 'just now'; boardRender(); }
  const r = await run({ action: 'updateStage', itemId, stage });
  if (!r) { if (it) { it.status = prev; boardRender(); } return; }
  cacheSet('board_items', boardItems); cacheDel('tickets'); cacheDel('tracker');
  if (it && stage === lastOf(it)) toast('✅ ' + itemId + ' is ready — it will appear in Dispatch');
}
