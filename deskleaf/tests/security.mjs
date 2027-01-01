// Attacks the built site (_site) with hostile documents in a real browser. No packages needed: node tests/security.mjs
// The browser's own protection (the CSP) is switched off for most checks, so the app's code has to hold on its own.
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join, normalize } from 'node:path';
const ROOT = process.argv[2] || '_site', sleep = ms => new Promise(r => setTimeout(r, ms));
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const server = createServer((q, r) => {
  let p = normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (/[\\/]$/.test(p)) p += 'index.html';
  if (p.includes('frame-test')) return r.writeHead(200, { 'content-type': 'text/html' }).end('<iframe src="/app/"></iframe>');
  const f = join(ROOT, p); if (!existsSync(f)) return r.writeHead(404).end(); r.writeHead(200, { 'content-type': MIME[extname(f)] || 'application/octet-stream' }).end(readFileSync(f));
});
await new Promise(r => server.listen(0, '127.0.0.1', r)); const BASE = `http://localhost:${server.address().port}/`;
const exe = [process.env.BROWSER_PATH, 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/microsoft-edge', '/usr/bin/chromium', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(f => f && existsSync(f));
if (!exe) throw Error('No Chrome or Edge found. Set BROWSER_PATH.');
const prof = mkdtempSync(join(tmpdir(), 'deskleaf-')), proc = spawn(exe, ['--headless=new', '--remote-debugging-port=0', '--user-data-dir=' + prof, '--no-first-run', '--window-size=1300,900', ...process.env.CI ? ['--no-sandbox'] : [], 'about:blank'], { stdio: 'ignore' });
let port; for (let i = 0; !port; i++) { try { port = readFileSync(join(prof, 'DevToolsActivePort'), 'utf8').split('\n')[0]; } catch { } if (i > 300) throw Error('The browser did not start'); await sleep(100); }
let page; while (!page) { page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json().catch(() => [])).find(t => t.type === 'page'); if (!page) await sleep(100); }
const ws = new WebSocket(page.webSocketDebuggerUrl), wait = new Map(); await new Promise(r => { ws.onopen = r; }); let n = 0;
ws.onmessage = m => { const d = JSON.parse(m.data), w = wait.get(d.id); if (w) { wait.delete(d.id); d.error ? w[1](Error(d.error.message)) : w[0](d.result); } };
const send = (method, params = {}) => new Promise((a, b) => { wait.set(++n, [a, b]); ws.send(JSON.stringify({ id: n, method, params })); });
const ev = async (f, ...a) => { const r = await send('Runtime.evaluate', { expression: typeof f === 'function' ? `(${f})(...${JSON.stringify(a)})` : f, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
const until = async (f, ms = 15000) => { for (const t = Date.now(); ;) { if (await ev(f).catch(() => 0)) return; if (Date.now() - t > ms) throw Error('Timed out: ' + f); await sleep(50); } };
const HOME = 'typeof Shell==="object"&&!!document.querySelector(".starts")', go = async (u, w = HOME) => { await send('Page.navigate', { url: BASE + u }); await until(w); };
let pass = 0, fail = 0; const ok = (name, good, info) => { good ? pass++ : fail++; console.log(good ? 'ok   ' : 'FAIL ', name, good ? '' : JSON.stringify(info ?? '').slice(0, 1500)); };
const killer = setTimeout(() => { console.log('FAIL  took too long'); proc.kill(); process.exit(1); }, 240000);
try {
  await send('Page.enable'); await send('Page.setBypassCSP', { enabled: true }); await go('app/');
  ok('test setup: the browser protection really is off', await ev(async () => { const d = document.createElement('div'); d.innerHTML = '<img src=x onerror="window.probe=1">'; await new Promise(r => setTimeout(r, 300)); return window.probe === 1; }));
  // Put an attack into every single field of a rich document of each kind, one kind of field at a time.
  const res = await ev(async () => {
    const PAY = ['"><img src=x onerror="window.pwn=1" class="bad"><b class="bad">', '\'"/></style></title></textarea><svg onload="window.pwn=2" class="bad"></svg>', 'red;}</style><img src=x onerror="window.pwn=3" class="bad">'];
    const chart = { type: 'column', title: 'T', cats: ['a', 'b'], series: [{ name: 's', vals: [1, 2] }, { name: 'q', vals: [3, 1] }], legend: true, bg: '#ffffff', text: '#111111', colors: ['#112233'] };
    const px = 'data:image/gif;base64,R0lGODlhAQABAAAAACw=';
    const ppt = () => { const d = Apps.ppt.templates[1].make(), base = { x: 10, y: 10, w: 200, h: 100, r: 5, op: .9 }; d.slides[0].els.push({ ...base, id: 'aa', t: 'sp', g: 'rect', html: '<p>x</p>', fs: 18, color: '#111111', font: 'Arial', fill: '#ff0000', line: '#00ff00', lw: 2, dash: 1, al: 'left', va: 't', pad: 4, lh: 1.2, sh: 1 }, { ...base, id: 'bb', t: 'line', line: '#ff0000', lw: 3, a1: 1, a2: 1, dash: 1 }, { ...base, id: 'cc', t: 'img', src: px, alt: 'x', rd: 3, fit: 'fill' }, { ...base, id: 'dd', t: 'chart', sp: structuredClone(chart) }, { ...base, id: 'ee', t: 'table', hd: 1, fs: 14, color: '#111111', font: 'Arial', cols: [.5, .5], rows: [[{ h: 'a', bg: '#eeeeee' }, { h: 'b' }], [{ h: 'c' }, { h: 'd' }]] }); d.slides[0].bg = { img: px }; d.slides[0].notes = 'n'; d.theme.deco = [[0, 0, 10, 10, '@a1']]; return d; };
    const make = { word: () => { const d = Apps.word.templates[3].make(); d.watermark = 'w'; d.header = { t: 'h', al: 'left' }; d.footer = { t: 'f', al: 'left' }; return d; }, excel: () => Apps.excel.templates[1].make(), ppt };
    const leaves = (o, p = [], out = new Map()) => { for (const k of Object.keys(o)) { const v = o[k]; if (v && typeof v === 'object') leaves(v, [...p, k], out); else { const id = [...p, k].map(x => /^\d+$/.test(x) ? '#' : x).join('.'); if (!out.has(id)) out.set(id, []); out.get(id).push([o, k]); } } return out; };
    const out = { tried: 0, bad: [], hung: [] };
    for (const app in make) for (const field of leaves(make[app]()).keys()) for (const p of PAY) {
      const doc = structuredClone(make[app]()); for (const [o, k] of leaves(doc).get(field)) o[k] = p;
      const m = { id: uid(), app, name: p, mod: 1 }; out.tried++;
      try { Shell.mount(m, doc); if (app === 'ppt') Shell.app._t?.start(0); } catch (e) { out.hung.push(app + ' ' + field + ': ' + e.message); }
      await new Promise(r => setTimeout(r, 6));
      if (window.pwn || document.querySelector('.bad,#app [onerror],#app [onload],.show [onerror]')) { out.bad.push(app + ' ' + field + (window.pwn ? ' ran code' : '')); window.pwn = 0; }
      document.querySelectorAll('.show').forEach(e => e.remove()); try { Shell._d = false; Shell.app?.destroy?.(); } catch { } Shell.app = null; $('#app').replaceChildren(); document.querySelectorAll('.bad').forEach(e => e.remove());
    }
    return out;
  });
  ok(`${res.tried} hostile documents: nothing ran and nothing was injected`, res.tried > 300 && !res.bad.length, [...new Set(res.bad)]); ok('hostile documents never break the page', !res.hung.length, res.hung);
  // hostile rich text, web pages and pasted content
  const html = await ev(async () => {
    const L = ['<img src=x onerror=pwn=1>', '<svg><script>pwn=1</script></svg>', '<svg/onload=pwn=1>', '<math><mtext><table><mglyph><style><!--</style><img title="--&gt;&lt;img src=x onerror=pwn=1&gt;">', '<a href="java\tscript:pwn=1">x</a>', '<a href=" javascript:pwn=1">x</a>', '<iframe srcdoc="<script>parent.pwn=1</script>"></iframe>', '<form action=//evil><input name=a><button>', '<noscript><p title="</noscript><img src=x onerror=pwn=1>">', '<xmp><p title="</xmp><img src=x onerror=pwn=1>">', '<p style="background:url(//evil/x)">', '<img src="//evil/track.png">', '<base href=//evil>', '<meta http-equiv=refresh content="0;url=//evil">', '<template><img src=x onerror=pwn=1></template>', '<plaintext><img src=x onerror=pwn=1>', '<details open ontoggle=pwn=1>x</details>', '<p id="app">x</p><p id="print">y</p>'], bad = [];
    for (const f of [false, true]) for (const x of L) { const d = document.createElement('div'); d.innerHTML = sanitize(sanitize(x, f), f); document.body.append(d); await new Promise(r => setTimeout(r, 15)); if (window.pwn || d.querySelector('script,iframe,form,input,base,meta,svg,math,style,template,#app,#print,[href*="script"],[src^="//"]') || [...d.querySelectorAll('*')].some(e => [...e.attributes].some(a => /^on/.test(a.name) || /url\(/.test(a.value)))) bad.push(x + ' => ' + d.innerHTML); window.pwn = 0; d.remove(); } return bad;
  });
  ok('hostile rich text is cleaned', !html.length, html);
  // files made to use up memory or time
  const bomb = await ev(async () => {
    const old = Zip.MAX; Zip.MAX = 5e6; const z = await Zip.write({ 'word/document.xml': 'a'.repeat(3e6), 'b.xml': 'a'.repeat(3e6) }), out = { size: z.size }; const buf = await z.arrayBuffer();
    try { await Zip.read(buf); out.err = 'opened'; } catch (e) { out.err = e.message; } Zip.MAX = old; out.fine = Object.keys((await Zip.read(buf)).f).length; return out;
  });
  ok('a file that unpacks to a huge size is refused', bomb.err.includes('far more data') && bomb.fine === 2, bomb);
  const t0 = Date.now(); const big = await ev(async () => {
    const S = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"', R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
    const f = { '_rels/.rels': rootRels('xl/workbook.xml'), 'xl/workbook.xml': `<workbook ${S} xmlns:r="${R}"><sheets><sheet name="A" sheetId="1" r:id="rId1"/></sheets></workbook>`, 'xl/_rels/workbook.xml.rels': relsXml([{ id: 'rId1', type: 'worksheet', t: 'worksheets/sheet1.xml' }]), 'xl/worksheets/sheet1.xml': `<worksheet ${S}><sheetData><row r="1"><c r="A1"><f t="array" ref="A1:XFD1048576">1+1</f></c><c r="B1"><v>7</v></c></row></sheetData></worksheet>` };
    const d = await readXlsx(await (await Zip.write(f)).arrayBuffer()); return d.sheets.length;
  });
  ok('a spreadsheet with an enormous range opens quickly', big === 1 && Date.now() - t0 < 5000, [big, Date.now() - t0]);
  ok('odd app names in a backup are ignored', await ev(async () => { const n = (await DB.list()).length; await Shell.restore(new File([JSON.stringify({ trio: 1, docs: ['constructor', '__proto__', 'toString'].map(app => ({ meta: { app, name: 'x' }, data: { a: 1 } })) })], 'b.json')); return (await DB.list()).length === n; }));
  // ordinary documents still open, with the browser protection back on
  await send('Page.setBypassCSP', { enabled: false }); await go('app/?normal');
  for (const a of ['word', 'excel', 'ppt']) { const r = await ev(async a => { const out = []; for (const t of Apps[a].templates) { const d = t.make(), before = JSON.stringify(d); scrub(d); if (JSON.stringify(d) !== before) out.push(t.name + ' was changed'); const m = { id: uid(), app: a, name: 'T', mod: 1 }; Shell.mount(m, d); if (!Shell.app) { out.push(t.name + ' did not open'); continue; } const b = await (await Shell.app.exports[0].make()).arrayBuffer(); const ext = Shell.app.exports[0].ext; const back = await Apps[a].opens[ext](b, 'T'); const k = JSON.stringify(back); scrub(back); if (JSON.stringify(back) !== k) out.push(t.name + ' changed after reopening'); Shell._d = false; Shell.app.destroy?.(); Shell.app = null; } return out; }, a); ok('normal ' + a + ' documents open, save and reopen unchanged', !r.length, r); }
  const listed = Object.values(JSON.parse(readFileSync(join(ROOT, 'manifest.webmanifest'), 'utf8')).file_handlers[0].accept).flat().map(e => e.slice(1)).sort(), can = await ev(() => Object.values(Apps).flatMap(a => Object.keys(a.opens)).sort());
  ok('Windows is offered every file type the app opens', can.length > 10 && listed.join() === can.join(), { listed, can });
  const csp = await ev('document.querySelector("meta[http-equiv=Content-Security-Policy]").content'); ok('published page allows only its own code and no connections', /default-src 'none'/.test(csp) && /script-src 'self';/.test(csp) && /connect-src 'none'/.test(csp) && !csp.includes('file:'), csp);
  ok('inline code is blocked by the browser', await ev(async () => { const d = document.createElement('div'); d.innerHTML = '<img src=x onerror="window.leak=1">'; document.body.append(d); await new Promise(r => setTimeout(r, 300)); d.remove(); return window.leak === undefined; }));
  await go('frame-test', 'document.querySelector("iframe")?.contentDocument?.readyState==="complete"&&document.querySelector("iframe").contentDocument.body.textContent.length>5'); ok('refuses to run inside another page', await ev('!document.querySelector("iframe").contentDocument.querySelector(".starts")&&document.querySelector("iframe").contentDocument.body.textContent.includes("own window")'));
} catch (e) { fail++; console.log('FAIL ', e.stack); }
console.log(`${pass} passed, ${fail} failed`); clearTimeout(killer); await send('Browser.close').catch(() => { }); server.close(); await sleep(500); try { rmSync(prof, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch { } process.exit(fail ? 1 : 0);
