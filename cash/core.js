'use strict';
/* Owner Cash Ledger — CORE: utilities, API, UI helpers, dialogs, login, navigation.
 * Screens: cash/modules/<naam>/<naam>.js · Forms: cash/forms.js · Start: cash/boot.js (sabse aakhir) */

const ROLES = ['Owner', 'Admin', 'HR', 'Employee', 'Technician'];     // login ke baad server ki "Role List" se bharte hain
const CASH_ROLES = ['Admin', 'HR', 'Employee', 'Technician'];            // "Cash leta hai" wale roles
const S = { token: null, me: null, cfg: null, settings: null, persons: [], employees: [], view: null, params: {}, f: {} };

/* =========================== Utilities =========================== */
const $ = (sel, el = document) => el.querySelector(sel);
const $$ = (sel, el = document) => Array.from(el.querySelectorAll(sel));
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = v => Number(v) || 0;
const inr = n => '₹' + num(n).toLocaleString('en-IN', { maximumFractionDigits: 2 });
const today = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
const monthStart = () => today().slice(0, 8) + '01';
const uid = () => (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2);
const sum = (arr, k) => arr.reduce((s, o) => s + num(o[k]), 0);
const role = () => S.me && S.me.role;
const isOwner = () => role() === 'Owner';
const isAdmin = () => role() === 'Admin';
const isMgr = () => ['Owner', 'Admin'].includes(role());
const isAdvMgr = () => !!(S.mods && S.mods.advances && S.mods.advances.manage);   // Role access se (default HR)
const debounce = (fn, ms = 350) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };

const store = {
  get(k) { try { return JSON.parse(localStorage.getItem('ocl_' + k) || 'null'); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem('ocl_' + k, JSON.stringify(v)); } catch (e) {} },
  del(k) { try { localStorage.removeItem('ocl_' + k); } catch (e) {} }
};

function toast(msg, ok = true) {
  const t = $('#toast');
  t.textContent = msg;
  t.className = 'toast show ' + (ok ? 'ok' : 'bad');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => t.className = 'toast', 3000);
}

/* =========================== API =========================== */
function jsonp(action, params = {}) {
  return new Promise((resolve, reject) => {
    const cb = 'jp_' + Math.random().toString(36).slice(2);
    const s = document.createElement('script');
    const timer = setTimeout(() => { cleanup(true); reject(new Error('timeout')); }, CONFIG.TIMEOUT_MS);
    // late jawab aaye toh "jp_… is not defined" error na aaye — khaali callback chhod do
    function cleanup(late) { clearTimeout(timer); if (late) window[cb] = () => { delete window[cb]; }; else delete window[cb]; s.remove(); }
    window[cb] = res => {
      cleanup();
      if (res && res.newToken && S.token) { S.token = res.newToken; store.set('session', { token: S.token, me: S.me }); }   // Owner/Admin auto-renew
      resolve(res);
    };
    const qs = Object.keys(params).filter(k => params[k] !== undefined && params[k] !== null)
      .map(k => encodeURIComponent(k) + '=' + encodeURIComponent(params[k])).join('&');
    s.src = CONFIG.API_URL + '?action=' + action + '&callback=' + cb +
      (S.token ? '&token=' + encodeURIComponent(S.token) : '') + (qs ? '&' + qs : '');
    s.onerror = () => { cleanup(); reject(new Error('network')); };
    document.body.appendChild(s);
  });
}

/* returns: response object (check .ok) or null on network failure */
async function call(action, params = {}, quiet = false) {
  try {
    const r = await jsonp(action, params);
    if (r && r.error === 'AUTH') {
      if (await reSso_()) return call(action, params, quiet);      // Suite ke andar: purana token mara to chupke se naya lo, logout nahi
      console.warn('[Cash] AUTH error on', action, r);
      toast(r.message || 'Session expired', false); cashLogout(); return null;
    }
    if (!r || !r.ok) { if (!quiet) toast((r && r.message) || 'Something went wrong', false); return r || null; }
    return r;
  } catch (e) {
    if (!quiet) toast('Network problem — your data is kept, please try again', false);
    return null;
  }
}

/* ---- Instant pages: show the last data at once, refresh in background ---- */
const MEMO = new Map(), FRESH_MS = 20000;        // data younger than 20 s is not fetched again
const keyOf = (a, p) => a + '|' + Object.keys(p || {}).sort().map(k => k + '=' + p[k]).join('&');
function memoSet(a, p, r) { MEMO.set(keyOf(a, p), { s: JSON.stringify(r), t: Date.now() }); }
function markStale() { MEMO.forEach(v => { v.t = 0; }); }   // show cached, but refetch at once
function dropCache() { MEMO.clear(); }                         // after any save: old data is never shown again
async function load(action, params, render, host) {
  const key = keyOf(action, params), hit = MEMO.get(key);
  const tok = host ? (host._tok = (host._tok || 0) + 1) : 0;
  if (hit) {
    render(JSON.parse(hit.s), true);
    if (Date.now() - hit.t < FRESH_MS) return;
  }
  const r = await call(action, params, !!hit);
  if (host && (host._tok !== tok || !document.body.contains(host))) return;   // user moved on
  if (r && r.ok) {
    const fresh = JSON.stringify(r);
    MEMO.set(key, { s: fresh, t: Date.now() });
    if (!hit || fresh !== hit.s) render(r, false);
  } else if (!hit) render(r, false);
}

