'use strict';
/* =================================================================
   Litpax Task Manager — frontend logic
   ================================================================= */

/* ---------------- State & constants ---------------- */
const S = {
  token: null, me: null, team: [], cfg: null, users: [], userMap: {}, projects: [], projMap: {},
  view: null, silent: false, taskCache: {}, pending: 0,
  board: null, tf: null, mw: null, apprTab: 'Pending', draft: null,
  cacheOnly: false, fresh: false, mutGen: 0, revalidating: {}, inflight: {},
  notifs: [], unread: 0, notifsLoaded: false, notifTimer: null
};
const DONE = 'Done';
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const ALL = ['Admin', 'Manager', 'Member'];
const MGR = ['Admin', 'Manager'];

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const isAdmin = () => S.me && S.me.role === 'Admin';
const isMgr = () => S.me && MGR.includes(S.me.role);
const newReqId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem('lt_' + k)); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem('lt_' + k, JSON.stringify(v)); } catch (e) {} },
  del(k) { try { localStorage.removeItem('lt_' + k); } catch (e) {} }
};

/* ---------------- Speed: view cache (show saved data instantly, refresh in background) ---------------- */
const VC = { mem: {}, uid: '' };
const vcKey = (action, params) => action + '|' + JSON.stringify(params || {});
const vcLsKey = key => 'vc_' + VC.uid + '_' + key;
function vcGet(key) { return VC.mem[key] || null; }
function vcSet(key, val) { VC.mem[key] = val; store.set(vcLsKey(key), val); }
function vcLoadAll(uid) {
  VC.uid = uid; VC.mem = {};
  try {
    const pre = 'lt_vc_' + uid + '_';
    Object.keys(localStorage).filter(k => k.startsWith(pre)).forEach(k => {
      try { VC.mem[k.slice(pre.length)] = JSON.parse(localStorage.getItem(k)); } catch (e) {}
    });
  } catch (e) {}
}
function vcClear() {
  VC.mem = {};
  try { Object.keys(localStorage).filter(k => k.startsWith('lt_vc_')).forEach(k => localStorage.removeItem(k)); } catch (e) {}
}
/** Put an updated task into every cached task list, so all screens agree without a reload. */
function patchTask(t) {
  S.taskCache[t.TaskID] = t;
  Object.keys(VC.mem).forEach(k => {
    if (k.indexOf('listTasks|') !== 0) return;
    const r = VC.mem[k], i = r && r.rows ? r.rows.findIndex(x => x.TaskID === t.TaskID) : -1;
    if (i >= 0) { r.rows[i] = t; vcSet(k, r); }
  });
}

/* ---------------- Icons ---------------- */
const IC = {
  home: '<svg viewBox="0 0 24 24"><path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/></svg>',
  my:'<svg viewBox="0 0 24 24"><path d="M9 11l3 3 8-8"/><path d="M20 12v6a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h9"/></svg>',
  board: '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="5" height="16" rx="1"/><rect x="10" y="4" width="5" height="10" rx="1"/><rect x="17" y="4" width="4" height="13" rx="1"/></svg>',
  tasks: '<svg viewBox="0 0 24 24"><path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/></svg>',
  approvals: '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="17" rx="2"/><path d="M16 2v4M8 2v4M3 10h18M9 15l2 2 4-4"/></svg>',
  meeting: '<svg viewBox="0 0 24 24"><path d="M3 3v18h18"/><path d="M7 15l4-4 3 3 5-6"/></svg>',
  templates: '<svg viewBox="0 0 24 24"><path d="M17 1l4 4-4 4"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><path d="M7 23l-4-4 4-4"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/></svg>',
  projects: '<svg viewBox="0 0 24 24"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>',
  users: '<svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18 14.5a6.5 6.5 0 0 1 3.5 5.5"/></svg>',
  settings: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/></svg>',
  plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
  download: '<svg viewBox="0 0 24 24"><path d="M12 3v12M7 10l5 5 5-5M5 21h14"/></svg>',
  close: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  left: '<svg viewBox="0 0 24 24"><path d="M15 18l-6-6 6-6"/></svg>',
  right: '<svg viewBox="0 0 24 24"><path d="M9 18l6-6-6-6"/></svg>',
  screen: '<svg viewBox="0 0 24 24"><rect x="2" y="4" width="20" height="13" rx="2"/><path d="M8 21h8M12 17v4"/></svg>',
  lock: '<svg viewBox="0 0 24 24"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>',
  target: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/></svg>',
  checklist: '<svg viewBox="0 0 24 24"><rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8l1.5 1.5L12 7M8 14l1.5 1.5L12 13M14 9h3M14 15h3"/></svg>',
  clsetup: '<svg viewBox="0 0 24 24"><path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h10M18 18h2"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="16" cy="18" r="2"/></svg>',
  refresh: '<svg viewBox="0 0 24 24"><path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/></svg>'
};

