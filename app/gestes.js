/* Grimoire Ink Notebook — les gestes sur une note (0.6.2, chargé après types.js, avant telephone.js).
   - Un clic (un toucher) : on agit sur ce qui se touche dans la note (cocher, compteur, lien, lecture…). Rien ne se modifie ;
     un simple clic sur une étiquette ne fait plus rien (sauf la case à cocher, qui se coche).
   - Un double-clic (un double toucher au téléphone) : tous les textes de la note se modifient sur place, étiquettes comprises.
     Sur une étiquette, on la modifie là où elle est : un texte ou un nombre s'écrit directement (nbTagInPlace) ; un choix,
     une note, une échelle, une case, une date ouvrent un petit pop-up pour cette étiquette seulement (nbTagEditHTML(n, i),
     organiser.js) ; un lien s'ouvre dans le menu › Étiquettes. Le verso d'une note retournée se modifie aussi sur place.
   - Le clic droit (l'appui long au téléphone) : le menu de la note (nbCtxOpen) — depuis la 0.7.0, un petit menu de 240 px :
     la recherche d'étiquettes et les étiquettes proposées (note.js), puis Étiquettes ›, Style › (Presets · Fond et contour ·
     Autocollants, en onglets dessinés), Paramètres › (Réglages · Rangement), « Ouvrir en grand » (le formulaire, toujours là)
     et « Mettre à la corbeille ». Un Nombre dessiné (Icônes…) se règle au toucher dans le pop-up ; pendant la modification
     sur place, les autocollants se glissent sur la note. Le menu est le formulaire de la note (form.ctx), dessiné
     autrement (formHTML) : les panneaux et leurs réglages sont ceux du formulaire. Sur PC il s'ouvre au pointeur ; au
     téléphone, en feuille du bas. Pendant la modification sur place, le bouton ⋯ l'ouvre aussi.
   - Créer une note (bouton +) passe toujours par le formulaire. */
/* global db, state, form, view, app, sheet, scrim, esc, $, $$, toast, touch, persist:writable, render, findNote, typeById,
   fmtValue, refTitle, noteHTML, layoutMosaic, ro, rerenderKeepScroll, isPhone, ICON, destLabel, popHTML, closePanel,
   openForm:writable, formHTML:writable, refreshForm:writable, closeSheet:writable, openSheet:writable,
   startInline:writable, reInline:writable, endInline:writable, INL, FLIP, swapFace, ensureRecto, DRAG, ARC, closeArc,
   nbPop, nbPopOpen, nbPopClose, nbTagEditHTML, nbAussiHTML, nbLocalSet, nbISO, nbTabs, nbNoSearchHTML, nbNoPropsHTML, nbNoFondContourHTML */

/* ============ les étiquettes d'une note, dans son dessin ============ */
const NB_TAG_ITEM = '.tgl > span, .tg-epingle .txt > div, .tg-dessous .tags > span, .tg-bagage, .tg-tampon';
/* l'étiquette (son rang dans note.tagv) que montre un élément du dessin : par son nom, ou, pour un tampon rond (un emoji
   seul, sans nom), par sa valeur */
