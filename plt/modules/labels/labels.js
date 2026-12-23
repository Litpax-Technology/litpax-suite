/* PLT — Battery labels + ERP plan · admin-core.js ke globals use karta hai · admin.html me isi order me load */

/* ------------------------------------------------------------------ */
/* Battery labels                                                      */
/* ------------------------------------------------------------------ */

function ensureQR(cb) {
  if (typeof qrcode !== 'undefined') { cb(true); return; }
  var a = document.createElement('script');
  a.src = 'https://cdnjs.cloudflare.com/ajax/libs/qrcode-generator/1.4.4/qrcode.min.js';
  a.onload = function () { cb(typeof qrcode !== 'undefined'); };
  a.onerror = function () {
    var b = document.createElement('script');
    b.src = 'https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js';
    b.onload = function () { cb(typeof qrcode !== 'undefined'); };
    b.onerror = function () { cb(false); };
    document.head.appendChild(b);
  };
  document.head.appendChild(a);
}

function setLabelHall(v) {
  state.labelHall = v;
  state.labelPick = '';          // hall badla to model reset
  renderContentOnly();
}

/* ---- ERP plan (Item ID) — chuna to model + qty usi se ---- */
function loadLabelPlans() {
  if (state.labelPlansLoaded) return;
  state.labelPlansLoaded = true;
  if (!state.sup || !state.sup.token) {
    state.labelPlansMsg = 'To load ERP plans, log in as supervisor in the "Manual Entry" tab first (automatic when opened from the Suite).';
    return;
  }
  state.labelPlansMsg = 'Loading ERP plans...';
  call('labelPlans', { token: state.sup.token }).then(function (r) {
    state.labelPlans = r.plans || [];
    state.labelPlansMsg = state.labelPlans.length ? '' : 'No pending plans in ERP (labels done for all).';
    if (state.tab === 'labels') renderContentOnly();
  }, function (err) {
    state.labelPlansMsg = 'Could not load plans: ' + err.message;
    if (state.tab === 'labels') renderContentOnly();
  });
}
function labelPlanObj() {
  return state.labelPlans.filter(function (x) { return x.key === state.labelPlan; })[0] || null;
}
function normModelJs(s) { return String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); }
function setLabelPlan(key) {
  state.labelPlan = key;
  var pl = labelPlanObj();
  if (pl) {
    var m = state.models.filter(function (x) { return normModelJs(x.name) === normModelJs(pl.model); })[0];
    if (!m) { alert('Plan model "' + pl.model + '" not found in the Master Sheet (Active, with BOM).'); state.labelPlan = ''; }
    else {
      state.labelPick = m.code;
      if (m.hall || m.category) state.labelHall = m.hall || m.category;
      state.labelCellOpt = 'Main'; state.labelBmsOpt = 'Main';
    }
  }
  renderContentOnly();
}

function setLabelModel(v) {
  state.labelPick = v;
  state.labelCellOpt = 'Main';
  state.labelBmsOpt = 'Main';
  renderContentOnly();
}

function setLabelOpt(kind, v) {
  if (kind === 'cell') state.labelCellOpt = v; else state.labelBmsOpt = v;
}

function generateSerials() {
  var qty = parseInt(document.getElementById('labelQty').value, 10);
  var model = state.labelPick;
  var hallEl = document.getElementById('labelHall');
  var hall = hallEl ? hallEl.value : '';
  var cellEl = document.getElementById('labelCellOpt');
  var bmsEl = document.getElementById('labelBmsOpt');
  var cellOpt = cellEl && !cellEl.disabled ? cellEl.value : '';
  var bmsOpt = bmsEl && !bmsEl.disabled ? bmsEl.value : '';
  if (!hall) { alert('Choose a hall first.'); return; }
  if (!model) { alert('Choose a model first.'); return; }
  if (!cellOpt) { alert('This model has no cell in the Master BOM. Add it in the Master first.'); return; }
  if (!bmsOpt) { alert('This model has no BMS in the Master BOM. Add it in the Master first.'); return; }
  if (!qty || qty < 1) { alert('Enter how many batteries you need labels for.'); return; }
  if (qty > 200) { alert('Maximum 200 at a time.'); return; }

  var btn = document.getElementById('genBtn');
  if (btn) { btn.disabled = true; btn.textContent = 'Generating...'; }

  var pl = labelPlanObj();
  if (pl && qty > pl.remaining) { alert('Only ' + pl.remaining + ' more battery labels can be made for this plan.'); if (btn) { btn.disabled = false; btn.textContent = 'Generate serials'; } return; }
  call('newSerials', { qty: qty, model: model, hall: hall, cellOpt: cellOpt, bmsOpt: bmsOpt,
    planKey: pl ? pl.key : '', token: pl ? state.sup.token : '' }).then(function (res) {
    state.labelPlan = ''; state.labelPlansLoaded = false;
    state.labels = res.serials || [];
    state.labelModel = res.model || '';
    state.labelCellOpt = 'Main';
    state.labelBmsOpt = 'Main';
    renderContentOnly();
  }, function (err) {
    alert('Could not generate serials: ' + err.message);
    if (btn) { btn.disabled = false; btn.textContent = 'Generate serials'; }
  });
}

