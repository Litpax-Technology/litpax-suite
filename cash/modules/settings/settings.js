'use strict';
/* Cash Ledger — Settings · Admin: users, lists, general
 * Core (cash/core.js) ke helpers use karta hai: $, esc, call, load, act, toast, openModal … */

/* =========================== Settings (Admin) =========================== */
async function viewSettings(el) {
  const f = S.f.settings = S.f.settings || { tab: 'users' };
  el.innerHTML = `<div class="tabs">
      <button class="tab ${f.tab === 'users' ? 'on' : ''}" data-tab="users">Users &amp; PINs</button>
      <button class="tab ${f.tab === 'lists' ? 'on' : ''}" data-tab="lists">Dropdown Lists</button>
      <button class="tab ${f.tab === 'general' ? 'on' : ''}" data-tab="general">General</button>
    </div><div id="sBody">${skel(5)}</div>`;
  $$('[data-tab]', el).forEach(t => t.onclick = () => { f.tab = t.dataset.tab; viewSettings(el); });
  const body = $('#sBody', el);
  if (f.tab === 'users') return settingsUsers(body);
  const r = await call('configAll');
  if (!r || !r.ok) { body.innerHTML = errBox(); return bindRetry(body); }
  S.cfgRows = r.rows;
  if (f.tab === 'lists') settingsLists(body); else settingsGeneral(body);
}

async function settingsUsers(body) {
  const r = await call('listUsers');
  if (!r || !r.ok) { body.innerHTML = errBox(); return bindRetry(body); }
  const pend = r.pending || [];
  body.innerHTML = `${pend.length ? `<div class="card req-card"><div class="card-h">New user requests <span class="badge b-pending">${pend.length}</span>
        <span class="muted">Emp ID se khud register kiya</span></div>
      <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Name</th><th>Emp ID</th><th>Department · Job Role</th><th>Cash role (Org)</th><th>Requested</th><th class="right">Action</th></tr></thead>
      <tbody>${pend.map((p, i) => `<tr><td>${who(p.Name, p.EmpID)}</td><td>${esc(p.EmpID)}</td><td>${esc([p.Department, p.JobRole].filter(Boolean).join(' · ') || '—')}</td>
        <td>${p.OrgRole ? esc(p.OrgRole) : '<span class="muted sm">Employee (Org me job role nahi)</span>'}</td><td>${esc(p.RequestedAt || '')}</td>
        <td class="right nowrap"><button class="btn btn-ghost btn-sm" data-rej="${i}">Reject</button>
          <button class="btn btn-primary btn-sm btn-auto" data-apr="${i}">Approve</button></td></tr>`).join('')}</tbody>
      </table></div></div>` : ''}
    <div class="note muted sm" style="margin-bottom:10px">Module access (My Cash, Ledger, Employee Advances, Field Tickets, Scrap Khata) comes from <b>Org Setup → Cash</b> ticks. Owner and Admin are special logins.</div>
    <div class="toolbar"><span class="muted">Every person who takes cash from the Owner needs a user with a PIN.</span>
      <span class="spacer"></span><button class="btn btn-primary btn-auto" id="add">+ Add User</button></div>
    <div class="table-card"><div class="tbl-wrap"><table class="tbl"><thead><tr><th>Name</th><th>Emp ID</th><th>Role</th><th>PIN</th><th>Status</th></tr></thead>
    <tbody>${r.rows.map((u, i) => `<tr class="click" data-i="${i}"><td>${who(u.Name)}</td>
      <td>${u.EmpID ? esc(u.EmpID) : (EMP_ROLES.includes(u.Role) ? '<span class="badge b-rejected">Not linked</span>' : '<span class="muted">—</span>')}</td>
      <td>${esc(u.Role)}${u.Org ? `<div class="muted sm">Org: ${esc([u.Org.dept, u.Org.jobRole].filter(Boolean).join(' · '))}</div>` : ''}</td><td>${u.HasPin
        ? `<span class="pin-cell"><b data-pinv>••••</b><button class="icon-btn pin-eye" title="PIN dekho" aria-label="Show PIN of ${esc(u.Name)}" data-pin="${esc(u.Name)}"><svg viewBox="0 0 24 24"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg></button></span>`
        : '<span class="muted sm">Agle login pe</span>'}</td><td>${badge(u.Active ? 'Active' : 'Inactive')}</td></tr>`).join('')}</tbody>
    </table></div></div>
    <div class="note" style="margin-top:14px"><b>Roles:</b> Owner — confirms cash and sees everything ·
      Admin — sees everything, manages settings · HR — takes cash, manages employee advances ·
      Employee — takes cash and records expenses.</div>`;
  $('#add', body).onclick = () => formUser(null, r.roles);
  $$('[data-apr]', body).forEach(b => b.onclick = () => approveReq(pend[b.dataset.apr]));
  $$('[data-rej]', body).forEach(b => b.onclick = async () => {
    const p = pend[b.dataset.rej];
    if (!await confirmBox('Reject request?', `${p.Name} (${p.EmpID}) ki request hata di jayegi. Wo dobara register kar sakta hai.`, 'Reject', true)) return;
    if (await act(b, 'rejectUser', { empId: p.EmpID }, 'Request rejected')) refreshView();
  });
  $$('[data-i]', body).forEach(tr => tr.onclick = () => formUser(r.rows[tr.dataset.i], r.roles));
  // Admin: show a PIN for 15 s (each look is logged on the server)
  $$('[data-pin]', body).forEach(b => b.onclick = async e => {
    e.stopPropagation();
    const cell = b.closest('.pin-cell'), v = $('[data-pinv]', cell);
    if (cell.classList.contains('on')) { v.textContent = '••••'; cell.classList.remove('on'); clearTimeout(cell._t); return; }
    const x = await act(b, 'revealPin', { name: b.dataset.pin });
    if (!x) return;
    v.textContent = x.pin; cell.classList.add('on');
    cell._t = setTimeout(() => { v.textContent = '••••'; cell.classList.remove('on'); }, 15000);
  });
}

