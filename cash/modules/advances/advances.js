'use strict';
/* HR Employee Advances + Employees master — module of the Owner Cash Ledger (needs app.js loaded first)
   Kaun dekhe: Settings → General → Role access → "Employee Advances" (default HR) */

(function registerAdvances() {
  const at = NAV.findIndex(n => n.id === 'settings');
  const see = () => !!(S.mods && S.mods.advances && S.mods.advances.see);
  NAV.splice(at, 0,
    { id: 'advances', label: 'Employee Advances', roles: ROLES, render: viewAdvances, show: see });
  TOP.advances = 'Advances'; SHORT.advances = 'Advances';
  TOP.employees = 'Employees'; SHORT.employees = 'Employees';
  ICONS.advances = '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6"/><path d="M17 11h5M19.5 8.5v5"/>';
  ICONS.employees = '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="11" r="2.5"/><path d="M5.5 16.5c.6-1.6 2-2.5 3.5-2.5s2.9.9 3.5 2.5M15 10h3M15 14h3"/>';
})();

/* =========================== Employee Advances =========================== */
async function viewAdvances(el) {
  const AR = S.mods.advreq || {};
  const f = S.f.advances = S.f.advances || {};
  if (!f.tab) f.tab = AR.list && (AR.pending || AR.toGive) ? 'todo' : 'emp';
  if (!AR.list && f.tab === 'todo') f.tab = 'emp';
  if (f.only === undefined) f.only = 'pending';
  f.q = f.q || ''; f.sort = f.sort || 'outstanding'; f.dir = f.dir || -1;
  el.innerHTML = skel(6);
  load('listAdvances', { page: 1 }, r => {
    if (!r || !r.ok) { el.innerHTML = errBox(); return bindRetry(el); }
    const s = r.summary, todoN = (AR.pending || 0) + (AR.toGive || 0);
    el.innerHTML = `<div class="kpis">
        ${kpi('Total pending', inr(s.totalOut), 'to be recovered', { hl: true })}
        ${kpi('Employees with pending', s.empCount, 'pending > 0')}
        ${kpi('Recovered this month', inr(s.recMonth), 'salary + cash')}
      </div>
      <div class="tabs">${AR.list ? `<button class="tab ${f.tab === 'todo' ? 'on' : ''}" data-tab="todo">To do${todoN ? ` <span class="count">${todoN}</span>` : ''}</button>` : ''}
        <button class="tab ${f.tab === 'emp' ? 'on' : ''}" data-tab="emp">Employees</button></div>
      <div id="aBody"></div>`;
    $$('[data-tab]', el).forEach(t => t.onclick = () => { f.tab = t.dataset.tab; f.hist = false; viewAdvances(el); });
    const body = $('#aBody', el);
    if (f.tab === 'todo') return advTodoTab(body, f, el);
    advEmpTab(body, f, el, r.byEmployee);
  }, el);
}

