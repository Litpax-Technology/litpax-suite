/* Service — Delays / FMS (v14) — existing Service app se */
let DLY = [], DLY_STEPS = [], DLY_EVENTS = [], DLY_STAGES = [], DLY_OFF = 0, DLY_ROLE = '', dlyMode = 'grid', dlyView = 'late', dlyTeam = '', dlyLimit = 100, dlyTimer = 0, dlyScope = 'open', DLY_FULL = false;
const DLY_GRID_VIEWS = [['late', 'Late'], ['open', 'Open'], ['done', 'Completed'], ['all', 'All']];
const DLY_LIST_VIEWS = [['late', 'Late'], ['soon', 'Late + due in 4h'], ['pending', 'All pending'], ['done', 'Done'], ['all', 'Everything']];
const dlyNow = () => Date.now() + DLY_OFF;

function openDelays() {
  dlyLoad(false);
  clearInterval(dlyTimer);
  dlyTimer = setInterval(() => {
    if (CURRENT !== 'delays') return clearInterval(dlyTimer);
    if (document.visibilityState === 'visible') dlyLoad(true);
  }, 60000);
}
async function dlyLoad(silent, full) {
  if (full === undefined) full = DLY_FULL;
  if ((!DLY.length || full !== DLY_FULL) && !silent) $('dlyBody').innerHTML = '<div class="skeleton sk-card"></div>'.repeat(3);
  try {
    const r = await api(full ? { action: 'getFms', all: '1' } : { action: 'getFms' });
    if (!r || !r.ok) { if (!silent) toast('❌ ' + ((r && r.msg) || 'Could not load delays')); return; }
    DLY = r.tasks || []; DLY_FULL = !!full; DLY_STEPS = r.steps || []; DLY_EVENTS = r.events || []; DLY_STAGES = r.stages || CONFIG.STAGES || []; DLY_ROLE = r.role || role(); DLY_OFFICE = r.office || { on: false };
    const sv = tsOf(r.now); DLY_OFF = sv ? sv - Date.now() : 0;
    dlyRender();
  } catch (e) { if (e !== 'auth' && !silent && !DLY.length) $('dlyBody').innerHTML = '<div class="empty">Could not load data ❌</div>'; }
}
function dlySet(k, v) { if (k === 'scope') { dlyScope = v; dlyLimit = 100; if (v !== 'open' && !DLY_FULL) { dlyLoad(false, true); return; } } else if (k === 'mode') { dlyMode = v; dlyView = 'late'; } else if (k === 'view') dlyView = v; else dlyTeam = v; dlyLimit = 100; dlyRender(); }

