/* Grimoire Ink Notebook — l'Atelier (0.7.0), cahier A–C : les ateliers du livre et des chapitres.
   L'écran est dessiné ici en entier (renderTags remplacé) :
   - l'en-tête : le livre (ou « Livre / Chapitre » et « Atelier du livre → »), l'accent du livre, les onglets avec leur ⓘ,
     la ligne des lieux (Tout le livre, les chapitres) avec son ⓘ ;
   - Étiquettes : la grille par familles (Choisir · Compter · Dater · Écrire et relier), petit titre en capitales fines et trait
     d'encre ; une tuile ouverte prend 2 colonnes sur 3 ; ses réglages s'enregistrent au fur et à mesure ;
     « Nouvelle étiquette » : enregistrée dès qu'elle a un nom (state.tagUI.newId), le ✕ ferme et elle reste ;
   - Types : la mosaïque (chaque tuile dans la colonne la plus courte), un ⓘ pour les types qui ne parlent pas d'eux-mêmes ;
   - Styles : « Nouveau style » enregistré dès qu'il a un nom (state.atUI.add.id), « Pour » en petit menu, Contour et Fond en vignettes ;
   - Sommaire : nbToc (organiser.js), en mode modification.
   Les gestes de la maquette qui n'ont pas changé (data-attab, data-ttscope, data-atvis, data-atfav, data-atfavset, data-st…,
   data-ttdel, data-ttdelok, data-ttunsync, data-ttcancel…) passent toujours par onTagsPage (maquette). */
/* global db, state, view, app, render, persist, toast, esc, $, $$, hash, uid, norm, touch, plural, isPhone, bookById, nodeById,
   pathOf, chaptersOf, children, typeById, newType, syncType, defaultOpts, fmtValue, KINDS, VISUELS, GENRES, GNAME, CATS, catIcon,
   glyph, miniHTML, CONTOURS, FONDS, scopeIds, typeShown, favStyle, styleById, stylesFor, cfgOf, renderTags:writable, nbCrumb,
   nbToc, nbI, nbChk, nbSel, nbThumbs, nbVisSVG, nbNumFormSVG, nbIconSVG, NB_ICONES, NB_FORMES_NUM, NB_GENRES, nbChipsHTML,
   nbValNum, nbPopOpen, nbPopFill, nbPopClose, nbPop, nbRerender */

/* ============ les phrases (ⓘ), à la lettre du cahier ============ */
const NB_AT_INFO = {
  etiquettes: 'Ce qu’on pose sur une note pour la décrire, la retrouver et la trier : un statut, un rôle, une date…',
  types: 'Les sortes de notes proposées par le + (texte, liste, image…), et le style dans lequel chacune naît. Proposé : il est dans le + ; masqué : il n’y est plus, les notes déjà écrites restent.',
  styles: 'Un style : un contour, un fond, des autocollants. On le donne à une note d’un geste. On le reprend d’un autre livre en copie, synchronisée ou non.',
  sommaire: 'Le plan du livre : ses chapitres et ses pages. Ici on les crée, les renomme, les range, et on règle chaque page.',
  accent: 'La couleur du livre : on peut en colorer un mot ou un trait de dessin.',
  lieux: 'Tout le livre, ou un seul chapitre : ce qu’on déclare ici vaut pour tout ce qu’il contient.',
  choix: 'Plusieurs valeurs : une note peut porter plusieurs choix. En niveaux : les choix vont du plus bas au plus haut (1, 2, 3…). Avec des nombres : chaque choix a un nombre à part, pour les moyennes et les sommes.',
  precis: 'Des nuances d’un choix : « en cours » › « premier jet ».',
  genres: 'Événement : un jour, une fois. Emploi du temps : ce qui revient (chaque lundi…). Période : du … au …',
  pauses: 'Pendant ces périodes, ce rendez-vous ne revient pas.',
  metpause: 'Pendant cette période, ces emplois du temps s’arrêtent.',
  forme: 'Comment le nombre se dessine : chiffre, barre, anneau…',
  visuel: 'Où et comment l’étiquette se montre sur la note.',
  fusion: 'Verser cette étiquette dans une autre : ses notes la suivent.',
  kdate: 'Une date : un jour, ce qui revient, ou une période.',
  klien: 'Relie la note à une page du livre.',
  kauto: 'L’app la remplit toute seule (créée le, modifiée le).',
  pour: 'Le type de note pour lequel ce style est fait.',
  lie: 'Il se voit des deux côtés.',
  simple: 'Il ne se voit qu’ici.',
};
const NB_AT_TINFO = {
  aesthetic: 'Un texte mis en scène, par exemple caviardé (des mots noircis).',
  fields: 'Une fiche : des lignes nom · valeur (personnage, lieu, contact…).',
  kanban: 'Des colonnes de cartes qu’on glisse de l’une à l’autre (à faire, en cours, fait).',
  diagram: 'On écrit « A -> B », une flèche par ligne ; le dessin se fait tout seul.',
  embed: 'Une vidéo ou un site dans la note, par son adresse.',
  timeline: 'Des moments dans l’ordre, chacun avec sa date.',
  countdown: 'Les jours qui restent avant une date.',
  timer: 'Un minuteur qui tourne dans la page, sans son.',
  counter: 'Un nombre qu’on monte ou descend d’un toucher (+ / −).',
  habits: 'Des habitudes à cocher jour après jour, avec un objectif par semaine.',
  chart: 'Des nombres en courbe, en barres ou en pixels.',
  calc: 'Des lignes de calcul : « jours = 30 », puis « pages par jour * jours ».',
  observe: 'Deux étiquettes : la note écrit ce qu’elle remarque jour après jour (« les jours avec Marche, l’Humeur est un peu plus haute »).',
};
/* les familles de la grille, et l'ordre des sortes dans chacune */
const NB_AT_FAM = [['Choisir', ['choix', 'multi', 'case']], ['Compter', ['nombre']], ['Dater', ['date', 'auto']], ['Écrire et relier', ['texte', 'lien']]];
/* les sortes de « Nouvelle étiquette » (avec un ⓘ pour celles qui ne parlent pas d'elles-mêmes) */
const NB_AT_KINDS = [['choix', 'Choix'], ['texte', 'Texte'], ['nombre', 'Nombre'], ['case', 'Case à cocher'], ['date', 'Moment', 'kdate'], ['lien', 'Lien', 'klien'], ['auto', 'Automatique', 'kauto']];

/* ============ les petits dessins ============ */
const nbAtXSVG = (w = 13) => `<svg class="nbatx" viewBox="0 0 14 14" width="${w}" height="${w}" aria-hidden="true"><path d="M3.2 3.4 C6 6.1 8 8.1 10.8 10.7 M10.7 3.3 C8 6 6.1 8 3.3 10.8" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linecap="round"/></svg>`;
const nbAtGripSVG = () => `<svg class="nbatgr" viewBox="0 0 8 14" width="7" height="12" aria-hidden="true">${[3, 7, 11].map(y => `<circle cx="2" cy="${y}" r=".9" fill="currentColor"/><circle cx="6" cy="${y}" r=".9" fill="currentColor"/>`).join('')}</svg>`;
function nbAtLineSVG(seed) {
  const I = window.Ink;
  return `<svg class="nbatfl" viewBox="0 0 200 4" preserveAspectRatio="none" aria-hidden="true">${I.S(I.handLine(1, 2, 199, 2.2, seed, { amp: .25, bow: .4, over: .2 }), 1, .5, 'vector-effect="non-scaling-stroke"')}</svg>`;
}

/* ============ ce qu'on règle : une étiquette, ou la nouvelle (pas encore nommée) ============ */
/* P : l'id de l'étiquette, ou 'atnew' (la tuile « Nouvelle étiquette » ; dès qu'elle a un nom, c'est state.tagUI.newId) */
function nbAtT(P) {
  if (P === 'atnew') {
    const u = state.tagUI = state.tagUI || {};
    const t = u.newId && db.tagTypes.find(x => x.id === u.newId && !x.deleted);
    if (t) return { t, P, kind: t.kind, opts: t.opts = t.opts || {}, values: t.values = t.values || [] };
    u.kind = u.kind || 'choix'; u.opts = u.opts || defaultOpts(u.kind); u.values = u.values || [];
    return { t: null, P, kind: u.kind, opts: u.opts, values: u.values, ui: u };
  }
  const t = typeById(P);
  return t ? { t, P, kind: t.kind, opts: t.opts = t.opts || {}, values: t.values = t.values || [] } : null;
}
let nbAtPT = null;
function nbAtSave(T, later) {
  if (!T || !T.t) return;
  touch(T.t); syncType(T.t);
  clearTimeout(nbAtPT);
  if (later) nbAtPT = setTimeout(persist, 300); else persist();
}
const nbAtUsed = t => db.notes.filter(n => !n.deleted && (n.tagv || []).some(tg => tg.t === t.id)).length;
const nbAtScopeName = id => id ? ((nodeById(id) || {}).title || 'Chapitre sans nom') : 'tout le livre';
/* le petit mot après la sorte, sur la tuile fermée (« Choix · niveaux », « Nombre · ans », « Moment · événement ») */
function nbAtOptTxt(t) {
  const o = t.opts || {};
  if (t.kind === 'choix' || t.kind === 'multi') return t.kind === 'multi' ? 'plusieurs' : o.niveaux ? 'niveaux' : o.nombres ? 'nombres' : '';
  if (t.kind === 'nombre') return o.unit ? o.unit : (o.min != null && o.min !== '' && o.max != null && o.max !== '') ? `${o.min} à ${o.max}` : '';
  if (t.kind === 'date') return ((NB_GENRES.find(x => x[0] === (o.genre || 'evenement')) || [])[1] || '').toLowerCase();
  if (t.kind === 'lien') return o.link === 'simple' ? 'simple' : 'lié';
  return '';
}
const nbAtNum = x => x == null || x === '' || Number.isNaN(+x) ? '' : String(+x).replace('.', ',');
/* les valeurs, sur la tuile fermée : « principal · secondaire » ; en niveaux : « 1 calme … 5 tempête » */
function nbAtValsTxt(t) {
  const vs = t.values || []; if (!vs.length || !(t.kind === 'choix' || t.kind === 'multi')) return '';
  if ((t.opts || {}).niveaux && vs.length > 2) { const a = vs[0], z = vs[vs.length - 1]; return `${nbAtNum(nbValNum(t, a.id))} ${a.label} … ${nbAtNum(nbValNum(t, z.id))} ${z.label}`; }
  return vs.map(v => v.label).join(' · ');
}

