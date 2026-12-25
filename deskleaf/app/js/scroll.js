'use strict';
/* ===== Scrolling snapshots =====
   A web app cannot scroll another page itself. The person scrolls, and the frames are joined into one long picture:
   every new frame is compared with the last one to see how far the page moved, and only then drawn below (or above) it. */
class Stitch {
  constructor(most = [30000, 6e7]) { this.most = most; this.reset(); }
  reset() { this.w = 0; this.pos = 0; this.min = this.max = null; this.parts = new Map(); this.ref = this.first = this.top = this.bot = null; this.moves = this.sure = this.speed = 0; this.zero = new Float64Array(160); this.shift = new Float64Array(160); }
  get height() { return this.first ? this.min === null ? this.first.h : this.bot.pos + this.bot.h - this.top.pos : 0; }

  // A frame in small: 160 brightness values across, but every row.
  look(src, w, H) {
    const N = 160, c = new OffscreenCanvas(w, H), g = c.getContext('2d', { alpha: false }); g.drawImage(src, 0, 0, w, H);
    const s = new OffscreenCanvas(N, H), q = s.getContext('2d', { alpha: false, willReadFrequently: true }); q.imageSmoothingQuality = 'high'; q.drawImage(c, 0, 0, w, H, 0, 0, N, H);
    const d = q.getImageData(0, 0, N, H).data, v = new Uint8Array(N * H); for (let i = 0, j = 0; i < v.length; i++, j += 4) v[i] = d[j] * .3 + d[j + 1] * .59 + d[j + 2] * .11;
    return { c, w, h: H, v, pos: this.pos };
  }
  // How far the page moved from a to b: 0 = not at all, null = cannot tell.
  moved(a, b) {
    const N = 160, H = Math.min(a.h, b.h), A = a.v, B = b.v, diff = new Float64Array(N); let t = -1, e = 0; const alike = [], still = { d: 0, t: 0, e: H, hold: true };
    const tex = new Uint8Array(H); for (let y = 0; y < H; y++) { let lo = 255, hi = 0, up = 0; for (let c = 0, i = y * N; c < N - 3; c++, i++) { const x = A[i]; if (x < lo) lo = x; if (x > hi) hi = x; if (y && Math.abs(x - A[i - N]) > 12) up++; } tex[y] = up > 3 ? 2 : hi - lo > 12 ? 1 : 0; }
    for (let y = 0; y < H; y++) { let m = 0; for (let c = 0, i = y * N; c < N; c++, i++) { const x = Math.abs(A[i] - B[i]); if (x > m && c < N - 3) m = x; /* the last ones are the scroll bar */ diff[c] += Math.min(x, 40); } if (m > 5) { if (t < 0) t = y; e = y + 1; } if (tex[y] && m <= 5) alike.push(y); }
    if (t < 0) return { d: 0, t: 0, e: H }; const use = []; for (let c = 0; c < N; c++) if (diff[c] / (e - t) > .6) use.push(c); if (use.length < 4) return still;
    while (t > 0 && !tex[t - 1] && tex[t] < 2) t--; while (e < H && !tex[e]) e++; // empty space around it belongs to the page as well
    const lined = V => { const o = []; for (let y = t; y < e; y++) { let lo = 255, hi = 0, up = 0; for (const c of use) { const i = y * N + c, x = V[i]; if (x < lo) lo = x; if (x > hi) hi = x; if (y > t && Math.abs(x - V[i - N]) > 12) up++; } if (hi - lo > 12 || up > 3) o.push(y); } return o; }, rows = lined(A), other = lined(B);
    // When only empty space is common to both views, go on at about the same speed, without covering anything.
    const gone = rows.length < 4, empty = other.length < 4; if (gone && empty || (gone || empty) && this.speed <= 0) return still;
    if (gone || empty) return { d: Math.min(e - t, Math.max(this.speed, rows.length ? rows.at(-1) - t + 1 : 0, other.length ? e - other[0] : 0)), t, e, fixed: diff, guess: true };
    const few = use.length > 24 ? Array.from({ length: 24 }, (_, i) => use[Math.floor((i + .5) * use.length / 24)]) : use, step = Math.max(1, Math.floor(rows.length / 180)), most = Math.floor((e - t) * .88);
    const score = (d, cols, st, cap) => { let s = 0, n = 0; for (let k = 0; k < rows.length; k += st) { const y = rows[k], z = y - d; if (z < t || z >= e) continue; let r = 0; const i = y * N, j = z * N; for (const c of cols) r += Math.abs(A[i + c] - B[j + c]); r /= cols.length; s += r < 30 ? r : 30; n++; if (s > cap * rows.length / st) return [99, 99]; } return n * st < Math.max(Math.min(12, rows.length * .6), rows.length * .06) ? [99, 99] : [s / n, s / n + 10 * (1 - n * st / rows.length)]; }; // second value: lines without a partner count against it, so a picture that occurs twice is not taken for the same one
    const best = []; for (let d = -most; d <= most; d++) { if (!d) continue; const s = score(d, few, step, 14)[1]; if (best.length < 6 || s < best.at(-1)[0]) { best.push([s, d]); best.sort((x, y) => x[0] - y[0]); best.length = Math.min(best.length, 6); } }
    const none = score(0, use, 1, 99)[0], win = best.filter(q => q[0] < 90).map(([, d]) => [...score(d, use, 1, 99), d]).sort((x, y) => x[1] - y[1])[0];
    if (win && win[0] < 7 && win[0] < none * .55) return { d: win[2], t, e, fixed: diff };
    return alike.filter(y => y > t && y < e).length >= 12 ? still : null; // lines in the middle that did not move: only a part of the page changed
  }
  // Draws rows from..to of a frame at its place on the page. The long picture is kept in pieces of 2048 rows.
  put(f, from, to) { for (let y = from; y < to;) { const at = f.pos + y, k = Math.floor(at / 2048), n = Math.min(to - y, (k + 1) * 2048 - at); let p = this.parts.get(k); if (!p) { p = new OffscreenCanvas(this.w, 2048).getContext('2d', { alpha: false }); this.parts.set(k, p); } p.drawImage(f.c, 0, y, this.w, n, 0, at - k * 2048, this.w, n); y += n; } }