// one task → state + minutes late (Pending: late = now past planned · Done: late = it finished after planned)
function dlyModel(x) {
  const p = tsOf(x.planned), a = tsOf(x.actual), now = dlyNow(), pending = x.status === 'Pending';
  let state, over = 0;
  if (pending) { over = now - p; state = over > 0 ? 'late' : (over > -4 * 3600e3 ? 'soon' : 'ok'); }
  else if (x.status === 'Skipped') state = 'skipped';
  else if (x.status === 'Done' && !x.actual) state = 'norec';
  else { over = (Number(x.delay) || 0) * 3600e3; state = over > 0 ? 'donelate' : 'done'; }
return Object.assign({}, x, { _p: p, _a: a, _over: over, _state: state, _pending: pending });
}
const dlyColKey = t => t.sid || ('n:' + t.step);
// columns = the steps set up in ⚙ Steps (switched-off steps only while they still have tasks)
function dlyCols() {
  const used = {};
  DLY.forEach(t => { if (t.sid) used[t.sid] = 1; });
  return DLY_STEPS.filter(s => s.active !== false || used[s.id]).map(s => [s.id, s.name, s.team])
    .filter(c => (DLY_ROLE !== 'service' || c[2] === 'service') && (DLY_ROLE !== 'repair' || c[2] === 'repair') && (!dlyTeam || c[2] === dlyTeam));
}
// the task that represents a step: a pending one first, otherwise the latest finished one
function dlyPick(list) {
  const rank = t => t._pending ? 3 : t.status === 'Done' ? 2 : t.status === 'Skipped' ? 1 : 0;
  let best = null;
  list.forEach(t => {
    if (!rank(t)) return;
    if (!best || rank(t) > rank(best) || (rank(t) === rank(best) && String(t.created) > String(best.created))) best = t;
  });
  return best;
}
// grid rows: one per battery/charger once received, otherwise one per ticket
function dlyRows(all) {
  const byT = {};
  all.forEach(t => (byT[t.tid] = byT[t.tid] || []).push(t));
  const rows = [];
  Object.keys(byT).forEach(tid => {
    const list = byT[tid], head = list[0], items = {};
  list.forEach(t => { if (t.scope === 'item') items[t.ref] = t.item || t.ref; });
    const ids = Object.keys(items), tk = list.filter(t => t.scope !== 'item');
    (ids.length ? ids : ['']).forEach(ref => {
      const mine = tk.concat(ref ? list.filter(t => t.ref === ref && t.scope === 'item') : []);
      const cells = {};
      const g = {};
      mine.forEach(t => (g[dlyColKey(t)] = g[dlyColKey(t)] || []).push(t));
      Object.keys(g).forEach(k => { cells[k] = dlyPick(g[k]); });
      const pend = Object.keys(cells).map(k => cells[k]).filter(c => c && c._pending);
      rows.push({ tid, ref, label: ref ? ref : tid, item: ref ? items[ref] : '', company: head.company, person: head.person, phone: head.phone, city: head.city, cells,
        late: pend.some(c => c._state === 'late'), open: pend.length > 0, worst: pend.reduce((m, c) => Math.max(m, c._over), 0),
        last: mine.reduce((m, t) => String(t.created) > m ? String(t.created) : m, '') });
    });
  });
  return rows;
}
function dlyCellHtml(c) {
  if (!c) return '<td class="fms-c none">—</td>';
  if (c._state === 'skipped') return '<td class="fms-c skip" title="The other path was taken">Skipped</td>';
  if (c._state === 'norec') return '<td class="fms-c skip" title="Finished, but the time was never recorded" data-id="' + esc(c.id) + '" onclick="dlyOpen(this.dataset.id)">Done<small>time not recorded</small></td>';
  const P = 'P ' + fmtDT(c._p);
  let cls, body;
  if (c._pending) {
    cls = c._state;
    body = '<span class="fms-p">' + P + '</span>' + (c._state === 'late' ? '<b class="fms-l">Late ' + fmtDur(c._over) + '</b>' : c._state === 'soon' ? '<b class="fms-s">in ' + fmtDur(-c._over) + '</b>' : '<span class="fms-w">waiting</span>');
  } else {
    cls = c._state;
    body = '<span class="fms-p">' + P + '</span><span class="fms-a">A ' + fmtDT(c._a) + '</span>' + (c.result ? '<b class="fms-r ' + (c.result === 'Yes' ? 'y' : 'n') + '">' + esc(c.result) + '</b>' : '') + (c._over > 0 ? '<b class="fms-l">+' + fmtDur(c._over) + '</b>' : '<b class="fms-ok">✓ on time</b>');
  }
  return '<td class="fms-c ' + cls + (c.edited ? ' chg' : '') + '" data-id="' + esc(c.id) + '" onclick="dlyOpen(this.dataset.id)">' + body + '</td>';
}
function dlyRender() {
  if (!$('dlyBody')) return;
  const isShut = x => x.tstatus === 'Closed' || x.tstatus === 'Cancelled';
  const all = DLY.map(dlyModel).filter(x => dlyScope === 'all' || (dlyScope === 'closed') === isShut(x)), q = ($('dlySearch').value || '').trim().toLowerCase();
  const pend = all.filter(x => x._pending), late = pend.filter(x => x._state === 'late'), soon = pend.filter(x => x._state === 'soon');
  const done = all.filter(x => x.status === 'Done' && x._a), onTime = done.filter(x => !(Number(x.delay) > 0)).length;
  const kpi = (lbl, val, cls, sub) => '<div class="kpi ' + (cls || '') + '"><span>' + lbl + '</span><b>' + val + '</b>' + (sub ? '<small>' + sub + '</small>' : '') + '</div>';
  $('dlyKpis').innerHTML = kpi('Late now', late.length, late.length ? 'late' : 'good', 'pending past planned time') +
    kpi('Due in 4 hours', soon.length, soon.length ? 'risk' : '', 'about to go late') +
    kpi('Done on time', done.length ? Math.round(onTime * 100 / done.length) + '%' : '—', done.length && onTime / done.length < .8 ? 'risk' : 'good', done.length + ' finished steps') +
    kpi('Time changed', pend.filter(x => x.edited).length, '', 'planned time edited by admin');
  $('dlyMode').innerHTML = [['grid', 'Grid'], ['list', 'Task list']].map(m => '<button type="button" class="chip' + (dlyMode === m[0] ? ' on' : '') + '" onclick="dlySet(\'mode\',\'' + m[0] + '\')">' + m[1] + '</button>').join('') +
    '<span class="fms-sep"></span>' + [['open', 'Open tickets'], ['closed', 'Closed'], ['all', 'All']].map(m => '<button type="button" class="chip' + (dlyScope === m[0] ? ' on' : '') + '" onclick="dlySet(\'scope\',\'' + m[0] + '\')">' + m[1] + '</button>').join('');
  const multi = DLY_ROLE !== 'service' && DLY_ROLE !== 'repair';
  $('dlyTeams').style.display = multi ? '' : 'none';
     if ($('dlyStepsBtn')) $('dlyStepsBtn').style.display = can('admin') ? '' : 'none';
  if (multi) $('dlyTeams').innerHTML = [['', 'All teams'], ['service', 'Service'], ['repair', 'Repair']].map(t =>
    '<button type="button" class="chip' + (dlyTeam === t[0] ? ' on' : '') + '" onclick="dlySet(\'team\',\'' + t[0] + '\')">' + t[1] + '<b>' + late.filter(x => !t[0] || x.team === t[0]).length + '</b></button>').join('');
  const views = dlyMode === 'grid' ? DLY_GRID_VIEWS : DLY_LIST_VIEWS;
  if (!views.some(v => v[0] === dlyView)) dlyView = 'late';
  const base = all.filter(x => !multi || !dlyTeam || x.team === dlyTeam);
  const hay = x => [x.step, x.tid, x.ref, x.company, x.person, x.phone, x.dealer, x.city, x.item].join(' ').toLowerCase();
  if (dlyMode === 'grid') {
    let rows = dlyRows(base);
    const n = { late: rows.filter(r => r.late).length, open: rows.filter(r => r.open).length, done: rows.filter(r => !r.open).length, all: rows.length };
    $('dlyViews').innerHTML = views.map(v => '<button type="button" class="chip' + (dlyView === v[0] ? ' on' : '') + '" onclick="dlySet(\'view\',\'' + v[0] + '\')">' + v[1] + '<b>' + n[v[0]] + '</b></button>').join('');
    rows = rows.filter(r => dlyView === 'all' || (dlyView === 'late' ? r.late : dlyView === 'open' ? r.open : !r.open));
    if (q) rows = rows.filter(r => [r.tid, r.ref, r.item, r.company, r.person, r.phone, r.city].join(' ').toLowerCase().indexOf(q) !== -1);
    rows.sort((a, b) => (b.late - a.late) || (b.worst - a.worst) || (a.last < b.last ? 1 : -1));
    const cols = dlyCols(), shown = rows.slice(0, dlyLimit);
    $('dlyBody').innerHTML = rows.length ? '<div class="fms-wrap"><table class="fms-t"><thead><tr><th class="fms-id">Ticket / Battery</th><th class="fms-cu">Customer</th>' +
      cols.map(c => '<th class="' + (c[2] === 'repair' ? 'rep' : 'svc') + '">' + esc(c[1]) + '</th>').join('') + '</tr></thead><tbody>' +
      shown.map(r => '<tr class="' + (r.late ? 'late' : '') + '"><td class="fms-id">' + lk(r.ref ? 'item' : 'ticket', r.label, r.tid, r.label) + (r.item ? '<small>' + esc(r.item) + '</small>' : '') + '</td>' +
        '<td class="fms-cu"><b>' + esc(r.company || r.person || '—') + '</b><small>' + esc([r.person && r.company ? r.person : '', r.city].filter(Boolean).join(' · ')) + '</small></td>' +
        cols.map(c => dlyCellHtml(r.cells[c[0]])).join('') + '</tr>').join('') + '</tbody></table></div>' +
      (rows.length > dlyLimit ? '<button class="btn btn-ghost btn-block" onclick="dlyLimit+=100;dlyRender()">Show more (' + (rows.length - dlyLimit) + ')</button>' : '') +
      '<div class="fms-key"><span class="k late"></span>Late <span class="k soon"></span>Due in 4h <span class="k ok"></span>Waiting <span class="k done"></span>Done on time <span class="k donelate"></span>Done late · tap a cell for details</div>'
      : '<div class="empty">' + (dlyView === 'late' ? '🎉 Nothing is late right now' : 'No records here') + '</div>';
    return;
  }
  // ----- task list -----
  const fil = {
    late: x => x._state === 'late', soon: x => x._pending && x._state !== 'ok', pending: x => x._pending,
    done: x => x.status === 'Done', all: x => x._pending || x.status === 'Done'
  };
  const cnt = k => base.filter(fil[k]).length;
  $('dlyViews').innerHTML = views.map(v => '<button type="button" class="chip' + (dlyView === v[0] ? ' on' : '') + '" onclick="dlySet(\'view\',\'' + v[0] + '\')">' + v[1] + '<b>' + cnt(v[0]) + '</b></button>').join('');
  let rows = base.filter(fil[dlyView]);
  if (q) rows = rows.filter(x => hay(x).indexOf(q) !== -1);
  rows.sort((a, b) => dlyView === 'done' || dlyView === 'all' ? (b._a || b._p) - (a._a || a._p) : a._p - b._p);
  const shown = rows.slice(0, dlyLimit), admin = can('admin');
  $('dlyBody').innerHTML = rows.length ? '<div class="fms-wrap"><table class="fms-t list"><thead><tr><th>Step</th><th>Ticket / Battery</th><th>Customer</th><th>Team</th><th>Planned</th><th>Actual</th><th>Delay</th><th>Status</th><th></th></tr></thead><tbody>' +
    shown.map(x => {
      const st = x._pending ? (x._state === 'late' ? '<b class="fms-l">Late</b>' : x._state === 'soon' ? '<b class="fms-s">Due soon</b>' : '<span class="fms-w">Pending</span>') : '<b class="fms-ok">Done' + (x.result ? ' · ' + esc(x.result) : '') + '</b>' + (x._state === 'norec' ? '<small>time not recorded</small>' : '');
      const dl = x._pending ? (x._state === 'late' ? '<b class="fms-l">+' + fmtDur(x._over) + '</b>' : '—') : x._state === 'norec' ? '—' : (x._over > 0 ? '<b class="fms-l">+' + fmtDur(x._over) + '</b>' : '<span class="fms-ok">0</span>');
      return '<tr class="' + (x._state === 'late' ? 'late' : '') + '"><td><b>' + esc(x.step) + '</b></td><td class="fms-id">' + lk(dlyRefType(x), x.ref, x.tid, x.ref) + (x.item ? '<small>' + esc(x.item) + '</small>' : '') + '</td>' +
        '<td class="fms-cu"><b>' + esc(x.company || x.person || '—') + '</b></td><td><span class="pill pill-' + (x.team === 'repair' ? 'amber' : 'blue') + '">' + esc(x.team) + '</span></td>' +
        '<td>' + esc(fmtDT(x._p)) + (x.edited ? '<small>was ' + esc(fmtDT(tsOf(x.orig))) + '</small>' : '') + '</td><td>' + (x._a ? esc(fmtDT(x._a)) : '—') + '</td><td>' + dl + '</td><td>' + st + '</td>' +
        '<td>' + (admin && x._pending ? '<button type="button" class="btn btn-ghost btn-sm" data-id="' + esc(x.id) + '" onclick="dlyOpen(this.dataset.id)">Change time</button>' : '') + '</td></tr>';
    }).join('') + '</tbody></table></div>' + (rows.length > dlyLimit ? '<button class="btn btn-ghost btn-block" onclick="dlyLimit+=100;dlyRender()">Show more (' + (rows.length - dlyLimit) + ')</button>' : '')
    : '<div class="empty">' + (dlyView === 'late' ? '🎉 Nothing is late right now' : 'No steps here') + '</div>';
}
function dlyRefType(x) { return x.scope === 'item' ? 'item' : x.scope === 'pickup' ? 'pickup' : 'ticket'; }

