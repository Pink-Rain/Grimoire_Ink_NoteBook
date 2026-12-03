/* Grimoire Ink Notebook — les autres écrans (0.7.0, cahier H), chargé après note.js et avant telephone.js.
   - Chercher, partout : le texte des notes, leur type, le nom des étiquettes et leurs valeurs (un choix et son détail, un texte,
     un nombre avec son unité, une date : « demain », « juin »), le nom des pages et des chapitres ; les résultats disent ce qui
     a été trouvé (mot souligné dans l'extrait, étiquette en pastille) ; la loupe devant le champ (P-H2, P-H2b) ;
   - le menu depuis la bibliothèque : un sommaire simple des livres, Notes griffonnées en haut, Corbeille · Réglages tout en
     bas (P-H8, P-H8b) ; dans un vrai livre, le menu reste la carte du livre ;
   - Notes griffonnées : pas un livre, une seule page avec toutes les notes sans livre (P-H9). Les données ne changent pas :
     le pseudo-livre « b-griffonnees » (pages.js, nbGriffon) garde ces notes, mais ne se montre plus comme un livre ;
   - Pages volantes d'un livre (P-H3), Corbeille (P-H4), Où le ranger ? (P-H5 : les étiquettes d'abord, « chercher une page… »).
   Les Réglages de l'app (P-H1) sont dans ext.js (openSettings). */
/* global db, state, settings, persist, render, toast, esc, $, $$, view, app, drawer, isPhone, norm, plural, relTime, bookById,
   nodeById, pagesOf, noteText, tagsText, typeById, fmtValue, kindOf, GNAME, noteHTML, layoutMosaic, watchNotes, ICON, S, handLine,
   hash, renderDraft:writable, renderTri:writable, renderTrash:writable, renderBook:writable, renderTags:writable,
   renderDrawer:writable, drawLibrary:writable, openSheet:writable, runSearch:writable, closeSheet, openDrawer, suggest, ro, drawFrame,
   tagIssues, openForm, setDest, touch, nbI, nbLoupeSVG, nbFindHTML, nbChapOf, nbTagSearch, nbTagTop, nbTagApply, nbTagCreate,
   nbPropsHTML, NB_PROPS, nbTagEditHTML, nbPop, nbPopOpen, nbPopClose, nbRehome, nbDrafts, nbGriffon, NB_GRIFFON, nbDropTo,
   nbShortR, nbReadyR, nbParseJour, nbMomentOn, NB_MOIS_L, inkify */

/* ============ les noms ============ */
/* « Pages volantes », toujours (P-H3 : le titre ; P-H5 : « Pages volantes · 1 sur 1 » ; le menu d'un livre) */
window.nbVolantes = () => 'Pages volantes';
/* les vrais livres (Notes griffonnées n'en est pas un) */
function nbAutBooks() { return db.books.filter(b => !b.deleted && b.id !== NB_GRIFFON); }
/* les notes griffonnées : sans page, rattachées à aucun livre (ou au pseudo-livre qui les garde) */
function nbAutGNotes() { return db.notes.filter(n => !n.deleted && !n.pageId && (!n.bookId || n.bookId === NB_GRIFFON || !bookById(n.bookId))); }
/* est-on dans Notes griffonnées (la page, ou « Où le ranger ? » de ces notes) ? */
function nbAutInG() { return (state.view === 'draft' || state.view === 'tri') && state.nbDraftBook === NB_GRIFFON; }
/* aller dans Notes griffonnées, ou dans les Pages volantes d'un livre */
function nbAutGoDraft(bookId) {
  closeSheet(); if (typeof nbPopClose === 'function') nbPopClose(); openDrawer(false);
  state.view = 'draft'; state.nbDraftBook = bookId || null; state.reveal = true;
  render(); view.scrollTop = 0;
}

/* ============ l'en-tête des pages de ce cahier ============ */
/* au-dessus : la bibliothèque ou le livre ; le titre, son ⓘ, un bouton sur la même ligne ; dessous, le nombre en petites capitales */
function nbAutHead(crumb, title, info, extra, count) {
  return `<header class="pagehead nbauthead"><div class="crumb">${crumb}</div><div class="nbautt"><h1>${esc(title)}</h1>${info ? `<span class="nbauti">${nbI(info)}</span>` : ''}${extra || ''}</div></header>${count ? `<div class="nbautn">${esc(count)}</div>` : ''}`;
}

