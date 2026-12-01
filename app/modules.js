/* Grimoire Ink Notebook — d'autres modules et l'allure des tableaux de bord (chargé après pages.js).
   - Aujourd'hui (un petit calendrier ; ce qui tombe le jour touché ; hier, en pâle, ce qui reste à cocher ; ce jour-là, les années passées) ;
   - la pioche (1 à 3 notes tirées chaque jour ; « plus souvent » / « moins souvent » : note.pioche, de 0 à 4) ;
   - la micro-saison (les 72 du calendrier japonais) ; Ce qui a bougé (les passages de la semaine) ;
   - le filtre (un module : quand il est actif, tout le tableau de bord se resserre sur sa phrase) ;
   - matin et soir (m.soir : le module montré à sa place le soir, m.soirH : à partir de quelle heure) ;
   - les modules proposés, en mode « arranger » (db.gardeNon[endroit] : ce qu'on a refusé) ;
   - l'allure : titres à la main, largeurs dessinées, styles (m.style), taille des notes (m.taille), ligne de résumé (m.resume). */
/* global db, state, persist, toast, esc, $, $$, view, uid, hash, typeById, nodeById, kindOf, noteHTML, S, FILL, handLine, handRect, handBlob,
   handCircle, ro, drawFrame, inkLayers, stickersHTML, styleById, GNAME, nbPop, nbPopOpen, nbPopClose, nbRerender, nbArrange, nbGarde, nbLieu,
   nbLieuNotes, nbLieuTypes, nbWhere, nbModBase, nbModAll, nbFam, nbTitle, nbLi, nbISO, nbParseDay, NB_CAL, NB_MOIS, nbReadyR, nbMatchR,
   nbPhraseR, nbRegardHTML, nbAfterGarde, nbModSetHTML, nbModLead, nbResumeHTML, nbDayList, fmtDay */

/* ============ la micro-saison ============ */
const NB_SAISONS = [['01-05', 'Le persil d’eau pousse'], ['01-10', 'Les sources se remettent à couler'], ['01-15', 'Les faisans commencent à chanter'], ['01-20', 'Les pétasites fleurissent'],
  ['01-25', 'La glace s’épaissit sur les torrents'], ['01-30', 'Les poules commencent à couver'], ['02-04', 'Le vent d’est fait fondre la glace'], ['02-09', 'Les fauvettes chantent dans les montagnes'],
  ['02-14', 'Les poissons sortent de sous la glace'], ['02-19', 'La pluie humecte la terre'], ['02-24', 'La brume commence à s’étirer'], ['03-01', 'Les herbes et les arbres bourgeonnent'],
  ['03-06', 'Les insectes endormis ouvrent leurs portes'], ['03-11', 'Les pêchers commencent à fleurir'], ['03-16', 'Les chenilles deviennent papillons'], ['03-21', 'Les moineaux commencent leur nid'],
  ['03-26', 'Les cerisiers commencent à fleurir'], ['03-31', 'Le tonnerre élève la voix'], ['04-05', 'Les hirondelles reviennent'], ['04-10', 'Les oies sauvages partent vers le nord'],
  ['04-15', 'Le premier arc-en-ciel'], ['04-20', 'Les premiers roseaux sortent'], ['04-25', 'Fin du givre, le riz germe'], ['04-30', 'Les pivoines fleurissent'],
  ['05-05', 'Les grenouilles commencent à chanter'], ['05-10', 'Les vers de terre remontent'], ['05-15', 'Les pousses de bambou sortent'], ['05-21', 'Les vers à soie se mettent à manger le mûrier'],
  ['05-26', 'Le carthame fleurit'], ['05-31', 'Le blé est mûr'], ['06-06', 'Les mantes religieuses éclosent'], ['06-11', 'Les lucioles montent des herbes humides'],
  ['06-16', 'Les prunes jaunissent'], ['06-21', 'La brunelle se fane'], ['06-26', 'Les iris fleurissent'], ['07-01', 'La pinellie pousse'],
  ['07-07', 'Les vents chauds arrivent'], ['07-12', 'Les lotus commencent à s’ouvrir'], ['07-17', 'Les jeunes faucons apprennent à voler'], ['07-23', 'Les paulownias forment leurs graines'],
  ['07-28', 'La terre est moite, l’air est lourd'], ['08-02', 'De grosses pluies tombent par moments'], ['08-07', 'Les vents frais arrivent'], ['08-12', 'Les cigales du soir chantent'],
  ['08-17', 'Le brouillard épais s’installe'], ['08-23', 'Les capsules de coton s’ouvrent'], ['08-28', 'La chaleur s’apaise enfin'], ['09-02', 'Le riz mûrit'],
  ['09-07', 'La rosée blanchit les herbes'], ['09-12', 'Les bergeronnettes chantent'], ['09-17', 'Les hirondelles s’en vont'], ['09-23', 'Le tonnerre se tait'],
  ['09-28', 'Les insectes ferment leurs portes'], ['10-03', 'On assèche les rizières'], ['10-08', 'Les oies sauvages reviennent'], ['10-13', 'Les chrysanthèmes fleurissent'],
  ['10-18', 'Les grillons chantent près de la porte'], ['10-23', 'Les premières gelées'], ['10-28', 'De petites pluies passent'], ['11-02', 'Les érables et le lierre jaunissent'],
  ['11-07', 'Les camélias commencent à fleurir'], ['11-12', 'La terre commence à geler'], ['11-17', 'Les narcisses fleurissent'], ['11-22', 'L’arc-en-ciel se cache'],
  ['11-27', 'Le vent du nord emporte les feuilles'], ['12-02', 'Les mandarines jaunissent'], ['12-07', 'Le ciel se ferme, l’hiver s’installe'], ['12-12', 'Les ours entrent dans leur tanière'],
  ['12-16', 'Les saumons se rassemblent'], ['12-21', 'La brunelle germe'], ['12-26', 'Les cerfs perdent leurs bois'], ['12-31', 'Le blé pousse sous la neige']];
