'use strict';
/* TASKS — Recurring templates · core.js ke globals use karta hai · index.html me isi order me load */

/* =================================================================
   VIEW: Recurring templates
   ================================================================= */
async function viewTemplates() {
  setTop('Recurring Tasks', `${isAdmin() ? `<button class="btn btn-ghost" id="genBtn">${IC.refresh}<span class="lbl">Generate today</span></button>` : ''}
    <button class="btn btn-primary" id="newTplBtn">${IC.plus}<span class="lbl">New Recurring Task</span></button>`);
  $('#newTplBtn').onclick = () => templateForm();
  if ($('#genBtn')) $('#genBtn').onclick = e => busy(e.currentTarget, async () => {
    try { const r = await call('runGenerator', { reqId: newReqId() }); toast(r.generated + ' task(s) generated for today'); }
    catch (ex) { toast(ex.message, false); }
  });
  const r = await fetchSWR('templates', 'listTemplates', {}, viewTemplates, { skel: 5 });
  if (!r || S.view !== 'templates') return;
  S.tplCache = {}; r.rows.forEach(x => S.tplCache[x.TemplateID] = x);
  const rows = r.rows.sort((a, b) => userName(a.AssignedTo).localeCompare(userName(b.AssignedTo)));
  $('#page').innerHTML = `
    <div class="filters"><input class="input search" id="tplQ" placeholder="Search recurring tasks…" /></div>
    <div class="card fade-in"><div class="tbl-wrap"><table class="tbl">
      <thead><tr><th>Task</th><th>Assigned To</th><th>Repeats</th><th>Priority</th><th>Active period</th><th>Last created</th><th></th></tr></thead>
      <tbody id="tplBody">${rows.map(x => `<tr data-s="${esc((x.Title + ' ' + userName(x.AssignedTo)).toLowerCase())}">
        <td><div style="font-weight:500">${esc(x.Title)}</div><div class="faint small">${esc(projName(x.ProjectID))}</div></td>
        <td>${esc(userName(x.AssignedTo))}</td>
        <td>${x.Frequency === 'Weekly' ? 'Weekly · ' + esc(DAYS[Number(x.WeekDay)]) : 'Daily (working days)'}</td>
        <td><span class="prio ${prioCls(x.Priority)}">${esc(x.Priority)}</span></td>
        <td class="small">${esc(niceDate(x.StartDate))} – ${x.EndDate ? esc(niceDate(x.EndDate)) : 'No end'}</td>
        <td class="small muted">${esc(niceDate(x.LastGenerated))}</td>
        <td class="right"><button class="btn btn-ghost btn-sm" data-edit="${esc(x.TemplateID)}">Edit</button>
          <button class="btn btn-danger btn-sm" data-del="${esc(x.TemplateID)}">Stop</button></td></tr>`).join('')
        || '<tr><td colspan="7" class="empty">No recurring tasks yet. Create one for daily or weekly routine work.</td></tr>'}</tbody></table></div></div>
    <p class="legend">Recurring tasks are created automatically every morning (around 5 AM) with that day as the due date, and count in the weekly score like any other task.
      Working days: ${esc(workingDays().map(d => DAYS[d]).join(', '))}.</p>`;
  $('#tplQ').oninput = e => { const q = e.target.value.toLowerCase(); $$('#tplBody tr[data-s]').forEach(tr => tr.classList.toggle('hidden', !tr.dataset.s.includes(q))); };
  $$('[data-edit]').forEach(b => b.onclick = () => templateForm(S.tplCache[b.dataset.edit]));
  $$('[data-del]').forEach(b => b.onclick = async () => {
    const x = S.tplCache[b.dataset.del];
    if (!(await confirmBox('Stop recurring task', 'Stop creating "' + x.Title + '"? Existing tasks stay as they are.', 'Stop'))) return;
    busy(b, async () => {
      try { await call('deleteTemplate', { id: x.TemplateID, reqId: newReqId() }); toast('Recurring task stopped'); refresh(); }
      catch (e) { toast(e.message, false); }
    });
  });
}
function workingDays() { return String(S.cfg.settings.WorkingDays || '1,2,3,4,5,6').split(',').map(Number).filter(n => !isNaN(n)); }

