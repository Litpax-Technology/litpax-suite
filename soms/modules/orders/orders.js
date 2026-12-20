/* SOMS — Orders (list, new, edit, receiving, follow-up, 360 detail) · core.js ke globals use karta hai · index.html me isi order me load */

/* =========================================================
 *  ORDERS
 * ========================================================= */
function renderOrders(){
  const statuses = State.config.lists.StatusOptions || [];
  $('#viewRoot').innerHTML = `
    <div class="section-actions">
      <button class="btn btn-primary" onclick="openNewOrder()">+ New Order</button>
      <div class="spacer"></div>
    </div>
    <div class="filters">
      <input class="search-box" id="oSearch" placeholder="Search PO or vendor..." oninput="renderOrderTable()">
      <select id="oStatus" onchange="renderOrderTable()">
        <option value="">All statuses</option>
        ${statuses.map(s=>`<option>${esc(s)}</option>`).join('')}
      </select>
      <select id="oVendor" onchange="renderOrderTable()">
        <option value="">All vendors</option>
        ${State.vendors.map(v=>`<option value="${esc(v.VendorID)}">${esc(v.Name)}</option>`).join('')}
      </select>
    </div>
    <div class="panel"><div class="panel-body flush"><div class="table-wrap"><table>
      <thead><tr><th></th><th>PO No</th><th>Date</th><th>Vendor</th><th>Expected</th><th>Amount</th><th>Progress</th><th>Status</th><th></th></tr></thead>
      <tbody id="orderTbody"></tbody>
    </table></div></div></div>`;
  renderOrderTable();
}

function orderMaterialsSummary(po){
  const its = orderItemsOf(po);
  if(!its.length) return '';
  const MAX = 3;
  const parts = its.slice(0, MAX).map(i=>{
    const qty = i.OrderedQty ? ` <span class="mat-qty">${esc(i.OrderedQty)}${i.Unit?' '+esc(i.Unit):''}</span>` : '';
    return `<span class="mat-chip">${esc(i.Material)}${qty}</span>`;
  });
  const more = its.length > MAX ? `<span class="mat-chip mat-more">+${its.length-MAX} more</span>` : '';
  return `<div class="order-mats">${parts.join('')}${more}</div>`;
}

