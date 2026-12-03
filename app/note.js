/* Grimoire Ink Notebook — la note : menu, double-clic, en grand (0.7.0, cahier G ; chargé après tableau.js, avant autres.js).
   - La recherche des étiquettes : tout en haut du petit menu de la note (clic droit, appui long : nbCtxHTML, gestes.js) et sur la
     ligne du titre « Étiquettes » de la note ouverte en grand. Sans rien taper : les plus posées ici, avec leur valeur, en ligne ;
     en tapant : les propositions (sortes.js : nbTagSearch) — en colonne dans le menu, à la place des plus utilisées dans la note en
     grand. Toucher une proposition pose l'étiquette ; une étiquette sans valeur ouvre ses valeurs. « Rien trouvé » :
     « + Créer l'étiquette « … » » la crée tout de suite (un Choix, posé sur la note) et ouvre ses réglages, enregistrés au fur et à mesure.
   - Style › Fond et contour (un seul onglet) ; Fond et Contour en vignettes, dans le menu et dans les panneaux de la note en grand ;
     la famille des autocollants en menu déroulant.
   - Réglages de la note : ☐ repliable ☐ favorite ☐ recto / verso sur une ligne ; la phrase de « Pas avant le » dans un ⓘ.
   - Un Choix ouvert depuis Étiquettes › : ses valeurs en colonne, l'actuelle marquée d'un point, « Une valeur, puis Entrée ».
   - La note en grand : les Nombres dessinés (étoiles…) dans la liste des étiquettes ; au téléphone, les icônes (Presets, Contour,
     Fond, Autocollants, Réglages) passent en ligne sous la note, qui prend toute la largeur.
   (Le double-clic — Nombre dessiné au toucher, autocollants qu'on glisse — est dans gestes.js.) */
/* global db, form, sheet, app, esc, $, $$, toast, persist, touch, isPhone, typeById, fmtValue, backlinks, noteWhere, kindOf, glyph,
   GNAME, ENTEST, ICON, KINDS, ENC_M, lookN, okSVG, trashSVG, refreshForm, touchF, persist, syncType, defaultOpts, emptyValue,
   typeEditorHTML, typeSettingsHTML, typeListHTML, popHTML:writable, formHTML:writable, reglagesHTML:writable, tagsPopHTML:writable,
   tagEditHTML:writable, placePop:writable, openForm:writable, nbCtxPlace, nbTagTop, nbTagSearch, nbTagApply, nbTagCreate,
   nbPropsHTML, NB_PROPS, nbIsChoix, nbChoixEditHTML, nbNombreHTML, nbThumbs, nbSel, nbChk, nbI, nbLoupeSVG, norm */

