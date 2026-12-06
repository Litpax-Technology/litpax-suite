'use strict';
/* Cash Ledger — Approvals · Owner confirm / reject
 * Core (cash/core.js) ke helpers use karta hai: $, esc, call, load, act, toast, openModal … */

/* =========================== Approvals =========================== */
const CONFIRM_ACTION = { V: 'confirmVoucher', R: 'confirmReturn', S: 'scrapCashConfirm' };
async function viewApprovals(el) {
  el.innerHTML = skel(5);
  load('approvals', {}, r => {
  if (!r || !r.ok) { el.innerHTML = errBox(); return bindRetry(el); }
  setBadge(r.count);
  const canAct = isOwner();
  const btns = (type, id, amt) => canAct ? `<button class="btn btn-ok btn-sm" data-ok="${type}|${esc(id)}">Confirm</button>
    ${amt ? `<button class="btn btn-ghost btn-sm" data-part="${type}|${esc(id)}|${num(amt)}">Partial</button>` : ''}
    <button class="btn btn-danger btn-sm" data-rej="${type}|${esc(id)}">Reject</button>` : '<span class="muted sm">Owner confirms</span>';
  el.innerHTML = `
    ${!canAct ? '<div class="note">Only the Owner can confirm or reject. You can view pending items here.</div>' : ''}
    <div class="card"><div class="card-h">Cash given — waiting for confirmation <span class="muted">${r.vouchers.length}</span></div>
      <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Date</th><th>Person</th><th>Purpose</th><th class="right">Amount</th><th>Mode</th><th>Remarks</th><th></th></tr></thead>
      <tbody>${r.vouchers.map(v => `<tr><td>${esc(v.Date)}</td><td>${who(v.Person, v.PersonEmpID || pid(v.Person))}</td><td>${esc(vTitle(v))}</td>
        <td class="right"><b>${inr(v.Amount)}</b></td><td>${esc(v.Mode)}</td><td class="wrap">${esc(v.Remarks)}</td><td class="right">${btns('V', v.VoucherID, v.Amount)}</td></tr>`).join('') ||
        '<tr><td colspan="7">' + emptyBox('Nothing to confirm') + '</td></tr>'}</tbody></table></div></div>
    <div class="card"><div class="card-h">Cash returned — waiting for confirmation <span class="muted">${r.returns.length}</span></div>
      <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Date</th><th>Person</th><th>Entry</th><th class="right">Amount</th><th>Mode</th><th>Remarks</th><th></th></tr></thead>
      <tbody>${r.returns.map(x => `<tr><td>${esc(x.Date)}</td><td>${who(x.Person, x.PersonEmpID || pid(x.Person))}</td><td><a href="#" data-v="${esc(x.VoucherID)}">${esc(x.VoucherIDs || x.VoucherID)}</a> · ${esc(vTitle(x))}</td>
        <td class="right"><b>${inr(x.Amount)}</b></td><td>${esc(x.Mode)}</td><td class="wrap">${esc(x.Remarks)}</td><td class="right">${btns('R', x.ReturnID, x.Amount)}</td></tr>`).join('') ||
        '<tr><td colspan="7">' + emptyBox('Nothing to confirm') + '</td></tr>'}</tbody></table></div></div>
    ${(r.advreq || []).length ? `<div class="card"><div class="card-h">Advance requests — approve / reject <span class="muted">${r.advreq.length}</span></div>
      <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Date</th><th>Employee</th><th class="right">Amount</th><th>Mahine · EMI</th><th>Reason</th><th></th></tr></thead>
      <tbody>${r.advreq.map(q => `<tr><td>${esc(q.Date)}<div class="muted sm">${esc(q.RequestID)}</div></td><td>${who(q.EmpName, q.EmpID)}</td>
        <td class="right"><b>${inr(q.Amount)}</b></td><td>${esc(q.Months)} · ${inr(q.EMI)}/mo</td><td class="wrap">${esc(q.Reason)}</td>
        <td class="right">${S.mods.advreq && S.mods.advreq.approve ? `<button class="btn btn-ok btn-sm" data-aap="${esc(q.RequestID)}">Approve</button> <button class="btn btn-danger btn-sm" data-arj="${esc(q.RequestID)}">Reject</button>` : '<span class="muted sm">HR / Owner</span>'}</td></tr>`).join('')}
      </tbody></table></div></div>` : ''}
    ${(r.scrap || []).length ? `<div class="card"><div class="card-h">Scrap ka cash — Owner tak pahunchna baaki <span class="muted">${r.scrap.length}</span></div>
      <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Date</th><th>Kiske paas</th><th>Entry</th><th class="right">Amount</th><th>Kaise</th><th></th></tr></thead>
      <tbody>${r.scrap.map(o => `<tr><td>${esc(o.Date)}</td><td>${who(o.Kisne, pid(o.Kisne))}</td><td class="muted sm">${esc(o.EntryID)} · ${esc(o.Party)}</td>
        <td class="right"><b>${inr(o.Mila)}</b></td><td>${esc(o.Kaise)}</td>
        <td class="right">${canAct ? `<button class="btn btn-ok btn-sm" data-ok="S|${esc(o.EntryID)}">Mil gaya</button>` : '<span class="muted sm">Owner confirms</span>'}</td></tr>`).join('')}
      </tbody></table></div></div>` : ''}`;

  $$('[data-v]', el).forEach(a => a.onclick = e => { e.preventDefault(); openVoucher(a.dataset.v); });
  const advQ = id => (r.advreq || []).find(q => q.RequestID === id);
  $$('[data-aap]', el).forEach(b => b.onclick = () => approveAdv(advQ(b.dataset.aap), b));
  $$('[data-arj]', el).forEach(b => b.onclick = () => rejectAdv(advQ(b.dataset.arj), b));
  $$('[data-ok]', el).forEach(b => b.onclick = async () => {
    const [type, id] = b.dataset.ok.split('|');
    const p = { id, decision: 'confirm' };
    if (type === 'V') { const g = await askGivenBy(); if (!g) return; p.givenBy = g; }
    const r2 = await act(b, CONFIRM_ACTION[type], p, 'Confirmed');
    if (r2) { refreshView(); refreshBadge(); }
  });
  $$('[data-part]', el).forEach(b => b.onclick = () => {
    const [type, id, full] = b.dataset.part.split('|');
    partialConfirm(type, id, Number(full), b);
  });
  $$('[data-rej]', el).forEach(b => b.onclick = async () => {
    const [type, id] = b.dataset.rej.split('|');
    const reason = await askText('Reject entry', 'Reason', true, 'Reject');
    if (reason === null) return;
    const r2 = await act(b, type === 'V' ? 'confirmVoucher' : 'confirmReturn', { id, decision: 'reject', reason }, 'Rejected');
    if (r2) { refreshView(); refreshBadge(); }
  });
  }, el);
}
