'use strict';
/* ===== Shared toolkit: DOM helpers, storage, zip, dialogs, ribbon, rich-text walking ===== */
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
function h(t, p, ...k) {
  const e = document.createElement(t); let val;
  for (const a in p || {}) {
    const v = p[a]; if (v == null || v === false) continue;
    if (a === 'class') e.className = v; else if (a === 'html') e.innerHTML = v; else if (a === 'value') val = v;
    else if (a === 'style' && typeof v === 'object') Object.assign(e.style, v);
    else if (a.startsWith('on')) e.addEventListener(a.slice(2), v);
    else if (v === true) e.setAttribute(a, ''); else e.setAttribute(a, v);
  }
  e.append(...k.flat().filter(x => x != null && x !== false));
  if (val !== undefined) e.value = val;
  return e;
}
const esc = s => String(s ?? '').replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const debounce = (f, ms) => { let t; const g = (...a) => { clearTimeout(t); t = setTimeout(() => { t = 0; f(...a); }, ms); }; g.flush = () => { if (t) { clearTimeout(t); t = 0; f(); } }; g.cancel = () => { clearTimeout(t); t = 0; }; return g; };
const clone = o => Array.isArray(o) ? o.map(clone) : o && typeof o === 'object' ? Object.fromEntries(Object.entries(o).map(([k, v]) => [k, clone(v)])) : o;
const FONTS = ['Calibri', 'Aptos', 'Arial', 'Arial Black', 'Bahnschrift', 'Book Antiqua', 'Cambria', 'Candara', 'Century Gothic', 'Comic Sans MS', 'Consolas', 'Constantia', 'Corbel', 'Courier New', 'Franklin Gothic Medium', 'Garamond', 'Georgia', 'Impact', 'Ink Free', 'Palatino Linotype', 'Segoe Print', 'Segoe Script', 'Segoe UI', 'Tahoma', 'Times New Roman', 'Trebuchet MS', 'Verdana'];
const SIZES = [8, 9, 10, 10.5, 11, 12, 14, 16, 18, 20, 24, 28, 32, 36, 40, 44, 48, 54, 60, 72, 96];
const _cx = document.createElement('canvas').getContext('2d');
/* any CSS colour -> #rrggbb, or null when transparent */
function hex(c) {
  if (!c || c === 'transparent' || c === 'inherit' || c === 'initial') return null;
  _cx.fillStyle = '#010203'; _cx.fillStyle = c; const v = _cx.fillStyle;
  if (v === '#010203' && !/010203|1, ?2, ?3/.test(c)) return null;
  if (v[0] === '#') return v;
  const m = v.match(/[\d.]+/g); if (!m || +m[3] === 0) return null;
  return '#' + m.slice(0, 3).map(x => (+x | 0).toString(16).padStart(2, '0')).join('');
}
const rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
const mix = (a, b, t) => { const x = rgb(a), y = rgb(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join(''); };

/* ---------- icons (20x20 line art) ---------- */
const IC = {
  home: 'M3 9.5 10 3l7 6.5V17h-5v-5H8v5H3z', file: 'M5 2.5h7l4 4v11H5zM12 2.5v4h4', open: 'M2.5 16V4.5h5l2 2h6v2M2.5 16l2.6-7.5h13L15.500 16z', save: 'M3.500 3.500h11l2 2v11h-13zM6.500 3.500v4h6v-4M6 16.500v-5h8v5',
  print: 'M5.500 7V3h9v4M5.500 14H3V7h14v7h-2.500M5.500 12h9v5h-9z', undo: 'M7 4 3.500 7.500 7 11M3.500 7.500h8a4.500 4.500 0 0 1 0 9H8', redo: 'M13 4l3.500 3.500L13 11M16.500 7.500h-8a4.500 4.500 0 0 0 0 9H12',
  copy: 'M7 6.500h9.500v11H7zM13 6.500v-4H3.500v11H7', cut: 'M6 3l7.500 10M14 3 6.500 13M7.500 15a2.200 2.200 0 1 1-4.400 0 2.200 2.200 0 0 1 4.400 0zM16.900 15a2.200 2.200 0 1 1-4.400 0 2.200 2.200 0 0 1 4.400 0z', paste: 'M7 4H4v13.500h12V4h-3M7 2.500h6v3H7z', brush: 'M4 3h10v5H4zM14 5.500h2.500V10H10v3M8.500 13h3v4.500h-3z',
  left: 'M3 4h14M3 8h9M3 12h14M3 16h9', center: 'M3 4h14M5.500 8h9M3 12h14M5.500 16h9', right: 'M3 4h14M8 8h9M3 12h14M8 16h9', justify: 'M3 4h14M3 8h14M3 12h14M3 16h14',
  bullets: 'M8 5h9M8 10h9M8 15h9M3.500 5h1M3.500 10h1M3.500 15h1', numbers: 'M9 5h8M9 10h8M9 15h8M3 3.500l1.500-.8V7M3 10.500c.5-1.300 2.500-1 2 .4L3 13.500h2.500', indent: 'M3 4h14M9 8h8M9 12h8M3 16h14M3 8l3 2-3 2z', outdent: 'M3 4h14M9 8h8M9 12h8M3 16h14M6 8l-3 2 3 2z', spacing: 'M9 4h8M9 8h8M9 12h8M9 16h8M4.500 4v12M2.500 6l2-2 2 2M2.500 14l2 2 2-2',
  table: 'M3 4h14v12H3zM3 8h14M3 12h14M8 4v12M12.500 4v12', image: 'M3 4h14v12H3zM3 13.500l4-4 3.500 3.500 2-2 4.500 4M13.500 7.500h.1', link: 'M8 12l4-4M9 6l1.500-1.500a3.200 3.200 0 0 1 5 5L14 11M11 14l-1.500 1.500a3.200 3.200 0 0 1-5-5L6 9', shapes: 'M3 8.500h8V17H3zM18 7.500a5 5 0 1 1-10 0 5 5 0 0 1 10 0z', chart: 'M3 3v14h14M6.500 14v-4M10 14V6M13.500 14V8.500', pie: 'M10 3a7 7 0 1 0 7 7h-7zM13 2.500A6 6 0 0 1 17.500 7H13z', line: 'M3 3v14h14M5.500 13l3.500-4 3 2.500L16.500 6',
  comment: 'M3 4h14v10H9l-4 3.500V14H3z', search: 'M13.500 8.500a5 5 0 1 1-10 0 5 5 0 0 1 10 0zM12 12l5 5', omega: 'M4 16.500h4v-2.200a5.500 5.500 0 1 1 4 0v2.200h4', br: 'M5 3v5h10V3M5 17v-5h10v5M2.500 10h1.500M7 10h2M11 10h2M16 10h1.500', rule: 'M2.500 10h15', date: 'M3 4.500h14V17H3zM3 8h14M7 2.500v3.500M13 2.500v3.500', toc: 'M3 4h10M6 8h7M6 12h7M3 16h10M16 4h1M16 8h1M16 12h1M16 16h1', header: 'M4 2.500h12v15H4zM6.500 5.500h7', footer: 'M4 2.500h12v15H4zM6.500 14.500h7', margins: 'M4 2.500h12v15H4zM6.500 2.500v15M13.500 2.500v15M4 5h12M4 15h12', portrait: 'M5 2.500h10v15H5z', landscape: 'M2.500 5h15v10h-15z', size: 'M4 2.500h8l4 4v11H4zM7 14l5-5M7 11v3h3',
  nav: 'M3 3.500h14v13H3zM8 3.500v13M4.800 7h1.500M4.800 10h1.500', zoom: 'M13.500 8.500a5 5 0 1 1-10 0 5 5 0 0 1 10 0zM12 12l5 5M6.500 8.500h4M8.500 6.500v4', sound: 'M3 8v4h3l4 3.500v-11L6 8zM13 7.500a4 4 0 0 1 0 5M15 5a7.500 7.500 0 0 1 0 10', count: 'M4 3h12v14H4zM7 7h6M7 10h6M7 13h3', moon: 'M16.500 12A7 7 0 0 1 8 3.500a7 7 0 1 0 8.500 8.500z', full: 'M3 7V3h4M13 3h4v4M17 13v4h-4M7 17H3v-4',
  trash: 'M4 5.500h12M8 5.500V3h4v2.500M5.500 5.500l.8 12h7.400l.8-12M8.500 8.500v6M11.500 8.500v6', plus: 'M10 4v12M4 10h12', minus: 'M4 10h12', x: 'M5 5l10 10M15 5 5 15', check: 'M4 10.500 8 15l8-10', down: 'M6 8l4 4 4-4', more: 'M4.500 10h.1M10 10h.1M15.500 10h.1', star: 'M10 2.500l2.300 4.900 5.200.7-3.800 3.700.9 5.300L10 14.500l-4.600 2.600.9-5.300L2.500 8.100l5.200-.7z',
  sum: 'M15 5.500V3.500H5l5 6.500-5 6.500h10v-2', fx: 'M10 3.500c-2 0-2.500 1-2.800 3L6 14c-.3 2-1 2.800-3 2.800M4.500 8.500h5M11 9.500l5 6M16 9.500l-5 6', sort: 'M6 4v12M3.500 13.500 6 16l2.500-2.500M11 5h3M11 9h4.500M11 13h6', sortd: 'M6 16V4M3.500 6.500 6 4l2.500 2.500M11 5h6M11 9h4.500M11 13h3', filter: 'M3 4h14l-5.500 6.500V16l-3 1.500v-7z', merge: 'M3 4h14v12H3zM3 8h14M3 12h14M6 10h8M6 10l1.500-1M6 10l1.500 1M14 10l-1.500-1M14 10l-1.500 1', wrap: 'M3 4h14M3 9h11.500a2.500 2.500 0 0 1 0 5H11M12.500 12 10.500 14l2 2M3 14h5', border: 'M3.500 3.500h13v13h-13zM10 3.500v13M3.500 10h13', freeze: 'M3 4h14v12H3zM3 8h14M8 4v12M3 6h14', rules: 'M3 4h14v12H3zM3 8h14M3 12h14M5 6h4M5 10h8M5 14h3', valid: 'M3 4h14v12H3zM6.500 10l2.500 2.500L14 7.500', pivot: 'M3 4h14v12H3zM3 8h14M8 4v12M11 13.500l2-2 2 2M13 11.500V14', grid: 'M3 4h14v12H3zM3 10h14M10 4v12', percent: 'M15 4.500 5 15.500M7.500 6a2 2 0 1 1-4 0 2 2 0 0 1 4 0zM16.500 14a2 2 0 1 1-4 0 2 2 0 0 1 4 0z', money: 'M10 2.500v15M13.500 6c-.5-1.300-1.800-1.800-3.500-1.800-2 0-3.500 1-3.500 2.700C6.500 10.500 14 9 14 13c0 1.800-1.800 2.800-4 2.800s-3.600-.8-4-2.500', comma: 'M8.500 12h3v2.500L9 17.500M3 8h2M8 8h2M13 8h2',
  slide: 'M2.500 4h15v10h-15zM10 14v3M7 17h6', newslide: 'M2.500 4h15v10h-15zM10 6.500v5M7.500 9h5', dup: 'M6.500 6.500h11v9h-11zM13.500 6.500v-3h-11v9h4', layout: 'M2.500 4h15v12h-15zM5 6.500h10M5 9.500h4.500v4H5zM11.500 9.500H15v4h-3.500z', text: 'M3.500 4h13v12h-13zM7 7.500h6M10 7.500V13', front: 'M7 7h10v10H7zM3 3h8v2M3 3v8h2', back: 'M3 3h10v10H3zM15 9h2v8H9v-2', aligno: 'M3 3v14M6 5h10v3.500H6zM6 11.500h6V15H6z', rotate: 'M16 10a6 6 0 1 1-2-4.500M14.500 2.500v3.500H11', play: 'M6 3.500 16 10 6 16.500z', playhere: 'M2.500 4h15v12h-15zM8 7l5 3-5 3z', notes: 'M3 3h14v14H3zM6 7h8M6 10h8M6 13h5', sorter: 'M3 4h5.500v5H3zM11.500 4H17v5h-5.500zM3 12h5.500v5H3zM11.500 12H17v5h-5.500z', trans: 'M2.500 5h9v10h-9zM13.500 6.500h2v7h-2zM17.500 8v4', anim: 'M10 2.500l2 5 5.500.4-4.200 3.500 1.400 5.300L10 13.700l-4.700 3 1.400-5.300L2.500 7.900 8 7.500z', theme: 'M10 2.500a7.500 7.500 0 1 0 0 15c1.500 0 1.500-1.200 1-2-.8-1.400.2-2.500 1.500-2.500h2a3 3 0 0 0 3-3c0-4.300-3.400-7.500-7.500-7.500zM6.500 8h.1M10 5.800h.1M13.500 8h.1M6 11.500h.1', bg: 'M3 4h14v12H3zM3 12l9-8M3 16 17 4.500M9 16l8-7M14 16l3-2.500', timer: 'M16 11a6 6 0 1 1-12 0 6 6 0 0 1 12 0zM10 8v3l2 1.500M8 2.500h4', download: 'M10 3v10M6 9.500l4 4 4-4M3.500 16.500h13', rowadd: 'M3 3.500h14V9H3zM10 11.500v6M7 14.500h6', coladd: 'M3.500 3H9v14H3.500zM11.500 10h6M14.500 7v6', rowdel: 'M3 3.500h14V9H3zM7 14.500h6', coldel: 'M3.500 3H9v14H3.500zM11.500 10h6', pen: 'M3.500 16.500l.8-3.500L13.500 3.800l2.700 2.700L7 15.700z', clear: 'M8 16.500h9M3 12.500 11 4l5 5-7.500 7.500H7z', info: 'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0zM10 9v5M10 6.500h.1', wrapimg: 'M3 4h14M11 8h6M11 12h6M3 16h14M3 7h5v6H3z', refresh: 'M4 9a6 6 0 0 1 11-2.500M15.500 3v4h-4M16 11a6 6 0 0 1-11 2.500M4.500 17v-4h4'
};
const icon = (n, s = 18) => `<svg class="ic" width="${s}" height="${s}" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.400" stroke-linecap="round" stroke-linejoin="round"><path d="${IC[n] || IC.file}"/></svg>`;

/* ---------- storage ---------- */
const DB = {
  _p: null,
  db() {
    return this._p ||= new Promise((ok, no) => {
      const r = indexedDB.open('deskleaf', 1);
      r.onupgradeneeded = () => { r.result.createObjectStore('meta', { keyPath: 'id' }); r.result.createObjectStore('data', { keyPath: 'id' }); };
      r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
    });
  },
  async tx(stores, mode, f) {
    const db = await this.db();
    return new Promise((ok, no) => { const t = db.transaction(stores, mode); const q = f(...stores.map(s => t.objectStore(s))); t.oncomplete = () => ok(q?.result); t.onerror = t.onabort = () => no(t.error); });
  },
  list() { return this.tx(['meta'], 'readonly', m => m.getAll()); },
  meta(id) { return this.tx(['meta'], 'readonly', m => m.get(id)); },
  data(id) { return this.tx(['data'], 'readonly', d => d.get(id)).then(r => r?.data); },
  put(meta, data) { return this.tx(['meta', 'data'], 'readwrite', (m, d) => { m.put(meta); if (data) d.put({ id: meta.id, data }); }); },
  del(id) { return this.tx(['meta', 'data'], 'readwrite', (m, d) => { m.delete(id); d.delete(id); }); }
};

/* ---------- zip ---------- */
const Zip = {
  crcT: (() => { const t = new Uint32Array(256); for (let i = 0; i < 256; i++) { let c = i; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[i] = c; } return t; })(),
  crc(b) { let c = -1; for (let i = 0; i < b.length; i++) c = this.crcT[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; },
  async pipe(b, S) { return new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(S)).arrayBuffer()); },
  /* unpacking stops at a limit, so a small file that unpacks to an enormous one cannot use up the memory */
  MAX: 400e6, FILES: 20000, BIG: 'This file unpacks to far more data than a normal document, so it was not opened.',
  async unpack(b, left) {
    const rd = new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(), parts = []; let n = 0;
    for (;;) { const { done, value } = await rd.read(); if (done) break; n += value.length; if (n > left) { rd.cancel().catch(() => { }); throw Error(this.BIG); } parts.push(value); }
    const o = new Uint8Array(n); n = 0; for (const p of parts) { o.set(p, n); n += p.length; } return o;
  },
  async write(files) {
    const enc = new TextEncoder(), parts = [], dir = []; let off = 0;
    for (const [name, v] of Object.entries(files)) {
      const raw = typeof v === 'string' ? enc.encode(v) : v, n = enc.encode(name), crc = this.crc(raw), z = await this.pipe(raw, new CompressionStream('deflate-raw'));
      const common = d => { d.u16(20); d.u16(0x800); d.u16(8); d.u16(0); d.u16(0x5A21); d.u32(crc); d.u32(z.length); d.u32(raw.length); d.u16(n.length); d.u16(0); };
      const mk = len => { const a = new Uint8Array(len), dv = new DataView(a.buffer); let p = 0; return { a, u16(x) { dv.setUint16(p, x, true); p += 2; }, u32(x) { dv.setUint32(p, x, true); p += 4; } }; };
      const l = mk(30); l.u32(0x04034b50); common(l); parts.push(l.a, n, z);
      const c = mk(46); c.u32(0x02014b50); c.u16(20); common(c); c.u16(0); c.u16(0); c.u16(0); c.u32(0); c.u32(off); dir.push(c.a, n);
      off += 30 + n.length + z.length;
    }
    const dl = dir.reduce((a, b) => a + b.length, 0), e = new DataView(new ArrayBuffer(22)), cnt = Object.keys(files).length;
    e.setUint32(0, 0x06054b50, true); e.setUint16(8, cnt, true); e.setUint16(10, cnt, true); e.setUint32(12, dl, true); e.setUint32(16, off, true);
    return new Blob([...parts, ...dir, e.buffer]);
  },
  async read(buf) {
    const b = new Uint8Array(buf), v = new DataView(b.buffer, b.byteOffset, b.length), out = {}; let e = b.length - 22;
    while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
    if (e < 0) throw Error('This is not a valid Office file. Older .doc, .xls and .ppt files, and password-protected files, are not supported.');
    let p = v.getUint32(e + 16, true), left = this.MAX; const n = v.getUint16(e + 10, true); if (n > this.FILES) throw Error(this.BIG);
    for (let i = 0; i < n; i++) {
      const m = v.getUint16(p + 10, true), cs = v.getUint32(p + 20, true), nl = v.getUint16(p + 28, true), xl = v.getUint16(p + 30, true), cl = v.getUint16(p + 32, true), lo = v.getUint32(p + 42, true);
      const name = new TextDecoder().decode(b.subarray(p + 46, p + 46 + nl)), s = lo + 30 + v.getUint16(lo + 26, true) + v.getUint16(lo + 28, true), d = b.subarray(s, s + cs);
      if (!name.endsWith('/')) { const x = out[name] = m === 0 ? d : await this.unpack(d, left); if ((left -= x.length) < 0) throw Error(this.BIG); }
      p += 46 + nl + xl + cl;
    }
    return new Pkg(out);
  }
};
/* an opened OOXML package */
class Pkg {
  constructor(f) { this.f = f; }
  xml(p) { const b = this.f[p]; return b ? new DOMParser().parseFromString(new TextDecoder().decode(b), 'application/xml').documentElement : null; }
  rels(p) {
    const i = p.lastIndexOf('/'), dir = p.slice(0, i + 1), x = this.xml(dir + '_rels/' + p.slice(i + 1) + '.rels'), o = {};
    if (x) for (const r of x.children) { const t = r.getAttribute('Target'); o[r.getAttribute('Id')] = { type: r.getAttribute('Type').split('/').pop(), ext: r.getAttribute('TargetMode') === 'External', t: r.getAttribute('TargetMode') === 'External' ? t : Pkg.join(dir, t) }; }
    return o;
  }
  static join(dir, t) { if (t[0] === '/') return t.slice(1); const a = dir.split('/').filter(Boolean); for (const s of t.split('/')) s === '..' ? a.pop() : s !== '.' && a.push(s); return a.join('/'); }
  dataUrl(p) {
    const b = this.f[p]; if (!b) return null; const ty = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', bmp: 'image/bmp', svg: 'image/svg+xml', webp: 'image/webp' }[p.split('.').pop().toLowerCase()];
    if (!ty) return null; let s = ''; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768)); return `data:${ty};base64,${btoa(s)}`;
  }
}
/* XML helpers working on local names */
const X = {
  kids: (e, n) => e ? [...e.children].filter(c => c.localName === n) : [],
  kid: (e, ...p) => { for (const n of p) { if (!e) return null; e = [...e.children].find(c => c.localName === n) || null; } return e; },
  all: (e, n) => e ? [...e.getElementsByTagNameNS('*', n)] : [],
  a: (e, n) => e ? e.getAttribute(n) : null
};
const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', OR = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const relsXml = list => XML + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + list.map(r => `<Relationship Id="${r.id}" Type="${r.type.includes('/') ? r.type : OR + '/' + r.type}" Target="${esc(r.t)}"${r.ext ? ' TargetMode="External"' : ''}/>`).join('') + '</Relationships>';
const typesXml = ov => XML + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' + Object.entries({ rels: 'application/vnd.openxmlformats-package.relationships+xml', xml: 'application/xml', png: 'image/png', jpeg: 'image/jpeg', jpg: 'image/jpeg', gif: 'image/gif', bmp: 'image/bmp', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }).map(([e, t]) => `<Default Extension="${e}" ContentType="${t}"/>`).join('') + Object.entries(ov).map(([p, t]) => `<Override PartName="/${p}" ContentType="${t.startsWith('application/') ? t : 'application/vnd.openxmlformats-' + t + '+xml'}"/>`).join('') + '</Types>';
const coreXml = t => XML + `<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${esc(t)}</dc:title><dcterms:modified xsi:type="dcterms:W3CDTF">${new Date().toISOString().slice(0, 19)}Z</dcterms:modified></cp:coreProperties>`;
const rootRels = main => relsXml([{ id: 'rId1', type: 'officeDocument', t: main }, { id: 'rId2', type: 'http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties', t: 'docProps/core.xml' }]);

