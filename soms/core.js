/* =========================================================
 * Litpax SMS — Application Logic
 * ========================================================= */

const State = {
  user: null,
  token: null,
  config: { lists:{}, settings:{} },
  vendors: [], vendorMaterials: [], items: [], orders: [], orderItems: [], receiving: [], followups: [], transport: [], transportFollowups: [],
  imsPOs: [], diary: [],
  view: 'dashboard'
};

/* ---------- JSONP ---------- */
const NO_ALL = ['getAll','login','getIMSPendingPOs','addNote','setNoteStatus','inwardApprovals','getStaff','staffLogin','saveStaff'];
function api(params){
  return new Promise((resolve, reject)=>{
    if(!CONFIG.API_URL || CONFIG.API_URL.indexOf('PASTE_') === 0){
      return reject(new Error('API_URL not set in config.js'));
    }
    const cb = 'jsonp_' + Date.now() + '_' + Math.floor(Math.random()*1e5);
    const script = document.createElement('script');
    const timer = setTimeout(()=>{ cleanup(); reject(new Error('Request timed out')); }, CONFIG.REQUEST_TIMEOUT || 30000);
    function cleanup(){ clearTimeout(timer); delete window[cb]; if(script.parentNode) script.parentNode.removeChild(script); }
    window[cb] = (res)=>{
      cleanup();
      if(res && res.needStaff){ staffNeed(res.error); return reject(new Error(res.error || 'Pick your name first')); }   // SomsStaff
      if(!(res && res.ok)) return reject(new Error((res && res.error) || 'Unknown error'));
      let data = res.data;
      if(data && data.__all){ applyAll(data.__all); State._freshAt = Date.now(); data = data.result; }
      resolve(data);
    };
    if(State.token && !params.token) params.token = State.token;
    if(params.action && !NO_ALL.includes(params.action)) params.withAll = '1';
    const qs = Object.keys(params).map(k=>encodeURIComponent(k)+'='+encodeURIComponent(params[k])).join('&');
    script.src = CONFIG.API_URL + '?' + qs + '&callback=' + cb;
    script.onerror = ()=>{ cleanup(); reject(new Error('Network error — check deployment access = Anyone')); };
    document.body.appendChild(script);
  });
}

/* ---------- Helpers ---------- */
const $ = (s,r=document)=>r.querySelector(s);
const $$ = (s,r=document)=>[...r.querySelectorAll(s)];
const esc = s => String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const todayStr = ()=>{ const d=new Date(); return d.toISOString().slice(0,10); };
const money = n => '₹' + (Number(n)||0).toLocaleString('en-IN');
function vendorName(id){ const v=State.vendors.find(x=>x.VendorID==id); return v?v.Name:id; }
function cfgList(name, fb){ const a=State.config.lists[name]; return (a && a.length)?a:(fb||[]); }
const PAGE_SIZE = 100;
function capNote(total, cols){
  return total>PAGE_SIZE
    ? `<tr><td colspan="${cols}" class="cap-note">Showing latest ${PAGE_SIZE} of ${total} — use search / filters to find older records.</td></tr>`
    : '';
}
function itemNames(){ const it=State.items||[]; return it.length? it.map(i=>i.Item) : (State.config.lists.MaterialList||[]); }
function catIcon(cat){
  const m={'Cells':'🔋','BMS':'⚡','Charger':'🔌','Nickel/Busbar':'🟠','Box':'📦','IOT':'📡','Inverter':'🔧','Wire':'🧵','Consumables':'🧰','Tools':'🛠️','Packaging':'📦','Casing':'🧱','Hardware':'🔩'};
  return m[cat]||'📦';
}

function toast(msg, type='info'){
  const ic = type==='success'?'✓':type==='error'?'!':'i';
  const el = document.createElement('div');
  el.className = 'toast '+type;
  el.innerHTML = `<span class="t-ic">${ic}</span><span>${esc(msg)}</span>`;
  $('#toastWrap').appendChild(el);
  setTimeout(()=>{ el.classList.add('out'); setTimeout(()=>el.remove(),250); }, 3200);
}

function openModal(title, bodyHTML){
  $('#modalTitle').textContent = title;
  $('#modalBody').innerHTML = bodyHTML;
  $('#modalBackdrop').classList.remove('hidden');
}
function closeModal(){ $('#modalBackdrop').classList.add('hidden'); $('#modalBody').innerHTML=''; }

/* ---------- Tag helpers ---------- */
function tagClass(t){
  const k = String(t||'').toLowerCase();
  return k==='preferred'?'tag-preferred':k==='blacklisted'?'tag-blacklisted':k==='trial'?'tag-trial':'tag-approved';
}
function vendorTagFor(vendorId, material){
  const m = State.vendorMaterials.find(x=>x.VendorID==vendorId && x.Material==material);
  return m ? m.Tag : '';
}