const NAV = [
  { id: 'home', label: 'Home', roles: MGR },
  { id: 'my', label: 'My Tasks', roles: ALL },
  { id: 'checklist', label: 'Checklists', roles: ALL },
  { id: 'board', label: 'Board', roles: ALL, hide: true },     // opened from the List / Board toggle
  { id: 'tasks', label: 'All Tasks', roles: MGR },
  { id: 'approvals', label: 'Approvals', roles: ALL },
  { id: 'meeting', label: 'Weekly Review', memberLabel: 'My Score', roles: ALL },
  { sec: 'Manage', roles: MGR },
  { id: 'templates', label: 'Recurring Tasks', roles: MGR },
  { id: 'clsetup', label: 'Checklist Setup', roles: MGR },
  { id: 'projects', label: 'Projects', roles: MGR },
  { id: 'users', label: 'Employees', roles: ['Admin'] },
  { id: 'settings', label: 'Settings', roles: ['Admin'] }
];

/* =================================================================
   Dates (string based, local device time)
   ================================================================= */
const pad = n => String(n).padStart(2, '0');
function todayStr() { const d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
function ymd(s) { const p = String(s).slice(0, 10).split('-').map(Number); return new Date(Date.UTC(p[0], p[1] - 1, p[2])); }
function iso(d) { return d.toISOString().slice(0, 10); }
function addDays(s, n) { const d = ymd(s); d.setUTCDate(d.getUTCDate() + n); return iso(d); }
function mondayOf(s) { const d = ymd(s); d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7)); return iso(d); }
function daysBetween(a, b) { return Math.round((ymd(b) - ymd(a)) / 86400000); }
function isDate(s) { return /^\d{4}-\d{2}-\d{2}$/.test(String(s || '')); }
function niceDate(s, withYear) {
  if (!s || !isDate(String(s).slice(0, 10))) return '—';
  const d = ymd(s);
  const y = withYear || d.getUTCFullYear() !== new Date().getFullYear() ? ' ' + d.getUTCFullYear() : '';
  return d.getUTCDate() + ' ' + MONTHS[d.getUTCMonth()] + y;
}
function niceDateTime(s) { if (!s) return '—'; return niceDate(s) + ' ' + String(s).slice(11, 16); }
function weekLabel(ws) { return niceDate(ws) + ' – ' + niceDate(addDays(ws, 6), true); }
function dueText(t) {
  const today = todayStr();
  if (t.Status === DONE) return 'Done ' + niceDate(String(t.CompletedAt).slice(0, 10));
  if (t.DueDate === today) return 'Due today';
  if (t.DueDate === addDays(today, 1)) return 'Due tomorrow';
  if (t.DueDate < today) return 'Overdue · ' + daysBetween(t.DueDate, today) + 'd';
  return 'Due ' + niceDate(t.DueDate);
}

/* =================================================================
   API (JSONP)
   ================================================================= */
function api(action, params = {}, url) {
  return new Promise((resolve, reject) => {
    const cb = 'jp_' + newReqId();
    const s = document.createElement('script');
    let done = false;
    const timer = setTimeout(() => { finish(); reject(new Error('Request timed out. Please check your connection and try again.')); }, CONFIG.TIMEOUT_MS);
    function finish() {
      done = true; clearTimeout(timer); s.remove();
      window[cb] = () => {};                         // swallow late responses
      setTimeout(() => { delete window[cb]; }, 60000);
    }
    window[cb] = res => {
      if (done) return;
      finish();
      if (res && res.error === 'AUTH' && action !== 'login') { logout(true); reject(new Error(res.message)); return; }
      resolve(res || { ok: false, message: 'Empty response.' });
    };
    const q = new URLSearchParams();
    q.set('action', action); q.set('callback', cb);
    if (S.token) q.set('token', S.token);
    Object.keys(params).forEach(k => { if (params[k] !== undefined && params[k] !== null && params[k] !== '') q.set(k, params[k]); });
    s.src = (url || CONFIG.API_URL) + '?' + q.toString();
    s.onerror = () => { if (done) return; finish(); reject(new Error('Network error. Please try again.')); };
    document.body.appendChild(s);
  });
}
/** call() = api() that throws on ok:false */
async function call(action, params, url) {
  const r = await api(action, params, url);
  if (!r.ok) throw new Error(r.message || 'Something went wrong.');
  return r;
}

