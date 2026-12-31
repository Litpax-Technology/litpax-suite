/* Service — Alerts (v20) — existing Service app se */
const AL = { list: [], ign: [], counts: { A: 0, B: 0, C: 0, total: 0 }, ignN: 0, days: 3, at: '', show: 'all', lim: { A: 40, B: 40, C: 40 }, timer: 0, busy: false, view: [] };
const AL_G = { A: ['red', '🔴', 'Data wrong or incomplete'], B: ['orange', '🟠', 'Delay / stuck work'], C: ['yellow', '🟡', 'System health'] };
function alBadge() {
  const el = $('alBadge'); if (!el) return;
  el.textContent = AL.counts.total > 99 ? '99+' : AL.counts.total; el.hidden = !AL.counts.total;
}
function alStart() {
  clearInterval(AL.timer); AL.counts = { A: 0, B: 0, C: 0, total: 0 }; AL.list = []; AL.ign = [];
  alRefresh();
  AL.timer = setInterval(() => { if (sessionStorage.getItem('hub_token') && document.visibilityState === 'visible') alRefresh(); }, 300000);
}
async function alRefresh(loud) {
  if (AL.busy || !(can('admin') || can('service') || can('repair'))) return;
  AL.busy = true;
  try {
    const r = await api({ action: 'getAlerts' });
    if (r && r.ok) { AL.list = r.alerts || []; AL.counts = r.counts; AL.ignN = r.ignoredCount || 0; AL.days = r.days || 3; AL.at = r.now || ''; alBadge(); if (CURRENT === 'alerts') alRender(); }
    else if (loud) toast('❌ ' + ((r && r.msg) || 'Could not scan'));
  } catch (e) { if (loud) toast('❌ Could not scan — check the network'); }
  AL.busy = false;
}
async function openAlerts() {
  AL.lim = { A: 40, B: 40, C: 40 };
  alRender();
  if (!AL.at) $('alBody').innerHTML = '<div class="skeleton sk-card"></div>'.repeat(3);
  await alRefresh(true);
  if (AL.show === 'ign') alLoadIgn();
}
async function alLoadIgn() {
  try { const r = await api({ action: 'getAlerts', ignored: '1' }); if (r && r.ok) { AL.ign = r.alerts || []; AL.ignN = AL.ign.length; if (CURRENT === 'alerts') alRender(); } } catch (e) {}
}
function alShow(k) { AL.show = k; AL.lim = { A: 40, B: 40, C: 40 }; if (k === 'ign') alLoadIgn(); alRender(); }
function alMore(g) { AL.lim[g] += 40; alRender(); }
function alRender() {
  const q = ($('alSearch').value || '').trim().toLowerCase(), c = AL.counts, ign = AL.show === 'ign';
  const hit = a => !q || (a.title + ' ' + a.detail + ' ' + a.tid + ' ' + a.iid + ' ' + a.co + ' ' + a.c).toLowerCase().indexOf(q) !== -1;
  $('alChips').innerHTML = [['all', 'All', c.total], ['A', '🔴 Data', c.A], ['B', '🟠 Delay', c.B], ['C', '🟡 System', c.C], ['ign', 'Ignored', AL.ignN]]
    .map(x => '<button type="button" class="chip' + (AL.show === x[0] ? ' active' : '') + '" onclick="alShow(\'' + x[0] + '\')">' + x[1] + ' <b>' + x[2] + '</b></button>').join('');
  $('alNote').textContent = AL.at ? 'Scanned ' + AL.at.substring(11, 16) + ' · stuck / overdue means ' + AL.days + '+ days' : '';
  const src = (ign ? AL.ign : AL.list).filter(hit);
  AL.view = [];
  if (!src.length) {
    $('alBody').innerHTML = ign ? '<div class="empty">Nothing ignored.</div>'
      : (q || AL.show !== 'all' ? '<div class="empty">No alerts here.</div>' : '<div class="al-ok">✅ <b>All clear</b><span>Nothing looks wrong right now.</span></div>');
    return;
  }
  let h = '';
  (ign ? ['A', 'B', 'C'] : (AL.show === 'all' ? ['A', 'B', 'C'] : [AL.show])).forEach(g => {
    const l = src.filter(a => a.g === g); if (!l.length) return;
    const shown = l.slice(0, AL.lim[g]);
    h += '<div class="al-grp al-' + AL_G[g][0] + '"><span>' + AL_G[g][1] + ' ' + AL_G[g][2] + '</span><b>' + l.length + '</b></div>';
    h += shown.map(a => {
      const i = AL.view.push(a) - 1, link = a.ty && (a.iid || a.tid);
      return '<div class="al-row al-' + AL_G[a.g][0] + '"><div class="al-main' + (link ? ' al-link' : '') + '"' + (link ? ' onclick="alOpen(' + i + ')"' : '') + '>' +
        '<div class="al-t">' + esc(a.title) + '</div>' + (a.detail ? '<div class="al-d">' + esc(a.detail) + '</div>' : '') +
        '<div class="al-m"><span class="al-code">' + esc(a.c) + '</span>' + (a.tid ? '<span>' + esc(a.tid) + '</span>' : '') + (a.iid ? '<span>' + esc(a.iid) + '</span>' : '') +
        (a.co ? '<span>' + esc(a.co) + '</span>' : '') + (a.days !== '' && a.days != null ? '<span class="al-age">' + a.days + 'd</span>' : '') +
        (a.ign ? '<span>ignored by ' + esc(a.ign.by || '—') + (a.ign.note ? ' — ' + esc(a.ign.note) : '') + '</span>' : '') + '</div></div>' +
        '<button type="button" class="btn btn-ghost btn-sm" onclick="alResolve(' + i + ',this)">' + (ign ? 'Restore' : 'Ignore') + '</button></div>';
    }).join('');
    if (l.length > shown.length) h += '<button type="button" class="btn btn-ghost btn-block" onclick="alMore(\'' + g + '\')">Show ' + Math.min(40, l.length - shown.length) + ' more (' + (l.length - shown.length) + ' left)</button>';
  });
  $('alBody').innerHTML = h;
}
function alOpen(i) {
  const a = AL.view[i]; if (!a) return;
  if (a.ty === 'item' && a.iid) openRecord('item', a.iid, a.tid); else if (a.tid) openRecord('ticket', a.tid, a.tid);
}
async function alResolve(i, btn) {
  const a = AL.view[i]; if (!a) return;
  const undo = AL.show === 'ign', r = await run({ action: 'resolveAlert', key: a.k, undo: undo ? '1' : '' }, btn);
  if (!r) return;
  toast(undo ? '✅ Alert restored' : '✅ Ignored — it is under “Ignored” if you need it back');
  AL.busy = false; await alRefresh(); if (AL.show === 'ign') await alLoadIgn();
  alRender();
}

/* ============================================================
   DELAYS / FMS — every step of every ticket with Planned · Actual · Delay.
   Two views: GRID (one row per ticket / battery, a column per step) and TASK LIST (one row per step).
   Service sees Service steps, Repair sees Repair steps, Attendant/Admin see all.
   Only Admin can change a Planned time (reason required, original kept).
   ============================================================ */
