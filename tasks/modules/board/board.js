'use strict';
/* TASKS — Board (Kanban) · core.js ke globals use karta hai · index.html me isi order me load */

/* =================================================================
   VIEW: Board (Kanban)
   ================================================================= */
function boardParams() {
  const f = S.board || (S.board = { scope: isMgr() ? 'team' : 'my', projectId: '', assignee: '' });
  return { scope: f.scope === 'all' ? '' : f.scope, projectId: f.projectId, assignee: f.assignee, active: '1', pageSize: 2000 };
}
async function viewBoard() {
  const params = boardParams(), f = S.board;
  setTop('Board', viewToggle('board') + newTaskBtn()); bindToggle(); bindNewTask();
  const r = await fetchSWR('board', 'listTasks', params, viewBoard, { skel: 4 });
  if (!r || S.view !== 'board') return;
  cacheTasks(r.rows);

  const scopeOpts = [{ v: 'my', l: 'My tasks' }];
  if (isMgr()) scopeOpts.push({ v: 'team', l: 'My team' });
  if (isAdmin()) scopeOpts.push({ v: 'all', l: 'Everyone' });
  const last = S.cfg.statuses.length - 1;
  const cols = S.cfg.statuses.map((st, i) => {
    const list = r.rows.filter(t => t.Status === st);
    const dot = st === DONE ? 'done' : i === 0 ? '' : i === last - 1 ? 'end' : 'mid';
    return `<div class="col" data-status="${esc(st)}">
      <div class="col-head"><span class="col-name"><span class="col-dot ${dot}"></span>${esc(st)}</span><span class="badge">${list.length}</span></div>
      <div class="col-body">${list.map(boardCard).join('') || '<div class="faint small center" style="padding:16px 0">No tasks</div>'}</div></div>`;
  }).join('');

  $('#page').innerHTML = `
    <div class="filters">
      ${scopeOpts.length > 1 ? `<select class="select" id="bScope">${opts(scopeOpts, f.scope)}</select>` : ''}
      <select class="select" id="bProject">${opts(S.projects.map(p => ({ v: p.ProjectID, l: p.Name })), f.projectId, 'All projects')}</select>
      ${isMgr() ? `<select class="select" id="bAssignee">${opts(assignable().map(u => ({ v: u.UserID, l: u.Name })), f.assignee, 'All employees')}</select>` : ''}
      <span class="faint small">Drag cards between columns to change status. Done shows this week only.</span>
    </div>
    <div class="board">${cols}</div>`;

  const onF = () => {
    f.scope = $('#bScope') ? $('#bScope').value : f.scope;
    f.projectId = $('#bProject').value;
    f.assignee = $('#bAssignee') ? $('#bAssignee').value : '';
    viewBoard();
  };
  ['#bScope', '#bProject', '#bAssignee'].forEach(s => { const el = $(s); if (el) el.onchange = onF; });
  bindDrag();
}

function boardCard(t) {
  const od = t.Status !== DONE && t.DueDate < todayStr();
  const proj = projName(t.ProjectID);
  return `<div class="tcard ${od ? 'is-overdue' : ''}" data-open="${esc(t.TaskID)}" data-id="${esc(t.TaskID)}" draggable="${canStatus(t)}">
    <div class="tcard-title">${esc(t.Title)}</div>
    <div class="tcard-tags">
      ${proj ? `<span class="proj">${esc(proj)}</span>` : ''}
      ${t.Type && t.Type !== 'One-time' ? `<span class="mini-tag">${esc(t.Type)}</span>` : ''}
      ${Number(t.Revisions) > 0 ? `<span class="mini-tag">Revised ×${esc(t.Revisions)}</span>` : ''}
    </div>
    <div class="tcard-meta">
      <span class="${od ? 'late' : ''}">${esc(dueText(t))}</span>
      <span class="row" style="gap:8px">${prioBars(t.Priority)}<span class="avatar" title="${esc(userName(t.AssignedTo))}">${esc(initials(userName(t.AssignedTo)))}</span></span>
    </div>
  </div>`;
}

function bindDrag() {
  let dragId = null;
  $$('.tcard[draggable="true"]').forEach(c => {
    c.addEventListener('dragstart', e => { dragId = c.dataset.id; c.classList.add('dragging'); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', dragId); });
    c.addEventListener('dragend', () => { c.classList.remove('dragging'); $$('.col').forEach(x => x.classList.remove('drag-over')); });
  });
  $$('.col').forEach(col => {
    col.addEventListener('dragover', e => { if (dragId) { e.preventDefault(); col.classList.add('drag-over'); } });
    col.addEventListener('dragleave', e => { if (!col.contains(e.relatedTarget)) col.classList.remove('drag-over'); });
    col.addEventListener('drop', async e => {
      e.preventDefault(); col.classList.remove('drag-over');
      const id = dragId; dragId = null;
      const t = S.taskCache[id], st = col.dataset.status;
      if (!t || t.Status === st) return;
      setStatus(t, st, 'Moved to ' + st);
    });
  });
}
