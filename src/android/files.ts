/**
 * Android : ouvrir un fichier joint à une note avec l'app habituelle du téléphone (lecteur PDF, etc.).
 * Le fichier est copié dans le cache de l'app, puis Android propose les apps qui savent l'ouvrir.
 */
import * as FS from 'expo-file-system/legacy';
import { startActivityAsync } from 'expo-intent-launcher';

const FLAG_GRANT_READ_URI_PERMISSION = 1;

export async function openFile(name: string, mime: string, data: string): Promise<boolean> {
  const m = /^data:([^;,]*)(;base64)?,([\s\S]*)$/.exec(data || '');
  if (!m) throw new Error('Fichier illisible');
  const dir = `${FS.cacheDirectory}ouvrir/`;
  await FS.makeDirectoryAsync(dir, { intermediates: true }).catch(() => {});
  const file = dir + (name || 'fichier').replace(/[\\/:*?"<>|]+/g, '_').slice(0, 120);
  if (m[2]) await FS.writeAsStringAsync(file, m[3], { encoding: FS.EncodingType.Base64 });
  else await FS.writeAsStringAsync(file, decodeURIComponent(m[3]));
  const uri = await FS.getContentUriAsync(file);
  await startActivityAsync('android.intent.action.VIEW', { data: uri, type: mime || m[1] || '*/*', flags: FLAG_GRANT_READ_URI_PERMISSION });
  return true;
}
