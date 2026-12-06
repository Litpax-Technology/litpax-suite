'use strict';
/* Cash Ledger — My Advance · employee requests an advance, tracks status, balance and EMI
 * Backend: CashAdvReq.gs (myAdvance, requestAdvance, cancelAdvanceRequest)
 * Approve / Give / EMI: Employee Advances page (advances.js) + Owner Approvals */

(function registerMyAdvance() {
  const at = NAV.findIndex(n => n.id === 'mycash');
  NAV.splice(at + 1, 0, { id: 'myadvance', label: 'My Advance', roles: ROLES, render: viewMyAdvance,
    show: () => !!(S.mods && S.mods.advreq && S.mods.advreq.see) });
  TOP.myadvance = 'My Advance'; SHORT.myadvance = 'Advance';
  ICONS.myadvance = '<rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6 9v.01M18 15v.01"/>';
})();

const ADV_BADGE = { Pending: 'b-pending', Approved: 'b-open', Given: 'b-done', Rejected: 'b-rejected', Cancelled: 'b-closed' };
const advBadge = st => `<span class="badge ${ADV_BADGE[st] || 'b-closed'}">${esc(st)}</span>`;
const advAmt = r => num(r.ApprovedAmount) && num(r.ApprovedAmount) !== num(r.Amount)
  ? `<s class="muted">${inr(r.Amount)}</s> <b>${inr(r.ApprovedAmount)}</b>` : `<b>${inr(r.FinalAmount || r.Amount)}</b>`;
const advEmi = r => num(r.Months) && num(r.EMI) ? `${esc(r.Months)} mo · ${inr(r.EMI)}/mo` : '<span class="muted">—</span>';

async function viewMyAdvance(el) {
  el.innerHTML = skel(5);
  load('myAdvance', {}, r => {
    if (!r || !r.ok) { el.innerHTML = r && r.message ? `<div class="note bad">${esc(r.message)}</div>` : errBox(); return bindRetry(el); }
    const t = r.totals;
    el.innerHTML = `
      ${r.canRequest ? '<div class="toolbar"><span class="spacer"></span><button class="btn btn-primary btn-auto" id="newReq">+ Request advance</button></div>' : ''}
      ${!r.canRequest ? `<div class="note">${esc(r.reason)}</div>` : ''}
      <div class="kpis">
        ${kpi('Balance due', inr(t.outstanding), t.outstanding > 0 ? 'deducted from salary' : 'nothing due', { hl: true })}
        ${kpi('This month EMI', inr(t.emi), 'from salary')}
        ${kpi('Total taken', inr(t.taken))}
        ${kpi('Repaid', inr(t.recovered))}
      </div>
      <div class="card"><div class="card-h">My requests <span class="muted">${r.requests.length}</span></div>
        <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Request</th><th class="right">Amount</th><th>EMI</th><th>Reason</th><th>Status</th><th></th></tr></thead>
        <tbody>${r.requests.map(q => `<tr><td>${esc(q.RequestID)}<div class="muted sm">${esc(q.Date)}</div></td>
          <td class="right">${advAmt(q)}</td><td>${advEmi(q)}</td><td class="wrap">${esc(q.Reason)}</td>
          <td>${advBadge(q.Status)}${q.DecidedBy ? `<div class="muted sm">${esc(q.DecidedBy)}${q.DecideNote ? ' — ' + esc(q.DecideNote) : ''}</div>` : ''}
            ${q.Status === 'Approved' ? '<div class="muted sm">Payment pending</div>' : ''}</td>
          <td class="right">${q.Status === 'Pending' ? `<button class="btn btn-ghost btn-sm" data-cancel="${esc(q.RequestID)}">Cancel</button>` : ''}</td></tr>`).join('') ||
          '<tr><td colspan="6">' + emptyBox('No requests yet') + '</td></tr>'}</tbody></table></div></div>
      <div class="card"><div class="card-h">Advances received <span class="muted">${r.advances.length}</span></div>
        <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Advance</th><th>Date</th><th class="right">Amount</th><th class="right">Repaid</th><th class="right">Balance</th><th class="right">EMI</th><th>Status</th></tr></thead>
        <tbody>${r.advances.map(a => `<tr><td>${esc(a.AdvanceID)}</td><td>${esc(a.Date)}</td><td class="right">${inr(a.Amount)}</td>
          <td class="right pos">${inr(a.Recovered)}</td><td class="right"><b>${inr(a.Outstanding)}</b></td><td class="right">${num(a.EMI) ? inr(a.EMI) : '—'}</td><td>${badge(a.Status)}</td></tr>`).join('') ||
          '<tr><td colspan="7">' + emptyBox('No advances') + '</td></tr>'}</tbody></table></div></div>
      ${r.recoveries.length ? `<div class="card"><div class="card-h">Repayments</div>
        <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Date</th><th>Mode</th><th>Salary month</th><th class="right">Amount</th></tr></thead>
        <tbody>${r.recoveries.map(x => `<tr><td>${esc(x.Date)}</td><td>${esc(x.Mode)}</td><td>${esc(x.SalaryMonth || '—')}</td><td class="right">${inr(x.Amount)}</td></tr>`).join('')}</tbody></table></div></div>` : ''}`;
    const nb = $('#newReq', el); if (nb) nb.onclick = formAdvanceRequest;
    $$('[data-cancel]', el).forEach(b => b.onclick = async () => {
      if (!(await confirmBox('Cancel request?', 'Request ' + b.dataset.cancel + ' will be cancelled.', 'Cancel request', true))) return;
      if (await act(b, 'cancelAdvanceRequest', { id: b.dataset.cancel }, 'Request cancelled')) refreshView();
    });
  }, el);
}

