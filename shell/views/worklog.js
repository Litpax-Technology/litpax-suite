'use strict';
/* SUITE SHELL — Work log · shell/core.js ke globals use karta hai · index.html me isi order me load */

  /* ---------- Work Log — charon apps, Emp ID wise ---------- */
  function workLogCard() {
    return '<div class="card"><div class="card-h"><div><div class="card-t">Work Log</div><div class="card-s">Every saved entry from all apps, with the Emp ID of who did it.</div></div>' +
      '<div class="row" style="flex-wrap:wrap;gap:8px"><input type="date" id="wlFrom" style="width:150px"><input type="date" id="wlTo" style="width:150px"><select id="wlApp" style="width:150px"><option value="">All apps</option>' +
      APP_ORDER.map(function (a) { return '<option value="' + a + '">' + esc(APP_TXT[a]) + '</option>'; }).join('') + '</select>' +
      '<input id="wlEmp" placeholder="Emp ID" style="width:110px"><button class="btn btn-sm" id="wlGo">Show</button></div></div><div id="wlOut"></div></div>';
  }
  function workLogWire() {
    if (!$('#wlGo')) return;
    $('#wlFrom').value = today(); $('#wlTo').value = today();
    $('#wlGo').onclick = function () {
      var btn = this; busy(btn, true, 'Loading…');
      api('ERP', 'suiteWorkLog', { from: $('#wlFrom').value, to: $('#wlTo').value, app: $('#wlApp').value, empId: $('#wlEmp').value.trim() }).then(function (r) {
        busy(btn, false);
        var rows = r.data || [], by = {};
        rows.forEach(function (x) { var k = (x['Emp ID'] || '—') + '|' + (x['Name'] || ''); by[k] = (by[k] || 0) + 1; });
        var sum = Object.keys(by).sort(function (a, b) { return by[b] - by[a]; }).map(function (k) { var p = k.split('|'); return '<span class="chip">' + esc(p[1] || p[0]) + ' <b>' + by[k] + '</b></span>'; }).join(' ');
        $('#wlOut').innerHTML = !rows.length ? '<div class="card-b muted">No entries.</div>' :
          '<div class="card-b" style="padding-top:0">' + sum + '</div><div class="tbl-wrap"><table class="tbl"><thead><tr><th>Time</th><th>Emp ID</th><th>Name</th><th>App</th><th>Team</th><th>Action</th><th>Record</th><th>Party</th><th>Qty</th><th>Handled by</th></tr></thead><tbody>' +
          rows.slice(0, 300).map(function (x) {
            return '<tr><td class="mono">' + esc(String(x['Time']).slice(5, 16)) + '</td><td class="mono">' + esc(x['Emp ID']) + '</td><td>' + esc(x['Name']) + '</td><td>' + esc(APP_TXT[x['App']] || x['App']) +
              '</td><td>' + esc(x['Team']) + '</td><td>' + esc(x['Action']) + '</td><td class="mono">' + esc(x['Record ID']) + '</td><td>' + esc(x['Party']) +
              '</td><td>' + esc(x['Qty']) + (x['Unit'] ? ' ' + esc(x['Unit']) : '') + '</td><td>' + esc(x['Handled By']) + '</td></tr>';
          }).join('') + '</tbody></table></div>' + (rows.length > 300 ? '<div class="card-b hint">Showing 300 of ' + rows.length + '</div>' : '');
      }).catch(function (e) { busy(btn, false); toast(e.message, 'bad'); });
    };
  }