/* ============ la recherche des étiquettes (menu : 'ctx', note en grand : 'big') ============ */
const nbNoQ = w => ((form.nbNoQ = form.nbNoQ || { ctx: '', big: '' })[w] || '');
function nbNoSearchHTML(w) {
  return `<label class="nbnoq"><span class="nbnoloupe">${nbLoupeSVG()}</span><input type="search" data-nbnoq="${w}" value="${esc(nbNoQ(w))}" placeholder="chercher…" autocomplete="off" spellcheck="false" enterkeyhint="done" aria-label="Chercher une étiquette"></label>`;
}
/* sans rien taper : les plus posées ici (3) ; en tapant : les propositions (dans le menu, une par ligne) */
function nbNoPropsHTML(w) {
  const n = form.note; if (!n) return '';
  const q = nbNoQ(w), props = q.trim() ? nbTagSearch(n, q, w === 'ctx' ? 8 : 10) : nbTagTop(n, 3);
  return nbPropsHTML('nbno' + w, props, q, { row: true });
}
function nbNoPropsFill(w) {
  const box = $(`[data-nbnoprops="${w}"]`, sheet); if (!box) return;
  box.innerHTML = nbNoPropsHTML(w);
  box.classList.toggle('nbnocol', w === 'ctx' && !!nbNoQ(w).trim());
  if (w === 'ctx' && typeof nbCtxPlace === 'function') nbCtxPlace();
}
function nbNoFocus(w) {
  if (isPhone()) return;
  setTimeout(() => { const i = $(`[data-nbnoq="${w}"]`, sheet); if (i) { i.focus({ preventScroll: true }); const k = i.value.length; i.setSelectionRange(k, k); } }, 30);
}
/* toucher une proposition : l'étiquette est posée avec cette valeur ; sans valeur, ses valeurs s'ouvrent (comme Étiquettes ›) */
function nbNoApply(w, pr) {
  const n = form.note; if (!n || !pr) return;
  const ok = nbTagApply(n, pr);
  touchF(); form.nbNoQ[w] = '';
  if (!ok) {
    form.panel = 'tags'; form.tagUI = { mode: 'edit', idx: n.tagv.findIndex(x => x.t === pr.t.id), q: '', scope: null };
    refreshForm(); return;
  }
  refreshForm(); nbNoFocus(w);
}
/* « + Créer l'étiquette « … » » : un Choix, tout de suite, posé sur la note ; ses réglages s'ouvrent à la place */
function nbNoCreate(w) {
  const n = form.note, q = nbNoQ(w).trim(); if (!n || !q) return;
  const t = nbTagCreate(n, q);
  if (!t) { toast('Range d’abord cette note dans un livre.'); return; }
  touchF(); persist(); form.nbNoQ[w] = '';
  form.panel = 'tags'; form.tagUI = { mode: 'nbset', id: t.id, q: '', scope: null };
  refreshForm();
}
document.addEventListener('input', e => {
  const el = e.target; if (!el.dataset || !el.dataset.nbnoq || !form.note) return;
  e.stopPropagation();
  nbNoQ(el.dataset.nbnoq); form.nbNoQ[el.dataset.nbnoq] = el.value;
  nbNoPropsFill(el.dataset.nbnoq);
}, true);
document.addEventListener('keydown', e => {
  const el = e.target; if (!el.dataset || !el.dataset.nbnoq) return;
  if (e.key === 'Enter') {
    e.preventDefault(); e.stopPropagation();
    const first = $(`[data-nbnoprops="${el.dataset.nbnoq}"] [data-nbprop], [data-nbnoprops="${el.dataset.nbnoq}"] [data-nbpropnew]`, sheet);
    if (first && el.value.trim()) first.click();
  } else if (e.key === 'Escape' && el.value) { e.preventDefault(); e.stopPropagation(); el.value = ''; form.nbNoQ[el.dataset.nbnoq] = ''; nbNoPropsFill(el.dataset.nbnoq); }
}, true);
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-nbprop^="nbno"], [data-nbpropnew^="nbno"]'); if (!b || !form.note) return;
  e.stopPropagation(); e.preventDefault();
  if (b.dataset.nbpropnew) { nbNoCreate(b.dataset.nbpropnew.slice(4)); return; }
  const [key, i] = b.dataset.nbprop.split(':');
  nbNoApply(key.slice(4), (NB_PROPS[key] || [])[+i]);
}, true);
/* à l'ouverture (menu ou note en grand) : la recherche est vide ; au PC, le menu la donne tout de suite au clavier */
const nbNoOpenForm0 = openForm;
openForm = function (id, type, ctx) {
  form.nbNoQ = { ctx: '', big: '' };
  const r = nbNoOpenForm0.apply(this, arguments);
  if (form.ctx && form.note) nbNoFocus('ctx');
  return r;
};

