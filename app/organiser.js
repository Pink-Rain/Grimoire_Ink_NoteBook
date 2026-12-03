/* Grimoire Ink Notebook — s'organiser (chargé après ext.js, voir app/boot.js).
   - les étiquettes se règlent depuis la note : toucher une étiquette ouvre un pop-up léger ;
   - les notes favorites (Réglages de la note) ;
   - Atelier › Sommaire : glisser chapitres, sous-chapitres et pages pour les déplacer, ✕ pour la corbeille ;
     chaque page peut suivre une règle ;
   - les pages liées (une règle « étiquette = valeur » : la note va d'elle-même sur la page qui correspond)
     et les pages miroir (elles montrent, sans les déplacer, les notes d'un chapitre ou du livre qui portent une étiquette) ;
   - le tableau de bord d'un livre, et celui de chaque chapitre (le même code, des modules propres à chacun) : le sommaire,
     puis des modules (dernières notes, favorites, un type de note, les médias, une étiquette, des notes choisies) ;
     en haut à droite, l'Atelier (du livre, ou du chapitre) et « arranger » ;
   - dans le menu : le nom d'un chapitre ouvre son tableau de bord, un + discret y ajoute une page ou un sous-chapitre ;
   - sur une page : l'entonnoir en haut à droite règle sa règle.
   Tout reste dans les données de la maquette (db), donc synchronisé comme le reste. */
/* global db, state, settings, form, sheetKind, persist, render, toast, uid, hash, esc, $, $$, view, app, ICON, S, handBlob,
   handRect, strokeOpt, drawInk, inkRO, bookById, nodeById, typeById, children, notesOf, pagesOf, pathOf, touch, noteHTML, noteText,
   layoutMosaic, watchNotes, GNAME, GENRES, kindOf, fmtValue, echLabel, rerenderKeepScroll, refreshForm, touchF, closeSheet,
   renderBook, renderTags, renderTrash, renderPage, inkify, isPhone, relTime, plural, goPage */

/* ============ un pop-up léger, posé près de ce qu'on a touché ============ */
let nbPop = null;
function nbPopClose() { if (nbPop) { nbPop.el.remove(); nbPop = null; } }
function nbPopOpen(anchor, html, onRefresh) {
  nbPopClose();
  const el = document.createElement('div');
  /* le même pop-up que la maquette : « ink pop », son fond de papier et son trait léger (drawInk) */
  el.className = 'ink pop nbpop'; el.dataset.ink = 'pop'; el.dataset.k = 'nbpop'; el.innerHTML = '<div class="nbpopin"></div>';
  app.appendChild(el);
  nbPop = { el, anchor, refresh: onRefresh };
  nbPopFill(html);
  return el;
}
function nbPopFill(html) {
  if (!nbPop) return;
  const { el, anchor } = nbPop;
  el.querySelector('.nbpopin').innerHTML = html;
  inkify(el);
  nbPopPlace();
}
/* la place : sous ce qu'on a touché, sans sortir de l'écran (redemandée quand l'écran change de taille : le clavier du
   téléphone, voir telephone.js) */
function nbPopPlace() {
  if (!nbPop) return;
  const { el, anchor } = nbPop, r = app.getBoundingClientRect();
  /* ce qu'on a touché a pu être redessiné entre-temps : on garde alors la place, ramenée dans l'écran */
  const a = anchor && anchor.isConnected ? anchor.getBoundingClientRect() : null;
  const x0 = parseFloat(el.style.left) || 12, y0 = parseFloat(el.style.top) || 12;
  el.style.left = '0px'; el.style.top = '0px';
  const w = el.offsetWidth, h = el.offsetHeight;
  let x = a ? a.left - r.left : x0, y = a ? a.bottom - r.top + 8 : y0;
  x = Math.max(12, Math.min(x, r.width - w - 12));
  if (y + h > r.height - 12) y = a ? a.top - r.top - h - 8 : r.height - h - 12;
  /* toujours dans l'écran, même si ce qu'on a touché n'y est plus (le clavier du téléphone l'a recouvert) */
  y = Math.max(12, Math.min(y, r.height - h - 12));
  el.style.left = x + 'px'; el.style.top = y + 'px';
  el._ik = null; drawInk(el); inkRO.observe(el);
}
document.addEventListener('pointerdown', e => { if (nbPop && !nbPop.el.contains(e.target) && !(nbPop.anchor && nbPop.anchor.contains && nbPop.anchor.contains(e.target))) nbPopClose(); }, true);
document.addEventListener('keydown', e => { if (e.key === 'Escape' && nbPop) { nbPopClose(); e.stopPropagation(); } }, true);

/* ============ les étiquettes, réglées depuis la note ============ */
/* Depuis la 0.6.2 (gestes.js) : un double-clic (double toucher) sur une étiquette la modifie à sa place ; un texte ou un
   nombre s'écrit directement, les autres sortes ouvrent ce petit pop-up pour CETTE étiquette seulement (only). Un simple
   clic sur une étiquette ne fait plus rien (sauf la case, qui se coche). La liste de toutes les étiquettes sert encore aux
   cellules de la forme Tableau d'une page (nbPop.cell). */
const NB_TAGZONE = '.tg-haut, .tg-bas, .tg-epingle, .tg-dessous, .tg-grappe';
function nbTagEditHTML(n, only) {
  const rows = (n.tagv || []).map((tg, i) => {
    if (only != null && i !== only) return '';
    const t = tg.t && typeById(tg.t); if (!t) return '';
    const v = tg.v, o = t.opts || {};
    let ed = '';
    if (t.kind === 'choix' || t.kind === 'multi') ed = nbChoixEditHTML(t, tg, n.id + ':' + i);   /* sortes.js : valeurs, plus précis, « Une valeur, puis Entrée » */
    else if (t.kind === 'texte') ed = `<label class="field ink" data-ink="line"><input data-nbtin="${i}" value="${esc((v || [])[0] || '')}" placeholder="Texte" autocomplete="off"></label>`;
    else if (t.kind === 'nombre') ed = nbNombreEditHTML(t, v, n.id + ':' + i);
    else if (t.kind === 'note') { const N = Math.max(1, +o.max || 5), ic = { etoile: '★', coeur: '♥', lune: '☾', rond: '●' }[o.icon || 'etoile'] || '★'; ed = `<div class="famrow">${Array.from({ length: N }, (_, k) => `<button class="famb" data-nbtnote="${i}:${k + 1}" aria-current="${(v || 0) >= k + 1}">${o.display === 'curseur' ? k + 1 : ic}</button>`).join('')}</div>`; }
    else if (t.kind === 'case') ed = `<div class="famrow"><button class="famb nbcasebtn" data-nbtcase="${i}" aria-current="${!!v}" aria-label="${v ? 'Cochée' : 'Pas cochée'}">${nbCaseHTML(!!v, n.seed)}</button></div>`;
    else if (t.kind === 'echelle') { const L = Math.max(2, +o.levels || 5); ed = `<div class="famrow">${Array.from({ length: L }, (_, k) => `<button class="famb" data-nbtech="${i}:${k + 1}" aria-current="${v && v.n === k + 1}">${esc(echLabel(o, k + 1))}</button>`).join('')}</div>`; }
    else if (t.kind === 'date') ed = nbMomentEditHTML(t, v, n.id + ':' + i);   /* « 28 nov. 2026 », écrit comme sur la note */
    else ed = `<p class="hint">${esc(fmtValue(t, v, n) || '—')} · à régler par le menu de la note (clic droit, appui long) › Étiquettes</p>`;
    return `<div class="nbtrow"><span class="k2">${esc(t.name)}</span>${ed}</div>`;
  }).join('');
  if (only != null) return rows;
  return `<span class="k">Étiquettes</span>${rows || '<p class="hint">Pas d’étiquette sur cette note.</p>'}`;
}
/* les éditeurs de sortes.js (Choix, Nombre, Moment) : après un changement hors du formulaire */
window.nbValDone = function (X) { if (nbPop && nbPop.note === X.n) nbTagSave(X.n); else { const y = view.scrollTop; render(); view.scrollTop = y; } };
/* après un changement : la note est redessinée (à sa place, ou en cours de modification), le pop-up suit son étiquette */
function nbTagSave(n) {
  touch(n); persist();
  if (typeof INL !== 'undefined' && INL.id === n.id) reInline(n.id); else { const y = view.scrollTop; render(); view.scrollTop = y; }
  if (!nbPop) return;
  const art = $(`#view article.note[data-id="${n.id}"]`);
  const a = (nbPop.only != null && art && typeof nbTagElOf === 'function' && nbTagElOf(art, n, nbPop.only)) || art || (nbPop.cell && $(`#view [data-nbcell="${nbPop.cell}"]`));
  if (a) nbPop.anchor = a;
  nbPopFill(nbTagEditHTML(n, nbPop.only));
}
document.addEventListener('click', e => {
  if (!nbPop || !nbPop.note || !nbPop.el.contains(e.target)) return;
  const n = nbPop.note, b = e.target.closest('button'); if (!b) return;
  let m;
  if ((m = b.dataset.nbtv)) { const [i, id] = m.split(':'), tg = n.tagv[+i], t = typeById(tg.t); tg.v = t.kind === 'multi' ? ((tg.v || []).includes(id) ? tg.v.filter(x => x !== id) : [...(tg.v || []), id]) : (tg.v === id ? null : id); }
  else if ((m = b.dataset.nbtnote)) { const [i, k] = m.split(':').map(Number), tg = n.tagv[i]; tg.v = tg.v === k ? k - 1 : k; }
  else if (b.dataset.nbtcase != null) { const tg = n.tagv[+b.dataset.nbtcase]; tg.v = !tg.v; }
  else if ((m = b.dataset.nbtech)) { const [i, k] = m.split(':').map(Number), tg = n.tagv[i]; tg.v = tg.v && tg.v.n === k ? null : { n: k, d: [] }; }
  else return;
  nbTagSave(n);
});
document.addEventListener('change', e => {
  if (!nbPop || !nbPop.note || !nbPop.el.contains(e.target)) return;
  const n = nbPop.note, el = e.target, d = el.dataset;
  if (d.nbtin != null) n.tagv[+d.nbtin].v = el.value.trim() ? [el.value.trim()] : [];
  else if (d.nbtnum != null) n.tagv[+d.nbtnum].v = el.value === '' ? null : +el.value;
  else if (d.nbtdate) { const [i, f] = d.nbtdate.split(':'), tg = n.tagv[+i]; tg.v = { ...(tg.v || {}), [f]: el.value }; }
  else return;
  nbTagSave(n);
});

