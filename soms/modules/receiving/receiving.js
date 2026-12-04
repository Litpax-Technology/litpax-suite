/* SOMS — Receiving view · core.js ke globals use karta hai · index.html me isi order me load */

/* =========================================================
 *  RECEIVING VIEW
 * ========================================================= */
function renderReceiving(){
  const full=[...State.receiving].sort((a,b)=>String(b.GRN_No).localeCompare(String(a.GRN_No)));
  const list=full.slice(0,PAGE_SIZE);
  $('#viewRoot').innerHTML=`
    <div class="panel"><div class="panel-head"><h3>Receiving History (GRN)</h3></div>
    <div class="panel-body flush">${full.length?`<div class="table-wrap"><table>
      <thead><tr><th>GRN</th><th>PO No</th><th>Material</th><th>Received</th><th>Accepted</th><th>Rejected</th><th>Date</th><th>By</th></tr></thead>
      <tbody>${list.map(r=>`<tr>
        <td class="row-strong">${esc(r.GRN_No)}</td><td>${esc(r.PO_No)}</td><td>${esc(r.Material)}</td>
        <td class="mono">${esc(r.ReceivedQty)}</td>
        <td><span class="badge b-green">${esc(r.AcceptedQty)}</span></td>
        <td>${Number(r.RejectedQty)>0?`<span class="badge b-red">${esc(r.RejectedQty)}</span>`:'0'}</td>
        <td>${esc(r.ReceivedDate)}</td><td>${esc(r.ReceivedBy||'')}</td></tr>`).join('')}${capNote(full.length,8)}</tbody>
    </table></div>`:emptyState('No receiving records yet','')}</div></div>`;
}
