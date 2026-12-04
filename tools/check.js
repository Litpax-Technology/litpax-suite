#!/usr/bin/env node
/* =============================================================
 * tools/check.js — Suite ki galtiyan live hone se pehle pakdo
 *   node tools/check.js          (repo ke root se)
 * ERROR (laal, push fail): JS syntax, chhoot gayi "// BEFORE" paste line, HTML me missing file,
 *   config.js me PASTE_ URL, kharab JSON, registry.json galat, module me "logout" naam ka function.
 * WARN (peela, sirf suchna): "// AFTER" line, 800+ line ki file, .gs me delete/clear wale calls.
 * Koi npm package nahi chahiye — sirf Node.
 * ============================================================= */
'use strict';
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const SKIP = new Set(['.git', 'node_modules', 'assets']);
const MAX_LINES = 800;
const errors = [], warns = [];
const rel = f => path.relative(ROOT, f).split(path.sep).join('/');

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP.has(e.name)) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out); else out.push(p);
  }
  return out;
}
const files = walk(ROOT);
const ext = (f, x) => f.toLowerCase().endsWith(x);

/* 1. JS: syntax + chhoot gayi paste lines + module me logout */
for (const f of files.filter(f => ext(f, '.js'))) {
  try { execFileSync(process.execPath, ['--check', f], { stdio: 'pipe' }); }
  catch (e) { errors.push(`${rel(f)}: syntax error\n    ${String(e.stderr || e.message).split('\n').slice(0, 4).join('\n    ')}`); }
  const lines = fs.readFileSync(f, 'utf8').split('\n');
  lines.forEach((ln, i) => {
    const t = ln.trim();
    if (/^\/\/\s*BEFORE\b/.test(t)) errors.push(`${rel(f)}:${i + 1}: "// BEFORE" line chhoot gayi (paste ki galti) — hatao`);
    else if (/^\/\/\s*AFTER\s*$/.test(t)) warns.push(`${rel(f)}:${i + 1}: "// AFTER" comment pada hai (nuksaan nahi, saaf kar sakte ho)`);
  });
  if (lines.length > MAX_LINES) warns.push(`${rel(f)}: ${lines.length} lines (${MAX_LINES} se badi — modules me todna hai)`);
  if (/\/modules\//.test(rel(f)) && /\bfunction\s+logout\s*\(/.test(lines.join('\n')))
    errors.push(`${rel(f)}: module me "logout" naam ka function — suite-bridge isko le leta hai, naam badlo`);
}

/* 2. HTML: local js / css / json file maujood hai? */
for (const f of files.filter(f => ext(f, '.html'))) {
  const html = fs.readFileSync(f, 'utf8'), dir = path.dirname(f);
  const re = /(?:src|href)\s*=\s*["']([^"'#?]+?\.(?:js|css|json))(?:[?#][^"']*)?["']/gi;
  let m;
  while ((m = re.exec(html))) {
    const ref = m[1];
    if (/^(https?:)?\/\//i.test(ref) || ref.startsWith('data:')) continue;
    const p = ref.startsWith('/') ? path.join(ROOT, ref) : path.join(dir, ref);
    if (!fs.existsSync(p)) errors.push(`${rel(f)}: "${ref}" file nahi mili`);
  }
}

/* 3. config.js me koi URL khaali to nahi */
const cfg = path.join(ROOT, 'config.js');
if (fs.existsSync(cfg)) {
  fs.readFileSync(cfg, 'utf8').split('\n').forEach((ln, i) => {
    if (/['"]PASTE_/.test(ln)) errors.push(`config.js:${i + 1}: URL abhi bhi PASTE_ hai`);
  });
}

/* 4. JSON files sahi hain */
for (const f of files.filter(f => ext(f, '.json'))) {
  try { JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { errors.push(`${rel(f)}: JSON kharab — ${e.message}`); }
}

/* 5. registry.json: har app ka folder ho, module keys duplicate na hon, team defaults me sirf asli modules */
const regF = path.join(ROOT, 'registry.json');
if (fs.existsSync(regF)) {
  let reg = null;
  try { reg = JSON.parse(fs.readFileSync(regF, 'utf8')); } catch (e) { /* upar pakda gaya */ }
  if (reg && reg.apps) {
    for (const [app, a] of Object.entries(reg.apps)) {
      if (!a.folder || !fs.existsSync(path.join(ROOT, a.folder))) errors.push(`registry.json: ${app} ka folder "${a.folder}" nahi mila`);
      const keys = (a.modules || []).map(m => m.key), seen = new Set();
      keys.forEach(k => { if (seen.has(k)) errors.push(`registry.json: ${app} me module "${k}" do baar`); seen.add(k); });
      for (const [team, list] of Object.entries(a.teams || {}))
        (list || []).filter(k => !seen.has(k)).forEach(k => errors.push(`registry.json: ${app} → ${team} me "${k}" module list me nahi hai`));
    }
  } else if (reg) errors.push('registry.json: "apps" nahi mila');
}

/* 6. GAS files (.gs) — data delete karne wale calls par nazar */
for (const f of files.filter(f => ext(f, '.gs'))) {
  fs.readFileSync(f, 'utf8').split('\n').forEach((ln, i) => {
    if (/\.(deleteRow|deleteRows|deleteSheet|clearContent|clear)\s*\(/.test(ln)) warns.push(`${rel(f)}:${i + 1}: data hatane wala call — dhyaan se`);
  });
}

/* report */
const C = process.stdout.isTTY ? { r: '\x1b[31m', y: '\x1b[33m', g: '\x1b[32m', x: '\x1b[0m' } : { r: '', y: '', g: '', x: '' };
if (warns.length) { console.log(`${C.y}WARN (${warns.length})${C.x}`); warns.forEach(w => console.log('  - ' + w)); }
if (errors.length) {
  console.log(`${C.r}ERROR (${errors.length})${C.x}`); errors.forEach(e => console.log('  - ' + e));
  console.log(`${C.r}✗ Check fail — upar ki galtiyan theek karo${C.x}`);
  process.exit(1);
}
console.log(`${C.g}✓ Sab theek — ${files.filter(f => ext(f, '.js')).length} JS, ${files.filter(f => ext(f, '.html')).length} HTML files check hui${C.x}`);
