/**
 * Android : les mises à jour légères, comme sur PC (et Dream Map) — seulement l'intérieur de l'app (dossier web/,
 * sans les dessins, qui restent dans l'APK), téléchargé dans les fichiers de l'app puis rechargé dans la WebView,
 * sans réinstaller ni fermer l'app.
 * Publiées avec chaque version : web-update.json + web-<version>.gz (scripts/pack-web.mjs).
 * Si une version demande un nouvel APK (nbAndroidShell plus grand dans package.json, ou d'autres dessins),
 * on passe par l'APK (voir src/platform/updates.ts).
 */
import * as FS from 'expo-file-system/legacy';
import { ungzip } from 'pako';

import { compareVersions } from '../platform/version';

const pkg = require('../../package.json') as { version: string; nbAndroidShell?: number };
/** l'empreinte des dessins fournis avec cet APK (web/assets.json, fabriqué par scripts/port-maquette.mjs) */
const BUNDLED_ASSETS: string = (require('../../web/assets.json') as { id: string }).id;

export const ANDROID_SHELL = pkg.nbAndroidShell ?? 1;
export const BUNDLED_START = 'file:///android_asset/web/index.html';
const LIVE = `${FS.documentDirectory}web-live/`;
const FILES = 'https://github.com/Pink-Rain/Grimoire_Ink_NoteBook/releases/latest/download/';

interface Live {
  version: string;
  shell: number;
  assets: string;
}

async function readLive(): Promise<Live | null> {
  try {
    const m = JSON.parse(await FS.readAsStringAsync(`${LIVE}version.json`)) as Live;
    if (!m.version || (m.shell || 1) > ANDROID_SHELL || m.assets !== BUNDLED_ASSETS) return null;
    if (!(await FS.getInfoAsync(`${LIVE}${m.version}/index.html`)).exists) return null;
    return m;
  } catch {
    return null;
  }
}

/** La version de l'intérieur de l'app à afficher, et son adresse. Efface les versions périmées. */
export async function currentWeb(): Promise<{ version: string; uri: string }> {
  const live = await readLive();
  const use = live && compareVersions(live.version, pkg.version) > 0 ? live : null;
  try {
    for (const name of await FS.readDirectoryAsync(LIVE)) {
      if (name === 'version.json' || (use && name === use.version)) continue;
      await FS.deleteAsync(`${LIVE}${name}`, { idempotent: true });
    }
  } catch {}
  return use ? { version: use.version, uri: `${LIVE}${use.version}/index.html` } : { version: pkg.version, uri: BUNDLED_START };
}

/**
 * Cherche une mise à jour légère plus récente que `current`.
 * 'latest' : à jour ; 'ready' : téléchargée (elle sera là au prochain lancement, ou tout de suite en rechargeant) ;
 * 'apk' : cette version demande un nouvel APK ; 'none' : pas de mise à jour légère publiée.
 */
export async function checkLight(current: string, onProgress: (ratio: number, version: string) => void): Promise<{ result: 'latest' | 'ready' | 'apk' | 'none'; version?: string; uri?: string }> {
  const r = await fetch(`${FILES}web-update.json`, { cache: 'no-store' });
  if (!r.ok) return { result: 'none' };
  const m = (await r.json()) as { version: string; file: string; androidShell?: number; assets?: string };
  if (!m.version || !m.file) return { result: 'none' };
  if (compareVersions(m.version, current) <= 0) return { result: 'latest' };
  if ((m.androidShell || 1) > ANDROID_SHELL || (m.assets && m.assets !== BUNDLED_ASSETS)) return { result: 'apk', version: m.version };
  onProgress(0.1, m.version);
  const g = await fetch(`${FILES}${m.file}`);
  if (!g.ok) throw new Error(`Téléchargement impossible (${g.status})`);
  const bundle = JSON.parse(ungzip(new Uint8Array(await g.arrayBuffer()), { to: 'string' })) as { files: Record<string, string> };
  if (!bundle.files || !bundle.files['index.html']) throw new Error('Mise à jour incomplète.');
  onProgress(0.5, m.version);
  const tmp = `${LIVE}${m.version}.tmp/`;
  await FS.deleteAsync(tmp, { idempotent: true });
  const names = Object.keys(bundle.files);
  for (let i = 0; i < names.length; i++) {
    const rel = names[i];
    if (rel.includes('..')) continue;
    const dir = rel.includes('/') ? rel.slice(0, rel.lastIndexOf('/') + 1) : '';
    await FS.makeDirectoryAsync(tmp + dir, { intermediates: true }).catch(() => {});
    await FS.writeAsStringAsync(tmp + rel, bundle.files[rel], { encoding: FS.EncodingType.Base64 });
    onProgress(0.5 + (0.5 * (i + 1)) / names.length, m.version);
  }
  const final = `${LIVE}${m.version}`;
  await FS.deleteAsync(final, { idempotent: true });
  await FS.moveAsync({ from: tmp, to: final });
  // retenue pour le prochain lancement, même si on ne recharge pas tout de suite
  await FS.writeAsStringAsync(`${LIVE}version.json`, JSON.stringify({ version: m.version, shell: m.androidShell || 1, assets: m.assets || BUNDLED_ASSETS }));
  return { result: 'ready', version: m.version, uri: `${final}/index.html` };
}
