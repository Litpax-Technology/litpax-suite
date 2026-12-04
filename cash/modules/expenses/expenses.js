'use strict';
/* Cash Ledger — Expenses · Owner / Admin
 * Core (cash/core.js) ke helpers use karta hai: $, esc, call, load, act, toast, openModal … */

/* =========================== Expenses (Owner/Admin) =========================== */
async function viewExpenses(el) {
  const f = S.f.expenses = S.f.expenses || { page: 1, q: '', person: '', purpose: '', from: monthStart(), to: today(), noBill: false };
  el.innerHTML = `<div class="toolbar">
      <input class="input search" id="q" placeholder="Search paid to, description…" value="${esc(f.q)}" />
      <select class="input" id="fPerson">${opts(S.persons, f.person, 'All persons')}</select>
      <select class="input" id="fPurpose">${opts(S.cfg.Purpose, f.purpose, 'All purposes')}</select>
      ${((S.cfg.SubPurpose || {})[f.purpose] || []).length ? `<select class="input" id="fSub">${opts(S.cfg.SubPurpose[f.purpose].concat('Not set'), f.sub || '', 'All sub-categories')}</select>` : ''}
      <input class="input" type="date" id="fFrom" value="${esc(f.from)}" />
      <input class="input" type="date" id="fTo" value="${esc(f.to)}" />
      <label class="check"><input type="checkbox" id="fNoBill" ${f.noBill ? 'checked' : ''}/> Without bill</label>
      <span class="spacer"></span><button class="btn btn-ghost" id="exp">Export CSV</button>
    </div><div id="eBody">${skel(6)}</div>`;
  const reload = () => { f.page = 1; viewExpenses(el); };
  $('#q', el).oninput = debounce(e => { f.q = e.target.value; reload(); });
  $('#fPerson', el).onchange = e => { f.person = e.target.value; reload(); };
  $('#fPurpose', el).onchange = e => { f.purpose = e.target.value; f.sub = ''; reload(); };
  if ($('#fSub', el)) $('#fSub', el).onchange = e => { f.sub = e.target.value; reload(); };
  $('#fFrom', el).onchange = e => { f.from = e.target.value; reload(); };
  $('#fTo', el).onchange = e => { f.to = e.target.value; reload(); };
  $('#fNoBill', el).onchange = e => { f.noBill = e.target.checked; reload(); };
  const p = () => ({ q: f.q, person: f.person, purpose: f.purpose, sub: f.sub || '', from: f.from, to: f.to, noBill: f.noBill ? '1' : '' });
  $('#exp', el).onclick = async e => {
    const r = await act(e.currentTarget, 'listExpenses', Object.assign(p(), { all: '1' }));
    if (r) exportCSV('expenses', [['ExpenseID', 'Expense'], ['VoucherID', 'Entry'], ['Date', 'Date'], ['Person', 'Person'], ['PersonEmpID', 'Emp ID'], ['Purpose', 'Purpose'],
      ['SubPurpose', 'Sub-category'], ['PaidTo', 'Paid To'], ['Description', 'Description'], ['Amount', 'Amount'], ['BillURL', 'Bill'], ['EmpName', 'Employee (advance)']], r.rows);
  };

  load('listExpenses', Object.assign(p(), { page: f.page }), r => {
  const body = $('#eBody', el);
  if (!body) return;
  if (!r || !r.ok) { body.innerHTML = errBox(); return bindRetry(body); }
  body.innerHTML = `<div class="table-card"><div class="tbl-wrap"><table class="tbl">
    <thead><tr><th>Date</th><th>Person</th><th>Purpose</th><th>Paid to</th><th>Description</th><th class="right">Amount</th><th>Bill</th><th>Entry</th></tr></thead>
    <tbody>${r.rows.map(e => `<tr><td>${esc(e.Date)}</td><td>${who(e.Person, e.PersonEmpID || pid(e.Person))}</td><td>${esc(e.Purpose)}${e.SubPurpose ? ` <span class="muted sm">› ${esc(e.SubPurpose)}</span>` : ''}</td><td>${esc(e.PaidTo)}</td>
      <td class="wrap">${esc(e.Description)}</td><td class="right">${inr(e.Amount)}</td><td>${billLink(e.BillURL)}</td>
      <td><a href="#" data-v="${esc(e.VoucherID)}">${esc(e.VoucherID)}</a></td></tr>`).join('') ||
      '<tr><td colspan="8">' + emptyBox('No expenses found') + '</td></tr>'}</tbody>
    ${r.total ? `<tfoot><tr><td colspan="5">Total (${r.total} expenses)</td><td class="right">${inr(r.sum)}</td><td colspan="2"></td></tr></tfoot>` : ''}
    </table></div></div>${pager(r)}`;
  $$('[data-v]', body).forEach(a => a.onclick = e => { e.preventDefault(); openVoucher(a.dataset.v); });
  bindPager(body, pg => { f.page = pg; viewExpenses(el); });
  }, $('#eBody', el));
}