/* la case sur la ligne du titre : un toucher la coche (sur la page, ou dans l'aperçu du formulaire) */
document.addEventListener('click', e => {
  const b = e.target.closest('[data-nbcasetoggle]'); if (!b) return;
  e.stopPropagation(); e.preventDefault();
  const [id, i] = b.dataset.nbcasetoggle.split(':'), inForm = !!b.closest('#sheet') && form.note && form.note.id === id;
  const n = inForm ? form.note : db.notes.find(x => x.id === id); if (!n || !n.tagv[+i]) return;
  n.tagv[+i].v = !n.tagv[+i].v;
  if (inForm) { touchF(); refreshForm(); } else { touch(n); persist(); const y = view.scrollTop; render(); view.scrollTop = y; }
}, true);

/* ============ les favorites ============ */
function nbFavRow(n) {
  return `<div class="rgsec"><span class="k2">Favorite</span><div class="famrow">${[['0', 'Non'], ['1', 'Oui']].map(([v, l]) => `<button class="famb" data-nbfav="${v}" aria-current="${!!n.fav === (v === '1')}">${l}</button>`).join('')}</div></div>`;
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-nbfav]'); if (!b || !form.note) return;
  e.stopPropagation(); form.note.fav = b.dataset.nbfav === '1'; touchF(); refreshForm();
}, true);

/* ============ supprimer et remettre (chapitres, sous-chapitres, pages) ============ */
function nbDescendants(node) {
  const out = []; (function f(id) { db.nodes.filter(x => x.parentId === id && x.bookId === node.bookId && !x.deleted).forEach(c => { out.push(c); f(c.id); }); })(node.id);
  return out;
}
function nbDeleteNode(id) {
  const nd = nodeById(id); if (!nd) return;
  const nodes = [nd, ...nbDescendants(nd)], ids = new Set(nodes.map(x => x.id));
  nodes.forEach(x => { x.deleted = true; x.delBy = id; touch(x); });
  db.notes.filter(n => !n.deleted && ids.has(n.pageId)).forEach(n => { n.deleted = true; n.delBy = id; touch(n); });
  persist(); render();
  toast(`« ${nd.title || (nd.kind === 'page' ? 'Page sans nom' : 'Chapitre sans nom')} » est dans la corbeille.`, 'Annuler', () => nbRestoreNode(id));
}
function nbRestoreNode(id) {
  [...db.nodes, ...db.notes].filter(x => x.delBy === id).forEach(x => { x.deleted = false; delete x.delBy; touch(x); });
  persist(); render();
}
/* la corbeille montre aussi les chapitres et les pages */
const nbTrash0 = renderTrash;
renderTrash = function () {
  nbTrash0();
  const gone = db.nodes.filter(x => x.deleted && x.delBy === x.id).sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
  if (!gone.length) return;
  const head = $('.pagehead', view), html = `<div class="sec nbgone"><span class="k">Chapitres et pages</span><div class="chips">${gone.map(x => `<button class="chip" data-nbrestore="${x.id}"><small>${esc((bookById(x.bookId) || {}).title || '')}</small>${esc(x.title || (x.kind === 'page' ? 'Page sans nom' : 'Chapitre sans nom'))}</button>`).join('')}</div><p class="hint">Touche-en un pour le remettre à sa place, avec ce qu’il contenait.</p></div>`;
  head.insertAdjacentHTML('afterend', html); inkify(view);
  const blank = $('.blank', view); if (blank && !db.notes.some(n => n.deleted && !n.delBy)) blank.remove();
};
document.addEventListener('click', e => { const b = e.target.closest('[data-nbrestore]'); if (b) { e.stopPropagation(); nbRestoreNode(b.dataset.nbrestore); } }, true);

/* ============ Atelier › Sommaire : déplacer, supprimer, règles des pages ============ */
/* LE sommaire (un seul, le même dans le module Sommaire de la page de garde et dans Atelier › Sommaire).
   À lire (module Sommaire) : toucher une page l'ouvre, un chapitre mène à son tableau de bord.
   À modifier (Atelier › Sommaire, 0.7.0, nbTocEdit) : toucher n'ouvre rien ; un clic (ou double-clic) sur les mots les rend
   modifiables sur place ; ⋮⋮ au survol (PC) ou appui long puis glisser (téléphone) ; au bout de chaque ligne : le nombre de
   notes, la roue crantée (les réglages de la page, ou du chapitre), ✕ (corbeille) ; un ⓘ après le nom d'une page qui a une
   règle ; « + page + sous-chapitre » après le nom de chaque chapitre, « + page + chapitre » tout en bas : un champ s'ouvre
   à l'endroit où l'élément va naître (nbTocNew). */
let nbTocNew = null;
function nbTocEdit(b, root) {
  const nn = id => { const ps = []; (function f(x) { children(b.id, x).forEach(c => c.kind === 'page' ? ps.push(c.id) : f(c.id)); })(id); return db.notes.filter(n => !n.deleted && ps.includes(n.pageId)).length; };
  const field = (parent, kind, d) => `<div class="nbtocnew" style="--d:${d}"><input class="nbtocin" data-nbtocnew="${parent}:${kind}" placeholder="${kind === 'page' ? 'Nom de la page' : parent ? 'Nom du sous-chapitre' : 'Nom du chapitre'}" autocomplete="off" enterkeyhint="done" aria-label="${kind === 'page' ? 'Nom de la page' : 'Nom du chapitre'}"></div>`;
  const x0 = '<svg viewBox="0 0 14 14" width="11" height="11" aria-hidden="true"><path d="M3.2 3.4 C6 6.1 8 8.1 10.8 10.7 M10.7 3.3 C8 6 6.1 8 3.3 10.8" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linecap="round"/></svg>';
  const row = (x, d, num, first) => {
    const isPg = x.kind === 'page', name = esc(x.title || (isPg ? 'Page sans nom' : 'Chapitre sans nom')), rule = isPg && nbRuleText(x), n = isPg ? notesOf(x.id).length : nn(x.id);
    const adds = isPg ? '' : `<span class="nbtocadds"><button type="button" data-nbtocadd="${x.id}:page">+ page</button><button type="button" data-nbtocadd="${x.id}:chapter">+ sous-chapitre</button></span>`;
    const line = `<div class="nbrow nbtoc ed ${isPg ? 'pg' : 'ch'}${!isPg && d === 0 && !first ? ' nbtoctop' : ''}${x.etat ? ' nbetat-' + x.etat : ''}" data-nd="${x.id}" style="--d:${d}">
        <span class="nbgrip" data-nbgrip="${x.id}" aria-label="Déplacer" title="Glisser pour déplacer">⋮⋮</span>${num ? `<span class="num">${num}.</span>` : ''}<span class="t" data-nbname="${x.id}">${name}</span>${rule ? nbI(rule, 'nbtocrule') : ''}${adds}<span class="lead"></span><span class="n">${n || ''}</span><button type="button" class="nbtocset" data-nbtocset="${x.id}" aria-label="Réglages de « ${name} »" title="Réglages">${nbGearSVG(hash(x.id) % 20 + 3)}</button><button type="button" class="nbtocdel" data-nbdel="${x.id}" aria-label="Mettre à la corbeille" title="mettre à la corbeille">${x0}</button></div>`;
    if (isPg) return line;
    return `<div class="nbtocg">${line}${children(b.id, x.id).map(k => row(k, d + 1, '')).join('')}${nbTocNew && nbTocNew.parent === x.id ? field(x.id, nbTocNew.kind, d + 1) : ''}</div>`;
  };
  let k = 0;
  const top = children(b.id, root);
  return `<div class="nbsom nbtocs ed">${top.map((x, i) => row(x, 0, x.kind === 'page' ? '' : ++k, i === 0)).join('')}${nbTocNew && (nbTocNew.parent || null) === (root || null) ? field(root || '', nbTocNew.kind, 0) : ''}
    <div class="nbrow nbend nbtocend" data-nd="${root || ''}" style="--d:0"><button type="button" data-nbtocadd="${root || ''}:page">+ page</button><button type="button" data-nbtocadd="${root || ''}:chapter">${root ? '+ sous-chapitre' : '+ chapitre'}</button></div></div>`;
}
/* après l'affichage de l'Atelier : le champ d'un nouvel élément prend le clavier */
function nbTocAfter() { if (nbTocNew) { const i = $('[data-nbtocnew]', view); if (i) i.focus({ preventScroll: false }); } }
function nbTocCreate(inp) {
  const [parent, kind] = inp.dataset.nbtocnew.split(':'), name = inp.value.trim();
  nbTocNew = null;
  if (name) { const n = newNode(kind, nbCurBook(), parent || null); n.title = name; touch(n); persist(); }
  nbRerender();
}
document.addEventListener('click', e => {
  let b;
  if ((b = e.target.closest('[data-nbtocadd]'))) {
    e.stopPropagation(); e.preventDefault();
    const [parent, kind] = b.dataset.nbtocadd.split(':');
    nbTocNew = { parent: parent || null, kind }; nbRerender(); nbTocAfter();
  } else if ((b = e.target.closest('[data-nbtocset]'))) {
    e.stopPropagation(); e.preventDefault();
    const x = nodeById(b.dataset.nbtocset); if (!x) return;
    $$('.nbtocs .nbrow.nbtocon', view).forEach(r => r.classList.remove('nbtocon')); b.closest('.nbrow').classList.add('nbtocon');
    if (typeof nbPageSetOpen === 'function') nbPageSetOpen(b, x, x.kind === 'page' ? 'regle' : undefined);   /* reglages.js */
    else if (x.kind === 'page') nbRuleOpen(b, x);
    else { nbPopOpen(b, `<span class="k">« ${esc(x.title || 'Sans nom')} »</span>${nbFam([['', 'En cours'], ['terminee', 'Terminé'], ['repos', 'Au repos']], 'data-nbetatset', v => v === (x.etat || ''))}`); nbPop.etat = x; }
  } else if ((b = e.target.closest('.nbtocs.ed [data-nbname]')) && b.contentEditable !== 'true') {
    e.stopPropagation(); e.preventDefault();
    if (nbPress && nbPress.long) { nbPress = null; return; }
    nbRename(b, e);
  }
}, true);
document.addEventListener('keydown', e => {
  const i = e.target.closest && e.target.closest('[data-nbtocnew]'); if (!i) return;
  if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); i.dataset.done = '1'; nbTocCreate(i); }
  else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); i.dataset.done = '1'; nbTocNew = null; nbRerender(); }
}, true);
document.addEventListener('focusout', e => {
  const i = e.target.closest && e.target.closest('[data-nbtocnew]'); if (!i || i.dataset.done) return;
  i.dataset.done = '1'; setTimeout(() => nbTocCreate(i), 0);
}, true);
function nbToc(b, edit = true, root = null) {
  if (edit) return nbTocEdit(b, root);
  const nn = id => { const ps = []; (function f(x) { children(b.id, x).forEach(c => c.kind === 'page' ? ps.push(c.id) : f(c.id)); })(id); return db.notes.filter(n => !n.deleted && ps.includes(n.pageId)).length; };
  const acts = x => !edit ? '' : `<span class="nbacts">${x.kind === 'page' ? `<button class="tlink" data-nbrule="${x.id}">règle</button>` : `<button class="nbplus" data-nbadd="${x.id}" aria-label="Ajouter dans « ${esc(x.title || 'ce chapitre')} »" title="Ajouter ici">+</button>`}<button class="tlink" data-nbetat="${x.id}" title="En cours, terminé, au repos">état</button><button class="tlink" data-nbdel="${x.id}" aria-label="Mettre à la corbeille" title="Corbeille">✕</button></span>`;
  const row = (x, d, num) => {
    const isPg = x.kind === 'page', name = esc(x.title || (isPg ? 'Page sans nom' : 'Chapitre sans nom')), rule = edit && isPg && nbRuleText(x);
    const line = `<div class="nbrow nbtoc ${isPg ? 'pg' : 'ch'}${edit ? '' : ' ro'}${x.etat ? ' nbetat-' + x.etat : ''}" data-nd="${x.id}" style="--d:${d}">
        ${edit ? `<span class="nbgrip" data-nbgrip="${x.id}" aria-label="Déplacer" title="Glisser pour déplacer">⋮⋮</span>` : ''}
        <span class="t" ${edit ? `data-nbname="${x.id}"` : ''} ${isPg ? `data-nbopen="${x.id}"` : `data-nbchapgo="${x.id}"`}>${num ? `<span class="num">${num}.</span>` : ''}${name}</span>${rule ? `<span class="k2 nbrule">${esc(rule)}</span>` : ''}
        <span class="lead"></span><span class="n">${(isPg ? notesOf(x.id).length : nn(x.id)) || ''}</span>${acts(x)}</div>`;
    return isPg ? line : `<div class="nbtocg">${line}${children(b.id, x.id).map(k => row(k, d + 1, '')).join('')}</div>`;
  };
  let k = 0;
  const top = children(b.id, root);
  const vide = root ? `Pas encore de page ni de sous-chapitre${edit ? '' : ' : le + du menu en ajoute'}.` : `Pas encore de chapitre${edit ? ' ni de page' : ' : on les crée dans Atelier › Sommaire'}.`;
  return `<div class="nbsom nbtocs${edit ? '' : ' ro'}">${top.map(x => row(x, 0, x.kind === 'page' ? '' : ++k)).join('') || `<p class="hint">${vide}</p>`}
    ${edit ? `<div class="nbrow nbend" data-nd="${root || ''}" style="--d:0"><button class="nbplus" data-nbadd="${root || ''}" aria-label="${root ? 'Ajouter une page ou un sous-chapitre' : 'Ajouter un chapitre ou une page'}" title="Ajouter">+</button></div>` : ''}</div>`;
}
const nbSommaireHTML = nbToc;
/* L'Atelier s'ouvre depuis un tableau de bord : celui du livre (tous les endroits du livre), ou celui d'un chapitre
   (state.nbAtChap : seulement ce chapitre, avec un lien vers l'Atelier du livre). */