function loadReprint() {
  var raw = document.getElementById('reprintBox').value || '';
  var list = raw.split(/[\n,\s]+/).map(function (v) { return v.trim(); }).filter(function (v) { return v; });
  if (!list.length) { alert('Paste at least one serial number.'); return; }
  if (list.length > 200) { alert('Maximum 200 at a time.'); return; }
  state.labels = list;
  renderContentOnly();
}

function clearLabels() { state.labels = []; renderContentOnly(); }

function renderLabels() {
  loadLabelPlans();
  var plan = labelPlanObj();
  var w = CONFIG.LABEL_WIDTH_MM || 50;
  var h = CONFIG.LABEL_HEIGHT_MM || 25;
  var selModel = null;
  state.models.forEach(function (m) { if (m.code === state.labelPick) selModel = m; });

  // Hall list Common Sheet (Config → Hall Category / Hall) se. Har model ka hall bhi wahin se.
  // GAS purana ho (masterHalls na aaye) to pehle wala tareeka.
  var hallList;
  if ((state.masterHalls || []).length) hallList = state.masterHalls.slice();
  else {
    var prodHall = {};
    (state.stationRows || []).forEach(function (r) { if (r.complete && r.hall) prodHall[r.hall] = 1; });
    hallList = state.halls.filter(function (hn) { return prodHall[hn]; });
    state.models.forEach(function (m) {
      if (m.category && hallList.indexOf(m.category) < 0) hallList.push(m.category);
    });
  }

  var hallField = '';
  if (hallList.length) {
    var hopts = '<option value="">-- choose hall --</option>' + hallList.map(function (hn) {
      return '<option value="' + esc(hn) + '"' + (state.labelHall === hn ? ' selected' : '') + '>' + esc(hn) + '</option>';
    }).join('');
    hallField = '<div class="field"><label>Hall</label><select id="labelHall" onchange="setLabelHall(this.value)"' + (plan ? ' disabled' : '') + '>' +
                hopts + '</select></div>';
  }

  var modelField;
  if (state.models.length) {
    var hk = String(state.labelHall || '').trim().toLowerCase();
    var shown = state.models.filter(function (m) {
      return !hk || String(m.hall || m.category || '').trim().toLowerCase() === hk;
    });
    var opts = '<option value="">-- pick a model --</option>' + shown.map(function (m) {
      return '<option value="' + esc(m.code) + '"' + (state.labelPick === m.code ? ' selected' : '') + '>' +
             esc(m.name) + ' (' + esc(m.code) + ')' + (m.chemistry ? ' · ' + esc(m.chemistry) : '') + '</option>';
    }).join('');
    modelField = hallField +
                 '<div class="field"><label>Model</label><select id="labelModel" onchange="setLabelModel(this.value)"' + (plan ? ' disabled' : '') + '>' +
                 opts + '</select></div>';
  } else {
    modelField = '<div class="field"><label>Model</label>' +
      '<div style="font-size:13px;color:var(--danger);padding:9px 0;">' +
      esc(state.modelsError || 'No active model with a SerialPrefix found in the Master Sheet.') +
      '</div></div>';
  }

  // Cell / BMS dropdown — Master BOM ke Main/Backup
  var optSelect = function (id, list, cur, kind, withQty) {
    if (!selModel) return '<select id="' + id + '" disabled><option>-- choose a model first --</option></select>';
    if (!list.length) {
      return '<select id="' + id + '" disabled><option>No ' + kind + ' in Master BOM</option></select>';
    }
    return '<select id="' + id + '" onchange="setLabelOpt(\'' + kind + '\', this.value)">' + list.map(function (o) {
      return '<option value="' + esc(o.opt) + '"' + (cur === o.opt ? ' selected' : '') + '>' +
             esc(o.item) + (withQty ? ' ×' + o.qty : '') + ' (' + esc(o.opt) + ')</option>';
    }).join('') + '</select>';
  };
  var cellField = '<div class="field"><label>Cells used</label>' +
    optSelect('labelCellOpt', selModel ? (selModel.cellOptions || []) : [], state.labelCellOpt, 'cell', true) + '</div>';
  var bmsField = '<div class="field"><label>BMS used</label>' +
    optSelect('labelBmsOpt', selModel ? (selModel.bmsOptions || []) : [], state.labelBmsOpt, 'BMS', false) + '</div>';

  // ERP plan (Item ID) — isse serial usi order item se juda paida hota hai
  var planOpts = '<option value="">-- no plan (for stock) --</option>' + state.labelPlans.map(function (x) {
    return '<option value="' + esc(x.key) + '"' + (state.labelPlan === x.key ? ' selected' : '') + '>' +
      esc(x.date + ' · ' + x.planId + ' · ' + x.itemId + ' · ' + x.customer + ' · ' + x.model + ' · ' + x.remaining + ' bache') + '</option>';
  }).join('');
  var planField = '<div class="field" style="flex:2 1 420px;"><label>ERP Plan / Item ID</label>' +
    '<select id="labelPlan" onchange="setLabelPlan(this.value)">' + planOpts + '</select>' +
    (state.labelPlansMsg ? '<div style="font-size:12px;color:var(--text-muted);margin-top:4px;">' + esc(state.labelPlansMsg) + '</div>' : '') +
    (plan ? '<div style="font-size:12px;color:var(--text-muted);margin-top:4px;">Order ' + esc(plan.orderId) + ' · Planned ' + plan.planned +
      ' · Labels made: ' + plan.labelled + '. Scans of these serials count toward this Item ID\'s production.</div>' : '') + '</div>';

  var head = '<div class="panel"><div class="panel-title">New battery labels</div>' +
    '<p style="color:var(--text-muted);font-size:13.5px;margin-top:-6px;">Model, Cells and BMS come from the <b>Master Sheet</b>. ' +
    'Normally keep <b>Main</b>; if Main is out of stock, choose <b>Backup</b>. Your choice is saved with each serial.</p>' +
    '<div class="row" style="max-width:960px;">' + planField + '</div>' +
    '<div class="row" style="max-width:960px;">' +
      modelField + cellField + bmsField +
      '<div class="field"><label>How many batteries</label>' +
      '<input id="labelQty" type="number" min="1" max="200" value="' + (plan ? Math.min(200, plan.remaining) : 10) + '" ' +
      'onkeydown="if(event.key===\'Enter\') generateSerials();"></div>' +
    '</div>' +
    '<div style="margin-top:10px;"><button class="btn" id="genBtn" onclick="generateSerials()"' +
      (selModel ? '' : ' disabled') + '>Generate serials</button></div>' +
    '</div>' +
    '<div class="panel"><div class="panel-title">Reprint existing labels</div>' +
    '<p style="color:var(--text-muted);font-size:13.5px;margin-top:-6px;">Label damaged or lost? Paste the serials ' +
    '(one per line). Nothing new is created.</p>' +
    '<textarea id="reprintBox" class="search-input" rows="3" placeholder="LP-2607-0001"></textarea>' +
    '<div style="margin-top:10px;"><button class="btn secondary" onclick="loadReprint()">Load these serials</button></div>' +
    '</div>';

  if (!state.labels.length) {
    return head + '<div class="panel"><div class="empty"><div class="big">No labels laid out yet</div>' +
           'Generate new serials, or paste existing ones to reprint.</div></div>';
  }

  return head +
    '<div class="panel"><div class="panel-title">' + state.labels.length + ' label(s) ready &middot; ' + w + ' x ' + h + ' mm</div>' +
    '<div style="display:flex;gap:8px;flex-wrap:wrap;">' +
      '<button class="btn" onclick="window.print()">Print labels</button>' +
      '<button class="btn secondary" onclick="copySerials()">Copy serials</button>' +
      '<button class="btn secondary" onclick="clearLabels()">Clear</button>' +
    '</div>' +
    '<p style="font-size:12px;color:var(--text-muted);margin:12px 0 0;">Set the printer to the same label size and ' +
    'turn off any scaling, or the QR will not scan. Change the size in config.js.</p>' +
    '</div>' +
    '<div id="labelArea" class="print-target"><div class="label-sheet" id="labelSheet"></div></div>';
}

