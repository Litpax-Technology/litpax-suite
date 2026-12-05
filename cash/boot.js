'use strict';
/* Cash Ledger — Boot · buttons jodna + app start (sabse aakhir me load)
 * Core (cash/core.js) ke helpers use karta hai: $, esc, call, load, act, toast, openModal … */

/* =========================== Wire up =========================== */
$('#loginBtn').onclick = doLogin;
$('#loginId').addEventListener('keydown', e => { if (e.key === 'Enter') doLogin(); });
$('#loginId').addEventListener('input', () => { $('#loginErr').textContent = ''; });
$('#lgBack').onclick = e => { e.preventDefault(); showIdStep(); };
$('#regLink').onclick = e => { e.preventDefault(); showReg(true); };
$('#regBack').onclick = e => { e.preventDefault(); showReg(false); };
$('#regBtn').onclick = doRegister;
$('#regId').addEventListener('keydown', e => { if (e.key === 'Enter') doRegister(); });
$('#pin').addEventListener('keydown', e => { if (e.key === 'Enter') doLogin(); });
$('#pin').addEventListener('input', e => {
  e.target.value = e.target.value.replace(/\D/g, '').slice(0, 4);
  $('#loginErr').textContent = '';
  drawPin();
  if (e.target.value.length === 4) doLogin();              // 4 digits typed: sign in straight away
});
['focus', 'blur', 'keyup', 'click'].forEach(ev => $('#pin').addEventListener(ev, drawPin));
$('#pinEye').onclick = () => {
  const i = $('#pin'), show = i.dataset.reveal !== '1';
  i.dataset.reveal = show ? '1' : '';
  $('#pinEye').classList.toggle('on', show);
  i.focus(); drawPin();
};
$('#logoutBtn').onclick = cashLogout;
$('#refreshBtn').onclick = () => { markStale(); refreshView(); refreshBadge(); };
document.addEventListener('click', e => { if (e.target.closest('[data-close]')) closeModal(); });
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  if (!$('#dialog').classList.contains('hidden')) return;
  if (!$('#modal').classList.contains('hidden')) closeModal();
});

// start after every script (core.js + forms.js + modules/*/*.js) has loaded, so modules are in the nav
document.addEventListener('DOMContentLoaded', function init() {
  const sess = store.get('session');
  // My Space ke andar (Employee login): Emp ID se seedha apna Cash Ledger
  let empTok = '';
  try { if (window.parent !== window && /\/emp\//.test(window.parent.location.pathname)) empTok = sessionStorage.getItem('cash_handoff') || ''; sessionStorage.removeItem('cash_handoff'); } catch (e) {}
  if (empTok) return empSso_(empTok);
  // Litpax Suite ke andar (Admin login): PIN ke bina seedha Owner
  let suiteTok = '';
  try { if (window.parent !== window) suiteTok = sessionStorage.getItem('suite_token') || ''; } catch (e) {}
  if (suiteTok && !(sess && sess.token && sess.me && sess.me.role === 'Owner')) return suiteSso_(suiteTok);
  if (!sess || !sess.token) return showLogin();
  S.token = sess.token; S.me = sess.me;
  const boot = store.get('boot');
  if (boot && boot.me && boot.me.name === sess.me.name) {
    applyStartup(boot); enterApp();
    call('bootstrap', {}, true).then(r => {
      if (!r || !r.ok) return;
      const before = JSON.stringify(S.mods);
      store.set('boot', r); applyStartup(r);
      if (JSON.stringify(S.mods) !== before) { buildNav(); go(S.view, S.params); }   // module access changed
    });
  } else startApp();
});
