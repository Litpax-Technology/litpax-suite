/* IMS — Create PO · core.js ke globals use karta hai · index.html me isi order me load */

// ── CREATE PO MODAL — openCreatePO (SELECT ALL TOGGLE ADDED) ──
async function openCreatePO() {
  const btn = document.getElementById('po-btn');
  const list = document.getElementById('po-items-list');
  list.innerHTML = `<div class="empty" style="padding:20px;"><div class="ei">⏳</div><div class="et">Loading reorder items...</div></div>`;
  document.getElementById('po-supplier').value = '';
  document.getElementById('po-exp-date').value = '';
  document.getElementById('create-po-modal').classList.add('open');

  try {
    if (!_stocks.length) _stocks = await api('getStockSummary');
    if (!_nonMovingSet) { try { await computeNonMoving(); } catch(e) {} }
    const nm = _nonMovingSet || new Set();
    const movingReorder = _stocks.filter(s => (s.status === 'Critical' || s.status === 'Reorder') && !nm.has(s.name));
    const nonMovingReorder = _stocks.filter(s => (s.status === 'Critical' || s.status === 'Reorder') && nm.has(s.name));
    const reorderItems = [...movingReorder, ...nonMovingReorder];

    if (!reorderItems.length) {
      list.innerHTML = `<div class="empty" style="padding:20px;"><div class="ei">✅</div><div class="et">No items to reorder!</div></div>`;
      if (btn) btn.disabled = true;
      return;
    }
    if (btn) btn.disabled = false;

    list.innerHTML = `
      <div style="overflow-x:auto;">
        <table style="width:100%;border-collapse:collapse;">
          <thead><tr>
            <th style="text-align:left;padding:8px 12px;font-size:10px;font-weight:700;color:var(--muted);text-transform:uppercase;letter-spacing:.7px;border-bottom:1.5px solid var(--border);background:var(--s2);">Item</th>
            <th style="padding:8px 12px;font-size:10px;font-weight:700;color:var(--muted);text-transform:uppercase;letter-spacing:.7px;border-bottom:1.5px solid var(--border);background:var(--s2);text-align:center;">Status</th>
            <th style="padding:8px 12px;font-size:10px;font-weight:700;color:var(--muted);text-transform:uppercase;letter-spacing:.7px;border-bottom:1.5px solid var(--border);background:var(--s2);text-align:center;">Current</th>
            <th style="padding:8px 12px;font-size:10px;font-weight:700;color:var(--muted);text-transform:uppercase;letter-spacing:.7px;border-bottom:1.5px solid var(--border);background:var(--s2);text-align:center;">MOQ</th>
            <th style="padding:8px 12px;font-size:10px;font-weight:700;color:var(--muted);text-transform:uppercase;letter-spacing:.7px;border-bottom:1.5px solid var(--border);background:var(--s2);text-align:center;">Order Qty</th>
            <th style="padding:8px 12px;font-size:10px;font-weight:700;color:var(--muted);text-transform:uppercase;letter-spacing:.7px;border-bottom:1.5px solid var(--border);background:var(--s2);text-align:center;">
              <div style="display:flex;flex-direction:column;align-items:center;gap:5px;">
                <span>Include</span>
                <button onclick="toggleAllPOCheckboxes()" id="po-toggle-all-btn"
                  style="font-size:10px;font-weight:700;padding:3px 10px;border-radius:12px;border:1.5px solid var(--accent);color:var(--accent);background:transparent;cursor:pointer;white-space:nowrap;line-height:1.5;transition:all .15s;">
                  ☐ Uncheck All
                </button>
              </div>
            </th>
          </tr></thead>
          <tbody>
            ${reorderItems.map(s => {
              const suggestedQty = s.stockToOrder > 0 ? s.stockToOrder : (s.moq || 0);
              const isCr = s.status === 'Critical';
              return `<tr>
                <td style="padding:10px 12px;border-bottom:1px solid var(--border);">
<div style="font-weight:600;color:var(--navy);font-size:13px;">${s.name} ${nm.has(s.name) ? '<span class="badge b-ro" style="font-size:9px;">💤 Non-Moving</span>' : ''}</div>
                  <div style="font-size:11px;color:var(--muted);margin-top:2px;">ROP: ${s.reorderPoint} | Max: ${s.maxL || 0} ${s.unit}</div>
                </td>
                <td style="padding:10px 12px;border-bottom:1px solid var(--border);text-align:center;">${stBadge(s.status)}</td>
                <td style="padding:10px 12px;border-bottom:1px solid var(--border);text-align:center;font-family:var(--mono);font-weight:700;color:${isCr?'var(--red)':'var(--orange)'};">${s.currentStock} ${s.unit}</td>
                <td style="padding:10px 12px;border-bottom:1px solid var(--border);text-align:center;font-family:var(--mono);color:var(--muted);">${s.moq || '—'}</td>
                <td style="padding:10px 12px;border-bottom:1px solid var(--border);text-align:center;">
                  <input type="number" min="1" value="${suggestedQty}" id="po-qty-${s.name.replace(/\s/g,'_')}"
                    style="width:80px;text-align:center;font-family:var(--mono);font-weight:600;font-size:13px;background:var(--s2);border:1.5px solid var(--border);border-radius:6px;padding:5px 8px;outline:none;">
                </td>
                <td style="padding:10px 12px;border-bottom:1px solid var(--border);text-align:center;">
                  <input type="checkbox" id="po-chk-${s.name.replace(/\s/g,'_')}" checked
                    style="width:16px;height:16px;cursor:pointer;accent-color:var(--accent);">
                </td>
              </tr>`;
            }).join('')}
          </tbody>
        </table>
      </div>`;
  } catch(e) { toast(e.message, 'err'); closeM('create-po-modal'); }
}