function formAdvanceRequest() {
  const key = 'advreq', d = getDraft(key), ref = d.ClientRef || uid();
  const box = openModal(`
    <div class="m-head"><div><div class="m-title">Request advance</div><div class="muted sm">HR or Owner will approve</div></div><button class="x" data-close>&times;</button></div>
    <form class="form" novalidate>
      <label class="full">Amount (₹)<input class="input" type="number" name="Amount" inputmode="decimal" min="1" step="1" value="${esc(d.Amount || '')}" placeholder="e.g. 5000" /></label>
      <label class="full">Reason<textarea class="input" name="Reason" rows="3" maxlength="300" placeholder="What is it for?">${esc(d.Reason || '')}</textarea></label>
      <div class="m-actions full"><button type="button" class="btn btn-ghost" data-close>Close</button><button type="submit" class="btn btn-primary btn-auto">Send request</button></div>
    </form>`);
  const form = $('form', box);
  trackDraft(form, key, ref);
  form.onsubmit = async ev => {
    ev.preventDefault();
    const rec = formData(form); rec.ClientRef = ref;
    const err = vMoney(rec.Amount) || (String(rec.Reason || '').trim().length < 3 ? 'Enter a reason' : null);
    if (err) return toast(err, false);
    const r = await submit(form, 'requestAdvance', { record: JSON.stringify(rec) });
    if (!r) return;
    clearDraft(key); closeModal(); toast('Request sent — ' + r.id); refreshView();
  };
}

/* ---- shared dialogs (Employee Advances page + Owner Approvals) ---- */
/* Approve: amount can be reduced; approver sets the EMI months */
function decideAdvDialog(q) {
  return new Promise(resolve => {
    const max = num(q.Amount), mm = num((S.mods.advreq || {}).maxMonths) || 12;
    const box = dialog(`<div class="m-head"><div class="m-title">Approve · ${esc(q.EmpName)}</div></div>
      <div class="form">
        <label>Amount (₹)<input class="input" type="number" min="1" max="${max}" step="1" value="${max}" data-amt></label>
        <label>EMI months<input class="input" type="number" min="1" max="${mm}" step="1" value="${num(q.Months) || 1}" data-m></label>
        <p class="hint full" data-emi></p>
        <label class="full">Note (optional)<textarea class="input" rows="2" maxlength="300" data-note></textarea></label>
      </div>
      <div class="m-actions"><button class="btn btn-ghost" data-no>Cancel</button><button class="btn btn-ok btn-auto" data-yes>Approve</button></div>`);
    const upd = () => { const a = num($('[data-amt]', box).value), m = num($('[data-m]', box).value) || 1; $('[data-emi]', box).textContent = 'EMI ≈ ' + inr(Math.ceil(a / m)) + ' / month'; };
    $('[data-amt]', box).oninput = upd; $('[data-m]', box).oninput = upd; upd();
    $('[data-no]', box).onclick = () => { closeDialog(); resolve(null); };
    $('[data-yes]', box).onclick = () => {
      const amount = num($('[data-amt]', box).value), months = Math.floor(num($('[data-m]', box).value));
      if (!(amount > 0) || amount > max) return toast('Amount must be between 1 and ' + inr(max), false);
      if (!(months >= 1) || months > mm) return toast('EMI months must be between 1 and ' + mm, false);
      closeDialog(); resolve({ amount, months, note: $('[data-note]', box).value.trim() });
    };
  });
}

async function approveAdv(q, btn) {
  const v = await decideAdvDialog(q); if (!v) return null;
  const r = await act(btn, 'decideAdvanceRequest', { id: q.RequestID, decision: 'approve', amount: v.amount, months: v.months, note: v.note }, 'Approved');
  if (r) { refreshView(); refreshBadge(); }
  return r;
}
async function rejectAdv(q, btn) {
  const note = await askText('Reject · ' + q.EmpName, 'Reason (shown to the employee)', true, 'Reject');
  if (note === null) return null;
  const r = await act(btn, 'decideAdvanceRequest', { id: q.RequestID, decision: 'reject', note }, 'Rejected');
  if (r) { refreshView(); refreshBadge(); }
  return r;
}

/* Give: HR → from own cash in hand (creates an expense) · Owner / Admin → direct */
function giveAdv(q, btn) {
  const own = !isMgr();
  const box = dialog(`<div class="m-head"><div class="m-title">Give advance · ${esc(q.EmpName)}</div></div>
    <p class="muted">${inr(q.FinalAmount)} · ${esc(q.Months)} months · EMI ${inr(q.EMI)}<br>
      ${own ? 'This amount will be deducted from <b>your cash in hand</b> (an expense will be created).' : 'Given directly — not deducted from anyone\'s cash in hand.'}</p>
    <div class="form"><label class="full">Date<input class="input" type="date" max="${today()}" value="${today()}" data-d></label></div>
    <div class="m-actions"><button class="btn btn-ghost" data-no>Cancel</button><button class="btn btn-primary btn-auto" data-yes>Give</button></div>`);
  const ref = uid();
  $('[data-no]', box).onclick = closeDialog;
  $('[data-yes]', box).onclick = async () => {
    const date = $('[data-d]', box).value, e = vDate(date); if (e) return toast(e, false);
    closeDialog();
    const r = await act(btn, 'giveAdvance', { id: q.RequestID, date, ref }, 'Advance given — added to the ledger');
    if (r) refreshView();
  };
}
