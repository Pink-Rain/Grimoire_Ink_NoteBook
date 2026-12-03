/* Grimoire Ink Notebook — le tableau de bord (0.7.0), page de garde d'un livre ou d'un chapitre (planches P-F1 à P-F22).
   - la fenêtre des réglages d'un module : le même habit que « Réglages de la page » (le cadre dessiné du pop-up), en haut
     « Réglages de « nom du module » » (la phrase du regard dans un ⓘ), deux onglets dessinés Réglages · Visuel ; chaque module
     ne garde que ce qui le concerne. Réglages : Où chercher, les trois tiroirs, Ordre des notes, Combien, l'étiquette de
     Répartition, Combien chaque jour, Le soir. Visuel : la forme (en petits dessins) et « La date » d'un calendrier, L'allure
     (vignettes de contour et de fond, autocollants par famille), Taille des notes (quatre crans), Ligne de résumé ;
   - « + module » : une liste flottante (l'habit des menus déroulants), une barre « chercher un module… », un ⓘ par module ;
     un module qui demande une deuxième étape ouvre un nouveau pop-up à sa place (Répartition, Les médias) ;
   - « choisir » (Des notes choisies) : chercher une note, dessous les dernières modifiées ; les choisies gardent leur point ;
   - le nom d'un module posé se renomme sur place en le touchant (m.nom remplace le nom donné tout seul) ;
   - le module Un filtre : sa phrase dans un ⓘ à côté de son titre ;
   - Taille des notes : « Grande » (m.taille = 'grande'). */
/* global db, state, persist, toast, esc, $, $$, view, app, hash, norm, typeById, nodeById, miniHTML, stickerRowHTML, CONTOURS, FONDS, ENC_M,
   nbPop, nbPopOpen, nbPopFill, nbPopClose, nbPopPlace, nbLieu, nbGarde, nbLieuTypes, nbModTitle, nbModHTML, nbRerender, nbAddMod, nbPickHTML,
   nbModSetHTML, nbModSetOpen, nbModSetChanged, nbModLead, nbRegardHTML, nbRegardBind, nbSubClose, nbReadyR, nbPhraseR, nbFam, nbSel, nbI,
   nbTabs, nbNotch, nbWinHTML, nbFindHTML, nbLoupeSVG, NB_FIND, NB_MODS, NB_MODS_ADD, NB_MODNOTES, NB_ORDRES, NB_FORMES, NB_GROUPABLE,
   NB_REGARD_MODS, nbNumGroupable, nbChoixNum, isPhone, encreArrivee */

