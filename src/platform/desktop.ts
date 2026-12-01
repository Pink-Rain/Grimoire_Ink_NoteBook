/**
 * Pont vers l'app PC (.exe, Electron). N'existe que dans l'app PC ;
 * dans un navigateur ou sur Android, `desktop` vaut null.
 * Défini côté PC dans desktop/preload.js.
 */
export type DesktopUpdateState =
  | { status: 'idle' }
  | { status: 'checking' }
  | { status: 'latest'; version: string; checkedAt: number }
  | { status: 'downloading'; version: string; percent: number }
  /** light : mise à jour légère (l'app se recharge, sans installateur). */
  | { status: 'ready'; version: string; light?: boolean }
  | { status: 'installing'; version: string; light?: boolean }
  | { status: 'error'; message: string };

export interface DesktopBridge {
  isDesktopApp: true;
  appVersion: string;
  /** Appelé par l'app PC avant de fermer la fenêtre, pour finir d'enregistrer. */
  onBeforeClose(handler: () => Promise<void>): void;
  /** Mises à jour automatiques (electron-updater + mise à jour légère). */
  update?: {
    get(): DesktopUpdateState;
    onChange(cb: (s: DesktopUpdateState) => void): () => void;
    install(): void;
    check(): Promise<DesktopUpdateState>;
    openLog(): void;
  };
}

declare global {
  interface Window {
    grimoireDesktop?: DesktopBridge;
  }
}

export const desktop: DesktopBridge | null = typeof window !== 'undefined' && window.grimoireDesktop ? window.grimoireDesktop : null;
