'use strict';
/* TASKS — All Tasks · core.js ke globals use karta hai · index.html me isi order me load */

/* =================================================================
   VIEW: All Tasks (table, filters, export)
   ================================================================= */
async function viewTasks() {
  const f = S.tf || (S.tf = { q: '', status: '', projectId: '', assignee: '', priority: '', from: '', to: '', overdue: '', page: 1 });
  setTop('All Tasks', `<button class="btn btn-ghost" id="expBtn">${IC.download}<span class="lbl">Export CSV</span></button>${newTaskBtn()}`);
  bindNewTask();
  $('#expBtn').onclick = e => busy(e.currentTarget, async () => {
    try {
      const r = await call('listTasks', { ...filterParams(f), page: 1, pageSize: 2000 });
      exportCSV('Tasks', [
        { l: 'Task ID', k: 'TaskID' }, { l: 'Title', k: 'Title' }, { l: 'Description', k: 'Description' },
        { l: 'Project', k: t => projName(t.ProjectID) }, { l: 'Assigned To', k: t => userName(t.AssignedTo) },
        { l: 'Assigned By', k: t => userName(t.AssignedBy) }, { l: 'Priority', k: 'Priority' }, { l: 'Status', k: 'Status' },
        { l: 'Type', k: 'Type' }, { l: 'Due Date', k: 'DueDate' }, { l: 'Original Due', k: 'OriginalDueDate' },
        { l: 'Completed At', k: 'CompletedAt' }, { l: 'Revisions', k: 'Revisions' }, { l: 'Created At', k: 'CreatedAt' }
      ], r.rows);
      toast('Exported ' + r.rows.length + ' tasks');
    } catch (ex) { toast(ex.message, false); }
  });

  if (!$('#tFilters')) {
    $('#page').innerHTML = `
      <div class="filters" id="tFilters">
        <input class="input search" id="tQ" placeholder="Search title, description or ID…" value="${esc(f.q)}" />
        <select class="select" id="tStatus">${opts(S.cfg.statuses, f.status, 'All statuses')}</select>
        <select class="select" id="tProject">${opts(S.projects.map(p => ({ v: p.ProjectID, l: p.Name })), f.projectId, 'All projects')}</select>
        <select class="select" id="tAssignee">${opts(assignable().map(u => ({ v: u.UserID, l: u.Name })), f.assignee, 'All employees')}</select>
        <select class="select" id="tPriority">${opts(S.cfg.priorities.map(p => p.name), f.priority, 'All priorities')}</select>
        <input class="input" type="date" id="tFrom" value="${esc(f.from)}" title="Due from" />
        <input class="input" type="date" id="tTo" value="${esc(f.to)}" title="Due to" />
        <label class="row small"><input type="checkbox" id="tOverdue" ${f.overdue ? 'checked' : ''}/> Overdue only</label>
      </div>
      <div id="tResult"></div>`;
    let timer;
    $('#tQ').addEventListener('input', e => { clearTimeout(timer); timer = setTimeout(() => { f.q = e.target.value.trim(); f.page = 1; loadTaskTable(); }, 350); });
    const map = { tStatus: 'status', tProject: 'projectId', tAssignee: 'assignee', tPriority: 'priority', tFrom: 'from', tTo: 'to' };
    Object.keys(map).forEach(id => $('#' + id).onchange = e => { f[map[id]] = e.target.value; f.page = 1; loadTaskTable(); });
    $('#tOverdue').onchange = e => { f.overdue = e.target.checked ? '1' : ''; f.page = 1; loadTaskTable(); };
  }
  return loadTaskTable();
}

function filterParams(f) {
  return { q: f.q, status: f.status, projectId: f.projectId, assignee: f.assignee, priority: f.priority, from: f.from, to: f.to, overdue: f.overdue };
}

async function loadTaskTable() {
  const f = S.tf, box = $('#tResult');
  if (!box) return;
  const params = { ...filterParams(f), page: f.page, pageSize: CONFIG.PAGE_SIZE };
  if (!S.silent && (S.fresh || !vcGet(vcKey('listTasks', params)))) box.innerHTML = '<div class="skeleton"></div>'.repeat(6);
  let r;
  try { r = await fetchSWR('tasks', 'listTasks', params, loadTaskTable, { raw: true }); }
  catch (e) {
    box.innerHTML = `<div class="card load-err"><p class="muted">${esc(e.message)}</p><button class="btn btn-primary" id="tRetry">Try again</button></div>`;
    $('#tRetry').onclick = loadTaskTable; return;
  }
  if (S.view !== 'tasks') return;
  cacheTasks(r.rows);
  const pages = Math.max(1, Math.ceil(r.total / r.pageSize));
  const today = todayStr();
  box.innerHTML = `<div class="card fade-in"><div class="tbl-wrap"><table class="tbl">
    <thead><tr><th>Task</th><th>Assigned To</th><th>Project</th><th>Priority</th><th>Status</th><th>Due</th><th class="num">Rev.</th></tr></thead>
    <tbody>${r.rows.map(t => {
      const od = t.Status !== DONE && t.DueDate < today;
      return `<tr class="click" data-open="${esc(t.TaskID)}">
        <td><div style="font-weight:500">${esc(t.Title)}</div><div class="faint small">${esc(t.TaskID)}${t.Type !== 'One-time' ? ' · ' + esc(t.Type) : ''}</div></td>
        <td>${esc(userName(t.AssignedTo))}</td><td>${esc(projName(t.ProjectID) || '—')}</td>
        <td><span class="prio ${prioCls(t.Priority)}">${esc(t.Priority)}</span></td>
        <td>${statusBadge(t.Status)}</td>
        <td class="${od ? 'txt-bad' : ''}">${esc(niceDate(t.DueDate))}${od ? ' · ' + daysBetween(t.DueDate, today) + 'd' : ''}</td>
        <td class="num">${Number(t.Revisions) || ''}</td></tr>`;
    }).join('') || '<tr><td colspan="7" class="empty">No tasks match these filters.</td></tr>'}</tbody></table></div>
    <div class="pager"><button class="btn btn-ghost btn-sm" id="pPrev" ${f.page <= 1 ? 'disabled' : ''}>${IC.left} Prev</button>
      <span class="muted small">Page ${f.page} of ${pages} · ${r.total} tasks</span>
      <button class="btn btn-ghost btn-sm" id="pNext" ${f.page >= pages ? 'disabled' : ''}>Next ${IC.right}</button></div></div>`;
  $('#pPrev').onclick = () => { f.page--; loadTaskTable(); };
  $('#pNext').onclick = () => { f.page++; loadTaskTable(); };
}
