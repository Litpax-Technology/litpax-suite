'use strict';
/* TASKS — My Tasks + Home · core.js ke globals use karta hai · index.html me isi order me load */

/* =================================================================
   VIEW: My Tasks
   ================================================================= */
const myParams = () => ({ scope: 'my', active: '1', pageSize: 1000 });

/* =================================================================
   VIEW: Home (Admin / Manager landing)
   ================================================================= */
/** Team score per week: past frozen weeks from the trend + the current week. */
function teamSeries(r, keep) {
  const by = {};
  Object.keys(r.trend || {}).forEach(uid => {
    if (keep && !keep(uid)) return;
    (r.trend[uid] || []).forEach(p => {
      if (!(Number(p.p) > 0)) return;
      const w = by[p.week] || (by[p.week] = { p: 0, o: 0 });
      w.p += Number(p.p); w.o += Number(p.p) * (100 + Number(p.late)) / 100;
    });
  });
  const series = Object.keys(by).sort().map(k => Math.round(by[k].o / by[k].p * 1000) / 10);
  const P = r.rows.reduce((s, x) => s + (Number(x.Planned) || 0), 0), O = r.rows.reduce((s, x) => s + (Number(x.OnTime) || 0), 0);
  return { past: series, cur: P ? Math.round(O / P * 1000) / 10 : '', P, O };
}
function sparkPoints(vals) {
  if (vals.length < 2) return '';
  const mn = Math.min(...vals), mx = Math.max(...vals), rg = mx - mn || 1;
  return vals.map((v, i) => (i / (vals.length - 1) * 100).toFixed(1) + ',' + (26 - (v - mn) / rg * 22).toFixed(1)).join(' ');
}

