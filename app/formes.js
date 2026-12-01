/* Grimoire Ink Notebook — les formes (chargé après regard.js).
   - l'ordre des notes (modules et pages) : à la main, récentes, anciennes, par date, par valeur, au hasard (le même tout le jour) ;
   - les formes d'un module : mosaïque, liste, un nombre, colonnes, calendrier, frise, pixels, tableau ;
   - les modules Répartition (toucher une valeur filtre les autres modules), Pages récentes, Une note ;
   - le tableau de bord rangé en vraie mosaïque (sans trous) ; la disposition des nouveaux chapitres ;
   - les Réglages d'une page (ordre, nouvelles notes au début ou à la fin), la lecture une note à la fois ;
   - « Pas avant le… » (Réglages de la note) ; créer d'un coup les pages liées d'une étiquette. */
/* global db, state, settings, form, persist, render, toast, esc, $, $$, view, app, uid, hash, typeById, nodeById, bookById, pagesOf, notesOf,
   pathOf, children, touch, kindOf, noteText, noteHTML, layoutMosaic, watchNotes, inkify, isPhone, plural, relTime, fmtDay, fmtValue, GNAME, GENRES,
   NOTE_ICONS, echLabel, S, handLine, handCircle, reglagesIcon, ro, drawFrame, nearEdge, newNode, touchF, refreshForm, sheetKind,
   nbPop, nbPopOpen, nbPopFill, nbPopClose, nbLieu, nbGarde, nbLieuNotes, nbLieuPages, nbLieuTypes, nbWhere, nbModTitle, nbRerender, nbArrange,
   nbMatches, nbCondReady, nbCondHTML, nbPhrase, nbTypesAt, nbDateOf, nbISO, nbLocal, nbLocalSet, nbWaiting, nbBack, nbPageNotes, nbFavRow */

/* ============ le titre court d'une note ============ */
function nbTitle(n) { const t = (n.titre || noteText(n) || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(); return t ? (t.length > 80 ? t.slice(0, 78) + '…' : t) : (GNAME[kindOf(n)] || 'Note'); }
const nbHint = s => `<p class="hint">${s}</p>`;
const nbFam = (rows, attr, cur) => `<div class="famrow">${rows.map(([v, l]) => `<button class="famb" ${attr}="${esc(v)}" aria-current="${cur(v)}">${esc(l)}</button>`).join('')}</div>`;
const NB_MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];

/* ============ l'ordre ============ */
const NB_ORDRES = [['main', 'À la main'], ['recent', 'Les plus récentes'], ['ancien', 'Les plus anciennes'], ['date', 'Par date'], ['valeur', 'Par valeur'], ['hasard', 'Au hasard']];
function nbDateKey(n, src) {
  if (!src || src === 'cree') return Date.parse(n.createdAt);
  if (src === 'modif') return Date.parse(n.updatedAt);
  const t = typeById(src); if (!t) return NaN;
  const d = nbDateOf(n, t, (n.tagv || []).find(x => x.t === src)); return d ? +d : NaN;
}
function nbValKey(n, tagId) {
  const t = typeById(tagId); if (!t) return NaN;
  const tg = (n.tagv || []).find(x => x.t === tagId), v = tg ? tg.v : null;
  if (v == null || v === '' || (Array.isArray(v) && !v.length)) return NaN;
  switch (t.kind) {
    case 'choix': { const i = (t.values || []).findIndex(x => x.id === v); return i < 0 ? NaN : i; }
    case 'multi': { const is = v.map(id => (t.values || []).findIndex(x => x.id === id)).filter(i => i >= 0); return is.length ? Math.min(...is) : NaN; }
    case 'note': return -v;                       /* les mieux notées d'abord */
    case 'echelle': return v.n ? -v.n : NaN;
    case 'case': return v ? 1 : 0;                /* les pas cochées d'abord */
    case 'nombre': return +v;
    case 'date': return v.d ? Date.parse(v.d) : NaN;
    case 'texte': return String(v[0] || '').toLowerCase();
    default: return NaN;
  }
}
function nbSortNotes(ns, ordre, tag) {
  const a = ns.slice();
  if (!ordre || ordre === 'main') return a;
  if (ordre === 'recent') return a.sort((x, y) => Date.parse(y.updatedAt) - Date.parse(x.updatedAt));
  if (ordre === 'ancien') return a.sort((x, y) => Date.parse(x.createdAt) - Date.parse(y.createdAt));
  if (ordre === 'hasard') { const d = nbISO(new Date()); return a.sort((x, y) => hash(x.id + d) - hash(y.id + d)); }
  const key = ordre === 'date' ? n => nbDateKey(n, tag) : n => nbValKey(n, tag), bad = k => k == null || (typeof k === 'number' && Number.isNaN(k));
  return a.sort((x, y) => { const kx = key(x), ky = key(y); if (bad(kx) || bad(ky)) return bad(kx) - bad(ky); return kx < ky ? -1 : kx > ky ? 1 : 0; });
}
/* une page : son ordre (pg.vue.ordre), utilisé par nbPageNotes (regard.js) */
function nbSortPage(pg, ns) { const v = pg.vue || {}; return nbSortNotes(ns, v.ordre || 'main', v.ordreTag); }
/* une page rangée autrement qu'à la main, ou un tableau de bord : on ne glisse pas les notes (elles se rangent dans leur page) */
document.addEventListener('pointerdown', e => {
  if (e.pointerType !== 'mouse') return;
  const ne = e.target.closest('#view .mosaic .note'); if (!ne || !nearEdge(ne, e.clientX, e.clientY)) return;
  const pg = state.view === 'page' && nodeById(state.page), ordre = pg && pg.vue && pg.vue.ordre;
  if (state.view === 'book' || state.view === 'chap') { e.stopPropagation(); toast('Les notes se rangent dans leur page.'); }
  else if (ordre && ordre !== 'main') { e.stopPropagation(); toast(`Cette page est rangée « ${(NB_ORDRES.find(x => x[0] === ordre) || [, ''])[1].toLowerCase()} ». L’ordre à la main se choisit dans ses réglages.`); }
}, true);
/* une nouvelle note : au début de sa page si la page le demande (appelé par pose(), voir port-maquette.mjs) */
function nbNewNote(n) {
  const pg = n.pageId && nodeById(n.pageId); if (!pg || !pg.vue || pg.vue.nouv !== 'debut') return;
  const os = notesOf(pg.id).filter(x => x !== n).map(x => x.order); n.order = (os.length ? Math.min(...os) : 0) - 1;
}

