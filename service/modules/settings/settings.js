/* SERVICE — Settings · core.js ke globals use karta hai · index.html me isi order me load */

/* ============================================================
   SETTINGS — values come from the "Settings" tab of the sheet (config.js is only a fallback)
   ============================================================ */
let SETTINGS = null;
const SCREEN_NEED = { newTicket: 'create', board: 'repair', dispatch: 'dispatch', masters: 'admin', settings: 'admin', reports: 'admin' };
const ROLE_OF_NAV = { NAV_ATTENDANT: 'attendant', NAV_SERVICE: 'service', NAV_REPAIR: 'repair', NAV_ADMIN: 'admin' };

async function ensureSettings(force) {
  const c = cacheGet('settings');
  if (!force && SETTINGS) return SETTINGS;
  if (!force && c && c.fresh) { SETTINGS = c.val; return SETTINGS; }
  try {
    const r = await api({ action: 'getSettings' });
    if (r && r.ok) { SETTINGS = r; cacheSet('settings', r); }
  } catch (e) {}
  return SETTINGS || (c && c.val) || null;
}

// copy sheet values into CONFIG — the rest of the app keeps reading CONFIG as before
function applySettings(S) {
  if (!S || !S.cfg) return;
  const c = S.cfg;
  if (c.STAGES && c.STAGES.length >= 2) CONFIG.STAGES.splice(0, CONFIG.STAGES.length, ...c.STAGES);
  if (c.CHARGER_STAGES && c.CHARGER_STAGES.length >= 2) CONFIG.CHARGER_STAGES.splice(0, CONFIG.CHARGER_STAGES.length, ...c.CHARGER_STAGES);
  ['PURCHASE_AGE', 'WARRANTY', 'STATES'].forEach(k => { if (c[k] && c[k].length) CONFIG[k] = c[k]; });
  ['TRACK_URL', 'WA_COUNTRY', 'COMPANY'].forEach(k => { if (c[k]) CONFIG[k] = c[k]; });
  CONFIG.SUPPORT_PHONE = c.SUPPORT_PHONE || '';
  if (c.FEEDBACK_AFTER_DAYS >= 0) CONFIG.FEEDBACK_AFTER_DAYS = c.FEEDBACK_AFTER_DAYS;
  if (c.SLA_HOURS) CONFIG.SLA_HOURS = c.SLA_HOURS;
  if (c.WA_TEMPLATES) CONFIG.WA_TEMPLATES = Object.assign({}, CONFIG.WA_TEMPLATES, c.WA_TEMPLATES);
  const r = role(), R = CONFIG.ROLES[r];
  if (R && c.NAV && c.NAV[r] && c.NAV[r].length) {
    const nav = c.NAV[r].filter(k => SCREENS[k] && (!SCREEN_NEED[k] || can(SCREEN_NEED[k])));
    if (r === 'admin' && nav.indexOf('settings') === -1) nav.push('settings');
    if (nav.length) R.nav = navList(nav);
  }
  if (R && $('appWrap').style.display !== 'none') {
    // har 5 min wala refresh: menu tabhi dobara jab sach me badla ho, aur screen tabhi badlo jab is user ko wo screen allowed hi na ho
    const shown = Array.prototype.map.call($('sbNav').querySelectorAll('[data-nav]'), b => b.dataset.nav).join(',');
    if (shown !== R.nav.join(',')) navRender(R.nav);
    if (CURRENT && R.nav.indexOf(CURRENT) === -1 && SCREEN_NEED[CURRENT] && !can(SCREEN_NEED[CURRENT])) go(R.nav[0]);
  }
}
// other users pick up changes every 5 minutes (or on refresh)
setInterval(() => { if (sessionStorage.getItem('hub_token') && role() !== 'replace' && CURRENT !== 'settings') ensureSettings(true).then(applySettings); }, 300000);

/* ---- Settings screen (admin) ---- */
function openSettings() {
  $('setForm').innerHTML = '<div class="skeleton sk-block"></div><div class="skeleton sk-block"></div>';
  ensureSettings(true).then(setRender);
}

const setList = v => String(v || '').split(/[\n,]/).map(x => x.trim()).filter(Boolean);