/* ---------- images ---------- */
const readAs = (f, how) => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => no(r.error); r['readAs' + how](f); });
const loadImg = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(Error('That image could not be read.')); i.src = src; });
/* data URL -> {bytes, ext}; formats Office can't read are converted to PNG */
async function imgBytes(src) {
  let m = /^data:image\/(png|jpeg|gif|bmp);base64,(.*)$/s.exec(src);
  if (!m) { const i = await loadImg(src), c = h('canvas'); c.width = i.naturalWidth || 600; c.height = i.naturalHeight || 400; c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); m = /^data:image\/(png);base64,(.*)$/s.exec(c.toDataURL('image/png')); }
  const s = atob(m[2]), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return { bytes: b, ext: m[1] };
}
function pickFile(accept, multiple) { return new Promise(ok => { const i = h('input', { type: 'file', accept, multiple, style: 'display:none', onchange: () => { ok(multiple ? [...i.files] : i.files[0]); i.remove(); }, oncancel: () => { ok(null); i.remove(); } }); document.body.append(i); i.click(); }); }
async function pickImage() { const f = await pickFile('image/*'); if (!f) return null; const src = await readAs(f, 'DataURL'), i = await loadImg(src); return { src, w: i.naturalWidth || 400, h: i.naturalHeight || 300 }; }

