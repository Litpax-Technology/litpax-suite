'use strict';
/* TASKS — Settings (Admin) · core.js ke globals use karta hai · index.html me isi order me load */

/* =================================================================
   VIEW: Settings (Admin, UI-driven config)
   ================================================================= */
async function viewSettings() {
  setTop('Settings', `<button class="btn btn-primary" id="cfgSave">Save settings</button>`);
  const r = await fetchSWR('settings', 'bootstrap', {}, viewSettings, { skel: 5, noCache: true });
  if (!r || S.view !== 'settings') return;
  applyBoot(r);
  const items = S.cfg.items.filter(i => i.Type !== 'Setting');
  const wd = workingDays();
  const group = (type, title, valLabel, hint) => `
    <div class="card card-pad mt" data-group="${type}">
      <div class="row" style="justify-content:space-between;margin-bottom:10px"><div><b>${esc(title)}</b><div class="faint small">${esc(hint)}</div></div>
        <button class="btn btn-ghost btn-sm" data-add="${type}">${IC.plus} Add</button></div>
      <div class="cfg-row faint small" style="margin-bottom:4px"><span>Name</span><span>${esc(valLabel || '')}</span><span>Active</span><span></span></div>
      <div data-list>${items.filter(i => i.Type === type).map(i => cfgRow(type, i)).join('')}</div>
    </div>`;
  $('#page').innerHTML = `<div id="cfgWrap">
    ${group('Department', 'Departments', '', 'Used for employees, projects and the meeting filter.')}
    ${group('Priority', 'Priorities', 'Weight', 'Weight is used in the weighted score (higher = more important).')}
    ${group('Status', 'Statuses', 'Order', 'Workflow columns in order. "Done" is required and always last.')}
    <div class="card card-pad mt"><b>Working days</b><div class="faint small" style="margin-bottom:10px">Daily recurring tasks are created only on these days.</div>
      <div class="days" id="wdays">${[1, 2, 3, 4, 5, 6, 0].map(i => `<span class="day-chip ${wd.includes(i) ? 'on' : ''}" data-d="${i}">${DAYS[i]}</span>`).join('')}</div></div>
    </div>`;
  $$('#wdays .day-chip').forEach(c => c.onclick = () => c.classList.toggle('on'));
  $$('[data-add]').forEach(b => b.onclick = () => {
    const list = $(`[data-group="${b.dataset.add}"] [data-list]`);
    list.insertAdjacentHTML('beforeend', cfgRow(b.dataset.add, { Key: '', Value: b.dataset.add === 'Department' ? '' : '1', Active: true }));
    $('input', list.lastElementChild).focus();
  });
  $('#cfgWrap').addEventListener('click', e => { const x = e.target.closest('[data-rm]'); if (x) x.closest('.cfg-row').remove(); });
  $('#cfgSave').onclick = e => busy(e.currentTarget, async () => {
    const out = [];
    let bad = null;
    $$('[data-group]').forEach(g => {
      const type = g.dataset.group;
      $$('[data-list] .cfg-row', g).forEach(row => {
        const key = $('[data-k]', row).value.trim(), valEl = $('[data-v]', row);
        const val = valEl ? valEl.value.trim() : '';
        if (!key) return;
        if (type !== 'Department' && !(Number(val) > 0)) { bad = bad || valEl; valEl.classList.add('invalid'); }
        out.push({ Type: type, Key: key, Value: val, Active: $('[data-a]', row).checked });
      });
    });
    if (bad) { bad.focus(); toast('Weights and order must be numbers above 0.', false); return; }
    const days = $$('#wdays .day-chip.on').map(c => c.dataset.d);
    if (!days.length) { toast('Select at least one working day.', false); return; }
    out.push({ Type: 'Setting', Key: 'WorkingDays', Value: days.join(','), Active: true });
    S.cfg.items.filter(i => i.Type === 'Setting' && i.Key !== 'WorkingDays').forEach(i => out.push(i));
    try {
      const res = await call('saveConfig', { items: JSON.stringify(out), reqId: newReqId() });
      S.cfg = res.config; toast('Settings saved'); refresh();
    } catch (ex) { toast(ex.message, false); }
  });
}

function cfgRow(type, i) {
  const locked = type === 'Status' && i.Key === DONE;
  return `<div class="cfg-row">
    <input class="input" data-k maxlength="60" value="${esc(i.Key)}" ${locked ? 'readonly' : ''} placeholder="Name" />
    ${type === 'Department' ? '<span></span>' : `<input class="input" data-v type="number" min="1" step="1" value="${esc(i.Value)}" />`}
    <label class="switch"><input type="checkbox" data-a ${i.Active ? 'checked' : ''} ${locked ? 'disabled' : ''}/><span></span></label>
    ${locked ? '<span></span>' : `<button class="icon-btn" data-rm title="Remove" aria-label="Remove">${IC.close}</button>`}
  </div>`;
}
