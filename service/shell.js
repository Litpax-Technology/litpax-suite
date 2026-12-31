/* SERVICE — Utils, icons, masters dropdowns, tracking link, screens/nav, auth · core.js ke globals use karta hai · index.html me isi order me load */

/* ---------- UTILS ---------- */
const $ = id => document.getElementById(id);
const pad2 = n => ('0' + n).slice(-2);
const todayStr = () => { const d = new Date(); return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); };
const idNum = id => parseInt(String(id || '').replace(/\D/g, ''), 10) || 0;

/* ---------- v11 — icons (Lucide) + emoji-free UI chrome ---------- */
const ICO = {
  plus: '<circle cx="12" cy="12" r="10"/><path d="M8 12h8M12 8v8"/>',
  ticket: '<path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z"/><path d="M13 5v2M13 17v2M13 11v2"/>',
  wrench: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>',
  truck: '<path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M15 18H9"/><path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  activity: '<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',
  sliders: '<path d="M21 4h-7M10 4H3M21 12h-9M8 12H3M21 20h-5M12 20H3M14 2v4M8 10v4M16 18v4"/>',
  folder: '<path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/>',
  phone: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>',
  open: '<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
  x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
  check: '<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><path d="m9 11 3 3L22 4"/>',
  alert: '<circle cx="12" cy="12" r="10"/><path d="M12 8v4M12 16h.01"/>',
  clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>',
  refresh: '<path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/>',
  search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/><path d="M12 15V3"/>',
  chev: '<path d="m6 9 6 6 6-6"/>',
  chart: '<path d="M3 3v18h18"/><path d="M18 17V9"/><path d="M13 17V5"/><path d="M8 17v-3"/>',
  star: '<path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/>'
};
const ico = (k, cls) => '<svg class="ic' + (cls ? ' ' + cls : '') + '" viewBox="0 0 24 24" aria-hidden="true">' + (ICO[k] || '') + '</svg>';

// emoji used as decoration in labels are removed from the UI (✕ close and arrows stay)
const EMO_RE = /(?:[\u{1F000}-\u{1FAFF}]|[\u{2600}-\u{26FF}]|[\u{2700}-\u{2712}]|[\u{2717}-\u{27BF}]|[\u{2B50}\u{2B55}\u{23E9}-\u{23FA}\u{21A9}\u{21AA}\u{2139}])[\u{FE0F}\u{200D}]*(?:[\u{1F000}-\u{1FAFF}]\u{FE0F}?)*[  ]?/gu;
const stripEmo = v => String(v == null ? '' : v).replace(EMO_RE, '').replace(/️/g, '').replace(/^\s+/, '');
function deEmoji(root) {
  if (!root || (root.nodeType !== 1 && root.nodeType !== 11)) return;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), todo = [];
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    EMO_RE.lastIndex = 0;
    if (!EMO_RE.test(n.nodeValue)) continue;
    const p = n.parentElement;
    if (!p || p.closest('textarea, script, style, option, .as-panel, .keep-emo')) continue;
    todo.push(n);
  }
  todo.forEach(n => {
    const v = n.nodeValue.replace(EMO_RE, '').replace(/️/g, '');
    if (!v.trim()) {   // emoji was the whole label of this element → keep it (e.g. an icon-only button)
      const rest = Array.from(n.parentElement.childNodes).some(c => c !== n && (c.nodeType === 1 || c.nodeValue.trim()));
      if (!rest) return;
    }
    n.nodeValue = v;
  });
}
(function () {
  const ob = new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => {
    if (n.nodeType === 3) { if (n.parentElement) deEmoji(n.parentElement); } else deEmoji(n);
  })));
  const start = () => ['appWrap', 'drawer', 'modalOv'].forEach(id => { const el = $(id); if (el) { deEmoji(el); ob.observe(el, { childList: true, subtree: true }); } });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();

// "/" jumps to the global search · Esc closes the ticket preview
document.addEventListener('keydown', e => {
  const tag = ((document.activeElement || {}).tagName || '');
  if (e.key === '/' && !e.ctrlKey && !e.metaKey && !/^(INPUT|TEXTAREA|SELECT)$/.test(tag) && $('appWrap') && $('appWrap').style.display !== 'none') {
    e.preventDefault(); $('gSearch').focus();
  }
  if (e.key === 'Escape' && $('tkPrev') && !$('tkPrev').hidden && !$('drawer').classList.contains('open') && !$('modalOv').classList.contains('show')) tkPrevClose();
});

