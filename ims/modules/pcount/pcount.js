// ============================================================
// PHYSICAL COUNT — stock counted in the store (record only) — existing IMS app se
// System stock / difference sirf Admin ko dikhta hai
// ============================================================
function pcEsc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
}
function pcDaysAgo(n) {
  const d = new Date(); d.setDate(d.getDate() - n);
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

async function loadPhysicalCountPage() {
  if (!_stocks.length) {
    try { _stocks = await api('getStockSummary'); _items = _stocks; }
    catch (e) { toast(e.message, 'err'); }
  }
  const opts = buildGroupedItemOptions();
  const sel = document.getElementById('pc-item');
  if (sel && !sel.dataset.ready) { sel.innerHTML = '<option value="">— Select item —</option>' + opts; sel.dataset.ready = '1'; }
  const f = document.getElementById('pc-item-f');
  if (f && !f.dataset.ready) { f.innerHTML = '<option value="">All Items</option>' + opts; f.dataset.ready = '1'; }
  const by = document.getElementById('pc-by');
  if (by && !by.value) { try { by.value = localStorage.getItem('lpx_pc_by') || ''; } catch (e) {} }
  const fr = document.getElementById('pc-from');
  if (fr && !fr.value) fr.value = pcDaysAgo(7);
  loadPhysicalCounts();
}

async function loadPhysicalCounts() {
  const tb = document.getElementById('pc-tb');
  const em = document.getElementById('pc-empty');
  const isAdmin = _currentRole === 'admin';
  const cols = isAdmin ? 9 : 7;
  document.getElementById('pc-head').innerHTML =
    `<tr><th>Date</th><th>Time</th><th>Item</th><th>Count</th><th>Unit</th>${isAdmin ? '<th>System</th><th>Difference</th>' : ''}<th>Counted By</th><th>Remarks</th></tr>`;
  tb.innerHTML = `<tr class="lrow"><td colspan="${cols}"><span class="loader"></span></td></tr>`;
  em.style.display = 'none';
  try {
    const rows = await api('getPhysicalCounts', {
      from: document.getElementById('pc-from').value,
      to: document.getElementById('pc-to').value,
      itemName: document.getElementById('pc-item-f').value,
    });
    if (!rows.length) { tb.innerHTML = ''; em.style.display = 'block'; return; }
    tb.innerHTML = rows.map(r => {
      const dc = r.diff === 0 ? 'var(--green)' : 'var(--red)';
      return `<tr>
        <td style="color:var(--muted);font-size:12px;">${fmtD(r.date)}</td>
        <td style="color:var(--muted);font-size:12px;">${pcEsc(r.time)}</td>
        <td style="font-weight:500;">${pcEsc(r.itemName)}</td>
        <td style="font-family:var(--mono);font-weight:700;">${r.qty}</td>
        <td style="color:var(--muted);font-size:12px;">${pcEsc(r.unit) || '—'}</td>
        ${isAdmin ? `<td style="font-family:var(--mono);color:var(--muted);">${r.systemQty}</td>
        <td style="font-family:var(--mono);font-weight:700;color:${dc};">${r.diff > 0 ? '+' : ''}${r.diff}</td>` : ''}
        <td style="font-size:12px;">${pcEsc(r.by) || '—'}</td>
        <td style="font-size:12px;color:var(--muted);">${pcEsc(r.remarks) || '—'}</td>
      </tr>`;
    }).join('');
  } catch (e) {
    tb.innerHTML = `<tr><td colspan="${cols}" style="color:var(--red);font-size:12px;">Error: ${pcEsc(e.message)}</td></tr>`;
  }
}

async function savePhysicalCount() {
  const itemName = document.getElementById('pc-item').value;
  const qtyRaw   = document.getElementById('pc-qty').value.trim();
  const by       = document.getElementById('pc-by').value.trim();
  const remarks  = document.getElementById('pc-remarks').value.trim();
  if (!itemName) { toast('Select an item', 'err'); return; }
  if (qtyRaw === '' || isNaN(Number(qtyRaw)) || Number(qtyRaw) < 0) { toast('Enter a valid count (0 or more)', 'err'); return; }
  if (!by) { toast('Enter who counted it', 'err'); return; }
  if (!confirm(`${itemName}\nCount: ${qtyRaw}\nCounted by: ${by}\n\nSave?`)) return;
  const btn = document.getElementById('pc-btn');
  btn.disabled = true; btn.textContent = 'Saving...';
  try {
    await api('addPhysicalCount', { itemName, qty: Number(qtyRaw), by, remarks });
    toast(`✓ ${itemName} — count saved`, 'ok');
    try { localStorage.setItem('lpx_pc_by', by); } catch (e) {}
    document.getElementById('pc-qty').value = '';
    document.getElementById('pc-remarks').value = '';
    document.getElementById('pc-item').value = '';
    loadPhysicalCounts();
  } catch (e) { toast(e.message, 'err'); }
  finally { btn.disabled = false; btn.textContent = '✓ Save'; }
}

function clearPCFilters() {
  document.getElementById('pc-from').value = '';
  document.getElementById('pc-to').value = '';
  document.getElementById('pc-item-f').value = '';
  loadPhysicalCounts();
}