/* ============ une étiquette qu'on vient de créer : ses réglages, enregistrés au fur et à mesure ============ */
function nbNoSetHTML(t) {
  const kinds = Object.entries(KINDS).filter(([k]) => k !== 'multi');
  return `<span class="k">Nouvelle étiquette</span>
    <label class="field ink" data-ink="line"><input data-nbnoname="${t.id}" value="${esc(t.name)}" placeholder="Nom" autocomplete="off" aria-label="Nom de l’étiquette"></label>
    <div class="famrow nbnokinds">${kinds.map(([k, l]) => `<button class="famb" data-nbnokind="${k}" aria-current="${t.kind === k || (k === 'choix' && t.kind === 'multi')}">${esc(l)}</button>`).join('')}</div>
    ${typeEditorHTML(t.id)}
    <div class="popacts"><button class="popback" data-tagback>← étiquettes</button><span class="popright"><button class="popok" data-panel-ok aria-label="Valider" title="Valider">${okSVG()}</button></span></div>`;
}
const nbNoTagsPop0 = tagsPopHTML;
tagsPopHTML = function () {
  const ui = form.tagUI || {};
  if (ui.mode === 'nbset') { const t = typeById(ui.id); if (t && !t.deleted) return nbNoSetHTML(t); form.tagUI = { mode: 'list', q: '' }; }
  return nbNoTagsPop0.apply(this, arguments);
};
let nbNoNameT = 0;
document.addEventListener('input', e => {
  const el = e.target; if (!el.dataset || !el.dataset.nbnoname) return;
  const t = typeById(el.dataset.nbnoname), v = el.value.trim(); if (!t || !v) return;
  t.name = v; t.updatedAt = new Date().toISOString(); syncType(t);
  clearTimeout(nbNoNameT); nbNoNameT = setTimeout(() => { persist(); }, 400);
}, true);
document.addEventListener('focusout', e => {
  const el = e.target; if (!el.dataset || !el.dataset.nbnoname) return;
  persist(); if (form.note && !form.ctx) setTimeout(() => { if (form.note && !document.activeElement.closest('#sheet .pop')) refreshForm(); }, 0);
}, true);
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-nbnokind]'); if (!b || !form.note) return;
  e.stopPropagation(); e.preventDefault();
  const ui = form.tagUI || {}, t = typeById(ui.id), k = b.dataset.nbnokind; if (!t) return;
  if (t.kind === k || (k === 'choix' && t.kind === 'multi')) return;
  t.kind = k; t.opts = defaultOpts(k); if (!nbIsChoix(t)) t.values = [];
  t.updatedAt = new Date().toISOString(); syncType(t);
  db.notes.forEach(n => (n.tagv || []).forEach(tg => { if (tg.t === t.id) { tg.v = emptyValue(t); delete tg.p; } }));
  touchF(); persist(); refreshForm();
}, true);

/* ============ Fond et contour : des vignettes, sans les mots ============ */
function nbNoFondContourHTML(n) {
  const lk = lookN(n);
  return `<div class="nbnofc"><span class="k2">Fond</span>${nbThumbs('data-setfond', 'fond', lk.fond)}<span class="k2">Contour</span>${nbThumbs('data-setcontour', 'contour', lk.contour)}</div>`;
}
const nbNoFamHTML = () => nbSel('data-stkfam', [['frequents', 'Les plus utilisés'], ...Object.entries(ENC_M.familles_autocollants)], form.stkFam, { cls: 'nbnofam' });
const nbNoPop0 = popHTML;
popHTML = function () {
  const P = form.panel;
  if ((P === 'fond' || P === 'contour') && form.note) {
    const lk = lookN(form.note), title = P === 'fond' ? 'Fond' : 'Contour';
    return `<div class="ink pop nbnothumbs" data-ink="pop" data-k="pop" role="dialog" aria-label="${title}"><span class="k">${title}</span>${nbThumbs(P === 'fond' ? 'data-setfond' : 'data-setcontour', P, P === 'fond' ? lk.fond : lk.contour)}<button class="popok" data-panel-ok aria-label="Valider" title="Valider">${okSVG()}</button></div>`;
  }
  let h = nbNoPop0.apply(this, arguments);
  /* la famille des autocollants : un menu déroulant ; dessous, les autocollants de la famille */
  if (P === 'stickers') h = h.replace(/<div class="famrow">(?:(?!<\/div>)[\s\S])*?data-stkfam[\s\S]*?<\/div>/, () => `<div class="nbnofamrow">${nbNoFamHTML()}</div>`);
  return h;
};
document.addEventListener('click', e => {
  const o = e.target.closest && e.target.closest('.nbselo[data-stkfam]'); if (!o || !form.note) return;
  e.stopPropagation(); e.preventDefault();
  form.stkFam = o.dataset.stkfam; form.stkQ = '';
  setTimeout(() => { refreshForm(); const r = $('#stkRow', sheet); if (r) r.scrollTop = 0; }, 0);
}, true);

