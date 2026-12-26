/* ERP — Accounts (company) + contacts · core.js ke globals (user, API, nav…) use karta hai · erp/app.html me isi order me load */

/* =====================================================================
   ACCOUNTS — Account (company) + Contacts (us company ke log)
   · Customers list / Account page / naya order / lead convert sab isi se
   · Backend: ERP GAS Accounts.gs (acct* actions). Setup se pehle purana Customers hi chalta hai
   ===================================================================== */
let ACC_MODE = false, ACC_META = { types: ['OEM', 'Dealer', 'Retail'], roles: ['Owner', 'Purchase', 'Accounts', 'Service', 'Sales'] };
let ACC_CTX = null;       // naya account kis kaam ke liye: {from:'order'|'list'|'lead'|'page', lead, name…}
const accEsc = recEsc;
const accIsAdmin = () => user.role === 'Admin';

// getCustomers ke saath hi mode + meta aata hai (loadCustCache ise use karta hai)
function accFromCustomers(r) {
  ACC_MODE = !!(r && r.accounts);
  if (r && r.meta) ACC_META = r.meta;
}
function accEnsure(cb) {
  if (custCache.length) return cb();
  api({ action: 'getCustomers' }, r => { custCache = (r.success && r.data) ? r.data : []; accFromCustomers(r); accFillDatalist(); cb(); });
}
function accFillDatalist() {
  document.querySelectorAll('.acc-pick .btn').forEach(b => { b.style.display = ACC_MODE ? '' : 'none'; });
  const dl = document.getElementById('custSuggestions');
  if (dl) dl.innerHTML = custCache.filter(c => !accVendorOnly(c.Type)).map(c => `<option value="${accEsc(c.CompanyName)}">${accEsc([c.Type, c.City, c.Phone].filter(Boolean).join(' · '))}</option>`).join('');
}
const accTypeBadges = t => String(t || '').split(',').map(x => x.trim()).filter(Boolean).map(x => `<span class="acc-type">${accEsc(x)}</span>`).join('') || '<span class="acc-type acc-type-none">Type not set</span>';

/* ---------- Order form: customer list se ---------- */
function accFindByName(v) { v = String(v || '').trim().toLowerCase(); return v ? custCache.find(c => String(c.CompanyName || '').trim().toLowerCase() === v) : null; }
function accOrderPick(c, contactId) {
  const idEl = document.getElementById('o-custid'), wrap = document.getElementById('o-contact-wrap'), sel = document.getElementById('o-contact'), note = document.getElementById('o-acct-note');
  if (!idEl) return;
  idEl.value = c ? c.CustomerID : '';
  if (note) note.innerHTML = c ? `🏢 ${accTypeBadges(c.Type)} <span class="c360-muted">${accEsc(c.CustomerID)}</span>` : '';
  const cs = c && Array.isArray(c.contacts) ? c.contacts.filter(x => x.Active !== 'No') : [];
  if (wrap) wrap.style.display = ACC_MODE && c ? '' : 'none';
  if (sel) {
    sel.innerHTML = '<option value="">— Not specified —</option>' + cs.map(x => `<option value="${accEsc(x['Contact ID'])}" data-ph="${accEsc(x.Phone)}">${accEsc(x.Name)}${x.Role ? ' · ' + accEsc(x.Role) : ''}${x.Phone ? ' · ' + accEsc(x.Phone) : ''}${x.Primary === 'Yes' ? ' ⭐' : ''}</option>`).join('');
    const pick = contactId || (cs.find(x => x.Primary === 'Yes') || cs[0] || {})['Contact ID'] || '';
    sel.value = pick;
  }
}
function accContactChange() {
  const sel = document.getElementById('o-contact'), o = sel && sel.selectedOptions[0];
  if (o && o.dataset.ph) { const ph = document.getElementById('o-phone'); ph.value = o.dataset.ph; clearErr(ph); }
}
function accOrderNew() {
  ACC_CTX = { from: 'order' };
  accOpenForm(null, { name: document.getElementById('o-cust').value.trim(), phone: document.getElementById('o-phone').value.trim(), city: document.getElementById('o-city').value.trim() });
}
// validateOrderMeta se: list ka customer chuna hai?
function accOrderCheck() {
  if (!ACC_MODE) return true;
  const el = document.getElementById('o-cust'), id = document.getElementById('o-custid');
  if (!el || !el.value.trim()) return true;           // khaali → purana "required" message
  const c = accFindByName(el.value);
  if (c && id && !id.value) accOrderPick(c);
  if (id && id.value) return true;
  markErr(el);
  toast('Pick the customer from the list — or click "+ New" to create the account', 'e');
  return false;
}

