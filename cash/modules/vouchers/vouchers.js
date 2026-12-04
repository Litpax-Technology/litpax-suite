'use strict';
/* Cash Ledger — All cash entries · list + entry detail
 * Core (cash/core.js) ke helpers use karta hai: $, esc, call, load, act, toast, openModal … */

/* =========================== All cash entries (Owner/Admin) =========================== */
async function viewVouchers(el, params = {}) {
  const f = S.f.vouchers = S.f.vouchers || { page: 1, q: '', status: '', person: '', purpose: '', overdue: false };
  if (params.overdue) { f.overdue = true; f.status = ''; f.page = 1; S.params = {}; }
  el.innerHTML = `<div class="toolbar">
      <input class="input search" id="q" placeholder="Search entry, person, remarks…" value="${esc(f.q)}" />
      <select class="input" id="fStatus">${opts(['Pending Confirm', 'Open', 'Closed', 'Rejected'], f.status, 'All statuses')}</select>
      <select class="input" id="fPerson">${opts(S.persons, f.person, 'All persons')}</select>
      <label class="check"><input type="checkbox" id="fOver" ${f.overdue ? 'checked' : ''}/> Overdue only</label>
      <span class="spacer"></span><button class="btn btn-ghost" id="exp">Export CSV</button>
    </div><div id="vBody">${skel(6)}</div>`;
  const reload = () => { f.page = 1; viewVouchers(el); };
  $('#q', el).oninput = debounce(e => { f.q = e.target.value; reload(); });
  $('#fStatus', el).onchange = e => { f.status = e.target.value; reload(); };
  $('#fPerson', el).onchange = e => { f.person = e.target.value; reload(); };
  $('#fOver', el).onchange = e => { f.overdue = e.target.checked; reload(); };
  const params2 = () => ({ q: f.q, status: f.status, person: f.person, purpose: f.purpose, overdue: f.overdue ? '1' : '' });
  $('#exp', el).onclick = async e => {
    const r = await act(e.currentTarget, 'listVouchers', Object.assign(params2(), { all: '1' }));
    if (r) exportCSV('cash_entries', [['VoucherID', 'Entry'], ['Date', 'Date'], ['Person', 'Person'], ['PersonEmpID', 'Emp ID'], ['Purpose', 'Purpose'], ['Amount', 'Amount'],
      ['Mode', 'Mode'], ['Spent', 'Spent'], ['Returned', 'Returned'], ['Balance', 'Balance'], ['Status', 'Status'], ['Days', 'Days'],
      ['Remarks', 'Remarks'], ['GivenBy', 'Given By'], ['ConfirmedBy', 'Confirmed By'], ['ClosedBy', 'Closed By'], ['CloseNote', 'Close Note']], r.rows);
  };

  load('listVouchers', Object.assign(params2(), { page: f.page }), r => {
  const body = $('#vBody', el);
  if (!body) return;
  if (!r || !r.ok) { body.innerHTML = errBox(); return bindRetry(body); }
  body.innerHTML = `<div class="table-card"><div class="tbl-wrap"><table class="tbl">
    <thead><tr><th>Entry</th><th>Date</th><th>Person</th><th>Note</th><th class="right">Amount</th><th class="right">Spent</th>
      <th class="right">Returned</th><th class="right">Balance</th><th>Status</th></tr></thead>
    <tbody>${r.rows.map(v => `<tr class="click" data-v="${esc(v.VoucherID)}"><td>${esc(v.VoucherID)}</td><td>${esc(v.Date)}</td><td>${who(v.Person, v.PersonEmpID || pid(v.Person))}</td>
      <td>${esc(vTitle(v))}</td><td class="right">${inr(v.Amount)}</td><td class="right">${inr(v.Spent)}</td><td class="right">${inr(v.Returned)}</td>
      <td class="right"><b class="${num(v.Balance) < 0 ? 'neg' : ''}">${inr(v.Balance)}</b></td><td>${badge(v.Status, v.Overdue)}</td></tr>`).join('') ||
      '<tr><td colspan="9">' + emptyBox('No entries found') + '</td></tr>'}</tbody></table></div></div>${pager(r)}`;
  $$('[data-v]', body).forEach(tr => tr.onclick = () => openVoucher(tr.dataset.v));
  bindPager(body, p => { f.page = p; viewVouchers(el); });
  }, $('#vBody', el));
}

/* =========================== Voucher detail =========================== */
async function openVoucher(id, pre) {
  const box = openModal(`<div class="m-head"><div><div class="m-title">Loading…</div></div><button class="x" data-close>&times;</button></div>${skel(4)}`, true);
  if (pre) { memoSet('voucherDetail', { id }, pre); box._tok = (box._tok || 0) + 1; return renderVoucher(box, pre, id); }
  load('voucherDetail', { id }, r => renderVoucher(box, r, id), box);
}

