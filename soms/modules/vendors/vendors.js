/* SOMS — Vendors + material mapping · core.js ke globals use karta hai · index.html me isi order me load */

/* =========================================================
 *  VENDORS VIEW
 * ========================================================= */
function renderVendors(){
  $('#viewRoot').innerHTML=`
    <div class="section-actions">
      <button class="btn btn-primary" onclick="openVendorForm()">+ Add Vendor</button>
      <div class="spacer"></div>
    </div>
    <div class="filters">
      <input class="search-box" id="vSearch" placeholder="Search vendor..." oninput="renderVendorTable()">
      <select id="vItem" onchange="renderVendorTable()">
        <option value="">All items</option>${materialOptions()}
      </select>
    </div>
    <div id="vItemNote" class="v-item-note"></div>
    <div class="panel"><div class="panel-body flush"><div class="table-wrap"><table>
      <thead><tr><th>ID</th><th>Name</th><th>Category</th><th>Materials &amp; Tags</th><th>Address</th><th>Phone</th><th>Terms</th><th>Status</th><th></th></tr></thead>
      <tbody id="vendorTbody"></tbody>
    </table></div></div></div>`;
  renderVendorTable();
}
const TAG_RANK = {preferred:0, approved:1, trial:2, blacklisted:9};
function vendorMapLink(v){
  const ml = String(v.MapLink||'').trim();
  if(/^https?:\/\//i.test(ml)) return ml;
  const a = String(v.Address||'').trim();
  return a ? 'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(a) : '';
}
function renderVendorTable(){
  const q=($('#vSearch')?.value||'').toLowerCase();
  const item=$('#vItem')?.value||'';
  let list=State.vendors.filter(v=>!q||String(v.Name).toLowerCase().includes(q)||String(v.Category||'').toLowerCase().includes(q));
  const mapOf=id=>State.vendorMaterials.find(m=>m.VendorID==id && m.Material==item);
  const note=$('#vItemNote');
  if(item){
    list=list.filter(v=>mapOf(v.VendorID)).sort((a,b)=>
      (TAG_RANK[String(mapOf(a.VendorID).Tag).toLowerCase()]??5) - (TAG_RANK[String(mapOf(b.VendorID).Tag).toLowerCase()]??5));
    if(note) note.innerHTML=`<b>${esc(item)}</b> — ${list.length} vendor${list.length===1?'':'s'}`;
  }else if(note) note.innerHTML='';
  const tb=$('#vendorTbody');
  if(!list.length){
    tb.innerHTML=`<tr><td colspan="9">${item
      ? emptyState('No vendor mapped to this item','Map it from the vendor\'s "Materials"')
      : emptyState('No vendors yet','Add your first vendor')}</td></tr>`;
    return;
  }
  tb.innerHTML=list.map(v=>{
    const maps=State.vendorMaterials.filter(m=>m.VendorID==v.VendorID);
    let tags;
    if(item){
      const m=mapOf(v.VendorID);
      tags=`<span class="badge ${tagClass(m.Tag)}">${esc(m.Tag)}</span>${m.LastRate?`<span class="mono v-rate">${money(m.LastRate)}</span>`:''}`
        + (maps.length>1?`<div class="v-more">+${maps.length-1} other item${maps.length>2?'s':''}</div>`:'');
    }else{
      tags=maps.length?maps.map(m=>`<span class="badge ${tagClass(m.Tag)}" style="margin:2px 3px 2px 0">${esc(m.Material)}: ${esc(m.Tag)}</span>`).join(''):'<span style="color:var(--muted)">—</span>';
    }
    const link=vendorMapLink(v);
    const addr=(v.Address||link)
      ? `${v.Address?`<div class="v-addr">${esc(v.Address)}</div>`:''}${link?`<a class="v-map" href="${esc(link)}" target="_blank" rel="noopener">📍 Map</a>`:''}`
      : '<span style="color:var(--muted)">—</span>';
    return `<tr>
      <td class="row-strong">${esc(v.VendorID)}</td><td>${esc(v.Name)}</td><td>${esc(v.Category||'')}</td>
      <td style="max-width:280px">${tags}</td><td>${addr}</td><td>${esc(v.Phone||'')}</td><td>${esc(v.PaymentTerms||'')}</td>
      <td>${v.Status==='Inactive'?'<span class="badge b-gray">Inactive</span>':'<span class="badge b-green">Active</span>'}</td>
      <td onclick="event.stopPropagation()">
        <button class="link-btn" onclick="openVendorForm('${esc(v.VendorID)}')">Edit</button>
        <button class="link-btn" onclick="openMaterialMap('${esc(v.VendorID)}')">Materials</button></td></tr>`;
  }).join('');
}
function openVendorForm(vendorId){
  const v = vendorId ? State.vendors.find(x=>x.VendorID==vendorId) : null;
  const cats=State.config.lists.VendorCategories||[]; const terms=State.config.lists.PaymentTerms||[];
  const opt=(arr,sel)=>arr.map(c=>`<option ${c===sel?'selected':''}>${esc(c)}</option>`).join('');
  openModal(v?'Edit Vendor':'Add Vendor', `
    <div class="form-grid">
      <div class="field"><label>Name <span class="req">*</span></label><input id="veName" value="${esc(v?v.Name:'')}"></div>
      <div class="field"><label>Category</label><select id="veCat"><option value="">—</option>${opt(cats,v?v.Category:'')}</select></div>
      <div class="field"><label>Contact Person</label><input id="veContact" value="${esc(v?v.Contact:'')}"></div>
      <div class="field"><label>Phone</label><input id="vePhone" maxlength="10" inputmode="numeric" placeholder="10 digits" value="${esc(v?v.Phone:'')}"></div>
      <div class="field"><label>GST</label><input id="veGst" value="${esc(v?v.GST:'')}"></div>
      <div class="field"><label>Payment Terms</label><select id="veTerms"><option value="">—</option>${opt(terms,v?v.PaymentTerms:'')}</select></div>
      <div class="field full"><label>Address</label><input id="veAddr" value="${esc(v?v.Address:'')}"></div>
      <div class="field full"><label>Map Link (optional)</label><input id="veMap" placeholder="Paste a Google Maps link — leave blank to use the address" value="${esc(v?(v.MapLink||''):'')}"></div>
      ${v?`<div class="field"><label>Status</label><select id="veStatus">
        <option ${v.Status!=='Inactive'?'selected':''}>Active</option>
        <option ${v.Status==='Inactive'?'selected':''}>Inactive</option></select></div>`:''}
    </div>
    <div class="modal-actions">
      <button class="btn btn-light" onclick="closeModal()">Cancel</button>
      <button class="btn btn-primary" id="veSave" onclick="saveVendor(${v?`'${esc(v.VendorID)}'`:''})">${v?'Save Changes':'Add Vendor'}</button>
    </div>`);
}
async function saveVendor(vendorId){
  const name=$('#veName').value.trim(); if(!name) return toast('Vendor name required','error');
  const phone=$('#vePhone').value.trim();
  if(phone && !/^\d{10}$/.test(phone)) return toast('Phone must be 10 digits','error');
  const mapLink=$('#veMap').value.trim();
  if(mapLink && !/^https?:\/\//i.test(mapLink)) return toast('Map link must start with http','error');
  const btn=$('#veSave'); btn.disabled=true; btn.innerHTML='<span class="spinner"></span>';
  const fields={Name:name,Category:$('#veCat').value,Contact:$('#veContact').value,
    Phone:phone,GST:$('#veGst').value,Address:$('#veAddr').value,PaymentTerms:$('#veTerms').value,MapLink:mapLink};
  try{
    if(vendorId){
      fields.VendorID=vendorId; fields.action='updateVendor'; fields.Status=$('#veStatus').value;
      await api(fields); toast('Vendor updated','success');
    }else{
      fields.action='addVendor'; fields.Status='Active';
      await api(fields); toast('Vendor added','success');
    }
    closeModal(); await loadAll(); render();
  }catch(e){ toast(e.message,'error'); btn.disabled=false; btn.textContent=vendorId?'Save Changes':'Add Vendor'; }
}

/* ----- Material↔Vendor mapping with tags ----- */
function openMaterialMap(vendorId){
  const v=State.vendors.find(x=>x.VendorID==vendorId);
  const maps=State.vendorMaterials.filter(m=>m.VendorID==vendorId);
  const mats=itemNames(); const tags=cfgList('VendorTags',['Preferred','Approved','Trial','Blacklisted']);
  openModal('Materials — '+(v?v.Name:vendorId), `
    ${maps.length?`<div class="map-list">
      <div class="map-row map-head"><span>Material</span><span>Tag</span><span>Last Rate</span><span>Remarks</span><span></span></div>
      ${maps.map(m=>`<div class="map-row" data-mat="${esc(m.Material)}">
        <span class="map-name">${esc(m.Material)}</span>
        <select data-mf="tag">${tags.map(t=>`<option ${t===m.Tag?'selected':''}>${esc(t)}</option>`).join('')}</select>
        <input data-mf="rate" type="number" min="0" step="any" value="${esc(m.LastRate||'')}" placeholder="Rate">
        <input data-mf="remarks" value="${esc(m.Remarks||'')}" placeholder="Note">
        <span class="map-btns">
          <button class="btn btn-light btn-sm" onclick="saveMapEdit('${esc(vendorId)}','${esc(m.Material)}',this)">Save</button>
          <button class="btn btn-danger btn-sm" onclick="deleteMap('${esc(vendorId)}','${esc(m.Material)}')">Delete</button>
        </span>
      </div>`).join('')}
    </div>`:'<div class="empty" style="padding:16px"><span class="emoji">◇</span>No materials mapped yet</div>'}
    <h4 style="margin:6px 0 10px;font-size:12px;color:var(--muted);text-transform:uppercase">Add Materials</h4>
    <div class="table-wrap"><table class="mini-table split-table">
      <thead><tr><th>Item</th><th>Tag</th><th>Last Rate</th><th>Remarks</th><th></th></tr></thead>
      <tbody id="mmBody"></tbody>
    </table></div>
    <button class="btn btn-light btn-sm" onclick="addMMRow()" style="margin-top:10px">+ Add Row</button>
    <div class="modal-actions">
      <button class="btn btn-light" onclick="closeModal()">Close</button>
      <button class="btn btn-primary" id="mmSave" onclick="saveMap('${esc(vendorId)}')">Save All</button>
    </div>`);
  mmVendor = vendorId;
  addMMRow();
}

/* ----- multi-row add: category-wise grouped dropdown ----- */
let mmVendor = '';
function mmMaterialOptions(vendorId){
  const mapped = new Set(State.vendorMaterials.filter(m=>m.VendorID==vendorId).map(m=>m.Material));
  const opt = name => `<option value="${esc(name)}" ${mapped.has(name)?'disabled':''}>${esc(name)}${mapped.has(name)?' ✓':''}</option>`;
  const items = State.items||[];
  if(!items.length) return itemNames().map(opt).join('');
  const byCat = {};
  items.forEach(i=>{ const c=i.Category||'Other'; (byCat[c]=byCat[c]||[]).push(i.Item); });
  return Object.keys(byCat).sort().map(cat=>
    `<optgroup label="${catIcon(cat)} ${esc(cat)}">${byCat[cat].sort((a,b)=>String(a).localeCompare(String(b))).map(opt).join('')}</optgroup>`
  ).join('');
}
function addMMRow(){
  const tags = cfgList('VendorTags',['Preferred','Approved','Trial','Blacklisted']);
  const tr = document.createElement('tr'); tr.className='mm-row';
  tr.innerHTML = `
    <td><select class="mm-mat"><option value="">Select item</option>${mmMaterialOptions(mmVendor)}</select></td>
    <td><select class="mm-tag">${tags.map(t=>`<option ${t==='Approved'?'selected':''}>${esc(t)}</option>`).join('')}</select></td>
    <td><input type="number" min="0" step="any" class="mm-rate" placeholder="Rate"></td>
    <td><input class="mm-rem" placeholder="Note"></td>
    <td><button class="rm" title="Remove" onclick="this.closest('tr').remove()">✕</button></td>`;
  $('#mmBody').appendChild(tr);
}
async function saveMap(vendorId){
  const list = $$('#mmBody .mm-row').map(r=>({
    Material: r.querySelector('.mm-mat').value,
    Tag:      r.querySelector('.mm-tag').value,
    LastRate: r.querySelector('.mm-rate').value,
    Remarks:  r.querySelector('.mm-rem').value
  })).filter(x=>x.Material);
  if(!list.length) return toast('Select at least one item','error');
  const seen = new Set();
  for(const x of list){
    if(seen.has(x.Material)) return toast('"'+x.Material+'" is selected twice','error');
    seen.add(x.Material);
  }
  const btn=$('#mmSave'); btn.disabled=true; btn.innerHTML='<span class="spinner"></span>';
  try{
    const r = await api({action:'addVendorMaterials', VendorID:vendorId, items:JSON.stringify(list)});
    toast(r.added+' item(s) mapped'+(r.skipped&&r.skipped.length?' · '+r.skipped.length+' already existed':''),'success');
    await loadAll(); openMaterialMap(vendorId);
    if($('#vendorTbody')) renderVendorTable();
  }catch(e){ toast(e.message,'error'); btn.disabled=false; btn.textContent='Save All'; }
}
async function saveMapEdit(vendorId, material, btn){
  const row=btn.closest('.map-row');
  const tag=row.querySelector('[data-mf="tag"]').value;
  const rate=row.querySelector('[data-mf="rate"]').value;
  const remarks=row.querySelector('[data-mf="remarks"]').value;
  btn.disabled=true; btn.innerHTML='<span class="spinner"></span>';
  try{
    await api({action:'updateVendorMaterial',VendorID:vendorId,Material:material,Tag:tag,LastRate:rate,Remarks:remarks});
    toast('Material updated','success'); await loadAll(); openMaterialMap(vendorId); renderVendorTable();
  }catch(e){ toast(e.message,'error'); btn.disabled=false; btn.textContent='Save'; }
}
async function deleteMap(vendorId, material){
  if(!confirm('Remove "'+material+'" from this vendor?')) return;
  try{
    await api({action:'deleteVendorMaterial',VendorID:vendorId,Material:material});
    toast('Material removed','success'); await loadAll(); openMaterialMap(vendorId); renderVendorTable();
  }catch(e){ toast(e.message,'error'); }
}