function renderOrderTable(){
  const q=($('#oSearch')?.value||'').toLowerCase();
  const fs=$('#oStatus')?.value||''; const fv=$('#oVendor')?.value||'';
  let list=[...State.orders].sort((a,b)=>String(b.PO_No).localeCompare(String(a.PO_No)));
  list=list.filter(o=>{
    const okQ=!q||String(o.PO_No).toLowerCase().includes(q)||vendorName(o.VendorID).toLowerCase().includes(q);
    return okQ && (!fs||o.Status===fs) && (!fv||o.VendorID==fv);
  });
  const tb=$('#orderTbody');
  if(!list.length){ tb.innerHTML=`<tr><td colspan="9">${emptyState('No matching orders','')}</td></tr>`; return; }
  const _t=list.length;
  tb.innerHTML=list.slice(0,PAGE_SIZE).map(o=>{
    const p=orderProgress(o); const od=isOverdue(o);
    const exp=o.RevisedExpectedDate||o.OriginalExpectedDate||'—';
    return `<tr onclick="toggleDetail(this,'${esc(o.PO_No)}')">
      <td><span class="expand-ic">▸</span></td>
      <td class="row-strong">${esc(o.PO_No)}</td>
      <td>${esc(o.Date)}</td>
      <td>${esc(vendorName(o.VendorID))}${orderMaterialsSummary(o.PO_No)}</td>
      <td>${od?`<span class="badge b-red pulse">${esc(exp)}</span>`:esc(exp)}</td>
      <td class="mono">${money(o.TotalAmount)}</td>
      <td>${progBar(p)}</td>
      <td>${statusBadge(o.Status)}</td>
      <td onclick="event.stopPropagation()">
        <button class="link-btn" onclick="openPODetail('${esc(o.PO_No)}')">Details</button>
        ${(o.Status==='Ordered'||o.Status==='Partially Received')?`<button class="btn btn-light btn-sm" onclick="openReceiving('${esc(o.PO_No)}')">Receive</button>`:''}
      </td></tr>`;
  }).join('')+capNote(_t,9);
}
function toggleDetail(row,po){
  const next=row.nextElementSibling;
  if(next && next.classList.contains('detail-row')){ next.remove(); row.classList.remove('open'); return; }
  $$('.detail-row').forEach(r=>r.remove()); $$('#orderTbody tr').forEach(r=>r.classList.remove('open'));
  row.classList.add('open');
  const items=orderItemsOf(po), recs=receivingOf(po), fups=State.followups.filter(f=>f.PO_No==po);
  const cons=(State.transport||[]).filter(t=>t.PO_No==po);
  const tr=document.createElement('tr'); tr.className='detail-row';
  tr.innerHTML=`<td class="detail-cell" colspan="9"><div class="detail-inner">
    <h4>Items</h4>
    <table class="mini-table"><tbody>
      ${items.map(i=>{const rec=receivedQtyMaterial(po,i.Material);const pend=(Number(i.OrderedQty)||0)-rec;
        return `<tr><td>${esc(i.Material)}</td><td>${esc(i.OrderedQty)} ${esc(i.Unit||'')}</td>
        <td>Received: <b>${rec}</b></td><td>Pending: <b style="color:${pend>0?'var(--amber)':'var(--green)'}">${pend}</b></td>
        <td class="mono">${money(i.Amount)}</td></tr>`;}).join('')}
    </tbody></table>
    ${recs.length?`<h4>Receiving History</h4><table class="mini-table"><tbody>
      ${recs.map(r=>`<tr><td>${esc(r.GRN_No)}</td><td>${esc(r.Material)}</td><td>Recv ${esc(r.ReceivedQty)}</td>
      <td>Acc ${esc(r.AcceptedQty)} / Rej ${esc(r.RejectedQty)}</td><td>${esc(r.ReceivedDate)}</td></tr>`).join('')}
    </tbody></table>`:''}
    <h4>Transport</h4>
    ${cons.length?`<table class="mini-table"><tbody>
      ${cons.map(t=>`<tr>
        <td class="row-strong">${esc(t.ConsignmentID)}</td>
        <td>${esc(t.Transporter||'')}${t.LR_No?` · LR ${esc(t.LR_No)}`:''}</td>
        <td>${transitBadge(t.TransitStatus)}</td>
        <td>${t.CurrentLocation?esc(t.CurrentLocation):''}${t.ETA?` · ETA ${esc(t.ETA)}`:''}</td>
        <td>${t.FreightAmount?money(t.FreightAmount):'—'}${t.FreightStatus?` · ${esc(t.FreightStatus)}`:''}</td>
        <td><button class="link-btn" onclick="openTracking('${esc(t.ConsignmentID)}')">Track</button></td>
      </tr>`).join('')}
    </tbody></table>`:'<div style="color:var(--muted);font-size:12.5px;padding:2px 0 6px">No transport added for this order yet.</div>'}
    ${fups.length?`<h4>Follow-ups</h4><table class="mini-table"><tbody>
      ${fups.map(f=>`<tr><td>${esc(f.Date)}</td><td>${esc(f.Type)}</td><td>${esc(f.SpokenWith||'')}</td>
      <td>${esc(f.Outcome||'')}</td><td>Next: ${esc(f.NextFollowUpDate||'—')}</td></tr>`).join('')}
    </tbody></table>`:''}
    <div style="display:flex;gap:10px;margin-top:14px;flex-wrap:wrap">
      ${(State.orders.find(o=>o.PO_No==po).Status!=='Closed'&&State.orders.find(o=>o.PO_No==po).Status!=='Cancelled')?`
        <button class="btn btn-light btn-sm" onclick="openEditOrder('${esc(po)}')">✎ Edit</button>
        <button class="btn btn-light btn-sm" onclick="openReceiving('${esc(po)}')">+ Receive</button>
        <button class="btn btn-light btn-sm" onclick="openFollowUp('${esc(po)}')">+ Follow-up</button>
        <button class="btn btn-light btn-sm" onclick="openConsignment('','${esc(po)}')">+ Transport</button>
        <button class="btn btn-light btn-sm" onclick="changeStatus('${esc(po)}','Closed')">Close</button>
        <button class="btn btn-danger btn-sm" onclick="changeStatus('${esc(po)}','Cancelled')">Cancel</button>`:''}
    </div>
  </div></td>`;
  row.after(tr);
}

