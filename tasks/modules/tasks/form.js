'use strict';
/* TASKS — Task form · core.js ke globals use karta hai · index.html me isi order me load */

/* =================================================================
   Task form (create / edit)
   ================================================================= */
function taskForm(t) {
  const editing = !!t;
  const d = editing ? t : (S.draft || { Priority: (S.cfg.priorities[1] || S.cfg.priorities[0] || {}).name, DueDate: todayStr() });
  const m = modal({
    title: editing ? 'Edit Task' : 'New Task',
    body: `<form id="tkForm" novalidate><div class="form-grid">
      ${field('Title', `<input class="input" name="Title" maxlength="200" value="${esc(d.Title)}" placeholder="What needs to be done?" />`, { req: true, full: true })}
      ${field('Description', `<textarea class="textarea" name="Description" maxlength="1000" placeholder="Details, expected output…">${esc(d.Description)}</textarea>`, { full: true })}
      ${field('Assign to', `<select class="select" name="AssignedTo">${opts(assignable().map(u => ({ v: u.UserID, l: u.Name + (u.Department ? ' · ' + u.Department : '') })), d.AssignedTo, 'Select employee')}</select>`, { req: true })}
      ${field('Project', `<select class="select" name="ProjectID">${opts(S.projects.map(p => ({ v: p.ProjectID, l: p.Name })), d.ProjectID, 'No project')}</select>`)}
      ${field('Priority', `<select class="select" name="Priority">${opts(S.cfg.priorities.map(p => p.name), d.Priority)}</select>`, { req: true })}
      ${field('Due date', `<input class="input" type="date" name="DueDate" value="${esc(d.DueDate)}" ${editing ? '' : `min="${todayStr()}"`} />`, { req: true })}
      ${editing ? field('Reason for date change', `<input class="input" name="RevisionReason" maxlength="300" placeholder="Required only if due date changes" />`, { full: true, hint: 'Changing the due date is recorded as a revision.' }) : ''}
    </div></form>`,
    foot: `<button class="btn btn-ghost" data-cancel>Cancel</button><button class="btn btn-primary" data-save>${editing ? 'Save changes' : 'Create task'}</button>`
  });
  const form = m.q('#tkForm');
  if (!editing) form.addEventListener('input', () => { S.draft = formData(form); });
  m.q('[data-cancel]').onclick = m.close;
  const reqId = newReqId();
  const save = e => busy(m.q('[data-save]'), async () => {
    if (e) e.preventDefault();
    const rec = formData(form);
    const errs = {};
    if (rec.Title.length < 3) errs.Title = 'Enter at least 3 characters.';
    if (!rec.AssignedTo) errs.AssignedTo = 'Select an employee.';
    if (!rec.Priority) errs.Priority = 'Select a priority.';
    if (!isDate(rec.DueDate)) errs.DueDate = 'Select a due date.';
    else if (rec.DueDate < todayStr() && (!editing || rec.DueDate !== t.DueDate)) errs.DueDate = 'Due date cannot be in the past.';
    if (editing && rec.DueDate !== t.DueDate && rec.RevisionReason.length < 3) errs.RevisionReason = 'Give a reason for the date change.';
    if (!showErrors(form, errs)) return;
    try {
      if (editing) {
        rec.TaskID = t.TaskID;
        await call('updateTask', { record: JSON.stringify(rec), reqId });
        toast('Task updated');
      } else {
        await call('createTask', { record: JSON.stringify(rec), reqId });
        S.draft = null;
        toast('Task created');
      }
      m.close();
      refresh();
    } catch (ex) { toast(ex.message + ' Your entries are kept.', false); }
  });
  m.q('[data-save]').onclick = save;
  form.onsubmit = save;
}

function revisionForm(t) {
  const m = modal({
    title: 'Request date change',
    body: `<p class="muted small" style="margin-top:0">${esc(t.Title)} · currently due <b>${esc(niceDate(t.DueDate, true))}</b>. Your manager must approve this change.</p>
      <form id="rvForm" novalidate><div class="form-grid">
      ${field('New due date', `<input class="input" type="date" name="newDate" min="${todayStr()}" value="${esc(addDays(t.DueDate < todayStr() ? todayStr() : t.DueDate, 1))}" />`, { req: true })}
      ${field('Reason', `<textarea class="textarea" name="reason" maxlength="300" placeholder="Why is more time needed?"></textarea>`, { req: true, full: true })}
      </div></form>`,
    foot: `<button class="btn btn-ghost" data-cancel>Cancel</button><button class="btn btn-primary" data-save>Send request</button>`
  });
  const form = m.q('#rvForm');
  m.q('[data-cancel]').onclick = m.close;
  const reqId = newReqId();
  m.q('[data-save]').onclick = e => busy(e.currentTarget, async () => {
    const d = formData(form), errs = {};
    if (!isDate(d.newDate) || d.newDate < todayStr()) errs.newDate = 'Select a valid future date.';
    else if (d.newDate === t.DueDate) errs.newDate = 'Choose a different date.';
    if (d.reason.length < 5) errs.reason = 'Please explain (min 5 characters).';
    if (!showErrors(form, errs)) return;
    try {
      await call('requestRevision', { id: t.TaskID, newDate: d.newDate, reason: d.reason, reqId });
      toast('Request sent for approval');
      m.close(); refresh();
    } catch (ex) { toast(ex.message, false); }
  });
}
