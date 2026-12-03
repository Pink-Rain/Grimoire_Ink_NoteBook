// Fabrique l'app (dossier web/) à partir de la maquette validée (dossier maquette/) et de ce que l'app y ajoute (app/).
// Utilisation : node scripts/port-maquette.mjs
//
// La maquette reste la référence : quand elle change, on la recopie dans maquette/ et on relance ce script.
// Chaque retouche ci-dessous cherche un passage précis de la maquette ; si la maquette a changé à cet endroit,
// le script s'arrête et dit lequel : il faut alors adapter la retouche (jamais retoucher maquette/ à la main).
// Les fichiers venus de ClaudeIcones (sceau.js, etiquettes.js, menu/menu.js) sont copiés tels quels.
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(root, 'maquette');
const APP = path.join(root, 'app');
/* NB_OUT : un autre dossier (pour essayer sans toucher web/) */
const OUT = process.env.NB_OUT ? path.resolve(process.env.NB_OUT) : path.join(root, 'web');

/* ---------- les retouches du code de la maquette ---------- */
const PATCHES = [
  ['les valeurs vides et en nombre des étiquettes : remplacées par sortes.js (Choix, Nombre, Moment)',
    'const emptyValue = t => (',
    'let emptyValue = t => ('],
  ['le nombre d’une étiquette (sortes.js : les Choix avec des nombres)',
    "const numOf = (t, v) => t.kind === 'echelle'",
    "let numOf = (t, v) => t.kind === 'echelle'"],
  ['pas de « bibliothèque géante » (outil de la maquette)',
    'const GEANT = +(window.GRIMOIRE_GEANT || 0);',
    'const GEANT = 0;'],
  ['au premier lancement, une bibliothèque vide (pas les livres d’exemple)',
    'let settings = { ...DEF }, db = seedData();',
    'let settings = { ...DEF }, db = window.NB_APP && !window.NB_DEMO ? nbEmptyDb() : seedData();'],
  ['on ouvre sur la bibliothèque',
    "const state = { view: GEANT ? 'library' : 'page', page: 'p1', book: 'b1', open: new Set(['c1', 'c2', 'c3']), recent: ['p1', 'p4', 'p7'], reveal: true, triIdx: 0 };",
    "const state = { view: 'library', page: null, book: null, open: new Set(), recent: [], reveal: true, triIdx: 0 };"],
  ['les données viennent du fichier de l’appareil',
    'const raw = localStorage.getItem(KEY);',
    'const raw = window.NB_APP ? NBHost.getItem(KEY) : localStorage.getItem(KEY);'],
  ['les données vont dans le fichier de l’appareil',
    'try { localStorage.setItem(KEY, JSON.stringify({ settings, db })); } catch (e) { }',
    'try { const t = JSON.stringify({ settings, db }); if (window.NB_APP) NBHost.setItem(KEY, t); else localStorage.setItem(KEY, t); } catch (e) { }'],
  ['pas de « Carnet neuf » d’exemple',
    "if (!GEANT && !db.books.some(b => b.id === 'b5'))",
    "if (!GEANT && !window.NB_APP && !db.books.some(b => b.id === 'b5'))"],
  ['pas de livre « Essais » (banc d’essai de la maquette)',
    'if (!GEANT) addEssais();',
    'if (!GEANT && !window.NB_APP) addEssais();'],
  ['« + Nouveau livre » crée un livre',
    "if (q('[data-newbook]')) { toast('Créer un livre : prochaine maquette.'); return; }",
    "if (q('[data-newbook]')) { nbCreateBook(); return; }"],
  ['ouvrir un livre mène à sa page de garde (le tableau de bord), pas à sa première page',
    'state.book = b; if (first) goPage(first); return; }',
    'state.book = b; nbOpenEmptyBook(b); return; }'],
  ['les vocaux s’enregistrent pour de vrai (note Vocal et galerie)',
    /if \(\(el = q\('\[data-rec\]'\)\)\) \{\n[\s\S]*?\n      return true;\n    \}/,
    "if ((el = q('[data-rec]'))) { nbRec(el, b, redo); return true; }\n    if ((el = q('[data-grec]'))) { nbRec(el, b.items[+el.dataset.grec], redo); return true; }"],
  ['un vocal ajouté à une galerie commence vide',
    "k2 === 'vocal' ? { k: 'vocal', dur: 15, titre: '', legende: '' }",
    "k2 === 'vocal' ? { k: 'vocal', dur: 0, titre: '', legende: '' }"],
  ['dans une galerie, un vocal a son bouton Enregistrer',
    '<span class="vt">${mmss(it.dur || 0)}</span></div></div>`;',
    '<span class="vt">${mmss(it.dur || 0)}</span></div>${big ? `<button class="rec" data-grec="${i}"><i></i><span>${it.audio ? \'Enregistrer à nouveau\' : \'Enregistrer\'}</span></button>` : \'\'}</div>`;'],
  ['les gros fichiers sont gardés en entier',
    'if (f.size > 4e6) { done(); return true; }   /* trop gros pour la maquette : la fiche seulement */',
    "if (f.size > 300e6) { toast('Fichier trop lourd : 300 Mo au plus.'); return true; }"],
  ['PC ou téléphone : selon la largeur de la fenêtre (plus de simulation)',
    "const isPhone = () => settings.view === 'phone' || window.innerWidth < 720;",
    'const isPhone = () => window.innerWidth < 720;'],
  ['sans aucun livre, le sommaire garde la Corbeille et les Réglages',
    'const b = bookById(state.book) || db.books[0], M = window.NoteBookMenu; if (!M) return;',
    "const b = bookById(state.book) || db.books[0], M = window.NoteBookMenu; if (!M) return;\n  if (!b) { drawer.innerHTML = '<div class=\"mbas\" style=\"top:48px\"><button data-go-trash>Corbeille</button><button data-settings>Réglages</button></div>'; return; }"],
  ['le nom de l’app : Grimoire Ink Notebook',
    '<div class="crumb">Grimoire · Note Book</div>',
    '<div class="crumb">Grimoire · Ink Notebook</div>'],
  ['Atelier : un onglet Sommaire (déplacer, supprimer, règles des pages)',
    "[['etiquettes', 'Étiquettes'], ['types', 'Types'], ['styles', 'Styles']]",
    "[['etiquettes', 'Étiquettes'], ['types', 'Types'], ['styles', 'Styles'], ['sommaire', 'Sommaire']]"],
  ['Atelier : l’onglet Sommaire n’a pas de compte par endroit',
    "styles: id => db.styles.filter(x => !x.deleted && x.bookId === b.id && (x.nodeId || null) === id).length }[tab];",
    "styles: id => db.styles.filter(x => !x.deleted && x.bookId === b.id && (x.nodeId || null) === id).length }[tab] || (() => 0);"],
  ['Réglages de la note : Favorite',
    '<div class="rgsec"><span class="k2">Recto / verso</span>',
    '${nbFavRow(n)}<div class="rgsec"><span class="k2">Recto / verso</span>'],
  ['une page montre aussi ses notes miroir',
    'const book = bookById(pg.bookId), path = pathOf(pg.id), ns = notesOf(pg.id);',
    'const book = bookById(pg.bookId), path = pathOf(pg.id), ns = nbPageNotes(pg);'],
  ['une étiquette Case à cocher se dessine en case (sur la note)',
    'if (val) g[vis].push({ name, val: String(val) });',
    "if (t && t.kind === 'case') return;   /* la case se pose sur la ligne du titre (nbCaseWrap) */\n    if (val) g[vis].push({ name, val: String(val) });"],
  ['une étiquette Case à cocher se pose sur la ligne du titre de la note',
    'const body = mediaWrap(note, big, note.blocks.map(b => blockHTML(b, note, big)).join(\'\')) + TP.bottom;',
    'const body = nbCaseWrap(recto, mediaWrap(note, big, note.blocks.map(b => blockHTML(b, note, big)).join(\'\'))) + TP.bottom;'],
  ['une étiquette Case à cocher se dessine en case (formulaire)',
    "ed = `<button class=\"popt\" data-tagcase aria-current=\"${!!v}\">${v ? 'Oui' : 'Non'}</button>`; break;",
    "ed = `<button class=\"popt nbcasebtn\" data-tagcase aria-current=\"${!!v}\" aria-label=\"${v ? 'Cochée' : 'Pas cochée'}\">${nbCaseHTML(!!v, 7)}</button>`; break;"],
  /* 0.5.5 : les chapitres ont leur tableau de bord ; l'Atelier passe dans les tableaux de bord ; le Brouillon
     devient « Pages volantes », en bas du menu */
  ['une vue de plus : le tableau de bord d’un chapitre (organiser.js)',
    'trash: renderTrash, tags: renderTags })[state.view]();',
    'trash: renderTrash, tags: renderTags, chap: () => nbRenderChap() })[state.view]();'],
  ['le menu n’a plus de tronçon Brouillon (il devient « Pages volantes », en bas)',
    /  if \(b\.draftTirage == null\)[^\n]*\n[^\n]*\n  const nd = drafts\(\)[^\n]*\n  items\.push\(\{ key: 'draft'[^\n]*\n[^\n]*\n/,
    ''],
  ['dans le menu, le nom d’un chapitre ouvre son tableau de bord ; un + discret ajoute une page ou un sous-chapitre',
    "return `<${it.draft ? 'button data-go-draft' : 'div'} class=\"mot\">${esc(a.mot)}${it.sup ? `<sup>${it.sup}</sup>` : ''}</${it.draft ? 'button' : 'div'}>",
    "return `<${it.node ? `button data-nbchap=\"${it.node.id}\"` : 'div'} class=\"mot\">${esc(a.mot)}${it.sup ? `<sup>${it.sup}</sup>` : ''}</${it.node ? 'button' : 'div'}>"],
  ['dans le menu, un + discret en dernière ligne d’un chapitre : là où la page ou le sous-chapitre apparaîtra',
    "${a.nat ? `<div class=\"nat\">${esc(a.nat)}</div>` : ''}${it.lines}`;",
    "${a.nat ? `<div class=\"nat\">${esc(a.nat)}</div>` : ''}${it.lines}${it.node ? `<button class=\"mligne nbmplus\" data-nbadd=\"${it.node.id}\" aria-label=\"Ajouter dans « ${esc(a.mot)} »\" title=\"Ajouter une page ou un sous-chapitre\"><span class=\"num\">+</span></button>` : ''}`;"],
  ['en bas du menu, « Pages volantes » à la place de l’Atelier',
    '<button class="mfin" data-go-tags style="top:${plan.finY + 166}px">Atelier</button>',
    '<button class="mfin" data-go-draft style="top:${plan.finY + 166}px">${nbVolantes()}</button>'],
  ['le Brouillon s’appelle « Pages volantes » (sa page)',
    '<div class="crumb">Bibliothèque</div><h1>Brouillon</h1>',
    '<div class="crumb">Bibliothèque</div><h1>${nbVolantes()}</h1>'],
  ['le Brouillon s’appelle « Pages volantes » (ranger, un à la fois)',
    '<div class="crumb">Brouillon · ${state.triIdx + 1} sur ${ds.length}</div>',
    '<div class="crumb">${nbVolantes()} · ${state.triIdx + 1} sur ${ds.length}</div>'],
  ['le Brouillon s’appelle « Pages volantes » (bas de la bibliothèque)',
    '<button class="dlink" data-go-draft>Brouillon · ${ds} en attente</button>',
    '<button class="dlink" data-go-draft>${nbVolantes()} · ${ds} en attente</button>'],
  ['le Brouillon s’appelle « Pages volantes » (recherche)',
    "nodeById(n.pageId).title : 'Brouillon', html: snip });",
    "nodeById(n.pageId).title : nbVolantes(), html: snip });"],
  ['le Brouillon s’appelle « Pages volantes » (corbeille)',
    "'Remise dans le brouillon.'",
    "'Remise dans les pages volantes.'"],
  /* 0.6.0 */
  ['une nouvelle note se pose au début de sa page si la page le demande (Réglages de la page, formes.js)',
    'applyDest(n, form.dest); n.createdAt = n.updatedAt = new Date().toISOString();\n  db.notes.push(n); persist();',
    'applyDest(n, form.dest); n.createdAt = n.updatedAt = new Date().toISOString();\n  db.notes.push(n); if (typeof nbNewNote === \'function\') nbNewNote(n); persist();'],
  /* 0.6.0 (suite) */
  ['les Pages volantes d’un livre (pages.js) : leur page',
    'const ds = drafts();\n  const label',
    'const ds = nbDrafts();\n  const label'],
  ['les Pages volantes d’un livre (pages.js) : ranger, un à la fois',
    "const ds = drafts();\n  if (!ds.length) { state.view = 'draft'",
    "const ds = nbDrafts();\n  if (!ds.length) { state.view = 'draft'"],
  ['le menu ne montre pas ce qui est au repos (lignes d’un chapitre)',
    'const kids = children(bookId, parentId), subs',
    'const kids = nbMenuKids(children(bookId, parentId)), subs'],
  ['le menu ne montre pas ce qui est au repos (chapitres)',
    'const top = children(b.id, null), items = [];',
    'const top = nbMenuKids(children(b.id, null)), items = [];'],
  ['un chapitre terminé est replié dans le menu',
    'lines: mLines(b.id, c.id, 0), lines0: mLines(b.id, c.id, 0, true) });',
    "lines: c.etat === 'terminee' ? '' : mLines(b.id, c.id, 0), lines0: c.etat === 'terminee' ? '' : mLines(b.id, c.id, 0, true) });"],
  ['Rangement dit tous les endroits où la note est',
    '<span class="lbl">${esc(d.text)}</span></button></div>',
    '<span class="lbl">${esc(d.text)}</span></button>${typeof nbAussiHTML === \'function\' ? nbAussiHTML(n) : \'\'}</div>'],
  ['un type de note de plus : Observation (types.js)',
    "['calc', 'Calcul'], ['calendar', 'Calendrier']];",
    "['calc', 'Calcul'], ['calendar', 'Calendrier'], ['observe', 'Observation']];"],
  ['Observation, dans Suivre',
    "['suivre', 'Suivre', ['counter', 'habits', 'chart', 'calc']],",
    "['suivre', 'Suivre', ['counter', 'habits', 'chart', 'calc', 'observe']],"],
  ['Observation : une note vide',
    "habits: { t: k, habits: ['', ''], start: mondayOf(new Date()), marks: {} },",
    "habits: { t: k, habits: ['', ''], start: mondayOf(new Date()), marks: {} }, observe: { t: k, a: null, av: null, b: null },"],
  ['Observation : pas de texte à reprendre, un titre possible',
    "const NOTEXT = new Set(['calendar', ",
    "const NOTEXT = new Set(['observe', 'calendar', "],
  ['Observation : titre et légende',
    "const MEDIA = new Set(['calendar', ",
    "const MEDIA = new Set(['observe', 'calendar', "],
  ['« Une note attend une place » (et non « Un note »)',
    "const words = ['Aucun', 'Un', 'Deux',",
    "const words = ['Aucune', 'Une', 'Deux',"],
  ['pas de cadre de téléphone simulé',
    "app.classList.toggle('framed', settings.view === 'phone' && window.innerWidth >= 720);",
    "app.classList.toggle('framed', false);"],
  /* 0.6.2 : le téléphone (telephone.js) */
  ['le clavier ne redessine pas le formulaire (sinon le champ disparaît et le clavier se referme)',
    'else relayout(); if (form.note) refreshForm(); }, 120); });',
    'else relayout(); if (form.note && !(window.nbKbResize && nbKbResize())) refreshForm(); }, 120); });'],
  ['quitter un champ d’une fenêtre sans étiquette en cours ne fait pas d’erreur',
    "function curTag() { const ui = form.tagUI; return ui.mode === 'edit'",
    "function curTag() { const ui = form.tagUI || {}; return ui.mode === 'edit'"],
  /* 0.6.2 : les gestes sur une note (gestes.js) */
  ['au téléphone, l’appui long sur une note ouvre son menu (Style, Étiquettes, Paramètres) ; on la modifie au double toucher',
    "} else if (DRAG.touch && DRAG.lifted) { el.classList.remove('lift'); DRAG.sup = true; startInline(el.dataset.id); }",
    "} else if (DRAG.touch && DRAG.lifted) { el.classList.remove('lift'); DRAG.sup = true; nbCtxOpen(el.dataset.id, DRAG.x0, DRAG.y0); }"],
  ['pendant la modification sur place, le formulaire s’appelle « Ouvrir en grand » (comme dans le menu de la note)',
    '<button class="inlopen" data-inlopen="${note.id}">Ouvrir le formulaire</button>',
    '<button class="inlopen" data-inlopen="${note.id}">Ouvrir en grand</button>'],
];

/* ---------- la page ---------- */
const HEAD_PATCHES = [
  ['les polices viennent avec l’app',
    /<link rel="preconnect" href="https:\/\/fonts\.googleapis\.com">\n<link rel="preconnect" href="https:\/\/fonts\.gstatic\.com" crossorigin>\n<link rel="stylesheet" href="https:\/\/fonts\.googleapis\.com\/css2\?[^"]*">/,
    `<link rel="stylesheet" href="fonts/fonts.css">
<style id="nb-app">
/* L'app : plein écran, sans le banc d'essai de la maquette. */
:root { padding: 0 !important; }
html, body { height: 100%; overflow: hidden; }
body { padding: 0 !important; margin: 0; }
#bench { display: none !important; }
#stage { display: block !important; }
#app { height: 100vh !important; height: 100dvh !important; border-top: 0 !important; }
/* le bouton qui retourne une note recto/verso : dans le coin en haut à gauche (en bas à droite, c’est la place des tampons ; en haut à droite, celle de l’épinglé) */
.note .flipb { right: auto !important; bottom: auto !important; left: 5px !important; top: 4px !important; }
</style>`],
  ['le titre de la fenêtre', '<title>Grimoire Note Book</title>', '<title>Grimoire Ink Notebook</title>'],
];

/* dans tagParts (les visuels d'étiquettes), chaque valeur montre son dessin s'il y en a un (la case) */
const FN_PATCHES = [
  ['les notes d’un livre sans page sont dans ses « Pages volantes » (et plus « En marge »)', (c) => c.split("'En marge · '").join("'Pages volantes · '").split("small: 'En marge'").join("small: 'Pages volantes'").split('<small>En marge</small>').join('<small>Pages volantes</small>').split('`en marge de « ').join('`dans les pages volantes de « ')],
  ['les notes sans livre s’appellent « Notes griffonnées »', (c) => c.split("'Feuilles volantes'").join("'Notes griffonnées'").split('<span>Feuilles volantes</span>').join('<span>Notes griffonnées</span>').split("'dans les feuilles volantes'").join("'dans les notes griffonnées'")],
  ['l’espacement des notes suit le réglage (Réglages › Espacement des notes), partout où les notes se rangent', (c) =>
    c.split('gap = phone ? 12 : 20, min = phone ? 150 : 250;').join('gap = Math.round((phone ? 12 : 20) * nbGapK()), min = phone ? 150 : 250;')],
  ['les visuels d’étiquettes montrent la case dessinée', (c) => {
    const a = c.indexOf('function tagParts(note) {'), b = c.indexOf('\n}\n', a);
    if (a < 0 || b < 0) return c;
    return c.slice(0, a) + c.slice(a, b).split('esc(x.val)').join('(x.html || esc(x.val))') + c.slice(b);
  }],
];

function apply(text, patches, where) {
  for (const [why, from, to] of patches) {
    const n = typeof from === 'string' ? text.split(from).length - 1 : (text.match(new RegExp(from.source, 'g')) || []).length;
    if (n !== 1) throw new Error(`${where} : retouche « ${why} » : ${n === 0 ? 'passage introuvable' : n + ' passages trouvés'} dans la maquette.`);
    text = typeof from === 'string' ? text.replace(from, () => to) : text.replace(from, () => to);
  }
  return text;
}

/* fins de ligne Unix, quel que soit le système (sous Windows, git peut les changer) */
const html = readFileSync(path.join(SRC, 'index.html'), 'utf8').replace(/\r\n/g, '\n');
const at = html.indexOf('<script>');
const end = html.indexOf('</script>', at);
if (at < 0 || end < 0 || html.indexOf('<script>', at + 1) >= 0) throw new Error('index.html : le script principal de la maquette est introuvable (ou il y en a plusieurs).');
let code = apply(html.slice(at + '<script>'.length, end), PATCHES, 'notebook.js');
for (const [why, fn] of FN_PATCHES) { const c2 = fn(code); if (c2 === code) throw new Error(`notebook.js : retouche « ${why} » : passage introuvable dans la maquette.`); code = c2; }
let page = html.slice(0, at) + '<script src="host.js"></script>\n<script src="merge.js"></script>\n<script src="boot.js"></script>' + html.slice(end + '</script>'.length);
page = apply(page, HEAD_PATCHES, 'index.html');
if (/fonts\.googleapis|fonts\.gstatic/.test(page)) throw new Error('index.html : une police est encore chargée en ligne.');

/* ---------- le dossier web/ ---------- */
if (existsSync(OUT)) rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
for (const f of ['ink.js', 'sceau.js', 'etiquettes.js', 'menu', 'encre']) cpSync(path.join(SRC, f), path.join(OUT, f), { recursive: true });
for (const f of ['host.js', 'merge.js', 'boot.js', 'habit.js', 'sortes.js', 'ext.js', 'organiser.js', 'regard.js', 'formes.js', 'pages.js', 'modules.js', 'types.js', 'gestes.js', 'atelier.js', 'reglages.js', 'tableau.js', 'note.js', 'autres.js', 'telephone.js', 'fonts']) cpSync(path.join(APP, f), path.join(OUT, f), { recursive: true });
writeFileSync(path.join(OUT, 'notebook.js'), '/* FICHIER FABRIQUÉ par scripts/port-maquette.mjs depuis maquette/index.html : ne pas retoucher. */\n' + code);
writeFileSync(path.join(OUT, 'index.html'), page);
/* l'empreinte des dessins : une mise à jour légère du PC ne les contient pas (voir desktop/main.js) */
const h = createHash('sha256');
for (const dir of ['encre', 'menu/illustrations']) {
  for (const f of readdirSync(path.join(OUT, dir)).sort()) { h.update(dir + '/' + f); h.update(readFileSync(path.join(OUT, dir, f))); }
}
writeFileSync(path.join(OUT, 'assets.json'), JSON.stringify({ id: h.digest('hex').slice(0, 16) }));
console.log(`web/ prêt : ${PATCHES.length + HEAD_PATCHES.length} retouches appliquées à la maquette.`);
