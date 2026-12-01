// Application PC de Grimoire Ink Notebook (Electron).
// Elle affiche la version web de l'app (dossier dist/) et s'occupe de ce qu'une page web ne sait pas faire :
// - une seule fenêtre, dont la taille et la place sont mémorisées ;
// - avant de fermer, on laisse l'app finir d'enregistrer ;
// - les mises à jour automatiques (voir plus bas).
// Fonctionnement repris de Grimoire - Dream Map.
const { app, BrowserWindow, ipcMain, net, protocol, screen, session, shell, Menu } = require('electron');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const { pathToFileURL } = require('url');
const { autoUpdater } = require('electron-updater');
const google = require('./google');

const SCHEME = 'app';
const HOST = 'notebook';
const OWNER = 'Pink-Rain';
const REPO = 'Grimoire_Ink_NoteBook';
const DEFAULT_SIZE = { width: 1200, height: 800 };
const PAPER = { light: '#fbfbf8', dark: '#0e0e0f' };
app.setName('Grimoire Ink Notebook');
// Le dossier des données garde son nom d'origine (de la 0.1.0 et 0.2.0, quand l'app s'appelait « Grimoire - Note Book ») :
// changer de nom ne doit jamais faire perdre les livres. À ne pas modifier.
app.setPath('userData', path.join(app.getPath('appData'), 'Grimoire - Note Book'));

// Une seule fenêtre Ink Notebook ouverte à la fois.
if (!app.requestSingleInstanceLock()) {
  app.quit();
  process.exit(0);
}

// Le schéma app:// se comporte comme un vrai site sécurisé (stockage IndexedDB permanent, etc.).
protocol.registerSchemesAsPrivileged([
  { scheme: SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true } },
]);

// ---------- L'« intérieur » de l'app (la version web) ----------
// Il vient de l'installateur (resources/web), ou d'une mise à jour légère téléchargée dans userData/web-live/<version>
// (sans réinstaller : l'app se recharge simplement). La « coque » PC (ce fichier et preload.js) porte le numéro
// SHELL : si une nouvelle version demande une coque plus récente, on repasse par l'installateur complet.
const SHELL = require('./package.json').notebookShell || 1;
const bundledRoot = app.isPackaged ? path.join(process.resourcesPath, 'web') : path.join(__dirname, '..', 'web');
/* les dessins (encre/, menu/illustrations/) viennent avec l'installateur ; une mise à jour légère ne les contient pas.
   Si une version change les dessins, son « assets » diffère : on passe alors par l'installateur complet. */
function assetsId(dir) {
  try { return JSON.parse(fs.readFileSync(path.join(dir, 'assets.json'), 'utf8')).id || ''; } catch { return ''; }
}
const liveDir = () => path.join(app.getPath('userData'), 'web-live');
let webRoot = bundledRoot;
let webVersion = app.getVersion();

function cmpVersions(a, b) {
  const pa = String(a).split('.').map(Number);
  const pb = String(b).split('.').map(Number);
  for (let i = 0; i < 3; i++) if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) - (pb[i] || 0);
  return 0;
}
function readLive() {
  try {
    const m = JSON.parse(fs.readFileSync(path.join(liveDir(), 'version.json'), 'utf8'));
    if (m && m.version && (m.shell || 1) <= SHELL && fs.existsSync(path.join(liveDir(), m.version, 'index.html'))) return m;
  } catch {}
  return null;
}
/** Choisit la version web la plus récente disponible ; efface les anciennes. */
function pickWebRoot() {
  const live = readLive();
  if (live && cmpVersions(live.version, app.getVersion()) > 0) {
    webRoot = path.join(liveDir(), live.version);
    webVersion = live.version;
  } else {
    webRoot = bundledRoot;
    webVersion = app.getVersion();
  }
  try {
    for (const name of fs.readdirSync(liveDir())) {
      if (name === 'version.json' || path.join(liveDir(), name) === webRoot) continue;
      fs.rmSync(path.join(liveDir(), name), { recursive: true, force: true });
    }
  } catch {}
}