function nbTagIndex(n, el) {
  const k = el.querySelector('.tgk'), tv = n.tagv || [];
  if (k) { const name = k.textContent.trim(); return tv.findIndex(tg => { const t = tg.t && typeById(tg.t); return (t ? t.name : tg.label) === name; }); }
  const v = el.querySelector('.v'); if (!v) return -1;
  const val = v.textContent.trim();
  return tv.findIndex(tg => { const t = tg.t && typeById(tg.t); return t && String(fmtValue(t, tg.v, n) || '').trim() === val; });
}
/* l'élément du dessin d'une étiquette (pour y poser le pop-up après un redessin) */
function nbTagElOf(art, n, i) { return $$(NB_TAG_ITEM, art).find(el => nbTagIndex(n, el) === i) || null; }
function nbTagItemAt(target, art) { const it = target.closest(NB_TAG_ITEM); return it && art.contains(it) && nbTagIndex(findNote(art.dataset.id) || {}, it) >= 0 ? it : null; }
function nbTagKind(n, i) { const tg = n.tagv[i], t = tg && tg.t && typeById(tg.t); return t ? t.kind : 'libre'; }
/* un Nombre dessiné (Icônes, Crans, Curseur, Barre…) se règle au toucher, dans le petit pop-up (P-G12) ; un Chiffre s'écrit */
function nbTagDrawn(n, i) {
  const tg = n.tagv[i], t = tg && tg.t && typeById(tg.t), o = (t && t.opts) || {};
  return !!t && t.kind === 'nombre' && (o.forme || 'chiffre') !== 'chiffre' && o.max != null && o.max !== '';
}
/* s'écrit directement à sa place : un texte, un nombre en chiffres, une étiquette libre */
const nbTagTyped = (n, i, item) => ['texte', 'nombre', 'libre'].includes(nbTagKind(n, i)) && !nbTagDrawn(n, i) && !item.matches('.tg-tampon, .tg-bagage');

/* un texte ou un nombre : la valeur devient un petit champ, à sa place */
function nbTagInPlace(el, n, i) {
  const old = el.querySelector('.nbtv'); if (old) return old;
  const tg = n.tagv[i], t = tg.t && typeById(tg.t), kind = nbTagKind(n, i);
  const raw = kind === 'texte' ? ((tg.v || [])[0] || '') : kind === 'nombre' ? (tg.v == null ? '' : String(tg.v).replace('.', ',')) : (tg.text || '');
  const k = el.querySelector('.tgk'); if (!k) return null;
  while (k.nextSibling) k.nextSibling.remove();
  const sp = document.createElement('span');
  sp.className = 'nbtv'; sp.setAttribute('contenteditable', 'plaintext-only'); sp.spellcheck = kind !== 'nombre';
  if (kind === 'nombre') sp.inputMode = 'decimal';
  sp.dataset.nbtagv = i; sp.textContent = raw; sp._orig = raw;
  k.after(sp);
  if (kind === 'nombre' && t && t.opts && t.opts.unit) sp.insertAdjacentHTML('afterend', `<span class="nbtunit"> ${esc(t.opts.unit)}</span>`);
  return sp;
}
/* enregistre la valeur écrite (sans redessiner : on peut être en train de passer à un autre champ) */
function nbTagWrite(sp, cancel) {
  const art = sp.closest('article.note'), n = art && findNote(art.dataset.id); if (!n) return null;
  const i = +sp.dataset.nbtagv, tg = n.tagv[i]; if (!tg) return null;
  const kind = nbTagKind(n, i), txt = cancel ? sp._orig : sp.textContent.replace(/\s+/g, ' ').trim();
  if (kind === 'texte') tg.v = txt ? [txt] : [];
  else if (kind === 'nombre') { const x = parseFloat(txt.replace(/\s/g, '').replace(',', '.')); tg.v = txt === '' || isNaN(x) ? null : x; }
  else tg.text = txt;
  touch(n); persist();
  return n;
}
document.addEventListener('input', e => {
  const sp = e.target.closest && e.target.closest('.nbtv'); if (!sp) return;
  clearTimeout(sp._t); sp._t = setTimeout(() => nbTagWrite(sp), 400);
  const box = sp.closest('.mosaic'); if (box) layoutMosaic(box);
});
document.addEventListener('focusout', e => {
  const sp = e.target.closest && e.target.closest('.nbtv'); if (!sp || sp._done) return;
  clearTimeout(sp._t);
  const n = nbTagWrite(sp, sp._cancel);
  /* hors modification sur place, la note retrouve son dessin (unité, tampons…) */
  if (n && INL.id !== n.id) setTimeout(rerenderKeepScroll, 0);
});
window.addEventListener('keydown', e => {
  const sp = e.target.closest && e.target.closest('.nbtv'); if (!sp) return;
  if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); sp.blur(); }
  else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); sp._cancel = true; sp.textContent = sp._orig; sp.blur(); }
}, true);

