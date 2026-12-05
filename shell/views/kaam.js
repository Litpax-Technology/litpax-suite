'use strict';
/* SUITE SHELL — Kaam: user ka kaam chuno · shell/core.js ke globals use karta hai · index.html me isi order me load */

  /* ---------- "Kaam" — ek user ke liye sirf kaam chuno, baaki access apne aap set ---------- */
  var JOBS = {
    Admin:      { label: 'Admin',              hint: 'Everything + Settings' },
    Store:      { label: 'Store',              hint: 'Inventory: Inward, Outward, Indent / PO' },
    Purchase:   { label: 'Purchase',           hint: 'Purchase: Orders, Receiving, Inward Approvals' },
    Production: { label: 'Production',         hint: 'Line Scan, Battery Production, Overview, Inventory' },
    Dispatch:   { label: 'Dispatch',           hint: 'ERP: Dispatch page (Role column = Dispatch)' },
    ErpOnly:    { label: 'Opportunities only', hint: 'Sales / Accounts / CRM (page set by the Role column)' },
    Attendant:  { label: 'Call Attendant',     hint: 'Service Hub: New Ticket, Tracker' },
    Service:    { label: 'Service Team',       hint: 'Service Hub: Tickets, calls, pickup, receiving' },
    Repair:     { label: 'Repair Team',        hint: 'Service Hub: Repair Board, Dispatch' }
  };
  var JOB_ORDER = ['Admin', 'Store', 'Purchase', 'Production', 'Dispatch', 'ErpOnly', 'Attendant', 'Service', 'Repair'];
  var SVC_JOBS = ['Attendant', 'Service', 'Repair'];
  /** Saved access se "Kaam" wapas pehchano (table + form ke liye) */
  function jobsOf(u) {
    var r = u.roles || [];
    if (r.indexOf('Admin') !== -1) return ['Admin'];
    var j = [];
    if (r.indexOf('Store') !== -1) j.push('Store');
    if (u.somsRole === 'Purchase' || u.somsRole === 'Admin') j.push('Purchase');
    if (r.indexOf('Production') !== -1) j.push('Production');
    if (r.indexOf('Dispatch') !== -1) j.push('Dispatch');
        SVC_JOBS.forEach(function (k) { if (r.indexOf(k) !== -1) j.push(k); });
    if (!j.length) j.push('ErpOnly');
    return j;
  }
  /** Chune hue Kaam → Suite roles + IMS role + SOMS role + PLT supervisor */
  function accessFor(jobs) {
    var has = function (k) { return jobs.indexOf(k) !== -1; };
    if (has('Admin')) return { roles: ['Admin', 'Store', 'Approver', 'Dispatch', 'Production', 'Viewer'], imsRole: 'admin', somsRole: 'Admin', pltSup: true };
    var roles = [];
    if (has('Store')) roles.push('Store');
    if (has('Production')) roles.push('Production');
        if (has('Dispatch')) roles.push('Dispatch');
    SVC_JOBS.forEach(function (k) { if (has(k)) roles.push(k); });
    return {
      roles: roles,
      imsRole: has('Store') ? 'store' : (has('Production') ? 'production' : ''),
      somsRole: has('Purchase') ? 'Purchase' : '',
      pltSup: has('Production')
    };
  }
  function userForm(u) {
    var isNew = !u, central = SET.U && SET.U.central;
    u = u || { username: '', name: '', roles: [], active: true, erpRole: '', salesName: '' };
    var cur = isNew ? ['ErpOnly'] : jobsOf(u);
    var ERP_ROLES = (SET.U && SET.U.erpRoles) || ['Admin', 'Sales', 'Accounts', 'CRM', 'Production', 'Dispatch', 'Viewer'];
    var acct = !central ? '' : '<div class="grid g3" style="margin-bottom:12px">' +
      (isNew ? '<div class="field"><label class="lbl" for="ufUser">Username</label><input id="ufUser" autocomplete="off" placeholder="e.g. crm"></div>' : '') +
      '<div class="field"><label class="lbl" for="ufName">Name</label><input id="ufName" value="' + esc(u.name) + '" placeholder="e.g. CRM Team"></div>' +
      '<div class="field"><label class="lbl" for="ufErp">Opportunities role</label><select id="ufErp"><option value="">—</option>' +
        ERP_ROLES.map(function (r) { return '<option' + (r === u.erpRole ? ' selected' : '') + '>' + r + '</option>'; }).join('') + '</select></div>' +
      '<div class="field"><label class="lbl" for="ufSales">Sales Name <span class="hint">(only a personal sales login)</span></label><input id="ufSales" value="' + esc(u.salesName) + '"></div>' +
      '<div class="field"><label class="lbl" for="ufPw">' + (u.username === 'admin' ? 'New admin PIN <span class="hint">(4 digits · blank = no change)</span>' : isNew ? 'Password' : 'New password <span class="hint">(blank = no change)</span>') + '</label><input id="ufPw" type="password" autocomplete="new-password"' + (u.username === 'admin' ? ' inputmode="numeric" maxlength="4"' : '') + '></div></div>';
    $('#userForm').innerHTML = '<div class="card-b" style="border-top:1px solid var(--line)"><div class="card-t" style="margin-bottom:12px">' + (isNew ? 'New login' : esc(u.name) + ' <span class="muted mono">' + esc(u.username) + '</span>') + '</div>' + acct +
      '<div class="field"><span class="lbl">Job (pick one or more)</span><div class="grid g3">' + JOB_ORDER.map(function (k) {
        return '<label class="chip" style="display:flex;gap:8px;align-items:flex-start;padding:10px 12px;cursor:pointer"><input type="checkbox" class="ufJob" value="' + k + '"' + (cur.indexOf(k) !== -1 ? ' checked' : '') + ' style="width:auto;margin-top:2px">' +
          '<span><b>' + esc(JOBS[k].label) + '</b><br><span class="hint">' + esc(JOBS[k].hint) + '</span></span></label>';
      }).join('') + '</div></div>' +
      '<div class="field" style="max-width:220px;margin-top:12px"><label class="lbl" for="ufActive">Active</label><select id="ufActive"><option value="true">Yes</option><option value="false"' + (!u.active ? ' selected' : '') + '>No</option></select></div>' +
      '<div class="row" style="margin-top:14px"><button class="btn btn-primary" id="ufSave">Save</button><button class="btn btn-ghost" id="ufCancel">Cancel</button><span class="err" id="ufErr"></span></div></div>';
    var boxes = $$('.ufJob');
    boxes.forEach(function (c) {
      c.onchange = function () {   // Admin = sab kuch; "Sirf ERP" baaki ke saath nahi
        if (!c.checked) return;
        if (c.value === 'Admin' || c.value === 'ErpOnly') boxes.forEach(function (x) { if (x !== c) x.checked = false; });
        else boxes.forEach(function (x) { if (x.value === 'Admin' || x.value === 'ErpOnly') x.checked = false; });
      };
    });
    $('#ufCancel').onclick = function () { $('#userForm').innerHTML = ''; };
    $('#ufSave').onclick = function () {
      var btn = this, jobs = boxes.filter(function (c) { return c.checked; }).map(function (c) { return c.value; });
      if (!jobs.length) { $('#ufErr').textContent = 'Pick at least one job'; return; }
      var a = accessFor(jobs);
      var d = { username: isNew ? ($('#ufUser').value || '').trim().toLowerCase() : u.username, active: $('#ufActive').value, imsRole: a.imsRole, somsRole: a.somsRole, pltSup: String(a.pltSup), roles: a.roles.join(',') };
      if (central) {
        d.isNew = String(isNew); d.name = $('#ufName').value.trim(); d.erpRole = $('#ufErp').value; d.salesName = $('#ufSales').value.trim(); d.password = $('#ufPw').value;
        if (jobs.indexOf('Admin') !== -1 && !d.erpRole) d.erpRole = 'Admin';
        if (isNew && !d.username) { $('#ufErr').textContent = 'Enter a username'; return; }
      }
      busy(btn, true, 'Saving…');
      authApi('suiteSaveUser', d)
        .then(function () { toast('Saved. Changes apply at the user\'s next sign-in.', 'ok'); VIEWS.settings(); })
        .catch(function (e) { $('#ufErr').textContent = e.message; busy(btn, false); });
    };
    $('#userForm').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