function nbSaison(d = new Date()) {
  const md = nbISO(d).slice(5); let i = NB_SAISONS.length - 1;
  for (let k = 0; k < NB_SAISONS.length; k++) if (NB_SAISONS[k][0] <= md) i = k;
  const [start, nom] = NB_SAISONS[i], next = NB_SAISONS[(i + 1) % NB_SAISONS.length][0];
  const y = d.getFullYear(), sY = start > md ? y - 1 : y, nY = next <= start ? sY + 1 : sY;
  const a = new Date(`${sY}-${start}T12:00`), b = new Date(`${nY}-${next}T12:00`); b.setDate(b.getDate() - 1);
  const f = x => x.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });
  return { nom, de: f(a), a: f(b) };
}
const nbSaisonHTML = () => { const s = nbSaison(); return `<div class="nbsaison"><span class="s">${esc(s.nom)}</span><span class="d">du ${esc(s.de)} au ${esc(s.a)}</span></div>`; };

/* ============ Aujourd'hui ============ */
const nbOnDay = (n, day) => (n.tagv || []).some(tg => { const t = tg.t && typeById(tg.t), v = tg.v; if (!t || t.kind !== 'date' || !v || !v.d) return false; return v.d === day || (!!v.d2 && v.d <= day && day <= v.d2); });
function nbAujHTML(m, L) {
  const st = NB_CAL[m.id] || (NB_CAL[m.id] = {}), now = new Date(), today = nbISO(now), sel = st.sel || today, all = nbModBase(m, L);
  const y = st.y ?? now.getFullYear(), mo = st.mo ?? now.getMonth(), lead = (new Date(y, mo, 1).getDay() + 6) % 7, days = new Date(y, mo + 1, 0).getDate();
  let g = ['L', 'M', 'M', 'J', 'V', 'S', 'D'].map(d => `<span class="cw">${d}</span>`).join('') + '<span></span>'.repeat(lead);
  for (let d = 1; d <= days; d++) { const iso = nbISO(new Date(y, mo, d)), k = all.some(n => nbOnDay(n, iso)); g += `<button class="cd${iso === today ? ' today' : ''}${iso === sel ? ' sel' : ''}" data-nbday="${m.id}:${iso}">${d}${k ? '<i>•</i>' : ''}</button>`; }
  const ns = all.filter(n => nbOnDay(n, sel));
  let h = `<div class="nbauj"><div class="k-cal nbcal nbcalmini"><div class="calh"><button data-nbnav="${m.id}:-1" aria-label="Mois précédent">‹</button><span>${NB_MOIS[mo]} ${y}</span><button data-nbnav="${m.id}:1" aria-label="Mois suivant">›</button></div><div class="calg">${g}</div></div>
    <div class="nbaujl"><span class="k2">${sel === today ? 'Aujourd’hui' : esc(fmtDay(sel))}</span>${ns.length ? `<div class="nbliste">${ns.map(nbLi).join('')}</div>` : '<p class="hint">Rien ce jour-là.</p>'}`;
  if (sel === today) {
    const hier = new Date(now); hier.setDate(now.getDate() - 1); const hi = nbISO(hier);
    const ouvertes = all.filter(n => nbOnDay(n, hi) && (n.tagv || []).some(tg => { const t = tg.t && typeById(tg.t); return t && t.kind === 'case' && !tg.v; }));
    if (ouvertes.length) h += `<div class="nbpale"><span class="k2">Hier, encore ouvertes</span><div class="nbliste">${ouvertes.map(nbLi).join('')}</div></div>`;
  }
  const md = sel.slice(5), yr = +sel.slice(0, 4);
  const avant = all.filter(n => { const c = nbISO(new Date(n.createdAt)); if (c.slice(5) === md && +c.slice(0, 4) < yr) return true; return (n.tagv || []).some(tg => { const t = tg.t && typeById(tg.t); return t && t.kind === 'date' && tg.v && tg.v.d && tg.v.d.slice(5) === md && +tg.v.d.slice(0, 4) < yr; }); });
  if (avant.length) h += `<div class="nbcejour"><span class="k2">Ce jour-là, les années passées</span><div class="nbliste">${avant.map(n => `<button class="nbli" data-goref="note:${n.id}"><span class="t">${esc(nbTitle(n))}</span><span class="w">${new Date(n.createdAt).getFullYear()}</span></button>`).join('')}</div></div>`;
  return h + '</div></div>';
}

