/* SERVICE — User-based work (Staff) · core.js ke globals use karta hai · index.html me isi order me load */

/* ============================================================
   v13 — USER-BASED WORK (backend: Staff.gs)
   Suite login (role) → "Who are you?" → apna naam + PIN → apna portal
   Ticket → Service staff · Repair item → Repair staff · Attendant sees everyone's work
   Staff tab khaali ho to app pehle jaisa chalta hai
   ============================================================ */
const STF = { list: [], need: false, loaded: false };
const ROLE_TXT = { attendant: 'Call Attendant', service: 'Service Team', repair: 'Repair Team', admin: 'Admin' };
function me() { try { return JSON.parse(sessionStorage.getItem('hub_staff') || 'null'); } catch (e) { return null; } }
function setMe(m) { try { if (m) sessionStorage.setItem('hub_staff', JSON.stringify(m)); else sessionStorage.removeItem('hub_staff'); } catch (e) {} }
const staffOf = r => STF.list.filter(s => s.role === r && s.active !== false);
const initials = n => String(n || '?').trim().split(/\s+/).slice(0, 2).map(w => w.charAt(0)).join('').toUpperCase();

async function staffLoad() {
  try {
    const r = await api({ action: 'getStaff' });
    if (r && r.ok) { STF.list = r.staff || []; STF.need = !!r.need; STF.loaded = true; setMe(r.me || null); return r; }   // Suite login se naam server pe pehle se set ho to wahi
  } catch (e) {}
  return null;
}
// enterApp → pehle naam (agar is role ke staff hain), phir pehla screen
async function staffBoot(first) {
  const r = await staffLoad();
  sbRoleRender();
  if (r && r.need && !r.me && !(await staffSso())) return staffPick();
  sbRoleRender();
  go(first);
}
const suiteSso = app => { try { const m = JSON.parse(sessionStorage.getItem('suite_staffs') || '{}'); if (m && m[app]) return m[app]; const s = JSON.parse(sessionStorage.getItem('suite_staff') || 'null'); return s && s.app === app ? s : null; } catch (e) { return null; } };   // Suite login (person session: har app ka pass)   // Suite login pe chuna hua naam
async function staffSso() {
  const s = suiteSso('SERVICE'); if (!s) return false;
  const r = await api({ action: 'staffLogin', empId: s.id, sso: s.token, dev: devName() }).catch(() => null);
  if (!r || !r.ok) return false;
  setMe(r.me); wipeMem(); return true;
}
let SB_AV = '';
function sbRoleRender() {
  const R = CONFIG.ROLES[role()] || {}, m = me(), av = document.querySelector('.sb-av');
  if (av) { if (!SB_AV) SB_AV = av.innerHTML; av.innerHTML = m ? '<span class="sb-ini">' + esc(initials(m.name)) + '</span>' : SB_AV; av.classList.toggle('is-me', !!m); }
  $('sbRole').innerHTML = m
    ? '<b title="' + esc(m.name) + '">' + esc(m.name) + '</b><span title="' + esc(R.label || '') + '">' + esc(m.id) + (IN_SUITE ? '' : ' · <button type="button" class="sb-switch" title="Another person on this computer" onclick="staffSwitch()">Switch</button>') + '</span>'   // Suite me banda Emp ID login se tay — Switch nahi
    : '<b>' + esc(R.label || '') + '</b><span>' + esc(sessionStorage.getItem('hub_user') || '') + '</span>';
}
// server bola "pehle naam chuno" (jsonp / apiPost hook)
function staffNeed(msg) {
  setMe(null);
  if ($('staffPick') && $('staffPick').classList.contains('show')) return;
  toast('👤 ' + (msg || 'Pick your name first'));
  staffLoad().then(staffPick);
}
function staffPick() {
  let ov = $('staffPick');
  if (!ov) { ov = document.createElement('div'); ov.id = 'staffPick'; ov.className = 'sp-ov'; document.body.appendChild(ov); }
  const L = staffOf(role()), R = CONFIG.ROLES[role()] || {};
  ov.innerHTML = '<div class="sp-box" role="dialog" aria-modal="true" aria-labelledby="spTitle">' +
    '<div class="sp-head"><img src="../assets/logo.png" alt="Litpax" height="24"><span>' + esc(R.label || 'Service Hub') + '</span></div>' +
    '<h2 id="spTitle">Who is working?</h2><p class="sp-sub">Pick your name, then enter your PIN.</p>' +
    (L.length ? '<div class="sp-grid">' + L.map(s => '<button type="button" class="sp-card" data-id="' + esc(s.id) + '" onclick="staffPin(this.dataset.id)">' +
      '<span class="sp-ini">' + esc(initials(s.name)) + '</span><b>' + esc(s.name) + '</b><small>' + esc(s.id) + '</small></button>').join('') + '</div>'
      : '<div class="empty">No active people in this team. Ask the admin to add them in Suite → Org Setup.</div>') +
    '<div id="spPin"></div>' +
    '<div style="margin-top:16px;text-align:right"><button type="button" class="btn btn-ghost" onclick="logout()">Sign out</button></div></div>';
  ov.classList.add('show');
  const f = ov.querySelector('.sp-card'); if (f) f.focus();
}
function staffPin(id) {
  const s = STF.list.find(x => x.id === id); if (!s) return;
  document.querySelectorAll('.sp-card').forEach(c => c.classList.toggle('on', c.dataset.id === id));
  $('spPin').innerHTML = '<div class="sp-pin"><label for="spPinIn">PIN for <b>' + esc(s.name) + '</b></label>' +
    '<div class="sp-row"><input id="spPinIn" type="password" inputmode="numeric" autocomplete="off" maxlength="16" placeholder="••••" ' +
    'onkeydown="if(event.key===\'Enter\')staffEnter(\'' + esc(id) + '\')">' +
    '<button type="button" id="spGo" class="btn btn-primary" onclick="staffEnter(\'' + esc(id) + '\')">Enter</button></div></div>';
  $('spPinIn').focus();
}
async function staffEnter(id) {
  const pin = $('spPinIn').value.trim();
  if (!pin) return toast('⚠️ Enter your PIN');
  const r = await run({ action: 'staffLogin', empId: id, pin, dev: devName() }, $('spGo'));
  if (!r) { $('spPinIn').value = ''; $('spPinIn').focus(); return; }
  setMe(r.me);
  $('staffPick').classList.remove('show');
  sbRoleRender(); wipeMem(); afterChange();
  tkFilter = defaultTkFilter(); BRD_MINE = role() === 'repair';
  toast('👋 Welcome, ' + r.me.name);
  go(CURRENT && SCREENS[CURRENT] ? CURRENT : CONFIG.ROLES[role()].nav[0]);
}
async function staffSwitch() {
  await api({ action: 'staffLogout' }).catch(() => {});
  setMe(null); wipeMem(); toggleSidebar(false);
  await staffLoad(); sbRoleRender(); staffPick();
}

