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

if (user.role === 'Sales' && user.salesName) {
  const sel = document.getElementById('o-sales');
  if (sel) {
    for (let i = 0; i < sel.options.length; i++) {
      if (sel.options[i].value === user.salesName) {
        sel.selectedIndex = i;
        sel.disabled = true;
        break;
      }
    }
  }
}

loadOrders();
