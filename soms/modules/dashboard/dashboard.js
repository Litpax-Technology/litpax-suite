/* SOMS — Dashboard · core.js ke globals use karta hai · index.html me isi order me load */

/* =========================================================
 *  DASHBOARD
 * ========================================================= */
function renderDashboard(){
  const active = State.orders.filter(o=>o.Status==='Ordered'||o.Status==='Partially Received');
  const overdue = State.orders.filter(isOverdue);
  const followDue = State.followups.filter(f=>f.NextFollowUpDate && String(f.NextFollowUpDate) <= todayStr());
  const monthSpend = State.orders
    .filter(o=>String(o.Date||'').slice(0,7)===todayStr().slice(0,7) && o.Status!=='Cancelled')
    .reduce((a,o)=>a+(Number(o.TotalAmount)||0),0);

  const recent = [...State.orders].sort((a,b)=>String(b.Date||'').localeCompare(String(a.Date||''))).slice(0,6);

  $('#viewRoot').innerHTML = `
    <div class="stat-grid">
      ${statCard('Active Orders', active.length, 'Ordered + partially received', '', 0)}
      ${statCard('Overdue', overdue.length, 'Past expected date', overdue.length?'danger':'good', 1)}
      ${statCard('Follow-ups Due', followDue.length, 'Due today or earlier', followDue.length?'warn':'good', 2)}
      ${statCard('This Month Spend', money(monthSpend), 'Ordered value', 'good', 3)}
    </div>

    ${overdue.length ? `
    <div class="panel">
      <div class="panel-head"><h3>⚠ Overdue Orders</h3></div>
      <div class="panel-body flush"><div class="table-wrap"><table>
        <thead><tr><th>PO No</th><th>Vendor</th><th>Expected</th><th>Progress</th><th>Status</th></tr></thead>
        <tbody>${overdue.map(o=>{const p=orderProgress(o);return `<tr>
          <td class="row-strong">${esc(o.PO_No)}</td><td>${esc(vendorName(o.VendorID))}</td>
          <td><span class="badge b-red pulse">${esc(o.RevisedExpectedDate||o.OriginalExpectedDate)}</span></td>
          <td>${progBar(p)}</td><td>${statusBadge(o.Status)}</td></tr>`;}).join('')}</tbody>
      </table></div></div>
    </div>`:''}

    <div class="panel">
      <div class="panel-head"><h3>Recent Orders</h3>
        <button class="link-btn" onclick="switchView('orders')">View all →</button></div>
      <div class="panel-body flush">
        ${recent.length? `<div class="table-wrap"><table>
          <thead><tr><th>PO No</th><th>Date</th><th>Vendor</th><th>Amount</th><th>Progress</th><th>Status</th></tr></thead>
          <tbody>${recent.map(o=>{const p=orderProgress(o);return `<tr>
            <td class="row-strong">${esc(o.PO_No)}</td><td>${esc(o.Date)}</td><td>${esc(vendorName(o.VendorID))}</td>
            <td class="mono">${money(o.TotalAmount)}</td><td>${progBar(p)}</td><td>${statusBadge(o.Status)}</td></tr>`;}).join('')}</tbody>
        </table></div>` : emptyState('No orders yet','Create your first purchase order')}
      </div>
    </div>`;
  animateCounts();
}
function statCard(label,value,hint,cls,i){
  return `<div class="stat-card ${cls}" style="animation-delay:${i*70}ms">
    <div class="stat-label">${label}</div>
    <div class="stat-value" data-count="${typeof value==='number'?value:''}">${typeof value==='number'?'0':value}</div>
    <div class="stat-hint">${hint}</div></div>`;
}
function animateCounts(){
  $$('.stat-value[data-count]').forEach(el=>{
    const target=Number(el.dataset.count); if(!target){el.textContent=el.dataset.count||el.textContent;return;}
    let cur=0; const step=Math.max(1,Math.round(target/24));
    const t=setInterval(()=>{cur+=step; if(cur>=target){cur=target;clearInterval(t);} el.textContent=cur;},22);
  });
}
function progBar(p){
  return `<div style="display:flex;align-items:center;gap:8px">
    <div class="prog ${p.pct>=100?'full':''}"><span style="width:${p.pct}%"></span></div>
    <span style="font-size:12px;color:var(--muted)">${p.received}/${p.ordered}</span></div>`;
}
function emptyState(t,s){return `<div class="empty"><span class="emoji">◇</span><div class="row-strong">${t}</div><div>${s||''}</div></div>`;}