/* ----- New Order modal ----- */
let itemRows=0;
let selectedVendorId='';

function openNewOrder(){
  openModal('New Purchase Order', `
    <h4 class="mini-head">Items</h4>
    <div class="table-wrap"><table class="mini-table split-table" id="soRows">
      <thead><tr><th>Material</th><th>Qty</th><th>Unit</th><th>Vendor</th><th>Rate</th><th>Expected</th><th></th></tr></thead>
      <tbody id="soBody"></tbody>
    </table></div>
    <button class="btn btn-light btn-sm" onclick="addSplitRow()" style="margin-top:10px">+ Add Item</button>
    <p class="masters-note">To split one item across vendors, add it again and divide the qty. Each vendor gets a separate order.</p>
    <div class="order-total">Total: <span id="soTotal" class="mono">₹0</span></div>
    <h4 class="mini-head" style="margin-top:16px">Details</h4>
    <div class="form-grid">
      <div class="field"><label>Order Date</label><input type="date" id="soDate" value="${todayStr()}"></div>
      <div class="field"><label>Priority</label><select id="soPriority"><option>Normal</option><option>High</option><option>Urgent</option></select></div>
      <div class="field"><label>Remarks</label><input id="soRemarks" placeholder="Optional"></div>
    </div>
    <div class="modal-actions">
      <button class="btn btn-light" onclick="closeModal()">Cancel</button>
      <button class="btn btn-primary" id="soSave" onclick="saveSplitOrder()">Create Order(s)</button>
    </div>`);
  soRowSeq=0; $('#soBody').innerHTML=''; addSplitRow();
}

let soRowSeq=0;
function soVendorOptions(material, selected){
  const active = State.vendors.filter(v=>v.Status!=='Inactive');
  let def = selected||'';
  if(!def){ const pref=active.find(v=>String(vendorTagFor(v.VendorID,material)).toLowerCase()==='preferred'); def=pref?pref.VendorID:''; }
  return `<option value="">Vendor…</option>` + active.map(v=>{
    const tag=vendorTagFor(v.VendorID,material);
    const blk=String(tag).toLowerCase()==='blacklisted';
    return `<option value="${esc(v.VendorID)}" ${v.VendorID===def?'selected':''} ${blk?'disabled':''}>${esc(v.Name)}${tag?` · ${esc(tag)}`:''}</option>`;
  }).join('');
}
function addSplitRow(material){
  const tb=$('#soBody');
  const tr=document.createElement('tr'); tr.className='so-row';
  tr.innerHTML=`
    <td><select class="so-mat" onchange="soMatChanged(this)"><option value="">Select</option>${materialOptions()}</select></td>
    <td><input type="number" min="0" step="any" class="so-qty" oninput="soRecalc()"></td>
    <td><select class="so-unit"><option value="">—</option>${unitOptions()}</select></td>
    <td><select class="so-vendor"><option value="">Vendor…</option></select></td>
    <td><input type="number" min="0" step="any" class="so-rate" oninput="soRecalc()"></td>
    <td><input type="date" class="so-exp"></td>
    <td><button class="rm" title="Remove" onclick="this.closest('tr').remove();soRecalc()">✕</button></td>`;
  tb.appendChild(tr);
  if(material){ const s=tr.querySelector('.so-mat'); s.value=material; soMatChanged(s); }
}
function soMatChanged(sel){
  const tr=sel.closest('.so-row'), mat=sel.value;
  const opt=sel.selectedOptions[0], unit=opt?opt.dataset.unit:'';
  const us=tr.querySelector('.so-unit');
  if(unit){ if(![...us.options].some(o=>o.value===unit)) us.add(new Option(unit,unit)); us.value=unit; }
  tr.querySelector('.so-vendor').innerHTML = soVendorOptions(mat,'');
  soRecalc();
}
function soRecalc(){
  let t=0;
  $$('#soRows .so-row').forEach(r=>{ t+=(Number(r.querySelector('.so-qty').value)||0)*(Number(r.querySelector('.so-rate').value)||0); });
  const el=$('#soTotal'); if(el) el.textContent=money(t);
}
async function saveSplitOrder(){
  const items=$$('#soRows .so-row').map(r=>({
    Material:r.querySelector('.so-mat').value, OrderedQty:r.querySelector('.so-qty').value,
    Unit:r.querySelector('.so-unit').value, VendorID:r.querySelector('.so-vendor').value,
    Rate:r.querySelector('.so-rate').value, ExpectedDate:r.querySelector('.so-exp').value
  })).filter(i=>i.Material);
  if(!items.length) return toast('Add at least one item','error');
  for(const it of items){
    if(!it.VendorID) return toast('Select a vendor ('+it.Material+')','error');
    if(!(Number(it.OrderedQty)>0)) return toast('Qty > 0 ('+it.Material+')','error');
    if(String(vendorTagFor(it.VendorID,it.Material)).toLowerCase()==='blacklisted')
      return toast('Vendor blacklisted for '+it.Material,'error');
  }
  const btn=$('#soSave'); btn.disabled=true; btn.innerHTML='<span class="spinner"></span>';
  try{
    const res=await api({action:'addSplitOrder', Date:$('#soDate').value, Priority:$('#soPriority').value,
      Remarks:$('#soRemarks').value, CreatedBy:State.user.Name, items:JSON.stringify(items)});
    toast('Order(s) bane: '+(res.created||[]).map(c=>c.PO_No).join(', '),'success');
    closeModal(); await loadAll(); render();
  }catch(e){ toast(e.message,'error'); btn.disabled=false; btn.textContent='Create Order(s)'; }
}