/* ---------- Account form (naya / edit) ---------- */
function accModals() {
  if (document.getElementById('acctModal')) return;
  document.body.insertAdjacentHTML('beforeend', `
<div class="modal-overlay" id="acctModal"><div class="modal" style="max-width:640px;">
  <div class="modal-head"><div class="modal-title" id="acctTitle">New Account</div><button class="modal-close" onclick="closeModal('acctModal')">✕</button></div>
  <div class="modal-body">
    <div id="af-pick" class="acc-kinds">
      <button type="button" class="acc-kind" onclick="accSetKind('customer')"><span class="acc-kind-ic">🏢</span><b>Customer</b><span>OEM, dealer or retail buyer — someone we sell to</span></button>
      <button type="button" class="acc-kind" onclick="accSetKind('vendor')"><span class="acc-kind-ic">🏭</span><b>Vendor</b><span>Supplier — someone we buy material or services from</span></button>
    </div>
    <div id="af-form">
    <div class="acc-kind-bar" id="af-kindbar"><span id="af-kindname"></span><button type="button" class="btn btn-sm" onclick="accSetKind('')">← Change</button></div>
    <div id="acctDup"></div>
    <input type="hidden" id="af-id"><input type="hidden" id="af-kind">
    <div class="form-grid">
      <div class="form-group full"><label class="form-label" id="af-name-l">Account name *</label><input class="form-control" id="af-name" placeholder="Company / shop name (or person's name for retail)"></div>
      <div class="form-group full" id="af-types-wrap"><label class="form-label">Type *</label><div class="acc-chips" id="af-types"></div></div>
      <div class="form-group"><label class="form-label">City</label><input class="form-control" id="af-city"></div>
      <div class="form-group"><label class="form-label">State</label><input class="form-control" id="af-state"></div>
      <div class="form-group"><label class="form-label">GSTIN</label><input class="form-control" id="af-gst" maxlength="15" style="text-transform:uppercase"></div>
      <div class="form-group"><label class="form-label" id="af-credit-l">Credit days</label><input class="form-control" id="af-credit" inputmode="numeric"></div>
      <div class="form-group acc-edit-only acc-vendor-new"><label class="form-label">PAN</label><input class="form-control" id="af-pan" maxlength="10" style="text-transform:uppercase"></div>
      <div class="form-group acc-edit-only acc-vendor-new"><label class="form-label">Pincode</label><input class="form-control" id="af-pin" inputmode="numeric" maxlength="6"></div>
      <div class="form-group full acc-edit-only acc-vendor-new"><label class="form-label">Address</label><input class="form-control" id="af-addr"></div>
    </div>
    <div class="acc-new-only">
      <div class="acc-sub">First contact <span class="c360-muted">— the person you deal with</span></div>
      <div class="form-grid">
        <div class="form-group"><label class="form-label">Name</label><input class="form-control" id="af-cname"></div>
        <div class="form-group"><label class="form-label">Role</label><select class="form-control" id="af-crole"></select></div>
        <div class="form-group"><label class="form-label">Phone</label><input class="form-control" id="af-cphone" inputmode="numeric" maxlength="13"></div>
        <div class="form-group"><label class="form-label">Email</label><input class="form-control" id="af-cemail"></div>
      </div>
    </div>
    </div>
  </div>
  <div class="modal-foot"><button class="btn" onclick="closeModal('acctModal')">Cancel</button><button class="btn btn-primary" id="af-save" onclick="accSave()">Save</button></div>
</div></div>
<div class="modal-overlay" id="conModal"><div class="modal" style="max-width:520px;">
  <div class="modal-head"><div class="modal-title" id="conTitle">Add Contact</div><button class="modal-close" onclick="closeModal('conModal')">✕</button></div>
  <div class="modal-body">
    <input type="hidden" id="cf-id"><input type="hidden" id="cf-acc">
    <div class="form-grid">
      <div class="form-group"><label class="form-label">Name *</label><input class="form-control" id="cf-name"></div>
      <div class="form-group"><label class="form-label">Role</label><select class="form-control" id="cf-role"></select></div>
      <div class="form-group"><label class="form-label">Phone</label><input class="form-control" id="cf-phone" inputmode="numeric" maxlength="13"></div>
      <div class="form-group"><label class="form-label">Alt phone</label><input class="form-control" id="cf-alt" inputmode="numeric" maxlength="13"></div>
      <div class="form-group full"><label class="form-label">Email</label><input class="form-control" id="cf-email"></div>
      <div class="form-group"><label class="acc-chk"><input type="checkbox" id="cf-primary"> Primary contact ⭐</label></div>
      <div class="form-group" id="cf-active-wrap"><label class="acc-chk"><input type="checkbox" id="cf-active" checked> Active</label></div>
    </div>
  </div>
  <div class="modal-foot"><button class="btn" onclick="closeModal('conModal')">Cancel</button><button class="btn btn-primary" id="cf-save" onclick="accContactSave()">Save</button></div>
</div></div>
<div class="modal-overlay" id="convModal"><div class="modal" style="max-width:600px;">
  <div class="modal-head"><div class="modal-title" id="convTitle">Convert lead</div><button class="modal-close" onclick="closeModal('convModal')">✕</button></div>
  <div class="modal-body" id="convBody"></div>
</div></div>
<div class="modal-overlay" id="dupModal"><div class="modal" style="max-width:980px;">
  <div class="modal-head"><div class="modal-title">Duplicate accounts</div><button class="modal-close" onclick="closeModal('dupModal')">✕</button></div>
  <div class="modal-body" id="dupBody"></div>
</div></div>
<div class="modal-overlay" id="accSetModal"><div class="modal" style="max-width:520px;">
  <div class="modal-head"><div class="modal-title">Account types &amp; contact roles</div><button class="modal-close" onclick="closeModal('accSetModal')">✕</button></div>
  <div class="modal-body"><div class="form-grid">
    <div class="form-group full"><label class="form-label">Account types (comma separated)</label><input class="form-control" id="as-types"></div>
    <div class="form-group full"><label class="form-label">Contact roles (comma separated)</label><input class="form-control" id="as-roles"></div>
  </div><div class="c360-muted" style="font-size:12px;">Removing a type does not change accounts that already use it.</div></div>
  <div class="modal-foot"><button class="btn" onclick="closeModal('accSetModal')">Cancel</button><button class="btn btn-primary" onclick="accSettingsSave(this)">Save</button></div>
</div></div>`);
}
// Customer ya Vendor — dono ka apna form. k: 'customer' | 'vendor' | '' (pehle poochho)
const accIsVendor = t => String(t || '').split(',').some(x => x.trim().toLowerCase() === 'vendor');
// sirf Vendor (customer type koi nahi) — aise account customer list / order me nahi aate
const accVendorOnly = t => { const a = String(t || '').split(',').map(x => x.trim().toLowerCase()).filter(Boolean); return a.length > 0 && a.every(x => x === 'vendor'); };
function accSetKind(k) {
  const m = document.getElementById('acctModal'), isNew = !document.getElementById('af-id').value, v = k === 'vendor';
  document.getElementById('af-kind').value = k;
  document.getElementById('af-pick').style.display = k ? 'none' : '';
  document.getElementById('af-form').style.display = k ? '' : 'none';
  document.getElementById('af-save').style.display = k ? '' : 'none';
  document.getElementById('af-kindbar').style.display = (k && isNew && m.dataset.pick === '1') ? '' : 'none';
  document.getElementById('acctDup').innerHTML = '';
  if (!k) { document.getElementById('acctTitle').textContent = 'New Account'; return; }
  document.getElementById('acctTitle').textContent = (isNew ? 'New ' : 'Edit ') + (v ? 'Vendor' : (isNew ? 'Customer' : 'Account'));
  document.getElementById('af-kindname').textContent = v ? '🏭 Vendor' : '🏢 Customer';
  document.getElementById('af-name-l').textContent = v ? 'Vendor name *' : 'Account name *';
  document.getElementById('af-name').placeholder = v ? 'Supplier / company name' : "Company / shop name (or person's name for retail)";
  document.getElementById('af-credit-l').textContent = v ? 'Payment terms (days)' : 'Credit days';
  document.getElementById('af-types-wrap').style.display = v ? 'none' : '';
  m.querySelectorAll('.acc-edit-only').forEach(e => { e.style.display = (!isNew || (v && e.classList.contains('acc-vendor-new'))) ? '' : 'none'; });
  setTimeout(() => document.getElementById(isNew ? 'af-name' : 'af-city').focus(), 60);
}
function accRoleOpts(sel, v) { sel.innerHTML = '<option value="">—</option>' + ACC_META.roles.map(r => `<option${r === v ? ' selected' : ''}>${accEsc(r)}</option>`).join(''); }
function accTypeChips(cur) {
  const on = String(cur || '').split(',').map(x => x.trim());
  document.getElementById('af-types').innerHTML = ACC_META.types.filter(t => !accIsVendor(t)).map(t => `<label class="acc-chip"><input type="checkbox" value="${accEsc(t)}"${on.includes(t) ? ' checked' : ''}> ${accEsc(t)}</label>`).join('');
}
// a = existing account (edit) ya null (naya); pre = {name, phone, city, state, cname, email}
function accOpenForm(a, pre) {
  accModals();
  if (a) ACC_CTX = null;
  pre = pre || {};
  const set = (id, v) => { document.getElementById(id).value = v == null ? '' : v; };
  document.getElementById('acctDup').innerHTML = '';
  document.getElementById('acctTitle').textContent = a ? 'Edit Account' : 'New Account';
  document.querySelectorAll('#acctModal .acc-new-only').forEach(e => { e.style.display = a ? 'none' : ''; });
  document.querySelectorAll('#acctModal .acc-edit-only').forEach(e => { e.style.display = a ? '' : 'none'; });
  set('af-id', a ? a['Account ID'] : '');
  set('af-name', a ? a['Account Name'] : pre.name); set('af-city', a ? a.City : pre.city); set('af-state', a ? a.State : pre.state);
  set('af-gst', a ? a.GSTIN : ''); set('af-credit', a ? a['Credit Days'] : ''); set('af-pan', a ? a.PAN : ''); set('af-pin', a ? a.Pincode : ''); set('af-addr', a ? a.Address : '');
  set('af-cname', pre.cname || ''); set('af-cphone', pre.phone || ''); set('af-cemail', pre.email || '');
  accRoleOpts(document.getElementById('af-crole'), pre.role || '');
  accTypeChips(a ? a.Type : pre.type || '');
  const fin = !!(a && C360 && C360.can && C360.can.financeOnly);
  ['af-name'].forEach(id => { document.getElementById(id).disabled = fin; });
  document.querySelectorAll('#af-types input').forEach(i => { i.disabled = fin; });
  const b = document.getElementById('af-save'); b.disabled = false; b.textContent = 'Save';
  // Naya account list se → pehle Customer / Vendor poochho. Order / lead se → hamesha Customer.
  const pick = !a && !pre.kind && !(ACC_CTX && (ACC_CTX.from === 'order' || ACC_CTX.from === 'lead')) && !pre.name;
  document.getElementById('acctModal').dataset.pick = pick ? '1' : '';
  openModal('acctModal');
  accSetKind(a ? (accIsVendor(a.Type) ? 'vendor' : 'customer') : (pick ? '' : (pre.kind || 'customer')));
}
function accSave(force) {
  const g = id => document.getElementById(id).value.trim();
  const id = g('af-id');
  const vendor = document.getElementById('af-kind').value === 'vendor';
  const types = vendor ? 'Vendor' : [...document.querySelectorAll('#af-types input:checked')].map(i => i.value).join(', ');
  const vx = { PAN: g('af-pan').toUpperCase(), Pincode: g('af-pin'), Address: g('af-addr') };   // naye vendor ki extra jaankari
  const p = { action: 'acctSave', 'Account Name': g('af-name'), Type: types, City: g('af-city'), State: g('af-state'), GSTIN: g('af-gst').toUpperCase(), 'Credit Days': g('af-credit') };
  if (id) Object.assign(p, { 'Account ID': id, PAN: g('af-pan').toUpperCase(), Pincode: g('af-pin'), Address: g('af-addr') });
  else Object.assign(p, { contactName: g('af-cname'), contactRole: g('af-crole'), contactPhone: g('af-cphone'), contactEmail: g('af-cemail') });
  if (!p['Account Name']) return toast('Enter the account name', 'e');
  if (!id && !types) return toast('Choose at least one type', 'e');
  const oldGst = id && C360 && C360.account ? String(C360.account.GSTIN || '').toUpperCase() : '';
  if (p.GSTIN && p.GSTIN !== oldGst && p.GSTIN.length !== 15) return toast('GSTIN must be 15 characters', 'e');
  if (!id && p.contactPhone && !isValidPhone(p.contactPhone.replace(/\D/g, '').slice(-10))) return toast('Enter a valid 10-digit phone number', 'e');
  if (ACC_CTX && ACC_CTX.lead && !id) p.leadId = ACC_CTX.lead;
  if (force) p.force = 'true';
  if (id && C360 && C360.account && C360.account['Account Name'] !== p['Account Name'] && confirm('Rename it in old orders, challans and other records too?\n\nOK = rename everywhere · Cancel = only the account')) p.renameRecords = 'true';
  const b = document.getElementById('af-save'); b.disabled = true; b.textContent = 'Saving…';
  api(p, r => {
    b.disabled = false; b.textContent = 'Save';
    if (!r || !r.success) return toast((r && r.message) || 'Save failed', 'e');
    if (r.duplicate) return accShowDup(r.matches, !!id, r.blocked);
    // Naya vendor: PAN / Pincode / Address sirf edit wale raaste se save hote hain → turant doosri call
    if (!id && vendor && (vx.PAN || vx.Pincode || vx.Address) && (r.id || (r.account && r.account['Account ID'])))
      api(Object.assign({ action: 'acctSave', 'Account ID': r.id || r.account['Account ID'], 'Account Name': p['Account Name'], Type: p.Type, City: p.City, State: p.State, GSTIN: p.GSTIN, 'Credit Days': p['Credit Days'], force: 'true' }, vx), x => {
        if (!x || !x.success) toast('Vendor saved, but address / PAN could not be saved. Open it and edit.', 'e');
        else if (C360 && document.getElementById('page-customer').classList.contains('active')) openCustomer(r.id || r.account['Account ID'], '', '', true);
      });
    toast(id ? 'Account updated' + (r.renamed ? ` · renamed in ${r.renamed} places` : '') : `Account ${r.id} created`, 's');
    closeModal('acctModal');
    custCache = []; accEnsure(() => accAfterSave(r.account, r.contactId));
  });
}
// "pehle se hai" — use karo / kholo / phir bhi banao
function accShowDup(list, isEdit, blocked) {
  const box = document.getElementById('acctDup');
  // same naam / same GSTIN = pakka duplicate → "phir bhi banao" nahi (backend bhi rokta hai)
  blocked = blocked || list.some(a => (a.why || []).some(w => w === 'same name' || w === 'same GSTIN'));
  const useBtn = ACC_CTX && (ACC_CTX.from === 'order' || ACC_CTX.from === 'lead');
  box.innerHTML = `<div class="acc-dup"><b>⚠ Looks like this account already exists:</b>${list.map(a => `
    <div class="acc-dup-row"><div><b>${accEsc(a['Account Name'])}</b> <span class="c360-muted">${accEsc(a['Account ID'])}</span> ${accTypeBadges(a.Type)}
      <div class="c360-sub">${accEsc([a.City, (a.why || []).join(', ')].filter(Boolean).join(' · '))}</div></div>
      <div>${useBtn ? `<button class="btn btn-sm btn-primary" onclick="accUseExisting('${accEsc(a['Account ID'])}')">Use this</button>` : `<button class="btn btn-sm" onclick="closeModal('acctModal');openCustomer('${accEsc(a['Account ID'])}')">Open</button>`}</div></div>`).join('')}
    <div style="margin-top:8px;">${blocked
      ? `<div style="font-size:12.5px;color:var(--error);">Same name or GSTIN already exists — ${useBtn ? 'use that account' : 'open and use that account'}. ${isEdit ? 'If they are the same company, ask Admin to merge them.' : ''}</div>`
      : `<button class="btn btn-sm" onclick="accSave(true)">${isEdit ? 'Save anyway' : 'It is different — create anyway'}</button>`}</div></div>`;
}
function accUseExisting(id) {
  closeModal('acctModal');
  accEnsure(() => { const c = custCache.find(x => x.CustomerID === id); if (c) accAfterSave({ 'Account ID': id }, ''); });
}
// save ke baad: kahan se aaye the wahan wapas
function accAfterSave(acc, contactId) {
  const ctx = ACC_CTX || {}; ACC_CTX = null;
  const id = acc && acc['Account ID'];
  const c = custCache.find(x => x.CustomerID === id);
  if (ctx.from === 'order' && c) {
    const el = document.getElementById('o-cust'); el.value = c.CompanyName; clearErr(el);
    onCustNameInput(); accOrderPick(c, contactId);
    return;
  }
  if (ctx.from === 'lead' && c) return accLeadToOrder(ctx.lead, c, ctx);
  if (ctx.from === 'list') { if (typeof loadCustomers === 'function') loadCustomers(); return openCustomer(id); }
  if (C360 && document.getElementById('page-customer').classList.contains('active')) openCustomer(id, '', '', true);
}

