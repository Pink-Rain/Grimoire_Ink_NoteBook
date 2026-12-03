/* Grimoire Ink Notebook — « Réglages de la page » (0.7.0, cahier D, planches P-D… et P-E…), chargé après atelier.js.
   - la fenêtre elle-même est dans pages.js (nbPageSetHTML, nbPageSetOpen) et son onglet Règle dans regard.js (nbRuleHTML) ;
     ici, les petites pièces qu'elles partagent : un champ (nbRgField), un ⓘ dans une ligne de menu (nbRgI), un menu déroulant
     dont chaque ligne a son ⓘ (nbRgSelI) ;
   - sur la page : plus d'entonnoir ; un ⓘ à côté du titre avec la phrase de la règle (renderPage enrobée) ;
   - l'ordre d'une page : toutes les notes qu'elle montre (les siennes, les miroirs, les « aussi », un reflet) mêlées et rangées
     ensemble selon son Ordre des notes. « À la main » : chaque page retient la place de chaque note qu'elle montre —
     n.order pour la page où la note est rangée, n.places = { idPage: place } pour les autres pages (ça voyage avec la note,
     donc avec la synchro). Glisser ne change que l'ordre de la page où l'on glisse, et renumérote toute la page dans l'ordre vu.
     Une note qui commence à se montrer sur une page y arrive comme une nouvelle note, à la fin ou au début (« Les nouvelles notes »). */
/* global db, state, persist, render, esc, $, $$, view, hash, nodeById, notesOf, touch, nbI, nbSel, nbInfoSVG, nbPop, nbPageNotes,
   nbRuleText, nbWaiting, nbSortNotes, nbSortPage, nbNewNote, nbRehome, applyDest, renderPage, DRAG, layoutMosaic, nbRerender,
   nbPopPlace, nbSubPlace, app */

/* ============ les petites pièces de la fenêtre ============ */
/* un champ : le petit titre (avec son ⓘ si une phrase l'explique), puis ce qu'on règle */
function nbRgField(label, body, info) {
  return `<div class="nbfield"><span class="k2">${esc(label)}${info ? nbI(info) : ''}</span>${body}</div>`;
}
/* un ⓘ qui peut vivre dans un bouton (une ligne de menu) : un <span>, même geste que nbI */
function nbRgI(text) {
  return text ? `<span class="nbi nbrgi" data-nbi="${esc(text)}" role="img" aria-label="${esc(text)}">${nbInfoSVG(hash(String(text)) % 50 + 3)}</span>` : '';
}
/* un menu déroulant dont les lignes ont chacune leur ⓘ (infos = { valeur: phrase }) */
function nbRgSelI(attr, opts, cur, infos, o) {
  let h = nbSel(attr, opts, cur, o);
  opts.forEach(([v, l]) => {
    if (!infos[v]) return;
    const end = `${attr}="${esc(v)}" aria-current="${String(v) === String(cur)}"><span>${esc(l)}</span></button>`;
    h = h.replace(end, end.replace('</span></button>', '</span>' + nbRgI(infos[v]) + '</button>'));
  });
  return h;
}
/* un sélecteur pour retrouver ce qu'on a touché après un redessin (son premier attribut data-…) */
function nbRgSelOf(a) {
  if (!a || !a.attributes) return null;
  for (const at of a.attributes) if (at.name.startsWith('data-') && at.name !== 'data-ink' && at.name !== 'data-nbi') return `[${at.name}="${CSS.escape(at.value)}"]`;
  return null;
}

/* la fenêtre se pose sous ce qu'on a touché, son bord droit sous le bord droit de la roue ou du bouton (P-B7) */
const nbRgPP = nbPopPlace;
nbPopPlace = function () {
  const r = nbRgPP.apply(this, arguments);
  if (!nbPop || !nbPop.el.classList.contains('nbpgwin') || !nbPop.anchor || !nbPop.anchor.isConnected) return r;
  const el = nbPop.el, A = app.getBoundingClientRect(), a = nbPop.anchor.getBoundingClientRect(), w = el.offsetWidth;
  el.style.left = Math.max(12, Math.min(a.right - A.left + 18 - w, A.width - w - 12)) + 'px';
  if (typeof nbSubPlace === 'function') nbSubPlace();
  return r;
};

