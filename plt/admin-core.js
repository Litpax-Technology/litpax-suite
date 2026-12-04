/* Admin page - dashboard, employee output, setup, printable cards.
   PIN gate removed - admin opens directly. */

state = {
  tab: 'dashboard',
  unlocked: true,
  staff: [], stations: [], logs: [], packs: {},
  viewPacks: [], search: '', expandedPack: null,
  empRange: 'today', expandedEmp: null,
  sel: { station: {}, staff: {} },   // false = unchecked; missing = checked
  labels: [], labelModel: '', labelHall: '',        // serials currently laid out for printing
  labelPick: '', labelCellOpt: 'Main', labelBmsOpt: 'Main', modelsError: '',
  labelPlans: [], labelPlan: '', labelPlansLoaded: false, labelPlansMsg: '',   // Litpax Suite: ERP plan → serial
  models: [], halls: [], stationRows: [], roles: [],
  empFrom: '', empTo: '',            // custom date range on the Employees tab
  loading: true, connected: true, pending: 0, statusMsg: ''
};

function staffRoles() { return state.roles && state.roles.length ? state.roles : (CONFIG.STAFF_ROLES || []); }

function pltRole() { try { return sessionStorage.getItem('plt_role') || ''; } catch (e) { return ''; } }
function allowedTabs() { return (CONFIG.OFFICE_TABS || {})[pltRole()] || ['dashboard']; }
function tabAllowed(t) { return allowedTabs().indexOf(t) !== -1; }
function breakGapMs() { return (CONFIG.BREAK_GAP_MINUTES || 30) * 60000; }

/* ---------------- Load ---------------- */

function loadAll() {
  return call('init', { limit: CONFIG.LOG_LIMIT || 3000 }).then(function (res) {
    applySettings(res.settings);
    state.models = res.models || [];
    state.modelsError = res.modelsError || '';
    state.staff = res.staff || [];
    state.roles = res.roles || [];
    state.stations = res.stations || [];
    state.stationRows = res.stationRows || [];
    state.halls = res.halls || [];
    state.logs = res.logs || [];
    state.packs = buildPacks(state.logs);
    state.loading = false;
    render();
  }, function (err) {
    state.loading = false;
    state.statusMsg = err.message;
    render();
  });
}

function refreshAll() {
  if (state.pending > 0 || !state.unlocked) return;
  call('init', { limit: CONFIG.LOG_LIMIT || 3000 }).then(function (res) {
    applySettings(res.settings);
    state.models = res.models || [];
    state.modelsError = res.modelsError || '';
    state.staff = res.staff || [];
    state.roles = res.roles || [];
    state.stations = res.stations || [];
    state.stationRows = res.stationRows || [];
    state.halls = res.halls || [];
    state.logs = res.logs || [];
    state.packs = buildPacks(state.logs);
    if (state.tab === 'dashboard' || state.tab === 'employees') renderContentOnly();
  }, function () {});
}