/* modifier une étiquette, là où elle est (nbTagChamp : le champ où l'on écrit, pour lui rendre la main) */
let nbTagChamp = null;
function nbTagEdit(n, art, item, x, y) {
  nbTagChamp = null;
  const i = nbTagIndex(n, item); if (i < 0) return;
  const kind = nbTagKind(n, i);
  if (kind === 'auto') { toast('Cette étiquette se remplit toute seule.'); return; }
  if (kind === 'lien') { nbCtxOpen(n.id, x, y, { panel: 'tags', tagUI: { mode: 'edit', idx: i } }); return; }
  if (nbTagTyped(n, i, item)) {
    const sp = nbTagInPlace(item, n, i); if (!sp) return;
    nbTagChamp = sp;
    sp.focus({ preventScroll: true });
    const r = document.createRange(); r.selectNodeContents(sp); r.collapse(false);
    const s = getSelection(); s.removeAllRanges(); s.addRange(r);
    return;
  }
  nbPopOpen(item, nbTagEditHTML(n, i));
  nbPop.note = n; nbPop.only = i;
  /* un texte ou un nombre dans un tampon : on écrit tout de suite */
  const inp = nbPop.el.querySelector('input[data-nbtin], input[data-nbtnum]');
  if (inp) { nbTagChamp = inp; inp.focus({ preventScroll: true }); inp.select(); }
}

/* ============ le double-clic, et le double toucher du téléphone ============ */
let nbDblAt = 0, nbTap = null, nbTouchAt = 0;
/* le curseur là où l'on a double-cliqué (si c'est dans un texte de la note) */
function nbCaretAt(id, x, y) {
  const art = document.querySelector(`#view .note.inl[data-id="${id}"]`), r = document.caretRangeFromPoint && document.caretRangeFromPoint(x, y);
  if (!art || !r) return;
  const el = r.startContainer.nodeType === 1 ? r.startContainer : r.startContainer.parentElement;
  const ed = el && el.closest('[contenteditable="true"], [contenteditable="plaintext-only"]');
  if (!ed || !art.contains(ed)) return;
  ed.focus({ preventScroll: true }); const s = getSelection(); s.removeAllRanges(); s.addRange(r);
}
function nbDouble(target, x, y) {
  const art = target.closest && target.closest('#view article.note[data-id]'); if (!art) return false;
  if (state.view === 'trash' || state.view === 'tri') return false;
  const n = db.notes.find(z => z.id === art.dataset.id); if (!n) return false;
  const item = nbTagItemAt(target, art);
  if (item) { getSelection().empty(); nbTagEdit(n, art, item, x, y); return true; }
  if (art.classList.contains('inl') || !art.closest('.mosaic')) return false;   /* déjà en modification : le double-clic choisit un mot */
  getSelection().empty(); startInline(n.id); nbCaretAt(n.id, x, y);
  return true;
}
document.addEventListener('dblclick', e => {
  if (performance.now() - nbDblAt < 600) { e.stopPropagation(); e.preventDefault(); return; }   /* déjà fait au double toucher */
  if (e.target.closest('button, a, input, .lnk, .tref, .nbtv')) return;
  if (nbDouble(e.target, e.clientX, e.clientY)) { e.stopPropagation(); e.preventDefault(); }
}, true);
document.addEventListener('pointerdown', e => { if (e.pointerType === 'touch') nbTouchAt = performance.now(); }, true);
document.addEventListener('pointerup', e => {
  if (e.pointerType !== 'touch') return;
  if (DRAG.lifted || DRAG.on) { nbTap = null; return; }   /* un appui long (le menu) ou une note qu'on déplace */
  const art = e.target.closest('#view article.note[data-id]');
  if (!art || e.target.closest('button, a, input, select, textarea, .tref, .lnk, .nbtv') || (art.classList.contains('inl') && e.target.closest('[contenteditable="true"], [contenteditable="plaintext-only"]'))) { nbTap = null; return; }
  const now = performance.now();
  if (nbTap && nbTap.id === art.dataset.id && now - nbTap.t < 380 && Math.hypot(e.clientX - nbTap.x, e.clientY - nbTap.y) < 32) {
    nbTap = null; nbDblAt = now; nbTagChamp = null;
    const t = e.target, x = e.clientX, y = e.clientY, id = art.dataset.id;
    setTimeout(() => nbDouble(t, x, y), 0);
    /* le double toucher choisit aussi le mot touché : on remet un simple curseur à sa place, sinon le premier mot tapé
       le remplacerait */
    /* et le téléphone redonne la main à ce qu'on a touché : on la rend au champ de l'étiquette */
    const curseur = () => {
      const s = getSelection();
      if (nbTagChamp && nbTagChamp.isConnected && document.activeElement !== nbTagChamp) { nbTagChamp.focus({ preventScroll: true }); if (nbTagChamp.select) nbTagChamp.select(); }
      else if (!nbTagChamp && INL.id === id && s.rangeCount && !s.isCollapsed) nbCaretAt(id, x, y);
    };
    setTimeout(curseur, 120); setTimeout(curseur, 350);
    return;
  }
  nbTap = { id: art.dataset.id, t: now, x: e.clientX, y: e.clientY };
}, true);

