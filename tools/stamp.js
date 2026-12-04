#!/usr/bin/env node
/* =============================================================
 * tools/stamp.js — auto cache-version (Ctrl+Shift+R ki zaroorat khatam)
 *   node tools/stamp.js        (repo ke root se)
 * Har .html me apni (local) .js / .css file ke peeche ?v=<file ka hash> laga deta hai.
 *   - File badli → hash badla → browser nayi file laata hai.
 *   - File nahi badli → hash wahi → browser cache se (tez).
 * suite-bridge.js ke andar motion.css / motion.js ka V bhi isi tarah.
 * GitHub Action (stamp.yml) main par har push ke baad ise chala ke commit kar deta hai.
 * Koi npm package nahi chahiye — sirf Node.
 * ============================================================= */
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = path.resolve(__dirname, '..');
const SKIP = new Set(['.git', 'node_modules']);
const rel = f => path.relative(ROOT, f).split(path.sep).join('/');
const hash = buf => crypto.createHash('sha1').update(buf).digest('hex').slice(0, 8);

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP.has(e.name)) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out); else out.push(p);
  }
  return out;
}
const changed = [];
function save(f, before, after) {
  if (before === after) return;
  fs.writeFileSync(f, after);
  changed.push(rel(f));
}

/* 1. suite-bridge.js → motion.css + motion.js ka V (pehle, kyunki iska apna hash HTML me jaata hai) */
const bridge = path.join(ROOT, 'suite-bridge.js');
if (fs.existsSync(bridge)) {
  const mv = hash(Buffer.concat(['motion.css', 'motion.js']
    .map(n => path.join(ROOT, n)).filter(fs.existsSync).map(p => fs.readFileSync(p))));
  const src = fs.readFileSync(bridge, 'utf8');
  save(bridge, src, src.replace(/(V\s*=\s*')\?v=[\w.-]*(')/, `$1?v=${mv}$2`));
}

/* 2. har .html → local js / css refs */
const REF = /(\s(?:src|href)=")([^"#?:]+\.(?:js|css))(?:\?v=[\w.-]*)?(")/g;
for (const f of walk(ROOT).filter(f => f.toLowerCase().endsWith('.html'))) {
  const src = fs.readFileSync(f, 'utf8');
  const out = src.replace(REF, (all, pre, url, post) => {
    if (/^\/\//.test(url)) return all;                       // //cdn… — chhodo
    const target = url.startsWith('/') ? path.join(ROOT, url) : path.resolve(path.dirname(f), url);
    if (!fs.existsSync(target)) return all;                   // missing — check.js pakdega
    return `${pre}${url}?v=${hash(fs.readFileSync(target))}${post}`;
  });
  save(f, src, out);
}

console.log(changed.length ? `Stamp: ${changed.length} file badli\n  ` + changed.join('\n  ') : 'Stamp: sab pehle se theek');
