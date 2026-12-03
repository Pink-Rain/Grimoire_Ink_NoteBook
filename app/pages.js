/* Grimoire Ink Notebook — les pages (chargé après formes.js).
   - Réglages d'une page (0.7.0 : une fenêtre en quatre onglets Règle · Visuel · Notes · Page, nbPageSetOpen), dans page.vue :
     forme ('mosaique' | 'calendrier' | 'tableau' | 'frise' | 'table'), groupe { par, pres: 'inter' | 'onglets' | 'deux', par2 },
     ordre, ordreTag, montrer, plus, resume [types], dateSrc, nouv, modele { type, preset }, arrivee { dater, cocher, fav, style },
     main (lever la main dans le menu), voisines, repos { mois, garde } ; et page.etat ('terminee' | 'repos') pour pages et chapitres ;
   - les formes d'une page, les intercalaires et les onglets, « + 20 autres », la ligne de résumé, les pages voisines ;
   - une note à la fois ; « Pas avant le… » ;
   - glisser une note : sur un onglet de page liée (en haut), sur un intercalaire, ou sur le bouton du menu puis une page ;
   - Rangement (formulaire) : tous les endroits où la note est ;
   - les Pages volantes de chaque livre, et le livre « Notes griffonnées » pour les notes sans livre. */
/* global db, state, settings, form, persist, render, toast, esc, $, $$, view, app, drawer, uid, hash, typeById, nodeById, bookById, pagesOf,
   notesOf, pathOf, children, touch, kindOf, noteHTML, layoutMosaic, watchNotes, inkify, isPhone, plural, relTime, fmtDay, fmtValue, GNAME,
   GENRES, NOTE_ICONS, echLabel, S, handLine, handCircle, reglagesIcon, ro, drawFrame, encrePad, nearEdge, DRAG, ICON, openDrawer, openForm,
   refreshForm, touchF, sheetKind, applyPreset, emptyValue, refTitle, nbPop, nbPopOpen, nbPopFill, nbPopClose, nbRerender, nbTypesAt, nbFam,
   nbTitle, nbGroupsOf, nbSortNotes, NB_ORDRES, NB_GROUPABLE, NB_MOIS, NB_CAL, nbDayOf, nbVE, nbISO, nbParseDay, nbLocalSet, nbWaiting, nbRevenue,
   nbPageNotes, nbMatches, nbGiveCond, nbRefs, nbFavRow, nbTagEditHTML, nbAussiDans, nbSerieCheck, nbCaseHTML, nbDescendants, nbReadyR,
   nbShortR, nbRuleText, nbRulePreview, nbAttractPages */

/* ============ petits outils ============ */
function nbSet(o, path, v) { const ks = path.split('.'); let x = o; ks.slice(0, -1).forEach(k => { x = x[k] = x[k] || {}; }); x[ks[ks.length - 1]] = v; }
function nbGet(o, path) { return path.split('.').reduce((x, k) => x == null ? undefined : x[k], o); }
const nbTrait = (seed, op = .45) => `<svg class="nbtrait" viewBox="0 0 100 6" preserveAspectRatio="none" aria-hidden="true">${nbVE(S(handLine(0, 3, 100, 3, seed, { amp: .6, bow: 1, over: 0 }), 1, op))}</svg>`;
const nbDatedToday = n => { const d = nbISO(new Date()); return (n.tagv || []).some(tg => { const t = tg.t && typeById(tg.t); return !!t && (t.opts || {}).genre !== 'periode' && nbMomentOn(t, tg.v, d); }); };

/* ============ la ligne de résumé (pages et modules) ============ */
function nbResumeHTML(ns, tags, seed, sansCompte) {
  const parts = sansCompte ? [] : [plural(ns.length, 'note', 'notes')]; let bar = '';
  const today = nbISO(new Date());
  const quand = d => { const j = Math.round((nbParseDay(d) - nbParseDay(today)) / 864e5); return j === 0 ? 'aujourd’hui' : j === 1 ? 'demain' : j > 1 && j < 7 ? new Date(d + 'T12:00').toLocaleDateString('fr-FR', { weekday: 'long' }) : fmtDay(d); };
  (tags || []).map(typeById).filter(Boolean).forEach(t => {
    const o = t.opts || {}, vs = ns.map(n => ({ n, tg: (n.tagv || []).find(x => x.t === t.id) })).filter(x => x.tg);
    switch (t.kind) {
      case 'case': { const k = vs.filter(x => x.tg.v).length; parts.push(`${k} sur ${ns.length} cochée${k > 1 ? 's' : ''}`); if (ns.length) { const w = 100 * k / ns.length; bar = `<svg class="nbrbar" viewBox="0 0 100 6" preserveAspectRatio="none" aria-hidden="true">${nbVE(S(handLine(0, 3, 100, 3, seed, { amp: .3, bow: .4, over: 0 }), 1, .25))}${k ? nbVE(S(handLine(0, 3, Math.max(2, w), 3, seed + 1, { amp: .3, bow: .4, over: 0 }), 2.4, .8)) : ''}</svg>`; } break; }
      case 'nombre': {
        const xs = vs.map(x => x.tg.v).filter(x => x != null && x !== '' && !Number.isNaN(+x)).map(Number); if (!xs.length) break;
        if (o.forme && o.forme !== 'chiffre' && o.max != null && o.max !== '') { const m = xs.reduce((a, b) => a + b, 0) / xs.length; parts.push(`en moyenne ${String(Math.round(m * 10) / 10).replace('.', ',')}${o.unit ? ' ' + o.unit : ` / ${o.max}`}`); }
        else parts.push(`${String(Math.round(xs.reduce((a, b) => a + b, 0) * 100) / 100).replace('.', ',')}${o.unit ? ' ' + o.unit : ''} en tout`);
        break;
      }
      case 'choix': case 'multi': {
        if (nbChoixNum(t) && o.nombres) { const xs = vs.map(x => numOf(t, x.tg.v)).filter(x => x != null); if (xs.length) { const m = xs.reduce((a, b) => a + b, 0) / xs.length; parts.push(`en moyenne ${String(Math.round(m * 10) / 10).replace('.', ',')}`); } break; }
        const c = {}; vs.forEach(x => [].concat(x.tg.v || []).forEach(id => { c[id] = (c[id] || 0) + 1; })); const top = Object.keys(c).sort((a, b) => c[b] - c[a])[0], lab = top && ((t.values || []).find(v => v.id === top) || {}).label; if (lab) parts.push(`surtout « ${lab} »`); break; }
      case 'date': {
        if (o.heure && o.plage && (o.genre || 'evenement') === 'evenement') {
          const lun = new Date(); lun.setHours(0, 0, 0, 0); lun.setDate(lun.getDate() - ((lun.getDay() + 6) % 7)); const dim = new Date(lun); dim.setDate(lun.getDate() + 6);
          let min = 0; vs.forEach(({ tg }) => { const v = tg.v || {}, d = nbParseDay(v.d); if (!d || d < lun || d > dim || !v.t || !v.t2) return; const [a, b] = [v.t, v.t2].map(s => s.split(':').map(Number)); min += Math.max(0, (b[0] * 60 + b[1]) - (a[0] * 60 + a[1])); });
          if (min) parts.push(`${Math.floor(min / 60)} h ${String(min % 60).padStart(2, '0')} cette semaine`);
        } else {
          const ds = vs.map(x => nbMomentDay(t, x.tg.v)).filter(Boolean).sort(), next = ds.find(d => d >= today), last = ds.filter(d => d < today).pop();
          if (next) parts.push(`la prochaine : ${quand(next)}`); else if (last) parts.push(`la dernière : ${relTime(last + 'T12:00:00')}`);
        }
        break;
      }
      case 'auto': { const ts = ns.map(n => (o.auto === 'modifie' ? n.updatedAt : n.createdAt)).sort(); if (ts.length) parts.push(`la plus récente : ${relTime(ts[ts.length - 1])}`); break; }
      case 'lien': { const k = vs.reduce((a, x) => a + (x.tg.v || []).length, 0); parts.push(plural(k, 'lien', 'liens')); break; }
      case 'texte': { const k = vs.filter(x => [].concat(x.tg.v || []).join('').trim()).length; parts.push(`${t.name} : ${k} rempli${k > 1 ? 's' : ''}`); break; }
    }
  });
  return `<div class="nbresume">${esc(parts.join(' · '))}${bar}</div>`;
}

/* ============ les Réglages d'une page (0.7.0, planches P-D… et P-E…) ============
   Une seule fenêtre « Réglages de « nom » », quatre onglets dessinés : Règle · Visuel · Notes · Page. On l'ouvre par le bouton
   des réglages de la page, ou par la roue du sommaire de l'Atelier : nbPageSetOpen(ancre, nœud, onglet). Pour un chapitre,
   ses réglages à lui (l'État), dans la même allure. L'onglet Règle est nbRuleHTML (regard.js). */