/* ---------- Order calculations ---------- */
function orderItemsOf(po){ return State.orderItems.filter(i=>i.PO_No==po); }
function receivingOf(po){ return State.receiving.filter(r=>r.PO_No==po); }
function receivedQtyMaterial(po,mat){ return receivingOf(po).filter(r=>r.Material==mat).reduce((a,r)=>a+(Number(r.ReceivedQty)||0),0); }
function orderProgress(po){
  const ord = orderItemsOf(po).reduce((a,i)=>a+(Number(i.OrderedQty)||0),0);
  const rec = receivingOf(po).reduce((a,r)=>a+(Number(r.ReceivedQty)||0),0);
  return { ordered:ord, received:rec, pct: ord>0?Math.min(100,Math.round(rec/ord*100)):0 };
}
function isOverdue(o){
  const exp = o.RevisedExpectedDate || o.OriginalExpectedDate;
  if(!exp) return false;
  const done = o.Status==='Fully Received' || o.Status==='Closed' || o.Status==='Cancelled';
  return !done && String(exp) < todayStr();
}
function statusBadge(s){
  const map = {'Ordered':'b-blue','Partially Received':'b-amber','Fully Received':'b-green','Closed':'b-gray','Cancelled':'b-red'};
  return `<span class="badge ${map[s]||'b-gray'}">${esc(s)}</span>`;
}

/* =========================================================
 *  AUTH
 * ========================================================= */
async function doLogin(){
  const pin = $('#pinInput').value.trim();
  const err = $('#loginError'); err.textContent='';
  if(!pin){ err.textContent='Please enter your PIN'; return; }
  const btn = $('#loginBtn'); btn.disabled=true; btn.innerHTML='<span class="spinner"></span>';
  try{
    const u = await api({ action:'login', pin });
    State.user = u;
    State.token = u.token;
    try{ sessionStorage.setItem('sms_session', JSON.stringify(u)); }catch(e){}
    $('#loginScreen').classList.add('hidden');
    $('#app').classList.remove('hidden');
    $('#userName').textContent = u.Name;
    $('#userRole').textContent = u.Role;
    $('#userAvatar').textContent = (u.Name||'A').charAt(0).toUpperCase();
    applyRoleNav();                       // menu turant role ke hisaab se (data aane ka intezaar nahi)
    await staffBoot();                    // team ke log hain to pehle "Who is working?"
    await loadAll();
    if(allowedViews().includes('inward')) api({action:'inwardApprovals',status:'Pending'}).then(l=>setInwardBadge((l||[]).length)).catch(()=>{});
    applyRoleNav();
    switchView(allowedViews()[0] || 'dashboard');
    loadIMSPOsBackground();
  }catch(e){
    err.textContent = e.message;
  }finally{
    btn.disabled=false; btn.textContent='Sign In';
  }
}

async function resumeSession(u){
  State.user = u;
  State.token = u.token;
  $('#loginScreen').classList.add('hidden');
  $('#app').classList.remove('hidden');
  $('#userName').textContent = u.Name;
  $('#userRole').textContent = u.Role;
  $('#userAvatar').textContent = (u.Name||'A').charAt(0).toUpperCase();
  try{
    applyRoleNav();                       // menu turant role ke hisaab se (data aane ka intezaar nahi)
    await staffBoot();                    // team ke log hain to pehle "Who is working?"
    await loadAll();
    if(allowedViews().includes('inward')) api({action:'inwardApprovals',status:'Pending'}).then(l=>setInwardBadge((l||[]).length)).catch(()=>{});
    applyRoleNav();
    switchView(allowedViews()[0] || 'dashboard');
    loadIMSPOsBackground();
  }catch(e){
    // token expire/invalid → session hata ke login screen
    try{ sessionStorage.removeItem('sms_session'); }catch(_){}
    $('#app').classList.add('hidden');
    $('#loginScreen').classList.remove('hidden');
    setTimeout(()=>$('#pinInput').focus(), 100);
  }
}

function applyAll(d){
  State.config = d.config || {lists:{},settings:{}};
  State.vendors = d.vendors||[];
  State.vendorMaterials = d.vendorMaterials||[];
  State.items = d.items||[];
  State.orders = d.orders||[];
  State.orderItems = d.orderItems||[];
  State.receiving = d.receiving||[];
  State.followups = d.followups||[];
  State.transport = d.transport||[];
  State.transportFollowups = d.transportFollowups||[];
  State.diary = d.diary||[];
  updateDiaryBadge();
}
async function loadAll(force){
  // save ke response me fresh data aa chuka hai → dobara server call skip
  if(!force && State._freshAt && Date.now()-State._freshAt < 5000){ State._freshAt = 0; return; }
  applyAll(await api({ action:'getAll' }));
}

