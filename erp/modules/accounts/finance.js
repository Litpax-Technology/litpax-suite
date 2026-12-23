/* ERP — Finance (order-wise payment / balance) · core.js ke globals (user, API, nav…) use karta hai · erp/app.html me isi order me load */

// ========== ACCOUNTS ==========
let allAccounts = [];
let accFilter = 'all', accProdMap = {}, accOrderValMap = {};
let accOrderFull = {};   // orderID -> poora order row (Transport Charges + PDF print ke liye)

function accStatus(a) {
  const pd = accProdMap[a['Item ID']] || {};
  return (typeof pd === 'object' ? (pd.status || 'Pending') : (pd || 'Pending'));
}

function filterAccounts(f, el) {
  accFilter = f;
  document.querySelectorAll('#accPipeline .pipe-node').forEach(n => n.classList.remove('active'));
  if (el) el.classList.add('active');
  renderAccounts(allAccounts, accProdMap, accOrderValMap);
}

// orderPayMap: { orderID: { total, balance, orderVal } }
let orderPayMap = {};

// accItemMap: { itemID: OrderItems row } — Price Type + Rate ke liye
let accItemMap = {};

function loadAccounts() {
  document.getElementById('accountsTable').innerHTML = '<tr><td colspan="16"><div class="loading"><div class="spin"></div> Loading...</div></td></tr>';
  api({ action: 'getAccountsBundle' }, r => {
    if (!r.success || !r.accounts || !r.accounts.length) {
      document.getElementById('accountsTable').innerHTML = '<tr><td colspan="16"><div class="empty"><div class="empty-ico">💰</div><div class="empty-txt">No accounts data</div></div></td></tr>';
      return;
    }
    allAccounts       = r.accounts || [];
    const prodMap     = r.prodMap || {};
    const orderValMap = r.orderValMap || {};
    const payTotals   = r.payTotals || {};
    accItemMap        = r.itemMap || {};

    const uniqueOrderIDs = [...new Set(allAccounts.map(a => a['Order ID']))];
    const totalQty    = allAccounts.reduce((s,a) => s + (parseFloat(a['Qty'])||0), 0);
    const withCharger = allAccounts.filter(a => a['Charger Qty']).length;
    document.getElementById('acc-total').textContent   = allAccounts.length;
    document.getElementById('acc-orders').textContent  = uniqueOrderIDs.length;
    document.getElementById('acc-qty').textContent     = totalQty;
    document.getElementById('acc-charger').textContent = withCharger;

    // Production produced/pending merge
    allAccounts.forEach(a => {
      const pd = prodMap[a['Item ID']];
      if (pd) { a['Produced Qty'] = pd.producedQty; a['Pending Qty'] = pd.pendingQty; }
    });

    // orderPayMap banao
    orderPayMap = {};
    uniqueOrderIDs.forEach(orderID => {
      const received = payTotals[orderID] || 0;
      const ov = orderValMap[orderID] || 0;
      orderPayMap[orderID] = { totalReceived: received, orderVal: ov, balance: ov - received };
    });

        accProdMap = prodMap;
    accOrderValMap = orderValMap;

    // Poore order rows laao — Transport Charges dikhane aur PDF print ke liye
    api({ action: 'getOrders' }, ordRes => {
      accOrderFull = {};
      (ordRes.data || []).forEach(o => { accOrderFull[o['Order ID']] = o; });
      renderAccounts(allAccounts, prodMap, orderValMap);
    });
  });
}