const nbRT0 = renderTags;
renderTags = function () {
  const c0 = state.nbAtChap && nodeById(state.nbAtChap);
  if (!c0 || c0.deleted || c0.bookId !== (state.tagBook || state.book)) state.nbAtChap = null;
  const c = state.nbAtChap ? c0 : null;
  if (c) state.tagScope = c.id;
  nbRT0();
  const b = bookById(state.tagBook) || bookById(state.book) || db.books[0]; if (!b) return;
  const page = $('.tagspage', view); if (!page) return;
  const head = $('.pagehead', page), crumb = $('.crumb', head);
  if (c) {
    crumb.innerHTML = nbCrumb(b, [...pathOf(c.id), c]);
    head.classList.add('nbathead');
    head.insertAdjacentHTML('beforeend', `<button class="dlink nbatlivre" data-nbatlivre>Atelier du livre →</button>`);
    $('.ataccent', page)?.remove(); $('.tscopes', page)?.remove();
  } else crumb.innerHTML = nbCrumb(b, []);
  if ((state.atTab || 'etiquettes') !== 'sommaire') return;
  const tabs = $('.attabs', page);
  while (tabs.nextSibling) tabs.nextSibling.remove();
  tabs.insertAdjacentHTML('afterend', nbToc(b, true, c ? c.id : null));   /* (0.7.0 : l'Atelier est dessiné par atelier.js) */
};
/* le chemin d'en haut : le livre, puis les chapitres ; chacun mène à son tableau de bord */
function nbCrumb(b, chain) {
  return [`<button data-go-book="${b.id}">${esc(b.title || 'Sans titre')}</button>`, ...chain.map(x => `<button data-nbchap="${x.id}">${esc(x.title || 'Chapitre sans nom')}</button>`)].join(' &nbsp;/&nbsp; ');
}
function nbGoChap(id) {
  const c = nodeById(id); if (!c || c.deleted) return;
  nbPopClose(); closeSheet(); nbArrange = false;
  state.view = 'chap'; state.chap = c.id; state.book = c.bookId; state.reveal = true;
  openDrawer(false); render(); view.scrollTop = 0;
}
function nbGoAtelier(c) {
  const b = bookById(state.book); if (!b) return;
  nbPopClose(); closeSheet(); nbArrange = false;
  state.view = 'tags'; state.tagBook = b.id; state.nbAtChap = c ? c.id : null; state.tagScope = c ? c.id : null;
  state.tagUI = {}; state.atUI = {}; openDrawer(false); render(); view.scrollTop = 0;
}
document.addEventListener('click', e => {
  let b;
  if ((b = e.target.closest('[data-nbchap]'))) { e.stopPropagation(); e.preventDefault(); nbGoChap(b.dataset.nbchap); }
  else if ((b = e.target.closest('[data-nbatelier]'))) { e.stopPropagation(); nbGoAtelier(state.view === 'chap' ? nodeById(state.chap) : null); }
  else if ((b = e.target.closest('[data-nbatlivre]'))) { e.stopPropagation(); nbGoAtelier(null); }
  else if (e.target.closest('[data-go-tags]')) state.nbAtChap = null;   /* (la maquette s'occupe du reste) */
}, true);
document.addEventListener('click', e => {
  let b;
  if ((b = e.target.closest('[data-nbdel]'))) { e.stopPropagation(); nbDeleteNode(b.dataset.nbdel); }
  else if ((b = e.target.closest('[data-nbrule]'))) { e.stopPropagation(); nbRuleOpen(b, nodeById(b.dataset.nbrule)); }
}, true);

/* ouvrir une page, ou le tableau de bord d'un chapitre ; renommer en place (double-clic, ou appui long au téléphone) */
let nbPress = null;
function nbRename(el, ev) {
  const nd = nodeById(el.dataset.nbname); if (!nd) return;
  el.querySelector('.num')?.remove();
  el.textContent = nd.title || ''; el.contentEditable = 'true'; el.dataset.ph = nd.kind === 'page' ? 'Page sans nom' : 'Chapitre sans nom';
  el.focus();
  /* un clic : le curseur là où l'on a touché ; sinon (double-clic) tout le nom choisi */
  const at = ev && ev.type === 'click' && document.caretRangeFromPoint ? document.caretRangeFromPoint(ev.clientX, ev.clientY) : null;
  const r = at && el.contains(at.startContainer) ? at : document.createRange(); if (r !== at) r.selectNodeContents(el);
  const sl = getSelection(); sl.removeAllRanges(); sl.addRange(r);
  const done = ok => { el.removeEventListener('blur', blur); el.removeEventListener('keydown', key); if (ok) { nd.title = el.textContent.trim(); touch(nd); persist(); } nbRerender(); };
  const blur = () => done(true), key = e => { if (e.key === 'Enter') { e.preventDefault(); el.blur(); } else if (e.key === 'Escape') { e.preventDefault(); el.removeEventListener('blur', blur); done(false); } };
  el.addEventListener('blur', blur); el.addEventListener('keydown', key);
}
document.addEventListener('dblclick', e => { const t = e.target.closest('[data-nbname]'); if (t && t.contentEditable !== 'true') { e.preventDefault(); e.stopPropagation(); nbRename(t); } }, true);
/* au téléphone, dans Atelier › Sommaire : appui long sur une ligne, puis glisser (0.7.0) */
document.addEventListener('pointerdown', e => {
  if (e.pointerType === 'mouse') return;
  const row = e.target.closest('.nbtocs.ed .nbrow[data-nd]:not(.nbend)'); if (!row || e.target.closest('button, input, [contenteditable="true"]')) return;
  nbPress = { row, x: e.clientX, y: e.clientY, timer: setTimeout(() => { if (!nbPress) return; nbPress.long = true; nbDragBegin(row, row.dataset.nd, nbPress.y, e.pointerId, null); if (navigator.vibrate) try { navigator.vibrate(12); } catch (x) { /* rien */ } }, 450) };
}, true);
document.addEventListener('pointermove', e => { if (nbPress && !nbPress.long && Math.hypot(e.clientX - nbPress.x, e.clientY - nbPress.y) > 8) { clearTimeout(nbPress.timer); nbPress = null; } }, true);
/* pendant qu'on glisse au doigt, la page ne défile pas, et pas de menu de l'appui long */
document.addEventListener('touchmove', e => { if (nbDrag) e.preventDefault(); }, { passive: false, capture: true });
document.addEventListener('contextmenu', e => { if (nbDrag || (nbPress && e.target.closest && e.target.closest('.nbtocs.ed'))) e.preventDefault(); }, true);
document.addEventListener('pointerup', () => { if (!nbPress) return; clearTimeout(nbPress.timer); const p = nbPress; if (p.long) setTimeout(() => { if (nbPress === p) nbPress = null; }, 400); else nbPress = null; }, true);
document.addEventListener('click', e => {
  const t = e.target.closest('[data-nbopen], [data-nbchapgo]'); if (!t || t.contentEditable === 'true') return;
  if (nbPress && nbPress.long) { nbPress = null; return; }
  e.stopPropagation();
  const go = t.dataset.nbopen ? () => goPage(t.dataset.nbopen) : () => nbGoChap(t.dataset.nbchapgo);
  if (!t.dataset.nbname) { go(); return; }
  setTimeout(() => { if (t.contentEditable !== 'true') go(); }, 260);   /* laisse la place au double-clic */
}, true);
document.addEventListener('dblclick', () => {}, true);

