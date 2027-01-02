/* IMS — Staff: naam + PIN · core.js ke globals use karta hai · index.html me isi order me load */

// ============================================================
// STAFF — naam + PIN (backend: ImsStaff.gs) · "Material Handled By" · Work Log
// Store login → "Who is working?" (System Incharge team) → har entry us person ke Emp ID se
// Staff tab khaali ho to IMS pehle jaisa
// ============================================================
const STF = { list: [], emp: null, empErr: '', role: '' };
function stfMe() { try { return JSON.parse(sessionStorage.getItem('ims_staff') || 'null'); } catch (e) { return null; } }
function stfSet(m) { try { if (m) sessionStorage.setItem('ims_staff', JSON.stringify(m)); else sessionStorage.removeItem('ims_staff'); } catch (e) {} }
const stfIni = n => String(n || '?').trim().split(/\s+/).slice(0, 2).map(w => w.charAt(0)).join('').toUpperCase();
const stfEsc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

async function stfLoad(withEmp, refresh) {
  const r = await api('getStaff', { withEmployees: withEmp ? 1 : '', refresh: refresh ? 1 : '' });
  STF.list = r.staff || []; STF.role = r.role || '';
  if (withEmp) { STF.emp = r.employees || null; STF.empErr = r.empError || (r.employees ? '' : 'Employee list did not come from the server — deploy a new version of the IMS script'); }
  return r;
}
async function staffBoot() {
  let r = null;
  try { r = await stfLoad(true); } catch (e) { stfFoot(); return; }     // purana server → pehle jaisa
  // "Who is working?" band — insaan Suite / My Space login se hi pata hai (server me.* bhejta hai)
  if (r.me) stfSet({ id: r.me.id, name: r.me.name, team: r.me.team, token: (stfMe() || {}).token || '' }); else stfSet(null);
  stfFoot();
}
const suiteSso = app => { try { const m = JSON.parse(sessionStorage.getItem('suite_staffs') || '{}'); if (m && m[app]) return m[app]; const s = JSON.parse(sessionStorage.getItem('suite_staff') || 'null'); return s && s.app === app ? s : null; } catch (e) { return null; } };   // Suite login (person session: har app ka pass)   // Suite login pe chuna hua naam
async function staffSso() {
  const s = suiteSso('IMS'); if (!s) return false;
  try {
    const r = await api('staffLogin', { empId: s.id, sso: s.token });
    stfSet({ id: r.me.id, name: r.me.name, team: r.me.team, token: r.staffToken }); stfFoot(); return true;
  } catch (e) { return false; }
}
function stfFoot() {
  const el = document.getElementById('stf-me'); if (!el) return;
  const m = stfMe();
  if (m) {
    el.innerHTML = `<span class="stf-av">${stfEsc(stfIni(m.name))}</span><span class="stf-who"><b>${stfEsc(m.name)}</b><small>${stfEsc(m.team || '')} · ${stfEsc(m.id)}</small></span>
`;
    el.style.display = 'flex';
  } else el.style.display = 'none';                        // Admin ka "Staff & PINs" hataya — Staff ab Suite → Org Setup (role + login/PIN) aur Suite → Settings → Staff (Inactive, Sales Name) se
  const rl = document.getElementById('logout-role-label');
  if (rl && m) rl.textContent = m.name;
}
function staffNeed(msg) {                                  // picker nahi — sirf batao
  toast(msg || 'Please sign out and sign in again', 'err');
}
function stfOverlay(id) {
  let ov = document.getElementById(id);
  if (!ov) { ov = document.createElement('div'); ov.id = id; ov.className = 'stf-ov'; document.body.appendChild(ov); }
  return ov;
}
function staffPick() {
  const ov = stfOverlay('stfPick'), L = STF.list.filter(s => s.active !== false);
  ov.innerHTML = `<div class="stf-box" role="dialog" aria-modal="true" aria-labelledby="stfT">
    <div class="stf-head"><span>Litpax IMS</span><span>${stfEsc((L[0] && L[0].team) || 'Store')}</span></div>
    <h2 id="stfT">Who is working?</h2><p class="stf-sub">Pick your name, then enter your PIN.</p>
    ${L.length ? `<div class="stf-grid">${L.map(s => `<button type="button" class="stf-card" data-id="${stfEsc(s.id)}" onclick="staffPin(this.dataset.id)">
      <span class="stf-ini">${stfEsc(stfIni(s.name))}</span><b>${stfEsc(s.name)}</b><small>${stfEsc(s.id)}</small></button>`).join('')}</div>`
      : '<p class="stf-sub">No active people in this team. Ask the admin.</p>'}
    <div id="stfPin"></div>
    <div style="margin-top:16px;text-align:right"><button type="button" class="btn" onclick="logout()">Sign out</button></div></div>`;
  ov.classList.add('show');
  const f = ov.querySelector('.stf-card'); if (f) f.focus();
}
function staffPin(id) {
  const s = STF.list.find(x => x.id === id); if (!s) return;
  document.querySelectorAll('.stf-card').forEach(c => c.classList.toggle('on', c.dataset.id === id));
  document.getElementById('stfPin').innerHTML = `<div class="stf-pin"><label for="stfPinIn">PIN for <b>${stfEsc(s.name)}</b></label>
    <div class="stf-row"><input id="stfPinIn" class="inp" type="password" inputmode="numeric" autocomplete="off" maxlength="16" placeholder="••••"
      onkeydown="if(event.key==='Enter')staffEnter('${stfEsc(id)}')">
    <button type="button" id="stfGo" class="btn bgn" onclick="staffEnter('${stfEsc(id)}')">Enter</button></div></div>`;
  document.getElementById('stfPinIn').focus();
}
async function staffEnter(id) {
  const inp = document.getElementById('stfPinIn'), pin = inp.value.trim();
  if (!pin) { toast('Enter your PIN', 'err'); return; }
  const btn = document.getElementById('stfGo'); btn.disabled = true; btn.textContent = '…';
  try {
    const r = await api('staffLogin', { empId: id, pin });
    stfSet({ id: r.me.id, name: r.me.name, team: r.me.team, token: r.staffToken });
    document.getElementById('stfPick').classList.remove('show');
    stfFoot(); toast('Welcome, ' + r.me.name, 'ok');
  } catch (e) { toast(e.message, 'err'); inp.value = ''; inp.focus(); }
  finally { btn.disabled = false; btn.textContent = 'Enter'; }
}
async function staffSwitch() {
  stfSet(null); stfFoot();
  try { await stfLoad(false); } catch (e) {}
  staffPick();
}

