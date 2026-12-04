/* SERVICE — Tickets list · core.js ke globals use karta hai · index.html me isi order me load */

/* ============================================================
   TICKETS LIST
   ============================================================ */
let TK = [];
let tkFilter = 'open';
const TK_CHIPS = [
  ['open', 'Open'], ['New', 'New'], ['In Follow-up', 'Follow-up'], ['In Transit', 'In Transit'],
  ['mine', '👤 Mine'], ['unassigned', 'Unassigned'],
  ['repair', 'In Repair'], ['due', '📅 Follow-up Due'], ['cb', '📞 Call-back'], ['fb', '⭐ Feedback Due'], ['lowfb', '🔴 Low Feedback'],
  ['Closed', 'Closed'], ['Cancelled', 'Cancelled'], ['all', 'All']
];
const REPAIR_SET = ['Received', 'In Repair', 'Partial Dispatch'];

function isDue(t) { const f = t['Next Follow-up']; return !!f && !isEnded(t['Status']) && f.substring(0, 10) <= todayStr(); }
function daysAgoStr(n) { const d = new Date(); d.setDate(d.getDate() - n); return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
function isFbDue(t) {
  const c = String(t['Closed At'] || '').substring(0, 10);
  return fbOpen(t) && !t['Feedback Asked At'] && !!c && c <= daysAgoStr(CONFIG.FEEDBACK_AFTER_DAYS || 3);
}
function tkMatch(t, f) {
  const s = t['Status'];
  if (f === 'all') return true;
  if (f === 'open') return !isEnded(s);
  if (f === 'repair') return REPAIR_SET.indexOf(s) !== -1;
   if (f === 'due') return isDue(t);
  if (f === 'fb') return isFbDue(t);
  if (f === 'lowfb') return t['Feedback Flag'] === 'Low';
  if (f === 'cb') return !!t['Open Callback'];
  if (f === 'mine') return isMine(t) && !isEnded(s);                    // v13
  if (f === 'unassigned') return !t['Assigned ID'] && !isEnded(s);      // v13
  return s === f;
}

function openTickets() { tkLoad(false); }

async function tkLoad(force) {
  const c = cacheGet('tickets');
  if (c && !force) { TK = c.val || []; tkRender(); if (c.fresh) return; }
  else if (!c || force) { if (!TK.length) $('tkList').innerHTML = '<div class="skeleton sk-card"></div>'.repeat(3); }
  try {
    const r = await api({ action: 'getTickets' });
    if (!r || !r.ok) { toast('❌ ' + ((r && r.msg) || 'Could not load tickets')); return; }
    TK = r.tickets || []; cacheSet('tickets', TK); tkRender();
  } catch (e) { if (e !== 'auth' && !TK.length) $('tkList').innerHTML = '<div class="empty">Could not load data ❌</div>'; }
}

function tkSetFilter(f) { tkFilter = f; TK_LIMIT = 50; tkRender(); }

/* ---------- v11 — table / board + preview pane ---------- */
let TK_LIMIT = 50, TK_SEL = '', _pvSeq = 0;
let TK_VIEW = (() => { try { return localStorage.getItem('hub_tk_view') || 'list'; } catch (e) { return 'list'; } })();
function tkSetView(v) { TK_VIEW = v === 'board' ? 'board' : 'list'; try { localStorage.setItem('hub_tk_view', TK_VIEW); } catch (e) {} tkRender(); }

const shortDate = s => { const m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? (+m[3]) + ' ' + MON[+m[2] - 1] + (+m[1] !== new Date().getFullYear() ? ' ' + m[1] : '') : String(s || ''); };
function dueInfo(t) {
  const f = String(t['Next Follow-up'] || ''), d = f.substring(0, 10);
  if (!d || isEnded(t['Status'])) return { txt: '', cls: '' };
  const tm = f.length > 11 ? ' ' + f.substring(11, 16) : '';
  if (d < todayStr()) return { txt: 'Overdue · ' + shortDate(d), cls: 'due-late' };
  if (d === todayStr()) return { txt: 'Today' + tm, cls: 'due-late' };
  return { txt: shortDate(d) + tm, cls: '' };
}
function tkFlags(t) {
  const f = [];
  if (t['Open Callback']) f.push('<span class="tag tag-red" title="Customer asked for a call back on the tracking page">Call back · ' + esc(t['Open Callback']) + '</span>');
  if (t['Feedback Flag'] === 'Low') f.push('<span class="tag tag-red">Low feedback</span>');
  else if (t['Rating']) f.push('<span class="tag tag-green">' + ico('star', 'ic-xs') + esc(t['Rating']) + '/5</span>');
  if (isFbDue(t)) f.push('<span class="tag tag-amber">Feedback due</span>');
  if (+t['Previous Tickets']) f.push('<span class="tag tag-amber" title="Earlier tickets from this phone">Repeat customer</span>');
  if (t['Battery Sent'] === 'Yes' && REPAIR_SET.indexOf(t['Status']) === -1 && !isEnded(t['Status'])) f.push('<span class="tag tag-violet">Items sent</span>');
  return f.join('');
}
function tkKpis() {
  const n = f => TK.filter(t => tkMatch(t, f)).length;
  const K = [['open', 'Open tickets', n('open'), 'not closed or cancelled'], ['due', 'Follow-up due', n('due'), 'today or overdue', 'late'],
    ['cb', 'Call-backs', n('cb'), 'asked on the tracking page', 'late'], ['repair', 'In repair', n('repair'), 'received · in repair · partial'],
    ['fb', 'Feedback due', n('fb'), 'closed ' + (CONFIG.FEEDBACK_AFTER_DAYS || 3) + '+ days ago', 'risk']];
  $('tkKpis').innerHTML = K.map(k => '<button type="button" class="kpi' + (k[4] && k[2] ? ' ' + k[4] : '') + (tkFilter === k[0] ? ' on' : '') + '" data-f="' + k[0] + '" onclick="tkSetFilter(this.dataset.f)">' +
    '<span>' + k[1] + '</span><b>' + k[2] + '</b><small>' + k[3] + '</small></button>').join('');
}

function tkRender() {
  tkKpis();
  $('tkChips').innerHTML = TK_CHIPS.filter(([k]) => k !== 'mine' || me()).map(([k, l]) => {
    const n = TK.filter(t => tkMatch(t, k)).length;
    return '<button class="chip' + (k === tkFilter ? ' active' : '') + (['due', 'fb', 'lowfb', 'cb'].indexOf(k) !== -1 && n ? ' chip-red' : '') +
      '" data-f="' + k + '" onclick="tkSetFilter(this.dataset.f)">' + l + ' <b>' + n + '</b></button>';
  }).join('');
  document.querySelectorAll('.vt-toggle button').forEach(b => b.classList.toggle('on', b.dataset.v === TK_VIEW));

  const q = $('tkSearch').value.toLowerCase().trim();
  const rows = TK.filter(t => tkMatch(t, tkFilter)).filter(t => !q ||
    [t['Ticket ID'], t['Company Name'], t['Contact Person'], t['Phone'], dealerOf(t), t['City'], t['Complaint'], t['Vehicle Model']].join(' ').toLowerCase().indexOf(q) !== -1
  ).sort((a, b) => idNum(b['Ticket ID']) - idNum(a['Ticket ID']));

  $('tkList').className = 'tk-list ' + (TK_VIEW === 'board' ? 'is-board' : 'is-table');
  if (!rows.length) { $('tkList').innerHTML = '<div class="empty">' + (TK.length ? 'No tickets match this view' : 'No tickets yet') + '</div>'; return; }
  if (TK_VIEW === 'board') return tkBoard(rows);

  const shown = rows.slice(0, TK_LIMIT);
  $('tkList').innerHTML = '<div class="dt-scroll"><table class="dt"><thead><tr>' +
    '<th>Ticket</th><th>Customer</th><th class="hide-md">Complaint</th><th class="hide-md">Dealer · City</th><th>Status</th>' +
    '<th>Assigned</th><th class="hide-sm">Activity</th><th class="hide-sm">Follow-up</th><th class="hide-lg">Flags</th><th class="hide-md">Created</th></tr></thead><tbody>' +
    shown.map(t => {
      const d = dueInfo(t), calls = parseInt(t['Total Calls'], 10) || 0, items = parseInt(t['Total Items'], 10) || 0;
      const late = d.cls || t['Feedback Flag'] === 'Low' || t['Open Callback'];
      return '<tr class="tk-card' + (late ? ' due' : '') + (t['Ticket ID'] === TK_SEL ? ' sel' : '') + '" data-id="' + esc(t['Ticket ID']) + '" tabindex="0" ' +
        'onclick="tkPick(this.dataset.id)" ondblclick="drawerOpen(this.dataset.id)" onkeydown="if(event.key===\'Enter\')drawerOpen(this.dataset.id)">' +
        '<td class="mono tk-id">' + esc(t['Ticket ID']) + '</td>' +
        '<td class="tk-cust"><b>' + esc(t['Company Name']) + '</b><small>' + esc([t['Contact Person'], t['Phone']].filter(Boolean).join(' · ')) + '</small>' +
          '<span class="show-lg-no">' + tkFlags(t) + '</span></td>' +
        '<td class="hide-md">' + tv(t['Complaint']) + '</td>' +
        '<td class="hide-md">' + tv([dealerOf(t), t['City']].filter(Boolean).join(' · ')) + '</td>' +
        '<td>' + pill(t['Status']) + (t['Outcome'] && t['Status'] === 'Closed' ? '<small class="sub">' + esc(t['Outcome']) + '</small>' : '') + '</td>' +
        '<td>' + whoTag(t['Assigned To'], isEnded(t['Status']) ? '—' : 'Unassigned') + '</td>' +
        '<td class="hide-sm muted-c">' + ([items && items + ' item' + (items > 1 ? 's' : ''), calls && calls + ' call' + (calls > 1 ? 's' : '')].filter(Boolean).join(' · ') || '—') + '</td>' +
        '<td class="hide-sm ' + d.cls + '">' + (d.txt ? esc(d.txt) : '<span class="muted-c">—</span>') + '</td>' +
        '<td class="hide-lg"><div class="tags">' + tkFlags(t) + '</div></td>' +
        '<td class="hide-md muted-c">' + esc(shortDate(t['Created At'])) + '</td></tr>';
    }).join('') + '</tbody></table></div>' +
    '<div class="dt-foot"><span>Showing ' + shown.length + ' of ' + rows.length + '</span>' +
    (rows.length > shown.length ? '<button class="btn btn-ghost btn-sm" onclick="TK_LIMIT += 50; tkRender()">Show 50 more</button>' : '') + '</div>';
  if (TK_SEL) tkPrevRender();
}

const TK_BOARD = [['New', 'New'], ['In Follow-up', 'Follow-up'], ['In Transit', 'In transit'], ['Received', 'Received'], ['In Repair', 'In repair'],
  ['Partial Dispatch', 'Partial dispatch'], ['Closed', 'Closed'], ['Cancelled', 'Cancelled']];
function tkBoard(rows) {
  const cols = TK_BOARD.filter(([s]) => !isEnded(s) || rows.some(t => t['Status'] === s));
  $('tkList').innerHTML = '<div class="kb">' + cols.map(([s, l]) => {
    const L = rows.filter(t => t['Status'] === s);
    return '<section class="kb-col"><div class="kb-head"><span class="kb-dot t-' + (STATUS_TONE[s] || 'blue') + '"></span>' + l + '<span class="kb-n">' + L.length + '</span></div>' +
      (L.length ? L.slice(0, 60).map(t => {
        const d = dueInfo(t), items = parseInt(t['Total Items'], 10) || 0;
        return '<div class="kb-card tk-card' + (d.cls || t['Open Callback'] ? ' due' : '') + (t['Ticket ID'] === TK_SEL ? ' sel' : '') + '" data-id="' + esc(t['Ticket ID']) + '" tabindex="0" ' +
          'onclick="tkPick(this.dataset.id)" ondblclick="drawerOpen(this.dataset.id)" onkeydown="if(event.key===\'Enter\')drawerOpen(this.dataset.id)">' +
          '<div class="kb-top"><span class="mono">' + esc(t['Ticket ID']) + '</span>' + (d.txt ? '<span class="' + d.cls + '">' + esc(d.txt) + '</span>' : '') + '</div>' +
          '<b>' + esc(t['Company Name']) + '</b>' +
          '<small>' + esc([t['Complaint'], t['City']].filter(Boolean).join(' · ') || t['Contact Person'] || '') + '</small>' +
          '<div class="tags">' + whoTag(t['Assigned To']) + (items ? '<span class="tag">' + items + ' item' + (items > 1 ? 's' : '') + '</span>' : '') + tkFlags(t) + '</div></div>';
      }).join('') + (L.length > 60 ? '<div class="muted-sm">+' + (L.length - 60) + ' more — use search</div>' : '') : '<div class="kb-empty">Nothing here</div>') +
      '</section>';
  }).join('') + '</div>';
  if (TK_SEL) tkPrevRender();
}

// click = quick preview on the right (wide screens) · double-click / Enter / small screens = full record
function tkPick(id) {
  if (window.innerWidth < 1180) return drawerOpen(id);
  TK_SEL = id;
  document.querySelectorAll('#tkList .tk-card').forEach(r => r.classList.toggle('sel', r.dataset.id === id));
  tkPrevRender(true);
}
function tkPrevClose() {
  TK_SEL = '';
  const p = $('tkPrev'); if (!p) return;
  p.hidden = true; p.innerHTML = '';
  document.querySelector('.tk-wrap') && document.querySelector('.tk-wrap').classList.remove('has-prev');
  document.querySelectorAll('#tkList .tk-card.sel').forEach(r => r.classList.remove('sel'));
}
function tkPrevRender(fetch) {
  const t = TK.find(x => x['Ticket ID'] === TK_SEL);
  if (!t) return tkPrevClose();
  const d = dueInfo(t), ph = String(t['Phone'] || '').replace(/\D/g, ''), seq = ++_pvSeq;
  const F = (l, v, cls) => '<div><span>' + l + '</span><b' + (cls ? ' class="' + cls + '"' : '') + '>' + (v || '—') + '</b></div>';
  $('tkPrev').innerHTML =
    '<div class="pv-top"><span class="mono">' + esc(t['Ticket ID']) + '</span>' + pill(t['Status']) +
      '<button class="x-btn" onclick="tkPrevClose()" aria-label="Close preview">' + ico('x') + '</button></div>' +
    '<h3 class="pv-co">' + esc(t['Company Name']) + '</h3>' +
    '<div class="pv-sub">' + esc(t['Contact Person'] || '') + (ph ? ' · <a href="tel:' + esc(ph) + '">' + esc(t['Phone']) + '</a>' : '') + '</div>' +
    '<div class="pv-act">' +
      (can('service') ? '<button class="btn btn-primary btn-sm" data-id="' + esc(t['Ticket ID']) + '" onclick="pvLogCall(this.dataset.id)">' + ico('phone') + 'Log call</button>' : '') +
      (can('create') && !isEnded(t['Status']) ? '<button class="btn btn-ghost btn-sm" data-id="' + esc(t['Ticket ID']) + '" onclick="assignTicketOpen(this.dataset.id)">👤 ' + (t['Assigned To'] ? 'Reassign' : 'Assign') + '</button>' : '') +
      '<button class="btn btn-ghost btn-sm" data-id="' + esc(t['Ticket ID']) + '" onclick="drawerOpen(this.dataset.id)">' + ico('open') + 'Open record</button>' +
      (ph ? '<a class="btn btn-ghost btn-sm" href="tel:' + esc(ph) + '">Call</a>' : '') +
    '</div>' +
    (t['Open Callback'] ? '<div class="note note-red">Customer asked for a call back — ' + esc(t['Open Callback']) + '</div>' : '') +
    (t['Feedback Flag'] === 'Low' ? '<div class="note note-red">Low feedback — call the customer and save a call log.</div>' : '') +
    '<div class="pv-grid">' +
      F('Assigned to', esc(t['Assigned To'] || (isEnded(t['Status']) ? '' : 'Not assigned')), t['Assigned To'] ? '' : 'due-late') +
      F('Complaint', esc(t['Complaint'])) + F('Dealer', esc(dealerOf(t))) +
      F('City', esc([t['City'], t['State']].filter(Boolean).join(', '))) + F('Vehicle', esc(t['Vehicle Model'])) +
      F('Next follow-up', esc(d.txt), d.cls) + F('Last call', esc(t['Last Call At'] ? shortDate(t['Last Call At']) + String(t['Last Call At']).substring(10, 16) : '')) +
      F('Calls · Items', esc((+t['Total Calls'] || 0) + ' · ' + (+t['Total Items'] || 0))) + F('Created', esc(shortDate(t['Created At']) + (t['Created By'] ? ' · ' + t['Created By'] : ''))) +
    '</div>' +
    '<div class="pv-h">Recent calls</div><div id="pvCalls"><div class="skeleton" style="height:56px"></div></div>';
  $('tkPrev').hidden = false;
  document.querySelector('.tk-wrap').classList.add('has-prev');
  const show = r => {
    if (seq !== _pvSeq || !$('pvCalls')) return;
    const calls = (r.calls || []).slice(-3).reverse();
    $('pvCalls').innerHTML = calls.length ? calls.map(c => '<div class="pv-call"><div><b>' + esc(c['Attended By'] || c['Logged By'] || 'Call') + '</b><span>' + esc(c['Time'] || '') + '</span></div>' +
      '<p>' + esc(c['Notes'] || '') + '</p>' + (c['Next Follow-up'] ? '<small>Next follow-up: ' + esc(c['Next Follow-up']) + '</small>' : '') + '</div>').join('')
      : '<div class="muted-sm">No calls logged yet.</div>';
  };
  const m = memGet('tk_' + t['Ticket ID']);
  if (m) show(m);
  if (!fetch && m) return;
  api({ action: 'getTicket', ticketId: t['Ticket ID'] }).then(r => { if (r && r.ok) { memPut('tk_' + t['Ticket ID'], r); show(r); } else if (!m && seq === _pvSeq && $('pvCalls')) $('pvCalls').innerHTML = '<div class="muted-sm">Could not load calls.</div>'; })
    .catch(() => { if (!m && seq === _pvSeq && $('pvCalls')) $('pvCalls').innerHTML = '<div class="muted-sm">Could not load calls.</div>'; });
}
async function pvLogCall(id) {
  await drawerOpen(id);
  const f = $('callForm');
  if (f && f.style.display === 'none') callFormToggle();
}