/* ---------- Contact form ---------- */
function accContactOpen(accId, conId) {
  accModals();
  const a = C360 && C360.account;
  const c = conId && a ? a.contacts.find(x => x['Contact ID'] === conId) : null;
  const set = (id, v) => { document.getElementById(id).value = v == null ? '' : v; };
  document.getElementById('conTitle').textContent = c ? 'Edit Contact' : 'Add Contact';
  set('cf-id', c ? c['Contact ID'] : ''); set('cf-acc', accId);
  set('cf-name', c ? c.Name : ''); set('cf-phone', c ? c.Phone : ''); set('cf-alt', c ? c['Alt Phone'] : ''); set('cf-email', c ? c.Email : '');
  accRoleOpts(document.getElementById('cf-role'), c ? c.Role : '');
  document.getElementById('cf-primary').checked = !!(c && c.Primary === 'Yes');
  document.getElementById('cf-active').checked = !c || c.Active !== 'No';
  document.getElementById('cf-active-wrap').style.display = c ? '' : 'none';
  openModal('conModal');
  setTimeout(() => document.getElementById('cf-name').focus(), 60);
}
function accContactSave(force) {
  const g = id => document.getElementById(id).value.trim();
  const id = g('cf-id');
  const p = { action: 'acctContactSave', 'Account ID': g('cf-acc'), Name: g('cf-name'), Role: g('cf-role'), Phone: g('cf-phone'), 'Alt Phone': g('cf-alt'), Email: g('cf-email'),
    Primary: document.getElementById('cf-primary').checked ? 'Yes' : '' };
  if (id) { p['Contact ID'] = id; p.Active = document.getElementById('cf-active').checked ? 'Yes' : 'No'; }
  if (!p.Name) return toast('Enter the contact name', 'e');
  if (force) p.force = 'true';
  const b = document.getElementById('cf-save'); b.disabled = true; b.textContent = 'Saving…';
  api(p, r => {
    b.disabled = false; b.textContent = 'Save';
    if (!r || !r.success) return toast((r && r.message) || 'Save failed', 'e');
    if (r.duplicate) { if (confirm('⚠ ' + r.msg + '.\n\nSave anyway?')) accContactSave(true); return; }
    toast(id ? 'Contact updated' : 'Contact added', 's');
    closeModal('conModal'); custCache = [];
    if (C360 && C360.account) { C360.account = r.account; renderC360(); c360Batteries(); }
  });
}