/* ============ la modification sur place : étiquettes, verso, bouton ⋯ ============ */
/* en modification, les étiquettes se modifient comme le reste : texte et nombre directement, les autres au toucher */
function nbAfterInline(id) {
  const art = document.querySelector(`#view .note.inl[data-id="${id}"]`), n = findNote(id); if (!art || !n) return;
  $$(NB_TAG_ITEM, art).forEach(item => {
    const i = nbTagIndex(n, item); if (i < 0) return;
    const kind = nbTagKind(n, i);
    if (nbTagTyped(n, i, item)) nbTagInPlace(item, n, i);
    else if (kind !== 'auto') item.classList.add('nbtagpick');
  });
  if (!art.querySelector(':scope > .nbctxbtn')) art.insertAdjacentHTML('beforeend', `<button class="nbctxbtn" data-nbctxopen="${id}" aria-label="Style, étiquettes, paramètres" title="Style, étiquettes, paramètres">⋯</button>`);
}
/* le verso d'une note retournée se modifie sur place : on échange les faces le temps de la modification (comme le
   formulaire), l'enregistrement remet toujours le recto à sa place */
const nbStartInline0 = startInline;
startInline = function (id) {
  const n = db.notes.find(x => x.id === id);
  /* modifier une note, c'est la rouvrir (regard « pas rouverte depuis », note revenue de « Pas avant le » : regard.js) */
  if (n && typeof nbLocalSet === 'function') {
    nbLocalSet('nb-ouvertes', id);
    if (n.until && !n.nbBack && n.until <= nbISO(new Date())) n.nbBack = true;
  }
  const verso = !!(n && n.verso && FLIP.has(id) && n._face !== 'verso');
  if (verso) swapFace(n);
  const r = nbStartInline0.apply(this, arguments);
  if (verso) { if (INL.id === id) INL.verso = true; else swapFace(n); }
  nbAfterInline(id);
  return r;
};
const nbReInline0 = reInline;
reInline = function (id) { const r = nbReInline0.apply(this, arguments); nbAfterInline(id); return r; };
const nbEndInline0 = endInline;
endInline = function () {
  const id = INL.id, n = id && db.notes.find(x => x.id === id);
  if (n && INL.verso) { INL.verso = false; ensureRecto(n); FLIP.add(id); }
  return nbEndInline0.apply(this, arguments);
};
const nbPersist0 = persist;
persist = function () {
  const n = INL.verso && INL.id && db.notes.find(x => x.id === INL.id);
  if (n && n._face === 'verso') { swapFace(n); try { return nbPersist0.apply(this, arguments); } finally { swapFace(n); } }
  return nbPersist0.apply(this, arguments);
};
/* pendant la modification sur place (le double-clic), les autocollants se glissent où l'on veut sur la note (P-G10b) ;
   tiré hors de la note, un autocollant se décolle (comme dans la note ouverte en grand) */