// ---- Inward / Outward: "Material Handled By" (common sheet) ----
function handledFill(id) {
  const sel = document.getElementById(id); if (!sel) return;
  const by = document.getElementById(id.replace('-handled', '-by'));
  if (by) { by.readOnly = !!stfMe(); by.title = stfMe() ? 'Saved under the person who entered the PIN' : ''; }
  const fill = () => {
    const L = STF.emp || [];
    sel.innerHTML = '<option value="">' + (L.length ? '— Select person —' : 'Loading…') + '</option>' +
      L.map(e => `<option value="${stfEsc(e.id)}">${stfEsc(e.name + ' · ' + e.id + (e.dept ? ' · ' + e.dept : ''))}</option>`).join('');
  };
  fill();
  if (!STF.emp) stfLoad(true).then(fill).catch(() => { sel.innerHTML = '<option value="">— (list not available) —</option>'; });
}

// ---- Outward: "Issued To" = Emp ID (common sheet) → wo My Space me Received / Not received karta hai ----
function issuedFill(id, preText) {
  const sel = document.getElementById(id); if (!sel) return;
  const pre = String(preText || '').trim();
  const fill = () => {
    const L = STF.emp || [];
    const hit = pre ? L.find(e => e.id.toLowerCase() === pre.toLowerCase() || e.name.toLowerCase() === pre.toLowerCase()) : null;
    sel.innerHTML = '<option value="">' + (L.length ? '— Select person —' : 'Loading…') + '</option>' +
      (pre && !hit ? `<option value="txt" data-name="${stfEsc(pre)}" selected>${stfEsc(pre)} (not in list)</option>` : '') +
      L.filter(e => e.active !== false).map(e => `<option value="${stfEsc(e.id)}" data-name="${stfEsc(e.name)}"${hit && hit.id === e.id ? ' selected' : ''}>${stfEsc(e.name + ' · ' + e.id + (e.dept ? ' · ' + e.dept : ''))}</option>`).join('');
  };
  fill();
  if (!STF.emp) stfLoad(true).then(fill).catch(() => { sel.innerHTML = '<option value="">— (list not available) —</option>'; });
}
function issuedId(id) { const v = (document.getElementById(id) || {}).value || ''; return v === 'txt' ? '' : v; }
function issuedName(id) { const s = document.getElementById(id), o = s && s.selectedOptions[0]; return o && o.value ? (o.dataset.name || '') : ''; }