/* submit with double-submit guard; keeps form data on failure */
async function submit(form, action, params) {
  if (form.dataset.busy === '1') return null;
  form.dataset.busy = '1';
  const btns = $$('button[type=submit]', form);
  const labels = btns.map(b => b.innerHTML);
  btns.forEach(b => { b.disabled = true; b.innerHTML = '<span class="spinner"></span>Saving…'; });
  try {
    const r = await call(action, params);
    if (r && r.ok) dropCache();
    return r && r.ok ? r : null;
  } finally {
    form.dataset.busy = '0';
    btns.forEach((b, i) => { b.disabled = false; b.innerHTML = labels[i]; });
  }
}

/* run a one-click action from a button with guard */
async function act(btn, action, params, okMsg) {
  if (btn.disabled) return null;
  const label = btn.innerHTML;
  btn.disabled = true; btn.innerHTML = '<span class="spinner"></span>' + label;
  const r = await call(action, params);
  btn.disabled = false; btn.innerHTML = label;
  if (r && r.ok) { dropCache(); if (okMsg) toast(okMsg); return r; }
  return null;
}

/* bill upload — POST (too large for JSONP) */
async function uploadBill(file) {
  const { data, mime } = await prepareFile(file);
  const res = await fetch(CONFIG.API_URL, {
    method: 'POST',
    body: JSON.stringify({ action: 'uploadBill', token: S.token, mime, data })
  });
  const j = await res.json();
  if (!j.ok) throw new Error(j.message || 'Upload failed');
  return j.url;
}

function prepareFile(file) {
  const ext = (String(file.name || '').split('.').pop() || '').toLowerCase();
  const mime = file.type || ({ heic: 'image/heic', heif: 'image/heif', jpg: 'image/jpeg', jpeg: 'image/jpeg',
    png: 'image/png', webp: 'image/webp', pdf: 'application/pdf' })[ext] || '';
  const raw = () => new Promise((resolve, reject) => {          // bina compress, original file
    if (file.size > CONFIG.MAX_BILL_MB * 1024 * 1024) return reject(new Error('File ' + CONFIG.MAX_BILL_MB + ' MB se badi hai — camera quality kam karke dobara lo'));
    const fr = new FileReader();
    fr.onload = () => resolve({ mime, data: String(fr.result).split(',')[1] });
    fr.onerror = () => reject(new Error('Could not read file'));
    fr.readAsDataURL(file);
  });
  if (mime === 'application/pdf') return raw();
  if (!/^image\//.test(mime)) return Promise.reject(new Error('Only image or PDF bills are allowed'));
  const toJpeg = (src, w, h) => {
    const k = Math.min(1, CONFIG.BILL_MAX_PX / Math.max(w, h)), c = document.createElement('canvas');
    c.width = Math.round(w * k); c.height = Math.round(h * k);
    c.getContext('2d').drawImage(src, 0, 0, c.width, c.height);
    return { mime: 'image/jpeg', data: c.toDataURL('image/jpeg', 0.75).split(',')[1] };
  };
  return (async () => {
    try {                                                       // 1) naya tareeka — zyada formats, kam memory
      if (window.createImageBitmap) { const b = await createImageBitmap(file); const o = toJpeg(b, b.width, b.height); if (b.close) b.close(); return o; }
    } catch (e) {}
    try {                                                       // 2) purana tareeka
      return await new Promise((resolve, reject) => {
        const img = new Image(), url = URL.createObjectURL(file);
        img.onload = () => { URL.revokeObjectURL(url); resolve(toJpeg(img, img.naturalWidth, img.naturalHeight)); };
        img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('decode')); };
        img.src = url;
      });
    } catch (e) {}
    return raw();                                               // 3) phone khol nahi paya (HEIC / badi photo) → original hi
  })();
}

/* =========================== UI helpers =========================== */
function badge(status, overdue) {
  const cls = {
    'Pending Confirm': 'b-pending', 'Open': 'b-open', 'Closed': 'b-closed', 'Rejected': 'b-rejected',
    'Confirmed': 'b-done', 'Outstanding': 'b-pending', 'Partly Recovered': 'b-open', 'Recovered': 'b-done',
    'Active': 'b-open', 'Inactive': 'b-closed'
  }[status] || 'b-closed';
  return `<span class="badge ${cls}">${esc(status)}</span>` + (overdue ? ' <span class="badge b-rejected">Overdue</span>' : '');
}
function kpi(label, value, sub, opts = {}) {
  return `<div class="kpi fade-in ${opts.go ? 'clickable' : ''} ${opts.hl ? 'hl' : ''}" ${opts.go ? `data-go="${opts.go}"` : ''}>
    <div class="kpi-l">${esc(label)}</div><div class="kpi-v">${value}</div>${sub ? `<div class="kpi-s">${esc(sub)}</div>` : ''}</div>`;
}
const skel = (n = 5) => '<div class="skeleton"></div>'.repeat(n);
const emptyBox = msg => `<div class="empty"><svg class="empty-ic" viewBox="0 0 48 48" aria-hidden="true"><rect x="8" y="12" width="32" height="26" rx="5"/><path d="M8 26h9l3 4h8l3-4h9"/><path d="M18 6l2 4M30 6l-2 4M24 4v5"/></svg><div>${esc(msg)}</div></div>`;