let nbStkDrag = null;
document.addEventListener('pointerdown', e => {
  const el = INL.id && e.target.closest && e.target.closest('#view .note.inl .stk'); if (!el || e.button > 0) return;
  const art = el.closest('article.note'), n = findNote(art.dataset.id), st = n && (n.stickers || [])[+el.dataset.si]; if (!st) return;
  e.preventDefault(); e.stopPropagation();
  nbStkDrag = { n, st, el, art, pid: e.pointerId, x0: e.clientX, y0: e.clientY, moved: false };
  try { el.setPointerCapture(e.pointerId); } catch (er) { /* rien */ }
  el.classList.add('nbstkon');
}, true);
document.addEventListener('pointermove', e => {
  const d = nbStkDrag; if (!d || e.pointerId !== d.pid) return;
  if (!d.moved && Math.hypot(e.clientX - d.x0, e.clientY - d.y0) < 3) return;
  d.moved = true;
  const r = d.art.getBoundingClientRect();
  d.st.x = (e.clientX - r.left) / r.width * 100; d.st.y = (e.clientY - r.top) / r.height * 100;
  d.el.style.left = d.st.x + '%'; d.el.style.top = d.st.y + '%';
  d.el.style.opacity = d.st.x < -8 || d.st.x > 108 || d.st.y < -8 || d.st.y > 108 ? .35 : '';
});
function nbStkEnd(e) {
  const d = nbStkDrag; if (!d || e.pointerId !== d.pid) return;
  nbStkDrag = null; d.el.classList.remove('nbstkon');
  if (!d.moved) return;
  const st = d.st;
  if (st.x < -8 || st.x > 108 || st.y < -8 || st.y > 108) {
    d.n.stickers.splice(d.n.stickers.indexOf(st), 1); touch(d.n); persist(); reInline(d.n.id); toast('Autocollant décollé.'); return;
  }
  st.x = Math.round(st.x * 10) / 10; st.y = Math.round(st.y * 10) / 10;
  touch(d.n); persist();
}
document.addEventListener('pointerup', nbStkEnd);
document.addEventListener('pointercancel', nbStkEnd);

/* toucher une étiquette pendant la modification : son petit pop-up ; toucher dans ce pop-up ne termine pas la modification */
document.addEventListener('click', e => {
  const it = INL.id && e.target.closest('.note.inl .nbtagpick'); if (!it) return;
  const art = it.closest('article.note'), n = findNote(art.dataset.id); if (!n) return;
  e.stopPropagation(); e.preventDefault(); nbTagEdit(n, art, it, e.clientX, e.clientY);
}, true);
window.addEventListener('pointerdown', e => { if (INL.id && e.target.closest && e.target.closest('.nbpop')) e.stopPropagation(); }, true);

/* ============ le menu de la note ============ */
/* Style : trois onglets (0.7.0) — Fond et Contour sur le même onglet (Fond en haut, Contour dessous) */
const NB_CTX_STYLE = [['presets', 'Presets'], ['fondcontour', 'Fond et contour'], ['stickers', 'Autocollants']];
const NB_CTX_PARAM = [['reglages', 'Réglages'], ['range', 'Rangement']];
/* au lever du doigt après l'appui long, le téléphone envoie un « clic » : il tomberait sur le voile du menu, qui vient
   d'apparaître, et le refermerait. Les clics hors du menu sont ignorés un court instant après son ouverture. */
