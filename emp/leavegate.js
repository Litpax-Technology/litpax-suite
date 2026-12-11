/* My Space — Leaves + Gate Pass (EMP GAS → EmpLeaveGate.gs)
 * Tabs: Leaves, Gate Pass (sab employees) · Approvals (dept approver / Admin) · Gate (Security / Admin)
 * Approver = Org Setup → Department → Approver role · Lists = Suite Config → Lists (LEAVE_TYPES, GATEPASS_PURPOSES) */
window.LGViews = function (H) {
  'use strict';
  var call = H.call, esc = H.esc, toast = H.toast, busy = H.busy, ask = H.ask, SKEL = H.SKEL;
  var $ = function (s, r) { return (r || document).querySelector(s); };

  function ymd(d) { d = d || new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function dmy(v) {
    if (!v) return '—'; var d = new Date(String(v).slice(0, 10) + 'T00:00:00');
    return isNaN(d) ? esc(v) : d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  }
  function tm(v) { return v ? esc(String(v).slice(11, 16)) : '—'; }
  function hm12(v) {
    if (!v) return '—'; var p = String(v).split(':'), h = Number(p[0]);
    return ((h % 12) || 12) + ':' + p[1] + (h < 12 ? ' AM' : ' PM');
  }
  function ref() { return 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function chip(st) {
    var c = /approved|returned/i.test(st) ? 'ok' : /reject|cancel/i.test(st) ? 'bad' : /pending|out/i.test(st) ? 'warn' : '';
    return '<span class="chip ' + c + '">' + esc(st || '—') + '</span>';
  }
  function late(min) { return min ? '<span class="chip bad">' + (min >= 60 ? Math.floor(min / 60) + 'h ' + (min % 60) + 'm' : min + ' min') + ' late</span>' : '<span class="chip ok">On time</span>'; }
  function opts(list, ph) { return '<option value="">' + esc(ph) + '</option>' + list.map(function (v) { return '<option>' + esc(v) + '</option>'; }).join(''); }
  function fail(m, e) { m.innerHTML = '<div class="card empty">' + esc(e.message) + '</div>'; }
  function empty(t) { return '<div class="card empty">' + esc(t) + '</div>'; }
  function leaveWhen(l) { return dmy(l.from) + (l.to && l.to !== l.from ? ' → ' + dmy(l.to) : '') + ' · ' + (l.half ? 'Half day' : l.days + ' day' + (l.days === 1 ? '' : 's')); }
  function decided(x) {
    if (!x.by) return '';
    return '<div class="req-m">' + esc(x.status) + ' by ' + esc(x.by) + (x.at ? ' · ' + dmy(x.at) + ' ' + tm(x.at) : '') + '</div>' +
      (x.note ? '<div class="req-note">' + esc(x.note) + '</div>' : '');
  }

  /* ---------- Leaves (employee) ---------- */
  function viewLeaves(m) {
    m.innerHTML = SKEL;
    call('lgMine').then(function (d) {
      var types = d.lists.leaveTypes || [], t = ymd();
      var form = '<div class="card" style="padding:18px"><h3 style="margin:0 0 4px">Apply for leave</h3>' +
        '<p class="hint" style="margin:0 0 14px">Goes to: ' + esc(d.approvers.join(', ')) + '</p>' +
        (types.length ? '<label class="lbl" for="lvType">Leave type</label><select id="lvType">' + opts(types, 'Select type') + '</select>' : '') +
        '<div class="two" style="gap:12px"><div><label class="lbl" for="lvFrom">From</label><input id="lvFrom" type="date" value="' + t + '"></div>' +
        '<div><label class="lbl" for="lvTo">To</label><input id="lvTo" type="date" value="' + t + '"></div></div>' +
        '<label class="lbl" style="display:flex;gap:8px;align-items:center;margin-bottom:14px"><input id="lvHalf" type="checkbox" style="width:auto;height:auto;margin:0"> Half day (single date)</label>' +
        '<label class="lbl" for="lvReason">Reason</label><textarea id="lvReason" maxlength="300"></textarea>' +
        '<div class="err" id="lvErr"></div><button class="btn" id="lvGo" type="button">Apply</button></div>';
      var list = d.leaves.length ? d.leaves.map(function (l) {
        return '<div class="req"><div class="req-h"><div><b>' + esc(l.type || 'Leave') + '</b><div class="req-m">' + leaveWhen(l) + '</div></div>' + chip(l.status) + '</div>' +
          '<div class="req-note">' + esc(l.reason) + '</div>' + decided(l) +
          (l.status === 'Pending' ? '<div class="req-act"><button class="btn ghost sm" data-lcancel="' + esc(l.id) + '" type="button">Cancel</button></div>' : '') + '</div>';
      }).join('') : empty('No leave requests yet');
      m.innerHTML = '<div class="two">' + form + '<div><div class="sec-h"><div class="sec-t">My leaves</div></div>' + list + '</div></div>';
      $('#lvHalf').onchange = function () { if (this.checked) $('#lvTo').value = $('#lvFrom').value; $('#lvTo').disabled = this.checked; };
      $('#lvFrom').onchange = function () { if ($('#lvHalf').checked || $('#lvTo').value < this.value) $('#lvTo').value = this.value; };
      $('#lvGo').onclick = function () {
        var b = this, p = { type: types.length ? $('#lvType').value : '', from: $('#lvFrom').value, to: $('#lvTo').value, half: $('#lvHalf').checked, reason: $('#lvReason').value.trim(), clientRef: ref() };
        var e = types.length && !p.type ? 'Select the leave type' : !p.from ? 'Select the From date' : p.to < p.from ? 'To date cannot be before From date' : !p.reason ? 'Reason is required' : '';
        $('#lvErr').textContent = e; if (e) return;
        busy(b, true, 'Sending…');
        call('leaveApply', p).then(function () { toast('Leave request sent'); H.refresh(); viewLeaves(m); })
          .catch(function (x) { busy(b, false); $('#lvErr').textContent = x.message; });
      };
      m.onclick = function (e) { var c = e.target.closest('[data-lcancel]'); if (c) cancel(m, 'L', c.dataset.lcancel, viewLeaves); };
    }).catch(function (e) { fail(m, e); });
  }
  function cancel(m, kind, id, again) {
    ask('Cancel this request?', 'It will be withdrawn. You can apply again later.', null, function (_, close) {
      call('lgCancel', { kind: kind, id: id }).then(function () { close(); toast('Request cancelled'); H.refresh(); again(m); })
        .catch(function (x) { toast(x.message, true); });
    }, 'Cancel request');
  }

  /* ---------- Gate Pass (employee) ---------- */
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

  /* ---------- Approvals (approver / Admin) ---------- */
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

  /* ---------- Gate (Security / Admin) ---------- */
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

  return { leaves: viewLeaves, gatepass: viewPass, approvals: viewApprovals, gate: viewGate };
};
