/* SERVICE — Record pages + global search · core.js ke globals use karta hai · index.html me isi order me load */

/* ============================================================
   v7 — RECORD PAGES (Salesforce-style)
   Every ID is a link → its own page with lookups (parent records), details, related lists and history.
   Customer › Ticket › Pickup / Repair Job › Item › Dispatch
   ============================================================ */
const REC_ICO = { customer: '👤', ticket: '🎫', call: '📞', pickup: '🚚', receipt: '🧰', item: '🔋', dispatch: '📦', feedback: '⭐', whatsapp: '📲', replacement: '🔁' };
const REC_LABEL = { customer: 'Customer', ticket: 'Ticket', call: 'Call', pickup: 'Pickup', receipt: 'Repair Job', item: 'Item', dispatch: 'Dispatch', feedback: 'Feedback', whatsapp: 'WhatsApp', replacement: 'Replacement' };
let REC = null, REC_HIST = [], CUST = null, _recSeq = 0;
// tickets / customers opened in this session — shown instantly next time, then refreshed in the background
const REC_MEM = {};
const memPut = (k, v) => { REC_MEM[k] = { v, at: Date.now() }; };
const memGet = k => { const m = REC_MEM[k]; return m && Date.now() - m.at < 10 * 60000 ? m.v : null; };
let DR_TAB = 'overview';

