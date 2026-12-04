/* SOMS — Transport (consignments, tracking, freight) · core.js ke globals use karta hai · index.html me isi order me load */

/* =========================================================
 *  TRANSPORT  (consignments + freight settlement)
 * ========================================================= */
function freightBadge(s){
  return s==='Paid'
    ? '<span class="badge b-green">Paid</span>'
    : '<span class="badge b-amber">Pending</span>';
}
const TRANSIT_STATUS = ['In Transit','Out for Delivery','Arrived','Delayed'];
function transitBadge(s){
  if(!s) return '<span class="badge b-gray">—</span>';
  const map={'In Transit':'b-blue','Out for Delivery':'b-amber','Arrived':'b-green','Delayed':'b-red'};
  return `<span class="badge ${map[s]||'b-gray'}">${esc(s)}</span>`;
}
function tfOf(id){ return (State.transportFollowups||[]).filter(f=>f.ConsignmentID==id)
  .sort((a,b)=>String(b.TFUID).localeCompare(String(a.TFUID))); }
function trackingDue(){
  // consignments not Arrived, whose latest next-follow-up date is today or past
  return (State.transport||[]).filter(c=>{
    if(c.TransitStatus==='Arrived') return false;
    const fs=tfOf(c.ConsignmentID).filter(f=>f.NextFollowUpDate);
    if(!fs.length) return false;
    return String(fs[0].NextFollowUpDate) <= todayStr();
  });
}
function renderTransport(){
  const list=State.transport||[];
  const inTransit=list.filter(c=>c.TransitStatus && c.TransitStatus!=='Arrived').length;
  const arrived=list.filter(c=>c.TransitStatus==='Arrived').length;
  const dueCount=trackingDue().length;

  $('#viewRoot').innerHTML=`
    <div class="stat-grid">
      ${statCard('Consignments', list.length, 'All inbound', '', 0)}
      ${statCard('In Transit', inTransit, 'Not yet arrived', inTransit?'warn':'good', 1)}
      ${statCard('Tracking Due', dueCount, 'Follow-up due', dueCount?'danger':'good', 2)}
      ${statCard('Arrived', arrived, 'Delivered', 'good', 3)}
    </div>
    <div class="section-actions">
      <button class="btn btn-primary" onclick="openConsignment()">+ Add Consignment</button><div class="spacer"></div>
    </div>
    <div class="filters">
      <input class="search-box" id="tSearch" placeholder="Search LR / PO / vehicle..." oninput="renderTransportTable()">
      <select id="tTransporter" onchange="renderTransportTable()">
        <option value="">All transporters</option>
        ${(State.config.lists.Transporters||[]).map(t=>`<option>${esc(t)}</option>`).join('')}
      </select>
      <select id="tTransit" onchange="renderTransportTable()">
        <option value="">All transit</option>${TRANSIT_STATUS.map(s=>`<option>${esc(s)}</option>`).join('')}
      </select>
      <select id="tStatus" onchange="renderTransportTable()">
        <option value="">All freight</option><option>Pending</option><option>Paid</option>
      </select>
    </div>
    <div class="panel"><div class="panel-body flush"><div class="table-wrap"><table>
      <thead><tr><th>ID</th><th>Date</th><th>PO No</th><th>Transporter</th><th>LR No</th><th>Transit</th><th>Location / ETA</th><th>Freight</th><th>Payment</th><th></th></tr></thead>
      <tbody id="transportTbody"></tbody>
    </table></div></div></div>`;
  animateCounts();
  renderTransportTable();
}
function renderTransportTable(){
  const q=($('#tSearch')?.value||'').toLowerCase();
  const ft=$('#tTransporter')?.value||''; const fs=$('#tStatus')?.value||''; const ftr=$('#tTransit')?.value||'';
  let list=[...(State.transport||[])].sort((a,b)=>String(b.ConsignmentID).localeCompare(String(a.ConsignmentID)));
  list=list.filter(c=>{
    const okQ=!q||[c.LR_No,c.PO_No,c.VehicleNo,c.Transporter].some(v=>String(v||'').toLowerCase().includes(q));
    return okQ && (!ft||c.Transporter===ft) && (!fs||c.FreightStatus===fs) && (!ftr||c.TransitStatus===ftr);
  });
  const tb=$('#transportTbody');
  if(!list.length){ tb.innerHTML=`<tr><td colspan="10">${emptyState('No consignments yet','Add your first inbound consignment')}</td></tr>`; return; }
  const _t=list.length;
  tb.innerHTML=list.slice(0,PAGE_SIZE).map(c=>{
    const loc=c.CurrentLocation?esc(c.CurrentLocation):'';
    const eta=c.ETA?`<span style="color:var(--muted)">ETA ${esc(c.ETA)}</span>`:'';
    const locEta=(loc||eta)?`${loc}${loc&&eta?' · ':''}${eta}`:'—';
    return `<tr>
      <td class="row-strong">${esc(c.ConsignmentID)}</td>
      <td>${esc(c.Date)}</td><td>${esc(c.PO_No||'—')}</td><td>${esc(c.Transporter||'')}</td>
      <td>${esc(c.LR_No||'')}</td>
      <td>${transitBadge(c.TransitStatus)}</td>
      <td style="font-size:12.5px">${locEta}</td>
      <td class="mono">${c.FreightAmount?money(c.FreightAmount):'—'}</td>
      <td>${freightBadge(c.FreightStatus)}</td>
      <td>
        <button class="btn btn-light btn-sm" onclick="openTracking('${esc(c.ConsignmentID)}')">Track</button>
        ${(c.FreightPaidBy==='Litpax'&&c.FreightStatus!=='Paid')?`<button class="link-btn" onclick="markFreightPaid('${esc(c.ConsignmentID)}')">Paid</button>`:''}
        <button class="link-btn" onclick="openConsignment('${esc(c.ConsignmentID)}')">Edit</button>
        <button class="link-btn" onclick="deleteConsignmentUI('${esc(c.ConsignmentID)}')">Delete</button>
      </td></tr>`;
  }).join('')+capNote(_t,10);
}

