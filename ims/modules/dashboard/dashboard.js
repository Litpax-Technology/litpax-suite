/* IMS — Admin dashboard · core.js ke globals use karta hai · index.html me isi order me load */

// ── DASHBOARD (ADMIN) ──
async function migrateCategories() {
  try {
    const r = await api('migrateCategories');
    toast(`✓ ${r.message} — reloading the page`, 'ok');
    setTimeout(() => location.reload(), 1500);
  } catch(e) { toast(e.message, 'err'); }
}

async function loadDash() {
  const now = new Date();
  const hr = now.getHours();
  const greeting = hr < 12 ? 'Good morning' : hr < 17 ? 'Good afternoon' : 'Good evening';
  const greetEl = document.getElementById('dash-greeting');
  if (greetEl) {
    const rname = _currentRole ? ROLES[_currentRole].name : 'Admin';
    greetEl.textContent = `${greeting}, ${rname} 👋`;
  }
  setEl('dash-date', now.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }));
  try {
    const d = await api('getDashboard');
    _stocks = d.stocks || [];
    setEl('s-total', d.totalItems || 0);
    setEl('s-ro',    d.reorderCount || 0);
    setEl('s-wip',   (d.wipItems||[]).length || 0);

    const nb = document.getElementById('nb');
    if (nb) { nb.style.display = d.reorderCount > 0 ? 'inline' : 'none'; nb.textContent = d.reorderCount; }
    const nbi = document.getElementById('nb-indent');
    if (nbi) { nbi.style.display = d.pendingIndents > 0 ? 'inline' : 'none'; nbi.textContent = d.pendingIndents; }
    const nbr = document.getElementById('nb-req');
    if (nbr) { nbr.style.display = d.pendingRequests > 0 ? 'inline' : 'none'; nbr.textContent = d.pendingRequests; }

    loadSbActivity();
    renderReorderChart(d.stocks || []);
    renderWipChart(d.wipItems || []);
    renderCategoryChart(d.stocks || []);

    setDot('ok', 'Connected');
  } catch(e) {
    toast(e.message, 'err');
    setDot('err', 'Error');
  }
}