function materialOptions(){
  const items=State.items||[];
  if(!items.length){ return (State.config.lists.MaterialList||[]).map(m=>`<option>${esc(m)}</option>`).join(''); }
  const byCat={};
  items.forEach(i=>{ const c=i.Category||'Other'; (byCat[c]=byCat[c]||[]).push(i); });
  return Object.keys(byCat).sort().map(cat=>
    `<optgroup label="${esc(cat)}">${byCat[cat].map(i=>`<option value="${esc(i.Item)}" data-unit="${esc(i.Unit||'')}">${esc(i.Item)}</option>`).join('')}</optgroup>`
  ).join('');
}
function unitOptions(){ return (State.config.lists.Units||[]).map(u=>`<option>${esc(u)}</option>`).join(''); }
function itemPicked(sel){
  const opt=sel.selectedOptions[0];
  const unit=opt?opt.dataset.unit:'';
  const row=sel.closest('.item-row');
  if(unit && row){
    const us=row.querySelector('[data-f="unit"]');
    if(us){ if(![...us.options].some(o=>o.value===unit)) us.add(new Option(unit,unit)); us.value=unit; }
  }
  itemsChanged();
}
function addItemRow(){
  const id=++itemRows;
  const row=document.createElement('div'); row.className='item-row'; row.dataset.id=id;
  row.innerHTML=`
    <div class="field"><label>Material</label>
      <select data-f="material" onchange="itemPicked(this)"><option value="">Select</option>${materialOptions()}</select></div>
    <div class="field"><label>Qty</label><input type="number" min="0" step="any" data-f="qty" oninput="recalcTotal()"></div>
    <div class="field"><label>Unit</label><select data-f="unit"><option value="">—</option>${unitOptions()}</select></div>
    <div class="field"><label>Rate</label><input type="number" min="0" step="any" data-f="rate" oninput="recalcTotal()"></div>
    <button class="rm" onclick="this.closest('.item-row').remove();itemsChanged()" title="Remove">✕</button>`;
  $('#itemRows').appendChild(row);
}
function itemsChanged(){ recalcTotal(); updateVendorPicker(); }
function collectItems(){
  return $$('#itemRows .item-row').map(r=>({
    Material:r.querySelector('[data-f="material"]').value,
    OrderedQty:r.querySelector('[data-f="qty"]').value,
    Unit:r.querySelector('[data-f="unit"]').value,
    Rate:r.querySelector('[data-f="rate"]').value
  }));
}
function recalcTotal(){
  const t=collectItems().reduce((a,i)=>a+((Number(i.OrderedQty)||0)*(Number(i.Rate)||0)),0);
  const el=$('#noTotal'); if(el) el.textContent=money(t);
}
function addedMaterials(){ return [...new Set(collectItems().map(i=>i.Material).filter(Boolean))]; }