/* ----- Consignment tracking (follow-ups: kaha pahuncha / kab aayega) ----- */
function openTracking(id){
  const c=(State.transport||[]).find(x=>x.ConsignmentID==id);
  const hist=tfOf(id);
  const types=cfgList('FollowUpTypes',['Call','WhatsApp','Email']);
  openModal('Tracking — '+id+(c&&c.Transporter?` · ${c.Transporter}`:''), `
    ${c?`<div class="track-summary">
      <span>Transit: ${transitBadge(c.TransitStatus)}</span>
      ${c.CurrentLocation?`<span>Location: <b>${esc(c.CurrentLocation)}</b></span>`:''}
      ${c.ETA?`<span>ETA: <b>${esc(c.ETA)}</b></span>`:''}
    </div>`:''}
    ${hist.length?`<div class="track-timeline">
      ${hist.map(f=>`<div class="track-item">
        <div class="track-dot"></div>
        <div class="track-body">
          <div class="track-line"><b>${esc(f.Date)}</b> · ${esc(f.Type)} ${f.TransitStatus?transitBadge(f.TransitStatus):''}</div>
          ${f.Location?`<div>📍 ${esc(f.Location)}${f.ETA?` · ETA ${esc(f.ETA)}`:''}</div>`:(f.ETA?`<div>ETA ${esc(f.ETA)}</div>`:'')}
          ${f.Outcome?`<div>${esc(f.Outcome)}</div>`:''}
          ${f.SpokenWith?`<div style="color:var(--muted)">Spoke with ${esc(f.SpokenWith)}</div>`:''}
          ${f.NextFollowUpDate?`<div style="color:var(--muted)">Next: ${esc(f.NextFollowUpDate)}</div>`:''}
        </div>
      </div>`).join('')}
    </div>`:'<div class="empty" style="padding:14px"><span class="emoji">◔</span>No tracking updates yet</div>'}
    <h4 class="mini-head" style="margin:18px 0 10px">Add Update</h4>
    <div class="form-grid">
      <div class="field"><label>Type</label><select id="tkType">${types.map(t=>`<option>${esc(t)}</option>`).join('')}</select></div>
      <div class="field"><label>Date</label><input type="date" id="tkDate" value="${todayStr()}"></div>
      <div class="field"><label>Current Location</label><input id="tkLoc" placeholder="e.g. Delhi hub"></div>
      <div class="field"><label>ETA (expected arrival)</label><input type="date" id="tkETA"></div>
      <div class="field"><label>Transit Status</label><select id="tkStatus">
        <option value="">—</option>${TRANSIT_STATUS.map(s=>`<option ${c&&c.TransitStatus===s?'selected':''}>${esc(s)}</option>`).join('')}</select></div>
      <div class="field"><label>Spoken With</label><input id="tkWith" placeholder="Transporter contact"></div>
      <div class="field"><label>Next Follow-up Date</label><input type="date" id="tkNext"></div>
      <div class="field"><label>Outcome</label><input id="tkOutcome" placeholder="e.g. Dispatched, reaching tomorrow"></div>
      <div class="field full"><label>Remarks</label><input id="tkRemarks"></div>
    </div>
    <div class="modal-actions">
      <button class="btn btn-light" onclick="closeModal()">Close</button>
      <button class="btn btn-primary" id="tkSave" onclick="saveTracking('${esc(id)}')">Save Update</button>
    </div>`);
}
async function saveTracking(id){
  const next=$('#tkNext').value;
  if(next && next<todayStr()) return toast('Next follow-up date must be today or later','error');
  const btn=$('#tkSave'); btn.disabled=true; btn.innerHTML='<span class="spinner"></span>';
  try{
    await api({action:'addTransportFollowUp',ConsignmentID:id,Type:$('#tkType').value,Date:$('#tkDate').value,
      Location:$('#tkLoc').value,ETA:$('#tkETA').value,TransitStatus:$('#tkStatus').value,SpokenWith:$('#tkWith').value,
      NextFollowUpDate:next,Outcome:$('#tkOutcome').value,Remarks:$('#tkRemarks').value});
    toast('Tracking updated','success');
    await loadAll(); openTracking(id); render();
  }catch(e){ toast(e.message,'error'); btn.disabled=false; btn.textContent='Save Update'; }
}
function openConsignment(id, prefillPO){
  const c = id ? (State.transport||[]).find(x=>x.ConsignmentID==id) : null;
  const transporters=State.config.lists.Transporters||[];
  const openOrders=[...State.orders].sort((a,b)=>String(b.PO_No).localeCompare(String(a.PO_No)));
  const tOpt=(sel)=>transporters.map(t=>`<option ${t===sel?'selected':''}>${esc(t)}</option>`).join('');
  openModal(c?'Edit Consignment':'Add Consignment', `
    <div class="form-grid">
      <div class="field"><label>PO No</label>
        <select id="cgPO"><option value="">— (optional)</option>
          ${openOrders.map(o=>`<option value="${esc(o.PO_No)}" ${(c&&c.PO_No==o.PO_No)||(!c&&prefillPO===o.PO_No)?'selected':''}>${esc(o.PO_No)} · ${esc(vendorName(o.VendorID))}</option>`).join('')}
        </select></div>
      <div class="field"><label>Date</label><input type="date" id="cgDate" value="${c?esc(c.Date):todayStr()}"></div>
      <div class="field"><label>Transporter <span class="req">*</span></label>
        <select id="cgTransporter"><option value="">Select</option>${tOpt(c?c.Transporter:'')}</select>
        <button type="button" class="link-btn add-inline-btn" onclick="showAddTransporter(this)">+ New transporter</button></div>
      <div class="field"><label>LR / Docket No</label><input id="cgLR" value="${c?esc(c.LR_No):''}"></div>
      <div class="field"><label>Vehicle No</label><input id="cgVehicle" value="${c?esc(c.VehicleNo):''}"></div>
      <div class="field"><label>Packages</label><input type="number" min="0" id="cgPkgs" value="${c?esc(c.Packages):''}"></div>
      <div class="field"><label>Weight (kg)</label><input type="number" min="0" step="any" id="cgWeight" value="${c?esc(c.Weight):''}"></div>
      <div class="field"><label>Freight Amount</label><input type="number" min="0" step="any" id="cgFreight" value="${c?esc(c.FreightAmount):''}"></div>
      <div class="field"><label>Freight Paid By</label>
        <select id="cgPaidBy">
          <option value="">—</option>
          <option ${c&&c.FreightPaidBy==='Litpax'?'selected':''}>Litpax</option>
          <option ${c&&c.FreightPaidBy==='Vendor'?'selected':''}>Vendor</option>
        </select></div>
      <div class="field"><label>Freight Status</label>
        <select id="cgStatus" onchange="cgStatusChanged()">
          <option ${c&&c.FreightStatus==='Pending'?'selected':''}>Pending</option>
          <option ${c&&c.FreightStatus==='Paid'?'selected':''}>Paid</option>
        </select></div>
      <div class="field" id="cgPaidDateWrap" style="${c&&c.FreightStatus==='Paid'?'':'display:none'}">
        <label>Paid Date</label><input type="date" id="cgPaidDate" value="${c&&c.PaidDate?esc(c.PaidDate):todayStr()}"></div>
      <div class="field full"><label>Remarks</label><input id="cgRemarks" value="${c?esc(c.Remarks):''}"></div>
    </div>
    <div class="modal-actions">
      <button class="btn btn-light" onclick="closeModal()">Cancel</button>
      <button class="btn btn-primary" id="cgSave" onclick="saveConsignment(${c?`'${esc(c.ConsignmentID)}'`:''})">${c?'Save Changes':'Add Consignment'}</button>
    </div>`);
}
function cgStatusChanged(){ $('#cgPaidDateWrap').style.display = $('#cgStatus').value==='Paid' ? '' : 'none'; }
function showAddTransporter(btn){
  const wrap=btn.parentNode;
  if(wrap.querySelector('.inline-add')) { wrap.querySelector('.inline-add input').focus(); return; }
  const div=document.createElement('div');
  div.className='inline-add';
  div.innerHTML=`<input placeholder="New transporter name" onkeydown="if(event.key==='Enter'){event.preventDefault();addTransporterInline(this.nextElementSibling);}">
    <button type="button" class="btn btn-light btn-sm" onclick="addTransporterInline(this)">Add</button>`;
  wrap.appendChild(div);
  div.querySelector('input').focus();
}
async function addTransporterInline(btn){
  const inp=btn.parentNode.querySelector('input');
  const name=inp.value.trim(); if(!name) return;
  btn.disabled=true;
  try{
    await api({action:'addConfigItem',list:'Transporters',value:name});
    (State.config.lists.Transporters=State.config.lists.Transporters||[]).push(name);
    const sel=$('#cgTransporter');
    if(![...sel.options].some(o=>o.value===name)) sel.add(new Option(name,name));
    sel.value=name;
    btn.parentNode.remove();
    toast('Transporter added','success');
  }catch(e){ toast(e.message,'error'); btn.disabled=false; }
}
async function saveConsignment(id){
  const transporter=$('#cgTransporter').value;
  if(!transporter) return toast('Select a transporter','error');
  const status=$('#cgStatus').value;
  const fields={
    Date:$('#cgDate').value, PO_No:$('#cgPO').value, Transporter:transporter,
    LR_No:$('#cgLR').value, VehicleNo:$('#cgVehicle').value, Packages:$('#cgPkgs').value,
    Weight:$('#cgWeight').value, FreightAmount:$('#cgFreight').value, FreightPaidBy:$('#cgPaidBy').value,
    FreightStatus:status, PaidDate: status==='Paid' ? $('#cgPaidDate').value : '', Remarks:$('#cgRemarks').value
  };
  const btn=$('#cgSave'); btn.disabled=true; btn.innerHTML='<span class="spinner"></span>';
  try{
    if(id){ fields.ConsignmentID=id; fields.action='updateConsignment'; await api(fields); toast('Consignment updated','success'); }
    else { fields.action='addConsignment'; await api(fields); toast('Consignment added','success'); }
    closeModal(); await loadAll(); render();
  }catch(e){ toast(e.message,'error'); btn.disabled=false; btn.textContent=id?'Save Changes':'Add Consignment'; }
}
async function markFreightPaid(id){
  try{ await api({action:'updateConsignment',ConsignmentID:id,FreightStatus:'Paid',PaidDate:todayStr()});
    toast('Freight marked paid','success'); await loadAll(); render(); }
  catch(e){ toast(e.message,'error'); }
}
async function deleteConsignmentUI(id){
  if(!confirm('Delete consignment '+id+'?')) return;
  try{ await api({action:'deleteConsignment',ConsignmentID:id}); toast('Deleted','success'); await loadAll(); render(); }
  catch(e){ toast(e.message,'error'); }
}

