/* ERP — Admin dashboard · core.js ke globals (user, API, nav…) use karta hai · erp/app.html me isi order me load */

// ========== ADMIN DASHBOARD ==========
let adAllOrders = [], adAllProd = [], adAllAcc = [];

function parseDMY(s) {
  if (!s) return 0;

  // Date object (sheet se direct aata hai kabhi kabhi)
  if (s instanceof Date) return isNaN(s.getTime()) ? 0 : s.getTime();

  const str = String(s).trim();

  // dd/mm/yyyy  ya  dd-mm-yyyy
  let m = str.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/);
  if (m) {
    const d = new Date(parseInt(m[3],10), parseInt(m[2],10) - 1, parseInt(m[1],10));
    return d.getTime() || 0;
  }

  // ISO with time (2026-08-21T18:30:00.000Z) — IST me convert karke date nikalo
  if (str.indexOf('T') > -1) {
    const dt = new Date(str);
    if (!isNaN(dt.getTime())) {
      const ist = new Date(dt.getTime() + (5.5 * 60 * 60 * 1000));  // UTC → IST
      return new Date(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate()).getTime();
    }
  }

  // yyyy-mm-dd (bina time)
  m = str.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (m) {
    const d = new Date(parseInt(m[1],10), parseInt(m[2],10) - 1, parseInt(m[3],10));
    return d.getTime() || 0;
  }

  // aakhri koshish — jo bhi Date samajh sake
  const d = new Date(str);
  return isNaN(d.getTime()) ? 0 : d.getTime();
}

function loadAdminDashboard() {
  const fromEl = document.getElementById('ad-from-date');
  const toEl   = document.getElementById('ad-to-date');
  if (fromEl) fromEl.value = '';
  if (toEl)   toEl.value   = '';
  setAdRangeActiveBtn('all');
  api({ action: 'getOrders' }, or => {
    adAllOrders = (or.success && or.data) ? or.data : [];
    api({ action: 'getProduction' }, pr => {
      adAllProd = (pr.success && pr.data) ? pr.data : [];
      api({ action: 'getAccounts' }, ar => {
        adAllAcc = (ar.success && ar.data) ? ar.data : [];
        renderAdminDashboard();
      });
    });
  });
}

function toInputDateStr(d) {
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth()+1).padStart(2,'0');
  const dd = String(d.getDate()).padStart(2,'0');
  return `${yyyy}-${mm}-${dd}`;
}

function setAdDateRange(preset) {
  const today = new Date();
  let from = null, to = null;
  if (preset === 'today') { from = today; to = today; }
  else if (preset === 'thismonth') { from = new Date(today.getFullYear(), today.getMonth(), 1); to = today; }
  else if (preset === 'lastmonth') {
    from = new Date(today.getFullYear(), today.getMonth()-1, 1);
    to   = new Date(today.getFullYear(), today.getMonth(), 0);
  } else if (preset === 'thisyear') { from = new Date(today.getFullYear(), 0, 1); to = today; }
  // 'all' → from/to stay null

  document.getElementById('ad-from-date').value = from ? toInputDateStr(from) : '';
  document.getElementById('ad-to-date').value   = to   ? toInputDateStr(to)   : '';
  setAdRangeActiveBtn(preset);
  renderAdminDashboard();
}

function setAdRangeActiveBtn(preset) {
  document.querySelectorAll('.ad-range-btn').forEach(b => b.classList.remove('btn-primary'));
  const btn = document.getElementById('ad-range-' + preset + '-btn');
  if (btn) btn.classList.add('btn-primary');
}

function applyAdDateFilter() {
  setAdRangeActiveBtn('custom'); // no matching button → just clears preset highlight
  renderAdminDashboard();
}