/* ============ sur la page : plus d'entonnoir ; le ⓘ de la règle à côté du titre ============ */
const nbRgRP = renderPage;
renderPage = function () {
  const r = nbRgRP.apply(this, arguments);
  const pg = state.view === 'page' && nodeById(state.page), head = $('.pagehead', view);
  if (!pg || !head) return r;
  $$('.nbheadbtns > [data-nbrule]', head).forEach(b => b.remove());
  $$('.nbrulemeta', head).forEach(x => x.remove());
  const h1 = $('h1', head), txt = nbRuleText(pg);
  if (h1 && txt && !$('.nbh1i', h1)) h1.insertAdjacentHTML('beforeend', nbI(txt, 'nbh1i'));
  /* 0.7.1 : le pinceau, à côté des réglages de la page : l'Atelier du chapitre de la page (ou du livre, pour une page hors chapitre) */
  const gear = $('.nbheadbtns > [data-nbpgset]', head), par = pg.parentId && nodeById(pg.parentId);
  if (gear && !$('[data-nbatpage]', head)) {
    const atl = par && par.kind !== 'page' ? `Atelier de « ${par.title || 'Chapitre sans nom'} »` : 'Atelier du livre';
    gear.insertAdjacentHTML('beforebegin', `<button class="nbhb" data-nbatpage="${pg.id}" aria-label="${esc(atl)}" title="${esc(atl)}">${nbAtelierSVG()}</button>`);
  }
  return r;
};
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-nbatpage]'); if (!b) return;
  e.stopPropagation(); e.preventDefault();
  const pg = nodeById(b.dataset.nbatpage); if (!pg) return;
  const par = pg.parentId && nodeById(pg.parentId);
  state.book = pg.bookId; nbGoAtelier(par && !par.deleted && par.kind !== 'page' ? par : null);
}, true);

/* ============ l'ordre d'une page ============ */
const nbRgKey = (n, pg) => n.pageId === pg.id ? n.order : (n.places ? n.places[pg.id] : undefined);
function nbRgSetKey(n, pg, k) {
  if (n.pageId === pg.id) { n.order = k; if (n.places && n.places[pg.id] != null) { delete n.places[pg.id]; if (!Object.keys(n.places).length) delete n.places; } }
  else (n.places = n.places || {})[pg.id] = k;
}
let nbRgT = null;
const nbRgSave = () => { clearTimeout(nbRgT); nbRgT = setTimeout(() => persist(), 60); };
/* les places qu'une page ne montre plus s'oublient (une note qui revient y arrivera comme une nouvelle) */
function nbRgTidy(pg, shown) {
  const S = new Set(shown); let ch = false;
  db.notes.forEach(n => {
    const P = n.places; if (!P || P[pg.id] == null) return;
    if (n.deleted || n.pageId === pg.id || (!S.has(n) && !nbWaiting(n))) { delete P[pg.id]; if (!Object.keys(P).length) delete n.places; ch = true; }
  });
  if (ch) nbRgSave();
}
/* l'ordre de la page : « À la main », la place que la page retient ; sinon l'ordre choisi, pour toutes ses notes ensemble */
nbSortPage = function (pg, ns) {
  const v = pg.vue || {}, ordre = v.ordre || 'main';
  if (ordre !== 'main') return nbSortNotes(ns, ordre, v.ordreTag);
  const ok = k => k != null && Number.isFinite(+k);
  const sans = ns.filter(n => !ok(nbRgKey(n, pg)));
  if (sans.length) {   /* elles commencent à se montrer ici : à la fin ou au début, comme une nouvelle note */
    const ks = ns.map(n => nbRgKey(n, pg)).filter(ok).map(Number);
    let lo = ks.length ? Math.min(...ks) : 0, hi = ks.length ? Math.max(...ks) : 0;
    sans.sort((a, b) => (Date.parse(a.updatedAt) || 0) - (Date.parse(b.updatedAt) || 0))
      .forEach(n => nbRgSetKey(n, pg, v.nouv === 'debut' ? --lo : ++hi));
    nbRgSave();
  }
  return ns.slice().sort((a, b) => nbRgKey(a, pg) - nbRgKey(b, pg));
};
/* les autres notes que la page montre, et leurs places */
const nbRgOthers = (pg, n) => nbPageNotes(pg).filter(x => x !== n).map(x => nbRgKey(x, pg)).filter(k => k != null && Number.isFinite(+k)).map(Number);
/* une nouvelle note « au début » : avant toutes celles que la page montre (pas seulement les siennes) */
const nbRgNN = nbNewNote;
nbNewNote = function (n) {
  const r = nbRgNN.apply(this, arguments);
  const pg = n.pageId && nodeById(n.pageId);
  if (pg && pg.vue && pg.vue.nouv === 'debut' && (pg.vue.ordre || 'main') === 'main') { const ks = nbRgOthers(pg, n); n.order = (ks.length ? Math.min(...ks) : 0) - 1; }
  return r;
};
/* une note qui change de page (règle, glisser vers une page, Rangement) y arrive comme une nouvelle note ; si la page la montrait
   déjà (un miroir, un « aussi »), elle garde la place qu'elle y avait ; sa place dans la page d'où elle vient reste, si elle s'y montre encore */
