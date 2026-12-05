/* ERP — Customers list · core.js ke globals (user, API, nav…) use karta hai · erp/app.html me isi order me load */

// ========== MASTER DATA ==========
// ========== CUSTOMERS (Regular / Inactive / All) ==========
let allCustInsights = [], custFilter = 'regular';

function ensureCustPipeline() {
  if (document.getElementById('custPipeline')) return;
  const tbody = document.getElementById('custTable');
  const anchor = tbody && (tbody.closest('.card') || tbody.closest('table'));
  if (!anchor) return;
  anchor.insertAdjacentHTML('beforebegin', `
    <div id="custPipeline" style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-bottom:12px;">
      <button class="btn btn-sm cust-f-btn" id="cf-regular"  onclick="filterCustomers('regular')">🔁 Regular (<span id="cfc-regular">0</span>)</button>
      <button class="btn btn-sm cust-f-btn" id="cf-inactive" onclick="filterCustomers('inactive')">⚠️ Inactive (<span id="cfc-inactive">0</span>)</button>
      <button class="btn btn-sm cust-f-btn" id="cf-all"      onclick="filterCustomers('all')">👥 All (<span id="cfc-all">0</span>)</button>
      ${accIsAdmin() ? `<button class="btn btn-sm cust-f-btn" id="cf-vendors" onclick="filterCustomers('vendors')">🏭 Vendors (<span id="cfc-vendors">0</span>)</button>` : ''}
      <input class="form-control" id="custSearch" placeholder="Search name / city / phone..." oninput="renderCustomers()" style="max-width:240px;margin-left:auto;font-size:13px;">
    </div>`);
  const thead = tbody.closest('table')?.querySelector('thead');
  if (thead) thead.innerHTML = '<tr><th>Customer</th><th>City</th><th>Phone</th><th>Sales Person</th><th style="text-align:right;">Orders</th><th style="text-align:right;">Total Value</th><th>Last Order</th><th style="text-align:right;">Days Since</th><th style="text-align:right;">Avg Gap</th><th>Next Expected</th><th>Status</th><th>Actions</th></tr>';
}

function loadCustomers() {
  ensureCustPipeline();
  accEnsure(accListTools);   // Accounts: + Add → naya account, Admin: Duplicates
  if (accIsAdmin()) loadVendorAccounts();   // Admin: 🏭 Vendors (getCustomers me vendors nahi aate → acctList)
  const isSales = user.role === 'Sales' && user.salesName;
  document.getElementById('custTable').innerHTML = '<tr><td colspan="12"><div class="loading"><div class="spin"></div> Loading...</div></td></tr>';
  api({ action: 'getCustomerInsights', salesName: isSales ? user.salesName : '' }, r => {
    allCustInsights = (r.success && r.data) ? r.data : [];
    allCustInsights.forEach((c, i) => { c._i = i; });
    if (!r.success) toast(r.message || 'Could not load customers', 'e');
    renderCustomers();
  });
}

function filterCustomers(f) { custFilter = f; renderCustomers(); }