// ---------- État de la fenêtre (mémorisé entre deux lancements) ----------
const statePath = () => path.join(app.getPath('userData'), 'window-state.json');
function loadState() {
  try {
    return JSON.parse(fs.readFileSync(statePath(), 'utf8'));
  } catch {
    return {};
  }
}
function saveState(state) {
  try {
    fs.writeFileSync(statePath(), JSON.stringify(state));
  } catch {}
}
let state = { bounds: null, maximized: false };

/** Vérifie qu'une position est encore visible (ex. écran débranché). */
function visibleBounds(b) {
  if (!b) return null;
  const area = screen.getDisplayMatching(b).workArea;
  const inside = b.x < area.x + area.width - 50 && b.x + b.width > area.x + 50 && b.y >= area.y - 10 && b.y < area.y + area.height - 50;
  return inside ? b : null;
}

let win = null;
let allowClose = false;

function rememberBounds() {
  if (!win || win.isMaximized() || win.isMinimized() || win.isFullScreen()) return;
  state.bounds = win.getBounds();
}

function createWindow() {
  state = { ...state, ...loadState() };
  const { nativeTheme } = require('electron');
  win = new BrowserWindow({
    ...(visibleBounds(state.bounds) || DEFAULT_SIZE),
    minWidth: 360,
    minHeight: 480,
    backgroundColor: nativeTheme.shouldUseDarkColors ? PAPER.dark : PAPER.light,
    title: 'Grimoire Ink Notebook',
    icon: path.join(__dirname, 'icon.png'),
    show: false,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: true,
    },
  });
  if (state.maximized) win.maximize();

  win.once('ready-to-show', () => win.show());
  win.on('moved', rememberBounds);
  win.on('resized', rememberBounds);
  win.on('page-title-updated', (e) => e.preventDefault());

  // Avant de fermer : on demande à l'app de finir d'enregistrer (2 s maximum).
  win.on('close', (e) => {
    rememberBounds();
    state.maximized = win.isMaximized();
    saveState(state);
    if (allowClose) return;
    e.preventDefault();
    const timer = setTimeout(() => {
      allowClose = true;
      win && win.close();
    }, 2000);
    ipcMain.once('grimoire:ready-to-close', () => {
      clearTimeout(timer);
      allowClose = true;
      win && win.close();
    });
    win.webContents.send('grimoire:before-close');
  });
  win.on('closed', () => {
    win = null;
  });

  // Les liens externes s'ouvrent dans le navigateur habituel.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (e, url) => {
    if (!url.startsWith(`${SCHEME}://${HOST}/`)) {
      e.preventDefault();
      if (/^https?:/.test(url)) shell.openExternal(url);
    }
  });

  win.loadURL(`${SCHEME}://${HOST}/`);
}