/* =================================================================
   UI helpers
   ================================================================= */
let toastTimer;
function toast(msg, ok = true) {
  const t = $('#toast');
  t.textContent = msg; t.className = 'toast show ' + (ok ? 'ok' : 'bad');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.className = 'toast'; }, ok ? 2400 : 4200);
}

async function busy(btn, fn) {
  if (!btn || btn.dataset.busy) return;
  btn.dataset.busy = '1'; btn.disabled = true;
  const html = btn.innerHTML;
  btn.innerHTML = '<span class="spinner"></span>';
  try { return await fn(); }
  finally { delete btn.dataset.busy; btn.disabled = false; btn.innerHTML = html; }
}

function modal({ title, body, foot = '', wide = false }) {
  const back = document.createElement('div');
  back.className = 'modal-back';
  back.innerHTML = `<div class="modal ${wide ? 'wide' : ''}" role="dialog" aria-modal="true">
    <div class="modal-head"><h3>${esc(title)}</h3><button class="icon-btn" data-x aria-label="Close">${IC.close}</button></div>
    <div class="modal-body">${body}</div>${foot ? `<div class="modal-foot">${foot}</div>` : ''}</div>`;
  $('#modalRoot').appendChild(back);
  const onKey = e => { if (e.key === 'Escape') close(); };
  function close() {
    document.removeEventListener('keydown', onKey);
    const m = $('.modal', back);
    m.classList.add('closing');
    setTimeout(() => back.remove(), 170);
  }
  back.addEventListener('mousedown', e => { if (e.target === back) close(); });
  $('[data-x]', back).onclick = close;
  document.addEventListener('keydown', onKey);
  const first = $('input:not([type=hidden]), textarea, select', back);
  if (first && window.innerWidth > 600) setTimeout(() => first.focus(), 60);
  return { el: back, close, q: s => $(s, back), qa: s => $$(s, back) };
}

function confirmBox(title, text, okLabel = 'Confirm', danger = true) {
  return new Promise(resolve => {
    const m = modal({
      title, body: `<p style="margin:0">${esc(text)}</p>`,
      foot: `<button class="btn btn-ghost" data-no>Cancel</button><button class="btn ${danger ? 'btn-danger' : 'btn-primary'}" data-yes>${esc(okLabel)}</button>`
    });
    let answered = false;
    m.q('[data-no]').onclick = () => { answered = true; m.close(); resolve(false); };
    m.q('[data-yes]').onclick = () => { answered = true; m.close(); resolve(true); };
    const obs = new MutationObserver(() => { if (!m.el.isConnected) { obs.disconnect(); if (!answered) resolve(false); } });
    obs.observe($('#modalRoot'), { childList: true });
  });
}

function skel(n = 6) { if (!S.silent) $('#page').innerHTML = '<div class="skeleton"></div>'.repeat(n); }

/**
 * Speed: returns saved data instantly when available and refreshes it in the background
 * (re-renders only if something changed). First visit shows a skeleton and waits.
 * opts.raw = caller handles skeleton + errors (throws on failure).
 */
async function fetchSWR(view, action, params, retry, opts = {}) {
  const key = vcKey(action, params);
  const hit = (S.fresh || opts.noCache) ? null : vcGet(key);
  if (hit) {
    if (!S.cacheOnly) revalidate(view, key, action, params);
    return hit;
  }
  if (opts.raw) { const r = await call(action, params); vcSet(key, r); return r; }
  skel(opts.skel);
  const r = await load(() => call(action, params), retry);
  if (r) vcSet(key, r);
  return r;
}
function revalidate(view, key, action, params) {
  if (S.revalidating[key]) return;
  S.revalidating[key] = true;
  const gen = S.mutGen;
  call(action, params).then(r => {
    if (gen !== S.mutGen) return;                      // a change happened meanwhile; this answer may be old
    const changed = JSON.stringify(r) !== JSON.stringify(vcGet(key));
    vcSet(key, r);
    if (changed && S.view === view) rerender();
  }).catch(() => {}).finally(() => { delete S.revalidating[key]; });
}
/** Re-draw the current screen from saved data only (no network). */
function rerender() {
  if (!S.me || !S.view) return;
  S.cacheOnly = true; S.silent = true;
  try { VIEWS[S.view](); } finally { S.cacheOnly = false; setTimeout(() => { S.silent = false; }, 0); }
}
function prefetch() {
  const jobs = [['listTasks', boardParams()], ['weeklyScores', meetingParams()], ['weeklyScores', curWeekParams()], ['listRevisions', { status: 'Pending' }]];
  if (isMgr()) jobs.push(['listTemplates', {}]);
  const gen = S.mutGen;
  jobs.forEach(([a, p]) => call(a, p).then(r => { if (gen === S.mutGen) vcSet(vcKey(a, p), r); }).catch(() => {}));
}
function nowStamp() {
  const d = new Date();
  return todayStr() + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds());
}

