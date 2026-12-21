/* SERVICE — New ticket · core.js ke globals use karta hai · index.html me isi order me load */

/* ============================================================
   PHASE 1 — NEW TICKET
   ============================================================ */
function openNew() { newReset(); }

function dealerList() { const l = M().dealer || []; return l.length ? l : (CONFIG.SCOOTY_BRANDS || []); }
function brandOptions() {
  const sel = $('n_brand'), cur = sel.value;
  sel.innerHTML = '<option value="">-- Select dealer (optional) --</option>' +
    dealerList().map(b => '<option' + (b === cur ? ' selected' : '') + '>' + esc(b) + '</option>').join('');
}
function dealerAddToggle(show) {
  $('dealerAddRow').style.display = show ? 'flex' : 'none';
  if (show) { $('n_dealerNew').value = ''; $('n_dealerNew').focus(); }
}
function dealerSelect(v) {
  const o = Array.from($('n_brand').options).find(x => x.value.toLowerCase() === v.toLowerCase());
  if (o) $('n_brand').value = o.value;
  return !!o;
}
async function dealerAdd(btn) {
  const v = $('n_dealerNew').value.trim();
  if (!v) return toast('⚠️ Enter dealer name');
  if (dealerSelect(v)) { dealerAddToggle(false); return toast('ℹ️ "' + v + '" is already in the list — selected'); }
  const r = await run({ action: 'addDealer', value: v }, btn);
  if (!r) return;
  MASTERS = r.masters; cacheSet('masters', MASTERS);
  brandOptions(); dealerSelect(v); dealerAddToggle(false);
  toast('✅ Dealer "' + v + '" added');
}

function newSelects() {
  brandOptions();
  const keep = id => $(id).value;
  const cpl = keep('n_complaint'), st = keep('n_state'), ct = keep('n_ctype'), src = keep('n_source');
  $('n_complaint').innerHTML = optList(M().complaint, cpl, '-- Select complaint (optional) --');
  $('n_state').innerHTML = optList(CONFIG.STATES || [], st, '-- Select state --');
  $('n_ctype').innerHTML = optList(M().customerType, ct, '-- Select --');
  $('n_source').innerHTML = optList(M().source, src, '-- Select --');
}
function newReset() {
  ['n_company', 'n_person', 'n_phone', 'n_brand', 'n_city', 'n_state', 'n_complaint', 'n_ctype', 'n_source',
   'n_vehicle', 'n_invoice', 'n_pdate', 'n_expB', 'n_expC', 'n_assign'].forEach(id => { if ($(id)) $(id).value = ''; });
  $('n_phoneInfo').style.display = 'none'; $('n_phoneInfo').innerHTML = '';
  newSelects();
  ensureMasters().then(newSelects);
  dealerAddToggle(false);
  document.querySelectorAll('#n_sentSeg button').forEach(b => b.classList.remove('on'));
  newAssignFill(); if (!STF.loaded) staffLoad().then(newAssignFill);   // v13
  newSourceChange();
  $('newForm').style.display = 'block'; $('newSuccess').style.display = 'none';
}