/* Vendor picker driven by the items added above */
function updateVendorPicker(){
  const wrap=$('#vendorPicker'); if(!wrap) return;
  const mats=addedMaterials();
  if(!mats.length){
    wrap.innerHTML='<div class="vp-empty">Add items above to see the vendors who supply them.</div>';
    selectedVendorId=''; return;
  }
  const active=State.vendors.filter(v=>v.Status!=='Inactive');
  const cands=active.map(v=>{
    const perMat=mats.map(m=>({material:m, tag:vendorTagFor(v.VendorID,m)}));
    const supplies=perMat.filter(x=>x.tag).length;
    return {
      v, perMat, supplies,
      blacklisted:perMat.some(x=>String(x.tag).toLowerCase()==='blacklisted'),
      preferred:perMat.some(x=>String(x.tag).toLowerCase()==='preferred')
    };
  }).filter(c=>c.supplies>0)
    .sort((a,b)=> (b.preferred-a.preferred) || (b.supplies-a.supplies) || (a.blacklisted-b.blacklisted));

  const manualDropdown=`<div class="vp-more">
      <select id="vpManual" onchange="selectVendor(this.value)">
        <option value="">Other vendor…</option>
        ${active.map(v=>`<option value="${esc(v.VendorID)}" ${v.VendorID==selectedVendorId?'selected':''}>${esc(v.Name)}</option>`).join('')}
      </select></div>`;

  if(!cands.length){
    wrap.innerHTML=`<div class="vp-empty">No vendor is mapped to these materials yet. Pick one manually (or map materials in the Vendors tab).</div>${manualDropdown}`;
    return;
  }
  wrap.innerHTML = cands.map(c=>{
    const tagsHtml=c.perMat.map(x=> x.tag
      ? `<span class="badge ${tagClass(x.tag)}">${esc(x.material)}: ${esc(x.tag)}</span>`
      : `<span class="badge b-gray" style="opacity:.55">${esc(x.material)}: —</span>`).join('');
    return `<div class="vp-card ${selectedVendorId==c.v.VendorID?'sel':''} ${c.blacklisted?'dis':''}"
        ${c.blacklisted?'':`onclick="selectVendor('${esc(c.v.VendorID)}')"`}>
      <div class="vp-top">
        <span class="vp-name">${esc(c.v.Name)}</span>
        ${c.preferred?'<span class="badge b-green">Preferred</span>':''}
        ${c.blacklisted?'<span class="badge b-red">Blacklisted</span>':''}
        <span class="vp-cover">${c.supplies}/${mats.length} items</span>
      </div>
      <div class="vp-tags">${tagsHtml}</div>
    </div>`;
  }).join('') + manualDropdown;
}
function selectVendor(id){
  if(!id) return;
  const bad=addedMaterials().filter(m=>String(vendorTagFor(id,m)).toLowerCase()==='blacklisted');
  if(bad.length){ toast('Vendor is blacklisted for: '+bad.join(', '),'error'); return; }
  selectedVendorId=id;
  updateVendorPicker();
}

/* ----- Edit Order (full) ----- */
let editPO=null;
function openEditOrder(po){
  const o=State.orders.find(x=>x.PO_No==po); if(!o){ toast('PO not found','error'); return; }
  if(o.Status==='Closed'||o.Status==='Cancelled'){ toast('A Closed/Cancelled PO cannot be edited','error'); return; }
  editPO=po;
  selectedVendorId=o.VendorID;
  const exp=o.RevisedExpectedDate||o.OriginalExpectedDate||'';
  openModal('Edit PO — '+po, `
    <h4 class="mini-head">1 · Items</h4>
    <div id="itemRows"></div>
    <button class="btn btn-light btn-sm" onclick="addItemRow()">+ Add Item</button>
    <div class="order-total">Total: <span id="noTotal" class="mono">₹0</span></div>

    <h4 class="mini-head" style="margin-top:20px">2 · Select Vendor</h4>
    <div id="vendorPicker" class="vendor-picker"></div>

    <h4 class="mini-head" style="margin-top:20px">3 · Details</h4>
    <div class="form-grid">
      <div class="field"><label>Order Date</label><input type="date" id="noDate" value="${esc(o.Date||todayStr())}"></div>
      <div class="field"><label>Expected Receiving Date</label><input type="date" id="noExp" value="${esc(exp)}"></div>
      <div class="field"><label>Priority</label>
        <select id="noPriority">${['Normal','High','Urgent'].map(x=>`<option ${o.Priority===x?'selected':''}>${x}</option>`).join('')}</select></div>
      <div class="field"><label>Lead Time (days)</label>
        <input type="number" min="0" id="noLeadTime" value="0" placeholder="0"></div>
      <div class="field"><label>Remarks</label><input id="noRemarks" value="${esc(o.Remarks||'')}" placeholder="Optional note"></div>
    </div>
    <div class="modal-actions">
      <button class="btn btn-light" onclick="closeModal()">Cancel</button>
      <button class="btn btn-primary" id="noSave" onclick="saveEditOrder()">Save Changes</button>
    </div>`);
  // existing items pre-fill
  itemRows=0; $('#itemRows').innerHTML='';
  const its=orderItemsOf(po);
  its.forEach(it=>{
    addItemRow();
    const row=$('#itemRows').lastElementChild;
    row.querySelector('[data-f="material"]').value=it.Material;
    row.querySelector('[data-f="qty"]').value=it.OrderedQty;
    const us=row.querySelector('[data-f="unit"]');
    if(it.Unit){ if(![...us.options].some(x=>x.value===it.Unit)) us.add(new Option(it.Unit,it.Unit)); us.value=it.Unit; }
    row.querySelector('[data-f="rate"]').value=it.Rate;
  });
  if(!its.length) addItemRow();
  recalcTotal(); updateVendorPicker();
}