/* ============ Pages volantes d'un livre (P-H3) ; Notes griffonnées (P-H9) ============ */
renderDraft = function () {
  if (nbGriffon()) persist();
  if (nbRehome()) persist();   /* les pages liées « tout le livre » prennent aussi les Pages volantes */
  const bid = state.nbDraftBook, g = bid === NB_GRIFFON, b = !g && bid && bookById(bid);
  if (bid && !g && (!b || b.deleted)) state.nbDraftBook = null;
  const ds = nbDrafts();
  const title = g ? 'Notes griffonnées' : 'Pages volantes';
  let info = g ? 'Les notes rattachées à aucun livre. Rien ne presse.' : b ? 'Les notes de ce livre qui attendent une place. Rien ne presse.' : 'Les notes qui attendent une place. Rien ne presse.';
  if (b && typeof nbShortR === 'function') {
    /* les pages liées « tout le livre » : ce qu'elles prennent ici (dans le ⓘ, pas dans la page) */
    const routes = db.nodes.filter(p => p.kind === 'page' && !p.deleted && p.bookId === b.id && p.rule && p.rule.mode === 'lie' && p.rule.scope === 'livre' && (typeof nbReadyR !== 'function' || nbReadyR(p.rule)));
    if (routes.length) info += ' Ici, ' + routes.map(p => `les notes « ${nbShortR(p.rule)} » vont dans « ${p.title || 'Page sans nom'} »`).join(', ') + '.';
  }
  const crumb = b ? `<button data-go-book="${b.id}">${esc(b.title || 'Sans titre')}</button>` : '<button data-go-lib>Bibliothèque</button>';
  const btn = ds.length ? '<span class="nbautbtn"><button class="chip" data-tri>Ranger, un à la fois</button></span>' : '';
  /* depuis la bibliothèque (toutes les Pages volantes) : chaque note dit d'où elle vient ; sinon, rien en tête */
  const src = !g && !b ? n => (n.bookId && n.bookId !== NB_GRIFFON && bookById(n.bookId) ? 'Pages volantes · ' + (bookById(n.bookId).title || 'Sans titre') : 'Notes griffonnées') : null;
  view.innerHTML = nbAutHead(crumb, title, info, btn, ds.length ? plural(ds.length, 'note', 'notes') : '') +
    (ds.length ? `<div class="mosaic">${ds.map((n, i) => noteHTML(n, src ? { idx: i, src: src(n) } : { idx: i })).join('')}</div>`
      : `<div class="blank">${ICON.ring(77)}<p style="font-family:var(--f-title);font-size:22px">Tout est rangé.</p></div>`);
  layoutMosaic($('.mosaic', view)); watchNotes(view);
};

/* Notes griffonnées n'est pas un livre : ni tableau de bord, ni Atelier — on arrive sur sa page */
const nbAutBook0 = renderBook;
renderBook = function () {
  if (state.book === NB_GRIFFON) { state.view = 'draft'; state.nbDraftBook = NB_GRIFFON; return renderDraft(); }
  return nbAutBook0.apply(this, arguments);
};
const nbAutTags0 = renderTags;
renderTags = function () {
  if ((state.tagBook || state.book) === NB_GRIFFON) { state.view = 'draft'; state.nbDraftBook = NB_GRIFFON; return renderDraft(); }
  return nbAutTags0.apply(this, arguments);
};
/* 0.7.1 : la bibliothèque garde le sceau « Notes griffonnées » ; le toucher mène à sa page (renderBook ci-dessus) */
const nbAutRL0 = renderLibrary;
renderLibrary = function () {
  /* les notes sans livre ont leur sceau dès la bibliothèque (pas seulement après une visite de Notes griffonnées) */
  const loose = db.notes.some(n => !n.deleted && !n.pageId && !n.bookId), had = !!bookById(NB_GRIFFON);
  nbGriffon(); if (loose || (!had && bookById(NB_GRIFFON))) persist();
  return nbAutRL0.apply(this, arguments);
};

/* ============ Corbeille (P-H4) : la phrase dans un ⓘ à côté du titre ============ */
const nbAutTrash0 = renderTrash;
renderTrash = function () {
  nbAutTrash0.apply(this, arguments);
  const lede = $$('#view > .lede').find(p => /remettre à sa place/.test(p.textContent)), h1 = $('#view .pagehead h1');
  if (lede) { lede.remove(); if (h1) h1.insertAdjacentHTML('beforeend', `<span class="nbauti in">${nbI('Touche une note pour la remettre à sa place.')}</span>`); }
};

