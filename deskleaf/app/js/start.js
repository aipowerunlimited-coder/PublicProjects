'use strict';
// Another website must not be able to show the app inside its own page and trick people into clicking in it.
if (top !== self) document.body.replaceChildren(h('p', { style: 'padding:24px' }, h('a', { href: location.pathname, target: '_blank', rel: 'noopener' }, 'Open Deskleaf in its own window')));
else Lang.start('js/lang/').then(() => Shell.start()).then(() => {
  Update.start();
  // A file double-clicked in Windows arrives here once the app is installed.
  window.launchQueue?.setConsumer(async p => { if (p.files?.length) Shell.openFile(await p.files[0].getFile()); });
});
