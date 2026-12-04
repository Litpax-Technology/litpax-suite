/* SERVICE — Linked records · core.js ke globals use karta hai · index.html me isi order me load */

/* ============================================================
   LINKED RECORDS — Suite ke dusre records se jode
   · Customer → ERP Customer page (orders, payments, leads, tickets, replacement)
   · Ticket me uske Advance Replacement cases (alag GAS se)
   · Suite se aaya "ye ticket / case kholo" (open-record)
   ============================================================ */
function suiteCan(mod) { try { return (sessionStorage.getItem('suite_can') || '').split(',').indexOf(mod) !== -1; } catch (e) { return false; } }
function suiteOpen(type, id) { try { window.parent.postMessage({ source: 'litpax-suite', type: 'open-record', rtype: type, id: String(id) }, location.origin); } catch (e) {} }
function erpCustLink(phone, name) {   // ERP ko "phone|naam" — naam pehle dekha jaata hai
  phone = String(phone || '').trim(); name = String(name || '').trim();
  const key = phone || name ? phone + '|' + name : '';
  if (!key || window.parent === window || !suiteCan('m-erp')) return '';
  return ' <button type="button" class="lk xlink" data-k="' + esc(key) + '" onclick="event.stopPropagation();suiteOpen(\'customer\', this.dataset.k)" title="Open the customer ERP page (orders, payments, leads)">ERP 360 ↗</button>';
}
// ticket ke Advance Replacement cases
let _arCache = { t: 0, rows: null };
function arFetchAll() {
  if (_arCache.rows && Date.now() - _arCache.t < 60000) return Promise.resolve(_arCache.rows);
  return new Promise(res => {
    if (!CONFIG.REPLACE_URL || /^PASTE_/.test(CONFIG.REPLACE_URL) || !repOk()) return res([]);
    let tk = ''; try { tk = sessionStorage.getItem('suite_token') || ''; } catch (e) {}
    const cb = '__tkar' + Date.now(), s = document.createElement('script');
    const done = rows => { delete window[cb]; if (s.parentNode) s.parentNode.removeChild(s); res(rows); };
    const to = setTimeout(() => done([]), 20000);
    window[cb] = d => { clearTimeout(to); const rows = d && d.ok ? d.rows || [] : []; if (d && d.ok) _arCache = { t: Date.now(), rows }; done(rows); };
    s.onerror = () => { clearTimeout(to); done([]); };
    s.src = CONFIG.REPLACE_URL + '?action=repList&st=' + encodeURIComponent(tk) + '&callback=' + cb + '&t=' + Date.now();
    document.body.appendChild(s);
  });
}
async function arTicketCases(tid) {
  const rows = (await arFetchAll()).filter(r => String(r['Ticket ID']).trim() === String(tid).trim());
  const el = $('tkAr'); if (!el || !CUR || CUR.ticket['Ticket ID'] !== tid) return;
  el.innerHTML = rows.length ? sec('🔁 Advance Replacement (' + rows.length + ')', rows.map(r => recCard(r['Case ID'], esc([r['Battery Model'], r['Old Serial'] && 'SN ' + r['Old Serial']].filter(Boolean).join(' · ') || '—'),
    pill(r['Status']), '<div class="rec-meta">' + esc([niceDate(r['Created At']), r['Created By'], r['New Serial'] && 'New SN ' + r['New Serial']].filter(Boolean).join(' · ')) +
    ' · <button type="button" class="lk" data-id="' + esc(r['Case ID']) + '" onclick="repOpenCase(this.dataset.id)">Open case ›</button></div>', 0)).join('')) : '';
}
function repOpenCase(id) {
  try { sessionStorage.setItem('rep_open', id); } catch (e) {}
  if ($('drawer').classList.contains('open')) drawerClose();
  go('replace');
}
// Suite se aaya record
function recOpen(rtype, id) {
  try { sessionStorage.removeItem('suite_open'); } catch (e) {}
  if (!id) return;
  if (rtype === 'ticket' && role() !== 'replace') openRecord('ticket', id, id, { fresh: true });
  else if (rtype === 'case') repOpenCase(id);
}
function recPending() {
  let p = null; try { p = JSON.parse(sessionStorage.getItem('suite_open') || 'null'); } catch (e) {}
  if (p && p.app === 'service' && Date.now() - (p.t || 0) < 60000) recOpen(p.rtype, p.id);
}
window.addEventListener('message', e => {
  if (e.origin !== location.origin || !e.data || e.data.source !== 'litpax-suite' || e.data.type !== 'open-record') return;
  recOpen(e.data.rtype, e.data.id);
});
