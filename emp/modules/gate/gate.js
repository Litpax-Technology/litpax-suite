/* My Space → Gate (Security / Admin: OUT / IN) (EMP GAS → EmpLeaveGate.gs) · helpers app.js (LGH) se */
(window.EMP_MODS = window.EMP_MODS || {}).gate = function (H) {
  'use strict';
  var call = H.call, esc = H.esc, toast = H.toast, busy = H.busy, ask = H.ask, SKEL = H.SKEL, $ = H.$;
  var ymd = H.ymd, dmy = H.dmy, tm = H.tm, hm12 = H.hm12, ref = H.ref, chip = H.chip, late = H.late, opts = H.opts,
    fail = H.fail, empty = H.empty, leaveWhen = H.leaveWhen, decided = H.decided, cancel = H.cancel;

  function viewGate(m) {
    m.innerHTML = SKEL;
    call('gateBoard').then(function (d) {
      var now = new Date(), nowHm = ('0' + now.getHours()).slice(-2) + ':' + ('0' + now.getMinutes()).slice(-2);
      var card = function (g, btn) {
        return '<div class="req"><div class="req-h"><div><b>' + esc(g.name) + '</b> <span class="req-m">Emp ' + esc(g.empId) + (g.dept ? ' · ' + esc(g.dept) : '') + '</span>' +
          '<div class="req-m">' + esc(g.purpose || '') + ' · ' + (g.old ? '<b>' + dmy(g.date) + '</b> · ' : '') + hm12(g.outPlan) + ' → ' + hm12(g.inPlan) +
          (g.by ? ' · approved by ' + esc(g.by) : '') + '</div></div>' + btn + '</div></div>';
      };
      var h = '<div class="filters"><button class="btn ghost sm" id="gtRef" type="button">↻ Refresh</button></div>';
      h += '<div class="sec-h"><div class="sec-t">To go out (' + d.toOut.length + ')</div></div>' + (d.toOut.length ? d.toOut.map(function (g) {
        return card(g, '<button class="btn sm" data-gm="out" data-id="' + esc(g.id) + '" type="button">Mark OUT</button>');
      }).join('') : empty('No approved passes waiting'));
      h += '<div class="sec-h"><div class="sec-t">Outside now (' + d.out.length + ')</div></div>' + (d.out.length ? d.out.map(function (g) {
        var over = g.date < d.today || (g.inPlan && nowHm > g.inPlan);
        return card(g, '<div style="text-align:right"><div class="req-m">Out ' + tm(g.outAt) + (over ? ' · <span class="chip bad">Overdue</span>' : '') + '</div>' +
          '<button class="btn sm" style="margin-top:6px" data-gm="in" data-id="' + esc(g.id) + '" type="button">Mark IN</button></div>');
      }).join('') : empty('Nobody is out'));
      h += '<div class="sec-h"><div class="sec-t">Returned today (' + d.back.length + ')</div></div>' + (d.back.length ? d.back.map(function (g) {
        return card(g, '<div style="text-align:right"><div class="req-m">Out ' + tm(g.outAt) + ' · In ' + tm(g.inAt) + '</div>' + late(g.delay) + '</div>');
      }).join('') : empty('Nobody returned yet today'));
      m.innerHTML = h;
      $('#gtRef').onclick = function () { viewGate(m); };
      m.onclick = function (e) {
        var b = e.target.closest('[data-gm]'); if (!b) return;
        busy(b, true);
        call('gateMark', { id: b.dataset.id, what: b.dataset.gm }).then(function (r) {
          toast(b.dataset.gm === 'out' ? 'Marked OUT' : 'Marked IN' + (r.delay ? ' · ' + r.delay + ' min late' : ''));
          H.refresh(); viewGate(m);
        }).catch(function (x) { busy(b, false); toast(x.message, true); });
      };
    }).catch(function (e) { fail(m, e); });
  }

  return viewGate;
};