/* ============ Où le ranger ? (P-H5) ============ */
const nbAutTriNote = () => db.notes.find(x => x.id === state.nbAutTri && !x.deleted);
function nbAutPropsHTML(n, q) {
  const props = String(q || '').trim() ? nbTagSearch(n, q, 8) : nbTagTop(n, 5);
  return nbPropsHTML('nbauttri', props, q, { row: true });
}
renderTri = function () {
  if (nbGriffon()) persist();
  if (nbRehome()) persist();   /* une étiquette posée a pu suffire : la page liée qui la prend l'a prise */
  if (typeof nbPop !== 'undefined' && nbPop && nbPop.note && (nbPop.note.pageId || nbPop.note.deleted)) nbPopClose();
  const ds = nbDrafts();
  if (!ds.length) { state.view = 'draft'; return renderDraft(); }
  if (!(state.triIdx < ds.length)) state.triIdx = 0;
  const n = ds[state.triIdx], g = !n.bookId || n.bookId === NB_GRIFFON || !bookById(n.bookId), sug = suggest(n);
  state.nbAutTri = n.id;
  const lieu = state.nbDraftBook === NB_GRIFFON ? 'Notes griffonnées' : 'Pages volantes';
  /* le petit nom sur chaque suggestion : son chapitre si la page est du même livre, sinon le livre */
  const small = pg => (pg.bookId === n.bookId && nbChapOf(pg)) || (bookById(pg.bookId) || {}).title || '';
  /* une note griffonnée n'a pas de livre, donc pas d'étiquettes à proposer */
  const tags = g ? '' : `<div class="sec nbauttags"><span class="k">Étiquettes</span><div class="nbautrow"><label class="nbfindq nbauttq">${nbLoupeSVG()}<input type="search" data-nbauttq placeholder="chercher…" autocomplete="off" aria-label="Chercher une étiquette"></label><span class="nbautprops">${nbAutPropsHTML(n, '')}</span></div></div>`;
  view.innerHTML = `<div class="tri">
    <header class="pagehead" style="margin-bottom:6px"><div class="crumb">${lieu} · ${state.triIdx + 1} sur ${ds.length}</div><h1>Où le ranger ?</h1></header>
    <div class="one">${noteHTML(n, { big: false })}</div>
    ${tags}
    <div class="sec"><span class="k">Suggestions</span><div class="chips nbautsug">
      ${sug.map(pg => `<button class="chip" data-nbaut-place="${pg.id}"><small>${esc(small(pg))}</small>${esc(pg.title || 'Page sans nom')}</button>`).join('') || '<span class="hint">Pas d’idée pour celui-là.</span>'}
      <div class="nbautfind">${nbFindHTML('page', 'data-nbaut-place', { book: g ? null : n.bookId, closed: true, ph: 'chercher une page…', key: 'nbauttri', max: 8 })}</div></div></div>
    <div class="act" style="justify-content:space-between"><button class="btn-soft" data-nbaut-trash>Il peut partir</button><button class="btn-soft" data-later>Plus tard</button></div>
  </div>`;
  const el = $('.one .note', view); if (el) { el.style.width = '100%'; el.classList.remove('reveal'); ro.observe(el); drawFrame(el); }
};
/* poser une étiquette (ses valeurs s'ouvrent dans le pop-up léger si elle n'en a pas encore) */
function nbAutTagPop(n, tid) {
  const i = (n.tagv || []).findIndex(x => x.t === tid), a = $('.nbauttq', view); if (i < 0 || !a || n.pageId) return;
  nbPopOpen(a, nbTagEditHTML(n, i)); nbPop.note = n; nbPop.only = i;
}
function nbAutTagDone(n, tid) {
  touch(n); persist(); render();
  if (tid) nbAutTagPop(n, tid);
}
document.addEventListener('input', e => {
  const i = e.target.closest && e.target.closest('[data-nbauttq]'); if (!i) return;
  const n = nbAutTriNote(), box = $('.nbautprops', view); if (n && box) box.innerHTML = nbAutPropsHTML(n, i.value);
});
document.addEventListener('keydown', e => {
  const i = e.target.closest && e.target.closest('[data-nbauttq]'); if (!i || e.key !== 'Enter') return;
  e.preventDefault(); const b = $('.nbautprops [data-nbprop], .nbautprops [data-nbpropnew]', view); if (b) b.click();
});
/* « chercher une page… » : la liste se referme quand on touche ailleurs */
document.addEventListener('pointerdown', e => {
  const f = $('#view .nbautfind'); if (!f || f.contains(e.target)) return;
  const r = $('.nbfindres', f); if (r && r.innerHTML) r.innerHTML = '';
}, true);
document.addEventListener('click', e => {
  let b;
  if ((b = e.target.closest('[data-nbprop^="nbauttri:"]'))) {
    e.stopPropagation(); const n = nbAutTriNote(), pr = (NB_PROPS.nbauttri || [])[+b.dataset.nbprop.split(':')[1]]; if (!n || !pr) return;
    nbAutTagDone(n, nbTagApply(n, pr) ? null : pr.t.id);
  } else if ((b = e.target.closest('[data-nbpropnew="nbauttri"]'))) {
    e.stopPropagation(); const n = nbAutTriNote(), q = ($('[data-nbauttq]', view) || {}).value || ''; if (!n) return;
    const t = nbTagCreate(n, q); if (t) nbAutTagDone(n, t.id);
  } else if ((b = e.target.closest('[data-nbaut-place]'))) {
    e.stopPropagation(); const n = nbAutTriNote(), pg = nodeById(b.dataset.nbautPlace); if (!n || !pg) return;
    const d0 = { kind: 'page', id: pg.id };
    if (tagIssues(n, d0).length) { openForm(n.id); setDest(d0); return; }
    nbDropTo(n, pg.id); persist(); render();
  } else if ((b = e.target.closest('[data-nbaut-trash]'))) {
    e.stopPropagation(); const n = nbAutTriNote(); if (!n) return;
    n.deleted = true; touch(n); persist(); toast('Mise à la corbeille. Tu peux la récupérer.'); render();
  } else if ((b = e.target.closest('[data-nbaut-draft]'))) { e.stopPropagation(); nbAutGoDraft(b.dataset.nbautDraft); }
  else if ((b = e.target.closest('[data-nbaut-g]'))) { e.stopPropagation(); nbAutGoDraft(NB_GRIFFON); }
}, true);

