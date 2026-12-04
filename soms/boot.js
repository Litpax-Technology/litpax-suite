/* SOMS — Sidebar (mobile) + init · core.js ke globals use karta hai · index.html me isi order me load */

/* =========================================================
 *  SIDEBAR (mobile)
 * ========================================================= */
function openSidebar(){ $('#sidebar').classList.add('show'); $('#sidebarOverlay').classList.add('show'); }
function closeSidebar(){ $('#sidebar').classList.remove('show'); $('#sidebarOverlay').classList.remove('show'); }

/* =========================================================
 *  INIT
 * ========================================================= */
function init(){
  $('#loginBtn').addEventListener('click', doLogin);
  $('#pinInput').addEventListener('keydown', e=>{ if(e.key==='Enter') doLogin(); });
  $('#logoutBtn').addEventListener('click', ()=>{ try{ sessionStorage.removeItem('sms_session'); }catch(e){} location.href = '../ims/index.html'; });
  $('#refreshBtn').addEventListener('click', refresh);
  $('#poSearch').addEventListener('input', poSearch);
  $('#poSearch').addEventListener('keydown', poSearchEnter);
  document.addEventListener('click', e=>{ if(!e.target.closest('.po-search')){ const b=$('#poSearchResults'); if(b) b.classList.remove('show'); } });
  $('#modalClose').addEventListener('click', closeModal);
  $('#hamburger').addEventListener('click', openSidebar);
  $('#sidebarOverlay').addEventListener('click', closeSidebar);
  $$('.nav-item').forEach(n=>n.addEventListener('click', ()=>switchView(n.dataset.view)));
  document.addEventListener('keydown', e=>{ if(e.key==='Escape'){ closeModal(); closeDiary(); } });
  setupDiaryUI();

  // Session restore — reload pe logout na ho
  let saved=null;
  try{ saved = JSON.parse(sessionStorage.getItem('sms_session')||'null'); }catch(e){}
  if(saved && saved.token){
    resumeSession(saved);
    return;
  }

  const urlPin = new URLSearchParams(location.search).get('pin');
  if(urlPin){
    $('#pinInput').value = urlPin;
    history.replaceState(null, '', location.pathname);   // URL se ?pin hata do
    doLogin();                                   // PIN screen skip
  }else{
    setTimeout(()=>$('#pinInput').focus(), 300); // direct khola to normal
  }
}
document.addEventListener('DOMContentLoaded', init);
