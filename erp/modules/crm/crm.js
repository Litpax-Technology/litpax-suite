/* ERP — CRM tracker · core.js ke globals (user, API, nav…) use karta hai · erp/app.html me isi order me load */

// ========== CRM ==========
let allCRM = [];
let crmBilledMap = {};

function loadCRM() {
  api({ action: 'getCRMBundle' }, r => {
    if (!r.success) { document.getElementById('crmTable').innerHTML = `<tr><td colspan="33"><div class="empty"><div class="empty-ico">🎯</div><div class="empty-txt">No CRM records</div></div></td></tr>`; return; }
    allCRM = r.crm || [];
    document.getElementById('crm-total').textContent = allCRM.length;
    document.getElementById('crm-prod').textContent = allCRM.filter(c => (c['Current Stage']||'').toLowerCase().includes('production')).length;
    document.getElementById('crm-dispatch').textContent = allCRM.filter(c => (c['Current Stage']||'').toLowerCase().includes('dispatch')).length;
    document.getElementById('crm-paid').textContent = allCRM.filter(c => c['Payment Received Actual']).length;
    crmBilledMap = r.billed || {};
    renderCRM(allCRM);
  });
}

function renderCRM(data) {
  if (!data.length) { document.getElementById('crmTable').innerHTML = '<tr><td colspan="32"><div class="empty"><div class="empty-ico">&#x1F3AF;</div><div class="empty-txt">No records</div></div></td></tr>'; return; }

  // Order wise group karo
  const crmGroups = {};
  const crmSeq = [];
  data.forEach(c => {
    const oid = c['Order ID'] || '';
    if (!crmGroups[oid]) { crmGroups[oid] = []; crmSeq.push(oid); }
    crmGroups[oid].push(c);
  });

  let crmRows = '';
  let crmSr = 1;
  crmSeq.forEach(orderID => {
    const items = crmGroups[orderID];
    const count = items.length;
    const first = items[0];

    items.forEach((c, idx) => {
      const isFirst = idx === 0;
      const bt = (isFirst && crmSr > 1) ? 'border-top:2px solid var(--border2);' : '';

      const orderCells = isFirst ? `
        <td class="td-id" rowspan="${count}" style="vertical-align:middle;${bt}">${orderID}</td>
        <td rowspan="${count}" style="vertical-align:middle;${bt}">${fmtDisplayDate(first['Order Date']||'')}</td>
        <td class="td-bold" rowspan="${count}" style="vertical-align:middle;${bt}">${first['Customer Name']||''}</td>
        <td rowspan="${count}" style="vertical-align:middle;${bt}">${first['Customer No']||''}</td>
        <td rowspan="${count}" style="vertical-align:middle;${bt}">${first['Sales Person']||''}</td>
        <td rowspan="${count}" style="vertical-align:middle;${bt}">${first['Payment Mode']||''}</td>
        <td rowspan="${count}" style="vertical-align:middle;${bt}">${fmtDisplayDate(first['Plan Payment Date']||'')}</td>
        <td rowspan="${count}" style="vertical-align:middle;${bt}">${first['Payment Status']||''}</td>
        <td rowspan="${count}" style="vertical-align:middle;${bt}">${fmtDisplayDate(first['Plan Dispatch Date']||'')}</td>
        <td rowspan="${count}" style="vertical-align:middle;${bt}">
          <button class="btn btn-sm btn-success" onclick='openPaymentModal("${orderID}","${first['Customer Name']||''}")' title="Payments">💰</button>
        </td>
      ` : '';

      crmRows += `<tr>
        <td style="${bt}">${crmSr++}</td>
        <td class="td-id" style="${bt}">${c['Item ID']||''}</td>
        ${orderCells}
        <td style="${bt}">${c['Product Type']||''}</td>
        <td style="${bt}">${c['Product Model']||''}${modelSub(c['Product Model'])}</td>
        <td style="${bt}">${c['Qty']||''}</td>
        <td style="${bt}">${crmBilledMap[c['Item ID']] ? `<span style="color:var(--purple);font-weight:600;">🧾 ${crmBilledMap[c['Item ID']]}</span>` : '—'}</td>
        <td style="${bt}">${fmtDisplayDate(c['Production Start Plan']||'')}</td>
        <td style="${bt}">${fmtDisplayDate(c['Production Start Actual']||'')}</td>
        <td style="${bt}">${fmtDisplayDate(c['Production Complete Plan']||'')}</td>
        <td style="${bt}">${fmtDisplayDate(c['Production Complete Actual']||'')}</td>
        <td style="${bt}">${c['Production Delay']?'<span class="badge b-delay">'+c['Production Delay']+'</span>':''}</td>
        <td style="${bt}">${c['Payment Received Plan']||''}</td>
        <td style="${bt}">${c['Payment Received Actual']||''}</td>
        <td style="${bt}">${c['Payment Delay']?'<span class="badge b-delay">'+c['Payment Delay']+'</span>':''}</td>
        <td style="${bt}">${c['Ready to Dispatch Plan']||''}</td>
        <td style="${bt}">${c['Ready to Dispatch Actual']||''}</td>
        <td style="${bt}">${c['Dispatch Delay']?'<span class="badge b-delay">'+c['Dispatch Delay']+'</span>':''}</td>
        <td style="${bt}">${fmtDisplayDate(c['Billing Docs Actual']||'')}</td>
        <td style="${bt}">${c['Remarks']||''}</td>
        <td style="${bt}"><button class="btn btn-sm btn-warning" onclick='openCRMUpdate(${JSON.stringify(c)})'>Update</button></td>
      </tr>`;
    });
  });
  document.getElementById('crmTable').innerHTML = crmRows;
}

