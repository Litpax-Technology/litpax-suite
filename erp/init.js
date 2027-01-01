/* ERP — INIT (order form defaults, first load) · core.js ke globals (user, API, nav…) use karta hai · erp/app.html me isi order me load */

// ========== INIT ==========
document.getElementById('o-date').value = new Date().toISOString().split('T')[0];
document.getElementById('o-date').readOnly = true;
document.getElementById('o-date').style.background = 'var(--surface2)';
document.getElementById('o-date').style.cursor = 'not-allowed';

markRequired(['o-date','o-sales','o-cust','o-phone','o-city','o-paymode','o-status','o-paystatus']);
markRequired(['e-cust','e-phone','e-city','e-paymode','e-status','e-paystatus']);
markRequired(['dsp-lr','dsp-transport','dsp-qty']);

// Field-error class ko auto-clear karo jab user field fix kare
document.addEventListener('input', e => {
  const t = e.target;
  if (t.classList && t.classList.contains('field-error') && t.value && String(t.value).trim()) t.classList.remove('field-error');
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.classList && t.classList.contains('field-error') && t.value) t.classList.remove('field-error');
});

/* Sales Person dropdown — naam code me nahi: Suite Staff ki "Sales Name" (+ purane orders ke naam) se */
function erpFillSalesNames() {
  const sel = document.getElementById('o-sales');
  if (!sel) return;
  api({ action: 'getStaff' }, r => {
    // login wale insaan ka Sales Name (server se) — wahi order pe jaata hai
    const mine = (r && r.me && r.me.team === 'Sales' && r.me.salesName) || (ERP_STAFF && ERP_STAFF.salesName) || (user.role === 'Sales' ? user.salesName : '');
    const names = {};
    ((r && r.staff) || []).forEach(s => { if (s.salesName) names[s.salesName] = 1; });
    (typeof allOrders !== 'undefined' ? allOrders : []).forEach(o => { const n = String(o['Sales Person Name'] || '').trim(); if (n) names[n] = 1; });
    if (mine) names[mine] = 1;
    const keep = sel.value;
    while (sel.options.length > 1) sel.remove(1);
    Object.keys(names).sort().forEach(n => sel.add(new Option(n, n)));
    if (mine) { sel.value = mine; sel.disabled = true; } else if (keep && names[keep]) sel.value = keep;
  });
}
erpFillSalesNames();

loadOrders();
