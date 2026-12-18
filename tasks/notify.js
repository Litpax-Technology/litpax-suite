'use strict';
/* TASKS — @Tags + notifications · core.js ke globals use karta hai · index.html me isi order me load */

/* =================================================================
   @Tags + Notifications (bell)
   ================================================================= */
/** Comment text with "@Full Name" tags highlighted (longest names first). */
function renderMentions(text) {
  let html = esc(text);
  S.users.slice().sort((a, b) => String(b.Name).length - String(a.Name).length).forEach(u => {
    const tag = '@' + esc(u.Name);
    if (html.indexOf(tag) !== -1) html = html.split(tag).join('\u0001' + u.UserID + '\u0002');
  });
  return html.replace(/\u0001([^\u0002]*)\u0002/g, (m, id) => `<span class="mention">@${esc(userName(id))}</span>`);
}

/** Typing "@" in a textarea opens an employee list; pick with click, Enter or Tab. */
function attachMention(ta) {
  const box = document.createElement('div');
  box.className = 'mention-box hidden';
  ta.parentNode.appendChild(box);
  let list = [], idx = 0, start = -1;
  const close = () => { box.classList.add('hidden'); start = -1; list = []; };
  const draw = () => {
    box.innerHTML = list.map((u, i) => `<div class="mention-opt ${i === idx ? 'on' : ''}" data-i="${i}">
      <div class="avatar">${esc(initials(u.Name))}</div><div><div>${esc(u.Name)}</div><div class="faint small">${esc(u.Department || u.Role)}</div></div></div>`).join('');
    box.classList.toggle('hidden', !list.length);
  };
  const pick = u => {
    const caret = ta.selectionStart, ins = '@' + u.Name + ' ';
    ta.value = ta.value.slice(0, start) + ins + ta.value.slice(caret);
    const pos = start + ins.length;
    ta.focus(); ta.setSelectionRange(pos, pos);
    close();
  };
  ta.addEventListener('input', () => {
    const before = ta.value.slice(0, ta.selectionStart);
    const at = before.lastIndexOf('@');
    if (at === -1 || (at > 0 && !/\s/.test(before[at - 1]))) return close();
    const q = before.slice(at + 1).toLowerCase();
    if (q.length > 30 || q.indexOf('\n') !== -1) return close();
    list = S.users.filter(u => u.UserID !== S.me.id && String(u.Name).toLowerCase().indexOf(q) !== -1).slice(0, 8);
    start = at; idx = 0; draw();
  });
  ta.addEventListener('keydown', e => {
    if (box.classList.contains('hidden') || !list.length) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); idx = (idx + 1) % list.length; draw(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); idx = (idx - 1 + list.length) % list.length; draw(); }
    else if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); pick(list[idx]); }
    else if (e.key === 'Escape') { e.stopPropagation(); close(); }
  });
  box.addEventListener('mousedown', e => {
    const o = e.target.closest('[data-i]');
    if (o) { e.preventDefault(); pick(list[Number(o.dataset.i)]); }
  });
  ta.addEventListener('blur', () => setTimeout(close, 150));
}

const notifVerb = n => n.Type === 'assign' ? ' assigned you' : ' tagged you in';

function setUnread(n) {
  S.unread = n || 0;
  try { if (window.parent !== window) window.parent.postMessage({ source: 'litpax-suite', type: 'app-badge', app: 'tasks', n: S.unread }, location.origin); } catch (e) {}   // Suite sidebar badge turant
  const b = $('#bellCount');
  b.textContent = S.unread > 9 ? '9+' : S.unread;
  b.classList.toggle('hidden', !S.unread);
}
/** Apply notifications from init / poll; toast when a new tag arrives. */
function setNotifs(r) {
  if (!r || r.notifs === undefined) return;
  const before = S.unread, wasLoaded = S.notifsLoaded;
  S.notifs = r.notifs || r.rows || [];
  S.notifsLoaded = true;
  setUnread(r.unread);
  if (wasLoaded && S.unread > before && S.notifs[0]) toast(userName(S.notifs[0].FromUser) + notifVerb(S.notifs[0]) + ' "' + S.notifs[0].TaskTitle + '"');
  if (!$('#bellPanel').classList.contains('hidden')) drawBell();
}
async function pollNotifs() {
  if (!S.me || document.hidden) return;
  try { const r = await call('listNotifs'); setNotifs({ notifs: r.rows, unread: r.unread }); } catch (e) {}
}
function startNotifPoll() { stopNotifPoll(); S.notifTimer = setInterval(pollNotifs, 60000); }
function stopNotifPoll() { if (S.notifTimer) clearInterval(S.notifTimer); S.notifTimer = null; }

function drawBell() {
  const rows = S.notifs || [];
  $('#bellPanel').innerHTML = `
    <div class="bell-head"><span>Notifications</span>${S.unread ? '<button class="link-btn" id="bellAll" type="button">Mark all read</button>' : ''}</div>
    <div class="bell-list">${rows.length ? rows.map(n => `
      <div class="notif ${String(n.Read).toUpperCase() === 'TRUE' ? '' : 'unread'}" data-n="${esc(n.NotifID)}" data-t="${esc(n.TaskID)}">
        <span class="notif-dot"></span>
        <div class="notif-body">
          <div><b>${esc(userName(n.FromUser))}</b>${esc(notifVerb(n))} <b>${esc(n.TaskTitle)}</b></div>
          <div class="notif-msg">${renderMentions(n.Message)}</div>
          <div class="notif-time">${esc(niceDateTime(n.CreatedAt))}</div>
        </div>
      </div>`).join('') : `<div class="empty small">${S.notifsLoaded ? 'No notifications yet. When someone tags you with @, it shows here.' : 'Loading…'}</div>`}
    </div>`;
}
function toggleBell(e) {
  e.stopPropagation();
  const p = $('#bellPanel');
  if (!p.classList.contains('hidden')) { p.classList.add('hidden'); return; }
  drawBell();
  p.classList.remove('hidden');
  pollNotifs();
}
async function markNotifs(ids) {
  let changed = 0;
  S.notifs.forEach(n => {
    if ((!ids || ids.indexOf(n.NotifID) !== -1) && String(n.Read).toUpperCase() !== 'TRUE') { n.Read = 'TRUE'; changed++; }
  });
  setUnread(ids ? Math.max(0, S.unread - changed) : 0);
  if (!$('#bellPanel').classList.contains('hidden')) drawBell();
  try {
    const r = await call('markNotifsRead', ids ? { ids: JSON.stringify(ids), reqId: newReqId() } : { reqId: newReqId() });
    setUnread(r.unread);
  } catch (e) {}
}
function onBellClick(e) {
  e.stopPropagation();
  if (e.target.closest('#bellAll')) { markNotifs(null); return; }
  const n = e.target.closest('.notif');
  if (!n) return;
  $('#bellPanel').classList.add('hidden');
  if (n.classList.contains('unread')) markNotifs([n.dataset.n]);
  openTask(n.dataset.t);
}