/* ============ le menu depuis la bibliothèque (P-H8, P-H8b) ============ */
/* le sommaire des livres : depuis la bibliothèque, dans Notes griffonnées, ou quand on n'est dans aucun livre */
function nbAutLibMenu() {
  if (state.view === 'library' || nbAutInG() || state.book === NB_GRIFFON) return true;
  if ((state.view === 'draft' || state.view === 'tri') && !(state.nbDraftBook && bookById(state.nbDraftBook))) return true;
  const b = bookById(state.book);
  return !b || b.deleted;
}
function nbAutTraitSVG(seed) {
  return `<svg class="nbauttrait" viewBox="0 0 296 4" preserveAspectRatio="none" aria-hidden="true">${S(handLine(0, 2, 296, 2, seed, { amp: .35, bow: .5, over: 0 }), 1, .5)}</svg>`;
}
function nbAutDrawLib() {
  const phone = isPhone(), pinned = app.classList.contains('pinned'), here = nbAutInG(), gn = nbAutGNotes().length;
  const row = (attr, title, meta, on) => `<button class="nbautrow${on ? ' on' : ''}" ${attr}><span class="t">${esc(title)}</span><span class="d" aria-hidden="true"></span><span class="m">${esc(meta)}</span></button>`;
  const books = nbAutBooks().map(b => {
    const pgs = b.nPages != null ? b.nPages : pagesOf(b.id).length;
    return row(b.livre ? `data-book="${b.id}"` : `data-go-book="${b.id}"`, b.title || 'Sans titre', `${pgs} page${pgs > 1 ? 's' : ''} · ${relTime(b.updatedAt)}`, false);
  }).join('');
  drawer.innerHTML = `<div class="nbautlib">
    <div class="nbauttop">${phone ? `<button class="x" data-close aria-label="Fermer le menu">${ICON.close(31)}</button>` : `<button class="nbautpin" data-pin>${pinned ? 'Détacher' : 'Épingler'}</button>`}</div>
    <div class="nbauthd"><span></span><button type="button" data-go-lib title="La bibliothèque">Bibliothèque</button><span></span></div>
    <div class="nbautls">${row('data-nbaut-g', 'Notes griffonnées', plural(gn, 'note', 'notes'), here)}${nbAutTraitSVG(41)}${books}</div>
    <div class="nbautbas"><button data-go-trash>Corbeille</button><button data-settings>Réglages</button></div>
  </div>`;
}
const nbAutRD0 = renderDrawer;
renderDrawer = function () {
  if (nbAutLibMenu()) { nbAutDrawLib(); return; }
  return nbAutRD0.apply(this, arguments);
};


/* ============ supprimer un livre (0.7.1) ============ */
/* Au bas de l'Atelier du livre : « Supprimer ce livre… », une confirmation, puis le livre, ses chapitres, ses pages et ses notes
   vont dans la corbeille (deleted + delBy = id du livre, comme un chapitre) ; la Corbeille les remet d'un toucher. */
