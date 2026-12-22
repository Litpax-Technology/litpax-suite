const API = window.GAS_URL;

// AUTH — sessionStorage se, warna localStorage se restore (Lead Tracker se wapas aane pe)
let uStr = sessionStorage.getItem('erp_user');
if (!uStr) {
  const backup = localStorage.getItem('erp_user');
  if (backup) {
    uStr = backup;
    sessionStorage.setItem('erp_user', backup);   // session me wapas daal do
  }
}
if (!uStr) window.location.href = 'index.html';
const user = JSON.parse(uStr || '{}');
// Staff (ErpStaff.gs): team login + naam/PIN → us person ka naam / Sales Name
const ERP_STAFF = (() => { try { const s = JSON.parse(sessionStorage.getItem('erp_staff') || 'null'); return s && s.login === user.username ? s : null; } catch (e) { return null; } })();
if (ERP_STAFF) { user.name = ERP_STAFF.name; user.empId = ERP_STAFF.id; if (ERP_STAFF.salesName) user.salesName = ERP_STAFF.salesName; }
document.getElementById('userNm').textContent = user.name || 'User';
document.getElementById('userRl').textContent = user.role || '';
document.getElementById('userAv').textContent = (user.name || 'U')[0].toUpperCase();

// Role access
const roleAccess = {
    Admin:      ['leads','ordertracking','orders','pendingorders','completedorders','crm','production','dispatch','fg','accounts','inwardapproval','customers','products','suppliers','users','materialprod'],
  Sales:      ['orders','pendingorders','completedorders','customers','mydashboard','leads','leaddash'],
  Accounts:   ['accounts','inwardapproval'],
  Production: ['production','deliverychallan'],
  CRM:        ['crm','orders','pendingorders','completedorders'],
  Dispatch:   ['dispatch','fg']
};
// Org Setup ke module ticks (Suite login par aate hain). Set hon to wahi menu, warna purana roleAccess. Admin ko hamesha sab.
const ORG_ERP = (() => { try { const m = JSON.parse(sessionStorage.getItem('suite_mods') || 'null'); return m && Array.isArray(m.ERP) ? m.ERP : null; } catch (e) { return null; } })();
(function applyRole(){
  const allowed = (user.role !== 'Admin' && ORG_ERP) ? ORG_ERP : (roleAccess[user.role] || roleAccess['Admin']);

  document.querySelectorAll('.nav-item[id^="nav-"]').forEach(el => {
    const mod = el.id.replace('nav-','');
    el.style.display = allowed.includes(mod) ? 'flex' : 'none';
  });

  // Create Lead, Dealer Check, Apps menu — Sales aur Admin dono ko
  const salesOrAdmin = user.role === 'Sales' || user.role === 'Admin';
  const leadBtn = document.getElementById('btnCreateLead');
  if (leadBtn && salesOrAdmin) leadBtn.style.display = 'inline-flex';

  const dealerBtn = document.getElementById('btnDealerCheck');
  if (dealerBtn && salesOrAdmin) dealerBtn.style.display = 'inline-flex';

  const appsMenu = document.getElementById('appsMenu');
  if (appsMenu && salesOrAdmin) appsMenu.style.display = 'block';

  if (user.role === 'Sales' || user.role === 'Admin') {
    const pipeline = document.getElementById('ordersPipeline');
    if (pipeline) pipeline.style.display = 'none';
  }

  if (user.role === 'Accounts') {
    document.querySelector('.sidebar').style.display = 'flex';
    ['sec-tracking','sec-master','sec-admin','sec-sales','sec-finance','sec-leads'].forEach(id => {
      const el = document.getElementById(id); if (el) el.style.display = 'none';
    });
  } else if (user.role === 'Sales') {
    document.querySelector('.sidebar').style.display = 'flex';
    ['sec-tracking', 'sec-admin'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.style.display = 'none';
    });
  } else if (user.role === 'Production') {
    document.querySelector('.sidebar').style.display = 'flex';
    // Production sirf Production tracker — Sales tabs hata diye, filter Production page ke andar hi hai
    ['sec-sales','sec-master','sec-admin','sec-finance','sec-leads'].forEach(id => {
      const el = document.getElementById(id); if (el) el.style.display = 'none';
    });
  } else if (user.role === 'CRM' || user.role === 'Dispatch') {
    document.querySelector('.sidebar').style.display = 'flex';
    ['sec-sales','sec-master','sec-admin','sec-finance','sec-leads'].forEach(id => {
      const el = document.getElementById(id); if (el) el.style.display = 'none';
    });
  } else if (user.role !== 'Admin') {
    document.querySelector('.sidebar').style.display = 'none';
  }

      if (user.role === 'Production') {
    setTimeout(() => nav('production', document.getElementById('nav-production')), 100);
  } else if (user.role === 'CRM') {
    setTimeout(() => nav('crm', document.getElementById('nav-crm')), 100);
  } else if (user.role === 'Accounts') {
    setTimeout(() => nav('accounts', document.getElementById('nav-accounts')), 100);
  } else if (user.role === 'Dispatch') {
    setTimeout(() => nav('dispatch', document.getElementById('nav-dispatch')), 100);
  }
})();