function renderCustomers() {
  const esc = v => String(v == null ? '' : v).replace(/[<>&"]/g, c => ({ '<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;' }[c]));
  // Customer lists me sirf customers. Vendors (Type = Vendor) sirf Admin ke "Vendors" filter me
  const all = allCustInsights.filter(c => !(c.cust && accVendorOnly(c.cust.Type)));
  const vendors = accIsAdmin() ? vendorAccs : [];
  setText('cfc-vendors', vendors.length);
  if (custFilter === 'vendors' && !accIsAdmin()) custFilter = 'regular';
  if (custFilter === 'vendors') return renderVendorAccounts(vendors);

  setText('cfc-regular',  all.filter(c => c.isRegular).length);
  setText('cfc-inactive', all.filter(c => c.isInactive).length);
  setText('cfc-all',      all.length);
  document.querySelectorAll('.cust-f-btn').forEach(b => b.classList.remove('btn-primary'));
  document.getElementById('cf-' + custFilter)?.classList.add('btn-primary');

  let data = custFilter === 'regular'  ? all.filter(c => c.isRegular)
           : custFilter === 'inactive' ? all.filter(c => c.isInactive)
           : all.slice();

  const q = (document.getElementById('custSearch')?.value || '').trim().toLowerCase();
  if (q) data = data.filter(c => [c.name, c.city, c.phone, c.salesPerson].some(v => String(v || '').toLowerCase().includes(q)));

  if (custFilter === 'regular')       data.sort((a, b) => (a.daysToNext ?? 9999) - (b.daysToNext ?? 9999));   // overdue pehle
  else if (custFilter === 'inactive') data.sort((a, b) => (b.daysSince ?? 0) - (a.daysSince ?? 0));         // sabse purana pehle
  else                                data.sort((a, b) => a.name.localeCompare(b.name));

  const tbl = document.getElementById('custTable');
  if (!data.length) { tbl.innerHTML = '<tr><td colspan="12"><div class="empty"><div class="empty-ico">👥</div><div class="empty-txt">No customers in this list</div></div></td></tr>'; return; }

  tbl.innerHTML = data.map(c => {
    const st = c.status === 'Overdue'  ? `<span class="badge b-delay">🔴 Overdue (${Math.abs(c.daysToNext)}d)</span>`
             : c.status === 'Due Soon' ? `<span class="badge b-pending">🟡 Due in ${c.daysToNext}d</span>`
             : c.status === 'On Track' ? `<span class="badge b-ready">🟢 On Track</span>` : '';
    const inact = c.isInactive ? ` <span class="badge b-credit">⚠️ Inactive</span>` : '';
    const noOrd = !c.orders ? `<span style="color:var(--text3);font-size:11px;">No orders</span>` : '';
    const dsCol = c.daysSince == null ? '—'
                : `<span style="font-weight:600;color:${c.daysSince > 30 ? 'var(--error)' : 'var(--text)'};">${c.daysSince}d</span>`;
    return `<tr>
      <td class="td-bold">${custLink(c.name, c.phone, c.cust && c.cust.CustomerID)}${ACC_MODE && c.cust ? '<div class="acc-types acc-types-sm">' + accTypeBadges(c.cust.Type) + '</div>' : ''}</td>
      <td>${esc(c.city) || '—'}</td>
      <td>${esc(c.phone) || '—'}</td>
      <td>${esc(c.salesPerson) || '—'}</td>
      <td style="text-align:right;font-weight:600;">${c.orders}</td>
      <td style="text-align:right;font-weight:600;color:var(--accent);">${c.totalValue ? '₹' + fmt(c.totalValue) : '—'}</td>
      <td>${c.lastOrder || '—'}</td>
      <td style="text-align:right;">${dsCol}</td>
      <td style="text-align:right;">${c.avgGap != null ? c.avgGap + 'd' : '—'}</td>
      <td>${c.nextExpected || '—'}</td>
      <td>${st}${inact}${noOrd}</td>
      <td style="white-space:nowrap;">
        ${(user.role === 'Sales' && c.cust) ? `<button class="btn btn-sm btn-warning" onclick="${ACC_MODE ? `openCustomer(allCustInsights[${c._i}].cust.CustomerID)` : `openCustEdit(allCustInsights[${c._i}].cust)`}" title="Edit">📝</button>` : ''}
        <button class="btn btn-sm btn-info" onclick="openCustDocs(allCustInsights[${c._i}].name)" title="Docs">📎</button>
        <button class="btn btn-sm" onclick="openBatterySpec(allCustInsights[${c._i}].name)" style="background:var(--warning-dim);color:var(--warning);border-color:var(--warning-b);" title="Battery Spec">🔋</button>
      </td>
    </tr>`;
  }).join('');
}
// Admin → Accounts → 🏭 Vendors (Purchase ke vendors bhi yahi hain) · data: ERP acctList (customers + vendors)
let vendorAccs = [];
function loadVendorAccounts() {
  api({ action: 'acctList' }, r => {
    if (!r || !r.success) toast('Vendors could not load: ' + ((r && r.message) || 'no response'), 'e');
    vendorAccs = (r && r.success && r.data) ? r.data.filter(a => accIsVendor(a.Type)) : [];
    setText('cfc-vendors', vendorAccs.length);
    if (custFilter === 'vendors') renderCustomers();
  });
}
function renderVendorAccounts(list) {
  const esc = v => String(v == null ? '' : v).replace(/[<>&"]/g, c => ({ '<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;' }[c]));
  document.querySelectorAll('.cust-f-btn').forEach(b => b.classList.remove('btn-primary'));
  document.getElementById('cf-vendors')?.classList.add('btn-primary');
  const q = (document.getElementById('custSearch')?.value || '').trim().toLowerCase();
  const ph = a => (a.primary && a.primary.phone) || '';
  let data = list.filter(a => !q || [a['Account Name'], a.City, ph(a), a.Category, a['Account ID']].some(v => String(v || '').toLowerCase().includes(q)));
  data.sort((a, b) => String(a['Account Name'] || '').localeCompare(String(b['Account Name'] || '')));
  const tbl = document.getElementById('custTable');
  if (!data.length) { tbl.innerHTML = '<tr><td colspan="12"><div class="empty"><div class="empty-ico">🏭</div><div class="empty-txt">No vendors</div></div></td></tr>'; return; }
  tbl.innerHTML = data.map(a => {
    const s = a.stats || {};
    return `<tr>
      <td class="td-bold">${custLink(a['Account Name'], ph(a), a['Account ID'])}<div class="acc-types acc-types-sm">${accTypeBadges(a.Type)} <span class="c360-muted">${esc(a['Account ID'])}</span></div></td>
      <td>${esc(a.City) || '—'}</td>
      <td>${esc(ph(a)) || '—'}</td>
      <td>${esc(a.Category) || '—'}</td>
      <td style="text-align:right;font-weight:600;">${s.pos || 0} PO</td>
      <td style="text-align:right;font-weight:600;color:var(--accent);">${s.poValue ? '₹' + fmt(s.poValue) : '—'}</td>
      <td>${esc(s.lastPo) || '—'}</td>
      <td colspan="4">${esc(a['Payment Terms']) || ''}</td>
      <td>${esc(a.Status) || ''}</td>
    </tr>`;
  }).join('');
}
function submitCust() {
  api({ action:'addCustomer', CompanyName:document.getElementById('c-name').value, ContactPerson:document.getElementById('c-contact').value, Phone:document.getElementById('c-phone').value, GSTIN:document.getElementById('c-gst').value, City:document.getElementById('c-city').value, CreditDays:document.getElementById('c-credit').value, 'Added By': user.salesName || user.name || '' }, r => {
    if (r.success) { toast('Customer added'); closeModal('custModal'); loadCustomers(); } else toast(r.message,'e');
  });
}

// Products = Master Models (Common BOM sheet) — read-only
function loadProducts() {
  masterModels = [];                       // tab kholne par fresh list
  loadMasterModels(renderProducts);
}
function renderProducts() {
  const esc = v => String(v == null ? '' : v).replace(/[<>&]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' }[c]));
  const q = (document.getElementById('productSearch').value || '').trim().toLowerCase();
  const rows = masterModels
    .filter(m => !q || [m.code, m.category, m.chemistry].join(' ').toLowerCase().includes(q))
    .sort((a, b) => String(a.category || '').localeCompare(String(b.category || '')) || String(a.code || '').localeCompare(String(b.code || '')));
  document.getElementById('productCount').textContent = masterModels.length ? `(${rows.length})` : '';
  if (!rows.length) {
    document.getElementById('productTable').innerHTML = `<tr><td colspan="6"><div class="empty"><div class="empty-ico">⚡</div><div class="empty-txt">No products</div></div></td></tr>`;
    return;
  }
  document.getElementById('productTable').innerHTML = rows.map((m, i) =>
    `<tr><td>${i + 1}</td><td class="td-id">${esc(m.code)}</td><td>${esc(m.category) || '—'}</td><td>${esc(m.chemistry) || '—'}</td><td>${esc(m.voltage) || '—'}</td><td>${esc(m.capacity) || '—'}</td></tr>`
  ).join('');
}

function loadSuppliers() {
  api({ action: 'getSuppliers' }, r => {
    if (!r.success || !r.data.length) { document.getElementById('suppTable').innerHTML = `<tr><td colspan="6"><div class="empty"><div class="empty-ico">🏭</div><div class="empty-txt">No suppliers</div></div></td></tr>`; return; }
    document.getElementById('suppTable').innerHTML = r.data.map(s => `<tr><td class="td-id">${s.SupplierID}</td><td class="td-bold">${s.CompanyName}</td><td>${s.ContactPerson}</td><td>${s.Phone}</td><td style="font-family:monospace;font-size:11px;">${s.GSTIN}</td><td>${s.City}</td></tr>`).join('');
  });
}
function submitSupp() {
  api({ action:'addSupplier', SupplierID:document.getElementById('s-id').value, CompanyName:document.getElementById('s-name').value, ContactPerson:document.getElementById('s-contact').value, Phone:document.getElementById('s-phone').value, GSTIN:document.getElementById('s-gst').value, City:document.getElementById('s-city').value }, r => {
    if (r.success) { toast('Supplier added'); closeModal('suppModal'); loadSuppliers(); } else toast(r.message,'e');
  });
}

function loadUsers() {
  api({ action: 'getUsers' }, r => {
    if (!r.success || !r.data.length) { document.getElementById('usersTable').innerHTML = `<tr><td colspan="5"><div class="empty"><div class="empty-ico">🔐</div><div class="empty-txt">No users</div></div></td></tr>`; return; }
    document.getElementById('usersTable').innerHTML = r.data.map(u => `<tr><td class="td-id">${u.UserID}</td><td class="td-bold">${u.Name}</td><td>${u.Username}</td><td><span class="badge b-processing">${u.Role}</span></td><td style="color:${u.IsActive===true||u.IsActive==='TRUE'?'var(--success)':'var(--error)'};">${u.IsActive===true||u.IsActive==='TRUE'?'✅ Active':'❌ Inactive'}</td></tr>`).join('');
  });
}
function submitUser() {
  api({ action:'addUser', UserID:document.getElementById('u-id').value, Name:document.getElementById('u-name').value, Username:document.getElementById('u-uname').value, Password:document.getElementById('u-pass').value, Role:document.getElementById('u-role').value, IsActive:true }, r => {
    if (r.success) { toast('User added'); closeModal('userModal'); loadUsers(); } else toast(r.message,'e');
  });
}