let nbCtxAt = 0;
window.addEventListener('click', e => { if (performance.now() - nbCtxAt < 450 && !(e.target.closest && e.target.closest('#sheet'))) { e.stopPropagation(); e.preventDefault(); } }, true);
function nbCtxOpen(id, x, y, o = {}) {
  const n = db.notes.find(z => z.id === id); if (!n || n.deleted || state.view === 'trash' || state.view === 'tri') return;
  nbCtxAt = performance.now();
  if (nbPop) nbPopClose();
  if (ARC.open) closeArc();
  if (INL.id) endInline();
  openForm(id, undefined, { x: x || 0, y: y || 0 });
  if (o.panel) { form.panel = o.panel; if (o.tagUI) form.tagUI = { q: '', scope: null, ...o.tagUI }; refreshForm(); }
}
window.nbCtxOpen = nbCtxOpen;
function nbCtxHTML() {
  const n = form.note, P = form.panel;
  const close = `<button class="x" data-close aria-label="Fermer" title="Fermer">${ICON.close(13)}</button>`;
  /* le petit menu (0.7.0, P-G1) : la recherche d'étiquettes (et le ✕ au bout de sa ligne), les étiquettes proposées, un
     trait, Étiquettes ›, Style ›, Paramètres ›, puis Ouvrir en grand, Mettre à la corbeille ; toutes les lignes au même
     style. La recherche : note.js (nbNoSearchHTML, nbNoPropsHTML). */
  if (!P) {
    const row = (attr, mot, sub) => `<button class="nbctxrow" ${attr}><span>${mot}</span>${sub ? '<i aria-hidden="true">›</i>' : ''}</button>`;
    return `<div class="pop nbctxin nbctxmenu"><div class="nbctxq">${nbNoSearchHTML('ctx')}${close}</div>
      <div class="nbnoprops" data-nbnoprops="ctx">${nbNoPropsHTML('ctx')}</div><div class="nbctxsep"></div>
      ${row('data-nbctxp="tags"', 'Étiquettes', true)}${row('data-nbctxp="presets"', 'Style', true)}${row('data-nbctxp="reglages"', 'Paramètres', true)}
      <div class="nbctxgap"></div>${row('data-nbctxbig', 'Ouvrir en grand')}${row('data-del', 'Mettre à la corbeille')}</div>`;
  }
  const cat = NB_CTX_STYLE.some(t => t[0] === P) || P === 'fond' || P === 'contour' ? 'Style' : P === 'tags' ? 'Étiquettes' : 'Paramètres';
  const tabs = cat === 'Style' ? NB_CTX_STYLE : cat === 'Paramètres' ? NB_CTX_PARAM : [];
  const cur = P === 'move' ? 'range' : P === 'fond' || P === 'contour' ? 'fondcontour' : P;
  /* le panneau du formulaire, sans son cadre de pop-up (le menu a déjà le sien) */
  let body = cur === 'fondcontour' ? nbNoFondContourHTML(n) : popHTML().replace(' data-ink="pop"', '').replace('class="ink pop"', 'class="pop"');
  if (P === 'reglages') body = `<div class="rgsec nbctxspan"><span class="k2">Largeur dans la grille</span><div class="famrow">${[1, 2, 3].map(k => `<button class="famb" data-setspan="${k}" aria-current="${(n.span || 1) === k}">${k} colonne${k > 1 ? 's' : ''}</button>`).join('')}</div></div>` + body;
  if (P === 'range') { const d = destLabel(form.dest); body = `<div class="nbctxici"><span class="k2">Rangée</span> ${d.small ? `<small>${esc(d.small)}</small> ` : ''}<span>${esc(d.text)}</span>${typeof nbAussiHTML === 'function' ? nbAussiHTML(n) : ''}</div>` + body; }
  return `<div class="pop nbctxin"><div class="nbctxh"><button class="nbctxback" data-nbctxback aria-label="Revenir au menu">‹ ${cat}</button>${close}</div>
    ${tabs.length ? `<div class="nbctxtabs">${nbTabs('data-nbctxp', tabs, cur)}</div>` : ''}
    <div class="nbctxbody">${body}</div></div>`;
}
/* sur PC, le menu se pose au pointeur, sans sortir de l'écran ; au téléphone, c'est une feuille du bas */
function nbCtxPlace() {
  sheet.classList.toggle('nbctxroot', !!form.ctx && !form.panel);
  if (!form.ctx || isPhone()) { sheet.style.left = sheet.style.top = ''; return; }
  const r = app.getBoundingClientRect(), w = sheet.offsetWidth, h = sheet.offsetHeight;
  const x = Math.max(12, Math.min(form.ctx.x - r.left, r.width - w - 12)), y = Math.max(12, Math.min(form.ctx.y - r.top, r.height - h - 12));
  sheet.style.left = x + 'px'; sheet.style.top = y + 'px';
}
function nbCtxOff() { sheet.classList.remove('nbctx', 'nbctxroot'); app.classList.remove('nbctxon'); sheet.style.left = sheet.style.top = ''; }
/* la note sur la page suit tout de suite ce qu'on règle dans le menu */
function nbNoteRefresh(n) {
  const els = $$(`#view article.note[data-id="${n.id}"]`); if (!els.length) return;
  if (els.some(el => !el.closest('.mosaic') || el.classList.contains('inl'))) { rerenderKeepScroll(); return; }
  els.forEach(el => {
    const box = el.closest('.mosaic'); el.outerHTML = noteHTML(n);
    const ne = box.querySelector(`.note[data-id="${n.id}"]`); if (ne) { ne.classList.remove('reveal'); ro.observe(ne); }
    layoutMosaic(box);
  });
}