// details of one step · admin can move a pending step's planned time
function dlyOpen(id) {
  const x = DLY.map(dlyModel).find(t => t.id === id); if (!x) return;
  const d = new Date(x._p), val = d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) + 'T' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  const kv = [['Step', esc(x.step) + ' · ' + esc(x.team)], ['Record', lk(dlyRefType(x), x.ref, x.tid, x.ref)], ['Customer', esc(x.company || x.person)],
    ['Planned', esc(fmtDT(x._p))], ['Actual', x._a ? esc(fmtDT(x._a)) : (x._state === 'norec' ? 'time not recorded' : 'not done yet')],
    ['Delay', x._pending ? (x._state === 'late' ? '+' + fmtDur(x._over) + ' so far' : 'not late') : (x._state === 'norec' ? 'not known' : x._over > 0 ? '+' + fmtDur(x._over) : 'on time')],
    ['Status', esc(x.status)], ['Time changed', x.edited ? 'was ' + esc(fmtDT(tsOf(x.orig))) + ' · ' + esc(x.edited) + ' · ' + esc(x.why || '') : '']];
  modalOpen(x.step, kvh(kv) + (can('admin') && x._pending ?
    '<label class="lbl" style="margin-top:12px">New planned time</label><input id="dlyNew" type="datetime-local" class="search" value="' + val + '">' +
    '<label class="lbl">Reason (required)</label><input id="dlyWhy" class="search" placeholder="e.g. customer asked for later pickup">' +
    '<button type="button" class="btn btn-primary btn-block" data-id="' + esc(id) + '" onclick="dlySave(this)">Change planned time</button>' : ''));
}
async function dlySave(btn) {
  const planned = $('dlyNew').value, reason = ($('dlyWhy').value || '').trim();
  if (!planned) return toast('⚠️ Pick the new time');
  if (!reason) return toast('⚠️ Please write a reason');
  const r = await run({ action: 'setTaskPlanned', taskId: btn.dataset.id, planned: planned, reason: reason }, btn);
  if (r) { modalClose(); toast('✅ Planned time updated'); dlyLoad(true); }
}