  // 'start' | 'still' | 'moved' | 'lost' | 'full'
  add(src, w, H, fresh) {
    const f = this.look(src, w, H), old = this.ref;
    if (!old || !this.moves && (old.w !== w || old.h !== H)) { this.reset(); this.w = w; f.pos = 0; this.ref = this.first = this.top = this.bot = f; return 'start'; }
    if (old.w !== w) return 'lost'; const m = this.moved(old, f);
    if (!m) { if (fresh && !this.moves) { this.ref = this.first = this.top = this.bot = f; return 'start'; } return 'lost'; }
    if (m.hold) return 'still'; f.pos = this.pos = old.pos + m.d; this.ref = f;
    if (!m.d) { if (this.bot === old && old.h === H) this.bot = f; if (this.top === old && old.h === H) { this.top = f; if (!this.moves) this.first = f; } return 'still'; }
    if (this.min === null) { this.min = old.pos + m.t; this.max = old.pos + m.e; this.put(old, m.t, m.e); }
    if (!m.guess) { this.speed = m.d; this.sure++; for (let c = 0; c < 160; c++) this.zero[c] += Math.min(m.fixed[c] / (m.e - m.t), 40); }
    const N = 160, n = m.e - m.t - Math.abs(m.d), y0 = Math.max(m.t, m.t + m.d); if (!m.guess) for (let y = y0, k = 0; k < n; y += 4, k += 4) for (let c = 0; c < N; c++) this.shift[c] += Math.min(40, Math.abs(old.v[y * N + c] - f.v[(y - m.d) * N + c])) * 4 / n;
    // The lower part is drawn again from every frame: late pictures appear, and buttons floating over the page disappear.
    if (f.pos + m.e >= this.max) { const from = Math.max(m.t, Math.min(this.max - f.pos, Math.max(m.t, Math.round(H * .35)))); this.put(f, from, m.e); this.max = f.pos + m.e; }
    if (f.pos + m.t < this.min) { this.put(f, m.t, Math.min(m.e, this.min - f.pos)); this.min = f.pos + m.t; }
    if (f.pos + H >= this.bot.pos + this.bot.h) this.bot = f; if (f.pos <= this.top.pos) this.top = f; this.moves++;
    return this.height >= Math.min(this.most[0], this.most[1] / w) ? 'full' : 'moved';
  }
  finish() {
    const c = h('canvas'), g = c.getContext('2d', { alpha: false }), f = this.first; if (!f) return null;
    c.width = this.w; c.height = this.height; if (this.min === null) { g.drawImage(this.bot.c, 0, 0); return c; }
    const T = this.top, B = this.bot, o = -T.pos; for (const [k, p] of this.parts) g.drawImage(p.canvas, 0, k * 2048 + o);
    const cutT = Math.max(0, this.min - T.pos), cutB = Math.min(B.h, Math.max(0, this.max - B.pos)); if (cutT) g.drawImage(T.c, 0, 0, this.w, cutT, 0, 0, this.w, cutT); if (cutB < B.h) g.drawImage(B.c, 0, cutB, this.w, B.h - cutB, 0, B.pos + cutB + o, this.w, B.h - cutB);
    // Menus at the side that stay in place: shown once at the top, with their plain background below.
    const kind = i => { const z = this.zero[i] / this.sure, s = this.shift[i] / this.sure; return z < .6 && s < .6 ? 0 : z < s * .6 ? 1 : -1; }, side = order => { let n = 0; for (let k = 0; k < order.length; k++) { const q = kind(order[k]); if (q < 0) break; if (q > 0) n = k + 1; } return n; }, N = 160, px = this.w / N, all = [...Array(N).keys()], rev = [...all].reverse();
    // A menu has something near its top. A lone button floating lower down does not count, and at the right the scroll bar is left out of this.
    const y0 = Math.max(cutT, 0), y1 = Math.min(T.h, T.h - (B.h - cutB)), menu = (a, b) => { let n = 0; for (let y = y0; y < (y0 + y1) / 2; y++) { let lo = 255, hi = 0; for (let i = a; i < b; i++) { const v = T.v[y * N + i]; if (v < lo) lo = v; if (v > hi) hi = v; } if (hi - lo > 12) n++; } return n > 8; };
    let L = side(all), R = side(rev); if (!menu(0, L)) L = 0; if (!menu(N - R, N - 3)) { R = 0; while (R < 3 && kind(N - 1 - R) > 0) R++; }
    if (this.sure && L + R < N * .8) for (const [a, b] of [[0, L], [N - R, N]]) if (b > a) {
      const x = Math.floor(a * px), W = Math.ceil(b * px) - x; let row = y1 - 1, low = 1e9; for (let y = y0; y < y1; y++) { let lo = 255, hi = 0; for (let i = a; i < b; i++) { const v = T.v[y * N + i]; if (v < lo) lo = v; if (v > hi) hi = v; } if (hi - lo <= low) { low = hi - lo; row = y; } }
      const end = B.pos + cutB + o; if (end > y1) { g.imageSmoothingEnabled = false; g.drawImage(T.c, x, row, W, 1, x, y1, W, end - y1); } g.drawImage(T.c, x, y0, W, y1 - y0, x, y0, W, y1 - y0);
    }
    return c;
  }
}
Object.assign(IC, { scroll: 'M5 2.500h10v15H5zM10 6v8M7.500 11.500 10 14l2.500-2.500' });
Object.assign(Snap, {
  async long() {
    if (this.busy || !this.can()) return; if (!window.MediaStreamTrackProcessor) return toast('Scrolling snapshots need a newer version of Microsoft Edge or Google Chrome.', true);
    const v = await formDlg('Scrolling snapshot', [{ note: '1. Scroll the page to its beginning.' }, { note: '2. Choose the tab or window to share.' }, { note: '3. Scroll down slowly to the end of the page.' }, { note: '4. Come back here and press Finish.' }], { ok: 'Choose the page' }); if (!v || this.busy) return; this.busy = true;
    let st, d, r; const base = document.title, beep = () => { const n = performance.now(); if (n - beep.at < 1500) return; beep.at = n; this.click(); }; beep.at = 0;
    try {
      st = await this.share({ video: { cursor: 'never', frameRate: { ideal: 60 } }, audio: false, monitorTypeSurfaces: 'exclude' }); if (!st) return; const tr = st.getVideoTracks()[0], s = new Stitch(); let over = false, drop = false, full = false, failed = null;
      const size = h('b', { class: 'rtime', translate: 'no' }), say = h('p', { class: 'note' }), dot = h('i', { class: 'rdot on' }), end = () => { over = true; r?.cancel().catch(() => { }); }, bF = h('button', { class: 'btn pri', disabled: true, onclick: end }, 'Finish'), bC = h('button', { class: 'btn', onclick: () => { drop = true; end(); } }, 'Cancel');
      d = h('dialog', { class: 'dlg rdlg', style: 'width:400px', oncancel: e => { e.preventDefault(); bC.click(); }, onkeydown: e => e.stopPropagation() }, h('header', {}, h('h2', {}, 'Scrolling snapshot')), h('div', { class: 'db' }, h('div', { class: 'rrow' }, dot, size), say), h('footer', {}, bC, bF)); document.body.append(d); d.showModal(); addEventListener('hashchange', end); tr.addEventListener('ended', end);
      r = new MediaStreamTrackProcessor({ track: tr }).readable.getReader(); const from = performance.now(), late = setTimeout(() => { if (!s.first) { failed = Error('nothing was received from the screen.'); end(); } }, 8000); let was = '';
      try { while (!over) {
        const { done, value: f } = await r.read(); if (done || over) { f?.close(); break; } let q; try { q = s.add(f, f.displayWidth, f.displayHeight, performance.now() - from < 1500); } finally { f.close(); }
        bF.disabled = false; size.textContent = `${s.w} × ${s.height}`; if (q === 'lost') beep(); document.title = (q === 'lost' ? '▲ ' : '● ') + s.height;
        if (q !== was) { was = q; dot.classList.toggle('off', q === 'lost'); say.textContent = q === 'lost' ? 'That was too fast. Scroll back up a little until this message goes away, then continue slowly.' : 'Scroll down slowly to the end of the page. Then come back here and press Finish.'; } if (q === 'full') { full = true; break; }
      } } finally { clearTimeout(late); removeEventListener('hashchange', end); }
      if (drop) return; if (failed) throw failed; const c = s.finish(); if (!c) throw Error('nothing was received from the screen.'); st.getTracks().forEach(t => t.stop()); this.click();
      const b = await new Promise((ok, no) => c.toBlob(x => x ? ok(x) : no(Error('the picture is too large.')), 'image/png')); await Shell.create('snap', this.pic(await readAs(b, 'DataURL'), c.width, c.height), this.name('Snapshot')); window.focus();
      if (full) toast('The picture has reached its greatest length, so it ends there.'); else if (!s.moves) toast('The page did not move, so the picture shows only what was visible.', true);
    } catch (e) { console.error(e); toast('The picture could not be taken: ' + e.message, true); }
    finally { document.title = d ? document.title.replace(/^[●▲] \d+$/, base) : base; r?.cancel().catch(() => { }); st?.getTracks().forEach(t => t.stop()); d?.remove(); this.busy = false; }
  }
});