const serialKey = s => String(s || '').replace(/^'/, '').replace(/\s+/g, '').toUpperCase();
function idChip(id, old) {
  return id ? '<span class="id-chip">' + esc(id) + '</span>' : (old ? '<span class="id-chip id-old" title="Old record — gets its own ID when the migration is run">old</span>' : '');
}
// lookup link → opens that record
function lk(type, id, tid, text) {
  if (!id) return '<span class="muted-txt">—</span>';
  return '<button type="button" class="lk" data-t="' + type + '" data-i="' + esc(id) + '" data-k="' + esc(tid || '') + '" onclick="lkGo(this,event)">' +
    esc(text || id) + '</button>';
}
function lkGo(el, e) { if (e) { e.stopPropagation(); e.preventDefault(); } openRecord(el.dataset.t, el.dataset.i, el.dataset.k); }
// key/value rows where the value is already HTML (lookups)
function kvh(rows) {
  return rows.filter(r => r[1] !== '' && r[1] != null).map(r => '<div class="kv"><span>' + esc(r[0]) + '</span><span>' + r[1] + '</span></div>').join('') || '<div class="empty sm">—</div>';
}
const tv = v => esc(v === '' || v == null ? '—' : v);
function recCard(id, title, right, body, old, link) {
  return '<div class="rec' + (link ? ' rec-click' : '') + '"' + (link ? ' data-t="' + link[0] + '" data-i="' + esc(link[1]) + '" data-k="' + esc(link[2] || '') + '" onclick="lkGo(this,event)"' : '') + '>' +
    '<div class="rec-head">' + idChip(id, old) + '<b>' + title + '</b><span class="rec-right">' + (right || '') + '</span></div>' + body + '</div>';
}
// record header: type, big ID, status, highlight fields (lookups)
function recHead(type, id, pillHtml, high, sub) {
  return '<div class="rp-head"><div class="rp-type">' + (REC_ICO[type] || '') + ' ' + REC_LABEL[type] + '</div>' +
    '<div class="rp-title"><span>' + esc(id || 'Old record') + '</span>' + (pillHtml || '') + '</div>' +
    (sub ? '<div class="rp-sub">' + sub + '</div>' : '') +
    '<div class="rp-high">' + high.filter(h => h[1] !== '' && h[1] != null).map(h => '<div><span>' + esc(h[0]) + '</span><b>' + h[1] + '</b></div>').join('') + '</div></div>';
}
function tabsHtml(tabs) {
  if (!tabs.some(x => x[0] === DR_TAB)) DR_TAB = tabs[0][0];
  return '<div class="dr-tabs">' + tabs.map(([k, l, n]) => '<button type="button" class="' + (DR_TAB === k ? 'on' : '') + '" onclick="drTab(\'' + k + '\')">' + l +
    (n != null ? ' <span class="cnt">' + n + '</span>' : '') + '</button>').join('') + '</div>';
}
function drTab(k) { DR_TAB = k; renderRecord(); }
function bar(done, total) {
  const pc = total ? Math.round(done * 100 / total) : 0;
  return '<div class="pbar"><div class="pbar-fill" style="width:' + pc + '%"></div></div><div class="pbar-txt">' + done + ' / ' + total + ' dispatched</div>';
}
function histList(list) {
  return list.length ? '<div class="timeline">' + list.map(x =>
    '<div class="tl-item"><div class="tl-head"><b>' + idChip(x['Audit ID'], !x['Audit ID']) + ' ' + esc(x['Action']) +
    (x['Record ID'] && REC && x['Record ID'] !== REC.id ? ' · ' + esc(x['Record ID']) : (x['Item ID'] && (!REC || x['Item ID'] !== REC.id) ? ' · ' + esc(x['Item ID']) : '')) +
    '</b><span>' + esc(x['Time']) + ' · ' + esc(x['User']) + '</span></div>' +
    '<div class="tl-body muted-txt">' + esc(x['Details']) + '</div></div>').join('') + '</div>' : '<div class="empty sm">No changes recorded</div>';
}
function itemLine(it, tid) {
  return '<div class="im-row rec-click" data-t="item" data-i="' + esc(it['Item ID']) + '" data-k="' + esc(tid || it['Ticket ID']) + '" onclick="lkGo(this,event)">' +
    '<span class="im-id">' + esc(it['Item ID']) + '</span><span class="im-main">' + (it['Item Type'] === 'Charger' ? '⚡' : '🔋') + ' ' +
    esc([it['Category'], it['Model']].filter(Boolean).join(' · ')) +
    '<small>' + esc([it['Model Source'] === 'Other' && 'Other company: ' + it['Brand'], it['Serial No'] && 'SN ' + it['Serial No'], it['Warranty'],
      it['Condition'] && 'Arrived: ' + it['Condition'], it['Fault Code'] && 'Fault: ' + it['Fault Code']].filter(Boolean).join(' · ')) + '</small>' +
    '<span class="im-links">' + idChip(it['Receipt ID']) + idChip(it['Dispatch ID']) + idChip(it['Replacement ID']) + '</span>' + repeatTag(it['Repeat Count']) + whoTag(it['Assigned To']) +
    (it['Repair Result'] ? '<span class="tag' + (it['Repair Result'] === 'Replace' ? ' tag-violet' : it['Repair Result'] === 'Repaired' ? ' tag-green' : '') + '">' + esc(it['Repair Result']) + (it['Repair Cost'] !== '' && it['Repair Cost'] != null ? ' · ' + esc(rupee(it['Repair Cost'])) : '') + '</span>' : '') +
    '</span>' + pill(it['Item Status']) + '</div>';
}
const isDisp = it => itemDone(it['Item Status']);   // dispatched, or (exchanged) moved to stock / production / scrap
const openPickup = () => (CUR && CUR.pickups || []).filter(p => p['Status'] === 'Arranged').pop() || null;

// old tickets (not migrated) → one pickup / repair job built from the old ticket columns
function pickupsOf() {
  const t = CUR.ticket; let pks = CUR.pickups || [];
  if (!pks.length && t['Pickup By']) pks = [{ 'Pickup ID': '', 'Pickup By': t['Pickup By'], 'No. of Boxes': t['No. of Boxes'], 'Pickup Place': t['Pickup Place'],
    'Pickup Date': t['Pickup Date'], 'Transport Name': t['Transport Name'], 'LR No': t['LR No'], 'Builty URL': t['Builty URL'],
    'Status': t['Received Date'] ? 'Received' : 'Arranged', 'Created At': t['Pickup Set At'], old: 1 }];
  return pks;
}
function receiptsOf() {
  const t = CUR.ticket; let rcs = CUR.receipts || [];
  if (!rcs.length && t['Received Date']) rcs = [{ 'Receipt ID': '', 'Received Date': t['Received Date'], 'Received By': t['Received By'],
    'Battery Qty': t['Battery Qty'], 'Charger Qty': t['Charger Qty'], 'Accessories': t['Accessories'], 'Qty Note': t['Qty Note'], 'Remarks': t['Receive Remarks'], old: 1 }];
  return rcs;
}
const itemsOfReceipt = r => (CUR.items || []).filter(i => (i['Receipt ID'] || '') === (r['Receipt ID'] || ''));

/* ---------- open / navigate ---------- */
async function openRecord(type, id, tid, opts) {
  opts = opts || {};
  if (!id) return;
  if (opts.fresh) { REC_HIST = []; opts.reload = true; }
  else if (REC && !opts.back && !opts.reload && !(REC.type === type && REC.id === id)) REC_HIST.push(REC);
  if (!opts.reload && !opts.back && !(REC && REC.type === type && REC.id === id)) DR_TAB = type === 'ticket' ? 'overview' : 'details';
  REC = { type, id, tid: type === 'ticket' ? id : (tid || ''), retried: !!opts.retried };
  const seq = ++_recSeq;
  $('drawer').classList.add('open'); $('drawerOv').classList.add('show');
  const have = type === 'customer' ? CUST && CUST.customer['Customer ID'] === id : CUR && REC.tid && CUR.ticket['Ticket ID'] === REC.tid;
  if (!have || opts.reload) $('drBody').innerHTML = '<div class="skeleton sk-block"></div><div class="skeleton sk-block"></div>';
  try {
    if (type === 'customer') {
      if (!have || opts.reload) {
        const m = !opts.reload && memGet('cu_' + id);
        if (m) { CUST = m; renderRecord(); }
        const r = await api({ action: 'getCustomer', customerId: id });
        if (seq !== _recSeq) return;
        if (!r || !r.ok) return m ? null : recError((r && r.msg) || 'Could not load');
        memPut('cu_' + id, r);
        if (m && JSON.stringify(m) === JSON.stringify(r)) return;
        CUST = r;
      }
      return renderRecord();
    }
    if (!REC.tid) {
      const f = await api({ action: 'findRecord', q: id });
      if (seq !== _recSeq) return;
      if (!f || !f.ok || !f.ticketId) return recError((f && f.msg) || 'Record not found');
      REC.tid = f.ticketId;
    }
    if (!have || opts.reload) {
      const m = !opts.reload && memGet('tk_' + REC.tid);
      if (m) { CUR = m; renderRecord(); }          // instant from memory …
      const [r] = await Promise.all([api({ action: 'getTicket', ticketId: REC.tid }), ensureMasters()]);
      if (seq !== _recSeq) return;
      if (!r || !r.ok) return m ? null : recError((r && r.msg) || 'Could not load');
      memPut('tk_' + REC.tid, r);
      if (m && JSON.stringify(m) === JSON.stringify(r)) return;   // … and redrawn only if something changed
      CUR = r;
    }
    renderRecord();
  } catch (e) { if (e !== 'auth' && seq === _recSeq) recError('Network error ❌'); }
}
function recError(msg) { $('drBody').innerHTML = '<div class="empty">' + esc(msg) + '</div>'; }
function recBack() { const p = REC_HIST.pop(); if (p) openRecord(p.type, p.id, p.tid, { back: true }); }

// breadcrumb from the record's parents (not the click history)
function crumbs() {
  const c = [];
  const t = CUR && CUR.ticket;
  if (REC.type === 'customer') return [['customer', REC.id, '', REC.id]];
  if (t && t['Customer ID']) c.push(['customer', t['Customer ID'], '', t['Company Name'] || t['Customer ID']]);
  if (t) c.push(['ticket', t['Ticket ID'], t['Ticket ID'], t['Ticket ID']]);
  if (REC.type === 'item') {
    const it = (CUR.items || []).find(i => i['Item ID'] === REC.id);
    if (it && it['Receipt ID']) c.push(['receipt', it['Receipt ID'], REC.tid, it['Receipt ID']]);
  }
  if (REC.type !== 'ticket') c.push([REC.type, REC.id, REC.tid, REC.id]);
  return c;
}

function renderRecord() {
  if (!REC) return;
  const cr = crumbs();
  $('drTitle').innerHTML = (REC_HIST.length ? '<button class="rp-back" onclick="recBack()" title="Back">←</button>' : '') +
    '<div class="crumbs">' + cr.map((x, i) => i === cr.length - 1 ? '<b>' + esc(x[3]) + '</b>' : lk(x[0], x[1], x[2], x[3])).join('<span class="crumb-sep">›</span>') + '</div>';
  const R = { ticket: renderTicket, customer: renderCustomer, call: renderCall, pickup: renderPickup, receipt: renderReceipt,
              item: renderItem, dispatch: renderDispatch, feedback: renderFeedback, whatsapp: renderTicket, replacement: renderReplacement };
  (R[REC.type] || renderTicket)();
}

/* ---------- compat: old callers ---------- */
function drawerOpen(id) { return openRecord('ticket', id, id, { fresh: true, reload: true }); }
function drawerReload() { if (REC) openRecord(REC.type, REC.id, REC.tid, { reload: true }); }
function drawerRender() { renderRecord(); }

/* ---------- TICKET ---------- */
function qtyBox() {
  const t = CUR.ticket, items = CUR.items || [], pks = pickupsOf();
  let eb = 0, ec = 0;
  pks.forEach(p => { eb += +p['Exp Battery Qty'] || 0; ec += +p['Exp Charger Qty'] || 0; });
  if (!eb && !ec) { eb = +t['Exp Battery Qty'] || 0; ec = +t['Exp Charger Qty'] || 0; }
  const row = (lbl, typ, exp) => {
    const L = items.filter(i => i['Item Type'] === typ), got = L.length, out = L.filter(isDisp).length;
    const short = exp && got < exp ? exp - got : 0;
    return '<tr><td>' + lbl + '</td><td>' + (exp || '—') + '</td><td>' + got + '</td><td>' + (got - out) + '</td><td>' + out + '</td><td>' +
      (short ? '<span class="tag tag-red">⚠️ ' + short + ' short</span>' : (got && out === got ? '<span class="tag tag-green">✓ all out</span>' : '')) + '</td></tr>';
  };
  const th = (l, sh) => '<th><span class="lg">' + l + '</span><span class="sm">' + sh + '</span></th>';
  return '<table class="qty-box"><tr><th></th>' + th('Expected', 'Exp.') + th('Received', 'Rcvd') + th('In repair', 'Repair') + th('Done', 'Done') + '<th></th></tr>' +
    row('🔋 Battery', 'Battery', eb) + row('⚡ Charger', 'Charger', ec) + '</table>';
}

function renderTicket() {
  const t = CUR.ticket, s = t['Status'], sent = t['Battery Sent'] === 'Yes', open = !isEnded(s), cancelled = s === 'Cancelled';
  const early = s === 'New' || s === 'In Follow-up', opk = openPickup();
  const inRepair = ['Received', 'In Repair', 'Partial Dispatch'].indexOf(s) !== -1;
  const calls = CUR.calls || [], items = CUR.items || [], hist = CUR.history || [], dsp = CUR.dispatches || [], fbs = CUR.feedback || [];
  const pks = pickupsOf(), rcs = receiptsOf(), bats = items.filter(i => i['Item Type'] !== 'Charger'), chgs = items.filter(i => i['Item Type'] === 'Charger');
  const cu = CUR.customer, rpl = CUR.replacements || [];

  let h = recHead('ticket', t['Ticket ID'], pill(s), [
    ['Customer', (t['Customer ID'] ? lk('customer', t['Customer ID'], '', t['Company Name']) : tv(t['Company Name'])) + erpCustLink(t['Phone'], t['Company Name'])],
    ['Contact', tv([t['Contact Person'], t['Phone']].filter(Boolean).join(' · '))],
    ['Complaint', tv(t['Complaint'])],
    ['Items', items.length ? esc(items.filter(isDisp).length + ' / ' + items.length + ' dispatched') : '—'],
    ['Assigned to', (t['Assigned To'] ? esc(t['Assigned To']) + ' <small class="muted-txt">' + esc(t['Assigned ID'] || '') + '</small>' : tv(open ? 'Not assigned' : '')) +
      (can('create') && open ? ' <button type="button" class="lk" data-id="' + esc(t['Ticket ID']) + '" onclick="assignTicketOpen(this.dataset.id)">' + (t['Assigned To'] ? 'change' : 'assign') + '</button>' : '')]
  ], cu && +cu['Total Tickets'] > 1 ? '🔁 Repeat customer — ' + esc(cu['Total Tickets']) + ' tickets' : '');
  h += cancelled ? '' : stepper(t);
  if (cancelled) h += '<div class="dsec actions"><div class="note note-gray">🚫 <b>Cancelled</b> on ' + esc(t['Closed At']) + '<br>Reason: ' + esc(t['Cancel Reason'] || '—') + '</div>' +
    (can('admin') ? '<button class="btn btn-ghost" onclick="ticketReopen(this)">↩️ Reopen ticket</button>' : '<div class="muted-sm">Only admin can reopen a cancelled ticket.</div>') + '</div>';

  // ---- actions (service team) ----
  const lowFb = t['Feedback Flag'] === 'Low', wantsCall = (CUR.callbacks || []).some(c => c['Status'] === 'Open');
  if (can('service') && (open || lowFb || wantsCall)) {
    const b = [];
    b.push('<button class="btn btn-primary" onclick="callFormToggle()">📞 Add Call Log</button>');
    if (!sent && early) b.push('<button class="btn btn-green" onclick="ticketSolve(this)">✅ Solved on Call</button>');
    if (opk) b.push('<button class="btn btn-violet" onclick="pickupOpen()">🚚 Edit Pickup ' + esc(opk['Pickup ID']) + '</button>');
    else if (early || s === 'In Transit') b.push('<button class="btn btn-violet" onclick="pickupOpen()">🚚 ' + (s === 'In Transit' ? 'Edit Pickup' : 'Arrange Pickup') + '</button>');
    else if (inRepair) b.push('<button class="btn btn-ghost" onclick="pickupOpen()">➕ Another Pickup</button>');
    if (opk || s === 'In Transit' || (sent && early)) b.push('<button class="btn btn-teal" onclick="receiveOpen()">📥 Mark Received' + (opk ? ' — ' + esc(opk['Pickup ID']) : '') + '</button>');
    if (open) b.push('<button class="btn btn-ghost" onclick="arFromTicket()">🔁 Advance Replacement</button>');
    if (open) b.push('<button class="btn btn-ghost" onclick="editOpen()">✏️ Edit details</button>');
    if (early || (s === 'In Transit' && !items.length)) b.push('<button class="btn btn-ghost btn-danger" onclick="cancelOpen()">🚫 Cancel ticket</button>');
    h += '<div class="dsec actions">' +
      (lowFb ? '<div class="note note-red">🔴 The customer gave low feedback. Call them and save a call log — that clears this flag.</div>' : '') +
      (sent && early ? '<div class="note">🚚 The customer has already sent the items — no troubleshooting needed. Just note the problem and fill in the pickup details.</div>' : '') +
      ((CUR.callbacks || []).filter(c => c['Status'] === 'Open').map(c => '<div class="note note-red">📞 <b>Customer asked for a call back</b> ' + idChip(c['Callback ID']) +
        ' — ' + esc(c['Preferred Time']) + ' · ' + esc(String(c['Requested At']).substring(0, 16)) + (c['Message'] ? '<br>“' + esc(c['Message']) + '”' : '') +
        '<br><span class="muted-sm">Saving a call log closes this request.</span></div>').join('')) +
      (opk && inRepair ? '<div class="note">🚚 Another lot is on the way — ' + esc(opk['Pickup ID']) + (opk['Exp Battery Qty'] || opk['Exp Charger Qty'] ? ' (' + esc(itemsText(+opk['Exp Battery Qty'] || 0, +opk['Exp Charger Qty'] || 0)) + ')' : '') + '</div>' : '') +
      '<div class="btn-wrap">' + b.join('') + '</div>' + callFormHtml(t) + '</div>';
  }
  if (!can('service') && can('repair') && open && early && isWalkIn(t['Source']))
    h += '<div class="dsec actions"><div class="note">🚶 Walk-in — items not received yet.</div>' +
      '<div class="btn-wrap"><button class="btn btn-teal" onclick="receiveOpen()">📥 Mark Received</button></div></div>';

  h += tabsHtml([['overview', 'Overview'], ['calls', 'Calls', calls.length], ['pickups', 'Pickups', pks.length], ['jobs', 'Repair Jobs', rcs.length],
    ['batteries', '🔋 Batteries', bats.length], ['chargers', '⚡ Chargers', chgs.length], ['dispatches', 'Dispatches', dsp.length],
    ['replacements', '🔁 Replacements', rpl.length], ['feedback', 'Feedback', fbs.length || (t['Rating'] ? 1 : 0)], ['history', 'History', hist.length]]);

  let body = '';
  if (DR_TAB === 'overview') {
    if (items.length || pks.length) body += sec('📦 Quantities', qtyBox());
    body += sec('🎫 Ticket details', kv([
      ['Source', t['Source']], ['Vehicle', t['Vehicle Model']],
      ['Invoice / Purchase', [t['Invoice No'], t['Purchase Date'] && niceDate(t['Purchase Date'])].filter(Boolean).join(' · ')],
      ['Purchase Age', t['Purchase Age']],
      ['Items expected', (+t['Exp Battery Qty'] || +t['Exp Charger Qty']) ? itemsText(+t['Exp Battery Qty'] || 0, +t['Exp Charger Qty'] || 0) : ''],
      ['Earlier tickets', +t['Previous Tickets'] ? t['Previous Tickets'] + ' (repeat customer)' : ''],
      ['Items Sent', t['Battery Sent']], ['Created', t['Created At'] + (t['Created By'] ? ' · ' + t['Created By'] : '')]
    ]));
    body += sec('📊 Summary', kv([
      ['Outcome', t['Outcome']], ['Next Follow-up', open ? t['Next Follow-up'] : ''],
      ['Calls', t['Total Calls']], ['Last attended by', t['Attended By']], ['Solved by', t['Call Fix']],
      ['Rating', t['Rating'] ? t['Rating'] + ' / 5' : ''], ['Closed', t['Closed At'] && !cancelled ? t['Closed At'] : '']
    ]));
  }
  if (DR_TAB === 'calls') body += calls.length ? calls.map(c => recCard(c['Call ID'], esc(c['Attended By'] || c['Logged By']), esc(c['Time']),
      '<div class="tl-body">' + esc(c['Notes']) + '</div>' +
      (c['Checks'] ? '<div class="tl-checks">🧰 ' + esc(c['Checks']) + '</div>' : '') +
      (c['Next Follow-up'] ? '<div class="tl-next">📅 Next follow-up: ' + esc(c['Next Follow-up']) + '</div>' : ''),
      c['Old'], c['Call ID'] ? ['call', c['Call ID'], t['Ticket ID']] : null)).join('')
    : '<div class="empty sm">No calls yet</div>';
  if (DR_TAB === 'pickups') body += pks.length ? pks.slice().reverse().map(p => recCard(p['Pickup ID'],
      (p['Pickup By'] === 'Company' ? '🏢 By company' : '👤 By customer') + ' · ' + esc(niceDate(p['Pickup Date'])), pill(p['Status']),
      '<div class="rec-meta">' + esc([(+p['Exp Battery Qty'] || +p['Exp Charger Qty']) && 'Coming: ' + itemsText(+p['Exp Battery Qty'] || 0, +p['Exp Charger Qty'] || 0),
        p['Transport Name'], p['LR No'] && 'LR ' + p['LR No'], p['No. of Boxes'] && p['No. of Boxes'] + ' boxes',
        p['Pickup Cost'] !== '' && p['Pickup Cost'] != null && 'Cost ' + rupee(p['Pickup Cost'])].filter(Boolean).join(' · ') || '—') + '</div>' +
      (p['Receipt ID'] ? '<div class="rec-meta">→ ' + lk('receipt', p['Receipt ID'], t['Ticket ID']) + '</div>' : ''),
      p.old, p['Pickup ID'] ? ['pickup', p['Pickup ID'], t['Ticket ID']] : null)).join('')
    : '<div class="empty sm">No pickup yet</div>';
  if (DR_TAB === 'jobs') body += rcs.length ? rcs.slice().reverse().map(r => {
      const L = itemsOfReceipt(r), out = L.filter(isDisp).length;
      return recCard(r['Receipt ID'], '🧰 ' + esc(niceDate(r['Received Date'])), r['Pickup ID'] ? 'from ' + lk('pickup', r['Pickup ID'], t['Ticket ID']) : '',
        '<div class="rec-meta">' + esc(itemsText(+r['Battery Qty'] || 0, +r['Charger Qty'] || 0)) + (r['Received By'] ? ' · by ' + esc(r['Received By']) : '') + '</div>' +
        (r['Qty Note'] ? '<div class="note note-red">⚠️ ' + esc(r['Qty Note']) + '</div>' : '') + bar(out, L.length),
        r.old, r['Receipt ID'] ? ['receipt', r['Receipt ID'], t['Ticket ID']] : null);
    }).join('') : '<div class="empty sm">Not received yet</div>';
  if (DR_TAB === 'batteries') body += bats.length ? '<div class="items-mini">' + bats.map(i => itemLine(i, t['Ticket ID'])).join('') + '</div>' : '<div class="empty sm">No batteries</div>';
  if (DR_TAB === 'chargers') body += chgs.length ? '<div class="items-mini">' + chgs.map(i => itemLine(i, t['Ticket ID'])).join('') + '</div>' : '<div class="empty sm">No chargers</div>';
  if (DR_TAB === 'dispatches') body += dsp.length ? dsp.slice().reverse().map(d => recCard(d['Dispatch ID'], '📦 ' + esc(niceDate(d['Dispatch Date'])),
      esc(itemsText(+d['Batteries'] || 0, +d['Chargers'] || 0)),
      '<div class="rec-meta">' + esc([d['Transport'], d['Dispatched By'] && 'by ' + d['Dispatched By'], rupee(d['Charges'])].filter(Boolean).join(' · ') || '—') + '</div>' +
      '<div class="rec-meta muted-txt">' + esc(d['Item IDs']) + '</div>', d['Old'], d['Dispatch ID'] ? ['dispatch', d['Dispatch ID'], t['Ticket ID']] : null)).join('')
    : '<div class="empty sm">Nothing dispatched yet</div>';
  if (DR_TAB === 'feedback') {
    const was = waLog(t);
    body += fbs.length ? fbs.slice().reverse().map(f => recCard(f['Feedback ID'], '⭐ ' + esc(f['Rating']) + ' / 5', esc(f['Time']),
        kv([['Problem Solved', f['Solved']], ['Comment', f['Comment']],
            ['Flag', t['Feedback Flag'] === 'Low' ? '🔴 Low — call pending' : (t['Feedback Flag'] === 'Resolved' ? '✅ Called back' : '')]]), !f['Feedback ID'])).join('')
      : (t['Feedback Asked At'] ? sec('⭐ Feedback', kv([['Asked On', t['Feedback Asked At']], ['Status', 'Waiting for customer']])) : '<div class="empty sm">No feedback yet</div>');
    if (was.length) body += sec('📲 WhatsApp sent (' + was.length + ')', '<div class="timeline">' + was.slice().reverse().map(w =>
      '<div class="tl-item"><div class="tl-head"><b>' + idChip(w.id, !w.id) + ' ' + esc(w.e) + '</b><span>' + esc(w.t) + (w.b ? ' · ' + esc(w.b) : '') + '</span></div></div>').join('') + '</div>');
  }
  if (DR_TAB === 'replacements') body += rpl.length ? rpl.slice().reverse().map(x => recCard(x['Replacement ID'], '🔁 ' + esc(x['Type']),
      '<span class="pill pill-' + ({ 'Pending Approval': 'amber', 'Requested': 'blue', 'Dispatched': 'violet', 'Closed': 'green' }[x['Status']] || 'gray') + '">' + esc(x['Status']) + '</span>',
      '<div class="rec-meta">' + esc([x['Old Model'], x['Warranty'], x['New Serial'] && 'new SN ' + x['New Serial'], x['Dispatch Date'] && 'sent ' + niceDate(x['Dispatch Date'])].filter(Boolean).join(' · ')) + '</div>' +
      '<div class="rec-meta">Old battery: ' + (x['Against Item ID'] ? esc(x['Against Item ID']) + (x['Old Outcome'] ? ' → ' + esc(x['Old Outcome']) : ' · with us') : '<b>not received yet</b>') + '</div>',
      0, ['replacement', x['Replacement ID'], t['Ticket ID']])).join('')
    : '<div class="empty sm">No replacements. Use <b>🔁 Advance Replacement</b> to send a new battery before the old one arrives, or choose "Replace" in an item\'s Repair Report.</div>';
  if (DR_TAB === 'history') body += histList(hist);
  if (DR_TAB === 'overview' || DR_TAB === 'replacements') body += '<div id="tkAr"></div>';   // Advance Replacement cases (alag GAS)
  h += '<div class="dr-tab-body">' + body + '</div>';
  if (!cancelled) h += waSection();
  $('drBody').innerHTML = h;
  if ($('tkAr')) arTicketCases(t['Ticket ID']);
}

/* ---------- CHILD RECORDS (pages) ---------- */
function recHistory(id) { return (CUR.history || []).filter(x => x['Record ID'] === id || x['Item ID'] === id); }
function custLk() { const t = CUR.ticket; return t['Customer ID'] ? lk('customer', t['Customer ID'], '', t['Company Name']) : tv(t['Company Name']); }
function tkLk() { return lk('ticket', CUR.ticket['Ticket ID'], CUR.ticket['Ticket ID']); }
// the record may be newer than the loaded ticket → reload once before giving up
function notFound() {
  if (!REC.retried) { openRecord(REC.type, REC.id, REC.tid, { reload: true, retried: true }); return; }
  $('drBody').innerHTML = '<div class="empty">' + esc(REC.id) + ' was not found on ' + esc(REC.tid) + '</div>';
}

function renderCall() {
  const c = (CUR.calls || []).find(x => x['Call ID'] === REC.id); if (!c) return notFound();
  const all = (CUR.calls || []).slice().reverse(), k = all.indexOf(c), prev = all[k - 1], next = all[k + 1];
  let h = recHead('call', c['Call ID'], c['Result'] ? '<span class="pill pill-blue">' + esc(c['Result']) + '</span>' : '',
    [['Ticket', tkLk()], ['Customer', custLk()], ['Time', tv(c['Time'])], ['Attended By', tv(c['Attended By'])]]);
  h += tabsHtml([['details', 'Details'], ['history', 'History', recHistory(c['Call ID']).length]]);
  let body = '';
  if (DR_TAB === 'details') {
    body += sec('🗒️ Call', kvh([['Notes', tv(c['Notes'])], ['Checks done', tv(c['Checks'])], ['Next follow-up', tv(c['Next Follow-up'])],
      ['Purchase age', tv(c['Purchase Age'])], ['Logged by', tv(c['Logged By'])]]));
    body += sec('↔️ Call sequence on this ticket', kvh([['Call', esc((k + 1) + ' of ' + all.length)],
      ['Previous call', prev ? lk('call', prev['Call ID'], REC.tid, (prev['Call ID'] || 'old') + ' · ' + prev['Time']) : ''],
      ['Follow-up call', next ? lk('call', next['Call ID'], REC.tid, (next['Call ID'] || 'old') + ' · ' + next['Time']) : '']]));
  }
  if (DR_TAB === 'history') body += histList(recHistory(c['Call ID']));
  $('drBody').innerHTML = h + '<div class="dr-tab-body">' + body + '</div>';
}

function renderPickup() {
  const p = (CUR.pickups || []).find(x => x['Pickup ID'] === REC.id); if (!p) return notFound();
  const r = (CUR.receipts || []).find(x => x['Receipt ID'] === p['Receipt ID'] || x['Pickup ID'] === p['Pickup ID']);
  const L = r ? itemsOfReceipt(r) : [];
  let h = recHead('pickup', p['Pickup ID'], pill(p['Status']),
    [['Ticket', tkLk()], ['Customer', custLk()], ['Pickup date', tv(niceDate(p['Pickup Date']))], ['Repair Job', r ? lk('receipt', r['Receipt ID'], REC.tid) : tv('')]]);
  if (can('service') && p['Status'] === 'Arranged' && !isEnded(CUR.ticket['Status']))
    h += '<div class="rp-actions"><button class="btn btn-violet btn-sm" onclick="pickupOpen()">✏️ Edit pickup</button>' +
      '<button class="btn btn-teal btn-sm" data-p="' + esc(p['Pickup ID']) + '" onclick="receiveOpen(this.dataset.p)">📥 Mark Received</button></div>';
  h += tabsHtml([['details', 'Details'], ['related', 'Items received', L.length], ['history', 'History', recHistory(p['Pickup ID']).length]]);
  let body = '';
  if (DR_TAB === 'details') {
    body += sec('📦 Coming in this pickup', kvh([['Batteries', tv(p['Exp Battery Qty'] || 0)], ['Chargers', tv(p['Exp Charger Qty'] || 0)], ['Boxes', tv(p['No. of Boxes'])],
      ['Received', r ? esc(itemsText(+r['Battery Qty'] || 0, +r['Charger Qty'] || 0)) + (r['Qty Note'] ? ' <span class="tag tag-red">⚠️ short</span>' : ' <span class="tag tag-green">✓ matches</span>') : '']]));
    body += sec('🚚 Transport', kvh([['Arranged by', tv(p['Pickup By'])], ['Place', tv(p['Pickup Place'])], ['Transport', tv(p['Transport Name'])], ['LR No', tv(p['LR No'])], ['Tracking', tv(p['Tracking Detail'])],
      ['Pickup Cost', tv(rupee(p['Pickup Cost']))],
      ['Builty', safeUrl(p['Builty URL']) ? '<a class="call-link" href="' + esc(safeUrl(p['Builty URL'])) + '" target="_blank" rel="noopener">📎 View builty</a>' : tv('')],
      ['Saved', tv(p['Created At'] + (p['Created By'] ? ' · ' + p['Created By'] : ''))]]));
  }
  if (DR_TAB === 'related') body += L.length ? '<div class="items-mini">' + L.map(i => itemLine(i, REC.tid)).join('') + '</div>' : '<div class="empty sm">Not received yet</div>';
  if (DR_TAB === 'history') body += histList(recHistory(p['Pickup ID']));
  $('drBody').innerHTML = h + '<div class="dr-tab-body">' + body + '</div>';
}

function renderReceipt() {
  const r = (CUR.receipts || []).find(x => x['Receipt ID'] === REC.id); if (!r) return notFound();
  const L = itemsOfReceipt(r), out = L.filter(isDisp), bats = L.filter(i => i['Item Type'] !== 'Charger'), chgs = L.filter(i => i['Item Type'] === 'Charger');
  const dIds = Array.from(new Set(L.map(i => i['Dispatch ID']).filter(Boolean)));
  const dsp = (CUR.dispatches || []).filter(d => dIds.indexOf(d['Dispatch ID']) !== -1);
  let h = recHead('receipt', r['Receipt ID'], out.length === L.length && L.length ? '<span class="pill pill-green">All dispatched</span>' : '<span class="pill pill-blue">' + (L.length - out.length) + ' in repair</span>',
    [['Ticket', tkLk()], ['Customer', custLk()], ['Pickup', r['Pickup ID'] ? lk('pickup', r['Pickup ID'], REC.tid) : tv('')], ['Received', tv(niceDate(r['Received Date']))]]);
  h += '<div class="dsec">' + bar(out.length, L.length) + '</div>';
  h += tabsHtml([['details', 'Details'], ['batteries', '🔋 Batteries', bats.length], ['chargers', '⚡ Chargers', chgs.length], ['dispatches', 'Dispatches', dsp.length],
    ['history', 'History', recHistory(r['Receipt ID']).length]]);
  let body = '';
  if (DR_TAB === 'details') {
    body += sec('🧰 Received', kvh([['Batteries', tv(r['Battery Qty'] || 0)], ['Battery models', tv(r['Battery Model'])], ['Chargers', tv(r['Charger Qty'] || 0)],
      ['Charger models', tv(r['Charger Model'])], ['Expected', (+r['Exp Battery Qty'] || +r['Exp Charger Qty']) ? esc(itemsText(+r['Exp Battery Qty'] || 0, +r['Exp Charger Qty'] || 0)) : ''],
      ['Received with items', tv(r['Accessories'])], ['Remarks', tv(r['Remarks'])], ['Received by', tv(r['Received By'])]]) +
      (r['Qty Note'] ? '<div class="note note-red" style="margin-top:10px">⚠️ ' + esc(r['Qty Note']) + '</div>' : '') +
      '<button class="btn btn-ghost btn-sm" style="margin-top:10px" data-r="' + esc(r['Receipt ID']) + '" onclick="recvSlip(this.dataset.r)">🖨️ Receiving Slip</button>');
    const pend = L.filter(i => !isDisp(i)), by = {};
    pend.forEach(i => { by[i['Item Status']] = (by[i['Item Status']] || 0) + 1; });
    if (pend.length) body += sec('⏳ Still in repair (' + pend.length + ')', '<div class="rec-meta">' + Object.keys(by).map(k => esc(k) + ': <b>' + by[k] + '</b>').join(' · ') + '</div>');
  }
  if (DR_TAB === 'batteries') body += bats.length ? '<div class="items-mini">' + bats.map(i => itemLine(i, REC.tid)).join('') + '</div>' : '<div class="empty sm">No batteries</div>';
  if (DR_TAB === 'chargers') body += chgs.length ? '<div class="items-mini">' + chgs.map(i => itemLine(i, REC.tid)).join('') + '</div>' : '<div class="empty sm">No chargers</div>';
  if (DR_TAB === 'dispatches') body += dsp.length ? dsp.map(d => recCard(d['Dispatch ID'], '📦 ' + esc(niceDate(d['Dispatch Date'])), esc(itemsText(+d['Batteries'] || 0, +d['Chargers'] || 0)),
      '<div class="rec-meta">' + esc(d['Item IDs']) + '</div>', 0, ['dispatch', d['Dispatch ID'], REC.tid])).join('') : '<div class="empty sm">Nothing dispatched yet</div>';
  if (DR_TAB === 'history') body += histList(recHistory(r['Receipt ID']));
  $('drBody').innerHTML = h + '<div class="dr-tab-body">' + body + '</div>';
}

function renderItem() {
  const it = (CUR.items || []).find(x => x['Item ID'] === REC.id); if (!it) return notFound();
  const log = (CUR.stageLog || []).filter(l => l['Item ID'] === it['Item ID']).reverse();
  const earlier = ((CUR.serialHistory || {})[serialKey(it['Serial No'])] || []);
  let h = recHead('item', it['Item ID'], pill(it['Item Status']),
    [['Ticket', tkLk()], ['Customer', custLk()], ['Repair Job', it['Receipt ID'] ? lk('receipt', it['Receipt ID'], REC.tid) : tv('')],
     ['Dispatch', it['Dispatch ID'] ? lk('dispatch', it['Dispatch ID'], REC.tid) : tv('')]],
    (it['Item Type'] === 'Charger' ? '⚡ ' : '🔋 ') + esc([it['Category'], it['Model']].filter(Boolean).join(' · ')) + (+it['Repeat Count'] ? ' · ' + repeatTag(it['Repeat Count']) : ''));
  const ab = [], done = itemDone(it['Item Status']);
  if (can('repair') && !done) ab.push('<button class="btn btn-primary btn-sm" data-id="' + esc(it['Item ID']) + '" onclick="reportOpen(this.dataset.id)">🧾 ' + (it['Repair Result'] ? 'Edit' : 'Fill') + ' Repair Report</button>');
  if (can('repair') && !done && it['Replacement ID']) ab.push('<button class="btn btn-ghost btn-sm" data-id="' + esc(it['Item ID']) + '" onclick="stockOpen(this.dataset.id)">📦 Move to stock</button>');
  if (can('service')) ab.push('<button class="btn btn-ghost btn-sm" data-id="' + esc(it['Item ID']) + '" onclick="itemEditOpen(this.dataset.id)">✏️ Correct details</button>');
  if (it['Replacement ID']) h += '<div class="note">🔁 Exchanged battery — the customer gets a new one through ' + lk('replacement', it['Replacement ID'], REC.tid) + '. This battery is not sent back: after repair it goes to <b>Refurbished stock</b>, <b>Production</b> or <b>Scrap</b>.</div>';
  if (ab.length) h += '<div class="rp-actions">' + ab.join('') + '</div>';
  const myParts = (CUR.parts || []).filter(p => p['Item ID'] === it['Item ID']);
  h += tabsHtml([['details', 'Details'], ['report', 'Repair Report', it['Repair Result'] ? 1 : 0], ['stages', 'Stage history', log.length], ['visits', 'Earlier visits', earlier.length], ['history', 'History', recHistory(it['Item ID']).length]]);
  let body = '';
  if (DR_TAB === 'details') {
    body += sec('🔋 Item', kvh([['Type', tv(it['Item Type'])], ['Category', tv(it['Category'])], ['Model', tv(it['Model'])],
      ['Made by', it['Model Source'] === 'Other' ? esc('Other company: ' + it['Brand']) : tv(it['Model Source'] || '')],
      ['Serial No', tv(it['Serial No'])], ['Warranty', tv(it['Warranty'])], ['Mfg month', tv(it['Mfg Month'])], ['Batch No', tv(it['Batch No'])]]));
    body += sec('📥 On arrival', kvh([['Received', tv(niceDate(it['Received Date']))], ['Condition', tv(it['Condition'])],
      ['Voltage', it['Voltage'] === '' || it['Voltage'] == null ? tv('') : esc(it['Voltage'] + ' V')], ['Used for', it['Usage Months'] !== '' && it['Usage Months'] != null ? esc(it['Usage Months'] + ' months') : tv('')]]));
    body += sec('🔧 Repair', kvh([['Status', pill(it['Item Status'])], ['Plan date', tv(it['Plan Date'])], ['Fault found', tv(it['Fault Code'])],
      ['Repair cost', tv(rupee(it['Repair Cost']))], ['Problem found', tv(it['Actual Problem Found'])]]));
    if (it['Dispatch ID'] || it['Dispatch Date']) body += sec('📦 Dispatch', kvh([['Dispatch', it['Dispatch ID'] ? lk('dispatch', it['Dispatch ID'], REC.tid) : tv('')],
      ['Date', tv(niceDate(it['Dispatch Date']))], ['Transport', tv(it['Transport (Outward)'])], ['By', tv(it['Dispatched By'])]]));
  }
  if (DR_TAB === 'report') body += it['Repair Result'] ? sec('🧾 Repair Report', kvh([['Result', esc(it['Repair Result'])], ['Root cause', tv(it['Root Cause'])], ['Details', tv(it['Repair Notes'])],
      ['Parts cost', tv(rupee(it['Parts Cost']))], ['Labour', tv(rupee(it['Labour']))], ['Repair cost', '<b>' + tv(rupee(it['Repair Cost'])) + '</b>'], ['By', tv((it['Report By'] || '') + ' · ' + (it['Report At'] || ''))]]) +
      (myParts.length ? '<table class="as-table"><tr><th>ID</th><th>Part</th><th>Qty</th><th>Rate</th><th>Amount</th></tr>' + myParts.map(p => '<tr><td>' + idChip(p['Part Use ID']) + '</td><td>' + esc(p['Part']) + '</td><td>' + esc(p['Qty']) +
        '</td><td>' + esc(rupee(p['Rate'])) + '</td><td>' + esc(rupee(p['Amount'])) + '</td></tr>').join('') + '</table>' : '<div class="muted-sm">No parts used</div>') +
      bmsChangeHtml(myParts))
    : '<div class="empty sm">No repair report yet' + (can('repair') && !isChg(it['Item Type']) ? ' — fill it before ' + esc(STAGES[STAGES.length - 1]) : '') + '</div>';
  if (DR_TAB === 'stages') body += log.length ? '<div class="timeline">' + log.map(l =>
      '<div class="tl-item"><div class="tl-head"><b>' + idChip(l['Log ID'], !l['Log ID']) + ' ' + esc(l['Event']) + '</b><span>' + esc(l['Time']) + ' · ' + esc(l['By']) + '</span></div>' +
      (l['Plan Date'] ? '<div class="muted-sm">Plan date ' + esc(l['Plan Date']) + '</div>' : '') + '</div>').join('') + '</div>' : '<div class="empty sm">No stage changes yet</div>';
  if (DR_TAB === 'visits') body += earlier.length ? '<div class="note">🔁 This serial number came to service ' + earlier.length + ' time(s) before</div>' + earlier.map(e =>
      recCard(e.itemId, esc(niceDate(e.received)), pill(e.status), '<div class="rec-meta">Ticket ' + esc(e.ticketId) + (e.fault ? ' · Fault: ' + esc(e.fault) : '') + '</div>', 0, ['item', e.itemId, e.ticketId])).join('')
    : '<div class="empty sm">' + (it['Serial No'] ? 'First visit of this serial number' : 'No serial number entered') + '</div>';
  if (DR_TAB === 'history') body += histList(recHistory(it['Item ID']));
  $('drBody').innerHTML = h + '<div class="dr-tab-body">' + body + '</div>';
}

function renderDispatch() {
  const d = (CUR.dispatches || []).find(x => x['Dispatch ID'] === REC.id); if (!d) return notFound();
  const L = (CUR.items || []).filter(i => i['Dispatch ID'] === d['Dispatch ID']);
  const rIds = String(d['Receipt IDs'] || '').split(/\s*,\s*/).filter(Boolean);
  let h = recHead('dispatch', d['Dispatch ID'], '<span class="pill pill-green">' + esc(itemsText(+d['Batteries'] || 0, +d['Chargers'] || 0)) + '</span>',
    [['Ticket', tkLk()], ['Customer', custLk()], ['Repair Job', rIds.length ? rIds.map(x => lk('receipt', x, REC.tid)).join(' ') : tv('')], ['Date', tv(niceDate(d['Dispatch Date']))]]);
  h += '<div class="rp-actions"><button class="btn btn-primary btn-sm" onclick="dispChallan()">🧾 Challan</button>' +
    (d['Dispatch ID'] && can('dispatch') ? '<button class="btn btn-violet btn-sm" onclick="dispEditOpen()">✏️ Edit transport</button>' : '')   // jo dispatch karta hai wahi transport badle (Service, Repair, Admin) + '</div>';
  h += tabsHtml([['details', 'Details'], ['items', 'Items', L.length], ['history', 'History', recHistory(d['Dispatch ID']).length]]);
  let body = '';
  if (DR_TAB === 'details') body += sec('📦 Dispatch', kvh([['Dispatched by', tv(d['Dispatched By'])], ['Transport', tv(d['Transport'])], ['LR No', tv(d['LR No'])], ['Tracking', tv(d['Tracking Detail'])], ['Charges', tv(rupee(d['Charges']))],
      ['Address', tv(d['Address'])], ['Problem found', tv(d['Problem Found'])], ['Remarks', tv(d['Remarks'])], ['Saved', tv(d['Created At'])]]));
  if (DR_TAB === 'items') body += L.length ? '<div class="items-mini">' + L.map(i => itemLine(i, REC.tid)).join('') + '</div>' : '<div class="rec-meta">' + esc(d['Item IDs']) + '</div>';
  if (DR_TAB === 'history') body += histList(recHistory(d['Dispatch ID']));
  $('drBody').innerHTML = h + '<div class="dr-tab-body">' + body + '</div>';
}

function renderFeedback() {
  const f = (CUR.feedback || []).find(x => x['Feedback ID'] === REC.id); if (!f) return notFound();
  const h = recHead('feedback', f['Feedback ID'], '<span class="pill pill-' + (+f['Rating'] <= 2 ? 'red' : 'green') + '">' + esc(f['Rating']) + ' / 5</span>',
    [['Ticket', tkLk()], ['Customer', custLk()], ['Given', tv(f['Time'])], ['Solved', tv(f['Solved'])]]);
  $('drBody').innerHTML = h + sec('⭐ Feedback', kvh([['Comment', tv(f['Comment'])]]));
}

/* ---------- CUSTOMER ---------- */
function renderCustomer() {
  const c = CUST.customer, T = CUST.tickets || [], I = CUST.items || [], F = CUST.feedback || [];
  const bats = I.filter(i => i['Item Type'] !== 'Charger').length, open = T.filter(t => !isEnded(t['Status'])).length;
  let h = recHead('customer', c['Customer ID'], open ? '<span class="pill pill-blue">' + open + ' open</span>' : '',
    [['Phone', c['Phone'] ? '<a href="tel:' + esc(c['Phone']) + '">' + esc(c['Phone']) + '</a>' : tv('')], ['City', tv([c['City'], c['State']].filter(Boolean).join(', '))],
     ['Tickets', esc(T.length)], ['Items serviced', esc(I.length + ' (' + bats + ' batteries)')]], esc(c['Company Name'] + (c['Contact Person'] ? ' · ' + c['Contact Person'] : '')));
  h += tabsHtml([['details', 'Details'], ['tickets', 'Tickets', T.length], ['items', 'Items', I.length], ['feedback', 'Feedback', F.length]]);
  let body = '';
  if (DR_TAB === 'details') body += sec('👤 Customer', kvh([['Company', tv(c['Company Name'])], ['Contact person', tv(c['Contact Person'])], ['Phone', tv(c['Phone'])],
      ['City / State', tv([c['City'], c['State']].filter(Boolean).join(', '))], ['Customer type', tv(c['Customer Type'])], ['Dealer', tv(c['Dealer'])],
      ['Customer since', tv(c['Created At'])], ['Last ticket', tv(c['Last Ticket At'])]]));
  if (DR_TAB === 'tickets') body += T.map(t => recCard(t['Ticket ID'], esc(t['Complaint'] || '—'), pill(t['Status']),
      '<div class="rec-meta">' + esc([niceDate(t['Created At']), +t['Total Items'] ? t['Total Items'] + ' items' : '', t['Outcome']].filter(Boolean).join(' · ')) + '</div>',
      0, ['ticket', t['Ticket ID'], t['Ticket ID']])).join('') || '<div class="empty sm">No tickets</div>';
  if (DR_TAB === 'items') body += I.length ? '<div class="items-mini">' + I.slice().reverse().map(i => itemLine(i, i['Ticket ID'])).join('') + '</div>' : '<div class="empty sm">No items</div>';
  if (DR_TAB === 'feedback') body += F.length ? F.map(f => recCard(f['Feedback ID'], '⭐ ' + esc(f['Rating']) + ' / 5', esc(f['Ticket ID']),
      '<div class="rec-meta">' + esc(f['Comment'] || '—') + '</div>', !f['Feedback ID'])).join('') : '<div class="empty sm">No feedback</div>';
  $('drBody').innerHTML = h + '<div class="dr-tab-body">' + body + '</div>';
}

/* ---------- GLOBAL SEARCH (topbar) ---------- */
// type karte hi: Repair Board / Dispatch ki list filter (Enter = record kholo, pehle jaisa)
function gSearchType(v) {
  const q = String(v || '').trim();
  if (CURRENT === 'board') { BRD_Q = q.toLowerCase(); boardRender(); }
  else if (CURRENT === 'dispatch' && $('dSearch')) { $('dSearch').value = q; dispRender(); }
}
async function gSearch() {
  let q = $('gSearch').value.trim();
  if (!q) return;
  // chhota number: 764 → LTX-R-0764 · 764-1 → LTX-R-0764-01
  const pad = (n, w) => ('0000' + n).slice(-Math.max(w, String(+n).length));
  let m = q.match(/^(\d{1,4})$/); if (m) q = 'LTX-R-' + pad(m[1], 4);
  m = q.match(/^(\d{1,4})-(\d{1,2})$/); if (m) q = 'LTX-R-' + pad(m[1], 4) + '-' + pad(m[2], 2);
  let r;
  try { r = await api({ action: 'findRecord', q }); } catch (e) { return; }
  if (!r || !r.ok) return toast('🔎 ' + ((r && r.msg) || 'Nothing found'));
  $('gSearch').blur(); $('gSearch').value = ''; gSearchType('');
  if (r.type === 'serial') return modalOpen('🔎 Serial ' + q + ' — ' + r.matches.length + ' visits',
    r.matches.map(m => recCard(m.itemId, esc(niceDate(m.received)) + ' · ' + esc(m.model || ''), pill(m.status), '<div class="rec-meta">Ticket ' + esc(m.ticketId) + '</div>', 0, ['item', m.itemId, m.ticketId])).join('') +
    '<div class="muted-sm">Click a visit to open it.</div>');
  modalClose();
  openRecord(r.type, r.id, r.ticketId, { fresh: true });
}

/* ---------- RECORDS SCREEN ---------- */
const REC_LISTS = {
  customers: { label: '👤 Customers', type: 'customer', id: 'Customer ID',
    cols: [['Customer', r => esc(r['Company Name'])], ['Contact', r => esc([r['Contact Person'], r['Phone']].filter(Boolean).join(' · '))],
           ['City', r => esc(r['City'])], ['Tickets', r => esc(r['Total Tickets'])], ['Last ticket', r => esc(niceDate(r['Last Ticket At']))]] },
  calls: { label: '📞 Calls', type: 'call', id: 'Call ID',
    cols: [['Ticket', r => esc(r['Ticket ID'])], ['Customer', r => esc(r['Customer'])], ['By', r => esc(r['Attended By'] || r['Logged By'])],
           ['Notes', r => esc(String(r['Notes'] || '').substring(0, 80))], ['Time', r => esc(r['Time'])]] },
  pickups: { label: '🚚 Pickups', type: 'pickup', id: 'Pickup ID',
    cols: [['Ticket', r => esc(r['Ticket ID'])], ['Customer', r => esc(r['Customer'])], ['Coming', r => esc((+r['Exp Battery Qty'] || +r['Exp Charger Qty']) ? itemsText(+r['Exp Battery Qty'] || 0, +r['Exp Charger Qty'] || 0) : '—')],
           ['Transport', r => esc([r['Transport Name'], r['LR No']].filter(Boolean).join(' · '))], ['Status', r => pill(r['Status'])]] },
  receipts: { label: '🧰 Repair Jobs', type: 'receipt', id: 'Receipt ID',
    cols: [['Ticket', r => esc(r['Ticket ID'])], ['Customer', r => esc(r['Customer'])], ['Received', r => esc(niceDate(r['Received Date']))],
           ['Items', r => esc(itemsText(+r['Battery Qty'] || 0, +r['Charger Qty'] || 0))], ['Pickup', r => esc(r['Pickup ID'])]] },
  items: { label: '🔋 Items', type: 'item', id: 'Item ID',
    cols: [['Item', r => esc((r['Item Type'] === 'Charger' ? '⚡ ' : '🔋 ') + [r['Category'], r['Model']].filter(Boolean).join(' · '))], ['Serial', r => esc(r['Serial No'])],
           ['Customer', r => esc(r['Customer'])], ['Repair Job', r => esc(r['Receipt ID'])], ['Status', r => pill(r['Item Status'])]] },
  callbacks: { label: '📞 Call-backs', type: 'ticket', id: 'Callback ID', open: 'Ticket ID',
    cols: [['Ticket', r => esc(r['Ticket ID'])], ['Customer', r => esc([r['Customer'], r['Phone']].filter(Boolean).join(' · '))], ['When', r => esc(r['Preferred Time'])],
           ['Asked', r => esc(String(r['Requested At']).substring(0, 16))], ['Status', r => pill(r['Status'] === 'Open' ? 'Open' : 'Done')]] },
  replacements: { label: '🔁 Replacements', type: 'replacement', id: 'Replacement ID',
    cols: [['Ticket', r => esc(r['Ticket ID'])], ['Customer', r => esc(r['Customer'])], ['Battery', r => esc([r['Old Model'], r['New Serial'] && '→ ' + r['New Serial']].filter(Boolean).join(' '))],
           ['Old battery', r => esc(r['Against Item ID'] ? (r['Old Outcome'] || 'with us') : 'not received')], ['Status', r => pill(r['Status'])]] },
  stock: { label: '♻️ Refurb stock', type: 'item', id: 'Stock ID', open: 'Item ID',
    cols: [['Battery', r => esc([r['Category'], r['Model']].filter(Boolean).join(' · '))], ['Serial', r => esc(r['Serial No'])], ['From', r => esc(r['Item ID'])],
           ['Added', r => esc(niceDate(r['Added At']))], ['Status', r => pill(r['Status']) + (r['Issued RPL'] ? ' ' + esc(r['Issued RPL']) : '')]] },
  parts: { label: '🔩 Parts used', type: 'item', id: 'Part Use ID', open: 'Item ID',
    cols: [['Part', r => esc(r['Part'])], ['Qty', r => esc(r['Qty'])], ['Amount', r => esc(rupee(r['Amount']))], ['Item', r => esc(r['Item ID'])], ['Customer', r => esc(r['Customer'])]] },
  dispatches: { label: '📦 Dispatches', type: 'dispatch', id: 'Dispatch ID',
    cols: [['Ticket', r => esc(r['Ticket ID'])], ['Customer', r => esc(r['Customer'])], ['Date', r => esc(niceDate(r['Dispatch Date']))],
           ['Items', r => esc(itemsText(+r['Batteries'] || 0, +r['Chargers'] || 0))], ['Transport', r => esc(r['Transport'])]] }
};
let REC_TYPE = 'customers', REC_ROWS = {}, REC_LIMIT = 100;
function openRecords() {
  $('recAddStock').hidden = !(REC_TYPE === 'stock' && can('repair'));
  $('recTabs').innerHTML = Object.keys(REC_LISTS).map(k => '<button class="chip' + (k === REC_TYPE ? ' active' : '') + '" data-k="' + k + '" onclick="recSetType(this.dataset.k)">' + REC_LISTS[k].label + '</button>').join('');
  recLoad(false);
}
function recSetType(k) { REC_TYPE = k; REC_LIMIT = 100; $('recSearch').value = ''; openRecords(); }
async function recLoad(force) {
  const k = REC_TYPE, ck = 'rec_' + k, c = cacheGet(ck);
  if (!force && c && c.fresh) { REC_ROWS[k] = c.val; return recRender(); }
  if (c) { REC_ROWS[k] = c.val; recRender(); } else $('recList').innerHTML = '<div class="skeleton sk-block"></div><div class="skeleton sk-block"></div>';
  try {
    const r = await api({ action: 'listRecords', type: k });
    if (r && r.ok) { REC_ROWS[k] = r.rows; cacheSet(ck, r.rows); if (k === REC_TYPE) recRender(); }
    else if (!c) $('recList').innerHTML = '<div class="empty">' + esc((r && r.msg) || 'Could not load') + '</div>';
  } catch (e) { if (!c && e !== 'auth') $('recList').innerHTML = '<div class="empty">Network error ❌</div>'; }
}
function recRender() {
  const L = REC_LISTS[REC_TYPE], q = $('recSearch').value.trim().toLowerCase();
  let rows = REC_ROWS[REC_TYPE] || [];
  if (q) rows = rows.filter(r => Object.keys(r).some(k => String(r[k]).toLowerCase().indexOf(q) !== -1));
  $('recCount').textContent = rows.length + ' record' + (rows.length === 1 ? '' : 's');
  if (!rows.length) { $('recList').innerHTML = '<div class="empty">No records</div>'; return; }
  const show = rows.slice(0, REC_LIMIT);
  $('recList').innerHTML = '<div class="rl"><div class="rl-row rl-head"><span>ID</span>' + L.cols.map(c => '<span>' + c[0] + '</span>').join('') + '</div>' +
    show.map(r => { const own = REC_TYPE === 'stock' && !r['Item ID']; return '<div class="rl-row rec-click" data-t="' + L.type + '" data-i="' + esc(r[L.open || L.id] || '') + '" data-k="' + esc(r['Ticket ID'] || '') + '" data-s="' + esc(own ? r['Stock ID'] : '') + '" onclick="' + (own ? 'stockView(this.dataset.s)' : 'lkGo(this,event)') + '">' +
      '<span>' + idChip(r[L.id], !r[L.id]) + '</span>' + L.cols.map(c => '<span data-l="' + c[0] + '">' + (c[1](r) || '—') + '</span>').join('') + '</div>'; }).join('') + '</div>' +
    (rows.length > REC_LIMIT ? '<button class="btn btn-ghost btn-block" onclick="REC_LIMIT += 200; recRender()">Show more (' + (rows.length - REC_LIMIT) + ')</button>' : '');
}