/* ============ la pioche ============ */
function nbPiochePicks(m, L) {
  let pool = nbModBase(m, L); const ctx = L.node ? { node: L.node } : { book: L.b };
  if (nbReadyR(m.regard)) pool = pool.filter(n => nbMatchR(n, m.regard, ctx));
  pool = pool.filter(n => (n.pioche ?? 1) > 0);
  const d = nbISO(new Date()) + m.id, k = Math.max(1, Math.min(3, +m.nb || 1));
  return pool.map(n => { const u = ((hash(n.id + d) % 99991) + 1) / 99993; return { n, key: Math.pow(u, 1 / (n.pioche ?? 1)) }; }).sort((a, b) => b.key - a.key).slice(0, k).map(x => x.n);
}
function nbPiocheHTML(m, L) {
  const ps = nbPiochePicks(m, L); if (!ps.length) return '<p class="hint">Rien à piocher ici pour l’instant.</p>';
  return `<div class="nbpioche">${ps.map((n, i) => `<div class="nbpick1"><div class="nbune">${noteHTML(n, { idx: i, src: nbWhere(n) })}</div><div class="nbpiob"><button class="tlink" data-nbpioche="${n.id}:+">plus souvent</button><button class="tlink" data-nbpioche="${n.id}:-">moins souvent</button></div></div>`).join('')}</div>`;
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-nbpioche]'); if (!b) return;
  e.stopPropagation(); const [id, s] = b.dataset.nbpioche.split(':'), n = db.notes.find(x => x.id === id); if (!n) return;
  const w = n.pioche ?? 1; n.pioche = s === '+' ? Math.min(4, w * 2) : (w / 2 < .3 ? 0 : w / 2); persist();
  toast(s === '+' ? 'Elle reviendra plus souvent.' : n.pioche ? 'Elle reviendra moins souvent.' : 'Elle ne reviendra plus dans la pioche.');
}, true);

/* ============ Ce qui a bougé ============ */
function nbBougeHTML(m, L) {
  const since = Date.now() - 7 * 864e5, pages = new Set(), by = {};
  nbLieuNotes(L).concat(db.notes.filter(n => !n.deleted && !n.pageId && n.bookId === L.b.id)).forEach(n => (n.passages || []).forEach(p => { if (Date.parse(p.t) >= since) { by[p.p] = (by[p.p] || new Set()).add(n.id); pages.add(p.p); } }));
  const rows = [...pages].map(id => ({ p: nodeById(id), k: by[id].size })).filter(x => x.p && !x.p.deleted).sort((a, b) => b.k - a.k);
  if (!rows.length) return '<p class="hint">Rien n’a bougé cette semaine.</p>';
  const first = rows[0], rest = rows.slice(1);
  return `<p class="nbbouge">Cette semaine, ${first.k > 1 ? first.k + ' notes sont passées' : 'une note est passée'} dans <button class="tref" data-goref="page:${first.p.id}">${esc(first.p.title || 'Page sans nom')}</button>${rest.map(x => `, ${x.k} dans <button class="tref" data-goref="page:${x.p.id}">${esc(x.p.title || 'Page sans nom')}</button>`).join('')}.</p>`;
}

