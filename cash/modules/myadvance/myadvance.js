'use strict';
/* Cash Ledger — My Advance · employee apna advance maange, status dekhe, baaki + EMI dekhe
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

async function viewMyAdvance(el) {
  el.innerHTML = skel(5);
  load('myAdvance', {}, r => {
    if (!r || !r.ok) { el.innerHTML = r && r.message ? `<div class="note bad">${esc(r.message)}</div>` : errBox(); return bindRetry(el); }
    const t = r.totals, L = r.limits;
    const lim = [L.maxAdvance ? 'Max ' + inr(L.maxAdvance) + ' ek baar me' : '', 'max ' + L.maxMonths + ' mahine me wapas',
      L.maxOutstanding ? 'kul baaki ' + inr(L.maxOutstanding) + ' tak' : ''].filter(Boolean).join(' · ');
    el.innerHTML = `
      <div class="toolbar"><span class="muted sm">${esc(lim)}</span><span class="spacer"></span>
        ${r.canRequest ? '<button class="btn btn-primary btn-auto" id="newReq">+ Advance maango</button>' : ''}</div>
      ${!r.canRequest ? `<div class="note">${esc(r.reason)}</div>` : ''}
      <div class="kpis">
        ${kpi('Baaki (to recover)', inr(t.outstanding), t.outstanding > 0 ? 'salary se katega' : 'kuch baaki nahi', { hl: true })}
        ${kpi('Is mahine EMI', inr(t.emi), 'salary se')}
        ${kpi('Total liya', inr(t.taken))}
        ${kpi('Wapas ho gaya', inr(t.recovered))}
      </div>
      <div class="card"><div class="card-h">Meri requests <span class="muted">${r.requests.length}</span></div>
        <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Request</th><th class="right">Amount</th><th>Mahine · EMI</th><th>Reason</th><th>Status</th><th></th></tr></thead>
        <tbody>${r.requests.map(q => `<tr><td>${esc(q.RequestID)}<div class="muted sm">${esc(q.Date)}</div></td>
          <td class="right">${advAmt(q)}</td><td>${esc(q.Months)} · ${inr(q.EMI)}/mo</td><td class="wrap">${esc(q.Reason)}</td>
          <td>${advBadge(q.Status)}${q.DecidedBy ? `<div class="muted sm">${esc(q.DecidedBy)}${q.DecideNote ? ' — ' + esc(q.DecideNote) : ''}</div>` : ''}
            ${q.Status === 'Approved' ? '<div class="muted sm">Paisa milna baaki</div>' : ''}</td>
          <td class="right">${q.Status === 'Pending' ? `<button class="btn btn-ghost btn-sm" data-cancel="${esc(q.RequestID)}">Cancel</button>` : ''}</td></tr>`).join('') ||
          '<tr><td colspan="6">' + emptyBox('Abhi tak koi request nahi') + '</td></tr>'}</tbody></table></div></div>
      <div class="card"><div class="card-h">Mile hue advance <span class="muted">${r.advances.length}</span></div>
        <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Advance</th><th>Date</th><th class="right">Amount</th><th class="right">Wapas</th><th class="right">Baaki</th><th class="right">EMI</th><th>Status</th></tr></thead>
        <tbody>${r.advances.map(a => `<tr><td>${esc(a.AdvanceID)}</td><td>${esc(a.Date)}</td><td class="right">${inr(a.Amount)}</td>
          <td class="right pos">${inr(a.Recovered)}</td><td class="right"><b>${inr(a.Outstanding)}</b></td><td class="right">${num(a.EMI) ? inr(a.EMI) : '—'}</td><td>${badge(a.Status)}</td></tr>`).join('') ||
          '<tr><td colspan="7">' + emptyBox('Koi advance nahi') + '</td></tr>'}</tbody></table></div></div>
      ${r.recoveries.length ? `<div class="card"><div class="card-h">Wapsi (recovery)</div>
        <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Date</th><th>Kaise</th><th>Mahina</th><th class="right">Amount</th></tr></thead>
        <tbody>${r.recoveries.map(x => `<tr><td>${esc(x.Date)}</td><td>${esc(x.Mode)}</td><td>${esc(x.SalaryMonth || '—')}</td><td class="right">${inr(x.Amount)}</td></tr>`).join('')}</tbody></table></div></div>` : ''}`;
    const nb = $('#newReq', el); if (nb) nb.onclick = () => formAdvanceRequest(L);
    $$('[data-cancel]', el).forEach(b => b.onclick = async () => {
      if (!(await confirmBox('Request cancel?', 'Request ' + b.dataset.cancel + ' cancel ho jayegi.', 'Cancel request', true))) return;
      if (await act(b, 'cancelAdvanceRequest', { id: b.dataset.cancel }, 'Request cancel ho gayi')) refreshView();
    });
  }, el);
}

function formAdvanceRequest(L) {
  const key = 'advreq', d = getDraft(key), ref = d.ClientRef || uid();
  const months = Array.from({ length: L.maxMonths }, (_, i) => String(i + 1));
  const box = openModal(`
    <div class="m-head"><div><div class="m-title">Advance maango</div><div class="muted sm">HR ya Owner approve karenge</div></div><button class="x" data-close>&times;</button></div>
    <form class="form" novalidate>
      <label>Amount (₹)<input class="input" type="number" name="Amount" inputmode="decimal" min="1" ${L.maxAdvance ? `max="${L.maxAdvance}"` : ''} step="1" value="${esc(d.Amount || '')}" placeholder="e.g. 5000" /></label>
      <label>Kitne mahine me wapas<select class="input" name="Months">${opts(months, d.Months || '1')}</select></label>
      <p class="hint full" id="emiTxt"></p>
      <label class="full">Reason<textarea class="input" name="Reason" rows="3" maxlength="300" placeholder="Kis kaam ke liye chahiye?">${esc(d.Reason || '')}</textarea></label>
      <div class="m-actions full"><button type="button" class="btn btn-ghost" data-close>Close</button><button type="submit" class="btn btn-primary btn-auto">Request bhejo</button></div>
    </form>`);
  const form = $('form', box);
  const emi = () => { const a = num($('[name=Amount]', form).value), m = num($('[name=Months]', form).value) || 1;
    $('#emiTxt', box).textContent = a > 0 ? 'Har mahine salary se ≈ ' + inr(Math.ceil(a / m)) + ' katega' : ''; };
  $('[name=Amount]', form).oninput = emi; $('[name=Months]', form).onchange = emi; emi();
  trackDraft(form, key, ref);
  form.onsubmit = async ev => {
    ev.preventDefault();
    const rec = formData(form); rec.ClientRef = ref;
    const err = vMoney(rec.Amount) || (L.maxAdvance && num(rec.Amount) > L.maxAdvance ? 'Max ' + inr(L.maxAdvance) + ' maang sakte ho' : null) ||
      (String(rec.Reason || '').trim().length < 3 ? 'Reason likho' : null);
    if (err) return toast(err, false);
    const r = await submit(form, 'requestAdvance', { record: JSON.stringify(rec) });
    if (!r) return;
    clearDraft(key); closeModal(); toast('Request bhej di — ' + r.id); refreshView();
  };
}

/* ---- shared dialogs (Employee Advances page + Owner Approvals) ---- */
/* Approve: amount kam kar sakte ho, mahine badal sakte ho */
function decideAdvDialog(q) {
  return new Promise(resolve => {
    const max = num(q.Amount), mm = num((S.mods.advreq || {}).maxMonths) || Math.max(6, num(q.Months));
    const box = dialog(`<div class="m-head"><div class="m-title">Approve · ${esc(q.EmpName)}</div></div>
      <div class="form">
        <label>Amount (₹)<input class="input" type="number" min="1" max="${max}" step="1" value="${max}" data-amt></label>
        <label>Mahine<input class="input" type="number" min="1" max="${mm}" step="1" value="${num(q.Months) || 1}" data-m></label>
        <p class="hint full" data-emi></p>
        <label class="full">Note (optional)<textarea class="input" rows="2" maxlength="300" data-note></textarea></label>
      </div>
      <div class="m-actions"><button class="btn btn-ghost" data-no>Cancel</button><button class="btn btn-ok btn-auto" data-yes>Approve</button></div>`);
    const upd = () => { const a = num($('[data-amt]', box).value), m = num($('[data-m]', box).value) || 1; $('[data-emi]', box).textContent = 'EMI ≈ ' + inr(Math.ceil(a / m)) + '/mahina'; };
    $('[data-amt]', box).oninput = upd; $('[data-m]', box).oninput = upd; upd();
    $('[data-no]', box).onclick = () => { closeDialog(); resolve(null); };
    $('[data-yes]', box).onclick = () => {
      const amount = num($('[data-amt]', box).value), months = Math.floor(num($('[data-m]', box).value));
      if (!(amount > 0) || amount > max) return toast('Amount 1 se ' + inr(max) + ' tak', false);
      if (!(months >= 1)) return toast('Mahine likho', false);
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
  const note = await askText('Reject · ' + q.EmpName, 'Reason (employee ko dikhega)', true, 'Reject');
  if (note === null) return null;
  const r = await act(btn, 'decideAdvanceRequest', { id: q.RequestID, decision: 'reject', note }, 'Rejected');
  if (r) { refreshView(); refreshBadge(); }
  return r;
}

/* Give: HR → apne cash in hand se (expense banta hai) · Owner / Admin → seedha */
function giveAdv(q, btn) {
  const own = !isMgr();
  const box = dialog(`<div class="m-head"><div class="m-title">Advance do · ${esc(q.EmpName)}</div></div>
    <p class="muted">${inr(q.FinalAmount)} · ${esc(q.Months)} mahine · EMI ${inr(q.EMI)}<br>
      ${own ? 'Ye amount <b>aapke cash in hand</b> se kategi (expense banega).' : 'Seedha diya — kisi ke cash in hand se nahi kategi.'}</p>
    <div class="form"><label class="full">Date<input class="input" type="date" max="${today()}" value="${today()}" data-d></label></div>
    <div class="m-actions"><button class="btn btn-ghost" data-no>Cancel</button><button class="btn btn-primary btn-auto" data-yes>Diya</button></div>`);
  const ref = uid();
  $('[data-no]', box).onclick = closeDialog;
  $('[data-yes]', box).onclick = async () => {
    const date = $('[data-d]', box).value, e = vDate(date); if (e) return toast(e, false);
    closeDialog();
    const r = await act(btn, 'giveAdvance', { id: q.RequestID, date, ref }, 'Advance diya — khata me jud gaya');
    if (r) refreshView();
  };
}