async function saveEditOrder(){
  const items=collectItems().filter(i=>i.Material);
  if(!items.length) return toast('Add at least one item','error');
  if(!selectedVendorId) return toast('Select a vendor','error');
  for(const it of items){
    if(!(Number(it.OrderedQty)>0)) return toast('Quantity must be greater than 0 ('+it.Material+')','error');
    if(String(vendorTagFor(selectedVendorId,it.Material)).toLowerCase()==='blacklisted')
      return toast('Vendor is blacklisted for '+it.Material,'error');
  }
  const date=$('#noDate').value, exp=$('#noExp').value;
  if(exp && exp<date) return toast('Expected date cannot be before order date','error');
  const btn=$('#noSave'); btn.disabled=true; btn.innerHTML='<span class="spinner"></span>';
  try{
    await api({action:'updateOrder',PO_No:editPO,VendorID:selectedVendorId,Date:date,ExpectedDate:exp,
      Priority:$('#noPriority').value,Remarks:$('#noRemarks').value,LeadTime:$('#noLeadTime').value,
      items:JSON.stringify(items)});
    toast('PO '+editPO+' updated','success');
    closeModal(); await loadAll(); render();
  }catch(e){ toast(e.message,'error'); btn.disabled=false; btn.textContent='Save Changes'; }
}