/* ============ Réglages de la note : trois cases sur une ligne ; « Pas avant le » et son ⓘ ============ */
reglagesHTML = function () {
  const n = form.note, k = kindOf(n), face = n._face || 'recto', vk = n.verso ? (face === 'verso' ? kindOf(n) : (n.verso.blocks[0] || {}).t) : null;
  return `<div class="rgsec"><span class="k2">Type${n.verso ? (face === 'verso' ? ' · verso' : ' · recto') : ''}</span>
      <button class="popt" data-retypeopen aria-expanded="${!!form.retype}">${glyph(k)}<span>${esc(GNAME[k])}</span><small>${ENTEST.has(k) ? 'en test · ' : ''}changer</small></button>
      ${form.retype ? typeListHTML('data-retype', k) : ''}</div>
    ${typeSettingsHTML(n)}
    <div class="rgsec nbnocases"><div class="nbchkrow">${nbChk(`data-setfold="${n.repliable ? 0 : 1}"`, !!n.repliable, 'repliable')}${nbChk(`data-nbfav="${n.fav ? 0 : 1}"`, !!n.fav, 'favorite')}${nbChk(`data-setverso="${n.verso ? 0 : 1}"`, !!n.verso, 'recto / verso')}</div>
      ${n.verso && face === 'recto' ? `<button class="popt" data-versoopen aria-expanded="${!!form.versoList}">${glyph(vk)}<span>Verso : ${esc(GNAME[vk])}</span><small>changer</small></button>${form.versoList ? typeListHTML('data-versotype', vk) : ''}` : ''}</div>
    <div class="rgsec"><span class="k2 nbnoh">Pas avant le${nbI('Jusqu’à ce jour, la note reste cachée ; puis elle revient en haut de sa page.')}</span>
      <div class="famrow nbuntil"><input type="date" data-nbuntil value="${esc(n.until || '')}" aria-label="Pas avant le">${n.until ? '<button class="famb" data-nbuntilx>Aucune date</button>' : ''}</div></div>`;
};

/* ============ un Choix ouvert depuis Étiquettes › : ses valeurs en colonne (P-G7) ============ */
function nbNoChoixColHTML(t, tg) {
  const v = tg.v, ids = Array.isArray(v) ? v : v ? [v] : [], on = id => ids.includes(id), p = tg.p || [], last = ids[ids.length - 1];
  return `<div class="nbchoix nbnocol2" data-nbvfor="form">${(t.values || []).map(x => `<button class="popt" data-nbvval="${x.id}" aria-current="${on(x.id)}">${esc(x.label)}</button>${on(x.id) ? nbPrecisRowHTML(x, p, false) : ''}`).join('')}
    <label class="field ink" data-ink="line"><input data-nbv="valnew" placeholder="Une valeur, puis Entrée" autocomplete="off" enterkeyhint="done"></label></div>`;
}
const nbNoTagEdit0 = tagEditHTML;
tagEditHTML = function (tg, i) {
  const h = nbNoTagEdit0.apply(this, arguments), t = tg && tg.t && typeById(tg.t);
  if (!t || !nbIsChoix(t)) return h;
  const old = nbChoixEditHTML(t, tg, 'form');
  return h.indexOf(old) < 0 ? h : h.replace(old, () => nbNoChoixColHTML(t, tg));
};

/* ============ la note ouverte en grand : la ligne « Étiquettes » ============ */
function nbNoTagSecHTML(n) {
  const tags = (n.tagv || []).map((tg, i) => {
    const t = tg.t && typeById(tg.t);
    if (!t) return `<span><small>${esc(tg.label)}</small>${esc(tg.text)}</span>`;
    const dr = t.kind === 'nombre' ? nbNombreHTML(t, tg.v) : '';
    return `<button class="tagv" data-tagedit="${i}"><small>${esc(t.name)}</small>${dr || esc(fmtValue(t, tg.v, n)) || '…'}</button>`;
  }).join('');
  const bl = backlinks('note', n.id);
  const cite = bl.length ? `<span><small>Cité dans</small>${bl.map(x => x.pageId ? `<button class="tagv" data-go="${x.pageId}">${esc(noteWhere(x))}</button>` : esc(noteWhere(x))).join(', ')}</span>` : '';
  return `<div class="fsec nbnotags"><div class="nbnohead"><span class="k">Étiquettes</span>${nbNoSearchHTML('big')}<span class="nbnoprops nbnobig" data-nbnoprops="big">${nbNoPropsHTML('big')}</span></div>
    <div class="tagline">${tags}${cite}<button class="tagadd" data-panel="tags">+ étiquette</button></div></div>`;
}
const nbNoForm0 = formHTML;
formHTML = function () {
  const h = nbNoForm0.apply(this, arguments);
  if (form.ctx || !form.note) return h;
  const a = h.indexOf('<div class="fsec"><span class="k">Étiquettes</span>'), b = h.indexOf('<div class="fsec frow2">');
  if (a < 0 || b < a) return h;
  return h.slice(0, a) + nbNoTagSecHTML(form.note) + '\n  ' + h.slice(b);
};
/* au téléphone, les icônes sont sous la note : le panneau s'ouvre sous l'icône touchée */
const nbNoPlacePop0 = placePop;
placePop = function () {
  const r = nbNoPlacePop0.apply(this, arguments);
  if (!isPhone() || form.ctx || !form.panel || ['range', 'tags', 'move'].includes(form.panel)) return r;
  const pop = $(':scope > .pop', sheet), anchor = $(`[data-panel="${form.panel}"]`, sheet); if (!pop || !anchor) return r;
  const sr = sheet.getBoundingClientRect(), rr = anchor.getBoundingClientRect(), w = pop.offsetWidth, h = pop.offsetHeight;
  pop.style.left = Math.max(12, Math.min(rr.left - sr.left + rr.width / 2 - w / 2, sr.width - w - 12)) + 'px';
  pop.style.top = Math.max(12, Math.min(rr.bottom - sr.top + 8, sr.height - h - 12)) + 'px';
  return r;
};

