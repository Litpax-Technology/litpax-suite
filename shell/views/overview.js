'use strict';
/* SUITE SHELL — Overview (automation status) · shell/core.js ke globals use karta hai · index.html me isi order me load */

  /* ---------- Overview (automation status) ---------- */
  VIEWS.overview = function () {
    var el = $('#view-overview');
    el.innerHTML = '<div class="wrap"><div class="loading">Loading automation status…</div></div>';
    api('PLT', 'suiteStatus').then(function (d) {
      var M = d.modes, ic = d.issueCounts || {};
      var labels = { MODE_IMS_ISSUE: 'Material issue on first scan', MODE_PLAN_LINK: 'Plan link (FIFO)', MODE_ERP_PRODUCTION: 'ERP production update',
        MODE_CELL_RECON: 'Cell reconciliation', MODE_DISPATCH: 'Serial dispatch', MODE_INWARD: 'Inward approval → IMS', MODE_SOMS_GRN: 'SOMS GRN' };
      var lr = d.lastRun;
      var html = '<div class="wrap">';
      if (!d.cutover) html += '<div class="notice warn">Cutover is not set, so automation is not running. An Admin can set it in Settings.</div>';
      html += '<div class="card"><div class="card-h"><div><div class="card-t">Automation</div><div class="card-s">Cutover: ' + esc(d.cutover || 'not set') +
        ' · Last run: ' + esc(lr ? lr.at : 'never') + (lr && lr.sum && lr.sum.ms ? ' (' + Math.round(lr.sum.ms / 1000) + 's)' : '') + '</div></div>' +
        '<div class="right">' + (has('Admin') ? '<button class="btn btn-sm" id="runNow">▶ Run now</button>' : '') + '</div></div>' +
        '<div class="card-b"><div class="grid g2">' + Object.keys(labels).map(function (k) {
          return '<div class="row" style="justify-content:space-between"><span>' + labels[k] + '</span>' + modeChip(M[k]) + '</div>';
        }).join('') + '</div><div class="hint" style="margin-top:12px">SHADOW calculates and records what would happen, without writing to ERP or IMS. LIVE writes through each app\'s existing actions.</div></div></div>';

      html += '<div class="grid g4">' +
        kpi('Packs issued', (ic.Done || 0) + (ic.Shadow || 0), '') +
        kpi('Waiting for stock', (ic['Waiting Stock'] || 0) + (ic.Partial || 0), (ic['Waiting Stock'] || ic.Partial) ? 'warn' : '') +
        kpi('Blocked (BOM / model)', ic.Blocked || 0, ic.Blocked ? 'bad' : '') +
        kpi('Pending approvals', d.approvalsPending, d.approvalsPending ? 'warn' : '') + '</div>';

      if (d.waiting.length) html += listCard('Waiting for store stock', 'These packs were scanned but their material could not be issued. They retry on every run.', d.waiting, 'warn');
      if (d.blocked.length) html += listCard('Blocked packs', 'Fix the Master Sheet, then press Retry.', d.blocked, 'bad', has('Admin') ? '<button class="btn btn-sm" id="retryBlocked">Retry blocked</button>' : '');

      html += '<div class="grid g2">';
      html += '<div class="card"><div class="card-h"><div class="card-t">Line WIP vs Finished Goods</div><div class="card-s">since cutover, by model</div></div>' +
        (d.wipfg.length ? '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Model</th><th class="num">On line</th><th class="num">Finished, not dispatched</th></tr></thead><tbody>' +
          d.wipfg.map(function (r) { return '<tr><td>' + esc(r.model) + '</td><td class="num">' + fmtN(r.line) + '</td><td class="num">' + fmtN(r.fg) + '</td></tr>'; }).join('') +
          '</tbody></table></div>' : '<div class="empty">No packs since cutover yet</div>') + '</div>';
      html += '<div class="card"><div class="card-h"><div class="card-t">Plan linking</div></div><div class="card-b">' +
        '<div class="grid g2">' + kpi('Completed packs without Item ID', d.unlinked, d.unlinked ? 'warn' : '') + kpi('No matching ERP plan', d.noPlan, d.noPlan ? 'warn' : '') + '</div>' +
        '<div class="hint" style="margin-top:10px">Scanner completions are linked to the oldest pending ERP plan of the same model. Packs with no matching plan wait until a plan is added in ERP.</div></div></div>';
      html += '</div>';

      html += '<div class="card"><div class="card-h"><div class="card-t">ERP production sync</div><div class="card-s">latest 30</div></div>' +
        (d.erpSync.length ? '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Item</th><th>Model</th><th class="num">ERP qty</th><th class="num">ERP before</th><th class="num">PLT count</th><th>Sent</th><th>Mode</th><th>Result</th><th>Updated</th></tr></thead><tbody>' +
          d.erpSync.map(function (r) {
            var sent = [r['Sent Produced'] ? 'Produced ' + r['Sent Produced'] : '', r['Sent Start'] ? 'Start ' + r['Sent Start'] : '', r['Sent Complete'] ? 'Complete ' + r['Sent Complete'] : ''].filter(String).join(' · ');
            return '<tr><td class="mono">' + esc(r['Item ID']) + '</td><td>' + esc(r.Model) + '</td><td class="num">' + esc(r['ERP Qty']) + '</td><td class="num">' + esc(r['ERP Produced (before)']) +
              '</td><td class="num">' + esc(r['PLT Count']) + '</td><td>' + esc(sent || '—') + '</td><td>' + modeChip(r.Mode) + '</td><td>' + esc(r.Result) + '</td><td class="muted">' + esc(r['Updated At']) + '</td></tr>';
          }).join('') + '</tbody></table></div>' : '<div class="empty">Nothing synced yet</div>') + '</div>';

      html += '<div class="card"><div class="card-h"><div class="card-t">Activity log</div></div>' +
        (d.log.length ? '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Time</th><th>Area</th><th>Level</th><th>Message</th><th>Ref</th></tr></thead><tbody>' +
          d.log.map(function (r) {
            var c = r.Level === 'ERROR' ? 'chip-bad' : r.Level === 'WARN' ? 'chip-warn' : 'chip-off';
            return '<tr><td class="muted">' + esc(r.Time) + '</td><td>' + esc(r.Area) + '</td><td><span class="chip ' + c + '">' + esc(r.Level) + '</span></td><td>' + esc(r.Message) + '</td><td class="mono">' + esc(r.Ref) + '</td></tr>';
          }).join('') + '</tbody></table></div>' : '<div class="empty">No activity yet</div>') + '</div>';
      html += '</div>';
      el.innerHTML = html;

      var rb = $('#runNow');
      if (rb) rb.onclick = function () {
        busy(rb, true, 'Running…');
        api('PLT', 'suiteRunNow').then(function () { toast('Automation run finished', 'ok'); VIEWS.overview(); })
          .catch(function (e) { toast(e.message, 'bad'); busy(rb, false); });
      };
      var rt = $('#retryBlocked');
      if (rt) rt.onclick = function () {
        busy(rt, true, 'Checking…');
        api('PLT', 'suiteRetryBlocked').then(function (r) { toast(r.requeued + ' packs re-queued, ' + r.stillBlocked + ' still blocked', 'ok'); VIEWS.overview(); })
          .catch(function (e) { toast(e.message, 'bad'); busy(rt, false); });
      };
    }).catch(function (e) { el.innerHTML = '<div class="wrap"><div class="notice bad">' + esc(e.message) + '</div></div>'; });
  };
  function kpi(l, v, cls) { return '<div class="card kpi"><div class="kpi-l">' + esc(l) + '</div><div class="kpi-v ' + (cls || '') + '">' + fmtN(v) + '</div></div>'; }
  function listCard(title, sub, rows, cls, btn) {
    return '<div class="card"><div class="card-h"><div><div class="card-t">' + esc(title) + '</div><div class="card-s">' + esc(sub) + '</div></div><div class="right">' + (btn || '') + '</div></div>' +
      '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Reason</th><th class="num">Packs</th></tr></thead><tbody>' +
      rows.map(function (r) { return '<tr><td>' + esc(r.msg) + '</td><td class="num">' + fmtN(r.packs) + '</td></tr>'; }).join('') + '</tbody></table></div></div>';
  }