// PAGE META
const pageMeta = {
  admindashboard:{title:'Dashboard',sub:'Admin overview & analytics'},
  leads:{title:'Lead Pipeline',sub:'New customers — from first contact to order'},
  leaddash:{title:'Lead Dashboard',sub:'Leads by stage, source and salesperson'},
  ordertracking:{title:'Track Order',sub:'Full history by Order ID'},
  orders:{title:'Sales Orders',sub:'Manage all customer orders'},
  crm:{title:'CRM Tracker',sub:'Order lifecycle tracking'},
    production:{title:'Production',sub:'Production status & updates'},
  dispatch:{title:'Dispatch',sub:'Dispatch queue & delivery tracking'},
  deliverychallan:{title:'Delivery Challan',sub:'Generate & track delivery challans'},
  mydashboard:{title:'My Dashboard',sub:'Your orders & production updates'},
  customers:{title:'Accounts',sub:'All customers — with their contacts'},
  products:{title:'Products',sub:'Battery models from the common BOM sheet'},
  suppliers:{title:'Suppliers',sub:'Supplier master data'},
  users:{title:'Users & Access',sub:'Manage users and roles'},
  accounts:{title:'Finance',sub:'Order-wise payment, balance and billing'},
  inwardapproval:{title:'Inward Approval',sub:'Every IMS inward — approve or reject'},
  fg:{title:'FG Stock',sub:'Finished batteries — in, out, returns and stock'},
  customer:{title:'Customer',sub:'All orders, payments, leads, service and replacements for this customer'}
};

function nav(id, el) {
  // Advance Battery Replacement ab sirf Service Hub me (Replacement tab) — ERP me nahi
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  document.getElementById('page-' + id).classList.add('active');
  if (el) el.classList.add('active');
  const m = pageMeta[id] || {};
  document.getElementById('pageTitle').textContent = m.title || id;
  document.getElementById('pageSub').textContent = m.sub || '';
  loadPage(id);
}

function navOrdersFiltered(filter, el) {
  // Orders page hi kholo, par filter set karke
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  document.getElementById('page-orders').classList.add('active');
  if (el) el.classList.add('active');

  const titles = {
    pending:   { title: 'Pending Orders',   sub: 'Production still pending' },
    completed: { title: 'Completed Orders',  sub: 'Production completed' }
  };
  const m = titles[filter] || {};
  document.getElementById('pageTitle').textContent = m.title || 'Orders';
  document.getElementById('pageSub').textContent = m.sub || '';

  orderFilter = filter;
  loadOrders();   // load hone ke baad renderOrders() filter apply karega

  // pipeline node highlight bhi karo (agar dikh raha hai)
  document.querySelectorAll('#ordersPipeline .pipe-node').forEach(n => n.classList.remove('active'));
  const pipeBtn = document.querySelector(`#ordersPipeline .pipe-node[onclick*="'${filter}'"]`);
  if (pipeBtn) pipeBtn.classList.add('active');
}

function loadPage(id) {
  if (id === 'admindashboard') loadAdminDashboard();
  else if (id === 'leads' || id === 'leaddash') loadLeads(id);
  else if (id === 'ordertracking') loadOrderTracking();
  else if (id === 'orders') loadOrders();
  else if (id === 'crm') loadCRM();
  else if (id === 'production') loadProduction();
  else if (id === 'dispatch') loadDispatch();
  else if (id === 'deliverychallan') loadDeliveryChallan();
  else if (id === 'mydashboard') loadMyDashboard();
  else if (id === 'customers') loadCustomers();
  else if (id === 'products') loadProducts();
  else if (id === 'suppliers') loadSuppliers();
  else if (id === 'users') loadUsers();
  else if (id === 'accounts') loadAccounts();
  else if (id === 'inwardapproval') loadInwardApproval();
  else if (id === 'fg') loadFG();
}

// ERP ka logout (Suite ke andar suite-bridge.js isko Suite ke logout se badal deta hai — naam mat badlo)
function logout() {
  sessionStorage.removeItem('erp_staff');
  sessionStorage.removeItem('erp_user');
  localStorage.removeItem('erp_user');   // backup bhi hatao, warna dobara auto-login ho jayega
  sessionStorage.removeItem('erp_token'); localStorage.removeItem('erp_token');
  window.location.href = 'index.html';
}
