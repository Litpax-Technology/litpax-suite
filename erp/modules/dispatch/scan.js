/* ERP — Dispatch scan (PLT badge + serials) · core.js ke globals (user, API, nav…) use karta hai · erp/app.html me isi order me load */

/* ===== Dispatch scan (PLT) — employee badge + battery serials ===== */
let DSC = { emp: null, list: [], staff: null };
const dscEsc = v => String(v == null ? '' : v).replace(/[<>&"]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]));

function pltApi(params) {
  return new Promise((resolve, reject) => {
    const url = (window.SUITE || {}).PLT_URL;
    if (!url) return reject(new Error('PLT_URL is missing in config.js'));
    const key = 'pcb_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5);
    const s = document.createElement('script');
    const t = setTimeout(() => { done(); reject(new Error('PLT did not respond in time')); }, 60000);
    function done() { clearTimeout(t); delete window[key]; s.remove(); }
    window[key] = res => { done(); (res && res.ok === false) ? reject(new Error(res.error || 'PLT error')) : resolve(res || {}); };
    s.onerror = () => { done(); reject(new Error('PLT network error')); };
    if (!params.token) params = Object.assign({}, params, { token: erpTok() });
    s.src = url + '?' + Object.entries(params).map(([k, v]) => k + '=' + encodeURIComponent(v == null ? '' : v)).join('&') + '&callback=' + key;
    document.body.appendChild(s);
  });
}

function dscReset() {
  DSC.emp = null; DSC.list = [];
  dscRender('');
  if (!DSC.staff) pltApi({ action: 'init', limit: 0 }).then(r => { DSC.staff = r.staff || []; })
    .catch(e => toast('Could not load PLT staff list: ' + e.message, 'e'));
  setTimeout(() => document.getElementById('dsp-scan')?.focus(), 150);
}

function dscScan(raw) {
  let v = String(raw || '').trim();
  if (!v) return;
  const pre = v.match(/^(\d{2,4})[:>?](.+)$/);            // scanner ka station prefix (jaise 111:) hata do
  if (pre) v = pre[2].trim();
  const badge = v.replace(/^STAFF[^A-Za-z0-9]+/i, '').trim();
  const emp = (DSC.staff || []).find(s => String(s.id).toLowerCase() === badge.toLowerCase());
  if (emp) { DSC.emp = emp; dscRender('✓ Employee: ' + emp.name + ' (' + emp.id + ')', 'ok'); return; }
  if (!DSC.staff) { dscRender('Loading staff list — scan again in 2 seconds', 'bad'); return; }
  if (!DSC.emp) { dscRender('Scan the employee badge first', 'bad'); return; }
  if (DSC.list.some(x => x.serial.toUpperCase() === v.toUpperCase())) { dscRender(v + ' is already scanned', 'bad'); return; }
  const c = currentDispatchData;
  dscRender('Checking ' + v + '...');
  pltApi({ action: 'dispatchCheck', serial: v, itemId: c.iid }).then(r => {
    if (r.itemId !== c.iid) { dscRender(r.serial + ' does not belong to this item — ' + r.itemId + ' · ' + r.customer, 'bad'); return; }
    if (DSC.list.some(x => x.serial === r.serial)) return;
    DSC.list.push(r);
    dscRender('✓ ' + r.serial, 'ok');
  }).catch(e => dscRender(e.message, 'bad'));
}

// Scanner Enter na bheje to bhi: typing rukne ke 300ms baad scan apne aap uthao
let _dscT = null;
function dscAuto() { clearTimeout(_dscT); _dscT = setTimeout(dscFlush, 300); }
function dscFlush() {
  clearTimeout(_dscT);
  const el = document.getElementById('dsp-scan');
  if (!el || !el.value.trim()) return;
  const v = el.value; el.value = '';
  dscScan(v);
}

function dscRemove(i) { DSC.list.splice(i, 1); dscRender(''); }

function dscRender(msg, kind) {
  const e = document.getElementById('dsp-emp');
  if (e) e.innerHTML = DSC.emp
    ? '<span style="display:inline-block;background:var(--success-dim);border:1px solid var(--success-b);color:var(--success);font-weight:700;font-size:14px;padding:6px 12px;border-radius:8px;">👤 ' +
        dscEsc(DSC.emp.name) + ' (' + dscEsc(DSC.emp.id) + ')</span>' +
      ' &nbsp; Batteries scanned: <b>' + DSC.list.length + '</b>'
    : '<span style="color:var(--error);font-weight:600;">⚠ Scan the employee badge first</span>';
  const sb = document.getElementById('dsp-scan');
  if (sb) sb.placeholder = DSC.emp ? 'Now scan the battery' : 'Scan the employee badge first';                 
  const l = document.getElementById('dsp-scan-list');
  if (l) l.innerHTML = DSC.list.map((x, i) =>
        `<span style="font-family:'JetBrains Mono',monospace;font-size:12px;background:var(--surface);border:1px solid var(--border);padding:3px 8px;border-radius:6px;">${dscEsc(x.serial)} <a href="javascript:void 0" onclick="dscRemove(${i})" style="text-decoration:none;color:var(--text3);">×</a></span>`).join('');
  const q = document.getElementById('dsp-qty'); if (q) q.value = DSC.list.length;
  const m = document.getElementById('dsp-scan-msg');
  if (m) { m.textContent = msg || ''; m.style.color = kind === 'bad' ? 'var(--error)' : kind === 'ok' ? 'var(--success)' : 'var(--text3)'; }
}

function submitDispatch() {
  const c = currentDispatchData;
  if (!c) return;
  const btn = document.getElementById('dsp-submit-btn');
  if (!DSC.emp) { toast('Scan the employee badge first', 'e'); document.getElementById('dsp-scan')?.focus(); return; }
  const dq = DSC.list.length;
  if (dq <= 0) { toast('Scan at least one battery', 'e'); document.getElementById('dsp-scan')?.focus(); return; }
  const transport = document.getElementById('dsp-transport').value.trim();
  if (!transport) { toast('Enter the Transport Name', 'e'); return; }
  const lrEl = document.getElementById('dsp-lr');
  const lrNo = (lrEl?.value || '').trim();
  clearErr(lrEl);
  if (!lrNo) { markErr(lrEl); toast('Enter the LR / Bilty No', 'e'); lrEl?.focus(); return; }

  // ⚠ WARNINGS — block kuch nahi, sirf confirm
  const warn = [];
  if (c.balance > 0) warn.push('Payment pending — Balance ₹' + fmt(c.balance));
  if (dq + c.disp > c.billed)   warn.push('Billed qty (' + c.billed + ') exceeded by this dispatch');
  if (dq + c.disp > c.produced) warn.push('Produced qty (' + c.produced + ') exceeded by this dispatch');
  if (dq + c.disp > c.qty)      warn.push('Order qty (' + c.qty + ') exceeded by this dispatch');
  if (warn.length) {
    const ok = confirm('⚠ Please note:\n\n• ' + warn.join('\n• ') + '\n\nDispatch anyway?');
    if (!ok) return;
  }

  if (btn) { btn.disabled = true; btn.textContent = 'Saving...'; }
  // PLT ke through: ERP Dispatch + PLT Dispatched + IMS — ek saath
  pltApi({
    action: 'dispatchBatch',
    itemId: c.iid,
    serials: DSC.list.map(x => x.serial).join(','),
    transport: transport,
    lr: lrNo,
    vehicle: document.getElementById('dsp-vehicle').value,
    driver: document.getElementById('dsp-driver').value,
    date: document.getElementById('dsp-date').value,
    remarks: document.getElementById('dsp-remarks').value,
    empId: DSC.emp.id,
    empName: DSC.emp.name
  }).then(r => {
    if (btn) { btn.disabled = false; btn.textContent = '🚚 Save Dispatch'; }
    const res = (r.results || [])[0] || {};
    if (!res.ok) { toast(res.error || 'Dispatch failed', 'e'); return; }
    if (document.getElementById('dsp-fms-chk')?.checked) {
      api({ action: 'markFMSProductionDone', 'Item ID': c.iid, 'Step': 'dispatch', 'Actual': fmtDisplayDate(document.getElementById('dsp-date').value) }, () => {});
    }
    if (res.mode === 'SHADOW') toast('SHADOW mode: no ERP entry created — set MODE_DISPATCH = LIVE in Links', 'w');
    else toast('Dispatch saved! ' + res.ref + ' · ' + res.erp + ' · ' + res.count + ' battery');
    closeModal('dispatchModal');
    loadDispatch();
  }).catch(e => {
    if (btn) { btn.disabled = false; btn.textContent = '🚚 Save Dispatch'; }
    toast('Dispatch failed: ' + e.message, 'e');
  });
}
