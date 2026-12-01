/* Grimoire Ink Notebook — s'organiser (chargé après ext.js, voir app/boot.js).
   - les étiquettes se règlent depuis la note : toucher une étiquette ouvre un pop-up léger ;
   - les notes favorites (Réglages de la note) ;
   - Atelier › Sommaire : glisser chapitres, sous-chapitres et pages pour les déplacer, ✕ pour la corbeille ;
     chaque page peut suivre une règle ;
   - les pages liées (une règle « étiquette = valeur » : la note va d'elle-même sur la page qui correspond)
     et les pages miroir (elles montrent, sans les déplacer, les notes d'un chapitre ou du livre qui portent une étiquette) ;
   - la page de garde d'un livre et celle de Grimoire : le sommaire, puis des parties (dernières notes, favorites,
     un type de note, les médias, une étiquette, des notes choisies), qu'on ajoute avec « + partie ».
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
  /* la place : sous ce qu'on a touché, sans sortir de l'écran */
  const a = anchor.getBoundingClientRect(), r = app.getBoundingClientRect();
  el.style.left = '0px'; el.style.top = '0px';
  const w = el.offsetWidth, h = el.offsetHeight;
  let x = a.left - r.left, y = a.bottom - r.top + 8;
  x = Math.max(12, Math.min(x, r.width - w - 12));
  if (y + h > r.height - 12) y = Math.max(12, a.top - r.top - h - 8);
  el.style.left = x + 'px'; el.style.top = y + 'px';
  el._ik = null; drawInk(el); inkRO.observe(el);
}
document.addEventListener('pointerdown', e => { if (nbPop && !nbPop.el.contains(e.target) && !(nbPop.anchor && nbPop.anchor.contains && nbPop.anchor.contains(e.target))) nbPopClose(); }, true);
document.addEventListener('keydown', e => { if (e.key === 'Escape' && nbPop) { nbPopClose(); e.stopPropagation(); } }, true);