// ---------- Mises à jour automatiques (GitHub Releases) ----------
// Au démarrage puis toutes les 4 h (ou sur demande) :
// 1) mise à jour légère : seulement l'intérieur de l'app (web-update.json + web-<version>.gz), l'app se recharge ;
// 2) si la nouvelle version demande une nouvelle coque : installateur complet (electron-updater), téléchargé en
//    arrière-plan ; l'app propose de redémarrer, sinon il s'installe à la prochaine fermeture.
// Seules les versions publiées depuis main comptent (les « préversions » des branches de test sont ignorées).
// Tout est noté dans userData/update.log.
let updateState = { status: 'idle' };
const updateLogPath = () => path.join(app.getPath('userData'), 'update.log');
function ulog(level, ...parts) {
  try {
    const line = `${new Date().toISOString()} [${level}] ${parts.map((p) => (p instanceof Error ? p.stack || p.message : typeof p === 'string' ? p : JSON.stringify(p))).join(' ')}\n`;
    const f = updateLogPath();
    if (fs.existsSync(f) && fs.statSync(f).size > 512 * 1024) fs.writeFileSync(f, '');
    fs.appendFileSync(f, line);
  } catch {}
}
function sendUpdate(s) {
  updateState = s;
  if (win && !win.isDestroyed()) win.webContents.send('grimoire:update', s);
}
let updatesReady = false;
function setupUpdates() {
  if (!app.isPackaged && !process.env.NOTEBOOK_TEST_UPDATES) return;
  updatesReady = true;
  autoUpdater.logger = { info: (...a) => ulog('info', ...a), warn: (...a) => ulog('warn', ...a), error: (...a) => ulog('error', ...a), debug: () => {} };
  autoUpdater.setFeedURL({ provider: 'github', owner: OWNER, repo: REPO, releaseType: 'release' });
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  ulog('info', `Démarrage, coque ${app.getVersion()} (n° ${SHELL}), version ${webVersion}`);
  autoUpdater.on('checking-for-update', () => {
    if (updateState.status !== 'downloading' && updateState.status !== 'ready') sendUpdate({ status: 'checking' });
  });
  autoUpdater.on('update-not-available', () => sendUpdate({ status: 'latest', version: webVersion, checkedAt: Date.now() }));
  autoUpdater.on('update-available', (i) => sendUpdate({ status: 'downloading', version: i.version, percent: 0 }));
  autoUpdater.on('download-progress', (p) => sendUpdate({ ...updateState, status: 'downloading', percent: Math.round(p.percent || 0) }));
  autoUpdater.on('update-downloaded', (i) => sendUpdate({ status: 'ready', version: i.version }));
  autoUpdater.on('error', (e) => {
    ulog('error', e);
    if (updateState.status !== 'ready') sendUpdate({ status: 'error', message: (e && e.message) || String(e) });
  });
  const check = () => checkAll().catch((e) => ulog('error', e));
  setTimeout(check, 8000);
  setInterval(check, 4 * 3600 * 1000);
}

// NOTEBOOK_TEST_UPDATES : adresse locale, seulement pour les tests.
const RELEASE_FILES = process.env.NOTEBOOK_TEST_UPDATES || `https://github.com/${OWNER}/${REPO}/releases/latest/download/`;
let pendingLight = null;
async function checkLight() {
  const res = await net.fetch(RELEASE_FILES + 'web-update.json', { cache: 'no-store' });
  if (!res.ok) return 'none';
  const m = await res.json();
  if (!m || !m.version || !m.file) return 'none';
  if (cmpVersions(m.version, webVersion) <= 0) return 'latest';
  if ((m.shell || 1) > SHELL || (m.assets && m.assets !== assetsId(bundledRoot))) {
    ulog('info', `La version ${m.version} demande une nouvelle coque (${m.shell}) : installateur complet.`);
    return 'shell';
  }
  ulog('info', `Mise à jour légère vers ${m.version}`);
  sendUpdate({ status: 'downloading', version: m.version, percent: 0 });
  const r = await net.fetch(RELEASE_FILES + m.file);
  if (!r.ok) throw new Error(`Téléchargement impossible (${r.status})`);
  const buf = Buffer.from(await r.arrayBuffer());
  if (m.sha256 && crypto.createHash('sha256').update(buf).digest('hex') !== m.sha256) throw new Error('Le fichier de mise à jour est abîmé.');
  sendUpdate({ status: 'downloading', version: m.version, percent: 90 });
  const bundle = JSON.parse(zlib.gunzipSync(buf).toString('utf8'));
  const tmp = path.join(liveDir(), `${m.version}.tmp`);
  fs.rmSync(tmp, { recursive: true, force: true });
  for (const [rel, b64] of Object.entries(bundle.files || {})) {
    const f = path.normalize(path.join(tmp, rel));
    if (!f.startsWith(tmp + path.sep)) continue;
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, Buffer.from(b64, 'base64'));
  }
  if (!fs.existsSync(path.join(tmp, 'index.html'))) throw new Error('Mise à jour incomplète.');
  const final = path.join(liveDir(), m.version);
  fs.rmSync(final, { recursive: true, force: true });
  fs.renameSync(tmp, final);
  pendingLight = { version: m.version, shell: m.shell || 1 };
  // déjà retenue pour le prochain lancement : si on ne recharge pas tout de suite, elle s'appliquera à la prochaine ouverture
  fs.writeFileSync(path.join(liveDir(), 'version.json'), JSON.stringify(pendingLight));
  sendUpdate({ status: 'ready', version: m.version, light: true });
  return 'ready';
}
/** Recherche : d'abord la mise à jour légère ; l'installateur complet seulement si la coque doit changer. */
async function checkAll() {
  if (!updatesReady) return;
  if (updateState.status === 'downloading' || updateState.status === 'ready' || updateState.status === 'installing') return;
  sendUpdate({ status: 'checking' });
  let r = 'none';
  try {
    r = await checkLight();
  } catch (e) {
    ulog('error', e);
  }
  if (r === 'latest') return sendUpdate({ status: 'latest', version: webVersion, checkedAt: Date.now() });
  if (r === 'ready') return;
  await autoUpdater.checkForUpdates();
}

