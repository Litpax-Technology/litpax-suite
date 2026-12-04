'use strict';
/* TASKS — Projects · core.js ke globals use karta hai · index.html me isi order me load */

/* =================================================================
   VIEW: Projects
   ================================================================= */
async function viewProjects() {
  setTop('Projects', `<button class="btn btn-primary" id="newProjBtn">${IC.plus}<span class="lbl">New Project</span></button>`);
  $('#newProjBtn').onclick = () => projectForm();
  const r = await fetchSWR('projects', 'bootstrap', {}, viewProjects, { skel: 4 });
  if (!r || S.view !== 'projects') return;
  applyBoot(r);
  const rows = S.projects.slice().sort((a, b) => String(a.Name).localeCompare(String(b.Name)));
  $('#page').innerHTML = `<div class="card fade-in"><div class="tbl-wrap"><table class="tbl">
    <thead><tr><th>Project</th><th>Department</th><th>Owner</th><th>Created</th><th></th></tr></thead>
    <tbody>${rows.map(p => `<tr>
      <td><div style="font-weight:500">${esc(p.Name)}</div><div class="faint small">${esc(p.Description)}</div></td>
      <td>${esc(p.Department || '—')}</td><td>${esc(p.Owner ? userName(p.Owner) : '—')}</td><td class="small muted">${esc(niceDate(p.CreatedAt))}</td>
      <td class="right">${isAdmin() || p.CreatedBy === S.me.id || p.Owner === S.me.id ? `<button class="btn btn-ghost btn-sm" data-edit="${esc(p.ProjectID)}">Edit</button>` : ''}
        ${isAdmin() ? `<button class="btn btn-danger btn-sm" data-del="${esc(p.ProjectID)}">Archive</button>` : ''}</td></tr>`).join('')
      || '<tr><td colspan="5" class="empty">No projects yet. Projects help group tasks, e.g. "AIS 156 Certification" or "Dealer Onboarding".</td></tr>'}</tbody></table></div></div>`;
  $$('[data-edit]').forEach(b => b.onclick = () => projectForm(S.projMap[b.dataset.edit]));
  $$('[data-del]').forEach(b => b.onclick = async () => {
    const p = S.projMap[b.dataset.del];
    if (!(await confirmBox('Archive project', 'Archive "' + p.Name + '"? Its tasks are kept.', 'Archive'))) return;
    busy(b, async () => {
      try { await call('deleteProject', { id: p.ProjectID, reqId: newReqId() }); toast('Project archived'); refresh(); }
      catch (e) { toast(e.message, false); }
    });
  });
}

function projectForm(p) {
  const d = p || {};
  const m = modal({
    title: p ? 'Edit Project' : 'New Project',
    body: `<form id="pjForm" novalidate><div class="form-grid">
      ${field('Name', `<input class="input" name="Name" maxlength="100" value="${esc(d.Name)}" />`, { req: true, full: true })}
      ${field('Department', `<select class="select" name="Department">${opts(S.cfg.departments, d.Department, 'Select')}</select>`)}
      ${field('Owner', `<select class="select" name="Owner">${opts(S.users.map(u => ({ v: u.UserID, l: u.Name })), d.Owner, 'Select')}</select>`)}
      ${field('Description', `<textarea class="textarea" name="Description" maxlength="500">${esc(d.Description)}</textarea>`, { full: true })}
    </div></form>`,
    foot: `<button class="btn btn-ghost" data-cancel>Cancel</button><button class="btn btn-primary" data-save>Save</button>`
  });
  const form = m.q('#pjForm');
  m.q('[data-cancel]').onclick = m.close;
  const reqId = newReqId();
  m.q('[data-save]').onclick = e => busy(e.currentTarget, async () => {
    const rec = formData(form);
    if (!showErrors(form, rec.Name.length < 2 ? { Name: 'Enter a project name.' } : {})) return;
    if (p) rec.ProjectID = p.ProjectID;
    try { await call('saveProject', { record: JSON.stringify(rec), reqId }); toast('Project saved'); m.close(); refresh(); }
    catch (ex) { toast(ex.message, false); }
  });
}
