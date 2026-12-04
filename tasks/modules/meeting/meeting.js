'use strict';
/* TASKS — Weekly meeting / scores · core.js ke globals use karta hai · index.html me isi order me load */

/* =================================================================
   VIEW: Weekly Meeting / Scores
   ================================================================= */
function meetingParams() {
  if (!S.mw) S.mw = { week: addDays(mondayOf(todayStr()), -7), dept: '' };
  return { week: S.mw.week };
}
async function viewMeeting() {
  const params = meetingParams(), w = S.mw;
  setTop(isMgr() ? 'Weekly Review' : 'My Weekly Score');
  const r = await fetchSWR('meeting', 'weeklyScores', params, viewMeeting);
  if (!r || S.view !== 'meeting') return;
  S.mData = r;

  let rows = r.rows.slice();
  if (w.dept) rows = rows.filter(x => x.Department === w.dept);
  rows.sort((a, b) => (b.LatePct - a.LatePct) || (b.NotDonePct - a.NotDonePct) || String(a.Name).localeCompare(String(b.Name)));

  const sum = k => rows.reduce((s, x) => s + (Number(x[k]) || 0), 0);
  const P = sum('Planned'), D = sum('Done'), O = sum('OnTime');
  const teamNd = P ? -Math.round((P - D) / P * 1000) / 10 : 0;
  const teamLate = P ? -Math.round((P - O) / P * 1000) / 10 : 0;
  const teamScore = P ? Math.round(O / P * 1000) / 10 : '';
  const delayed = rows.filter(x => Number(x.AvgDelayDays) > 0);
  const avgDelay = delayed.length ? (delayed.reduce((s, x) => s + Number(x.AvgDelayDays), 0) / delayed.length).toFixed(1) : '0';
  const isCur = r.week === mondayOf(todayStr());
  const state = r.frozen ? `<span class="badge st-done">${IC.lock.replace('<svg', '<svg width="12" height="12" style="stroke:currentColor;fill:none;stroke-width:2"')} Frozen</span>`
    : r.live ? '<span class="badge st-open">Live · to date</span>' : '<span class="badge st-pending">Not frozen</span>';
  const depts = [...new Set(r.rows.map(x => x.Department).filter(Boolean))];

  // Hero: score ring + leaderboard (employees with planned work only)
  const C = 2 * Math.PI * 54;
  const ringDash = teamScore === '' ? '0 ' + C.toFixed(1) : (C * Math.max(0, Math.min(100, teamScore)) / 100).toFixed(1) + ' ' + C.toFixed(1);
  const withTarget = rows.filter(x => targetResult(x).label);
  const met = withTarget.filter(x => targetResult(x).label === 'Met').length;
  const revTotal = sum('Revisions');
  const lbRows = rows.filter(x => Number(x.Planned) > 0);
  const prevTeam = (() => {                                   // last week's team score from the trend data
    let pp = 0, oo = 0, wk = '';
    Object.keys(r.trend).forEach(uid => {
      if (w.dept && !rows.some(x => x.UserID === uid)) return;
      const t = r.trend[uid], lastPt = t && t[t.length - 1];
      if (!lastPt || !(Number(lastPt.p) > 0)) return;
      if (wk && lastPt.week !== wk) return;
      wk = lastPt.week; pp += Number(lastPt.p); oo += Number(lastPt.p) * (100 + Number(lastPt.late)) / 100;
    });
    return pp ? Math.round(oo / pp * 1000) / 10 : '';
  })();
  const teamDelta = teamScore !== '' && prevTeam !== '' ? Math.round((teamScore - prevTeam) * 10) / 10 : null;
  const lbRow = (x, i) => {
    const s = scoreOf(x), c = committedOf(x), res = targetResult(x);
    const past = (r.trend[x.UserID] || []).filter(p => Number(p.p) > 0);
    const prev = past.length ? 100 + Number(past[past.length - 1].late) : null;
    const d = prev === null || s === '' ? null : Math.round(s - prev);
    return `<li class="lb-row">
      <span class="lb-rank">${i + 1}</span>
      <span class="avatar">${esc(initials(x.Name))}</span>
      <span class="lb-name"><b>${esc(x.Name)}</b><span>${esc(x.Department ? x.Department + ' · ' : '')}${x.OnTime} of ${x.Planned} on time</span></span>
      <span class="lb-bar"><span style="width:${Math.max(0, Math.min(100, s || 0))}%"></span>${c === '' ? '' : `<i style="left:${Math.max(0, Math.min(100, c))}%" title="Committed ${esc(fmtPct(c))}"></i>`}</span>
      <span class="lb-score">${fmtPct(s)}</span>
      ${res.label ? `<span class="badge ${res.cls}">${res.label}</span>` : '<span class="faint small">No target</span>'}
      <span class="lb-delta ${d > 0 ? 'up' : d < 0 ? 'down' : ''}">${d === null ? '—' : (d > 0 ? '▲ ' : d < 0 ? '▼ ' : '') + Math.abs(d)}</span>
    </li>`;
  };

  $('#page').innerHTML = `
    <div class="week-bar">
      <button class="icon-btn" id="wPrev" aria-label="Previous week">${IC.left}</button>
      <div class="week-label">${esc(weekLabel(r.week))}</div>
      <button class="icon-btn" id="wNext" aria-label="Next week">${IC.right}</button>
      ${state}
      ${!isCur ? '<button class="btn btn-ghost btn-sm" id="wCur">This week</button>' : '<button class="btn btn-ghost btn-sm" id="wLast">Last week</button>'}
      <span class="grow"></span>
      ${isMgr() && depts.length > 1 ? `<select class="select" id="wDept" style="width:auto">${opts(depts, w.dept, 'All departments')}</select>` : ''}
      ${isMgr() ? `<button class="btn btn-ghost btn-sm" id="wTargets">${IC.target} Set commitments</button>` : ''}
      ${r.canFreeze ? `<button class="btn btn-ghost btn-sm" id="wFreeze">${IC.lock} ${r.frozen ? 'Re-freeze' : 'Freeze week'}</button>` : ''}
      <button class="btn btn-ghost btn-sm" id="wExport">${IC.download} CSV</button>
      ${isMgr() ? `<button class="btn btn-primary btn-sm" id="wPresent">${IC.screen} Present</button>` : ''}
    </div>

    <div class="rv-hero">
      <section class="card rv-score" aria-label="${isMgr() ? 'Team' : 'Your'} score">
        <div class="ring">
          <svg viewBox="0 0 128 128" role="img" aria-label="Score ${esc(fmtPct(teamScore))}"><circle class="track" cx="64" cy="64" r="54"/><circle class="val" cx="64" cy="64" r="54" stroke-dasharray="${ringDash}"/></svg>
          <div class="ring-txt"><b>${fmtPct(teamScore)}</b><span>${isMgr() ? 'Team score' : 'Your score'}</span></div>
        </div>
        <p class="rv-note">${O} of ${P} planned tasks done on time${teamDelta === null ? '.' : teamDelta === 0 ? ' — same as the week before.'
          : ` — <b class="${teamDelta > 0 ? 'txt-ok' : 'txt-bad'}">${Math.abs(teamDelta)} points ${teamDelta > 0 ? 'better' : 'lower'}</b> than the week before.`}</p>
        <dl class="rv-stats">
          <div><dt>Commitments met</dt><dd>${withTarget.length ? met + ' / ' + withTarget.length : '—'}</dd></div>
          <div><dt>% Work not done</dt><dd>${fmtPct(teamNd)}</dd></div>
          <div><dt>Avg delay</dt><dd>${avgDelay} d</dd></div>
          <div><dt>Open overdue</dt><dd class="${r.overdue.length ? 'txt-bad' : ''}">${r.overdue.length}</dd></div>
        </dl>
      </section>
      <section class="card lb" aria-label="Leaderboard">
        <div class="card-head"><h3>Leaderboard</h3><span class="lb-legend"><i></i>Commitment</span></div>
        ${lbRows.length ? `<ol class="lb-list">${lbRows.map(lbRow).join('')}</ol>` : '<div class="empty small">No planned tasks in this week yet.</div>'}
      </section>
    </div>

    <details class="card rv-details fade-in">
      <summary>Detailed scores <span class="faint small" style="font-weight:400">· ${revTotal} date revisions · weighted and recurring scores</span></summary>
      <div class="tbl-wrap"><table class="tbl scores">
        <thead><tr><th>Employee</th><th class="num">Score</th><th class="num">Committed</th><th>Result</th>
          <th class="num">Planned</th><th class="num">Done</th><th class="num">On Time</th>
          <th class="num">% Not Done</th><th class="num">% Not On Time</th><th class="num">Weighted</th>
          <th class="num">Avg Delay</th><th class="num">Revisions</th><th class="num">Recurring</th><th>Trend</th></tr></thead>
        <tbody>${rows.map(x => scoreRow(x, r.trend[x.UserID] || [])).join('') || '<tr><td colspan="14" class="empty">No data for this week.</td></tr>'}</tbody>
      </table></div>
    </details>

    ${r.overdue.length ? `<div class="card mt"><div class="card-head"><h3>Open overdue tasks</h3><span class="badge st-bad">${r.overdue.length}</span></div>
      <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Task</th><th>Employee</th><th>Due</th><th class="num">Days late</th><th class="num">Rev.</th></tr></thead>
      <tbody>${r.overdue.map(t => `<tr class="click" data-open="${esc(t.TaskID)}"><td>${esc(t.Title)}</td><td>${esc(userName(t.AssignedTo))}</td>
        <td>${esc(niceDate(t.DueDate))}</td><td class="num txt-bad">${daysBetween(t.DueDate, todayStr())}</td><td class="num">${Number(t.Revisions) || ''}</td></tr>`).join('')}</tbody></table></div></div>` : ''}

    <div class="legend">
      <b>Score</b> = tasks done on time ÷ planned × 100 &nbsp;·&nbsp; <b>Committed</b> = score the employee promised in the previous meeting; <b>Met</b> when Score ≥ Committed &nbsp;·&nbsp;
      <b>% Not Done</b> = −(Planned − Done) ÷ Planned × 100 &nbsp;·&nbsp; <b>% Not On Time</b> = −(Planned − On-time) ÷ Planned × 100 &nbsp;·&nbsp;
      <b>Weighted</b> = % not done on time, weighted by priority (${S.cfg.priorities.map(p => esc(p.name) + ' ×' + p.weight).join(', ')}) &nbsp;·&nbsp;
      <b>Avg Delay</b> = average days late across late or pending tasks &nbsp;·&nbsp; <b>Recurring</b> = daily/weekly tasks done on time &nbsp;·&nbsp;
      Week runs Monday–Sunday and is frozen automatically on Monday at 00:00 IST.
      ${r.live ? ' Live view counts tasks due before today, plus every task already done this week.' : ''}
    </div>`;

  $('#wPrev').onclick = () => { w.week = addDays(r.week, -7); viewMeeting(); };
  $('#wNext').onclick = () => { w.week = addDays(r.week, 7); viewMeeting(); };
  const cur = $('#wCur'), last = $('#wLast');
  if (cur) cur.onclick = () => { w.week = mondayOf(todayStr()); viewMeeting(); };
  if (last) last.onclick = () => { w.week = addDays(mondayOf(todayStr()), -7); viewMeeting(); };
  if ($('#wDept')) $('#wDept').onchange = e => { w.dept = e.target.value; viewMeeting(); };
  if ($('#wTargets')) $('#wTargets').onclick = () => targetsForm(r);
  if ($('#wFreeze')) $('#wFreeze').onclick = async e => {
    const btn = e.currentTarget;
    if (r.frozen && !(await confirmBox('Re-freeze week', 'This recalculates and replaces the frozen scores for ' + weekLabel(r.week) + '. Continue?', 'Re-freeze'))) return;
    busy(btn, async () => {
      try { await call('freezeWeek', { week: r.week, force: r.frozen ? '1' : '', reqId: newReqId() }); toast('Week frozen'); refresh(); }
      catch (ex) { toast(ex.message, false); }
    });
  };
  $('#wExport').onclick = () => exportCSV('Weekly_Score_' + r.week, [
    { l: 'Week Start', k: 'WeekStart' }, { l: 'Employee', k: 'Name' }, { l: 'Department', k: 'Department' },
    { l: 'Score %', k: scoreOf }, { l: 'Committed %', k: committedOf }, { l: 'Result', k: x => targetResult(x).label },
    { l: 'Planned', k: 'Planned' }, { l: 'Done', k: 'Done' }, { l: 'On Time', k: 'OnTime' },
    { l: '% Not Done', k: 'NotDonePct' }, { l: '% Not On Time', k: 'LatePct' }, { l: 'Weighted %', k: 'WeightedPct' },
    { l: 'Avg Delay (days)', k: 'AvgDelayDays' }, { l: 'Revisions', k: 'Revisions' }, { l: 'Recurring %', k: 'RecurringPct' }
  ], rows);
  const pres = $('#wPresent');
  if (pres) pres.onclick = togglePresent;
}

