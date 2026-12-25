'use strict';
let ask = null; const btn = document.getElementById('install'), how = document.getElementById('how');
// Same language choice as the program itself (app/js/lang.js)
const NAMES = { en: 'English', it: 'Italiano', es: 'Español', de: 'Deutsch', hi: 'हिन्दी', ta: 'தமிழ்' };
let code; try { code = localStorage.deskleafLang; } catch { }
if (!Object.hasOwn(NAMES, code || '')) code = (navigator.languages || []).map(l => l.slice(0, 2).toLowerCase()).find(l => Object.hasOwn(NAMES, l)) || 'en';
const T = s => code === 'en' ? s : TEXTS[code][s] ?? s, pick = document.getElementById('lang');
for (const [c, n] of Object.entries(NAMES)) { const o = new Option(n, c, false, c === code); o.lang = c; pick.append(o); }
pick.addEventListener('change', () => { try { localStorage.deskleafLang = pick.value; } catch { } location.reload(); });
if (code !== 'en') {
  document.documentElement.lang = code; document.title = T(document.title); pick.setAttribute('aria-label', T('Language')); const img = document.querySelector('.hero img'); img.alt = T(img.alt);
  for (const e of document.querySelectorAll('h1,h2,p,li,dt,dd,button,a')) {
    if (e.querySelector('a')) { const n = e.firstChild; n.data = T(n.data.trim()) + ' '; continue; }
    const key = [...e.childNodes].map(n => n.nodeName === 'B' ? `**${n.textContent}**` : n.textContent).join('').trim(), t = T(key); if (t === key) continue;
    e.replaceChildren(...t.split('**').map((x, i) => { if (i % 2 === 0) return x; const b = document.createElement('b'); b.textContent = x; return b; }));
  }
}
navigator.serviceWorker?.register('sw.js', { updateViaCache: 'none' }).catch(() => { });
addEventListener('beforeinstallprompt', e => { e.preventDefault(); ask = e; });
addEventListener('appinstalled', () => { ask = null; how.textContent = T('Installed. Press the Windows key and type Deskleaf.'); });
btn.addEventListener('click', async () => {
  if (ask) { const p = ask; ask = null; p.prompt(); if ((await p.userChoice).outcome !== 'accepted') how.textContent = T('Not installed. To try again, reload this page.'); return; }
  // Browsers built into other programs look like Chrome but cannot install apps, so ask for the real name.
  const names = (navigator.userAgentData?.brands || []).map(b => b.brand);
  how.textContent = names.includes('Microsoft Edge') ? T('If it is already installed, look in the Start menu. Otherwise open the Edge menu (…) and look for the option to install this site as an app.')
    : names.includes('Google Chrome') ? T('If it is already installed, look in the Start menu. Otherwise use the install icon at the right of the address bar.')
    : T('This browser cannot install apps. Open Microsoft Edge or Google Chrome and type this address:') + ' ' + location.host + location.pathname;
});
const repo = document.getElementById('repo'); if (repo.href.includes('__')) repo.hidden = true;
