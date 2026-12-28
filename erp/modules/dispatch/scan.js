/* ERP — Dispatch: manual entry (backup) · core.js ke globals (user, api, toast…) use karta hai · erp/app.html me isi order me load
 * Roz ki dispatch Common page scan → "📦 Scanned at dispatch" box (dispatch.js) se hoti hai.
 * Ye form sirf bina scan wale maal ke liye (charger, purana stock, galti theek karni ho) — Qty khud bharo, ERP addDispatch (wahi purana). */

function dscReset() {
  setTimeout(() => document.getElementById('dsp-qty')?.focus(), 150);
}

function submitDispatch() {
  const c = currentDispatchData;
  if (!c) return;
  const btn = document.getElementById('dsp-submit-btn');
  const qEl = document.getElementById('dsp-qty');
  const dq = parseInt(qEl?.value, 10) || 0;
  clearErr(qEl);
  if (dq <= 0) { markErr(qEl); toast('Enter the Dispatch Qty', 'e'); qEl?.focus(); return; }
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
  if (warn.length && !confirm('⚠ Please note:\n\n• ' + warn.join('\n• ') + '\n\nDispatch anyway?')) return;

  if (btn) { btn.disabled = true; btn.textContent = 'Saving...'; }
  const date = document.getElementById('dsp-date').value;
  api({
    action: 'addDispatch',
    'Order ID': c.oid,
    'Item ID': c.iid,
    'Dispatch Qty': dq,
    'Dispatch Date': date,
    'Transport Name': transport,
    'Vehicle No': document.getElementById('dsp-vehicle').value,
    'LR No': lrNo,
    'Driver No': document.getElementById('dsp-driver').value,
    'Remarks': document.getElementById('dsp-remarks').value,
    'Added By': user.name || ''
  }, r => {
    if (btn) { btn.disabled = false; btn.textContent = '🚚 Save Dispatch'; }
    if (!r || !r.success) { toast((r && (r.message || r.error)) || 'Dispatch failed', 'e'); return; }
    if (document.getElementById('dsp-fms-chk')?.checked) {
      api({ action: 'markFMSProductionDone', 'Item ID': c.iid, 'Step': 'dispatch', 'Actual': fmtDisplayDate(date) }, () => {});
    }
    toast('Dispatch saved! ' + r.dispatchID + ' · ' + dq + (dq === 1 ? ' pc' : ' pcs'));
    closeModal('dispatchModal');
    loadDispatch();
  });
}