/** Score = % of planned tasks done on time (= 100 + "% Not On Time"). Blank when nothing was planned. */
function scoreOf(x) { return Number(x.Planned) ? Math.round((100 + Number(x.LatePct)) * 10) / 10 : ''; }
/** Committed score is saved as the allowed "% not on time" (score 70% is saved as 30). */
function committedOf(x) {
  return x.TargetLate === '' || x.TargetLate === undefined || x.TargetLate === null ? '' : 100 - Number(x.TargetLate);
}

function targetResult(x) {
  const c = committedOf(x), s = scoreOf(x);
  if (c === '' || s === '') return { label: '', cls: '' };
  return s >= c ? { label: 'Met', cls: 'st-done' } : { label: 'Missed', cls: 'st-bad' };
}

function scoreRow(x, trend) {
  const res = targetResult(x), score = scoreOf(x), committed = committedOf(x);
  // Weeks with no planned tasks have no score, so they get no bar
  const past = trend.filter(p => Number(p.p) > 0);
  const pts = past.concat(Number(x.Planned) > 0 ? [{ week: x.WeekStart, late: x.LatePct, cur: true }] : []).slice(-5);
  const bars = pts.map(p => `<span class="${p.cur ? 'cur' : ''}" style="height:${Math.max(3, Math.round((100 + Number(p.late)) / 100 * 22))}px" title="${esc(niceDate(p.week))}: score ${esc(fmtPct(100 + Number(p.late)))}"></span>`).join('');
  const prev = past.length && Number(x.Planned) > 0 ? Number(past[past.length - 1].late) : null;
  const arrow = prev === null ? '' : Number(x.LatePct) > prev ? '<span class="txt-ok small">▲</span>' : Number(x.LatePct) < prev ? '<span class="txt-bad small">▼</span>' : '<span class="faint small">=</span>';
  return `<tr>
    <td><div style="font-weight:600">${esc(x.Name)}</div><div class="faint small">${esc(x.Department || '')}</div></td>
    <td class="num score ${res.label === 'Met' ? 'good' : res.label === 'Missed' ? 'bad' : ''}">${fmtPct(score)}</td>
    <td class="num">${fmtPct(committed)}</td>
    <td>${res.label ? `<span class="badge ${res.cls}">${res.label}</span>` : '<span class="faint">—</span>'}</td>
    <td class="num">${x.Planned}</td><td class="num">${x.Done}</td><td class="num">${x.OnTime}</td>
    <td class="num">${fmtPct(x.NotDonePct)}</td>
    <td class="num">${fmtPct(x.LatePct)}</td>
    <td class="num">${fmtPct(x.WeightedPct)}</td>
    <td class="num">${Number(x.AvgDelayDays) ? esc(x.AvgDelayDays) + 'd' : '—'}</td>
    <td class="num">${Number(x.Revisions) || '—'}</td>
    <td class="num">${x.RecurringPct === '' ? '—' : fmtPct(x.RecurringPct)}</td>
    <td>${bars ? `<span class="trend">${bars}</span> ${arrow}` : '<span class="faint">—</span>'}</td></tr>`;
}