/* ============ les étiquettes, réglées depuis la note ============ */
const NB_TAGZONE = '.tg-haut, .tg-bas, .tg-epingle, .tg-dessous, .tg-grappe';
function nbTagEditHTML(n) {
  const rows = (n.tagv || []).map((tg, i) => {
    const t = tg.t && typeById(tg.t); if (!t) return '';
    const v = tg.v, o = t.opts || {};
    let ed = '';
    if (t.kind === 'choix' || t.kind === 'multi') ed = `<div class="famrow">${t.values.map(x => `<button class="famb" data-nbtv="${i}:${x.id}" aria-current="${t.kind === 'multi' ? (v || []).includes(x.id) : v === x.id}">${esc(x.label)}</button>`).join('')}</div>`;
    else if (t.kind === 'texte') ed = `<label class="field ink" data-ink="line"><input data-nbtin="${i}" value="${esc((v || [])[0] || '')}" placeholder="Texte" autocomplete="off"></label>`;
    else if (t.kind === 'nombre') ed = `<label class="field ink" data-ink="line"><input data-nbtnum="${i}" type="number" inputmode="decimal" value="${v == null ? '' : esc(v)}" ${o.min != null ? `min="${o.min}"` : ''} ${o.max != null ? `max="${o.max}"` : ''}>${o.unit ? ` <span class="k2">${esc(o.unit)}</span>` : ''}</label>`;
    else if (t.kind === 'note') { const N = Math.max(1, +o.max || 5), ic = { etoile: '★', coeur: '♥', lune: '☾', rond: '●' }[o.icon || 'etoile'] || '★'; ed = `<div class="famrow">${Array.from({ length: N }, (_, k) => `<button class="famb" data-nbtnote="${i}:${k + 1}" aria-current="${(v || 0) >= k + 1}">${o.display === 'curseur' ? k + 1 : ic}</button>`).join('')}</div>`; }
    else if (t.kind === 'case') ed = `<div class="famrow"><button class="famb" data-nbtcase="${i}" aria-current="${!!v}">${v ? 'oui' : 'non'}</button></div>`;
    else if (t.kind === 'echelle') { const L = Math.max(2, +o.levels || 5); ed = `<div class="famrow">${Array.from({ length: L }, (_, k) => `<button class="famb" data-nbtech="${i}:${k + 1}" aria-current="${v && v.n === k + 1}">${esc(echLabel(o, k + 1))}</button>`).join('')}</div>`; }
    else if (t.kind === 'date') {
      const d = v || {}, m = o.mode || 'date', inp = (f, type) => `<input data-nbtdate="${i}:${f}" type="${type}" value="${esc(d[f] || '')}">`;
      ed = `<div class="nbdates">${m === 'heure' ? inp('t', 'time') : m === 'dateheure' ? inp('d', 'date') + inp('t', 'time') : m === 'jours' ? inp('d', 'date') + ' → ' + inp('d2', 'date') : m === 'heures' ? inp('d', 'date') + inp('t', 'time') + ' → ' + inp('t2', 'time') : inp('d', 'date')}</div>`;
    } else ed = `<p class="hint">${esc(fmtValue(t, v, n) || '—')} · à régler dans le formulaire</p>`;
    return `<div class="nbtrow"><span class="k2">${esc(t.name)}</span>${ed}</div>`;
  }).join('');
  return `<span class="k">Étiquettes</span>${rows || '<p class="hint">Pas d’étiquette sur cette note.</p>'}`;
}
function nbTagSave(n) { touch(n); persist(); const y = view.scrollTop; render(); view.scrollTop = y; if (nbPop) { const a = $(`#view article.note[data-id="${n.id}"]`); if (a) nbPop.anchor = a; nbPopFill(nbTagEditHTML(n)); } }
document.addEventListener('click', e => {
  if (e.target.closest('.tref') || e.target.closest('#sheet')) return;
  const zone = e.target.closest(NB_TAGZONE), art = zone && zone.closest('#view article.note');
  if (!art) return;
  const n = db.notes.find(x => x.id === art.dataset.id); if (!n || !(n.tagv || []).some(tg => tg.t && typeById(tg.t))) return;
  e.stopPropagation(); e.preventDefault();
  nbPopOpen(art, nbTagEditHTML(n));
  nbPop.note = n;
}, true);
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
function nbRuleText(pg) {
  const r = pg.rule; if (!r || !r.mode) return '';
  const t = typeById(r.tag), val = t && r.val ? fmtValue(t, t.kind === 'multi' ? [r.val] : r.val) : 'toutes les valeurs';
  if (!t) return '';
  return r.mode === 'lie' ? `liée · ${t.name} = ${val}` : `miroir · ${t.name}${r.val ? ' = ' + val : ''} · ${r.scope === 'livre' ? 'tout le livre' : 'ce chapitre'}`;
}
function nbSommaireHTML(b) {
  const row = (x, depth) => {
    const kids = x.kind === 'page' ? [] : children(b.id, x.id);
    const name = esc(x.title || (x.kind === 'page' ? 'Page sans nom' : 'Chapitre sans nom'));
    return `<div class="nbrow ${x.kind === 'page' ? 'pg' : 'ch'}" data-nd="${x.id}" style="--d:${depth}">
        <span class="nbgrip" data-nbgrip="${x.id}" aria-label="Déplacer" title="Glisser pour déplacer">⋮⋮</span>
        <span class="nbt">${name}</span>${x.kind === 'page' && nbRuleText(x) ? `<span class="k2 nbrule">${esc(nbRuleText(x))}</span>` : ''}
        <span class="nbacts">${x.kind === 'page' ? `<button class="tlink" data-nbrule="${x.id}">règle</button>` : ''}<button class="tlink" data-nbdel="${x.id}" aria-label="Mettre à la corbeille" title="Corbeille">✕</button></span>
      </div>${kids.map(k => row(k, depth + 1)).join('')}`;
  };
  const top = children(b.id, null);
  return `<div class="nbsom">${top.map(x => row(x, 0)).join('') || '<p class="hint">Pas encore de chapitre ni de page.</p>'}<div class="nbrow nbend" data-nd="" style="--d:0"><span class="k2">fin du livre</span></div></div>`;
}
const nbRT0 = renderTags;
renderTags = function () {
  nbRT0();
  if ((state.atTab || 'etiquettes') !== 'sommaire') return;
  const b = bookById(state.tagBook) || bookById(state.book) || db.books[0]; if (!b) return;
  const page = $('.tagspage', view), tabs = $('.attabs', page);
  while (tabs.nextSibling) tabs.nextSibling.remove();
  tabs.insertAdjacentHTML('afterend', `<p class="lede">Glisse un chapitre, un sous-chapitre ou une page par ⋮⋮ pour le déplacer : au-dessus ou au-dessous d’une ligne, ou dans un chapitre. ✕ l’envoie à la corbeille. Une page peut suivre une règle.</p>${nbSommaireHTML(b)}`);
};
document.addEventListener('click', e => {
  let b;
  if ((b = e.target.closest('[data-nbdel]'))) { e.stopPropagation(); nbDeleteNode(b.dataset.nbdel); }
  else if ((b = e.target.closest('[data-nbrule]'))) { e.stopPropagation(); nbRuleOpen(b, nodeById(b.dataset.nbrule)); }
}, true);

