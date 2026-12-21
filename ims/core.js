// ============================================================
// LITPAX IMS — app.js v4.9
// API URL: change here if redeployed
// ============================================================

const API = (window.SUITE || {}).IMS_URL;   // repo root config.js

function setEl(id, val) { const el = document.getElementById(id); if (el) el.textContent = val; }

const DEPTS = ['Volt Wing','Ampere Wing','Volt x Ampere Wing','Mega Grid','Cathodic Wing','Future Cell','Phoenix Wing','Other'];

// ── ROLES & PINS ──
// PINs ab yahan NAHI hain — backend verify karta hai (source me kuch nahi dikhta)
const ROLES = {
admin:   { name: 'Admin',   homePage: 'stock', pages: ['inward','outward','dispatch','wip','items','opening','bom','indent','stock','reorder','closing','adc','ledger','diary','pcount','settings'] },
  store:      { name: 'Store',    homePage: 'inward',    pages: ['inward','outward','diary','pcount','items','opening','bom','indent','stock','reorder'] },
  production: { name: 'Production', homePage: 'dispatch',  pages: ['dispatch','received','wip','stock','items','bom'] },
  purchase:  { name: 'Purchase',  redirect: '../soms/index.html' },

};

// ── LITPAX SUITE (common login) ──
// Suite ke andar khula ho to suite_token hota hai → Inward approval ke through jaata hai
function suiteTok() { try { return sessionStorage.getItem('suite_token') || ''; } catch (e) { return ''; } }
function byName(def) {
  const st = stfMe(); if (st) return st.name;   // naam + PIN wala person
  try { const u = JSON.parse(sessionStorage.getItem('erp_user') || 'null'); if (u && u.name) return u.name; } catch (e) {}
  return sessionStorage.getItem('lpx_name') || def || '';
}

let _currentRole = null;
let _selectedRole = null;

function selectRole(role) {
  _selectedRole = role;
  document.querySelectorAll('.role-btn').forEach(b => b.classList.remove('active'));
  document.getElementById('role-' + role).classList.add('active');
  document.getElementById('login-pin').focus();
  document.getElementById('login-err').style.display = 'none';
}

// ── PIN SECURITY ──
let _pinAttempts = 0;
let _pinLocked   = false;
let _lockTimer   = null;

async function doLogin() {
  const pin = document.getElementById('login-pin').value;
  const err = document.getElementById('login-err');

  if (!_selectedRole) {
    err.textContent = '❌ Select a role first';
    err.style.display = 'block';
    return;
  }

  if (_pinLocked) {
    err.style.display = 'block';
    err.textContent = '🔒 Account locked — please wait';
    return;
  }

  // Redirect roles (Purchase/Transport) — SOMS ka apna login, yahan verify nahi
  if (ROLES[_selectedRole].redirect) {
    window.location.href = ROLES[_selectedRole].redirect;
    return;
  }

  const btn = document.querySelector('.login-btn');
  if (btn) { btn.disabled = true; btn.style.opacity = '0.6'; }

  let res;
  try {
    res = await api('login', { role: _selectedRole, pin });   // ← backend verify
  } catch (e) {
    if (btn) { btn.disabled = false; btn.style.opacity = '1'; }
    err.style.display = 'block';
    err.textContent = '⚠ Server busy — please try again';
    return;
  }
  if (btn) { btn.disabled = false; btn.style.opacity = '1'; }

  if (res && !res.ok && res.error) {                 // server ne PIN login band kiya ho ("Please sign in from Litpax Suite")
    err.style.display = 'block';
    err.textContent = '⚠ ' + res.error;
    return;
  }
  if (!res || !res.ok) {
    _pinAttempts++;
    document.getElementById('login-pin').value = '';

    if (_pinAttempts >= 3) {
      _pinLocked = true;
      let secs = 30;
      err.style.display = 'block';
      const tick = () => {
        err.textContent = `🔒 3 wrong attempts — try again in ${secs}s`;
        if (secs <= 0) {
          _pinLocked   = false;
          _pinAttempts = 0;
          err.textContent = '❌ Wrong PIN — please try again';
          clearInterval(_lockTimer);
        }
        secs--;
      };
      tick();
      _lockTimer = setInterval(tick, 1000);
    } else {
      err.style.display = 'block';
      err.textContent = `❌ Wrong PIN — ${3 - _pinAttempts} attempts left`;
    }
    return;
  }

  // Correct PIN ✓
  _pinAttempts = 0;
  _pinLocked   = false;
  clearInterval(_lockTimer);
  _currentRole = res.role;
  sessionStorage.setItem('lpx_role', _currentRole);
  if (res && res.token) sessionStorage.setItem('ims_token', res.token);
  sessionStorage.setItem('lpx_name', res.name || (ROLES[_currentRole]||{}).name || '');
  showApp();
}