function togglePresent() {
  const on = document.body.classList.toggle('present');
  try {
    if (on && document.documentElement.requestFullscreen) document.documentElement.requestFullscreen();
    else if (!on && document.fullscreenElement) document.exitFullscreen();
  } catch (e) {}
}
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement) document.body.classList.remove('present'); });

function targetsForm(r) {
  const list = r.rows.slice().sort((a, b) => String(a.Name).localeCompare(String(b.Name)));
  const draftKey = 'commit_' + r.nextWeek;
  const draft = store.get(draftKey) || {};
  const saved = uid => r.nextTargets[uid] && r.nextTargets[uid].late !== '' ? 100 - Number(r.nextTargets[uid].late) : '';
  const val = uid => draft[uid] !== undefined ? draft[uid] : saved(uid);
  const m = modal({
    title: 'Commitments for ' + weekLabel(r.nextWeek), wide: true,
    body: `<p class="muted small" style="margin-top:0">Ask each employee what score they will achieve next week (e.g. 70 = 70% of tasks done on time).
      It shows as <b>Committed</b> next to their actual score in the next meeting. Leave blank to skip.</p>
      <form id="tgForm"><div class="tbl-wrap"><table class="tbl"><thead><tr><th>Employee</th><th class="num">Score</th><th class="num">Had committed</th><th class="num">Next week commitment %</th></tr></thead>
      <tbody>${list.map(x => `<tr><td>${esc(x.Name)}<div class="faint small">${esc(x.Department || '')}</div></td>
        <td class="num"><b>${fmtPct(scoreOf(x))}</b></td>
        <td class="num small muted">${fmtPct(committedOf(x))}</td>
        <td class="num"><input class="input target-in" type="number" min="0" max="100" step="1" name="${esc(x.UserID)}" value="${esc(val(x.UserID))}" /></td></tr>`).join('')}</tbody></table></div></form>`,
    foot: `<button class="btn btn-ghost" data-cancel>Cancel</button><button class="btn btn-primary" data-save>Save commitments</button>`
  });
  const form = m.q('#tgForm');
  const collect = () => { const out = {}; $$('input', form).forEach(i => { out[i.name] = i.value.trim(); }); return out; };
  form.addEventListener('input', () => store.set(draftKey, collect()));
  m.q('[data-cancel]').onclick = m.close;
  const reqId = newReqId();
  m.q('[data-save]').onclick = e => busy(e.currentTarget, async () => {
    const data = collect();
    const bad = $$('input', form).find(i => i.value !== '' && (isNaN(Number(i.value)) || Number(i.value) < 0 || Number(i.value) > 100));
    if (bad) { bad.classList.add('invalid'); bad.focus(); toast('Commitment must be between 0 and 100.', false); return; }
    // Saved as allowed "% not on time": score 70 → 30
    const items = Object.keys(data).map(uid => ({ UserID: uid, TargetNotDone: '', TargetLate: data[uid] === '' ? '' : String(100 - Number(data[uid])) }));
    try {
      await call('saveCommitments', { week: r.nextWeek, items: JSON.stringify(items), reqId });
      store.del(draftKey);
      toast('Commitments saved');
      m.close();
      refresh();
    } catch (ex) { toast(ex.message + ' Your entries are kept.', false); }
  });
}