/* ============ le filtre (un module) ============ */
function nbFiltreHTML(m, L) {
  if (!nbReadyR(m.regard)) return '<p class="hint">Écris sa phrase dans les réglages du module (en arrangeant).</p>';
  return `<div class="nbfiltrem"><p class="nbphrase">${esc(nbPhraseR('Les notes', m.regard))}</p><button class="famb" data-nbfiltre="${m.id}" aria-current="${!!m.actif}">${m.actif ? 'Ne plus filtrer' : 'Filtrer le tableau de bord'}</button></div>`;
}
document.addEventListener('click', e => { const b = e.target.closest('[data-nbfiltre]'); if (!b) return; e.stopPropagation(); const m = nbGarde(nbLieu().key).find(x => x.id === b.dataset.nbfiltre); if (m) { m.actif = !m.actif; persist(); nbRerender(); } }, true);
/* tous les modules se resserrent sur les filtres actifs */
const nbModAll0 = nbModAll;
nbModAll = function (m, L) {
  let all = nbModAll0(m, L); const ctx = L.node ? { node: L.node } : { book: L.b };
  nbGarde(L.key).filter(x => x.kind === 'filtre' && x.actif && x.id !== m.id && nbReadyR(x.regard)).forEach(x => { all = all.filter(n => nbMatchR(n, x.regard, ctx)); });
  return all;
};

/* ============ le corps des nouveaux modules, la ligne de résumé ============ */
const nbBody0 = nbModFormBody;
nbModFormBody = function (m, L) {
  let h;
  if (m.kind === 'auj') h = nbAujHTML(m, L);
  else if (m.kind === 'pioche') h = nbPiocheHTML(m, L);
  else if (m.kind === 'saison') h = nbSaisonHTML();
  else if (m.kind === 'bouge') h = nbBougeHTML(m, L);
  else if (m.kind === 'filtre') h = nbFiltreHTML(m, L);
  else h = nbBody0(m, L);
  if (m.resume && m.resume.length && ['recent', 'fav', 'type', 'media', 'tag', 'pick', 'notes'].includes(m.kind)) h += nbResumeHTML(nbModAll(m, L), m.resume, hash(m.id));
  return h;
};
Object.assign(NB_MODS, { auj: 'Aujourd’hui', pioche: 'La pioche', saison: 'La micro-saison', bouge: 'Ce qui a bougé', filtre: 'Un filtre' });
NB_MODS_ADD.splice(NB_MODS_ADD.indexOf('notes'), 0, 'auj');
NB_MODS_ADD.push('pioche', 'filtre', 'bouge', 'saison');
const nbTitle0 = nbModTitle;
nbModTitle = function (m) {
  if (m.kind === 'pioche') return 'La pioche';
  if (m.kind === 'filtre') return nbReadyR(m.regard) ? 'Filtre · ' + nbShortR(m.regard) : 'Un filtre';
  if (m.kind === 'saison') return 'La saison';
  return nbTitle0(m);
};