function renderAdminDashboard() {
  const fromVal = document.getElementById('ad-from-date')?.value;
  const toVal   = document.getElementById('ad-to-date')?.value;
  const fromTs  = fromVal ? new Date(fromVal).getTime() : null;
  const toTs    = toVal ? (new Date(toVal).getTime() + 24*60*60*1000 - 1) : null;

  const orders = adAllOrders.filter(o => {
    const t = parseDMY(o['Date']);
    if (fromTs !== null && t < fromTs) return false;
    if (toTs !== null && t > toTs) return false;
    return true;
  });
  const orderIDs = new Set(orders.map(o => o['Order ID']));

  const totalOrders = orders.length;
  const totalValue  = orders.reduce((s,o) => s + (parseFloat(o['Total Order Value']) || 0), 0);
  const totalQty    = orders.reduce((s,o) => s + (parseFloat(o['Total Qty']) || 0), 0);
  const avgValue    = totalOrders ? totalValue / totalOrders : 0;
  const pendingStatuses = ['Advance Pending','Pending','Request Full Payment','Credit'];
  const paymentPendingCount = orders.filter(o => pendingStatuses.includes(o['Payment Status']||'')).length;

  setText('ad-orders', totalOrders);
  setText('ad-value', '₹' + fmt(Math.round(totalValue)));
  setText('ad-qty', totalQty);
  setText('ad-avg', '₹' + fmt(Math.round(avgValue)));
  setText('ad-paypending', paymentPendingCount);

  const spMap = {};
  orders.forEach(o => {
    const sp = o['Sales Person Name'] || 'Unknown';
    if (!spMap[sp]) spMap[sp] = { name: sp, orders: 0, qty: 0, value: 0 };
    spMap[sp].orders++;
    spMap[sp].qty   += parseFloat(o['Total Qty']) || 0;
    spMap[sp].value += parseFloat(o['Total Order Value']) || 0;
  });
  renderSalesPersonPerf(Object.values(spMap).sort((a,b) => b.value - a.value));

  const sorted = [...orders].sort((a,b) => parseDMY(b['Date']) - parseDMY(a['Date']));
  renderRecentOrders(sorted.slice(0, 10));

  // Production/Accounts are linked via Order ID — scope them to the filtered order set
  const prod = adAllProd.filter(p => orderIDs.has(p['Order ID']));
  setText('ad-prod-pending',  prod.filter(p => (p['Status']||'Pending') === 'Pending').length);
  setText('ad-prod-inprog',   prod.filter(p => p['Status'] === 'In Progress').length);
  setText('ad-prod-done',     prod.filter(p => p['Status'] === 'Completed').length);
  setText('ad-prod-delayed',  prod.filter(p => p['Status'] === 'Delayed').length);

  const seen = {};
  let totalReceived = 0, totalBalance = 0;
  adAllAcc.forEach(a => {
    const oid = a['Order ID'];
    if (oid && orderIDs.has(oid) && !seen[oid]) {
      seen[oid] = true;
      totalReceived += parseFloat(a['Total Received']) || parseFloat(a['Received']) || 0;
      totalBalance  += parseFloat(a['Balance']) || 0;
    }
  });
  setText('ad-received', '₹' + fmt(Math.round(totalReceived)));
  setText('ad-balance', '₹' + fmt(Math.round(totalBalance)));
}

function setText(id, val) { const el = document.getElementById(id); if (el) el.textContent = val; }

function renderSalesPersonPerf(list) {
  const el = document.getElementById('ad-salesperson-list');
  if (!el) return;
  if (!list.length) { el.innerHTML = '<div class="empty"><div class="empty-txt">No data</div></div>'; return; }
  el.innerHTML = list.map(s => `
    <div style="display:flex;align-items:center;justify-content:space-between;padding:10px 16px;border-bottom:1px solid var(--border);">
      <div style="font-size:13px;font-weight:600;color:var(--text);">${s.name}</div>
      <div style="display:flex;gap:18px;align-items:center;">
        <span style="font-size:12px;color:var(--text3);">${s.orders} orders</span>
        <span style="font-size:12px;color:var(--text3);">Qty: ${s.qty}</span>
        <span style="font-size:13px;font-weight:600;color:var(--accent);">₹${fmt(Math.round(s.value))}</span>
      </div>
    </div>`).join('');
}

