/* ERP — Linked records (record pe click → us ka page) · core.js ke globals (user, API, nav…) use karta hai · erp/app.html me isi order me load */

/* =====================================================================
   LINKED RECORDS — Salesforce jaisa: naam / ID pe click → us record ka page
   Customer page (Customer 360): orders, payments, leads, Service tickets, Advance Replacement
   Dusre app ka record (ticket, case) → Suite khud sahi app kholta hai (open-record message)
   ===================================================================== */
let LD_ORDER_FOR = '';                 // lead se order ban raha hai to us lead ki ID
let C360 = null, C360_BACK = null;      // abhi khula customer + kahan se aaye the
const recEsc = v => String(v == null ? '' : v).replace(/[<>&"']/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&#39;' }[c]));
// link banane wale (click → record)
function recA(type, key, text, nm) {
  if (!key) return recEsc(text || '');
  return `<a href="#" class="rec-link" data-t="${recEsc(type)}" data-k="${recEsc(key)}"${nm ? ` data-n="${recEsc(nm)}"` : ''} onclick="return recGo(this, event)">${recEsc(text || key)}</a>`;
}
// customer link: naam hi asli pehchaan (same phone wale doosre customer pe nahi jaana). vname = master me jo naam hoga (lead me Company)
function custLink(name, phone, id, vname) {
  name = String(name || '').trim(); if (!name) return '—';
  const k = String(id || '').trim() || name;
  return recA('customer', k, name, String(vname || name).trim());
}
function ordLink(id) { return id ? recA('order', id, id) : ''; }
function recGo(el, e) { if (e) { e.preventDefault(); e.stopPropagation(); } openRec(el.dataset.t, el.dataset.k, el.dataset.n); return false; }
// kaunsa record kahan khulta hai
function openRec(type, key, nm) {
  if (type === 'customer') return openCustomer(key, nm);
  if (type === 'order') return openOrderRec(key);
  if (type === 'lead') return openLeadRec(key);
  suiteOpen(type, key);   // ticket / case → Service Hub
}
function suiteOpen(type, id) {
  if (window.parent === window) return toast('This record opens inside Litpax Suite', 'w');
  try { window.parent.postMessage({ source: 'litpax-suite', type: 'open-record', rtype: type, id: id }, location.origin); } catch (e) {}
}
function suiteCan(mod) { try { return (sessionStorage.getItem('suite_can') || '').split(',').indexOf(mod) !== -1; } catch (e) { return false; } }

// ---- Order: wahi purana detail popup ----
function openOrderRec(id) {
  closeModal('orderDetailModal');
  const o = (allOrders || []).find(x => x['Order ID'] === id) || (adAllOrders || []).find(x => x['Order ID'] === id);
  if (o) return viewOrder(o);
  api({ action: 'getOrders' }, r => {
    const f = ((r && r.data) || []).find(x => x['Order ID'] === id);
    if (!f) return toast(id + ' not found', 'e');
    if (user.role === 'Sales' && user.salesName && (f['Sales Person Name'] || '') !== user.salesName) return toast(id + ' is not your order', 'e');
    viewOrder(f);
  });
}
// ---- Lead: wahi lead form ----
function openLeadRec(id) {
  const go = () => { if (!ldAll.find(x => x['Lead ID'] === id)) return toast(id + ' not found (or not yours)', 'e'); openLeadModal(id); };
  if (ldLoaded) return go();
  api({ action: 'getLeads' }, r => {
    if (!r || !r.success) return toast((r && r.message) || 'Could not load leads', 'e');
    ldAll = r.data || []; ldMe = r.me || {}; ldPeople = r.salesPeople || []; ldLoaded = true; go();
  });
}
// ---- Lead → Order (lead ki details order form me) ----
function ldToOrder(id) {
  if (!ACC_MODE && !ldToOrder._chk) { ldToOrder._chk = 1; return accEnsure(() => ldToOrder(id)); }   // Accounts on? → convert flow
  if (ACC_MODE) return accConvertLead(id);
  const l = ldAll.find(x => x['Lead ID'] === id); if (!l) return;
  resetOrderForm();
  LD_ORDER_FOR = id;
  const set = (el, v) => { const e = document.getElementById(el); if (!e || !v) return; if (e.tagName === 'SELECT' && ![...e.options].some(o => o.value === v)) return; e.value = v; };
  set('o-cust', l.Company || l['Customer Name']); set('o-phone', l.Phone); set('o-city', l.City); set('o-sales', l['Assigned To']);
  openModal('orderModal');
  const body = document.querySelector('#orderModal .modal-body') || document.querySelector('#orderModal .modal');
  if (body) body.insertAdjacentHTML('afterbegin', `<div id="ldOrderNote" class="rec-note">📋 Lead <b>${recEsc(id)}</b> — the new order will be linked to this lead</div>`);
}

// ---- Customer page ----
function openCustomer(key, nm, hint) {
  key = String(key || '').trim(); if (!key) return;
  ['orderDetailModal', 'leadModal'].forEach(m => { const el = document.getElementById(m); if (el && el.classList.contains('show')) el.classList.remove('show'); });
  const cur = document.querySelector('.page.active');
  if (cur && cur.id !== 'page-customer') C360_BACK = { page: cur.id.replace('page-', ''), title: document.getElementById('pageTitle').textContent, sub: document.getElementById('pageSub').textContent };
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.getElementById('page-customer').classList.add('active');
  document.getElementById('pageTitle').textContent = ACC_MODE ? 'Account' : 'Customer';
  document.getElementById('pageSub').textContent = pageMeta.customer.sub;
  document.getElementById('c360').innerHTML = '<div class="loading"><div class="spin"></div></div>';
  api({ action: 'getCustomer360', key, name: String(nm || '').trim(), hint: String(hint || '').trim() }, r => {
    if (!r || !r.success) { document.getElementById('c360').innerHTML = `<div class="empty"><div class="empty-ico">👤</div><div class="empty-txt">${recEsc((r && r.message) || 'Could not load customer')}</div></div>`; return; }
    C360 = r; renderC360();
  });
}
function c360Back() {
  const b = C360_BACK;
  if (!b) return nav(roleAccess[user.role] ? roleAccess[user.role][0] : 'orders');
  const el = document.getElementById('nav-' + b.page);
  if (document.getElementById('page-' + b.page)) {
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    document.getElementById('page-' + b.page).classList.add('active');
    document.getElementById('pageTitle').textContent = b.title; document.getElementById('pageSub').textContent = b.sub;
    if (el) el.classList.add('active');
  }
}
const c360Rs = v => '₹' + fmt(Math.round(v || 0));
function c360Sec(icon, title, n, body, empty) {
  return `<div class="card c360-rel"><div class="card-head"><div class="card-title">${icon} ${title} <span class="c360-n">${n}</span></div></div>${n ? body : `<div class="c360-empty">${empty}</div>`}</div>`;
}
function c360Row(main, sub, right, extra) {
  return `<div class="c360-row"><div class="c360-main">${main}${sub ? `<div class="c360-sub">${sub}</div>` : ''}</div><div class="c360-right">${right || ''}${extra ? `<div class="c360-sub">${extra}</div>` : ''}</div></div>`;
}
function renderC360() {
  const r = C360, c = r.customer, t = r.totals;
  const can = suiteCan('m-service');
  const tkLink = (id) => can ? recA('ticket', id, id) : recEsc(id);
  const csLink = (id) => can ? recA('case', id, id) : recEsc(id);
  const tone = s => /dispatch|complete|closed|order confirmed|delivered/i.test(s) ? 'b-ready' : /lost|cancel|reject/i.test(s) ? 'b-credit' : 'b-pending';
  const pill = s => s ? `<span class="badge ${tone(s)}">${recEsc(s)}</span>` : '';
  const tel = c.Phone ? `<a href="tel:${recEsc(c.Phone)}">${recEsc(c.Phone)}</a>` : '—';
  const info = [['Contact', c.ContactPerson], ['Phone', tel, 1], ['City', c.City], ['GSTIN', c.GSTIN], ['Credit days', c.CreditDays], ['Added by', c['Added By']]]
    .map(([l, v, raw]) => `<div class="c360-kv"><span>${l}</span><b>${v ? (raw ? v : recEsc(v)) : '—'}</b></div>`).join('');
  const orders = r.orders.map(o => c360Row(`${ordLink(o.id)} <span class="c360-muted">· ${recEsc(fmtDisplayDate(o.date))}</span>`,
    recEsc([o.qty ? o.qty + ' batteries' : '', o.sales, o.final || ''].filter(Boolean).join(' · ')), `<b>${c360Rs(o.value)}</b>`,
    o.due > 0 ? `<span class="c360-due">Due ${c360Rs(o.due)}</span>` : (o.value ? '<span class="c360-ok">Paid</span>' : ''))).join('');
  const pays = r.payments.map(p => c360Row(`<b>${c360Rs(p.Amount)}</b> <span class="c360-muted">· ${recEsc(fmtDisplayDate(p.Date || p['Payment Date'] || ''))}</span>`,
    recEsc([p.Mode || p['Payment Mode'], p['Reference'] || p['Ref No'] || ''].filter(Boolean).join(' · ')), ordLink(p['Order ID']))).join('');
  const leads = r.leads.map(l => c360Row(`${recA('lead', l.id, l.id)} <span class="c360-muted">· ${recEsc(fmtDisplayDate(l.date))}</span>`,
    recEsc([l.app, l.qty ? '× ' + l.qty : '', l.assigned].filter(Boolean).join(' · ')), ldBadge(l.stage), l.orderId ? '📦 ' + ordLink(l.orderId) : '')).join('');
  const tks = r.tickets.map(k => c360Row(`${tkLink(k.id)} <span class="c360-muted">· ${recEsc(k.date)}</span>`,
    recEsc([k.complaint, k.model, k.items && +k.items ? k.items + ' items' : ''].filter(Boolean).join(' · ')), pill(k.status))).join('');
  const css = r.cases.map(k => c360Row(`${csLink(k.id)} <span class="c360-muted">· ${recEsc(k.date)}</span>`,
    recEsc([k.model, k.serial && 'SN ' + k.serial, k.warranty].filter(Boolean).join(' · ')), pill(k.status), k.ticket ? 'Ticket ' + tkLink(k.ticket) : '')).join('');
  if (r.isAccount) { ACC_MODE = true; if (r.meta) ACC_META = r.meta; document.getElementById('pageTitle').textContent = 'Account'; }
  const via = r.via && r.via.contact ? `<span class="c360-muted">Opened from phone → ${recEsc(r.via.contact.Name)}${r.via.contact.Role ? ' (' + recEsc(r.via.contact.Role) + ')' : ''}</span>` : '';
  document.getElementById('c360').innerHTML = `
    <div class="c360-top"><button class="btn btn-sm" onclick="c360Back()">← Back</button>${r.found ? '' : '<span class="c360-warn">⚠ Not in the customer master — showing records matched by name / phone</span>'}${via}</div>
    <div class="c360-grid">
      <div class="c360-side">
        ${r.isAccount ? accSideHtml(r) : `<div class="card c360-card">
          <div class="c360-av">${recEsc(String(c.CompanyName || '?').trim().charAt(0).toUpperCase())}</div>
          <div class="c360-name">${recEsc(c.CompanyName)}</div>
          <div class="c360-id">${recEsc(c.CustomerID || 'No ID')}</div>
          <div class="c360-info">${info}</div>
        </div>`}
        <div class="stats-row c360-kpis">
          <div class="stat c-blue"><div class="stat-lbl">Orders</div><div class="stat-val">${t.orders}</div></div>
          <div class="stat c-green"><div class="stat-lbl">Total business</div><div class="stat-val">${c360Rs(t.value)}</div></div>
          <div class="stat ${t.due ? 'c-red' : 'c-green'}"><div class="stat-lbl">Payment due</div><div class="stat-val">${c360Rs(t.due)}</div></div>
          <div class="stat ${r.tickets.some(k => !/closed|cancel/i.test(k.status)) ? 'c-amber' : ''}"><div class="stat-lbl">Service tickets</div><div class="stat-val">${r.tickets.length}</div></div>
        </div>
        ${r.hiddenOrders ? `<div class="c360-muted c360-hint">${r.hiddenOrders} order(s) belong to other salespeople (hidden from you)</div>` : ''}
      </div>
      <div class="c360-main-col">
        ${c360Sec('📦', 'Orders', r.orders.length, orders, 'No orders')}
        ${c360Sec('💰', 'Payments', r.payments.length, pays, 'No payments')}
        ${r.team === 'Admin' || r.team === 'Sales' ? c360Sec('🎯', 'Leads', r.leads.length, leads, 'No leads') : ''}
        ${c360Sec('🛠', 'Service tickets', r.tickets.length, tks, 'No service tickets')}
        ${c360Sec('🔁', 'Advance Replacement', r.cases.length, css, 'No replacement cases')}
      </div>
    </div>`;
}

// ---- Suite se aaya "ye record kholo" ----
function recFromSuite(rtype, id) {
  try { sessionStorage.removeItem('suite_open'); } catch (e) {}
  if (rtype === 'customer' && /\|/.test(String(id))) {   // Service / Replacement se: "phone|naam"
    const [ph, nm] = String(id).split('|');
    return openCustomer(ph || nm, '', ph ? nm : '');
  }
  if (rtype === 'page' && id && document.getElementById('page-' + id)) return nav(id, document.getElementById('nav-' + id));   // Suite ka "Accounts" → ERP ka page
  if (['customer', 'order', 'lead'].indexOf(rtype) !== -1 && id) openRec(rtype, id);
}
window.addEventListener('message', e => {
  if (e.origin !== location.origin || !e.data || e.data.source !== 'litpax-suite' || e.data.type !== 'open-record') return;
  recFromSuite(e.data.rtype, e.data.id);
});
setTimeout(() => {   // ERP pehli baar khula aur koi record kholna tha
  let p = null; try { p = JSON.parse(sessionStorage.getItem('suite_open') || 'null'); } catch (e) {}
  if (p && p.app === 'erp' && Date.now() - (p.t || 0) < 60000) recFromSuite(p.rtype, p.id);
}, 400);