/** Demande à l'app de finir d'enregistrer (au plus `ms` millisecondes). */
function flushRenderer(ms) {
  return new Promise((resolve) => {
    if (!win || win.isDestroyed()) return resolve();
    const done = () => {
      clearTimeout(t);
      resolve();
    };
    const t = setTimeout(() => {
      ipcMain.removeListener('grimoire:ready-to-close', done);
      resolve();
    }, ms);
    ipcMain.once('grimoire:ready-to-close', done);
    win.webContents.send('grimoire:before-close');
  });
}

ipcMain.on('grimoire:get-update', (e) => {
  e.returnValue = updateState;
});
ipcMain.handle('grimoire:check-update', async () => {
  if (!updatesReady) {
    sendUpdate({ status: 'error', message: 'Les mises à jour ne fonctionnent que dans l’app installée.' });
    return updateState;
  }
  if (updateState.status === 'downloading' || updateState.status === 'ready' || updateState.status === 'installing') return updateState;
  try {
    await checkAll();
  } catch (e) {
    ulog('error', e);
    sendUpdate({ status: 'error', message: (e && e.message) || String(e) });
  }
  return updateState;
});
ipcMain.on('grimoire:install-update', async () => {
  if (updateState.status !== 'ready') return;
  if (updateState.light && pendingLight) {
    // Mise à jour légère : on enregistre, on bascule sur la nouvelle version et on recharge la fenêtre.
    const v = pendingLight;
    ulog('info', `Rechargement sur la version ${v.version}`);
    sendUpdate({ status: 'installing', version: v.version, light: true });
    await flushRenderer(3000);
    fs.writeFileSync(path.join(liveDir(), 'version.json'), JSON.stringify(v));
    pickWebRoot();
    pendingLight = null;
    updateState = { status: 'latest', version: webVersion, checkedAt: Date.now() };
    if (win && !win.isDestroyed()) win.webContents.reloadIgnoringCache();
    return;
  }
  ulog('info', `Redémarrage demandé pour installer ${updateState.version}`);
  sendUpdate({ status: 'installing', version: updateState.version });
  // Ordre important (appris sur Dream Map) : 1) finir d'enregistrer, 2) laisser la fenêtre se fermer sans la
  // retenir, 3) installer et relancer.
  await flushRenderer(3000);
  allowClose = true;
  setImmediate(() => {
    try {
      autoUpdater.quitAndInstall(true, true);
    } catch (e) {
      ulog('error', e);
      allowClose = false;
      sendUpdate({ status: 'error', message: (e && e.message) || String(e) });
    }
  });
});
ipcMain.on('grimoire:open-update-log', () => {
  if (!fs.existsSync(updateLogPath())) fs.writeFileSync(updateLogPath(), '');
  shell.openPath(updateLogPath());
});