function showApp() {
  document.getElementById('login-screen').style.display = 'none';
  document.getElementById('app-shell').style.display = 'flex';
  applyRoleUI();
  const role = ROLES[_currentRole];
  const pages = role ? imsPages(role) : [];
  showPage(role ? (pages.includes(role.homePage) ? role.homePage : (pages[0] || role.homePage)) : 'dashboard');
  staffBoot();   // team ke log hain to "Who is working?"
}

/** Org Setup ke module ticks (Suite login par sessionStorage 'suite_mods'). null = set nahi → purana menu */
function suiteOrgMods(app) { try { const m = JSON.parse(sessionStorage.getItem('suite_mods') || 'null'); return m && Array.isArray(m[app]) ? m[app] : null; } catch (e) { return null; } }
function imsPages(role) {
  const org = _currentRole !== 'admin' ? suiteOrgMods('IMS') : null;
  return org ? org.filter(p => p !== 'settings') : role.pages;
}

function applyRoleUI() {
  const role = ROLES[_currentRole];
  if (!role) return;
  const pages = imsPages(role);
  document.querySelectorAll('.ni[data-page]').forEach(ni => {
    const page = ni.getAttribute('data-page');
    ni.style.display = pages.includes(page) ? 'flex' : 'none';
  });
  document.querySelectorAll('.ng').forEach(ng => {
    const items = ng.querySelectorAll('.ni[data-page]');
    const hasVisible = Array.from(items).some(i => i.style.display !== 'none');
    const label = ng.querySelector('.ng-label');
    if (label) label.style.display = hasVisible ? '' : 'none';
  });
  const greetEl = document.getElementById('dash-greeting');
  if (greetEl) {
    const now = new Date();
    const hr = now.getHours();
    const g = hr < 12 ? 'Good morning' : hr < 17 ? 'Good afternoon' : 'Good evening';
    greetEl.textContent = `${g}, ${role.name} 👋`;
  }
  const lb = document.getElementById('logout-btn');
  if (lb) lb.style.display = 'block';
  const rl = document.getElementById('logout-role-label');
  if (rl) rl.textContent = role.name;
  // Sidebar today activity — admin only
  const sbTxnNg = document.getElementById('sb-txn-ng');
  if (sbTxnNg) sbTxnNg.style.display = _currentRole === 'admin' ? 'block' : 'none';
}

function logout() {
  sessionStorage.removeItem('ims_staff');
  sessionStorage.removeItem('lpx_role');
  sessionStorage.removeItem('lpx_name');
  _currentRole = null; _selectedRole = null;
  document.getElementById('login-screen').style.display = 'flex';
  document.getElementById('app-shell').style.display = 'none';
  const lb2 = document.getElementById('logout-btn');
  if (lb2) lb2.style.display = 'none';
  document.getElementById('login-pin').value = '';
  document.querySelectorAll('.role-btn').forEach(b => b.classList.remove('active'));
}

// ── STATE ──
let _items   = [];
let _stocks  = [];
let _boms    = [];
let _bomRows = [];
let _editItemName = null;
let _editBomName  = null;
let _clRows  = [];
let _clDate  = '';

// ── UTILS ──
function htmlEnc(s) { return String(s).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/'/g,'&#39;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }

// ── ITEM PHOTO HELPERS ──
function imgUrl(id, w) { return id ? `https://drive.google.com/thumbnail?id=${id}&sz=w${w || 400}` : ''; }

function compressImage(file, maxW = 800, q = 0.7) {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const s = Math.min(1, maxW / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      res(c.toDataURL('image/jpeg', q).split(',')[1]);
    };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('Could not read the photo (format not supported)')); };
    img.src = url;
  });
}

function previewItemImg(input) {
  const prev = document.getElementById('f-img-prev');
  const f = input.files && input.files[0];
  if (!f) return;
  prev.src = URL.createObjectURL(f);
  prev.style.display = 'block';
}