/* ---------- Lead → Account → Order ---------- */
function accConvertLead(id) {
  const l = ldAll.find(x => x['Lead ID'] === id); if (!l) return;
  accModals();
  const name = l.Company || l['Customer Name'];
  document.getElementById('convTitle').textContent = 'Convert lead ' + id;
  document.getElementById('convBody').innerHTML = '<div class="loading"><div class="spin"></div></div>';
  openModal('convModal');
  accEnsure(() => api({ action: 'acctMatch', name, phone: l.Phone || '' }, r => {
    const list = (r && r.success && r.data) || [];
    const pre = { name, phone: l.Phone, city: l.City, state: l.State, cname: l['Customer Name'], email: l.Email, role: l.Company ? '' : 'Owner', type: l.Company ? '' : 'Retail' };
    ACC_CTX = { from: 'lead', lead: id, person: l['Customer Name'], phone: l.Phone, email: l.Email };
    document.getElementById('convBody').innerHTML = `
      <div class="rec-note">🎯 <b>${accEsc(name)}</b>${l['Customer Name'] && l.Company ? ' · ' + accEsc(l['Customer Name']) : ''}${l.Phone ? ' · ' + accEsc(l.Phone) : ''}${l.City ? ' · ' + accEsc(l.City) : ''}</div>
      ${list.length ? `<div class="acc-sub">Existing account${list.length > 1 ? 's' : ''} that match</div>` + list.map(a => `
        <div class="acc-dup-row"><div><b>${accEsc(a['Account Name'])}</b> <span class="c360-muted">${accEsc(a['Account ID'])}</span> ${accTypeBadges(a.Type)}
          <div class="c360-sub">${accEsc([a.City, (a.why || []).join(', ')].filter(Boolean).join(' · '))}</div></div>
          <div><button class="btn btn-sm btn-primary" onclick="accConvertUse('${accEsc(a['Account ID'])}')">Use this account</button></div></div>`).join('') : '<div class="c360-muted" style="margin:6px 0 10px;">No existing account matches this lead.</div>'}
      <div style="margin-top:12px;display:flex;gap:8px;flex-wrap:wrap;"><button class="btn ${list.length ? '' : 'btn-primary'}" id="convNew">+ Create new account</button><button class="btn" onclick="closeModal('convModal')">Cancel</button></div>`;
    document.getElementById('convNew').onclick = () => { closeModal('convModal'); accOpenForm(null, pre); };
  }));
}
function accConvertUse(accId) {
  const ctx = ACC_CTX; if (!ctx) return;
  const c = custCache.find(x => x.CustomerID === accId);
  api({ action: 'acctLinkLead', leadId: ctx.lead, 'Account ID': accId }, r => {
    if (!r || !r.success) return toast((r && r.message) || 'Could not link the lead', 'e');
    closeModal('convModal');
    accLeadToOrder(ctx.lead, c || { CustomerID: accId, CompanyName: r.account['Account Name'], contacts: r.account.contacts, Type: r.account.Type }, ctx);
  });
}
// lead ka insaan is account ka contact nahi hai to pooch ke jod do, phir order form
function accLeadToOrder(leadId, c, ctx) {
  ACC_CTX = null;
  const ph = String(ctx.phone || '').replace(/\D/g, '').slice(-10);
  const has = (c.contacts || []).some(x => String(x.Phone || '').slice(-10) === ph || String(x.Name || '').trim().toLowerCase() === String(ctx.person || '').trim().toLowerCase());
  const open = contactId => {
    const l = ldAll.find(x => x['Lead ID'] === leadId) || {};
    resetOrderForm();
    LD_ORDER_FOR = leadId;
    openModal('orderModal');
    const el = document.getElementById('o-cust'); el.value = c.CompanyName;
    onCustNameInput(); accOrderPick(c, contactId);
    if (l['Assigned To']) { const s = document.getElementById('o-sales'); if ([...s.options].some(o => o.value === l['Assigned To'])) s.value = l['Assigned To']; }
    if (ph && !document.getElementById('o-phone').value) document.getElementById('o-phone').value = ph;
    const body = document.querySelector('#orderModal .modal-body');
    if (body) body.insertAdjacentHTML('afterbegin', `<div id="ldOrderNote" class="rec-note">📋 Order from lead <b>${recEsc(leadId)}</b> for <b>${recEsc(c.CompanyName)}</b> — it will be linked to the lead and the account</div>`);
  };
  if (!has && ctx.person && ph && confirm(`Add ${ctx.person} (${ph}) as a contact of ${c.CompanyName}?`)) {
    api({ action: 'acctContactSave', 'Account ID': c.CustomerID, Name: ctx.person, Phone: ph, Email: ctx.email || '', force: 'true' }, r => {
      if (r && r.success && r.account) { c.contacts = r.account.contacts; custCache = []; accEnsure(() => {}); }
      open(r && r.id);
    });
  } else open('');
}