function copySerials() {
  var txt = state.labels.join('\n');
  if (navigator.clipboard) navigator.clipboard.writeText(txt);
  else window.prompt('Copy these serials:', txt);
}

function drawLabels() {
  var host = document.getElementById('labelSheet');
  if (!host || !state.labels.length) return;
  var w = CONFIG.LABEL_WIDTH_MM || 50;
  var h = CONFIG.LABEL_HEIGHT_MM || 25;

  host.innerHTML = state.labels.map(function (sn, i) {
    return '<div class="battery-label" style="width:' + w + 'mm;height:' + h + 'mm;">' +
             '<div class="ql" id="ql' + i + '"></div>' +
             '<div class="qt"><div class="qt-brand">' + esc(state.labelModel || 'LITPAX') + '</div>' +
             '<div class="qt-serial">' + esc(sn) + '</div></div>' +
           '</div>';
  }).join('');

  ensureQR(function (ok) {
    if (!ok) {
      host.insertAdjacentHTML('beforebegin',
        '<div class="panel" style="border-color:var(--danger-border);background:var(--danger-dim);">' +
        '<div class="panel-title" style="color:var(--danger);">QR library did not load</div>' +
        'This PC could not reach the QR generator. Check the connection and reload. Serials are still saved.</div>');
      return;
    }
    state.labels.forEach(function (sn, i) {
      var cell = document.getElementById('ql' + i);
      if (!cell) return;
      try {
        var q = qrcode(0, 'M');       // auto version, medium error correction
        q.addData(sn);
        q.make();
        cell.innerHTML = q.createSvgTag({ scalable: true, margin: 0 });
      } catch (e) { cell.textContent = sn; }
    });
  });
}
