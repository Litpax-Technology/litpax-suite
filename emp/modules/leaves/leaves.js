/* My Space → Leaves (apply + my leaves) (EMP GAS → EmpLeaveGate.gs) · helpers app.js (LGH) se */
(window.EMP_MODS = window.EMP_MODS || {}).leaves = function (H) {
  'use strict';
  var call = H.call, esc = H.esc, toast = H.toast, busy = H.busy, ask = H.ask, SKEL = H.SKEL, $ = H.$;
  var ymd = H.ymd, dmy = H.dmy, tm = H.tm, hm12 = H.hm12, ref = H.ref, chip = H.chip, late = H.late, opts = H.opts,
    fail = H.fail, empty = H.empty, leaveWhen = H.leaveWhen, decided = H.decided, cancel = H.cancel;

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

  return viewLeaves;
};
