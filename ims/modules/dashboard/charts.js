/* IMS — Admin dashboard charts · core.js ke globals use karta hai · index.html me isi order me load */

// ── ADMIN DASHBOARD CHARTS ──
let _reorderChartInst  = null;
let _wipChartInst      = null;
let _categoryChartInst = null;

function renderReorderChart(stocks) {
  const canvas = document.getElementById('reorderChart');
  if (!canvas) return;
  const items = stocks.filter(s => s.status !== 'OK').slice(0, 12);
  if (!items.length) {
    canvas.parentElement.innerHTML = `<div class="empty" style="padding:40px;"><div class="ei">✅</div><div class="et">All stocks healthy!</div><div class="es">No reorder needed</div></div>`;
    return;
  }
  const labels  = items.map(s => s.name.length > 14 ? s.name.slice(0,14)+'…' : s.name);
  const current = items.map(s => s.currentStock);
  const rop     = items.map(s => s.reorderPoint);
  if (_reorderChartInst) _reorderChartInst.destroy();
  _reorderChartInst = new Chart(canvas, {
    type: 'bar',
    data: {
      labels,
      datasets: [
        { label: 'Current Stock', data: current, backgroundColor: items.map(s => s.status === 'Critical' ? 'rgba(220,38,38,.85)' : 'rgba(234,88,12,.85)'), borderRadius: 5, borderSkipped: false },
        { label: 'Reorder Point', data: rop, backgroundColor: 'rgba(37,88,232,.18)', borderColor: 'rgba(37,88,232,.6)', borderWidth: 1.5, borderRadius: 5, borderSkipped: false },
      ]
    },
    options: {
      responsive: true, maintainAspectRatio: true,
      plugins: {
        legend: { position: 'top', labels: { font: { size: 11, family: 'DM Sans' }, boxWidth: 12, padding: 12 } },
        tooltip: { callbacks: { afterBody: (i) => { const s = items[i[0].dataIndex]; return s ? [`Status: ${s.status}`, `Max: ${s.maxL||0}`] : []; } } }
      },
      scales: {
        x: { grid: { display: false }, ticks: { font: { size: 10, family: 'DM Sans' }, maxRotation: 35 } },
        y: { beginAtZero: true, ticks: { font: { size: 10, family: 'DM Sans' } }, grid: { color: 'rgba(0,0,0,.04)' } }
      }
    }
  });
}

function renderWipChart(wipItems) {
  const canvas = document.getElementById('wipChart');
  if (!canvas) return;
  if (!wipItems || !wipItems.length) {
    canvas.parentElement.innerHTML = `<div class="empty" style="padding:40px;"><div class="ei">🏭</div><div class="et">No WIP items</div><div class="es">Nothing in production</div></div>`;
    return;
  }
  const labels = wipItems.map(s => s.name.length > 14 ? s.name.slice(0,14)+'…' : s.name);
  const data   = wipItems.map(s => s.wip);
  if (_wipChartInst) _wipChartInst.destroy();
  _wipChartInst = new Chart(canvas, {
    type: 'bar',
    data: { labels, datasets: [{ label: 'WIP Qty', data, backgroundColor: 'rgba(124,58,237,.8)', borderRadius: 5, borderSkipped: false }] },
    options: {
      responsive: true, maintainAspectRatio: true,
      plugins: {
        legend: { display: false },
        tooltip: { callbacks: { afterBody: (i) => { const s = wipItems[i[0].dataIndex]; return s ? [`Store Stock: ${s.currentStock} ${s.unit||''}`] : []; } } }
      },
      scales: {
        x: { grid: { display: false }, ticks: { font: { size: 10, family: 'DM Sans' }, maxRotation: 35 } },
        y: { beginAtZero: true, ticks: { font: { size: 10, family: 'DM Sans' } }, grid: { color: 'rgba(0,0,0,.04)' } }
      }
    }
  });
}

function renderCategoryChart(stocks) {
  const canvas = document.getElementById('categoryChart');
  if (!canvas || !stocks.length) return;
  const catMap = {};
  stocks.forEach(s => { catMap[s.cat||'Other'] = (catMap[s.cat||'Other']||0) + 1; });
  const labels = Object.keys(catMap);
  const data   = Object.values(catMap);
  const colors = ['rgba(37,88,232,.85)','rgba(16,163,74,.85)','rgba(234,88,12,.85)','rgba(124,58,237,.85)','rgba(220,38,38,.85)','rgba(8,145,178,.85)','rgba(217,119,6,.85)','rgba(107,114,128,.85)'];
  if (_categoryChartInst) _categoryChartInst.destroy();
  _categoryChartInst = new Chart(canvas, {
    type: 'doughnut',
    data: { labels, datasets: [{ data, backgroundColor: colors.slice(0, labels.length), borderWidth: 2, borderColor: '#fff', hoverOffset: 6 }] },
    options: {
      responsive: true, maintainAspectRatio: true,
      plugins: {
        legend: { position: 'bottom', labels: { font: { size: 11, family: 'DM Sans' }, boxWidth: 12, padding: 10 } },
        tooltip: { callbacks: { label: (i) => ` ${i.label}: ${i.raw} items` } }
      }
    }
  });
}