/* ============ la tuile fermée ============ */
function nbAtTileHTML(t) {
  const opt = nbAtOptTxt(t), vals = nbAtValsTxt(t);
  return `<button type="button" class="ttile nbattag" data-nbatopen="${t.id}"><span class="tn">${esc(t.name)}</span><span class="nbatkr"><span class="tk">${esc(KINDS[t.kind] || '')}${opt ? ' · ' + esc(opt) : ''}</span><span class="tc">${plural(nbAtUsed(t), 'note', 'notes')}</span></span>${vals ? `<span class="tv">${esc(vals)}</span>` : ''}</button>`;
}

/* ============ la tuile ouverte ============ */
let nbAtSel = null;       /* le choix touché : { P, id } (sa ligne « plus précis… ») */
let nbAtVisOpen = null;   /* le Visuel déplié : P */
const nbAtField = (label, info, body, cls = '') => `<div class="nbatf ${cls}"><span class="nbatfl0"><span class="k2">${esc(label)}</span>${info ? nbI(info) : ''}</span>${body}</div>`;
/* des mots à choisir, l'actuel souligné (genres, Rempli tout seul, Le lien, les sortes) */
const nbAtWords = (P, key, rows, cur) => `<span class="nbatw">${rows.map(([v, l, inf]) => `<span class="nbatwi"><button type="button" class="nbatwb" data-nbatset="${P}:${key}:${esc(v)}" aria-current="${String(cur) === String(v)}">${esc(l)}</button>${inf ? nbI(inf) : ''}</span>`).join('')}</span>`;
function nbAtVisuelHTML(T) {
  const P = T.P, vis = T.opts.visuel || 'bas', name = (VISUELS.find(v => v[0] === vis) || VISUELS[1])[1];
  if (nbAtVisOpen === P) return `<div class="nbatf nbatvisf"><span class="nbatfl0"><span class="k2">Visuel</span>${nbI(NB_AT_INFO.visuel)}</span></div>
    <div class="nbatvisrow">${VISUELS.map(([v, l]) => `<button type="button" class="nbatvo" data-nbatset="${P}:visuel:${v}" aria-current="${vis === v}">${nbVisSVG(v)}<span>${esc(l)}</span></button>`).join('')}</div>`;
  return nbAtField('Visuel', NB_AT_INFO.visuel, `<button type="button" class="nbatvisb" data-nbatvis="${P}" aria-expanded="false">${nbVisSVG(vis)}<span>${esc(name)}</span><svg class="nbchev" viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 4.3 C4 5.8 5 7 6 8 C7.1 6.9 8.2 5.6 9.6 4.2" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linecap="round"/></svg></button>`);
}
/* Choix : les trois cases, les choix (petites étiquettes ⋮⋮ … ✕, leur nombre, leurs nuances), la ligne d'ajout */
function nbAtChoixHTML(T) {
  const P = T.P, o = T.opts, multi = T.kind === 'multi', withNum = !!(o.nombres || o.niveaux);
  const tt = { kind: T.kind, opts: o, values: T.values };
  let h = `<div class="nbchkrow nbatchk">${nbChk(`data-nbattog="${P}:plusieurs"`, multi, 'plusieurs valeurs')}${nbChk(`data-nbattog="${P}:niveaux"`, !!o.niveaux, 'en niveaux')}${nbChk(`data-nbattog="${P}:nombres"`, !!o.nombres, 'avec des nombres', { info: NB_AT_INFO.choix })}</div>`;
  h += `<div class="nbatvals" data-nbatvals="${P}">`;
  T.values.forEach((v, i) => {
    const sel = nbAtSel && nbAtSel.P === P && nbAtSel.id === v.id, pr = v.precis || [];
    const num = withNum ? nbAtNum(nbValNum(tt, v.id)) : '';
    h += `<div class="nbatval" data-nbatv="${P}:${v.id}"><span class="nbatpair${withNum ? ' num' : ''}"><span class="nbatchip${sel ? ' on' : ''}"><span class="nbatgrip" data-nbatgrip="${P}:${v.id}" title="glisser" aria-label="Glisser">${nbAtGripSVG()}</span><span class="nbatlab" data-nbatlab="${P}:${v.id}" spellcheck="false">${esc(v.label)}</span><button type="button" class="x" data-nbatdel="${P}:${v.id}" aria-label="Retirer ${esc(v.label)}">✕</button></span>${withNum ? `<input class="nbatnum" data-nbatnum="${P}:${v.id}" value="${esc(num)}" inputmode="decimal" autocomplete="off" aria-label="Le nombre de « ${esc(v.label)} »" title="nombre du choix">` : ''}</span></div>`;
    if (pr.length || sel) h += `<div class="nbatprecis">${pr.map((d, j) => `<span class="nbatpc"><span>${esc(d)}</span><button type="button" class="x" data-nbatpdel="${P}:${v.id}:${j}" aria-label="Retirer ${esc(d)}">✕</button></span>`).join('')}${sel || pr.length ? `<input class="nbatpnew" data-nbatpnew="${P}:${v.id}" placeholder="plus précis…" autocomplete="off" enterkeyhint="done" aria-label="Plus précis">${nbI(NB_AT_INFO.precis)}` : ''}</div>`;
  });
  h += `<div class="nbatadd"><input class="nbatnew" data-nbatnew="${P}" placeholder="Une valeur, puis Entrée" autocomplete="off" enterkeyhint="done" aria-label="Nouvelle valeur">${withNum ? `<input class="nbatnewnum" data-nbatnewnum="${P}" placeholder="nº" inputmode="decimal" autocomplete="off" aria-label="Son nombre">` : ''}</div></div>`;
  return h;
}
/* les étiquettes Moment d'un genre, dans le livre */
const nbAtMoments = (genre, notId) => db.tagTypes.filter(x => !x.deleted && x.kind === 'date' && x.bookId === state.tagBook && x.id !== notId && ((x.opts || {}).genre || 'evenement') === genre);
function nbAtMomentHTML(T) {
  const P = T.P, o = T.opts, g = o.genre || 'evenement';
  let h = `<div class="nbatgenres">${nbAtWords(P, 'genre', NB_GENRES, g)}${nbI(NB_AT_INFO.genres)}</div>`;
  h += `<div class="nbchkrow nbatchk">${nbChk(`data-nbattog="${P}:heure"`, !!o.heure, 'avec l’heure')}${g !== 'periode' ? nbChk(`data-nbattog="${P}:plage"`, !!o.plage, g === 'emploi' ? 'de … à …' : 'du … au …') : ''}</div>`;
  if (g === 'emploi') {
    const ps = (o.pauses || []).map(id => typeById(id)).filter(Boolean);
    h += nbAtField('en pause pendant', NB_AT_INFO.pauses, nbChipsHTML(ps.map(x => [x.id, x.name]), `data-nbatpdrop="${P}" data-nbatpid`, `data-nbatpadd="${P}"`, { addLabel: 'Ajouter une période' }), 'nbatpauses');
  } else if (g === 'periode' && T.t) {
    const es = nbAtMoments('emploi', T.t.id).filter(x => ((x.opts || {}).pauses || []).includes(T.t.id));
    h += nbAtField('met en pause', NB_AT_INFO.metpause, nbChipsHTML(es.map(x => [x.id, x.name]), `data-nbatpdrop="${P}" data-nbatpid`, `data-nbatpadd="${P}"`, { addLabel: 'Ajouter un emploi du temps' }), 'nbatpauses');
  }
  return h;
}
function nbAtNombreHTML(T) {
  const P = T.P, o = T.opts, f = o.forme || 'chiffre';
  const inp = (key, w, mono, ph = '') => `<span class="nbatmm"><span class="k2">${key === 'unit' ? 'unité' : key}</span><input class="nbatin${mono ? ' mono' : ''}" style="width:${w}px" data-nbatopt="${P}:${key}" value="${esc(o[key] ?? '')}" placeholder="${ph}" ${key === 'unit' ? '' : 'inputmode="decimal"'} autocomplete="off" aria-label="${key === 'unit' ? 'Unité' : key === 'min' ? 'Minimum' : 'Maximum'}"></span>`;
  let h = `<div class="nbatline nbatnums">${inp('unit', 54, false, '—')}${inp('min', 34, true)}${inp('max', 38, true)}</div>`;
  h += nbAtField('Forme', NB_AT_INFO.forme, nbSel('data-nbatset', NB_FORMES_NUM.map(([k, l]) => [`${P}:forme:${k}`, l, `<span class="nbatfi">${nbNumFormSVG(k, .62, '34', o.icone || 'goutte')}</span>`]), `${P}:forme:${f}`, { cls: 'nbatforme' }));
  if (f === 'icones') {
    const ic = NB_ICONES[o.icone] ? o.icone : 'goutte', N = Math.max(1, Math.min(10, Math.round(+o.max || 5)));
    h += `<div class="nbaticos">${Object.keys(NB_ICONES).map(k => `<button type="button" class="nbatico" data-nbatset="${P}:icone:${k}" aria-current="${ic === k}" title="${esc(NB_ICONES[k][0])}" aria-label="${esc(NB_ICONES[k][0])}">${nbIconSVG(k, false, 20)}<i></i></button>`).join('')}</div>
      <div class="nbatline nbatsur"><span class="k2">sur la note</span><span class="nbatsurv">${Array.from({ length: N }, (_, k) => nbIconSVG(ic, k < Math.round(N * .6), 15)).join('')}</span></div>`;
  }
  return h;
}
function nbAtKindHTML(T) {
  const P = T.P, o = T.opts;
  switch (T.kind) {
    case 'choix': case 'multi': return nbAtChoixHTML(T);
    case 'date': return nbAtMomentHTML(T);
    case 'nombre': return nbAtNombreHTML(T);
    case 'auto': return `<div class="nbatline"><span class="k2">Rempli tout seul</span>${nbAtWords(P, 'auto', [['cree', 'Créée le'], ['modifie', 'Modifiée le']], o.auto || 'cree')}</div>`;
    case 'lien': return `<div class="nbatlien"><span class="k2">Le lien</span>${nbAtWords(P, 'link', [['lie', 'Lié', NB_AT_INFO.lie], ['simple', 'Simple', NB_AT_INFO.simple]], o.link || 'lie')}</div>`;
  }
  return '';
}
/* une étiquette ouverte */
function nbAtOpenHTML(t) {
  const ui = state.tagUI || {}, T = nbAtT(t.id);
  const sync = t.syncId ? db.tagTypes.filter(x => x !== t && !x.deleted && x.syncId === t.syncId) : [];
  let extra = '';
  if (ui.merge) {
    const isCh = k => k === 'choix' || k === 'multi';
    const others = db.tagTypes.filter(x => x !== t && !x.deleted && x.bookId === t.bookId && (x.kind === t.kind || (isCh(x.kind) && isCh(t.kind))));
    extra = `<div class="nbatextra"><span class="k2">Fusionner dans</span><span class="nbatw">${others.map(x => `<button type="button" class="nbatwb" data-nbatmerge="${t.id}:${x.id}">${esc(x.name)}${x.nodeId ? ` <small>${esc(nbAtScopeName(x.nodeId))}</small>` : ''}</button>`).join('') || '<span class="hint">aucune étiquette de la même sorte dans ce livre</span>'}</span><button type="button" class="nbatact" data-ttcancel>annuler</button></div>`;
  }
  if (ui.del) extra = `<div class="nbatextra"><span class="hint">Supprimer ? Les notes gardent la valeur en texte.</span><button type="button" class="nbatact" data-ttdelok="${t.id}">supprimer</button><button type="button" class="nbatact" data-ttcancel>annuler</button></div>`;
  const name = ui.rename ? `<input id="ttRename" class="nbatrename" data-nbatrename="${t.id}" value="${esc(t.name)}" autocomplete="off" aria-label="Nom de l’étiquette">` : `<span class="tn" data-nbatnamego="${t.id}">${esc(t.name)}</span>`;
  return `<div class="ttile nbatopen" data-nbat="${t.id}">
    <div class="nbath">${name}<span class="tk">${esc(KINDS[t.kind] || '')}</span><span class="nbatsp"></span><span class="tc">${plural(nbAtUsed(t), 'note', 'notes')}</span><button type="button" class="nbatclose" data-nbatopen="${t.id}" aria-label="Refermer" title="refermer">${nbAtXSVG()}</button></div>
    ${sync.length ? `<div class="nbatsync">Synchronisée avec ${sync.map(x => esc((bookById(x.bookId) || {}).title + (x.nodeId ? ' · ' + nbAtScopeName(x.nodeId) : ''))).join(', ')} <button type="button" class="nbatact" data-ttunsync="${t.id}">désynchroniser</button></div>` : ''}
    ${nbAtKindHTML(T)}
    ${nbAtVisuelHTML(T)}
    <div class="nbatacts"><button type="button" class="nbatact" data-ttrename="${t.id}">renommer</button><button type="button" class="nbatact" data-ttmerge="${t.id}">fusionner</button>${nbI(NB_AT_INFO.fusion)}<button type="button" class="nbatact" data-ttdel="${t.id}">supprimer</button></div>
    ${extra}
  </div>`;
}
/* la nouvelle étiquette : même habit ; enregistrée dès qu'elle a un nom */
function nbAtNewHTML() {
  const T = nbAtT('atnew'), u = state.tagUI, name = T.t ? T.t.name : (u.name || ''), k = T.kind === 'multi' ? 'choix' : T.kind;
  return `<div class="ttile nbatopen nbatnewt" data-nbat="atnew">
    <div class="nbath"><span class="tn">Nouvelle étiquette</span><span class="tk">${esc(nbAtScopeName(state.tagScope || null))}</span><span class="nbatsp"></span><button type="button" class="nbatclose" data-nbatnewclose aria-label="Fermer" title="refermer">${nbAtXSVG()}</button></div>
    <input class="nbatname" id="ttNewName" data-nbatname value="${esc(name)}" placeholder="Nom" autocomplete="off" aria-label="Nom de l’étiquette">
    <div class="nbatkinds">${NB_AT_KINDS.map(([v, l, inf]) => `<span class="nbatwi"><button type="button" class="nbatwb" data-nbatkind="${v}" aria-current="${k === v}">${esc(l)}</button>${inf ? nbI(NB_AT_INFO[inf]) : ''}</span>`).join('')}</div>
    ${nbAtKindHTML(T)}
    ${nbAtVisuelHTML(T)}
  </div>`;
}
/* redessiner une tuile (sans redessiner l'écran) ; focus : un sélecteur à remettre au clavier */
function nbAtRedraw(P, focus) {
  const box = view.querySelector(`[data-nbat="${P}"]`);
  if (!box) { nbRerender(); } else {
    const t = P === 'atnew' ? null : typeById(P);
    box.outerHTML = P === 'atnew' ? nbAtNewHTML() : t ? nbAtOpenHTML(t) : '';
  }
  if (focus) { const el = view.querySelector(focus); if (el) { el.focus({ preventScroll: true }); if (el.select && el.value) try { el.setSelectionRange(el.value.length, el.value.length); } catch (e) { /* rien */ } } }
}