function renderRecentOrders(list) {
  const el = document.getElementById('ad-recent-orders');
  if (!el) return;
  if (!list.length) { el.innerHTML = '<tr><td colspan="7"><div class="empty"><div class="empty-txt">No orders</div></div></td></tr>'; return; }
  el.innerHTML = list.map(o => `
    <tr>
      <td class="td-id">${ordLink(o['Order ID'])}</td>
      <td>${o['Date']||''}</td>
      <td class="td-bold">${custLink(o['Customer Name'], o['Customer Phone'], o['Customer ID'])}</td>
      <td>${o['Sales Person Name']||''}</td>
      <td style="font-weight:600;color:var(--accent);">₹${fmt(o['Total Order Value']||0)}</td>
      <td>${orderStatusBadge(o['Order Status'])}</td>
      <td>${payStatusBadge(o['Payment Status'])}</td>
    </tr>`).join('');
}

// API
function erpTok() {
  try { return sessionStorage.getItem('erp_token') || sessionStorage.getItem('suite_token') || localStorage.getItem('erp_token') || ''; } catch (e) { return ''; }
}
// Accounts (customers + vendors) ab Litpax_Suite_Core me — pehle Core, Core na chale / mana kare to ERP (purana raasta)
const CORE_ACCT = { acctList: 1, acctSave: 1, acctContactSave: 1, acctMatch: 1, acctLinkLead: 1, acctDupes: 1, acctNotDup: 1,
  acctMerge: 1, acctMerges: 1, acctUndo: 1, acctSettingsSave: 1, getCustomer360: 1 };
const CORE_READS = { acctList: 1, acctMatch: 1, acctDupes: 1, acctMerges: 1, getCustomer360: 1 };
// likhne wali call timeout hui to ERP ko dobara NAHI bhejte (Core me ho chuki ho sakti hai → do baar na bane)
const coreFallback = (a, m) => (CORE_READS[a] ? /^(Network error|Request timed out|Unknown action|CORE_USE_ERP)/ : /^(Unknown action|CORE_USE_ERP)/).test(m);
function api(params, cb) {
  const core = window.SUITE && SUITE.CORE_URL;
  if (core && CORE_ACCT[params.action]) {
    return apiCall(core, params, res => {
      if (!res || res.useErp || coreFallback(params.action, String(res.message || ''))) return apiCall(API, params, r => apiDone(r, cb), 0);
      apiDone(res, cb);
    }, 25000);
  }
  apiCall(API, params, r => apiDone(r, cb), 0);
}
function apiDone(res, cb) {
  if (res && res.success === false && /^LOGIN:/.test(String(res.message || ''))) { toast('Session expired — please log in again', 'e'); setTimeout(logout, 1500); return; }
  if (res && res.needStaff) { erpStaffNeed(res.message); return; }   // naam + PIN chahiye
  cb(res);
}
/** JSONP call. ms > 0 → itni der me jawab nahi to "Request timed out" */
function apiCall(url, params, cb, ms) {
  const key = 'cb_' + Date.now() + '_' + Math.random().toString(36).substr(2,5);
  let fin = false, timer = 0;
  const s = document.createElement('script');
  const end = res => { if (fin) return; fin = true; clearTimeout(timer); delete window[key]; s.remove(); cb(res); };
  window[key] = end;
  const tok = erpTok();
  if (tok && !params.token) params = Object.assign({}, params, { token: tok });
  if (ERP_STAFF && !params.staffToken) params = Object.assign({}, params, { staffToken: ERP_STAFF.token });
  const qs = Object.entries(params).map(([k,v]) => `${k}=${encodeURIComponent(v)}`).join('&');
  s.src = `${url}?${qs}&callback=${key}`;
  s.onerror = () => end({ success: false, message: 'Network error' });
  if (ms) timer = setTimeout(() => { end({ success: false, message: 'Request timed out' }); window[key] = function () {}; }, ms);
  document.body.appendChild(s);
}