/* ============ les formes d'un module, en petits dessins (les mêmes que les formes d'une page) ============ */
const NB_TB_FORMES = {
  mosaique: '<path d="M2.2 3.0 L11.1 2.9 L11.3 10.9 L2.2 10.9 L2.0 3.4"/><path d="M13.3 2.8 L22.0 2.7 L22.0 15.0 L12.9 15.3 L13.0 3.4"/><path d="M24.0 3.1 L33.2 3.1 L32.7 9.1 L24.0 8.9 L24.0 3.4"/><path d="M2.0 12.9 L11.2 12.8 L10.9 22.2 L1.8 22.1 L2.0 13.4"/><path d="M13.0 17.0 L22.1 16.9 L22.3 22.2 L12.7 22.0 L13.0 17.4"/><path d="M24.0 11.1 L33.2 11.2 L33.0 22.2 L23.8 21.8 L24.0 11.4"/>',
  liste: '<circle cx="3.5" cy="5" r=".9" fill="currentColor" stroke="none"/><path d="M7.2 4.9 L15.1 4.8 L23.1 4.8 L31.0 5.0"/><circle cx="3.5" cy="10" r=".9" fill="currentColor" stroke="none"/><path d="M7.0 10.0 L16.4 10.0 L26.0 10.0"/><circle cx="3.5" cy="15" r=".9" fill="currentColor" stroke="none"/><path d="M7.0 14.8 L14.7 14.8 L22.4 15.2 L30.0 15.0"/><circle cx="3.5" cy="20" r=".9" fill="currentColor" stroke="none"/><path d="M7.1 20.2 L14.7 19.8 L22.0 20.0"/>',
  nombre: '<text x="17.5" y="19" text-anchor="middle" fill="currentColor" stroke="none" style="font-family: var(--f-title); font-size: 19px">12</text>',
  colonnes: '<rect x="2" y="1.6" width="9" height="2.4" rx=".6" fill="currentColor" stroke="none"/><rect x="13" y="1.6" width="9" height="2.4" rx=".6" fill="currentColor" stroke="none"/><rect x="24" y="1.6" width="9" height="2.4" rx=".6" fill="currentColor" stroke="none"/><path d="M2.2 6.9 L11.3 7.0 L11.3 11.9 L2.0 12.0 L2.0 7.4"/><path d="M1.8 13.9 L11.3 14.0 L11.0 19.1 L2.2 19.0 L2.0 14.4"/><path d="M13.0 7.1 L22.2 7.3 L21.9 11.8 L13.1 11.9 L13.0 7.4"/><path d="M23.7 7.2 L32.7 6.9 L33.1 12.0 L23.7 12.3 L24.0 7.4"/><path d="M24.1 13.8 L33.2 14.0 L32.7 19.3 L23.8 18.8 L24.0 14.4"/>',
  calendrier: '<path d="M2.2 3.8 L9.8 3.9 L17.3 3.9 L25.4 4.3 L33.0 4.3 L33.2 13.1 L33.0 22.3 L25.4 22.1 L17.3 21.9 L9.8 21.8 L1.9 22.0 L1.9 13.4 L2.0 4.4"/><path d="M9.8 1.1 L10.0 6.2" stroke-width="1.3"/><path d="M25.2 1.3 L25.0 6.2" stroke-width="1.3"/><path d="M1.9 9.1 L10.0 9.1 L17.4 8.8 L25.3 8.8 L33.0 9.0"/>'
    + [7, 12.5, 18, 23.5, 29].map(x => [12.8, 16.4, 20].map(y => `<circle cx="${x}" cy="${y}" r=".9" fill="currentColor" stroke="none" opacity=".8"/>`).join('')).join(''),
  frise: '<path d="M1.0 12.4 L9.0 12.7 L17.7 12.6 L25.6 12.6 L34.0 12.5" stroke-width="1.1"/><path d="M5.8 10.5 L6.0 14.5"/><path d="M17.6 10.4 L17.5 14.5"/><path d="M29.2 10.3 L29.0 14.5"/><path d="M2.9 1.7 L10.7 1.8 L10.9 7.1 L2.8 7.1 L3.0 2.4"/><path d="M13.8 16.7 L22.1 16.9 L21.9 22.0 L14.0 22.0 L14.0 17.4"/><path d="M25.3 2.3 L33.0 1.8 L32.9 7.3 L25.0 6.8 L25.0 2.4"/>',
  pixels: (() => { const on = ['0:1', '1:3', '2:0', '2:2', '3:4', '4:1', '5:0', '5:3', '6:2']; let s = ''; for (let c = 0; c < 7; c++) for (let r = 0; r < 5; r++) { const f = on.includes(c + ':' + r); s += `<rect x="${(2 + c * 4.6).toFixed(1)}" y="${2.5 + r * 4}" width="3.4" height="3" rx=".5" fill="${f ? 'currentColor' : 'none'}" stroke-width=".6" opacity="${f ? .95 : .45}"/>`; } return s; })(),
  tableau: '<path d="M1.9 2.4 L9.5 2.4 L17.4 2.4 L25.5 2.7 L32.8 2.7 L32.7 12.0 L32.9 21.4 L25.5 21.6 L17.2 21.4 L9.8 21.6 L1.8 21.4 L2.0 12.1 L2.0 2.9"/><rect x="2.6" y="3.1" width="29.8" height="3.4" rx=".5" fill="currentColor" stroke="none" opacity=".85"/><path d="M1.8 11.3 L9.5 11.6 L17.3 11.6 L25.2 11.5 L33.0 11.5" stroke-width=".8"/><path d="M2.1 16.6 L9.9 16.5 L17.6 16.4 L25.0 16.4 L33.0 16.5" stroke-width=".8"/><path d="M14.6 2.5 L14.6 12.2 L14.5 21.5" stroke-width=".8"/><path d="M24.0 2.3 L24.1 12.1 L24.0 21.5" stroke-width=".8"/>',
};
const nbTbFormeSVG = k => `<svg viewBox="0 0 35 24" width="32" height="22" fill="none" stroke="currentColor" stroke-width="1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${NB_TB_FORMES[k] || ''}</svg>`;
function nbTbFormesHTML(cur) {
  return `<div class="nbtbformes">${NB_FORMES.map(([k, l]) => `<button type="button" class="nbtbforme${k === cur ? ' on' : ''}" data-nbms="forme:${k}" title="${esc(l)}" aria-label="${esc(l)}" aria-pressed="${k === cur}">${nbTbFormeSVG(k)}</button>`).join('')}</div>`;
}