/* =========================== Employees: kul liya · recovered · pending =========================== */
function advEmpTab(body, f, el, all) {
  const cols = [['EmpID', 'Emp ID', 0], ['EmpName', 'Name', 0], ['total', 'Total taken', 1], ['recovered', 'Recovered', 1], ['outstanding', 'Pending', 1], ['lastAdvance', 'Last advance', 0]];
  const draw = () => {
    const q = f.q.toLowerCase();
    const rows = all.filter(e => (f.only !== 'pending' || e.outstanding > 0) && (!q || (e.EmpName + ' ' + e.EmpID).toLowerCase().includes(q)))
      .sort((a, b) => { const x = a[f.sort], y = b[f.sort]; return (typeof x === 'number' ? x - y : String(x || '').localeCompare(String(y || ''), undefined, { numeric: true })) * f.dir; });
    const tot = rows.reduce((t, e) => { t.total += e.total; t.recovered += e.recovered; t.outstanding += e.outstanding; return t; }, { total: 0, recovered: 0, outstanding: 0 });
    $('#empTbl', body).innerHTML = `<thead><tr>${cols.map(c => `<th class="${c[2] ? 'right ' : ''}sortable" data-sort="${c[0]}">${c[1]}${f.sort === c[0] ? (f.dir > 0 ? ' ▲' : ' ▼') : ''}</th>`).join('')}</tr></thead>
      <tbody>${rows.map(e => `<tr class="click" data-emp="${esc(e.EmpID)}"><td>${esc(e.EmpID)}</td><td>${esc(e.EmpName)}</td>
        <td class="right">${inr(e.total)}</td><td class="right pos">${inr(e.recovered)}</td>
        <td class="right"><b class="${e.outstanding > 0 ? 'acc-t' : 'muted'}">${inr(e.outstanding)}</b></td><td>${esc(e.lastAdvance || '—')}</td></tr>`).join('') ||
        '<tr><td colspan="6">' + emptyBox(f.only === 'pending' ? 'No pending advances' : 'No advances yet') + '</td></tr>'}</tbody>
      ${rows.length ? `<tfoot><tr><td colspan="2">Total · ${rows.length} employee${rows.length === 1 ? '' : 's'}</td><td class="right">${inr(tot.total)}</td><td class="right">${inr(tot.recovered)}</td><td class="right">${inr(tot.outstanding)}</td><td></td></tr></tfoot>` : ''}`;
    $$('[data-sort]', body).forEach(th => th.onclick = () => { const k = th.dataset.sort; f.dir = f.sort === k ? -f.dir : (k === 'EmpName' || k === 'EmpID' ? 1 : -1); f.sort = k; draw(); });
    $$('[data-emp]', body).forEach(tr => tr.onclick = () => openEmpAdvance(tr.dataset.emp));
    body._rows = rows;
  };
  body.innerHTML = `<div class="toolbar">
      <input class="input search" id="q" placeholder="Search Emp ID or name…" value="${esc(f.q)}" />
      <div class="chips"><button class="chip ${f.only === 'pending' ? 'on' : ''}" data-only="pending">Pending only</button><button class="chip ${f.only !== 'pending' ? 'on' : ''}" data-only="all">All</button></div>
      <span class="spacer"></span><button class="btn btn-ghost" id="exp">Export CSV</button>
      ${isAdvMgr() ? '<button class="btn btn-primary btn-auto" id="bulkRec">+ Recovery</button>' : ''}</div>
    <div class="table-card"><div class="tbl-wrap"><table class="tbl" id="empTbl"></table></div></div>`;
  draw();
  $('#q', body).oninput = debounce(e => { f.q = e.target.value; draw(); }, 200);
  $$('[data-only]', body).forEach(c => c.onclick = () => { f.only = c.dataset.only; $$('[data-only]', body).forEach(x => x.classList.toggle('on', x === c)); draw(); });
  $('#exp', body).onclick = () => exportCSV('advances_by_employee', [['EmpID', 'Emp ID'], ['EmpName', 'Name'], ['total', 'Total taken'],
    ['recovered', 'Recovered'], ['outstanding', 'Pending'], ['lastAdvance', 'Last advance']], body._rows || []);
  const br = $('#bulkRec', body); if (br) br.onclick = () => formBulkRecovery(all.filter(e => e.outstanding > 0));
}