const NB_PFORMES = [['mosaique', 'Mosaïque'], ['calendrier', 'Calendrier'], ['tableau', 'Tableau'], ['frise', 'Frise'], ['table', 'Table blanche']];
/* les formes en petits dessins (sans les mots, le nom au survol) */
const NB_PFORME_SVG = {
  mosaique: '<path d="M2.2 3.0 L11.1 2.9 L11.3 10.9 L2.2 10.9 L2.0 3.4"/><path d="M13.3 2.8 L22.0 2.7 L22.0 15.0 L12.9 15.3 L13.0 3.4"/><path d="M24.0 3.1 L33.2 3.1 L32.7 9.1 L24.0 8.9 L24.0 3.4"/><path d="M2.0 12.9 L11.2 12.8 L10.9 22.2 L1.8 22.1 L2.0 13.4"/><path d="M13.0 17.0 L22.1 16.9 L22.3 22.2 L12.7 22.0 L13.0 17.4"/><path d="M24.0 11.1 L33.2 11.2 L33.0 22.2 L23.8 21.8 L24.0 11.4"/>',
  calendrier: '<path d="M2.2 3.8 L9.8 3.9 L17.3 3.9 L25.4 4.3 L33.0 4.3 L33.2 13.1 L33.0 22.3 L25.4 22.1 L17.3 21.9 L9.8 21.8 L1.9 22.0 L1.9 13.4 L2.0 4.4"/><path d="M9.8 1.1 L10.0 6.2" stroke-width="1.3"/><path d="M25.2 1.3 L25.0 6.2" stroke-width="1.3"/><path d="M1.9 9.1 L10.0 9.1 L17.4 8.8 L25.3 8.8 L33.0 9.0"/>'
    + [7, 12.5, 18, 23.5, 29].map(x => [12.8, 16.4, 20].map(y => `<circle cx="${x}" cy="${y}" r=".9" fill="currentColor" stroke="none" opacity=".8"/>`).join('')).join(''),
  tableau: '<path d="M1.9 2.4 L9.5 2.4 L17.4 2.4 L25.5 2.7 L32.8 2.7 L32.7 12.0 L32.9 21.4 L25.5 21.6 L17.2 21.4 L9.8 21.6 L1.8 21.4 L2.0 12.1 L2.0 2.9"/><rect x="2.6" y="3.1" width="29.8" height="3.4" rx=".5" fill="currentColor" stroke="none" opacity=".85"/><path d="M1.8 11.3 L9.5 11.6 L17.3 11.6 L25.2 11.5 L33.0 11.5" stroke-width=".8"/><path d="M2.1 16.6 L9.9 16.5 L17.6 16.4 L25.0 16.4 L33.0 16.5" stroke-width=".8"/><path d="M14.6 2.5 L14.6 12.2 L14.5 21.5" stroke-width=".8"/><path d="M24.0 2.3 L24.1 12.1 L24.0 21.5" stroke-width=".8"/>',
  frise: '<path d="M1.0 12.4 L9.0 12.7 L17.7 12.6 L25.6 12.6 L34.0 12.5" stroke-width="1.1"/><path d="M5.8 10.5 L6.0 14.5"/><path d="M17.6 10.4 L17.5 14.5"/><path d="M29.2 10.3 L29.0 14.5"/><path d="M2.9 1.7 L10.7 1.8 L10.9 7.1 L2.8 7.1 L3.0 2.4"/><path d="M13.8 16.7 L22.1 16.9 L21.9 22.0 L14.0 22.0 L14.0 17.4"/><path d="M25.3 2.3 L33.0 1.8 L32.9 7.3 L25.0 6.8 L25.0 2.4"/>',
  table: '<path d="M1.0 1.4 L9.3 1.4 L17.6 1.7 L25.8 1.7 L34.2 1.3 L34.3 8.8 L33.8 15.7 L33.8 22.5 L25.9 22.5 L17.4 22.8 L9.5 22.3 L0.8 22.3 L1.1 12.3 L1.0 1.9" stroke-width=".8" opacity=".45"/><g transform="rotate(-6 10.5 9.5)"><path d="M4.7 4.8 L15.7 4.8 L16.0 14.3 L5.0 14.0 L5.0 5.4" fill="var(--paper)"/></g><g transform="rotate(7 17.5 14.0)"><path d="M11.8 9.4 L23.2 9.3 L23.0 18.2 L12.0 18.5 L12.0 9.9" fill="var(--paper)"/></g><g transform="rotate(-3 27.0 7.5)"><path d="M23.0 4.1 L31.2 4.1 L30.7 10.9 L23.0 11.2 L23.0 4.4" fill="var(--paper)"/></g>',
};
const nbPFormeSVG = k => `<svg viewBox="0 0 35 24" width="35" height="24" fill="none" stroke="currentColor" stroke-width="1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${NB_PFORME_SVG[k] || ''}</svg>`;
/* l'icône d'un type de note (le menu « Le + crée ») : le Texte en trois lignes, les autres celle de leur famille */
function nbPTypeIcon(k) {
  if (!k || k === 'text') return '<svg class="nbpgic" viewBox="0 0 20 20" aria-hidden="true"><path d="M2.8 5.5 C3.6 5.6 6.1 6.2 7.7 6.4 C9.4 6.5 11 6.5 12.7 6.4 C14.3 6.3 16.8 5.9 17.6 5.8" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" opacity=".9"/><path d="M2.8 9.5 C3.6 9.5 6.1 9.5 7.7 9.6 C9.4 9.6 11 9.7 12.7 9.8 C14.3 9.9 16.8 10.3 17.6 10.4" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" opacity=".9"/><path d="M2.8 13.5 C3.3 13.6 5 14.1 6.1 14.3 C7.2 14.4 8.3 14.4 9.3 14.3 C10.4 14.2 12.1 13.8 12.6 13.7" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" opacity=".9"/></svg>';
  const c = (typeof CATS !== 'undefined' ? CATS : []).find(x => (x[2] || []).includes(k));
  return c && typeof catIcon === 'function' ? catIcon(c[0], 'nbpgic') : '';
}
/* les dates qu'une page sait lire : Créée le, Modifiée le, puis les étiquettes Moment et les Automatiques */
const nbPDates = at => [['cree', 'Créée le'], ['modif', 'Modifiée le'], ...at.filter(t => t.kind === 'date' || t.kind === 'auto').map(t => [t.id, t.name])];
const NB_PGTABS = [['regle', 'Règle'], ['vue', 'Visuel'], ['notes', 'Notes'], ['page', 'Page']];
function nbPageSetHTML(pg) {
  const tab = (nbPop && nbPop.pgtab) || 'regle';
  const titre = `Réglages de « ${pg.title || (pg.kind === 'page' ? 'Page sans nom' : 'Chapitre sans nom')} »`;
  if (pg.kind !== 'page') return nbWinHTML(titre, '', nbTabs('data-nbptab', [['chap', 'Chapitre']], 'chap'), nbChapSetBody(pg));
  const body = tab === 'regle' ? nbRuleHTML(pg) : tab === 'vue' ? nbPageVueBody(pg) : tab === 'notes' ? nbPageNotesBody(pg) : nbPagePageBody(pg);
  return nbWinHTML(titre, '', nbTabs('data-nbptab', NB_PGTABS, tab), body);
}
const nbPFam = (rows, path, cur) => nbFam(rows.map(([x, l]) => [path + ':' + x, l]), 'data-nbpv', s => s === path + ':' + (cur == null ? '' : cur));
const nbPSel = (rows, path, cur, o) => nbSel('data-nbpv', rows.map(([x, l, ic]) => [path + ':' + x, l, ic]), path + ':' + (cur == null ? '' : cur), o);
/* Visuel : la forme, puis seulement ses réglages */
function nbPageVueBody(pg) {
  const v = pg.vue || {}, at = nbTypesAt(pg), f = v.forme || 'mosaique', dates = nbPDates(at);
  let h = nbRgField('Forme', `<div class="nbpformes">${NB_PFORMES.map(([k, l]) => `<button type="button" class="nbpforme${k === f ? ' on' : ''}" data-nbpv="forme:${k}" title="${esc(l)}" aria-label="${esc(l)}" aria-pressed="${k === f}">${nbPFormeSVG(k)}<i></i></button>`).join('')}</div>`);
  if (f === 'mosaique') {
    const g = v.groupe || {}, par = g.par || '', tags = at.filter(t => NB_GROUPABLE.includes(t.kind));
    const gk = !par ? '' : par === 'type' ? 'type' : par.startsWith('mois-') ? 'mois' : 'tag';
    let gh = nbSel('data-nbpgpar', [['', 'Rien'], ...(tags.length || gk === 'tag' ? [['tag', 'Une étiquette']] : []), ['type', 'Le type de note'], ['mois', 'Le mois']], gk);
    if (gk === 'tag') gh += nbPSel(tags.map(t => [t.id, t.name]), 'groupe.par', par);
    if (gk === 'mois') gh += nbPSel(dates.map(([id, nm]) => ['mois-' + id, nm]), 'groupe.par', par);
    h += nbRgField('Grouper par', `<div class="nbline">${gh}</div>`);
    if (par) {
      h += nbRgField('En', nbPFam([['inter', 'Intercalaires'], ['onglets', 'Onglets'], ['deux', 'Onglets, puis intercalaires']], 'groupe.pres', g.pres || 'inter'));
      if (g.pres === 'deux') {
        const gp = [...tags.map(t => [t.id, t.name]), ['type', 'Le type de note'], ...dates.map(([id, nm]) => ['mois-' + id, 'Le mois (' + nm + ')'])].filter(([x]) => x !== par);
        h += nbRgField('Les intercalaires par', nbPSel([['', 'Rien'], ...gp], 'groupe.par2', g.par2 || ''));
      }
    }
  }
  const dsrc = v.dateSrc || (f === 'calendrier' && dates[2] ? dates[2][0] : 'cree');
  if (f === 'calendrier' || f === 'frise') h += nbRgField('La date', nbPSel(dates, 'dateSrc', dsrc), f === 'calendrier' && !(typeById(dsrc) || {}).kind ? 'Avec une étiquette Moment, on glisse une note d’un jour à l’autre pour changer sa date.' : '');
  if (f !== 'calendrier') {
    const ordre = v.ordre || 'main';
    let oh = nbPSel(NB_ORDRES, 'ordre', ordre);
    if (ordre === 'date') oh += nbPSel(dates, 'ordreTag', v.ordreTag || 'cree');
    if (ordre === 'valeur') { const vt = nbPValTags(at); oh += vt.length ? nbPSel(vt.map(t => [t.id, t.name]), 'ordreTag', v.ordreTag || vt[0].id) : '<span class="hint">Aucune étiquette ici.</span>'; }
    h += nbRgField('Ordre des notes', `<div class="nbline">${oh}</div>`);
  }
  if (f === 'mosaique') {
    h += nbRgField('Montrer d’abord', `<div class="nbline nbpmontrer"><div class="famrow"><button class="famb" data-nbpv="montrer:" aria-current="${!v.montrer}">Toutes</button></div><span class="nbou">ou</span><input class="nbnum" data-nbpmontrer type="number" min="1" step="1" inputmode="numeric" placeholder="20" value="${v.montrer || ''}" aria-label="Combien de notes d’abord"></div>`);
    if (v.montrer) h += nbRgField('Le bouton en ajoute', nbPFam([['10', '10'], ['20', '20'], ['50', '50'], ['0', 'Toutes']], 'plus', v.plus ?? 20));
  }
  const res = (v.resume || []).map(typeById).filter(t => t && !t.deleted), rest = at.filter(t => !res.includes(t));
  let ch = nbChipsHTML(res.map(t => [t.id, t.name]), 'data-nbpresdel', '');
  if (res.length < 3 && rest.length) ch = ch.replace(/<\/div>$/, `<span class="nbsel nbpplus"><button type="button" class="nbselb nbplus2" aria-haspopup="listbox" aria-expanded="false" aria-label="Ajouter une étiquette" title="Ajouter une étiquette">+</button><span class="nbselist surface" role="listbox" hidden>${rest.map(t => `<button type="button" class="nbselo" role="option" data-nbpresadd="${esc(t.id)}" aria-current="false"><span>${esc(t.name)}</span></button>`).join('')}</span></span></div>`);
  h += nbRgField('Ligne de résumé', ch, 'Sous le titre de la page, une ligne qui résume ses notes : jusqu’à trois étiquettes.');
  return h;
}
const nbPValTags = at => at.filter(t => [...NB_GROUPABLE, 'nombre', 'texte', 'date'].includes(t.kind));
/* Notes : le + de la page, les nouvelles notes, ce qui arrive à une note qui arrive ici */
function nbPageNotesBody(pg) {
  const v = pg.vue || {}, at = nbTypesAt(pg), m = v.modele || {};
  let h = '';
  if ((v.ordre || 'main') === 'main') h += nbRgField('Les nouvelles notes', nbPFam([['fin', 'À la fin'], ['debut', 'Au début']], 'nouv', v.nouv || 'fin'));
  h += nbRgField('Le + crée', nbPSel([['', 'Texte (comme partout)', nbPTypeIcon('text')], ...GENRES.filter(([k]) => k !== 'text').map(([k, l]) => [k, l, nbPTypeIcon(k)])], 'modele.type', m.type || ''));
  const presets = (db.presets || []).filter(p => !p.deleted && (!p.bookId || p.bookId === pg.bookId));
  if (presets.length) h += nbRgField('Avec le preset', nbPSel([['', 'Aucun'], ...presets.map(p => [p.id, p.name])], 'modele.preset', m.preset || ''));
  const a = v.arrivee || {}, styles = (db.styles || []).filter(s => !s.deleted && s.bookId === pg.bookId);
  const dts = at.filter(t => t.kind === 'date' && !['periode', 'emploi'].includes((t.opts || {}).genre)), cks = at.filter(t => t.kind === 'case');
  /* une case ; s'il y a plusieurs étiquettes possibles, ses mots deviennent un menu pour choisir l'étiquette (P-E3b) */
  const chk = (key, list, cur, mot) => {
    if (!list.length) return '';
    const on = !!cur && list.some(t => t.id === cur), id = on ? cur : list[0].id;
    if (list.length === 1) return nbChk(`data-nbpchk="${key}:${esc(id)}"`, on, mot);
    return `<span class="nbpchkm">${nbChk(`data-nbpchk="${key}:${esc(id)}"`, on, '')}${nbPSel(list.map(t => [t.id, t.name]), key, id, { label: mot, cls: 'nbpsmall' })}</span>`;
  };
  h += `<div class="nbfield nbparr"><span class="k2">Quand une note arrive ici</span><div class="nbparrin"><div class="nbchkrow">${chk('arrivee.dater', dts, a.dater, 'dater du jour')}${chk('arrivee.cocher', cks, a.cocher, 'cocher')}${nbChk('data-nbpchk="arrivee.fav:1"', !!a.fav, 'favorite')}</div>
    ${styles.length ? nbRgField('Lui donner le style', nbPFam([['', 'Non'], ...styles.map(s => [s.id, s.name])], 'arrivee.style', a.style || '')) : ''}</div></div>`;
  return h;
}
/* Page : l'État, lever la main, les pages voisines, la page de repos, lire */
function nbPagePageBody(pg) {
  const v = pg.vue || {}, at = nbTypesAt(pg), R = v.repos || {};
  let h = nbRgField('État', nbPFam([['', 'En cours'], ['terminee', 'Terminée'], ['repos', 'Au repos']], '@etat', pg.etat || ''), 'Terminée : pâle dans le menu. Au repos : retirée du menu, gardée dans le sommaire.');
  h += `<div class="nbchkrow"><span class="nbpchki">${nbChk('data-nbpchk="main:1"', !!v.main, 'lever la main', { info: 'Lever la main dans le menu : un point d’encre à côté de la page quand une de ses notes tombe aujourd’hui, ou revient.' })}</span>${nbChk('data-nbpchk="voisines:1"', !!v.voisines, 'pages voisines en bas')}</div>`;
  h += nbRgField('Page de repos', nbPFam([['', 'Non'], ['1', '1 mois'], ['3', '3 mois'], ['6', '6 mois'], ['12', '1 an']], 'repos.mois', R.mois || ''), R.mois ? 'Les notes du livre pas touchées depuis ce temps glissent ici ; une note qu’on touche revient d’où elle venait.' : '');
  if (R.mois) h += nbRgField('Protégées par la case', nbPFam([['', 'Aucune'], ...at.filter(t => t.kind === 'case').map(t => [t.id, t.name])], 'repos.garde', R.garde || ''));
  h += nbRgField('Lire', `<div class="famrow"><button class="famb nbplire" data-nbone="${pg.id}">Une note à la fois →</button></div>`);
  return h;
}
/* un chapitre : ses réglages à lui */
function nbChapSetBody(c) {
  return nbRgField('État', nbPFam([['', 'En cours'], ['terminee', 'Terminé'], ['repos', 'Au repos']], '@etat', c.etat || ''), 'Terminé : pâle dans le menu, et replié. Au repos : retiré du menu, gardé dans le sommaire.');
}
/* ouvrir la fenêtre ; ancre = ce qu'on a touché ; onglet = 'regle' (par défaut) | 'vue' | 'notes' | 'page' */
function nbPageSetOpen(anchor, node, onglet) {
  if (typeof node === 'string') node = nodeById(node);
  if (!node || node.deleted) return;
  nbPopOpen(anchor, '');
  nbPop.el.classList.add('nbpgwin');
  nbPop.pgset = node; nbPop.pgtab = node.kind === 'page' ? (NB_PGTABS.some(x => x[0] === onglet) ? onglet : 'regle') : 'chap';
  nbPop.anchorSel = nbRgSelOf(anchor); nbPop.edit = null;
  nbPageSetFill();
}
/* (re)dessiner la fenêtre ; l'onglet Règle branche le regard (les tiroirs) sur la règle de la page */
function nbPageSetFill() {
  if (!nbPop || !nbPop.pgset) return;
  const pg = nbPop.pgset;
  if (nbPop.anchorSel && !(nbPop.anchor && nbPop.anchor.isConnected)) { const a = document.querySelector(nbPop.anchorSel); if (a) nbPop.anchor = a; }
  nbPop.page = null; nbPop.R = null; nbPop.cond = null;
  if (nbPop.pgtab === 'regle' && pg.kind === 'page') {
    nbPop.page = pg;
    if (pg.rule && (pg.rule.mode === 'lie' || pg.rule.mode === 'miroir')) nbRegardBind(pg.rule, () => nbRuleChanged(pg)); else nbPop.edit = null;
  } else nbPop.edit = null;
  nbPopFill(nbPageSetHTML(pg));
}
function nbPageSetChanged(pg) {
  touch(pg); persist(); nbRerender();
  nbPageSetFill();
}
document.addEventListener('click', e => {
  let b;
  if ((b = e.target.closest('[data-nbpgset]'))) { e.stopPropagation(); const pg = nodeById(b.dataset.nbpgset); if (pg) nbPageSetOpen(b, pg, b.dataset.nbpgtab); return; }
  if ((b = e.target.closest('[data-nbone]'))) { e.stopPropagation(); nbPopClose(); state.nbOne = { page: b.dataset.nbone, i: 0 }; nbRerender(); view.scrollTop = 0; return; }
  if (!nbPop || !nbPop.pgset || !nbPop.el.contains(e.target)) return;
  const pg = nbPop.pgset, V = () => (pg.vue = pg.vue || {});
  if ((b = e.target.closest('[data-nbptab]'))) { e.stopPropagation(); if (b.dataset.nbptab !== 'chap') { nbPop.pgtab = b.dataset.nbptab; nbPop.edit = null; nbPageSetFill(); } return; }
  if ((b = e.target.closest('[data-nbpresdel]'))) { e.stopPropagation(); const v = V(); v.resume = (v.resume || []).filter(x => x !== b.dataset.nbpresdel); if (!v.resume.length) v.resume = null; return nbPageSetChanged(pg); }
  if ((b = e.target.closest('[data-nbpresadd]'))) { e.stopPropagation(); const v = V(), r = (v.resume || []).filter(x => typeById(x)); v.resume = [...r.filter(x => x !== b.dataset.nbpresadd), b.dataset.nbpresadd].slice(-3); return nbPageSetChanged(pg); }
  if ((b = e.target.closest('[data-nbpgpar]'))) {
    e.stopPropagation(); const v = V(), g = v.groupe = v.groupe || {}, k = b.dataset.nbpgpar, at = nbTypesAt(pg), cur = g.par || '';
    if (!k) g.par = null;
    else if (k === 'type') g.par = 'type';
    else if (k === 'mois') { if (!cur.startsWith('mois-')) { const d = nbPDates(at); g.par = 'mois-' + (d[2] ? d[2][0] : 'cree'); } }
    else if (!cur || cur === 'type' || cur.startsWith('mois-')) { const t = at.find(x => NB_GROUPABLE.includes(x.kind)); g.par = t ? t.id : null; }
    if (g.par2 === g.par) g.par2 = null;
    if (state.nbTab) delete state.nbTab[pg.id];
    return nbPageSetChanged(pg);
  }
  if ((b = e.target.closest('[data-nbpchk]'))) {
    e.stopPropagation(); const v = V(), s = b.dataset.nbpchk, i = s.indexOf(':'), k = s.slice(0, i), x = s.slice(i + 1), on = b.getAttribute('aria-pressed') === 'true';
    if (k === 'main' || k === 'voisines' || k === 'arrivee.fav') nbSet(v, k, !on);
    else nbSet(v, k, on ? null : x);
    return nbPageSetChanged(pg);
  }
  if (!(b = e.target.closest('[data-nbpv]'))) return;
  e.stopPropagation();
  const s = b.dataset.nbpv, i = s.indexOf(':'), k = s.slice(0, i), x = s.slice(i + 1);
  if (k === '@etat') { pg.etat = x || null; return nbPageSetChanged(pg); }
  const v = V();
  if (['montrer', 'plus', 'repos.mois'].includes(k)) nbSet(v, k, x === '' ? null : +x);
  else nbSet(v, k, x || null);
  if (k === 'ordre') { v.ordreTag = null; if (x === 'valeur') { const vt = nbPValTags(nbTypesAt(pg)); v.ordreTag = vt.length ? vt[0].id : null; } }
  if (k === 'groupe.par' && state.nbTab) delete state.nbTab[pg.id];
  nbPageSetChanged(pg);
}, true);
/* « Montrer d'abord » : le nombre écrit dans la petite case */
document.addEventListener('change', e => {
  if (!nbPop || !nbPop.pgset || !e.target.matches('[data-nbpmontrer]')) return;
  const pg = nbPop.pgset, v = pg.vue = pg.vue || {}, n = Math.round(+e.target.value), x = n > 0 ? n : null;
  if ((v.montrer || null) === x) return;
  v.montrer = x;
  setTimeout(() => { if (nbPop && nbPop.pgset === pg) nbPageSetChanged(pg); }, 0);   /* pas pendant le « change » (la case perd la main) */
});