/* ============ les réglages : regard des nouveaux modules, style, taille, résumé, matin et soir ============ */
const NB_REGARD_MODS = ['notes', 'filtre', 'pioche'];
const nbSet0 = nbModSetHTML;
nbModSetHTML = function (m, L) {
  let h;
  if (NB_REGARD_MODS.includes(m.kind) && m.kind !== 'notes') {
    m.regard = m.regard || {};
    h = `<span class="k">${esc(nbModTitle(m))}</span><span class="k2">Où chercher</span>${nbFam([['scope:ici', L.node ? 'Ce chapitre' : 'Ce livre'], ...(L.node ? [['scope:livre', 'Tout le livre']] : []), ['scope:tous', 'Tous les livres']], 'data-nbms', v => v === 'scope:' + (m.scope || 'ici'))}`;
    h += nbRegardHTML(m.regard, { b: L.b, types: m.scope === 'tous' ? db.tagTypes.filter(t => !t.deleted) : nbLieuTypes(L), here: true }, nbModLead(m, L));
    if (m.kind === 'pioche') h += `<span class="k2">Combien chaque jour</span>${nbFam([['nb:1', 'Une'], ['nb:2', 'Deux'], ['nb:3', 'Trois']], 'data-nbms', v => v === 'nb:' + (m.nb || 1))}`;
  } else h = nbSet0(m, L);
  const L2 = L, styles = (db.styles || []).filter(s => !s.deleted && s.bookId === L2.b.id), others = nbGarde(L2.key).filter(x => x.id !== m.id && !x.soir);
  h += `<span class="k">L’allure</span>`;
  /* l'allure d'un module, comme celle d'une note : un contour, un fond, des autocollants ; chacun au choix, ou rien */
  const lk = m.look || {}, fams = [['frequents', 'Les plus utilisés'], ...Object.entries(ENC_M.familles_autocollants)], fam = (nbPop && nbPop.stkFam) || 'frequents';
  h += `<span class="k2">Contour</span>${nbFam([['contour:', 'Aucun'], ...Object.entries(CONTOURS).map(([k, l]) => ['contour:' + k, l])], 'data-nbmlook', v => v === 'contour:' + (lk.contour || ''))}
    <span class="k2">Fond</span>${nbFam([['fond:', 'Aucun'], ...Object.entries(FONDS).filter(([k]) => !['aucun', 'ecolier', 'ecolier-plume'].includes(k)).map(([k, l]) => ['fond:' + k, l])], 'data-nbmlook', v => v === 'fond:' + (lk.fond && lk.fond !== 'aucun' ? lk.fond : ''))}
    <span class="k2">Autocollants${(m.stickers || []).length ? ` · ${m.stickers.length} posé${m.stickers.length > 1 ? 's' : ''} <button class="tlink" data-nbmstkclr>les retirer</button>` : ''}</span>
    <div class="famrow">${fams.map(([k, l]) => `<button class="famb" data-nbmstkfam="${k}" aria-current="${fam === k}">${esc(l)}</button>`).join('')}</div><div class="stkgrid nbmstkgrid">${stickerRowHTML('', fam, 'data-nbmstkadd')}</div>`;
  if (styles.length) h += `<span class="k2">Ou reprendre un style de l’Atelier</span>${nbFam(styles.map(s => ['style:' + s.id, s.name]), 'data-nbmlook', v => false)}`;
  if (['recent', 'fav', 'type', 'media', 'tag', 'pick', 'notes', 'une', 'pioche'].includes(m.kind)) {
    h += `<span class="k2">Taille des notes</span>${nbFam([['taille:', 'Normale'], ['taille:petite', 'Petite'], ['taille:mini', 'Toute petite']], 'data-nbms', v => v === 'taille:' + (m.taille || ''))}`;
    if (m.kind !== 'une' && m.kind !== 'pioche') h += `<span class="k2">Ligne de résumé</span><div class="famrow">${nbLieuTypes(L2).map(t => `<button class="famb" data-nbmres="${t.id}" aria-current="${(m.resume || []).includes(t.id)}">${esc(t.name)}</button>`).join('') || '<span class="hint">Aucune étiquette ici.</span>'}</div>`;
  }
  if (others.length) {
    h += `<span class="k2">Le soir, montrer à la place</span>${nbFam([['soir:', 'Rien'], ...others.map(x => ['soir:' + x.id, nbModTitle(x)])], 'data-nbms', v => v === 'soir:' + (m.soir || ''))}`;
    if (m.soir) h += `<span class="k2">Le soir commence à</span>${nbFam([16, 17, 18, 19, 20, 21].map(x => ['soirH:' + x, x + ' h']), 'data-nbms', v => v === 'soirH:' + (m.soirH || 18))}`;
  }
  return h;
};
document.addEventListener('click', e => {
  const b = e.target.closest('[data-nbmres]'); if (!b || !nbPop || !nbPop.modset) return;
  e.stopPropagation(); const m = nbGarde(nbLieu().key).find(x => x.id === nbPop.modset); if (!m) return;
  const id = b.dataset.nbmres, r = m.resume || []; m.resume = r.includes(id) ? r.filter(x => x !== id) : [...r, id].slice(-3); nbModSetChanged(m);
}, true);
/* le réglage soirH est un nombre ; les modules à regard reçoivent leur phrase */
const nbSetOpen0 = nbModSetOpen;
nbModSetOpen = function (anchor, m) { if (NB_REGARD_MODS.includes(m.kind) && m.kind !== 'notes') { const L = nbLieu(); nbPopOpen(anchor, ''); nbPop.modset = m.id; nbPop.edit = null; m.regard = m.regard || {}; nbRegardBind(m.regard, () => nbModSetChanged(m)); nbPopFill(nbModSetHTML(m, L)); return; } nbSetOpen0(anchor, m); };
const nbSetChanged0 = nbModSetChanged;
nbModSetChanged = function (m) { if (m.soirH != null) m.soirH = +m.soirH; if (m.nb != null) m.nb = +m.nb; if (NB_REGARD_MODS.includes(m.kind) && m.kind !== 'notes') { persist(); nbRerender(); const a = $(`[data-nbmset="${m.id}"]`, view); if (a && nbPop) nbPop.anchor = a; if (nbPop) { nbRegardBind(m.regard, () => nbModSetChanged(m)); nbPopFill(nbModSetHTML(m, nbLieu())); } return; } nbSetChanged0(m); };