/* ============ l'onglet Étiquettes ============ */
function nbAtTagsHTML(b, cur) {
  const ui = state.tagUI || {}, newId = ui.add && ui.newId;
  const here = db.tagTypes.filter(t => !t.deleted && t.bookId === b.id && (t.nodeId || null) === cur && t.id !== newId);
  const fams = NB_AT_FAM.map(([name, ks]) => [name, here.filter(t => ks.includes(t.kind)).sort((a, z) => ks.indexOf(a.kind) - ks.indexOf(z.kind))]);
  const rest = here.filter(t => !NB_AT_FAM.some(([, ks]) => ks.includes(t.kind)));
  if (rest.length) fams[0][1].push(...rest);
  const shown = fams.filter(([, ts]) => ts.length);
  const tile = t => ui.open === t.id ? nbAtOpenHTML(t) : nbAtTileHTML(t);
  const nouvelle = ui.add ? nbAtNewHTML() : `<button type="button" class="ttile nouvelle nbatplus" data-nbatnew0>+ Nouvelle étiquette</button>`;
  let h = shown.map(([name, ts], i) => `<div class="nbatfam"><span class="k2">${esc(name)}</span><span class="nbatn">${ts.length}</span>${nbAtLineSVG(hash(name) % 50 + 3)}</div>
    <div class="tgrid nbatgrid">${ts.map(tile).join('')}${shown.length === 1 && i === 0 ? nouvelle : ''}</div>`).join('');
  if (shown.length !== 1) h += `<div class="nbatgap"></div><div class="tgrid nbatgrid">${nouvelle}</div>`;
  const above = cur ? db.tagTypes.filter(t => !t.deleted && t.bookId === b.id && (t.nodeId == null || pathOf(cur).some(c => c.id === t.nodeId))) : [];
  const fam = t => { const i = NB_AT_FAM.findIndex(f => f[1].includes(t.kind)); return i < 0 ? 99 : i * 10 + NB_AT_FAM[i][1].indexOf(t.kind); };
  if (above.length) h += `<div class="nbatinh"><span class="k2">Valables ici aussi</span><span>${above.slice().sort((x, y) => fam(x) - fam(y)).map(t => esc(t.name)).join(', ')}</span></div>`;
  return `<div class="nbatbody">${h}</div>`;
}

/* ============ l'onglet Types : une mosaïque ============ */
function nbAtTypesHTML(b, cur) {
  const ids = scopeIds({ kind: 'scope', bookId: b.id, nodeId: cur }), ui = state.atUI || {}, cfg = db.scopeCfg[cur || b.id] || {};
  const tile = k => {
    const shown = typeShown(k, ids), hereH = cfg.hide && k in cfg.hide, fav = favStyle(k, ids), hereF = cfg.fav && cfg.fav[k];
    const ps = db.presets.filter(x => !x.deleted && x.kind === k && x.bookId === b.id);
    const pick = ui.fav === k ? `<div class="nbatflist">${[[null, 'aucun', ''], ...stylesFor(b.id, ids).sort((x, y) => (y.kind === k) - (x.kind === k)).map(x => [x, x.name, x.kind === k ? '' : (x.kind ? GNAME[x.kind] : 'tous')])].map(([x, l, sub]) => {
      const on = x ? !!fav && fav.id === x.id : !fav;
      return `<button type="button" class="nbatfo${on ? ' on' : ''}" data-atfavset="${k}:${x ? x.id : ''}" aria-current="${on}"><span>${esc(l)}</span>${sub ? `<small>${esc(sub)}</small>` : ''}${on ? '<i class="nbdot"></i>' : ''}</button>`;
    }).join('')}</div>` : '';
    return `<div class="ttile nbattype${shown ? '' : ' masque'}"><div class="thead">${glyph(k)}<span class="tn">${esc(GNAME[k] || k)}</span>${NB_AT_TINFO[k] ? nbI(NB_AT_TINFO[k]) : ''}</div>
      <div class="nbattl"><span class="k2">ici</span><button type="button" class="nbatv" data-atvis="${k}">${shown ? 'proposé' : 'masqué'}</button>${cur && !hereH ? '<span class="k2">hérité</span>' : ''}</div>
      <div class="nbattl"><span class="k2">style préféré</span><button type="button" class="nbatv nocap" data-atfav="${k}">${fav ? esc(fav.name) : 'aucun'}</button>${cur && fav && !hereF ? '<span class="k2">hérité</span>' : ''}</div>
      ${pick}${ps.length ? `<div class="nbattl"><span class="k2">presets</span><span class="nbatv nocap">${ps.map(x => esc(x.name)).join(', ')}</span></div>` : ''}</div>`;
  };
  return `<div class="nbatbody">${CATS.map(([id, name, ks]) => `<section class="atcat nbatcat"><h2>${catIcon(id)}${esc(name)}</h2><div class="nbatmos">${ks.map(tile).join('')}</div></section>`).join('')}</div>`;
}
/* la mosaïque : chaque tuile dans la colonne la plus courte (3 colonnes au PC, 2 au téléphone) */
function nbAtMasonry(root) {
  $$('.nbatmos', root).forEach(box => {
    const tiles = [...box.children].filter(x => x.classList.contains('ttile')), n = isPhone() ? 2 : 3;
    box.innerHTML = '';
    const cols = Array.from({ length: n }, () => { const c = document.createElement('div'); c.className = 'nbatcol'; box.appendChild(c); return c; });
    tiles.forEach(t => { const c = cols.reduce((a, z) => z.offsetHeight < a.offsetHeight - 1 ? z : a, cols[0]); c.appendChild(t); });
  });
}