/* Ek entry me kai employees ki recovery — har employee ka amount uske sabse purane advance se */
function formBulkRecovery(list) {
  if (!list.length) return toast('No pending advances', false);
  const ref = uid(), sal = (S.cfg.RecoveryMode || []).filter(m => /salary/i.test(m))[0] || (S.cfg.RecoveryMode || [])[0] || '';
  const box = openModal(`
    <div class="m-head"><div><div class="m-title">Recovery</div><div class="muted sm">One entry for many employees · each amount is taken from that employee's oldest advance first</div></div><button class="x" data-close>&times;</button></div>
    <form class="form" novalidate>
      <label>Date<input class="input" type="date" name="Date" max="${today()}" value="${today()}" /></label>
      <label>Mode<select class="input" name="Mode">${opts(S.cfg.RecoveryMode || [], sal)}</select></label>
      <label id="smWrap">Salary month<input class="input" type="month" name="SalaryMonth" value="${today().slice(0, 7)}" /></label>
      <label>Remarks (optional)<input class="input" name="Remarks" maxlength="300" placeholder="e.g. November salary" /></label>
      <div class="full">
        <div class="toolbar" style="margin:4px 0 8px"><input class="input search" id="bq" placeholder="Search Emp ID or name…" />
          <span class="spacer"></span><button type="button" class="btn btn-ghost btn-sm" id="bClear">Clear all</button></div>
        <div class="table-card" style="max-height:46vh;overflow:auto"><table class="tbl">
          <thead><tr><th>Emp ID</th><th>Name</th><th class="right">Pending</th><th class="right" style="width:150px">Amount (₹)</th><th></th></tr></thead>
          <tbody>${list.map(e => `<tr data-row="${esc(e.EmpID)}" data-s="${esc((e.EmpID + ' ' + e.EmpName).toLowerCase())}">
            <td>${esc(e.EmpID)}</td><td>${esc(e.EmpName)}</td><td class="right">${inr(e.outstanding)}</td>
            <td class="right"><input class="input" type="number" min="0" step="1" inputmode="decimal" data-amt="${esc(e.EmpID)}" data-max="${e.outstanding}" style="text-align:right;height:34px" /></td>
            <td><button type="button" class="btn btn-ghost btn-sm" data-full="${esc(e.EmpID)}">Full</button></td></tr>`).join('')}</tbody>
        </table></div>
      </div>
      <div class="full" style="display:flex;justify-content:space-between;align-items:center;font-weight:600"><span id="bCount" class="muted"></span><span>Total: <span id="bTot">${inr(0)}</span></span></div>
      <div class="m-actions full"><button type="button" class="btn btn-ghost" data-close>Close</button><button type="submit" class="btn btn-primary btn-auto">Save recovery</button></div>
    </form>`, true);
  const form = $('form', box), sm = () => $('#smWrap', box).classList.toggle('hidden', !/salary/i.test($('[name=Mode]', form).value));
  const sum = () => {
    let t = 0, n = 0, bad = 0;
    $$('[data-amt]', box).forEach(i => {
      const v = num(i.value), over = v > num(i.dataset.max) + 0.001;
      i.closest('tr').classList.toggle('row-bad', over); i.style.borderColor = over ? '#e5484d' : '';
      if (v > 0) { t += v; n++; } if (over) bad++;
    });
    $('#bTot', box).textContent = inr(t);
    $('#bCount', box).textContent = n ? n + ' employee' + (n === 1 ? '' : 's') + (bad ? ' · ' + bad + ' more than pending' : '') : 'Enter amounts for the employees to recover';
    return { t, n, bad };
  };
  $('[name=Mode]', form).onchange = sm; sm();
  $$('[data-amt]', box).forEach(i => i.oninput = sum);
  $$('[data-full]', box).forEach(b => b.onclick = () => { const i = $(`[data-amt="${CSS.escape(b.dataset.full)}"]`, box); i.value = i.dataset.max; sum(); });
  $('#bClear', box).onclick = () => { $$('[data-amt]', box).forEach(i => { i.value = ''; }); sum(); };
  $('#bq', box).oninput = e => { const q = e.target.value.toLowerCase(); $$('[data-row]', box).forEach(tr => tr.classList.toggle('hidden', !!q && !tr.dataset.s.includes(q))); };
  sum();
  form.onsubmit = async ev => {
    ev.preventDefault();
    const st = sum(), rec = formData(form);
    if (!st.n) return toast('Enter at least one amount', false);
    if (st.bad) return toast('Some amounts are more than pending', false);
    const err = vDate(rec.Date) || (!rec.Mode ? 'Select mode' : null) || (/salary/i.test(rec.Mode) && !rec.SalaryMonth ? 'Select salary month' : null);
    if (err) return toast(err, false);
    if (!/salary/i.test(rec.Mode)) rec.SalaryMonth = '';
    rec.rows = $$('[data-amt]', box).filter(i => num(i.value) > 0).map(i => ({ EmpID: i.dataset.amt, Amount: num(i.value) }));
    rec.ClientRef = ref;
    if (!(await confirmBox('Save recovery?', st.n + ' employee' + (st.n === 1 ? '' : 's') + ' · total ' + inr(st.t), 'Save'))) return;
    const r = await submit(form, 'addBulkRecovery', { record: JSON.stringify(rec) });
    if (!r) return;
    closeModal(); toast('Recovery saved — ' + r.count + ' employee' + (r.count === 1 ? '' : 's')); refreshView();
  };
}

/* Employee advance khata: totals + every advance and recovery with running balance */
function openEmpAdvance(empId, pre) {
  const box = openModal(`<div class="m-head"><div><div class="m-title">Loading…</div></div><button class="x" data-close>&times;</button></div>${skel(4)}`, true);
  if (pre) { memoSet('employeeAdvances', { empId }, pre); box._tok = (box._tok || 0) + 1; return renderEmpAdvance(box, pre, empId); }
  load('employeeAdvances', { empId }, r => renderEmpAdvance(box, r, empId), box);
}

