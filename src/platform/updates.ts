/**
 * Mises à jour sur Android (hors Play Store), comme Dream Map.
 * 1. D'abord la mise à jour légère (src/android/live.ts) : seulement l'intérieur de l'app, téléchargé en silence ;
 *    l'app se recharge sans se fermer (« Recharger »), sinon elle s'applique au prochain lancement.
 * 2. Si la nouvelle version demande un nouvel APK : « Mettre à jour » télécharge l'APK DANS l'app (dossier cache,
 *    rien dans les Téléchargements) puis ouvre l'installation Android ; les APK sont effacés au lancement suivant.
 * Sur PC, tout se passe dans desktop/main.js (l'interface lit window.grimoireDesktop.update).
 */
import { useEffect, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

import { checkLight } from '../android/live';
import { cleanOldApks, downloadApk, openApkInstaller } from './apk';
import { compareVersions, parseLatestRelease, RELEASES_API } from './version';

export const APP_VERSION: string = require('../../package.json').version;

export type UpdateState =
  | { status: 'idle' }
  | { status: 'checking' }
  | { status: 'latest'; version: string; checkedAt: number }
  | { status: 'downloading'; version: string; percent: number }
  /** mise à jour légère prête : l'app se recharge */
  | { status: 'ready'; version: string; light: true }
  | { status: 'available'; version: string; apkUrl: string }
  /** APK téléchargé, il reste à confirmer l'installation */
  | { status: 'apk-ready'; version: string; file: string }
  | { status: 'error'; message: string };

let state: UpdateState = { status: 'idle' };
let webVersion = APP_VERSION;
let readyUri: string | null = null;
let applyLight: ((uri: string, version: string) => void) | null = null;
let lastCheck = 0;
const listeners = new Set<() => void>();
function set(s: UpdateState) {
  state = s;
  for (const l of listeners) l();
}

/** la version de l'intérieur de l'app en cours (après une mise à jour légère, elle dépasse celle de l'APK) */
export function setWebVersion(v: string) {
  webVersion = v;
}
/** ce qu'on fait pour recharger l'app sur la nouvelle version (Host.tsx) */
export function onApplyLight(f: (uri: string, version: string) => void) {
  applyLight = f;
}

async function checkAndroid(): Promise<void> {
  if (state.status === 'downloading' || state.status === 'ready' || state.status === 'apk-ready') return;
  lastCheck = Date.now();
  set({ status: 'checking' });
  try {
    let light: Awaited<ReturnType<typeof checkLight>> = { result: 'none' };
    try {
      light = await checkLight(webVersion, (r, v) => set({ status: 'downloading', version: v, percent: Math.round(r * 100) }));
    } catch {
      // la mise à jour légère n'a pas marché : on regarde s'il y a un APK
    }
    if (light.result === 'latest') return set({ status: 'latest', version: webVersion, checkedAt: Date.now() });
    if (light.result === 'ready' && light.uri && light.version) {
      readyUri = light.uri;
      return set({ status: 'ready', version: light.version, light: true });
    }
    const r = await fetch(RELEASES_API, { headers: { Accept: 'application/vnd.github+json' } });
    if (!r.ok) throw new Error(`GitHub a répondu ${r.status}`);
    const rel = parseLatestRelease(await r.json());
    if (rel && rel.apkUrl && compareVersions(rel.version, APP_VERSION) > 0 && compareVersions(rel.version, webVersion) > 0)
      set({ status: 'available', version: rel.version, apkUrl: rel.apkUrl });
    else set({ status: 'latest', version: webVersion, checkedAt: Date.now() });
  } catch (e) {
    set({ status: 'error', message: e instanceof Error ? e.message : 'Pas de connexion internet.' });
  }
}

/** Lance une recherche de mise à jour (bouton « Vérifier » des Réglages). */
export async function checkForUpdates(): Promise<void> {
  await checkAndroid();
}

async function installApk(version: string, apkUrl: string) {
  set({ status: 'downloading', version, percent: 0 });
  try {
    const file = await downloadApk(apkUrl, version, (r) => {
      const percent = Math.round(r * 100);
      if (state.status === 'downloading' && state.percent !== percent) set({ status: 'downloading', version, percent });
    });
    set({ status: 'apk-ready', version, file });
    await openApkInstaller(file);
  } catch (e) {
    set({ status: 'error', message: e instanceof Error ? e.message : String(e) });
  }
}

/** Installe : rechargement sur la nouvelle version (légère), ou téléchargement puis installation de l'APK. */
export function installUpdate(): void {
  if (state.status === 'ready' && readyUri && applyLight) {
    const v = state.version;
    applyLight(readyUri, v);
    webVersion = v;
    readyUri = null;
    set({ status: 'latest', version: v, checkedAt: Date.now() });
  } else if (state.status === 'available') void installApk(state.version, state.apkUrl);
  else if (state.status === 'apk-ready') void openApkInstaller(state.file).catch((e) => set({ status: 'error', message: String(e) }));
}

let started = false;
export function useUpdateState(): UpdateState {
  useEffect(() => {
    if (started) return;
    started = true;
    // l'APK d'une mise à jour déjà installée n'a plus d'utilité : il est effacé, puis on regarde s'il y a du nouveau
    void cleanOldApks().then(checkAndroid);
    // en revenant dans l'app, au plus une fois par heure
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active' && Date.now() - lastCheck > 3600 * 1000) void checkAndroid();
    });
    return () => sub.remove();
  }, []);
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
  );
}