/* person avatar: initials on a navy/blue tint picked from the name (single accent family) */
const AV_TINTS = ['#0b1f3a', '#1d4ed8', '#1e3a8a', '#13294d', '#2563eb', '#1e40af'];
function avatar(name, size = '') {
  const n = String(name || '?').trim();
  const ini = n.split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase() || '?';
  let h = 0; for (const c of n) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return `<span class="av ${size ? 'av-' + size : ''}" style="background:${AV_TINTS[h % AV_TINTS.length]}">${esc(ini)}</span>`;
}
const who = (name, sub) => `<span class="who-cell">${avatar(name, 'sm')}<span>${esc(name)}${sub ? ` <span class="muted sm">${esc(sub)}</span>` : ''}</span></span>`;
const vTitle = v => (v.Purpose && v.Purpose !== 'General') ? v.Purpose : (v.Remarks ? String(v.Remarks).slice(0, 48) : 'Cash from Owner');
const pid = name => (S.personIds || {})[name] || '';
const firstName = n => String(n || '').trim().split(/\s+/)[0] || '';

function helloCard(sub, actions) {
  const h = new Date().getHours(), g = h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
  return `<div class="hello fade-in">
    <div class="hello-l">${avatar(S.me.name, 'lg')}<div><div class="hello-t">${g}, ${esc(firstName(S.me.name))}</div><div class="hello-s">${sub}</div></div></div>
    ${actions ? `<div class="hello-a">${actions}</div>` : ''}</div>`;
}