/* ============ les pièces de la fenêtre ============ */
const nbTbF = (label, body, info) => `<div class="nbfield"><span class="k2">${label}${info ? nbI(info) : ''}</span>${body}</div>`;
const nbTbDates = L => [['cree', 'Créée le'], ['modif', 'Modifiée le'], ...nbLieuTypes(L).filter(t => t.kind === 'date' || t.kind === 'auto').map(t => [t.id, t.name])];
/* les étiquettes qui se rangent en groupes (une colonne, une barre de Répartition par valeur) */
const nbTbGroupT = L => nbLieuTypes(L).filter(t => NB_GROUPABLE.includes(t.kind) && (t.kind !== 'nombre' || nbNumGroupable(t)));
const nbTbHint = s => `<p class="hint">${s}</p>`;
/* les vignettes de contour et de fond (les dessins du menu de la note › Style), l'actuelle marquée d'un point */
function nbTbThumbs(sorte, cur) {
  const list = sorte === 'fond' ? Object.entries(FONDS).filter(([k]) => !['ecolier', 'ecolier-plume'].includes(k)) : [['aucun', 'Aucun'], ...Object.entries(CONTOURS)];
  return `<div class="nbthumbs">${list.map(([k, l]) => {
    const look = sorte === 'fond' ? { contour: 'trait', fond: k } : { contour: k === 'aucun' ? null : k, fond: 'aucun' };
    const pic = sorte === 'contour' && k === 'aucun' ? '<span class="mini nbmini0" style="width:34px;height:24px"></span>' : miniHTML(look, hash(k) % 31 + 7, 34, 24);
    return `<button type="button" class="nbthumb${k === cur ? ' on' : ''}" data-nbmlook="${sorte}:${sorte === 'contour' && k === 'aucun' ? '' : k}" title="${esc(l)}" aria-label="${esc(l)}" aria-pressed="${k === cur}">${pic}</button>`;
  }).join('')}</div>`;
}
const NB_TB_TAILLES = [['taille:grande', 'Grande'], ['taille:', 'Normale'], ['taille:petite', 'Petite'], ['taille:mini', 'Toute petite']];
const nbTbLim = m => m.limite === undefined ? ({ recent: 8, media: m.all ? null : 8 }[m.kind] ?? null) : m.limite;

/* ============ l'onglet Réglages : ce que le module montre ============ */
function nbTbReglages(m, L) {
  const f = m.forme || 'mosaique', h = [];
  if (NB_REGARD_MODS.includes(m.kind)) {
    m.regard = m.regard || {};
    h.push(nbTbF('Où chercher', nbFam([['scope:ici', L.node ? 'Ce chapitre' : 'Ce livre'], ...(L.node ? [['scope:livre', 'Tout le livre']] : []), ['scope:tous', 'Tous les livres']], 'data-nbms', v => v === 'scope:' + (m.scope || 'ici'))));
    h.push(`<div class="nbtbtiroirs">${nbRegardHTML(m.regard, { b: L.b, types: m.scope === 'tous' ? db.tagTypes.filter(t => !t.deleted) : nbLieuTypes(L), here: true }, nbModLead(m, L))}</div>`);
  }
  if (m.kind === 'pioche') h.push(nbTbF('Combien chaque jour', nbFam([['nb:1', 'Une'], ['nb:2', 'Deux'], ['nb:3', 'Trois']], 'data-nbms', v => v === 'nb:' + (m.nb || 1))));
  if (m.kind === 'repart') {
    const gt = nbTbGroupT(L), t = typeById(m.tag);
    h.push(nbTbF('L’étiquette', gt.length ? nbSel('data-nbms', gt.map(x => ['tag:' + x.id, x.name]), 'tag:' + (m.tag || ''), t ? {} : { label: 'Choisir' }) : nbTbHint('Il faut une étiquette Choix, Case à cocher ou un petit Nombre.')));
  }
  if (m.kind === 'pages') h.push(nbTbF('Combien', nbFam([3, 6, 10, 20].map(x => ['limite:' + x, String(x)]), 'data-nbms', v => v === 'limite:' + (m.limite || 6))));
  if (NB_MODNOTES.includes(m.kind) && !['calendrier', 'pixels', 'nombre'].includes(f)) {
    const ordre = m.ordre || (m.kind === 'pick' ? 'main' : 'recent');
    let o = nbSel('data-nbms', NB_ORDRES.filter(([k]) => k !== 'main' || m.kind === 'pick').map(([k, l]) => ['ordre:' + k, l]), 'ordre:' + ordre);
    if (ordre === 'date') o += nbSel('data-nbms', nbTbDates(L).map(([id, nm]) => ['ordreTag:' + id, nm]), 'ordreTag:' + (m.ordreTag || 'cree'));
    if (ordre === 'valeur') { const vt = nbLieuTypes(L).filter(t => [...NB_GROUPABLE, 'texte', 'date'].includes(t.kind)); o += vt.length ? nbSel('data-nbms', vt.map(t => ['ordreTag:' + t.id, t.name]), 'ordreTag:' + (m.ordreTag || ''), typeById(m.ordreTag) ? {} : { label: 'Choisir' }) : nbTbHint('Aucune étiquette ici.'); }
    h.push(nbTbF('Ordre des notes', `<div class="nbline">${o}</div>`));
    const lim = nbTbLim(m);
    h.push(nbTbF('Combien', `<div class="nbline nbtblim"><button type="button" class="famb" data-nbms="limite:" aria-current="${!lim}">Toutes</button><span class="nbtbou">ou</span><input class="nbnum${lim ? '' : ' off'}" data-nbtblim type="number" min="1" step="1" inputmode="numeric" value="${lim || ''}" placeholder="8" aria-label="Combien de notes"></div>`));
  }
  /* matin et soir : le soir, un autre module prend sa place */
  const others = nbGarde(L.key).filter(x => x.id !== m.id && !x.soir);
  h.push(nbTbF('Le soir, montrer à la place', nbSel('data-nbms', [['soir:', 'Rien'], ...others.map(x => ['soir:' + x.id, nbModTitle(x)])], 'soir:' + (m.soir || ''))));
  if (m.soir) h.push(nbTbF('Le soir commence à', nbSel('data-nbms', [16, 17, 18, 19, 20, 21].map(x => ['soirH:' + x, x + ' h']), 'soirH:' + (m.soirH || 18))));
  return h.join('');
}