/* glisser une ligne (souris ou doigt) */
let nbDrag = null;
function nbDragBegin(row, id, y, pid, capture) {
  const r = row.getBoundingClientRect();
  const ghost = row.cloneNode(true); ghost.classList.add('nbghost');
  Object.assign(ghost.style, { position: 'fixed', left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', pointerEvents: 'none', zIndex: 50 });
  (app || document.body).appendChild(ghost); row.classList.add('nbmoving');
  nbDrag = { id, row, ghost, dy: y - r.top, target: null, pid };
  if (capture) try { capture.setPointerCapture(pid); } catch (x) { /* rien */ }
}
document.addEventListener('pointerdown', e => {
  const g = e.target.closest('[data-nbgrip]'); if (!g) return;
  e.preventDefault();
  nbDragBegin(g.closest('.nbrow'), g.dataset.nbgrip, e.clientY, e.pointerId, g);
});
document.addEventListener('pointermove', e => {
  if (!nbDrag || e.pointerId !== nbDrag.pid) return;
  nbDrag.ghost.style.top = (e.clientY - nbDrag.dy) + 'px';
  $$('.nbrow', view).forEach(x => x.classList.remove('nb-before', 'nb-after', 'nb-in'));
  const over = document.elementFromPoint(e.clientX, e.clientY), row = over && over.closest('.nbrow');
  nbDrag.target = null;
  if (!row || row === nbDrag.row) return;
  const moving = nodeById(nbDrag.id), tid = row.dataset.nd;
  if (tid && moving.kind !== 'page' && (tid === moving.id || nbDescendants(moving).some(x => x.id === tid))) return;   /* pas dans soi-même */
  const r = row.getBoundingClientRect(), f = (e.clientY - r.top) / r.height, isCh = row.classList.contains('ch');
  /* la dernière ligne (« + page + chapitre ») : tout à la fin de cet endroit */
  if (row.classList.contains('nbend')) { row.classList.add('nb-before'); nbDrag.target = { end: true, parent: row.dataset.nd || null }; return; }
  const where = !tid ? 'before' : isCh && f > .3 && f < .7 ? 'in' : f < .5 ? 'before' : 'after';
  row.classList.add('nb-' + where); nbDrag.target = { tid, where };
});
function nbDragEnd(e) {
  if (!nbDrag || e.pointerId !== nbDrag.pid) return;
  const d = nbDrag; nbDrag = null; d.ghost.remove(); d.row.classList.remove('nbmoving');
  $$('.nbrow', view).forEach(x => x.classList.remove('nb-before', 'nb-after', 'nb-in'));
  if (!d.target) return;
  const mv = nodeById(d.id), { tid, where } = d.target;
  let parent, anchor = null;
  if (d.target.end) parent = d.target.parent;
  else if (!tid) parent = null;
  else { const t = nodeById(tid); if (where === 'in') parent = t.id; else { parent = t.parentId || null; anchor = t; } }
  const sib = children(mv.bookId, parent).filter(x => x.id !== mv.id);
  let at = sib.length;
  if (anchor) at = sib.indexOf(anchor) + (where === 'after' ? 1 : 0);
  if (!tid || d.target.end) at = sib.length;
  if (parent && (parent === mv.id || nbDescendants(mv).some(x => x.id === parent))) return;   /* pas dans soi-même */
  sib.splice(at, 0, mv);
  mv.parentId = parent;
  sib.forEach((x, i) => { if (x.order !== i + 1 || x === mv) { x.order = i + 1; touch(x); } });
  persist(); render();
}
document.addEventListener('pointerup', nbDragEnd);
document.addEventListener('pointercancel', nbDragEnd);

/* les règles des pages (le regard) : voir regard.js */
const nbRP0 = renderPage;
renderPage = function () {
  const pg = nodeById(state.page);
  if (pg && nbRehome()) persist();
  nbRP0();
  const p2 = nodeById(state.page); if (!p2) return;
  const txt = nbRuleText(p2), head = $('.pagehead', view); if (!head) return;
  if (txt) { const meta = $('.meta', head); if (meta) meta.insertAdjacentHTML('afterend', `<div class="meta nbrulemeta">${esc(txt)}</div>`); }
  $('.crumb', head).innerHTML = nbCrumb(bookById(p2.bookId), pathOf(p2.id));
  head.classList.add('nbpghead');
  head.insertAdjacentHTML('beforeend', `<span class="nbheadbtns"><button class="nbhb${txt ? ' on' : ''}" data-nbrule="${p2.id}" aria-label="La règle de la page" title="La règle de la page">${nbRuleSVG()}</button></span>`);
};
/* les petits dessins des boutons d'en-tête : l'Atelier (un pinceau), la règle d'une page (un entonnoir) */
function nbAtelierSVG() {
  const o = { amp: .25, bow: .35, over: .5 };
  return `<svg viewBox="0 0 20 20" aria-hidden="true">${S(handLine(16.5, 2.5, 8.6, 10.6, 71, o), 1.3, .9)}${S(handLine(15.2, 1.6, 17.6, 4, 72, o), 1, .7)}<path d="M8.9 9.6 L10.6 11.3 C10 14.6 7.6 17.6 2.6 17.8 C3.6 16.4 3.9 14.8 4.3 13.4 C5 11 6.6 9.9 8.9 9.6 Z" fill="currentColor" opacity=".88"/></svg>`;
}
function nbRuleSVG() {
  const o = { amp: .25, bow: .3, over: .4 };
  return `<svg viewBox="0 0 20 20" aria-hidden="true">${S(handLine(2.5, 3.5, 17.5, 3.5, 81, o), 1.2, .9)}${S(handLine(2.5, 3.5, 8.4, 10.6, 82, o), 1.1, .9)}${S(handLine(17.5, 3.5, 11.6, 10.6, 83, o), 1.1, .9)}${S(handLine(8.4, 10.6, 8.4, 15.4, 84, o), 1.1, .9)}${S(handLine(11.6, 10.6, 11.6, 17.6, 85, o), 1.1, .9)}${S(handLine(8.4, 15.4, 11.6, 17.6, 86, o), 1, .75)}</svg>`;
}

/* ============ la page de garde d'un livre : un tableau de bord de modules ============
   On y arrive en ouvrant un livre (son sceau, ou son nom en haut du menu).
   En haut : le chemin, le titre (modifiable), les nombres, et un petit bouton pour arranger.
   Puis une grille de modules (1/3, 1/2, 2/3 ou toute la largeur), côte à côte puis dessous :
   Sommaire, Résumé, Dernières notes, Favorites, un type de note, les médias, une étiquette, des notes choisies.
   Rien n'est affiché en permanence : « arranger » montre la poignée de chaque module (glisser), ses largeurs, son ✕
   et « + module » ; ✓ termine. Les modules d'un livre sont dans db.garde[livre]. */
const NB_MEDIA = ['image', 'gallery', 'vocal', 'file', 'embed', 'sketch'];
const NB_MODS = { sommaire: 'Sommaire', resume: 'Résumé', recent: 'Dernières notes', fav: 'Favorites', media: 'Les médias', notes: 'Des notes…', repart: 'Répartition', pages: 'Pages récentes', une: 'Une note', pick: 'Des notes choisies', type: 'Un type de note', tag: 'Une étiquette' };
const NB_MODS_ADD = ['sommaire', 'resume', 'recent', 'fav', 'media', 'notes', 'repart', 'pages', 'une', 'pick'];   /* « Un type » et « Une étiquette » : dans « Des notes… » désormais */
const NB_SPANS = [[2, '⅓'], [3, '½'], [4, '⅔'], [6, 'toute']];
let nbArrange = false;
/* l'endroit d'un tableau de bord : un livre, ou un chapitre (ou un sous-chapitre). Les deux marchent de la même façon :
   tout ce qui change dans l'un change dans l'autre. Les modules d'un endroit sont dans db.garde[id du livre ou du chapitre]. */
function nbLieu() {
  if (state.view === 'chap') { const c = nodeById(state.chap); if (c && !c.deleted) return { b: bookById(c.bookId), node: c, key: c.id }; }
  const b = bookById(state.book); return b ? { b, node: null, key: b.id } : null;
}
function nbGarde(key) {
  db.garde = db.garde || {};
  /* un nouveau chapitre reprend la disposition choisie pour les nouveaux chapitres de son livre (formes.js) */
  const nd = nodeById(key), mk = nd && db.gardeModele && db.gardeModele[nd.bookId];
  if (!db.garde[key] && mk && mk !== key && db.garde[mk]) db.garde[key] = nbCloneMods(db.garde[mk]);
  if (!db.garde[key]) db.garde[key] = [
    { id: 'sommaire', kind: 'sommaire', span: 2 }, { id: 'recent', kind: 'recent', span: 4 },
    { id: 'resume', kind: 'resume', span: 2 }, { id: 'fav', kind: 'fav', span: 4 }];
  return db.garde[key];
}
/* les pages d'un endroit : tout le livre, ou ce que contient le chapitre (à toutes les profondeurs) */
function nbLieuPages(L) { return L.node ? nbDescendants(L.node).filter(x => x.kind === 'page') : pagesOf(L.b.id); }
function nbLieuNotes(L) {
  const live = new Set(nbLieuPages(L).map(p => p.id));
  return db.notes.filter(n => !n.deleted && live.has(n.pageId) && !nbWaiting(n));
}
const nbBookNotes = bookId => nbLieuNotes({ b: bookById(bookId), node: null });
/* les étiquettes qu'un module peut suivre ici : celles du livre, des chapitres au-dessus, et de ce que l'endroit contient */
function nbLieuTypes(L) {
  const ok = L.node ? new Set([null, ...pathOf(L.node.id).map(x => x.id), L.node.id, ...nbDescendants(L.node).map(x => x.id)]) : null;
  return db.tagTypes.filter(t => !t.deleted && t.bookId === L.b.id && (!ok || ok.has(t.nodeId || null)));
}
function nbModTitle(m) {
  if (m.kind === 'type') return GNAME[m.type] || 'Type';
  if (m.kind === 'media') return m.all ? 'Tous les médias' : 'Les derniers médias';
  if (m.kind === 'tag') { const t = typeById(m.tag); if (!t) return 'Étiquette'; const v = m.val && t.values ? (t.values.find(x => x.id === m.val) || {}).label : ''; return t.name + (v ? ' · ' + v : ''); }
  if (m.kind === 'notes') return nbShortR(m.regard);
  if (m.kind === 'repart') { const t = typeById(m.tag); return t ? 'Répartition · ' + t.name : 'Répartition'; }
  return NB_MODS[m.kind];
}
const nbWhere = n => { const pg = nodeById(n.pageId); return pg ? (pg.title || 'Page sans nom') : ''; };
function nbModBody(m, L) {
  if (m.kind === 'sommaire') return nbToc(L.b, false, L.node ? L.node.id : null);   /* un sommaire à lire, qu'on touche pour aller à la page */
  if (m.kind === 'resume') return L.node
    ? `<div class="bkresume" contenteditable="true" data-nbresume="${L.node.id}" data-ph="De quoi parle ce chapitre ?">${esc(L.node.resume || '')}</div>`
    : `<div class="bkresume" contenteditable="true" data-bk-resume data-ph="De quoi parle ce livre ?">${esc(L.b.resume || '')}</div>`;
  return nbModFormBody(m, L);   /* les formes : formes.js */
}
function nbModHTML(m, L) {
  const ctl = nbArrange ? `<span class="nbgrab" data-nbmgrab="${m.id}" aria-label="Déplacer" title="Glisser pour déplacer">⋮⋮</span>
      <span class="nbspans">${NB_SPANS.map(([s, l]) => `<button class="famb" data-nbspan="${m.id}:${s}" aria-current="${(m.span || 3) === s}" aria-label="Largeur : ${l}" title="${l === 'toute' ? 'Toute la largeur' : l}">${nbSpanSVG(s)}</button>`).join('')}</span>
      <button class="nbhb nbmset" data-nbmset="${m.id}" aria-label="Réglages du module" title="Réglages du module">${reglagesIcon()}</button>
      <button class="tlink" data-nbmdel="${m.id}" aria-label="Retirer ce module" title="Retirer">✕</button>` : '';
  const lk = typeof nbHasLook === 'function' && nbHasLook(m);
  return `<section class="nbmod${lk ? ' nbstyled' : ''}${m.taille ? ' nbt-' + m.taille : ''}" data-nbmod="${m.id}" data-nbstyle="${lk ? '1' : ''}" style="--span:${m.span || 3}">
      <header class="nbmhead ink" data-ink="line" data-k="${m.id}"><span class="nbmt">${esc(nbModTitle(m))}</span>${m.kind === 'pick' ? `<button class="tlink nbpickb" data-nbpickopen="${m.id}">choisir</button>` : m.kind === 'une' ? `<button class="tlink nbpickb" data-nbuneopen="${m.id}">choisir</button>` : ''}${ctl}</header>
      <div class="nbmbody">${nbModBody(m, L)}</div></section>`;
}
function nbArrangeSVG(on) {
  if (on) return $('#libDone') ? $('#libDone').innerHTML : '✓';
  const sd = 31; let out = '';
  [[2, 2], [11, 2], [2, 11], [11, 11]].forEach(([x, y], i) => handRect(7, 7, sd + i, { amp: .35, bow: .4, over: .8 }).forEach(d => { out += `<g transform="translate(${x} ${y})">${S(d, 1.1, .9)}</g>`; }));
  return `<svg viewBox="0 0 20 20" aria-hidden="true">${out}</svg>`;
}
/* le tableau de bord d'un endroit : le chemin, le titre (modifiable), les nombres ; à droite, l'Atelier et « arranger » */
function nbRenderGarde(L) {
  if (nbRehome()) persist();
  const { b, node } = L, inside = node ? nbDescendants(node) : db.nodes.filter(n => n.bookId === b.id && !n.deleted);
  const nPages = inside.filter(n => n.kind === 'page').length, nCh = inside.length - nPages, mods = nbGarde(L.key);
  const title = node
    ? `<h1 contenteditable="true" spellcheck="false" data-nbchtitle="${node.id}" data-ph="Chapitre sans nom">${esc(node.title)}</h1>`
    : `<h1 contenteditable="true" spellcheck="false" data-bk-title data-ph="Sans titre">${esc(b.title)}</h1>`;
  const meta = [node ? (nCh ? plural(nCh, 'sous-chapitre', 'sous-chapitres') : '') : plural(nCh, 'chapitre', 'chapitres'), plural(nPages, 'page', 'pages'), plural(nbLieuNotes(L).length, 'note', 'notes')].filter(Boolean).join(' · ');
  const atl = node ? `L’Atelier de « ${node.title || 'ce chapitre'} »` : 'L’Atelier du livre';
  const f = state.nbFiltre && state.nbFiltre.key === L.key ? state.nbFiltre : null;
  view.innerHTML = `<header class="pagehead nbgardehead"><div class="crumb">${node ? nbCrumb(b, pathOf(node.id)) : '<button data-go-lib>Bibliothèque</button>'}</div>
      ${title}<div class="meta">${meta}</div>${f ? `<button class="nbfiltre" data-nbrfx title="Enlever le filtre">${esc(f.label)} ✕</button>` : ''}
      <span class="nbheadbtns"><button class="nbhb" data-nbatelier aria-label="${esc(atl)}" title="${esc(atl)}">${nbAtelierSVG()}</button><button class="nbhb nbarr" data-nbarrange aria-pressed="${nbArrange}" aria-label="${nbArrange ? 'Terminer' : 'Arranger la page'}" title="${nbArrange ? 'Terminer' : 'Arranger la page'}">${nbArrangeSVG(nbArrange)}</button></span></header>
    ${nbArrange ? nbSuggestHTML(L) : ''}<div class="bk nbgarde${nbArrange ? ' arr' : ''}">${nbModsVisibles(mods).map(m => nbModHTML(m, L)).join('')}
      ${nbArrange ? `<button class="nbmod nbmadd" data-nbaddmod style="--span:2"><span>+ module</span></button>` : ''}</div>
    ${nbArrange ? nbDispoHTML(L) : ''}`;
  view.scrollTop = 0;
  $$('.nbgarde .mosaic', view).forEach(m => layoutMosaic(m));
  watchNotes(view); inkify(view); nbAfterGarde();
}
renderBook = function () {
  const b = bookById(state.book); if (!b) { state.view = 'library'; return renderLibrary(); }
  nbRenderGarde({ b, node: null, key: b.id });
};
function nbRenderChap() {
  const c = nodeById(state.chap);
  if (!c || c.deleted || c.kind === 'page') { state.view = 'book'; return renderBook(); }
  state.book = c.bookId;
  nbRenderGarde({ b: bookById(c.bookId), node: c, key: c.id });
}
/* le titre et le résumé d'un chapitre, modifiés en place sur son tableau de bord */
view.addEventListener('input', e => {
  const t = e.target; if (state.view !== 'chap' || !t.dataset) return;
  const id = t.dataset.nbchtitle || t.dataset.nbresume, nd = id && nodeById(id); if (!nd) return;
  if (t.dataset.nbchtitle) nd.title = t.textContent.trim(); else nd.resume = t.innerText.replace(/\n$/, '');
  touch(nd); clearTimeout(nbRenderChap.t); nbRenderChap.t = setTimeout(persist, 400);
});
view.addEventListener('keydown', e => { if (e.key === 'Enter' && state.view === 'chap' && e.target.matches && e.target.matches('[data-nbchtitle]')) { e.preventDefault(); e.target.blur(); } });
view.addEventListener('focusout', e => { if (state.view === 'chap' && e.target.matches && e.target.matches('[data-nbchtitle], [data-nbresume]')) { persist(); renderDrawer(); } });
/* dans le menu, « où l'on est » : l'ovale à la plume aussi sur le chapitre dont on regarde le tableau de bord */
const nbRD0 = renderDrawer;
renderDrawer = function () {
  nbRD0();
  if (state.view !== 'chap' || !window.NoteBookMenu) return;
  let line = null;
  for (let x = nodeById(state.chap); !line && x; x = nodeById(x.parentId)) line = $(`[data-nbchap="${x.id}"]`, drawer) || $(`[data-mline="${x.id}"]`, drawer);
  if (line && !$('.mici', line)) { line.style.position = 'relative'; line.insertAdjacentHTML('beforeend', `<span class="mici">${window.NoteBookMenu.ici(hash(state.chap))}</span>`); }
};
/* le nom du livre, en haut du menu, ouvre aussi la page de garde (c'est la page du livre de la maquette) */
function nbRerender() { const y = view.scrollTop; render(); view.scrollTop = y; }
document.addEventListener('click', e => {
  let b;
  if ((b = e.target.closest('[data-nbarrange]'))) { e.stopPropagation(); nbArrange = !nbArrange; nbRerender(); }
  else if ((b = e.target.closest('[data-nbspan]'))) { e.stopPropagation(); const [id, s] = b.dataset.nbspan.split(':'), m = nbGarde(nbLieu().key).find(x => x.id === id); m.span = +s; persist(); nbRerender(); }
  else if ((b = e.target.closest('[data-nbmdel]'))) {
    e.stopPropagation(); const mods = nbGarde(nbLieu().key), i = mods.findIndex(x => x.id === b.dataset.nbmdel);
    if (i >= 0) { const [gone] = mods.splice(i, 1); persist(); nbRerender(); toast(`« ${nbModTitle(gone)} » retiré.`, 'Annuler', () => { mods.splice(i, 0, gone); persist(); nbRerender(); }); }
  }
  else if ((b = e.target.closest('[data-nbaddmod]'))) { e.stopPropagation(); nbPopOpen(b, nbAddModHTML({})); nbPop.add = { step: {} }; }
  else if ((b = e.target.closest('[data-nbpickopen]'))) { e.stopPropagation(); nbPopOpen(b, nbPickHTML(b.dataset.nbpickopen, '')); nbPop.pick = b.dataset.nbpickopen; }
  else if ((b = e.target.closest('[data-nbadd]'))) { e.stopPropagation(); nbPopOpen(b, nbAddNodeHTML(b.dataset.nbadd, null)); nbPop.addNode = { parent: b.dataset.nbadd || null }; setTimeout(() => { if (nbPop) $('[data-nbnodename]', nbPop.el)?.focus(); }, 30); }
}, true);
document.addEventListener('keydown', e => { if (e.key === 'Escape' && nbArrange && (state.view === 'book' || state.view === 'chap') && !nbPop && !sheetKind) { nbArrange = false; nbRerender(); } });

/* + dans le sommaire : une page, un sous-chapitre (dans un chapitre) ou un chapitre (en bas) */
/* le livre en cours : celui de l'Atelier quand on y est */
const nbCurBook = () => (state.view === 'tags' ? state.tagBook || state.book : state.book);
function nbAddNodeHTML(parent, kind) {
  const c = parent && nodeById(parent), k = kind || (c ? 'page' : 'chapter');
  return `<span class="k">${c ? 'Dans « ' + esc(c.title || 'Chapitre sans nom') + ' »' : 'Dans le livre'}</span>
    <div class="famrow">${[['page', 'Une page'], ['chapter', c ? 'Un sous-chapitre' : 'Un chapitre'], ['serie', 'Des pages liées']].map(([x, l]) => `<button class="famb" data-nbnk="${x}" aria-current="${k === x}">${l}</button>`).join('')}</div>
    ${k === 'serie' ? nbSerieHTML(parent) : `<label class="field ink" data-ink="line"><input data-nbnodename data-kind="${k}" placeholder="${k === 'page' ? 'Nom de la page' : 'Nom du chapitre'}" autocomplete="off"></label>
    <p class="hint">Entrée pour créer.</p>`}`;
}
/* des pages liées d'un coup : une page par valeur de l'étiquette choisie, chacune avec sa règle (formes.js) */
function nbSerieHTML(parent) {
  const ts = nbSerieTypes(parent || null), sc = (nbPop && nbPop.addNode && nbPop.addNode.scope) || 'soeurs', c = parent && nodeById(parent);
  const ups = c ? [...pathOf(c.id), c].reverse() : [];
  return `<span class="k2">Elles prennent toutes les notes de</span><div class="famrow">${[['soeurs', 'Leurs pages sœurs'], ...ups.map(x => [x.id, 'Tout « ' + (x.title || 'Chapitre sans nom') + ' »']), ['livre', 'Tout le livre']].map(([k, l]) => `<button class="famb" data-nbseriescope="${k}" aria-current="${sc === k}">${esc(l)}</button>`).join('')}</div>
    <span class="k2">Une page par valeur de</span><div class="famrow">${ts.map(t => `<button class="famb" data-nbserie="${t.id}">${esc(t.name)}</button>`).join('') || '<span class="hint">Il faut une étiquette Choix, Case, Note, Échelle ou Date ici (Atelier › Étiquettes).</span>'}</div>
    <p class="hint">Chaque page reçoit les notes de sa valeur : elles changent de page d’elles-mêmes.</p>`;
}
document.addEventListener('click', e => {
  if (!nbPop || !nbPop.addNode || !nbPop.el.contains(e.target)) return;
  const sc = e.target.closest('[data-nbseriescope]');
  if (sc) { e.stopPropagation(); nbPop.addNode.scope = sc.dataset.nbseriescope; nbPopFill(nbAddNodeHTML(nbPop.addNode.parent, 'serie')); return; }
  const b = e.target.closest('[data-nbserie]'); if (!b) return;
  e.stopPropagation(); nbCreateSerie(nbPop.addNode.parent || null, b.dataset.nbserie, nbPop.addNode.scope || 'soeurs');
}, true);
document.addEventListener('click', e => {
  if (!nbPop || !nbPop.addNode || !nbPop.el.contains(e.target)) return;
  const b = e.target.closest('[data-nbnk]'); if (!b) return;
  nbPopFill(nbAddNodeHTML(nbPop.addNode.parent, b.dataset.nbnk)); $('[data-nbnodename]', nbPop.el)?.focus();
});
document.addEventListener('keydown', e => {
  if (e.key !== 'Enter' || !nbPop || !nbPop.addNode || !e.target.matches('[data-nbnodename]')) return;
  e.preventDefault();
  const name = e.target.value.trim(), kind = e.target.dataset.kind, n = newNode(kind, nbCurBook(), nbPop.addNode.parent);
  n.title = name; touch(n); persist(); nbPopClose(); nbRerender();
  toast(`${kind === 'page' ? 'Page' : 'Chapitre'} « ${name || 'sans nom'} » ajouté${kind === 'page' ? 'e' : ''}.`);
});

/* glisser un module (mode arranger) */
let nbMDrag = null;
document.addEventListener('pointerdown', e => {
  const g = e.target.closest('[data-nbmgrab]'); if (!g) return;
  e.preventDefault();
  const mod = g.closest('.nbmod'), r = mod.getBoundingClientRect();
  const ghost = mod.cloneNode(true); ghost.classList.add('nbghost');
  Object.assign(ghost.style, { position: 'fixed', left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: Math.min(r.height, 220) + 'px', overflow: 'hidden', pointerEvents: 'none', zIndex: 50 });
  document.body.appendChild(ghost); mod.classList.add('nbmoving');
  nbMDrag = { id: g.dataset.nbmgrab, mod, ghost, dx: e.clientX - r.left, dy: e.clientY - r.top, target: null, pid: e.pointerId };
  g.setPointerCapture(e.pointerId);
});
document.addEventListener('pointermove', e => {
  if (!nbMDrag || e.pointerId !== nbMDrag.pid) return;
  Object.assign(nbMDrag.ghost.style, { left: (e.clientX - nbMDrag.dx) + 'px', top: (e.clientY - nbMDrag.dy) + 'px' });
  $$('.nbmod', view).forEach(x => x.classList.remove('nb-left', 'nb-right'));
  const over = document.elementFromPoint(e.clientX, e.clientY), m = over && over.closest('.nbmod[data-nbmod]');
  nbMDrag.target = null;
  if (!m || m === nbMDrag.mod) return;
  const r = m.getBoundingClientRect(), side = e.clientX < r.left + r.width / 2 ? 'left' : 'right';
  m.classList.add('nb-' + side); nbMDrag.target = { id: m.dataset.nbmod, side };
});
function nbMDragEnd(e) {
  if (!nbMDrag || e.pointerId !== nbMDrag.pid) return;
  const d = nbMDrag; nbMDrag = null; d.ghost.remove(); d.mod.classList.remove('nbmoving');
  $$('.nbmod', view).forEach(x => x.classList.remove('nb-left', 'nb-right'));
  if (!d.target) return;
  const mods = nbGarde(nbLieu().key), from = mods.findIndex(x => x.id === d.id); if (from < 0) return;
  const [m] = mods.splice(from, 1), to = mods.findIndex(x => x.id === d.target.id);
  mods.splice(to + (d.target.side === 'right' ? 1 : 0), 0, m);
  persist(); nbRerender();
}
document.addEventListener('pointerup', nbMDragEnd);
document.addEventListener('pointercancel', nbMDragEnd);

/* + module : on choisit ce qu'il montre */
function nbAddModHTML(s) {
  const L = nbLieu(), mods = nbGarde(L.key), have = k => mods.some(m => m.kind === k);
  let h = `<span class="k">Un module</span><div class="famrow">${NB_MODS_ADD.filter(k => !(['sommaire', 'resume', 'recent', 'fav'].includes(k) && have(k))).map(k => `<button class="famb" data-nbak="${k}" aria-current="${s.kind === k}">${NB_MODS[k]}</button>`).join('')}</div>`;
  if (s.kind === 'repart') { const ts = nbLieuTypes(L).filter(t => NB_GROUPABLE.includes(t.kind)); h += `<span class="k2">L’étiquette</span><div class="famrow">${ts.map(t => `<button class="famb" data-nbarep="${t.id}">${esc(t.name)}</button>`).join('') || '<span class="hint">Il faut une étiquette Choix, Case, Note ou Échelle.</span>'}</div>`; }
  if (s.kind === 'type') h += `<span class="k2">Le type</span><div class="famrow">${GENRES.map(([k, l]) => `<button class="famb" data-nbatype="${k}">${esc(l)}</button>`).join('')}</div>`;
  if (s.kind === 'media') h += `<div class="famrow"><button class="famb" data-nbamedia="0">Les derniers</button><button class="famb" data-nbamedia="1">Tous</button></div>`;
  if (s.kind === 'tag') {
    const types = nbLieuTypes(L);
    h += `<span class="k2">L’étiquette</span><div class="famrow">${types.map(t => `<button class="famb" data-nbatag="${t.id}" aria-current="${s.tag === t.id}">${esc(t.name)}</button>`).join('') || '<span class="hint">Aucune étiquette ici.</span>'}</div>`;
    const t = typeById(s.tag);
    if (t && (t.values || []).length) h += `<span class="k2">La valeur</span><div class="famrow"><button class="famb" data-nbaval="">Toutes</button>${t.values.map(v => `<button class="famb" data-nbaval="${v.id}">${esc(v.label)}</button>`).join('')}</div>`;
  }
  return h;
}
function nbAddMod(m) {
  const span = { sommaire: 2, resume: 2, pages: 2, filtre: 2, bouge: 2, pioche: 2, auj: 4, saison: 6 }[m.kind] || 3, id = uid('md');
  if (m.kind === 'saison') nbGarde(nbLieu().key).unshift({ id, span, ...m }); else nbGarde(nbLieu().key).push({ id, span, ...m });
  persist(); nbPopClose(); nbRerender();
  /* les modules à phrase : on l'écrit tout de suite */
  if (['notes', 'filtre', 'pioche'].includes(m.kind)) setTimeout(() => { const a = $(`[data-nbmset="${id}"]`, view), mm = nbGarde(nbLieu().key).find(x => x.id === id); if (a && mm) { a.scrollIntoView({ block: 'nearest' }); nbModSetOpen(a, mm); } }, 60);
}
document.addEventListener('click', e => {
  if (!nbPop || !nbPop.add || !nbPop.el.contains(e.target)) return;
  const b = e.target.closest('button'); if (!b) return;
  const s = nbPop.add.step, d = b.dataset;
  if (d.nbak) {
    s.kind = d.nbak;
    if (['notes', 'filtre', 'pioche'].includes(s.kind)) return nbAddMod({ kind: s.kind, regard: {} });
    if (!['repart', 'type', 'media', 'tag'].includes(s.kind)) return nbAddMod({ kind: s.kind, ids: s.kind === 'pick' ? [] : undefined });
  }
  else if (d.nbarep) return nbAddMod({ kind: 'repart', tag: d.nbarep });
  else if (d.nbatype) return nbAddMod({ kind: 'type', type: d.nbatype });
  else if (d.nbamedia) return nbAddMod({ kind: 'media', all: d.nbamedia === '1' });
  else if (d.nbatag) { s.tag = d.nbatag; const t = typeById(s.tag); if (!t.values || !t.values.length) return nbAddMod({ kind: 'tag', tag: s.tag, val: null }); }
  else if (d.nbaval != null) return nbAddMod({ kind: 'tag', tag: s.tag, val: d.nbaval || null });
  else return;
  nbPopFill(nbAddModHTML(s));
});
/* « Des notes choisies » : chercher et cocher */
function nbPickHTML(modId, q) {
  const L = nbLieu(), m = nbGarde(L.key).find(x => x.id === modId); if (!m) return '';
  const nq = String(q).toLowerCase();
  const list = nbLieuNotes(L).filter(n => !nq || noteText(n).toLowerCase().includes(nq)).sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt)).slice(0, 30);
  return `<span class="k">Des notes choisies</span><label class="field ink" data-ink="line"><input data-nbpickq value="${esc(q)}" placeholder="Chercher" autocomplete="off"></label>
    <div class="nbpicks">${list.map(n => `<button class="popt" data-nbpick="${n.id}" aria-current="${(m.ids || []).includes(n.id)}"><span>${esc((noteText(n) || GNAME[kindOf(n)] || 'Note').slice(0, 60))}</span><small>${esc(nbWhere(n))}</small></button>`).join('') || '<p class="hint">Aucune note.</p>'}</div>`;
}
document.addEventListener('click', e => {
  if (!nbPop || !nbPop.pick || !nbPop.el.contains(e.target)) return;
  const b = e.target.closest('[data-nbpick]'); if (!b) return;
  const m = nbGarde(nbLieu().key).find(x => x.id === nbPop.pick), id = b.dataset.nbpick;
  m.ids = (m.ids || []).includes(id) ? m.ids.filter(x => x !== id) : [...(m.ids || []), id];
  persist(); const q = ($('[data-nbpickq]', nbPop.el) || {}).value || '';
  nbRerender(); const a = $(`[data-nbpickopen="${m.id}"]`, view); if (a) nbPop.anchor = a; nbPopFill(nbPickHTML(m.id, q));
});
document.addEventListener('input', e => {
  if (!nbPop || !nbPop.pick || !e.target.matches('[data-nbpickq]')) return;
  const v = e.target.value; nbPopFill(nbPickHTML(nbPop.pick, v));
  const i = $('[data-nbpickq]', nbPop.el); if (i) { i.focus(); i.setSelectionRange(v.length, v.length); }
});

