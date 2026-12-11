/* My Space → Approvals (dept approver / Admin) (EMP GAS → EmpLeaveGate.gs) · helpers app.js (LGH) se */
(window.EMP_MODS = window.EMP_MODS || {}).approvals = function (H) {
  'use strict';
  var call = H.call, esc = H.esc, toast = H.toast, busy = H.busy, ask = H.ask, SKEL = H.SKEL, $ = H.$;
  var ymd = H.ymd, dmy = H.dmy, tm = H.tm, hm12 = H.hm12, ref = H.ref, chip = H.chip, late = H.late, opts = H.opts,
    fail = H.fail, empty = H.empty, leaveWhen = H.leaveWhen, decided = H.decided, cancel = H.cancel;

  var A = { view: 'pending', kind: 'all', d: null };
  function viewApprovals(m) {
    m.innerHTML = SKEL;
    call('lgInbox').then(function (d) { A.d = d; drawApprovals(m); }).catch(function (e) { fail(m, e); });
  }
  function drawApprovals(m) {
    var d = A.d, rows = (A.view === 'pending' ? d.pending : d.history).filter(function (x) { return A.kind === 'all' || x.kind === A.kind; });
    var pill = function (k, v, t) { return '<button class="pill' + (A[k] === v ? ' on' : '') + '" data-ak="' + k + '" data-av="' + v + '" type="button">' + t + '</button>'; };
    var nL = d.pending.filter(function (x) { return x.kind === 'L'; }).length, nG = d.pending.length - nL;
    var h = '<div class="filters">' + pill('view', 'pending', 'Pending (' + d.pending.length + ')') + pill('view', 'history', 'History') +
      '<span style="width:12px"></span>' + pill('kind', 'all', 'All') + pill('kind', 'L', 'Leaves' + (nL ? ' (' + nL + ')' : '')) + pill('kind', 'G', 'Gate passes' + (nG ? ' (' + nG + ')' : '')) + '</div>';
    h += rows.length ? rows.map(function (x) {
      var what = x.kind === 'L' ? '<b>Leave</b> · ' + esc(x.type || '') + '<div class="req-m">' + leaveWhen(x) + '</div>'
        : '<b>Gate pass</b> · ' + esc(x.purpose || '') + '<div class="req-m">' + dmy(x.date) + ' · ' + hm12(x.outPlan) + ' → ' + hm12(x.inPlan) + '</div>';
      return '<div class="req"><div class="req-h"><div><b>' + esc(x.name) + '</b> <span class="req-m">Emp ' + esc(x.empId) + (x.dept ? ' · ' + esc(x.dept) : '') + '</span>' +
        '<div style="margin-top:6px">' + what + '</div></div>' + chip(x.status) + '</div>' +
        '<div class="req-note">' + esc(x.reason) + '</div>' + (A.view === 'history' ? decided(x) : '') +
        (x.status === 'Pending' ? '<div class="req-act"><button class="btn sm" data-dec="ok" data-k="' + x.kind + '" data-id="' + esc(x.id) + '" type="button">Approve</button>' +
          '<button class="btn ghost sm" data-dec="no" data-k="' + x.kind + '" data-id="' + esc(x.id) + '" type="button">Reject</button></div>' : '') + '</div>';
    }).join('') : empty(A.view === 'pending' ? 'Nothing pending' : 'No decisions in the last 45 days');
    m.innerHTML = h;
    m.onclick = function (e) {
      var p = e.target.closest('[data-ak]'); if (p) { A[p.dataset.ak] = p.dataset.av; return drawApprovals(m); }
      var b = e.target.closest('[data-dec]'); if (!b) return;
      var go = function (note, close) {
        busy(b, true);
        call('lgDecide', { kind: b.dataset.k, id: b.dataset.id, decision: b.dataset.dec === 'ok' ? 'approve' : 'reject', note: note || '' })
          .then(function () { if (close) close(); toast(b.dataset.dec === 'ok' ? 'Approved' : 'Rejected'); H.refresh(); viewApprovals(m); })
          .catch(function (x) { busy(b, false); toast(x.message, true); });
      };
      if (b.dataset.dec === 'ok') return go('');
      ask('Reject request?', 'The employee will see this reason.', { note: 'Reason' }, function (v, close) { go(v.note, close); }, 'Reject',
        function (v) { return v.note ? '' : 'Reason is required'; });
    };
  }

  return viewApprovals;
};