/* ============ l'onglet Visuel : comment c'est dessiné ============ */
function nbTbVisuel(m, L) {
  const f = m.forme || 'mosaique', h = [], notes = NB_MODNOTES.includes(m.kind);
  if (notes) {
    h.push(nbTbF('Forme', nbTbFormesHTML(f)));
    if (f === 'colonnes') { const gt = nbTbGroupT(L); h.push(nbTbF('Une colonne par valeur de', gt.length ? nbSel('data-nbms', gt.map(t => ['groupTag:' + t.id, t.name]), 'groupTag:' + (m.groupTag || ''), typeById(m.groupTag) ? {} : { label: 'Choisir' }) : nbTbHint('Il faut une étiquette Choix, Case à cocher ou un petit Nombre.'))); }
    if (['calendrier', 'frise', 'pixels'].includes(f)) h.push(nbTbF('La date', nbSel('data-nbms', nbTbDates(L).map(([id, nm]) => ['dateSrc:' + id, nm]), 'dateSrc:' + (m.dateSrc || 'cree'))));
    if (f === 'pixels') h.push(nbTbF('L’encre de chaque jour', nbSel('data-nbms', [['pxTag:', 'Le nombre de notes'], ...nbLieuTypes(L).filter(t => (t.kind === 'nombre' && t.opts && t.opts.max != null && t.opts.max !== '') || nbChoixNum(t) || t.kind === 'case').map(t => ['pxTag:' + t.id, t.name])], 'pxTag:' + (m.pxTag || ''))));
  }
  /* l'allure d'un module, comme celle d'une note : un contour, un fond, des autocollants ; ou un style de l'Atelier */
  const lk = m.look || {}, fams = [['frequents', 'Les plus utilisés'], ...Object.entries(ENC_M.familles_autocollants)], fam = (nbPop && nbPop.stkFam) || 'frequents';
  const styles = (db.styles || []).filter(s => !s.deleted && s.bookId === L.b.id), k = (m.stickers || []).length;
  let a = nbTbF('Contour', nbTbThumbs('contour', lk.contour && CONTOURS[lk.contour] ? lk.contour : 'aucun'));
  a += nbTbF('Fond', nbTbThumbs('fond', lk.fond || 'aucun'));
  a += nbTbF(`Autocollants${k ? ` · ${k} posé${k > 1 ? 's' : ''} <button type="button" class="tlink" data-nbmstkclr>les retirer</button>` : ''}`, `${nbSel('data-nbmstkfam', fams, fam)}<div class="stkgrid nbmstkgrid">${stickerRowHTML('', fam, 'data-nbmstkadd')}</div>`);
  if (styles.length) a += nbTbF('Ou reprendre un style de l’Atelier', nbFam(styles.map(s => ['style:' + s.id, s.name]), 'data-nbmlook', () => false));
  h.push(nbTbF('L’allure', `<div class="nbtballure">${a}</div>`));
  if (notes || m.kind === 'pioche' || m.kind === 'pages') h.push(nbTbF('Taille des notes', nbNotch('data-nbms', NB_TB_TAILLES, 'taille:' + (m.taille || ''))));
  if (notes) {
    const r = (m.resume || []).map(id => typeById(id)).filter(Boolean), rest = nbLieuTypes(L).filter(t => !r.includes(t));
    h.push(nbTbF('Ligne de résumé', `<div class="nbchips2">${r.map(t => `<span class="nbchip2"><span>${esc(t.name)}</span><button type="button" class="x" data-nbtbresdel="${t.id}" aria-label="Retirer ${esc(t.name)}">✕</button></span>`).join('')}${r.length < 3 && rest.length ? nbSel('data-nbtbres', rest.map(t => [t.id, t.name]), '', { label: '', icon: '+', cls: 'nbtbplus', title: 'Ajouter une étiquette' }) : ''}</div>`,
      'Sous les notes, une ligne qui résume jusqu’à trois étiquettes : combien sont cochées, la moyenne d’un nombre, la prochaine date…'));
  }
  return h.join('');
}