/* ============ l'allure ============ */
document.head.insertAdjacentHTML('beforeend', `<style id="nb-note">
/* la recherche : petite barre, loupe, « chercher… » */
.nbnoq { flex: 1; min-width: 0; display: flex; border: 0; align-items: center; gap: 7px; padding: 4px 8px; border-radius: 5px; background: color-mix(in srgb, currentColor 6%, transparent); border-bottom: 1px solid color-mix(in srgb, currentColor 25%, transparent); font-size: 14px; cursor: text; }
.nbnoloupe { display: inline-flex; opacity: .6; }
.nbnoloupe .nbloupe { width: 14px; height: 14px; opacity: 1; }
.nbnoq input { flex: 1; min-width: 0; width: 100%; border: 0; background: none; color: inherit; font: inherit; font-size: 14px; padding: 0; outline: none; }
.nbnoq input::placeholder { font-style: italic; opacity: .4; color: inherit; }
.nbnoq input::-webkit-search-cancel-button { -webkit-appearance: none; display: none; }
/* les propositions : de petites étiquettes (nom en petites capitales, valeur) ; dans le menu, en ligne sans rien taper, en colonne en tapant */
.nbnoprops { display: flex; flex-wrap: wrap; gap: 5px; padding: 8px 0 2px; }
.nbnoprops:empty { display: none; }
.nbnoprops.nbnocol { flex-direction: column; align-items: flex-start; }
#app .nbnoprops .nbprop.row, .nbnoprops .nbprop.row { display: inline-flex; align-items: baseline; gap: 5px; padding: 2px 8px 3px; border-radius: 4px; background: color-mix(in srgb, currentColor 7%, transparent); font-size: 13.5px; line-height: 1.35; white-space: nowrap; max-width: 100%; min-height: 0; text-align: left; }
.nbnoprops .nbprop.row:hover { background: color-mix(in srgb, currentColor 13%, transparent); }
.nbnoprops .nbprop .tgk { font-family: var(--f-mono); font-size: 8px; letter-spacing: .1em; text-transform: uppercase; opacity: .55; font-weight: 400; }
.nbnoprops .nbprop .tgk::after { content: none; }
.nbnoprops .nbprop .v { overflow: hidden; text-overflow: ellipsis; }
.nbnoprops .nbrien { margin: 0 2px; font-family: var(--f-text); letter-spacing: 0; font-style: italic; opacity: .5; font-size: 14px; width: 100%; }
.nbnoprops .nbpropnew { font-style: normal; font-size: 14.5px; padding: 3px 2px; text-align: left; }
/* la note en grand : la ligne « Étiquettes » */
.nbnohead { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 6px; }
.nbnohead > .k { margin: 0 6px 0 0; }
.nbnohead > .nbnoq { flex: none; width: 150px; margin-right: 6px; }
.nbnohead > .nbnoprops { display: contents; }
.tagline .nbicos, .tagline .nbnumv { margin-left: 1px; }
/* Fond et contour, dans le menu */
.nbnofc { display: grid; gap: 8px; justify-items: start; padding: 2px 0 4px; }
.nbnofc > .k2 + .nbthumbs { margin-bottom: 10px; }
.nbnothumbs .nbthumbs { max-width: 156px; padding: 4px 2px 2px; }
.nbnothumbs .popok { justify-self: end; }
.nbnofamrow { margin: 2px 0 4px; }
/* les réglages */
.nbnocases .nbchkrow { margin: 4px 0 2px; }
.nbnocases .nbchk { font-size: 15px; }
.nbnoh { display: inline-flex; align-items: center; gap: 2px; }
.nbnokinds { max-width: none; }
/* un Choix : les valeurs en colonne */
.nbnocol2 { display: grid; gap: 0; }
.nbnocol2 > .popt { padding: 5px 2px; }
.nbnocol2 > .nbprecis { padding: 0 0 4px 14px; }
/* au téléphone, la note en grand prend toute la largeur ; les icônes passent en ligne dessous */
#app.phone #sheet:not(.nbctx) .frow { flex-direction: column; align-items: stretch; gap: 10px; }
#app.phone #sheet:not(.nbctx) .fnote { width: 100%; }
#app.phone #sheet:not(.nbctx) .fcol { display: flex; flex: none; justify-content: center; gap: 22px; padding: 4px 0 0; }
#app.phone .nbnohead > .nbnoq { width: auto; flex: 1 1 140px; max-width: 200px; }
/* le double-clic : les icônes d'un Nombre, au toucher (P-G12) */
.nbpop .nbicotap { gap: 4px; }
.nbpop .nbicotap button { padding: 3px 4px; }
.nbpop .nbicotap svg { width: 15px; height: 15px; }
</style>`);