function renderEmpAdvance(box, r, empId) {
  if ($('#modal').classList.contains('hidden')) return;
  if (!r || !r.ok) {
    box.innerHTML = `<div class="m-head"><div><div class="m-title">Employee advance</div></div><button class="x" data-close>&times;</button></div>${emptyBox((r && r.message) || 'Could not load')}`;
    return;
  }
  const t = r.totals, e = r.emp, mgr = isAdvMgr();
  const line = x => x.type === 'Advance'
    ? `<tr><td>${esc(x.date)}</td><td><span class="tx tx-adv">Advance given</span><div class="muted sm">${esc(x.ref)} · by ${esc(x.by)} · ${esc(x.note)}</div></td>
         <td class="right">${inr(x.amount)}</td><td class="right"></td><td class="right"><b>${inr(x.balance)}</b></td>${mgr ? '<td></td>' : ''}</tr>`
    : `<tr><td>${esc(x.date)}</td><td><span class="tx tx-rec">Recovered</span><div class="muted sm">${esc(x.mode)}${x.month ? ' · ' + esc(monthName(x.month)) : ''}${x.note ? ' · ' + esc(x.note) : ''} · by ${esc(x.by)}</div></td>
         <td class="right"></td><td class="right pos">${inr(x.amount)}</td><td class="right"><b>${inr(x.balance)}</b></td>
         ${mgr ? `<td class="right"><button class="icon-btn" title="Remove recovery" data-del="${esc(x.key)}">&times;</button></td>` : ''}</tr>`;
  box.innerHTML = `
    <div class="m-head">${avatar(e.EmpName, 'lg')}<div><div class="m-title">${esc(e.EmpName)}</div>
      <div class="muted sm">${esc(e.EmpID)} · Advance khata</div></div>
      ${t.outstanding > 0 ? badge(t.recovered > 0 ? 'Partly Recovered' : 'Outstanding') : badge('Recovered')}<button class="x" data-close>&times;</button></div>
    <div class="stat-row" style="grid-template-columns:repeat(3,1fr)">
      <div class="stat"><span>Total taken</span><b>${inr(t.taken)}</b><small class="muted sm">${t.times} time${t.times === 1 ? '' : 's'}</small></div>
      <div class="stat"><span>Recovered</span><b class="pos">${inr(t.recovered)}</b><small class="muted sm">${t.recoveries} time${t.recoveries === 1 ? '' : 's'}</small></div>
      <div class="stat hl"><span>To recover</span><b>${inr(t.outstanding)}</b><small class="muted sm">${t.outstanding > 0 ? 'still pending' : 'fully settled'}</small></div>
    </div>
    <div class="progress" style="margin-bottom:6px"><span style="width:${t.taken ? Math.min(100, t.recovered / t.taken * 100).toFixed(1) : 0}%"></span></div>
    <div class="muted sm" style="text-align:right">${t.taken ? Math.round(t.recovered / t.taken * 100) : 0}% recovered</div>
    <div class="m-section"><h4>History</h4>
      <div class="table-card"><div class="tbl-wrap"><table class="tbl">
        <thead><tr><th>Date</th><th>Details</th><th class="right">Advance</th><th class="right">Recovered</th><th class="right">Balance</th>${mgr ? '<th></th>' : ''}</tr></thead>
        <tbody>${r.entries.map(line).join('')}</tbody>
        <tfoot><tr><td colspan="2">Total</td><td class="right">${inr(t.taken)}</td><td class="right">${inr(t.recovered)}</td><td class="right">${inr(t.outstanding)}</td>${mgr ? '<td></td>' : ''}</tr></tfoot>
      </table></div></div></div>
    <div class="m-actions" style="margin-top:18px">
      <button class="btn btn-ghost" data-exp>Export CSV</button>
      ${mgr && t.outstanding > 0 ? '<button class="btn btn-primary btn-auto" data-add>+ Add Recovery</button>' : ''}
    </div>`;
  $('[data-exp]', box).onclick = () => exportCSV('advance_' + e.EmpName.replace(/\s+/g, '_'),
    [['date', 'Date'], ['type', 'Type'], ['ref', 'Ref'], ['mode', 'Mode'], ['month', 'Salary month'], ['note', 'Details'], ['by', 'By'], ['amount', 'Amount'], ['balance', 'Balance']], r.entries);
  const add = $('[data-add]', box);
  if (add) add.onclick = () => formEmpRecovery(e, t.outstanding);
  $$('[data-del]', box).forEach(b => b.onclick = async () => {
    if (!(await confirmBox('Remove recovery', 'This recovery will be removed and the balance will go up again. Continue?', 'Remove', true))) return;
    const x = await act(b, 'deleteEmpRecovery', { empId, key: b.dataset.del }, 'Recovery removed');
    if (x) { refreshView(); openEmpAdvance(empId, x.statement); }
  });
}

