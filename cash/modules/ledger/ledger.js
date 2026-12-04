'use strict';
/* Cash Ledger — Ledger · person-wise khata
 * Core (cash/core.js) ke helpers use karta hai: $, esc, call, load, act, toast, openModal … */

/* =========================== Ledger =========================== */
async function viewLedger(el, params = {}) {
  const f = S.f.ledger = S.f.ledger || { person: '', from: monthStart(), to: today() };
  if (params.person) { f.person = params.person; S.params = {}; }
  if (!isMgr()) f.person = S.me.name;
  el.innerHTML = `<div class="toolbar">
      ${isMgr() ? `<select class="input" id="fPerson"><option value="">Select person</option>${S.persons.map(n => `<option value="${esc(n)}" ${n === f.person ? 'selected' : ''}>${esc(n)}${pid(n) ? ' · ' + esc(pid(n)) : ''}</option>`).join('')}</select>` : `<b>${esc(S.me.name)}</b>`}
      <input class="input" type="date" id="fFrom" value="${esc(f.from)}" />
      <input class="input" type="date" id="fTo" value="${esc(f.to)}" />
      <span class="spacer"></span>
      <button class="btn btn-ghost" id="exp">Export CSV</button><button class="btn btn-ghost" id="prn">Print</button>
    </div><div id="lBody">${f.person ? skel(6) : emptyBox('Select a person to see their ledger')}</div>`;
  if ($('#fPerson', el)) $('#fPerson', el).onchange = e => { f.person = e.target.value; viewLedger(el); };
  $('#fFrom', el).onchange = e => { f.from = e.target.value; viewLedger(el); };
  $('#fTo', el).onchange = e => { f.to = e.target.value; viewLedger(el); };
  $('#prn', el).onclick = () => window.print();
  if (!f.person) return;

  load('ledger', { person: f.person, from: f.from, to: f.to }, r => {
  const body = $('#lBody', el);
  if (!body) return;
  if (!r || !r.ok) { body.innerHTML = errBox(); return bindRetry(body); }
  $('#exp', el).onclick = () => exportCSV('ledger_' + r.person.replace(/\s+/g, '_'),
    [['date', 'Date'], ['particulars', 'Particulars'], ['ref', 'Ref'], ['inAmt', 'Received'], ['outAmt', 'Spent / Returned'], ['balance', 'Cash in hand']],
    [{ date: r.from, particulars: 'Opening balance', balance: r.opening }].concat(r.entries));
  body.innerHTML = `<div class="kpis">
      ${kpi('Opening', inr(r.opening), 'as on ' + r.from)}
      ${kpi('Received', inr(r.totalIn), 'from Owner')}
      ${kpi('Spent / Returned', inr(r.totalOut), 'expenses + returns')}
      ${kpi('Cash in hand', inr(r.closing), 'as on ' + r.to, { hl: true })}
    </div>
    <div class="table-card"><div class="tbl-wrap"><table class="tbl">
      <thead><tr><th>Date</th><th>Particulars</th><th>Ref</th><th class="right">Received</th><th class="right">Spent / Returned</th><th class="right">Cash in hand</th></tr></thead>
      <tbody><tr><td>${esc(r.from)}</td><td colspan="4"><b>Opening balance</b></td><td class="right"><b>${inr(r.opening)}</b></td></tr>
      ${r.entries.map(e => `<tr><td>${esc(e.date)}</td><td class="wrap">${esc(e.particulars)}${e.ord === 1 ? ' · ' + billLink(e.bill) : ''}</td>
        <td class="muted sm">${esc(e.ref)}</td><td class="right pos">${e.inAmt ? inr(e.inAmt) : ''}</td><td class="right">${e.outAmt ? inr(e.outAmt) : ''}</td>
        <td class="right"><b class="${e.balance < 0 ? 'neg' : ''}">${inr(e.balance)}</b></td></tr>`).join('') ||
        '<tr><td colspan="6">' + emptyBox('No transactions in this period') + '</td></tr>'}</tbody>
      <tfoot><tr><td colspan="3">Closing</td><td class="right">${inr(r.totalIn)}</td><td class="right">${inr(r.totalOut)}</td><td class="right">${inr(r.closing)}</td></tr></tfoot>
    </table></div></div>`;
  }, $('#lBody', el));
}