// TOAST
function toast(msg, type='s') {
  const w = document.getElementById('toastWrap');
  const d = document.createElement('div');
  d.className = `toast ${type}`;
  const ico = type==='s'?'✅':type==='e'?'❌':'⚠️';
  d.innerHTML = `<span>${ico}</span><span>${msg}</span>`;
  w.appendChild(d);
  setTimeout(() => d.remove(), 3500);
}

// MODAL
function openModal(id) {
  document.getElementById(id).classList.add('show');
  if (id === 'orderModal') {
    if (!custCache.length) loadCustCache();
    loadMasterModels(() => {
      const body = document.getElementById('itemsBody');
      if (body && body.children.length === 0) { itemRowCount = 0; addItemRow(); }
      else refreshModelPickers();
    });
  }
}
function closeModal(id) {
  if (id === 'orderModal' && currentOrderID) {
    const ok = confirm(`Order ${currentOrderID} has already been created (items are saved). Closing keeps the order — you just won't be able to add more items. Close?`);
    if (!ok) return;
  }
  document.getElementById(id).classList.remove('show');
  if (id === 'orderModal') resetOrderForm();
}
document.querySelectorAll('.modal-overlay').forEach(m => {
  m.addEventListener('click', e => {
    if (m.id === 'orderModal') return;   // sirf ✕ ya Create Order se band hoga
    if (e.target === m) m.classList.remove('show');
  });
});

// BADGE HELPERS
function orderStatusBadge(s) {
  if (!s) return '';
  const cl = s.startsWith('Advance') ? 'b-advance' : s.startsWith('PDC') ? 'b-pdc' : s.startsWith('Credit') ? 'b-credit' : 'b-pending';
  return `<span class="badge ${cl}">${s}</span>`;
}
function payStatusBadge(s) {
  if (!s) return '';
  const cl = s==='Paid'?'b-paid':s==='Advance Received'?'b-ready':s.includes('Delay')?'b-delay':'b-pending';
  return `<span class="badge ${cl}">${s}</span>`;
}
function corridorBadge(s) {
  if (!s) return '';
  const cl = s==='VIP' ? 'b-high' : 'b-low';
  return `<span class="badge ${cl}">${s}</span>`;
}
function fmt(n) { return Number(n||0).toLocaleString('en-IN'); }

function fmtDisplayDate(val) {
  if (!val) return '';
  if (typeof val === 'object' && val instanceof Date) {
    return val.getDate().toString().padStart(2,'0') + '/' +
           (val.getMonth()+1).toString().padStart(2,'0') + '/' +
           val.getFullYear();
  }
  var s = String(val);
  if (s.indexOf('T') > -1 || /^\d{4}-\d{2}-\d{2}/.test(s)) {
    var d = new Date(s);
    if (!isNaN(d.getTime())) {
      var ist = new Date(d.getTime() + (5.5 * 60 * 60 * 1000));
      return ist.getUTCDate().toString().padStart(2,'0') + '/' +
             (ist.getUTCMonth()+1).toString().padStart(2,'0') + '/' +
             ist.getUTCFullYear();
    }
  }
  return s;
}

function toInputDate(val) {
  if (!val) return '';
  var s = String(val);
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(s)) {
    var parts = s.split('/');
    return parts[2] + '-' + parts[1] + '-' + parts[0];
  }
  if (s.indexOf('T') > -1) {
    var d = new Date(s);
    var ist = new Date(d.getTime() + (5.5 * 60 * 60 * 1000));
    return ist.getUTCFullYear() + '-' +
           (ist.getUTCMonth()+1).toString().padStart(2,'0') + '-' +
           ist.getUTCDate().toString().padStart(2,'0');
  }
  return s;
}
