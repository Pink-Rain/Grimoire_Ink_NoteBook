// Prépare la page de présentation pour GitHub Pages.
// Utilisation : node scripts/build-site.mjs <dossier de sortie> <compte/dépôt> [version publiée]
// - copie site/ dans le dossier de sortie ;
// - remplace __VERSION__ (la dernière version publiée), __REPO__ et __RELEASE__ (yes / no) dans les pages ;
//   sans version publiée, la page dit « Pas encore de version à télécharger » au lieu des liens ;
// - génère nouveautes.html depuis src/data/changelog.json.
// Lancé par .github/workflows/build.yml (après une publication) et site.yml (quand seule la page change).
import { cpSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.resolve(process.argv[2] || '_site');
const repo = process.argv[3] || 'Pink-Rain/Grimoire_Ink_NoteBook';
const version = (process.argv[4] || '').replace(/^v/i, '');
const changelog = JSON.parse(readFileSync(path.join(root, 'src/data/changelog.json'), 'utf8'));

cpSync(path.join(root, 'site'), out, { recursive: true });

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const longDate = (d) => {
  const [y, m, day] = d.split('-').map(Number);
  return `${day} ${MONTHS[m - 1]} ${y}`;
};

const entries = changelog
  .map(
    (e) => `      <article class="release">
        <h2>Version ${esc(e.version)} <span>${esc(longDate(e.date))}</span></h2>
        <ul>
${e.changes.map((c) => `          <li>${esc(c)}</li>`).join('\n')}
        </ul>
      </article>`,
  )
  .join('\n');

writeFileSync(
  path.join(out, 'nouveautes.html'),
  `<!doctype html>
<html lang="fr">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Nouveautés — Grimoire Ink Notebook</title>
    <link rel="icon" href="favicon.png" />
    <link rel="stylesheet" href="style.css" />
  </head>
  <body>
    <main class="doc">
      <a class="back" href="./">← Ink Notebook</a>
      <h1>Nouveautés</h1>
      <p>L’historique des versions de Ink Notebook, de la plus récente à la plus ancienne.</p>
${entries}
    </main>
  </body>
</html>
`,
);

for (const name of readdirSync(out).filter((n) => n.endsWith('.html'))) {
  const f = path.join(out, name);
  const html = readFileSync(f, 'utf8')
    .replaceAll('__VERSION__', version || '0.0.0')
    .replaceAll('__REPO__', repo)
    .replaceAll('__RELEASE__', version ? 'yes' : 'no');
  writeFileSync(f, html);
}
console.log(`Page prête dans ${out} (version publiée : ${version || 'aucune'}, ${changelog.length} entrées de nouveautés)`);