/* ============ l'allure ============ */
document.head.insertAdjacentHTML('beforeend', `<style id="nb-organiser">
.pop.nbpop { z-index: 40; max-width: min(360px, calc(100% - 24px)); }
.nbpop .nbpopin { display: grid; gap: 8px; max-height: 60vh; overflow: auto; scrollbar-width: none; -webkit-mask-image: linear-gradient(#000 85%, transparent); mask-image: linear-gradient(#000 85%, transparent); padding-bottom: 10px; }
.nbpop .nbpopin::-webkit-scrollbar { display: none; }
.nbpop .famrow { max-width: none; }
.nbtrow { display: grid; gap: 4px; }
.nbcase { display: inline-block; width: 15px; height: 15px; vertical-align: -2px; }
.nbcase svg { width: 15px; height: 15px; overflow: visible; display: block; }
.nbcaseline { display: flex; align-items: flex-start; gap: 10px; }
.nbcaseline .nbcases { display: flex; gap: 6px; flex: none; padding-top: 3px; }
.nbcaseline .nbcasecontent { flex: 1; min-width: 0; display: grid; gap: 9px; }
.nbcasetitle { padding: 0; line-height: 0; }
.nbcasetitle .nbcase, .nbcasetitle .nbcase svg { width: 17px; height: 17px; }
.tg-tampon .nbcase, .tg-tampon .nbcase svg { width: 9px; height: 9px; vertical-align: 0; }
.tg-tampon .v .nbcase { margin-top: 1px; }
.popt.nbcasebtn, .famb.nbcasebtn { opacity: 1; padding: 6px 2px; }
.popt.nbcasebtn::after { display: none; }
.nbcasebtn .nbcase { width: 19px; height: 19px; }
.nbcasebtn .nbcase svg { width: 19px; height: 19px; }
.nbdates { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
.nbdates input { font: inherit; color: inherit; background: none; border: 0; border-bottom: 1px solid var(--ink-35, currentColor); padding: 3px 0; color-scheme: inherit; }
.nbpicks { display: grid; gap: 2px; }
.nbpicks .popt { display: grid; gap: 0; }
.nbsom { display: grid; margin-top: 6px; }
.nbrow { position: relative; display: flex; align-items: baseline; gap: 8px; padding: 3px 0 3px calc(26px + var(--d) * 18px); border-top: 1px solid transparent; border-bottom: 1px solid transparent; }
.nbrow .nbgrip { position: absolute; left: calc(var(--d) * 18px); top: 4px; cursor: grab; touch-action: none; user-select: none; font-family: var(--f-mono); font-size: 12px; letter-spacing: -.1em; opacity: 0; transition: opacity .15s; }
.nbrow .nbacts { display: flex; gap: 12px; align-items: baseline; opacity: 0; transition: opacity .15s; margin-left: 4px; }
.nbrow:hover .nbgrip, .nbrow:hover .nbacts, .nbrow:focus-within .nbacts { opacity: .6; }
#app.phone .nbrow .nbgrip, #app.phone .nbrow .nbacts { opacity: .3; }
.nbrow .nbacts .tlink { font-size: 12px; }
.nbrow.ch .t { font-family: var(--f-title); font-size: 18px; }
.nbrow.ch .num { font-family: var(--f-mono); font-size: 11px; opacity: .5; margin-right: 8px; }
.nbrow.pg .t { font-style: italic; font-size: 15px; opacity: .85; cursor: pointer; }
.nbrow.pg .t:hover { opacity: 1; text-decoration: underline; text-underline-offset: 3px; text-decoration-thickness: 1px; }
.nbrow .t[contenteditable="true"] { outline: none; text-decoration: underline dotted; text-underline-offset: 4px; cursor: text; opacity: 1; }
.nbrow .lead { flex: 1; min-width: 12px; border-bottom: 1px dotted var(--ink-35, rgba(127,127,127,.45)); transform: translateY(-4px); }
.nbrow .n { font-family: var(--f-mono); font-size: 11px; opacity: .55; min-width: 1ch; }
.nbrow { flex-wrap: wrap; }
.nbrow .nbrule { opacity: .55; font-size: 9px; order: 10; flex-basis: 100%; margin-top: -1px; }
.nbtocg { display: grid; gap: 1px; margin-bottom: 6px; }
.nbsom.ro .nbrow { padding-left: calc(var(--d) * 20px); }
.nbsom.ro .nbrow.ch { padding-top: 6px; }
.nbsom.ro .nbrow.ch .t { font-size: 19px; cursor: pointer; }
.nbsom.ro .nbrow .t[data-nbopen] { cursor: pointer; }
.nbsom.ro .nbrow.ch .t:hover { text-decoration: underline; text-underline-offset: 4px; text-decoration-thickness: 1px; }
.nbsom.ro .nbtocg { margin-bottom: 10px; }
.nbrow.nbmoving { opacity: .3; }
.nbrow.nb-before { border-top-color: currentColor; }
.nbrow.nb-after { border-bottom-color: currentColor; }
.nbrow.nb-in { outline: 1px dashed currentColor; outline-offset: -2px; }
.nbrow.nbend { padding-top: 6px; }
.nbplus { font-family: var(--f-mono); font-size: 14px; line-height: 1; padding: 0 2px; }
.nbend .nbplus { opacity: .25; }
.nbend .nbplus:hover { opacity: .8; }
.nbghost { background: var(--paper); opacity: .9; }
.nbrulemeta { margin-top: 2px; }
.nbgone { margin: 10px 0 24px; }
.nbgardehead { position: relative; max-width: none !important; }
/* les petits boutons d'en-tête (Atelier, arranger, règle de la page) : en haut à droite, en dessins seuls */
.nbgardehead, .nbpghead, .nbathead { position: relative; }
.pagehead.nbpghead { max-width: none; }
.nbgardehead h1, .nbpghead h1 { padding-right: 78px; }
.nbheadbtns { position: absolute; right: 0; top: 2px; display: flex; gap: 8px; }
.nbhb { width: 30px; height: 30px; display: grid; place-items: center; opacity: .4; transition: opacity .15s; }
.nbhb:hover, .nbhb[aria-pressed="true"] { opacity: .9; }
.nbhb.on { opacity: .62; }
.nbhb svg { width: 20px; height: 20px; overflow: visible; display: block; }
.nbathead .nbatlivre { position: absolute; right: 0; top: 2px; }
#app.phone .nbathead .nbatlivre { position: static; display: inline-block; margin-top: 4px; }
/* dans le menu : le nom d'un chapitre mène à son tableau de bord ; un + discret dans le coin de sa boîte */
#drawer .mboite .nbmplus { width: auto; opacity: .32; }
#drawer .mboite .nbmplus .num { font-size: calc(13px / var(--mk)); opacity: 1; }
#drawer .mboite .nbmplus:hover, #drawer .mboite .nbmplus:focus-visible { opacity: .9; }
#drawer button.mot[data-nbchap]:hover { text-decoration: underline dotted; text-underline-offset: 4px; text-decoration-thickness: 1px; }
/* les onglets de l'Atelier passent à la ligne quand la place manque (téléphones étroits) */
.attabs { flex-wrap: wrap; }
#app.phone .attabs { gap: 4px 18px; font-size: 17px; }
.nbgarde { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); grid-auto-flow: row dense; gap: 34px 40px; align-items: start; margin-top: 26px; max-width: none !important; }
.nbmod { grid-column: span var(--span, 3); min-width: 0; position: relative; }
#app.phone .nbgarde { grid-template-columns: 1fr; gap: 28px; }
#app.phone .nbmod { grid-column: 1 / -1; }
.nbmhead { display: flex; align-items: baseline; gap: 12px; padding-bottom: 7px; margin-bottom: 14px; border-bottom: 1px solid var(--ink-18, rgba(127,127,127,.25)); min-height: 22px; }
.nbmhead .nbpickb { margin-left: 6px; opacity: .5; }
.nbmhead .nbgrab { cursor: grab; touch-action: none; user-select: none; font-family: var(--f-mono); letter-spacing: -.1em; opacity: .6; order: -1; }
.nbmhead .nbspans { margin-left: auto; display: flex; gap: 10px; }
.nbmhead .nbspans .famb { font-size: 12px; font-family: var(--f-mono); }
.nbmhead [data-nbmdel] { opacity: .55; }
.nbgarde.arr .nbmod[data-nbmod] { outline: 1px dashed var(--ink-35, rgba(127,127,127,.4)); outline-offset: 10px; }
.nbmod.nbmoving { opacity: .3; }
.nbmod.nb-left { box-shadow: -3px 0 0 currentColor; }
.nbmod.nb-right { box-shadow: 3px 0 0 currentColor; }
.nbmadd { min-height: 90px; display: grid; place-items: center; font-family: var(--f-mono); font-size: 12px; letter-spacing: .1em; opacity: .55; outline: 1px dashed var(--ink-35, rgba(127,127,127,.4)); outline-offset: 10px; }
.nbmadd:hover { opacity: 1; }
.nbmbody .mosaic { margin-top: 0; }
.nbmbody .bkresume { min-height: 1.6em; }
</style>`);

