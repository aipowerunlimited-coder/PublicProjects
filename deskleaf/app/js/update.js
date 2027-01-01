'use strict';
/* Automatic updates. The browser downloads a new version in the background. It is switched on
   only while no document is open in this window, so nobody is interrupted or loses work. */
const Update = {
  version: VERSION, reg: null, stale: false, busy: 0,
  async start() {
    if (!('serviceWorker' in navigator) || !/^https?:$/.test(location.protocol)) return;
    const had = !!navigator.serviceWorker.controller; let first = !had;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (first) { first = false; return; } this.stale = true; this.apply(); });
    addEventListener('hashchange', () => this.apply());
    try { this.reg = await navigator.serviceWorker.register('../sw.js', { scope: '../', updateViaCache: 'none' }); } catch (e) { return console.warn('Updates are off:', e.message); }
    const watch = w => w?.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) this.apply(); });
    watch(this.reg.installing); this.reg.addEventListener('updatefound', () => watch(this.reg.installing));
    this.apply(); setInterval(() => this.check(), 3600e3); addEventListener('online', () => this.check());
    document.addEventListener('visibilitychange', () => { if (!document.hidden) this.check(); });
  },
  apply() {
    if (this.busy || location.hash.length > 1 || Shell.meta || document.querySelector('dialog[open]')) return;
    if (this.stale) return location.reload();
    this.reg?.waiting?.postMessage('activate');
  },
  last: 0,
  async check(ask) {
    if (!ask && Date.now() - this.last < 600e3) return; this.last = Date.now();
    if (!this.reg) return ask && toast('Updates work in the installed app and on the website.');
    try { await this.reg.update(); if (ask) toast(this.reg.installing || this.reg.waiting ? 'Installing the new version…' : 'You have the latest version.'); this.apply(); }
    catch { if (ask) toast('Could not check for updates. Are you online?', true); }
  }
};