/* ============ les groupes d'une étiquette (colonnes, répartition, pages liées d'un coup) ============ */
function nbGroupsOf(t) {
  const o = t.opts || {}, c = (op, val) => ({ k: 'tag', tag: t.id, op, val });
  if (t.kind === 'choix' || t.kind === 'multi') return (t.values || []).map(v => ({ label: v.label, cond: c('eq', v.id) }));
  if (t.kind === 'case') return [{ label: 'Cochées', cond: c('coche') }, { label: 'Pas cochées', cond: c('pascoche') }];
  if (t.kind === 'note') { const N = Math.max(1, +o.max || 5), ic = NOTE_ICONS[o.icon] || '★'; return Array.from({ length: N }, (_, i) => N - i).map(k => ({ label: o.display === 'curseur' ? `${k} / ${N}` : ic.repeat(k), cond: c('neq', k), give: c('min', k) })); }
  if (t.kind === 'echelle') { const L = Math.max(2, +o.levels || 5); return Array.from({ length: L }, (_, i) => i + 1).map(k => ({ label: echLabel(o, k), cond: c('eeq', k) })); }
  if (t.kind === 'date' || t.kind === 'auto') return [['passe', 'Passé'], ['auj', 'Aujourd’hui'], ['avenir', 'À venir']].map(([op, l]) => ({ label: l, cond: c(op) }));
  return [];
}
const NB_GROUPABLE = ['choix', 'multi', 'case', 'note', 'echelle'];

