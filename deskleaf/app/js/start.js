'use strict';
Shell.start().then(() => {
  Update.start();
  // A file double-clicked in Windows arrives here once the app is installed.
  window.launchQueue?.setConsumer(async p => { if (p.files?.length) Shell.openFile(await p.files[0].getFile()); });
});
