'use strict';
/* TASKS — Global wiring + init · core.js ke globals use karta hai · index.html me isi order me load */

/* =================================================================
   Global wiring
   ================================================================= */
$('#loginForm').addEventListener('submit', doLogin);
$('#logoutBtn').onclick = () => logout(false);
$('#menuBtn').onclick = () => { $('#sidebar').classList.add('open'); $('#scrim').classList.add('show'); };
$('#scrim').onclick = closeSidebar;
window.addEventListener('hashchange', route);
$('#refreshBtn').onclick = manualRefresh;
$('#bellBtn').onclick = toggleBell;
$('#bellPanel').addEventListener('click', onBellClick);
document.addEventListener('click', e => { if (!e.target.closest('.bell-wrap')) $('#bellPanel').classList.add('hidden'); });

/* Auto refresh when the app comes back after more than a minute in the background */
let hiddenAt = 0;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { hiddenAt = Date.now(); return; }
  if (S.me && hiddenAt && Date.now() - hiddenAt > 60000 && S.view !== 'settings' && !$('#modalRoot').children.length) manualRefresh();
});

/* Delegated: open task / tick done (works in every view and modal) */
document.addEventListener('click', e => {
  if (!S.me) return;
  const tick = e.target.closest('[data-tick]');
  if (tick) { e.stopPropagation(); toggleDone(tick.dataset.tick, tick); return; }
  const op = e.target.closest('[data-open]');
  if (op && !e.target.closest('button, select, a, input, textarea')) openTask(op.dataset.open);
});

/* Restore session */
/* Restore session: open instantly with the last saved data, then refresh with ONE call */
(async function init() {
  const sess = store.get('session'), snap = store.get('boot');

  // My Space (Employee) ke andar: Emp login se hi seedha apna Tasks session (ID ke bina)
  let empTok = '';
  try { if (window.parent !== window && /\/emp\//.test(window.parent.location.pathname)) empTok = sessionStorage.getItem('emp_handoff') || ''; sessionStorage.removeItem('emp_handoff'); } catch (e) {}
  if (empTok) {
    try {
      const r = await api('empSso', { empToken: empTok });
      if (r && r.ok) { S.token = r.token; store.set('session', { token: r.token }); startApp(r); }
      else { focusLogin(); if (r && r.message) $('#loginErr').textContent = r.message; }
    } catch (e) { focusLogin(); $('#loginErr').textContent = e.message; }
    return;
  }

  // Litpax Suite ke andar (Admin login): ID/PIN ke bina seedha Admin
  let suiteTok = '';
  try { if (window.parent !== window) suiteTok = sessionStorage.getItem('suite_token') || ''; } catch (e) {}
  if (suiteTok) {   // Suite ke andar hamesha taza suiteLogin: purani saved session (purana sheet / purana PIN) se AUTH → Suite se logout ka loop na bane
    try {
      const r = await api('suiteLogin', { suiteToken: suiteTok });
      if (r && r.ok) { S.token = r.token; store.set('session', { token: r.token }); startApp(r); }
      else { focusLogin(); if (r && r.message) $('#loginErr').textContent = r.message; }
    } catch (e) { focusLogin(); $('#loginErr').textContent = e.message; }
    return;
  }

  if (!(sess && sess.token)) { focusLogin(); return; }
  S.token = sess.token;
  $('#loginView').classList.add('hidden');
  const instant = !!(snap && snap.me);
  if (instant) startApp(snap);
  try {
    const r = await call('init');
    if (!instant) { startApp(r); return; }
    const roleChanged = S.me.id !== r.me.id || S.me.role !== r.me.role;
    applyBoot(r);
    vcSet(vcKey('listTasks', myParams()), r.my);
    if (roleChanged) {
      paintShell();
      S.cacheOnly = true;
      try { route(); } finally { S.cacheOnly = false; }
    } else {
      $('#meName').textContent = S.me.name;
      $('#meRole').textContent = S.me.role + (S.me.dept ? ' · ' + S.me.dept : '');
      rerender();
    }
    setPending(r.pending || 0);
    setNotifs(r);
  } catch (e) {
    if (!S.token) return;                              // session expired: login screen already shown
    if (instant) { toast('Could not connect. Showing last saved data.', false); return; }
    S.token = null; store.del('session');
    $('#appView').classList.add('hidden');
    $('#loginView').classList.remove('hidden');
    $('#loginErr').textContent = e.message;
  }
})();
