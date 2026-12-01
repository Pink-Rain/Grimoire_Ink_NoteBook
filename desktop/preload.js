// Pont sécurisé entre l'app (page web) et l'app PC. Voir src/platform/desktop.ts.
const { contextBridge, ipcRenderer } = require('electron');

const initial = ipcRenderer.sendSync('grimoire:get-initial');
let beforeClose = null;

ipcRenderer.on('grimoire:before-close', async () => {
  try {
    if (beforeClose) await beforeClose();
  } finally {
    ipcRenderer.send('grimoire:ready-to-close');
  }
});

contextBridge.exposeInMainWorld('grimoireDesktop', {
  isDesktopApp: true,
  appVersion: initial.appVersion,
  onBeforeClose: (handler) => {
    beforeClose = handler;
  },
  update: {
    get: () => ipcRenderer.sendSync('grimoire:get-update'),
    onChange: (cb) => {
      const h = (_e, s) => cb(s);
      ipcRenderer.on('grimoire:update', h);
      return () => ipcRenderer.removeListener('grimoire:update', h);
    },
    install: () => ipcRenderer.send('grimoire:install-update'),
    check: () => ipcRenderer.invoke('grimoire:check-update'),
    openLog: () => ipcRenderer.send('grimoire:open-update-log'),
  },
});
