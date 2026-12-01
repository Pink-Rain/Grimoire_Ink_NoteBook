// Prépare la mise à jour légère de l'app PC (sans installateur) à partir de web/ :
// - web-<version>.gz : les fichiers de l'app en un seul fichier compressé, SANS les dessins (encre/, menu/illustrations/),
//   qui viennent avec l'installateur ;
// - web-update.json : version, n° de coque PC et Android nécessaires, empreinte des dessins, nom et empreinte du fichier.
// Les mêmes fichiers servent au PC (desktop/main.js) et à Android (src/android/live.ts).
// Lancé par la fabrication (GitHub Actions), publié avec chaque version. Voir desktop/main.js.
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const web = path.resolve(root, process.argv[2] ?? 'web');
const outDir = path.resolve(root, process.argv[3] ?? '.');
const version = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8')).version;
const shell = JSON.parse(readFileSync(path.join(root, 'desktop/package.json'), 'utf8')).notebookShell ?? 1;
const androidShell = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8')).nbAndroidShell ?? 1;
const assets = JSON.parse(readFileSync(path.join(web, 'assets.json'), 'utf8')).id;
const SKIP = new Set(['encre', 'menu/illustrations']);

const files = {};
(function walk(dir) {
  for (const name of readdirSync(dir)) {
    const full = path.join(dir, name), rel = path.relative(web, full).split(path.sep).join('/');
    if (SKIP.has(rel)) continue;
    if (statSync(full).isDirectory()) walk(full);
    else files[rel] = readFileSync(full).toString('base64');
  }
})(web);
if (!files['index.html']) throw new Error('web/index.html manquant');

const gz = gzipSync(Buffer.from(JSON.stringify({ version, files })), { level: 9 });
const file = `web-${version}.gz`;
writeFileSync(path.join(outDir, file), gz);
const manifest = { version, shell, androidShell, assets, file, sha256: createHash('sha256').update(gz).digest('hex'), size: gz.length };
writeFileSync(path.join(outDir, 'web-update.json'), JSON.stringify(manifest, null, 2));
console.log(`Mise à jour légère : ${file} (${Math.round(gz.length / 1024)} ko, ${Object.keys(files).length} fichiers, coque ${shell}, dessins ${assets})`);