/* ============ les formes d'un module ============ */
const NB_FORMES = [['mosaique', 'Mosaïque'], ['liste', 'Liste'], ['nombre', 'Un nombre'], ['colonnes', 'Colonnes'], ['calendrier', 'Calendrier'], ['frise', 'Frise'], ['pixels', 'Pixels'], ['tableau', 'Tableau']];
const NB_MODNOTES = ['recent', 'fav', 'type', 'media', 'tag', 'pick', 'notes'];
const NB_CAL = {};   /* le mois ou l'année affichés, le jour touché : par module, le temps de la séance */
const nbDayOf = (n, src) => { const k = nbDateKey(n, src); return Number.isNaN(k) || k == null ? null : nbISO(new Date(k)); };
const nbLi = n => `<button class="nbli" data-goref="note:${n.id}"><span class="t">${esc(nbTitle(n))}</span><span class="w">${esc(nbWhere(n))}</span></button>`;
const nbVE = svg => svg.replace(/<path /g, '<path vector-effect="non-scaling-stroke" ');
function nbFormeHTML(m, ns, all) {
  switch (m.forme || 'mosaique') {
    case 'liste': return `<div class="nbliste">${ns.map(nbLi).join('')}</div>`;
    case 'nombre': return `<div class="nbnombre"><span class="v">${all.length}</span><span class="l">${all.length > 1 ? 'notes' : 'note'}</span></div>`;
    case 'colonnes': {
      const t = typeById(m.groupTag); if (!t) return nbHint('Choisis l’étiquette des colonnes dans les réglages du module.');
      const gs = nbGroupsOf(t).map(g => ({ label: g.label, items: ns.filter(n => nbMatches(n, g.cond)) })), rest = ns.filter(n => !nbGroupsOf(t).some(g => nbMatches(n, g.cond)));
      if (rest.length) gs.push({ label: 'Sans ' + t.name, items: rest });
      return `<div class="nbcols">${gs.map(g => `<div class="nbcol"><span class="k2">${esc(g.label)}${g.items.length ? ` · ${g.items.length}` : ''}</span>${g.items.map(nbLi).join('')}</div>`).join('')}</div>`;
    }
    case 'calendrier': return nbCalHTML(m, ns);
    case 'frise': return nbFriseHTML(m, ns);
    case 'pixels': return nbPixHTML(m, ns);
    case 'tableau': return nbTabHTML(ns);
    default: return `<div class="mosaic">${ns.map((n, i) => noteHTML(n, { idx: i, src: nbWhere(n) })).join('')}</div>`;
  }
}
function nbDayList(m, by) {
  const st = NB_CAL[m.id] || {}; if (!st.sel) return '';
  const ns = by[st.sel] || [];
  return `<div class="calday"><span class="k2">${esc(fmtDay(st.sel))}</span>${ns.length ? ns.map(nbLi).join('') : '<span class="hint">Rien ce jour-là.</span>'}</div>`;
}
function nbCalHTML(m, ns) {
  const st = NB_CAL[m.id] || (NB_CAL[m.id] = {}), now = new Date(), y = st.y ?? now.getFullYear(), mo = st.mo ?? now.getMonth();
  const by = {}; ns.forEach(n => { const d = nbDayOf(n, m.dateSrc); if (d) (by[d] = by[d] || []).push(n); });
  const lead = (new Date(y, mo, 1).getDay() + 6) % 7, days = new Date(y, mo + 1, 0).getDate(), today = nbISO(now);
  let g = ['L', 'M', 'M', 'J', 'V', 'S', 'D'].map(d => `<span class="cw">${d}</span>`).join('') + '<span></span>'.repeat(lead);
  for (let d = 1; d <= days; d++) { const iso = nbISO(new Date(y, mo, d)), k = (by[iso] || []).length; g += `<button class="cd${iso === today ? ' today' : ''}${st.sel === iso ? ' sel' : ''}" data-nbday="${m.id}:${iso}">${d}${k ? `<i>${'•'.repeat(Math.min(3, k))}</i>` : ''}</button>`; }
  return `<div class="k-cal nbcal"><div class="calh"><button data-nbnav="${m.id}:-1" aria-label="Mois précédent">‹</button><span>${NB_MOIS[mo]} ${y}</span><button data-nbnav="${m.id}:1" aria-label="Mois suivant">›</button></div><div class="calg">${g}</div>${nbDayList(m, by)}</div>`;
}
function nbFriseHTML(m, ns) {
  const it = ns.map(n => ({ n, d: nbDayOf(n, m.dateSrc) })).filter(x => x.d).sort((a, b) => a.d < b.d ? -1 : a.d > b.d ? 1 : 0);
  if (!it.length) return nbHint('Aucune note datée ici.');
  let last = '', out = '';
  it.forEach(({ n, d }) => {
    const mk = d.slice(0, 7);
    if (mk !== last) { last = mk; out += `<div class="nbfm">${NB_MOIS[+d.slice(5, 7) - 1]} ${d.slice(0, 4)}</div>`; }
    out += `<div class="nbfi"><svg class="nbfdot" viewBox="0 0 10 10" aria-hidden="true">${S(handCircle(5, 5, 2.6, hash(n.id), .25), 1.1, .9)}</svg><span class="nbfd">${esc(fmtDay(d))}</span>${nbLi(n)}</div>`;
  });
  return `<div class="nbfrise"><svg class="nbfline" viewBox="0 0 10 100" preserveAspectRatio="none" aria-hidden="true">${nbVE(S(handLine(5, 0, 5, 100, hash(m.id), { amp: .8, bow: 1.2, over: 0 }), 1, .5))}</svg>${out}</div>`;
}
function nbPixHTML(m, ns) {
  const st = NB_CAL[m.id] || (NB_CAL[m.id] = {}), y = st.y ?? new Date().getFullYear(), t = typeById(m.pxTag), lvl = {}, by = {};
  ns.forEach(n => {
    const d = nbDayOf(n, m.dateSrc); if (!d || +d.slice(0, 4) !== y) return;
    (by[d] = by[d] || []).push(n);
    if (!t) { lvl[d] = Math.min(5, (lvl[d] || 0) + 1); return; }
    const tg = (n.tagv || []).find(x => x.t === t.id), v = tg && tg.v, o = t.opts || {};
    const k = t.kind === 'note' ? (v ? Math.ceil(5 * v / Math.max(1, +o.max || 5)) : 0) : t.kind === 'echelle' ? (v && v.n ? Math.ceil(5 * v.n / Math.max(2, +o.levels || 5)) : 0) : t.kind === 'case' ? (v ? 5 : 1) : 1;
    lvl[d] = Math.max(lvl[d] || 0, k);
  });
  let g = '';
  for (let mo = 0; mo < 12; mo++) {
    const days = new Date(y, mo + 1, 0).getDate(); g += `<span class="pxm">${'JFMAMJJASOND'[mo]}</span>`;
    for (let d = 1; d <= 31; d++) { if (d > days) { g += '<span class="px x"></span>'; continue; } const iso = nbISO(new Date(y, mo, d)), l = lvl[iso]; g += `<button class="px${l ? ' l' + l : ''}${st.sel === iso ? ' sel' : ''}" data-nbday="${m.id}:${iso}" title="${esc(fmtDay(iso))}"></button>`; }
  }
  return `<div class="k-pixels nbpix"><div class="calh nbpixh"><button data-nbnav="${m.id}:-1" aria-label="Année précédente">‹</button><span>${y}</span><button data-nbnav="${m.id}:1" aria-label="Année suivante">›</button></div><div class="pxg">${g}</div>${nbDayList(m, by)}</div>`;
}
function nbTabHTML(ns) {
  const cnt = {}; ns.forEach(n => (n.tagv || []).forEach(tg => { if (tg.t && typeById(tg.t)) cnt[tg.t] = (cnt[tg.t] || 0) + 1; }));
  const cols = Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a]).slice(0, 4).map(typeById);
  const cell = (n, t) => { const tg = (n.tagv || []).find(x => x.t === t.id); if (!tg) return ''; return t.kind === 'case' ? nbCaseHTML(!!tg.v, n.seed) : esc(fmtValue(t, tg.v, n)); };
  return `<div class="nbtab"><table><thead><tr><th>Note</th>${cols.map(t => `<th>${esc(t.name)}</th>`).join('')}</tr></thead><tbody>${ns.map(n => `<tr><td><button class="nbli" data-goref="note:${n.id}"><span class="t">${esc(nbTitle(n))}</span></button></td>${cols.map(t => `<td>${cell(n, t)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}
document.addEventListener('click', e => {
  let b;
  if ((b = e.target.closest('[data-nbnav]'))) {
    e.stopPropagation(); const [id, dir] = b.dataset.nbnav.split(':'), st = NB_CAL[id] || (NB_CAL[id] = {}), now = new Date(), isPix = !!b.closest('.nbpix');
    if (isPix) st.y = (st.y ?? now.getFullYear()) + +dir;
    else { const d = new Date(st.y ?? now.getFullYear(), (st.mo ?? now.getMonth()) + +dir, 1); st.y = d.getFullYear(); st.mo = d.getMonth(); }
    st.sel = null; nbRerender();
  } else if ((b = e.target.closest('[data-nbday]'))) {
    e.stopPropagation(); const [id, iso] = b.dataset.nbday.split(':'), st = NB_CAL[id] || (NB_CAL[id] = {}); st.sel = st.sel === iso ? null : iso; nbRerender();
  }
}, true);

/* ============ ce que montre un module ============ */
function nbModBase(m, L) {
  const sc = m.scope || 'ici';
  if (sc === 'tous') return db.notes.filter(n => { const p = !n.deleted && n.pageId && nodeById(n.pageId); return p && !p.deleted && !nbWaiting(n); });
  return nbLieuNotes(sc === 'livre' ? { b: L.b, node: null } : L);
}
/* toutes les notes du module (sans limite), puis celles qu'il montre */
function nbModAll(m, L) {
  let all = nbModBase(m, L);
  const f = state.nbFiltre; if (f && f.key === L.key && f.mod !== m.id) all = all.filter(n => nbMatches(n, f.cond));
  const ctx = L.node ? { node: L.node } : { book: L.b };
  switch (m.kind) {
    case 'fav': return all.filter(n => n.fav);
    case 'type': return all.filter(n => kindOf(n) === m.type);
    case 'media': return all.filter(n => ['image', 'gallery', 'vocal', 'file', 'embed', 'sketch'].includes(kindOf(n)));
    case 'tag': return all.filter(n => nbMatches(n, { tag: m.tag, val: m.val || null }));
    case 'pick': return (m.ids || []).map(id => all.find(n => n.id === id)).filter(Boolean);
    case 'notes': return m.regard && nbCondReady(m.regard) ? all.filter(n => nbMatches(n, m.regard, ctx)) : all;
    default: return all;
  }
}
function nbModShown(m, all) {
  const ordre = m.ordre || (m.kind === 'pick' ? 'main' : 'recent');
  const lim = m.limite === undefined ? ({ recent: 8, media: m.all ? null : 8 }[m.kind] ?? null) : m.limite;
  const ns = nbSortNotes(all, ordre, m.ordreTag);
  return lim ? ns.slice(0, lim) : ns;
}
/* la Répartition : combien de notes par valeur ; toucher une valeur filtre les autres modules du tableau de bord */
function nbRepartHTML(m, L) {
  const t = typeById(m.tag); if (!t) return nbHint('Choisis l’étiquette dans les réglages du module.');
  const all = nbModBase(m, L), gs = nbGroupsOf(t).map(g => ({ ...g, c: all.filter(n => nbMatches(n, g.cond)).length })), max = Math.max(1, ...gs.map(g => g.c));
  const f = state.nbFiltre && state.nbFiltre.mod === m.id && state.nbFiltre.key === L.key ? state.nbFiltre : null;
  return `<div class="nbrepart">${gs.map((g, i) => `<button class="nbrep${f && f.i === i ? ' on' : ''}" data-nbrf="${m.id}:${i}" title="Ne montrer que « ${esc(g.label)} » dans les autres modules">
      <span class="l">${esc(g.label)}</span><svg class="bar" viewBox="0 0 100 8" preserveAspectRatio="none" aria-hidden="true">${g.c ? nbVE(S(handLine(1, 4, Math.max(3, 99 * g.c / max), 4, hash(m.id + i), { amp: .5, bow: .6, over: .4 }), 3.2, .75)) : ''}</svg><span class="n">${g.c || ''}</span></button>`).join('')}</div>`;
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-nbrf], [data-nbrfx]'); if (!b) return;
  e.stopPropagation();
  if (b.dataset.nbrfx != null) { state.nbFiltre = null; nbRerender(); return; }
  const [id, i] = b.dataset.nbrf.split(':'), L = nbLieu(), m = nbGarde(L.key).find(x => x.id === id), t = m && typeById(m.tag); if (!t) return;
  const g = nbGroupsOf(t)[+i], f = state.nbFiltre;
  state.nbFiltre = f && f.mod === id && f.i === +i && f.key === L.key ? null : { key: L.key, mod: id, i: +i, cond: g.cond, label: `${t.name} : ${g.label}` };
  nbRerender();
}, true);
/* les Pages récentes : celles qu'on a ouvertes ou modifiées dernièrement (les visites restent sur l'appareil) */
function nbPagesRecHTML(m, L) {
  const vus = nbLocal('nb-vues');
  const ps = nbLieuPages(L).map(p => { const ns = notesOf(p.id); return { p, c: ns.length, t: Math.max(vus[p.id] || 0, Date.parse(p.updatedAt) || 0, ...ns.map(n => Date.parse(n.updatedAt) || 0)) }; })
    .sort((a, b) => b.t - a.t).slice(0, m.limite || 6);
  return ps.length ? `<div class="nbliste">${ps.map(({ p, c, t }) => `<button class="nbli" data-goref="page:${p.id}"><span class="t">${esc(p.title || 'Page sans nom')}</span><span class="w">${c ? plural(c, 'note', 'notes') + ' · ' : ''}${relTime(new Date(t).toISOString())}</span></button>`).join('')}</div>` : nbHint('Pas encore de page ici.');
}
/* Une note, en grand */
function nbUneHTML(m) {
  const n = m.note && db.notes.find(x => x.id === m.note && !x.deleted);
  return n ? `<div class="nbune">${noteHTML(n, { idx: 0, src: nbWhere(n) })}</div>` : nbHint('Touche « choisir » pour choisir la note.');
}
function nbUnePickHTML(m, q) {
  const L = nbLieu(), nq = String(q || '').toLowerCase();
  const list = nbModBase({ scope: 'livre' }, L).filter(n => !nq || noteText(n).toLowerCase().includes(nq)).sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt)).slice(0, 30);
  return `<span class="k">La note</span><label class="field ink" data-ink="line"><input data-nbuneq value="${esc(q || '')}" placeholder="Chercher" autocomplete="off"></label>
    <div class="nbpicks">${list.map(n => `<button class="popt" data-nbune="${n.id}" aria-current="${m.note === n.id}"><span>${esc(nbTitle(n))}</span><small>${esc(nbWhere(n))}</small></button>`).join('') || nbHint('Aucune note.')}</div>`;
}
document.addEventListener('click', e => {
  let b;
  if ((b = e.target.closest('[data-nbuneopen]'))) { e.stopPropagation(); const m = nbGarde(nbLieu().key).find(x => x.id === b.dataset.nbuneopen); if (!m) return; nbPopOpen(b, nbUnePickHTML(m, '')); nbPop.une = m.id; }
  else if (nbPop && nbPop.une && (b = e.target.closest('[data-nbune]')) && nbPop.el.contains(b)) { e.stopPropagation(); const m = nbGarde(nbLieu().key).find(x => x.id === nbPop.une); if (m) { m.note = b.dataset.nbune; persist(); } nbPopClose(); nbRerender(); }
}, true);
document.addEventListener('input', e => {
  if (!nbPop || !nbPop.une || !e.target.matches('[data-nbuneq]')) return;
  const m = nbGarde(nbLieu().key).find(x => x.id === nbPop.une), v = e.target.value; if (!m) return;
  nbPopFill(nbUnePickHTML(m, v)); const i = $('[data-nbuneq]', nbPop.el); if (i) { i.focus(); i.setSelectionRange(v.length, v.length); }
});

/* le corps d'un module (appelé par nbModBody, organiser.js) */
function nbModFormBody(m, L) {
  if (m.kind === 'repart') return nbRepartHTML(m, L);
  if (m.kind === 'pages') return nbPagesRecHTML(m, L);
  if (m.kind === 'une') return nbUneHTML(m);
  const all = nbModAll(m, L), ns = nbModShown(m, all), f = m.forme || 'mosaique';
  if (!ns.length && !['calendrier', 'pixels', 'nombre'].includes(f)) return nbHint(m.kind === 'fav' ? 'Une note devient favorite dans ses Réglages.' : m.kind === 'pick' ? 'Touche « choisir » pour y mettre des notes.' : 'Rien pour l’instant.');
  return nbFormeHTML(m, ns, all);
}

/* ============ les réglages d'un module (en mode « arranger ») ============ */
const nbModLead = (m, L) => 'Les notes ' + ({ livre: 'de tout le livre', tous: 'de tous les livres' }[m.scope] || (L.node ? 'de ce chapitre' : 'du livre'));
function nbModSetHTML(m, L) {
  const f = m.forme || 'mosaique', dates = [['cree', 'Créée le'], ['modif', 'Modifiée le'], ...nbLieuTypes(L).filter(t => t.kind === 'date' || t.kind === 'auto').map(t => [t.id, t.name])];
  const groupT = nbLieuTypes(L).filter(t => NB_GROUPABLE.includes(t.kind)).map(t => [t.id, t.name]);
  let h = `<span class="k">${esc(nbModTitle(m))}</span>`;
  if (m.kind === 'notes') {
    m.regard = m.regard || {};
    h += `<p class="nbphrase">${esc(nbPhrase(nbModLead(m, L), m.regard))}</p><span class="k2">Où chercher</span>${nbFam([['scope:ici', L.node ? 'Ce chapitre' : 'Ce livre'], ...(L.node ? [['scope:livre', 'Tout le livre']] : []), ['scope:tous', 'Tous les livres']], 'data-nbms', v => v === 'scope:' + (m.scope || 'ici'))}`;
    h += nbCondHTML(m.regard, { b: L.b, types: m.scope === 'tous' ? db.tagTypes.filter(t => !t.deleted) : nbLieuTypes(L), here: true });
  }
  if (m.kind === 'repart') h += `<span class="k2">L’étiquette</span>${groupT.length ? nbFam(groupT.map(([id, nm]) => ['tag:' + id, nm]), 'data-nbms', v => v === 'tag:' + m.tag) : nbHint('Il faut une étiquette Choix, Case, Note ou Échelle.')}`;
  if (m.kind === 'pages') h += `<span class="k2">Combien</span>${nbFam([3, 6, 10, 20].map(x => ['limite:' + x, String(x)]), 'data-nbms', v => v === 'limite:' + (m.limite || 6))}`;
  if (NB_MODNOTES.includes(m.kind)) {
    h += `<span class="k2">Forme</span>${nbFam(NB_FORMES.map(([k, l]) => ['forme:' + k, l]), 'data-nbms', v => v === 'forme:' + f)}`;
    if (f === 'colonnes') h += `<span class="k2">Une colonne par valeur de</span>${groupT.length ? nbFam(groupT.map(([id, nm]) => ['groupTag:' + id, nm]), 'data-nbms', v => v === 'groupTag:' + m.groupTag) : nbHint('Il faut une étiquette Choix, Case, Note ou Échelle.')}`;
    if (['calendrier', 'frise', 'pixels'].includes(f)) h += `<span class="k2">La date</span>${nbFam(dates.map(([id, nm]) => ['dateSrc:' + id, nm]), 'data-nbms', v => v === 'dateSrc:' + (m.dateSrc || 'cree'))}`;
    if (f === 'pixels') h += `<span class="k2">L’encre de chaque jour</span>${nbFam([['pxTag:', 'Le nombre de notes'], ...nbLieuTypes(L).filter(t => ['note', 'echelle', 'case'].includes(t.kind)).map(t => ['pxTag:' + t.id, t.name])], 'data-nbms', v => v === 'pxTag:' + (m.pxTag || ''))}`;
    if (!['calendrier', 'pixels', 'nombre'].includes(f)) {
      const ordre = m.ordre || (m.kind === 'pick' ? 'main' : 'recent');
      h += `<span class="k2">Ordre</span>${nbFam(NB_ORDRES.filter(([k]) => k !== 'main' || m.kind === 'pick').map(([k, l]) => ['ordre:' + k, l]), 'data-nbms', v => v === 'ordre:' + ordre)}`;
      if (ordre === 'date') h += nbFam(dates.map(([id, nm]) => ['ordreTag:' + id, nm]), 'data-nbms', v => v === 'ordreTag:' + (m.ordreTag || 'cree'));
      if (ordre === 'valeur') { const vt = nbLieuTypes(L).filter(t => [...NB_GROUPABLE, 'nombre', 'texte', 'date'].includes(t.kind)); h += vt.length ? nbFam(vt.map(t => ['ordreTag:' + t.id, t.name]), 'data-nbms', v => v === 'ordreTag:' + m.ordreTag) : nbHint('Aucune étiquette ici.'); }
      const lim = m.limite === undefined ? ({ recent: 8, media: m.all ? null : 8 }[m.kind] ?? null) : m.limite;
      h += `<span class="k2">Combien</span>${nbFam([['limite:3', '3'], ['limite:5', '5'], ['limite:8', '8'], ['limite:12', '12'], ['limite:', 'Toutes']], 'data-nbms', v => v === 'limite:' + (lim || ''))}`;
    }
  }
  return h;
}
function nbModSetOpen(anchor, m) {
  const L = nbLieu(); nbPopOpen(anchor, nbModSetHTML(m, L)); nbPop.modset = m.id;
  if (m.kind === 'notes') { m.regard = m.regard || {}; nbPop.cond = m.regard; nbPop.condDone = () => nbModSetChanged(m); }
}
function nbModSetChanged(m) {
  persist(); nbRerender();
  const a = $(`[data-nbmset="${m.id}"]`, view); if (a && nbPop) nbPop.anchor = a;
  if (nbPop) { if (m.kind === 'notes') nbPop.cond = m.regard; nbPopFill(nbModSetHTML(m, nbLieu())); }
}
document.addEventListener('click', e => {
  let b;
  if ((b = e.target.closest('[data-nbmset]'))) { e.stopPropagation(); const m = nbGarde(nbLieu().key).find(x => x.id === b.dataset.nbmset); if (m) nbModSetOpen(b, m); return; }
  if (!nbPop || !nbPop.modset || !(b = e.target.closest('[data-nbms]')) || !nbPop.el.contains(b)) return;
  e.stopPropagation();
  const m = nbGarde(nbLieu().key).find(x => x.id === nbPop.modset); if (!m) return;
  const s = b.dataset.nbms, i = s.indexOf(':'), k = s.slice(0, i), v = s.slice(i + 1);
  m[k] = k === 'limite' ? (v === '' ? null : +v) : (v === '' ? null : v);
  if (k === 'ordre') m.ordreTag = null;
  nbModSetChanged(m);
}, true);

/* ============ le tableau de bord : une vraie mosaïque (chaque module se pose là où la colonne est la plus courte) ============ */
let nbPackRAF = 0;
const nbPackRO = new ResizeObserver(() => { cancelAnimationFrame(nbPackRAF); nbPackRAF = requestAnimationFrame(nbPackGarde); });
function nbPackGarde() {
  const box = $('#view .nbgarde'); if (!box) return;
  const mods = [...box.children].filter(x => x.classList.contains('nbmod'));
  if (isPhone()) { box.classList.remove('nbpacked'); box.style.height = ''; mods.forEach(x => { x.style.left = x.style.top = x.style.width = ''; }); return; }
  box.classList.add('nbpacked');
  const W = box.clientWidth, gx = 40, gy = 34, cw = (W - 5 * gx) / 6; if (!W) return;
  mods.forEach(x => { const s = Math.min(6, Math.max(1, +x.style.getPropertyValue('--span') || 3)); x._s = s; x.style.width = (s * cw + (s - 1) * gx) + 'px'; });
  if (box._w !== W) { box._w = W; $$('.mosaic', box).forEach(layoutMosaic); }
  const H = [0, 0, 0, 0, 0, 0];
  mods.forEach(x => {
    const s = x._s; let best = 0, top = Infinity;
    for (let c = 0; c + s <= 6; c++) { const y = Math.max(...H.slice(c, c + s)); if (y < top - 1) { top = y; best = c; } }
    x.style.left = best * (cw + gx) + 'px'; x.style.top = top + 'px';
    const h = x.offsetHeight; for (let c = best; c < best + s; c++) H[c] = top + h + gy;
  });
  box.style.height = Math.max(0, Math.max(...H) - gy) + 'px';
}
/* après le rendu d'un tableau de bord (appelé par nbRenderGarde) */
function nbAfterGarde() {
  $$('#view .nbune .note').forEach(el => { el.style.width = '100%'; el.classList.remove('reveal'); ro.observe(el); drawFrame(el); });
  nbPackRO.disconnect();
  const box = $('#view .nbgarde'); if (!box) return;
  box._w = null; nbPackGarde();
  nbPackRO.observe(box); [...box.children].forEach(x => nbPackRO.observe(x));
  nbSerieCheck();
}

/* ============ la disposition des nouveaux chapitres ============ */
/* db.gardeModele[livre] = l'endroit dont les nouveaux chapitres reprennent la disposition (une copie : chacun reste libre ensuite) */
function nbCloneMods(mods) { return JSON.parse(JSON.stringify(mods)).map(m => { if (m.kind === 'pick') m.ids = []; if (m.kind === 'une') m.note = null; return m; }); }
function nbDispoHTML(L) {
  db.gardeModele = db.gardeModele || {};
  const on = db.gardeModele[L.b.id] === L.key;
  return `<div class="nbdispo"><button class="tlink" data-nbmodele aria-pressed="${on}">${on ? '✓ Les nouveaux chapitres de ce livre commencent comme ici' : 'Les nouveaux chapitres de ce livre commenceront comme ici'}</button><button class="tlink" data-nbreprendre>Reprendre la disposition de…</button></div>`;
}
function nbReprendreHTML(L) {
  const all = [{ key: L.b.id, title: 'Le livre' }, ...db.nodes.filter(n => n.bookId === L.b.id && n.kind !== 'page' && !n.deleted).map(n => ({ key: n.id, title: n.title || 'Chapitre sans nom' }))].filter(x => x.key !== L.key && db.garde && db.garde[x.key]);
  return `<span class="k">Reprendre la disposition de</span>${all.length ? `<div class="nbpicks">${all.map(x => `<button class="popt" data-nbreprend="${x.key}"><span>${esc(x.title)}</span></button>`).join('')}</div>` : nbHint('Aucun autre tableau de bord arrangé dans ce livre.')}`;
}
document.addEventListener('click', e => {
  let b;
  if ((b = e.target.closest('[data-nbmodele]'))) { e.stopPropagation(); const L = nbLieu(); db.gardeModele = db.gardeModele || {}; if (db.gardeModele[L.b.id] === L.key) delete db.gardeModele[L.b.id]; else db.gardeModele[L.b.id] = L.key; persist(); nbRerender(); }
  else if ((b = e.target.closest('[data-nbreprendre]'))) { e.stopPropagation(); nbPopOpen(b, nbReprendreHTML(nbLieu())); nbPop.reprendre = true; }
  else if (nbPop && nbPop.reprendre && (b = e.target.closest('[data-nbreprend]'))) {
    e.stopPropagation(); const L = nbLieu(), before = db.garde[L.key]; db.garde[L.key] = nbCloneMods(db.garde[b.dataset.nbreprend] || []);
    persist(); nbPopClose(); nbRerender(); toast('Disposition reprise.', 'Annuler', () => { db.garde[L.key] = before; persist(); nbRerender(); });
  }
}, true);

/* ============ créer d'un coup les pages liées d'une étiquette (le + du menu et du sommaire) ============ */
function nbSerieTypes(parentId) {
  const book = nodeById(parentId) ? nodeById(parentId).bookId : state.view === 'tags' ? state.tagBook || state.book : state.book;
  const up = parentId ? [...pathOf(parentId).map(c => c.id), parentId] : [];
  return db.tagTypes.filter(t => !t.deleted && t.bookId === book && (t.nodeId == null || up.includes(t.nodeId)) && [...NB_GROUPABLE, 'date', 'auto'].includes(t.kind));
}
function nbCreateSerie(parentId, tagId) {
  const t = typeById(tagId), book = nodeById(parentId) ? nodeById(parentId).bookId : (state.view === 'tags' ? state.tagBook || state.book : state.book);
  const gs = nbGroupsOf(t); if (!gs.length) return;
  gs.forEach(g => { const p = newNode('page', book, parentId || null); p.title = g.label; p.rule = { mode: 'lie', scope: 'soeurs', serie: true, ...(g.give || g.cond) }; touch(p); });
  persist(); nbPopClose(); nbRerender();
  toast(`${gs.length} pages liées créées : ${gs.map(g => g.label).join(', ')}.`);
}
/* une nouvelle valeur dans un Choix qui a ses pages liées : on propose la page (une fois) */
function nbSerieCheck() {
  const groups = new Map();
  db.nodes.filter(p => p.kind === 'page' && !p.deleted && p.rule && p.rule.serie && p.rule.mode === 'lie' && p.rule.op === 'eq').forEach(p => {
    const k = p.bookId + '|' + (p.parentId || '') + '|' + p.rule.tag; (groups.get(k) || groups.set(k, []).get(k)).push(p);
  });
  for (const pages of groups.values()) {
    const t = typeById(pages[0].rule.tag); if (!t || !(t.kind === 'choix' || t.kind === 'multi')) continue;
    const first = pages[0], vus = first.rule.vus = first.rule.vus || [];
    const miss = (t.values || []).find(v => !pages.some(p => p.rule.val === v.id) && !vus.includes(v.id)); if (!miss) continue;
    vus.push(miss.id); persist();
    toast(`Nouvelle valeur « ${miss.label} » : créer sa page ?`, 'Créer', () => {
      const p = newNode('page', first.bookId, first.parentId || null); p.title = miss.label; p.rule = { mode: 'lie', scope: 'soeurs', serie: true, k: 'tag', tag: t.id, op: 'eq', val: miss.id }; touch(p); persist(); nbRerender();
    });
    return;
  }
}

/* ============ les Réglages d'une page ============ */
function nbPageSetHTML(pg) {
  const v = pg.vue || {}, ordre = v.ordre || 'main', at = nbTypesAt(pg);
  let h = `<span class="k">Réglages de « ${esc(pg.title || 'Page sans nom')} »</span><span class="k2">Ordre des notes</span>${nbFam(NB_ORDRES.map(([k, l]) => ['ordre:' + k, l]), 'data-nbpv', x => x === 'ordre:' + ordre)}`;
  if (ordre === 'date') h += nbFam([['ordreTag:cree', 'Créée le'], ['ordreTag:modif', 'Modifiée le'], ...at.filter(t => t.kind === 'date' || t.kind === 'auto').map(t => ['ordreTag:' + t.id, t.name])], 'data-nbpv', x => x === 'ordreTag:' + (v.ordreTag || 'cree'));
  if (ordre === 'valeur') { const vt = at.filter(t => [...NB_GROUPABLE, 'nombre', 'texte', 'date'].includes(t.kind)); h += vt.length ? nbFam(vt.map(t => ['ordreTag:' + t.id, t.name]), 'data-nbpv', x => x === 'ordreTag:' + v.ordreTag) : nbHint('Aucune étiquette ici.'); }
  if (ordre === 'main') h += `<span class="k2">Les nouvelles notes</span>${nbFam([['nouv:fin', 'À la fin'], ['nouv:debut', 'Au début']], 'data-nbpv', x => x === 'nouv:' + (v.nouv || 'fin'))}`;
  h += `<span class="k2">Lire</span><div class="famrow"><button class="famb" data-nbone="${pg.id}">Une note à la fois →</button></div>`;
  return h;
}
document.addEventListener('click', e => {
  let b;
  if ((b = e.target.closest('[data-nbpgset]'))) { e.stopPropagation(); const pg = nodeById(b.dataset.nbpgset); if (pg) { nbPopOpen(b, nbPageSetHTML(pg)); nbPop.pgset = pg; } return; }
  if ((b = e.target.closest('[data-nbone]'))) { e.stopPropagation(); nbPopClose(); state.nbOne = { page: b.dataset.nbone, i: 0 }; nbRerender(); view.scrollTop = 0; return; }
  if (!nbPop || !nbPop.pgset || !(b = e.target.closest('[data-nbpv]')) || !nbPop.el.contains(b)) return;
  e.stopPropagation();
  const pg = nbPop.pgset, v = pg.vue = pg.vue || {}, s = b.dataset.nbpv, i = s.indexOf(':'), k = s.slice(0, i), x = s.slice(i + 1);
  v[k] = x; if (k === 'ordre') v.ordreTag = null;
  touch(pg); persist(); nbRerender();
  const a = $(`[data-nbpgset="${pg.id}"]`, view); if (a) nbPop.anchor = a; nbPopFill(nbPageSetHTML(pg));
}, true);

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

/* ============ la page : ses réglages, les notes qui attendent leur date, les notes revenues ============ */
const nbRP2 = renderPage;
renderPage = function () {
  const pg = nodeById(state.page);
  if (pg) nbLocalSet('nb-vues', pg.id);
  if (pg && state.nbOne && state.nbOne.page === pg.id) return nbRenderOne(pg);
  state.nbOne = null;
  nbRP2();
  if (!pg) return;
  const head = $('.pagehead', view), btns = head && $('.nbheadbtns', head); if (!btns) return;
  const v = pg.vue || {}, on = (v.ordre && v.ordre !== 'main') || v.nouv === 'debut';
  btns.insertAdjacentHTML('afterbegin', `<button class="nbhb${on ? ' on' : ''}" data-nbpgset="${pg.id}" aria-label="Réglages de la page" title="Réglages de la page">${reglagesIcon()}</button>`);
  const wait = notesOf(pg.id).filter(nbWaiting);
  if (wait.length) $('.meta', head).insertAdjacentHTML('afterend', `<button class="meta nbwait" data-nbwait="${pg.id}">${wait.length > 1 ? wait.length + ' notes attendent leur date' : 'Une note attend sa date'}</button>`);
  $$('#view .mosaic .note').forEach(el => { const n = db.notes.find(x => x.id === el.dataset.id); if (n && nbBack(n)) el.insertAdjacentHTML('beforeend', '<span class="nbrevenue">revenue</span>'); });
  nbSerieCheck();
};
function nbWaitHTML(pg) {
  const ws = notesOf(pg.id).filter(nbWaiting).sort((a, b) => a.until < b.until ? -1 : 1);
  return `<span class="k">Elles attendent leur date</span><div class="nbpicks">${ws.map(n => `<div class="nbwrow"><span>${esc(nbTitle(n))}<small>le ${esc(fmtDay(n.until))}</small></span><button class="tlink" data-nbwnow="${n.id}">maintenant</button></div>`).join('') || nbHint('Plus rien n’attend.')}</div>`;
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

/* ============ l'allure ============ */
document.head.insertAdjacentHTML('beforeend', `<style id="nb-formes">
.nbphrase { margin: 2px 0 4px; font-style: italic; font-size: 15px; line-height: 1.4; }
.pagehead .nbrulemeta, .nbrow .nbrule { text-transform: none; letter-spacing: 0; font-family: var(--f-text); font-style: italic; }
.pagehead .nbrulemeta { font-size: 14.5px; opacity: .6; margin-top: 4px; max-width: 70ch; }
.nbrow .nbrule { font-size: 12.5px; }
.nbcn input { width: 4.5em; }
.nbliste { display: grid; gap: 1px; grid-template-columns: minmax(0, 1fr); }
.nbli { display: flex; align-items: baseline; gap: 10px; width: 100%; text-align: left; padding: 4px 0; font-size: 15.5px; line-height: 1.3; }
.nbli .t { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.nbli .w { flex: none; font-family: var(--f-mono); font-size: 9.5px; letter-spacing: .1em; text-transform: uppercase; opacity: .5; }
.nbli:hover .t { text-decoration: underline dotted; text-underline-offset: 3px; }
.nbnombre { display: flex; align-items: baseline; gap: 10px; }
.nbnombre .v { font-family: var(--f-title); font-size: 64px; line-height: 1; font-variant-numeric: tabular-nums; }
.nbnombre .l { font-family: var(--f-mono); font-size: 10.5px; letter-spacing: .14em; text-transform: uppercase; opacity: .55; }
.nbcols { display: grid; grid-auto-flow: column; grid-auto-columns: minmax(120px, 1fr); gap: 20px; overflow-x: auto; scrollbar-width: none; }
.nbcol { display: grid; gap: 1px; align-content: start; min-width: 0; grid-template-columns: minmax(0, 1fr); }
.nbcol .k2 { font-family: var(--f-mono); font-size: 9.5px; letter-spacing: .12em; text-transform: uppercase; opacity: .6; margin-bottom: 4px; }
.nbcol .nbli .w { display: none; }
.nbcal .calday .nbli { font-size: 14px; }
.nbfrise { position: relative; padding-left: 22px; display: grid; gap: 2px; }
.nbfrise .nbfline { position: absolute; left: 3px; top: 4px; bottom: 4px; width: 10px; height: calc(100% - 8px); overflow: visible; }
.nbfm { font-family: var(--f-title); font-size: 17px; margin: 10px 0 2px; }
.nbfm:first-of-type { margin-top: 0; }
.nbfi { position: relative; display: flex; align-items: baseline; gap: 10px; }
.nbfi .nbfdot { position: absolute; left: -22px; top: 8px; width: 12px; height: 12px; overflow: visible; color: currentColor; background: var(--paper); border-radius: 50%; }
.nbfd { flex: none; font-family: var(--f-mono); font-size: 9.5px; letter-spacing: .06em; opacity: .55; min-width: 6.5em; }
.nbfi .nbli .w { display: none; }
.nbpix .pxg { gap: 2px; max-width: 620px; }
.nbpix .nbpixh { max-width: 620px; }
.nbpix .px { border: 0; cursor: pointer; }
.nbpix .px.sel { outline: 1px solid currentColor; outline-offset: 1px; }
.nbpixh { margin-bottom: 6px; }
.nbpix .calday { margin-top: 8px; }
.nbtab { overflow-x: auto; scrollbar-width: none; }
.nbtab table { border-collapse: collapse; width: 100%; font-size: 14.5px; }
.nbtab th { font-family: var(--f-mono); font-weight: 400; font-size: 9.5px; letter-spacing: .12em; text-transform: uppercase; opacity: .6; text-align: left; padding: 0 12px 6px 0; }
.nbtab td { padding: 5px 12px 5px 0; border-top: 1px dotted var(--ink-18, rgba(127,127,127,.3)); vertical-align: baseline; }
.nbtab .nbli { padding: 0; }
.nbrepart { display: grid; gap: 4px; }
.nbrep { display: grid; grid-template-columns: minmax(70px, 34%) 1fr 2.4em; align-items: center; gap: 12px; text-align: left; padding: 3px 4px; border-radius: 4px; font-size: 15px; }
.nbrep .l { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.nbrep .bar { width: 100%; height: 8px; overflow: visible; }
.nbrep .n { font-family: var(--f-mono); font-size: 11px; opacity: .6; text-align: right; }
.nbrep:hover { background: var(--ink-08, rgba(127,127,127,.08)); }
.nbrep.on { background: var(--ink-08, rgba(127,127,127,.1)); outline: 1px dashed var(--ink-35, rgba(127,127,127,.4)); }
.nbfiltre { display: inline-flex; align-items: center; gap: 10px; margin: 14px 0 0; font-family: var(--f-mono); font-size: 10.5px; letter-spacing: .1em; text-transform: uppercase; opacity: .75; }
.nbune { position: relative; }
.nbune .note { position: relative; transform: none !important; }
.nbgarde.nbpacked { display: block; position: relative; }
.nbgarde.nbpacked > .nbmod { position: absolute; }
.nbdispo { display: flex; flex-wrap: wrap; gap: 6px 26px; margin-top: 40px; font-size: 13px; opacity: .8; }
.nbmhead .nbmset { width: 22px; height: 22px; opacity: .55; margin-left: 4px; }
.nbmhead .nbmset svg { width: 16px; height: 16px; }
.nbwait { display: block; margin-top: 4px; text-decoration: underline dotted; text-underline-offset: 3px; cursor: pointer; }
.nbwrow { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; padding: 3px 0; }
.nbwrow small { display: block; font-family: var(--f-mono); font-size: 9.5px; opacity: .55; }
.note .nbrevenue { position: absolute; z-index: 4; left: 12px; top: -9px; padding: 0 6px; background: var(--paper); color: var(--ink); font-family: var(--f-mono); font-size: 9px; letter-spacing: .16em; text-transform: uppercase; opacity: .8; }
.nbone .nbonenav { display: flex; justify-content: space-between; gap: 10px; }
.nbuntil input { font: inherit; font-size: 14px; color: inherit; background: none; border: 0; border-bottom: 1px solid var(--ink-35, currentColor); padding: 3px 0; color-scheme: inherit; }
</style>`);