const nbFormHTML0 = formHTML;
formHTML = function () { return form.ctx && form.note ? nbCtxHTML() : nbFormHTML0.apply(this, arguments); };
const nbOpenFormG = openForm;
openForm = function (noteId, type, ctx) {
  form.ctx = ctx && noteId ? { ...ctx } : null;
  sheet.classList.toggle('nbctx', !!form.ctx); app.classList.toggle('nbctxon', !!form.ctx);
  const r = nbOpenFormG.call(this, noteId, type);
  if (form.ctx) nbCtxPlace();
  return r;
};
const nbRefreshForm1 = refreshForm;
refreshForm = function () {
  const r = nbRefreshForm1.apply(this, arguments);
  if (form.ctx && form.note) { nbCtxPlace(); if (!form.isNew) nbNoteRefresh(form.note); }
  return r;
};
const nbOpenSheet0 = openSheet;
openSheet = function (kind) { if (kind !== 'form' || !form.ctx) nbCtxOff(); return nbOpenSheet0.apply(this, arguments); };
const nbCloseSheet0 = closeSheet;
closeSheet = function () { const r = nbCloseSheet0.apply(this, arguments); form.ctx = null; nbCtxOff(); return r; };

document.addEventListener('click', e => {
  let b;
  if ((b = e.target.closest('[data-nbctxopen]'))) {   /* le bouton ⋯ de la modification sur place */
    e.stopPropagation(); e.preventDefault(); const r = b.getBoundingClientRect(); nbCtxOpen(b.dataset.nbctxopen, r.right, r.bottom); return;
  }
  if (!form.ctx || !e.target.closest('#sheet')) return;
  if ((b = e.target.closest('[data-nbctxp]'))) {
    e.stopPropagation(); form.moveAsk = null; form.panel = b.dataset.nbctxp;
    if (form.panel === 'tags') form.tagUI = { mode: 'list', q: '', scope: null };
    refreshForm(); $('.sin', sheet).scrollTop = 0; return;
  }
  if (e.target.closest('[data-nbctxback]')) { e.stopPropagation(); closePanel(); refreshForm(); return; }
  if (e.target.closest('[data-nbctxbig]')) {   /* Ouvrir en grand : le formulaire, comme avant */
    e.stopPropagation(); form.ctx = null; nbCtxOff(); closePanel(); refreshForm(); return;
  }
}, true);

/* le clic droit (PC) ; au téléphone, l'appui long passe par le déplacement des notes (retouche du port) */
document.addEventListener('contextmenu', e => {
  const art = e.target.closest && e.target.closest('#view article.note[data-id]'); if (!art) return;
  if (state.view === 'trash' || state.view === 'tri') return;
  if (e.pointerType === 'touch' || performance.now() - nbTouchAt < 1500) return;
  /* pendant la modification, le clic droit dans un texte garde le menu habituel (orthographe, copier, coller) */
  if (art.classList.contains('inl') && e.target.closest('[contenteditable="true"], [contenteditable="plaintext-only"], input')) return;
  e.preventDefault(); nbCtxOpen(art.dataset.id, e.clientX, e.clientY);
}, true);

