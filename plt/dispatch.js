/* Dispatch (Common hall) - purane PLT jaisa. Sirf ?hall=Common scan page par.
   Order + Model chuno, barcode scan karo. Data Dispatch sheet (Today_Orders / Dispatch_Log) me jaata hai.
   Us sheet ya uske script me koi badlav nahi: Suite PLT ka Apps Script use openById se padhta / likhta hai.
   Suite app.js ke apne dispatch (state.dsp / dspScan) se alag rakhne ke liye sab naam 'cdsp' se.
   Scan pehle is PC ke localStorage me jaata hai, phir batch me; ack aane par hi hat-ta hai. */

var CDSP_KEY = 'plt_dsp_outbox_v1';
var cdsp = { orders: [], order: '', model: '', msg: null, recent: [], err: '', started: false };
var cdspQueue = [];          // [{id, code, order, model, ts, tried}]  - jinka ack nahi aaya
var cdspInflight = false, cdspTimer = null;
var cdspSeen = {};           // is session ke barcodes
var CDSP_MIN_LEN = 12;       // Busy sticker barcode isse chhota nahi hota (sabse chhota 13 akshar) — chhota aaya = adhura padha

function newScanId() { return 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
/** Sirf asli battery serial (BMS QR / cell code nahi). */
function isValidSerial(code) {
  var pat = CONFIG.SERIAL_PATTERN || '^LP-?[A-Z0-9]+-\\d{3,6}$';
  try { return new RegExp(pat, 'i').test(code); } catch (e) { return true; }
}

function isCommonHall() { return String((state && state.hall) || '').trim().toLowerCase() === 'common'; }

/** Common page par station prefix na ho to is hall ka ek hi station (Dispatched) maan lo. */
function commonStation() { return (state.stations && state.stations.length === 1) ? state.stations[0] : ''; }

function cdspKey(o, m) { return o + ' / ' + m; }
function cdspSave() { try { localStorage.setItem(CDSP_KEY, JSON.stringify(cdspQueue)); } catch (e) {} }
function cdspLoadQueue() {
  try { cdspQueue = JSON.parse(localStorage.getItem(CDSP_KEY) || '[]') || []; } catch (e) { cdspQueue = []; }
  cdspQueue.forEach(function (j) { cdspSeen[String(j.code).toUpperCase()] = 1; });
}

/* ---------------- Orders ---------------- */

function cdspInit() {
  if (cdsp.started) return;
  cdsp.started = true;
  cdspLoadQueue();
  cdspLoad();
  if (cdspQueue.length) cdspFlush();
  setInterval(function () { if (!cdspQueue.length && !cdspInflight) cdspLoad(); }, 60000);
  window.addEventListener('beforeunload', function (e) {
    if (cdspQueue.length) { e.preventDefault(); e.returnValue = ''; }
  });
}

function cdspLoad() {
  return call('cdspOrders', {}).then(function (res) {
    cdsp.orders = res.orders || [];
    cdsp.err = '';
    render();
  }, function (err) {
    cdsp.err = err.message;
    render();
  });
}

function cdspItem(order, model) {
  var out = null;
  cdsp.orders.forEach(function (o) {
    if (o.order === order) o.items.forEach(function (i) { if (i.model === model) out = i; });
  });
  return out;
}
function cdspCurrent() { return cdspItem(cdsp.order, cdsp.model); }
function cdspPendingItems(order) {
  var out = [];
  cdsp.orders.forEach(function (o) {
    if (o.order === order) o.items.forEach(function (i) { if (i.scanned < i.qty) out.push(i); });
  });
  return out;
}
function cdspPendingCount(k) {
  return cdspQueue.filter(function (j) { return cdspKey(j.order, j.model) === k; }).length;
}

function cdspSetOrder(v) { cdsp.order = v; cdsp.model = ''; cdsp.msg = null; render(); }
function cdspSetModel(v) { cdsp.model = v; cdsp.msg = null; render(); }

/* ---------------- Scan ---------------- */

function cdspMark(id, status, note) {
  cdsp.recent.forEach(function (r) { if (r.id === id) { r.status = status; r.note = note || ''; } });
}
function cdspAddRecent(id, code, model, status, note) {
  cdsp.recent.unshift({ id: id, code: code, model: model, status: status, note: note || '' });
  cdsp.recent = cdsp.recent.slice(0, 30);
}

function cdspReject(code, reason) {
  cdspAddRecent('r' + Date.now(), code, '', 'err', reason);
  cdsp.msg = { kind: 'error', text: code + ' - ' + reason };
  beep(false);
  render();
}

/** Common page par LP serial / badge nahi hai to ye Dispatch ka barcode hai. */
function cdspScanCode(code) {
  code = String(code || '').trim();
  // 1) Stations sheet ke kisi bhi code ka prefix hatao (111:, 304> ...)
  (state.stationRows || []).forEach(function (r) {
    if (!r.code) return;
    var re = new RegExp('^' + String(r.code).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '[^A-Za-z0-9]+', 'i');
    code = code.replace(re, '');
  });
  // 2) Fallback: 111 jaisa code sheet me na ho to bhi 2-4 digit + separator hata do
  code = code.replace(/^\d{2,4}[^A-Za-z0-9]+/, '').trim();
  code = code.replace(/^[^A-Za-z0-9]+/, '').trim();      // prefix ka bacha ":" jaisa nishaan hatao
  if (!code) return;
  if (code.length < CDSP_MIN_LEN) return cdspReject(code, 'Barcode adhura padha — dobara scan karo');
  var it = cdspCurrent();
  if (!it) return cdspReject(code, 'Pehle Order + Model select karo');
  if (cdspSeen[code.toUpperCase()]) return cdspReject(code, 'Duplicate - abhi scan ho chuka');
  var k = cdspKey(cdsp.order, cdsp.model);
  if (it.scanned + cdspPendingCount(k) >= it.qty) return cdspReject(code, 'Qty full (' + it.qty + ')');

  cdspSeen[code.toUpperCase()] = 1;
  cdspLastBusy = { code: code, order: cdsp.order, model: cdsp.model, ts: Date.now(), used: false };   // pakka link: agla LP isi battery ka
  var id = newScanId();
  cdspQueue.push({ id: id, code: code, order: cdsp.order, model: cdsp.model, ts: Date.now(), tried: false });
  cdspSave();
  cdspAddRecent(id, code, cdsp.model, 'wait', '');
  cdsp.msg = null;
  beep(true);
  render();
  if (!cdspTimer && !cdspInflight) cdspTimer = setTimeout(cdspFlush, CONFIG.BATCH_MS || 800);
}

function cdspFlush() {
  cdspTimer = null;
  if (cdspInflight || !cdspQueue.length) return;
  var batch = cdspQueue.slice(0, 20);
  var items = batch.map(function (j) {
    return { id: j.id, order: j.order, model: j.model, code: j.code, retry: !!j.tried, ts: j.ts };
  });
  batch.forEach(function (j) { j.tried = true; });     // ab ye bheja ja chuka - dobara jaaye to server idempotent rakhega
  cdspSave();
  cdspInflight = true;

  call('cdspBatch', { items: JSON.stringify(items) })
    .then(function (res) {
      cdspApply(batch, res);
      cdsp.err = '';
    })
    .catch(function (err) {
      cdsp.err = (err && err.message) || 'Network error';
    })
    .then(function () {
      cdspInflight = false;
      render();
      if (cdspQueue.length) cdspTimer = setTimeout(cdspFlush, cdsp.err ? (CONFIG.RETRY_MS || 5000) : 200);
    });
}

function cdspApply(batch, res) {
  var byId = {}, done = {}, anyErr = false, lastOk = '';
  (res.results || []).forEach(function (r) { byId[r.id] = r; });

  batch.forEach(function (j) {
    var r = byId[j.id];
    if (!r) return;                                   // ack nahi -> queue me rehta hai
    done[j.id] = true;
    if (r.ok) { cdspMark(j.id, 'ok', ''); lastOk = j.code; }
    else {
      anyErr = true;
      cdspMark(j.id, 'err', r.reason);
      if (!/^Duplicate/.test(r.reason || '')) delete cdspSeen[String(j.code).toUpperCase()];
      cdsp.msg = { kind: 'error', text: j.code + ' - ' + (r.reason || 'Save nahi hua') };
      beep(false);
    }
  });
  cdspQueue = cdspQueue.filter(function (j) { return !done[j.id]; });
  cdspSave();

  // Server ke asli counts
  var c = res.counts || {};
  cdsp.orders.forEach(function (o) {
    o.items.forEach(function (i) { var x = c[cdspKey(o.order, i.model)]; if (x) i.scanned = x.scanned; });
  });

  var it = cdspCurrent();
  if (it && it.scanned >= it.qty && !cdspPendingCount(cdspKey(cdsp.order, cdsp.model))) {
    cdspAdvance();
  } else if (lastOk && !anyErr && it) {
    cdsp.msg = { kind: 'ok', text: lastOk + '  ->  ' + it.scanned + ' / ' + it.qty };
  }
}

function cdspAdvance() {
  var finished = cdsp.model, order = cdsp.order;
  beep(true); setTimeout(function () { beep(true); }, 140);
  var rest = cdspPendingItems(order);
  if (rest.length) {
    cdsp.model = rest[0].model;
    cdsp.msg = { kind: 'ok', text: finished + ' complete - ab ' + cdsp.model + ' scan karo' };
  } else {
    cdsp.order = ''; cdsp.model = '';
    cdsp.msg = { kind: 'ok', text: 'Order ' + order + ' COMPLETE - agla order select karo' };
  }
}

/* ---------------- Render ---------------- */

function renderCdspPanel() {
  var orders = cdsp.orders.filter(function (o) { return o.items.some(function (i) { return i.scanned < i.qty; }); });
  if (cdsp.order && !orders.some(function (o) { return o.order === cdsp.order; })) { cdsp.order = ''; cdsp.model = ''; }
  var items = cdspPendingItems(cdsp.order);
  if (cdsp.model && !items.some(function (i) { return i.model === cdsp.model; })) cdsp.model = '';
  if (!cdsp.model && items.length === 1) cdsp.model = items[0].model;

  var optO = '<option value="">- Order select -</option>' + orders.map(function (o) {
    return '<option value="' + esc(o.order) + '"' + (o.order === cdsp.order ? ' selected' : '') + '>' + esc(o.order) + '</option>';
  }).join('');
  var optM = '<option value="">- Model select -</option>' + items.map(function (i) {
    return '<option value="' + esc(i.model) + '"' + (i.model === cdsp.model ? ' selected' : '') + '>' +
           esc(i.model) + ' (' + i.scanned + '/' + i.qty + ')</option>';
  }).join('');

  var it = cdspCurrent();
  var n = it ? it.scanned + cdspPendingCount(cdspKey(cdsp.order, cdsp.model)) : 0;
  var pct = it && it.qty ? Math.min(100, Math.round(n / it.qty * 100)) : 0;

  var msg = cdsp.msg ? '<div class="banner ' + cdsp.msg.kind + '">' + esc(cdsp.msg.text) + '</div>' : '';
  var stuck = (cdspQueue.length && cdsp.err)
    ? '<div class="banner error">' + cdspQueue.length + ' dispatch scan abhi save nahi hue - scans is PC pe SAFE hain, net check karo. [' + esc(cdsp.err) + ']</div>' : '';
  var loadErr = (!cdsp.orders.length && cdsp.err && !cdspQueue.length)
    ? '<div class="banner error">Dispatch orders nahi aaye: ' + esc(cdsp.err) + '</div>' : '';

  var rows = cdsp.recent.slice(0, 15).map(function (r) {
    var mark = r.status === 'ok' ? '<span class="sync saved">&#10003;</span>'
             : r.status === 'err' ? '<span class="sync error">' + esc(r.note || 'error') + '</span>'
             : '<span class="sync saving">queued</span>';
    return '<tr><td class="mono">' + esc(r.code) + '</td><td>' + esc(r.model) + '</td><td>' + mark + '</td></tr>';
  }).join('');

  return '<div class="panel cdsp-panel"><div class="panel-title">Dispatch &middot; Order scan</div>' +
    '<div class="row">' +
      '<div class="field"><label>Order ID</label><select onchange="cdspSetOrder(this.value)">' + optO + '</select></div>' +
      '<div class="field"><label>Model</label><select onchange="cdspSetModel(this.value)">' + optM + '</select></div>' +
    '</div>' +
    '<div class="cdsp-counter">' + (it ? n + ' / ' + it.qty : '- / -') + '</div>' +
    '<div class="cdsp-track"><div class="cdsp-bar" style="width:' + pct + '%"></div></div>' +
    '<div class="scan-hint">Wahi scan box: LP serial / badge PLT me jaata hai, baaki barcode Dispatch sheet me.</div>' +
    msg + stuck + loadErr +
    (rows ? '<div class="table-wrap" style="margin-top:10px;"><table><thead><tr><th>Barcode</th><th>Model</th><th></th></tr></thead><tbody>' + rows + '</tbody></table></div>' : '') +
    '<div style="margin-top:10px;"><button class="btn secondary" onclick="cdspLoad()">Refresh orders</button></div>' +
  '</div>';
}


/* =====================================================================
 * PAKKA LINK — Busy sticker ↔ LP serial ↔ Order (PLT GAS: cdspLink → "Dispatch_Link" tab)
 * Floor pe kuch naya nahi dikhta. Busy sticker scan ke baad aaya pehla LP scan = usi battery ka.
 * Net na ho to jodi is PC me (localStorage) rukti hai aur baad me chali jaati hai.
 * ===================================================================== */
var DLINK_KEY = 'plt_dlink_q_v1', dlinkQueue = [], dlinkInflight = false, dlinkTimer = null, cdspLastBusy = null;
try { dlinkQueue = JSON.parse(localStorage.getItem(DLINK_KEY) || '[]') || []; } catch (e) { dlinkQueue = []; }
function dlinkSave() { try { localStorage.setItem(DLINK_KEY, JSON.stringify(dlinkQueue)); } catch (e) {} }

/** app.js → commitScan (Common page, LP serial) */
function cdspLinkLP(serial, emp) {
  var b = cdspLastBusy, now = Date.now();
  var paired = !!(b && !b.used && now - b.ts < 5 * 60 * 1000);
  if (paired) b.used = true;
  dlinkQueue.push({
    k: newScanId(), lp: serial, busy: paired ? b.code : '',
    order: paired ? b.order : (cdsp.order || ''), model: paired ? b.model : (cdsp.model || ''),
    ts: now, empId: (emp && (emp.empId || emp.id)) || '', emp: (emp && emp.name) || ''
  });
  dlinkSave();
  dlinkKick();
}
function dlinkKick(delay) { if (!dlinkTimer && !dlinkInflight && dlinkQueue.length) dlinkTimer = setTimeout(dlinkFlush, delay || 1500); }
function dlinkFlush() {
  dlinkTimer = null;
  if (dlinkInflight || !dlinkQueue.length) return;
  var batch = dlinkQueue.slice(0, 20);
  dlinkInflight = true;
  call('cdspLink', { rows: JSON.stringify(batch) })
    .then(function (res) {
      var done = {}; ((res && res.keys) || batch.map(function (x) { return x.k; })).forEach(function (k) { done[k] = 1; });
      dlinkQueue = dlinkQueue.filter(function (x) { return !done[x.k]; });
      dlinkSave();
    }, function () { /* net nahi — baad me dobara */ })
    .then(function () {
      dlinkInflight = false;
      if (dlinkQueue.length) dlinkKick(CONFIG.RETRY_MS || 5000);
    });
}
setTimeout(function () { dlinkKick(3000); }, 0);   // pichhli baar ki ruki hui jodiyan
