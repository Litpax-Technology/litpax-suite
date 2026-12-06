'use strict';
/* Cash Ledger — My Cash · apna cash in hand
 * Core (cash/core.js) ke helpers use karta hai: $, esc, call, load, act, toast, openModal … */

/* =========================== My Cash =========================== */
async function viewMyCash(el) {
  const f = S.f.mycash = S.f.mycash || { page: 1, status: '' };
  const statuses = ['', 'Pending Confirm', 'Open', 'Closed', 'Rejected'];
  el.innerHTML = `<div class="toolbar">
      <div class="chips">${statuses.map(s => `<button class="chip ${f.status === s ? 'on' : ''}" data-status="${s}">${s || 'All'}</button>`).join('')}</div>
      <span class="spacer"></span><button class="btn btn-ghost" id="quickRet">Return Cash</button>
      <button class="btn btn-ghost" id="quickExp">+ Expense</button>
      <button class="btn btn-primary btn-auto" id="newCash">+ Cash Received</button>
    </div><div id="mcBody">${skel(4)}</div>`;
  $$('[data-status]', el).forEach(c => c.onclick = () => { f.status = c.dataset.status; f.page = 1; viewMyCash(el); });
  $('#newCash', el).onclick = formVoucher;
  $('#quickExp', el).onclick = () => quickExpense(S.openList);
  $('#quickRet', el).onclick = () => formReturn(null);
  $('#fab').onclick = () => {
    const box = openModal(`<div class="m-head"><div><div class="m-title">What do you want to add?</div></div><button class="x" data-close>&times;</button></div>
      <div class="pick-list">
        <button class="pick" data-a="cash"><span><b>Cash Received</b><small>Owner gave you cash</small></span><span class="right">→</span></button>
        <button class="pick" data-a="exp"><span><b>Expense</b><small>You paid from the cash you hold</small></span><span class="right">→</span></button>
        <button class="pick" data-a="ret"><span><b>Return Cash</b><small>Give unused cash back to the Owner</small></span><span class="right">→</span></button>
      </div>`);
    $('[data-a="cash"]', box).onclick = formVoucher;
    $('[data-a="exp"]', box).onclick = () => quickExpense(S.openList);
    $('[data-a="ret"]', box).onclick = () => formReturn(null);
  };

  load('listVouchers', { page: f.page, status: f.status, mine: '1' }, r => {
  const body = $('#mcBody', el);
  if (!r || !r.ok) { body.innerHTML = errBox(); return bindRetry(body); }
  const s = r.summary;
  S.openList = r.openList || [];
  S.myCash = s;                                    // expense / return form isi "Cash in hand" se chalenge
  const sub = `<b>${inr(s.cashInHand)}</b> cash in hand · ${s.open} open entr${s.open === 1 ? 'y' : 'ies'}` +
    (s.pending ? ` · <b>${s.pending}</b> waiting for Owner` : '') + (s.overdue ? ` · <span class="neg">${s.overdue} overdue</span>` : '');
  const AR = S.mods.advreq || {};
  const give = AR.give && AR.toGive ? `<div class="note" style="display:flex;align-items:center;gap:10px;flex-wrap:wrap"><span><b>${AR.toGive}</b> approved advance dena baaki hai</span><span class="spacer"></span><button class="btn btn-primary btn-sm" data-give>Advance dena hai →</button></div>` : '';
  body.innerHTML = `${helloCard(sub)}${give}<div class="kpis">
      ${kpi('Cash in hand', inr(s.cashInHand), 'Received but not yet accounted', { hl: true })}
      ${kpi('Open entries', s.open, s.overdue ? s.overdue + ' overdue' : 'Add expenses or return cash')}
      ${kpi('Waiting for Owner', s.pending, 'Not yet confirmed')}
      ${s.payable ? kpi('Payable by Owner', inr(s.payable), 'You spent more than received') : ''}
    </div>
    <div class="vlist">${r.rows.map(vCard).join('') || emptyBox('No entries yet. Tap "Cash Received" when the Owner gives you cash.')}</div>
    ${pager(r)}`;
  $$('[data-v]', body).forEach(c => c.onclick = () => openVoucher(c.dataset.v));
  const gb = $('[data-give]', body);
  if (gb) gb.onclick = () => { const fa = S.f.advances = S.f.advances || { page: 1, status: '', empId: '', q: '', reqPage: 1, month: today().slice(0, 7) }; fa.tab = 'req'; fa.reqStatus = 'Approved'; go('advances'); };
  bindPager(body, p => { f.page = p; viewMyCash(el); });
  animateNums(body, 'mycash');
  }, $('#mcBody', el));
}

function vCard(v) {
  const amt = num(v.Amount);
  const used = amt ? Math.min(100, (num(v.Spent) + num(v.Returned)) / amt * 100) : 0;
  return `<div class="vcard fade-in" data-v="${esc(v.VoucherID)}">
    <div class="vc-top"><div><div class="vc-title">${esc(vTitle(v))}</div>
      <div class="muted sm">${esc(v.VoucherID)} · ${esc(v.Date)} · ${esc(v.Mode)}</div></div>${badge(v.Status, v.Overdue)}</div>
    <div class="vc-nums"><div><span>Received</span><b>${inr(amt)}</b></div><div><span>Spent</span><b>${inr(v.Spent)}</b></div>
      <div><span>Returned</span><b>${inr(v.Returned)}</b></div><div><span>Balance</span><b class="${num(v.Balance) < 0 ? 'neg' : ''}">${inr(v.Balance)}</b></div></div>
    <div class="progress"><span style="width:${used.toFixed(1)}%"></span></div>
    ${v.Status === 'Rejected' && v.RejectReason ? `<div class="note bad" style="margin:10px 0 0">Rejected: ${esc(v.RejectReason)}</div>` : ''}
  </div>`;
}

/* "+ Expense": seedha form — overall cash in hand se (backend purani entry se pehle kaatega) */
function quickExpense(list) {
  if (!list || !list.length) return toast('No open entry yet. Add "Cash Received" and wait for Owner confirmation.', false);
  formExpense(null);
}
