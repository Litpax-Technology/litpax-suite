'use strict';
/* Cash Ledger — Forms · cash received / expense / return (sab screens use karti hain)
 * Core (cash/core.js) ke helpers use karta hai: $, esc, call, load, act, toast, openModal … */

/* =========================== Forms: cash / expense / return =========================== */
function formVoucher() {
  const key = 'voucher', d = getDraft(key), ref = d.ClientRef || uid();
  const box = openModal(`
    <div class="m-head"><div><div class="m-title">Cash Received from Owner</div></div><button class="x" data-close>&times;</button></div>
    <form class="form" novalidate>
      <label>Date<input class="input" type="date" name="Date" max="${today()}" value="${esc(d.Date || today())}" /></label>
      <label>Amount (₹)<input class="input" type="number" name="Amount" inputmode="decimal" min="1" step="0.01" value="${esc(d.Amount || '')}" placeholder="0" /></label>
      <label class="full">Payment mode<select class="input" name="Mode">${opts(S.cfg.PaymentMode, d.Mode || S.cfg.PaymentMode[0], 'Select mode')}</select></label>
      <label class="full">Note <span class="muted sm">(optional)</span><textarea class="input" name="Remarks" rows="2" maxlength="300" placeholder="e.g. Cash for site visit, petty expenses">${esc(d.Remarks || '')}</textarea></label>
      <p class="hint full">The Owner will confirm this entry. Then add each expense with its purpose.</p>
      <div class="m-actions full"><button type="button" class="btn btn-ghost" data-close>Cancel</button><button type="submit" class="btn btn-primary btn-auto">Submit</button></div>
    </form>`);
  const form = $('form', box);
  trackDraft(form, key, ref);
  form.onsubmit = async e => {
    e.preventDefault();
    const rec = formData(form); rec.ClientRef = ref;
    const err = vDate(rec.Date) || vMoney(rec.Amount) || vReq(rec.Mode, 'Payment mode');
    if (err) return toast(err, false);
    const r = await submit(form, 'createVoucher', { record: JSON.stringify(rec) });
    if (!r) return;
    clearDraft(key); closeModal(); toast('Sent to Owner for confirmation'); refreshView(); refreshBadge();
  };
}