function monthName(ym) {
  const [y, m] = String(ym).split('-');
  return y && m ? new Date(+y, +m - 1, 1).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' }) : ym;
}

function formEmpRecovery(emp, out) {
  const key = 'rec_' + emp.EmpID, d = getDraft(key), ref = d.ClientRef || uid();
  const box = openModal(`
    <div class="m-head"><div><div class="m-title">Add Recovery</div><div class="muted sm">${esc(emp.EmpName)} · To recover ${inr(out)}</div></div><button class="x" data-close>&times;</button></div>
    <form class="form" novalidate>
      <label>Date<input class="input" type="date" name="Date" max="${today()}" value="${esc(d.Date || today())}" /></label>
      <label>Amount (₹)<input class="input" type="number" name="Amount" inputmode="decimal" min="1" max="${out}" step="0.01" value="${esc(d.Amount || '')}" />
        <span class="hint"><a href="#" data-full>Recover full ${inr(out)}</a></span></label>
      <label>Recovery mode<select class="input" name="Mode">${opts(S.cfg.RecoveryMode, d.Mode || S.cfg.RecoveryMode[0], 'Select mode')}</select></label>
      <label id="smWrap">Salary month<input class="input" type="month" name="SalaryMonth" value="${esc(d.SalaryMonth || today().slice(0, 7))}" /></label>
      <label class="full">Remarks<textarea class="input" name="Remarks" rows="2" maxlength="300">${esc(d.Remarks || '')}</textarea></label>
      <p class="hint full">Adjusted against the oldest advance first.</p>
      <div class="m-actions full"><button type="button" class="btn btn-ghost" data-back>Back</button><button type="submit" class="btn btn-primary btn-auto">Save Recovery</button></div>
    </form>`);
  const form = $('form', box), mode = $('[name=Mode]', form);
  const syncMonth = () => $('#smWrap', box).classList.toggle('hidden', !/salary/i.test(mode.value));
  mode.onchange = syncMonth; syncMonth();
  $('[data-full]', box).onclick = ev => { ev.preventDefault(); $('[name=Amount]', form).value = out; };
  $('[data-back]', box).onclick = () => openEmpAdvance(emp.EmpID);
  trackDraft(form, key, ref);
  form.onsubmit = async ev => {
    ev.preventDefault();
    const rec = formData(form); rec.EmpID = emp.EmpID; rec.ClientRef = ref;
    if (!/salary/i.test(rec.Mode)) rec.SalaryMonth = '';
    const err = vDate(rec.Date) || vMoney(rec.Amount) || (num(rec.Amount) > out ? 'Amount cannot be more than ' + inr(out) : null) ||
      vReq(rec.Mode, 'Recovery mode') || (/salary/i.test(rec.Mode) ? vReq(rec.SalaryMonth, 'Salary month') : null);
    if (err) return toast(err, false);
    const r = await submit(form, 'addEmpRecovery', { record: JSON.stringify(rec) });
    if (!r) return;
    clearDraft(key); toast('Recovery saved'); refreshView(); openEmpAdvance(emp.EmpID, r.statement);
  };
}

