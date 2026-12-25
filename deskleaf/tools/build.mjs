// Makes the _site folder that gets published. No packages needed: node tools/build.mjs
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
const out = '_site'; rmSync(out, { recursive: true, force: true }); mkdirSync(out);
for (const f of ['index.html', 'site.css', 'site-lang.js', 'site.js', 'sw.js', 'manifest.webmanifest', 'app', 'icons']) cpSync(f, join(out, f), { recursive: true });
const walk = d => readdirSync(d).flatMap(f => statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]);
const all = () => walk(out).map(f => relative(out, f).replaceAll('\\', '/')).filter(f => f !== 'sw.js').sort();
for (const f of all()) if (f.endsWith('.js')) execFileSync(process.execPath, ['--check', join(out, f)]);
const edit = (f, a, b) => { const s = readFileSync(join(out, f), 'utf8'); if (!s.includes(a)) throw Error(f + ' has no ' + a); writeFileSync(join(out, f), s.replace(a, () => b)); };
if (process.env.GITHUB_REPOSITORY) edit('index.html', '__REPO__', process.env.GITHUB_REPOSITORY);
// "file:" only helps a copy opened from a downloaded folder. The website does not need it.
{ const f = join(out, 'app/index.html'), s = readFileSync(f, 'utf8'), t = s.replaceAll(' file:', ''); if (s === t) throw Error('app/index.html: file: not found'); writeFileSync(f, t); }
const sha = f => createHash('sha256').update(readFileSync(join(out, f))).digest('base64');
const id = createHash('sha256').update(all().map(f => f + sha(f)).join()).update(readFileSync('sw.js')).digest('hex').slice(0, 7);
const version = (process.env.BUILD_DATE || new Date().toISOString().slice(0, 10)).replaceAll('-', '.') + '-' + id;
edit('app/js/version.js', "'dev'", JSON.stringify(version));
edit('sw.js', '__VERSION__', version);
edit('sw.js', '/*FILES*/{}', JSON.stringify(Object.fromEntries(all().map(f => [f, 'sha256-' + sha(f)]))));
execFileSync(process.execPath, ['--check', join(out, 'sw.js')]);
console.log('Built version', version, 'with', all().length, 'files');