function formExpense(v, opt = {}) {              // v = null → overall cash in hand (pool) · opt.ticket → ticket ka kharch
  const tk = opt.ticket;
  const key = v ? 'exp_' + v.VoucherID : tk ? 'exp_tk_' + tk.TicketID : 'exp_pool', d = getDraft(key);
  if (tk && !d.Purpose && opt.purpose) d.Purpose = opt.purpose;
  let ref = d.ClientRef || uid(), bal = v ? num(v.Balance) : num(S.myCash && S.myCash.cashInHand) - num(S.myCash && S.myCash.payable), up = null, more = false;
  const adv = S.settings.advancePurpose;
  const needReq = !!(S.mods && S.mods.advreq && S.mods.advreq.needsRequest);    // advance ab approved request se (Employee Advances → Requests)
  const purposes = S.cfg.Purpose.filter(p => p !== adv || (isAdvMgr() && !needReq));
  const empOpts = S.employees.map(e => `<option value="${esc(e.id)}" ${e.id === d.EmpID ? 'selected' : ''}>${esc(e.name)}${e.id.indexOf('ROW-') ? ' · ' + esc(e.id) : ''}${e.dept ? ' — ' + esc(e.dept) + (e.jobRole ? ' · ' + esc(e.jobRole) : '') : ''}</option>`).join('');
  const box = openModal(`
    <div class="m-head"><div><div class="m-title">Add Expense</div>
      <div class="muted sm">${tk ? 'Ticket ' + esc(tk.TicketID) + ' · ' + esc(tk.CustomerName) + ' · ' : ''}${v ? esc(v.VoucherID) + ' · ' + esc(vTitle(v)) + ' · Balance' : 'Cash in hand'} <b id="expBal">${inr(bal)}</b></div></div><button class="x" data-close>&times;</button></div>
    <form class="form" novalidate>
      <label>Date<input class="input" type="date" name="Date" max="${today()}" value="${esc(d.Date || today())}" /></label>
      <label>Amount (₹)<input class="input" type="number" name="Amount" inputmode="decimal" min="1" step="0.01" value="${esc(d.Amount || '')}" placeholder="0" /></label>
      <label class="full">Purpose<select class="input" name="Purpose">${opts(purposes, d.Purpose, 'Select purpose')}</select></label>
      <label class="full hidden" id="subWrap">Sub-category<select class="input" name="SubPurpose"></select></label>
      <label class="full" id="empWrap">Employee<select class="input" name="EmpID"><option value="">Select employee</option>${empOpts}</select>
        ${S.employees.length ? '<span class="hint">This amount will be added to the employee\'s advance khata.</span>' : '<span class="hint">No employees found in the Employee Master.</span>'}</label>
      <label class="full" id="paidWrap">Paid to<input class="input" name="PaidTo" maxlength="120" value="${esc(d.PaidTo || '')}" placeholder="Vendor / shop / person" /></label>
      <label class="full">Description<textarea class="input" name="Description" rows="2" maxlength="300" placeholder="What was bought / paid for">${esc(d.Description || '')}</textarea></label>
      <label class="full file-pick" id="pick"><input type="file" accept="image/*,application/pdf" /><span id="pickTxt">Attach bill photo (optional)</span></label>
      <div class="m-actions full"><button type="button" class="btn btn-ghost" data-close>Close</button>
        <button type="submit" class="btn btn-ghost" data-more>Save &amp; add another</button>
        <button type="submit" class="btn btn-primary btn-auto">Save</button></div>
    </form>`);
  const isAdv = () => $('[name=Purpose]', box).value === adv;
  const subsOf = p => (S.cfg.SubPurpose || {})[p] || [];
  const syncPurpose = () => {
    $('#empWrap', box).classList.toggle('hidden', !isAdv()); $('#paidWrap', box).classList.toggle('hidden', isAdv());
    const list = isAdv() ? [] : subsOf($('[name=Purpose]', box).value), sel = $('[name=SubPurpose]', box), keep = sel.value || d.SubPurpose;
    sel.innerHTML = opts(list, list.includes(keep) ? keep : '', 'Select sub-category');
    $('#subWrap', box).classList.toggle('hidden', !list.length);
  };
  $('[name=Purpose]', box).addEventListener('change', syncPurpose); syncPurpose();
  const form = $('form', box), fileIn = $('input[type=file]', box), pick = $('#pick', box), pickTxt = $('#pickTxt', box);
  trackDraft(form, key, () => ref);
  $('[data-more]', form).addEventListener('click', () => { more = true; });
  $('button.btn-primary', form).addEventListener('click', () => { more = false; });

  const resetPick = () => { up = null; fileIn.value = ''; pick.classList.remove('has'); pickTxt.textContent = 'Attach bill photo (optional)'; };
  // upload starts the moment a photo is chosen, while the user is still typing
  const startUpload = file => {
    const job = { file, url: null, err: null };
    pick.classList.add('has');
    pickTxt.innerHTML = '<span class="spinner dark"></span>Uploading ' + esc(file.name) + '…';
    job.promise = uploadBill(file).then(url => {
      job.url = url;
      if (up === job) pickTxt.textContent = '✓ Bill uploaded — ' + file.name;
      return url;
    }).catch(er => {
      job.err = er;
      if (up === job) { pick.classList.remove('has'); pickTxt.textContent = 'Upload failed: ' + er.message + ' — tap to choose again'; }
      throw er;
    });
    job.promise.catch(() => {});
    up = job;
  };
  fileIn.onchange = () => { const f = fileIn.files[0]; if (f) startUpload(f); else resetPick(); };

  form.onsubmit = async e => {
    e.preventDefault();
    if (form.dataset.busy === '1') return;
    const rec = formData(form); if (v) rec.VoucherID = v.VoucherID; if (tk) rec.TicketID = tk.TicketID; rec.ClientRef = ref;
    const advance = rec.Purpose === adv;
    if (advance) rec.PaidTo = ''; else rec.EmpID = '';
    const needSub = !advance && subsOf(rec.Purpose).length > 0;
    if (!needSub) rec.SubPurpose = '';
    const err = vDate(rec.Date) || vMoney(rec.Amount) || vReq(rec.Purpose, 'Purpose') || (needSub ? vReq(rec.SubPurpose, 'Sub-category') : null) ||
      (advance ? vReq(rec.EmpID, 'Employee') : vReq(rec.PaidTo, 'Paid to'));
    if (err) return toast(err, false);
    if (num(rec.Amount) > bal) {
      const ok = await confirmBox('More than balance', `This is ${inr(num(rec.Amount) - bal)} more than your balance. The extra will show as payable by the Owner. Continue?`, 'Continue');
      if (!ok) return;
    }
    if (up) {
      if (up.err) startUpload(up.file);
      if (!up.url) {
        const btns = $$('button[type=submit]', form);
        btns.forEach(b => { b.disabled = true; });
        try { rec.BillURL = await up.promise; }
        catch (er) { toast('Bill upload failed: ' + er.message + '. Choose the photo again or remove it.', false); return; }
        finally { btns.forEach(b => { b.disabled = false; }); }
      } else rec.BillURL = up.url;
    }
    const r = await submit(form, 'addExpense', { record: JSON.stringify(rec) });
    if (!r) return;
    clearDraft(key);
    toast(advance ? 'Advance recorded in employee khata' : 'Expense saved');
    refreshView();
    if (v && r.detail) memoSet('voucherDetail', { id: v.VoucherID }, r.detail);
    if (!more) return v ? openVoucher(v.VoucherID, r.detail) : opt.onSaved ? opt.onSaved(r) : closeModal();
    // keep the form open for the next expense
    bal = num(r.balance != null ? r.balance : bal - num(rec.Amount));
    if (!v && S.myCash) { S.myCash.cashInHand = Math.max(0, bal); S.myCash.payable = Math.max(0, -bal); }
    $('#expBal', box).textContent = inr(bal);
    ref = uid();
    ['Amount', 'PaidTo', 'Description', 'EmpID'].forEach(n => { const f = $(`[name=${n}]`, form); if (f) f.value = ''; });   // purpose stays for the next one
    resetPick();
    $('[name=Amount]', form).focus();
  };
}