/* ----- Receiving ----- */
function openReceiving(po){
  const items=orderItemsOf(po).map(i=>{
    const pend=(Number(i.OrderedQty)||0)-receivedQtyMaterial(po,i.Material);
    return {mat:i.Material,unit:i.Unit,pend};
  }).filter(i=>i.pend>0);
  if(!items.length){ toast('Nothing pending on this order','info'); return; }
  openModal('Receive — '+po, `
    <div class="form-grid one">
      <div class="field"><label>Material <span class="req">*</span></label>
        <select id="rvMat" onchange="rvMatChanged()">
          <option value="">Select material</option>
          ${items.map(i=>`<option value="${esc(i.mat)}" data-pend="${i.pend}">${esc(i.mat)} — pending ${i.pend} ${esc(i.unit||'')}</option>`).join('')}
        </select><span class="hint" id="rvPend"></span></div>
    </div>
    <div class="form-grid">
      <div class="field"><label>Received Qty <span class="req">*</span></label><input type="number" min="0" step="any" id="rvRecv" oninput="rvSplit()"></div>
      <div class="field"><label>Received Date</label><input type="date" id="rvDate" value="${todayStr()}"></div>
      <div class="field"><label>Accepted Qty</label><input type="number" min="0" step="any" id="rvAcc"></div>
      <div class="field"><label>Rejected Qty</label><input type="number" min="0" step="any" id="rvRej"></div>
      <div class="field full"><label>Remarks</label><input id="rvRemarks" placeholder="Optional"></div>
    </div>
    <div class="modal-actions">
      <button class="btn btn-light" onclick="closeModal()">Cancel</button>
      <button class="btn btn-primary" id="rvSave" onclick="saveReceiving('${esc(po)}')">Save GRN</button>
    </div>`);
}
function rvMatChanged(){
  const opt=$('#rvMat').selectedOptions[0];
  $('#rvPend').textContent = opt&&opt.value ? 'Pending: '+opt.dataset.pend : '';
}
function rvSplit(){ const v=$('#rvRecv').value; if(v!==''){ $('#rvAcc').value=v; $('#rvRej').value=0; } }
async function saveReceiving(po){
  const mat=$('#rvMat').value; if(!mat) return toast('Select material','error');
  const recv=Number($('#rvRecv').value);
  if(!(recv>0)) return toast('Received qty must be greater than 0','error');
  let acc=$('#rvAcc').value==='' ? recv : Number($('#rvAcc').value);
  let rej=$('#rvRej').value==='' ? 0 : Number($('#rvRej').value);
  if(acc+rej!==recv) return toast('Accepted + Rejected must equal Received','error');
  const pend=Number($('#rvMat').selectedOptions[0].dataset.pend)||0;
  let allowExcess='';
  if(recv>pend){
    if(!confirm(`Only ${pend} pending. Receive ${recv-pend} extra?`)) return;
    if(!$('#rvRemarks').value.trim()) return toast('Write in Remarks why the extra material came','error');
    allowExcess='1';
  }
  const btn=$('#rvSave'); btn.disabled=true; btn.innerHTML='<span class="spinner"></span>';
  try{
    await api({action:'addReceiving',PO_No:po,Material:mat,ReceivedQty:recv,AcceptedQty:acc,RejectedQty:rej,
      ReceivedDate:$('#rvDate').value,ReceivedBy:State.user.Name,Remarks:$('#rvRemarks').value,
      AllowExcess:allowExcess});
    toast('Receiving recorded','success');
    closeModal(); await loadAll(); render();
  }catch(e){ toast(e.message,'error'); btn.disabled=false; btn.textContent='Save GRN'; }
}

/* ----- Follow-up ----- */
function openFollowUp(po){
  const types=cfgList('FollowUpTypes',['Call','Visit','Email','WhatsApp']);
  openModal('Follow-up — '+po, `
    <div class="form-grid">
      <div class="field"><label>Type</label><select id="fuType">${types.map(t=>`<option>${esc(t)}</option>`).join('')}</select></div>
      <div class="field"><label>Date</label><input type="date" id="fuDate" value="${todayStr()}"></div>
      <div class="field"><label>Spoken With</label><input id="fuWith" placeholder="Contact person"></div>
      <div class="field"><label>Next Follow-up Date</label><input type="date" id="fuNext"></div>
      <div class="field full"><label>New Promised Date (updates expected)</label><input type="date" id="fuRevised"></div>
      <div class="field full"><label>Outcome</label><input id="fuOutcome" placeholder="e.g. Dispatching tomorrow"></div>
      <div class="field full"><label>Remarks</label><textarea id="fuRemarks"></textarea></div>
    </div>
    <div class="modal-actions">
      <button class="btn btn-light" onclick="closeModal()">Cancel</button>
      <button class="btn btn-primary" id="fuSave" onclick="saveFollowUp('${esc(po)}')">Save Follow-up</button>
    </div>`);
}
async function saveFollowUp(po){
  const next=$('#fuNext').value;
  if(next && next<todayStr()) return toast('Next follow-up date must be today or later','error');
  const btn=$('#fuSave'); btn.disabled=true; btn.innerHTML='<span class="spinner"></span>';
  try{
    await api({action:'addFollowUp',PO_No:po,Type:$('#fuType').value,Date:$('#fuDate').value,
      SpokenWith:$('#fuWith').value,NextFollowUpDate:next,RevisedExpectedDate:$('#fuRevised').value,
      Outcome:$('#fuOutcome').value,Remarks:$('#fuRemarks').value});
    toast('Follow-up saved','success');
    closeModal(); await loadAll(); render();
  }catch(e){ toast(e.message,'error'); btn.disabled=false; btn.textContent='Save Follow-up'; }
}
async function changeStatus(po,status){
  if(status==='Cancelled' && !confirm('Cancel order '+po+'?')) return;
  try{ await api({action:'setStatus',PO_No:po,Status:status}); toast('Order '+status.toLowerCase(),'success'); await loadAll(); render(); }
  catch(e){ toast(e.message,'error'); }
}