const EMP_ROLES = ['HR', 'Employee', 'Technician'];   // must be linked to the Employee Master
const PIN_ROLES = ['Owner', 'Admin', 'HR'];     // approvers: Emp ID / Login ID + PIN

/* Self-register request approve: role chuno (HR ho toh PIN optional — warna pehle login pe khud set karega) */
function approveReq(p) {
  const box = dialog(`<div class="m-head"><div><div class="m-title">Approve user</div><div class="muted sm">${esc(p.Name)} · ${esc(p.EmpID)}</div></div></div>
    <p class="hint">Role Suite → Org Setup se aayega. Org me Cash role set nahi hai to "Employee" milega. HR ko PIN pehle login par khud set karna hoga.</p>
    <div class="m-actions"><button class="btn btn-ghost" data-no>Cancel</button><button class="btn btn-primary btn-auto" data-yes>Approve</button></div>`);
  $('[data-no]', box).onclick = closeDialog;
  $('[data-yes]', box).onclick = async e => {
    const r = await act(e.currentTarget, 'approveUser', { empId: p.EmpID }, 'User approved');
    if (!r) return;
    closeDialog();
    const b = await call('bootstrap', {}, true);
    if (b && b.ok) { S.persons = b.persons; S.personIds = b.personIds || {}; }
    refreshView();
  };
}