/* ---------- Duplicates (Admin) ---------- */
let ACC_DUP = null;
function accDupOpen(tab) {
  accModals(); openModal('dupModal');
  document.getElementById('dupBody').innerHTML = '<div class="loading"><div class="spin"></div></div>';
  if (tab === 'history') return accMergeHistory();
  api({ action: 'acctDupes' }, r => {
    if (!r || !r.success) { document.getElementById('dupBody').innerHTML = `<div class="empty"><div class="empty-txt">${accEsc((r && r.message) || 'Could not load')}</div></div>`; return; }
    ACC_DUP = r; accDupRender();
  });
}
function accDupTabs(on) {
  return `<div class="acc-tabs"><button class="btn btn-sm ${on === 'dup' ? 'btn-primary' : ''}" onclick="accDupOpen()">Duplicates</button><button class="btn btn-sm ${on === 'history' ? 'btn-primary' : ''}" onclick="accDupOpen('history')">Merge history</button>
    ${ACC_DUP && ACC_DUP.noType ? `<span class="c360-muted" style="margin-left:auto;">${ACC_DUP.noType} account(s) have no type yet — open them from Customers to set it</span>` : ''}</div>`;
}
function accDupRender() {
  const g = ACC_DUP.groups;
  document.getElementById('dupBody').innerHTML = accDupTabs('dup') + (g.length ? g.map((grp, gi) => `
    <div class="card acc-grp">
      <div class="acc-grp-head"><b>${grp.accounts.length} accounts</b> <span class="c360-muted">· ${accEsc(grp.reasons.join(' · '))}</span></div>
      ${grp.accounts.map((a, i) => `
        <label class="acc-grp-row"><input type="radio" name="keep${gi}" value="${accEsc(a['Account ID'])}"${i === 0 ? ' checked' : ''}>
          <div class="acc-grp-main"><b>${accEsc(a['Account Name'])}</b> <span class="c360-muted">${accEsc(a['Account ID'])}</span> ${accTypeBadges(a.Type)}
            <div class="c360-sub">${accEsc([a.City, a.GSTIN && 'GST ' + a.GSTIN, (a.contacts || []).filter(c => c.Active !== 'No').map(c => c.Name + (c.Phone ? ' ' + c.Phone : '')).join(', ')].filter(Boolean).join(' · '))}</div></div>
          <div class="acc-grp-stats">${a.stats.orders} order${a.stats.orders === 1 ? '' : 's'} · ${c360Rs(a.stats.value)}${a.stats.last ? `<div class="c360-sub">last ${accEsc(fmtDisplayDate(a.stats.last))}</div>` : ''}</div>
        </label>`).join('')}
      <div class="acc-grp-foot"><button class="btn btn-sm btn-primary" onclick="accMerge(${gi}, this)">Merge into selected</button><button class="btn btn-sm" onclick="accNotDup(${gi}, this)">Not duplicates</button></div>
    </div>`).join('') : '<div class="empty"><div class="empty-ico">✅</div><div class="empty-txt">No duplicate accounts found</div></div>');
}
function accMerge(gi, btn) {
  const grp = ACC_DUP.groups[gi];
  const keep = (document.querySelector(`input[name="keep${gi}"]:checked`) || {}).value;
  const k = grp.accounts.find(a => a['Account ID'] === keep), others = grp.accounts.filter(a => a['Account ID'] !== keep);
  const n = others.reduce((s, a) => s + a.stats.orders, 0);
  if (!confirm(`Merge into "${k['Account Name']}" (${keep})?\n\n${others.map(a => '• ' + a['Account Name'] + ' (' + a['Account ID'] + ') — ' + a.stats.orders + ' orders').join('\n')}\n\n${n} order(s) and all related records (production, accounts, challans, leads, service) will move to ${k['Account Name']}. Contacts move too.\nYou can undo this from Merge history.`)) return;
  btn.disabled = true; btn.textContent = 'Merging…';
  api({ action: 'acctMerge', keep, ids: others.map(a => a['Account ID']).join(',') }, r => {
    if (!r || !r.success) { btn.disabled = false; btn.textContent = 'Merge into selected'; return toast((r && r.message) || 'Merge failed', 'e'); }
    toast(`Merged · ${r.cells} cells updated` + (r.skipped && r.skipped.length ? ' · battery spec kept as is' : ''), 's');
    custCache = []; accDupOpen();
  });
}
function accNotDup(gi, btn) {
  const grp = ACC_DUP.groups[gi];
  if (!confirm('Mark these as different accounts? They will not show here again.')) return;
  btn.disabled = true;
  api({ action: 'acctNotDup', ids: grp.ids.join(',') }, r => {
    if (!r || !r.success) { btn.disabled = false; return toast((r && r.message) || 'Failed', 'e'); }
    ACC_DUP.groups.splice(gi, 1); accDupRender();
  });
}
function accMergeHistory() {
  api({ action: 'acctMerges' }, r => {
    const rows = (r && r.success && r.data) || [];
    document.getElementById('dupBody').innerHTML = accDupTabs('history') + (rows.length ? `<div class="table-wrap"><table><thead><tr><th>When</th><th>Kept</th><th>Merged</th><th>Cells</th><th>By</th><th></th></tr></thead><tbody>${rows.map(m => `
      <tr><td>${accEsc(m.Time)}</td><td><b>${accEsc(m['Keep Name'])}</b> <span class="c360-muted">${accEsc(m['Keep ID'])}</span></td><td>${accEsc(m['Merged Names'] || m['Merged IDs'])}</td>
      <td>${accEsc(m['Cells Changed'])}</td><td>${accEsc(m.By)}</td>
      <td>${m.Undone === 'Yes' ? '<span class="c360-muted">Undone</span>' : `<button class="btn btn-sm" onclick="accUndo('${accEsc(m['Merge ID'])}', this)">Undo</button>`}</td></tr>`).join('')}</tbody></table></div>` : '<div class="empty"><div class="empty-txt">No merges yet</div></div>');
  });
}
function accUndo(mid, btn) {
  if (!confirm('Undo this merge? Names and IDs go back to how they were (cells changed since are left alone).')) return;
  btn.disabled = true;
  api({ action: 'acctUndo', mergeId: mid }, r => {
    if (!r || !r.success) { btn.disabled = false; return toast((r && r.message) || 'Undo failed', 'e'); }
    toast(`Undone · ${r.cells} cells restored` + (r.conflicts ? ` · ${r.conflicts} changed later, left as is` : ''), 's');
    custCache = []; accMergeHistory();
  });
}
function accSettingsOpen() {
  accModals();
  document.getElementById('as-types').value = ACC_META.types.join(', ');
  document.getElementById('as-roles').value = ACC_META.roles.join(', ');
  openModal('accSetModal');
}
function accSettingsSave(btn) {
  btn.disabled = true;
  api({ action: 'acctSettingsSave', types: document.getElementById('as-types').value, roles: document.getElementById('as-roles').value }, r => {
    btn.disabled = false;
    if (!r || !r.success) return toast((r && r.message) || 'Save failed', 'e');
    ACC_META = r.meta; toast('Saved', 's'); closeModal('accSetModal');
  });
}