/* ============ matin et soir : le soir, un module prend la place d'un autre ============ */
function nbModsVisibles(mods) {
  if (nbArrange) return mods;
  const h = new Date().getHours(), partners = new Set(mods.filter(m => m.soir).map(m => m.soir));
  return mods.filter(m => !partners.has(m.id)).map(m => {
    if (!m.soir) return m;
    const p = mods.find(x => x.id === m.soir), soir = h >= (m.soirH || 18) || h < 4;
    return soir && p ? Object.assign(Object.create(p), { span: m.span }) : m;
  });
}

/* ============ les modules proposés (en arrangeant seulement) ============ */
function nbSuggestHTML(L) {
  db.gardeNon = db.gardeNon || {};
  const non = db.gardeNon[L.key] || [], mods = nbGarde(L.key), ns = nbLieuNotes(L), out = [];
  const has = k => mods.some(m => m.kind === 'media' || (m.regard && JSON.stringify(m.regard).includes(`"val":"${k}"`)));
  [['vocal', 'Des vocaux ici'], ['sketch', 'Des dessins ici'], ['image', 'Des images ici']].forEach(([k, l]) => { if (!non.includes(k) && ns.some(n => kindOf(n) === k) && !has(k)) out.push([k, l + ' : un module pour eux ?']); });
  const dt = nbLieuTypes(L).find(t => t.kind === 'date');
  if (dt && !non.includes('cal') && !mods.some(m => m.forme === 'calendrier' || m.kind === 'auj')) out.push(['cal', `Une étiquette « ${dt.name} » : un calendrier ?`]);
  return out.length ? `<div class="nbsuggest">${out.map(([k, l]) => `<p>${esc(l)} <button class="tlink" data-nbsugg="${k}:1">oui</button> · <button class="tlink" data-nbsugg="${k}:0">non</button></p>`).join('')}</div>` : '';
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-nbsugg]'); if (!b) return;
  e.stopPropagation(); const [k, ok] = b.dataset.nbsugg.split(':'), L = nbLieu(); db.gardeNon = db.gardeNon || {};
  if (ok === '1') {
    if (k === 'cal') { const dt = nbLieuTypes(L).find(t => t.kind === 'date'); nbGarde(L.key).push({ id: uid('md'), kind: 'notes', span: 3, regard: {}, forme: 'calendrier', dateSrc: dt && dt.id }); }
    else nbGarde(L.key).push({ id: uid('md'), kind: 'notes', span: 3, regard: { tiroirs: { toutes: [{ k: 'type', val: k }], une: [], aucune: [] } } });
  } else db.gardeNon[L.key] = [...(db.gardeNon[L.key] || []), k];
  persist(); nbRerender();
}, true);