// IMS POs background mein — login ka wait nahi
function loadIMSPOsBackground(){
  api({ action:'getIMSPendingPOs' })
    .then(d => { State.imsPOs = d || []; if(State.view==='imspo') render(); })
    .catch(() => { State.imsPOs = []; });
}
async function refresh(){
  const r = $('#refreshBtn'); r.classList.add('spinning');
  try{ await loadAll(true); render(); loadIMSPOsBackground(); }
  catch(e){ toast(e.message,'error'); }
  finally{ setTimeout(()=>r.classList.remove('spinning'),600); }
}

/* =========================================================
 *  ROUTER
 * ========================================================= */
const TITLES = {dashboard:'Dashboard',orders:'Orders',inward:'Inward Approvals',receiving:'Receiving',followups:'Follow-ups',vendors:'Vendors',masters:'Masters',imspo:'From IMS',transport:'Consignments',tracking:'Tracking',freight:'Freight'};
const ROLE_VIEWS = {
  Admin:     ['orders','inward','receiving','followups','masters','imspo','transport','tracking','freight'],
  Purchase:  ['dashboard','orders','inward','receiving','followups','vendors','masters','imspo','transport','tracking','freight'],
  Transport: ['transport','tracking','freight']
};
/** Org Setup ke module ticks (Suite login par sessionStorage 'suite_mods'). null = set nahi → purana menu */
function suiteOrgMods(app) { try { const m = JSON.parse(sessionStorage.getItem('suite_mods') || 'null'); return m && Array.isArray(m[app]) ? m[app] : null; } catch (e) { return null; } }
function allowedViews(){ const r=State.user&&State.user.Role; const org = r !== 'Admin' ? suiteOrgMods('SOMS') : null; return org || ROLE_VIEWS[r] || ROLE_VIEWS.Admin; }
function applyRoleNav(){
  const allow=allowedViews();
  $$('.nav-item').forEach(n=> n.style.display = allow.includes(n.dataset.view)?'':'none');
  const wrap=$('#poSearchWrap'); if(wrap) wrap.style.display = allow.includes('orders') ? '' : 'none';
  const sb=$('#stickerBtn'); if(sb) sb.style.display = allow.includes('orders') ? '' : 'none';
  const db=$('#diaryBtn'); if(db) db.style.display = allow.includes('orders') ? '' : 'none';
}
function poSearch(){
  const q=($('#poSearch').value||'').toLowerCase().trim();
  const box=$('#poSearchResults');
  if(!q){ box.innerHTML=''; box.classList.remove('show'); return; }
  const matches=State.orders.filter(o=>String(o.PO_No).toLowerCase().includes(q)||vendorName(o.VendorID).toLowerCase().includes(q))
    .sort((a,b)=>String(b.PO_No).localeCompare(String(a.PO_No))).slice(0,8);
  if(!matches.length){ box.innerHTML='<div class="po-sr-empty">No matching PO</div>'; box.classList.add('show'); return; }
  box.innerHTML=matches.map(o=>`<div class="po-sr-item" onclick="pickPO('${esc(o.PO_No)}')">
    <b>${esc(o.PO_No)}</b><span>${esc(vendorName(o.VendorID))} · ${statusBadge(o.Status)}</span></div>`).join('');
  box.classList.add('show');
}
function pickPO(po){ $('#poSearch').value=''; $('#poSearchResults').classList.remove('show'); openPODetail(po); }
function poSearchEnter(e){ if(e.key==='Enter'){ const first=$('#poSearchResults .po-sr-item'); if(first) first.click(); } }
function switchView(v){
  if(!allowedViews().includes(v)) return;
  State.view = v;
  $$('.nav-item').forEach(n=>n.classList.toggle('active', n.dataset.view===v));
  $('#viewTitle').textContent = TITLES[v]||'';
  closeSidebar();
  render();
}
function render(){
  const root = $('#viewRoot');
  root.style.animation='none'; void root.offsetWidth; root.style.animation='fadeIn .35s ease';
  ({dashboard:renderDashboard,orders:renderOrders,inward:renderInward,receiving:renderReceiving,followups:renderFollowups,vendors:renderVendors,masters:renderMasters,imspo:renderIMSPOs,transport:renderTransport,tracking:renderTracking,freight:renderFreight}[State.view])();
}
