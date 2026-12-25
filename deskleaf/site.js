'use strict';
let ask = null; const btn = document.getElementById('install'), how = document.getElementById('how');
navigator.serviceWorker?.register('sw.js', { updateViaCache: 'none' }).catch(() => { });
addEventListener('beforeinstallprompt', e => { e.preventDefault(); ask = e; });
addEventListener('appinstalled', () => { ask = null; how.textContent = 'Installed. Press the Windows key and type Deskleaf.'; });
btn.addEventListener('click', async () => {
  if (ask) { const p = ask; ask = null; p.prompt(); if ((await p.userChoice).outcome !== 'accepted') how.textContent = 'Not installed. To try again, reload this page.'; return; }
  // Browsers built into other programs look like Chrome but cannot install apps, so ask for the real name.
  const names = (navigator.userAgentData?.brands || []).map(b => b.brand);
  how.textContent = names.includes('Microsoft Edge') ? 'If it is already installed, look in the Start menu. Otherwise open the Edge menu (…) and look for the option to install this site as an app.'
    : names.includes('Google Chrome') ? 'If it is already installed, look in the Start menu. Otherwise use the install icon at the right of the address bar.'
    : 'This browser cannot install apps. Open Microsoft Edge or Google Chrome and type this address: ' + location.host + location.pathname;
});
const repo = document.getElementById('repo'); if (repo.href.includes('__')) repo.hidden = true;