// ---------- ⚙ STEPS (admin): the steps of the FMS — same design as the BMP "Add Step" wizard, driven by the app's statuses ----------
// List of steps (↑ ↓ Edit Delete) + a form for one step: 1 Step details (name · who · how · Normal or Yes/No) · 2 Opens · 3 When (planned time) · 4 Done / Yes / No status · 5 Conditional.
// Nothing is saved until "Save steps". A step that is deleted leaves the list; its open tasks are removed, finished ones stay as history.
let DLY_ED = [], dlyEdN = 0, dlyFm = null, dlyFmIdx = -1, DLY_OFFICE = { on: false };
const DLY_DATES = { next_followup: 'follow-up date', plan_date: 'plan date', pickup_date: 'pickup date' };
const DLY_DATE_EV = { next_followup: 'call_logged', plan_date: 'planned', pickup_date: 'pickup_arranged' };
const DLY_DAYS_AFTER = [[0, 'Same day'], [1, 'Next working day'], [2, 'Day after next']];
const dlyCopy = s => ({ id: s.id, name: s.name, team: s.team, how: s.how || '', type: s.type === 'yesno' ? 'yesno' : 'normal', starts: s.starts, done: s.done, noWhen: s.noWhen || '',
  timing: s.timing === 'date' || s.timing === 'clock' ? s.timing : 'tat', hours: s.hours === '' || s.hours == null ? '' : s.hours, dateFrom: s.dateFrom || '',
  lead: s.lead || 0, before: s.before || 0, clock: s.clock || '', daysAfter: s.daysAfter || 0, branchOf: s.branchOf || '', branchVal: s.branchVal || '', active: s.active !== false });
