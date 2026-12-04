/* ERP — Apps launcher menu · core.js ke globals (user, API, nav…) use karta hai · erp/app.html me isi order me load */

// ========== APPS LAUNCHER (mobile tap + bahar click pe band) ==========
function toggleAppsMenu(e) {
  e.stopPropagation();
  document.getElementById('appsMenu')?.classList.toggle('open');
}
document.addEventListener('click', e => {
  const m = document.getElementById('appsMenu');
  if (m && !m.contains(e.target)) m.classList.remove('open');
});