/* ============ l'allure : largeurs dessinées, styles, après le rendu ============ */
function nbSpanSVG(s) {
  const o = { amp: .3, bow: .4, over: .4 };
  let out = handRect(24, 8, 70 + s, o).map(d => S(d, .8, .45)).join('');
  out += FILL(handBlob(Math.max(3, 24 * s / 6 - 2), 5, 80 + s, .4, 1.5, 1.5), .85);
  return `<svg class="nbspan" viewBox="-1 -1 26 10" aria-hidden="true">${out}</svg>`;
}
const nbHasLook = m => !!(m.style || (m.look && ((m.look.contour && CONTOURS[m.look.contour]) || (m.look.fond && m.look.fond !== 'aucun'))) || (m.stickers && m.stickers.length));
function nbModLook(m) { if (m.look || m.stickers) return { look: { contour: (m.look || {}).contour || null, fond: (m.look || {}).fond || 'aucun' }, stickers: m.stickers || [] }; const st = m.style && styleById(m.style); return st ? { look: st.look, stickers: st.stickers || [] } : null; }
function nbModStyle(el, tries = 0) {
  const m = nbGarde(nbLieu().key).find(x => x.id === el.dataset.nbmod), st = m && nbModLook(m); if (!st) return;
  const w = el.offsetWidth, h = el.offsetHeight; if (!w || !h) return;
  let ink = $(':scope > .nbmink', el); if (!ink) { el.insertAdjacentHTML('afterbegin', `<div class="nbmink inkl"></div><div class="stks nbmstk"></div>`); ink = $(':scope > .nbmink', el); }
  const html = inkLayers(st.look, w + 24, h + 24, hash(el.dataset.nbmod));
  if (html === null) { if (tries < 8) setTimeout(() => nbModStyle(el, tries + 1), 250); return; }
  ink.innerHTML = html;
  $(':scope > .nbmstk', el).innerHTML = stickersHTML({ stickers: st.stickers || [] }, false);
  if ((st.stickers || []).some(x => !paquet(`stk-${x.id}.json`)) && tries < 8) setTimeout(() => nbModStyle(el, tries + 1), 300);
}
/* les gestes de l'allure d'un module */
document.addEventListener('click', e => {
  if (!nbPop || !nbPop.modset || !nbPop.el.contains(e.target)) return;
  const b = e.target.closest('[data-nbmlook], [data-nbmstkfam], [data-nbmstkadd], [data-nbmstkclr]'); if (!b) return;
  e.stopPropagation();
  const m = nbGarde(nbLieu().key).find(x => x.id === nbPop.modset); if (!m) return;
  const d = b.dataset;
  if (d.nbmstkfam) { nbPop.stkFam = d.nbmstkfam; return nbModSetChanged(m); }
  if (d.nbmstkclr != null) m.stickers = [];
  else if (d.nbmstkadd) {
    const a = ENC_M.autocollants[d.nbmstkadd]; if (!a) return;
    const k = (m.stickers || []).length, spots = [[90, 12], [10, 88], [88, 86], [12, 14], [50, 6], [94, 50]], [x, y] = spots[k % spots.length];
    m.stickers = [...(m.stickers || []), { id: d.nbmstkadd, tirage: Math.floor(Math.random() * 100000), x, y, largeur: Math.round(a.largeur * .7), hauteur: Math.round(a.hauteur * .7), angle: Math.round((Math.random() - .5) * 24) }];
  } else {
    const s = d.nbmlook, i = s.indexOf(':'), key = s.slice(0, i), v = s.slice(i + 1);
    if (key === 'style') { const st = styleById(v); if (st) { m.look = { contour: st.look.contour, fond: st.look.fond }; m.stickers = (st.stickers || []).map(x => ({ ...x })); } }
    else { m.look = { ...(m.look || {}), [key]: v || null }; }
    m.style = null;
  }
  nbModSetChanged(m);
}, true);
const nbAfter0 = nbAfterGarde;
nbAfterGarde = function () {
  $$('#view .nbpick1 .note').forEach(el => { el.style.width = '100%'; el.classList.remove('reveal'); ro.observe(el); drawFrame(el); });
  nbAfter0();
  nbStyleRO.disconnect(); $$('#view .nbmod[data-nbstyle="1"]').forEach(el => { nbModStyle(el); nbStyleRO.observe(el); });
  if (nbArrange) { const mods = nbGarde(nbLieu().key); mods.filter(m => m.soir).forEach(m => { const p = $(`#view .nbmod[data-nbmod="${m.soir}"] .nbmhead`); if (p && !$('.nbsoir', p)) p.insertAdjacentHTML('beforeend', `<span class="nbsoir">le soir, à la place de « ${esc(nbModTitle(m))} »</span>`); }); }
};
const nbStyleRO = new ResizeObserver(es => es.forEach(e => { if (e.target.dataset && e.target.dataset.nbstyle === '1') nbModStyle(e.target); }));