/* =========================== Employees master =========================== */
async function viewEmployees(el, params = {}) {
  const f = S.f.employees = S.f.employees || { q: '', showInactive: false };
  el.innerHTML = skel(6);
  load('listEmployees', params.refresh ? { refresh: '1' } : {}, r => {
  if (!r || !r.ok) { el.innerHTML = errBox(); return bindRetry(el); }
  S.params = {};
  const all = r.rows;
  S.employees = all.filter(e => e.Active).map(e => ({ id: e.EmpID, name: e.Name, dept: e.Department }));
  const render = () => {
    const q = f.q.toLowerCase();
    const rows = all.filter(e => (f.showInactive || e.Active) && (!q || JSON.stringify(e).toLowerCase().includes(q)));
    $('#empBody', el).innerHTML = `<div class="table-card"><div class="tbl-wrap"><table class="tbl">
      <thead><tr><th>Emp ID</th><th>Name</th><th>Department</th><th>Mobile</th><th>Status</th></tr></thead>
      <tbody>${rows.map(e => `<tr><td>${esc(e.EmpID)}</td><td>${esc(e.Name)}</td><td>${esc(e.Department)}</td>
        <td>${esc(e.Mobile)}</td><td>${badge(e.Active ? 'Active' : 'Inactive')}</td></tr>`).join('') ||
        '<tr><td colspan="5">' + emptyBox('No employees found') + '</td></tr>'}</tbody></table></div></div>
      <div class="pager muted sm">${rows.length} employees</div>`;
  };
  el.innerHTML = `<div class="note">Employees come from the company <b>Employee Master</b> sheet. Add or update employees there; changes show here within 5 minutes, or tap Sync now.</div>
    <div class="toolbar">
      <input class="input search" id="q" placeholder="Search employee…" value="${esc(f.q)}" />
      <label class="check"><input type="checkbox" id="inact" ${f.showInactive ? 'checked' : ''}/> Show inactive</label>
      <span class="spacer"></span>
      <button class="btn btn-ghost" id="exp">Export CSV</button>
      <button class="btn btn-primary btn-auto" id="sync">Sync now</button></div><div id="empBody"></div>`;
  $('#q', el).oninput = e => { f.q = e.target.value; render(); };
  $('#inact', el).onchange = e => { f.showInactive = e.target.checked; render(); };
  $('#sync', el).onclick = () => viewEmployees(el, { refresh: true });
  $('#exp', el).onclick = () => exportCSV('employees', [['EmpID', 'Emp ID'], ['Name', 'Name'], ['Department', 'Department'], ['Mobile', 'Mobile'], ['Active', 'Active']], all);
  render();
  }, el);
}