function dlySteps() {
  if (!can('admin')) return;
  DLY_ED = DLY_STEPS.map(dlyCopy);
  dlyEdN = 0; dlyFm = null; dlyFmIdx = -1;
  dlyEdDraw();
}
function dlyEvLabel(k) { const e = DLY_EVENTS.find(x => x.key === k); return e ? e.label : k; }
// the status that opens a step (a step can also open "right after" another step is Done — for a Yes/No step on the No path: its No status)
function dlyEdStart(s) {
  if (String(s.starts).indexOf('after:') !== 0) return s.starts;
  const t = DLY_ED.find(x => x.id === s.starts.substring(6));
  return !t ? '' : (t.type === 'yesno' && s.branchVal === 'No' ? t.noWhen : t.done);
}
// planned time in words
function dlyTimeTxt(s) {
  if (s.timing === 'date') {
    const d = (Number(s.lead) || 0) + (Number(s.before) || 0), nm = DLY_DATES[s.dateFrom] || 'date';
    return d ? d + ' day' + (d > 1 ? 's' : '') + ' before the ' + nm : 'on the ' + nm;
  }
  if (s.timing === 'clock') {
    const n = Number(s.daysAfter) || 0;
    return 'at ' + (s.clock || '?') + (n === 0 ? ' the same day' : n === 1 ? ' the next working day' : ' after ' + n + ' working days');
  }
  return String(s.hours) !== '' && Number(s.hours) === 0 ? 'Done at once' : '+ ' + (s.hours === '' ? '?' : s.hours) + ' h' + (DLY_OFFICE.on ? ' (working hours)' : '');
}
function dlyEdSum(s) {
  const yn = s.type === 'yesno';
  if (!s.done) return 'Choose when this step is ' + (yn ? 'Yes' : 'Done');
  return 'Opens: ' + esc(dlyEvLabel(dlyEdStart(s))) + ' → Planned ' + esc(dlyTimeTxt(s)) + ' → ' +
    (yn ? 'Yes: ' + esc(dlyEvLabel(s.done)) + ' · No: ' + esc(s.noWhen ? dlyEvLabel(s.noWhen) : '?') : 'Done: ' + esc(dlyEvLabel(s.done))) +
    (s.branchOf ? ' · only on the ' + esc(s.branchVal) + ' path of “' + esc((DLY_ED.find(x => x.id === s.branchOf) || {}).name || '?') + '”' : '');
}

// ----- the list -----
function dlyEdDraw() {
  dlyFm = null; dlyFmIdx = -1;
  const cards = DLY_ED.map((s, i) => '<div class="fms-ed' + (s.active ? '' : ' off') + '"><div class="fms-ed-h"><b>' + (i + 1) + '</b>' +
    '<div class="fms-ed-t"><span class="fms-ed-n">' + esc(s.name || 'New step') + '</span><span class="fms-pill">' + (s.team === 'repair' ? 'Repair' : 'Service') + '</span>' +
    '<span class="fms-pill' + (s.type === 'yesno' ? ' yn' : '') + '">' + (s.type === 'yesno' ? 'Yes / No' : 'Normal') + '</span>' + (s.active ? '' : '<span class="fms-pill off">Off</span>') + '</div>' +
    '<button type="button" class="btn btn-ghost btn-sm" title="Move up" onclick="dlyEdMove(' + i + ',-1)">↑</button>' +
    '<button type="button" class="btn btn-ghost btn-sm" title="Move down" onclick="dlyEdMove(' + i + ',1)">↓</button></div>' +
    '<small class="fms-ed-s">' + (s.how ? '<i>' + esc(s.how) + '</i><br>' : '') + dlyEdSum(s) + '</small>' +
    '<div class="fms-ed-b"><button type="button" class="btn btn-ghost btn-sm" onclick="dlyFmOpen(' + i + ')">✎ Edit</button>' +
    '<button type="button" class="btn btn-ghost btn-sm fms-del" onclick="dlyEdDel(' + i + ')">🗑 Delete</button></div></div>').join('');
  modalOpen('⚙ FMS steps',
    '<p class="fms-ed-tip">Each step has a <b>who</b>, a <b>how</b> and a <b>when</b>. It <b>opens</b> at a status, gets a <b>planned time</b>, and is <b>Done automatically</b> when its status comes — nobody ticks anything. ' +
    'A <b>Yes / No</b> step is answered by whichever status comes first, and later steps can run only on its Yes or its No path. ' +
    (DLY_OFFICE.on ? 'Hours count <b>working hours</b> (' + esc(DLY_OFFICE.start) + '–' + esc(DLY_OFFICE.end) + ', weekly-off days and the Holidays tab are skipped). ' : 'Hours count plain 24-hour days — fill <b>Office opens / closes</b> in Settings to count working hours. ') +
    'New times apply to <b>new</b> tasks. Nothing changes until you press <b>Save steps</b>.</p>' + cards +
    '<button type="button" class="btn btn-ghost btn-block" onclick="dlyFmOpen(-1)">＋ Add step</button>' +
    '<button type="button" class="btn btn-primary btn-block" style="margin-top:10px" onclick="dlyEdSave(this)">Save steps</button>');
}
function dlyEdMove(i, d) { const j = i + d; if (j < 0 || j >= DLY_ED.length) return; const t = DLY_ED[i]; DLY_ED[i] = DLY_ED[j]; DLY_ED[j] = t; dlyEdDraw(); }
function dlyEdDel(i) {
  const s = DLY_ED[i]; if (!s) return;
  const dep = DLY_ED.find(x => x !== s && (x.starts === 'after:' + s.id || x.branchOf === s.id));
  if (dep) return toast('⚠️ “' + (dep.name || 'A step') + '” depends on “' + (s.name || 'this step') + '” — change that step first');
  if (!confirm('Delete “' + (s.name || 'this step') + '”?\n\nIts open tasks are removed. Finished tasks stay as history.\n(It is removed when you press Save steps.)')) return;
  DLY_ED.splice(i, 1);
  dlyFm = null; dlyFmIdx = -1;
  dlyEdDraw();
  toast('Removed from the list — press Save steps to apply');
}