function setItemImgFields(item) {
  document.getElementById('f-desc').value = item ? (item.desc || '') : '';
  document.getElementById('f-img').value = '';
  const prev = document.getElementById('f-img-prev');
  if (item && item.imgId) { prev.src = imgUrl(item.imgId, 200); prev.style.display = 'block'; }
  else { prev.removeAttribute('src'); prev.style.display = 'none'; }
}

function renderItemPic(boxId, s) {
  const el = document.getElementById(boxId);
  if (!el) return;
  if (!s || (!s.imgId && !s.desc)) { el.innerHTML = ''; return; }
  el.innerHTML = `<div class="item-pic-box">
    ${s.imgId ? `<img src="${imgUrl(s.imgId, 160)}" data-n="${htmlEnc(s.name)}" onclick="viewItem(this.dataset.n)" alt="">` : ''}
    <div class="d">${s.desc ? htmlEnc(s.desc) : ''}</div>
  </div>`;
}

function viewItem(name) {
  const s = _stocks.find(x => x.name === name) || _items.find(x => x.name === name);
  if (!s) return;
  document.getElementById('iv-name').textContent = s.name;
  document.getElementById('iv-meta').innerHTML =
    `${catBadge(s.cat)} <span style="color:var(--muted);">Stock: <b style="color:var(--navy);font-family:var(--mono);">${s.currentStock ?? '—'} ${s.unit || ''}</b></span>`;
  document.getElementById('iv-desc').textContent = s.desc || 'No description added';
  const img = document.getElementById('iv-img'), no = document.getElementById('iv-noimg');
  if (s.imgId) { img.src = imgUrl(s.imgId, 1000); img.style.display = 'block'; no.style.display = 'none'; }
  else { img.removeAttribute('src'); img.style.display = 'none'; no.style.display = 'flex'; }
  document.getElementById('item-view').classList.add('open');
}

function today() {
  const d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
function fmtD(d) {
  if (!d) return '—';
  try { return new Date(d + 'T00:00:00').toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }); }
  catch(e) { return d; }
}

function newReqId() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
const _reqIds = {};

// ── API (auto-retry: Apps Script ke random 404 ko chup-chaap handle karta hai) ──
const _pendingCalls = {};

const _writeActions = [
  'addInward','addOutward','addDispatch','addDirectDispatch','updateDispatch','deleteDispatch',
  'addItem','updateItem','deleteItem','renameItemEverywhere',
  'saveBomItems','addBomModel','deleteBomModel',
  'createPO','addPOItem','receivePOItem','cancelPO','cancelPOItem',
  'addRequest','addRequestBulk','closeRequest','cancelRequest',
  'setOpeningStock','saveSnapshot','migrateCategories','uploadItemImage','uploadInwardPhoto','suiteSubmitInward'
];

async function api(action, body) {
  const key = action + JSON.stringify(body || {});
  if (_pendingCalls[key]) return _pendingCalls[key]; // same request in-flight — usi ka wait

  const isWrite = _writeActions.includes(action);
  let _tk = '';
  try { _tk = sessionStorage.getItem('ims_token') || sessionStorage.getItem('suite_token') || ''; } catch (e) {}
  if (body && _tk && !body.token) body = { ...body, token: _tk };
  const _st = stfMe(); if (body && _st && !body.staffToken) body = { ...body, staffToken: _st.token };   // ImsStaff
  const maxAttempts = isWrite ? 1 : 3;   // write = koi retry nahi (duplicate se bachaav)
  if (isWrite && body && !body.reqId) body = { ...body, reqId: newReqId() };

  const promise = (async () => {
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 60000);
      try {
        let r;
        if (body) {
          r = await fetch(API, {
            method: 'POST',
            redirect: 'follow',
            headers: { 'Content-Type': 'text/plain' },
            body: JSON.stringify({ action, ...body }),
            signal: controller.signal,
          });
        } else {
          r = await fetch(`${API}?action=${action}&token=${encodeURIComponent(_tk)}`, { redirect: 'follow', signal: controller.signal });
        }
        const text = await r.text();
        if (!text.trim().startsWith('{') && !text.trim().startsWith('[')) {
          throw new Error('__retry__');            // 404 / HTML aaya — retry
        }
        const d = JSON.parse(text);
        if (d.needStaff) { staffNeed(d.error); throw new Error(d.error); }   // naam + PIN chahiye
        if (d.error) throw new Error(d.error);       // asli business error — turant fail
        setDot('ok', 'Connected');
        return d;
      } catch (e) {
        if (e.name === 'AbortError') {               // 60s me jawab nahi — dobara mat bhejo
          setDot('err', 'Slow');
          throw new Error('Server did not respond in 60s — please try again');
        }
        if (e.message !== '__retry__') throw e;      // real error → band
        if (attempt < 5) {
          await new Promise(res => setTimeout(res, attempt * 150)); // 0.15s, 0.3s, 0.45s, 0.6s — fast retry
        }
      } finally {
        clearTimeout(timeoutId);
      }
    }
    setDot('err', 'Offline');
    throw new Error('Server is busy for a moment — please try again');
  })();

  _pendingCalls[key] = promise;
  return promise.finally(() => { delete _pendingCalls[key]; });
}

