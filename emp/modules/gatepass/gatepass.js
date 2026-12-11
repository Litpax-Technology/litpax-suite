/* My Space → Gate Pass (request + my passes) (EMP GAS → EmpLeaveGate.gs) · helpers app.js (LGH) se */
(window.EMP_MODS = window.EMP_MODS || {}).gatepass = function (H) {
  'use strict';
  var call = H.call, esc = H.esc, toast = H.toast, busy = H.busy, ask = H.ask, SKEL = H.SKEL, $ = H.$;
  var ymd = H.ymd, dmy = H.dmy, tm = H.tm, hm12 = H.hm12, ref = H.ref, chip = H.chip, late = H.late, opts = H.opts,
    fail = H.fail, empty = H.empty, leaveWhen = H.leaveWhen, decided = H.decided, cancel = H.cancel;

  function viewPass(m) {
    m.innerHTML = SKEL;
    call('lgMine').then(function (d) {
      var ps = d.lists.purposes || [];
      var form = '<div class="card" style="padding:18px"><h3 style="margin:0 0 4px">Request gate pass</h3>' +
        '<p class="hint" style="margin:0 0 14px">Goes to: ' + esc(d.approvers.join(', ')) + '. Show it at the gate after approval.</p>' +
        '<label class="lbl" for="gpDate">Date</label><input id="gpDate" type="date" min="' + ymd() + '" value="' + ymd() + '">' +
        '<div class="two" style="gap:12px"><div><label class="lbl" for="gpOut">Out time</label><input id="gpOut" type="time"></div>' +
        '<div><label class="lbl" for="gpIn">Expected return</label><input id="gpIn" type="time"></div></div>' +
        (ps.length ? '<label class="lbl" for="gpPurpose">Purpose</label><select id="gpPurpose">' + opts(ps, 'Select purpose') + '</select>' : '') +
        '<label class="lbl" for="gpReason">Reason</label><textarea id="gpReason" maxlength="300"></textarea>' +
        '<div class="err" id="gpErr"></div><button class="btn" id="gpGo" type="button">Request</button></div>';
      var list = d.passes.length ? d.passes.map(function (g) {
        return '<div class="req"><div class="req-h"><div><b>' + esc(g.purpose || 'Gate pass') + '</b><div class="req-m">' + dmy(g.date) + ' · ' + hm12(g.outPlan) + ' → ' + hm12(g.inPlan) + '</div></div>' + chip(g.status) + '</div>' +
          '<div class="req-note">' + esc(g.reason) + '</div>' + decided(g) +
          (g.outAt ? '<div class="req-m">Out ' + tm(g.outAt) + (g.inAt ? ' · In ' + tm(g.inAt) + ' · ' + late(g.delay) : ' · not back yet') + '</div>' : '') +
          (g.status === 'Pending' ? '<div class="req-act"><button class="btn ghost sm" data-gcancel="' + esc(g.id) + '" type="button">Cancel</button></div>' : '') + '</div>';
      }).join('') : empty('No gate passes yet');
      m.innerHTML = '<div class="two">' + form + '<div><div class="sec-h"><div class="sec-t">My gate passes</div></div>' + list + '</div></div>';
      $('#gpGo').onclick = function () {
        var b = this, p = { date: $('#gpDate').value, outPlan: $('#gpOut').value, inPlan: $('#gpIn').value, purpose: ps.length ? $('#gpPurpose').value : '', reason: $('#gpReason').value.trim(), clientRef: ref() };
        var e = !p.date ? 'Select the date' : !p.outPlan ? 'Enter the out time' : !p.inPlan ? 'Enter the expected return time' : p.inPlan <= p.outPlan ? 'Return time must be after out time' :
          ps.length && !p.purpose ? 'Select the purpose' : !p.reason ? 'Reason is required' : '';
        $('#gpErr').textContent = e; if (e) return;
        busy(b, true, 'Sending…');
        call('gpApply', p).then(function () { toast('Gate pass request sent'); H.refresh(); viewPass(m); })
          .catch(function (x) { busy(b, false); $('#gpErr').textContent = x.message; });
      };
      m.onclick = function (e) { var c = e.target.closest('[data-gcancel]'); if (c) cancel(m, 'G', c.dataset.gcancel, viewPass); };
    }).catch(function (e) { fail(m, e); });
  }

  return viewPass;
};