document.head.insertAdjacentHTML('beforeend', `<style id="nb-gestes">
/* le menu de la note */
#app:not(.phone) #sheet.nbctx { width: 340px; max-height: calc(100% - 24px); transform: none !important; transition: opacity .15s; }
#app.phone #sheet.nbctx { max-height: 82%; }
#app.nbctxon:not(.phone) #scrim { background: transparent; }
#app #sheet.nbctx > .sin { padding: 14px 18px 18px; }
.nbctxin.pop { position: static; width: auto; max-width: none; max-height: none; padding: 0; display: block; overflow: visible; }
.nbctxin .pop { position: static; width: auto; max-width: none; max-height: none; padding: 2px 0 0; overflow: visible; }
.nbctxin .pop > .k:first-child, .nbctxin .popok { display: none; }
.nbctxh { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 6px; min-height: 36px; }
.nbctxback { font-family: var(--f-title); font-size: 21px; padding: 4px 8px 4px 0; min-height: 40px; }
/* le petit menu : étroit, de la même largeur au PC et au téléphone (en bas de l'écran) ; toutes les lignes au même style */
#app #sheet.nbctx.nbctxroot { width: 240px; }
#app #sheet.nbctx.nbctxroot > .sin { padding: 14px 18px 16px; }
#app.phone #sheet.nbctx.nbctxroot { left: calc(50% - 120px); right: auto; bottom: 12px; }
.nbctxq { display: flex; align-items: center; gap: 6px; }
.nbctxq > .x { width: 22px; height: 22px; opacity: .6; padding: 0; display: grid; place-items: center; flex: none; }
.nbctxq > .x svg { width: 12px; height: 12px; }
.nbctxsep { height: 1px; background: color-mix(in srgb, currentColor 12%, transparent); margin: 10px 0 6px; }
.nbctxgap { height: 6px; }
.nbctxrow { display: flex; align-items: center; justify-content: space-between; width: 100%; padding: 5px 2px; font-size: 14.5px; opacity: .85; text-align: left; }
.nbctxrow i { font-style: normal; opacity: .5; }
.nbctxrow:hover { opacity: 1; }
#app.phone .nbctxrow { padding: 7px 2px; }
.nbctxtabs { margin: 0 0 14px; }
.nbctxtabs .nbtab { font-size: 15.5px; }
.nbctxspan { margin-bottom: 8px; }
.nbctxici { margin-bottom: 10px; font-size: 15px; }
.nbctxici small { font-family: var(--f-mono); font-size: 9px; letter-spacing: .1em; text-transform: uppercase; opacity: .55; }
/* une étiquette qu'on modifie à sa place */
.nbtv { outline: none; border-bottom: 1px dashed currentColor; min-width: 2ch; display: inline-block; white-space: pre-wrap; cursor: text; }
.nbtv:empty::before { content: '…'; opacity: .4; }
.note.inl > .stks { z-index: 6; }
.note.inl .stk { pointer-events: auto; outline: 1px dashed color-mix(in srgb, currentColor 55%, transparent); outline-offset: 3px; border-radius: 4px; cursor: grab; touch-action: none; }
.note.inl .stk.nbstkon { cursor: grabbing; }
.note.inl .nbtagpick { cursor: pointer; text-decoration: underline dotted; text-underline-offset: 3px; }
/* le bouton ⋯ de la modification sur place, à côté de « Ouvrir en grand » */
.note .nbctxbtn { position: absolute; right: 0; top: -30px; z-index: 4; font-size: 18px; line-height: 1; padding: 2px 8px 6px; min-width: 38px; min-height: 28px; background: var(--paper); color: var(--ink); }
.note.inl .inlopen { right: 46px; }
</style>`);