/* ============ les groupes d'une page (intercalaires, onglets) ============ */
const NB_SECS = {};   /* ce que donne chaque intercalaire ou onglet (pour y créer une note, ou y lâcher une note) */
function nbPageGroups(ns, par) {
  if (!par) return null;
  if (par === 'type') return [...new Set(ns.map(kindOf))].map(k => ({ key: 'type:' + k, label: GNAME[k] || k, notes: ns.filter(n => kindOf(n) === k) }));
  if (par.startsWith('mois-')) {
    const src = par.slice(5), by = {}, none = [];
    ns.forEach(n => { const d = nbDayOf(n, src); if (d) (by[d.slice(0, 7)] = by[d.slice(0, 7)] || []).push(n); else none.push(n); });
    const gs = Object.keys(by).sort().map(k => ({ key: 'mois:' + k, label: `${NB_MOIS[+k.slice(5) - 1]} ${k.slice(0, 4)}`, notes: by[k] }));
    if (none.length) gs.push({ key: 'mois:aucun', label: 'Sans date', notes: none });
    return gs;
  }
  const t = typeById(par); if (!t) return null;
  const gs = nbGroupsOf(t).map(g => ({ key: 'g:' + g.label, label: g.label, give: g.give || g.cond, notes: ns.filter(n => nbMatches(n, g.cond)) }));
  const rest = ns.filter(n => !gs.some(g => g.notes.includes(n)));
  if (rest.length) gs.push({ key: 'reste', label: 'Sans ' + t.name, notes: rest, give: { k: 'tag', tag: t.id, op: 'vide' } });
  return gs;
}
function nbSecsHTML(pg, gs, outer) {
  state.nbPlis = state.nbPlis || {};
  return gs.map(g => {
    const key = pg.id + '|' + (outer ? outer.key + '>' : '') + g.key, plie = !!state.nbPlis[key];
    NB_SECS[key] = { gives: [outer && outer.give, g.give].filter(Boolean) };
    return `<section class="nbsec" data-nbsec="${esc(key)}"><header class="nbsech"><button class="nbfold" data-nbfold="${esc(key)}" aria-expanded="${!plie}" aria-label="${plie ? 'Déplier' : 'Replier'}">${ICON.chev(hash(key))}</button>
      <h2>${esc(g.label)}</h2><span class="n">${g.notes.length || ''}</span></header>
      ${nbTrait(hash(key))}${plie ? '' : `<div class="mosaic">${g.notes.map((n, i) => noteHTML(n, { idx: i })).join('')}</div>`}</section>`;
  }).join('');
}
function nbGroupedHTML(pg, ns) {
  const g = pg.vue.groupe, gs = nbPageGroups(ns, g.par); if (!gs || !gs.length) return null;
  if ((g.pres || 'inter') === 'inter') return nbSecsHTML(pg, gs);
  state.nbTab = state.nbTab || {};
  const cur = Math.min(state.nbTab[pg.id] || 0, gs.length - 1), G = gs[cur];
  const tabs = `<nav class="nbgtabs">${gs.map((x, i) => { const key = pg.id + '|' + x.key; NB_SECS[key] = { gives: [x.give].filter(Boolean) }; return `<button data-nbtab="${pg.id}:${i}" data-nbsec="${esc(key)}" aria-current="${i === cur}">${esc(x.label)} <small>${x.notes.length || ''}</small></button>`; }).join('')}</nav>`;
  let body;
  if (g.pres === 'deux' && g.par2) { const inner = nbPageGroups(G.notes, g.par2); body = inner ? nbSecsHTML(pg, inner, G) : ''; }
  else body = `<div class="mosaic">${G.notes.map((n, i) => noteHTML(n, { idx: i })).join('')}</div>`;
  /* 0.7.1 : pas de + sous les onglets (le + du bas suffit) ; une note créée pendant qu'un onglet est ouvert en reçoit la valeur */
  nbTabGives = { page: pg.id, gives: [G.give].filter(Boolean) };
  return tabs + body;
}
let nbTabGives = null;
/* une note écrite dans un intercalaire (ou un onglet) en reçoit la valeur */
function nbNewWith(gives) {
  openForm();
  if (!form.note) return;
  gives.forEach(g => nbGiveCond(form.note, g, true));
  refreshForm();
}
document.addEventListener('click', e => {
  let b;
  if ((b = e.target.closest('[data-nbfold]'))) { e.stopPropagation(); state.nbPlis = state.nbPlis || {}; const k = b.dataset.nbfold; state.nbPlis[k] = !state.nbPlis[k]; nbRerender(); }
  else if ((b = e.target.closest('[data-nbtab]'))) { e.stopPropagation(); const [p, i] = b.dataset.nbtab.split(':'); state.nbTab = state.nbTab || {}; state.nbTab[p] = +i; nbRerender(); }
  else if ((b = e.target.closest('[data-nbsecadd]'))) { e.stopPropagation(); const s = NB_SECS[b.dataset.nbsecadd]; nbNewWith(s ? s.gives : []); }
  else if ((b = e.target.closest('[data-nbmore]'))) { e.stopPropagation(); const pg = nodeById(b.dataset.nbmore), v = (pg && pg.vue) || {}; state.nbMore = state.nbMore || {}; state.nbMore[pg.id] = (state.nbMore[pg.id] || 0) + (v.plus === 0 ? 1e6 : (v.plus || 20)); nbRerender(); }
}, true);