/* ============ la fenêtre ============ */
nbModSetHTML = function (m, L) {
  const tab = (nbPop && nbPop.tbTab) || 'reglages';
  const info = NB_REGARD_MODS.includes(m.kind) && nbReadyR(m.regard) ? nbPhraseR(m.kind === 'filtre' ? 'Les notes' : nbModLead(m, L), m.regard) + '.' : '';
  return nbWinHTML(`Réglages de « ${nbModTitle(m)} »`, info, nbTabs('data-nbtbtab', [['reglages', 'Réglages'], ['visuel', 'Visuel']], tab), tab === 'visuel' ? nbTbVisuel(m, L) : nbTbReglages(m, L));
};
function nbTbFill(m) {
  if (!nbPop) return;
  if (NB_REGARD_MODS.includes(m.kind)) { m.regard = m.regard || {}; nbRegardBind(m.regard, () => nbModSetChanged(m)); }
  nbPopFill(nbModSetHTML(m, nbLieu()));
}
nbModSetOpen = function (anchor, m) {
  nbPopOpen(anchor, ''); nbPop.modset = m.id; nbPop.edit = null; nbPop.tbTab = 'reglages';
  nbPop.el.classList.add('nbtbwin');
  nbTbFill(m);
};
nbModSetChanged = function (m) {
  if (m.soirH != null) m.soirH = +m.soirH; if (m.nb != null) m.nb = +m.nb;
  persist(); nbRerender();
  const a = $(`[data-nbmset="${m.id}"]`, view); if (a && nbPop) nbPop.anchor = a;
  nbTbFill(m);
};
const nbTbMod = () => nbPop && nbPop.modset ? nbGarde(nbLieu().key).find(x => x.id === nbPop.modset) : null;
document.addEventListener('click', e => {
  let b;
  if ((b = e.target.closest('[data-nbmset]'))) { e.stopPropagation(); const m = nbGarde(nbLieu().key).find(x => x.id === b.dataset.nbmset); if (m) nbModSetOpen(b, m); return; }
  if (!nbPop || !nbPop.modset || !nbPop.el.contains(e.target)) return;
  const m = nbTbMod(); if (!m) return;
  if ((b = e.target.closest('[data-nbtbtab]'))) { e.stopPropagation(); nbSubClose(); nbPop.tbTab = b.dataset.nbtbtab; const s = $('.nbpopin', nbPop.el); if (s) s.scrollTop = 0; return nbTbFill(m); }
  if ((b = e.target.closest('[data-nbms]'))) {
    e.stopPropagation();
    const s = b.dataset.nbms, i = s.indexOf(':'), k = s.slice(0, i), v = s.slice(i + 1);
    m[k] = v === '' ? null : ['limite', 'nb', 'soirH'].includes(k) ? +v : v;
    if (k === 'ordre') m.ordreTag = null;
    if (k === 'soir' && !v) m.soirH = null;
    return nbModSetChanged(m);
  }
  if ((b = e.target.closest('[data-nbtbresdel]'))) { e.stopPropagation(); m.resume = (m.resume || []).filter(x => x !== b.dataset.nbtbresdel); return nbModSetChanged(m); }
  if ((b = e.target.closest('[data-nbtbres]'))) { e.stopPropagation(); const id = b.dataset.nbtbres; if (!(m.resume || []).includes(id)) m.resume = [...(m.resume || []), id].slice(-3); return nbModSetChanged(m); }
}, true);
/* Combien : une petite case où l'on écrit le nombre (vide = toutes) */
document.addEventListener('change', e => {
  if (!nbPop || !nbPop.modset || !e.target.matches || !e.target.matches('[data-nbtblim]')) return;
  const m = nbTbMod(); if (!m) return;
  const v = Math.round(+e.target.value); m.limite = e.target.value.trim() && v >= 1 ? v : null;
  nbModSetChanged(m);
});
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches && e.target.matches('[data-nbtblim]')) { e.preventDefault(); e.target.blur(); } });

/* les dessins (vignettes, autocollants) arrivent après coup : la fenêtre se redessine quand ils sont là */
const nbTbEncre0 = encreArrivee;
encreArrivee = function () {
  nbTbEncre0.apply(this, arguments);
  if (!nbPop || !nbPop.modset || nbPop.tbTab !== 'visuel') return;
  const m = nbTbMod(); if (m && $('.mini[data-wait], .nbmstkgrid .prev:empty:not(.matiere), .nbmstkgrid .prev.matiere:not([class*=" e"])', nbPop.el)) nbTbFill(m);
};