/* ----- Tracking view (all consignment follow-ups) ----- */
function renderTracking(){
  const full=[...(State.transportFollowups||[])].sort((a,b)=>String(b.TFUID).localeCompare(String(a.TFUID)));
  const all=full.slice(0,PAGE_SIZE);
  const due=trackingDue();
  $('#viewRoot').innerHTML=`
    ${due.length?`<div class="panel"><div class="panel-head"><h3>⏰ Tracking Due</h3></div>
      <div class="panel-body flush"><div class="table-wrap"><table>
      <thead><tr><th>Consignment</th><th>Transporter</th><th>Transit</th><th>Location / ETA</th><th></th></tr></thead>
      <tbody>${due.map(c=>`<tr>
        <td class="row-strong">${esc(c.ConsignmentID)}</td><td>${esc(c.Transporter||'')}</td>
        <td>${transitBadge(c.TransitStatus)}</td>
        <td>${c.CurrentLocation?esc(c.CurrentLocation):''}${c.ETA?` · ETA ${esc(c.ETA)}`:''}</td>
        <td><button class="btn btn-light btn-sm" onclick="openTracking('${esc(c.ConsignmentID)}')">Track</button></td></tr>`).join('')}</tbody>
      </table></div></div></div>`:''}
    <div class="panel"><div class="panel-head"><h3>All Tracking Updates</h3></div>
      <div class="panel-body flush">${all.length?`<div class="table-wrap"><table>
      <thead><tr><th>Date</th><th>Consignment</th><th>Type</th><th>Location</th><th>ETA</th><th>Transit</th><th>Next</th><th></th></tr></thead>
      <tbody>${all.map(f=>`<tr>
        <td>${esc(f.Date)}</td><td class="row-strong">${esc(f.ConsignmentID)}</td>
        <td><span class="badge b-blue">${esc(f.Type)}</span></td>
        <td>${esc(f.Location||'')}</td><td>${esc(f.ETA||'')}</td>
        <td>${f.TransitStatus?transitBadge(f.TransitStatus):'—'}</td>
        <td>${esc(f.NextFollowUpDate||'—')}</td>
        <td><button class="link-btn" onclick="openTracking('${esc(f.ConsignmentID)}')">Open</button></td></tr>`).join('')}${capNote(full.length,8)}</tbody>
      </table></div>`:emptyState('No tracking updates yet','Open a consignment and add an update')}</div></div>`;
}