/** Runs a loader; on failure shows a retry screen. Returns result or null. */
async function load(fn, retry) {
  try { return await fn(); }
  catch (e) {
    if (!S.token) return null;
    $('#page').innerHTML = `<div class="card load-err fade-in"><div class="empty-ico">!</div>
      <p><b>Could not load data.</b></p><p class="muted">${esc(e.message)}</p>
      <button class="btn btn-primary" id="retryBtn">${IC.refresh} Try again</button></div>`;
    $('#retryBtn').onclick = () => retry();
    return null;
  }
}

function setTop(title, actionsHtml = '') {
  $('#pageTitle').textContent = title;
  $('#topActions').innerHTML = actionsHtml;
}
const newTaskBtn = () => isMgr() ? `<button class="btn btn-primary" id="newTaskBtn">${IC.plus}<span class="lbl">New Task</span></button>` : '';
function bindNewTask() { const b = $('#newTaskBtn'); if (b) b.onclick = () => taskForm(); }

function opts(list, sel, blank) {
  return (blank !== undefined ? `<option value="">${esc(blank)}</option>` : '') +
    list.map(o => {
      const v = typeof o === 'object' ? o.v : o, l = typeof o === 'object' ? o.l : o;
      return `<option value="${esc(v)}" ${String(v) === String(sel ?? '') ? 'selected' : ''}>${esc(l)}</option>`;
    }).join('');
}
/* Employee picker: naam · Emp ID · department + search box (type karo → list chhoti). select ka name/id wahi rehta hai */
const EMP_PICK = {};
function empLabel(u) { return u.Name + ' · Emp ' + u.UserID + (u.Department ? ' · ' + u.Department : ''); }
function empPick(attr, sel, users, blank) {
  if (Object.keys(EMP_PICK).length > 200) Object.keys(EMP_PICK).forEach(x => delete EMP_PICK[x]);   // purane forms ke
  const k = 'ep' + Object.keys(EMP_PICK).length + Date.now().toString(36);
  EMP_PICK[k] = { list: users.map(u => ({ v: u.UserID, l: empLabel(u) })), blank: blank };
  return `<div class="emp-pick"><input class="input emp-q" type="search" data-ep="${k}" placeholder="Search name or Emp ID…" autocomplete="off" />
    <select class="select" ${attr} data-epsel="${k}">${opts(EMP_PICK[k].list, sel, blank)}</select></div>`;
}
document.addEventListener('input', e => {
  const q = e.target.closest && e.target.closest('.emp-q'); if (!q) return;
  const P = EMP_PICK[q.dataset.ep], sel = q.parentNode.querySelector('select'); if (!P || !sel) return;
  const t = q.value.trim().toLowerCase(), cur = sel.value;
  const hit = P.list.filter(o => !t || o.l.toLowerCase().indexOf(t) !== -1);
  const keep = cur && !hit.some(o => o.v === cur) ? P.list.filter(o => o.v === cur) : [];   // chuna hua gayab na ho
  sel.innerHTML = opts(keep.concat(hit), cur, P.blank);
  if (t && hit.length === 1 && !cur) { sel.value = hit[0].v; sel.dispatchEvent(new Event('change', { bubbles: true })); }
});

function field(label, input, { req = false, full = false, hint = '' } = {}) {
  return `<div class="field ${full ? 'full' : ''}"><label>${esc(label)}${req ? ' <span class="req">*</span>' : ''}</label>${input}
    ${hint ? `<span class="faint small">${esc(hint)}</span>` : ''}<span class="field-err"></span></div>`;
}
function formData(form) { const o = {}; new FormData(form).forEach((v, k) => o[k] = String(v).trim()); return o; }
function showErrors(form, errs) {
  $$('.invalid', form).forEach(x => x.classList.remove('invalid'));
  $$('.field-err', form).forEach(x => x.textContent = '');
  Object.keys(errs).forEach(k => {
    const el = form.elements[k];
    if (!el) return;
    el.classList.add('invalid');
    const fe = el.closest('.field') && $('.field-err', el.closest('.field'));
    if (fe) fe.textContent = errs[k];
  });
  const firstKey = Object.keys(errs)[0];
  if (firstKey && form.elements[firstKey]) form.elements[firstKey].focus();
  return Object.keys(errs).length === 0;
}