function formUser(u, roles) {
  const isNew = !u, u0 = u || { Name: '', Role: 'Employee', Active: true, EmpID: '', LoginID: '' };
  const empOpts = S.employees.map(e => `<option value="${esc(e.id)}" ${e.id === u0.EmpID ? 'selected' : ''}>${esc(e.name)} · ${esc(e.id)}${e.dept ? ' — ' + esc(e.dept) + (e.jobRole ? ' · ' + esc(e.jobRole) : '') : ''}</option>`).join('');
  const box = openModal(`
    <div class="m-head"><div><div class="m-title">${isNew ? 'Add User' : 'Edit User'}</div>${isNew ? '' : `<div class="muted sm">${esc(u0.Name)}</div>`}</div><button class="x" data-close>&times;</button></div>
    <form class="form" novalidate>
      <label class="full">Role<select class="input" name="Role" ${u0.Org ? 'disabled' : ''}>${opts(roles || ROLES, u0.Role)}</select>
        ${u0.Org ? `<span class="hint">Role Suite → Org Setup se aata hai (${esc([u0.Org.dept, u0.Org.jobRole].filter(Boolean).join(' · '))}). Badalna ho to Org Setup me job role ka Cash access badlo.</span>` : ''}</label>
      <label class="full" id="empRow">Employee <span class="muted sm">(from Employee Master)</span>
        <select class="input" name="EmpID"><option value="">Select employee</option>${empOpts}</select>
        <span class="hint">${isNew ? 'Name and Emp ID are taken from the Employee Master.' : 'Links this user to the employee; old entries get the Emp ID too.'}</span></label>
      <label class="full" id="nameRow">Name<input class="input" name="Name" maxlength="60" value="${esc(u0.Name)}" ${isNew ? '' : 'readonly'} />
        ${isNew ? '<span class="hint">Owner / Admin are not in the Employee Master — just type the name.</span>' : ''}</label>
      <label class="full" id="loginIdRow">Login ID<input class="input" name="LoginID" maxlength="30" value="${esc(u0.LoginID || '')}" placeholder="e.g. OWNER1, ADMIN" autocapitalize="characters" />
        <span class="hint">Owner / Admin isi ID + PIN se login karenge (Emp ID ki jagah).</span></label>
      <label class="full" id="pinRow">PIN<input class="input" name="PIN" inputmode="numeric" maxlength="4" placeholder="${isNew ? '4 digits' : 'Leave blank to keep'}" />
        <span class="hint" id="pinHint"></span></label>
      ${isNew ? '' : `<label class="check full"><input type="checkbox" name="Active" ${u0.Active ? 'checked' : ''}/> Active (can log in)</label>`}
      <div class="m-actions full"><button type="button" class="btn btn-ghost" data-close>Cancel</button><button type="submit" class="btn btn-primary btn-auto">Save</button></div>
    </form>`);
  const form = $('form', box), roleSel = $('[name=Role]', form);
  const needsEmp = () => EMP_ROLES.includes(roleSel.value);
  const needsPin = () => PIN_ROLES.includes(roleSel.value);
  const sync = () => {
    $('#empRow', box).classList.toggle('hidden', !needsEmp());
    $('#nameRow', box).classList.toggle('hidden', isNew && needsEmp());
    $('#loginIdRow', box).classList.toggle('hidden', needsEmp());
    $('#pinRow', box).classList.toggle('hidden', !needsPin());
    $('#pinHint', box).textContent = needsPin() && !['Owner', 'Admin'].includes(roleSel.value) ? 'Optional — khaali chhodo toh pehle login pe khud set karega.' : '';
  };
  roleSel.onchange = sync; sync();
  form.onsubmit = async e => {
    e.preventDefault();
    const rec = formData(form); rec.isNew = isNew;
    if (!rec.Role) rec.Role = roleSel.value;                 // Org wala (disabled) dropdown bhi
    if (isNew) rec.Active = true;
    if (!needsEmp()) rec.EmpID = ''; else rec.LoginID = '';
    if (needsEmp() && isNew) rec.Name = '';
    if (!needsPin()) rec.PIN = '';
    rec.LoginID = String(rec.LoginID || '').trim().toUpperCase();
    if (!isNew) rec.Name = u0.Name;
    const ownerAdmin = !needsEmp();
    const err = (needsEmp() ? vReq(rec.EmpID, 'Employee') : vReq(rec.Name, 'Name') || vReq(rec.LoginID, 'Login ID')) ||
      (isNew && ownerAdmin ? vReq(rec.PIN, 'PIN') : null) || (rec.PIN && !/^\d{4}$/.test(rec.PIN) ? 'PIN must be 4 digits' : null);
    if (err) return toast(err, false);
    const r = await submit(form, 'saveUser', { record: JSON.stringify(rec) });
    if (!r) return;
    closeModal(); toast('User saved');
    const b = await call('bootstrap', {}, true);
    if (b && b.ok) { S.persons = b.persons; S.personIds = b.personIds || {}; }
    refreshView();
  };
}