/* ----- Freight view (settlement / payments) ----- */
function renderFreight(){
  const list=(State.transport||[]).filter(c=>Number(c.FreightAmount)>0);
  const ours=list.filter(c=>c.FreightPaidBy==='Litpax');
  const pending=ours.filter(c=>c.FreightStatus!=='Paid').reduce((a,c)=>a+(Number(c.FreightAmount)||0),0);
  const paidMonth=ours.filter(c=>c.FreightStatus==='Paid'&&String(c.PaidDate||'').slice(0,7)===todayStr().slice(0,7)).reduce((a,c)=>a+(Number(c.FreightAmount)||0),0);
  const pendCount=ours.filter(c=>c.FreightStatus!=='Paid').length;
  $('#viewRoot').innerHTML=`
    <div class="stat-grid">
      ${statCard('Freight Pending', money(pending), 'Litpax to pay', pending?'warn':'good',0)}
      ${statCard('To-Pay Count', pendCount, 'Unsettled (Litpax)', pendCount?'danger':'good',1)}
      ${statCard('Paid This Month', money(paidMonth), 'Freight settled','good',2)}
    </div>
    <div class="filters">
      <select id="frStatus" onchange="renderFreightTable()"><option value="">All status</option><option>Pending</option><option>Paid</option></select>
      <select id="frBy" onchange="renderFreightTable()"><option value="">All payers</option><option>Litpax</option><option>Vendor</option></select>
    </div>
    <div class="panel"><div class="panel-body flush"><div class="table-wrap"><table>
      <thead><tr><th>Consignment</th><th>Date</th><th>Transporter</th><th>PO</th><th>Freight</th><th>Paid By</th><th>Status</th><th>Paid Date</th><th></th></tr></thead>
      <tbody id="freightTbody"></tbody></table></div></div></div>`;
  animateCounts(); renderFreightTable();
}
function renderFreightTable(){
  const fs=$('#frStatus')?.value||''; const fb=$('#frBy')?.value||'';
  let list=(State.transport||[]).filter(c=>Number(c.FreightAmount)>0)
    .sort((a,b)=>String(b.ConsignmentID).localeCompare(String(a.ConsignmentID)))
    .filter(c=>(!fs||c.FreightStatus===fs)&&(!fb||c.FreightPaidBy===fb));
  const tb=$('#freightTbody');
  if(!list.length){ tb.innerHTML=`<tr><td colspan="9">${emptyState('No freight records yet','')}</td></tr>`; return; }
  const _t=list.length;
  tb.innerHTML=list.slice(0,PAGE_SIZE).map(c=>`<tr>
    <td class="row-strong">${esc(c.ConsignmentID)}</td><td>${esc(c.Date)}</td><td>${esc(c.Transporter||'')}</td>
    <td>${esc(c.PO_No||'—')}</td><td class="mono">${money(c.FreightAmount)}</td><td>${esc(c.FreightPaidBy||'—')}</td>
    <td>${freightBadge(c.FreightStatus)}</td><td>${esc(c.PaidDate||'—')}</td>
    <td>${(c.FreightPaidBy==='Litpax'&&c.FreightStatus!=='Paid')?`<button class="btn btn-light btn-sm" onclick="markFreightPaid('${esc(c.ConsignmentID)}')">Mark Paid</button>`:''}</td></tr>`).join('')+capNote(_t,9);
}