const userName = id => (S.userMap[id] && S.userMap[id].Name) || (id ? id : '—');
const projName = id => (S.projMap[id] && S.projMap[id].Name) || '';
const initials = n => String(n || '?').split(/\s+/).map(x => x[0]).slice(0, 2).join('').toUpperCase();
function prioCls(p) {
  const i = (S.cfg.priorities || []).findIndex(x => x.name === p);
  return i === 0 ? 'p-hi' : i === 1 ? 'p-mid' : '';
}
function statusBadge(s) {
  const cls = s === DONE ? 'st-done' : s === S.cfg.statuses[0] ? '' : 'st-open';
  return `<span class="badge ${cls}">${esc(s)}</span>`;
}
function assignable() { return isAdmin() ? S.users : S.users.filter(u => S.team.includes(u.UserID)); }
function canStatus(t) { return t.AssignedTo === S.me.id || canManage(t); }
function canManage(t) {
  if (isAdmin()) return true;
  return S.me.role === 'Manager' && (S.team.includes(t.AssignedTo) || t.AssignedBy === S.me.id);
}
function cacheTasks(rows) { rows.forEach(t => S.taskCache[t.TaskID] = t); }

function exportCSV(name, cols, rows) {
  const cell = v => {
    let s = String(v ?? '');
    if (typeof v !== 'number' && /^[=+\-@]/.test(s) && isNaN(Number(s))) s = "'" + s;
    return '"' + s.replace(/"/g, '""') + '"';
  };
  const csv = '﻿' + [cols.map(c => cell(c.l)).join(',')]
    .concat(rows.map(r => cols.map(c => cell(typeof c.k === 'function' ? c.k(r) : r[c.k])).join(','))).join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  a.download = name + '_' + todayStr() + '.csv';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

/* =================================================================
   Auth & bootstrap
   ================================================================= */
async function doLogin(e) {
  e.preventDefault();
  const emp = $('#empId').value.trim().toUpperCase(), pin = $('#pin').value.trim(), err = $('#loginErr');
  err.textContent = '';
  if (!emp) { loginError('Enter your Employee ID.', false); if (!TOUCH) $('#empId').focus(); return; }
  if (S.needPin && !/^\d{4}$/.test(pin)) { loginError('Enter your 4-digit PIN.', false); return; }
  await busy($('#loginBtn'), async () => {
    try {
      const r = await api('login', S.needPin ? { emp, pin } : { emp });
      if (r.needPin) { showPin(true); $('#loginErr').textContent = ''; if (!TOUCH) $('#pin').focus(); return; }
      if (!r.ok) { loginError(r.message || 'Login failed.', S.needPin); return; }
      store.set('lastEmp', emp);
      S.token = r.token;
      store.set('session', { token: r.token });
      showPin(false);
      startApp(r);                     // login already carries all startup data: no extra calls
    } catch (ex) { loginError(ex.message, false); }
  });
}

/* ---------------- Login screen: PIN boxes, keypad, greeting ---------------- */
const TOUCH = window.matchMedia && matchMedia('(pointer: coarse)').matches;
const PIN_LEN = 4;

/** PIN boxes + keypad only for Admin */
function showPin(on) {
  S.needPin = on;
  $('.pin-field').classList.toggle('hidden', !on);
  $('#keypad').classList.toggle('hidden', !on);
  if (!on) $('#pin').value = '';
  renderPinSlots();
}

function renderPinSlots() {
  const inp = $('#pin'), v = inp.value.replace(/\D/g, '').slice(0, PIN_LEN);
  if (inp.value !== v) inp.value = v;
  const focused = document.activeElement === inp || TOUCH;
  $$('#pinSlots .slot').forEach((s, i) => {
    s.classList.toggle('filled', i < v.length);
    s.classList.toggle('active', focused && i === v.length && v.length < PIN_LEN);
  });
}
/** 4th digit entered → sign in automatically */
function autoSubmitPin() {
  if ($('#pin').value.length === PIN_LEN && !$('#loginBtn').dataset.busy) setTimeout(() => $('#loginForm').requestSubmit(), 120);
}
function loginError(msg, wrongPin) {
  $('#loginErr').textContent = msg;
  const card = $('#loginCard'), field = $('.pin-field');
  card.classList.remove('shake'); void card.offsetWidth; card.classList.add('shake');
  field.classList.add('error');
  if (wrongPin) { $('#pin').value = ''; renderPinSlots(); }
  if (!TOUCH) $('#pin').focus();
}
function setGreeting() {
  const h = new Date().getHours();
  $('#loginGreet').textContent = h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}
/** Focus Employee ID when empty, otherwise the PIN. */
function focusLogin() {
  if (TOUCH) return;
  (S.needPin ? $('#pin') : $('#empId')).focus();
}
(function initLoginUI() {
  const inp = $('#pin');
  $('#empId').value = store.get('lastEmp') || '';
  $('#empId').addEventListener('input', () => { $('#loginErr').textContent = ''; if (S.needPin) showPin(false); });
  $('#empId').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); $('#loginForm').requestSubmit(); } });
  if (TOUCH) inp.readOnly = true;                  // on phones the keypad is used, so the system keyboard stays closed
  const clearErr = () => { $('#loginErr').textContent = ''; $('.pin-field').classList.remove('error'); };
  inp.addEventListener('input', () => { clearErr(); renderPinSlots(); autoSubmitPin(); });
  inp.addEventListener('focus', renderPinSlots);
  inp.addEventListener('blur', renderPinSlots);
  $('#keypad').addEventListener('click', e => {
    const b = e.target.closest('[data-k]');
    if (!b) return;
    const k = b.dataset.k;
    if (k === 'back') inp.value = inp.value.slice(0, -1);
    else if (k === 'clear') inp.value = '';
    else if (inp.value.length < PIN_LEN) inp.value += k;
    clearErr(); renderPinSlots();
    if (k !== 'back' && k !== 'clear') autoSubmitPin();
    if (navigator.vibrate) { try { navigator.vibrate(8); } catch (x) {} }
  });
  setGreeting();
  showPin(false);
})();

