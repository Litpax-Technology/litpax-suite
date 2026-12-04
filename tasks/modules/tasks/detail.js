'use strict';
/* TASKS — Task detail · core.js ke globals use karta hai · index.html me isi order me load */

/* =================================================================
   Task detail
   ================================================================= */
async function openTask(id) {
  const m = modal({ title: 'Task', wide: true, body: '<div class="skeleton"></div><div class="skeleton"></div><div class="skeleton"></div>' });
  let r;
  try { r = await call('getTask', { id }); }
  catch (e) { m.q('.modal-body').innerHTML = `<p class="txt-bad">${esc(e.message)}</p>`; return; }
  const t = r.task;
  S.taskCache[t.TaskID] = t;
  const pending = r.revisions.find(x => x.Status === 'Pending');
  const od = t.Status !== DONE && t.DueDate < todayStr();
  m.q('.modal-head h3').textContent = t.Title;

  const statusCtl = canStatus(t)
    ? `<select class="select status-sel" id="dStatus">${opts(S.cfg.statuses, t.Status)}</select>`
    : statusBadge(t.Status);

  m.q('.modal-body').innerHTML = `
    <div class="row" style="margin-bottom:14px">${statusCtl}<span class="prio ${prioCls(t.Priority)}">${esc(t.Priority)}</span>
      ${t.Type !== 'One-time' ? `<span class="tag">${esc(t.Type)}</span>` : ''}
      ${od ? `<span class="badge st-bad">Overdue ${daysBetween(t.DueDate, todayStr())}d</span>` : ''}
      ${pending ? `<span class="badge st-pending">Date change pending → ${esc(niceDate(pending.NewDate))}</span>` : ''}
      <span class="grow"></span><span class="faint small">${esc(t.TaskID)}</span></div>
    <div class="detail-grid">
      <div><div class="dl">Assigned to</div><div class="dv">${esc(userName(t.AssignedTo))}</div></div>
      <div><div class="dl">Assigned by</div><div class="dv">${esc(userName(t.AssignedBy))}</div></div>
      <div><div class="dl">Due date</div><div class="dv ${od ? 'txt-bad' : ''}">${esc(niceDate(t.DueDate, true))}</div></div>
      <div><div class="dl">Original due</div><div class="dv">${esc(niceDate(t.OriginalDueDate, true))}${Number(t.Revisions) ? ` <span class="tag">×${esc(t.Revisions)} revised</span>` : ''}</div></div>
      <div><div class="dl">Project</div><div class="dv">${esc(projName(t.ProjectID) || '—')}</div></div>
      <div><div class="dl">Completed</div><div class="dv">${esc(t.CompletedAt ? niceDateTime(t.CompletedAt) : '—')}</div></div>
    </div>
    ${t.Description ? `<div class="desc">${esc(t.Description)}</div>` : ''}
    <div class="row">
      ${t.AssignedTo === S.me.id && t.Status !== DONE && !pending ? `<button class="btn btn-ghost btn-sm" id="dRevise">Request date change</button>` : ''}
      ${canManage(t) ? `<button class="btn btn-ghost btn-sm" id="dEdit">Edit</button><button class="btn btn-danger btn-sm" id="dDelete">Delete</button>` : ''}
    </div>
    ${r.revisions.length ? `<div class="h-sec">Date change history</div><div class="small">${r.revisions.map(v => `
      <div style="padding:6px 0;border-bottom:1px solid var(--border)"><b>${esc(niceDate(v.OldDate))} → ${esc(niceDate(v.NewDate))}</b>
        <span class="badge ${v.Status === 'Approved' ? 'st-done' : v.Status === 'Rejected' ? 'st-bad' : 'st-pending'}">${esc(v.Status)}</span>
        <span class="muted"> · ${esc(userName(v.RequestedBy))} · ${esc(niceDateTime(v.CreatedAt))}</span><div class="muted">${esc(v.Reason)}</div></div>`).join('')}</div>` : ''}
    <div class="h-sec">Comments</div>
    <div class="comments" id="dComments">${r.comments.map(commentHtml).join('') || '<div class="faint small" id="noCmt">No comments yet.</div>'}</div>
    <form id="cForm" class="row" style="align-items:flex-end">
      <div class="cform-wrap">
        <textarea class="textarea" name="text" rows="2" maxlength="1000" placeholder="Write a comment… type @ to tag someone" style="min-height:44px"></textarea>
      </div>
      <button class="btn btn-primary" type="submit">Post</button>
    </form>`;

  const cBox = m.q('#dComments'); cBox.scrollTop = cBox.scrollHeight;
  const sel = m.q('#dStatus');
  if (sel) sel.onchange = async () => {
    const prevVal = t.Status, next = sel.value;
    await setStatus(S.taskCache[t.TaskID] || t, next, 'Status updated');
    const now = S.taskCache[t.TaskID];
    if (now) { t.Status = now.Status; sel.value = now.Status; } else sel.value = prevVal;
  };
  const rv = m.q('#dRevise'); if (rv) rv.onclick = () => { m.close(); revisionForm(t); };
  const ed = m.q('#dEdit'); if (ed) ed.onclick = () => { m.close(); taskForm(t); };
  const del = m.q('#dDelete');
  if (del) del.onclick = async () => {
    if (!(await confirmBox('Delete task', 'Delete "' + t.Title + '"? It will be removed from lists and scores.', 'Delete'))) return;
    busy(del, async () => {
      try { await call('deleteTask', { id: t.TaskID, reqId: newReqId() }); toast('Task deleted'); m.close(); refresh(); }
      catch (e) { toast(e.message, false); }
    });
  };
  const cForm = m.q('#cForm');
  attachMention(cForm.elements.text);
  const cReq = { id: newReqId() };
  cForm.onsubmit = e => {
    e.preventDefault();
    const ta = cForm.elements.text, text = ta.value.trim();
    if (!text) { ta.classList.add('invalid'); return; }
    busy($('button', cForm), async () => {
      try {
        const res = await call('addComment', { id: t.TaskID, text, reqId: cReq.id });
        cReq.id = newReqId();
        const nc = m.q('#noCmt'); if (nc) nc.remove();
        cBox.insertAdjacentHTML('beforeend', commentHtml(res.comment));
        cBox.scrollTop = cBox.scrollHeight;
        ta.value = ''; ta.classList.remove('invalid');
        if (res.tagged && res.tagged.length) toast('Comment posted · notified ' + res.tagged.map(userName).join(', '));
      } catch (ex) { toast(ex.message + ' Your comment is kept.', false); }
    });
  };
}

function commentHtml(c) {
  return `<div class="cmt"><div class="avatar">${esc(initials(userName(c.UserID)))}</div>
    <div class="cmt-body"><div class="cmt-head"><b>${esc(userName(c.UserID))}</b> · ${esc(niceDateTime(c.CreatedAt))}</div>${renderMentions(c.Text)}</div></div>`;
}