/* glisser une ligne (souris ou doigt) */
let nbDrag = null;
document.addEventListener('pointerdown', e => {
  const g = e.target.closest('[data-nbgrip]'); if (!g) return;
  e.preventDefault();
  const row = g.closest('.nbrow'), r = row.getBoundingClientRect();
  const ghost = row.cloneNode(true); ghost.classList.add('nbghost');
  Object.assign(ghost.style, { position: 'fixed', left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', pointerEvents: 'none', zIndex: 50 });
  document.body.appendChild(ghost); row.classList.add('nbmoving');
  nbDrag = { id: g.dataset.nbgrip, row, ghost, dy: e.clientY - r.top, target: null, pid: e.pointerId };
  g.setPointerCapture(e.pointerId);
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
  if (!tid) parent = null;
  else { const t = nodeById(tid); if (where === 'in') parent = t.id; else { parent = t.parentId || null; anchor = t; } }
  const sib = children(mv.bookId, parent).filter(x => x.id !== mv.id);
  let at = sib.length;
  if (anchor) at = sib.indexOf(anchor) + (where === 'after' ? 1 : 0);
  if (!tid) at = sib.length;
  sib.splice(at, 0, mv);
  mv.parentId = parent;
  sib.forEach((x, i) => { if (x.order !== i + 1 || x === mv) { x.order = i + 1; touch(x); } });
  persist(); render();
}
document.addEventListener('pointerup', nbDragEnd);
document.addEventListener('pointercancel', nbDragEnd);

/* ============ les règles des pages ============ */
function nbTypesAt(pg) {
  const up = pathOf(pg.id).map(c => c.id);
  return db.tagTypes.filter(t => !t.deleted && t.bookId === pg.bookId && (t.nodeId == null || up.includes(t.nodeId)));
}
function nbRuleHTML(pg) {
  const r = pg.rule || {}, mode = r.mode || '', types = nbTypesAt(pg), t = typeById(r.tag);
  let h = `<span class="k">Règle de « ${esc(pg.title || 'Page sans nom')} »</span>
    <div class="famrow">${[['', 'Aucune'], ['lie', 'Liée'], ['miroir', 'Miroir']].map(([k, l]) => `<button class="famb" data-nbrmode="${k}" aria-current="${mode === k}">${l}</button>`).join('')}</div>`;
  if (mode === 'lie') h += `<p class="hint">Les pages liées d’un même chapitre se partagent leurs notes : une note va sur la page dont la valeur est la sienne. Une note posée ici prend cette valeur.</p>`;
  if (mode === 'miroir') h += `<p class="hint">La page montre aussi les notes qui portent l’étiquette, sans les déplacer. On les modifie ici ou chez elles.</p>
    <span class="k2">Où chercher</span><div class="famrow">${[['parent', 'Ce chapitre'], ['livre', 'Tout le livre']].map(([k, l]) => `<button class="famb" data-nbrscope="${k}" aria-current="${(r.scope || 'parent') === k}">${l}</button>`).join('')}</div>`;
  if (mode) {
    h += `<span class="k2">Étiquette</span><div class="famrow">${types.map(x => `<button class="famb" data-nbrtag="${x.id}" aria-current="${r.tag === x.id}">${esc(x.name)}</button>`).join('') || '<span class="hint">Aucune étiquette déclarée ici (Atelier › Étiquettes).</span>'}</div>`;
    if (t && (t.kind === 'choix' || t.kind === 'multi')) h += `<span class="k2">Valeur</span><div class="famrow">${mode === 'miroir' ? `<button class="famb" data-nbrval="" aria-current="${!r.val}">Toutes</button>` : ''}${t.values.map(v => `<button class="famb" data-nbrval="${v.id}" aria-current="${r.val === v.id}">${esc(v.label)}</button>`).join('')}</div>`;
    else if (t && mode === 'lie') h += `<p class="hint">Une page liée suit une étiquette Choix.</p>`;
  }
  return h;
}
function nbRuleOpen(anchor, pg) { nbPopOpen(anchor, nbRuleHTML(pg)); nbPop.page = pg; }
document.addEventListener('click', e => {
  if (!nbPop || !nbPop.page || !nbPop.el.contains(e.target)) return;
  const b = e.target.closest('button'); if (!b) return;
  const pg = nbPop.page, r = pg.rule = pg.rule || {};
  if (b.dataset.nbrmode != null) { r.mode = b.dataset.nbrmode || null; if (!r.mode) delete pg.rule; }
  else if (b.dataset.nbrscope) r.scope = b.dataset.nbrscope;
  else if (b.dataset.nbrtag) { r.tag = b.dataset.nbrtag; r.val = null; }
  else if (b.dataset.nbrval != null) r.val = b.dataset.nbrval || null;
  else return;
  touch(pg); nbRehome(); persist();
  const y = view.scrollTop; render(); view.scrollTop = y;
  const a = $(`[data-nbrule="${pg.id}"]`, view); if (a) nbPop.anchor = a;
  nbPopFill(nbRuleHTML(pg));
});

/* une note vaut-elle la règle ? */
function nbMatches(n, r) {
  const tg = (n.tagv || []).find(x => x.t === r.tag); if (!tg) return false;
  if (!r.val) return tg.v != null && !(Array.isArray(tg.v) && !tg.v.length) && tg.v !== '';
  return Array.isArray(tg.v) ? tg.v.includes(r.val) : tg.v === r.val;
}
/* les pages liées : chaque note va sur la page qui correspond à sa valeur ; une note posée sur une page liée prend sa valeur */
function nbRehome() {
  let moved = false;
  const groups = new Map();
  db.nodes.filter(p => p.kind === 'page' && !p.deleted && p.rule && p.rule.mode === 'lie' && p.rule.tag && p.rule.val)
    .forEach(p => { const k = p.bookId + '|' + (p.parentId || '') + '|' + p.rule.tag; (groups.get(k) || groups.set(k, []).get(k)).push(p); });
  groups.forEach(pages => {
    const ids = new Set(pages.map(p => p.id)), t = typeById(pages[0].rule.tag); if (!t) return;
    db.notes.filter(n => !n.deleted && ids.has(n.pageId)).forEach(n => {
      const home = pages.find(p => p.id === n.pageId);
      let tg = (n.tagv || []).find(x => x.t === t.id);
      const empty = !tg || tg.v == null || (Array.isArray(tg.v) && !tg.v.length);
      if (empty) {   /* posée ici sans valeur : elle prend celle de la page */
        if (!tg) { tg = { t: t.id, v: null }; (n.tagv = n.tagv || []).push(tg); }
        tg.v = t.kind === 'multi' ? [home.rule.val] : home.rule.val; touch(n); moved = true; return;
      }
      if (nbMatches(n, home.rule)) return;
      const dest = pages.find(p => nbMatches(n, p.rule));
      if (dest) { n.pageId = dest.id; touch(n); moved = true; }
    });
  });
  return moved;
}
/* ce que montre une page : ses notes, plus, si c'est un miroir, celles qui portent l'étiquette */
function nbPageNotes(pg) {
  const own = notesOf(pg.id), r = pg.rule;
  if (!r || r.mode !== 'miroir' || !r.tag) return own;
  let pages;
  if (r.scope === 'livre') pages = pagesOf(pg.bookId);
  else { const parent = pg.parentId; pages = parent ? [nodeById(parent), ...nbDescendants(nodeById(parent))].filter(x => x && x.kind === 'page') : pagesOf(pg.bookId).filter(p => !p.parentId); }
  const ids = new Set(pages.map(p => p.id));
  const mirrored = db.notes.filter(n => !n.deleted && n.pageId !== pg.id && ids.has(n.pageId) && nbMatches(n, r)).sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
  return [...own, ...mirrored];
}
const nbRP0 = renderPage;
renderPage = function () {
  const pg = nodeById(state.page);
  if (pg && nbRehome()) persist();
  nbRP0();
  const p2 = nodeById(state.page), txt = p2 && nbRuleText(p2);
  if (txt) { const meta = $('.pagehead .meta', view); if (meta) meta.insertAdjacentHTML('afterend', `<div class="meta nbrulemeta">${esc(txt)}</div>`); }
};

/* ============ les pages de garde (un livre, et Grimoire) ============ */
const NB_MEDIA = ['image', 'gallery', 'vocal', 'file', 'embed', 'sketch'];
const NB_PARTS = { recent: 'Dernières notes', fav: 'Favorites', type: 'Un type de note', media: 'Les médias', tag: 'Une étiquette', pick: 'Des notes choisies' };
function nbScopeNotes(bookId) {
  const live = new Set(db.nodes.filter(p => p.kind === 'page' && !p.deleted && (!bookId || p.bookId === bookId)).map(p => p.id));
  return db.notes.filter(n => !n.deleted && live.has(n.pageId));
}
function nbDash(key) {
  db.dash = db.dash || {};
  if (!db.dash[key]) db.dash[key] = [{ id: 'recent', kind: 'recent' }, { id: 'fav', kind: 'fav' }];
  return db.dash[key];
}
function nbPartTitle(p) {
  if (p.kind === 'type') return GNAME[p.type] || 'Type';
  if (p.kind === 'media') return p.all ? 'Tous les médias' : 'Les derniers médias';
  if (p.kind === 'tag') { const t = typeById(p.tag); if (!t) return 'Étiquette'; const v = p.val && t.values ? (t.values.find(x => x.id === p.val) || {}).label : ''; return t.name + (v ? ' · ' + v : ''); }
  return NB_PARTS[p.kind];
}
function nbPartNotes(p, bookId) {
  const all = nbScopeNotes(bookId), byDate = a => a.sort((x, y) => Date.parse(y.updatedAt) - Date.parse(x.updatedAt));
  if (p.kind === 'recent') return byDate(all).slice(0, 8);
  if (p.kind === 'fav') return byDate(all.filter(n => n.fav));
  if (p.kind === 'type') return byDate(all.filter(n => kindOf(n) === p.type));
  if (p.kind === 'media') { const m = byDate(all.filter(n => NB_MEDIA.includes(kindOf(n)))); return p.all ? m : m.slice(0, 8); }
  if (p.kind === 'tag') return byDate(all.filter(n => nbMatches(n, { tag: p.tag, val: p.val || null })));
  if (p.kind === 'pick') return (p.ids || []).map(id => all.find(n => n.id === id)).filter(Boolean);
  return [];
}
const nbWhere = n => { const pg = nodeById(n.pageId), b = pg && bookById(pg.bookId); return pg ? (state.view === 'home' && b ? b.title + ' · ' : '') + (pg.title || 'Page sans nom') : ''; };
function nbPartsHTML(key, bookId) {
  const parts = nbDash(key);
  return `<div class="nbparts">${parts.map(p => {
    const ns = nbPartNotes(p, bookId);
    return `<section class="nbpart" data-nbpart="${p.id}"><div class="nbphead"><span class="k2">${esc(nbPartTitle(p))}</span>${p.kind === 'pick' ? `<button class="tlink" data-nbpickopen="${p.id}">choisir</button>` : ''}<button class="tlink" data-nbpartdel="${p.id}" aria-label="Retirer cette partie" title="Retirer">✕</button></div>
      ${ns.length ? `<div class="mosaic">${ns.map((n, i) => noteHTML(n, { idx: i, src: nbWhere(n) })).join('')}</div>` : `<p class="hint">${p.kind === 'fav' ? 'Une note devient favorite dans ses Réglages.' : p.kind === 'pick' ? 'Touche « choisir » pour y mettre des notes.' : 'Rien pour l’instant.'}</p>`}</section>`;
  }).join('')}<button class="bknewch nbaddpart" data-nbaddpart="${esc(key)}">+ partie</button></div>`;
}
function nbMountParts() {
  $$('.nbparts .mosaic', view).forEach(m => layoutMosaic(m));
  watchNotes(view); inkify(view);
}
/* le livre : sa page de livre (titre, résumé, sommaire) puis ses parties */
const nbRB0 = renderBook;
renderBook = function () {
  nbRB0();
  const b = bookById(state.book); if (!b || state.view !== 'book') return;
  $('.bk', view).insertAdjacentHTML('beforeend', `<section class="nbdash"><span class="k2">Tableau de bord</span>${nbPartsHTML(b.id, b.id)}</section>`);
  nbMountParts();
};
/* Grimoire : tous les livres */
function nbRenderHome() {
  const books = db.books.filter(b => !b.deleted);
  const som = books.map(b => `<div class="bkc"><div class="bkrow"><button class="bkt nbbook" data-nbopenbook="${b.id}">${esc(b.title || 'Sans titre')}</button><span class="bkn">${plural(pagesOf(b.id).length, 'page', 'pages')}</span></div>
      <div class="bksub">${children(b.id, null).map(c => c.kind === 'page' ? `<div class="bkpg"><span class="dash">—</span><span class="bkt">${esc(c.title || 'Page sans nom')}</span><button class="bkgo" data-go="${c.id}">ouvrir →</button></div>` : `<div class="bkpg"><span class="dash">·</span><span class="bkt">${esc(c.title || 'Chapitre sans nom')}</span></div>`).join('')}</div></div>`).join('');
  view.innerHTML = `<header class="pagehead"><div class="crumb"><button data-go-lib>Bibliothèque</button></div><h1>Grimoire</h1>
    <div class="meta">${[plural(books.length, 'livre', 'livres'), plural(nbScopeNotes(null).length, 'note', 'notes')].join(' · ')}</div></header>
    <div class="bk"><section><span class="k2">Sommaire</span>${som || '<p class="hint">Pas encore de livre.</p>'}</section>
    <section class="nbdash"><span class="k2">Tableau de bord</span>${nbPartsHTML('*', null)}</section></div>`;
  view.scrollTop = 0;
  nbMountParts();
}
document.addEventListener('click', e => {
  let b;
  if ((b = e.target.closest('[data-nbgohome]'))) { e.stopPropagation(); closeSheet(); state.view = 'home'; render(); }
  else if ((b = e.target.closest('[data-nbopenbook]'))) { e.stopPropagation(); state.book = b.dataset.nbopenbook; state.view = 'book'; render(); }
  else if ((b = e.target.closest('[data-nbpartdel]'))) {
    e.stopPropagation(); const key = state.view === 'home' ? '*' : state.book, parts = nbDash(key), i = parts.findIndex(p => p.id === b.dataset.nbpartdel);
    if (i >= 0) { const [gone] = parts.splice(i, 1); persist(); rerenderKeepScroll(); toast(`« ${nbPartTitle(gone)} » retirée.`, 'Annuler', () => { parts.splice(i, 0, gone); persist(); rerenderKeepScroll(); }); }
  }
  else if ((b = e.target.closest('[data-nbaddpart]'))) { e.stopPropagation(); nbPopOpen(b, nbAddPartHTML({})); nbPop.add = { key: b.dataset.nbaddpart, step: {} }; }
  else if ((b = e.target.closest('[data-nbpickopen]'))) { e.stopPropagation(); nbPopOpen(b, nbPickHTML(b.dataset.nbpickopen, '')); nbPop.pick = b.dataset.nbpickopen; }
}, true);

/* « + partie » : on choisit ce qu'elle montre */
function nbAddPartHTML(s) {
  const bookId = state.view === 'home' ? null : state.book;
  let h = `<span class="k">Une partie</span><div class="famrow">${Object.entries(NB_PARTS).map(([k, l]) => `<button class="famb" data-nbak="${k}" aria-current="${s.kind === k}">${l}</button>`).join('')}</div>`;
  if (s.kind === 'type') h += `<span class="k2">Le type</span><div class="famrow">${GENRES.map(([k, l]) => `<button class="famb" data-nbatype="${k}">${esc(l)}</button>`).join('')}</div>`;
  if (s.kind === 'media') h += `<div class="famrow"><button class="famb" data-nbamedia="0">Les derniers</button><button class="famb" data-nbamedia="1">Tous</button></div>`;
  if (s.kind === 'tag') {
    const types = db.tagTypes.filter(t => !t.deleted && (!bookId || t.bookId === bookId));
    h += `<span class="k2">L’étiquette</span><div class="famrow">${types.map(t => `<button class="famb" data-nbatag="${t.id}" aria-current="${s.tag === t.id}">${esc(t.name)}${state.view === 'home' ? ` <small>${esc((bookById(t.bookId) || {}).title || '')}</small>` : ''}</button>`).join('') || '<span class="hint">Aucune étiquette pour l’instant.</span>'}</div>`;
    const t = typeById(s.tag);
    if (t) h += `<span class="k2">La valeur</span><div class="famrow"><button class="famb" data-nbaval="">Toutes</button>${(t.values || []).map(v => `<button class="famb" data-nbaval="${v.id}">${esc(v.label)}</button>`).join('')}</div>`;
  }
  return h;
}
function nbAddPart(p) {
  const a = nbPop.add; nbDash(a.key).push({ id: uid('pt'), ...p }); persist(); nbPopClose(); rerenderKeepScroll();
}
document.addEventListener('click', e => {
  if (!nbPop || !nbPop.add || !nbPop.el.contains(e.target)) return;
  const b = e.target.closest('button'); if (!b) return;
  const s = nbPop.add.step, d = b.dataset;
  if (d.nbak) { s.kind = d.nbak; if (['recent', 'fav', 'pick'].includes(s.kind)) return nbAddPart({ kind: s.kind, ids: s.kind === 'pick' ? [] : undefined }); }
  else if (d.nbatype) return nbAddPart({ kind: 'type', type: d.nbatype });
  else if (d.nbamedia) return nbAddPart({ kind: 'media', all: d.nbamedia === '1' });
  else if (d.nbatag) { s.tag = d.nbatag; const t = typeById(s.tag); if (!t.values || !t.values.length) return nbAddPart({ kind: 'tag', tag: s.tag, val: null }); }
  else if (d.nbaval != null) return nbAddPart({ kind: 'tag', tag: s.tag, val: d.nbaval || null });
  else return;
  nbPopFill(nbAddPartHTML(s));
});
/* « Des notes choisies » : chercher et cocher */
function nbPickHTML(partId, q) {
  const key = state.view === 'home' ? '*' : state.book, p = nbDash(key).find(x => x.id === partId); if (!p) return '';
  const bookId = state.view === 'home' ? null : state.book, nq = String(q).toLowerCase();
  const list = nbScopeNotes(bookId).filter(n => !nq || noteText(n).toLowerCase().includes(nq)).sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt)).slice(0, 30);
  return `<span class="k">Des notes choisies</span><label class="field ink" data-ink="line"><input data-nbpickq value="${esc(q)}" placeholder="Chercher" autocomplete="off"></label>
    <div class="nbpicks">${list.map(n => `<button class="popt" data-nbpick="${n.id}" aria-current="${(p.ids || []).includes(n.id)}"><span>${esc((noteText(n) || GNAME[kindOf(n)] || 'Note').slice(0, 60))}</span><small>${esc(nbWhere(n))}</small></button>`).join('') || '<p class="hint">Aucune note.</p>'}</div>`;
}
document.addEventListener('click', e => {
  if (!nbPop || !nbPop.pick || !nbPop.el.contains(e.target)) return;
  const b = e.target.closest('[data-nbpick]'); if (!b) return;
  const key = state.view === 'home' ? '*' : state.book, p = nbDash(key).find(x => x.id === nbPop.pick), id = b.dataset.nbpick;
  p.ids = (p.ids || []).includes(id) ? p.ids.filter(x => x !== id) : [...(p.ids || []), id];
  persist(); const q = ($('[data-nbpickq]', nbPop.el) || {}).value || '';
  rerenderKeepScroll(); const a = $(`[data-nbpickopen="${p.id}"]`, view); if (a) nbPop.anchor = a; nbPopFill(nbPickHTML(p.id, q));
});
document.addEventListener('input', e => {
  if (!nbPop || !nbPop.pick || !e.target.matches('[data-nbpickq]')) return;
  const v = e.target.value; nbPopFill(nbPickHTML(nbPop.pick, v));
  const i = $('[data-nbpickq]', nbPop.el); if (i) { i.focus(); i.setSelectionRange(v.length, v.length); }
});

/* ============ l'allure ============ */
document.head.insertAdjacentHTML('beforeend', `<style id="nb-organiser">
.nbpop { z-index: 40; max-width: min(360px, calc(100% - 24px)); }
.nbpop .nbpopin { display: grid; gap: 8px; max-height: 60vh; overflow: auto; scrollbar-width: none; -webkit-mask-image: linear-gradient(#000 85%, transparent); mask-image: linear-gradient(#000 85%, transparent); padding-bottom: 10px; }
.nbpop .nbpopin::-webkit-scrollbar { display: none; }
.nbpop .famrow { max-width: none; }
.nbtrow { display: grid; gap: 4px; }
.nbdates { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
.nbdates input { font: inherit; color: inherit; background: none; border: 0; border-bottom: 1px solid var(--ink-35, currentColor); padding: 3px 0; color-scheme: inherit; }
.nbpicks { display: grid; gap: 2px; }
.nbpicks .popt { display: grid; gap: 0; }
.nbsom { display: grid; margin-top: 6px; }
.nbrow { display: flex; align-items: baseline; gap: 10px; padding: 7px 4px 7px calc(4px + var(--d) * 24px); border-top: 1px solid transparent; border-bottom: 1px solid transparent; }
.nbrow.ch .nbt { font-family: var(--f-title); font-size: 19px; }
.nbrow.pg .nbt { font-style: italic; }
.nbrow .nbgrip { cursor: grab; touch-action: none; user-select: none; opacity: .4; font-family: var(--f-mono); letter-spacing: -.1em; padding: 0 4px; }
.nbrow .nbgrip:hover { opacity: .9; }
.nbrow .nbacts { margin-left: auto; display: flex; gap: 14px; opacity: .55; }
.nbrow:hover .nbacts { opacity: 1; }
.nbrow .nbrule { opacity: .6; }
.nbrow.nbmoving { opacity: .3; }
.nbrow.nb-before { border-top-color: currentColor; }
.nbrow.nb-after { border-bottom-color: currentColor; }
.nbrow.nb-in { outline: 1px dashed currentColor; outline-offset: -2px; }
.nbrow.nbend { opacity: .5; }
.nbghost { background: var(--paper); opacity: .9; }
.nbdash { margin-top: 34px; }
.nbparts { display: grid; gap: 26px; margin-top: 10px; }
.nbphead { display: flex; align-items: baseline; gap: 14px; margin-bottom: 10px; }
.nbphead .tlink { opacity: .5; }
.nbphead .tlink:hover { opacity: 1; }
.nbaddpart { justify-self: start; }
.nbrulemeta { margin-top: 2px; }
.nbgone { margin: 10px 0 24px; }
.libhead .crumb button { font: inherit; letter-spacing: inherit; text-transform: inherit; position: relative; z-index: 8; pointer-events: auto; cursor: pointer; }
</style>`);
