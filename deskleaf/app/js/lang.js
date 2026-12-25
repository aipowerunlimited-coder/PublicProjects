'use strict';
/* Languages. The program is written in English; when another language is chosen, the texts it shows are
   swapped as they appear on screen. Only exact, known texts are swapped, and never inside anything the
   user wrote: documents, cells, slides, names and notes are marked off below. English mode does nothing. */
const Lang = {
  names: { en: 'English', it: 'Italiano', es: 'Español', de: 'Deutsch', hi: 'हिन्दी', ta: 'தமிழ்' }, code: 'en', map: null, pats: [], done: new WeakMap(),
  RAW: '[translate=no],[contenteditable],.wdoc,.pg,.dn,.dname,.sl,.stab,.ntip,#print,#pn,textarea,style,script,svg,kbd',
  ATTR: ['title', 'aria-label', 'placeholder'],
  pick() { let c; try { c = localStorage.deskleafLang; } catch { } if (Object.hasOwn(this.names, c || '')) return c; for (const l of navigator.languages || []) { const b = l.slice(0, 2).toLowerCase(); if (Object.hasOwn(this.names, b)) return b; } return 'en'; },
  async start(dir) {
    this.code = this.pick(); if (this.code === 'en') return;
    await new Promise(ok => { const s = document.createElement('script'); s.src = dir + this.code + '.js'; s.onload = s.onerror = ok; document.head.append(s); });
    if (!this.map) { this.code = 'en'; return; } document.documentElement.lang = this.code; this.watch(document.body);
  },
  set(c) { try { localStorage.deskleafLang = c; } catch { } location.reload(); },
  get locale() { return this.code === 'en' ? [] : this.code; },
  load(o) {
    this.map = new Map(Object.entries(o)); this.pats = [];
    for (const [k, v] of this.map) if (/\{t?\}/.test(k)) { const kinds = k.match(/\{t?\}/g); this.pats.push([new RegExp('^' + k.split(/\{t?\}/).map(x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('([^]+?)') + '$'), kinds, v]); }
    const size = p => p[0].source.replace(/\(\[\^\]\+\?\)/g, '').length; this.pats.sort((a, b) => size(b) - size(a)); // the most exact text wins
  },
  one(s) {
    const m = this.map; if (m.has(s)) return m.get(s); if (s.endsWith('…') && m.has(s.slice(0, -1))) return m.get(s.slice(0, -1)) + '…'; if (m.has(s + '…')) return m.get(s + '…').replace(/…$/, '');
    let q = /^(.+) (\((?:(?:Ctrl|Shift|Alt)\+.+|F\d+)\))$/.exec(s); if (q) { const t = this.one(q[1]); return t == null ? null : t + ' ' + q[2]; }
    for (const [re, kinds, v] of this.pats) if ((q = re.exec(s))) { let i = 0; const got = kinds.map((k, j) => k === '{t}' ? this.one(q[j + 1]) ?? q[j + 1] : q[j + 1]); return v.replace(/\{(\d?)t?\}/g, (_, n) => got[n ? n - 1 : i++]); }
    return null;
  },
  tr(s) { if (!this.map || !s) return s; return s.split(/(\s{3,})/).map(p => { const t = p.trim(); if (!t) return p; const r = this.one(t); return r == null ? p : p.replace(t, () => r); }).join(''); },
  text(n) { if (this.done.get(n) === n.data) return; const t = this.tr(n.data); if (t !== n.data) { const o = n.parentNode; if (o?.nodeName === 'OPTION' && !o.hasAttribute('value')) o.setAttribute('value', o.value); this.done.set(n, t); n.data = t; } },
  attrs(e) { for (const a of this.ATTR) { const v = e.getAttribute(a); if (v) { const d = this.done.get(e) || {}; if (d[a] === v) continue; const t = this.tr(v); if (t !== v) { d[a] = t; this.done.set(e, d); e.setAttribute(a, t); } } } },
  raw(e) { return !e || !!e.closest(this.RAW) && !this.hint(e); },
  // “Click to add title” on an empty slide box is ours, although it sits on a slide
  hint(e) { return !!e.closest('.phx') && !e.closest('[contenteditable],[translate=no]'); },
  walk(n) {
    if (n.nodeType === 3) { if (!this.raw(n.parentElement)) this.text(n); return; } if (n.nodeType !== 1) return;
    // the names of off-limits boxes are ours, what is inside them is not
    if (!n.matches('[translate=no],[translate=no] *')) this.attrs(n); if (n.matches(this.RAW)) { for (const x of n.querySelectorAll('.phx')) if (this.hint(x)) for (const c of [...x.childNodes]) if (c.nodeType === 3) this.text(c); return; } for (const c of [...n.childNodes]) this.walk(c);
  },
  watch(root) {
    this.walk(root); const seen = new MutationObserver(l => { for (const r of l) { if (r.type === 'characterData') { if (r.target.isConnected && !this.raw(r.target.parentElement)) this.text(r.target); } else if (r.type === 'attributes') { if (!r.target.closest('[translate=no]')) this.attrs(r.target); } else for (const n of r.addedNodes) if (n.isConnected) { const p = n.parentElement; if (!p || !this.raw(p)) this.walk(n); else if (n.nodeType === 1) for (const x of [n, ...n.querySelectorAll('.phx')]) if (this.hint(x)) for (const c of [...x.childNodes]) if (c.nodeType === 3) this.text(c); } } });
    seen.observe(root, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: this.ATTR }); return seen;
  }
};