// ── INIT ──
window.onload = async function() {
  const setVal = (id, val) => { const el = document.getElementById(id); if(el) el.value = val; };
  setVal('cl-date', today());
  setVal('in-date', today());
  setVal('out-date', today());
  setVal('dis-date', today());
  setVal('in-date-f', today());
  setVal('out-date-f', today());
  setDot('loading', 'Connecting...');

  // Session restore PEHLE — config fail ho tab bhi login bacha rahe
  const savedRole = sessionStorage.getItem('lpx_role');
  if (savedRole && ROLES[savedRole]) {
    _currentRole = savedRole;
    showApp();
  } else {
    document.getElementById('login-screen').style.display = 'flex';
    document.getElementById('app-shell').style.display = 'none';
  }

  try { await loadConfig(); } catch(e) {}
};

// ── CONNECTION ──
function setDot(state, label) {
  const d = document.getElementById('api-dot');
  const l = document.getElementById('api-lbl');
  if (d) d.className = 'dot ' + state;
  if (l) l.textContent = label;
}

// ── NAV ──
function showPage(id) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.ni').forEach(n => n.classList.remove('active'));
  const pg = document.getElementById('page-' + id);
  if (pg) pg.classList.add('active');
  document.querySelectorAll('.ni').forEach(n => {
    if (n.getAttribute('onclick') === `showPage('${id}')`) n.classList.add('active');
  });
  if (id === 'dashboard')    loadDash();
  if (id === 'inward')       loadInward();
  if (id === 'outward')      loadOutward();
  if (id === 'dispatch')     { const d = document.getElementById('dis-filter-date'); if(d && !d.value) d.value = today(); loadDispatch(); }
  if (id === 'items')        loadItems();
  if (id === 'bom')          loadBom();
  if (id === 'stock')        loadStock();
  if (id === 'reorder')      loadReorder();
  if (id === 'closing')      { document.getElementById('cl-date').value = today(); genClosing(); }
  if (id === 'opening')      loadOpeningStock();
  if (id === 'indent')       loadIndents();
  if (id === 'wip')          loadWip();
  if (id === 'adc')          initADC();
  if (id === 'ledger')       initLedger();
  if (id === 'received')     { const d = document.getElementById('recv-date'); if(d) d.value = today(); loadReceived(); }
  if (id === 'settings')     loadSettings();
  if (id === 'diary')        loadDiary();
  if (id === 'pcount')       loadPhysicalCountPage();
}

// ── BADGES ──
function catBadge(c) {
  const m = {
    'Cells':'b-cells','BMS':'b-bms','Charger':'b-charger',
    'Nickel/Busbar':'b-nickel','Box':'b-box','Wire':'b-wire',
    'Consumables':'b-con','Tools':'b-tools','Packaging':'b-pkg',
    'Raw Material':'b-rm'
  };
  return `<span class="badge ${m[c] || 'b-rm'}">${c || '—'}</span>`;
}
function stBadge(s) {
  if (s === 'Critical') return `<span class="badge b-cr">● Critical</span>`;
  if (s === 'Reorder')  return `<span class="badge b-ro">▲ Reorder</span>`;
  return `<span class="badge b-ok">✓ OK</span>`;
}
function depBadge(d) {
  return d ? `<span class="badge b-dep">${d}</span>` : '—';
}