function searchCRM() {
  const q = document.getElementById('crmSearch').value.toLowerCase();
  renderCRM(q ? allCRM.filter(c => (c['Order ID']||'').toLowerCase().includes(q) || (c['Customer Name']||'').toLowerCase().includes(q)) : allCRM);
}

function openCRMUpdate(c) {
  document.getElementById('cu-orderid').value = c['Order ID']||'';
  document.getElementById('cu-stage').value = c['Current Stage']||'';
  document.getElementById('cu-nextstage').value = c['Next Stage']||'';
  document.getElementById('cu-followup').value = c['Follow-up With']||'';
  document.getElementById('cu-ps-plan').value = toInputDate(c['Production Start Plan']||'');
  document.getElementById('cu-ps-actual').value = toInputDate(c['Production Start Actual']||'');
  document.getElementById('cu-pc-plan').value = toInputDate(c['Production Complete Plan']||'');
  document.getElementById('cu-pc-actual').value = toInputDate(c['Production Complete Actual']||'');
  document.getElementById('cu-prod-delay').value = c['Production Delay']||'';
  document.getElementById('cu-pay-plan').value = toInputDate(c['Payment Received Plan']||'');
  document.getElementById('cu-pay-actual').value = toInputDate(c['Payment Received Actual']||'');
  document.getElementById('cu-pay-delay').value = c['Payment Delay']||'';
  document.getElementById('cu-disp-plan').value = toInputDate(c['Ready to Dispatch Plan']||'');
  document.getElementById('cu-disp-actual').value = toInputDate(c['Ready to Dispatch Actual']||'');
  document.getElementById('cu-disp-delay').value = c['Dispatch Delay']||'';
  document.getElementById('cu-remarks').value = c['Remarks']||'';
  openModal('crmUpdateModal');
}

function submitCRMUpdate() {
  var dateFields = ['cu-ps-plan','cu-ps-actual','cu-pc-plan','cu-pc-actual',
                    'cu-pay-plan','cu-pay-actual','cu-disp-plan','cu-disp-actual'];
  var fieldMap = {
    'Current Stage':'cu-stage','Next Stage':'cu-nextstage','Follow-up With':'cu-followup',
    'Production Start Plan':'cu-ps-plan','Production Start Actual':'cu-ps-actual',
    'Production Complete Plan':'cu-pc-plan','Production Complete Actual':'cu-pc-actual',
    'Production Delay':'cu-prod-delay','Payment Received Plan':'cu-pay-plan',
    'Payment Received Actual':'cu-pay-actual','Payment Delay':'cu-pay-delay',
    'Ready to Dispatch Plan':'cu-disp-plan','Ready to Dispatch Actual':'cu-disp-actual',
    'Dispatch Delay':'cu-disp-delay','Remarks':'cu-remarks'
  };
  var params = { action: 'updateCRM', 'Order ID': document.getElementById('cu-orderid').value };
  Object.entries(fieldMap).forEach(([key, id]) => {
    var el = document.getElementById(id);
    if (!el) return;
    var val = el.value;
    if (!val) return;
    if (dateFields.includes(id)) val = fmtDisplayDate(val);
    params[key] = val;
  });
  api(params, r => {
    if (r.success) { toast('CRM updated!'); closeModal('crmUpdateModal'); loadCRM(); }
    else toast(r.message, 'e');
  });
}