/* ============ Atelier › Sommaire (0.7.0) : l'allure ============ */
document.head.insertAdjacentHTML('beforeend', `<style id="nb-sommaire">
.nbtocs.ed { display: flex; flex-direction: column; width: min(600px, 100%); margin: 0 auto; padding-left: 0; box-sizing: border-box; }
.nbtocs.ed .nbtocg { display: flex; flex-direction: column; gap: 0; margin: 0; }
.nbtocs.ed .nbrow { flex-wrap: nowrap; gap: 0; align-items: baseline; padding: 3px 0 3px calc(var(--d) * 18px); border-radius: 5px; }
.nbtocs.ed .nbrow.nbtoctop { margin-top: 12px; }
.nbtocs.ed .nbrow .num { position: absolute; left: -26px; font-family: var(--f-mono); font-size: 10.5px; opacity: .45; margin: 0; transition: opacity .15s; }
.nbtocs.ed .nbrow .t { font-family: var(--f-text); font-style: italic; font-size: 16px; opacity: 1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 1.5em; flex: 0 1 auto; cursor: text; }
.nbtocs.ed .nbrow.pg .t:hover { text-decoration: none; }
.nbtocs.ed .nbrow.ch .t { font-family: var(--f-title); font-style: normal; font-size: 18px; }
.nbtocs.ed .nbrow.ch.nbtoctop .t, .nbtocs.ed > .nbtocg:first-child > .nbrow.ch .t, .nbtocs.ed > .nbtocg > .nbrow.ch[style="--d:0"] .t { font-size: 21px; }
.nbtocs.ed .nbrow .t[contenteditable="true"] { overflow: visible; text-overflow: clip; text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: 4px; }
.nbtocs.ed .nbgrip { left: calc(var(--d) * 18px - 18px); top: 6px; opacity: 0; font-size: 11px; }
.nbtocs.ed .nbrow:hover .nbgrip { opacity: .45; }
.nbtocs.ed .nbrow[style="--d:0"]:hover .num { opacity: 0; }
#app.phone .nbtocs.ed .nbgrip { display: none; }
.nbtocs.ed .nbtocrule { margin-left: 7px; opacity: .5; align-self: center; width: 16px; height: 16px; }
.nbtocs.ed .nbtocrule svg { width: 14px; height: 14px; }
.nbtocadds { flex: none; font-family: var(--f-text); font-style: italic; font-size: 13.5px; margin-left: 2px; white-space: nowrap; }
.nbtocadds button { margin-left: 14px; opacity: .38; font: inherit; padding: 0; }
.nbtocadds button:hover, .nbtocend button:hover { opacity: .85; }
.nbtocs.ed .nbrow .lead { flex: 1; min-width: 12px; margin-left: 10px; border-bottom: 1px dotted color-mix(in srgb, var(--ink) 22%, transparent); transform: translateY(-4px); }
.nbtocs.ed .nbrow .n { font-family: var(--f-mono); font-size: 10.5px; opacity: .5; margin-left: 8px; min-width: 0; }
.nbtocset, .nbtocdel { flex: none; align-self: center; display: inline-flex; padding: 1px; }
.nbtocset { margin-left: 10px; opacity: .4; }
.nbtocset svg { width: 15px; height: 15px; overflow: visible; display: block; }
.nbtocdel { margin-left: 7px; opacity: .38; }
.nbtocdel svg { display: block; }
.nbtocset:hover, .nbtocdel:hover { opacity: .9; }
.nbtocs.ed .nbrow.nbtocon { background: color-mix(in srgb, var(--ink) 6%, transparent); box-shadow: -6px 0 0 0 color-mix(in srgb, var(--ink) 6%, transparent), 6px 0 0 0 color-mix(in srgb, var(--ink) 6%, transparent); }
.nbtocs.ed .nbrow.nbtocon .nbgrip { opacity: .45; }
.nbtocs.ed .nbrow.nbtocon .num { opacity: 0; }
.nbtocs.ed .nbrow.nbetat-terminee .t { opacity: .55; }
.nbtocs.ed .nbrow.nbetat-repos .t { opacity: .38; }
.nbtocnew { display: flex; padding: 4px 0 4px calc(var(--d) * 18px); }
.nbtocin { flex: 1; min-width: 0; font: italic 16px var(--f-text); color: inherit; background: none; border: 0; border-bottom: 1px solid color-mix(in srgb, var(--ink) 55%, transparent); padding: 0 2px 1px 0; outline: none; }
.nbtocin::placeholder { color: inherit; opacity: .35; }
.nbtocs.ed .nbrow.nbend.nbtocend { display: flex; gap: 18px; padding: 3px 0 5px; font-family: var(--f-text); font-style: italic; font-size: 14.5px; }
.nbtocend button { opacity: .38; font: inherit; padding: 0; }
.nbtocs.ed .nbghost, .nbghost.nbtoc { list-style: none; }
#app.phone .nbtocs.ed { padding: 0 13px 0 36px; }
#app.phone .nbtocs.ed .nbrow { -webkit-user-select: none; user-select: none; -webkit-touch-callout: none; }
#app.phone .nbtocs.ed .nbrow .num { left: -22px; }
#app.phone .nbtocs.ed .nbrow .t { font-size: 14.5px; }
#app.phone .nbtocs.ed .nbrow.ch .t { font-size: 16px; }
#app.phone .nbtocs.ed .nbrow.ch.nbtoctop .t, #app.phone .nbtocs.ed > .nbtocg > .nbrow.ch[style="--d:0"] .t { font-size: 19px; }
#app.phone .nbtocadds { font-size: 11.5px; }
#app.phone .nbtocadds button { margin-left: 8px; }
#app.phone .nbtocs.ed .nbrow .lead { margin-left: 6px; }
#app.phone .nbtocset { margin-left: 8px; }
#app.phone .nbtocs.ed .nbrow { padding-left: calc(var(--d) * 14px); }
#app.phone .nbtocnew { padding-left: calc(var(--d) * 14px); }
#app.phone .nbtocend { font-size: 13px; }
</style>`);