// ── SELECT ALL / UNCHECK ALL TOGGLE ──
function toggleAllPOCheckboxes() {
  const checkboxes = [...document.querySelectorAll('[id^="po-chk-"]')];
  if (!checkboxes.length) return;
  const allChecked = checkboxes.every(cb => cb.checked);
  checkboxes.forEach(cb => { cb.checked = !allChecked; });
  const btn = document.getElementById('po-toggle-all-btn');
  if (btn) btn.textContent = allChecked ? '☑ Select All' : '☐ Uncheck All';
}

// ── MANUAL PO ITEM ──
let _sbInOpen  = false;
let _sbOutOpen = false;
let _sbInData  = [];
let _manualPOItems = [];

function addManualPOItem() {
  const list = document.getElementById('po-items-list');
  const manualDiv = document.getElementById('po-manual-section');
  
  if (!manualDiv) {
    const div = document.createElement('div');
    div.id = 'po-manual-section';
    div.style.cssText = 'margin-top:14px;border-top:1px solid var(--border);padding-top:12px;';
    div.innerHTML = `
      <div style="font-size:11px;font-weight:700;color:var(--muted);text-transform:uppercase;letter-spacing:.7px;margin-bottom:10px;">Manual Items</div>
      <div id="po-manual-rows"></div>
      <button class="btn bg bsm" style="margin-top:8px;" onclick="addManualPORow()">+ Add Another</button>
    `;
    list.appendChild(div);
    addManualPORow();
  } else {
    addManualPORow();
  }
}

function addManualPORow() {
  const container = document.getElementById('po-manual-rows');
  if (!container) return;
  const idx = container.children.length;
  const catOpts = _config.catOrder.map(c => `<option value="${c}">${c}</option>`).join('');
  const row = document.createElement('div');
  row.style.cssText = 'display:grid;grid-template-columns:1fr 1fr 80px 36px;gap:8px;margin-bottom:8px;align-items:center;';
  row.innerHTML = `
    <select class="inp" id="po-manual-cat-${idx}" style="font-size:12px;" onchange="filterManualPOItems(${idx})">
      <option value="">-- Category --</option>
      ${catOpts}
    </select>
    <select class="inp" id="po-manual-item-${idx}" style="font-size:12px;">
      <option value="">-- Select Category first --</option>
    </select>
    <input type="number" class="inp" id="po-manual-qty-${idx}" placeholder="Qty" min="1" style="font-size:12px;text-align:center;">
    <button class="btn brd bsm" onclick="this.parentElement.remove()" style="padding:5px 8px;">✕</button>
  `;
  container.appendChild(row);
}

function filterManualPOItems(idx) {
  const cat = document.getElementById('po-manual-cat-'+idx).value;
  const sel = document.getElementById('po-manual-item-'+idx);
  sel.innerHTML = '<option value="">-- Select Item --</option>';
  if (!cat) return;
  const src = _stocks.length ? _stocks : _items;
  src.filter(s => s.cat === cat).forEach(s => {
    const o = document.createElement('option');
    o.value = s.name; o.textContent = s.name;
    sel.appendChild(o);
  });
}