// ----- one step (add / edit) -----
function dlyFmOpen(i) {
  dlyFmIdx = i;
  if (i >= 0) dlyFm = dlyCopy(DLY_ED[i]);
  else {
    const last = DLY_ED[DLY_ED.length - 1];
    dlyFm = dlyCopy({ id: 'N' + (++dlyEdN), name: '', team: last ? last.team : 'service', starts: last ? 'after:' + last.id : 'ticket_created', done: '', hours: 24, timing: 'tat' });
  }
  dlyFm._cust = [0, 1, 2].indexOf(Number(dlyFm.daysAfter) || 0) === -1;
  dlyFmDraw();
  const m = $('mdBody'); if (m) m.scrollTop = 0;
}
function dlyFmDraw() {
  const s = dlyFm, yn = s.type === 'yesno', sev = dlyEdStart(s), isNew = dlyFmIdx < 0;
  const opt = (v, cur, txt) => '<option value="' + esc(v) + '"' + (String(v) === String(cur) ? ' selected' : '') + '>' + esc(txt) + '</option>';
  const evOpts = cur => '<option value="">Choose…</option>' + DLY_EVENTS.map(e => opt(e.key, cur, e.label)).join('');
  const others = DLY_ED.filter((x, k) => k !== dlyFmIdx);
  const startOpts = '<optgroup label="Opens when…">' + DLY_EVENTS.map(e => opt(e.key, s.starts, e.label)).join('') + '</optgroup>' +
    (others.length ? '<optgroup label="Opens right after this step is Done">' + others.map(x => opt('after:' + x.id, s.starts, (x.name || 'New step') + (x.type === 'yesno' ? ' — answered' : ' — Done'))).join('') + '</optgroup>' : '');
  const decs = others.filter(x => x.type === 'yesno');
  const dates = Object.keys(DLY_DATES).filter(k => DLY_DATE_EV[k] === sev);
  const seg = (cur, v, txt, fn) => '<button type="button" class="fms-seg-b' + (cur === v ? ' on' : '') + '" onclick="' + fn + '(\'' + v + '\')">' + txt + '</button>';
  let when = '';
  if (s.timing === 'date') {
    when = dates.length
      ? '<label>Count from the<select onchange="dlyFm.dateFrom=this.value;dlyFmDraw()">' + '<option value="">Choose…</option>' + dates.map(k => opt(k, s.dateFrom, DLY_DATES[k])).join('') + '</select></label>' +
        '<label>Lead time (days)<input type="number" min="0" step="any" value="' + esc(s.lead) + '" oninput="dlyFm.lead=this.value"></label>' +
        '<label>Days before<input type="number" min="0" step="any" value="' + esc(s.before) + '" oninput="dlyFm.before=this.value"></label>' +
        '<small class="fms-ed-s wide">Planned = the date − lead time − days before (at the day-end time from Settings; an off day or holiday moves it to the working day before).</small>'
      : '<small class="fms-ed-s wide">The status this step opens at does not carry a date. A date is known when it opens at <b>In Follow-up</b> (follow-up date), <b>In Planning</b> (plan date) or <b>In Transit</b> (pickup date).</small>';
  } else if (s.timing === 'clock') {
    when = '<label>Time of day<input type="time" value="' + esc(s.clock) + '" oninput="dlyFm.clock=this.value"></label>' +
      '<label>Days after it opens<select onchange="dlyFmDays(this.value)">' + DLY_DAYS_AFTER.map(d => opt(d[0], s._cust ? 'c' : s.daysAfter, d[1])).join('') + opt('c', s._cust ? 'c' : '', 'Custom…') + '</select></label>' +
      (s._cust ? '<label>Working days after<input type="number" min="0" max="30" step="1" value="' + esc(s.daysAfter) + '" oninput="dlyFm.daysAfter=this.value"></label>' : '') +
      '<small class="fms-ed-s wide">Planned = that clock time, that many working days after the day it opens (weekly-off days and holidays are skipped).</small>';
  } else {
    when = '<label>Hours (0 = Done at once)<input type="number" min="0" step="any" value="' + esc(s.hours) + '" oninput="dlyFm.hours=this.value"></label>' +
      '<small class="fms-ed-s wide">' + (DLY_OFFICE.on ? 'Counted in <b>working hours</b> (' + esc(DLY_OFFICE.start) + '–' + esc(DLY_OFFICE.end) + '); weekly-off days and holidays are skipped.' : 'Counted as plain 24-hour days (weekly-off days and holidays skipped). Fill Office opens / closes in Settings to count working hours.') + '</small>';
  }
  const cond = '<label class="fms-ed-on wide"><input type="checkbox"' + (s.branchOf ? ' checked' : '') + (decs.length || s.branchOf ? '' : ' disabled') + ' onchange="dlyFmCond(this.checked)"> Only run on a Yes / No path of an earlier decision' + (decs.length || s.branchOf ? '' : ' <i>(no Yes/No step yet)</i>') + '</label>' +
    (s.branchOf ? '<label>Decision step<select onchange="dlyFm.branchOf=this.value;dlyFmDraw()">' + decs.map(x => opt(x.id, s.branchOf, x.name || 'Yes/No step')).join('') + '</select></label>' +
      '<div class="fms-ed-l"><span>Run only when</span><div class="fms-seg">' + seg(s.branchVal, 'Yes', 'Yes', 'dlyFmBr') + seg(s.branchVal, 'No', 'No', 'dlyFmBr') + '</div></div>' : '');
  modalOpen(isNew ? '＋ Add step' : '✎ Edit step',
    '<div class="fms-fm"><div class="fms-fm-sec">1 · Step details</div><div class="fms-ed-g">' +
    '<label class="wide">Step name<input type="text" maxlength="60" placeholder="e.g. Service team call" value="' + esc(s.name) + '" oninput="dlyFm.name=this.value"></label>' +
    '<label>Who (team)<select onchange="dlyFm.team=this.value">' + opt('service', s.team, 'Service') + opt('repair', s.team, 'Repair') + '</select></label>' +
    '<label>How (tool / method)<input type="text" maxlength="120" placeholder="e.g. Phone call, WhatsApp, Repair Board" value="' + esc(s.how) + '" oninput="dlyFm.how=this.value"></label>' +
    '<div class="fms-ed-l wide"><span>Step type</span><div class="fms-seg">' + seg(s.type, 'normal', 'Normal step (Done)', 'dlyFmType') + seg(s.type, 'yesno', 'Decision step (Yes / No)', 'dlyFmType') + '</div></div></div>' +
    '<div class="fms-fm-sec">2 · When does it open?</div><div class="fms-ed-g"><label class="wide">Opens<select onchange="dlyFmOpens(this.value)">' + opt('', s.starts, 'Choose…') + startOpts + '</select></label></div>' +
    '<div class="fms-fm-sec">3 · When is it planned?</div><div class="fms-ed-g"><div class="fms-ed-l wide"><span>Timing method</span><div class="fms-seg">' +
    seg(s.timing, 'tat', 'TAT (hours)', 'dlyFmTiming') + seg(s.timing, 'date', 'Days before a date', 'dlyFmTiming') + seg(s.timing, 'clock', 'Specific clock time', 'dlyFmTiming') + '</div></div>' + when + '</div>' +
    '<div class="fms-fm-sec">4 · When is it ' + (yn ? 'answered' : 'Done') + '? (automatic)</div><div class="fms-ed-g">' +
    '<label class="wide">' + (yn ? 'Yes when' : 'Done when') + '<select onchange="dlyFm.done=this.value">' + evOpts(s.done) + '</select></label>' +
    (yn ? '<label class="wide">No when<select onchange="dlyFm.noWhen=this.value">' + evOpts(s.noWhen) + '</select></label>' : '') + '</div>' +
    '<div class="fms-fm-sec">5 · Conditional (optional)</div><div class="fms-ed-g">' + cond + '</div>' +
    '<label class="fms-ed-on" style="margin:10px 0 0"><input type="checkbox"' + (s.active ? ' checked' : '') + ' onchange="dlyFm.active=this.checked"> Active</label></div>' +
    '<div class="fms-fm-b"><button type="button" class="btn btn-ghost" onclick="dlyEdDraw()">Cancel</button>' +
    (isNew ? '' : '<button type="button" class="btn btn-ghost fms-del" onclick="dlyEdDel(' + dlyFmIdx + ')">🗑 Delete</button>') +
    '<button type="button" class="btn btn-primary" onclick="dlyFmSave()">' + (isNew ? 'Add step' : 'Save step') + '</button></div>');
}
function dlyFmType(v) {
  dlyFm.type = v;
  if (v !== 'yesno') dlyFm.noWhen = '';
  dlyFmDraw();
}
function dlyFmTiming(v) {
  dlyFm.timing = v;
  if (v === 'tat' && dlyFm.hours === '') dlyFm.hours = 24;
  if (v === 'date' && DLY_DATE_EV[dlyFm.dateFrom] !== dlyEdStart(dlyFm)) dlyFm.dateFrom = Object.keys(DLY_DATE_EV).find(k => DLY_DATE_EV[k] === dlyEdStart(dlyFm)) || '';
  dlyFmDraw();
}
function dlyFmDays(v) {
  if (v === 'c') { dlyFm._cust = true; dlyFm.daysAfter = Math.max(3, Number(dlyFm.daysAfter) || 3); }
  else { dlyFm._cust = false; dlyFm.daysAfter = Number(v); }
  dlyFmDraw();
}
// a date source only fits a step that opens at the status that knows that date
function dlyFmFix() {
  if (dlyFm.timing === 'date' && DLY_DATE_EV[dlyFm.dateFrom] !== dlyEdStart(dlyFm)) dlyFm.dateFrom = Object.keys(DLY_DATE_EV).find(k => DLY_DATE_EV[k] === dlyEdStart(dlyFm)) || '';
}
function dlyFmOpens(v) { dlyFm.starts = v; dlyFmFix(); dlyFmDraw(); }
function dlyFmCond(on) {
  if (!on) { dlyFm.branchOf = ''; dlyFm.branchVal = ''; }
  else { const d = DLY_ED.find((x, k) => k !== dlyFmIdx && x.type === 'yesno'); if (d) { dlyFm.branchOf = d.id; dlyFm.branchVal = 'Yes'; } }
  dlyFmFix(); dlyFmDraw();
}
function dlyFmBr(v) { dlyFm.branchVal = v; dlyFmFix(); dlyFmDraw(); }
// check one step, put it in the list (nothing is sent to the server yet)
function dlyFmSave() {
  const s = dlyFm, nm = String(s.name || '').trim(), yn = s.type === 'yesno';
  const bad = m => toast('⚠️ ' + m);
  if (!nm) return bad('Write the step name');
  if (DLY_ED.some((x, k) => k !== dlyFmIdx && String(x.name).trim().toLowerCase() === nm.toLowerCase())) return bad('Another step already has this name');
  if (!s.starts || (String(s.starts).indexOf('after:') === 0 && !dlyEdStart(s))) return bad('Choose when this step opens');
  if (s.timing === 'tat' && (String(s.hours).trim() === '' || !(Number(s.hours) >= 0))) return bad('Enter the hours (0 = Done at once)');
  if (s.timing === 'date') {
    if (!s.dateFrom) return bad('Choose the date it counts from (or use TAT / clock time)');
    if (!(Number(s.lead || 0) >= 0) || !(Number(s.before || 0) >= 0)) return bad('Lead time and days before cannot be negative');
  }
  if (s.timing === 'clock' && !/^\d{1,2}:\d{2}$/.test(String(s.clock || '').trim())) return bad('Choose the time of day');
  if (!s.done) return bad('Choose when it is ' + (yn ? 'Yes' : 'Done'));
  if (yn && !s.noWhen) return bad('Choose when the answer is No');
  if (yn && s.noWhen === s.done) return bad('Yes and No cannot be the same status');
  if (s.branchOf && !s.branchVal) return bad('Choose Yes or No for the path');
  const out = dlyCopy(s); out.name = nm;
  if (dlyFmIdx < 0) DLY_ED.push(out);
  else {
    const old = DLY_ED[dlyFmIdx];
    if (old.type === 'yesno' && !yn) DLY_ED.forEach(x => { if (x.branchOf === old.id) { x.branchOf = ''; x.branchVal = ''; } });   // not a Yes/No step any more
    DLY_ED[dlyFmIdx] = out;
  }
  dlyEdDraw();
  toast('✅ ' + (dlyFmIdx < 0 ? 'Step added' : 'Step updated') + ' — press Save steps to apply');
}
async function dlyEdSave(btn) {
  const r = await run({ action: 'saveFmsSteps', steps: JSON.stringify(DLY_ED.map(s => ({ id: s.id, name: s.name, team: s.team, how: s.how, type: s.type, starts: s.starts, done: s.done, noWhen: s.noWhen,
    timing: s.timing, hours: s.hours, dateFrom: s.dateFrom, lead: s.lead, before: s.before, clock: s.clock, daysAfter: s.daysAfter, branchOf: s.branchOf, branchVal: s.branchVal, active: s.active }))) }, btn);
  if (r) { modalClose(); toast('✅ Steps saved' + (r.deleted ? ' · ' + r.deleted + ' deleted' : '')); dlyLoad(true); }
}

