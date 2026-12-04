/* ERP — My dashboard · core.js ke globals (user, API, nav…) use karta hai · erp/app.html me isi order me load */

// ========== MY DASHBOARD ==========
let myAllOrders = [];

function loadMyDashboard() {
  const fromEl = document.getElementById('my-from-date');
  const toEl   = document.getElementById('my-to-date');
  if (fromEl) fromEl.value = '';
  if (toEl)   toEl.value   = '';
  setMyRangeActiveBtn('all');
  api({ action: 'getOrders' }, r => {
    let orders = r.data || [];
    if (user.role === 'Sales' && user.salesName) {
      orders = orders.filter(o => (o['Sales Person Name']||'') === user.salesName);
    }
    myAllOrders = orders;
    renderMyDashboard();
  });
}

function setMyDateRange(preset) {
  const today = new Date();
  let from = null, to = null;
  if (preset === 'today') { from = today; to = today; }
  else if (preset === 'thismonth') { from = new Date(today.getFullYear(), today.getMonth(), 1); to = today; }
  else if (preset === 'lastmonth') {
    from = new Date(today.getFullYear(), today.getMonth()-1, 1);
    to   = new Date(today.getFullYear(), today.getMonth(), 0);
  } else if (preset === 'thisyear') { from = new Date(today.getFullYear(), 0, 1); to = today; }
  document.getElementById('my-from-date').value = from ? toInputDateStr(from) : '';
  document.getElementById('my-to-date').value   = to   ? toInputDateStr(to)   : '';
  setMyRangeActiveBtn(preset);
  renderMyDashboard();
}

function setMyRangeActiveBtn(preset) {
  document.querySelectorAll('.my-range-btn').forEach(b => b.classList.remove('btn-primary'));
  const btn = document.getElementById('my-range-' + preset + '-btn');
  if (btn) btn.classList.add('btn-primary');
}

function applyMyDateFilter() {
  setMyRangeActiveBtn('custom');
  renderMyDashboard();
}

function renderMyDashboard() {
  const fromVal = document.getElementById('my-from-date')?.value;  // "2026-08-22"
  const toVal   = document.getElementById('my-to-date')?.value;

  // from/to ko bhi parseDMY jaisa local-midnight banao (warna IST/UTC mismatch)
  function inputToTs(v, endOfDay) {
    if (!v) return null;
    const p = v.split('-');   // yyyy-mm-dd
    const d = new Date(parseInt(p[0],10), parseInt(p[1],10) - 1, parseInt(p[2],10));
    let ts = d.getTime();
    if (endOfDay) ts += 24*60*60*1000 - 1;
    return ts;
  }
  const fromTs = inputToTs(fromVal, false);
  const toTs   = inputToTs(toVal, true);

  const orders = myAllOrders.filter(o => {
    const t = parseDMY(o['Date']);
    if (fromTs !== null && t < fromTs) return false;
    if (toTs !== null && t > toTs) return false;
    return true;
  });

  const completedOrders = orders.filter(o => isOrderCompleted(o));
  const pendingOrders   = orders.filter(o => !isOrderCompleted(o));

  const totalSale     = orders.reduce((s,o)          => s + (parseFloat(o['Total Order Value'])||0), 0);
  const completedSale = completedOrders.reduce((s,o) => s + (parseFloat(o['Total Order Value'])||0), 0);
  const pendingSale   = pendingOrders.reduce((s,o)   => s + (parseFloat(o['Total Order Value'])||0), 0);

  setText('my-total-sale',     '₹' + fmt(Math.round(totalSale)));
  setText('my-pending-sale',   '₹' + fmt(Math.round(pendingSale)));
  setText('my-completed-sale', '₹' + fmt(Math.round(completedSale)));
  setText('my-total-orders',     orders.length);
  setText('my-pending-orders',   pendingOrders.length);
  setText('my-completed-orders', completedOrders.length);
}