/* ============ + module : la liste flottante, chercher, un ⓘ par module ============ */
function nbTbInfo(k) {
  const L = nbLieu(), ici = L && L.node ? 'le chapitre' : 'le livre';
  return {
    sommaire: `Les chapitres et les pages, à toucher pour y aller.`, resume: `Quelques lignes : de quoi parle ${ici}.`, recent: 'Les notes modifiées dernièrement.', fav: 'Les notes favorites.',
    media: 'Les images, vocaux et fichiers des notes.', auj: 'Un petit calendrier : ce qui tombe le jour touché.', notes: 'Les notes qui suivent tes conditions.',
    repart: 'Combien de notes pour chaque valeur d’une étiquette.', pages: 'Les pages ouvertes dernièrement.', une: 'Une seule note, choisie à la main.',
    pick: 'Quelques notes choisies à la main.', pioche: 'Une à trois notes tirées au hasard chaque jour.', filtre: 'Une fois actif, tout le tableau de bord ne montre plus que ses notes.',
    bouge: 'Les notes qui ont changé de page cette semaine.', saison: 'La saison du moment, parmi les 72 du calendrier japonais.',
  }[k] || '';
}
function nbTbAddRows(q) {
  const L = nbLieu(), mods = nbGarde(L.key), have = k => mods.some(m => m.kind === k), nq = norm(String(q || '').trim());
  const ks = NB_MODS_ADD.filter(k => NB_MODS[k] && !(['sommaire', 'resume', 'recent', 'fav'].includes(k) && have(k)) && (!nq || norm(NB_MODS[k]).includes(nq)));
  return ks.length ? ks.map(k => `<div class="nbtbaddr"><button type="button" class="nbtbaddb" data-nbtbak="${k}">${esc(NB_MODS[k])}</button>${nbI(nbTbInfo(k))}</div>`).join('') : nbTbHint('Rien trouvé.');
}
const nbTbAddHTML = () => `<span class="k">Un module</span><label class="nbfindq nbtbaddq">${nbLoupeSVG()}<input type="search" data-nbtbaddq placeholder="chercher un module…" autocomplete="off" aria-label="Chercher un module"></label><div class="nbtbaddl">${nbTbAddRows('')}</div>`;
/* la deuxième étape : un nouveau pop-up à la place de la liste */
function nbTbAdd2HTML(k) {
  const L = nbLieu(), head = `<div class="nbtbadd2h"><span class="nbtbadd2t">${esc(NB_MODS[k])}</span>${nbI(nbTbInfo(k))}</div>`;
  if (k === 'repart') { const gt = nbTbGroupT(L); return head + nbTbF('L’étiquette', gt.length ? nbSel('data-nbtbrep', gt.map(t => [t.id, t.name]), '', { label: 'Choisir' }) : nbTbHint('Il faut une étiquette Choix, Case à cocher ou un petit Nombre.')); }
  return head + nbTbF('Lesquels', `<div class="famrow"><button type="button" class="famb" data-nbtbmed="0">Les derniers</button><button type="button" class="famb" data-nbtbmed="1">Tous</button></div>`);
}
function nbTbMenuOpen(anchor, html) {
  nbPopOpen(anchor, ''); nbPop.el.classList.add('nbtbmenu'); nbPopFill(html);
}
document.addEventListener('click', e => {
  let b;
  /* (organiser.js ouvre son ancien pop-up juste avant : on le remplace) */
  if ((b = e.target.closest('[data-nbaddmod]'))) {
    e.stopPropagation(); nbTbMenuOpen(b, nbTbAddHTML()); nbPop.tbadd = true;
    if (!isPhone()) setTimeout(() => { const i = nbPop && $('[data-nbtbaddq]', nbPop.el); if (i) i.focus(); }, 30);
    return;
  }
  if (!nbPop || !(nbPop.tbadd || nbPop.tbadd2) || !nbPop.el.contains(e.target)) return;
  if ((b = e.target.closest('[data-nbtbak]'))) {
    e.stopPropagation(); const k = b.dataset.nbtbak, anchor = nbPop.anchor;
    if (k === 'repart' || k === 'media') {
      nbTbMenuOpen(anchor, nbTbAdd2HTML(k)); nbPop.tbadd2 = k;
      if (k === 'repart') setTimeout(() => { const s = nbPop && $('.nbselb', nbPop.el); if (s) s.click(); }, 40);
      return;
    }
    return nbAddMod({ kind: k, ...(NB_REGARD_MODS.includes(k) ? { regard: {} } : {}), ...(k === 'pick' ? { ids: [] } : {}) });
  }
  if ((b = e.target.closest('[data-nbtbrep]'))) { e.stopPropagation(); return nbAddMod({ kind: 'repart', tag: b.dataset.nbtbrep }); }
  if ((b = e.target.closest('[data-nbtbmed]'))) { e.stopPropagation(); return nbAddMod({ kind: 'media', all: b.dataset.nbtbmed === '1' }); }
}, true);
document.addEventListener('input', e => {
  if (!nbPop || !nbPop.tbadd || !e.target.matches || !e.target.matches('[data-nbtbaddq]')) return;
  const l = $('.nbtbaddl', nbPop.el); if (l) l.innerHTML = nbTbAddRows(e.target.value);
  nbPopPlace();
});
document.addEventListener('keydown', e => {
  if (e.key !== 'Enter' || !nbPop || !nbPop.tbadd || !e.target.matches || !e.target.matches('[data-nbtbaddq]')) return;
  e.preventDefault(); const b = $('[data-nbtbak]', nbPop.el); if (b) b.click();
});

