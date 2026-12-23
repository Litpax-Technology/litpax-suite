/* ERP — Model ke saath Category + Chemistry (Master sheet → Models tab se, orders.js ka masterModels)
 * modelMeta(code) → "Inverter · LFP"   ·   modelSub(code) → model ke neeche chhoti line (HTML)
 * Sirf dikhane ke liye — kahin save nahi hota. Master me category badli to yahan bhi nayi dikhegi. */
function modelInfo(code) {
  const k = String(code || '').trim().toLowerCase();
  if (!k || typeof masterModels === 'undefined' || !masterModels.length) return null;
  return masterModels.find(m => String(m.code || '').trim().toLowerCase() === k) || null;
}
function modelMeta(code) {
  const m = modelInfo(code);
  return m ? [m.category, m.chemistry].filter(Boolean).join(' · ') : '';
}
function modelSub(code) {
  const t = modelMeta(code);
  return t ? `<div style="font-size:11px;color:var(--muted,#888);font-weight:500;line-height:1.3;">${t.replace(/[<>&]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' }[c]))}</div>` : '';
}
// app khulte hi ek baar list le aao (server pe 5 min cache)
try { if (typeof loadMasterModels === 'function') loadMasterModels(); } catch (e) {}