/* ============ l'onglet Styles ============ */
function nbAtPourIcon(k) { return k ? glyph(k) : `<span class="gl nbatgl0" aria-hidden="true"></span>`; }
function nbAtNewStyleHTML(cur) {
  const a = state.atUI.add, st = a.id && styleById(a.id), look = st ? st.look : { contour: a.contour, fond: a.fond }, kind = st ? st.kind : a.kind;
  return `<div class="ttile nbatopen nbatnews" data-nbatst>
    <div class="nbath"><span class="k2">Nouveau style · ${esc(nbAtScopeName(cur))}</span><span class="nbatsp"></span><button type="button" class="nbatclose" data-nbatstclose aria-label="Fermer" title="refermer">${nbAtXSVG()}</button></div>
    <div class="nbatsthead">${miniHTML({ contour: look.contour, fond: look.fond }, 31, 52, 36)}<input class="nbatname" id="stNewName" data-nbatstname value="${esc(st ? st.name : a.name || '')}" placeholder="Nom" autocomplete="off" aria-label="Nom du style"></div>
    ${nbAtField('Pour', NB_AT_INFO.pour, `<button type="button" class="nbatpour" data-nbatpour aria-haspopup="true">${kind ? glyph(kind) : ''}<span>${esc(kind ? GNAME[kind] : 'Tous les types')}</span><svg class="nbchev" viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 4.3 C4 5.8 5 7 6 8 C7.1 6.9 8.2 5.6 9.6 4.2" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linecap="round"/></svg></button>`)}
    ${nbAtField('Contour', '', nbThumbs('data-nbatstc', 'contour', look.contour), 'nbatthf')}
    ${nbAtField('Fond', '', nbThumbs('data-nbatstf', 'fond', look.fond), 'nbatthf')}
  </div>`;
}
function nbAtPourHTML() {
  const a = state.atUI.add || {}, st = a.id && styleById(a.id), kind = st ? st.kind : a.kind;
  const cat = a.cat || (kind ? (CATS.find(c => c[2].includes(kind)) || ['tous'])[0] : 'tous');
  const ks = cat === 'tous' ? [null, ...GENRES.map(g => g[0])] : (CATS.find(c => c[0] === cat) || [, , []])[2];
  return `<div class="nbatpourm"><div class="nbatpcats">${[['tous', 'Tous'], ...CATS.map(c => [c[0], c[1]])].map(([k, l]) => `<button type="button" class="nbatwb" data-nbatpcat="${k}" aria-current="${cat === k}">${esc(l)}</button>`).join('')}</div><hr class="nbcsep">
    <div class="nbatpks">${ks.map(k => `<button type="button" class="nbatpk${(kind || null) === k ? ' on' : ''}" data-nbatpk="${k || ''}">${nbAtPourIcon(k)}<span>${esc(k ? GNAME[k] : 'Tous les types')}</span></button>`).join('')}</div></div>`;
}
function nbAtStylesHTML(b, cur) {
  const ui = state.atUI || {}, ids = scopeIds({ kind: 'scope', bookId: b.id, nodeId: cur }), addId = ui.add && ui.add.id;
  const here = db.styles.filter(x => !x.deleted && x.bookId === b.id && (x.nodeId || null) === cur && x.id !== addId);
  const favOf = x => GENRES.filter(([k]) => { const f = favStyle(k, ids); return f && f.id === x.id; }).map(([, v]) => v);
  const tile = x => {
    const used = db.notes.filter(n => !n.deleted && n.style === x.id).length, sync = x.syncId ? db.styles.filter(y => y !== x && !y.deleted && y.syncId === x.syncId) : [], favs = favOf(x);
    let extra = '';
    if (ui.rename === x.id) extra = `<div class="trow-ed"><label class="field ink" data-ink="line"><input id="stRename" value="${esc(x.name)}" autocomplete="off"></label><button class="tlink" data-strenameok="${x.id}">renommer</button><button class="tlink" data-atcancel>annuler</button></div>`;
    if (ui.del === x.id) extra = `<div class="trow-ed"><span class="hint">Supprimer ? Les notes gardent leur apparence.</span><button class="tlink" data-stdelok="${x.id}">supprimer</button><button class="tlink" data-atcancel>annuler</button></div>`;
    return `<div class="ttile"><div class="thead">${miniHTML(x.look, hash(x.id), 58, 38)}<div><div class="tn">${esc(x.name)}</div><div class="tk">${esc(x.kind ? GNAME[x.kind] : 'tous les types')} · ${plural(used, 'note', 'notes')}</div></div></div>
      ${favs.length ? `<div class="tline"><span class="k2">Préféré pour</span><span>${esc(favs.join(', '))}</span></div>` : ''}
      ${sync.length ? `<div class="tsync">Synchronisé avec ${sync.map(y => esc(bookById(y.bookId).title)).join(', ')} <button class="tlink" data-stunsync="${x.id}">désynchroniser</button></div>` : ''}
      <div class="tacts"><button class="tlink" data-strename="${x.id}">renommer</button><button class="tlink" data-stdel="${x.id}">supprimer</button></div>${extra}</div>`;
  };
  const nouveau = ui.add ? nbAtNewStyleHTML(cur) : `<button class="ttile nouvelle" data-nbatstnew>+ Nouveau style</button>`;
  let reprendre;
  if (ui.imp) {
    const seen = new Set(db.styles.filter(x => !x.deleted && x.bookId === b.id).map(x => x.syncId).filter(Boolean));
    const far = db.styles.filter(x => !x.deleted && x.bookId !== b.id && !(x.syncId && seen.has(x.syncId)));
    reprendre = `<div class="ttile open"><span class="tk">Reprendre d’un autre livre</span>${far.map(x => `<div class="tline">${miniHTML(x.look, hash(x.id))}<span>${esc(x.name)}</span><span class="k2">${esc(bookById(x.bookId).title)}</span><button class="tlink" data-stcopy="${x.id}:1">copier, synchronisé</button><button class="tlink" data-stcopy="${x.id}:0">copier</button></div>`).join('') || '<p class="hint">Aucun style dans les autres livres.</p>'}<div class="tacts"><button class="tlink" data-atcancel>fermer</button></div></div>`;
  } else reprendre = `<button class="ttile nouvelle" data-stimp>+ Reprendre d’un autre livre</button>`;
  const above = cur ? db.styles.filter(x => !x.deleted && x.bookId === b.id && (x.nodeId == null || pathOf(cur).some(c => c.id === x.nodeId))) : [];
  return `<div class="nbatbody"><div class="tgrid nbatsgrid">${here.map(tile).join('')}${nouveau}${reprendre}</div>${above.length ? `<div class="nbatinh"><span class="k2">Valables ici aussi</span><span>${above.map(x => esc(x.name)).join(', ')}</span></div>` : ''}</div>`;
}

/* ============ l'écran ============ */
renderTags = function () {
  const b = bookById(state.tagBook) || bookById(state.book) || db.books.find(x => !x.deleted) || db.books[0];
  if (!b) { view.innerHTML = ''; return; }
  state.tagBook = b.id;
  const c0 = state.nbAtChap && nodeById(state.nbAtChap);
  if (!c0 || c0.deleted || c0.bookId !== b.id) state.nbAtChap = null;
  const c = state.nbAtChap ? c0 : null;
  if (c) state.tagScope = c.id;
  if (state.tagScope && !(nodeById(state.tagScope) && !nodeById(state.tagScope).deleted)) state.tagScope = null;
  const cur = state.tagScope || null, tab = state.atTab || 'etiquettes';
  const count = id => tab === 'types' ? Object.keys(cfgOf(id || b.id).hide || {}).length + Object.keys(cfgOf(id || b.id).fav || {}).length
    : tab === 'styles' ? db.styles.filter(x => !x.deleted && x.bookId === b.id && (x.nodeId || null) === id).length
    : db.tagTypes.filter(t => !t.deleted && t.bookId === b.id && (t.nodeId || null) === id).length;
  const scopes = [{ id: null, title: 'Tout le livre' }, ...chaptersOf(b.id, null).map(({ c: x }) => ({ id: x.id, title: x.title || 'Chapitre sans nom' }))];
  const sub = c ? `<button type="button" class="nbatlivre" data-nbatlivre>Atelier du livre →</button>`
    : `<span class="nbataccent"><span class="k2">Accent du livre</span><label class="nbatsw${b.accent ? ' on' : ''}" style="${b.accent ? 'background:' + esc(b.accent) : ''}"><input type="color" data-accent value="${esc(b.accent || '#888888')}" aria-label="Couleur d’accent du livre"></label>${b.accent ? `<button type="button" class="nbataccx" data-accentnone aria-label="Pas d’accent" title="aucun">${nbAtXSVG(9)}</button>` : ''}${nbI(NB_AT_INFO.accent)}</span>`;
  const tabs = `<nav class="attabs nbattabs" aria-label="Atelier">${[['etiquettes', 'Étiquettes'], ['types', 'Types'], ['styles', 'Styles'], ['sommaire', 'Sommaire']].map(([k, v]) => `<span class="nbattab"><button type="button" data-attab="${k}" aria-current="${tab === k}">${v}</button>${nbI(NB_AT_INFO[k])}</span>`).join('')}</nav>`;
  const lieux = !c && tab !== 'sommaire' ? `<nav class="tscopes nbatscopes" aria-label="Où">${scopes.map(sc => `<button type="button" data-ttscope="${sc.id || ''}" class="${count(sc.id) ? '' : 'vide'}" aria-current="${cur === sc.id}">${esc(sc.title)}</button>`).join('')}${nbI(NB_AT_INFO.lieux)}</nav>` : '';
  const body = tab === 'types' ? nbAtTypesHTML(b, cur) : tab === 'styles' ? nbAtStylesHTML(b, cur)
    : tab === 'sommaire' ? `<div class="nbatbody nbatsom">${nbToc(b, true, c ? c.id : null)}</div>` : nbAtTagsHTML(b, cur);
  view.innerHTML = `<div class="tagspage nbat${c ? ' nbatchap' : ''}"><header class="pagehead nbathd"><div class="crumb">${nbCrumb(b, c ? [...pathOf(c.id), c] : []).split(' &nbsp;/&nbsp; ').join(' / ')}</div><h1>Atelier</h1>${sub}</header>
    ${tabs}${lieux}${body}</div>`;
  nbAtMasonry(view);
  if (typeof nbTocAfter === 'function') nbTocAfter();
};

/* ============ les gestes ============ */
const nbAtOn = () => state.view === 'tags';
const nbAtSplit = s => { const i = s.indexOf(':'); return i < 0 ? [s, ''] : [s.slice(0, i), s.slice(i + 1)]; };
/* une valeur d'un Choix retirée : les notes la perdent */
function nbAtDelValue(T, id) {
  const i = T.values.findIndex(v => v.id === id); if (i < 0) return;
  const auto = nbAtAutoNums(T);
  T.values.splice(i, 1);
  if (auto) nbAtRenum(T);
  if (T.t) db.notes.forEach(n => (n.tagv || []).forEach(tg => { if (tg.t !== T.t.id) return; if (Array.isArray(tg.v)) { if (tg.v.includes(id)) { tg.v = tg.v.filter(x => x !== id); touch(n); } } else if (tg.v === id) { tg.v = null; delete tg.p; touch(n); } }));
}
/* « en niveaux » : les nombres suivent l'ordre tant qu'ils sont 1, 2, 3… (ou vides) */
const nbAtAutoNums = T => !!T.opts.niveaux && T.values.every((v, i) => v.num == null || v.num === '' || +v.num === i + 1);
const nbAtRenum = T => T.values.forEach((v, i) => { if (v.num != null && v.num !== '') v.num = i + 1; });
/* une valeur → plusieurs valeurs (et inversement) : les notes suivent */
function nbAtSetMulti(T, on) {
  const k = on ? 'multi' : 'choix';
  if (on) T.opts.plusieurs = true; else delete T.opts.plusieurs;
  if (!T.t) { T.ui.kind = k; return; }
  const t = T.t, from = t.kind; if (from === k) return;
  t.kind = k;
  db.notes.forEach(n => (n.tagv || []).forEach(tg => {
    if (tg.t !== t.id) return;
    if (from === 'choix' && k === 'multi') tg.v = tg.v ? [tg.v] : [];
    if (from === 'multi' && k === 'choix') { tg.v = (tg.v || [])[0] || null; }
  }));
}
const nbAtParseNum = s => { s = String(s || '').trim().replace(',', '.'); if (s === '') return ''; const x = +s; return Number.isNaN(x) ? null : x; };

document.addEventListener('click', e => {
  if (!nbAtOn()) return;
  const q = s => e.target.closest && e.target.closest(s);
  let el;
  const stop = () => { e.stopPropagation(); e.preventDefault(); };
  /* l'Atelier du livre (depuis celui d'un chapitre) */
  if ((el = q('[data-nbatlivre]'))) { stop(); nbGoAtelier(null); return; }
  /* ——— Étiquettes ——— */
  if ((el = q('[data-nbatopen]'))) { stop(); const id = el.dataset.nbatopen; nbAtSel = null; nbAtVisOpen = null; state.tagUI = (state.tagUI || {}).open === id ? {} : { open: id }; nbRerender(); return; }
  if ((el = q('[data-nbatnew0]'))) { stop(); nbAtSel = null; nbAtVisOpen = null; state.tagUI = { add: true, kind: 'choix', opts: defaultOpts('choix'), values: [] }; nbRerender(); setTimeout(() => $('#ttNewName')?.focus(), 30); return; }
  if ((el = q('[data-nbatnewclose]'))) { stop(); nbAtSel = null; nbAtVisOpen = null; state.tagUI = {}; persist(); nbRerender(); return; }
  if ((el = q('[data-nbatnamego]'))) { stop(); state.tagUI = { open: el.dataset.nbatnamego, rename: true }; nbRerender(); setTimeout(() => { const i = $('#ttRename'); if (i) { i.focus(); i.select(); } }, 30); return; }
  if ((el = q('[data-nbatkind]'))) {
    stop(); const k = el.dataset.nbatkind, T = nbAtT('atnew');
    const keepVis = T.opts.visuel;
    if (T.t) { if (T.t.kind !== k && !(k === 'choix' && T.t.kind === 'multi')) { T.t.kind = k; T.t.opts = { ...defaultOpts(k), ...(keepVis ? { visuel: keepVis } : {}) }; nbAtSave(T); } }
    else if (T.ui.kind !== k && !(k === 'choix' && T.ui.kind === 'multi')) { T.ui.kind = k; T.ui.opts = { ...defaultOpts(k), ...(keepVis ? { visuel: keepVis } : {}) }; }
    nbAtRedraw('atnew'); return;
  }
  if ((el = q('[data-nbattog]'))) {
    stop(); const [P, key] = nbAtSplit(el.dataset.nbattog), T = nbAtT(P); if (!T) return;
    if (key === 'plusieurs') nbAtSetMulti(T, T.kind !== 'multi');
    else if (T.opts[key]) delete T.opts[key]; else T.opts[key] = true;
    nbAtSave(T); nbAtRedraw(P); return;
  }
  if ((el = q('[data-nbatset]'))) {
    stop(); const [P, rest] = nbAtSplit(el.dataset.nbatset), [key, val] = nbAtSplit(rest), T = nbAtT(P); if (!T) return;
    T.opts[key] = val;
    if (key === 'visuel') nbAtVisOpen = null;
    if (key === 'forme' && val !== 'chiffre') {
      if (T.opts.min == null || T.opts.min === '') T.opts.min = 0;
      if (T.opts.max == null || T.opts.max === '') T.opts.max = val === 'icones' || val === 'crans' || val === 'batons' ? 5 : 10;
      if (val === 'icones' && !T.opts.icone) T.opts.icone = 'goutte';
    }
    nbAtSave(T); setTimeout(() => nbAtRedraw(P), 0); return;
  }
  if ((el = q('[data-nbatvis]'))) { stop(); nbAtVisOpen = el.dataset.nbatvis; nbAtRedraw(nbAtVisOpen); return; }
  if ((el = q('[data-nbatdel]'))) { stop(); const [P, id] = nbAtSplit(el.dataset.nbatdel), T = nbAtT(P); if (!T) return; nbAtDelValue(T, id); if (nbAtSel && nbAtSel.id === id) nbAtSel = null; nbAtSave(T); nbAtRedraw(P); return; }
  if ((el = q('[data-nbatpdel]'))) {
    stop(); const [P, rest] = nbAtSplit(el.dataset.nbatpdel), [id, j] = nbAtSplit(rest), T = nbAtT(P); if (!T) return;
    const v = T.values.find(x => x.id === id); if (!v || !v.precis) return;
    const [gone] = v.precis.splice(+j, 1);
    if (T.t) db.notes.forEach(n => (n.tagv || []).forEach(tg => { if (tg.t === T.t.id && (tg.p || []).includes(gone)) { tg.p = tg.p.filter(x => x !== gone); if (!tg.p.length) delete tg.p; touch(n); } }));
    nbAtSave(T); nbAtRedraw(P); return;
  }
  if ((el = q('[data-nbatlab]')) && el.contentEditable !== 'true') {
    stop(); const [P, id] = nbAtSplit(el.dataset.nbatlab);
    const same = nbAtSel && nbAtSel.P === P && nbAtSel.id === id;
    nbAtSel = { P, id };
    if (!same) nbAtRedraw(P);
    const lab = view.querySelector(`[data-nbatlab="${P}:${id}"]`); if (lab) nbAtEditLabel(lab, e);
    return;
  }
  /* « en pause pendant » / « met en pause » */
  if ((el = q('[data-nbatpdrop]')) && el.classList.contains('x')) {
    stop(); const P = el.dataset.nbatpdrop, other = el.dataset.nbatpid, T = nbAtT(P); if (!T) return;
    if ((T.opts.genre || 'evenement') === 'emploi') T.opts.pauses = (T.opts.pauses || []).filter(x => x !== other);
    else { const x = typeById(other); if (x) { x.opts.pauses = (x.opts.pauses || []).filter(z => z !== T.t.id); touch(x); syncType(x); } }
    nbAtSave(T); persist(); nbAtRedraw(P); return;
  }
  if ((el = q('[data-nbatpadd]'))) {
    stop(); const P = el.dataset.nbatpadd, T = nbAtT(P); if (!T) return;
    const emploi = (T.opts.genre || 'evenement') === 'emploi', myId = T.t ? T.t.id : null;
    const list = emploi ? nbAtMoments('periode', myId).filter(x => !(T.opts.pauses || []).includes(x.id)) : nbAtMoments('emploi', myId).filter(x => !((x.opts || {}).pauses || []).includes(myId));
    nbPopOpen(el, `<span class="k">${emploi ? 'En pause pendant' : 'Met en pause'}</span><div class="nbatplist">${list.map(x => `<button type="button" class="popt" data-nbatpick="${P}:${x.id}"><span>${esc(x.name)}</span>${x.nodeId ? `<small>${esc(nbAtScopeName(x.nodeId))}</small>` : ''}</button>`).join('') || `<p class="hint">${emploi ? 'Pas d’autre étiquette Moment « Période » dans ce livre.' : 'Pas d’autre étiquette Moment « Emploi du temps » dans ce livre.'}</p>`}</div>`);
    return;
  }
  if ((el = q('[data-nbatpick]')) && nbPop && nbPop.el.contains(el)) {
    stop(); const [P, other] = nbAtSplit(el.dataset.nbatpick), T = nbAtT(P); if (!T) return;
    if ((T.opts.genre || 'evenement') === 'emploi') T.opts.pauses = [...new Set([...(T.opts.pauses || []), other])];
    else { const x = typeById(other); if (x && T.t) { x.opts.pauses = [...new Set([...((x.opts || {}).pauses || []), T.t.id])]; touch(x); syncType(x); } }
    nbAtSave(T); persist(); nbPopClose(); nbAtRedraw(P); return;
  }
  /* fusionner : les notes suivent (un Choix peut aller dans un Choix à plusieurs valeurs, et inversement) */
  if ((el = q('[data-nbatmerge]'))) {
    stop(); const [a, z] = nbAtSplit(el.dataset.nbatmerge), src = typeById(a), dst = typeById(z); if (!src || !dst) return;
    const map = {};
    (src.values || []).forEach(v => { let w = (dst.values = dst.values || []).find(x => norm(x.label) === norm(v.label)); if (!w) { w = { id: uid('tv'), label: v.label }; if (v.num != null) w.num = v.num; if ((v.precis || []).length) w.precis = v.precis.slice(); dst.values.push(w); } else if ((v.precis || []).length) w.precis = [...new Set([...(w.precis || []), ...v.precis])]; map[v.id] = w.id; });
    const isCh = src.kind === 'choix' || src.kind === 'multi';
    db.notes.forEach(n => {
      const tv = n.tagv || [], ts = tv.find(tg => tg.t === src.id); if (!ts) return;
      const td = tv.find(tg => tg.t === dst.id);
      let v = ts.v;
      if (isCh) { const ids = (Array.isArray(v) ? v : v ? [v] : []).map(x => map[x]).filter(Boolean); v = dst.kind === 'multi' ? ids : ids[0] || null; }
      if (td) { if (dst.kind === 'multi' && isCh) td.v = [...new Set([...(td.v || []), ...v])]; n.tagv = tv.filter(tg => tg !== ts); }
      else { ts.t = dst.id; ts.v = v; }
      touch(n);
    });
    src.deleted = true; touch(src); touch(dst); syncType(dst); toast(`« ${src.name} » fusionnée dans « ${dst.name} ».`); state.tagUI = {}; persist(); nbRerender(); return;
  }
  /* ——— Styles ——— */
  if ((el = q('[data-nbatstnew]'))) { stop(); state.atUI = { add: { name: '', kind: '', contour: 'trait', fond: 'aucun' } }; nbRerender(); setTimeout(() => $('#stNewName')?.focus(), 30); return; }
  if ((el = q('[data-nbatstclose]'))) { stop(); state.atUI = {}; persist(); nbRerender(); return; }
  if ((el = q('[data-nbatpour]'))) { stop(); nbPopOpen(el, nbAtPourHTML()); nbPop.atPour = true; return; }
  if ((el = q('[data-nbatpcat]')) && nbPop && nbPop.atPour) { stop(); const a = (state.atUI || {}).add; if (!a) return; a.cat = el.dataset.nbatpcat; nbPopFill(nbAtPourHTML()); return; }
  if ((el = q('[data-nbatpk]')) && nbPop && nbPop.atPour) { stop(); const a = (state.atUI || {}).add; if (!a) return; const k = el.dataset.nbatpk || null, st = a.id && styleById(a.id); a.kind = k || ''; if (st) { st.kind = k; touch(st); persist(); } nbPopClose(); nbAtStRedraw(); return; }
  if ((el = q('[data-nbatstc], [data-nbatstf]'))) {
    stop(); const a = (state.atUI || {}).add; if (!a) return; const st = a.id && styleById(a.id), key = el.dataset.nbatstc ? 'contour' : 'fond', v = el.dataset.nbatstc || el.dataset.nbatstf;
    a[key] = v; if (st) { st.look = { ...st.look, [key]: v }; touch(st); persist(); }
    nbAtStRedraw(); return;
  }
}, true);
function nbAtStRedraw() {
  const box = view.querySelector('[data-nbatst]'); if (!box) { nbRerender(); return; }
  const name = $('#stNewName')?.value; if (name != null && state.atUI.add && !state.atUI.add.id) state.atUI.add.name = name;
  box.outerHTML = nbAtNewStyleHTML(state.tagScope || null);
}
/* un choix renommé sur place : un clic sur le mot */
function nbAtEditLabel(lab, ev) {
  const [P, id] = nbAtSplit(lab.dataset.nbatlab), T = nbAtT(P); if (!T) return;
  const v = T.values.find(x => x.id === id); if (!v) return;
  lab.contentEditable = 'true'; lab.focus();
  try {
    const r = ev && document.caretRangeFromPoint ? document.caretRangeFromPoint(ev.clientX, ev.clientY) : null;
    const sl = getSelection(); sl.removeAllRanges();
    if (r && lab.contains(r.startContainer)) sl.addRange(r); else { const rr = document.createRange(); rr.selectNodeContents(lab); rr.collapse(false); sl.addRange(rr); }
  } catch (e) { /* rien */ }
  const done = ok => {
    lab.removeEventListener('blur', blur); lab.removeEventListener('keydown', key);
    lab.contentEditable = 'false';
    const s = lab.textContent.trim();
    if (ok && s && s !== v.label) { v.label = s; nbAtSave(T); } else lab.textContent = v.label;
  };
  const blur = () => done(true), key = e => { if (e.key === 'Enter') { e.preventDefault(); lab.blur(); } else if (e.key === 'Escape') { e.preventDefault(); lab.removeEventListener('blur', blur); done(false); lab.blur(); } };
  lab.addEventListener('blur', blur); lab.addEventListener('keydown', key);
}

/* écrire : le nom de la nouvelle étiquette (enregistrée dès qu'elle a un nom), unité / min / max, le nom d'un nouveau style */
document.addEventListener('input', e => {
  if (!nbAtOn()) return;
  const el = e.target;
  if (el.matches('[data-nbatname]')) {
    const u = state.tagUI = state.tagUI || {}, name = el.value.trim();
    let t = u.newId && db.tagTypes.find(x => x.id === u.newId);
    u.name = el.value;
    if (!t && name) {
      t = newType(name, u.kind || 'choix', state.tagBook, state.tagScope || null, u.opts || {}, []);
      t.values = (u.values || []).map(v => ({ ...v }));
      u.newId = t.id; persist();
      const box = view.querySelector('[data-nbat="atnew"]'); if (box) nbAtRedraw('atnew', '#ttNewName');
    } else if (t) {
      if (name) { t.name = name; t.deleted = false; } else t.deleted = true;
      touch(t); syncType(t); clearTimeout(nbAtPT); nbAtPT = setTimeout(persist, 250);
      if (!name) { u.kind = t.kind; u.opts = t.opts; u.values = t.values; }
    }
    return;
  }
  if (el.matches('[data-nbatopt]')) {
    const [P, key] = nbAtSplit(el.dataset.nbatopt), T = nbAtT(P); if (!T) return;
    if (key === 'unit') T.opts.unit = el.value;
    else { const x = nbAtParseNum(el.value); if (x === null) return; T.opts[key] = x; }
    nbAtSave(T, true); return;
  }
  if (el.matches('[data-nbatstname]')) {
    const a = (state.atUI || {}).add; if (!a) return;
    const name = el.value.trim(), b = bookById(state.tagBook); let st = a.id && db.styles.find(x => x.id === a.id);
    a.name = el.value;
    if (!st && name && b) {
      st = { id: 'st' + Date.now().toString(36) + Math.floor(Math.random() * 1e3), name, kind: a.kind || null, look: { contour: a.contour, fond: a.fond }, stickers: [], bookId: b.id, nodeId: state.tagScope || null, syncId: null, deleted: false, createdAt: new Date().toISOString() };
      touch(st); db.styles.push(st); a.id = st.id; persist();
    } else if (st) { if (name) { st.name = name; st.deleted = false; } else st.deleted = true; touch(st); clearTimeout(nbAtPT); nbAtPT = setTimeout(persist, 250); }
  }
}, true);
/* Entrée : un choix, une nuance ; les nombres des choix ; renommer une étiquette */
document.addEventListener('keydown', e => {
  if (!nbAtOn() || e.key !== 'Enter') return;
  const el = e.target;
  if (el.matches('[data-nbatnew], [data-nbatnewnum]')) {
    e.preventDefault(); e.stopPropagation();
    const P = el.dataset.nbatnew || el.dataset.nbatnewnum, T = nbAtT(P); if (!T) return;
    const box = el.closest('.nbatadd'), inp = box.querySelector('[data-nbatnew]'), ni = box.querySelector('[data-nbatnewnum]');
    const s = inp.value.trim(); if (!s) { inp.focus(); return; }
    if (!T.values.some(z => norm(z.label) === norm(s))) {
      const v = { id: uid('tv'), label: s }, x = ni ? nbAtParseNum(ni.value) : '';
      if (x !== '' && x !== null) v.num = x; else if (T.opts.niveaux && nbAtAutoNums(T)) { /* le suivant : n + 1, tout seul */ }
      T.values.push(v);
    }
    nbAtSave(T); nbAtRedraw(P, `[data-nbatnew="${P}"]`); return;
  }
  if (el.matches('[data-nbatpnew]')) {
    e.preventDefault(); e.stopPropagation();
    const [P, id] = nbAtSplit(el.dataset.nbatpnew), T = nbAtT(P); if (!T) return;
    const v = T.values.find(x => x.id === id), s = el.value.trim(); if (!v || !s) return;
    v.precis = v.precis || []; if (!v.precis.some(x => norm(x) === norm(s))) v.precis.push(s);
    nbAtSave(T); nbAtRedraw(P, `[data-nbatpnew="${P}:${id}"]`); return;
  }
  if (el.matches('[data-nbatnum], [data-nbatopt]')) { e.preventDefault(); el.blur(); return; }
  if (el.matches('[data-nbatname], [data-nbatstname]')) { e.preventDefault(); el.blur(); return; }
  if (el.matches('[data-nbatrename]')) { e.preventDefault(); el.blur(); }
}, true);
document.addEventListener('change', e => {
  if (!nbAtOn()) return;
  const el = e.target;
  if (el.matches('[data-nbatnum]')) {
    const [P, id] = nbAtSplit(el.dataset.nbatnum), T = nbAtT(P); if (!T) return;
    const v = T.values.find(x => x.id === id), x = nbAtParseNum(el.value); if (!v) return;
    if (x === null) { el.value = nbAtNum(v.num); return; }
    if (x === '') delete v.num; else v.num = x;
    nbAtSave(T); el.value = nbAtNum(nbValNum({ kind: T.kind, opts: T.opts, values: T.values }, id)); return;
  }
  if (el.matches('[data-nbatopt]')) { const [P] = nbAtSplit(el.dataset.nbatopt), T = nbAtT(P); if (T) { clearTimeout(nbAtPT); persist(); if (T.opts.forme === 'icones') nbAtRedraw(P); } return; }
  if (el.matches('[data-nbatname]')) {
    const u = state.tagUI || {}, t = u.newId && typeById(u.newId);
    if (t) { clearTimeout(nbAtPT); persist(); const twin = db.tagTypes.find(x => x !== t && !x.deleted && x.bookId === t.bookId && (x.nodeId == null || x.nodeId === t.nodeId) && norm(x.name) === norm(t.name)); if (twin) toast(`« ${t.name} » existe déjà ici.`); }
    return;
  }
  if (el.matches('[data-nbatstname]')) { clearTimeout(nbAtPT); persist(); }
}, true);
/* renommer l'étiquette ouverte : Entrée ou en quittant le champ */
document.addEventListener('focusout', e => {
  const el = e.target; if (!nbAtOn() || !el.matches || !el.matches('[data-nbatrename]')) return;
  const t = typeById(el.dataset.nbatrename), v = el.value.trim();
  if (t && v && v !== t.name) { t.name = v; touch(t); syncType(t); persist(); }
  setTimeout(() => { if ((state.tagUI || {}).rename) { state.tagUI = { open: t ? t.id : null }; nbRerender(); } }, 0);
}, true);

/* glisser un choix (⋮⋮) pour le ranger */
let nbAtDrag = null;
document.addEventListener('pointerdown', e => {
  const g = e.target.closest && e.target.closest('[data-nbatgrip]'); if (!g || !nbAtOn()) return;
  e.preventDefault(); e.stopPropagation();
  const row = g.closest('.nbatval'), list = row.parentNode, r = row.getBoundingClientRect();
  const ghost = row.cloneNode(true); ghost.classList.add('nbatghost');
  Object.assign(ghost.style, { position: 'fixed', left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', pointerEvents: 'none', zIndex: 60 });
  app.appendChild(ghost); row.classList.add('nbatmoving');
  const [P, id] = nbAtSplit(g.dataset.nbatgrip);
  nbAtDrag = { P, id, row, list, ghost, dy: e.clientY - r.top, pid: e.pointerId, at: null };
  try { g.setPointerCapture(e.pointerId); } catch (x) { /* rien */ }
}, true);
document.addEventListener('pointermove', e => {
  const d = nbAtDrag; if (!d || e.pointerId !== d.pid) return;
  e.preventDefault();
  d.ghost.style.top = (e.clientY - d.dy) + 'px';
  const rows = [...d.list.querySelectorAll('.nbatval')];
  rows.forEach(x => x.classList.remove('nbat-before', 'nbat-after'));
  let at = rows.length, mark = null;
  for (let i = 0; i < rows.length; i++) { const r = rows[i].getBoundingClientRect(); if (e.clientY < r.top + r.height / 2) { at = i; mark = [rows[i], 'before']; break; } }
  if (!mark && rows.length) mark = [rows[rows.length - 1], 'after'];
  if (mark) mark[0].classList.add('nbat-' + mark[1]);
  d.at = at;
}, true);
function nbAtDragEnd(e) {
  const d = nbAtDrag; if (!d || e.pointerId !== d.pid) return;
  nbAtDrag = null; d.ghost.remove(); d.row.classList.remove('nbatmoving');
  $$('.nbatval', d.list).forEach(x => x.classList.remove('nbat-before', 'nbat-after'));
  if (e.type === 'pointercancel' || d.at == null) return;
  const T = nbAtT(d.P); if (!T) return;
  const from = T.values.findIndex(v => v.id === d.id); if (from < 0) return;
  let to = d.at; if (to > from) to--;
  if (to === from) return;
  const auto = nbAtAutoNums(T);
  const [v] = T.values.splice(from, 1); T.values.splice(to, 0, v);
  if (auto) nbAtRenum(T);
  nbAtSave(T); nbAtRedraw(d.P);
}
document.addEventListener('pointerup', nbAtDragEnd, true);
document.addEventListener('pointercancel', nbAtDragEnd, true);
/* la mosaïque des types suit la largeur */
let nbAtW = window.innerWidth;
window.addEventListener('resize', () => { if (nbAtOn() && (state.atTab || 'etiquettes') === 'types' && isPhone() !== (nbAtW < 720)) nbAtMasonry(view); nbAtW = window.innerWidth; });

/* ============ l'allure ============ */
document.head.insertAdjacentHTML('beforeend', `<style id="nb-atelier">
.nbat { max-width: 720px; margin: 0 auto; }
.nbat .pagehead.nbathd { display: flex; flex-direction: column; align-items: center; gap: 12px; margin: -2px auto 0; max-width: none; text-align: center; }
.nbat .nbathd .crumb { font-size: 10.5px; letter-spacing: .04em; text-transform: none; opacity: .55; }
.nbat .nbathd .crumb button { text-transform: none; letter-spacing: inherit; }
.nbat .nbathd h1 { margin: 0; font-size: 46px; line-height: 1; }
.nbat .tn { display: block; width: auto; padding: 0; border-radius: 0; line-height: 1.15; }
.nbat .tn:hover { background: none; }
.nbat .nbath .tn, .nbat .thead .tn { display: inline; flex: 0 1 auto; min-width: 0; }
.nbat .k2 { font-family: var(--f-mono); font-size: 9px; letter-spacing: .1em; text-transform: uppercase; opacity: .45; font-weight: 400; }
.nbataccent { display: inline-flex; align-items: center; gap: 8px; }
.nbataccent .k2 { opacity: .6; }
.nbatsw { position: relative; display: inline-block; width: 14px; height: 9px; background: color-mix(in srgb, var(--ink) 35%, transparent); cursor: pointer; }
.nbatsw input { position: absolute; inset: -6px; width: calc(100% + 12px); height: calc(100% + 12px); opacity: 0; cursor: pointer; padding: 0; border: 0; }
.nbataccx { opacity: .4; display: inline-flex; padding: 2px; }
.nbataccx:hover { opacity: .9; }
.nbatlivre { font-size: 13.5px; opacity: .6; }
.nbatlivre:hover { opacity: 1; }
.nbat .attabs.nbattabs { margin: 30px auto 0; gap: 4px 22px; flex-wrap: wrap; }
.nbattab { display: inline-flex; align-items: center; gap: 5px; }
.nbattabs button[data-attab] { font-size: 19px; opacity: .5; }
.nbattabs button[data-attab][aria-current="true"] { opacity: 1; text-underline-offset: 4px; }
.nbattab .nbi, .nbataccent .nbi, .nbatscopes .nbi { opacity: .35; width: auto; height: auto; margin: 0; }
.nbattab .nbi svg { width: 12px; height: 12px; }
.nbataccent .nbi svg, .nbatscopes .nbi svg { width: 11px; height: 11px; }
.nbat .tscopes.nbatscopes { gap: 4px 14px; margin: 8px auto 0; align-items: center; }
.nbatscopes button { font-size: 16px; opacity: .55; padding: 2px 0; }
.nbatscopes button.vide { opacity: .3; }
.nbatscopes button[aria-current="true"] { opacity: 1; text-underline-offset: 4px; }
.nbatbody { display: flex; flex-direction: column; gap: 8px; margin: 26px 0 60px; }
.nbatbody.nbatsom { margin-top: 34px; }
.nbatfam { display: flex; align-items: center; gap: 10px; margin: 18px 0 2px; }
.nbatfam .k2 { opacity: .5; }
.nbatn { font-family: var(--f-mono); font-size: 9px; opacity: .3; }
.nbatfl { flex: 1; height: 4px; overflow: visible; display: block; }
.nbatgap { height: 16px; }
.nbat .tgrid.nbatgrid { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; grid-auto-flow: row dense; align-items: start; }
.nbat .ttile.nbattag { padding: 14px 16px 13px; display: flex; flex-direction: column; gap: 3px; min-width: 0; }
.nbattag .tn { font-size: 19px; line-height: 1.15; }
.nbatkr { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; }
.nbat .ttile .tk, .nbat .ttile .tc { font-family: var(--f-mono); font-size: 9.5px; letter-spacing: .1em; text-transform: uppercase; opacity: .45; }
.nbat .ttile .tc { white-space: nowrap; }
.nbattag .tv { font-size: 14px; opacity: .7; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.nbat .ttile.nouvelle.nbatplus { min-height: 74px; font-size: 15px; opacity: .8; border-color: color-mix(in srgb, var(--ink) 18%, transparent); }
.nbat .ttile.nouvelle:hover { opacity: 1; }
/* la tuile ouverte */
.nbat .ttile.nbatopen { grid-column: span 2; padding: 14px 16px; display: flex; flex-direction: column; gap: 13px; background: color-mix(in srgb, var(--ink) 6%, transparent); cursor: default; }
.nbat .ttile.nbatopen:hover { background: color-mix(in srgb, var(--ink) 6%, transparent); }
.nbath { display: flex; align-items: center; gap: 10px; min-width: 0; }
.nbath .tn { font-family: var(--f-title); font-size: 19px; line-height: 1.15; cursor: text; }
.nbath .tk, .nbath .tc { font-size: 9px !important; }
.nbatsp { flex: 1; }
.nbatclose { display: inline-flex; opacity: .5; padding: 2px; }
.nbatclose:hover { opacity: .9; }
.nbatx { display: block; overflow: visible; }
.nbatrename { font: inherit; font-family: var(--f-title); font-size: 19px; color: inherit; background: none; border: 0; border-bottom: 1px solid color-mix(in srgb, var(--ink) 40%, transparent); padding: 0 2px 2px; min-width: 0; width: 14em; outline: none; }
.nbatsync { font-size: 13.5px; opacity: .7; }
.nbatchk.nbchkrow { flex-wrap: nowrap; gap: 6px 20px; white-space: nowrap; }
.nbatchk .nbchk { opacity: .62; font-size: 14px; }
.nbatchk .nbchk.on { opacity: 1; }
.nbatchk .nbi { margin-left: -10px; opacity: .4; }
.nbatchk .nbi svg, .nbatf .nbi svg, .nbatgenres .nbi svg, .nbatprecis .nbi svg, .nbatacts .nbi svg, .nbatw .nbi svg, .nbatkinds .nbi svg, .nbattype .nbi svg { width: 11px; height: 11px; }
/* les choix */
.nbatvals { display: flex; flex-direction: column; gap: 6px; }
.nbatval { display: flex; align-items: center; border-top: 1px solid transparent; border-bottom: 1px solid transparent; }
.nbatval.nbat-before { border-top-color: currentColor; }
.nbatval.nbat-after { border-bottom-color: currentColor; }
.nbatval.nbatmoving { opacity: .3; }
.nbatghost { opacity: .9; }
.nbatpair { display: inline-flex; align-items: stretch; }
.nbatchip { display: inline-flex; align-items: center; gap: 6px; padding: 3px 7px 3px 6px; border-radius: 5px; background: color-mix(in srgb, var(--ink) 7%, transparent); font-size: 14.5px; line-height: 1.25; white-space: nowrap; }
.nbatchip.on { background: color-mix(in srgb, var(--ink) 10%, transparent); }
.nbatpair.num .nbatchip { border-radius: 5px 0 0 5px; }
.nbatgrip { display: inline-flex; opacity: .3; cursor: grab; touch-action: none; user-select: none; -webkit-user-select: none; padding: 2px 0; }
.nbatgrip:hover { opacity: .7; }
.nbatgr { display: block; }
.nbatlab { outline: none; cursor: text; min-width: 1ch; }
.nbatlab[contenteditable="true"] { text-decoration: underline dotted; text-underline-offset: 3px; }
#app .nbatchip .x, #app .nbatpc .x { opacity: .4; font-size: 9px; padding: 0 0 0 1px; width: auto; height: auto; min-width: 0; min-height: 0; background: none; border: 0; line-height: 1; }
#app .nbatchip .x:hover, #app .nbatpc .x:hover { opacity: .9; }
.nbatnum { width: 34px; min-width: 26px; margin-left: 2px; padding: 0 6px; border: 0; border-radius: 0 5px 5px 0; background: color-mix(in srgb, var(--ink) 13%, transparent); color: inherit; font-family: var(--f-mono); font-size: 11px; text-align: center; outline: none; }
.nbatnum:focus { background: color-mix(in srgb, var(--ink) 20%, transparent); }
.nbatprecis { display: flex; flex-wrap: wrap; align-items: center; gap: 5px; padding-left: 26px; margin-top: -2px; }
.nbatpc { display: inline-flex; align-items: center; gap: 6px; padding: 2px 6px 2px 8px; border-radius: 5px; background: color-mix(in srgb, var(--ink) 7%, transparent); font-size: 13px; line-height: 1.25; white-space: nowrap; }
.nbatpnew { font: inherit; font-size: 13px; color: inherit; background: none; border: 0; border-bottom: 1px dashed color-mix(in srgb, var(--ink) 30%, transparent); padding: 0 2px 1px; width: 7.5em; outline: none; }
.nbatpnew::placeholder { color: inherit; opacity: .45; }
.nbatprecis .nbi { opacity: .4; }
.nbatadd { display: flex; align-items: flex-end; padding: 2px 0 0 2px; }
.nbatnew, .nbatnewnum, .nbatname, .nbatin { font: inherit; color: inherit; background: none; border: 0; border-bottom: 1px solid color-mix(in srgb, var(--ink) 22%, transparent); outline: none; min-width: 0; }
.nbat input:focus-visible, .nbat [contenteditable]:focus-visible { outline: none; }
.nbatnew::placeholder, .nbatnewnum::placeholder, .nbatname::placeholder, .nbatin::placeholder { color: inherit; opacity: .4; }
.nbatnew:focus, .nbatnewnum:focus, .nbatname:focus, .nbatin:focus { border-bottom-color: color-mix(in srgb, var(--ink) 55%, transparent); }
.nbatnew { width: 240px; font-size: 14px; padding: 1px 2px 3px; }
.nbatnewnum { width: 30px; margin-left: 8px; font-family: var(--f-mono); font-size: 11px; text-align: center; padding: 0 2px 3px; }
/* un réglage : son nom (72 px), puis ce qu'on choisit */
.nbatf { display: flex; align-items: center; gap: 10px; min-width: 0; }
.nbatfl0 { display: inline-flex; align-items: center; gap: 4px; width: 72px; flex: none; }
.nbatfl0 .k2 { font-size: 9.5px; }
.nbatfl0 .nbi { opacity: .4; margin: 0; }
.nbatvisb { display: inline-flex; align-items: center; gap: 8px; font-size: 13.5px; padding: 0; }
.nbatvisb > span { opacity: .75; }
.nbatvisb .nbchev { opacity: .4; }
.nbatvisb:hover > span { opacity: 1; }
.nbatvisf { margin-bottom: -6px; }
.nbatvisrow { display: flex; flex-wrap: wrap; gap: 6px 4px; padding-left: 8px; }
.nbatvo { display: inline-flex; flex-direction: column; align-items: center; gap: 4px; width: 62px; padding: 2px 0; font-size: 12.5px; line-height: 1.15; text-align: center; opacity: .55; }
.nbatvo[aria-current="true"] { opacity: 1; }
.nbatvo[aria-current="true"] span { text-decoration: underline; text-underline-offset: 3px; text-decoration-thickness: 1px; }
.nbatvo:hover { opacity: .9; }
.nbatacts { display: flex; align-items: center; gap: 14px; }
.nbatact { font-family: var(--f-mono); font-size: 9px; letter-spacing: .1em; text-transform: uppercase; opacity: .4; padding: 2px 0; }
.nbatact:hover { opacity: .9; }
.nbatacts .nbi { margin: 0 0 0 -8px; opacity: .35; }
.nbatextra { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 14px; }
.nbatextra .hint { margin: 0; }
/* des mots à choisir */
.nbatw { display: inline-flex; flex-wrap: wrap; align-items: center; gap: 4px 16px; }
.nbatwi { display: inline-flex; align-items: center; gap: 3px; }
.nbatwb { font-size: 14.5px; opacity: .55; padding: 2px 0; }
.nbatwb[aria-current="true"] { opacity: 1; text-decoration: underline; text-underline-offset: 4px; text-decoration-thickness: 1px; }
.nbatwb:hover { opacity: .9; }
.nbatwb small { font-family: var(--f-mono); font-size: 8.5px; letter-spacing: .08em; text-transform: uppercase; opacity: .6; }
.nbatwi .nbi, .nbatgenres > .nbi { opacity: .4; margin: 0; }
.nbatgenres { display: flex; align-items: center; gap: 6px; }
.nbatline { display: flex; flex-wrap: wrap; align-items: baseline; gap: 8px 18px; }
.nbatline > .k2 { opacity: .45; }
.nbatlien { display: flex; flex-direction: column; gap: 6px; }
.nbatlien .nbatw { gap: 4px 30px; }
.nbatpauses .nbchips2 { gap: 5px 8px; }
.nbatpauses .nbchip2 { font-size: 13.5px; padding: 2px 6px 2px 8px; }
.nbatpauses .nbplus2 { font-size: 16px; }
.nbatpauses .nbatfl0 { width: auto; margin-right: 6px; }
.nbatplist { display: grid; gap: 2px; }
/* Nombre */
.nbatmm { display: inline-flex; align-items: baseline; gap: 6px; }
.nbatin { font-size: 15px; padding: 1px 2px 3px; }
.nbatin.mono { font-family: var(--f-mono); font-size: 12.5px; }
.nbatforme .nbselb { gap: 8px; padding: 3px 8px 3px 6px; background: color-mix(in srgb, var(--ink) 8%, transparent); }
.nbatfi { display: inline-flex; width: 34px; justify-content: center; }
.nbaticos { display: flex; flex-wrap: wrap; gap: 4px 12px; padding-left: 8px; }
.nbatico { display: inline-flex; flex-direction: column; align-items: center; gap: 4px; padding: 4px 2px; opacity: .5; }
.nbatico i { width: 14px; height: 1px; background: transparent; }
.nbatico[aria-current="true"] { opacity: 1; }
.nbatico[aria-current="true"] i { background: currentColor; }
.nbatsur { align-items: center; }
.nbatsurv { display: inline-flex; gap: 3px; }
/* Nouvelle étiquette */
.nbatname { font-size: 15.5px; padding: 1px 2px 4px; width: 280px; max-width: 100%; }
.nbatkinds { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 14px; }
.nbatkinds .nbatwb { font-size: 15px; }
.nbath .k2 { opacity: .5; }
/* Types : la mosaïque */
.nbat .atcat.nbatcat { margin: 0; }
.nbat .atcat.nbatcat h2 { margin: 16px 0 10px; font-size: 21px; }
.nbat .atcat.nbatcat:first-child h2 { margin-top: 0; }
.nbat .atcat.nbatcat h2 svg { width: 22px; height: 22px; }
.nbatmos { display: flex; gap: 12px; align-items: flex-start; }
.nbatcol { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 12px; }
.nbat .ttile.nbattype { padding: 16px 16px 14px; display: flex; flex-direction: column; gap: 6px; }
.nbattype .thead { gap: 10px; }
.nbattype .tn { font-size: 19px; line-height: 1.15; }
.nbattype .thead .nbi { opacity: .4; margin: 0 0 0 -2px; width: auto; height: auto; flex: none; }
.nbattype .thead .tn { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.nbattl { display: flex; flex-wrap: wrap; align-items: baseline; gap: 6px; }
.nbattl .k2 { font-size: 9.5px; }
.nbatv { font-family: var(--f-mono); font-size: 9.5px; letter-spacing: .1em; text-transform: uppercase; opacity: .75; padding: 0; }
.nbatv.nocap { text-transform: none; }
.nbatv:hover { opacity: 1; }
.nbatflist { display: flex; flex-direction: column; gap: 2px; padding: 8px 0 0 42px; }
.nbatfo { display: flex; align-items: baseline; gap: 8px; text-align: left; font-size: 14px; padding: 3px 0; opacity: .7; }
.nbatfo.on { opacity: 1; }
.nbatfo small { font-family: var(--f-mono); font-size: 8px; letter-spacing: .1em; text-transform: uppercase; opacity: .55; }
.nbatfo .nbdot { align-self: center; margin-left: 2px; }
.nbatfo:hover { opacity: 1; }
/* Styles */
.nbat .ttile.nbatnews { grid-column: 1 / -1; padding: 18px 20px; gap: 16px; }
.nbatsthead { display: flex; align-items: center; gap: 12px; }
.nbatsthead .nbatname { flex: 1; width: auto; font-size: 17px; }
.nbatnews .nbatfl0 { width: 64px; }
.nbatpour { display: inline-flex; align-items: center; gap: 8px; padding: 4px 10px 4px 8px; border-radius: 5px; background: color-mix(in srgb, var(--ink) 8%, transparent); font-size: 15px; }
.nbatpour .gl, .nbatpour .gl svg, .nbatpk .gl, .nbatpk .gl svg { width: 16px; height: 16px; display: block; overflow: visible; }
.nbatgl0 { display: block; width: 16px; height: 16px; }
.nbatthf { align-items: flex-start; }
.nbatthf .nbatfl0 { padding-top: 10px; }
.nbatpourm { display: flex; flex-direction: column; gap: 10px; max-width: 420px; }
.nbatpcats { display: flex; flex-wrap: wrap; gap: 4px 14px; }
.nbatpcats .nbatwb { font-size: 14px; opacity: .5; }
.nbatpcats .nbatwb[aria-current="true"] { opacity: 1; }
.nbatpks { display: flex; flex-wrap: wrap; gap: 4px 6px; }
.nbatpk { display: inline-flex; align-items: center; gap: 7px; font-size: 14px; padding: 4px 6px; border-radius: 4px; opacity: .65; }
.nbatpk.on { opacity: 1; background: color-mix(in srgb, var(--ink) 9%, transparent); }
.nbatpk:hover { opacity: 1; }
/* Valables ici aussi */
.nbatinh { margin-top: 22px; display: flex; flex-direction: column; gap: 6px; }
.nbatinh > span:last-child { font-size: 15px; opacity: .65; line-height: 1.5; }
/* le téléphone : deux tuiles par ligne */
#app.phone .nbat .nbathd { gap: 10px; }
#app.phone .nbat .nbathd h1 { font-size: 36px; }
#app.phone .nbat .attabs.nbattabs { gap: 4px 14px; margin-top: 26px; }
#app.phone .nbattab { gap: 3px; }
#app.phone .nbattabs button[data-attab] { font-size: 16.5px; }
#app.phone .nbatscopes { gap: 4px 12px; margin-top: 8px; }
#app.phone .nbatscopes button { font-size: 14px; padding: 0; line-height: 1.25; }
#app.phone .nbatbody { margin-top: 26px; }
#app.phone .nbatfam { margin-top: 14px; }
#app.phone .nbatgap { height: 12px; }
#app.phone .nbat .tgrid.nbatgrid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
#app.phone .nbat .ttile.nbattag { padding: 11px 11px 10px; }
#app.phone .nbattag .tn { font-size: 16.5px; }
#app.phone .nbat .ttile .tk, #app.phone .nbat .ttile .tc { font-size: 8.5px; }
#app.phone .nbattag .tv { font-size: 12.5px; }
#app.phone .nbat .ttile.nouvelle.nbatplus { min-height: 64px; font-size: 13.5px; }
#app.phone .nbat .ttile.nbatopen { grid-column: 1 / -1; padding: 12px 12px; gap: 12px; }
#app.phone .nbatchk.nbchkrow { gap: 6px 12px; }
#app.phone .nbatchk .nbchk { font-size: 12.5px; gap: 5px; }
#app.phone .nbatchk .nbi { margin-left: -6px; }
#app.phone .nbatnew { width: 200px; }
#app.phone .nbatvo { width: 46px; font-size: 11.5px; }
#app.phone .nbatvisrow { padding-left: 0; }
#app.phone .nbatkinds .nbatwb { font-size: 14px; }
#app.phone .nbatmos, #app.phone .nbatcol { gap: 8px; }
#app.phone .nbat .ttile.nbattype { padding: 10px; gap: 5px; }
#app.phone .nbattype .thead { gap: 7px; }
#app.phone .nbattype .tn { font-size: 15px; }
#app.phone .nbattype .gl, #app.phone .nbattype .gl svg { width: 17px; height: 17px; }
#app.phone .nbattl .k2, #app.phone .nbatv { font-size: 8px; }
#app.phone .nbatflist { padding-left: 26px; }
#app.phone .nbat .atcat.nbatcat h2 { font-size: 18px; margin: 16px 0 8px; }
#app.phone .nbat .atcat.nbatcat:first-child h2 { margin-top: 0; }
#app.phone .nbat .ttile.nbatnews { padding: 14px; }
</style>`);