// ---- Admin: Staff & PINs ----
async function staffAdminOpen() {
  const ov = stfOverlay('stfAdmin');
  ov.innerHTML = '<div class="stf-box stf-wide"><p class="stf-sub">Loading…</p></div>'; ov.classList.add('show');
  try { await stfLoad(true); } catch (e) { toast(e.message, 'err'); }
  staffAdminRender();
}
function staffAdminRender() {
  const ov = document.getElementById('stfAdmin'), L = STF.list.slice().sort((a, b) => a.name.localeCompare(b.name));
  ov.innerHTML = `<div class="stf-box stf-wide" role="dialog" aria-modal="true">
    <div class="stf-top"><h2>Staff &amp; PINs</h2><button type="button" class="btn bg" onclick="document.getElementById('stfAdmin').classList.remove('show')">Close</button></div>
    <p class="stf-sub">People who make IMS entries (System Incharge). After the Store login they pick their name + PIN; every entry goes to the Work Log with their Emp ID.</p>
    ${L.length ? `<div class="stf-tw"><table class="stf-t"><thead><tr><th>Emp ID</th><th>Name</th><th>Team</th><th>PIN</th><th>Status</th><th></th></tr></thead><tbody>
      ${L.map(s => `<tr><td>${stfEsc(s.id)}</td><td><b>${stfEsc(s.name)}</b></td><td>${stfEsc(s.team)}</td>
        <td>${s.hasPin ? '<span class="stf-tag ok">set</span>' : '<span class="stf-tag bad">not set</span>'}</td>
        <td>${s.active !== false ? '<span class="stf-tag ok">Active</span>' : '<span class="stf-tag">Inactive</span>'}</td>
        <td><button type="button" class="btn bg" data-id="${stfEsc(s.id)}" onclick="staffEdit(this.dataset.id)">Edit</button></td></tr>`).join('')}
      </tbody></table></div>` : '<p class="stf-sub"><b>No staff yet.</b></p>'}
    <div id="stfForm"></div>
    <div class="stf-actions"><button type="button" class="btn bgn" onclick="staffEdit('')">+ Add person</button></div></div>`;
}
function stfEmpOptions(q) {
  const have = {}; STF.list.forEach(s => { have[s.id] = 1; });
  q = String(q || '').toLowerCase().trim();
  const L = (STF.emp || []).filter(e => !have[e.id] && (!q || (e.name + ' ' + e.id + ' ' + e.dept + ' ' + e.desig).toLowerCase().includes(q)));
  return `<option value="">${L.length ? '— Pick employee (' + L.length + ') —' : 'No match'}</option>` +
    L.map(e => `<option value="${stfEsc(e.id)}">${stfEsc(e.name + ' · ' + e.id + (e.dept ? ' · ' + e.dept : ''))}</option>`).join('');
}
function stfEmpFilter(inp) { const sel = document.getElementById('sfEmp'); if (sel) { sel.innerHTML = stfEmpOptions(inp.value); if (sel.options.length === 2) sel.selectedIndex = 1; } }
async function stfEmpRefresh(btn) {
  btn.disabled = true; btn.textContent = '…';
  try { await stfLoad(true, true); } catch (e) {}
  btn.disabled = false; btn.textContent = '↻';
  const sel = document.getElementById('sfEmp'); if (sel) sel.innerHTML = stfEmpOptions(document.getElementById('sfQ').value);
  toast(STF.empErr || 'Employee list refreshed', STF.empErr ? 'err' : 'ok');
}
function staffEdit(id) {
  const s = id ? STF.list.find(x => x.id === id) : null;
  document.getElementById('stfForm').innerHTML = `<div class="stf-form"><h3>${s ? 'Edit ' + stfEsc(s.name) : 'Add person'}</h3>
    ${s ? `<div class="stf-fixed"><b>${stfEsc(s.name)}</b><span>${stfEsc(s.id)}</span></div><input type="hidden" id="sfEmp" value="${stfEsc(s.id)}">`
        : STF.empErr ? `<div class="stf-err">⚠️ ${stfEsc(STF.empErr)}</div>`
        : `<label class="inp-label">Employee (from Common Employees sheet)</label>
           <div class="stf-row"><input id="sfQ" class="inp" placeholder="Search name, Emp ID or department…" autocomplete="off" oninput="stfEmpFilter(this)">
           <button type="button" class="btn bg" title="Reload list from the sheet" onclick="stfEmpRefresh(this)">↻</button></div>
           <select id="sfEmp" class="inp stf-list" size="6">${stfEmpOptions('')}</select>`}
    <div class="stf-grid2">
      <div><label class="inp-label">Team</label><select id="sfTeam" class="inp"><option>System Incharge</option></select></div>
      <div><label class="inp-label">Status</label><select id="sfAct" class="inp"><option value="true">Active</option><option value="false"${s && s.active === false ? ' selected' : ''}>Inactive</option></select></div>
      <div><label class="inp-label">${s ? 'New PIN (leave empty to keep)' : 'PIN (4-8 digits)'}</label><input id="sfPin" class="inp" type="password" inputmode="numeric" maxlength="8" autocomplete="new-password"></div>
    </div>
    <div class="stf-actions"><button type="button" class="btn bg" onclick="document.getElementById('stfForm').innerHTML=''">Cancel</button>
      <button type="button" class="btn bgn" id="sfSave" data-new="${s ? '' : '1'}" onclick="staffSave(this)">Save</button></div></div>`;
  const q = document.getElementById('sfQ'); if (q) q.focus();
}
async function staffSave(btn) {
  const d = { isNew: btn.dataset.new ? 'true' : 'false', empId: (document.getElementById('sfEmp') || {}).value || '',
    team: document.getElementById('sfTeam').value, active: document.getElementById('sfAct').value, pin: document.getElementById('sfPin').value.trim() };
  if (!d.empId) { toast('Pick the employee from the list', 'err'); return; }
  if (d.pin && !/^\d{4,8}$/.test(d.pin)) { toast('PIN must be 4-8 digits', 'err'); return; }
  if (d.isNew === 'true' && !d.pin) { toast('Set a PIN for the new person', 'err'); return; }
  btn.disabled = true; btn.textContent = 'Saving…';
  try { await api('saveStaff', d); toast('Saved', 'ok'); await stfLoad(true); staffAdminRender(); }
  catch (e) { toast(e.message, 'err'); btn.disabled = false; btn.textContent = 'Save'; }
}