function formReturn(v, pendingAmt) {               // v = null → overall cash in hand (pool)
  const key = v ? 'ret_' + v.VoucherID : 'ret_pool', d = getDraft(key), ref = d.ClientRef || uid();
  if (!v) pendingAmt = num(S.myCash && S.myCash.pendingReturn);
  const max = Math.round(((v ? num(v.Balance) : num(S.myCash && S.myCash.cashInHand)) - pendingAmt) * 100) / 100;
  if (max <= 0) return toast(pendingAmt ? 'A return is already waiting for confirmation' : 'No balance left to return', false);
  const box = openModal(`
    <div class="m-head"><div><div class="m-title">Return Cash to Owner</div>
      <div class="muted sm">${v ? esc(v.VoucherID) + ' · ' : 'Cash in hand · '}You can return up to ${inr(max)}</div></div><button class="x" data-close>&times;</button></div>
    <form class="form" novalidate>
      <label>Date<input class="input" type="date" name="Date" max="${today()}" value="${esc(d.Date || today())}" /></label>
      <label>Amount (₹)<input class="input" type="number" name="Amount" inputmode="decimal" min="1" max="${max}" step="0.01" value="${esc(d.Amount || max)}" /></label>
      <label class="full">Mode<select class="input" name="Mode">${opts(S.cfg.PaymentMode, d.Mode || S.cfg.PaymentMode[0], 'Select mode')}</select></label>
      <label class="full">Remarks<textarea class="input" name="Remarks" rows="2" maxlength="300">${esc(d.Remarks || '')}</textarea></label>
      <p class="hint full">The Owner will confirm that the cash was received back.</p>
      <div class="m-actions full"><button type="button" class="btn btn-ghost" data-close>Cancel</button><button type="submit" class="btn btn-primary btn-auto">Submit Return</button></div>
    </form>`);
  const form = $('form', box);
  trackDraft(form, key, ref);
  form.onsubmit = async e => {
    e.preventDefault();
    const rec = formData(form); if (v) rec.VoucherID = v.VoucherID; rec.ClientRef = ref;
    const err = vDate(rec.Date) || vMoney(rec.Amount) || (num(rec.Amount) > max ? 'Amount cannot be more than ' + inr(max) : null) || vReq(rec.Mode, 'Mode');
    if (err) return toast(err, false);
    const r = await submit(form, 'addReturn', { record: JSON.stringify(rec) });
    if (!r) return;
    clearDraft(key); toast('Return sent to Owner for confirmation'); refreshView(); refreshBadge();
    if (v) openVoucher(v.VoucherID, r.detail); else closeModal();
  };
}