/* ---------- assign: ticket → Service · item → Repair ---------- */
function staffOptions(r, selId, ph) {
  return '<option value="">' + esc(ph || '— Not assigned —') + '</option>' +
    staffOf(r).map(s => '<option value="' + esc(s.id) + '"' + (s.id === selId ? ' selected' : '') + '>' + esc(s.name + ' · ' + s.id) + '</option>').join('');
}
const whoTag = (name, empty) => name ? '<span class="who" title="Assigned to ' + esc(name) + '"><i>' + esc(initials(name)) + '</i><b>' + esc(name) + '</b></span>'
  : (empty ? '<span class="who who-none">' + esc(empty) + '</span>' : '');

function assignTicketOpen(id) {
  const t = (CUR && CUR.ticket && CUR.ticket['Ticket ID'] === id) ? CUR.ticket : (TK.find(x => x['Ticket ID'] === id) || { 'Ticket ID': id });
  if (!staffOf('service').length) return toast('⚠️ No Service staff yet — admin adds them in Suite → Org Setup');
  modalOpen('👤 Assign ' + id,
    '<div class="muted-sm" style="margin:0 0 14px">' + esc([t['Company Name'], t['Complaint']].filter(Boolean).join(' · ')) +
      (t['Assigned To'] ? '<br>Now with <b>' + esc(t['Assigned To']) + '</b>' : '') + '</div>' +
    '<div class="form-grid"><div class="fg full"><label>Service person</label><select id="as_to">' + staffOptions('service', String(t['Assigned ID'] || '').toUpperCase()) + '</select></div>' +
    '<div class="fg full"><label>Note <span class="opt">(optional)</span></label><input id="as_note" maxlength="200" placeholder="e.g. customer speaks Haryanvi"></div></div>' +
    '<button class="btn btn-primary btn-block" data-id="' + esc(id) + '" onclick="assignTicketSave(this)">Save ✓</button>');
}
async function assignTicketSave(btn) {
  const id = btn.dataset.id, r = await run({ action: 'assignTicket', ticketId: id, empId: $('as_to').value, note: $('as_note').value.trim() }, btn);
  if (!r) return;
  modalClose();
  toast(r.same ? 'ℹ️ No change' : (r.to ? '✅ ' + id + ' → ' + r.to.name : '✅ ' + id + ' unassigned'));
  const t = TK.find(x => x['Ticket ID'] === id);
  if (t && !r.same) { t['Assigned To'] = r.to ? r.to.name : ''; t['Assigned ID'] = r.to ? r.to.id : ''; }
  afterChange();
  if (CURRENT === 'tickets') tkRender();
  if ($('drawer').classList.contains('open')) drawerReload();
}

