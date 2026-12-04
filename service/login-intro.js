/* SERVICE — Login intro animation · core.js ke globals use karta hai · index.html me isi order me load */

/* ---------- LOGIN INTRO — technician story; the login card comes out of the battery ---------- */
(function () {
  const root = document.documentElement;
  if (!root.classList.contains('play-intro')) return;

  const card = document.querySelector('.login-card'), mouth = document.querySelector('.ws-mouth');
  try { localStorage.setItem('hub_intro_at', String(Date.now())); } catch (e) {}
  const timers = [];
  let ended = false;

  // start the card inside the open battery, then fly it to its real place
  function fly() {
    if (!card) return;
    const m = mouth ? mouth.getBoundingClientRect() : null, c = card.getBoundingClientRect();
    const ok = m && m.width > 0;
    const ox = ok ? m.left + m.width / 2 : c.left + c.width / 2;
    const oy = ok ? m.top + m.height / 2 : c.top + c.height / 2;
    card.style.setProperty('--dx', Math.round(ox - (c.left + c.width / 2)) + 'px');
    card.style.setProperty('--dy', Math.round(oy - (c.top + c.height / 2)) + 'px');
    card.classList.add('card-start');
    void card.offsetWidth; // apply the start position before animating
    card.classList.add('card-out');
  }
  function end() {
    if (ended) return;
    ended = true;
    timers.forEach(clearTimeout);
    root.classList.remove('play-intro', 'intro-reveal');
    if (card) {
      card.classList.remove('card-start', 'card-out');
      card.style.removeProperty('--dx'); card.style.removeProperty('--dy');
    }
    document.removeEventListener('click', end, true);
    window.removeEventListener('keydown', end);
  }

  timers.push(setTimeout(fly, 5900));
  timers.push(setTimeout(() => root.classList.add('intro-reveal'), 9000));
  timers.push(setTimeout(end, 10400));
  document.addEventListener('click', end, true);
  window.addEventListener('keydown', end);
})();
