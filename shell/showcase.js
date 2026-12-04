'use strict';
/* SUITE SHELL — System showcase (Admin) · shell/core.js ke globals use karta hai · index.html me isi order me load */

  /* ---------------- SYSTEM SHOWCASE — sidebar ke neeche ek button (sirf Admin) → Slide-Show bade player me ---------------- */
  function promoStart() {   // naam purana hi rakha (start/signOut isi ko bulate hain)
    var b = $('#showBtn'), c = SUITE.SHOWCASE;
    if (!b) return;
    var ok = !!(c && c.URL && S.user && (S.user.roles || []).indexOf('Admin') !== -1);
    b.classList.toggle('hidden', !ok);
    b.onclick = ok ? promoOpen : null;
    mascotStart();
  }
  function promoStop() {
    var v = $('#promoView'); if (v) v.remove();
    document.removeEventListener('keydown', promoKey);
    var b = $('#showBtn'); if (b) b.classList.add('hidden');
    mascotStop();
  }
  function promoKey(e) { if (e.key === 'Escape' && $('#promoView') && !document.fullscreenElement) promoClose(); }
  function promoOpen() {
    var c = SUITE.SHOWCASE; if (!c || $('#promoView')) return;
    var v = document.createElement('div');
    v.id = 'promoView'; v.className = 'promo-view'; v.setAttribute('role', 'dialog'); v.setAttribute('aria-modal', 'true'); v.setAttribute('aria-label', 'System Showcase');
    v.innerHTML = '<div class="pv-box"><div class="pv-head"><b>System Showcase</b><span>' +
      '<button type="button" class="pv-btn pv-fs">⛶ Full screen</button>' +
      '<a class="pv-btn" href="' + esc(c.URL) + '" target="_blank" rel="noopener">Open in new tab ↗</a>' +
      '<button type="button" class="pv-btn pv-x" aria-label="Close">×</button></span></div>' +
      '<iframe src="' + esc(c.URL) + '" title="System Showcase" allow="fullscreen; autoplay" allowfullscreen></iframe></div>';
    document.body.appendChild(v);
    requestAnimationFrame(function () { v.classList.add('in'); });
    v.querySelector('.pv-x').onclick = promoClose;
    v.addEventListener('click', function (e) { if (e.target === v) promoClose(); });
    v.querySelector('.pv-fs').onclick = function () { var f = v.querySelector('iframe'); (f.requestFullscreen || f.webkitRequestFullscreen || function () {}).call(f); };
    document.addEventListener('keydown', promoKey);
    v.querySelector('.pv-x').focus();
  }
  function promoClose() {
    var v = $('#promoView'); if (!v) return;
    document.removeEventListener('keydown', promoKey);
    v.classList.remove('in'); setTimeout(function () { v.remove(); }, 250);
  }
