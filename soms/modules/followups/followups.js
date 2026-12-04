/* SOMS — Follow-ups view · core.js ke globals use karta hai · index.html me isi order me load */

/* =========================================================
 *  FOLLOW-UPS VIEW
 * ========================================================= */
function renderFollowups(){
  const full=[...State.followups].sort((a,b)=>String(b.Date||'').localeCompare(String(a.Date||'')));
  const list=full.slice(0,PAGE_SIZE);
  const due=full.filter(f=>f.NextFollowUpDate && String(f.NextFollowUpDate)<=todayStr());
  $('#viewRoot').innerHTML=`
    ${due.length?`<div class="panel"><div class="panel-head"><h3>⏰ Due Now</h3></div>
      <div class="panel-body flush"><div class="table-wrap"><table>
      <thead><tr><th>PO No</th><th>Next Date</th><th>Last Outcome</th><th></th></tr></thead>
      <tbody>${due.map(f=>`<tr><td class="row-strong">${esc(f.PO_No)}</td>
        <td><span class="badge b-amber">${esc(f.NextFollowUpDate)}</span></td><td>${esc(f.Outcome||'')}</td>
        <td><button class="btn btn-light btn-sm" onclick="openFollowUp('${esc(f.PO_No)}')">Follow-up</button></td></tr>`).join('')}</tbody>
      </table></div></div></div>`:''}
    <div class="panel"><div class="panel-head"><h3>All Follow-ups</h3></div>
    <div class="panel-body flush">${full.length?`<div class="table-wrap"><table>
      <thead><tr><th>Date</th><th>PO No</th><th>Type</th><th>Spoken With</th><th>Outcome</th><th>Next</th></tr></thead>
      <tbody>${list.map(f=>`<tr><td>${esc(f.Date)}</td><td class="row-strong">${esc(f.PO_No)}</td>
        <td><span class="badge b-blue">${esc(f.Type)}</span></td><td>${esc(f.SpokenWith||'')}</td>
        <td>${esc(f.Outcome||'')}</td><td>${esc(f.NextFollowUpDate||'—')}</td></tr>`).join('')}${capNote(full.length,6)}</tbody>
    </table></div>`:emptyState('No follow-ups yet','')}</div></div>`;
}