/* =========================== To do (CashAdvReq.gs): approve / give · History =========================== */
function advTodoTab(body, f, el) {
  const AR = S.mods.advreq || {};
  f.hq = f.hq || ''; f.hs = f.hs || ''; f.reqPage = f.reqPage || 1;
  const params = f.hist ? { status: f.hs || 'history', q: f.hq, page: f.reqPage } : { status: 'todo', page: f.reqPage };
  body.innerHTML = skel(4);
  load('advanceRequests', params, r => {
    if (!r || !r.ok) { body.innerHTML = errBox(); return bindRetry(body); }
    const acts = q => {
      if (q.Status === 'Pending' && AR.approve && String(q.EmpID) !== String((S.me && S.me.empId) || ''))
        return `<button class="btn btn-ok btn-sm" data-ap="${esc(q.RequestID)}">Approve</button> <button class="btn btn-danger btn-sm" data-rj="${esc(q.RequestID)}">Reject</button>`;
      if (q.Status === 'Approved' && (AR.give || AR.direct)) return `<button class="btn btn-primary btn-sm" data-gv="${esc(q.RequestID)}">Give advance</button>`;
      return '';
    };
    const step = q => q.Status === 'Pending' ? '<span class="badge b-pending">To approve</span>' : q.Status === 'Approved' ? '<span class="badge b-open">To give</span>' : advBadge(q.Status);
    body.innerHTML = `<div class="toolbar">
        ${f.hist ? `<button class="btn btn-ghost btn-sm" id="hBack">← To do</button>
          <input class="input search" id="hq" placeholder="Search Emp ID, name or request…" value="${esc(f.hq)}" />
          <select class="input" id="hs">${opts(['Given', 'Rejected', 'Cancelled'], f.hs, 'All')}</select>`
          : `<span class="muted sm">Requests waiting for approval or payment</span>`}
        <span class="spacer"></span>
        ${!f.hist ? '<button class="btn btn-ghost" id="hOpen">History</button>' : ''}
        ${AR.direct ? '<button class="btn btn-ghost" id="dirAdv">+ Direct advance</button>' : ''}</div>
      <div class="table-card"><div class="tbl-wrap"><table class="tbl">
        <thead><tr><th>Request</th><th>Employee</th><th class="right">Amount</th><th>Reason</th><th class="right">Current pending</th><th>Status</th><th></th></tr></thead>
        <tbody>${r.rows.map(q => `<tr><td>${esc(q.RequestID)}<div class="muted sm">${esc(q.Date)}</div></td><td>${who(q.EmpName, q.EmpID)}</td>
          <td class="right">${advAmt(q)}</td><td class="wrap">${esc(q.Reason)}</td>
          <td class="right">${num(q.EmpOutstanding) ? inr(q.EmpOutstanding) : '—'}</td>
          <td>${step(q)}${q.DecidedBy ? `<div class="muted sm">${esc(q.DecidedBy)}${q.DecideNote ? ' — ' + esc(q.DecideNote) : ''}</div>` : ''}${q.AdvanceID ? `<div class="muted sm">${esc(q.AdvanceID)} · ${esc(q.GivenBy)}</div>` : ''}</td>
          <td class="right nowrap">${f.hist ? '' : acts(q)}</td></tr>`).join('') ||
          '<tr><td colspan="7">' + emptyBox(f.hist ? 'Nothing found' : 'Nothing to do — all clear') + '</td></tr>'}</tbody></table></div></div>${pager(r)}`;
    const byId = id => r.rows.find(q => q.RequestID === id);
    $$('[data-ap]', body).forEach(b => b.onclick = () => approveAdv(byId(b.dataset.ap), b));
    $$('[data-rj]', body).forEach(b => b.onclick = () => rejectAdv(byId(b.dataset.rj), b));
    $$('[data-gv]', body).forEach(b => b.onclick = () => giveAdv(byId(b.dataset.gv), b));
    const ho = $('#hOpen', body); if (ho) ho.onclick = () => { f.hist = true; f.reqPage = 1; advTodoTab(body, f, el); };
    const hb = $('#hBack', body); if (hb) hb.onclick = () => { f.hist = false; f.reqPage = 1; advTodoTab(body, f, el); };
    const hq = $('#hq', body); if (hq) hq.oninput = debounce(e => { f.hq = e.target.value; f.reqPage = 1; advTodoTab(body, f, el); }, 350);
    const hs = $('#hs', body); if (hs) hs.onchange = e => { f.hs = e.target.value; f.reqPage = 1; advTodoTab(body, f, el); };
    const d = $('#dirAdv', body); if (d) d.onclick = formDirectAdvance;
    bindPager(body, p => { f.reqPage = p; advTodoTab(body, f, el); });
  }, body);
}

/* Owner / Admin: advance without a request */
function formDirectAdvance() {
  const ref = uid();
  const empOpts = (S.employees || []).map(e => `<option value="${esc(e.id)}">${esc(e.name)} · ${esc(e.id)}</option>`).join('');
  const box = openModal(`
    <div class="m-head"><div><div class="m-title">Direct advance</div><div class="muted sm">Without a request — added straight to the ledger</div></div><button class="x" data-close>&times;</button></div>
    <form class="form" novalidate>
      <label class="full">Employee<select class="input" name="EmpID"><option value="">Select employee</option>${empOpts}</select></label>
      <label>Date<input class="input" type="date" name="Date" max="${today()}" value="${today()}" /></label>
      <label>Amount (₹)<input class="input" type="number" name="Amount" inputmode="decimal" min="1" step="1" /></label>
      <label class="full">Reason<textarea class="input" name="Reason" rows="2" maxlength="300"></textarea></label>
      <div class="m-actions full"><button type="button" class="btn btn-ghost" data-close>Close</button><button type="submit" class="btn btn-primary btn-auto">Save</button></div>
    </form>`);
  const form = $('form', box);
  form.onsubmit = async ev => {
    ev.preventDefault();
    const rec = formData(form); rec.ClientRef = ref;
    const err = vReq(rec.EmpID, 'Employee') || vDate(rec.Date) || vMoney(rec.Amount) || vReq(rec.Reason, 'Reason');
    if (err) return toast(err, false);
    const r = await submit(form, 'directAdvance', { record: JSON.stringify(rec) });
    if (!r) return;
    closeModal(); toast('Advance added to the ledger'); refreshView();
  };
}