async function viewHome() {
  setTop('Home', newTaskBtn()); bindNewTask();
  const wk = curWeekParams(), rv = { status: 'Pending' }, mp = myParams();
  const have = vcGet(vcKey('weeklyScores', wk)) && vcGet(vcKey('listRevisions', rv)) && vcGet(vcKey('listTasks', mp));
  if (!have || S.fresh) skel(6);
  const res = await load(() => Promise.all([
    fetchSWR('home', 'weeklyScores', wk, viewHome, { raw: true }),
    fetchSWR('home', 'listRevisions', rv, viewHome, { raw: true }),
    fetchSWR('home', 'listTasks', mp, viewHome, { raw: true })
  ]), viewHome);
  if (!res || S.view !== 'home') return;
  const [sc, rvs, my] = res;
  cacheTasks(my.rows); cacheTasks(sc.overdue || []);

  const today = todayStr(), h = new Date().getHours();
  const hello = (h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening') + ', ' + String(S.me.name).split(/\s+/)[0];
  const ser = teamSeries(sc);
  const prev = ser.past.length ? ser.past[ser.past.length - 1] : '';
  const delta = ser.cur !== '' && prev !== '' ? Math.round((ser.cur - prev) * 10) / 10 : null;
  const spark = sparkPoints(ser.cur === '' ? ser.past : ser.past.concat([ser.cur]));
  const myOpen = my.rows.filter(t => t.Status !== DONE);
  const myLate = myOpen.filter(t => t.DueDate < today), myToday = myOpen.filter(t => t.DueDate === today);
  const focus = myLate.concat(myToday).slice(0, 6);
  const reviewable = rvs.rows.filter(x => x.canReview);
  setPending(reviewable.length);
  const lateBy = [...new Set((sc.overdue || []).map(t => t.AssignedTo))].length;

  const depts = {};
  sc.rows.forEach(x => {
    if (!(Number(x.Planned) > 0)) return;
    const k = x.Department || 'Other', d = depts[k] || (depts[k] = { p: 0, o: 0 });
    d.p += Number(x.Planned); d.o += Number(x.OnTime);
  });
  const pulse = Object.keys(depts).map(k => ({ name: k, v: Math.round(depts[k].o / depts[k].p * 100) })).sort((a, b) => b.v - a.v);

  $('#page').innerHTML = `
    <div class="home-head">
      <div><p>${esc(niceDate(today, true))} · ${esc(weekLabel(sc.week))}</p><h1>${esc(hello)}</h1></div>
    </div>

    <section class="hk" aria-label="Key numbers">
      <div class="card">
        <div class="hk-top"><span>Team score · this week</span>${delta === null ? '' : `<span class="hk-delta ${delta >= 0 ? 'up' : 'down'}">${delta > 0 ? '+' : delta < 0 ? '−' : ''}${Math.abs(delta)} pts</span>`}</div>
        <div class="hk-val">${fmtPct(ser.cur)}</div>
        ${spark ? `<svg viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden="true"><polyline points="${spark}"/></svg>` : ''}
        <div class="hk-sub">${ser.O} of ${ser.P} tasks done on time so far</div>
      </div>
      <div class="card">
        <div class="hk-top"><span>Open overdue · team</span></div>
        <div class="hk-val ${sc.overdue.length ? 'bad' : ''}">${sc.overdue.length}</div>
        <div class="hk-sub">${sc.overdue.length ? 'Across ' + lateBy + ' employee' + (lateBy === 1 ? '' : 's') : 'Nothing overdue'}</div>
      </div>
      <div class="card">
        <div class="hk-top"><span>My tasks today</span></div>
        <div class="hk-val">${myToday.length}</div>
        <div class="hk-sub">${myLate.length ? myLate.length + ' of mine overdue' : 'None of mine overdue'}</div>
      </div>
      <div class="card">
        <div class="hk-top"><span>Waiting for approval</span></div>
        <div class="hk-val">${reviewable.length}</div>
        <div class="hk-sub">Date change requests</div>
      </div>
    </section>

    <div class="home-grid">
      <div class="home-main">
        <section class="card">
          <div class="card-head"><h3>Focus for today</h3><a href="#my">My Tasks</a></div>
          ${focus.length ? focus.map(t => {
            const late = t.DueDate < today;
            return `<div class="focus-row" data-open="${esc(t.TaskID)}">
              ${canStatus(t) ? `<button class="check" data-tick="${esc(t.TaskID)}" aria-label="Mark as done" title="Mark as done"></button>` : ''}
              <div class="focus-main"><div class="focus-title">${esc(t.Title)}</div>
                <div class="focus-meta">${esc([projName(t.ProjectID), t.Priority + ' priority'].filter(Boolean).join(' · '))}</div></div>
              <span class="pill ${late ? 'late' : 'today'}">${late ? daysBetween(t.DueDate, today) + 'd late' : 'Today'}</span>
            </div>`;
          }).join('') : '<div class="empty small">Nothing due today. You are all caught up.</div>'}
        </section>

        <section class="card">
          <div class="card-head"><h3>Team pulse · done on time</h3><a href="#meeting">Weekly Review</a></div>
          ${pulse.length ? `<div class="pulse">${pulse.map(p => `
            <div class="pulse-row"><span>${esc(p.name)}</span><span class="bar"><span class="${p.v < 70 ? 'low' : ''}" style="width:${p.v}%"></span></span><b>${p.v}%</b></div>`).join('')}</div>`
            : '<div class="empty small">No tasks have come due this week yet.</div>'}
        </section>
      </div>

      <div class="home-side">
        <section class="card">
          <div class="card-head"><h3>Waiting for your approval</h3><a href="#approvals">View all</a></div>
          ${reviewable.length ? reviewable.slice(0, 5).map(x => `
            <div class="appr">
              <div class="appr-title" data-open="${esc(x.TaskID)}">${esc(x.TaskTitle)}</div>
              <div class="appr-meta">${esc(userName(x.RequestedBy))} · <s>${esc(niceDate(x.OldDate))}</s> → <b>${esc(niceDate(x.NewDate))}</b> · “${esc(x.Reason)}”</div>
              <div class="row"><button class="btn btn-ghost btn-sm" data-rev="${esc(x.RevisionID)}" data-d="Rejected">Reject</button>
                <button class="btn btn-primary btn-sm" data-rev="${esc(x.RevisionID)}" data-d="Approved">Approve</button></div>
            </div>`).join('') : '<div class="empty small">No requests waiting.</div>'}
        </section>

        <section class="card">
          <div class="card-head"><h3>Team overdue</h3><span class="badge ${sc.overdue.length ? 'st-bad' : ''}">${sc.overdue.length}</span></div>
          ${sc.overdue.length ? sc.overdue.slice(0, 6).map(t => `
            <div class="od-row" data-open="${esc(t.TaskID)}"><span class="t">${esc(t.Title)}</span>
              <span class="muted small">${esc(userName(t.AssignedTo))}</span>
              <span class="pill late">${daysBetween(t.DueDate, today)}d</span></div>`).join('') : '<div class="empty small">Nothing overdue.</div>'}
        </section>
      </div>
    </div>`;

  $$('[data-rev]').forEach(b => b.onclick = () => busy(b, async () => {
    try {
      await call('reviewRevision', { id: b.dataset.rev, decision: b.dataset.d, reqId: newReqId() });
      toast('Request ' + b.dataset.d.toLowerCase());
      refresh();
    } catch (e) { toast(e.message, false); }
  }));
}
const curWeekParams = () => ({ week: mondayOf(todayStr()) });

/** List / Board switch shown on My Tasks and Board. */
function viewToggle(active) {
  return `<div class="seg" role="group" aria-label="View">
    <button type="button" class="${active === 'my' ? 'on' : ''}" data-go="my" aria-pressed="${active === 'my'}">List</button>
    <button type="button" class="${active === 'board' ? 'on' : ''}" data-go="board" aria-pressed="${active === 'board'}">Board</button></div>`;
}
function bindToggle() { $$('#topActions [data-go]').forEach(b => b.onclick = () => { if (S.view !== b.dataset.go) location.hash = '#' + b.dataset.go; }); }

async function viewMy() {
  setTop('My Tasks', viewToggle('my') + newTaskBtn()); bindToggle(); bindNewTask();
  const r = await fetchSWR('my', 'listTasks', myParams(), viewMy);
  if (!r || S.view !== 'my') return;
  cacheTasks(r.rows);
  const today = todayStr(), ws = mondayOf(today), we = addDays(ws, 6);
  const rows = r.rows, open = rows.filter(t => t.Status !== DONE);
  const overdue = open.filter(t => t.DueDate < today);
  const dueToday = open.filter(t => t.DueDate === today);
  const week = open.filter(t => t.DueDate > today && t.DueDate <= we);
  const later = open.filter(t => t.DueDate > we);
  const doneWk = rows.filter(t => t.Status === DONE);
  const sc = quickScore(rows.filter(t => t.DueDate >= ws && t.DueDate <= we && (t.DueDate < today || t.Status === DONE)));

  // Commitment for this week (from the weekly scores already saved on this device, if any)
  const wsData = vcGet(vcKey('weeklyScores', curWeekParams()));
  const mine = wsData && wsData.rows ? wsData.rows.find(x => x.UserID === S.me.id) : null;
  const committed = mine ? committedOf(mine) : '';
  const score = sc.P ? Math.round((100 + sc.late) * 10) / 10 : '';
  const status = score === '' ? '' : committed === '' ? '' : score >= committed
    ? '<span class="pill ok">On track</span>' : '<span class="pill late">Below commitment</span>';
  const onTime = sc.P ? Math.round(sc.P * (100 + sc.late) / 100) : 0;

  const group = (name, dot, list, emptyText) => (!list.length && !emptyText) ? '' : `
    <section class="card tgroup">
      <div class="tgroup-head"><span class="tgroup-dot ${dot}"></span><span class="tgroup-name">${esc(name)}</span><span class="tgroup-count">${list.length}</span></div>
      ${list.length ? `<div class="tlist">${list.map(t => taskRow(t)).join('')}</div>` : `<div class="tgroup-empty">${esc(emptyText)}</div>`}
    </section>`;

  // New for you: naye assign hue tasks / @mention (unread notifications) — click → task khule + read
  const fresh = (S.notifs || []).filter(n => String(n.Read).toUpperCase() !== 'TRUE').slice(0, 10);
  const freshHtml = !fresh.length ? '' : `
    <section class="card tgroup newfor">
      <div class="tgroup-head"><span class="tgroup-dot acc"></span><span class="tgroup-name">New for you</span><span class="tgroup-count">${fresh.length}</span>
        <button class="link-btn" id="nfAll" type="button" style="margin-left:auto">Mark all read</button></div>
      ${fresh.map(n => `<div class="notif unread" data-n="${esc(n.NotifID)}" data-t="${esc(n.TaskID)}"><span class="notif-dot"></span>
        <div class="notif-body"><div><b>${esc(userName(n.FromUser))}</b>${esc(notifVerb(n))} <b>${esc(n.TaskTitle)}</b></div>
        <div class="notif-msg">${renderMentions(n.Message)}</div><div class="notif-time">${esc(niceDateTime(n.CreatedAt))}</div></div></div>`).join('')}
    </section>`;

  $('#page').innerHTML = freshHtml + `
    <section class="card ws" aria-label="This week">
      <div class="ws-score">
        <div class="ws-label">Week score · to date</div>
        <div class="ws-big"><b>${score === '' ? '—' : fmtPct(score)}</b>${status}</div>
      </div>
      <div class="ws-mid">
        <div class="ws-cap"><span>Done on time</span><span>${committed === '' ? 'No commitment set' : 'Committed ' + fmtPct(committed)}</span></div>
        <div class="ws-bar"><span style="width:${score === '' ? 0 : Math.max(0, Math.min(100, score))}%"></span>${committed === '' ? '' : `<i style="left:${Math.max(0, Math.min(100, committed))}%" aria-hidden="true"></i>`}</div>
      </div>
      <dl class="ws-stats">
        <div><dt>Planned</dt><dd>${sc.P}</dd></div>
        <div><dt>On time</dt><dd>${onTime}</dd></div>
        <div class="${overdue.length ? 'bad' : ''}"><dt>Overdue</dt><dd>${overdue.length}</dd></div>
        <div><dt>Done this week</dt><dd>${doneWk.length}</dd></div>
      </dl>
    </section>
    ${!rows.length ? `<div class="card empty"><div class="empty-ico">✓</div>You have no tasks right now.</div>` : `
    ${group('Overdue', 'bad', overdue)}
    ${group('Today', 'acc', dueToday, 'Nothing due today.')}
    ${group('This week', '', week)}
    ${group('Later', '', later)}
    ${group('Completed this week', 'ok', doneWk.slice().sort((a, b) => String(b.CompletedAt).localeCompare(String(a.CompletedAt))))}`}`;
  $$('.newfor .notif').forEach(el => el.onclick = () => { markNotifs([el.dataset.n]); el.remove(); openTask(el.dataset.t); });
  if ($('#nfAll')) $('#nfAll').onclick = () => { markNotifs(); const s = $('.newfor'); if (s) s.remove(); };
}

/** Same formulas as the server, for a quick personal view */
function quickScore(list) {
  const P = list.length;
  const D = list.filter(t => t.Status === DONE).length;
  const O = list.filter(t => t.Status === DONE && String(t.CompletedAt).slice(0, 10) <= t.DueDate).length;
  return { P, nd: P ? -Math.round((P - D) / P * 1000) / 10 : 0, late: P ? -Math.round((P - O) / P * 1000) / 10 : 0 };
}
function fmtPct(v) { if (v === '' || v === null || v === undefined) return '—'; const n = Number(v); return (n === 0 ? '0' : n.toFixed(1).replace(/\.0$/, '')) + '%'; }

/** Priority as 1–3 bars: highest-weight priority = 3 bars. */
function prioLevel(p) {
  const i = (S.cfg.priorities || []).findIndex(x => x.name === p);
  return i === 0 ? 3 : i === 1 ? 2 : 1;
}
const prioBars = p => `<span class="pbars p${prioLevel(p)}" role="img" aria-label="${esc(p)} priority" title="${esc(p)} priority"><i></i><i></i><i></i></span>`;
function dueCls(t) {
  if (t.Status === DONE) return '';
  const today = todayStr();
  return t.DueDate < today ? 'late' : t.DueDate === today ? 'today' : '';
}

function taskRow(t, { showAssignee = false } = {}) {
  const done = t.Status === DONE, od = !done && t.DueDate < todayStr();
  const person = showAssignee ? t.AssignedTo : t.AssignedBy;
  const personLbl = (showAssignee ? 'Assigned to ' : 'Assigned by ') + userName(person);
  const proj = projName(t.ProjectID);
  const tags = [
    !done && t.Status !== S.cfg.statuses[0] ? `<span class="mini-tag acc">${esc(t.Status)}</span>` : '',
    t.Type && t.Type !== 'One-time' ? `<span class="mini-tag">${esc(t.Type)}</span>` : '',
    Number(t.Revisions) > 0 ? `<span class="mini-tag">Revised ×${esc(t.Revisions)}</span>` : ''
  ].join('');
  return `<div class="trow ${od ? 'is-overdue' : ''} ${done ? 'is-done' : ''}" data-open="${esc(t.TaskID)}">
    ${canStatus(t) ? `<button class="check ${done ? 'on' : ''}" data-tick="${esc(t.TaskID)}" title="${done ? 'Reopen' : 'Mark as done'}" aria-label="${done ? 'Reopen task' : 'Mark as done'}"></button>` : '<span class="no-check"></span>'}
    <div class="trow-main">
      <div class="trow-title"><span class="t">${esc(t.Title)}</span>${tags}</div>
      <div class="trow-meta">${proj ? `<span>${esc(proj)}</span>` : ''}<span>${esc(t.Priority)} priority</span></div>
    </div>
    <span class="trow-proj ${proj ? '' : 'none'}">${esc(proj || '—')}</span>
    ${prioBars(t.Priority)}
    <span class="trow-due ${dueCls(t)}">${esc(dueText(t))}</span>
    <span class="avatar" title="${esc(personLbl)}">${esc(initials(userName(person)))}</span>
  </div>`;
}

function toggleDone(id) {
  const t = S.taskCache[id];
  if (!t) return;
  const next = t.Status === DONE ? S.cfg.statuses[0] : DONE;
  setStatus(t, next, next === DONE ? 'Marked as done' : 'Task reopened');
}

/** Speed: update the screen instantly, save in the background, undo on failure. */
async function setStatus(t, next, okMsg) {
  if (S.inflight[t.TaskID] || t.Status === next) return;
  const prev = Object.assign({}, t);
  S.inflight[t.TaskID] = true;
  S.mutGen++;
  patchTask(Object.assign({}, t, {
    Status: next,
    CompletedAt: next === DONE ? nowStamp() : (t.Status === DONE ? '' : t.CompletedAt)
  }));
  rerender();
  try {
    const r = await call('updateStatus', { id: t.TaskID, status: next, reqId: newReqId() });
    patchTask(r.task);
    toast(okMsg || 'Status updated');
  } catch (e) {
    patchTask(prev);
    toast(e.message + ' Change undone.', false);
  } finally {
    delete S.inflight[t.TaskID];
    S.mutGen++;
    rerender();
  }
}
