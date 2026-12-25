'use strict';
/* ===== App shell: home screen, document chrome, saving, opening ===== */
const Apps = Object.create(null);   // filled in by word.js, excel.js, powerpoint.js, snap.js
const Shell = {
  async start() {
    this.theme(localStorage.deskleafTheme || 'light');
    addEventListener('hashchange', () => this.route());
    addEventListener('pagehide', () => this.flush()); document.addEventListener('visibilitychange', () => { if (document.hidden) this.flush(); });
    addEventListener('keydown', e => this.key(e), true);
    addEventListener('dragover', e => { if ([...e.dataTransfer?.types || []].includes('Files')) e.preventDefault(); });
    addEventListener('drop', async e => {
      const f = e.dataTransfer?.files?.[0]; if (!f) return; e.preventDefault();
      if (f.type.startsWith('image/') && this.app?.dropImage) { const src = await readAs(f, 'DataURL'), i = await loadImg(src); this.app.dropImage({ src, w: i.naturalWidth, h: i.naturalHeight }, e); } else this.openFile(f);
    });
    addEventListener('unhandledrejection', e => { console.error(e.reason); toast('Something went wrong: ' + (e.reason?.message || e.reason), true); });
    try { await DB.db(); navigator.storage?.persist?.().catch(() => { }); } catch { toast('This browser is blocking local storage, so automatic saving is off. Use File > Save to keep your work.', true); }
    this.route();
  },
  theme(t) { document.documentElement.dataset.theme = t; localStorage.deskleafTheme = t; this.app?.themed?.(); },
  toggleTheme() { this.theme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'); },
  async route() {
    const tok = this._tok = {}; await this.flush(); if (tok !== this._tok) return;
    closePop(); $$('dialog').forEach(d => d.remove()); this.app?.destroy?.(); this.app = null; this.meta = null;
    const id = location.hash.slice(1); if (!id) return this.home();
    const [meta, data] = await Promise.all([DB.meta(id), DB.data(id)]); if (tok !== this._tok) return;
    if (!meta || !data || !Apps[meta.app]) { toast('That document is no longer on this computer.', true); location.hash = ''; return; }
    this.mount(meta, data);
  },
  async create(app, data, name) { const meta = { id: uid(), app, name: name || Lang.tr('Untitled ' + Apps[app].noun), mod: Date.now() }; await DB.put(meta, data); location.hash = meta.id; },

  /* ---- home ---- */
  async home() {
    document.title = Apps[new URLSearchParams(location.search).get('app')]?.title || 'Deskleaf'; document.body.dataset.app = '';
    const all = (await DB.list().catch(() => [])).sort((a, b) => b.mod - a.mod); const own = new URLSearchParams(location.search).get('app'), first = Apps[own] ? own : ''; let filt = first || 'all', q = '';
    const ago = t => { const d = new Date(t), n = new Date(); return d.toDateString() === n.toDateString() ? 'Today ' + d.toLocaleTimeString(Lang.locale, { hour: 'numeric', minute: '2-digit' }) : d.toLocaleDateString(Lang.locale, { day: 'numeric', month: 'short', year: d.getFullYear() === n.getFullYear() ? undefined : 'numeric' }); };
    const more = d => [
      { label: 'Open in new window', icon: 'full', run: () => window.open(location.pathname + '#' + d.id, '_blank') },
      { label: 'Rename…', icon: 'pen', run: async () => { const n = await ask('Rename document', d.name); if (n?.trim()) { d.name = n.trim(); await DB.put(d); draw(); } } },
      { label: 'Make a copy', icon: 'dup', run: async () => { const { fh, ...c } = d; Object.assign(c, { id: uid(), name: d.name + Lang.tr(' (copy)'), mod: Date.now(), star: false }); await DB.put(c, await DB.data(d.id)); all.unshift(c); draw(); } }, '-',
      { label: 'Delete…', icon: 'trash', run: async () => { if (await confirmDlg('Delete document', `“${d.name}” will be permanently deleted from this app. Files you saved to disk are not affected.`)) { await DB.del(d.id); all.splice(all.indexOf(d), 1); draw(); } } }];
    const row = d => h('div', { class: 'drow' }, h('button', { class: 'dopen', onclick: () => location.hash = d.id }, h('span', { class: 'badge', 'data-app': d.app }, Apps[d.app].letter), h('span', { class: 'dn' }, d.name), h('span', { class: 'dt' }, Apps[d.app].title), h('time', {}, ago(d.mod))),
      h('button', { class: 'ib' + (d.star ? ' starred' : ''), title: d.star ? 'Remove from favourites' : 'Add to favourites', 'aria-label': 'Favourite', html: icon('star', 16), onclick: async () => { d.star = !d.star; await DB.put(d); draw(); } }),
      h('button', { class: 'ib', title: 'More actions', 'aria-label': 'More actions', html: icon('more', 16), onclick: e => popup(e.currentTarget, more(d)) }));
    const list = h('div', { class: 'docs' }), draw = () => {
      const rows = all.filter(d => Apps[d.app] && (filt === 'all' || filt === d.app || filt === 'star' && d.star) && d.name.toLowerCase().includes(q.toLowerCase()));
      list.replaceChildren(...rows.length ? rows.map(row) : [h('div', { class: 'empty' }, all.length ? 'No documents match.' : 'Nothing here yet. Start something new above, or open a file from your computer.')]);
    };
    const chips = h('div', { class: 'chips' }, [['all', 'All'], ['word', 'Documents'], ['excel', 'Spreadsheets'], ['ppt', 'Presentations'], ['snap', 'Snapshots'], ['star', 'Favourites']].map(([k, l]) => h('button', { class: k === filt ? 'on' : '', onclick: e => { filt = k; $$('button', chips).forEach(b => b.classList.toggle('on', b === e.currentTarget)); draw(); } }, l)));
    $('#app').replaceChildren(h('div', { class: 'home' },
      h('header', { class: 'htop' }, h('strong', {}, 'Deskleaf'), h('input', { type: 'search', placeholder: 'Search your documents', 'aria-label': 'Search your documents', oninput: e => { q = e.target.value; draw(); } }), h('button', { class: 'btn', onclick: () => this.pick() }, 'Open a file…'),
        h('button', { class: 'btn', translate: 'no', title: 'Language', 'aria-label': 'Language: ' + Lang.names[Lang.code], onclick: e => popup(e.currentTarget, Object.entries(Lang.names).map(([c, n]) => ({ label: n, raw: true, on: c === Lang.code, run: () => Lang.set(c) }))) }, Lang.names[Lang.code] + ' ▾'),
        h('button', { class: 'ib', title: 'Backup and appearance', 'aria-label': 'Backup and appearance', html: icon('more'), onclick: e => popup(e.currentTarget, [{ label: 'Back up everything…', icon: 'download', run: () => this.backup() }, { label: 'Restore a backup…', icon: 'open', run: () => this.restore() }, '-', { label: 'Light / dark', icon: 'moon', run: () => this.toggleTheme() }, '-', { label: 'Check for updates (version ' + Update.version + ')', icon: 'download', run: () => Update.check(true) }]) })),
      h('main', {}, h('section', { class: 'starts' }, ['word', 'excel', 'ppt', 'snap'].sort((a, b) => (b === first) - (a === first)).map(a => h('div', { class: 'start', 'data-app': a }, h('button', { class: 'sbig', onclick: () => Apps[a].start ? Apps[a].start() : this.create(a, Apps[a].templates[0].make()) }, h('span', { class: 'badge' }, Apps[a].letter), h('span', {}, h('b', {}, Apps[a].title), h('small', {}, Apps[a].small || 'New blank ' + Apps[a].noun))),
        h('div', { class: 'tpls' }, Apps[a].templates.slice(1).map(t => h('button', { onclick: () => t.run ? t.run() : this.create(a, t.make(), Lang.tr(t.name)) }, t.name)))))),
        h('section', {}, h('div', { class: 'lhead' }, h('h1', {}, 'Your documents'), chips), list))));
    draw();
  },

  /* ---- document chrome ---- */
  mount(meta, data) {
    this.meta = meta; const A = Apps[meta.app], setTitle = () => document.title = meta.name + ' - Deskleaf'; document.body.dataset.app = meta.app; setTitle();
    const name = h('input', { class: 'dname', value: meta.name, 'aria-label': 'Document name', spellcheck: 'false', onchange: () => { meta.name = name.value.trim() || meta.name; name.value = meta.name; setTitle(); this.dirty(); }, onkeydown: e => { e.stopPropagation(); if (e.key === 'Enter' || e.key === 'Escape') { name.blur(); this.app?.focus?.(); } } });
    this.stat = h('span', { class: 'saved', role: 'status' }, 'Saved on this computer'); const ws = h('div', { class: 'ws' }), sb = h('div', { class: 'sbar' }), rib = h('div');
    const ib = (i, t, f) => h('button', { class: 'ib', title: t, 'aria-label': t, html: icon(i), onmousedown: e => e.preventDefault(), onclick: f });
    $('#app').replaceChildren(h('div', { class: 'frame' }, h('div', { class: 'tbar' }, ib('home', 'Home', () => location.hash = ''), ib('save', 'Save to a file (Ctrl+S)', () => this.save()), ib('undo', 'Undo (Ctrl+Z)', () => this.app?.undo()), ib('redo', 'Redo (Ctrl+Y)', () => this.app?.redo()), h('span', { class: 'badge sm' }, A.letter), name, this.stat, h('span', { class: 'sp' }), ib('moon', 'Light / dark', () => this.toggleTheme())), rib, ws, sb));
    try { scrub(data); this.app = A.mount({ ws, sb, data, meta }); } catch (e) { console.error(e); this.app = null; ws.replaceChildren(h('div', { class: 'empty' }, 'This document could not be opened: ' + e.message)); return; }
    rib.replaceWith(this.app.ribbon.el); this.app.ready?.();
  },
  fileMenu(at) {
    const A = this.app, N = Apps[this.meta.app];
    popup(at, [{ label: 'New blank ' + N.noun, icon: 'file', run: () => this.create(this.meta.app, N.templates[0].make()) }, { label: 'Open a file…', icon: 'open', key: 'Ctrl+O', run: () => this.pick() }, { label: 'Make a copy', icon: 'dup', run: () => this.create(this.meta.app, structuredClone(A.getData()), this.meta.name + Lang.tr(' (copy)')) }, '-',
    { label: 'Save to a file', icon: 'save', key: 'Ctrl+S', run: () => this.save() }, { head: 'Save as' }, ...A.exports.map((x, i) => ({ label: x.label, icon: 'download', run: () => x.run ? x.run() : this.save(i, true) })), '-',
    { label: 'Print or save as PDF', icon: 'print', key: 'Ctrl+P', run: () => A.print() }, '-', { label: 'Home', icon: 'home', run: () => location.hash = '' }]);
  },

  /* ---- saving ---- */
  dirty() { if (!this.meta) return; this._d = true; if (this.stat) this.stat.textContent = 'Saving…'; this._save(); },
  _save: debounce(() => Shell.flush(), 700),
  async flush() {
    if (!this._d || !this.app) return; this._d = false; const m = this.meta, st = this.stat; m.mod = Date.now();
    try { await DB.put(m, this.app.getData()); if (!this._d) st.textContent = 'Saved on this computer'; }
    catch (e) { this._d = true; console.error(e); st.textContent = 'Not saved'; toast('Automatic saving failed. Use Ctrl+S to save to a file.', true); }
  },
  async save(i = 0, as = false) {
    const x = this.app.exports[i], m = this.meta, st = this.stat, fn = m.name.replace(/[\\/:*?"<>|]/g, '-') + '.' + x.ext, mime = x.mime || 'application/octet-stream'; let fh = !as && i === 0 ? m.fh : null;
    try {
      if (fh && await fh.requestPermission({ mode: 'readwrite' }) !== 'granted') fh = null;
      if (!fh && window.showSaveFilePicker) { try { fh = await showSaveFilePicker({ suggestedName: fn, types: [{ description: x.label, accept: { [mime]: ['.' + x.ext] } }] }); } catch (e) { if (e.name === 'AbortError') return; fh = null; } }
      st.textContent = 'Writing file…'; let b = await x.make(); b = new Blob([b], { type: mime });
      if (fh) { const w = await fh.createWritable(); await w.write(b); await w.close(); if (i === 0) { m.fh = fh; DB.put(m); } } else this.download(b, fn);
      st.textContent = 'Saved on this computer'; toast('Saved ' + (fh?.name || fn));
    } catch (e) { console.error(e); st.textContent = 'File not saved'; toast('The file could not be saved: ' + e.message, true); }
  },
  download(b, fn) { const u = URL.createObjectURL(b); h('a', { href: u, download: fn }).click(); setTimeout(() => URL.revokeObjectURL(u), 30000); },
  async pick() { const f = await pickFile('.docx,.xlsx,.pptx,.txt,.html,.htm,.csv,.tsv,.json,.png,.jpg,.jpeg,.webp,.gif,.bmp,.mp4,.webm'); if (f) this.openFile(f); },
  async openFile(f) {
    const ext = f.name.split('.').pop().toLowerCase(), name = f.name.replace(/\.[^.]+$/, ''); if (ext === 'json') return this.restore(f); toast('Opening ' + f.name + '…');
    try {
      const a = Object.keys(Apps).find(k => Apps[k].opens[ext]); if (!a) throw Error(/^(doc|xls|ppt)$/.test(ext) ? `this is an older Office format. Save it as .${ext}x first.` : `files of type .${ext} are not supported.`);
      await this.create(a, await Apps[a].opens[ext](await f.arrayBuffer(), name), name); $$('.toast').forEach(t => t.remove());
    } catch (e) { console.error(e); toast('Could not open ' + f.name + ': ' + e.message, true); }
  },
  async backup() {
    const docs = []; let films = 0; for (const m of await DB.list()) { const { fh, ...meta } = m, data = await DB.data(m.id); if (data?.kind === 'rec') films++; else docs.push({ meta, data }); }
    this.download(new Blob([JSON.stringify({ trio: 1, docs })], { type: 'application/json' }), 'Deskleaf backup ' + new Date().toISOString().slice(0, 10) + '.json'); toast('Backed up ' + docs.length + ' documents'); if (films) dialog({ title: 'Recordings are not in the backup', body: h('p', {}, 'Videos are too large for the backup file. Open each recording and choose Save the video.'), cancel: null });
  },
  async restore(f) {
    f ||= await pickFile('.json'); if (!f) return; let j; try { j = JSON.parse(await f.text()); } catch { }
    if (!j?.trio || !Array.isArray(j.docs)) return toast('That file is not a Deskleaf backup.', true);
    let n = 0; for (const d of j.docs) if (Apps[d.meta?.app] && d.data) { await DB.put({ app: d.meta.app, name: String(d.meta.name), star: !!d.meta.star, mod: +d.meta.mod || Date.now(), id: uid() }, d.data); n++; }
    toast('Restored ' + n + ' documents'); if (location.hash) location.hash = ''; else this.home();
  },
  key(e) {
    if (!(e.ctrlKey || e.metaKey) || e.altKey || $('dialog[open]')) return; const k = e.key.toLowerCase();
    if (k === 'o') { e.preventDefault(); this.pick(); } else if (this.app && k === 's') { e.preventDefault(); if (document.activeElement?.classList.contains('dname')) document.activeElement.blur(); this.save(0, e.shiftKey); } else if (this.app && k === 'p') { e.preventDefault(); this.app.print(); }
  }
};