function nbAutBookIds(b) {
  const nodes = db.nodes.filter(x => x.bookId === b.id && !x.deleted), ids = new Set(nodes.map(x => x.id));
  const notes = db.notes.filter(n => !n.deleted && (n.bookId === b.id || (n.pageId && ids.has(n.pageId))));
  return { nodes, notes };
}
function nbAutDelBook(id) {
  const b = bookById(id); if (!b || b.deleted || b.id === NB_GRIFFON) return;
  const { nodes, notes } = nbAutBookIds(b);
  nodes.forEach(x => { x.deleted = true; x.delBy = id; touch(x); });
  notes.forEach(n => { n.deleted = true; n.delBy = id; touch(n); });
  b.deleted = true; b.delBy = id; touch(b);
  if (typeof nbPopClose === 'function') nbPopClose();
  closeSheet(); openDrawer(false);
  state.view = 'library'; state.reveal = true; state.nbAtChap = null; state.tagScope = null;
  persist(); render(); view.scrollTop = 0;
  toast(`« ${b.title || 'Sans titre'} » est dans la corbeille.`, 'Annuler', () => nbAutBookBack(id));
}
function nbAutBookBack(id) {
  const b = bookById(id); if (!b) return;
  [...db.nodes, ...db.notes].filter(x => x.delBy === id).forEach(x => { x.deleted = false; delete x.delBy; touch(x); });
  b.deleted = false; delete b.delBy; touch(b);
  persist(); render();
}
/* le bas de l'Atelier d'un livre (pas d'un chapitre) */
const nbAutTagsDel0 = renderTags;
renderTags = function () {
  const r = nbAutTagsDel0.apply(this, arguments);
  const b = state.view === 'tags' && !state.nbAtChap && bookById(state.tagBook || state.book), box = $('.tagspage', view);
  if (b && !b.deleted && b.id !== NB_GRIFFON && box && !$('.nbautdelb', box)) box.insertAdjacentHTML('beforeend', `<div class="nbautdelb"><button type="button" data-nbautdelbook="${b.id}">Supprimer ce livre…</button></div>`);
  return r;
};
document.addEventListener('click', e => {
  let b;
  if ((b = e.target.closest('[data-nbautdelbook]'))) {
    e.stopPropagation(); e.preventDefault();
    const bk = bookById(b.dataset.nbautdelbook); if (!bk) return;
    const { nodes, notes } = nbAutBookIds(bk), np = nodes.filter(x => x.kind === 'page').length;
    const what = [np ? plural(np, 'page', 'pages') : '', notes.length ? plural(notes.length, 'note', 'notes') : ''].filter(Boolean).join(' et ');
    nbPopOpen(b, `<div class="nbautconf"><p class="t">Supprimer « ${esc(bk.title || 'Sans titre')} » ?</p><p class="d">${what ? `Le livre, ses ${esc(what)} vont dans la corbeille.` : 'Le livre va dans la corbeille.'} Tu pourras le remettre.</p>
      <div class="nbautconfb"><button type="button" class="famb" data-nbautdelno>Annuler</button><button type="button" class="famb nbautdelyes" data-nbautdelyes="${bk.id}">Supprimer</button></div></div>`);
  } else if ((b = e.target.closest('[data-nbautdelyes]'))) { e.stopPropagation(); nbAutDelBook(b.dataset.nbautdelyes); }
  else if (e.target.closest('[data-nbautdelno]')) { e.stopPropagation(); nbPopClose(); }
  else if ((b = e.target.closest('[data-nbautbookback]'))) { e.stopPropagation(); nbAutBookBack(b.dataset.nbautbookback); }
}, true);
/* la Corbeille : les livres supprimés (à remettre d'un toucher) ; leurs notes ne s'y étalent pas, elles reviennent avec eux */
const nbAutTrashB0 = renderTrash;
renderTrash = function () {
  const gone = db.books.filter(b => b.deleted && b.delBy === b.id), ids = new Set(gone.map(b => b.id));
  const all = db.notes; db.notes = all.filter(n => !(n.deleted && ids.has(n.delBy)));
  try { nbAutTrashB0.apply(this, arguments); } finally { db.notes = all; }
  if (!gone.length) return;
  const head = $('.pagehead', view); if (!head) return;
  head.insertAdjacentHTML('afterend', `<div class="sec nbgone nbautgoneb"><span class="k">Livres</span><div class="chips">${gone.map(b => `<button class="chip" data-nbautbookback="${b.id}">${esc(b.title || 'Sans titre')}</button>`).join('')}</div></div>`);
  inkify(view);
  const blank = $('.blank', view); if (blank) blank.remove();
};

