'use strict';
// Another website must not be able to show the app inside its own page and trick people into clicking in it.
if (top !== self) document.body.replaceChildren(h('p', { style: 'padding:24px' }, h('a', { href: location.pathname, target: '_blank', rel: 'noopener' }, 'Open Deskleaf in its own window')));
else Lang.start('js/lang/').then(() => Shell.start()).then(() => {
  // A file double-clicked in Windows arrives here once the app is installed. Its types are listed in manifest.webmanifest.
  // An update waits until the file is open, because switching it on reloads the page.
  window.launchQueue?.setConsumer(async p => {
    if (!p.files?.length) return; Update.busy++;
    try { await Shell.openFile(await p.files[0].getFile()); } finally { Update.busy--; Update.apply(); }
  });
  Update.start();
});