/* ============ « choisir » : Des notes choisies (chercher une note, les choisies gardent leur point) ============ */
nbPickHTML = function (modId, q) {
  const L = nbLieu(), m = nbGarde(L.key).find(x => x.id === modId); if (!m) return '';
  /* après un choix, la liste est redessinée : on garde ce qu'on avait écrit */
  const F = NB_FIND.nbtbpick; if (!q && F && nbPop && nbPop.pick === modId) q = F.o.q || '';
  return `<span class="k">Des notes choisies</span>${nbFindHTML('note', 'data-nbpick', { book: L.b.id, q: q || '', cur: m.ids || [], key: 'nbtbpick' })}`;
};
document.addEventListener('click', e => {
  const b = e.target.closest('[data-nbpickopen], [data-nbuneopen]'); if (!b || !nbPop) return;
  nbPop.el.classList.add('nbtbpick'); nbPopPlace();   /* (le pop-up vient d'être ouvert par organiser.js ou formes.js) */
  if (!isPhone()) setTimeout(() => { const i = nbPop && $('[data-nbfindq]', nbPop.el); if (i) i.focus(); }, 30);
}, true);

/* ============ le nom d'un module : toucher le nom le rend modifiable sur place ============ */
const nbTbTitle0 = nbModTitle;
nbModTitle = function (m) { return (m && m.nom) || nbTbTitle0(m); };
function nbTbCaret(el, x, y) {
  const r = document.caretRangeFromPoint ? document.caretRangeFromPoint(x, y) : null, s = getSelection();
  if (r && el.contains(r.startContainer)) { s.removeAllRanges(); s.addRange(r); return; }
  const rg = document.createRange(); rg.selectNodeContents(el); rg.collapse(false); s.removeAllRanges(); s.addRange(rg);
}
document.addEventListener('click', e => {
  const t = e.target.closest && e.target.closest('.nbmod[data-nbmod] > .nbmhead .nbmt'); if (!t || t.isContentEditable) return;
  if (state.view !== 'book' && state.view !== 'chap') return;
  e.stopPropagation();
  const id = t.closest('.nbmod').dataset.nbmod, m = nbGarde(nbLieu().key).find(x => x.id === id); if (!m) return;
  t.dataset.nbtbren = id; t.dataset.nbtbwas = t.textContent;
  t.contentEditable = 'true'; t.spellcheck = false; t.focus();
  nbTbCaret(t, e.clientX, e.clientY);
}, true);
document.addEventListener('keydown', e => {
  const t = e.target; if (!t.dataset || !t.dataset.nbtbren) return;
  if (e.key === 'Enter') { e.preventDefault(); t.blur(); }
  else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); t.textContent = t.dataset.nbtbwas; t.blur(); }
}, true);
document.addEventListener('focusout', e => {
  const t = e.target; if (!t.dataset || !t.dataset.nbtbren) return;
  const id = t.dataset.nbtbren, m = nbGarde(nbLieu().key).find(x => x.id === id);
  delete t.dataset.nbtbren; t.contentEditable = 'false';
  if (!m) return;
  const v = t.textContent.replace(/\s+/g, ' ').trim(), auto = nbTbTitle0(m), was = m.nom || null;
  if (!v || v === auto) delete m.nom; else m.nom = v;
  if ((m.nom || null) !== was) { persist(); }
  t.textContent = nbModTitle(m);
});

/* ============ sur le tableau de bord : le ⓘ du filtre, la petite barre des colonnes ============ */
const nbTbModHTML0 = nbModHTML;
nbModHTML = function (m, L) {
  const h = nbTbModHTML0(m, L);
  if (m.kind !== 'filtre' || !nbReadyR(m.regard)) return h;
  const i = `<span class="nbtbmi">${nbI(nbPhraseR('Les notes', m.regard) + '.')}</span>`;
  return h.replace(/(<span class="nbmt">[\s\S]*?<\/span>)/, (all) => all + i);
};

