// Builds app/js/lang/*.js from the tables in lang/. Run "node tools/lang.mjs"; with "check" it only reports problems.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), codes = ['it', 'es', 'de', 'hi', 'ta'], out = Object.fromEntries(codes.map(c => [c, {}])), site = Object.fromEntries(codes.map(c => [c, {}])), bad = [];
const holes = s => (s.match(/\{(?:\d?t?|page|pages|title|date)\}/g) || []).map(x => x.replace(/\d/, '')).sort().join();
for (const f of fs.readdirSync(path.join(root, 'lang')).filter(f => f.endsWith('.txt')).sort()) fs.readFileSync(path.join(root, 'lang', f), 'utf8').split(/\r?\n/).forEach((l, i) => {
  const to = f === 'site.txt' ? site : out; if (!l.trim() || l.startsWith('#')) return; const p = l.split('|').map(x => x.trim()), at = `${f}:${i + 1} `;
  if (p.length !== 6 || p.some(x => !x)) return bad.push(at + 'needs six filled columns'); const [en, ...t] = p;
  if (Object.hasOwn(to.it, en)) bad.push(at + 'appears twice: ' + en);
  t.forEach((x, n) => { if (holes(x) !== holes(en)) bad.push(at + codes[n] + ' has different {} places'); if (/[<>]/.test(x) && !/[<>]/.test(en)) bad.push(at + codes[n] + ' contains markup'); to[codes[n]][en] = x; });
});
const top = "'use strict';\n/* Made by tools/lang.mjs from the tables in lang/. Do not edit here. */\n", files = { 'site-lang.js': top + `const TEXTS = ${JSON.stringify(site, null, 1)};\n` };
for (const c of codes) files[`app/js/lang/${c}.js`] = top + `Lang.load(${JSON.stringify(out[c], null, 1)});\n`;
for (const [n, s] of Object.entries(files)) { const f = path.join(root, n); if (process.argv[2] === 'check') { if (!fs.existsSync(f) || fs.readFileSync(f, 'utf8').replace(/\r/g, '') !== s) bad.push(n + ' is out of date; run node tools/lang.mjs'); } else { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, s); } }
if (bad.length) { console.error(bad.join('\n')); process.exit(1); } console.log(Object.keys(out.it).length + Object.keys(site.it).length + ' texts in ' + codes.length + ' languages');