function settingsLists(body) {
  const labels = { Purpose: 'Purposes', PaymentMode: 'Payment modes', RecoveryMode: 'Recovery modes' };
  const subsOf = p => S.cfgRows.map((r, i) => ({ r, i })).filter(x => x.r.type === 'SubPurpose' && x.r.value === p);
  const sw = (it, i) => `<label class="switch"><input type="checkbox" data-i="${i}" ${it.active ? 'checked' : ''} aria-label="Active"/><i></i></label>`;
  const cfgRow = (it, i) => {
    const canSub = it.type === 'Purpose' && it.key !== (S.settings && S.settings.advancePurpose), subs = canSub ? subsOf(it.key) : [], open = canSub && S.subOpen === it.key;
    return `<div class="cfg-item ${it.active ? '' : 'off'}"><span>${esc(it.key)}</span><span class="cfg-r">
        ${canSub ? `<button type="button" class="btn btn-ghost btn-sm sub-btn ${open ? 'on' : ''}" data-subs="${i}">Sub${subs.length ? ' · ' + subs.length : ' +'}</button>` : ''}${sw(it, i)}</span></div>
      ${open ? `<div class="cfg-subs">${subs.map(x => `<div class="cfg-item ${x.r.active ? '' : 'off'}"><span>› ${esc(x.r.key)}</span>${sw(x.r, x.i)}</div>`).join('') ||
        '<div class="muted sm">Abhi koi sub-category nahi</div>'}
        <div class="cfg-add"><input class="input" placeholder="New sub-category…" maxlength="60" data-newsub /><button type="button" class="btn btn-ghost btn-sm" data-addsub="${i}">Add</button></div></div>` : ''}`;
  };
  const draw = () => {
    body.innerHTML = `<div class="cfg-grid">${Object.keys(labels).map(type => `
      <div class="card"><div class="card-h">${labels[type]}</div><div class="card-b">
        ${S.cfgRows.map((it, i) => it.type !== type ? '' : cfgRow(it, i)).join('')}
        <div class="cfg-add"><input class="input" placeholder="Add new…" maxlength="60" data-new="${type}" /><button class="btn btn-ghost btn-sm" data-add="${type}">Add</button></div>
      </div></div>`).join('')}</div>
      <p class="hint">Items cannot be renamed (old records use the name). Switch an item off to hide it from new entries.
        Kisi Purpose ke aage <b>Sub</b> dabao to uski sub-categories (jaise Office Expense › Kitchen) bana sakte ho.</p>
      <div class="m-actions"><button class="btn btn-primary btn-auto" id="saveCfg">Save changes</button></div>`;
    $$('[data-i]', body).forEach(c => c.onchange = () => { S.cfgRows[c.dataset.i].active = c.checked; draw(); });
    $$('[data-add]', body).forEach(b => b.onclick = () => {
      const type = b.dataset.add, inp = $(`[data-new="${type}"]`, body), key = inp.value.trim();
      if (!key) return;
      if (S.cfgRows.some(r => r.type === type && r.key.toLowerCase() === key.toLowerCase())) return toast('Already exists', false);
      S.cfgRows.push({ type, key, value: '', active: true }); draw();
    });
    $$('[data-new]', body).forEach(inp => inp.onkeydown = e => { if (e.key === 'Enter') $(`[data-add="${inp.dataset.new}"]`, body).click(); });
    $$('[data-subs]', body).forEach(b => b.onclick = () => { const k = S.cfgRows[b.dataset.subs].key; S.subOpen = S.subOpen === k ? '' : k; draw(); });
    $$('[data-addsub]', body).forEach(b => {
      const inp = b.parentElement.querySelector('[data-newsub]');
      b.onclick = () => {
        const parent = S.cfgRows[b.dataset.addsub].key, key = inp.value.trim();
        if (!key) return;
        if (subsOf(parent).some(x => x.r.key.toLowerCase() === key.toLowerCase())) return toast('Already exists', false);
        S.cfgRows.push({ type: 'SubPurpose', key, value: parent, active: true }); draw();
        const again = $('.cfg-subs [data-newsub]', body); if (again) again.focus();
      };
      inp.onkeydown = e => { if (e.key === 'Enter') b.click(); };
    });
    $('#saveCfg', body).onclick = e => saveCfg(e.target);
  };
  draw();
}

function settingsGeneral(body) {
  const get = k => (S.cfgRows.find(r => r.type === 'Setting' && r.key === k) || {}).value || '';
  const purposes = S.cfgRows.filter(r => r.type === 'Purpose' && r.active).map(r => r.key);
  body.innerHTML = `<div class="card" style="max-width:560px"><div class="card-b"><form class="form" novalidate>
      <label class="full">Overdue after (days)<input class="input" type="number" min="1" max="365" name="OverdueDays" value="${esc(get('OverdueDays') || 7)}" />
        <span class="hint">An Open entry with balance older than this is marked Overdue.</span></label>
      <label class="full">Employee advance purpose<select class="input" name="AdvancePurpose">${opts(purposes, get('AdvancePurpose'))}</select>
        <span class="hint">Cash taken for this purpose is given to employees as advance; only HR/Admin can use it.</span></label>
      <div class="m-actions full"><button type="submit" class="btn btn-primary btn-auto">Save</button></div>
    </form></div></div>`;
  const form = $('form', body);
  form.onsubmit = e => {
    e.preventDefault();
    const v = formData(form);
    const od = Number(v.OverdueDays);
    if (!(od >= 1 && od <= 365)) return toast('Overdue days must be 1–365', false);
    ['OverdueDays', 'AdvancePurpose'].forEach(k => {
      const row = S.cfgRows.find(r => r.type === 'Setting' && r.key === k);
      if (row) row.value = String(v[k]); else S.cfgRows.push({ type: 'Setting', key: k, value: String(v[k]), active: true });
    });
    saveCfg($('button[type=submit]', form));
  };
}

async function saveCfg(btn) {
  const r = await act(btn, 'saveConfig', { items: JSON.stringify(S.cfgRows) }, 'Settings saved');
  if (!r) return;
  const b = await call('bootstrap', {}, true);
  if (b && b.ok) { S.cfg = b.config; S.settings = b.settings; S.mods = b.modules || S.mods; buildNav(); }
}
