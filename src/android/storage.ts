/**
 * Android : les données de Ink Notebook dans les fichiers privés de l'app.
 * notebook/data.json (le texte des livres) et notebook/media/<clé>.txt (un fichier par média). Voir app/host.js.
 */
import * as FS from 'expo-file-system/legacy';

const DIR = `${FS.documentDirectory}notebook/`;
const MEDIA = `${DIR}media/`;
const DATA = `${DIR}data.json`;

async function ensure() {
  await FS.makeDirectoryAsync(MEDIA, { intermediates: true }).catch(() => {});
}

export async function load(): Promise<string | null> {
  await ensure();
  const info = await FS.getInfoAsync(DATA);
  return info.exists ? FS.readAsStringAsync(DATA) : null;
}

let backedUp = false;
export async function save(text: string): Promise<boolean> {
  await ensure();
  // une copie de sécurité du fichier tel qu'il était à l'ouverture (une fois par lancement)
  if (!backedUp) {
    backedUp = true;
    if ((await FS.getInfoAsync(DATA)).exists) await FS.copyAsync({ from: DATA, to: `${DIR}data.sauvegarde.json` }).catch(() => {});
  }
  const tmp = `${DATA}.tmp`;
  await FS.writeAsStringAsync(tmp, text);
  await FS.deleteAsync(DATA, { idempotent: true });
  await FS.moveAsync({ from: tmp, to: DATA });
  return true;
}

const mediaPath = (k: string) => {
  if (!/^m[0-9a-f]{8,64}$/.test(k)) throw new Error('Nom de média invalide');
  return `${MEDIA}${k}.txt`;
};

export async function mediaGet(k: string): Promise<string | null> {
  const f = mediaPath(k);
  return (await FS.getInfoAsync(f)).exists ? FS.readAsStringAsync(f) : null;
}

export async function mediaPut(k: string, v: string): Promise<boolean> {
  await ensure();
  const f = mediaPath(k);
  if (!(await FS.getInfoAsync(f)).exists) {
    await FS.writeAsStringAsync(`${f}.tmp`, v);
    await FS.moveAsync({ from: `${f}.tmp`, to: f });
  }
  return true;
}

export async function mediaList(): Promise<string[]> {
  await ensure();
  return (await FS.readDirectoryAsync(MEDIA)).filter((n) => n.endsWith('.txt')).map((n) => n.slice(0, -4));
}
