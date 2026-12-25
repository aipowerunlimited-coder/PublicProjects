'use strict';
/* ===== Snapshots and screen recordings =====
   The browser always asks which screen, window or tab to share, and only for that one time.
   A picture is kept as it was taken; crop and marks are stored beside it and drawn on top. */
Object.assign(IC, {
  camera: 'M3 6h3l1.500-2h5L14 6h3v10H3zM13 10.800a3 3 0 1 1-6 0 3 3 0 0 1 6 0z', rec: 'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0zM12.500 10a2.500 2.500 0 1 1-5 0 2.500 2.500 0 0 1 5 0z', cursor: 'M5 3l10 7-4.500 1 2.500 5-2 1-2.500-5L5 15z',
  sarrow: 'M4 16 16 4M9 4h7v7', sline: 'M4 16 16 4', sbox: 'M3 5h14v10H3z', soval: 'M17 10c0 3-3 5-7 5s-7-2-7-5 3-5 7-5 7 2 7 5z', smark: 'M4 13 12.500 4.500l3 3L7 16H4zM3 18h14', snum: 'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0zM8.500 8 10.500 6.500V13.500', sblur: 'M3 4h4v4H3zM11 4h4v4h-4zM7 8h4v4H7zM15 8h2v4h-2zM3 12h4v4H3zM11 12h4v4h-4z', scover: 'M3 5h14v10H3zM3 9l4-4M3 14l9-9M7 15 17 5M12 15l5-5', crop: 'M6 2.500V14h11.500M2.500 6H14v11.500'
});
const Snap = {
  busy: false, delay: null, sound: true,
  can() { if (navigator.mediaDevices?.getDisplayMedia) return true; toast('Taking pictures of the screen needs Microsoft Edge or Google Chrome on a computer.', true); return false; },
  // null: the person closed the browser's question without choosing
  async share(o, stay) {
    const extra = {}; if (stay && window.CaptureController) try { extra.controller = new CaptureController(); extra.controller.setFocusBehavior?.('no-focus-change'); } catch { delete extra.controller; }
    try { return await navigator.mediaDevices.getDisplayMedia({ ...o, ...extra, selfBrowserSurface: 'include', surfaceSwitching: 'exclude' }); }
    catch (e) { if (e.name !== 'NotAllowedError' && e.name !== 'AbortError') toast('The screen could not be shared: ' + e.message, true); return null; }
  },
  wait(s, show, gone) { return new Promise(ok => { let n = s; if (!n) return ok(true); show(n); const t = setInterval(() => { if (gone()) { clearInterval(t); ok(false); } else if (--n > 0) show(n); else { clearInterval(t); ok(true); } }, 1000); }); },
  async shoot() {
    if (this.busy || !this.can()) return; this.busy = true; let st;
    try {
      st = await this.share({ video: { cursor: 'never' }, audio: false }, true); if (!st) return;
      const tr = st.getVideoTracks()[0], still = this.watch(st, tr), whole = tr.getSettings().displaySurface === 'monitor', s = this.delay ?? (whole ? 3 : 0);
      if (!await this.wait(s, n => toast('Picture in ' + n + '… Switch to what you want to show.'), () => tr.readyState === 'ended')) return still.end(); $$('.toast').forEach(t => t.remove()); if (s) await new Promise(r => setTimeout(r, 120));
      const c = await still.take(); still.end(); if (s) this.click();
      await Shell.create('snap', this.pic(c.toDataURL('image/png'), c.width, c.height), this.name('Snapshot')); if (s) window.focus();
    } catch (e) { console.error(e); toast('The picture could not be taken: ' + e.message, true); } finally { st?.getTracks().forEach(t => t.stop()); this.busy = false; }
  },
  // Keeps the newest frame, so a picture can be taken even while this window is hidden behind another one.
  watch(st, tr) {
    let last = null, dead = false, got; const first = new Promise(ok => got = ok), draw = (f, w, H) => { const c = h('canvas'); c.width = w; c.height = H; c.getContext('2d').drawImage(f, 0, 0); return c; }, late = () => new Promise((ok, no) => setTimeout(() => no(Error('nothing was received from the screen.')), 8000));
    if (window.MediaStreamTrackProcessor) {
      const r = new MediaStreamTrackProcessor({ track: tr }).readable.getReader();
      (async () => { for (;;) { const { done, value } = await r.read(); if (done || dead) { value?.close(); break; } last?.close(); last = value; got(); } })().catch(() => { });
      return { take: async () => { await Promise.race([first, late()]); return draw(last, last.displayWidth, last.displayHeight); }, end() { dead = true; r.cancel().catch(() => { }); last?.close(); last = null; } };
    }
    const v = h('video', { muted: true }); v.muted = true; v.srcObject = st; v.onloadeddata = () => got(); v.play().catch(() => { });
    return { take: async () => { await Promise.race([first, late()]); return draw(v, v.videoWidth, v.videoHeight); }, end() { v.srcObject = null; } };
  },
  click() { try { const a = new AudioContext(), g = a.createGain(), o = a.createOscillator(); o.type = 'triangle'; o.frequency.setValueAtTime(1500, a.currentTime); o.frequency.exponentialRampToValueAtTime(500, a.currentTime + .07); g.gain.setValueAtTime(.12, a.currentTime); g.gain.exponentialRampToValueAtTime(.001, a.currentTime + .09); o.connect(g).connect(a.destination); o.start(); o.stop(a.currentTime + .1); o.onended = () => a.close(); } catch { } },
  name(n) { const d = new Date(), p = x => String(x).padStart(2, '0'); return `${Lang.tr(n)} ${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}.${p(d.getMinutes())}.${p(d.getSeconds())}`; },
  pic: (img, w, H) => ({ kind: 'pic', img, w, h: H, crop: null, marks: [] }),
  async fromFile(b, type) { const src = await readAs(new Blob([b], { type }), 'DataURL'), i = await loadImg(src); return this.pic(src, i.naturalWidth, i.naturalHeight); },
  fromVideo: (b, type) => ({ kind: 'rec', video: new Blob([b], { type }), mime: type, dur: 0 }),
  async openPic() { const f = await pickFile('.png,.jpg,.jpeg,.webp,.gif,.bmp,.mp4,.webm'); if (f) Shell.openFile(f); },

  /* ---- recording ---- */
  // Video files need one even picture size from start to end, but windows have odd sizes and get resized.
  // Every frame is therefore drawn onto a picture of fixed size. A motionless screen is repeated twice a second.
  steady(tr) {
    if (!window.MediaStreamTrackProcessor || !window.MediaStreamTrackGenerator) { const s = tr.getSettings(); return { track: tr, w: s.width || 1920, h: s.height || 1080, ready: Promise.resolve(), shrink() { }, end() { } }; }
    const r = new MediaStreamTrackProcessor({ track: tr }).readable.getReader(), out = new MediaStreamTrackGenerator({ kind: 'video' }), wr = out.writable.getWriter(), o = { track: out, w: 0, h: 0, end() { if (dead) return; dead = true; clearInterval(t); r.cancel().catch(() => { }); wr.close().catch(() => { }); } }; let c, g, dead = false, last = 0, max = [2560, 1600]; o.shrink = () => { max = [1280, 800]; c = null; };
    const put = () => { if (dead || wr.desiredSize <= 0) return; last = performance.now(); const f = new VideoFrame(c, { timestamp: Math.round(last * 1000) }); wr.write(f).catch(() => f.close()); }, t = setInterval(() => { if (c && performance.now() - last > 450) put(); }, 250);
    o.ready = new Promise((ok, no) => {
      setTimeout(() => no(Error('nothing was received from the screen.')), 8000);
      (async () => { for (;;) {
        const { done, value: f } = await r.read(); if (done || dead) { f?.close(); break; } const w = f.displayWidth, H = f.displayHeight;
        if (!c) { const k = Math.min(1, max[0] / Math.max(w, H), max[1] / Math.min(w, H)); o.w = Math.max(64, Math.round(w * k / 2) * 2); o.h = Math.max(64, Math.round(H * k / 2) * 2); c = new OffscreenCanvas(o.w, o.h); g = c.getContext('2d', { alpha: false }); }
        const near = Math.abs(w - o.w) < 3 && Math.abs(H - o.h) < 3, k = near ? 0 : Math.min(o.w / w, o.h / H), W = near ? o.w : w * k, h2 = near ? o.h : H * k; g.fillStyle = '#000'; g.fillRect(0, 0, o.w, o.h); g.drawImage(f, (o.w - W) / 2, (o.h - h2) / 2, W, h2); f.close(); put(); ok();
      } })().catch(no);
    });
    return o;
  },
  // Makes a short trial, so a recording never turns out to have no picture. Also warms up the video encoder.
  trial: (film, mimeType) => new Promise(ok => {
    let x; const end = v => { clearTimeout(t); if (x) { x.ondataavailable = x.onerror = null; if (x.state !== 'inactive') x.stop(); } ok(v); }, t = setTimeout(() => end(false), 7000);
    try { x = new MediaRecorder(new MediaStream([film.track]), { mimeType }); x.ondataavailable = e => { if (e.data.size) end(true); }; x.onerror = () => end(false); x.start(250); } catch { end(false); }
  }),
  async format(film) {
    const all = ['video/mp4;codecs=avc1.64003E,mp4a.40.2', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'].filter(m => MediaRecorder.isTypeSupported(m)); await film.ready;
    for (const m of all) if (await this.trial(film, m)) return m; film.shrink(); for (const m of all) if (await this.trial(film, m)) return m; throw Error('this computer could not make a video just now. Close other programs and try again.');
  },
  async record() {
    if (this.busy || !this.can()) return;
    const v = await formDlg('Record the screen', [{ k: 'mic', label: 'Record my voice with the microphone', type: 'check', v: localStorage.deskleafMic === '1' }, { k: 'sys', label: 'Record the sound of the computer', type: 'check', v: localStorage.deskleafSys !== '0' }, { note: 'Next, choose what to share. To include the computer’s sound, also switch on the sound option there.' }, { note: 'The recording stays on this computer. It is not sent anywhere.' }], { ok: 'Choose what to record' });
    if (!v || this.busy) return; localStorage.deskleafMic = v.mic ? '1' : '0'; localStorage.deskleafSys = v.sys ? '1' : '0'; this.busy = true;
    let st, mic, ac, d, tick, film; const leave = e => { e.preventDefault(); e.returnValue = ''; };
    try {
      st = await this.share({ video: { frameRate: { ideal: 30, max: 30 } }, audio: v.sys, ...(v.sys ? { systemAudio: 'include' } : {}) }); if (!st) return; film = this.steady(st.getVideoTracks()[0]); film.ready.catch(() => { });
      if (v.mic) try { mic = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch { toast('The microphone is not available, so your voice will not be recorded.', true); }
      const tr = st.getVideoTracks()[0], snd = [st, mic].filter(s => s?.getAudioTracks().length); let audio = snd[0]?.getAudioTracks()[0];
      if (snd.length > 1) { ac = new AudioContext(); const out = ac.createMediaStreamDestination(); for (const s of snd) ac.createMediaStreamSource(new MediaStream(s.getAudioTracks())).connect(out); audio = out.stream.getAudioTracks()[0]; }
      let stop, drop = false; const time = h('b', { class: 'rtime', translate: 'no' }, '0:00'), say = h('p', { class: 'note' }), dot = h('i', { class: 'rdot' });
      const bP = h('button', { class: 'btn', disabled: true, onclick: () => hold() }, 'Pause'), bS = h('button', { class: 'btn pri', disabled: true, onclick: () => stop?.() }, 'Stop and save'), bC = h('button', { class: 'btn', onclick: async () => { if (!stop) { drop = true; tr.stop(); return; } if (await confirmDlg('Throw away the recording', 'What you have recorded so far will be lost.', 'Throw away')) { drop = true; stop(); } } }, 'Cancel');
      d = h('dialog', { class: 'dlg rdlg', style: 'width:380px', oncancel: e => e.preventDefault(), onkeydown: e => e.stopPropagation() }, h('header', {}, h('h2', {}, 'Record the screen')), h('div', { class: 'db' }, h('div', { class: 'rrow' }, dot, time), say), h('footer', {}, bC, bP, bS)); document.body.append(d); d.showModal(); addEventListener('beforeunload', leave);
      const fmt = this.format(film); fmt.catch(() => { });
      if (!await this.wait(3, n => { time.textContent = n; say.textContent = 'Get ready. Switch to what you want to show.'; }, () => tr.readyState === 'ended')) return; say.textContent = 'Getting ready…'; const mime = await fmt; if (drop || tr.readyState === 'ended') return;
      const rec = new MediaRecorder(new MediaStream([film.track, audio].filter(Boolean)), { mimeType: mime, videoBitsPerSecond: clamp(film.w * film.h * 2.4, 25e5, 12e6), audioBitsPerSecond: 128000 }), parts = []; let run = 0, from = Date.now(), broke = null;
      const spent = () => run + (rec.state === 'recording' ? Date.now() - from : 0), mmss = t => Math.floor(t / 60000) + ':' + String(Math.floor(t / 1000) % 60).padStart(2, '0');
      const hold = () => { if (rec.state === 'recording') { run = spent(); rec.pause(); } else if (rec.state === 'paused') { from = Date.now(); rec.resume(); } const p = rec.state === 'paused'; bP.textContent = p ? 'Continue' : 'Pause'; dot.classList.toggle('off', p); };
      await new Promise(done => {
        const go = () => { removeEventListener('hashchange', go); if (rec.state === 'inactive') return done(); run = spent(); rec.stop(); };
        rec.ondataavailable = e => { if (e.data.size) parts.push(e.data); }; rec.onerror = e => { broke = e.error || Error('unknown'); go(); }; rec.onstop = done; tr.addEventListener('ended', go); addEventListener('hashchange', go);
        stop = go; rec.start(1000); from = Date.now(); bP.disabled = bS.disabled = false; say.textContent = 'Recording. Come back here to stop, or press “Stop sharing” in the browser’s bar.'; dot.classList.add('on'); const base = document.title; tick = setInterval(() => { time.textContent = mmss(spent()); document.title = '● ' + mmss(spent()); }, 500); rec.addEventListener('stop', () => document.title = base);
      });
      if (drop) return; if (!parts.length) throw broke || Error('nothing was recorded.');
      const type = mime.split(';')[0], video = new Blob(parts, { type }), name = this.name('Recording');
      try { await Shell.create('snap', { kind: 'rec', video, mime: type, dur: run / 1000 }, name); if (broke) toast('The recording stopped early, but everything until then was kept.', true); }
      catch (e) { console.error(e); Shell.download(video, name + (type === 'video/mp4' ? '.mp4' : '.webm')); toast('There was no room to keep the recording here, so it was saved to your Downloads folder.', true); }
    } catch (e) { console.error(e); toast('The recording did not work: ' + e.message, true); }
    finally { clearInterval(tick); film?.end(); removeEventListener('beforeunload', leave); for (const s of [st, mic]) s?.getTracks().forEach(t => t.stop()); ac?.close(); d?.remove(); this.busy = false; }
  }
};
document.addEventListener('paste', e => { // Windows+Shift+S, then Ctrl+V on the home screen
  const f = !Shell.meta && [...e.clipboardData.files].find(x => /^image\/(png|jpeg|webp|gif|bmp)$/.test(x.type)); if (!f || $('dialog[open]')) return; e.preventDefault();
  f.arrayBuffer().then(b => Snap.fromFile(b, f.type)).then(d => Shell.create('snap', d, Snap.name('Snapshot'))).catch(x => toast(x.message, true));
});

/* ---- drawing the marks ---- */
const markBox = m => {
  if (m.t === 'pen' || m.t === 'mark') { const X = m.pts.map(p => p[0]), Y = m.pts.map(p => p[1]), x = Math.min(...X), y = Math.min(...Y); return { x, y, w: Math.max(...X) - x, h: Math.max(...Y) - y }; }
  if (m.t === 'text') { const c = markBox.c ||= h('canvas').getContext('2d'); c.font = markFont(m); const L = m.s.split('\n'); return { x: m.x, y: m.y, w: Math.max(...L.map(l => c.measureText(l).width), 8), h: L.length * m.size * 1.25 }; }
  if (m.t === 'num') return { x: m.x - m.size, y: m.y - m.size, w: m.size * 2, h: m.size * 2 };
  return { x: Math.min(m.x, m.x + m.w), y: Math.min(m.y, m.y + m.h), w: Math.abs(m.w), h: Math.abs(m.h) };
};
const markFont = m => `600 ${m.size}px "Segoe UI","Nirmala UI",sans-serif`, light = c => { const [r, g, b] = rgb(hex(c) || '#000000'); return r * .3 + g * .59 + b * .11 > 150; };
function paintMark(c, m, img) {
  const b = markBox(m); c.save(); c.strokeStyle = c.fillStyle = m.color; c.lineWidth = m.size; c.lineCap = c.lineJoin = 'round';
  if (m.t === 'blur') { // whole blocks of one colour: what was underneath is not in the saved picture
    const x = Math.floor(b.x), y = Math.floor(b.y), W = Math.ceil(b.w), H = Math.ceil(b.h), n = Math.max(10, Math.round(Math.min(Math.max(W, H) / 8, 28 * m.u))), k = h('canvas'); k.width = Math.max(1, Math.ceil(W / n)); k.height = Math.max(1, Math.ceil(H / n));
    const q = k.getContext('2d'); let s = img, sx = x, sy = y, sw = W, sh = H; while (sw > k.width * 2 || sh > k.height * 2) { const t = h('canvas'); t.width = Math.max(k.width, sw >> 1); t.height = Math.max(k.height, sh >> 1); t.getContext('2d').drawImage(s, sx, sy, sw, sh, 0, 0, t.width, t.height); s = t; sx = sy = 0; sw = t.width; sh = t.height; }
    q.drawImage(s, sx, sy, sw, sh, 0, 0, k.width, k.height); c.imageSmoothingEnabled = false; c.beginPath(); c.rect(x, y, W, H); c.clip(); c.drawImage(k, x, y, W, H);
  } else if (m.t === 'cover') c.fillRect(b.x, b.y, b.w, b.h);
  else if (m.t === 'box') { c.lineJoin = 'miter'; c.strokeRect(b.x, b.y, b.w, b.h); }
  else if (m.t === 'oval') { c.beginPath(); c.ellipse(b.x + b.w / 2, b.y + b.h / 2, b.w / 2, b.h / 2, 0, 0, 7); c.stroke(); }
  else if (m.t === 'pen' || m.t === 'mark') { if (m.t === 'mark') { c.globalAlpha = .4; c.globalCompositeOperation = 'multiply'; c.lineWidth = m.size * 4; c.lineCap = 'butt'; } c.beginPath(); m.pts.forEach((p, i) => i ? c.lineTo(...p) : c.moveTo(...p)); if (m.pts.length === 1) c.lineTo(m.pts[0][0] + .1, m.pts[0][1]); c.stroke(); }
  else if (m.t === 'line' || m.t === 'arrow') {
    const L = Math.hypot(m.w, m.h) || 1, a = Math.atan2(m.h, m.w), g = m.t === 'arrow' ? Math.min(m.size * 4.2, L * .6) : 0; c.translate(m.x, m.y); c.rotate(a); c.beginPath(); c.moveTo(0, 0); c.lineTo(L - g * .8, 0); c.stroke();
    if (g) { c.beginPath(); c.moveTo(L, 0); c.lineTo(L - g, -g * .55); c.lineTo(L - g * .75, 0); c.lineTo(L - g, g * .55); c.closePath(); c.fill(); }
  } else if (m.t === 'num') { c.beginPath(); c.arc(m.x, m.y, m.size, 0, 7); c.fill(); c.fillStyle = light(m.color) ? '#1b1b1b' : '#fff'; c.font = `700 ${m.size * 1.15}px "Segoe UI",sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(m.n, m.x, m.y + m.size * .06); }
  else if (m.t === 'text') { c.font = markFont(m); c.textBaseline = 'top'; c.lineWidth = m.size * .22; c.strokeStyle = light(m.color) ? '#1b1b1b' : '#fff'; m.s.split('\n').forEach((l, i) => { const y = m.y + i * m.size * 1.25; c.strokeText(l, m.x, y); c.fillText(l, m.x, y); }); }
  c.restore();
}
const MARKS = [['sel', 'Select', 'cursor'], ['arrow', 'Arrow', 'sarrow'], ['line', 'Line', 'sline'], ['box', 'Box', 'sbox'], ['oval', 'Circle', 'soval'], ['text', 'Text', 'text'], ['num', 'Number', 'snum'], ['pen', 'Pen', 'pen'], ['mark', 'Highlighter', 'smark'], ['blur', 'Blur', 'sblur'], ['cover', 'Cover up', 'scover']];
const SIZES_S = { Thin: 3, Medium: 5, Thick: 9 };
// Whatever a restored backup contains, only complete marks of a known kind are drawn.
const okMark = m => { if (!m || !MARKS.some(k => k[0] === m.t && k[0] !== 'sel') || !okCol(m.color) || !(m.size > 0 && m.size < 2000)) return false; m.u = m.u > 0 ? +m.u : 1; if (m.t === 'pen' || m.t === 'mark') return Array.isArray(m.pts) && m.pts.length > 0 && m.pts.every(p => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1])); if (m.t === 'text') m.s = String(m.s ?? ''); if (m.t === 'num') m.n = +m.n || 1; return [m.x, m.y, ...(/^(text|num)$/.test(m.t) ? [] : [m.w, m.h])].every(Number.isFinite); };

function mountSnap(o) { return o.data.kind === 'rec' ? mountRec(o) : mountPic(o); }
const capGroup = () => ['Capture', [{ icon: 'camera', label: 'Snapshot', run: () => Snap.shoot() }, { icon: 'scroll', label: 'Scrolling snapshot', run: () => Snap.long() }, { icon: 'rec', label: 'Record', run: () => Snap.record() }, { icon: 'timer', label: 'Delay', menu: () => [[null, 'Automatic'], [0, 'No delay'], [3, '3 seconds'], [5, '5 seconds'], [10, '10 seconds']].map(([v, l]) => ({ label: l, on: Snap.delay === v, run: () => Snap.delay = v })) }, { icon: 'open', label: 'Open a picture', run: () => Snap.openPic() }]];

/* ---- a recording ---- */
function mountRec({ ws, sb, data, meta }) {
  if (!(data.video instanceof Blob)) throw Error('the recording is missing.');
  const mp4 = /mp4/.test(data.mime), url = URL.createObjectURL(data.video), v = h('video', { controls: true, src: url, class: 'svid', playsinline: true }), st = h('span', { translate: 'no' }); let fixed = false; sb.append(st); ws.append(h('div', { class: 'svw' }, v));
  const info = () => { const t = Math.round(Number.isFinite(v.duration) ? v.duration : data.dur || 0); st.textContent = `${v.videoWidth} × ${v.videoHeight}   ${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}   ${(data.video.size / 1e6).toFixed(1)} MB`; };
  v.onloadedmetadata = () => { if (v.duration === Infinity && !fixed) { fixed = true; v.currentTime = 1e7; v.addEventListener('seeked', () => { v.currentTime = 0; }, { once: true }); } info(); }; v.ondurationchange = info; v.onerror = () => toast('This video cannot be played here.', true);
  const still = () => { if (!v.videoWidth) return; v.pause(); const c = h('canvas'); c.width = v.videoWidth; c.height = v.videoHeight; c.getContext('2d').drawImage(v, 0, 0); Shell.create('snap', Snap.pic(c.toDataURL('image/png'), c.width, c.height), Snap.name('Snapshot')); };
  const rib = new Ribbon({ Home: [capGroup(), ['Recording', [{ icon: 'image', label: 'Picture of this moment', run: still }, { icon: 'download', label: 'Save the video', run: () => Shell.save(0, true) }]]] }, at => Shell.fileMenu(at));
  return { ribbon: rib, getData: () => ({ ...data }), exports: [{ ext: mp4 ? 'mp4' : 'webm', label: mp4 ? 'Video (.mp4)' : 'Video (.webm)', mime: mp4 ? 'video/mp4' : 'video/webm', make: () => data.video }], print: () => toast('A recording cannot be printed. Take a picture of a moment in it first.'), undo() { }, redo() { }, destroy() { v.removeAttribute('src'); v.load(); URL.revokeObjectURL(url); } };
}

/* ---- a picture ---- */
function mountPic({ ws, sb, data, meta }) {
  const D = { kind: 'pic', img: data.img || null, w: 0, h: 0, crop: data.crop || null, marks: (Array.isArray(data.marks) ? data.marks : []).filter(okMark) };
  let img = null, tool = 'arrow', sel = null, color = localStorage.deskleafInk || '#e0261b', thick = 'Medium', zoom = 1, fit = true, cut = null, tx = null, dead = false, past = [], next = []; if (!okCol(color)) color = '#e0261b';
  const cv = h('canvas', { class: 'scv' }), ov = h('canvas', { class: 'sov' }), stg = h('div', { class: 'sstage' }, cv, ov), scr = h('div', { class: 'sscr', tabindex: '0', 'aria-label': 'Picture' }, stg), bar = h('div', { class: 'scrop', hidden: true }, h('span', {}, 'Drag over the part you want to keep'), h('button', { class: 'btn pri', onclick: () => crop(true) }, 'Crop'), h('button', { class: 'btn', onclick: () => crop(false) }, 'Cancel'));
  const info = h('span', { translate: 'no' }), zl = h('button', { translate: 'no', title: 'Fit to window', onclick: () => { fit = true; lay(); } }), zr = h('input', { type: 'range', min: 10, max: 300, 'aria-label': 'Zoom', oninput: () => { fit = false; zoom = zr.value / 100; lay(); } });
  const C = () => D.crop || { x: 0, y: 0, w: D.w, h: D.h }, u = () => Math.max(1, Math.min(C().w, C().h * 1.78) / 1280), width = () => SIZES_S[thick] * u();
  const full = () => { const r = cut === null ? C() : { x: 0, y: 0, w: D.w, h: D.h }; return r; };
  const render = (c, r) => { c.width = Math.round(r.w); c.height = Math.round(r.h); const g = c.getContext('2d'); g.translate(-r.x, -r.y); g.drawImage(img, 0, 0); for (const m of D.marks) if (m !== tx?.m) paintMark(g, m, img); return c; };
  const draw = () => { if (img && !dead) { render(cv, full()); over(); info.textContent = `${Math.round(full().w)} × ${Math.round(full().h)}`; } };
  function lay() { if (!img || dead) return; const b = scr.getBoundingClientRect(), r = full(); if (fit) zoom = Math.max(.05, Math.min(1, (b.width - 40) / r.w, r.h > r.w * 2.2 ? 1 : (b.height - 40) / r.h)); stg.style.width = r.w * zoom + 'px'; stg.style.height = r.h * zoom + 'px'; zr.value = zoom * 100; zl.textContent = Math.round(zoom * 100) + '%'; over(); if (tx) placeText(); }
  function over() {
    const r = full(), p = Math.min(devicePixelRatio || 1, Math.sqrt(3e7 / (r.w * r.h)) / zoom, 32000 / (Math.max(r.w, r.h) * zoom)); ov.width = Math.max(1, r.w * zoom * p); ov.height = Math.max(1, r.h * zoom * p); const g = ov.getContext('2d'); g.scale(zoom * p, zoom * p); g.translate(-r.x, -r.y); const px = 1 / zoom;
    if (cut) { g.fillStyle = '#0009'; g.beginPath(); g.rect(0, 0, D.w, D.h); g.rect(cut.x, cut.y, cut.w, cut.h); g.fill('evenodd'); g.strokeStyle = '#fff'; g.lineWidth = 2 * px; g.strokeRect(cut.x, cut.y, cut.w, cut.h); }
    else if (cut === false) { g.fillStyle = '#0006'; g.fillRect(0, 0, D.w, D.h); }
    if (sel && !tx) { const b = markBox(sel), d = 4 * px; g.strokeStyle = '#0a84ff'; g.lineWidth = 1.5 * px; g.setLineDash([5 * px, 4 * px]); if (!/^(line|arrow)$/.test(sel.t)) g.strokeRect(b.x - d, b.y - d, b.w + 2 * d, b.h + 2 * d); g.setLineDash([]); for (const [x, y] of grips(sel)) { g.beginPath(); g.arc(x, y, 5 * px, 0, 7); g.fillStyle = '#fff'; g.fill(); g.stroke(); } }
  }
  const grips = m => /^(line|arrow)$/.test(m.t) ? [[m.x, m.y], [m.x + m.w, m.y + m.h]] : /^(box|oval|blur|cover)$/.test(m.t) ? [[m.x, m.y], [m.x + m.w, m.y], [m.x + m.w, m.y + m.h], [m.x, m.y + m.h]] : [];
  const state = () => JSON.stringify({ crop: D.crop, marks: D.marks }), keep = s => { if (s === state()) return; past.push(s); if (past.length > 200) past.shift(); next = []; Shell.dirty(); }, act = f => { const s = state(); f(); keep(s); draw(); rib.refresh(); };
  const step = (a, b) => { endText(); if (!a.length || cut !== null) return; b.push(state()); Object.assign(D, JSON.parse(a.pop())); sel = null; lay(); draw(); rib.refresh(); Shell.dirty(); };
  const at = e => { const b = stg.getBoundingClientRect(), r = full(); return { x: (e.clientX - b.left) / zoom + r.x, y: (e.clientY - b.top) / zoom + r.y }; }, near = (p, q, d) => Math.hypot(p.x - q[0], p.y - q[1]) < d / zoom;
  const hit = p => [...D.marks].reverse().find(m => { const d = Math.max(6 / zoom, m.size); if (/^(line|arrow)$/.test(m.t)) { const L = m.w * m.w + m.h * m.h || 1, k = clamp(((p.x - m.x) * m.w + (p.y - m.y) * m.h) / L, 0, 1); return Math.hypot(p.x - m.x - k * m.w, p.y - m.y - k * m.h) < d; } if (/^(pen|mark)$/.test(m.t)) return m.pts.some(q => Math.hypot(p.x - q[0], p.y - q[1]) < d * 2.5); const b = markBox(m), i = p.x > b.x - d && p.x < b.x + b.w + d && p.y > b.y - d && p.y < b.y + b.h + d; return i && !(m.t === 'box' && p.x > b.x + d && p.x < b.x + b.w - d && p.y > b.y + d && p.y < b.y + b.h - d); });
  const drag = (e, move, up) => { ov.setPointerCapture(e.pointerId); const mv = q => move(at(q), q), end = () => { ov.removeEventListener('pointermove', mv); ov.removeEventListener('pointerup', end); ov.removeEventListener('pointercancel', end); up(); }; ov.addEventListener('pointermove', mv); ov.addEventListener('pointerup', end); ov.addEventListener('pointercancel', end); };
  ov.addEventListener('pointerdown', e => {
    if (e.button || !img) return; e.preventDefault(); scr.focus({ preventScroll: true }); const p = at(e); if (tx) { endText(); if (tool === 'text') return; }
    if (cut !== null) return drag(e, q => { const X = clamp(Math.min(p.x, q.x), 0, D.w), Y = clamp(Math.min(p.y, q.y), 0, D.h); cut = { x: Math.round(X), y: Math.round(Y), w: Math.round(clamp(Math.max(p.x, q.x), 0, D.w) - X), h: Math.round(clamp(Math.max(p.y, q.y), 0, D.h) - Y) }; over(); }, () => { if (cut && (cut.w < 8 || cut.h < 8)) { cut = false; over(); } });
    const s0 = state(), g = sel && grips(sel).findIndex(q => near(p, q, 9));
    if (sel && g >= 0) { const m = sel, o = { ...m }; return drag(e, (q, ev) => { if (/^(line|arrow)$/.test(m.t)) { if (g) { m.w = q.x - o.x; m.h = q.y - o.y; if (ev.shiftKey) straight(m); } else { m.x = q.x; m.y = q.y; m.w = o.x + o.w - q.x; m.h = o.y + o.h - q.y; } } else { const l = g === 0 || g === 3, t = g < 2; if (l) { m.x = q.x; m.w = o.x + o.w - q.x; } else m.w = q.x - o.x; if (t) { m.y = q.y; m.h = o.y + o.h - q.y; } else m.h = q.y - o.y; } draw(); }, () => { keep(s0); draw(); }); }
    const m0 = tool === 'sel' ? hit(p) : sel && hit(p) === sel ? sel : null;
    if (tool === 'sel' || m0) { sel = m0 || null; draw(); rib.refresh(); if (!m0) return; const o = clone(m0); return drag(e, q => { const dx = q.x - p.x, dy = q.y - p.y; if (o.pts) m0.pts = o.pts.map(z => [z[0] + dx, z[1] + dy]); else { m0.x = o.x + dx; m0.y = o.y + dy; } draw(); }, () => { keep(s0); draw(); }); }
    const base = { t: tool, color: tool === 'mark' && color === '#e0261b' ? '#ffe100' : tool === 'cover' && color === '#e0261b' ? '#000000' : color, size: width(), u: u() }; sel = null;
    if (tool === 'text') return startText({ ...base, x: p.x, y: p.y - 12 * u(), size: { Thin: 20, Medium: 28, Thick: 44 }[thick] * u(), s: '' }, true);
    if (tool === 'num') { sel = null; return act(() => { const n = Math.max(0, ...D.marks.filter(m => m.t === 'num').map(m => m.n)) + 1; D.marks.push({ ...base, x: p.x, y: p.y, size: { Thin: 14, Medium: 20, Thick: 30 }[thick] * u(), n }); }); }
    const m = /^(pen|mark)$/.test(tool) ? { ...base, pts: [[p.x, p.y]] } : { ...base, x: p.x, y: p.y, w: 0, h: 0 }; D.marks.push(m); draw();
    drag(e, (q, ev) => { if (m.pts) { if (ev.shiftKey || m.t === 'mark') m.pts[1] = [q.x, ev.shiftKey || Math.abs(q.y - p.y) < 14 / zoom ? p.y : q.y]; else m.pts.push([q.x, q.y]); } else { m.w = q.x - p.x; m.h = q.y - p.y; if (ev.shiftKey) /^(line|arrow)$/.test(m.t) ? straight(m) : (m.h = Math.sign(m.h || 1) * Math.abs(m.w)); } draw(); }, () => { if (!m.pts && Math.hypot(m.w, m.h) * zoom < 5) D.marks.pop(); else { keep(s0); if (!m.pts) sel = m; } draw(); rib.refresh(); });
  });
  const straight = m => { const L = Math.hypot(m.w, m.h), a = Math.round(Math.atan2(m.h, m.w) / (Math.PI / 4)) * Math.PI / 4; m.w = Math.cos(a) * L; m.h = Math.sin(a) * L; };
  ov.addEventListener('dblclick', e => { const m = hit(at(e)); if (m?.t === 'text' && !tx) startText(m); });
  function startText(m, isNew) { endText(); sel = null; const a = h('textarea', { class: 'stx', spellcheck: 'false', 'aria-label': 'Text', rows: 1, value: m.s }); tx = { m, a, isNew, s0: state() }; a.oninput = () => placeText(); a.onkeydown = e => { e.stopPropagation(); if (e.key === 'Escape') { e.preventDefault(); endText(); scr.focus(); } }; a.onblur = () => endText(); stg.append(a); draw(); placeText(); setTimeout(() => a.focus(), 0); }
  function placeText() { const { m, a } = tx, r = full(), b = markBox({ ...m, s: a.value || ' ' }); Object.assign(a.style, { left: (m.x - r.x) * zoom + 'px', top: (m.y - r.y) * zoom + 'px', width: Math.max(60, (b.w + m.size) * zoom) + 'px', height: b.h * zoom + 6 + 'px', font: `600 ${m.size * zoom}px/1.25 "Segoe UI","Nirmala UI",sans-serif`, color: m.color }); }
  function endText() { if (!tx) return; const { m, a, isNew, s0 } = tx; tx = null; const s = a.value.replace(/\s+$/, ''); a.onblur = null; a.remove(); if (dead) return; if (isNew) { if (s) { m.s = s; D.marks.push(m); } } else if (s) m.s = s; else D.marks.splice(D.marks.indexOf(m), 1); keep(s0); sel = s ? m : null; draw(); rib.refresh(); }
  function crop(ok) { if (cut === null) return; const r = cut; cut = null; bar.hidden = true; if (ok && r) act(() => D.crop = r); fit = true; lay(); draw(); rib.refresh(); }
  const need = () => { if (img) { endText(); if (cut !== null) crop(false); return true; } toast('Take a snapshot or open a picture first.'); }, final = () => render(h('canvas'), C()), blob = (t, q) => { endText(); if (!img) throw Error(Lang.tr('there is no picture yet.')); return new Promise(ok => final().toBlob(ok, t, q)); };
  const jpg = () => { endText(); if (!img) throw Error(Lang.tr('there is no picture yet.')); const a = final(), c = h('canvas'); c.width = a.width; c.height = a.height; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(a, 0, 0); return new Promise(ok => c.toBlob(ok, 'image/jpeg', .92)); };
  async function copy() { if (!need()) return; try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob('image/png') })]); toast('Copied. Press Ctrl+V in a document, a slide or another program.'); } catch (e) { toast('The picture could not be copied: ' + e.message, true); } }
  // A long picture is cut into parts that fit a page or a slide.
  const slices = (c, H) => { if (c.height <= c.width * 2.2) return [c]; const out = []; for (let y = 0; y < c.height; y += H) { const p = h('canvas'); p.width = c.width; p.height = Math.min(H, c.height - y); p.getContext('2d').drawImage(c, 0, -y); out.push(p); } return out; };
  const toDoc = () => { if (!need()) return; const c = final(), w = Math.min(600, c.width); Shell.create('word', wordDoc(slices(c, Math.round(c.width * 1.35)).map(p => `<p><img src="${p.toDataURL('image/png')}" style="width:${w}px"></p>`).join('') + '<p><br></p>'), meta.name); };
  const toDeck = () => { if (!need()) return; const all = final(), L = slices(all, Math.round(all.width * .55)).map(c => { const k = Math.min(1200 / c.width, 660 / c.height, 1.5), w = Math.round(c.width * k), H = Math.round(c.height * k), s = newSlide('Blank'); s.els = [{ id: uid(), t: 'img', src: c.toDataURL('image/png'), x: Math.round((1280 - w) / 2), y: Math.round((720 - H) / 2), w, h: H, r: 0 }]; return s; }); Shell.create('ppt', deck('Plain', L), meta.name); };
  const set = (k, v) => { if (sel) act(() => sel[k] = v); }, pickTool = t => { endText(); if (cut !== null) crop(false); tool = t; if (t !== 'sel') sel = null; ov.style.cursor = t === 'sel' ? 'default' : t === 'text' ? 'text' : 'crosshair'; over(); rib.refresh(); };
  const del = () => { if (sel) { const m = sel; sel = null; act(() => D.marks.splice(D.marks.indexOf(m), 1)); } }, resize = t => { if (!sel) return; const m = sel, k = SIZES_S[t] * u(); act(() => m.size = m.t === 'text' ? { Thin: 20, Medium: 28, Thick: 44 }[t] * u() : m.t === 'num' ? { Thin: 14, Medium: 20, Thick: 30 }[t] * u() : k); };
  const T = k => { const [t, l, i] = MARKS.find(m => m[0] === k); return { icon: i, label: l, text: 1, run: () => pickTool(t), on: () => tool === t && cut === null }; };
  const rib = new Ribbon({ Home: [capGroup(),
    ['Mark up', [[[T('sel'), T('arrow'), T('box'), T('text')], [T('line'), T('oval'), T('num'), T('pen')]], [[T('mark'), T('blur')], [T('cover'), { icon: 'trash', label: 'Delete', text: 1, off: () => !sel, run: del }]]]],
    ['Style', [[[{ color: 1, icon: 'pen', label: 'Colour', def: color, run: c => { color = c; localStorage.deskleafInk = c; set('color', c); rib.refresh(); } }], [{ sel: () => Object.keys(SIZES_S).map(k => ({ label: k, v: k })), label: 'Thickness', w: 92, get: () => thick, run: v => { thick = v; resize(v); rib.refresh(); } }]]]],
    ['Picture', [{ icon: 'crop', label: 'Crop', on: () => cut !== null, run: () => { if (cut !== null) return crop(false); if (!need()) return; sel = null; cut = false; bar.hidden = false; fit = true; lay(); draw(); rib.refresh(); } }, { icon: 'undo', label: 'Whole picture', off: () => !D.crop, run: () => { act(() => D.crop = null); fit = true; lay(); draw(); } }]],
    ['Use it', [{ icon: 'copy', label: 'Copy', key: 'Ctrl+C', run: copy }, { icon: 'download', label: 'Save picture', run: () => need() && Shell.save(0, true) }, { icon: 'file', label: 'In a new document', run: toDoc }, { icon: 'slide', label: 'On a new slide', run: toDeck }]]] }, a => { endText(); Shell.fileMenu(a); });
  const onKey = e => { if (dead || $('dialog[open]') || e.target.closest('input,textarea,select,[contenteditable]')) return; const k = e.key.toLowerCase(), c = e.ctrlKey || e.metaKey; let did = true; if (c && k === 'z' && !e.shiftKey) step(past, next); else if (c && (k === 'y' || k === 'z')) step(next, past); else if (c && k === 'c') copy(); else if (c || e.altKey) return; else if (k === 'delete' || k === 'backspace') del(); else if (k === 'escape') { if (cut !== null) crop(false); else { sel = null; pickTool('sel'); } } else if (k === 'enter' && cut) crop(true); else if (sel && /^arrow/.test(k)) act(() => { const d = (e.shiftKey ? 10 : 1) * u(), x = k === 'arrowleft' ? -d : k === 'arrowright' ? d : 0, y = k === 'arrowup' ? -d : k === 'arrowdown' ? d : 0; if (sel.pts) sel.pts = sel.pts.map(p => [p[0] + x, p[1] + y]); else { sel.x += x; sel.y += y; } }); else did = false; if (did) e.preventDefault(); };
  const take = async d => { if (img) return Shell.create('snap', d, Snap.name('Snapshot')); D.img = d.img; Shell.dirty(); await load(); };
  const onPaste = e => { if (dead || $('dialog[open]')) return; const f = [...e.clipboardData.files].find(x => /^image\/(png|jpeg|webp|gif|bmp)$/.test(x.type)); if (f) { e.preventDefault(); f.arrayBuffer().then(b => Snap.fromFile(b, f.type)).then(take).catch(x => toast(x.message, true)); } };
  document.addEventListener('keydown', onKey); document.addEventListener('paste', onPaste); const ro = new ResizeObserver(() => lay()); ro.observe(scr);
  const none = h('div', { class: 'snone' }, h('h2', {}, 'Take a picture of your screen'), h('div', { class: 'srow' }, h('button', { class: 'btn pri', onclick: () => Snap.shoot() }, 'Take a snapshot'), h('button', { class: 'btn', onclick: () => Snap.record() }, 'Record the screen'), h('button', { class: 'btn', onclick: () => Snap.openPic() }, 'Open a picture')), h('p', {}, 'You choose a screen, a window or a browser tab. Nothing is captured until you do.'), h('p', {}, 'You can also press Windows+Shift+S in any program, then Ctrl+V here.'));
  async function load() { try { img = await loadImg(D.img); } catch (e) { return toast(e.message, true); } if (dead) return; D.w = img.naturalWidth; D.h = img.naturalHeight; const c = D.crop; if (c) { const x = clamp(Math.round(+c.x || 0), 0, D.w - 1), y = clamp(Math.round(+c.y || 0), 0, D.h - 1); D.crop = { x, y, w: clamp(Math.round(+c.w || D.w), 1, D.w - x), h: clamp(Math.round(+c.h || D.h), 1, D.h - y) }; } none.remove(); scr.hidden = false; lay(); draw(); rib.refresh(); }
  ws.append(scr, bar); scr.hidden = true; if (!D.img) ws.append(none); sb.append(info, h('span', { class: 'sp' }), zr, zl); pickTool('arrow');
  return {
    ribbon: rib, getData: () => ({ ...D, marks: clone(D.marks) }), undo: () => step(past, next), redo: () => step(next, past), focus: () => scr.focus(), ready() { rib.refresh(); if (D.img) load(); scr.focus(); },
    exports: [{ ext: 'png', label: 'Picture (.png)', mime: 'image/png', make: () => blob('image/png') }, { ext: 'jpg', label: 'Smaller picture (.jpg)', mime: 'image/jpeg', make: jpg }, { label: 'PDF (through Print)', run: () => print() }],
    print, dropImage: async i => { const x = await loadImg(i.src); take(Snap.pic(i.src, x.naturalWidth, x.naturalHeight)); }, destroy() { endText(); dead = true; ro.disconnect(); document.removeEventListener('keydown', onKey); document.removeEventListener('paste', onPaste); }, _t: { D, pick: pickTool, final, at: () => ({ zoom }) }
  };
  async function print() { if (!need()) return; const c = final(), i = await loadImg(c.toDataURL('image/png')); printHTML(i, `@page{size:${c.width > c.height ? 'landscape' : 'portrait'};margin:12mm}#print img{max-width:100%;max-height:180mm}`); }
}
Apps.snap = {
  title: 'Deskleaf Snap', letter: '◉', noun: 'snapshot', small: 'Take a snapshot', start: () => Snap.shoot(), mount: mountSnap,
  templates: [{ name: 'Blank', make: () => Snap.pic(null, 0, 0) }, { name: 'Scrolling snapshot', run: () => Snap.long() }, { name: 'Record the screen', run: () => Snap.record() }, { name: 'Open a picture', run: () => Snap.openPic() }],
  opens: { ...Object.fromEntries(Object.entries({ png: 'png', jpg: 'jpeg', jpeg: 'jpeg', webp: 'webp', gif: 'gif', bmp: 'bmp' }).map(([e, t]) => [e, b => Snap.fromFile(b, 'image/' + t)])), mp4: b => Snap.fromVideo(b, 'video/mp4'), webm: b => Snap.fromVideo(b, 'video/webm') }
};