function renderVoucher(box, r, id) {
  if ($('#modal').classList.contains('hidden')) return;
  if (!r || !r.ok || !r.voucher) {
    box.innerHTML = `<div class="m-head"><div><div class="m-title">${esc(id)}</div></div><button class="x" data-close>&times;</button></div>${errBox()}`;
    const b = $('[data-retry]', box); if (b) b.onclick = () => openVoucher(id);
    return;
  }
  const v = r.voucher;
  const own = v.Person === S.me.name;
  const isOpen = v.Status === 'Open', isPending = v.Status === 'Pending Confirm';
  const pendRet = r.returns.filter(x => x.Status === 'Pending Confirm');
  const autoClosed = v.Status === 'Closed' && String(v.ClosedBy || '').indexOf('Auto') === 0;
  const canDelExp = (isOpen || autoClosed) && (own || isAdmin());

  const actions = [];
  if (isOwner() && isPending) actions.push('<button class="btn btn-danger" data-a="reject">Reject</button>',
    '<button class="btn btn-ghost" data-a="partial">Partial confirm</button>',
    '<button class="btn btn-ok" data-a="confirm">Confirm cash given</button>');
  if (isOwner() && isOpen) actions.push('<button class="btn btn-ghost" data-a="close">Settle &amp; Close</button>');
  if ((own || isAdmin()) && isPending) actions.push('<button class="btn btn-danger" data-a="cancel">Cancel entry</button>');
  if (own && isOpen) actions.push('<button class="btn btn-ghost" data-a="return">Return Cash</button>', '<button class="btn btn-primary btn-auto" data-a="expense">+ Add Expense</button>');

  box.innerHTML = `
    <div class="m-head"><div><div class="m-title">${esc(vTitle(v))} · ${esc(v.VoucherID)}</div>
      <div class="muted sm">${esc(v.Person)}${(v.PersonEmpID || pid(v.Person)) ? ' (' + esc(v.PersonEmpID || pid(v.Person)) + ')' : ''} · ${esc(v.Date)} · ${esc(v.Mode)} · ${v.Days} day${v.Days === 1 ? '' : 's'} old</div></div>
      ${badge(v.Status, v.Overdue)}<button class="x" data-close>&times;</button></div>
    <div class="stat-row">
      <div class="stat"><span>Received</span><b>${inr(v.Amount)}</b></div>
      <div class="stat"><span>Spent</span><b>${inr(v.Spent)}</b></div>
      <div class="stat"><span>Returned</span><b>${inr(v.Returned)}</b></div>
      <div class="stat"><span>Balance</span><b class="${num(v.Balance) < 0 ? 'neg' : ''}">${inr(v.Balance)}</b></div>
    </div>
    ${v.Remarks ? `<div class="note">${esc(v.Remarks)}</div>` : ''}
    ${isPending ? '<div class="note">Waiting for Owner to confirm this cash was given.</div>' : ''}
    ${v.Status === 'Rejected' ? `<div class="note bad">Rejected by ${esc(v.ConfirmedBy)}: ${esc(v.RejectReason)}</div>` : ''}
    ${v.GivenBy ? `<div class="note">Cash given by <b>${esc(v.GivenBy)}</b></div>` : ''}
    ${v.RequestedAmount ? `<div class="note">Partly approved: requested <b>${inr(v.RequestedAmount)}</b> → given <b>${inr(v.Amount)}</b>${v.PartialNote ? ' — ' + esc(v.PartialNote) : ''}</div>` : ''}
    ${num(v.Balance) < 0 ? `<div class="note bad">Spent ${inr(-num(v.Balance))} more than received — payable by Owner.</div>` : ''}
    ${v.Status === 'Closed' ? `<div class="note">Closed by ${esc(v.ClosedBy)} on ${esc(v.ClosedAt)}${v.CloseNote ? ' — ' + esc(v.CloseNote) : ''}</div>` : ''}

    <div class="m-section"><h4>Expenses (${r.expenses.length})</h4>
      <div class="table-card"><div class="tbl-wrap"><table class="tbl"><thead><tr><th>Date</th><th>Purpose</th><th>Paid to</th><th>Description</th>
        <th class="right">Amount</th><th>Bill</th>${canDelExp ? '<th></th>' : ''}</tr></thead>
      <tbody>${r.expenses.map(e => `<tr><td>${esc(e.Date)}</td><td><span class="tx ${e.AdvanceID ? 'tx-adv' : 'tx-pur'}">${esc(e.Purpose)}${e.SubPurpose ? ' › ' + esc(e.SubPurpose) : ''}</span></td><td>${esc(e.PaidTo)}${e.AdvanceID ? ` <span class="muted sm">${esc(e.AdvanceID)}</span>` : ''}</td>
        <td class="wrap">${esc(e.Description)}</td><td class="right">${inr(e.Amount)}</td><td>${billLink(e.BillURL)}</td>
        ${canDelExp ? `<td class="right"><button class="icon-btn" title="Remove" data-del="${esc(e.ExpenseID)}">&times;</button></td>` : ''}</tr>`).join('') ||
        `<tr><td colspan="7">${emptyBox('No expenses added yet')}</td></tr>`}</tbody></table></div></div></div>

    ${r.returns.length ? `<div class="m-section"><h4>Cash returned (${r.returns.length})</h4>
      <div class="table-card"><div class="tbl-wrap"><table class="tbl"><thead><tr><th>Date</th><th class="right">Amount</th><th>Mode</th><th>Remarks</th><th>Status</th>${isOwner() ? '<th></th>' : ''}</tr></thead>
      <tbody>${r.returns.map(x => `<tr><td>${esc(x.Date)}</td><td class="right">${inr(x.Amount)}</td><td>${esc(x.Mode)}</td>
        <td class="wrap">${esc(x.Remarks)}${x.RejectReason ? ' — <span class="neg">' + esc(x.RejectReason) + '</span>' : ''}</td><td>${badge(x.Status)}</td>
                ${isOwner() ? `<td class="right">${x.Status === 'Pending Confirm' ? `<button class="btn btn-ok btn-sm" data-rok="${esc(x.ReturnID)}">Confirm</button>
          ${!x.GroupID ? `<button class="btn btn-ghost btn-sm" data-rpart="${esc(x.ReturnID)}|${num(x.Amount)}">Partial</button>` : ''}
          <button class="btn btn-danger btn-sm" data-rrej="${esc(x.ReturnID)}">Reject</button>` : ''}</td>` : ''}</tr>`).join('')}</tbody></table></div></div></div>` : ''}

    ${actions.length ? `<div class="m-actions" style="margin-top:20px">${actions.join('')}</div>` : ''}`;

  const done = (msg, res) => { if (msg) toast(msg); refreshView(); refreshBadge(); openVoucher(id, res && res.detail); };
  const A = a => $(`[data-a="${a}"]`, box);

  if (A('confirm')) A('confirm').onclick = async e => {
    const btn = e.currentTarget, g = await askGivenBy(); if (!g) return;
    const x = await act(btn, 'confirmVoucher', { id, decision: 'confirm', givenBy: g }); if (x) done('Cash entry confirmed', x);
  };
  if (A('partial')) A('partial').onclick = async e => {
    const x = await partialConfirm('V', id, num(v.Amount), e.currentTarget); if (x) done('', x);
  };
  if (A('reject')) A('reject').onclick = async e => {
    const btn = e.currentTarget;
    const reason = await askText('Reject cash entry', 'Reason', true, 'Reject');
    if (reason !== null) { const x = await act(btn, 'confirmVoucher', { id, decision: 'reject', reason }); if (x) done('Entry rejected', x); }
  };
  if (A('close')) A('close').onclick = async e => {
    const btn = e.currentTarget;
    const bal = num(v.Balance);
    if (pendRet.length) return toast('Confirm or reject the pending cash return first', false);
    const msg = bal === 0 ? 'Close this entry?' : bal > 0
      ? `Balance ${inr(bal)} is still with ${v.Person}. It will be marked as settled. Add a note.`
      : `${inr(-bal)} was spent extra. Closing means the Owner has paid it back. Add a note.`;
    let note = '';
    if (bal === 0) { if (!(await confirmBox('Settle & Close', msg, 'Close'))) return; }
    else { note = await askText('Settle & Close', 'Note (' + msg + ')', true, 'Close entry'); if (note === null) return; }
    { const x = await act(btn, 'closeVoucher', { id, note }); if (x) done('Entry closed', x); }
  };
  if (A('cancel')) A('cancel').onclick = async e => {
    const btn = e.currentTarget;
    if (!(await confirmBox('Cancel entry', 'This entry will be removed. Continue?', 'Cancel entry', true))) return;
    if (await act(btn, 'cancelVoucher', { id })) { toast('Entry cancelled'); closeModal(); refreshView(); refreshBadge(); }
  };
  if (A('expense')) A('expense').onclick = () => formExpense(null);     // overall cash in hand
  if (A('return')) A('return').onclick = () => formReturn(null);
  $$('[data-del]', box).forEach(b => b.onclick = async () => {
    if (!(await confirmBox('Remove expense', 'This expense will be removed (agar ye 2 entries mein bata tha toh dono hissa).', 'Remove', true))) return;
    { const x = await act(b, 'deleteExpense', { id: b.dataset.del }); if (x) done('Expense removed', x); }
  });
  $$('[data-rok]', box).forEach(b => b.onclick = async () => {
    { const x = await act(b, 'confirmReturn', { id: b.dataset.rok, decision: 'confirm' }); if (x) done('Return confirmed', x); }
  });
  $$('[data-rpart]', box).forEach(b => b.onclick = async () => {
    const [rid, full] = b.dataset.rpart.split('|');
    const x = await partialConfirm('R', rid, Number(full), b); if (x) done('', x);
  });
  $$('[data-rrej]', box).forEach(b => b.onclick = async () => {
    const reason = await askText('Reject cash return', 'Reason', true, 'Reject');
    if (reason !== null) { const x = await act(b, 'confirmReturn', { id: b.dataset.rrej, decision: 'reject', reason }); if (x) done('Return rejected', x); }
  });
}