/* ---------- tickets: Mine / Unassigned ---------- */
function isMine(t) {
  const m = me(); if (!m) return false;
  if (role() === 'attendant') return String(t['Created By'] || '').toLowerCase() === m.name.toLowerCase();
  return String(t['Assigned ID'] || '').toUpperCase() === m.id;
}
function defaultTkFilter() { return me() && role() === 'service' ? 'mine' : 'open'; }

/* ---------- repair board: Mine / All ---------- */
let BRD_MINE = role() === 'repair';
function brdSetMine(v) { BRD_MINE = !!v; boardRender(); }
const itMine = it => { const m = me(); return !!m && it.assignedId === m.id; };
async function boardAssign(itemId, empId, sel) {
  const r = await run({ action: 'assignItems', itemIds: JSON.stringify([itemId]), empId });
  if (!r) { boardRender(); return; }
  const it = boardItems.find(x => x.itemId === itemId);
  if (it) { it.assignedTo = r.to ? r.to.name : ''; it.assignedId = r.to ? r.to.id : ''; }
  cacheSet('board_items', boardItems); cacheDel('tracker'); cacheDel('tickets');
  toast(r.to ? '✅ ' + itemId + ' → ' + r.to.name : '✅ ' + itemId + ' unassigned');
  boardRender();
}