function nbRgArrive(n, pg, fromId) {
  if (!n || !pg || pg.kind !== 'page' || n.pageId !== pg.id) return;
  if (fromId && fromId !== pg.id && n.order != null) (n.places = n.places || {})[fromId] = n.order;
  const P = n.places || {};
  if (P[pg.id] != null) { n.order = P[pg.id]; delete P[pg.id]; }
  else { const ks = nbRgOthers(pg, n); if (ks.length) n.order = (pg.vue || {}).nouv === 'debut' ? Math.min(...ks) - 1 : Math.max(...ks) + 1; }
  if (n.places && !Object.keys(n.places).length) delete n.places;
}
const nbRgRH = nbRehome;
nbRehome = function (opts) {
  if (opts && opts.dry) return nbRgRH.apply(this, arguments);
  const before = new Map(db.notes.map(n => [n, n.pageId]));
  const r = nbRgRH.apply(this, arguments);
  db.notes.forEach(n => { const b = before.get(n); if (b !== undefined && n.pageId && b !== n.pageId && !n.deleted) nbRgArrive(n, nodeById(n.pageId), b); });
  return r;
};
const nbRgAD = applyDest;
applyDest = function (n, d) {
  const was = n && n.pageId, known = !!n && db.notes.includes(n);
  const r = nbRgAD.apply(this, arguments);
  if (known && n.pageId && n.pageId !== was) nbRgArrive(n, nodeById(n.pageId), was);
  return r;
};
/* glisser une note sur une page : seule la page où l'on glisse change d'ordre, et toute la page est renumérotée dans l'ordre
   où on la voit (pas seulement le groupe touché) ; les notes qu'on ne voit pas (groupe replié, autre onglet, « + 20 autres »)
   gardent leur rang. (Remplace, pour une page, la fin du glisser de la maquette : dragEnd, qui posait n.order = i dans la colonne.) */
function nbRgRenumber(pg) {
  const L = nbPageNotes(pg), seen = [...new Set($$('.mosaic .note', view).map(x => db.notes.find(y => y.id === x.dataset.id)).filter(Boolean))];
  const V = new Set(seen), inL = L.filter(n => V.has(n));
  let S;
  if (inL.length === seen.length) { let k = 0; S = L.map(n => V.has(n) ? seen[k++] : n); }
  else S = [...seen, ...L.filter(n => !V.has(n))];
  S.forEach((n, i) => nbRgSetKey(n, pg, i));
}
window.addEventListener('pointerup', () => {
  if (!DRAG.el || !DRAG.on || state.view !== 'page') return;
  const pg = nodeById(state.page), box = DRAG.box; if (!pg || !box || !view.contains(box)) return;
  clearTimeout(DRAG.timer);
  DRAG.el.classList.remove('dragged'); box.classList.remove('dragging');
  DRAG.el = null; DRAG.sup = true;
  if (((pg.vue || {}).ordre || 'main') === 'main') { nbRgRenumber(pg); persist(); layoutMosaic(box); }
  else nbRerender();   /* une page rangée autrement : rien ne bouge */
}, true);