async function ticketCreate() {
  const v = id => $(id).value.trim();
  const d = { action: 'createTicket', company: v('n_company'), person: v('n_person'), phone: v('n_phone'), brand: v('n_brand'),
    city: v('n_city'), state: v('n_state'), complaint: v('n_complaint'), customerType: v('n_ctype'), source: v('n_source'),
    vehicle: v('n_vehicle'), invoice: v('n_invoice'), purchaseDate: v('n_pdate'), expB: v('n_expB'), expC: v('n_expC'),
    batterySent: segVal('n_sentSeg') };
  const walkIn = isWalkIn(d.source);
  if (walkIn) { d.batterySent = 'Yes'; d.expB = ''; d.expC = ''; }
  if (!d.company || !d.person || !d.phone) return toast('⚠️ Please fill all required fields');
  if (!/^\d{10}$/.test(d.phone)) return toast('⚠️ Phone must be 10 digits');
  if (d.purchaseDate && d.purchaseDate > todayStr()) return toast('⚠️ Purchase date cannot be in the future');
  if (!d.batterySent) return toast('⚠️ Select whether the items have been sent');
  const asTo = $('n_assign') ? $('n_assign').value : '';
  const r = await run(d, $('n_submit'));
  if (!r) return;
  // v13 — assign to a Service person straight away (ticket is already saved even if this fails)
  if (asTo) { const a = await run({ action: 'assignTicket', ticketId: r.id, empId: asTo }); if (a && a.to) toast('✅ ' + r.id + ' created → ' + a.to.name); }
  if (walkIn) { newReset(); toast('✅ ' + r.id + ' created — now enter the items'); return walkInReceive(r.id); }
  afterChange();
  $('newForm').style.display = 'none'; $('newSuccess').style.display = 'block';
  $('newId').textContent = r.id; $('newOpenBtn').dataset.id = r.id;
  $('newCust').innerHTML = (r.customerId ? 'Customer ' + idChip(r.customerId) + (r.newCustomer ? ' <span class="tag">new customer</span>' : ' <span class="tag">existing customer</span>') : '') +
    (r.account && r.account.id ? ' · Account <b>' + esc(r.account.name) + '</b> ' + erpCustLink(d.phone, r.account.name) : '');
  const wa = $('newWa'), url = waUrl(d.phone, waFill((CONFIG.WA_TEMPLATES || {}).created,
    { name: d.person, id: r.id, link: trackLink({ 'Ticket ID': r.id, 'Track Code': r.code }) }));
  wa.dataset.t = r.id; wa.dataset.e = 'created';
  if (url) { wa.href = url; wa.style.display = ''; } else wa.style.display = 'none';
  window.scrollTo(0, 0);
}
function openTicketFromNew(id) { go('tickets'); drawerOpen(id); }

// phone typed → earlier tickets of this customer + fill the empty fields from the last one
let _phoneSeq = 0;
async function phoneCheck() {
  const ph = $('n_phone').value.replace(/\D/g, ''), box = $('n_phoneInfo'), seq = ++_phoneSeq;
  if (ph.length !== 10) { box.style.display = 'none'; box.innerHTML = ''; return; }
  let r;
  try { r = await api({ action: 'lookupPhone', phone: ph }); } catch (e) { return; }
  if (seq !== _phoneSeq || !r || !r.ok) return;
  if (!r.count) { box.style.display = 'none'; box.innerHTML = ''; return; }
  const L = r.last || {}, filled = [];
  const fill = (id, v) => { if (v && !$(id).value) { $(id).value = v; if ($(id).value === v) filled.push(id); } };
  fill('n_company', L.company); fill('n_person', L.person); fill('n_city', L.city); fill('n_vehicle', L.vehicle);
  fill('n_state', L.state); fill('n_ctype', L.customerType);
  if (L.dealer && !$('n_brand').value && dealerSelect(L.dealer)) filled.push('n_brand');
  box.innerHTML = '<div class="note">🔁 <b>Repeat customer</b>' + (r.customerId ? ' ' + idChip(r.customerId) : '') + ' — ' + r.count + ' earlier ticket' + (r.count > 1 ? 's' : '') +
    '. Last: <b>' + esc(L.id) + '</b> (' + esc(L.status) + ', ' + esc(niceDate(L.created)) + ').' + (filled.length ? ' Empty fields filled from it — please check.' : '') + '</div>' +
    ((r.open || []).length ? '<div class="note note-red">⚠️ Open ticket already: ' + r.open.map(o => '<b>' + esc(o.id) + '</b> (' + esc(o.status) + (o.complaint ? ' · ' + esc(o.complaint) : '') + ')').join(', ') +
      ' — check it before creating a new one.</div>' : '');
  box.style.display = 'block';
}

/* ---------- Walk-in (existing Service app se) ---------- */
function isWalkIn(v) { return /walk/i.test(String(v || '')); }
function newSourceChange() {
  const w = isWalkIn($('n_source').value);
  document.querySelectorAll('.n-notwalk').forEach(el => { el.style.display = w ? 'none' : ''; });
  $('n_walkNote').style.display = w ? '' : 'none';
  $('n_submit').textContent = w ? 'Create & Receive Items →' : 'Create Ticket ✓';
}
async function walkInReceive(id) {
  go('tickets');
  await drawerOpen(id);
  if (CUR && CUR.ticket && CUR.ticket['Ticket ID'] === id) receiveOpen();
}