/* ---------- admin: Masters → Staff ---------- */
function staffCard() {
  return '';                                                 // Masters → Staff hataya — Staff ab Suite → Org Setup (role + login/PIN) aur Suite → Settings → Staff (Inactive, Sales Name) se
  if (!can('admin')) return '';
  const L = STF.list.slice().sort((a, b) => (a.role + a.name).localeCompare(b.role + b.name));
  return '<div class="card mst-card stf-card"><div class="card-head"><span>👥 Staff <b class="count">' + L.filter(s => s.active !== false).length + '</b></span>' +
    '<button class="btn btn-primary btn-sm" onclick="staffEditOpen(\'\')">＋ Add person</button></div>' +
    '<div class="mst-sub">People inside each team. After the Suite login they pick their name + PIN, and see only their own work.</div>' +
    (L.length ? '<div class="dt-scroll"><table class="dt stf-t"><thead><tr><th>Emp ID</th><th>Name</th><th>Team</th><th>PIN</th><th>Status</th><th></th></tr></thead><tbody>' +
      L.map(s => '<tr><td class="mono">' + esc(s.id) + '</td><td><b>' + esc(s.name) + '</b></td><td>' + esc(ROLE_TXT[s.role] || s.role) + '</td>' +
        '<td>' + (s.hasPin ? '<span class="tag tag-green">set</span>' : '<span class="tag tag-red">not set</span>') + '</td>' +
        '<td>' + (s.active !== false ? '<span class="tag tag-green">Active</span>' : '<span class="tag">Inactive</span>') + '</td>' +
        '<td><button class="btn btn-ghost btn-sm" data-id="' + esc(s.id) + '" onclick="staffEditOpen(this.dataset.id)">Edit</button></td></tr>').join('') +
      '</tbody></table></div>' : '<div class="empty sm">No staff yet — add your Service and Repair people here.</div>') + '</div>';
}
// Common Employees sheet ki list (admin "Add person")
const EMP = { list: null, err: '' };
async function empLoad(refresh) {
  const r = await api({ action: 'getStaff', withEmployees: 1, refresh: refresh ? 1 : '' }).catch(() => null);
  if (r && r.ok) { STF.list = r.staff || STF.list; EMP.list = r.employees || null; EMP.err = r.empError || ''; }
  else EMP.err = 'Could not load the employee list';
}
function empOptions(q) {
  const have = {}; STF.list.forEach(s => { have[s.id] = 1; });
  q = String(q || '').toLowerCase().trim();
  const L = (EMP.list || []).filter(e => !have[e.id] && (!q || (e.name + ' ' + e.id + ' ' + e.dept + ' ' + e.desig).toLowerCase().indexOf(q) !== -1));
  return '<option value="">' + (L.length ? '— Pick employee (' + L.length + ') —' : 'No match') + '</option>' +
    L.map(e => '<option value="' + esc(e.id) + '">' + esc(e.name + ' · ' + e.id + (e.dept ? ' · ' + e.dept : '')) + '</option>').join('');
}
function empFilter(inp) { const sel = $('sf_emp'); if (sel) { sel.innerHTML = empOptions(inp.value); if (sel.options.length === 2) sel.selectedIndex = 1; } }
async function empRefresh(btn) {
  btn.disabled = true; btn.textContent = '⏳'; EMP.err = ''; EMP.list = null;
  await empLoad(true);
  btn.disabled = false; btn.textContent = '↻';
  const box = $('sf_empBox'); if (box) box.outerHTML = empPickHtml();
  toast(EMP.err ? '❌ ' + EMP.err : '✅ Employee list refreshed');
}
function empPickHtml() {
  if (!EMP.err && !EMP.list) EMP.err = 'Employee list did not come from the server. In Apps Script: Deploy → Manage deployments → Edit → Version: New version → Deploy (the deployment whose URL is in config.js), then press ↻';
  if (EMP.err) return '<div id="sf_empBox" class="fg full"><div class="note note-red">⚠️ ' + esc(EMP.err) + '</div>' +
    '<button type="button" class="btn btn-ghost btn-sm" style="margin-top:8px" onclick="empRefresh(this)">↻ Try again</button></div>';
  if (false) return '<div id="sf_empBox" class="fg full"><div class="note note-red">⚠️ ' + esc(EMP.err) + '</div></div>';
  return '<div id="sf_empBox" class="fg full"><label for="sf_emp">Employee <span class="opt">(from Common Employees sheet)</span></label>' +
    '<div class="emp-pick"><input id="sf_q" placeholder="Search name, Emp ID or department…" autocomplete="off" oninput="empFilter(this)">' +
    '<button type="button" class="btn btn-ghost btn-sm" title="Reload list from the sheet" onclick="empRefresh(this)">↻</button></div>' +
    '<select id="sf_emp" size="7" class="emp-list">' + empOptions('') + '</select></div>';
}
async function staffEditOpen(id) {
  const s = id ? STF.list.find(x => x.id === id) : null;
  if (!s && !EMP.list) { modalOpen('＋ Add person', '<div class="skeleton" style="height:180px"></div>'); EMP.err = ''; await empLoad(false); }
  modalOpen(s ? '✏️ ' + s.name : '＋ Add person',
    '<div class="form-grid">' +
      (s ? '<div class="fg full"><label>Employee</label><div class="emp-fixed"><b>' + esc(s.name) + '</b><span class="mono">' + esc(s.id) + '</span></div>' +
           '<input type="hidden" id="sf_emp" value="' + esc(s.id) + '"></div>' : empPickHtml()) +
      '<div class="fg"><label>Team</label><select id="sf_role">' + ['attendant', 'service', 'repair'].map(r =>
        '<option value="' + r + '"' + (s && s.role === r ? ' selected' : '') + '>' + ROLE_TXT[r] + '</option>').join('') + '</select></div>' +
      '<div class="fg"><label>Status</label><select id="sf_act"><option value="true">Active</option><option value="false"' + (s && s.active === false ? ' selected' : '') + '>Inactive</option></select></div>' +
      fg(s ? 'New PIN (leave empty to keep)' : 'PIN (4-8 digits)', 'sf_pin', 'password', '', ' inputmode="numeric" maxlength="8" autocomplete="new-password"') +
    '</div><button class="btn btn-primary btn-block" data-new="' + (s ? '' : '1') + '" onclick="staffEditSave(this)">Save ✓</button>');
  if (!s && $('sf_q')) $('sf_q').focus();
}
async function staffEditSave(btn) {
  const d = { action: 'saveStaff', isNew: !!btn.dataset.new, empId: ($('sf_emp') ? $('sf_emp').value : '').trim().toUpperCase(),
    role: $('sf_role').value, active: $('sf_act').value, pin: $('sf_pin').value.trim() };
  if (!d.empId) return toast('⚠️ Pick the employee from the list');
  const s = STF.list.find(x => x.id === d.empId); d.name = s ? s.name : '';
  if (d.pin && !/^\d{4,8}$/.test(d.pin)) return toast('⚠️ PIN must be 4-8 digits');
  if (d.isNew && !d.pin) return toast('⚠️ Set a PIN for the new person');
  const r = await run(d, btn); if (!r) return;
  modalClose(); toast('✅ Saved'); await staffLoad(); mstRender();
}

// tracker: who has it right now — repair stage → technician(s), before that → service person
function trkWorker(m) {
  const t = m.t, techs = [...new Set((m.items || []).filter(i => !i.isDisp && i.assignedTo).map(i => i.assignedTo))];
  if (m.closed) return '';
  if (m.curIdx >= 4 && techs.length) return techs.join(', ');
  return t.assignedTo || '';
}
function trkWho(m) {
  if (m.closed) return '';
  const w = trkWorker(m), t = m.t;
  return '<div class="tr-who">' + (w ? '👤 With <b>' + esc(w) + '</b>' : '<span class="tr-noone">👤 Not assigned yet</span>') +
    (t.assignedTo && w !== t.assignedTo ? ' <small>· Service: ' + esc(t.assignedTo) + '</small>' : '') + '</div>';
}
// New Ticket → "Assign to" (Service people)
function newAssignFill() {
  const sel = $('n_assign'), wrap = $('n_assignWrap'); if (!sel || !wrap) return;
  const L = staffOf('service');
  wrap.style.display = L.length ? '' : 'none';
  const keep = sel.value;
  sel.innerHTML = staffOptions('service', keep, '— Assign later —');
}