document.head.insertAdjacentHTML('beforeend', `<style id="nb-tableau">
/* la fenêtre d'un module (le cadre dessiné du pop-up, comme Réglages de la page) */
.pop.nbpop.nbtbwin { width: 372px; max-width: calc(100% - 24px); padding: 12px 16px 14px; }
.nbtbwin .nbpopin { max-height: min(78vh, 760px); }
.nbtbwin .nbwinb { gap: 16px; padding-top: 8px; }
.nbtbwin .nbwinh .nbi { margin-left: 4px; }
.nbtbwin .nbfield { gap: 7px; }
.nbtbwin .famrow { gap: 4px 14px; }
.nbtbwin .nbline { gap: 6px 10px; }
.nbtbtiroirs { display: grid; gap: 16px; }
.nbtbtiroirs .nbtiroir { gap: 7px; }
.nbtbformes { display: flex; flex-wrap: wrap; gap: 4px 3px; }
.nbtbforme { position: relative; display: inline-flex; padding: 3px 3px 8px; opacity: .45; }
.nbtbforme:hover { opacity: .8; }
.nbtbforme.on { opacity: 1; }
.nbtbforme.on::after { content: ''; position: absolute; left: 50%; bottom: 0; width: 22px; height: 1px; margin-left: -11px; background: currentColor; }
.nbtbforme svg { display: block; overflow: visible; }
.nbtblim .nbtbou { font-size: 14px; opacity: .5; }
.nbtblim .nbnum { font-size: 15px; width: 2.6em; }
.nbtblim .nbnum.off { opacity: .45; }
.nbtblim .nbnum::-webkit-inner-spin-button, .nbtblim .nbnum::-webkit-outer-spin-button { -webkit-appearance: none; margin: 0; }
.nbtblim .nbnum { -moz-appearance: textfield; }
.nbtballure { display: grid; gap: 14px; padding: 4px 0 2px 12px; border-left: 1px solid color-mix(in srgb, currentColor 22%, transparent); }
.nbtballure .nbthumbs { gap: 4px 4px; }
.nbtballure .nbmstkgrid { margin-top: 4px; }
.nbtbwin .nbnotch { width: 100%; max-width: 300px; }
.nbsel.nbtbplus .nbselb { background: none; padding: 0 4px; font-size: 18px; line-height: 1; opacity: .55; gap: 0; }
.nbsel.nbtbplus .nbselb:hover { opacity: 1; }
.nbsel.nbtbplus .nbsell, .nbsel.nbtbplus .nbchev { display: none; }
/* + module : l'habit des menus déroulants */
.pop.nbpop.nbtbmenu { width: 260px; max-width: calc(100% - 24px); padding: 12px 8px 8px; border-radius: 9px; background: color-mix(in srgb, var(--paper) 90%, var(--ink)); box-shadow: 0 10px 30px rgba(0,0,0,.35); }
.pop.nbpop.nbtbmenu > svg.inkf { display: none; }
.nbtbmenu .nbpopin { gap: 6px; -webkit-mask-image: none; mask-image: none; padding-bottom: 0; max-height: min(70vh, 560px); }
.nbtbmenu .nbpopin > .k { padding: 0 6px; font-size: 9.5px; }
.nbtbaddq { margin: 0 0 2px; background: color-mix(in srgb, currentColor 9%, transparent); }
.nbtbaddl { display: grid; gap: 1px; }
.nbtbaddr { display: flex; align-items: center; gap: 6px; border-radius: 5px; padding: 0 4px 0 0; }
.nbtbaddr:hover { background: color-mix(in srgb, var(--ink) 8%, transparent); }
.nbtbaddb { flex: 1; min-width: 0; text-align: left; padding: 5px 8px; font-size: 15px; }
.nbtbaddr .nbi { opacity: .35; }
.nbtbaddr:hover .nbi { opacity: .7; }
.nbtbadd2h { display: flex; align-items: center; gap: 4px; padding: 0 6px; }
.nbtbadd2t { font-family: var(--f-title); font-size: 19px; }
.nbtbmenu .nbfield { padding: 4px 6px 6px; gap: 7px; }
/* « choisir » */
.pop.nbpop.nbtbpick { width: 372px; max-width: calc(100% - 24px); }
.nbtbpick .nbfindres .nbfindk { margin: 8px 0 3px; }
.nbtbpick .nbfindr { display: grid; gap: 1px; padding: 4px 2px 5px 15px; opacity: .78; }
.nbtbpick .nbfindr.on, .nbtbpick .nbfindr:hover { opacity: 1; }
.nbtbpick .nbfindr .t { font-style: normal; font-weight: 400; font-size: 15px; }
.nbtbpick .nbfindr .w { font-size: 8.5px; }
.nbtbpick .nbfindr .nbdot { position: absolute; left: 3px; top: 10px; }
/* le module Un filtre : le ⓘ de sa phrase, à côté du titre */
.nbmhead .nbtbmi { display: inline-flex; align-self: center; margin-left: -6px; }
.nbmhead .nbtbmi .nbi { opacity: .6; }
.nbmhead .nbmt[contenteditable="true"] { outline: none; cursor: text; min-width: 3em; }
.nbmhead .nbmt { cursor: text; }
/* Taille des notes : Grande (les autres : modules.js) */
.nbmod.nbt-grande .nbmbody .mosaic, .nbmod.nbt-grande .nbune { zoom: 1.2; }
.nbmod.nbt-grande .nbmbody .nbliste, .nbmod.nbt-grande .nbmbody .nbcols, .nbmod.nbt-grande .nbmbody .nbtab, .nbmod.nbt-grande .nbmbody .nbfrise { zoom: 1.15; }
.nbmod.nbt-petite .nbmbody .nbliste, .nbmod.nbt-petite .nbmbody .nbcols, .nbmod.nbt-petite .nbmbody .nbtab, .nbmod.nbt-petite .nbmbody .nbfrise { zoom: .88; }
.nbmod.nbt-mini .nbmbody .nbliste, .nbmod.nbt-mini .nbmbody .nbcols, .nbmod.nbt-mini .nbmbody .nbtab, .nbmod.nbt-mini .nbmbody .nbfrise { zoom: .76; }
/* les colonnes : une petite barre épaisse en haut de chacune, puis son titre */
.nbcol .k2::before { content: ''; display: block; width: 100%; max-width: 64px; height: 3px; border-radius: 1px; background: currentColor; opacity: .9; margin-bottom: 7px; }
</style>`);
