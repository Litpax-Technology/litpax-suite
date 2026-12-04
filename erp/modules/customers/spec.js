/* ERP — Battery spec (customer-wise) · core.js ke globals (user, API, nav…) use karta hai · erp/app.html me isi order me load */

// ========== BATTERY SPEC (customer-wise, sheet-driven columns) ==========
// Columns yahan hardcode NAHI — GAS BatterySpec sheet ke header se aate hain.
// Naya column chahiye? Sheet me "Customer Name" ke baad, "Updated By" se pehle header add kar do.
let currentSpecCust = '';
let currentSpecColumns = [];

function openBatterySpec(custName) {
  currentSpecCust = custName;
  currentSpecColumns = [];
  document.getElementById('batterySpecTitle').textContent = '🔋 ' + custName + ' — Battery Spec';
  document.getElementById('specStatus').style.display = 'none';
  document.getElementById('specThead').innerHTML = '';
  document.getElementById('specTbody').innerHTML =
    `<tr><td><div class="loading"><div class="spin"></div></div></td></tr>`;
  openModal('batterySpecModal');
  loadBatterySpec(custName);
}

function loadBatterySpec(custName) {
  api({ action: 'getBatterySpec', customerName: custName }, r => {
    currentSpecColumns = (r.success && r.columns) ? r.columns : [];
    if (!currentSpecColumns.length) {
      document.getElementById('specThead').innerHTML = '';
      document.getElementById('specTbody').innerHTML =
        `<tr><td style="padding:16px;color:var(--error);font-size:12px;">No column headers found — check the BatterySpec sheet</td></tr>`;
      return;
    }
    document.getElementById('specThead').innerHTML =
      '<tr>' + currentSpecColumns.map(c => `<th>${c}</th>`).join('') + '<th style="width:44px;"></th></tr>';
    document.getElementById('specTbody').innerHTML = '';
    const rows = (r.success && r.data) ? r.data : [];
    if (!rows.length) { addSpecRow(); return; }
    rows.forEach(row => addSpecRow(row));
  });
}

function addSpecRow(values) {
  values = values || {};
  if (!currentSpecColumns.length) return;
  const tb = document.getElementById('specTbody');
  const tr = document.createElement('tr');
  tr.innerHTML = currentSpecColumns.map(c =>
    `<td><input class="form-control" data-col="${c}" value="${(values[c] || '').toString().replace(/"/g, '&quot;')}" placeholder="${c}" style="font-size:12px;padding:5px 8px;"></td>`
  ).join('') +
  `<td style="text-align:center;"><button class="btn btn-sm btn-danger" onclick="this.closest('tr').remove()" title="Remove">✕</button></td>`;
  tb.appendChild(tr);
}

function collectSpecRows() {
  const rows = [];
  document.querySelectorAll('#specTbody tr').forEach(tr => {
    const obj = {}; let any = false;
    tr.querySelectorAll('input[data-col]').forEach(inp => {
      const v = inp.value.trim();
      obj[inp.dataset.col] = v;
      if (v) any = true;
    });
    if (any) rows.push(obj);
  });
  return rows;
}

function saveBatterySpec() {
  const btn = document.getElementById('specSaveBtn');
  const status = document.getElementById('specStatus');
  const rows = collectSpecRows();
  if (btn) { btn.disabled = true; btn.textContent = 'Saving...'; }
  api({ action: 'saveBatterySpec', customerName: currentSpecCust, rows: JSON.stringify(rows), 'Added By': user.name || '' }, r => {
    if (btn) { btn.disabled = false; btn.textContent = '💾 Save Spec'; }
    if (r.success) {
      toast('Battery spec saved!');
      status.style.display = 'block'; status.style.color = 'var(--success)'; status.textContent = '✅ Saved ' + rows.length + ' row(s)';
    } else {
      toast(r.message || 'Save failed', 'e');
      status.style.display = 'block'; status.style.color = 'var(--error)'; status.textContent = '❌ ' + (r.message || 'Failed');
    }
  });
}

// ---- Column editor (headings rename/add/delete) ----
function openSpecColumns() {
  const list = document.getElementById('specColsList');
  // Jo abhi table me dikh rahe hain (server se aaye) wahi editable
  const cols = currentSpecColumns.length ? currentSpecColumns.slice() : [];
  list.innerHTML = cols.map(c => specColRowHTML(c)).join('');
  if (!cols.length) addSpecColInput();
  document.getElementById('specColsStatus').style.display = 'none';
  openModal('specColsModal');
}

function specColRowHTML(name) {
  const safe = (name || '').toString().replace(/"/g, '&quot;');
  return `<div class="spec-col-row" style="display:flex;gap:8px;align-items:center;margin-bottom:6px;">
    <input class="form-control spec-col-input" value="${safe}" placeholder="Column name" style="font-size:13px;">
    <button class="btn btn-sm btn-danger" onclick="this.closest('.spec-col-row').remove()" title="Remove column">✕</button>
  </div>`;
}

function addSpecColInput() {
  document.getElementById('specColsList').insertAdjacentHTML('beforeend', specColRowHTML(''));
}

function saveSpecColumns() {
  const btn = document.getElementById('specColsSaveBtn');
  const status = document.getElementById('specColsStatus');
  const cols = [];
  let bad = false;
  document.querySelectorAll('#specColsList .spec-col-input').forEach(inp => {
    const v = inp.value.trim();
    if (!v) return;                       // khaali skip
    if (cols.some(c => c.toLowerCase() === v.toLowerCase())) bad = true;  // duplicate
    cols.push(v);
  });
  if (!cols.length) { toast('Keep at least one column', 'e'); return; }
  if (bad) { toast('Two columns have the same name — make them different', 'e'); return; }

  if (btn) { btn.disabled = true; btn.textContent = 'Saving...'; }
  api({ action: 'setBatterySpecColumns', columns: JSON.stringify(cols) }, r => {
    if (btn) { btn.disabled = false; btn.textContent = '💾 Save Columns'; }
    if (r.success) {
      toast('Columns updated!');
      closeModal('specColsModal');
      loadBatterySpec(currentSpecCust);   // table naye columns ke sath reload
    } else {
      status.style.display = 'block'; status.style.color = 'var(--error)'; status.textContent = '❌ ' + (r.message || 'Failed');
      toast(r.message || 'Failed', 'e');
    }
  });
}