/* ============ la page en calendrier ============ */
function nbPageCalHTML(pg, ns) {
  const v = pg.vue || {}, at = nbTypesAt(pg), src = v.dateSrc || (at.find(t => t.kind === 'date') || {}).id || 'cree', st = NB_CAL['p' + pg.id] || (NB_CAL['p' + pg.id] = {});
  const now = new Date(), y = st.y ?? now.getFullYear(), mo = st.mo ?? now.getMonth(), today = nbISO(now), by = {}, none = [];
  ns.forEach(n => { const d = nbDayOf(n, src); if (d) (by[d] = by[d] || []).push(n); else none.push(n); });
  const lead = (new Date(y, mo, 1).getDay() + 6) % 7, days = new Date(y, mo + 1, 0).getDate(), chip = n => `<button class="nbcchip" data-nbchip="${n.id}">${esc(nbTitle(n))}</button>`;
  let g = ['lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.', 'dim.'].map(d => `<span class="cw">${d}</span>`).join('') + '<span class="nbcday vide"></span>'.repeat(lead);
  for (let d = 1; d <= days; d++) { const iso = nbISO(new Date(y, mo, d)); g += `<div class="nbcday${iso === today ? ' today' : ''}" data-nbcday="${iso}"><span class="d">${d}</span>${(by[iso] || []).map(chip).join('')}</div>`; }
  return `<div class="nbpcal" data-nbpcal="${pg.id}" data-src="${esc(src)}"><div class="calh"><button data-nbpcalnav="${pg.id}:-1" aria-label="Mois précédent">‹</button><span>${NB_MOIS[mo]} ${y}</span><button data-nbpcalnav="${pg.id}:1" aria-label="Mois suivant">›</button></div>
    <div class="nbcgrid">${g}</div>${none.length ? `<div class="nbcnone"><span class="k2">Sans date</span>${none.map(chip).join('')}</div>` : ''}</div>`;
}
/* changer la date d'une note (calendrier) : seulement avec une étiquette Date */
function nbSetDate(n, src, iso) {
  const t = typeById(src); if (!t || t.kind !== 'date') return false;
  let tg = (n.tagv || []).find(x => x.t === t.id); if (!tg) { tg = { t: t.id, v: null }; (n.tagv = n.tagv || []).push(tg); }
  tg.v = { ...(tg.v || {}), d: iso }; touch(n); return true;
}
let nbChip = null;
document.addEventListener('pointerdown', e => {
  const c = e.target.closest('.nbcchip'); if (!c) return;
  nbChip = { el: c, id: c.dataset.nbchip, x: e.clientX, y: e.clientY, ghost: null, pid: e.pointerId };
}, true);
document.addEventListener('pointermove', e => {
  if (!nbChip || e.pointerId !== nbChip.pid) return;
  if (!nbChip.ghost) {
    if (Math.hypot(e.clientX - nbChip.x, e.clientY - nbChip.y) < 6) return;
    const r = nbChip.el.getBoundingClientRect(); nbChip.ghost = nbChip.el.cloneNode(true); nbChip.ghost.classList.add('nbghost', 'nbcchip');
    Object.assign(nbChip.ghost.style, { position: 'fixed', left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', pointerEvents: 'none', zIndex: 60 }); document.body.appendChild(nbChip.ghost);
    nbChip.dx = e.clientX - r.left; nbChip.dy = e.clientY - r.top; nbChip.el.style.opacity = .3;
  }
  e.preventDefault();
  Object.assign(nbChip.ghost.style, { left: (e.clientX - nbChip.dx) + 'px', top: (e.clientY - nbChip.dy) + 'px' });
  $$('.nbcday.over', view).forEach(x => x.classList.remove('over'));
  const o = document.elementFromPoint(e.clientX, e.clientY), d = o && o.closest('.nbcday[data-nbcday]'); if (d) d.classList.add('over');
}, true);
document.addEventListener('pointerup', e => {
  if (!nbChip || e.pointerId !== nbChip.pid) return;
  const c = nbChip; nbChip = null;
  if (!c.ghost) { openForm(c.id); return; }
  c.ghost.remove(); c.el.style.opacity = '';
  const o = document.elementFromPoint(e.clientX, e.clientY), d = o && o.closest('.nbcday[data-nbcday]'), box = c.el.closest('[data-nbpcal]'), n = db.notes.find(x => x.id === c.id);
  if (d && box && n && nbSetDate(n, box.dataset.src, d.dataset.nbcday)) { persist(); nbRerender(); }
  else if (d && box && !typeById(box.dataset.src)) toast('Choisis une étiquette Date dans les réglages de la page pour changer les dates en glissant.');
}, true);
document.addEventListener('click', e => {
  let b;
  if ((b = e.target.closest('.nbcchip'))) { e.stopPropagation(); return; }
  if ((b = e.target.closest('[data-nbpcalnav]'))) { e.stopPropagation(); const [p, dir] = b.dataset.nbpcalnav.split(':'), st = NB_CAL['p' + p] || (NB_CAL['p' + p] = {}), now = new Date(), d = new Date(st.y ?? now.getFullYear(), (st.mo ?? now.getMonth()) + +dir, 1); st.y = d.getFullYear(); st.mo = d.getMonth(); nbRerender(); return; }
  if ((b = e.target.closest('.nbcday[data-nbcday]'))) {
    e.stopPropagation(); const box = b.closest('[data-nbpcal]'), t = typeById(box.dataset.src);
    openForm(); if (form.note && t && t.kind === 'date') { form.note.tagv = form.note.tagv || []; form.note.tagv.push({ t: t.id, v: { d: b.dataset.nbcday } }); refreshForm(); }
  }
}, true);

/* ============ la page en tableau ============ */
function nbPageTabHTML(pg, ns) {
  const cols = nbTypesAt(pg).slice(0, 8), st = (state.nbTabSort || {})[pg.id] || {};
  let rows = ns.slice();
  if (st.col) { rows = st.col === 'titre' ? rows.sort((a, b) => nbTitle(a).toLowerCase() < nbTitle(b).toLowerCase() ? -1 : 1) : nbSortNotes(rows, 'valeur', st.col); if (st.dir < 0) rows.reverse(); }
  const cell = (n, t) => { const tg = (n.tagv || []).find(x => x.t === t.id); if (t.kind === 'case') return nbCaseHTML(!!(tg && tg.v), n.seed); return tg ? esc(fmtValue(t, tg.v, n)) : ''; };
  const th = (k, l) => `<th><button data-nbtsort="${pg.id}|${k}">${esc(l)}${st.col === k ? (st.dir < 0 ? ' ↑' : ' ↓') : ''}</button></th>`;
  return `<div class="nbtab nbptab"><table><thead><tr>${th('titre', 'Note')}${cols.map(t => th(t.id, t.name)).join('')}</tr></thead><tbody>${rows.map(n => `<tr><td><button class="nbli" data-nbopenote="${n.id}"><span class="t">${esc(nbTitle(n))}</span></button></td>${cols.map(t => `<td><button class="nbcell" data-nbcell="${n.id}:${t.id}">${cell(n, t) || '<span class="vide">·</span>'}</button></td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}
document.addEventListener('click', e => {
  let b;
  if ((b = e.target.closest('[data-nbopenote]'))) { e.stopPropagation(); openForm(b.dataset.nbopenote); }
  else if ((b = e.target.closest('[data-nbtsort]'))) { e.stopPropagation(); const [p, k] = b.dataset.nbtsort.split('|'); state.nbTabSort = state.nbTabSort || {}; const cur = state.nbTabSort[p] || {}; state.nbTabSort[p] = { col: k, dir: cur.col === k ? -(cur.dir || 1) : 1 }; nbRerender(); }
  else if ((b = e.target.closest('[data-nbcell]'))) {
    e.stopPropagation(); const [id, tid] = b.dataset.nbcell.split(':'), n = db.notes.find(x => x.id === id), t = typeById(tid); if (!n || !t) return;
    if (t.kind === 'case') { let tg = (n.tagv || []).find(x => x.t === tid); if (!tg) { tg = { t: tid, v: false }; (n.tagv = n.tagv || []).push(tg); } tg.v = !tg.v; touch(n); persist(); nbRerender(); return; }
    if (!(n.tagv || []).some(x => x.t === tid)) (n.tagv = n.tagv || []).push({ t: tid, v: emptyValue(t) });
    nbPopOpen(b, nbTagEditHTML(n)); nbPop.note = n; nbPop.cell = b.dataset.nbcell;
  }
}, true);

/* ============ la page en frise ============ */
function nbPageFriseHTML(pg, ns) {
  const src = (pg.vue || {}).dateSrc || 'cree', it = ns.map(n => ({ n, d: nbDayOf(n, src) })), dated = it.filter(x => x.d).sort((a, b) => a.d < b.d ? -1 : a.d > b.d ? 1 : 0), none = it.filter(x => !x.d);
  let last = '', out = '';
  dated.forEach(({ n, d }) => { const mk = d.slice(0, 7); if (mk !== last) { last = mk; out += `<div class="nbfm">${NB_MOIS[+d.slice(5, 7) - 1]} ${d.slice(0, 4)}</div>`; } out += `<div class="nbpfi"><svg class="nbfdot" viewBox="0 0 10 10" aria-hidden="true">${S(handCircle(5, 5, 2.6, hash(n.id), .25), 1.1, .9)}</svg><span class="nbfd">${esc(fmtDay(d))}</span><div class="nbpfn">${noteHTML(n, { idx: 0 })}</div></div>`; });
  if (none.length) out += `<div class="nbfm">Sans date</div>` + none.map(({ n }) => `<div class="nbpfi"><div class="nbpfn">${noteHTML(n, { idx: 0 })}</div></div>`).join('');
  return `<div class="nbfrise nbpfrise"><svg class="nbfline" viewBox="0 0 10 100" preserveAspectRatio="none" aria-hidden="true">${nbVE(S(handLine(5, 0, 5, 100, hash(pg.id), { amp: .8, bow: 1.2, over: 0 }), 1, .5))}</svg>${out}</div>`;
}

/* ============ la page table blanche : les notes restent là où on les lâche ============ */
function nbPageTableHTML(pg, ns) { return `<div class="nbtb" data-nbtb="${pg.id}">${ns.map((n, i) => noteHTML(n, { idx: i })).join('')}</div>`; }
function nbTbLayout(box) {
  const pg = nodeById(box.dataset.nbtb); if (!pg) return;
  const W = box.clientWidth, gap = 20, colW = isPhone() ? Math.max(140, (W - gap) / 2) : 260, cols = Math.max(1, Math.floor((W + gap) / (colW + gap)));
  const H = new Array(cols).fill(0); let maxY = 0;
  $$('.note', box).forEach(el => {
    const n = db.notes.find(x => x.id === el.dataset.id); if (!n) return;
    const sp = Math.min(cols, +el.dataset.span || 1), w = sp * colW + (sp - 1) * gap + 2 * encrePad(el); el.style.width = w + 'px';
    let x, y;
    if (n.tb && n.tb.p === pg.id) { x = Math.max(0, Math.min(n.tb.x, W - w)); y = Math.max(0, n.tb.y); }
    else { let best = 0, by = Infinity; for (let c = 0; c + sp <= cols; c++) { const yy = Math.max(...H.slice(c, c + sp)); if (yy < by - 1) { by = yy; best = c; } } x = best * (colW + gap); y = by; for (let c = best; c < best + sp; c++) H[c] = by + el.offsetHeight + gap; }
    el.style.transform = `translate(${x}px, ${y}px)`; el._tb = { x, y };
    maxY = Math.max(maxY, y + el.offsetHeight);
    ro.observe(el); drawFrame(el);
  });
  box.style.height = Math.max(480, maxY + 260) + 'px';
}
let nbTbDrag = null;
document.addEventListener('pointerdown', e => {
  const el = e.target.closest('.nbtb .note'); if (!el || e.button > 0) return;
  const touchy = e.pointerType !== 'mouse';
  if (!touchy && !nearEdge(el, e.clientX, e.clientY)) return;
  if (!touchy) e.preventDefault();
  nbTbDrag = { el, x0: e.clientX, y0: e.clientY, p0: { ...el._tb }, on: !touchy, pid: e.pointerId };
  if (touchy) nbTbDrag.timer = setTimeout(() => { if (nbTbDrag) { nbTbDrag.on = true; el.classList.add('lift'); } }, 450);
}, true);
document.addEventListener('pointermove', e => {
  const d = nbTbDrag; if (!d || e.pointerId !== d.pid) return;
  if (!d.on) { if (Math.hypot(e.clientX - d.x0, e.clientY - d.y0) > 8) { clearTimeout(d.timer); nbTbDrag = null; } return; }
  e.preventDefault(); d.moved = true; d.el.classList.add('dragged');
  const x = Math.max(0, d.p0.x + e.clientX - d.x0), y = Math.max(0, d.p0.y + e.clientY - d.y0); d.el.style.transform = `translate(${x}px, ${y}px)`; d.el._tb = { x, y };
}, true);
document.addEventListener('pointerup', e => {
  const d = nbTbDrag; if (!d || e.pointerId !== d.pid) return; nbTbDrag = null; clearTimeout(d.timer);
  d.el.classList.remove('dragged', 'lift');
  if (!d.moved) return;
  const n = db.notes.find(x => x.id === d.el.dataset.id), pg = n && nodeById(d.el.closest('.nbtb').dataset.nbtb); if (!n || !pg) return;
  n.tb = { p: pg.id, x: Math.round(d.el._tb.x), y: Math.round(d.el._tb.y) }; persist(); nbTbLayout(d.el.closest('.nbtb'));
  const sup = ev => { ev.stopPropagation(); ev.preventDefault(); }; document.addEventListener('click', sup, { capture: true, once: true }); setTimeout(() => document.removeEventListener('click', sup, true), 300);
}, true);
view.addEventListener('touchmove', e => { if (nbTbDrag && nbTbDrag.on) e.preventDefault(); }, { passive: false });

/* ============ les pages voisines ============ */
function nbVoisinesHTML(pg) {
  const parle = new Map(), cite = new Map();
  notesOf(pg.id).forEach(n => nbRefs(n).forEach(r => { if (!(r.k === 'page' && r.id === pg.id)) parle.set(r.k + ':' + r.id, r); }));
  db.notes.forEach(n => { if (n.deleted || n.pageId === pg.id) return; if (nbRefs(n).some(r => r.k === 'page' && r.id === pg.id)) { const p = nodeById(n.pageId); if (p && !p.deleted) cite.set(p.id, p); } });
  if (!parle.size && !cite.size) return '';
  return `<footer class="nbvois">${nbTrait(hash(pg.id + 'v'))}${parle.size ? `<p><span class="k2">Cette page parle de</span> ${[...parle.values()].map(r => `<button class="tref" data-goref="${r.k}:${r.id}">${esc(refTitle(r))}</button>`).join(', ')}</p>` : ''}${cite.size ? `<p><span class="k2">On en parle dans</span> ${[...cite.values()].map(p => `<button class="tref" data-goref="page:${p.id}">${esc(p.title || 'Page sans nom')}</button>`).join(', ')}</p>` : ''}</footer>`;
}

/* ============ une note à la fois ============ */
function nbRenderOne(pg) {
  const ns = nbPageNotes(pg); if (!ns.length) { state.nbOne = null; return renderPage(); }
  const st = state.nbOne; st.i = (st.i + ns.length) % ns.length; const n = ns[st.i];
  view.innerHTML = `<div class="tri nbone"><header class="pagehead" style="margin-bottom:6px"><div class="crumb">${esc(pg.title || 'Page sans nom')} · ${st.i + 1} sur ${ns.length}</div></header>
    <div class="one">${noteHTML(n, { big: false })}</div>
    <div class="nbonenav"><button class="dlink" data-nbonego="-1">‹ précédente</button><button class="dlink" data-nbonex>la page</button><button class="dlink" data-nbonego="1">suivante ›</button></div></div>`;
  const el = $('.one .note', view); if (el) { el.style.width = '100%'; el.classList.remove('reveal'); ro.observe(el); drawFrame(el); }
  watchNotes(view);
}
document.addEventListener('click', e => {
  let b;
  if ((b = e.target.closest('[data-nbonego]'))) { e.stopPropagation(); if (state.nbOne) { state.nbOne.i += +b.dataset.nbonego; render(); } }
  else if ((b = e.target.closest('[data-nbonex]'))) { e.stopPropagation(); state.nbOne = null; render(); }
}, true);
document.addEventListener('keydown', e => {
  if (!state.nbOne || state.view !== 'page' || sheetKind || nbPop || /input|textarea/i.test(e.target.tagName) || e.target.isContentEditable) return;
  if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); state.nbOne.i += e.key === 'ArrowRight' ? 1 : -1; render(); }
  else if (e.key === 'Escape') { state.nbOne = null; render(); }
});

/* ============ la page ============ */
const nbRP3 = renderPage;
renderPage = function () {
  const pg = nodeById(state.page);
  if (pg) nbLocalSet('nb-vues', pg.id);
  if (pg && state.nbOne && state.nbOne.page === pg.id) return nbRenderOne(pg);
  state.nbOne = null;
  nbRP3();
  if (!pg) return;
  const head = $('.pagehead', view), btns = head && $('.nbheadbtns', head); if (!btns) return;
  const v = pg.vue || {}, on = Object.keys(v).some(k => v[k] && !(Array.isArray(v[k]) && !v[k].length));
  btns.insertAdjacentHTML('afterbegin', `<button class="nbhb${on ? ' on' : ''}" data-nbpgset="${pg.id}" aria-label="Réglages de la page" title="Réglages de la page">${reglagesIcon()}</button>`);
  let after = $('.nbrulemeta', head) || $('.meta', head);
  const add = html => { after.insertAdjacentHTML('afterend', html); after = after.nextElementSibling; };
  if (pg.rule && pg.rule.attente) { const k = nbRulePreview(pg); add(`<button class="meta nbwait" data-nbrule="${pg.id}">La règle attend ton accord${k ? ` : ${k > 1 ? k + ' notes changeraient' : 'une note changerait'} de page` : ''}</button>`); }
  const wait = notesOf(pg.id).filter(nbWaiting);
  if (wait.length) add(`<button class="meta nbwait" data-nbwait="${pg.id}">${wait.length > 1 ? wait.length + ' notes attendent leur date' : 'Une note attend sa date'}</button>`);
  const ns = nbPageNotes(pg);
  if (v.resume && v.resume.length) add(nbResumeHTML(ns, v.resume, hash(pg.id), true));
  /* le corps, quand la page n'est pas une simple mosaïque */
  const f = v.forme || 'mosaique', grp = f === 'mosaique' && v.groupe && v.groupe.par, lim = f === 'mosaique' && !grp && v.montrer;
  if (ns.length && (f !== 'mosaique' || grp || lim)) {
    let body = null;
    if (f === 'calendrier') body = nbPageCalHTML(pg, ns);
    else if (f === 'tableau') body = nbPageTabHTML(pg, ns);
    else if (f === 'frise') body = nbPageFriseHTML(pg, ns);
    else if (f === 'table') body = nbPageTableHTML(pg, ns);
    else if (grp) body = nbGroupedHTML(pg, ns);
    else if (lim) {
      const shown = Math.min(ns.length, v.montrer + ((state.nbMore || {})[pg.id] || 0)), rest = ns.length - shown, plus = v.plus === 0 ? rest : Math.min(v.plus || 20, rest);
      body = `<div class="mosaic">${ns.slice(0, shown).map((n, i) => noteHTML(n, { idx: i })).join('')}</div>${rest > 0 ? `<div class="nbmore">${nbTrait(hash(pg.id + 'm'))}<button class="dlink" data-nbmore="${pg.id}">+ ${plus === rest ? (rest > 1 ? 'les ' + rest + ' autres' : 'la dernière') : plus + ' autres'}</button><small>il en reste ${rest}</small></div>` : ''}`;
    }
    if (body != null) {
      while (head.nextSibling) head.nextSibling.remove();
      head.insertAdjacentHTML('afterend', body);
      $$('#view .mosaic').forEach(layoutMosaic);
      $$('#view .nbpfn .note').forEach(el => { el.style.width = '100%'; ro.observe(el); drawFrame(el); });
      const tb = $('#view .nbtb'); if (tb) nbTbLayout(tb);
      watchNotes(view); inkify(view);
    }
  }
  $$('#view .note').forEach(el => { const n = db.notes.find(x => x.id === el.dataset.id); if (n && nbRevenue(n) && !$('.nbrevenue', el)) el.insertAdjacentHTML('beforeend', '<span class="nbrevenue">revenue</span>'); });
  if (v.voisines) view.insertAdjacentHTML('beforeend', nbVoisinesHTML(pg));
  nbSerieCheck();
};
function nbWaitHTML(pg) {
  const ws = notesOf(pg.id).filter(nbWaiting).sort((a, b) => a.until < b.until ? -1 : 1);
  return `<span class="k">Elles attendent leur date</span><div class="nbpicks">${ws.map(n => `<div class="nbwrow"><span>${esc(nbTitle(n))}<small>le ${esc(fmtDay(n.until))}</small></span><button class="tlink" data-nbwnow="${n.id}">maintenant</button></div>`).join('') || '<p class="hint">Plus rien n’attend.</p>'}</div>`;
}
document.addEventListener('click', e => {
  let b;
  if ((b = e.target.closest('[data-nbwait]'))) { e.stopPropagation(); const pg = nodeById(b.dataset.nbwait); nbPopOpen(b, nbWaitHTML(pg)); nbPop.wait = pg; }
  else if (nbPop && nbPop.wait && (b = e.target.closest('[data-nbwnow]'))) { e.stopPropagation(); const n = db.notes.find(x => x.id === b.dataset.nbwnow); if (n) { n.until = null; n.nbBack = false; touch(n); persist(); } const pg = nbPop.wait; nbRerender(); const a = $(`[data-nbwait="${pg.id}"]`, view); if (a) { nbPop.anchor = a; nbPopFill(nbWaitHTML(pg)); } else nbPopClose(); }
}, true);

/* ============ « Pas avant le… » : dans les Réglages de la note ============ */
const nbFavRow0 = nbFavRow;
nbFavRow = function (n) {
  return nbFavRow0(n) + `<div class="rgsec"><span class="k2">Pas avant le</span><div class="famrow nbuntil"><input type="date" data-nbuntil value="${esc(n.until || '')}">${n.until ? '<button class="famb" data-nbuntilx>Aucune date</button>' : ''}</div>
    <p class="hint" style="margin:2px 0 0">Jusqu’à ce jour, la note reste cachée ; puis elle revient en haut de sa page.</p></div>`;
};
document.addEventListener('change', e => { if (!e.target.matches('[data-nbuntil]') || !form.note) return; form.note.until = e.target.value || null; form.note.nbBack = false; touchF(); refreshForm(); });
document.addEventListener('click', e => { const b = e.target.closest('[data-nbuntilx]'); if (!b || !form.note) return; e.stopPropagation(); form.note.until = null; form.note.nbBack = false; touchF(); refreshForm(); }, true);

/* ============ le modèle de note d'une page (le + crée…) ; le + d'un tableau de bord pose la note dans les Pages volantes du livre ============ */
const nbOF2 = openForm;
openForm = function (id, type) {
  if (id) return nbOF2.apply(this, arguments);
  const pg = state.view === 'page' && nodeById(state.page), m = pg && pg.vue && pg.vue.modele;
  const p = m && m.preset && (db.presets || []).find(x => x.id === m.preset && !x.deleted);
  const r = nbOF2.call(this, id, m && (m.type || p) && (!type || type === 'text') ? (m.type || (p && p.kind) || type) : type);
  if (p && form.note) { applyPreset(p.id); refreshForm(); }
  /* l'onglet ouvert (s'il y en a un) donne sa valeur à la nouvelle note */
  if (pg && form.note && form.isNew && nbTabGives && nbTabGives.page === pg.id && nbTabGives.gives.length && $('#view .nbgtabs')) { nbTabGives.gives.forEach(g => nbGiveCond(form.note, g, true)); refreshForm(); }
  const bk = state.view === 'draft' ? state.nbDraftBook : state.view === 'tags' ? (state.tagBook || state.book) : state.view === 'library' ? null : state.book;
  if (form.note && form.isNew && form.dest && form.dest.kind === 'volantes' && bk && bookById(bk)) form.dest = { kind: 'marge', bookId: bk };
  return r;
};

/* ============ Rangement : tous les endroits où la note est ============ */
function nbAussiHTML(n) {
  const ps = nbAussiDans(n); if (!ps.length) return '';
  const all = !!form.nbAussi, shown = all ? ps : ps.slice(0, 2);
  return `<div class="nbaussi"><small>Aussi dans</small> ${shown.map(p => esc(p.title || 'Page sans nom')).join(', ')}${ps.length > 2 ? ` <button class="tlink" data-nbaussi>${all ? 'moins' : '+ ' + (ps.length - 2)}</button>` : ''}</div>`;
}
document.addEventListener('click', e => { const b = e.target.closest('[data-nbaussi]'); if (!b) return; e.stopPropagation(); form.nbAussi = !form.nbAussi; refreshForm(); }, true);

/* ============ le menu : les états, les pages qui lèvent la main ============ */
const nbRD1 = renderDrawer;
renderDrawer = function () {
  nbRD1();
  db.nodes.forEach(x => {
    if (x.deleted) return;
    if (x.etat === 'terminee') { $$(`#drawer [data-mline="${x.id}"]`).forEach(l => l.classList.add('nbfini')); const m = $(`#drawer [data-nbchap="${x.id}"]`); if (m) m.closest('.mboite').classList.add('nbfini'); }
    if (x.kind === 'page' && x.vue && x.vue.main && nbPageNotes(x).some(n => nbRevenue(n) || nbDatedToday(n))) $$(`#drawer [data-mline="${x.id}"] .txt`).forEach(t => { if (!$('.nbmain', t)) t.insertAdjacentHTML('beforeend', '<span class="nbmain" aria-label="Quelque chose aujourd’hui"></span>'); });
  });
};
/* l'état d'un chapitre (ou d'une page) depuis Atelier › Sommaire */
document.addEventListener('click', e => {
  let b;
  if ((b = e.target.closest('[data-nbetat]'))) {
    e.stopPropagation(); const x = nodeById(b.dataset.nbetat); if (!x) return;
    nbPopOpen(b, `<span class="k">« ${esc(x.title || 'Sans nom')} »</span>${nbFam([['', 'En cours'], ['terminee', 'Terminé'], ['repos', 'Au repos']].map(([k, l]) => [k, x.kind === 'page' ? l.replace('Terminé', 'Terminée') : l]), 'data-nbetatset', v => v === (x.etat || ''))}<p class="hint">Terminé : pâle dans le menu (et replié). Au repos : retiré du menu, gardé dans le sommaire.</p>`);
    nbPop.etat = x;
  } else if (nbPop && nbPop.etat && (b = e.target.closest('[data-nbetatset]'))) { e.stopPropagation(); nbPop.etat.etat = b.dataset.nbetatset || null; touch(nbPop.etat); persist(); nbPopClose(); nbRerender(); }
}, true);

/* ============ glisser une note : vers une page liée (onglets en haut), un intercalaire, ou le menu ============ */
let nbDT = null;
function nbDragStart() {
  nbDT = { menuT: null };
  const pg = state.view === 'page' && nodeById(state.page); if (!pg) return;
  const sis = db.nodes.filter(p => p.kind === 'page' && !p.deleted && p.bookId === pg.bookId && (p.parentId || null) === (pg.parentId || null) && p.rule && p.rule.mode === 'lie');
  if (!sis.length || (sis.length === 1 && sis[0].id === pg.id)) return;
  const z = document.createElement('div'); z.className = 'nbdzone';
  z.innerHTML = sis.map(p => `<span class="nbdtab${p.id === pg.id ? ' ici' : ''}" data-nbdrop="${p.id}">${esc(p.title || 'Page sans nom')}</span>`).join('');
  app.appendChild(z); nbDT.zone = z; requestAnimationFrame(() => z.classList.add('on'));
}
function nbDragStop() { if (!nbDT) return; clearTimeout(nbDT.menuT); if (nbDT.zone) nbDT.zone.remove(); $$('.nbover').forEach(x => x.classList.remove('nbover')); nbDT = null; }
function nbDropTo(n, pageId) {
  const p = nodeById(pageId); if (!p || p.deleted || n.pageId === p.id) return false;
  const from = n.pageId;
  n.pageId = p.id; n.bookId = p.bookId; touch(n);
  if (p.rule && p.rule.mode === 'lie') { nbRehome({ quiet: true }); if (n.pageId !== p.id) { n.pageId = p.id; n.bookId = p.bookId; } n._nbp = n.pageId; n.nbStay = p.id; n.nbStayAt = n.updatedAt; }
  if (typeof nbRgArrive === 'function') nbRgArrive(n, p, from);   /* elle y arrive comme une nouvelle note (reglages.js) */
  toast(`Rangée dans « ${p.title || 'Page sans nom'} ».`);
  return true;
}
window.addEventListener('pointermove', e => {
  if (!DRAG.el || !DRAG.on) return;
  if (!nbDT) nbDragStart();
  $$('.nbover').forEach(x => x.classList.remove('nbover'));
  const o = document.elementFromPoint(e.clientX, e.clientY);
  const t = o && (o.closest('[data-nbdrop]') || o.closest('[data-nbsec]') || o.closest('#drawer [data-go]') || o.closest('#btnMenu'));
  if (t) t.classList.add('nbover');
  if (o && o.closest('#btnMenu')) { if (!nbDT.menuT) nbDT.menuT = setTimeout(() => openDrawer(true), 380); } else { clearTimeout(nbDT.menuT); nbDT.menuT = null; }
}, true);
window.addEventListener('pointerup', e => {
  if (!DRAG.el || !DRAG.on) { nbDragStop(); return; }
  const o = document.elementFromPoint(e.clientX, e.clientY), n = db.notes.find(x => x.id === DRAG.el.dataset.id);
  let done = false;
  const zone = o && o.closest('[data-nbdrop]'), sec = !zone && o && o.closest('[data-nbsec]'), line = !zone && !sec && o && o.closest('#drawer [data-go]');
  if (n && zone) done = nbDropTo(n, zone.dataset.nbdrop);
  else if (n && line) { done = nbDropTo(n, line.dataset.go); openDrawer(false); }
  else if (n && sec) {
    const from = DRAG.el.closest('[data-nbsec]'), s = NB_SECS[sec.dataset.nbsec];
    if (s && s.gives.length && (!from || from.dataset.nbsec !== sec.dataset.nbsec)) { s.gives.forEach(g => nbGiveCond(n, g, true)); touch(n); done = true; }
  }
  if (done) {
    DRAG.el.classList.remove('dragged'); if (DRAG.box) DRAG.box.classList.remove('dragging'); DRAG.el = null; DRAG.sup = true;
    persist(); nbDragStop(); nbRerender(); return;
  }
  nbDragStop();
}, true);

/* ============ les Pages volantes de chaque livre ; le livre « Notes griffonnées » ============ */
const NB_GRIFFON = 'b-griffonnees';
function nbGriffon() {
  let b = bookById(NB_GRIFFON);
  if (!b && db.notes.some(n => !n.deleted && !n.pageId && !n.bookId)) {
    const t = new Date().toISOString(); b = { id: NB_GRIFFON, title: 'Notes griffonnées', resume: 'Les notes rattachées à aucun livre.', seed: hash(NB_GRIFFON), fixe: true, createdAt: t, updatedAt: t, deleted: false };
    db.books.push(b);
  }
  if (b) db.notes.forEach(n => { if (!n.deleted && !n.pageId && !n.bookId) { n.bookId = b.id; touch(n); } });
  return b;
}
/* les Pages volantes : depuis le menu d'un livre, celles de ce livre ; depuis la bibliothèque, toutes */
function nbDrafts() { const all = db.notes.filter(n => n.pageId === null && !n.deleted); return state.nbDraftBook ? all.filter(n => n.bookId === state.nbDraftBook) : all; }
document.addEventListener('click', e => { const b = e.target.closest('[data-go-draft]'); if (!b) return; state.nbDraftBook = b.closest('#drawer') ? state.book : null; }, true);
const nbRDraft = renderDraft;
renderDraft = function () {
  if (nbGriffon()) persist();
  if (nbRehome()) persist();   /* les pages liées « tout le livre » prennent aussi les Pages volantes */
  nbRDraft();
  const b = state.nbDraftBook && bookById(state.nbDraftBook), head = $('.pagehead', view); if (!b || !head) return;
  $('.crumb', head).innerHTML = `<button data-go-book="${b.id}">${esc(b.title || 'Sans titre')}</button>`;
  const routes = db.nodes.filter(p => p.kind === 'page' && !p.deleted && p.bookId === b.id && p.rule && p.rule.mode === 'lie' && p.rule.scope === 'livre' && nbReadyR(p.rule));
  if (routes.length) head.insertAdjacentHTML('beforeend', `<p class="nbroutes">Ici, ${routes.map(p => `les notes « ${esc(nbShortR(p.rule))} » vont dans <button class="tref" data-goref="page:${p.id}">${esc(p.title || 'Page sans nom')}</button>`).join(', ')}.</p>`);
};

/* ============ l'allure ============ */
document.head.insertAdjacentHTML('beforeend', `<style id="nb-pages">
.nbtrait { display: block; width: 100%; height: 6px; overflow: visible; }
.nbresume { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; margin-top: 6px; font-family: var(--f-mono); font-size: 10.5px; letter-spacing: .08em; text-transform: uppercase; opacity: .6; }
.nbresume .nbrbar { width: 120px; height: 6px; overflow: visible; }
.nbsec { margin: 0 0 30px; }
.nbsech { display: flex; align-items: baseline; gap: 10px; }
.nbsech h2 { font-family: var(--f-title); font-weight: 400; font-size: 22px; margin: 0; }
.nbsech .n { font-family: var(--f-mono); font-size: 11px; opacity: .5; }
.nbsech .nbplus { margin-left: auto; opacity: .45; }
.nbsech .nbfold { width: 18px; height: 18px; display: grid; place-items: center; opacity: .55; transition: transform .2s; }
.nbsech .nbfold[aria-expanded="true"] { transform: rotate(90deg); }
.nbsech .nbfold svg { width: 12px; height: 12px; overflow: visible; }
.nbsec > .nbtrait { margin: 4px 0 16px; opacity: .9; }
.nbgtabs { display: flex; flex-wrap: wrap; gap: 6px 22px; margin: 0 0 18px; font-family: var(--f-title); font-size: 19px; }
.nbgtabs button { opacity: .45; } .nbgtabs button small { font-family: var(--f-mono); font-size: 10px; opacity: .7; }
.nbgtabs button[aria-current="true"] { opacity: 1; text-decoration: underline; text-underline-offset: 6px; text-decoration-thickness: 1px; }
.nbtabadd { margin: -8px 0 10px; }
.nbmore { display: grid; justify-items: center; gap: 6px; margin: 18px auto 0; max-width: 420px; }
.nbmore small { font-family: var(--f-mono); font-size: 9.5px; opacity: .45; }
.nbpcal .calh { display: flex; justify-content: space-between; align-items: center; font-family: var(--f-title); font-size: 22px; margin-bottom: 10px; }
.nbpcal .calh button { font-size: 20px; opacity: .55; padding: 0 8px; }
.nbcgrid { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 4px; }
.nbcgrid .cw { font-family: var(--f-mono); font-size: 9.5px; letter-spacing: .1em; text-transform: uppercase; opacity: .5; text-align: center; padding-bottom: 4px; }
.nbcday { min-height: 92px; padding: 4px 5px; border-radius: 4px; display: grid; align-content: start; gap: 3px; cursor: pointer; background: var(--ink-08, rgba(127,127,127,.06)); min-width: 0; }
.nbcday.vide { background: none; cursor: default; }
.nbcday .d { font-family: var(--f-title); font-size: 15px; opacity: .7; }
.nbcday.today .d { text-decoration: underline; text-underline-offset: 3px; opacity: 1; }
.nbcday.over { outline: 1px dashed currentColor; outline-offset: -2px; }
.nbcchip { display: block; width: 100%; text-align: left; font-size: 12.5px; line-height: 1.25; padding: 2px 5px; border-radius: 3px; background: var(--paper); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; cursor: grab; touch-action: none; }
#app.phone .nbcday { min-height: 60px; } #app.phone .nbcchip { font-size: 10.5px; padding: 1px 3px; }
.nbcnone { margin-top: 18px; display: flex; flex-wrap: wrap; gap: 6px; align-items: baseline; } .nbcnone .nbcchip { width: auto; }
.nbptab table { font-size: 15px; }
.nbptab th button { font: inherit; letter-spacing: inherit; text-transform: inherit; opacity: .9; }
.nbcell { width: 100%; text-align: left; min-height: 22px; } .nbcell .vide { opacity: .25; }
.nbcell .nbcase, .nbcell .nbcase svg { width: 15px; height: 15px; }
.nbpfrise { max-width: 640px; } .nbpfi { position: relative; display: grid; gap: 4px; margin-bottom: 18px; }
.nbpfi .nbfdot { position: absolute; left: -22px; top: 4px; width: 12px; height: 12px; overflow: visible; background: var(--paper); border-radius: 50%; }
.nbpfn { position: relative; } .nbpfn .note { position: relative; transform: none !important; }
.nbtb { position: relative; min-height: 480px; }
.nbtb .note { position: absolute; left: 0; top: 0; }
.nbtb .note.dragged { z-index: 20; opacity: .9; cursor: grabbing; }
.nbvois { margin: 40px 0 10px; max-width: 760px; display: grid; gap: 6px; font-size: 15px; }
.nbvois .k2 { margin-right: 8px; font-family: var(--f-mono); font-size: 9.5px; letter-spacing: .12em; text-transform: uppercase; opacity: .55; }
.nbaussi { margin-top: 4px; font-size: 13px; opacity: .8; } .nbaussi small { font-family: var(--f-mono); font-size: 9px; letter-spacing: .12em; text-transform: uppercase; opacity: .7; margin-right: 6px; }
#drawer .mligne.nbfini, #drawer .mboite.nbfini { opacity: .4; }
#drawer .mligne.nbfini .txt::after { content: " ✓"; font-style: normal; }
#drawer .nbmain { display: inline-block; width: 6px; height: 6px; margin-left: 6px; border-radius: 50%; background: currentColor; vertical-align: middle; opacity: .8; }
.nbrow.nbetat-terminee { opacity: .5; }
.nbrow.nbetat-repos .t { font-style: italic; opacity: .55; }
.note.dragged { pointer-events: none; z-index: 30; }
.nbdzone { position: absolute; z-index: 45; left: 50%; top: 58px; transform: translate(-50%, -8px); display: flex; gap: 8px; flex-wrap: wrap; justify-content: center; max-width: calc(100% - 32px); opacity: 0; transition: opacity .18s, transform .18s; pointer-events: none; }
.nbdzone.on { opacity: 1; transform: translate(-50%, 0); pointer-events: auto; }
.nbdtab { padding: 8px 16px 9px; border: 1px solid var(--ink-35, rgba(127,127,127,.4)); border-top: 0; border-radius: 0 0 8px 8px; background: var(--paper); font-family: var(--f-title); font-size: 16px; box-shadow: 0 6px 16px rgba(0,0,0,.18); }
.nbdtab.ici { opacity: .4; }
.nbdtab.nbover, .nbsec.nbover > .nbsech h2, .nbgtabs button.nbover, #drawer .nbover, #btnMenu.nbover { text-decoration: underline; text-underline-offset: 5px; }
.nbdtab.nbover { background: color-mix(in srgb, var(--ink) 10%, var(--paper)); }
.nbsec.nbover { outline: 1px dashed var(--ink-35, rgba(127,127,127,.4)); outline-offset: 8px; border-radius: 4px; }
.nbroutes { margin: 8px 0 0; font-style: italic; opacity: .7; max-width: 70ch; }
</style>`);