function setField(x) {
  const id = 'set_' + x.key;
  let input;
  if (x.type === 'tpl') {
    input = '<textarea id="' + id + '" rows="6">' + esc(x.value) + '</textarea>';
  } else if (x.type === 'list' || x.type === 'stages') {
    const l = setList(x.value);
    input = '<textarea id="' + id + '" rows="' + Math.min(10, Math.max(3, l.length)) + '" placeholder="One per line">' + esc(l.join('\n')) + '</textarea>';
  } else if (x.type === 'nav') {
    const r = ROLE_OF_NAV[x.key], perms = CONFIG.PERMS[r] || [], cur = setList(x.value);
    const allowed = Object.keys(SCREENS).filter(k => !SCREEN_NEED[k] || perms.indexOf(SCREEN_NEED[k]) !== -1);
    input = '<div id="' + id + '" class="set-nav">' +
      '<div class="set-checks">' + allowed.map(k => '<label class="set-chk"><input type="checkbox" value="' + k + '"' + (cur.indexOf(k) !== -1 ? ' checked' : '') +
        (r === 'admin' && (k === 'settings' || k === 'reports') ? ' checked disabled' : '') + '> ' + SCREENS[k].icon + ' ' + esc(SCREENS[k].label) + '</label>').join('') + '</div>' +
      '<label class="set-first">Opens after login <select>' + allowed.map(k => '<option value="' + k + '"' + (cur[0] === k ? ' selected' : '') + '>' + esc(SCREENS[k].label) + '</option>').join('') + '</select></label></div>';
  } else {
    input = '<input id="' + id + '" ' + (x.type === 'num' ? 'type="number" min="0" step="any"' : 'type="text"') + ' value="' + esc(x.value) + '">';
  }
  return '<div class="set-row"><div class="set-lbl"><b>' + esc(x.label) + '</b><small>' + esc(x.desc) + '</small></div><div class="set-in">' + input + '</div></div>';
}

function setRender() {
  const rows = (SETTINGS && SETTINGS.rows) || [];
  if (!rows.length) { $('setForm').innerHTML = '<div class="empty">Settings not found — run <b>🔧 Litpax Hub → Setup Sheets</b> once, then refresh.</div>'; return; }
  const groups = {};
  rows.forEach(x => (groups[x.group] = groups[x.group] || []).push(x));
  $('setForm').innerHTML = (can('admin') ? '<div id="secBox"></div>' : '') + Object.keys(groups).map(g =>
    '<div class="card set-card"><div class="card-head"><span>' + esc(g) + '</span></div>' +
    (g === 'Screens per role' ? '<div class="muted-sm" style="margin:0 0 10px">Used only for people whose job role has no Service Hub ticks in Org Setup. Org Setup ticks decide the screens for everyone else.</div>' : '') +
    groups[g].map(setField).join('') + '</div>'
  ).join('') +
    '<div class="set-bar"><span>Saved values apply to everyone within 5 minutes (or on refresh). These are also in the <b>Settings</b> tab of the sheet.</span>' +
    '<button id="setSave" class="btn btn-primary" onclick="setSave(this)">Save settings ✓</button></div>';
  if (can('admin')) { if (SEC) secRender(); secLoad(); }
}

function setRead(x) {
  const el = $('set_' + x.key);
  if (!el) return null;
  if (x.type === 'nav') {
    const on = Array.from(el.querySelectorAll('input[type=checkbox]:checked')).map(i => i.value);
    const first = el.querySelector('select').value, cur = setList(x.value);
    // keep the saved order; newly ticked screens go to the end
    const rest = cur.filter(k => k !== first && on.indexOf(k) !== -1).concat(on.filter(k => k !== first && cur.indexOf(k) === -1));
    return [first].concat(rest).join(', ');
  }
  if (x.type === 'list' || x.type === 'stages') return setList(el.value).join(', ');
  return x.type === 'tpl' ? el.value.replace(/\r/g, '') : el.value.trim();
}

async function setSave(btn) {
  const vals = {};
  SETTINGS.rows.forEach(x => {
    const v = setRead(x);
    if (v === null) return;
    const old = (x.type === 'list' || x.type === 'stages' || x.type === 'nav') ? setList(x.value).join(', ') : String(x.value);
    if (v !== old) vals[x.key] = v;
  });
  if (!Object.keys(vals).length) return toast('ℹ️ Nothing changed');
  const r = await run({ action: 'saveSettings', values: JSON.stringify(vals) }, btn, true, '⏳ Saving...');
  if (!r) return;
  cacheDel('settings'); SETTINGS = null;
  const S = await ensureSettings(true);
  applySettings(S); setRender();
  ['tickets', 'board_items', 'tracker'].forEach(cacheDel);
  toast('✅ ' + r.saved + ' setting(s) saved');
}
