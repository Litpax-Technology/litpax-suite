/* SOMS — Masters · core.js ke globals use karta hai · index.html me isi order me load */

/* =========================================================
 *  MASTERS  (manage Config lists: items, units, etc.)
 * ========================================================= */
const MASTER_GROUPS = [
  {key:'ItemCategories',   title:'Item Categories'},
  {key:'Units',            title:'Units'},
  {key:'VendorCategories', title:'Vendor Categories'},
  {key:'PaymentTerms',     title:'Payment Terms'},
  {key:'VendorTags',       title:'Vendor Tags'},
  {key:'FollowUpTypes',    title:'Follow-up Types'},
  {key:'Transporters',     title:'Transporters'}
];
function renderMasters(){
  const items=[...(State.items||[])].sort((a,b)=>String(a.Category).localeCompare(String(b.Category))||String(a.Item).localeCompare(String(b.Item)));
  const byCat={}; items.forEach(i=>{ const c=i.Category||'Other'; (byCat[c]=byCat[c]||[]).push(i); });
  $('#viewRoot').innerHTML = `
    <div class="section-actions"><button class="btn btn-primary" onclick="openItemForm()">+ Add Item</button>
      <button class="btn btn-light" onclick="syncFromIMS()">⟳ Sync from IMS</button>
      <div class="spacer"></div></div>
    <div class="panel">
      <div class="panel-head"><h3>Items</h3><span class="stat-hint">${items.length} item${items.length===1?'':'s'}</span></div>
      <div class="panel-body">
        ${items.length ? Object.keys(byCat).sort().map(cat=>`
          <div class="item-cat-group">
            <div class="item-cat-label">${catIcon(cat)} ${esc(cat)} <span style="color:var(--muted)">· ${byCat[cat].length}</span></div>
            <div class="master-chips">
              ${byCat[cat].map(i=>`<span class="master-chip">
                <span>${esc(i.Item)}${i.Unit?` <em style="color:var(--muted);font-style:normal">· ${esc(i.Unit)}</em>`:''}</span>
                <button title="Edit" data-i="${esc(i.Item)}" onclick="openItemForm(this.dataset.i)">✎</button>
                <button title="Delete" data-i="${esc(i.Item)}" onclick="deleteItemMaster(this.dataset.i)">✕</button>
              </span>`).join('')}
            </div>
          </div>`).join('') : emptyState('No items yet','Click "+ Add Item" to create your first item')}
      </div>
    </div>
    <p class="masters-note">Below lists feed the dropdowns across the app. Changes save to the Config sheet instantly.</p>
    ${MASTER_GROUPS.map(masterPanel).join('')}`;
  staffPanelMount();   // Admin → Staff (SomsStaff)
}

let itemFormCat='';
function openItemForm(itemName){
  const editing = itemName ? (State.items||[]).find(x=>x.Item==itemName) : null;
  itemFormCat = editing ? (editing.Category||'') : '';
  const cats = State.config.lists.ItemCategories || [];
  const units = State.config.lists.Units || [];
  openModal(editing?'Edit Item':'Add Item', `
    <p class="mini-head">Step 1 — Category <span class="req">*</span></p>
    <div class="cat-grid" id="catGrid">
      ${cats.map(c=>`<button type="button" class="cat-card ${c===itemFormCat?'sel':''}" data-c="${esc(c)}" onclick="pickCat(this)">${catIcon(c)} ${esc(c)}</button>`).join('')}
    </div>
    <p class="mini-head" style="margin-top:20px">Step 2 — Details</p>
    <div class="form-grid">
      <div class="field"><label>Item Name <span class="req">*</span></label><input id="itName" value="${editing?esc(editing.Item):''}"></div>
      <div class="field"><label>Unit</label><select id="itUnit"><option value="">—</option>${units.map(u=>`<option ${editing&&editing.Unit===u?'selected':''}>${esc(u)}</option>`).join('')}</select></div>
    </div>
    <div class="modal-actions">
      <button class="btn btn-light" onclick="closeModal()">Cancel</button>
      <button class="btn btn-primary" id="itSave" onclick="saveItem(${editing?`'${esc(editing.Item)}'`:''})">Save Item</button>
    </div>`);
}
function pickCat(btn){ itemFormCat=btn.dataset.c; $$('#catGrid .cat-card').forEach(b=>b.classList.remove('sel')); btn.classList.add('sel'); }
async function saveItem(oldName){
  const name=$('#itName').value.trim(); const unit=$('#itUnit').value;
  if(!itemFormCat) return toast('Select a category','error');
  if(!name) return toast('Item name required','error');
  const btn=$('#itSave'); btn.disabled=true; btn.innerHTML='<span class="spinner"></span>';
  try{
    if(oldName) await api({action:'updateItem',old:oldName,Item:name,Category:itemFormCat,Unit:unit});
    else await api({action:'addItem',Item:name,Category:itemFormCat,Unit:unit});
    toast(oldName?'Item updated':'Item added','success');
    closeModal(); await loadAll(); renderMasters();
  }catch(e){ toast(e.message,'error'); btn.disabled=false; btn.textContent='Save Item'; }
}
async function deleteItemMaster(name){
  if(!confirm('Delete "'+name+'"?')) return;
  try{ await api({action:'deleteItem',Item:name}); toast('Item deleted','success'); await loadAll(); renderMasters(); }
  catch(e){ toast(e.message,'error'); }
}
function masterPanel(g){
  const items = State.config.lists[g.key] || [];
  return `<div class="panel">
    <div class="panel-head"><h3>${g.title}</h3><span class="stat-hint">${items.length} item${items.length===1?'':'s'}</span></div>
    <div class="panel-body">
      <div class="master-chips">
        ${items.length ? items.map(v=>`<span class="master-chip">
            <span>${esc(v)}</span>
            <button title="Edit" onclick="editMaster('${g.key}',this)" data-v="${esc(v)}">✎</button>
            <button title="Delete" onclick="deleteMaster('${g.key}',this)" data-v="${esc(v)}">✕</button>
          </span>`).join('') : '<span class="stat-hint">None yet</span>'}
      </div>
      <div class="master-add">
        <input id="add_${g.key}" placeholder="Add new…" onkeydown="if(event.key==='Enter')addMaster('${g.key}')">
        <button class="btn btn-light btn-sm" onclick="addMaster('${g.key}')">+ Add</button>
      </div>
    </div>
  </div>`;
}
async function addMaster(list){
  const inp=$('#add_'+list); const value=inp.value.trim();
  if(!value) return;
  inp.disabled=true;
  try{ await api({action:'addConfigItem',list,value}); toast('Added','success'); await loadAll(); renderMasters(); }
  catch(e){ toast(e.message,'error'); inp.disabled=false; }
}
async function editMaster(list, btn){
  const oldV=btn.dataset.v;
  const nv=prompt('Rename "'+oldV+'" to:', oldV); if(nv===null) return;
  const value=nv.trim(); if(!value || value===oldV) return;
  try{ await api({action:'updateConfigItem',list,old:oldV,value}); toast('Updated','success'); await loadAll(); renderMasters(); }
  catch(e){ toast(e.message,'error'); }
}
async function deleteMaster(list, btn){
  const value=btn.dataset.v;
  if(!confirm('Delete "'+value+'"?')) return;
  try{ await api({action:'deleteConfigItem',list,value}); toast('Deleted','success'); await loadAll(); renderMasters(); }
  catch(e){ toast(e.message,'error'); }
}