document.head.insertAdjacentHTML('beforeend', `<style id="nb-modules">
.nbmhead { border-bottom: 0 !important; padding-bottom: 9px !important; }
.nbmhead .nbmt { font-family: var(--f-title); font-size: 19px; letter-spacing: 0; text-transform: none; opacity: .92; }
.nbspans .famb { padding: 2px 3px; } .nbspan { width: 26px; height: 10px; overflow: visible; display: block; }
.nbmod.nbstyled { padding: 16px 18px 14px; }
.nbmod > .nbmink { position: absolute; inset: -12px; pointer-events: none; z-index: 0; }
.nbmstkgrid { max-height: 150px; overflow: auto; scrollbar-width: none; -webkit-mask-image: linear-gradient(#000 80%, transparent); mask-image: linear-gradient(#000 80%, transparent); }
.nbmstkgrid::-webkit-scrollbar { display: none; }
.nbmod > .nbmstk { position: absolute; inset: 0; pointer-events: none; z-index: 1; }
.nbmod > .nbmhead, .nbmod > .nbmbody { position: relative; z-index: 2; }
.nbmod.nbt-petite .nbmbody .mosaic, .nbmod.nbt-petite .nbune { zoom: .8; }
.nbmod.nbt-mini .nbmbody .mosaic, .nbmod.nbt-mini .nbune { zoom: .64; }
.nbsaison { display: grid; gap: 4px; }
.nbsaison .s { font-family: var(--f-title); font-style: italic; font-size: 26px; line-height: 1.2; }
.nbsaison .d { font-family: var(--f-mono); font-size: 9.5px; letter-spacing: .12em; text-transform: uppercase; opacity: .5; }
.nbauj { display: grid; grid-template-columns: minmax(0, 220px) minmax(0, 1fr); gap: 22px; align-items: start; }
#app.phone .nbauj, .nbmod[style*="--span:2"] .nbauj { grid-template-columns: minmax(0, 1fr); }
.nbcalmini .calh { font-size: 15px; } .nbcalmini .cd { font-size: 12px; padding: 3px 0 7px; }
.nbaujl { display: grid; gap: 6px; align-content: start; }
.nbaujl .k2, .nbpale .k2, .nbcejour .k2 { font-family: var(--f-mono); font-size: 9.5px; letter-spacing: .12em; text-transform: uppercase; opacity: .55; }
.nbpale { opacity: .5; margin-top: 8px; } .nbcejour { margin-top: 8px; }
.nbpioche { display: grid; gap: 18px; } .nbpiob { display: flex; gap: 18px; margin-top: 6px; font-size: 13px; opacity: .7; }
.nbbouge { margin: 0; font-size: 16px; line-height: 1.5; }
.nbfiltrem { display: grid; gap: 8px; justify-items: start; }
.nbsuggest { margin: 18px 0 0; display: grid; gap: 4px; font-size: 14px; font-style: italic; opacity: .8; }
.nbsoir { font-family: var(--f-mono); font-size: 9px; letter-spacing: .08em; opacity: .5; margin-left: 8px; }
.nbtiroir { display: grid; gap: 4px; }
.nbchips { display: flex; flex-wrap: wrap; gap: 4px 8px; align-items: center; }
.nbchip { display: inline-flex; align-items: center; gap: 2px; padding: 2px 4px 2px 8px; border-radius: 12px; border: 1px solid var(--ink-18, rgba(127,127,127,.3)); font-size: 13.5px; }
.nbchip.on { border-color: currentColor; }
.nbchip .x { font-family: var(--f-mono); font-size: 10px; opacity: .45; padding: 0 3px; }
.nbcondbox { display: grid; gap: 6px; padding: 8px 0 2px 10px; border-left: 1px solid var(--ink-18, rgba(127,127,127,.3)); margin-top: 2px; }
.nbentre { display: flex; gap: 10px; align-items: center; } .nbentre .field { flex: 1; }
.nbapercu { display: grid; gap: 4px; padding: 8px 10px; border-radius: 6px; background: var(--ink-08, rgba(127,127,127,.08)); }
.nbapercu p { margin: 0; font-style: italic; }
</style>`);