/* ============ Chercher, partout (P-H2, P-H2b) ============ */
/* la loupe devant le champ (le texte d'attente et le trait d'encre restent) */
const nbAutOS0 = openSheet;
openSheet = function (kind) {
  const r = nbAutOS0.apply(this, arguments);
  if (kind === 'search') { const i = $('#sheet #q'), l = i && i.closest('label'); if (l && !$('.nbloupe', l)) { l.classList.add('nbautsq'); i.insertAdjacentHTML('beforebegin', `<span class="nbautlp">${nbLoupeSVG()}</span>`); } }
  return r;
};
/* la partie trouvée, soulignée (même couleur que le texte) */
function nbAutHL(s, qq) {
  s = String(s || ''); if (!qq) return esc(s);
  const i = norm(s).indexOf(qq); return i < 0 ? esc(s) : esc(s.slice(0, i)) + '<u>' + esc(s.slice(i, i + qq.length)) + '</u>' + esc(s.slice(i + qq.length));
}
const nbAutPill = (k, v) => `<span class="nbautpill">${k ? `<span class="k">${k}</span>` : ''}${v ? `<span>${v}</span>` : ''}</span>`;
/* un jour en mots (« demain », « lundi », « 12 mars ») : seulement les mots entiers, pas « mar » pour « Marée » */
function nbAutJour(raw) {
  const s = norm(String(raw || '').trim());
  if (!/\d/.test(s) && !/^(aujourd.?hui|demain|hier|apres.demain|avant.hier|lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)$/.test(s)) return null;
  return nbParseJour(raw);
}
/* un mois (« juin », « sept ») */
function nbAutMois(qq) {
  const hits = NB_MOIS_L.map((m, i) => [norm(m), i]).filter(([m]) => m === qq || (qq.length >= 4 && m.startsWith(qq)));
  const ex = hits.find(([m]) => m === qq);
  return hits.length === 1 ? hits[0][1] : ex ? ex[1] : null;
}
function nbAutInMonth(t, v, m) {
  if (!v) return false;
  const mo = s => { const x = /^(\d{4})-(\d{2})/.exec(s || ''); return x ? (+x[1]) * 12 + (+x[2] - 1) : null; };
  if (((t.opts || {}).genre || 'evenement') === 'emploi') return (v.dates || []).some(d => mo(d) != null && mo(d) % 12 === m);
  const a = mo(v.d), b = mo(v.d2 || v.d); if (a == null) return false;
  if (b - a >= 11) return true;
  for (let k = a; k <= b; k++) if (k % 12 === m) return true;
  return false;
}
runSearch = function (q) {
  const out = $('#results'); if (!out) return;
  const raw = String(q || '').trim(), qq = norm(raw);
  if (qq.length < 2) { out.innerHTML = ''; return; }
  const res = [], live = id => { const b = bookById(id); return b && !b.deleted && b.id !== NB_GRIFFON; };
  const bt = id => (bookById(id) || {}).title || 'Sans titre';
  /* les pages, puis les chapitres */
  const nodes = db.nodes.filter(x => !x.deleted && live(x.bookId) && norm(x.title || '').includes(qq));
  nodes.filter(x => x.kind === 'page').forEach(x => res.push(`<button class="res" data-go="${x.id}"><span class="where">${esc(bt(x.bookId))} · page</span><span>${esc(x.title)}</span></button>`));
  nodes.filter(x => x.kind !== 'page').forEach(x => res.push(`<button class="res" data-nbchap="${x.id}"><span class="where">${esc(bt(x.bookId))} · chapitre</span><span>${esc(x.title)}</span></button>`));
  /* les notes : leur texte, leur type, leurs étiquettes */
  const jour = nbAutJour(raw), mois = nbAutMois(qq);
  db.notes.forEach(n => {
    if (n.deleted || (n.pageId && (!nodeById(n.pageId) || nodeById(n.pageId).deleted))) return;
    const txt = noteText(n), tt = tagsText(n), all = txt + (tt ? ' · ' + tt : ''), i = norm(txt).indexOf(qq);
    let body;
    if (i >= 0) {
      const a = Math.max(0, i - 40), L = raw.length;
      body = `<span>${(a ? '…' : '') + esc(all.slice(a, i)) + '<mark>' + esc(all.slice(i, i + L)) + '</mark>' + esc(all.slice(i + L, i + 90)) + (all.length > i + 90 ? '…' : '')}</span>`;
    } else {
      const pills = [], seen = new Set();
      const pre = n.preset && (db.presets || []).find(p => p.id === n.preset);
      [pre && pre.name, GNAME[kindOf(n)]].filter(Boolean).forEach(nm => { if (!seen.has(nm) && norm(nm).includes(qq)) { seen.add(nm); pills.push(nbAutPill('', nbAutHL(nm, qq))); } });
      (n.tagv || []).forEach(tg => {
        const t = tg.t ? typeById(tg.t) : null; if (tg.t && !t) return;
        const name = t ? t.name : (tg.label || ''), val = t ? fmtValue(t, tg.v, n) : (tg.text || '');
        const nh = norm(name).includes(qq), vh = !!val && norm(val).includes(qq);
        const dh = !nh && !vh && !!t && t.kind === 'date' && ((jour && nbMomentOn(t, tg.v, jour)) || (mois != null && nbAutInMonth(t, tg.v, mois)));
        if (nh || vh || dh) pills.push(nbAutPill(nh ? nbAutHL(name, qq) : esc(name), vh ? nbAutHL(val, qq) : dh ? `<u>${esc(val)}</u>` : esc(val)));
      });
      if (!pills.length) return;
      const ex = txt.length > 90 ? txt.slice(0, 90).replace(/\s+\S*$/, '') + '…' : txt;
      body = `<span class="nbautrl">${pills.join('')}${ex ? `<span class="nbautex">${esc(ex)}</span>` : ''}</span>`;
    }
    const pg = n.pageId && nodeById(n.pageId), vol = !pg && live(n.bookId);
    const where = pg ? bt(n.bookId) + ' · ' + (pg.title || 'Page sans nom') : vol ? bt(n.bookId) + ' · Pages volantes' : 'Notes griffonnées';
    const attr = pg ? `data-go="${pg.id}"` : `data-nbaut-draft="${vol ? n.bookId : NB_GRIFFON}"`;
    res.push(`<button class="res" ${attr}><span class="where">${esc(where)}</span>${body}</button>`);
  });
  out.innerHTML = res.slice(0, 40).join('') || '<p class="hint">Rien trouvé.</p>';
};

