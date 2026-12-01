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
  // les données et les médias (voir app/host.js)
  store: {
    load: () => ipcRenderer.invoke('nb:load'),
    save: (text) => ipcRenderer.invoke('nb:save', text),
    mediaGet: (k) => ipcRenderer.invoke('nb:media-get', k),
    mediaPut: (k, v) => ipcRenderer.invoke('nb:media-put', k, v),
    mediaList: () => ipcRenderer.invoke('nb:media-list'),
  },
  // ouvrir un fichier joint avec le logiciel habituel du PC
  openFile: (name, data) => ipcRenderer.invoke('nb:open-file', name, data),
  // la connexion Google (synchro)
  google: {
    info: () => ipcRenderer.invoke('nb:google-info'),
    signIn: () => ipcRenderer.invoke('nb:google-sign-in'),
    signOut: () => ipcRenderer.invoke('nb:google-sign-out'),
    request: (req) => ipcRenderer.invoke('nb:google-request', req),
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