/** Show the app from startup data (from login, init, or the last session's saved copy). */
function startApp(b) {
  applyBoot(b);
  vcLoadAll(S.me.id);
  if (b.my) vcSet(vcKey('listTasks', myParams()), b.my);
  $('#loginView').classList.add('hidden');
  $('#appView').classList.remove('hidden');
  paintShell();
  setPending(b.pending || 0);
  setNotifs(b);
  startNotifPoll();
  S.cacheOnly = true;                  // data is fresh (or about to be refreshed by init): no duplicate fetch
  try { route(); } finally { S.cacheOnly = false; }
  setTimeout(prefetch, 400);
}

function paintShell() {
  $('#meName').textContent = S.me.name;
  $('#meRole').textContent = S.me.role + (S.me.dept ? ' · ' + S.me.dept : '');
  $('#meAvatar').textContent = initials(S.me.name);
  buildNav();
  setPending(S.pending);
}

function applyBoot(r) {
  S.me = r.me; S.team = r.team; S.cfg = r.config; S.users = r.users; S.projects = r.projects;
  S.userMap = {}; r.users.forEach(u => S.userMap[u.UserID] = u);
  S.projMap = {}; r.projects.forEach(p => S.projMap[p.ProjectID] = p);
  store.set('boot', { me: r.me, team: r.team, config: r.config, users: r.users, projects: r.projects, pending: S.pending });
}
async function reloadBoot() { applyBoot(await call('bootstrap')); }

function setPending(n) {
  S.pending = n;
  const b = $('#nav [data-id="approvals"] .nav-badge');
  if (b) { b.textContent = n; b.classList.toggle('hidden', !n); }
}

function logout(expired) {
  S.token = null; S.me = null;
  store.del('session'); store.del('boot');
  vcClear(); S.taskCache = {}; S.board = S.tf = S.mw = null;
  stopNotifPoll(); S.notifs = []; S.notifsLoaded = false; setUnread(0); $('#bellPanel').classList.add('hidden');
  $('#appView').classList.add('hidden');
  $('#loginView').classList.remove('hidden');
  $('#modalRoot').innerHTML = '';
  document.body.classList.remove('present');
  showPin(false);
  if (expired) $('#loginErr').textContent = 'Session expired. Please log in again.';
  setTimeout(focusLogin, 50);
}