/* ----- Full 360° PO detail (items + receiving + transport + follow-ups) ----- */
function openPODetail(po){
  const o=State.orders.find(x=>x.PO_No==po); if(!o){ toast('PO not found','error'); return; }
  const items=orderItemsOf(po), recs=receivingOf(po), fups=State.followups.filter(f=>f.PO_No==po);
  const cons=(State.transport||[]).filter(t=>t.PO_No==po);
  const p=orderProgress(po);
  const consHtml = cons.length ? cons.map(t=>{
    const tk=tfOf(t.ConsignmentID);
    return `<div class="po-cons">
      <div class="po-cons-head"><b>${esc(t.ConsignmentID)}</b> · ${esc(t.Transporter||'')} ${t.LR_No?`· LR ${esc(t.LR_No)}`:''} ${transitBadge(t.TransitStatus)}</div>
      <div class="po-cons-sub">${t.CurrentLocation?`📍 ${esc(t.CurrentLocation)} `:''}${t.ETA?`· ETA ${esc(t.ETA)} `:''}${t.FreightAmount?`· Freight ${money(t.FreightAmount)} (${esc(t.FreightStatus||'')})`:''}</div>
      ${tk.length?`<div class="po-cons-track">${tk.map(f=>`<div>${esc(f.Date)} — ${f.Location?esc(f.Location)+' ':''}${f.ETA?'· ETA '+esc(f.ETA)+' ':''}${f.Outcome?'· '+esc(f.Outcome):''}</div>`).join('')}</div>`:''}
    </div>`;
  }).join('') : '<div class="po-empty">No transport for this order yet.</div>';
  openModal('PO '+po, `
    <div class="po-head">
      <div class="info-line"><span>Vendor</span><span>${esc(vendorName(o.VendorID))}</span></div>
      <div class="info-line"><span>Status</span><span>${statusBadge(o.Status)}</span></div>
      <div class="info-line"><span>Order Date</span><span>${esc(o.Date)}</span></div>
      <div class="info-line"><span>Expected</span><span>${esc(o.RevisedExpectedDate||o.OriginalExpectedDate||'—')}</span></div>
      <div class="info-line"><span>Total</span><span>${money(o.TotalAmount)}</span></div>
      <div class="info-line"><span>Received</span><span>${p.received}/${p.ordered}</span></div>
      ${o.Remarks?`<div class="info-line"><span>Remarks</span><span>${esc(o.Remarks)}</span></div>`:''}
    </div>
    <h4 class="mini-head" style="margin:16px 0 8px">Items</h4>
    <table class="mini-table"><tbody>
      ${items.map(i=>{const rec=receivedQtyMaterial(po,i.Material);const pend=(Number(i.OrderedQty)||0)-rec;
        return `<tr><td>${esc(i.Material)}</td><td>${esc(i.OrderedQty)} ${esc(i.Unit||'')}</td><td>Recv ${rec}</td><td>Pend <b style="color:${pend>0?'var(--amber)':'var(--green)'}">${pend}</b></td><td class="mono">${money(i.Amount)}</td></tr>`;}).join('')}
    </tbody></table>
    ${recs.length?`<h4 class="mini-head" style="margin:16px 0 8px">Receiving</h4><table class="mini-table"><tbody>
      ${recs.map(r=>`<tr><td>${esc(r.GRN_No)}</td><td>${esc(r.Material)}</td><td>Recv ${esc(r.ReceivedQty)}</td><td>Acc ${esc(r.AcceptedQty)}/Rej ${esc(r.RejectedQty)}</td><td>${esc(r.ReceivedDate)}</td></tr>`).join('')}
    </tbody></table>`:''}
    <h4 class="mini-head" style="margin:16px 0 8px">Transport</h4>
    ${consHtml}
    ${fups.length?`<h4 class="mini-head" style="margin:16px 0 8px">Follow-ups</h4><table class="mini-table"><tbody>
      ${fups.map(f=>`<tr><td>${esc(f.Date)}</td><td>${esc(f.Type)}</td><td>${esc(f.Outcome||'')}</td><td>Next ${esc(f.NextFollowUpDate||'—')}</td></tr>`).join('')}
    </tbody></table>`:''}
    <div class="modal-actions"><button class="btn btn-primary" onclick="closeModal()">Close</button></div>`);
}