/* numbers in KPI cards count up once per session per page */
function animateNums(root, key) {
  S.anim = S.anim || {};
  if (S.anim[key] || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  S.anim[key] = true;
  $$('.kpi-v, .stat b', root).forEach(el => {
    const txt = el.textContent.trim(), money = txt[0] === '₹', to = Number(txt.replace(/[^\d.-]/g, ''));
    if (!isFinite(to) || to === 0) return;
    const t0 = performance.now(), dur = 900;
    const tick = t => {
      const k = Math.min(1, (t - t0) / dur), v = Math.round(to * (1 - Math.pow(1 - k, 3)));
      el.textContent = money ? inr(v) : String(v);
      if (k < 1) requestAnimationFrame(tick); else el.textContent = txt;
    };
    requestAnimationFrame(tick);
  });
}

/* ---- 30-day trend: two lines (Given / Spent), crosshair + tooltip ---- */
const TREND = { W: 760, H: 230, l: 54, r: 14, t: 14, b: 30, given: '#0b1f3a', spent: '#7aa7ff' };
function niceMax(v) {
  const p = Math.pow(10, Math.floor(Math.log10(v || 1)));
  for (const m of [1, 2, 2.5, 5, 10]) if (m * p >= v) return m * p;
  return 10 * p;
}
const shortInr = v => v >= 1e5 ? '₹' + +(v / 1e5).toFixed(1) + 'L' : v >= 1e3 ? '₹' + +(v / 1e3).toFixed(1) + 'k' : '₹' + v;
const dLabel = d => new Date(d + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

function trendChart(t) {
  if (!t || !t.length) return '';
  const C = TREND, max = niceMax(Math.max(1, ...t.map(d => Math.max(d.given, d.spent))));
  const x = i => C.l + i * (C.W - C.l - C.r) / (t.length - 1);
  const y = v => C.t + (C.H - C.t - C.b) * (1 - v / max);
  const line = k => t.map((d, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(d[k]).toFixed(1)).join(' ');
  const tg = t.reduce((s, d) => s + d.given, 0), ts = t.reduce((s, d) => s + d.spent, 0);
  const grid = [0, .5, 1].map(f => `<line x1="${C.l}" x2="${C.W - C.r}" y1="${y(max * f)}" y2="${y(max * f)}" class="tg"/>
    <text x="${C.l - 8}" y="${y(max * f) + 4}" text-anchor="end" class="tl">${shortInr(max * f)}</text>`).join('');
  const xl = t.map((d, i) => ((i % 7 === 0 && i < t.length - 4) || i === t.length - 1) ? `<text x="${x(i)}" y="${C.H - 8}" text-anchor="${i === 0 ? 'start' : i === t.length - 1 ? 'end' : 'middle'}" class="tl">${dLabel(d.d)}</text>` : '').join('');
  return `<div class="card trend fade-in"><div class="card-h">Cash given vs spent <span class="muted">last 30 days</span><span class="spacer"></span>
      <span class="lgd"><i style="background:${C.given}"></i>Given <b>${inr(tg)}</b></span>
      <span class="lgd"><i style="background:${C.spent}"></i>Spent <b>${inr(ts)}</b></span></div>
    <div class="card-b"><div class="trend-wrap">
      <svg class="trend-svg" viewBox="0 0 ${C.W} ${C.H}" role="img" aria-label="Cash given and spent per day, last 30 days">
        ${grid}${xl}
        <path d="${line('given')} L${x(t.length - 1)} ${y(0)} L${x(0)} ${y(0)} Z" class="ta"/>
        <path d="${line('given')}" class="tline" stroke="${C.given}"/>
        <path d="${line('spent')}" class="tline" stroke="${C.spent}"/>
        <g class="tx-hover" style="display:none"><line class="tcross" y1="${C.t}" y2="${C.H - C.b}"/>
          <circle r="5" class="tdot" fill="${C.given}"/><circle r="5" class="tdot" fill="${C.spent}"/></g>
        <rect class="thit" x="${C.l}" y="0" width="${C.W - C.l - C.r}" height="${C.H}"/>
      </svg><div class="ttip" style="display:none"></div></div></div></div>`;
}

function bindTrend(root, t) {
  const svg = $('.trend-svg', root); if (!svg) return;
  const C = TREND, max = niceMax(Math.max(1, ...t.map(d => Math.max(d.given, d.spent))));
  const x = i => C.l + i * (C.W - C.l - C.r) / (t.length - 1);
  const y = v => C.t + (C.H - C.t - C.b) * (1 - v / max);
  const g = $('.tx-hover', svg), dots = $$('.tdot', svg), cross = $('.tcross', svg), tip = $('.ttip', root);
  const move = e => {
    const r = svg.getBoundingClientRect(), vx = (e.clientX - r.left) * C.W / r.width;
    const i = Math.max(0, Math.min(t.length - 1, Math.round((vx - C.l) / ((C.W - C.l - C.r) / (t.length - 1)))));
    const d = t[i], px = x(i);
    g.style.display = ''; cross.setAttribute('x1', px); cross.setAttribute('x2', px);
    dots[0].setAttribute('cx', px); dots[0].setAttribute('cy', y(d.given));
    dots[1].setAttribute('cx', px); dots[1].setAttribute('cy', y(d.spent));
    tip.innerHTML = `<b>${dLabel(d.d)}</b><div><i style="background:${C.given}"></i>Given <span>${inr(d.given)}</span></div><div><i style="background:${C.spent}"></i>Spent <span>${inr(d.spent)}</span></div>`;
    tip.style.display = '';
    const left = px * r.width / C.W;
    tip.style.left = Math.min(Math.max(left, 70), r.width - 70) + 'px';
  };
  const hit = $('.thit', svg);
  hit.addEventListener('pointermove', move);
  hit.addEventListener('pointerdown', move);
  hit.addEventListener('pointerleave', () => { g.style.display = 'none'; tip.style.display = 'none'; });
}

const errBox = () => `<div class="empty">Could not load data. <button class="btn btn-ghost btn-sm" data-retry>Retry</button></div>`;
function bindRetry(el) { const b = $('[data-retry]', el); if (b) b.onclick = refreshView; }
function opts(list, sel, placeholder) {
  return (placeholder !== undefined ? `<option value="">${esc(placeholder)}</option>` : '') +
    list.map(v => `<option value="${esc(v)}" ${v === sel ? 'selected' : ''}>${esc(v)}</option>`).join('');
}
function pager(r) {
  const pages = Math.max(1, Math.ceil(r.total / r.pageSize));
  if (r.total <= r.pageSize) return `<div class="pager muted sm">${r.total} record${r.total === 1 ? '' : 's'}</div>`;
  return `<div class="pager"><button class="btn btn-ghost btn-sm" data-page="${r.page - 1}" ${r.page <= 1 ? 'disabled' : ''}>Prev</button>
    <span class="muted sm">Page ${r.page} of ${pages} · ${r.total} records</span>
    <button class="btn btn-ghost btn-sm" data-page="${r.page + 1}" ${r.page >= pages ? 'disabled' : ''}>Next</button></div>`;
}
function bindPager(el, fn) { $$('[data-page]', el).forEach(b => b.onclick = () => fn(Number(b.dataset.page))); }
function billLink(url) { return url ? `<a href="${esc(url)}" target="_blank" rel="noopener">View</a>` : '<span class="badge b-rejected">No bill</span>'; }

function formData(form) {
  const o = {};
  $$('[name]', form).forEach(el => {
    if (el.type === 'file') return;
    o[el.name] = el.type === 'checkbox' ? el.checked : String(el.value).trim();
  });
  return o;
}
function trackDraft(form, key, ref) {
  form.addEventListener('input', () => store.set('draft_' + key,
    Object.assign(formData(form), { ClientRef: typeof ref === 'function' ? ref() : ref })));
}
const getDraft = key => store.get('draft_' + key) || {};
const clearDraft = key => store.del('draft_' + key);

/* client-side validation (mirrors server) */
function vReq(v, label) { return String(v ?? '').trim() ? null : label + ' is required'; }
function vMoney(v) { const n = Number(v); if (v === '' || isNaN(n)) return 'Amount must be a number'; if (n <= 0) return 'Amount must be greater than 0'; return null; }
function vDate(v) { if (!/^\d{4}-\d{2}-\d{2}$/.test(v || '')) return 'Date is required'; if (v > today()) return 'Date cannot be in the future'; return null; }

function exportCSV(name, cols, rows) {
  const line = vals => vals.map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',');
  const csv = '\ufeff' + [line(cols.map(c => c[1]))].concat(rows.map(r => line(cols.map(c => r[c[0]])))).join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  a.download = name + '_' + today() + '.csv';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

/* =========================== Modal / dialogs =========================== */
function openModal(html, wide = false) {
  const box = $('#modalBox');
  box.className = 'modal-box modal' + (wide ? ' wide' : '');
  box.innerHTML = html;
  $('#modal').classList.remove('hidden');
  document.body.style.overflow = 'hidden';
  return box;
}
function closeModal() {
  $('#modal').classList.add('hidden');
  $('#modalBox').innerHTML = '';
  document.body.style.overflow = '';
}
function dialog(html) {
  $('#dialogBox').innerHTML = html;
  $('#dialog').classList.remove('hidden');
  return $('#dialogBox');
}
function closeDialog() { $('#dialog').classList.add('hidden'); $('#dialogBox').innerHTML = ''; }

function confirmBox(title, msg, okLabel = 'Confirm', danger = false) {
  return new Promise(resolve => {
    const box = dialog(`<div class="m-head"><div class="m-title">${esc(title)}</div></div>
      <p class="muted">${esc(msg)}</p>
      <div class="m-actions"><button class="btn btn-ghost" data-no>Cancel</button>
      <button class="btn ${danger ? 'btn-danger' : 'btn-primary btn-auto'}" data-yes>${esc(okLabel)}</button></div>`);
    $('[data-no]', box).onclick = () => { closeDialog(); resolve(false); };
    $('[data-yes]', box).onclick = () => { closeDialog(); resolve(true); };
  });
}
function askText(title, label, required = true, okLabel = 'Submit') {
  return new Promise(resolve => {
    const box = dialog(`<div class="m-head"><div class="m-title">${esc(title)}</div></div>
      <div class="form"><label class="full">${esc(label)}<textarea class="input" rows="3" maxlength="300" data-txt></textarea></label></div>
      <div class="m-actions"><button class="btn btn-ghost" data-no>Cancel</button>
      <button class="btn btn-primary btn-auto" data-yes>${esc(okLabel)}</button></div>`);
    const ta = $('[data-txt]', box); ta.focus();
    $('[data-no]', box).onclick = () => { closeDialog(); resolve(null); };
    $('[data-yes]', box).onclick = () => {
      const v = ta.value.trim();
      if (required && !v) return toast(label + ' is required', false);
      closeDialog(); resolve(v);
    };
  });
}

/* Partial confirm: Owner kam amount approve kare (voucher ke liye "kisne diya" bhi) */
function askPartial(title, full, needGivenBy) {
  return new Promise(resolve => {
    const list = ownerList();
    const box = dialog(`<div class="m-head"><div class="m-title">Partial confirm · ${esc(title)}</div></div>
      <div class="form">
        <label class="full">Requested<input class="input" value="${inr(full)}" disabled></label>
        <label class="full">Approve amount (₹)<input class="input" type="number" inputmode="decimal" min="1" max="${num(full) - 0.01}" step="0.01" data-amt></label>
        ${needGivenBy ? `<label class="full">Given by<select class="input" data-gb><option value="">Select owner</option>${list.map(n => `<option value="${esc(n)}">${esc(n)}</option>`).join('')}</select></label>` : ''}
        <label class="full">Reason / note<textarea class="input" rows="2" maxlength="300" data-note></textarea></label>
      </div>
      <div class="m-actions"><button class="btn btn-ghost" data-no>Cancel</button>
      <button class="btn btn-ok btn-auto" data-yes>Approve partly</button></div>`);
    $('[data-amt]', box).focus();
    $('[data-no]', box).onclick = () => { closeDialog(); resolve(null); };
    $('[data-yes]', box).onclick = () => {
      const amount = Number($('[data-amt]', box).value), note = $('[data-note]', box).value.trim();
      const givenBy = needGivenBy ? $('[data-gb]', box).value : '';
      if (!(amount > 0) || amount >= num(full)) return toast('Amount 0 se zyada aur ' + inr(full) + ' se kam hona chahiye', false);
      if (needGivenBy && !givenBy) return toast('Select who gave the cash', false);
      if (!note) return toast('Reason is required', false);
      closeDialog(); resolve({ amount, note, givenBy });
    };
  });
}

async function partialConfirm(type, id, full, btn) {
  const p = await askPartial(type === 'V' ? 'Cash given' : 'Cash returned', full, type === 'V');
  if (!p) return null;
  const params = { id, decision: 'confirm', amount: p.amount, partialNote: p.note };
  if (type === 'V') params.givenBy = p.givenBy;
  const x = await act(btn, CONFIRM_ACTION[type], params, 'Partly confirmed');
  if (x) { refreshView(); refreshBadge(); }
  return x;
}

/* "Given by" ke naam: server (Cash GAS → Cfg_Lists CASH_OWNERS) · na mile to Suite login wali list */
function ownerList() { return (S.owners && S.owners.length) ? S.owners : (CONFIG.OWNERS || []); }

/* Owner confirm: kis owner ne cash diya — returns name or null */
function askGivenBy() {
  return new Promise(resolve => {
    const list = ownerList();
    const box = dialog(`<div class="m-head"><div class="m-title">Cash kisne diya?</div></div>
      <div class="form"><label class="full">Given by<select class="input" data-gb>
        <option value="">Select owner</option>${list.map(n => `<option value="${esc(n)}">${esc(n)}</option>`).join('')}
      </select></label></div>
      <div class="m-actions"><button class="btn btn-ghost" data-no>Cancel</button>
      <button class="btn btn-ok btn-auto" data-yes>Confirm</button></div>`);
    $('[data-no]', box).onclick = () => { closeDialog(); resolve(null); };
    $('[data-yes]', box).onclick = () => {
      const v = $('[data-gb]', box).value;
      if (!v) return toast('Select who gave the cash', false);
      closeDialog(); resolve(v);
    };
  });
}

/* =========================== Auth / boot =========================== */
/* Login: Emp ID → (Employee: seedha andar) | (HR / Owner / Admin: PIN step) */
const LG_ARROW = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13 5l7 7-7 7M20 12H4"/></svg>';
const pinMode = () => !$('#pinStep').classList.contains('hidden');
function setLoginBtn() { $('#loginBtn').innerHTML = `<span>${pinMode() ? 'Sign in' : 'Continue'}</span>${LG_ARROW}`; }

async function doLogin() {
  const err = $('#loginErr');
  const id = $('#loginId').value.trim();
  if (!id) { err.textContent = 'Enter your Emp ID'; $('#loginId').focus(); return; }
  const withPin = pinMode(), pin = $('#pin').value.trim();
  if (withPin && !/^\d{4}$/.test(pin)) { err.textContent = 'Enter your 4 digit PIN'; return; }
  const btn = $('#loginBtn');
  if (btn.disabled) return;
  btn.disabled = true; btn.innerHTML = '<span class="spinner"></span>Checking…'; err.textContent = '';
  try {
    const r = await jsonp('login', withPin ? { id, pin } : { id });
    if (r && r.needPin) return showPinStep(r);                // approver: PIN chahiye
    if (!r || !r.ok) { err.textContent = (r && r.message) || 'Login failed'; shakeLogin(); return; }
    S.token = r.token; S.me = { name: r.name, role: r.role };
    store.set('session', { token: S.token, me: S.me });
    $('#pin').value = ''; $('#loginId').value = '';
    await startApp(r.startup);
  } catch (e) {
    err.textContent = 'Could not connect. Check internet and try again.';
  } finally { btn.disabled = false; setLoginBtn(); }
}

function showPinStep(r) {
  $('#idStep').classList.add('hidden'); $('#pinStep').classList.remove('hidden');
  $('#lgHello').textContent = 'Hi, ' + (r.name || 'there');
  $('#lgSub').textContent = r.newPin ? 'Pehli baar — apna 4-digit PIN set karo' : 'Enter your 4-digit PIN';
  $('#pinLbl').textContent = r.newPin ? 'New PIN' : 'PIN';
  $('#lgHint').textContent = r.newPin ? 'Ye PIN yaad rakhna — agli baar yahi lagega' : 'Signs in automatically after 4 digits';
  $('#pin').value = ''; setLoginBtn(); drawPin();
  setTimeout(() => $('#pin').focus(), 30);
}

function showIdStep() {
  $('#pinStep').classList.add('hidden'); $('#idStep').classList.remove('hidden');
  $('#pin').value = ''; $('#loginErr').textContent = '';
  $('#lgSub').textContent = 'Sign in with your Emp ID';
  $('#lgHint').textContent = 'HR / Owner / Admin ko agle step mein PIN dalna hoga';
  initLoginScreen(); setLoginBtn();
  setTimeout(() => $('#loginId').focus(), 30);
}

/* Self register: pehle Emp ID check (naam dikhao), phir request bhejo */
let REG = null;
function showReg(on) {
  $('#lgBox').classList.toggle('hidden', on); $('#regBox').classList.toggle('hidden', !on);
  REG = null;
  const btn = $('#regBtn');
  btn.classList.remove('hidden'); btn.disabled = false; btn.innerHTML = '<span>Check Emp ID</span>';
  $('#regErr').textContent = ''; $('#regInfo').className = 'reg-info hidden'; $('#regId').disabled = false;
  if (on) { $('#regId').value = $('#loginId').value.trim(); setTimeout(() => $('#regId').focus(), 30); }
  else showIdStep();
}

async function doRegister() {
  const err = $('#regErr'), info = $('#regInfo'), btn = $('#regBtn'), id = $('#regId').value.trim();
  if (!id) { err.textContent = 'Enter your Emp ID'; return; }
  if (btn.disabled) return;
  let next = REG ? 'Request bhejo' : 'Check Emp ID';
  btn.disabled = true; btn.innerHTML = '<span class="spinner"></span>' + (REG ? 'Sending…' : 'Checking…'); err.textContent = '';
  try {
    const r = await jsonp('register', REG ? { empId: REG.empId, confirm: '1' } : { empId: id });
    if (!r || !r.ok) { err.textContent = (r && r.message) || 'Could not register'; return; }
    if (!REG) {
      REG = { empId: r.empId, name: r.name };
      info.innerHTML = `<b>${esc(r.name)}</b><span>${esc(r.empId)}${r.dept ? ' · ' + esc(r.dept) + (r.jobRole ? ' · ' + esc(r.jobRole) : '') : ''}</span><small>Ye aap ho? Toh request bhejo.</small>`;
      info.className = 'reg-info'; $('#regId').disabled = true;
      next = 'Request bhejo';
    } else {
      info.innerHTML = '<b>Request bhej di ✓</b><small>Admin approve karega, uske baad apni Emp ID se login karna.</small>';
      info.className = 'reg-info done';
      next = null;
    }
  } catch (e) {
    err.textContent = 'Could not connect. Check internet and try again.';
  } finally {
    btn.disabled = false; btn.innerHTML = `<span>${next || ''}</span>`;
    btn.classList.toggle('hidden', !next);
  }
}

/* Suite ke andar token expire/revoke ho gaya ho to Suite token se naya Owner session (ek baar, 5 sec guard) */
async function reSso_() {
  let t = '';
  try { if (window.parent !== window) t = sessionStorage.getItem('suite_token') || ''; } catch (e) {}
  if (!t || S.ssoRetry) return false;
  S.ssoRetry = true; setTimeout(() => { S.ssoRetry = false; }, 5000);
  let r = null;
  try { r = await jsonp('suiteLogin', { suiteToken: t }); } catch (e) {}
  if (!r || !r.ok) return false;
  S.token = r.token; S.me = { name: r.name, role: r.role };
  store.set('session', { token: S.token, me: S.me });
  return true;
}

/* Suite token → server check (ERP suiteMe) → Owner session; fail ho to normal PIN screen */
async function suiteSso_(tok) {
  let r = null;
  let why = '';
  try { r = await jsonp('suiteLogin', { suiteToken: tok }); } catch (e) { why = String(e && e.message || e); }
  if (!r || !r.ok) {
    console.warn('[Cash SSO] fail', why, r);
    showLogin();
    $('#loginErr').textContent = (r && r.message) || ('Suite se connect nahi hua (' + (why || 'no response') + ')');
    return;
  }
  S.token = r.token; S.me = { name: r.name, role: r.role };
  store.set('session', { token: S.token, me: S.me });
  await startApp(r.startup);
}

/* My Space handoff → is employee ka apna Cash Ledger session; fail ho to normal login screen */
async function empSso_(tok) {
  let r = null, why = '';
  try { r = await jsonp('empSso', { empToken: tok }); } catch (e) { why = String(e && e.message || e); }
  if (!r || !r.ok) {
    showLogin();
    $('#loginErr').textContent = (r && r.message) || ('My Space se connect nahi hua (' + (why || 'no response') + ')');
    return;
  }
  S.token = r.token; S.me = { name: r.name, role: r.role };
  store.set('session', { token: S.token, me: S.me });
  await startApp(r.startup);
}

function shakeLogin() {
  const box = $('#lgBox');
  box.classList.remove('shake'); void box.offsetWidth; box.classList.add('shake');
  if (pinMode()) { $('#pin').value = ''; $('#pin').focus(); drawPin(); }
  else $('#loginId').select();
}

/* OTP-style PIN boxes mirror the hidden input */
function drawPin() {
  const i = $('#pin'), v = i.value, reveal = i.dataset.reveal === '1', focused = document.activeElement === i;
  $$('#pinBoxes i').forEach((b, k) => {
    b.textContent = k < v.length && reveal ? v[k] : '';
    b.classList.toggle('f', k < v.length);
    b.classList.toggle('on', focused && k === Math.min(v.length, 3));
  });
}

/* login screen niceties: greeting by time of day + hero numbers counting up */
function initLoginScreen() {
  const h = new Date().getHours();
  $('#lgHello').textContent = h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
  drawPin();
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  $$('[data-count]').forEach(el => {
    const to = Number(el.dataset.count), t0 = performance.now(), dur = 1400;
    const tick = t => {
      const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      el.textContent = inr(Math.round(to * e));
      if (k < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}

async function startApp(pre) {
  let r = pre;
  if (!r) {
    r = await call('bootstrap', {}, true);
    if (!r || !r.ok) {
      if (r === null && S.token) $('#loginErr').textContent = 'Could not connect. Check internet and try again.';
      else if (r && r.message) $('#loginErr').textContent = r.message;
      showLogin(); return;
    }
  }
  store.set('boot', r);
  applyStartup(r);
  enterApp();
}

/* config + first screen data arrive together; seed the page cache with them */
function applyStartup(r) {
  S.me = r.me; S.cfg = r.config; S.settings = r.settings; S.persons = r.persons; S.employees = r.employees;
  S.owners = r.owners || [];                                                  // Suite Config → Lists → CASH_OWNERS (server se)
  S.personIds = r.personIds || {};
  S.mods = r.modules || {};                                // which modules this user can open
  setRoles(r.roles);
  if (r.dash && r.dash.flow) { memoSet('dashboard', { from: r.dash.from, to: r.dash.to }, r.dash); setBadge(r.dash.live.pending); }
  if (r.mine) memoSet('listVouchers', { page: 1, status: '', mine: '1' }, r.mine);
}

/* server ki Role List → yahi arrays (in-place, kyunki NAV inhi ko refer karta hai) */
function setRoles(x) {
  if (!x) return;
  const fill = (a, b) => { if (Array.isArray(b) && b.length) a.splice(0, a.length, ...b); };
  fill(ROLES, x.all); fill(CASH_ROLES, x.cash); fill(EMP_ROLES, x.emp); fill(PIN_ROLES, x.pin);
}

function enterApp() {
  $('#loginView').classList.add('hidden');
  $('#appView').classList.remove('hidden');
  $('#who').innerHTML = `${avatar(S.me.name)}<span>${esc(S.me.name)}<small>${esc(S.me.role)}</small></span>`;
  buildNav();
  if (S.badge !== undefined) setBadge(S.badge);
  let want = '';
  try { want = sessionStorage.getItem('cash_go') || ''; sessionStorage.removeItem('cash_go'); } catch (e) {}   // My Space → "Advance maango" → seedha My Advance
  go(want || (isMgr() ? 'dashboard' : ''));                       // baaki: nav ka pehla tab (Technician → Tickets, Employee → My Cash)
  // warm the next screen in the background so it opens instantly
  if (isMgr()) call('approvals', {}, true).then(r => { if (r && r.ok) { memoSet('approvals', {}, r); setBadge(r.count); } });
}

function showLogin() {
  $('#appView').classList.add('hidden');
  $('#loginView').classList.remove('hidden');
  $('#regBox').classList.add('hidden'); $('#lgBox').classList.remove('hidden');
  showIdStep();
}

function cashLogout() {
  if (S.token) jsonp('logout').catch(() => {});        // server stops accepting this token
  S.token = null; S.me = null; S.f = {}; S.badge = undefined;
  MEMO.clear();
  store.del('session'); store.del('boot');
  closeModal(); closeDialog();
  showLogin();
}

/* =========================== Navigation =========================== */
const NAV = [
  { id: 'dashboard', label: 'Dashboard', roles: ['Owner', 'Admin'], render: (el, p) => viewDashboard(el, p) },
  { id: 'approvals', label: 'Approvals', roles: ['Owner', 'Admin'], render: (el, p) => viewApprovals(el, p) },
  { id: 'mycash', label: 'My Cash', roles: CASH_ROLES, render: (el, p) => viewMyCash(el, p) },
  { id: 'vouchers', label: 'All Cash Entries', roles: ['Owner', 'Admin'], render: (el, p) => viewVouchers(el, p) },
  { id: 'expenses', label: 'Expenses', roles: ['Owner', 'Admin'], render: (el, p) => viewExpenses(el, p) },
  { id: 'ledger', label: 'Ledger', roles: ROLES, render: (el, p) => viewLedger(el, p) },
  { id: 'settings', label: 'Settings', roles: ['Admin'], render: (el, p) => viewSettings(el, p) }
];

const ICONS = {
  dashboard: '<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>',
  approvals: '<circle cx="12" cy="12" r="9"/><path d="M8 12l3 3 5-6"/>',
  mycash: '<path d="M3 7a2 2 0 0 1 2-2h13v4"/><rect x="3" y="7" width="18" height="13" rx="2"/><path d="M16 13.5h2"/>',
  vouchers: '<path d="M8 6h13M8 12h13M8 18h13"/><circle cx="3.5" cy="6" r="1"/><circle cx="3.5" cy="12" r="1"/><circle cx="3.5" cy="18" r="1"/>',
  expenses: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>',
  ledger: '<path d="M4 4h11a3 3 0 0 1 3 3v13H7a3 3 0 0 1-3-3z"/><path d="M4 17a3 3 0 0 1 3-3h11"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3h0a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8v0a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>'
};

const SHORT = { dashboard: 'Home', approvals: 'Approve', mycash: 'My Cash', vouchers: 'Entries', expenses: 'Expenses',
  ledger: 'Ledger', settings: 'Settings' };   // modules apne labels khud jodte hain
const TOP = { dashboard: 'Overview', approvals: 'Approvals', mycash: 'My Cash', vouchers: 'Entries', expenses: 'Expenses',
  ledger: 'Ledger', settings: 'Settings' };   // short labels for the top nav
const icon = id => `<svg viewBox="0 0 24 24">${ICONS[id] || ''}</svg>`;

function buildNav() {
  const items = NAV.filter(n => n.roles.includes(role()) && (!n.show || n.show()));
  $('#nav').innerHTML = items
    .map(n => `<a class="nav-item" data-id="${n.id}"><span class="ni">${icon(n.id)}${TOP[n.id] || n.label}</span>${n.id === 'approvals' ? '<span class="count hidden appr-count"></span>' : ''}</a>`).join('');
  $$('.nav-item').forEach(a => a.onclick = () => go(a.dataset.id));
  // phones: bottom tab bar (max 5 slots; the rest go under "More")
  const main = items.length > 5 ? items.slice(0, 4) : items, more = items.length > 5 ? items.slice(4) : [];
  $('#bnav').style.gridTemplateColumns = `repeat(${main.length + (more.length ? 1 : 0)}, 1fr)`;
  $('#bnav').innerHTML = main.map(n => `<a class="bn-item" data-id="${n.id}">${icon(n.id)}<span>${SHORT[n.id]}</span>${n.id === 'approvals' ? '<i class="count hidden appr-count"></i>' : ''}</a>`).join('') +
    (more.length ? `<a class="bn-item" data-more><svg viewBox="0 0 24 24"><circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/></svg><span>More</span></a>` : '');
  $$('#bnav [data-id]').forEach(a => a.onclick = () => go(a.dataset.id));
  const m = $('#bnav [data-more]');
  if (m) m.onclick = () => {
    const box = openModal(`<div class="m-head"><div><div class="m-title">More</div></div><button class="x" data-close>&times;</button></div>
      <div class="pick-list">${more.map(n => `<button class="pick" data-id="${n.id}"><span class="ni-row">${icon(n.id)}<b>${n.label}</b></span><span class="right">→</span></button>`).join('')}</div>`);
    $$('[data-id]', box).forEach(b => b.onclick = () => { closeModal(); go(b.dataset.id); });
  };
  $('#todayTxt').textContent = new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
}

function go(id, params = {}) {
  const allowed = NAV.filter(n => n.roles.includes(role()) && (!n.show || n.show()));
  const item = allowed.find(n => n.id === id) || allowed[0];
  S.view = item.id; S.params = params;
  $$('.nav-item, .bn-item[data-id]').forEach(a => a.classList.toggle('active', a.dataset.id === item.id));
  $('#fab').classList.toggle('hidden', item.id !== 'mycash');
  const mb = $('#bnav [data-more]'); if (mb) mb.classList.toggle('active', !$('#bnav .bn-item.active[data-id]'));
  $('#pageTitle').textContent = item.label;
  $('.content').classList.toggle('is-dash', item.id === 'dashboard' || item.id === 'scrap');   // these pages have their own big header
  const page = $('#page'), host = document.createElement('div');
  page.replaceChildren(host);
  page.classList.remove('fade-in'); void page.offsetWidth; page.classList.add('fade-in');
  window.scrollTo(0, 0);
  item.render(host, params);
}
function refreshView() { if (S.view) go(S.view, S.params); }
/* Suite / My Space: "Advance maango →" jab Cash pehle se khula ho → seedha us page pe */
window.addEventListener('message', e => {
  if (e.origin !== location.origin || !e.data || e.data.source !== 'litpax-suite' || e.data.type !== 'go-page') return;
  try { sessionStorage.removeItem('cash_go'); } catch (x) {}
  if (S.me && e.data.page) go(String(e.data.page));
});

function setBadge(n) {
  S.badge = n;
  $$('.appr-count').forEach(el => { el.textContent = n; el.classList.toggle('hidden', !n); });
}
async function refreshBadge() {
  if (!isMgr()) return;
  const r = await call('approvals', {}, true);
  if (r && r.ok) setBadge(r.count);
}