/* ============ l'allure ============ */
document.head.insertAdjacentHTML('beforeend', `<style id="nb-reglages">
.pop.nbpop.nbpgwin { width: 372px; max-width: calc(100% - 24px); padding: 12px 16px 16px; }
.nbpgwin .nbpopin { gap: 0; max-height: min(78vh, calc(100vh - 40px)); }
.nbpgwin .nbwin { gap: 0; }
.nbpgwin .nbwinh .k { font-size: 10px; letter-spacing: .1em; opacity: .55; margin: 0; }
.nbpgwin .nbtabs { margin-top: 8px; }
.nbpgwin .nbtabs .nbtab { overflow: visible; }
.nbpgwin .nbwinb { gap: 14px; padding: 16px 2px 2px; }
.nbpgwin .nbfield { gap: 6px; }
.nbpgwin .k2 { font-size: 9px; letter-spacing: .1em; opacity: .5; margin: 0; }
.nbpgwin .famrow { gap: 5px 12px; }
.nbpgwin .famb { font-size: 14px; padding: 2px 0; }
.nbpgwin .nbline { gap: 6px 8px; }
.nbpgwin .nbrmode { gap: 8px; }
.nbpgwin .nbtiroir { display: grid; gap: 6px; }
.nbpgwin .nbchips2 { gap: 5px 12px; }
.nbselo .nbrgi { margin-left: auto; opacity: .45; }
.nbselo .nbrgi:hover { opacity: .9; }
.nbh1i { width: 22px; height: 22px; margin-left: 8px; vertical-align: .35em; opacity: .55; }
.nbh1i svg { width: 17px; height: 17px; }
.nbpformes { display: flex; flex-wrap: wrap; gap: 10px; }
.nbpforme { display: inline-flex; flex-direction: column; align-items: center; gap: 5px; padding: 3px 3px 0; opacity: .45; }
.nbpforme svg { display: block; overflow: visible; flex: none; }
.nbpforme i { display: block; width: 22px; height: 1px; }
.nbpforme.on { opacity: 1; } .nbpforme.on i { background: currentColor; }
.nbpforme:hover { opacity: .8; } .nbpforme.on:hover { opacity: 1; }
.nbpmontrer { gap: 5px 12px; }
.nbpmontrer .nbou { opacity: .45; }
.nbpmontrer .nbnum { width: 34px; font-family: var(--f-mono); font-size: 12.5px; padding: 1px 2px 3px; border-bottom: 1px solid color-mix(in srgb, currentColor 22%, transparent); }
.nbpmontrer .nbnum::placeholder { color: inherit; opacity: .4; }
.nbpmontrer .nbnum::-webkit-inner-spin-button, .nbpmontrer .nbnum::-webkit-outer-spin-button { -webkit-appearance: none; margin: 0; }
.nbpmontrer .nbnum { -moz-appearance: textfield; appearance: textfield; }
.nbpplus .nbselb.nbplus2 { background: none; padding: 0 4px; gap: 0; font-size: 18px; line-height: 1; }
.nbpgic { width: 16px; height: 16px; flex: none; overflow: visible; }
.nbselb svg.nbpgic, .nbselo svg.nbpgic { width: 16px; height: 16px; }
.nbparr { gap: 10px; }
.nbparr > .k2 { opacity: .6; }
.nbparrin { display: grid; gap: 12px; padding-left: 12px; border-left: 1px solid color-mix(in srgb, currentColor 18%, transparent); }
.nbpgwin .nbchkrow { gap: 6px 16px; }
.nbpgwin .nbchk { font-size: 13.5px; }
.nbpchkm { display: inline-flex; align-items: center; gap: 7px; }
.nbpchkm .nbchk span:empty { display: none; }
.nbpsmall .nbselb { padding: 1px 6px; gap: 5px; font-size: 13.5px; }
.nbpchki { display: inline-flex; align-items: center; gap: 5px; }
.nbpchki .nbi { margin: 0; }
.famb.nbplire { opacity: 1; }
.nbpgwin .nbapercu { display: grid; gap: 4px; padding: 8px 10px; border-radius: 6px; background: color-mix(in srgb, currentColor 8%, transparent); }
.nbpgwin .nbapercu p { margin: 0; font-style: italic; }
.nbpgwin .nbfind .nbfindres { max-height: none; }
#app.phone .pop.nbpop.nbpgwin { width: calc(100% - 24px); }
/* le pop-up léger d'une condition (P-D3, P-D4, P-D8) : 270 px, le menu « Quoi » sur toute la largeur */
.nbsub { width: min(270px, calc(100vw - 16px)); padding: 10px 12px 12px; gap: 9px; }
.nbsub .nbcquoi .nbsel { display: flex; }
.nbsub .nbcquoi .nbselb { flex: 1; padding: 3px 8px; }
</style>`);