function renderAccounts(data, prodMap, orderValMap) {
  prodMap = prodMap || {};
  orderValMap = orderValMap || {};

  // Pipeline counts (Production status wise) — hamesha full set pe
  setText('apc-all', allAccounts.length);
  setText('apc-pending', allAccounts.filter(a => accStatus(a) === 'Pending').length);
  setText('apc-inprog',  allAccounts.filter(a => accStatus(a) === 'In Progress').length);
  setText('apc-completed', allAccounts.filter(a => accStatus(a) === 'Completed').length);

  // Production-status filter
  if (accFilter === 'pending')         data = data.filter(a => accStatus(a) === 'Pending');
  else if (accFilter === 'inprogress') data = data.filter(a => accStatus(a) === 'In Progress');
  else if (accFilter === 'completed')  data = data.filter(a => accStatus(a) === 'Completed');

  if (!data.length) {
    document.getElementById('accountsTable').innerHTML = '<tr><td colspan="22"><div class="empty"><div class="empty-ico">💰</div><div class="empty-txt">No records match this filter</div></div></td></tr>';
    return;
  }

  // Orders group karo
  const orderGroups = {};
  const orderSeq = [];
  data.forEach(a => {
    const oid = a['Order ID'] || '';
    if (!orderGroups[oid]) { orderGroups[oid] = []; orderSeq.push(oid); }
    orderGroups[oid].push(a);
  });

  let rows = '';
  let sr = 1;
  orderSeq.forEach(orderID => {
    const items   = orderGroups[orderID];
    const count   = items.length;
    const payData = orderPayMap[orderID] || {};
    const orderVal  = payData.orderVal || orderValMap[orderID] || 0;
    const received  = payData.totalReceived || 0;
    const balance   = orderVal - received;
    const balColor  = balance <= 0 ? 'var(--success)' : balance < orderVal ? 'var(--warning)' : 'var(--error)';
    const firstItem = items[0];

    items.forEach((a, idx) => {
      const prodData   = prodMap[a['Item ID']] || {};
      const prodStatus = typeof prodData === 'object' ? (prodData.status || 'Pending') : (prodData || 'Pending');
      const prodBadge  = prodStatus === 'Completed'
        ? '<span class="badge b-ready">✅ Done</span>'
        : prodStatus === 'In Progress'
        ? '<span class="badge b-processing">⚙️ In Progress</span>'
        : prodStatus === 'Delayed'
        ? '<span class="badge b-delay">⚠️ Delayed</span>'
        : '<span class="badge b-pending">⏳ Pending</span>';

      const isFirst = idx === 0;
      const borderTop = isFirst && sr > 1 ? 'border-top:2px solid var(--border2);' : '';

      // Order-level cells sirf pehli row mein (rowspan)
      // Charger info — order level se lo (pehle item se)
      const chargerModel = firstItem['Charger Model'] || '';
      const chargerQty   = firstItem['Charger Qty'] || '';

      const transCharge = parseFloat((accOrderFull[orderID] || {})['Transportation Charges']) || 0;
      const orderCells = isFirst ? `
        <td class="td-id" rowspan="${count}" style="vertical-align:middle;${borderTop}">${orderID}</td>
        <td rowspan="${count}" style="vertical-align:middle;${borderTop}">${fmtDisplayDate(a['Order Date']||'')}</td>
        <td class="td-bold" rowspan="${count}" style="vertical-align:middle;${borderTop}">${a['Customer Name']||''}</td>
        <td rowspan="${count}" style="vertical-align:middle;${borderTop}">${a['Sales Person']||''}</td>
        <td rowspan="${count}" style="vertical-align:middle;${borderTop}">${a['Assigned CRM']||''}</td>
        <td rowspan="${count}" style="font-weight:600;color:var(--accent);vertical-align:middle;${borderTop}">₹${fmt(orderVal)}</td>
        <td rowspan="${count}" style="font-weight:600;color:var(--success);vertical-align:middle;${borderTop}">₹${fmt(received)}</td>
        <td rowspan="${count}" style="font-weight:700;color:${balColor};vertical-align:middle;${borderTop}">₹${fmt(balance)}</td>
        <td rowspan="${count}" style="vertical-align:middle;${borderTop}">${transCharge ? '₹'+fmt(transCharge) : '—'}</td>
        <td rowspan="${count}" style="vertical-align:middle;${borderTop}">${chargerModel || '—'}</td>
        <td rowspan="${count}" style="vertical-align:middle;${borderTop}">${chargerQty || '—'}</td>
        <td rowspan="${count}" style="vertical-align:middle;${borderTop}">
          <button class="btn btn-sm btn-info" onclick='openAccSlipsDrawer("${orderID}","${a['Customer Name']||''}")'>📎 Slips</button>
          <button class="btn btn-sm" style="margin-top:4px;" onclick="printAccountsOrder('${orderID}')">🖨️ Print</button>
        </td>
      ` : '';

      const aProd      = parseFloat(a['Produced Qty']) || 0;
      const aTotal     = parseFloat(a['Qty']) || 0;
      const aPending   = parseFloat(a['Pending Qty']) || (aTotal - aProd);
      const aBilledQty = parseFloat(a['Billed Qty']) || 0;
      const aQtyDisp = aProd > 0
        ? `<span style="color:var(--success);font-weight:600;">${aProd}</span>/<span style="font-weight:600;">${aTotal}</span>`
        : `${aTotal}`;
      const aPendDisp = aPending > 0
        ? `<span style="color:var(--warning);font-weight:600;">${aPending}</span>`
        : `<span style="color:var(--success);font-weight:600;">0 ✅</span>`;

      const itm      = accItemMap[a['Item ID']] || {};
      const pType    = itm['Price Type'] || '—';
      const rateUnit = parseFloat(itm['Price Unit (Excluding GST)']) || 0;
      const perWatt  = parseFloat(itm['Per Watt Price']) || 0;
      const pTypeCls = pType === 'Per Watt' ? 'b-pdc' : pType === 'Absolute' ? 'b-advance' : pType === 'Last Price' ? 'b-credit' : 'b-pending';

      let rateCell;
      if (pType === 'Per Watt') {
        rateCell = perWatt
          ? `<span style="font-weight:600;color:var(--purple);">₹${fmt(perWatt)}/W</span>` +
            (rateUnit ? `<div style="font-size:10px;color:var(--text3);">= ₹${fmt(rateUnit)}/unit</div>` : '')
          : '<span style="color:var(--text3);">—</span>';
      } else {
        rateCell = rateUnit
          ? `<span style="font-weight:600;color:var(--text);">₹${fmt(rateUnit)}/unit</span>`
          : '<span style="color:var(--text3);">—</span>';
      }

      rows += `<tr style="${borderTop}">
        <td style="${borderTop}">${sr++}</td>
        <td class="td-id" style="${borderTop}">${a['Item ID']||''}</td>
        ${orderCells}
        <td style="${borderTop}">${a['Product Model']||''}${modelSub(a['Product Model'])}</td>
        <td style="${borderTop}">${a['Battery Type']||''}</td>
        <td style="${borderTop}">${pType !== '—' ? `<span class="badge ${pTypeCls}">${pType}</span>` : '—'}</td>
        <td style="${borderTop}">${rateCell}</td>
        <td style="${borderTop}">${aQtyDisp}</td>
        <td style="${borderTop}">${aPendDisp}</td>
        <td style="${borderTop};font-weight:600;color:var(--purple);">${aBilledQty > 0 ? aBilledQty : '—'}</td>
        <td style="${borderTop}">${prodBadge}</td>
        <td style="${borderTop}"><button class="btn btn-sm btn-primary" onclick='openBillingModal(${JSON.stringify(a)})'>🧾 Bill</button></td>
      </tr>`;
    });
  });

  document.getElementById('accountsTable').innerHTML = rows;
}