/* ============ la mise en forme du texte (0.7.1) ============
   Texte · Titre · Légende, les nuances et ⌀ (sans mise en forme) agissent sur chaque morceau de texte sélectionné, ligne par
   ligne. Avant, un titre posé sur un titre grossissait (Chrome écrit des tailles « en dur », style="font-size…", quand on
   fusionne ou efface des lignes), Titre → Texte ne changeait rien, et ⌀ sur tout le texte gardait la mise en forme du début.
   Ici : chaque morceau sort de ce qui lui donnait sa taille (ou sa couleur, ou tout pour ⌀) — classes, styles en dur, <font>,
   et pour ⌀ aussi gras, italique… —, puis reçoit la nouvelle classe s'il y en a une. Gras et italique restent à execCommand. */
const NB_FMT_CLS = { size: ['t-titre', 't-leg'], color: ['c1', 'c2', 'c3', 'c4', 'cacc'] };
const NB_FMT_STY = { size: ['font-size', 'font-family', 'line-height', 'letter-spacing', 'text-transform', 'font-variant', 'font-weight'], color: ['color', '-webkit-text-fill-color', 'background-color'] };
const NB_FMT_INL = /^(B|STRONG|I|EM|U|S|STRIKE|SPAN|FONT|MARK|SUB|SUP|SMALL|BIG)$/;
/* cet élément donne-t-il ce genre de mise en forme ? */
function nbFmtHas(x, kind) {
  if (!x || x.nodeType !== 1 || !NB_FMT_INL.test(x.tagName)) return false;
  if (kind === 'clear') return true;
  if (NB_FMT_CLS[kind].some(c => x.classList.contains(c))) return true;
  if (x.style && NB_FMT_STY[kind].some(p => x.style.getPropertyValue(p))) return true;
  if (x.tagName === 'FONT') return kind === 'size' ? x.hasAttribute('size') || x.hasAttribute('face') : x.hasAttribute('color');
  return false;
}
/* lui retirer ce genre de mise en forme ; un <span> (ou <font>) qui n'a plus rien disparaît, son texte reste */
function nbFmtStrip(x, kind) {
  if (kind === 'clear') { x.replaceWith(...x.childNodes); return; }
  NB_FMT_CLS[kind].forEach(c => x.classList.remove(c));
  if (x.style) NB_FMT_STY[kind].forEach(p => x.style.removeProperty(p));
  if (x.tagName === 'FONT') (kind === 'size' ? ['size', 'face'] : ['color']).forEach(a => x.removeAttribute(a));
  if (x.getAttribute('style') === '') x.removeAttribute('style');
  if (x.getAttribute('class') === '') x.removeAttribute('class');
  if ((x.tagName === 'SPAN' || x.tagName === 'FONT') && !x.attributes.length) x.replaceWith(...x.childNodes);
}
const nbFmtFull = f => f.textContent !== '' || !!(f.querySelector && f.querySelector('br, img, svg, input, button, canvas, video, audio'));
/* sortir le texte t de l'élément A : ce qui est avant et après t reste dans deux copies de A */
function nbFmtIsolate(A, t) {
  const pre = document.createRange(); pre.setStart(A, 0); pre.setEndBefore(t);
  const post = document.createRange(); post.setStartAfter(t); post.setEnd(A, A.childNodes.length);
  const f1 = pre.extractContents(), f2 = post.extractContents();
  if (nbFmtFull(f1)) { const a1 = A.cloneNode(false); a1.append(f1); A.before(a1); }
  if (nbFmtFull(f2)) { const a2 = A.cloneNode(false); a2.append(f2); A.after(a2); }
}
function nbFmtRun(ed, kind, cls) {
  const sel = getSelection(); if (!sel.rangeCount) return;
  const r = sel.getRangeAt(0); if (r.collapsed || !ed.contains(r.commonAncestorContainer)) return;
  /* couper les textes aux bords de la sélection (la sélection suit les coupures) */
  if (r.endContainer.nodeType === 3 && r.endOffset > 0 && r.endOffset < r.endContainer.length) r.endContainer.splitText(r.endOffset);
  if (r.startContainer.nodeType === 3 && r.startOffset > 0 && r.startOffset < r.startContainer.length) r.startContainer.splitText(r.startOffset);
  const texts = [], w = document.createTreeWalker(ed, NodeFilter.SHOW_TEXT);
  for (let t = w.nextNode(); t; t = w.nextNode()) {
    if (!t.data || !r.intersectsNode(t)) continue;
    if (t === r.startContainer && r.startOffset >= t.length) continue;
    if (t === r.endContainer && r.endOffset === 0) continue;
    if (!t.data.trim() && t.parentNode === ed && !cls) continue;
    texts.push(t);
  }
  if (!texts.length) return;
  const made = [];
  texts.forEach(t => {
    /* l'élément le plus haut qui donne cette mise en forme : on en sort le texte */
    let A = null; for (let x = t.parentNode; x && x !== ed; x = x.parentNode) if (nbFmtHas(x, kind)) A = x;
    if (A) {
      nbFmtIsolate(A, t);
      const chain = []; for (let x = t.parentNode; x && x !== ed; x = x.parentNode) { chain.push(x); if (x === A) break; }
      chain.forEach(x => { if (nbFmtHas(x, kind)) nbFmtStrip(x, kind); });
    }
    if (cls && t.data.trim()) { const sp = document.createElement('span'); sp.className = cls; t.replaceWith(sp); sp.append(t); made.push(sp); }
    else made.push(t);
  });
  /* recoller les morceaux voisins de même classe ; ôter les éléments de mise en forme restés vides */
  ed.querySelectorAll('span[class]').forEach(a => {
    let b = a.nextSibling;
    while (b && b.nodeType === 1 && b.tagName === 'SPAN' && b.className === a.className && !b.getAttribute('style') && !a.getAttribute('style')) {
      const nx = b.nextSibling; a.append(...b.childNodes); const i = made.indexOf(b); if (i >= 0) made[i] = a; b.remove(); b = nx;
    }
  });
  ed.querySelectorAll('*').forEach(x => { if (NB_FMT_INL.test(x.tagName) && x.isConnected && !nbFmtFull(x)) x.remove(); });
  const live = made.filter(x => x.isConnected);
  if (live.length) { const nr = document.createRange(); nr.setStartBefore(live[0]); nr.setEndAfter(live[live.length - 1]); sel.removeAllRanges(); sel.addRange(nr); }
}
const nbFmtApply0 = fmtApply;
fmtApply = function (cmd) {
  const ed = fmtEditor(); if (!ed) return;
  if (cmd === 'clear') nbFmtRun(ed, 'clear', '');
  else if (cmd.startsWith('size:')) nbFmtRun(ed, 'size', cmd.slice(5));
  else if (cmd.startsWith('color:')) nbFmtRun(ed, 'color', cmd.slice(6));
  else return nbFmtApply0(cmd);
  ed.dispatchEvent(new Event('input', { bubbles: true }));
  placeFmt();
};
/* un texte affiché ailleurs (calendrier, listes, titres de modules, recherche) : sans balises ET sans codes (&nbsp;, &amp;…) */
const nbDecodeEl = document.createElement('textarea');
function nbDecode(s) { nbDecodeEl.innerHTML = String(s || '').replace(/</g, '&lt;'); return nbDecodeEl.value; }
stripH = function (h) { return nbDecode(String(h || '').replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, ' ')).replace(/[\s ]+/g, ' ').trim(); };
const nbNoTitle0 = nbTitle;
nbTitle = function (n) { return nbDecode(nbNoTitle0(n)); };