function templateForm(x) {
  const editing = !!x;
  const d = x || { Frequency: 'Daily', WeekDay: '1', StartDate: todayStr(), Priority: (S.cfg.priorities[1] || S.cfg.priorities[0] || {}).name };
  const m = modal({
    title: editing ? 'Edit Recurring Task' : 'New Recurring Task',
    body: `<form id="tpForm" novalidate><div class="form-grid">
      ${field('Title', `<input class="input" name="Title" maxlength="200" value="${esc(d.Title)}" placeholder="e.g. Send daily stock report" />`, { req: true, full: true })}
      ${field('Description', `<textarea class="textarea" name="Description" maxlength="1000">${esc(d.Description)}</textarea>`, { full: true })}
      ${field('Assign to', `<select class="select" name="AssignedTo">${opts(assignable().map(u => ({ v: u.UserID, l: u.Name })), d.AssignedTo, 'Select employee')}</select>`, { req: true })}
      ${field('Project', `<select class="select" name="ProjectID">${opts(S.projects.map(p => ({ v: p.ProjectID, l: p.Name })), d.ProjectID, 'No project')}</select>`)}
      ${field('Repeats', `<select class="select" name="Frequency">${opts([{ v: 'Daily', l: 'Daily (working days)' }, { v: 'Weekly', l: 'Weekly' }], d.Frequency)}</select>`, { req: true })}
      ${field('Day of week', `<select class="select" name="WeekDay">${opts(DAYS.map((n, i) => ({ v: String(i), l: n })), d.WeekDay)}</select>`)}
      ${field('Priority', `<select class="select" name="Priority">${opts(S.cfg.priorities.map(p => p.name), d.Priority)}</select>`, { req: true })}
      ${field('Start date', `<input class="input" type="date" name="StartDate" value="${esc(d.StartDate)}" />`, { req: true })}
      ${field('End date', `<input class="input" type="date" name="EndDate" value="${esc(d.EndDate)}" />`, { hint: 'Leave blank to repeat indefinitely.' })}
    </div></form>`,
    foot: `<button class="btn btn-ghost" data-cancel>Cancel</button><button class="btn btn-primary" data-save>${editing ? 'Save changes' : 'Create'}</button>`
  });
  const form = m.q('#tpForm');
  const wdField = form.elements.WeekDay.closest('.field');
  const syncWd = () => wdField.classList.toggle('hidden', form.elements.Frequency.value !== 'Weekly');
  form.elements.Frequency.onchange = syncWd; syncWd();
  m.q('[data-cancel]').onclick = m.close;
  const reqId = newReqId();
  m.q('[data-save]').onclick = e => busy(e.currentTarget, async () => {
    const rec = formData(form), errs = {};
    if (rec.Title.length < 3) errs.Title = 'Enter at least 3 characters.';
    if (!rec.AssignedTo) errs.AssignedTo = 'Select an employee.';
    if (!isDate(rec.StartDate)) errs.StartDate = 'Select a start date.';
    if (rec.EndDate && rec.EndDate < rec.StartDate) errs.EndDate = 'End date must be after start date.';
    if (!showErrors(form, errs)) return;
    if (editing) rec.TemplateID = x.TemplateID;
    try {
      const r = await call('saveTemplate', { record: JSON.stringify(rec), reqId });
      toast(editing ? 'Recurring task updated' : 'Recurring task created' + (r.generated ? ' · today\'s task added' : ''));
      m.close(); refresh();
    } catch (ex) { toast(ex.message + ' Your entries are kept.', false); }
  });
}
