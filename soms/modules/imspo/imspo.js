/* SOMS — From IMS (POs + sync + import) · core.js ke globals use karta hai · index.html me isi order me load */

/* =========================================================
 *  FROM IMS  (pending POs raised in IMS — read only)
 * ========================================================= */
function imsItemRow(i){
  const u = esc(i.Unit||'');
  const ord = Number(i.OrderedQty)||0;
  const recv = Number(i.IMSReceived)>0
    ? `<div style="font-size:10px;color:var(--muted)">IMS received ${esc(i.IMSReceived)}</div>` : '';
  const done = ord>0
    ? `<span style="color:var(--green);font-weight:600">${esc(ord)} ${u}</span>`
    : `<span style="color:var(--muted)">—</span>`;
  const act = ord>0 ? '' :
    `<button class="btn btn-light btn-sm" style="color:var(--red)" onclick="rejectIMS(this)">Reject</button>`;
  return `<tr data-mat="${esc(i.Material)}">
    <td>${esc(i.Material)}${recv}</td>
    <td>${esc(i.Qty)} ${u}</td>
    <td>${done}</td>
    <td style="color:var(--amber);font-weight:600">${esc(i.PendingQty)} ${u}</td>
    <td>${act}</td></tr>`;
}

function renderIMSPOs(){
  const list = State.imsPOs || [];
  const items = list.reduce((a,po)=>a+po.items.length,0);
  $('#viewRoot').innerHTML = `
    <div class="panel"><div class="panel-head">
      <h3>IMS Requests</h3>
      <span class="stat-hint">${list.length} PO${list.length===1?'':'s'} · ${items} item${items===1?'':'s'} pending</span>
    </div>
    <div class="panel-body flush">${list.length ? list.map(po=>{
      const smsBadge = po.SMS_POs && po.SMS_POs.length
        ? `<span class="badge b-green" style="margin-left:6px">Orders · ${po.SMS_POs.map(esc).join(', ')}</span>` : '';
      return `
      <div data-po="${esc(po.POID)}" style="border-bottom:1px solid var(--border);padding:12px 16px">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px">
          <div class="row-strong">${esc(po.POID)}
            <span class="badge ${po.Status==='Partial'?'b-amber':'b-blue'}" style="margin-left:6px">${esc(po.Status)}</span>
            ${smsBadge}
          </div>
          <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
            <div style="font-size:12px;color:var(--muted)">${esc(po.Date||'')}${po.Supplier?' · '+esc(po.Supplier):''}</div>
            <button class="btn btn-primary btn-sm" onclick="openImportIMS('${esc(po.POID)}')">Approve &amp; Order</button>
          </div>
        </div>
        <table class="mini-table" style="margin-top:8px">
          <thead><tr style="font-size:11px;color:var(--muted);text-align:left">
            <th>Item</th><th>IMS Qty</th><th>Approved &amp; Ordered</th><th>Pending</th><th></th>
          </tr></thead>
          <tbody>${po.items.map(imsItemRow).join('')}</tbody>
        </table>
      </div>`;
    }).join('') : emptyState('No pending IMS requests','')}
    </div></div>`;
}

function imsRowInfo(btn){
  const tr = btn.closest('tr');
  return { tr, po: btn.closest('[data-po]').dataset.po, mat: tr.dataset.mat };
}
async function reloadIMS(){
  State.imsPOs = await api({action:'getIMSPendingPOs'}) || [];
  render();
}
async function rejectIMS(btn){
  const {po,mat} = imsRowInfo(btn);
  const reason = prompt('Reason for rejecting (also shown in IMS) — '+mat);
  if(reason===null) return;
  if(!reason.trim()) return toast('Reason is required','error');
  btn.disabled = true;
  try{
    await api({action:'rejectIMSItem', IMS_POID:po, Material:mat, Reason:reason.trim()});
    toast(mat+' rejected — also Cancelled in IMS','success');
    await reloadIMS();
  }catch(e){ toast(e.message,'error'); btn.disabled=false; }
}

/* ----- Sync items + categories from IMS ----- */
async function syncFromIMS(){
  if(!confirm('Sync items + categories from IMS?\n• Categories will match IMS (extra SMS categories may be removed)\n• Items will be added/updated, not deleted.')) return;
  toast('Syncing from IMS…','info');
  try{
    const r = await api({action:'syncFromIMS'});
    toast(`Synced — ${r.added} added, ${r.updated} updated (${r.items} IMS items)`,'success');
    await loadAll(); renderMasters();
  }catch(e){ toast(e.message,'error'); }
}