/* ---------- Account page (renderC360 ka account wala hissa) ---------- */
function accSideHtml(r) {
  const a = r.account, can = r.can || {};
  const kv = [['City', [a.City, a.State].filter(Boolean).join(', ')], ['GSTIN', a.GSTIN], ['PAN', a.PAN], ['Credit days', a['Credit Days']], ['Sales owner', a['Sales Owner']], ['Address', [a.Address, a.Pincode].filter(Boolean).join(' - ')]]
    .map(([l, v]) => `<div class="c360-kv"><span>${l}</span><b>${v ? accEsc(v) : '—'}</b></div>`).join('');
  const cons = (a.contacts || []).map(c => `
    <div class="acc-con${c.Active === 'No' ? ' acc-con-off' : ''}">
      <div class="acc-con-av">${accEsc(String(c.Name || '?').charAt(0).toUpperCase())}</div>
      <div class="acc-con-main"><b>${accEsc(c.Name)}</b>${c.Primary === 'Yes' ? ' <span title="Primary contact">⭐</span>' : ''}${c.Role ? ` <span class="acc-role">${accEsc(c.Role)}</span>` : ''}${c.Active === 'No' ? ' <span class="c360-muted">(inactive)</span>' : ''}
        <div class="c360-sub">${[c.Phone && `<a href="tel:${accEsc(c.Phone)}">${accEsc(c.Phone)}</a>`, c['Alt Phone'] && accEsc(c['Alt Phone']), c.Email && accEsc(c.Email)].filter(Boolean).join(' · ') || '—'}</div></div>
      ${can.contacts ? `<button class="btn btn-sm acc-con-edit" onclick="accContactOpen('${accEsc(a['Account ID'])}','${accEsc(c['Contact ID'])}')" title="Edit">✎</button>` : ''}
    </div>`).join('');
  return `
    <div class="card c360-card">
      <div class="c360-av">${accEsc(String(a['Account Name'] || '?').trim().charAt(0).toUpperCase())}</div>
      <div class="c360-name">${accEsc(a['Account Name'])}</div>
      <div class="c360-id">${accEsc(a['Account ID'])}</div>
      <div class="acc-types">${accTypeBadges(a.Type)}</div>
      ${a['Old Names'] ? `<div class="c360-muted acc-aka">Also known as: ${accEsc(a['Old Names'].split('|').join(', '))}</div>` : ''}
      <div class="c360-info">${kv}</div>
      ${can.edit ? `<button class="btn btn-sm acc-edit-btn" onclick="accOpenForm(C360.account)">✎ Edit account</button>` : ''}
    </div>
    <div class="card c360-card acc-cons">
      <div class="acc-cons-head"><b>👥 Contacts</b> <span class="c360-n">${(a.contacts || []).filter(c => c.Active !== 'No').length}</span>
        ${can.contacts ? `<button class="btn btn-sm" onclick="accContactOpen('${accEsc(a['Account ID'])}')">+ Add</button>` : ''}</div>
      ${cons || '<div class="c360-empty">No contacts yet</div>'}
    </div>`;
}

/* ---------- Customers page: buttons ---------- */
function accListTools() {
  if (!ACC_MODE || document.getElementById('accTools')) return;
  const head = document.querySelector('#page-customers .card-head');
  if (!head) return;
  const add = head.querySelector('.btn-primary');
  if (add) add.setAttribute('onclick', "ACC_CTX={from:'list'};accOpenForm(null)");
  // ek hi group me (card-head space-between hai — teen alag cheezein hon to button beech me aa jaata hai)
  head.insertAdjacentHTML('beforeend', `<span id="accTools" class="acc-tools">${accIsAdmin() ? `<button class="btn" onclick="accDupOpen()">🔀 Duplicates</button><button class="btn" onclick="accSettingsOpen()" title="Account types & contact roles">⚙</button>` : ''}</span>`);
  if (add) document.getElementById('accTools').appendChild(add);
}
