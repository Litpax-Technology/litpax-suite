'use strict';
/* TASKS — Navigation · core.js ke globals use karta hai · index.html me isi order me load */

/* =================================================================
   Navigation
   ================================================================= */
function buildNav() {
  $('#nav').innerHTML = NAV.filter(n => n.roles.includes(S.me.role) && !n.hide).map(n => n.sec
    ? `<div class="nav-sec">${esc(n.sec)}</div>`
    : `<a class="nav-item" data-id="${n.id}" href="#${n.id}">${IC[n.id]}<span>${esc(S.me.role === 'Member' && n.memberLabel ? n.memberLabel : n.label)}</span>
       ${n.id === 'approvals' ? '<span class="nav-badge hidden">0</span>' : ''}</a>`).join('');
}

const VIEWS = {
  home: (...a) => viewHome(...a), my: (...a) => viewMy(...a), board: (...a) => viewBoard(...a), tasks: (...a) => viewTasks(...a), approvals: (...a) => viewApprovals(...a), meeting: (...a) => viewMeeting(...a),
  templates: (...a) => viewTemplates(...a), checklist: (...a) => viewChecklist(...a), clsetup: (...a) => viewClSetup(...a), projects: (...a) => viewProjects(...a), users: (...a) => viewUsers(...a), settings: (...a) => viewSettings(...a)
};

function route() {
  if (!S.me) return;
  const landing = isMgr() ? 'home' : 'my';               // Admin/Manager start on Home, Members on My Tasks
  let id = location.hash.replace('#', '') || landing;
  const n = NAV.find(x => x.id === id);
  if (!n || !n.roles.includes(S.me.role)) id = landing;
  S.view = id;
  const navId = id === 'board' ? 'my' : id;              // Board lives under My Tasks
  $$('#nav .nav-item').forEach(a => a.classList.toggle('active', a.dataset.id === navId));
  closeSidebar();
  const page = $('#page');
  page.style.animation = 'none'; void page.offsetWidth; page.style.animation = '';
  S.silent = false;
  VIEWS[id]();
}
/** After a save: fetch fresh data for the current screen, keeping it on screen meanwhile (no skeleton flash). */
function refresh() {
  if (!S.me) return Promise.resolve();
  S.mutGen++; S.silent = true; S.fresh = true;
  let p;
  try { p = VIEWS[S.view](); } finally { S.fresh = false; setTimeout(() => { S.silent = false; }, 0); }
  return Promise.resolve(p);
}

/** Refresh button: fresh data for this screen + badge/users in parallel. */
async function manualRefresh() {
  const b = $('#refreshBtn');
  if (!S.me || b.classList.contains('spin')) return;
  b.classList.add('spin');
  try {
    await Promise.all([
      refresh(),
      call('init').then(r => { applyBoot(r); vcSet(vcKey('listTasks', myParams()), r.my); setPending(r.pending || 0); setNotifs(r); }).catch(() => {})
    ]);
    toast('Updated');
  } finally { b.classList.remove('spin'); }
}

function closeSidebar() { $('#sidebar').classList.remove('open'); $('#scrim').classList.remove('show'); }