// ---------- Les données (un fichier) et les médias (un fichier chacun), dans le dossier de l'app ----------
const dataDir = () => path.join(app.getPath('userData'), 'notebook');
const mediaDir = () => path.join(dataDir(), 'media');
const dataFile = () => path.join(dataDir(), 'data.json');
function ensureDirs() { fs.mkdirSync(mediaDir(), { recursive: true }); }
ipcMain.handle('nb:load', () => {
  ensureDirs();
  try { return fs.readFileSync(dataFile(), 'utf8'); } catch { return null; }
});
let backedUp = false;
ipcMain.handle('nb:save', (_e, text) => {
  ensureDirs();
  // une copie de sécurité du fichier tel qu'il était à l'ouverture (une fois par lancement)
  if (!backedUp) { backedUp = true; try { fs.copyFileSync(dataFile(), path.join(dataDir(), 'data.sauvegarde.json')); } catch {} }
  const tmp = dataFile() + '.tmp';
  fs.writeFileSync(tmp, text);
  fs.renameSync(tmp, dataFile());
  return true;
});
const mediaPath = (k) => { if (!/^m[0-9a-f]{8,64}$/.test(k)) throw new Error('Nom de média invalide'); return path.join(mediaDir(), k + '.txt'); };
ipcMain.handle('nb:media-get', (_e, k) => { try { return fs.readFileSync(mediaPath(k), 'utf8'); } catch { return null; } });
ipcMain.handle('nb:media-put', (_e, k, v) => { ensureDirs(); const f = mediaPath(k); if (!fs.existsSync(f)) { fs.writeFileSync(f + '.tmp', v); fs.renameSync(f + '.tmp', f); } return true; });
ipcMain.handle('nb:media-list', () => { try { return fs.readdirSync(mediaDir()).filter((n) => n.endsWith('.txt')).map((n) => n.slice(0, -4)); } catch { return []; } });

// ouvrir un fichier joint : copié dans le dossier temporaire, puis ouvert par le logiciel habituel
ipcMain.handle('nb:open-file', async (_e, name, data) => {
  const m = /^data:[^;,]*(;base64)?,(.*)$/s.exec(String(data || ''));
  if (!m) throw new Error('Fichier illisible');
  const dir = path.join(app.getPath('temp'), 'Ink Notebook');
  fs.mkdirSync(dir, { recursive: true });
  const safe = String(name || 'fichier').replace(/[\\/:*?"<>|]+/g, '_').slice(0, 120) || 'fichier';
  const file = path.join(dir, safe);
  fs.writeFileSync(file, m[1] ? Buffer.from(m[2], 'base64') : Buffer.from(decodeURIComponent(m[2])));
  const err = await shell.openPath(file);
  if (err) throw new Error(err);
  return true;
});

// ---------- Connexion Google (synchro), voir google.js ----------
ipcMain.handle('nb:google-info', () => ({ configured: google.isConfigured(), account: google.getAccount() }));
ipcMain.handle('nb:google-sign-in', () =>
  google.signIn(() => {
    if (win) { if (win.isMinimized()) win.restore(); win.show(); win.focus(); }
  }),
);
ipcMain.handle('nb:google-sign-out', () => google.signOut());
ipcMain.handle('nb:google-request', (_e, req) => google.authorizedRequest(req));

ipcMain.on('grimoire:get-initial', (e) => {
  e.returnValue = { appVersion: webVersion };
});

app.on('second-instance', () => {
  if (win) {
    if (win.isMinimized()) win.restore();
    win.focus();
  }
});

app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  pickWebRoot();

  // Sert les fichiers de l'app web depuis app://notebook/...
  protocol.handle(SCHEME, (req) => {
    const { pathname } = new URL(req.url);
    const rel = decodeURIComponent(pathname);
    let file = path.normalize(path.join(webRoot, rel));
    if (!file.startsWith(webRoot)) return new Response('Interdit', { status: 403 });
    if (!fs.existsSync(file) && webRoot !== bundledRoot) file = path.normalize(path.join(bundledRoot, rel));
    if (!file.startsWith(webRoot) && !file.startsWith(bundledRoot)) return new Response('Interdit', { status: 403 });
    if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(webRoot, 'index.html');
    return net.fetch(pathToFileURL(file).toString());
  });

  // le micro (notes vocales) : permis seulement à l'app elle-même
  session.defaultSession.setPermissionRequestHandler((wc, permission, cb, details) => {
    cb(permission === 'media' && String(details.requestingUrl || '').startsWith(`${SCHEME}://${HOST}/`));
  });
  session.defaultSession.setPermissionCheckHandler((wc, permission, origin) => permission === 'media' && String(origin || '').startsWith(`${SCHEME}://${HOST}`));

  google.init();
  createWindow();
  setupUpdates();
});

app.on('window-all-closed', () => app.quit());