/* ---------- safe HTML ---------- */
const OKTAG = new Set('P,H1,H2,H3,H4,H5,H6,DIV,SPAN,B,STRONG,I,EM,U,S,STRIKE,DEL,SUB,SUP,A,UL,OL,LI,TABLE,THEAD,TBODY,TFOOT,TR,TD,TH,COLGROUP,COL,BR,HR,IMG,BLOCKQUOTE,PRE,CODE,FONT,CAPTION,MARK,INS,SMALL'.split(','));
const OKATTR = new Set('href,src,alt,colspan,rowspan,color,face,size,width,height,start,data-cmt,data-author,title,contenteditable,id'.split(','));
const OKCSS = ['color', 'background-color', 'font-weight', 'font-style', 'font-size', 'font-family', 'text-decoration', 'text-decoration-line', 'text-align', 'vertical-align', 'line-height', 'margin-left', 'margin-right', 'margin-top', 'margin-bottom', 'text-indent', 'width', 'height', 'float', 'border', 'list-style-type', 'display'];
const OKCLS = /^(title|subtitle|toc|pagebreak|cmt|grid|plain|banded|l[1-3]|nohead)$/;
function sanitize(html, foreign) {
  const d = new DOMParser().parseFromString(html, 'text/html');
  (function walk(n) {
    for (const c of [...n.childNodes]) {
      if (c.nodeType === 8) { c.remove(); continue; }
      if (c.nodeType === 3) { if (foreign && !c.parentElement.closest('pre')) { c.data = c.data.replace(/[\r\n\t ]+/g, ' '); if (c.data === ' ' && /^(BODY|DIV|UL|OL|TABLE|TBODY|THEAD|TR)$/.test(n.tagName)) c.remove(); } continue; }
      if (c.nodeType !== 1) { c.remove(); continue; }
      if (!OKTAG.has(c.tagName)) { if (/^(SCRIPT|STYLE|HEAD|META|LINK|TITLE|IFRAME|OBJECT|EMBED|SVG|MATH|TEMPLATE|NOSCRIPT|TEXTAREA|SELECT)$/i.test(c.tagName)) { c.remove(); continue; } walk(c); c.replaceWith(...c.childNodes); continue; }
      const keep = {}; for (const p of OKCSS) { const v = c.style.getPropertyValue(p); if (v && !/url\(|expression/i.test(v)) keep[p] = v; }
      if (foreign) for (const p of ['width', 'height', 'display', 'float', 'margin-left', 'margin-right', 'text-indent', 'line-height']) if (c.tagName !== 'IMG') delete keep[p];
      const cls = [...c.classList].filter(x => OKCLS.test(x)).join(' ');
      for (const a of [...c.attributes]) if (!OKATTR.has(a.name)) c.removeAttribute(a.name);
      if (/^(app|print)$/.test(c.id)) c.removeAttribute('id');
      if (cls) c.className = cls; for (const p in keep) c.style.setProperty(p, keep[p]);
      if (c.tagName === 'A' && !/^(https?:|mailto:|#)/i.test(c.getAttribute('href') || '')) c.removeAttribute('href');
      if (c.tagName === 'IMG' && !/^data:image\//i.test(c.getAttribute('src') || '')) { c.remove(); continue; }
      walk(c);
    }
  })(d.body);
  return d.body.innerHTML;
}

/* ---------- safe document data ----------
   Every document passes through here before it is shown, wherever it came from. Colours, numbers, fonts,
   pictures and links must look like what they claim to be. Rich text goes through sanitize() instead. */
const okCol = c => typeof c === 'string' && /^(@(bg|tx2?|[hb]|a[1-9])|#[0-9a-f]{3,8}|rgba?\([\d.,% ]+\)|transparent)$/i.test(c);
const SCRUB = {
  col: /^(color|fill|line|bg|fc|tab|tx|tx2|text)$/, cols: /^(a|colors|g)$/, num: /^(x|y|w|h|r|fs|op|rd|pad|lw|lh|size|m[tblr]|ind)$/, font: /^(font|hf|bf|ff)$/, word: /^(al|va|fit|trans|t|g|type|pt|fx|tr)$/, map: /^(colW|rowH)$/
};
function scrub(o, inCell) {
  if (Array.isArray(o)) { for (const v of o) if (v && typeof v === 'object') scrub(v, inCell); return o; }
  for (const k of Object.keys(o)) {
    const v = o[k];
    if (k === 'names') { for (const n in v) if (typeof v[n] !== 'string') delete v[n]; continue; }
    if (k === 'rows' && Array.isArray(v)) { scrub(v, true); continue; }
    if (v && typeof v === 'object') {
      if (SCRUB.map.test(k)) { for (const n in v) if (!Number.isFinite(v[n])) delete v[n]; }
      else if (k === 'bd') { for (const n in v) if (!Array.isArray(v[n]) || !/^[a-z]+$/i.test(v[n][0]) || v[n][1] && !okCol(v[n][1])) delete v[n]; }
      else if (k === 'deco') o[k] = Array.isArray(v) ? v.filter(d => Array.isArray(d) && d.slice(0, 4).every(q => Number.isFinite(q) || q === 'B' || q === 'H') && okCol(d[4])) : [];
      else if (SCRUB.cols.test(k) && Array.isArray(v)) o[k] = v.map(c => okCol(c) ? c : '#888888');
      else scrub(v, false);
      if (k === 'theme') { const six = (c, d) => /^#[0-9a-f]{6}$/i.test(c) ? c : d; v.bg = six(v.bg, '#ffffff'); v.tx = six(v.tx, '#1f1f1f'); v.tx2 = six(v.tx2, '#595959'); v.a = Array.from({ length: 6 }, (_, i) => six((v.a || o[k].a)?.[i], '#888888')); }
      continue;
    }
    if (v == null || typeof v === 'boolean') continue;
    if (k === 'active') { if (!o.sheets?.[v] || !Number.isInteger(v)) o[k] = 0; }
    else if (k === 'id') o[k] = String(v).replace(/[^\w-]/g, '');
    else if (SCRUB.font.test(k)) o[k] = String(v).replace(/["'<>;{}\\]/g, '');
    else if (k === 'img') { if (!/^data:image\/[\w.+-]+;base64,[\w+/=]*$/.test(v)) delete o[k]; }
    else if (k === 'link') { if (!/^(https?:|mailto:|#)/i.test(v)) delete o[k]; }
    else if (SCRUB.col.test(k)) { if (typeof v === 'string' && !okCol(v)) o[k] = null; }
    else if (SCRUB.num.test(k) && !(inCell && k === 'h')) { if (!Number.isFinite(v)) { const n = parseFloat(v); if (Number.isFinite(n)) o[k] = n; else delete o[k]; } }
    else if (SCRUB.word.test(k) && k !== 't' && typeof v === 'string' && !/^[\w-]*$/.test(v)) delete o[k];
  }
  return o;
}

/* ---------- rich text walking (shared by the Word and PowerPoint exporters) ---------- */
const BLOCK = /^(P|H[1-6]|DIV|LI|UL|OL|TABLE|BLOCKQUOTE|PRE|HR)$/;
const pt = s => { const m = /^([\d.]+)(pt|px)?/.exec(s || ''); return m ? +(m[2] === 'px' ? m[1] * .75 : +m[1]).toFixed(1) : null; };
function styleOf(el, st) {
  const n = { ...st }, T = el.tagName, s = el.style;
  if (T === 'B' || T === 'STRONG') n.b = 1; if (T === 'I' || T === 'EM') n.i = 1; if (T === 'U' || T === 'INS') n.u = 1; if (/^(S|STRIKE|DEL)$/.test(T)) n.s = 1;
  if (T === 'SUB') n.va = 'sub'; if (T === 'SUP') n.va = 'super'; if (T === 'CODE') n.font = 'Consolas'; if (T === 'MARK') n.bg = '#ffff00';
  if (T === 'A' && el.getAttribute('href')) n.link = el.getAttribute('href');
  if (T === 'FONT') { if (el.color) n.color = hex(el.color); if (el.face) n.font = el.face; }
  if (el.dataset.cmt) n.cmt = el.dataset.cmt;
  if (s.fontWeight) n.b = s.fontWeight === 'bold' || +s.fontWeight >= 600 ? 1 : 0;
  if (s.fontStyle) n.i = s.fontStyle === 'italic' ? 1 : 0;
  const td = s.textDecorationLine || s.textDecoration; if (td) { if (td.includes('underline')) n.u = 1; if (td.includes('line-through')) n.s = 1; if (td.includes('none')) n.u = n.s = 0; }
  if (/^(sub|super)$/.test(s.verticalAlign)) n.va = s.verticalAlign; if (s.verticalAlign === 'baseline') n.va = null;
  if (s.color) n.color = hex(s.color) || n.color; if (s.backgroundColor && !BLOCK.test(T) && !/^T[DHR]$/.test(T)) n.bg = hex(s.backgroundColor);
  if (s.fontFamily) n.font = s.fontFamily.split(',')[0].replace(/["']/g, '').trim(); if (s.fontSize) n.size = pt(s.fontSize) || n.size;
  return n;
}
function runsOf(nodes, st = {}, out = []) {
  for (const n of nodes) {
    if (n.nodeType === 3) { const t = n.data.replace(/\u200b/g, ''); if (t) out.push({ ...st, t }); }
    else if (n.nodeType !== 1 || BLOCK.test(n.tagName)) continue;
    else if (n.tagName === 'BR') out.push({ ...st, br: 1 }); else if (n.tagName === 'IMG') out.push({ ...st, img: n });
    else runsOf(n.childNodes, styleOf(n, st), out);
  }
  return out;
}
const hasBlock = e => [...e.children].some(c => BLOCK.test(c.tagName) || hasBlock(c));
/* calls cb({type,el,nodes,ctx,st}) for each paragraph/table/rule in order */
function walkBlocks(root, cb, ctx = { list: null, lvl: -1, top: null }, st = {}) {
  let inl = [], any = 0; const p = (el, nodes, s) => { any++; cb({ type: 'p', el, nodes, ctx, st: s }); };
  const flush = () => { if (inl.some(n => n.nodeType === 1 || n.data?.trim())) p(root, inl, st); inl = []; };
  for (const n of root.childNodes) {
    if (n.nodeType !== 1 || !BLOCK.test(n.tagName)) { inl.push(n); continue; }
    flush(); const T = n.tagName;
    if (T === 'UL' || T === 'OL') { walkBlocks(n, cb, { list: T, lvl: ctx.lvl + 1, top: ctx.top || n }, st); any++; }
    else if (T === 'TABLE') { any++; cb({ type: 'table', el: n, ctx, st }); } else if (T === 'HR') { any++; cb({ type: 'hr', el: n, ctx, st }); }
    else if (n.classList.contains('pagebreak')) { any++; cb({ type: 'break', el: n, ctx, st }); } else if (n.classList.contains('toc')) { any++; cb({ type: 'toc', el: n, ctx, st }); }
    else if (hasBlock(n)) { walkBlocks(n, cb, ctx, styleOf(n, st)); any++; }
    else if (T === 'LI') { any++; cb({ type: 'p', el: n, nodes: [...n.childNodes], ctx, st: styleOf(n, st) }); } else p(n, [...n.childNodes], styleOf(n, st));
  }
  flush(); if (!any && /^(LI|TD|TH)$/.test(root.tagName)) p(root, [], st);
}

/* ---------- popups, dialogs, toasts ---------- */
let _pop = null;
function closePop() { _pop?.remove(); _pop = null; }
function popup(at, body, o = {}) {
  closePop(); const m = h('div', { class: 'pop ' + (o.cls || ''), onmousedown: e => { if (!e.target.closest('input,select,textarea')) e.preventDefault(); } });
  if (Array.isArray(body)) for (const it of body.filter(Boolean)) {
    if (it === '-') m.append(h('hr')); else if (it.head) m.append(h('div', { class: 'ph' }, it.head));
    else m.append(h('button', { class: 'mi' + (it.on ? ' on' : ''), disabled: it.off, style: it.style, onclick: () => { closePop(); it.run(); } }, h('span', { class: 'mic', html: it.icon ? icon(it.icon, 16) : it.on ? icon('check', 14) : '' }), h('span', { class: 'ml', translate: it.raw ? 'no' : null, ...(it.html ? { html: it.html } : {}) }, it.html ? null : it.label), it.key && h('kbd', {}, it.key)));
  } else m.append(body);
  document.body.append(m); _pop = m;
  const r = at.getBoundingClientRect ? at.getBoundingClientRect() : { left: at.x, bottom: at.y, top: at.y };
  const w = m.offsetWidth, H = m.offsetHeight; m.style.left = clamp(r.left, 4, Math.max(4, innerWidth - w - 4)) + 'px';
  m.style.top = (r.bottom + H + 4 > innerHeight && r.top - H > 4 ? r.top - H - 2 : clamp(r.bottom + 2, 4, Math.max(4, innerHeight - H - 4))) + 'px';
  return m;
}
document.addEventListener('mousedown', e => { if (_pop && !_pop.contains(e.target)) { _pop._by = null; closePop(); } }, true);
window.addEventListener('blur', () => closePop());
function dialog({ title, body, ok = 'OK', cancel = 'Cancel', width = 420, onok, danger }) {
  return new Promise(res => {
    const prev = document.activeElement, done = v => { d.close(); d.remove(); try { prev?.focus?.({ preventScroll: true }); } catch { } res(v); };
    const submit = () => { const v = onok ? onok() : true; if (v !== false) done(v); };
    const d = h('dialog', { class: 'dlg', style: `width:${width}px`, oncancel: e => { e.preventDefault(); done(null); }, onkeydown: e => { e.stopPropagation(); if (e.key === 'Enter' && !/TEXTAREA|BUTTON/.test(e.target.tagName)) { e.preventDefault(); submit(); } } },
      h('header', {}, h('h2', {}, title), h('button', { class: 'ib', 'aria-label': 'Close', onclick: () => done(null), html: icon('x', 16) })), h('div', { class: 'db' }, body),
      h('footer', {}, cancel && h('button', { class: 'btn', onclick: () => done(null) }, cancel), ok && h('button', { class: 'btn pri' + (danger ? ' danger' : ''), onclick: submit }, ok)));
    document.body.append(d); d.showModal(); const f = $('.db input,.db textarea,.db select', d); if (f) { f.focus(); f.select?.(); }
  });
}
function formDlg(title, fields, o = {}) {
  const els = {}, body = h('div', { class: 'form' });
  for (const f of fields) {
    if (f.note) { body.append(h('p', { class: 'note' }, f.note)); continue; }
    let e; if (f.type === 'select') e = h('select', { value: f.v }, f.opts.map(x => Array.isArray(x) ? h('option', { value: x[0], translate: f.raw && x[0] !== '' ? 'no' : null }, x[1]) : h('option', { value: x }, x)));
    else if (f.type === 'area') e = h('textarea', { rows: f.rows || 4, value: f.v ?? '', placeholder: f.ph }); else if (f.type === 'check') { e = h('input', { type: 'checkbox' }); e.checked = !!f.v; }
    else e = h('input', { type: f.type || 'text', value: f.v ?? '', placeholder: f.ph, step: f.step || (f.type === 'number' ? 'any' : null), min: f.min, max: f.max });
    els[f.k] = e; body.append(f.type === 'check' ? h('label', { class: 'ck' }, e, f.label) : h('label', {}, h('span', {}, f.label), e));
  }
  return dialog({ title, body, ...o, onok: () => { const v = {}; for (const k in els) v[k] = els[k].type === 'checkbox' ? els[k].checked : els[k].type === 'number' ? (els[k].value === '' ? null : +els[k].value) : els[k].value; return o.check?.(v) === false ? false : v; } });
}
const ask = (title, v = '', label = 'Name') => formDlg(title, [{ k: 'v', label, v }]).then(r => r?.v ?? null);
const confirmDlg = (title, text, ok = 'Delete') => dialog({ title, body: h('p', {}, text), ok, danger: true });
function toast(t, err) { $$('.toast').forEach(x => x.remove()); const e = h('div', { class: 'toast' + (err ? ' err' : ''), role: 'status' }, t); document.body.append(e); setTimeout(() => e.remove(), err ? 7000 : 2800); }
/* colour palette popup */
const PAL = ['#000000', '#404040', '#7f7f7f', '#bfbfbf', '#ffffff', '#c00000', '#ff0000', '#ed7d31', '#ffc000', '#ffff00', '#92d050', '#00b050', '#00b0f0', '#0070c0', '#002060', '#7030a0'];
const TINT = ['#1f4e79', '#2e75b6', '#9dc3e6', '#deebf7', '#385723', '#70ad47', '#c5e0b4', '#e2f0d9', '#843c0c', '#f4b183', '#fbe5d6', '#fff2cc', '#3f3151', '#b4a7d6', '#e4dfec', '#f2f2f2'];
function colorPop(at, run, o = {}) {
  const sw = c => h('button', { class: 'sw', title: c, 'aria-label': c, style: `background:${o.map ? o.map(c) : c}`, onclick: () => { closePop(); run(c); } }), b = h('div', { class: 'pal' });
  if (o.none) b.append(h('button', { class: 'mi', onclick: () => { closePop(); run(null); } }, o.none));
  if (o.theme) b.append(h('div', { class: 'ph' }, 'Theme colours'), h('div', { class: 'sws' }, o.theme.map(sw)));
  b.append(h('div', { class: 'ph' }, 'Standard colours'), h('div', { class: 'sws' }, [...PAL, ...TINT].map(sw)));
  const i = h('input', { type: 'color', value: '#4472c4', onchange: () => { const v = i.value; closePop(); run(v); } }); b.append(h('label', { class: 'mi' }, 'More colours…', i)); popup(at, b);
}
/* ---------- ribbon ---------- */
class Ribbon {
  constructor(tabs, file) {
    this.items = []; this.el = h('div', { class: 'ribbon', onmousedown: e => { if (!e.target.closest('input')) e.preventDefault(); } }); this.bar = h('div', { class: 'tabs', role: 'tablist' }); this.body = h('div', { class: 'rbody' });
    this.bar.append(h('button', { class: 'tab filetab', onclick: e => { file(e.currentTarget); } }, 'File')); this.panels = {};
    for (const [n, groups] of Object.entries(tabs)) {
      this.bar.append(h('button', { class: 'tab', role: 'tab', 'data-t': n, onclick: () => this.show(n) }, n));
      const p = h('div', { class: 'panel' }); this.panels[n] = p; this.body.append(p);
      for (const [gn, items] of groups) p.append(h('div', { class: 'grp' }, h('div', { class: 'gi' }, items.map(i => Array.isArray(i) ? h('div', { class: 'rows' }, i.map(r => h('div', { class: 'row' }, r.map(x => this.item(x))))) : this.item(i, true))), h('div', { class: 'gn' }, gn)));
    }
    this.el.append(this.bar, this.body); this.show(Object.keys(tabs)[0]);
  }
  show(n) { this.cur = n; for (const k in this.panels) this.panels[k].hidden = k !== n; $$('.tab[data-t]', this.bar).forEach(t => { t.classList.toggle('on', t.dataset.t === n); t.setAttribute('aria-selected', t.dataset.t === n); }); }
  item(i, big) {
    let b; const tip = i.tip || i.label;
    if (i.sel) { const s = h('span', { class: 'sv' }); b = h('button', { class: 'rsel', title: tip, 'aria-label': tip, style: `width:${i.w || 100}px`, onclick: () => popup(b, i.sel().map(o => typeof o === 'object' ? { ...o, on: o.label === s._v, run: () => (o.run || i.run)(o.v ?? o.label) } : { label: String(o), style: i.font ? `font-family:"${o}"` : '', raw: true, on: String(o) === s._v, run: () => i.run(o) }), { cls: 'scroll' }) }, s, h('span', { html: icon('down', 12) })); this.items.push(() => { const v = String(i.get?.() ?? ''); if (s._v !== v) s.textContent = s._v = v; }); return b; }
    if (i.color) {
      let last = i.def; const bar = h('i', { class: 'cbar', style: `background:${last}` }), set = c => { last = c; bar.style.background = (i.map && c ? i.map(c) : c) || 'transparent'; i.run(c); };
      b = h('span', { class: 'split' }, h('button', { class: 'rb', title: tip, 'aria-label': tip, onclick: () => i.run(last) }, i.glyph ? h('b', {}, i.glyph) : h('span', { html: icon(i.icon) }), bar), h('button', { class: 'rb arr', 'aria-label': tip + ' options', onclick: e => colorPop(e.currentTarget, set, { none: i.none, theme: i.theme?.(), map: i.map }), html: icon('down', 10) })); return b;
    }
    const lbl = big || i.text; b = h('button', { class: big ? 'rb big' : 'rb', title: tip + (i.key ? ` (${i.key})` : ''), 'aria-label': tip, onclick: () => i.menu ? popup(b, i.menu(b)) : i.run(b) }, i.glyph ? h('span', { class: 'gl', style: i.gs }, i.glyph) : h('span', { html: icon(i.icon, big ? 24 : 18) }), lbl && h('span', { class: 'lb' }, i.label), i.menu && h('span', { class: 'car', html: icon('down', 10) }));
    if (i.on) this.items.push(() => { const v = !!i.on(); b.classList.toggle('on', v); b.setAttribute('aria-pressed', v); }); if (i.off) this.items.push(() => b.disabled = !!i.off()); return b;
  }
  refresh() { for (const f of this.items) f(); }
}
/* print arbitrary markup through the browser's print dialog (which also offers Save as PDF) */
function printHTML(node, css) {
  const s = h('style', {}, css), p = $('#print'); p.replaceChildren(node); document.head.append(s); const t = document.title; document.title = Shell.meta?.name || t;
  const done = () => { p.replaceChildren(); s.remove(); document.title = t; removeEventListener('afterprint', done); }; addEventListener('afterprint', done); setTimeout(() => window.print(), 80);
}
const LOREM_DATE = () => new Date().toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });

/* Chromium's list commands leave the list inside a <p> and move the caret to the line start; run one and repair both */
function execList(root, c) {
  const s = getSelection(), texts = () => { const w = document.createTreeWalker(root, 4), o = []; while (w.nextNode()) if (w.currentNode.data) o.push(w.currentNode); return o; };
  const where = (n, o) => { if (n?.nodeType !== 3) return null; let k = 0; for (const t of texts()) { if (t === n) return [k + o, o === 0]; k += t.data.length; } return null; }, find = ([p, start]) => { let k = 0; for (const t of texts()) { const L = t.data.length; if (start ? p < k + L : p <= k + L) return [t, p - k]; k += L; } return null; };
  const A = where(s.anchorNode, s.anchorOffset), F = where(s.focusNode, s.focusOffset); document.execCommand(c);
  for (const l of $$('p > ul, p > ol', root)) {
    const p = l.parentNode; if (p?.tagName !== 'P') continue; const out = []; let run = null;
    for (const n of [...p.childNodes]) { if (/^(UL|OL)$/.test(n.nodeName)) { out.push(n); run = null; } else if (n.textContent || n.nodeName === 'IMG') { if (!run) { run = p.cloneNode(false); out.push(run); } run.append(n); } }
    p.replaceWith(...out);
  }
  let loose = null;   // text left outside any paragraph after a list is switched off
  for (const n of [...root.childNodes]) {
    const inl = n.nodeType === 3 ? n.data.trim() : /^(SPAN|B|I|U|A|FONT|STRONG|EM|BR)$/.test(n.nodeName); if (!inl) { if (n.nodeType === 1) loose = null; continue; }
    if (n.nodeName === 'BR' && loose) { loose = null; n.replaceWith(); continue; }
    if (!loose) { loose = h('p'); n.replaceWith(loose); } loose.append(n); if (n.nodeName === 'BR') loose = null;
  }
  for (const x of $$('span[style*="white-space"]', root)) { x.style.whiteSpace = ''; for (const p of [...x.style]) { const v = x.style.getPropertyValue(p), b = getComputedStyle(x).getPropertyValue(p); x.style.removeProperty(p); if (getComputedStyle(x).getPropertyValue(p) !== b) x.style.setProperty(p, v); } if (!x.getAttribute('style')) x.replaceWith(...x.childNodes); }
  const a = A && find(A), f = F && find(F); if (a && f) s.setBaseAndExtent(a[0], a[1], f[0], f[1]);
}