function esc(v) {
  return String(v == null ? '' : v).replace(/[&<>"']/g, c =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function toast(msg) {
  msg = String(msg == null ? '' : msg);
  const tone = /^\s*(❌|🔒|⛔|🚫)/.test(msg) ? 'err' : /^\s*(⚠️|⚠)/.test(msg) ? 'warn' : /^\s*(✅|✓|✔)/.test(msg) ? 'ok' : 'info';
  const t = $('toast');
  t.className = 'toast t-' + tone;
  t.innerHTML = ico(tone === 'ok' ? 'check' : tone === 'info' ? 'info' : 'alert') + '<span>' + esc(stripEmo(msg)) + '</span>';
  void t.offsetWidth; t.classList.add('show');
  clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('show'), 3400);
}

function segPick(btn) {
  btn.parentElement.querySelectorAll('button').forEach(b => b.classList.remove('on'));
  btn.classList.add('on');
}
function segVal(id) { const b = document.querySelector('#' + id + ' button.on'); return b ? b.dataset.v : ''; }

/* ---------- MASTERS (dropdown lists: sheet-driven + admin UI) ---------- */
let MASTERS = null;
const EMPTY_MASTERS = { attendedBy: [], dispatchedBy: [], batteryType: [], chargerType: [], dealer: [], faultCode: [], complaint: [],
  customerType: [], source: [], checks: [], callFix: [], condition: [], accessory: [] };
const M = () => MASTERS || EMPTY_MASTERS;

async function ensureMasters(force) {
  if (!force && MASTERS) return MASTERS;
  if (!force) { const c = cacheGet('masters'); if (c && c.fresh) { MASTERS = c.val; return MASTERS; } }
  try {
    const r = await api({ action: 'getMasters' });
    if (r && r.ok) { MASTERS = r.masters; cacheSet('masters', MASTERS); }
  } catch (e) {}
  return M();
}

// <option> list; keeps an old value selectable even if it was removed from the list
function optList(list, sel, ph) {
  list = list || [];
  const all = sel && list.indexOf(sel) === -1 ? list.concat([sel]) : list;
  if (!all.length) return '<option value="">' + esc(ph || '-- Select --') + ' — none set, ask admin</option>';
  return '<option value="">' + esc(ph || '-- Select --') + '</option>' +
    all.map(v => '<option' + (v === sel ? ' selected' : '') + '>' + esc(v) + '</option>').join('');
}

function fileToB64(file) {
  return new Promise((res, rej) => {
    const fr = new FileReader();
    fr.onload = () => res(String(fr.result).split(',')[1] || '');
    fr.onerror = () => rej('read');
    fr.readAsDataURL(file);
  });
}
const safeUrl = u => /^https:\/\//i.test(String(u || '')) ? String(u) : '';

// sessionStorage cache (TTL)
// keys 'svc:' se — taki saaf karte waqt sirf Service ka apna cache jaaye (Suite ka login isi tab ke sessionStorage me hai)
function cacheSet(k, v) { try { sessionStorage.setItem('svc:' + k, JSON.stringify({ ts: Date.now(), v })); } catch (e) {} }
function cacheGet(k) {
  try { const o = JSON.parse(sessionStorage.getItem('svc:' + k)); if (!o) return null; return { fresh: Date.now() - o.ts < CONFIG.CACHE_TTL_MS, val: o.v }; }
  catch (e) { return null; }
}
function cacheDel(k) { try { sessionStorage.removeItem('svc:' + k); } catch (e) {} }

const STATUS_TONE = {
  'New': 'blue', 'In Follow-up': 'amber', 'In Transit': 'violet', 'Received': 'teal',
  'In Repair': 'teal', 'Partial Dispatch': 'amber', 'Closed': 'green',
  'In Planning': 'amber', 'Dispatched': 'green', 'Cancelled': 'gray'
};
function pill(s) { return '<span class="pill pill-' + (STATUS_TONE[s] || 'blue') + '">' + esc(s || '—') + '</span>'; }
const dealerOf = t => t['Dealer'] || t['Scooty Brand'] || '';
const isEnded = s => s === 'Closed' || s === 'Cancelled';
const rupee = v => v === '' || v == null ? '' : '₹' + Number(v).toLocaleString('en-IN');
function repeatTag(n) { n = parseInt(n, 10) || 0; return n ? '<span class="tag tag-red" title="This serial number came before">🔁 Repeat ×' + n + '</span>' : ''; }

/* ---------- TRACKING LINK + WHATSAPP (click-to-send) ---------- */
const MON = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
function niceDate(s) { const m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? (+m[3]) + ' ' + MON[+m[2] - 1] + ' ' + m[1] : String(s || ''); }

function trackLink(t, fb) {
  const id = t && t['Ticket ID'], c = t && t['Track Code'];
  if (!id || !c || !CONFIG.TRACK_URL) return '';
  return CONFIG.TRACK_URL + '?t=' + encodeURIComponent(id) + '&c=' + encodeURIComponent(c) + (fb ? '&fb=1' : '');
}
function itemsText(nb, nc) {
  const a = [];
  if (nb) a.push(nb + ' batter' + (nb === 1 ? 'y' : 'ies'));
  if (nc) a.push(nc + ' charger' + (nc === 1 ? '' : 's'));
  return a.join(' and ') || 'items';
}
// fills {placeholders}; a line whose placeholder is empty is dropped
function waFill(tpl, v) {
  return String(tpl || '').split('\n').filter(line =>
    (line.match(/\{(\w+)\}/g) || []).every(k => String(v[k.slice(1, -1)] == null ? '' : v[k.slice(1, -1)]).trim() !== '')
  ).map(line => line.replace(/\{(\w+)\}/g, (m, k) => v[k])).join('\n');
}
function waUrl(phone, text) {
  const p = String(phone || '').replace(/\D/g, '').slice(-10);
  if (p.length !== 10) return '';
  return 'https://wa.me/' + (CONFIG.WA_COUNTRY || '91') + p + '?text=' + encodeURIComponent(text);
}
function waLog(t) { try { const a = JSON.parse(t['WA Log'] || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
function waBtn(ticketId, ev, url, label, sentAt) {
  if (!url) return '<button class="btn btn-ghost btn-sm" disabled>📲 ' + label + ' — no valid phone</button>';
  return '<a class="btn btn-wa btn-sm" href="' + esc(url) + '" target="_blank" rel="noopener" data-t="' + esc(ticketId) +
    '" data-e="' + ev + '" onclick="waMark(this)"><span>📲 ' + label + '</span>' +
    (sentAt ? '<span class="wa-sent">✓ ' + esc(sentAt) + '</span>' : '') + '</a>';
}
// link click → WhatsApp opens in a new tab; log it in the background
function waMark(el) {
  const t = el.dataset.t, e = el.dataset.e;
  if (!t || !e) return;
  jsonp({ action: 'markWa', ticketId: t, event: e }, r => {
    if (!r || !r.ok) return;
    toast('✅ WhatsApp marked as sent'); cacheDel('tickets');
    if (CUR && CUR.ticket['Ticket ID'] === t) {
      CUR.ticket['WA Log'] = JSON.stringify(r.log || []);
      if (e === 'feedback' && !CUR.ticket['Feedback Asked At']) CUR.ticket['Feedback Asked At'] = 'just now';
      if ($('drawer').classList.contains('open')) drawerRender();
    }
  }, () => {});
}
function qrImg(text, size) {
  if (typeof QRCode === 'undefined' || !text) return '';
  try {
    const d = document.createElement('div');
    new QRCode(d, { text, width: size, height: size, correctLevel: QRCode.CorrectLevel.M });
    const c = d.querySelector('canvas');
    const src = c ? c.toDataURL('image/png') : ((d.querySelector('img') || {}).src || '');
    return src ? '<img class="slip-qr" src="' + src + '" alt="Track QR" width="' + size + '" height="' + size + '">' : '';
  } catch (e) { return ''; }
}
const fbOpen = t => t['Status'] === 'Closed' && !!t['Received Date'] && !t['Rating'];

function waSection() {
  const t = CUR.ticket, items = CUR.items || [], log = waLog(t), T = CONFIG.WA_TEMPLATES;
  if (!T) return '';
  const sentAt = e => { const x = log.filter(l => l.e === e).pop(); return x ? x.t : ''; };
  const base = { name: t['Contact Person'], id: t['Ticket ID'], link: trackLink(t), flink: trackLink(t, true) };
  const mk = (e, label, extra) => waBtn(t['Ticket ID'], e, waUrl(t['Phone'], waFill(T[e], Object.assign({}, base, extra || {}))), label, sentAt(e));

  const b = [mk('created', 'Ticket Created')];
  if (t['Pickup By']) b.push(mk('pickup', 'Pickup Details', { date: niceDate(t['Pickup Date']), transport: t['Transport Name'], lr: t['LR No'] }));
  if (t['Received Date']) b.push(mk('received', 'Items Received', { items: itemsText(+t['Battery Qty'] || 0, +t['Charger Qty'] || 0) }));
  const disp = items.filter(i => String(i['Item Status']).toLowerCase() === 'dispatched');
  if (disp.length) {
    const lastDate = disp.map(i => String(i['Dispatch Date'] || '')).sort().pop();
    const batch = disp.filter(i => String(i['Dispatch Date'] || '') === lastDate);
    const nb = batch.filter(i => i['Item Type'] === 'Battery').length;
    b.push(mk('dispatched', 'Dispatched', { items: itemsText(nb, batch.length - nb), date: niceDate(lastDate), transport: batch[0]['Transport (Outward)'] }));
  }
  if (fbOpen(t)) b.push(mk('feedback', 'Ask Feedback'));
  return sec('📲 WhatsApp Updates', '<div class="wa-list">' + b.join('') + '</div>' +
    '<div class="muted-sm">Opens WhatsApp with the message ready — just press Send.</div>');
}

/* ---------- SCREENS / NAV ---------- */
const SCREENS = {
  newTicket: { id: 'scrNew',      icon: '➕', label: 'New Ticket',   title: 'New Ticket',   sub: 'Phase 1 — basic record for a call or walk-in', open: (...a) => openNew(...a) },
  tickets:   { id: 'scrTickets',  icon: '📋', label: 'Tickets',      title: 'Tickets',      sub: 'All tickets — status, call log and actions', open: (...a) => openTickets(...a) },
  board:     { id: 'scrBoard',    icon: '🔧', label: 'Repair Board', title: 'Repair Board', sub: 'Phase 3 — item-wise planning and stages', open: (...a) => openBoard(...a) },
  dispatch:  { id: 'scrDispatch', icon: '🚚', label: 'Dispatch',     title: 'Dispatch',     sub: 'Send out items that passed Final QC & Pack', open: (...a) => openDispatch(...a) },
  masters:   { id: 'scrMasters',  icon: '⚙️', label: 'Masters',      title: 'Masters',      sub: 'Dropdown lists — names and battery / charger types', open: (...a) => openMasters(...a) },
  tracker:   { id: 'scrTracker',  icon: '🛰️', label: 'Ticket Tracker', title: 'Ticket Tracker', sub: 'Where every ticket and battery is right now — with SLA', open: (...a) => openTracker(...a) },
  settings:  { id: 'scrSettings', icon: '🛠️', label: 'Settings',     title: 'Settings',     sub: 'SLA targets, lists, WhatsApp messages and screens per role', open: (...a) => openSettings(...a) },
  reports:   { id: 'scrReports',  icon: '📊', label: 'Reports',      title: 'Reports',      sub: 'Filter any data and download exactly what you see as CSV', open: (...a) => openReports(...a) },
  replace:   { id: 'scrReplace',  icon: '🔁', label: 'Advance Replacement', title: 'Advance Replacement', sub: 'New battery goes first, the old one comes back later', open: (...a) => openReplace(...a) },
  delays:    { id: 'scrDelays',   icon: '⏰', label: 'Delays', title: 'Delays', sub: 'Every step with planned time, actual time and delay', open: (...a) => openDelays(...a) },
  alerts:    { id: 'scrAlerts',   icon: '⚠️', label: 'Alerts', title: 'Alerts', sub: 'Something looks wrong — data errors, stuck work and system health', open: (...a) => openAlerts(...a) },
  records:   { id: 'scrRecords',  icon: '🗂️', label: 'Records',      title: 'Records',      sub: 'Every customer, call, pickup, repair job, item and dispatch — click any row to open it', open: () => openRecords() }
};
const NAV_ICO = { reports: 'chart', newTicket: 'plus', tickets: 'ticket', board: 'wrench', dispatch: 'truck', masters: 'list', tracker: 'activity', delays: 'clock', alerts: 'alert', settings: 'sliders', records: 'folder', replace: 'refresh' };
const NAV_ADMIN = { reports: 1, masters: 1, settings: 1 };
function navRender(nav) {
  const item = k => '<button class="sb-item' + (k === CURRENT ? ' active' : '') + '" data-nav="' + k + '" onclick="go(this.dataset.nav)">' + ico(NAV_ICO[k] || 'list') + '<span>' + SCREENS[k].label + '</span>' + (k === 'alerts' ? '<em id="alBadge" class="sb-badge"' + (AL.counts.total ? '' : ' hidden') + '>' + (AL.counts.total > 99 ? '99+' : AL.counts.total) + '</em>' : '') + '</button>';
  const work = nav.filter(k => !NAV_ADMIN[k]), adm = nav.filter(k => NAV_ADMIN[k]);
  $('sbNav').innerHTML = '<div class="sb-grp">Workspace</div>' + work.map(item).join('') + (adm.length ? '<div class="sb-grp">Admin</div>' + adm.map(item).join('') : '');
}
// every role can browse records (read-only lists — actions still follow the role)
/** Org Setup ke module ticks (Suite login par sessionStorage 'suite_mods'). null = set nahi → purana menu */
function suiteOrgMods(app) { try { const m = JSON.parse(sessionStorage.getItem('suite_mods') || 'null'); return m && Array.isArray(m[app]) ? m[app] : null; } catch (e) { return null; } }
function navList(nav) {
  const org = can('admin') ? null : suiteOrgMods('SERVICE');
  if (!org || role() === 'replace') return navListBase(nav);
  // Org Setup ticks → screens seedha unhi se (role ki permission ke saath). "Screens per role" setting sirf backup
  const need = typeof SCREEN_NEED !== 'undefined' ? SCREEN_NEED : {};
  const fromOrg = Object.keys(SCREENS).filter(k => org.indexOf(k) !== -1 && (!need[k] || can(need[k])));
  return navListBase(fromOrg.length ? fromOrg : nav);
}
function navListBase(nav) {
  if (role() === 'replace') return ['replace'];   // Service Hub ka role nahi (Sales / Production) — sirf Advance Replacement
  const n = nav.filter(k => k !== 'records' && k !== 'reports' && k !== 'replace' && k !== 'alerts'), i = n.indexOf('settings');
  if (repOk()) n.splice(i === -1 ? n.length : i, 0, 'replace');   // Advance Replacement (alag GAS) — Roles tab me role ho to
  const j = n.indexOf('settings');
  if (j === -1) n.push('records'); else n.splice(j, 0, 'records');
  if (can('admin') || can('service') || can('repair')) n.splice(n.indexOf('records'), 0, 'alerts');   // ⚠️ har working role apni team ke alerts dekhta hai
  if (can('admin')) { const m = n.indexOf('masters') !== -1 ? n.indexOf('masters') : n.indexOf('settings'); if (m === -1) n.push('reports'); else n.splice(m, 0, 'reports'); }
  return n;
}
let CURRENT = '';

function role() { return sessionStorage.getItem('hub_role') || ''; }
function can(p) { return (CONFIG.PERMS[role()] || []).indexOf(p) !== -1; }

function go(key) {
  const S = SCREENS[key]; if (!S) return;
  CURRENT = key;
  document.querySelectorAll('.sb-item').forEach(b => b.classList.toggle('active', b.dataset.nav === key));
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  $(S.id).classList.add('active');
  $('hdrTitle').textContent = S.title; $('hdrSub').textContent = S.sub;
  if ($('hdrGroup')) $('hdrGroup').textContent = NAV_ADMIN[key] ? 'Admin' : 'Service';
  if (key !== 'tickets') tkPrevClose();
  toggleSidebar(false); window.scrollTo(0, 0);
  if ($('asFab')) $('asFab').hidden = key === 'settings';   // keeps the Save bar free
  S.open();
}
function toggleSidebar(force) {
  const open = typeof force === 'boolean' ? force : !$('sidebar').classList.contains('open');
  $('sidebar').classList.toggle('open', open); $('sbOverlay').classList.toggle('show', open);
}

/* ---------- AUTH ---------- */
window.addEventListener('load', () => {
  const r = role();
  if (r && CONFIG.ROLES[r] && sessionStorage.getItem('hub_token')) enterApp(r); else showLogin();
});

function clearSession() {
  ['hub_role', 'hub_token', 'hub_user', 'hub_last_act', 'hub_staff'].forEach(k => sessionStorage.removeItem(k));
  // pehle poora sessionStorage.clear() tha — wo Suite ka login (suite_token, suite_mods…) bhi mita deta tha → Suite logout. Ab sirf Service ka apna cache
  try { Object.keys(sessionStorage).filter(k => k.indexOf('svc:') === 0).forEach(k => sessionStorage.removeItem(k)); } catch (e) {}
  idleStop(); wipeMem();
  MASTERS = null;
}
function sessionExpired(msg) { clearSession(); toast('🔒 ' + (msg || 'Session expired — please sign in again')); showLogin(); }

function showLogin() {
  // Suite ke andar: apna login kabhi nahi — Suite se naya session maango (secure, ek hi login)
  if (window.parent !== window) {
    $('loginScreen').style.display = 'none'; $('appWrap').style.display = 'none';
    try { window.parent.postMessage({ source: 'litpax-suite', type: 'svc-relogin' }, location.origin); } catch (e) {}
    return;
  }
  $('loginScreen').style.display = 'flex'; $('appWrap').style.display = 'none';
  drawerClose(); modalClose();
  const h = new Date().getHours();
  $('loginHello').textContent = h < 12 ? 'Good morning 👋' : (h < 17 ? 'Good afternoon 👋' : 'Good evening 👋');
  const saved = localStorage.getItem('hub_remember_user') || '';
  $('loginUser').value = saved; $('rememberUser').checked = !!saved;
  $('loginPass').value = ''; $('loginPass').type = 'password'; $('capsWarn').style.display = 'none';
  setTimeout(() => (saved ? $('loginPass') : $('loginUser')).focus(), 50);
}
function loginTogglePass(el) { const p = $('loginPass'); p.type = p.type === 'password' ? 'text' : 'password'; el.style.opacity = p.type === 'text' ? '1' : '.5'; }
function capsCheck(e) { if (e.getModifierState) $('capsWarn').style.display = e.getModifierState('CapsLock') ? 'block' : 'none'; }

async function authLogin() {
  const u = $('loginUser').value.trim().toLowerCase(), p = $('loginPass').value.trim();
  if (!u || !p) return toast('⚠️ Enter username and PIN');
  const r = await run({ action: 'login', username: u, pin: p, dev: devName() }, $('loginBtn'));
  if (!r) return;
  if (!CONFIG.ROLES[r.role]) return toast('❌ Role not found in config.js: ' + r.role);
  sessionStorage.setItem('hub_role', r.role); sessionStorage.setItem('hub_token', r.token); sessionStorage.setItem('hub_user', u);
  if (r.idleMin != null) sessionStorage.setItem('hub_idle', String(r.idleMin));
  try { if (r.weakPin) sessionStorage.setItem('hub_weak', '1'); else sessionStorage.removeItem('hub_weak'); } catch (e) {}
  if ($('rememberUser').checked) localStorage.setItem('hub_remember_user', u); else localStorage.removeItem('hub_remember_user');
  enterApp(r.role);
}

function enterApp(r) {
  const R = CONFIG.ROLES[r];
  $('loginScreen').style.display = 'none'; $('appWrap').style.display = 'flex';
  $('sbRole').innerHTML = '<b>' + esc(R.label) + '</b><span>' + esc(sessionStorage.getItem('hub_user') || '') + '</span>';
  const wantRep = location.hash === '#replace';
  if (wantRep) try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
  if (r === 'replace') {   // sirf Advance Replacement — Service GAS ko koi call nahi
    R.nav = ['replace']; navRender(R.nav);
    const gs = document.querySelector('.gsearch'); if (gs) gs.style.display = 'none';
    if ($('hdrDate')) $('hdrDate').textContent = new Date().toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
    go('replace'); setTimeout(recPending, 700); return;
  }
  R.nav = navList(R.nav);
  navRender(R.nav);
  if ($('hdrDate')) $('hdrDate').textContent = new Date().toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
  ensureMasters();           // preload dropdown lists in the background
  ensureSettings().then(applySettings);   // SLA, lists, WhatsApp text, screens — from the Settings tab
  tkFilter = defaultTkFilter(); BRD_MINE = r === 'repair';
  staffBoot(wantRep && repOk() ? 'replace' : R.nav[0]);   // v13 — team ke log hain to pehle naam + PIN
  alStart();                 // v20 — Alerts badge
  setTimeout(recPending, 700);   // Suite se aaya "ye ticket / case kholo"
  idleStart(); weakPinBanner();
}

function logout() {
  if (sessionStorage.getItem('hub_token') && role() !== 'replace') jsonp({ action: 'logout' }, () => {}, () => {});
  clearSession(); toggleSidebar(false); showLogin();
}

// clear stale cached data after any change
function afterChange() {
  Object.keys(REC_MEM).forEach(k => delete REC_MEM[k]);
  AS.data = {};
  ['tickets', 'board_items', 'tracker'].concat(Object.keys(REC_LISTS).map(k => 'rec_' + k)).forEach(cacheDel);
  if (CURRENT === 'tickets') tkLoad(true);
  clearTimeout(AL.soon); AL.soon = setTimeout(alRefresh, 4000);   // a change may add or clear alerts
}