/* ----- Import IMS PO -> SMS Order ----- */
let importPOID = null;
let impPending = {};
function impVendorOptions(material){
  const active = State.vendors.filter(v=>v.Status!=='Inactive');
  const pref = active.find(v=>String(vendorTagFor(v.VendorID,material)).toLowerCase()==='preferred');
  const def = pref ? pref.VendorID : '';
  return `<option value="">Select vendor</option>` + active.map(v=>{
    const tag=vendorTagFor(v.VendorID,material);
    const blk=String(tag).toLowerCase()==='blacklisted';
    return `<option value="${esc(v.VendorID)}" ${v.VendorID===def?'selected':''} ${blk?'disabled':''}>${esc(v.Name)}${tag?` · ${esc(tag)}`:''}</option>`;
  }).join('');
}
function openImportIMS(poid){
  const po = (State.imsPOs||[]).find(x=>x.POID==poid);
  if(!po){ toast('IMS PO not found','error'); return; }
  importPOID = poid;
  impPending = {};
  po.items.forEach(i=>{ impPending[i.Material] = Number(i.PendingQty)||0; });
  const pending = po.items.filter(i=>Number(i.PendingQty)>0);
  const done = po.items.filter(i=>Number(i.PendingQty)<=0 && Number(i.OrderedQty)>0);
  openModal('Approve & Order — '+poid, `
    ${done.length?`<div style="font-size:12px;color:var(--muted);margin-bottom:10px">Fully ordered: ${done.map(i=>esc(i.Material)).join(', ')}</div>`:''}
    <h4 class="mini-head">Items — vendor, qty, rate</h4>
    <div class="table-wrap"><table class="mini-table split-table" id="impRows">
      <thead><tr><th>Item</th><th>Vendor</th><th>Qty</th><th>Rate</th><th>Expected</th><th></th></tr></thead>
      <tbody id="impBody">
        ${pending.map(i=>impRowHTML(i.Material, i.Unit, i.PendingQty, po.ExpectedDate, true)).join('')}
      </tbody>
    </table></div>
    <div class="order-total" style="margin-top:10px">Total: <span id="impTotal" class="mono">₹0</span></div>
    <div id="impExtra" class="imp-extra"></div>
    <p class="masters-note">Click "+" on an item to add another vendor for it (split the qty). Different vendor = separate order. Remaining qty stays pending.</p>
    <div class="form-grid" style="margin-top:12px">
      <div class="field"><label>Order Date</label><input type="date" id="impDate" value="${todayStr()}"></div>
    </div>
    <div class="modal-actions">
      <button class="btn btn-light" onclick="closeModal()">Cancel</button>
      <button class="btn btn-primary" id="impSave" onclick="saveImportIMS()">Approve &amp; Place Order</button>
    </div>`);
  impRecalc();
}
function impRowHTML(mat, unit, qty, exp, first){
  return `<tr class="imp-row" data-mat="${esc(mat)}" data-unit="${esc(unit||'')}">
    <td>${esc(mat)}<div style="font-size:11px;color:var(--muted)">${first?'pending '+esc(qty):'split'} ${esc(unit||'')}</div></td>
    <td><select class="imp-vendor" onchange="impRecalc()">${impVendorOptions(mat)}</select></td>
    <td><input type="number" min="0" step="any" class="imp-qty" value="${esc(qty)}" oninput="impRecalc()"></td>
    <td><input type="number" min="0" step="any" class="imp-rate" placeholder="Rate" oninput="impRecalc()"></td>
    <td><input type="date" class="imp-exp" value="${esc(exp||'')}"></td>
    <td>${first
      ? `<button class="rm" title="Split — add another vendor for this item" onclick="impSplit(this)">+</button>`
      : `<button class="rm" title="Remove" onclick="this.closest('tr').remove();impRecalc()">✕</button>`}</td>
  </tr>`;
}
function impSplit(btn){
  const tr=btn.closest('.imp-row');
  const t=document.createElement('template');
  t.innerHTML=impRowHTML(tr.dataset.mat, tr.dataset.unit, 0, tr.querySelector('.imp-exp').value, false).trim();
  tr.after(t.content.firstChild);
  impRecalc();
}
function impRecalc(){
  let t=0; const sum={};
  $$('#impRows .imp-row').forEach(r=>{
    if(!r.querySelector('.imp-vendor').value) return;
    const q=Number(r.querySelector('.imp-qty').value)||0;
    t += (Number(r.querySelector('.imp-rate').value)||0)*q;
    sum[r.dataset.mat]=(sum[r.dataset.mat]||0)+q;
  });
  const el=$('#impTotal'); if(el) el.textContent=money(t);
  const ex=$('#impExtra');
  if(ex){
    const lines=Object.keys(sum).filter(m=>sum[m]>(impPending[m]||0))
      .map(m=>`${esc(m)}: requirement ${impPending[m]||0}, order ${sum[m]} → <b>Extra +${sum[m]-(impPending[m]||0)}</b>`);
    ex.innerHTML=lines.length?'ℹ '+lines.join('<br>'):'';
  }
}
async function saveImportIMS(){
  const items = $$('#impRows .imp-row').map(r=>({
    Material:r.dataset.mat, OrderedQty:r.querySelector('.imp-qty').value, Unit:r.dataset.unit,
    Rate:r.querySelector('.imp-rate').value, VendorID:r.querySelector('.imp-vendor').value,
    ExpectedDate:r.querySelector('.imp-exp').value
  })).filter(x=>x.VendorID && Number(x.OrderedQty)>0);
  if(!items.length) return toast('Enter a vendor + qty for at least one item','error');
  const btn=$('#impSave'); btn.disabled=true; btn.innerHTML='<span class="spinner"></span>';
  try{
    const res=await api({action:'approveAndOrderIMS', IMS_POID:importPOID, Date:$('#impDate').value,
      items:JSON.stringify(items)});
    toast('Order(s) created: '+(res.created||[]).map(c=>c.PO_No).join(', '),'success');
    closeModal(); await loadAll(); loadIMSPOsBackground(); switchView('orders');
  }catch(e){ toast(e.message,'error'); btn.disabled=false; btn.textContent='Approve & Place Order'; }
}