/* ============ l'allure ============ */
document.head.insertAdjacentHTML('beforeend', `<style id="nb-autres">
/* l'en-tête : le titre, son ⓘ et un bouton sur la même ligne ; le nombre en petites capitales dessous */
.nbautt { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 14px; }
.nbautt h1 { margin-top: 8px; margin-bottom: 10px; }
.nbauti { display: inline-flex; margin-top: 4px; }
.nbauti .nbi { opacity: .5; }
.pagehead h1 .nbauti.in { margin: 0 0 0 12px; vertical-align: 6px; }
.nbautbtn { margin: 4px 0 0 6px; }
.nbautn { margin: -6px 0 16px; font-family: var(--f-mono); font-size: 10px; letter-spacing: .1em; text-transform: uppercase; opacity: .6; }
/* le menu depuis la bibliothèque */
#drawer .nbautlib { min-height: 100%; box-sizing: border-box; display: flex; flex-direction: column; padding: 16px 22px 26px; color: var(--ink); }
#drawer .nbauttop { display: flex; justify-content: flex-end; min-height: 22px; }
#drawer .nbautpin { font-family: var(--f-mono); font-size: 9.5px; letter-spacing: .1em; text-transform: uppercase; opacity: .55; }
#drawer .nbautpin:hover { opacity: 1; }
#drawer .nbauttop .x { width: 30px; height: 30px; display: grid; place-items: center; margin: -4px -6px 0 0; opacity: .8; }
#drawer .nbauttop .x svg { width: 15px; height: 15px; }
#drawer .nbauthd { display: flex; align-items: center; gap: 14px; margin: 18px 0 24px; }
#drawer .nbauthd span { flex: 1; height: 1px; background: currentColor; opacity: .25; }
#drawer .nbauthd button:hover { opacity: 1; text-decoration: underline; text-underline-offset: 4px; }
#drawer .nbauthd b, #drawer .nbauthd button { font-weight: 400; font-family: var(--f-mono); font-size: 11px; letter-spacing: .36em; margin-right: -.36em; text-transform: uppercase; opacity: .85; }
#drawer .nbautrow { display: flex; align-items: baseline; gap: 8px; width: 100%; padding: 6px 0; text-align: left; }
#drawer .nbautrow .t { font-family: var(--f-title); font-size: 19px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 0; flex: 0 1 auto; }
#drawer .nbautrow .d { flex: 1; min-width: 12px; border-bottom: 1px dotted color-mix(in srgb, currentColor 30%, transparent); transform: translateY(-4px); }
#drawer .nbautrow .m { flex: none; font-family: var(--f-mono); font-size: 8.5px; letter-spacing: .1em; text-transform: uppercase; opacity: .5; white-space: nowrap; }
#drawer .nbautrow:hover .t, #drawer .nbautrow.on .t { text-decoration: underline; text-underline-offset: 5px; text-decoration-thickness: 1px; }
#drawer .nbauttrait { display: block; width: 100%; height: 4px; overflow: visible; margin: 10px 0 8px; }
#drawer .nbauttrait path { vector-effect: non-scaling-stroke; }
.nbautdelb { margin: 56px 0 10px; text-align: center; }
.nbautdelb button { font-family: var(--f-mono); font-size: 9.5px; letter-spacing: .1em; text-transform: uppercase; opacity: .45; }
.nbautdelb button:hover { opacity: 1; text-decoration: underline; text-underline-offset: 4px; }
.nbautconf { display: grid; gap: 8px; max-width: 290px; }
.nbautconf .t { margin: 0; font-family: var(--f-title); font-size: 18px; }
.nbautconf .d { margin: 0; font-size: 14px; opacity: .75; }
.nbautconfb { display: flex; justify-content: flex-end; gap: 10px; margin-top: 4px; }
.nbautconfb .nbautdelyes { text-decoration: underline; text-underline-offset: 4px; }
#drawer .nbautbas { margin-top: auto; padding-top: 34px; display: flex; justify-content: center; gap: 30px; }
#drawer .nbautbas button { font-family: var(--f-mono); font-size: 9.5px; letter-spacing: .1em; text-transform: uppercase; opacity: .55; }
#drawer .nbautbas button:hover { opacity: 1; }
/* Chercher : la loupe devant le champ ; ce qui a été trouvé */
#sheet .nbautsq { display: flex; align-items: center; gap: 9px; }
#sheet .nbautsq .nbautlp { display: inline-flex; flex: none; opacity: .6; }
#sheet .nbautsq .nbloupe { opacity: 1; }
.res mark, .res u { background: transparent; color: inherit; text-decoration: underline; text-underline-offset: 3px; text-decoration-thickness: 1px; }
.nbautrl { display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 8px; margin-top: 3px; }
.nbautpill { display: inline-flex; align-items: baseline; gap: 5px; padding: 2px 8px 3px; border-radius: 4px; background: color-mix(in srgb, currentColor 7%, transparent); font-size: 13.5px; white-space: nowrap; }
.nbautpill .k, .nbautprops .nbprop .tgk { font-family: var(--f-mono); font-size: 8px; letter-spacing: .1em; text-transform: uppercase; opacity: .55; font-weight: 400; }
/* Où le ranger ? : les étiquettes en premier */
.nbautrow2, .nbauttags .nbautrow { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 6px; }
.nbauttq { width: 150px; flex: none; padding: 4px 8px; border-radius: 5px; gap: 7px; background: color-mix(in srgb, currentColor 6%, transparent); border-bottom: 1px solid color-mix(in srgb, currentColor 25%, transparent); margin-right: 4px; }
.nbauttq input { font-size: 14px; }
.nbautprops { display: contents; }
.nbautprops .nbprop { display: inline-flex; align-items: baseline; gap: 5px; padding: 2px 8px 3px; border-radius: 4px; font-size: 13.5px; white-space: nowrap; }
.nbautprops .nbprop.row { background: color-mix(in srgb, currentColor 7%, transparent); }
.nbautprops .nbprop:hover { background: color-mix(in srgb, currentColor 14%, transparent); }
.nbautprops .nbprop .tgk::after { content: none; }
.nbautprops .nbrien { margin: 0 4px; }
.nbautsug { align-items: center; }
.nbautfind { position: relative; width: 190px; align-self: center; }
.nbautfind .nbfindq { padding: 4px 8px; gap: 7px; background: color-mix(in srgb, currentColor 6%, transparent); border-bottom: 1px solid color-mix(in srgb, currentColor 25%, transparent); border-radius: 5px; }
.nbautfind .nbfindq input { font-size: 14px; }
.nbautfind .nbfindres:not(:empty) { position: absolute; z-index: 6; left: 0; top: calc(100% + 4px); width: 300px; max-width: calc(100vw - 32px); padding: 4px 10px 8px; border-radius: 6px; background: var(--paper); box-shadow: 0 8px 24px rgba(0,0,0,.28); border: 1px solid var(--ink-18, rgba(127,127,127,.25)); }
#app.phone .nbautfind { width: 100%; }
#app.phone .nbautfind .nbfindres:not(:empty) { width: 100%; }
</style>`);
