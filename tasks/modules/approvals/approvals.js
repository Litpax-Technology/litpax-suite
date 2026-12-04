'use strict';
/* TASKS — Approvals (due date revisions) · core.js ke globals use karta hai · index.html me isi order me load */

/* =================================================================
   VIEW: Approvals (due date revisions)
   ================================================================= */
async function viewApprovals() {
  setTop(isMgr() ? 'Date Change Approvals' : 'My Date Change Requests');
  const tab = S.apprTab;
  const r = await fetchSWR('approvals', 'listRevisions', { status: tab }, viewApprovals, { skel: 4 });
  if (!r || S.view !== 'approvals') return;
  const rows = r.rows;
  if (tab === 'Pending' && isMgr()) setPending(rows.filter(x => x.canReview).length);
  $('#page').innerHTML = `
    <div class="tabs"><button class="tab ${tab === 'Pending' ? 'active' : ''}" data-tab="Pending">Pending</button>
      <button class="tab ${tab === 'History' ? 'active' : ''}" data-tab="History">History</button></div>
    <div class="card">${rows.length ? rows.map(rv => `
      <div class="rev">
        <div class="rev-main">
          <div style="font-weight:600;cursor:pointer" data-open="${esc(rv.TaskID)}">${esc(rv.TaskTitle)}</div>
          <div class="rev-dates"><span class="old">${esc(niceDate(rv.OldDate))}</span> → <span>${esc(niceDate(rv.NewDate))}</span>
            <span class="faint small">(+${daysBetween(rv.OldDate, rv.NewDate)}d)</span></div>
          <div class="small muted">${esc(userName(rv.RequestedBy))} · ${esc(niceDateTime(rv.CreatedAt))}</div>
          <div class="small" style="margin-top:4px">“${esc(rv.Reason)}”</div>
          ${rv.Status !== 'Pending' ? `<div class="small faint" style="margin-top:4px">${esc(rv.Status)} by ${esc(userName(rv.ReviewedBy))} · ${esc(niceDateTime(rv.ReviewedAt))}</div>` : ''}
        </div>
        ${rv.canReview ? `<div class="row"><button class="btn btn-danger btn-sm" data-rev="${esc(rv.RevisionID)}" data-d="Rejected">Reject</button>
            <button class="btn btn-ok btn-sm" data-rev="${esc(rv.RevisionID)}" data-d="Approved">Approve</button></div>`
          : `<span class="badge ${rv.Status === 'Approved' ? 'st-done' : rv.Status === 'Rejected' ? 'st-bad' : 'st-pending'}">${esc(rv.Status === 'Pending' ? 'Awaiting approval' : rv.Status)}</span>`}
      </div>`).join('') : `<div class="empty"><div class="empty-ico">✓</div>${tab === 'Pending' ? 'No pending requests.' : 'No history yet.'}</div>`}
    </div>
    <p class="legend">Only an approved request changes the due date. Every approved change is counted as a revision in the weekly score.</p>`;
  $$('[data-tab]').forEach(b => b.onclick = () => { S.apprTab = b.dataset.tab; viewApprovals(); });
  $$('[data-rev]').forEach(b => b.onclick = () => busy(b, async () => {
    try {
      await call('reviewRevision', { id: b.dataset.rev, decision: b.dataset.d, reqId: newReqId() });
      toast('Request ' + b.dataset.d.toLowerCase());
      refresh();
    } catch (e) { toast(e.message, false); }
  }));
}
