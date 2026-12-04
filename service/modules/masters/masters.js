/* SERVICE — Masters (admin) · core.js ke globals use karta hai · index.html me isi order me load */

/* ============================================================
   MASTERS (admin) — dropdown lists, also editable in the sheet
   ============================================================ */
const MST_LISTS = [
  ['attendedBy',   'Attended By',   'Names in the call log dropdown',          '🎧'],
  ['dispatchedBy', 'Dispatched By', 'Names in the Dispatch form dropdown',     '🚚'],
  ['batteryType',  'Battery Type',  'Types offered when receiving batteries',  '🔋'],
['chargerType',  'Charger Type',  'Types offered when receiving chargers',   '⚡'],
  ['dealer',       'Dealer',        'Dealers in the New Ticket form',          '🏪'],
  ['complaint',    'Complaint',     'What the customer reports (New Ticket)',  '⚠️'],
  ['faultCode',    'Fault Code',    'Fault found by the repair team',          '🔎'],
  ['customerType', 'Customer Type', 'Who the customer is (New Ticket)',        '👤'],
  ['source',       'Source',        'How the customer reached us (New Ticket)', '📣'],
  ['checks',       'Troubleshooting', 'Checklist in the call log',             '🧰'],
  ['callFix',      'Call Fix',      'What solved it on call',                  '✅'],
  ['condition',    'Condition',     'Item condition when received',            '📦'],
  ['accessory',    'Accessory',     'Things received along with the items',    '🔌'],
  ['rootCause',    'Root Cause',    'What was faulty — Repair Report',         '🧩'],
  ['sparePart',    'Spare Part',    'Parts in the Repair Report — add the rate like "BMS 13S 30A | 650"', '🔩']
];

function openMasters() {
  mstRender();
  staffLoad().then(mstRender);   // v13
  ensureMasters(true).then(mstRender);
  ensureModels().then(mstRender);
}

function mstRender() {
  const m = M();
  $('mstGrid').innerHTML = MST_LISTS.map(([k, label, sub, ico]) => {
    const list = m[k] || [];
    return '<div class="card mst-card">' +
      '<div class="card-head"><span>' + ico + ' ' + label + ' <b class="count">' + list.length + '</b></span></div>' +
      '<div class="mst-sub">' + sub + '</div>' +
      '<div class="mst-list">' + (list.length
        ? list.map(v => '<span class="mst-chip">' + esc(v) +
            '<button type="button" title="Remove" data-k="' + k + '" data-v="' + esc(v) + '" onclick="mstRemove(this)">✕</button></span>').join('')
        : '<div class="empty sm">No entries yet</div>') + '</div>' +
      '<div class="mst-add"><input id="mst_' + k + '" maxlength="100" placeholder="Add ' + label.toLowerCase() + '" ' +
        'onkeydown="if(event.key===\'Enter\')mstAdd(\'' + k + '\')">' +
        '<button class="btn btn-primary" id="mstBtn_' + k + '" onclick="mstAdd(\'' + k + '\')">Add</button></div>' +
    '</div>';
  }).join('') + staffCard() + modelsCard();   // v13 — Staff
}

async function mstAdd(k) {
  const inp = $('mst_' + k), v = inp.value.trim();
  if (!v) return toast('⚠️ Enter a value');
  const r = await run({ action: 'addMaster', list: k, value: v }, $('mstBtn_' + k));
  if (!r) return;
  MASTERS = r.masters; cacheSet('masters', MASTERS);
  toast('✅ "' + v + '" added'); mstRender();
  const n = $('mst_' + k); if (n) n.focus();
}

async function mstRemove(el) {
  const k = el.dataset.k, v = el.dataset.v;
  if (!confirm('Remove "' + v + '"? Old records keep their value.')) return;
  const r = await run({ action: 'removeMaster', list: k, value: v });
  if (!r) return;
  MASTERS = r.masters; cacheSet('masters', MASTERS);
  toast('🗑️ "' + v + '" removed'); mstRender();
}
