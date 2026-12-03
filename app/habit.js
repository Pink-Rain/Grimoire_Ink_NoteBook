/* Grimoire Ink Notebook — l'habit commun (0.7.0), chargé après types.js et avant les écrans qui s'en servent.
   Ce sont les petites pièces qu'on retrouve partout depuis les planches « Ateliers et réglages » :
   - le ⓘ : une phrase qui explique, au survol (PC) ou au toucher (téléphone) — nbI(texte) ;
   - le menu déroulant : un bouton (dessin + nom + ▾), une liste flottante, l'actuel marqué d'un point — nbSel(attr, options, actuel) ;
     chaque ligne de la liste porte l'attribut donné : les gestes déjà écrits pour les anciens boutons marchent tels quels ;
   - la case à cocher dessinée (oui ou non) — nbChk(attr, coché, mot) ;
   - les onglets dessinés : l'ouvert tracé à l'encre, les autres pâles, posés sur le trait — nbTabs(attr, onglets, ouvert) ;
   - les vignettes de fond et de contour, sans les mots, l'actuelle marquée d'un point — nbThumbs(attr, sorte, actuel) ;
   - le curseur à crans (Taille des notes, Vitesse, Espacement) — nbNotch(attr, crans, actuel) ;
   - les petites étiquettes avec ✕ et un + — nbChipsHTML(...) ;
   - la recherche d'une page ou d'une note (« chercher une page… », dessous les dernières modifiées) — nbFindHTML(sorte, attr, opts) ;
   - les icônes dessinées à l'encre (point, goutte, plume, étoile, lune, feuille, sceau, flamme, coquillage) et les formes d'un nombre.
   Tout est dessiné avec l'encre de la maquette (window.Ink). */
/* global db, state, esc, $, $$, app, view, hash, S, handLine, handCircle, jitterLine, miniHTML, CONTOURS, FONDS, nodeById, bookById,
   pathOf, notesOf, isPhone, norm, refTitle, noteText, kindOf, GNAME */

/* ============ le ⓘ ============ */
function nbInfoSVG(seed = 3) {
  const I = window.Ink;
  return `<svg viewBox="0 0 20 20" aria-hidden="true"><path d="${I.handCircle(10, 10, 7.6, seed, .35)}" fill="none" stroke="currentColor" stroke-width="1" stroke-linecap="round"/><circle cx="10.1" cy="6.2" r="1" fill="currentColor"/><path d="M9.8 9.2 C10 10.8 10.1 12.4 10.2 14.4" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/></svg>`;
}
function nbI(text, cls = '') {
  if (!text) return '';
  return `<button type="button" class="nbi ${cls}" data-nbi="${esc(text)}" aria-label="${esc(text)}">${nbInfoSVG(hash(String(text)) % 50 + 3)}</button>`;
}
const nbIBulle = document.createElement('div'); nbIBulle.id = 'nbibulle'; nbIBulle.hidden = true; nbIBulle.className = 'surface';
document.body.appendChild(nbIBulle);
let nbIFor = null;
function nbIShow(btn) {
  nbIFor = btn; nbIBulle.textContent = btn.dataset.nbi; nbIBulle.hidden = false;
  const r = btn.getBoundingClientRect(), W = window.innerWidth, H = window.innerHeight;
  nbIBulle.style.left = '0px'; nbIBulle.style.top = '0px';
  const w = nbIBulle.offsetWidth, h = nbIBulle.offsetHeight;
  let x = r.left + r.width / 2 - w / 2, y = r.bottom + 8;
  /* le ⓘ d'un titre : la bulle sous le titre entier, alignée à gauche (P-D0), sans couvrir les lettres */
  const t1 = btn.closest('h1, h2'); if (t1) { const rt = t1.getBoundingClientRect(); y = rt.bottom + 6; x = rt.left; }
  x = Math.max(10, Math.min(x, W - w - 10));
  if (y + h > H - 10) y = r.top - h - 8;
  nbIBulle.style.left = x + 'px'; nbIBulle.style.top = Math.max(10, y) + 'px';
  const th = app && app.className.match(/\bt-(papier|nuit|cafe)\b/); nbIBulle.className = 'surface' + (th ? ' ' + th[0] : '');
}
function nbIHide() { nbIFor = null; nbIBulle.hidden = true; }
const nbFine = () => matchMedia('(hover: hover) and (pointer: fine)').matches;
document.addEventListener('mouseover', e => { if (!nbFine()) return; const b = e.target.closest && e.target.closest('[data-nbi]'); if (b && b !== nbIFor) nbIShow(b); else if (!b && nbIFor) nbIHide(); });
/* un toucher (ou un clic) sur le ⓘ montre la phrase, et ne fait rien d'autre */
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-nbi]');
  if (!b) { if (nbIFor && !nbFine()) nbIHide(); return; }
  e.stopPropagation(); e.preventDefault();
  if (nbIFor === b && !nbFine()) nbIHide(); else nbIShow(b);
}, true);
document.addEventListener('pointerdown', e => { const b = e.target.closest && e.target.closest('[data-nbi]'); if (b) e.stopPropagation(); }, true);
window.addEventListener('scroll', () => { if (nbIFor) nbIHide(); }, true);

/* ============ les petits dessins ============ */
const nbChevSVG = () => `<svg class="nbchev" viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 4.3 C4 5.8 5 7 6 8 C7.1 6.9 8.2 5.6 9.6 4.2" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linecap="round"/></svg>`;
const nbXSVG = () => `<svg class="nbx" viewBox="0 0 12 12" aria-hidden="true"><path d="M3 3 L9 9 M9 3 L3 9" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linecap="round"/></svg>`;
function nbLoupeSVG() { return `<svg class="nbloupe" viewBox="0 0 20 20" aria-hidden="true"><path d="${window.Ink.handCircle(8.4, 8.4, 5.6, 17, .3)}" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/><path d="M12.6 12.7 C14 14.1 15.4 15.5 17 17.1" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>`; }
function nbGearSVG(seed = 5) {
  const I = window.Ink; let d = '';
  for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, c = Math.cos(a), s = Math.sin(a); d += I.S(I.handLine(10 + c * 5.6, 10 + s * 5.6, 10 + c * 8.2, 10 + s * 8.2, seed + k, { amp: .15, bow: .1, over: .2 }), 1.6, .9); }
  return `<svg class="nbgear" viewBox="0 0 20 20" aria-hidden="true">${d}<path d="${I.handCircle(10, 10, 5.4, seed, .3)}" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="${I.handCircle(10, 10, 2, seed + 9, .2)}" fill="none" stroke="currentColor" stroke-width="1"/></svg>`;
}
/* les icônes à l'encre d'un Nombre (forme Icônes) : pleines jusqu'à la valeur, vides au-delà */
const NB_ICONES = {
  point: ['Point', '<path d="M12 6.6 C15.2 6.5 17.5 8.9 17.4 12.1 C17.3 15.2 15 17.5 11.9 17.4 C8.8 17.3 6.5 15 6.6 11.9 C6.7 8.8 9 6.6 12 6.6Z"/>'],
  goutte: ['Goutte d’encre', '<path d="M12 3 C10 6.5 6.2 10.6 6.2 14.6 C6.2 18.2 8.8 20.8 12 20.8 C15.2 20.8 17.8 18.2 17.8 14.6 C17.8 10.6 14 6.5 12 3Z"/>'],
  plume: ['Plume', '<path d="M19.5 3.2 C12.5 4 7.3 9 6.6 16.8 C11.8 16.6 17.2 12.4 19.5 3.2Z"/><path class="l" d="M6.6 16.8 C5.8 18.3 5.2 19.6 4.6 21 M9.2 13.4 C11.6 12 13.6 10 15.4 7.6"/>'],
  etoile: ['Étoile', '<path d="M12 2.8 C12.9 5.6 13.6 7.6 14.6 9.4 C16.8 9.5 18.9 9.6 21.2 9.9 C19.4 11.4 17.8 12.6 16.1 14.1 C16.6 16.3 17.2 18.4 17.8 20.8 C15.8 19.5 14 18.3 12 17.1 C10 18.3 8.1 19.5 6.1 20.7 C6.8 18.4 7.3 16.3 7.9 14.1 C6.1 12.7 4.5 11.4 2.9 9.9 C5.1 9.6 7.2 9.5 9.4 9.4 C10.3 7.5 11.1 5.5 12 2.8Z"/>'],
  lune: ['Lune', '<path d="M15.4 3.4 C10.6 3.9 7.2 7.8 7.2 12.3 C7.2 17.1 11 20.8 15.8 20.7 C17.4 20.7 18.8 20.3 20 19.6 C15.8 18.8 12.7 15.4 12.7 11.6 C12.7 8.2 13.8 5.3 15.4 3.4Z"/>'],
  feuille: ['Feuille', '<path d="M4.5 19.5 C4.8 11 10.4 4.8 20 4.2 C19.6 13.6 13.4 19.4 4.5 19.5Z"/><path class="l" d="M4.5 19.5 C8.4 15.4 11.6 12.2 15.4 8.8"/>'],
  sceau: ['Sceau de cire', '<path d="M12 3.4 C14.4 3.2 15.6 4.9 17.6 5.6 C19.8 6.4 20.6 8.6 20.4 11 C20.8 13.4 21 15.4 19 17.3 C17.6 19.4 15.4 20.6 12.6 20.6 C10 20.8 7.8 20.3 6.2 18.6 C4.2 17 3.4 14.6 3.6 12 C3.4 9.6 4.4 7.4 6.2 5.8 C7.8 4.3 9.8 3.4 12 3.4Z"/><path class="l" d="M12 8.2 C14.4 8.2 15.8 9.8 15.8 12 C15.8 14.2 14.2 15.8 12 15.8 C9.8 15.8 8.2 14.2 8.2 12 C8.2 9.8 9.8 8.2 12 8.2Z"/>'],
  flamme: ['Flamme', '<path d="M12 2.8 C14.8 6.6 17.4 9.4 17.4 13.6 C17.4 17.6 15 20.6 12 20.6 C9 20.6 6.6 17.6 6.6 13.8 C6.6 11.2 8 9.4 9.4 8 C9.6 10 10.4 11.2 11.6 11.8 C11 8.6 11.2 5.8 12 2.8Z"/>'],
  coquillage: ['Coquillage', '<path d="M12 20.6 C7.4 20.4 4 16.4 4 11.8 C4 7.2 7.6 3.6 12 3.6 C16.4 3.6 20 7.2 20 11.8 C20 16.4 16.6 20.4 12 20.6Z"/><path class="l" d="M12 20.6 L12 3.8 M12 20.6 L7.2 5.6 M12 20.6 L16.8 5.6 M12 20.6 L4.6 9.4 M12 20.6 L19.4 9.4"/>'],
};
/* les anciennes icônes d'une Note (★ ♥ ☾ ●) */
const NB_ICONE_OLD = { etoile: 'etoile', coeur: 'goutte', lune: 'lune', rond: 'point' };
function nbIconSVG(k, full, size = 15) {
  const ic = NB_ICONES[k] || NB_ICONES[NB_ICONE_OLD[k]] || NB_ICONES.etoile;
  return `<svg class="nbico${full ? ' on' : ''}" viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true">${ic[1]}</svg>`;
}
/* les formes d'un nombre : un petit dessin, f = la part remplie (0…1), txt = le nombre écrit (forme Chiffre) */
const NB_FORMES_NUM = [['chiffre', 'Chiffre'], ['barre', 'Barre'], ['anneau', 'Anneau'], ['crans', 'Crans'], ['fiole', 'Fiole'], ['batons', 'Bâtons'], ['curseur', 'Curseur'], ['icones', 'Icônes']];
function nbNumFormSVG(forme, f, txt = '34', icone = 'goutte', w = 30, h = 18) {
  f = Math.max(0, Math.min(1, isFinite(f) ? f : 0));
  const P = (d, sw, op, fill = 'none') => `<path d="${d}" stroke-width="${sw}" opacity="${op}" fill="${fill}"/>`;
  let g = '';
  switch (forme) {
    case 'barre': g = P('M4 12 L36 12', 4, .18) + (f > 0 ? P(`M4 12 L${(4 + 32 * f).toFixed(1)} 12`, 4, .95) : ''); break;
    case 'anneau': {
      const pts = [], N = 40; for (let i = 0; i <= N; i++) { const a = -Math.PI / 2 + i / N * 2 * Math.PI; pts.push([20 + 7.6 * Math.cos(a), 12 + 7.6 * Math.sin(a)]); }
      const arc = pts.slice(0, Math.round(N * f) + 1);
      g = P('M' + pts.map(p => p.map(x => x.toFixed(1)).join(' ')).join(' L'), 2.6, .18) + (arc.length > 1 ? P('M' + arc.map(p => p.map(x => x.toFixed(1)).join(' ')).join(' L'), 2.6, .95) : '');
      break;
    }
    case 'crans': for (let i = 0; i < 6; i++) { const x = 6 + i * 5.6; g += P(`M${x.toFixed(1)} 17 L${x.toFixed(1)} ${(14 - i * 1.6).toFixed(1)}`, 2, i < Math.round(f * 6) ? .95 : .22); } break;
    case 'fiole': {
      const y = (21 - 9 * f).toFixed(1);
      g = P('M16 3.5 L24 3.5 M17.2 3.6 L17.3 9 C13 11 11.5 13.5 11.6 16.5 C11.8 19.8 14.5 21.6 20 21.6 C25.5 21.6 28.2 19.8 28.4 16.5 C28.5 13.5 27 11 22.7 9 L22.7 3.6', 1, .8)
        + (f > 0 ? `<clipPath id="nbfl${Math.round(f * 100)}"><rect x="0" y="${y}" width="40" height="30"/></clipPath><path clip-path="url(#nbfl${Math.round(f * 100)})" d="M17.3 9 C13 11 11.5 13.5 11.6 16.5 C11.8 19.8 14.5 21.6 20 21.6 C25.5 21.6 28.2 19.8 28.4 16.5 C28.5 13.5 27 11 22.7 9 Z" fill="currentColor" opacity=".9" stroke="none"/>` : '');
      break;
    }
    case 'batons': { const k = Math.round(f * 5); for (let i = 0; i < 5; i++) { if (i === 4 && k >= 5) { g += P('M7 15.5 C14 12 21 9.5 27 7.5', 1.2, .95); continue; } const x = 9 + i * 4.2 + (i === 4 ? 4.3 : 0); g += P(`M${x.toFixed(1)} 5.5 C${(x + .3).toFixed(1)} 10 ${(x + .1).toFixed(1)} 14 ${(x + .4).toFixed(1)} 18.5`, 1.2, i < k ? .95 : .22); } if (k >= 5) g += P('M30.9 5.5 C31.2 10 31 14 31.3 18.5', 1.2, .22); break; }
    case 'curseur': { const x = 4 + 32 * f; g = P('M4 12 L36 12', 1, .35) + P(`M4 12 L${x.toFixed(1)} 12`, 2, .95) + `<circle cx="${x.toFixed(1)}" cy="12" r="3.4" fill="var(--paper)" stroke="currentColor" stroke-width="1"/>`; break; }
    case 'icones': { const ic = NB_ICONES[icone] || NB_ICONES.goutte, k = Math.round(f * 3); for (let i = 0; i < 3; i++) g += `<g transform="translate(${3 + i * 12} 5) scale(.56)" class="${i < k ? 'on' : ''}">${ic[1]}</g>`; break; }
    default: g = `<text x="20" y="17" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="12" fill="currentColor" stroke="none">${esc(txt)}</text>`;
  }
  return `<svg class="nbnumf nbnumf-${forme}" viewBox="0 0 40 24" width="${w}" height="${h}" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${g}</svg>`;
}
/* la façon de se poser sur la note (Visuel d'une étiquette) : un tout petit dessin */
const NB_VIS_SVG = {
  haut: '<rect x="3" y="4" width="22" height="17" rx="1"/><path d="M6 8 L18 8" stroke-width="1.6"/><path d="M6 11 L22 11" opacity=".35"/>',
  bas: '<rect x="3" y="4" width="22" height="17" rx="1"/><path d="M6 9 L22 9" opacity=".35"/><path d="M6 17 L16 17" stroke-width="1.6"/>',
  epingle: '<rect x="3" y="6" width="22" height="15" rx="1"/><path d="M17 2 L24 2 L24 8 L17 8 Z" fill="var(--paper)"/><path d="M19 4.5 L22 4.5"/>',
  tampon: '<rect x="3" y="4" width="22" height="15" rx="1"/><circle cx="22" cy="18" r="4" fill="var(--paper)"/>',
  une: '<rect x="3" y="3" width="22" height="13" rx="1"/><path d="M19 16 L19 19"/><rect x="16" y="19" width="7" height="5" fill="var(--paper)"/>',
  note: '<rect x="3" y="3" width="22" height="15" rx="1"/><rect x="9" y="12" width="12" height="10" fill="var(--paper)" transform="rotate(-6 15 17)"/>',
};
const nbVisSVG = k => `<svg class="nbvis" viewBox="0 0 28 26" width="26" height="22" fill="none" stroke="currentColor" stroke-width="1" stroke-linejoin="round" aria-hidden="true">${NB_VIS_SVG[k] || NB_VIS_SVG.bas}</svg>`;

/* ============ le menu déroulant ============ */
/* opts : [[valeur, mot, dessin?]] ; attr : l'attribut posé sur chaque ligne (ex. 'data-nbrmode') ; o.label : ce que montre le
   bouton (sinon le mot de l'actuel) ; o.cls : une classe de plus. La liste s'ouvre par-dessus, sous le bouton. */
function nbSel(attr, opts, cur, o = {}) {
  const c = opts.find(x => String(x[0]) === String(cur)) || (o.label ? null : opts[0]) || ['', ''];
  const lab = o.label != null ? o.label : c[1];
  return `<span class="nbsel ${o.cls || ''}"><button type="button" class="nbselb" aria-haspopup="listbox" aria-expanded="false" ${o.title ? `title="${esc(o.title)}"` : ''}>${o.icon != null ? o.icon : (c[2] || '')}<span class="nbsell">${esc(lab)}</span>${nbChevSVG()}</button><span class="nbselist surface" role="listbox" hidden>${opts.map(([v, l, ic]) => `<button type="button" class="nbselo" role="option" ${attr}="${esc(v)}" aria-current="${String(v) === String(cur)}">${ic || ''}<span>${esc(l)}</span></button>`).join('')}</span></span>`;
}
function nbSelCloseAll(except) { $$('.nbselist:not([hidden])').forEach(l => { if (l !== except) { l.hidden = true; const b = l.parentNode.querySelector('.nbselb'); if (b) b.setAttribute('aria-expanded', 'false'); } }); }
function nbSelPlace(list) {
  const b = list.parentNode.querySelector('.nbselb'), r = b.getBoundingClientRect(), W = window.innerWidth, H = window.innerHeight;
  list.style.left = '0px'; list.style.top = '0px'; list.style.maxHeight = '';
  const w = list.offsetWidth, h = list.offsetHeight;
  let x = Math.max(8, Math.min(r.left - 8, W - w - 8)), y = r.bottom + 4;
  if (y + h > H - 8) { if (r.top - h - 4 > 8) y = r.top - h - 4; else { y = Math.max(8, H - h - 8); list.style.maxHeight = (H - 16) + 'px'; } }
  list.style.left = x + 'px'; list.style.top = y + 'px';
  const th = app && app.className.match(/\bt-(papier|nuit|cafe)\b/); list.classList.remove('t-papier', 't-nuit', 't-cafe'); if (th) list.classList.add(th[0]);
}
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('.nbselb');
  if (b) {
    e.stopPropagation(); e.preventDefault();
    const list = b.parentNode.querySelector('.nbselist'), open = list.hidden;
    nbSelCloseAll(list);
    list.hidden = !open; b.setAttribute('aria-expanded', String(open));
    if (open) nbSelPlace(list);
    return;
  }
  const o = e.target.closest && e.target.closest('.nbselo');
  if (o) { setTimeout(() => nbSelCloseAll(), 0); return; }   /* le geste de la ligne suit son cours (l'attribut) */
  if (!(e.target.closest && e.target.closest('.nbselist'))) nbSelCloseAll();
}, true);
document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('.nbselist:not([hidden])')) { nbSelCloseAll(); e.stopImmediatePropagation(); } }, true);
window.addEventListener('scroll', e => { if (!(e.target.closest && e.target.closest('.nbselist'))) nbSelCloseAll(); }, true);
window.addEventListener('resize', () => nbSelCloseAll());

/* ============ la case à cocher ============ */
function nbChk(attr, on, label, o = {}) {
  return `<button type="button" class="nbchk${on ? ' on' : ''}" ${attr} aria-pressed="${!!on}">${window.Ink.checkSVG(!!on, o.seed || (hash(String(label)) % 40 + 3))}<span>${esc(label)}</span></button>${o.info ? nbI(o.info) : ''}`;
}

/* ============ les onglets dessinés ============ */
function nbTabSVG(seed) {
  const R = window.Ink.rng ? window.Ink.rng(seed) : Math.random, j = () => ((R() - .5) * .6).toFixed(1);
  const left = [], top = [], right = [];
  for (let y = 40; y >= 4; y -= 5) left.push(`${(0.6 + +j()).toFixed(1)} ${y}`);
  for (let x = 2.4; x <= 97.6; x += 5.3) top.push(`${x.toFixed(1)} ${(1.1 + +j() * .5).toFixed(1)}`);
  for (let y = 4; y <= 40; y += 5) right.push(`${(99.3 + +j()).toFixed(1)} ${y}`);
  return `<svg class="nbtabsvg" viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true"><path vector-effect="non-scaling-stroke" d="M${[...left, ...top, ...right].join(' L')}" fill="none" stroke="currentColor" stroke-width="1" stroke-linecap="round" stroke-linejoin="round" opacity=".75"/></svg>`;
}
function nbTabs(attr, tabs, cur) {
  return `<div class="nbtabs" role="tablist"><svg class="nbtabline" viewBox="0 0 100 2" preserveAspectRatio="none" aria-hidden="true"><path vector-effect="non-scaling-stroke" d="M0.2 1.3 L12.3 1.1 L25.2 1.3 L37.5 1.3 L50 1.2 L62.7 1.2 L75 0.9 L87.4 0.8 L100 1" fill="none" stroke="currentColor" stroke-width="1" opacity=".55"/></svg>${tabs.map(([k, l]) => `<button type="button" role="tab" class="nbtab${k === cur ? ' on' : ''}" ${attr}="${esc(k)}" aria-selected="${k === cur}">${k === cur ? nbTabSVG(hash(String(k)) % 97 + 5) : ''}${esc(l)}</button>`).join('')}</div>`;
}

/* ============ les vignettes de fond et de contour ============ */
/* sorte : 'fond' | 'contour' ; o.none : la vignette vide pour « aucun » contour */
function nbThumbs(attr, sorte, cur, o = {}) {
  const list = sorte === 'fond' ? Object.entries(FONDS) : [...(o.none ? [['aucun', 'Aucun']] : []), ...Object.entries(CONTOURS)];
  return `<div class="nbthumbs">${list.map(([k, l]) => {
    const look = sorte === 'fond' ? { contour: 'trait', fond: k } : { contour: k === 'aucun' ? null : k, fond: 'aucun' };
    const pic = sorte === 'contour' && k === 'aucun' ? '<span class="mini nbmini0" style="width:40px;height:28px"></span>' : miniHTML(look, hash(k) % 31 + 7, 40, 28);
    return `<button type="button" class="nbthumb${k === cur ? ' on' : ''}" ${attr}="${esc(k)}" title="${esc(l)}" aria-label="${esc(l)}" aria-pressed="${k === cur}">${pic}</button>`;
  }).join('')}</div>`;
}

/* ============ le curseur à crans ============ */
function nbNotch(attr, crans, cur) {
  const i = Math.max(0, crans.findIndex(([v]) => String(v) === String(cur))), n = crans.length;
  return `<div class="nbnotch" data-nbnotch style="--n:${n}"><div class="nbntrack"><span class="nbnline"></span>${crans.map((_, k) => `<span class="nbntick" style="left:${(k / (n - 1)) * 100}%"></span>`).join('')}<span class="nbnknob" style="left:${(i / (n - 1)) * 100}%"></span></div><div class="nbnlabels">${crans.map(([v, l], k) => `<button type="button" class="nbnl${k === i ? ' on' : ''}" ${attr}="${esc(v)}" style="left:${(k / (n - 1)) * 100}%" aria-pressed="${k === i}">${esc(l)}</button>`).join('')}</div></div>`;
}
/* glisser le bouton : au lâcher, le cran le plus proche est touché (son geste habituel) */
let nbNDrag = null;
document.addEventListener('pointerdown', e => {
  const t = e.target.closest && e.target.closest('.nbntrack'); if (!t) return;
  e.preventDefault(); nbNDrag = { t, pid: e.pointerId }; t.setPointerCapture && t.setPointerCapture(e.pointerId); nbNMove(e);
});
function nbNMove(e) {
  if (!nbNDrag) return;
  const r = nbNDrag.t.getBoundingClientRect(), f = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
  const k = nbNDrag.t.querySelector('.nbnknob'); if (k) k.style.left = f * 100 + '%';
  nbNDrag.f = f;
}
document.addEventListener('pointermove', nbNMove);
document.addEventListener('pointerup', e => {
  if (!nbNDrag) return;
  const box = nbNDrag.t.closest('.nbnotch'), ls = $$('.nbnl', box), n = ls.length, f = nbNDrag.f || 0; nbNDrag = null;
  const b = ls[Math.round(f * (n - 1))]; if (b) b.click();
});

/* ============ les petites étiquettes avec ✕, et un + ============ */
/* items : [[clé, mot]] ; delAttr / addAttr : les attributs des ✕ et du + (sans valeur pour le +, ou 'attr="v"') */
function nbChipsHTML(items, delAttr, add, o = {}) {
  return `<div class="nbchips2">${items.map(([k, l, cls]) => `<span class="nbchip2 ${cls || ''}">${o.editAttr ? `<button type="button" ${o.editAttr}="${esc(k)}">${esc(l)}</button>` : `<span>${esc(l)}</span>`}<button type="button" class="x" ${delAttr}="${esc(k)}" aria-label="Retirer ${esc(l)}">✕</button></span>`).join('')}${add ? `<button type="button" class="nbplus2" ${add} aria-label="${esc(o.addLabel || 'Ajouter')}" title="${esc(o.addLabel || 'Ajouter')}">+</button>` : ''}</div>`;
}

/* ============ chercher une page, une note ============ */
/* « dernière modification » d'une page : la page, ou sa note la plus récente */
function nbPageTouched(p) {
  let t = Date.parse(p.updatedAt || p.createdAt || 0) || 0;
  db.notes.forEach(n => { if (!n.deleted && n.pageId === p.id) { const u = Date.parse(n.updatedAt) || 0; if (u > t) t = u; } });
  return t;
}
const nbChapOf = p => { const par = p.parentId && nodeById(p.parentId); return par ? (par.title || 'Chapitre sans nom') : ''; };
function nbNoteLabel(n) { const t = refTitle({ k: 'note', id: n.id }); return t && t !== '?' ? t : (GNAME[kindOf(n)] || 'Note'); }
/* sorte : 'page' | 'note' ; attr : l'attribut posé sur chaque résultat (valeur = id) ;
   o : { book (id ou null = tous les livres), q, exclude: [ids], cur: [ids marqués d'un point], ph, max, key } */
function nbFindRows(sorte, attr, o = {}) {
  const q = norm((o.q || '').trim()), ex = new Set(o.exclude || []), cur = new Set(o.cur || []), max = o.max || 8;
  let rows;
  if (sorte === 'page') {
    rows = db.nodes.filter(p => p.kind === 'page' && !p.deleted && !ex.has(p.id) && (!o.book || p.bookId === o.book) && (!q || norm(p.title || '').includes(q)))
      .map(p => ({ id: p.id, t: p.title || 'Page sans nom', w: nbChapOf(p) || (o.book ? '' : (bookById(p.bookId) || {}).title || ''), at: nbPageTouched(p) }));
  } else {
    rows = db.notes.filter(n => !n.deleted && !ex.has(n.id) && (!o.book || n.bookId === o.book) && (!q || norm(nbNoteLabel(n) + ' ' + noteText(n)).includes(q)))
      .map(n => { const p = nodeById(n.pageId); return { id: n.id, t: nbNoteLabel(n), w: p ? (p.title || 'Page sans nom') : (typeof nbVolantes === 'function' ? 'Pages volantes' : ''), at: Date.parse(n.updatedAt) || 0 }; });
  }
  rows.sort((a, b) => b.at - a.at);
  rows = rows.slice(0, max);
  if (!rows.length) return `<p class="hint nbfindvide">${q ? 'Rien trouvé.' : sorte === 'page' ? 'Pas encore de page.' : 'Pas encore de note.'}</p>`;
  const hl = s => { if (!q) return esc(s); const i = norm(s).indexOf(q); return i < 0 ? esc(s) : esc(s.slice(0, i)) + '<u>' + esc(s.slice(i, i + q.length)) + '</u>' + esc(s.slice(i + q.length)); };
  return `<span class="k2 nbfindk">${q ? (sorte === 'page' ? 'Pages' : 'Notes') : 'Les dernières modifiées'}</span>` + rows.map(r => `<button type="button" class="nbfindr${cur.has(r.id) ? ' on' : ''}" ${attr}="${esc(r.id)}"><span class="t">${hl(r.t)}</span><span class="w">${esc(r.w)}</span>${cur.has(r.id) ? '<i class="nbdot"></i>' : ''}</button>`).join('');
}
function nbFindHTML(sorte, attr, o = {}) {
  const key = o.key || attr;
  NB_FIND[key] = { sorte, attr, o };
  return `<div class="nbfind" data-nbfindbox="${esc(key)}"><label class="nbfindq">${nbLoupeSVG()}<input type="search" data-nbfindq="${esc(key)}" value="${esc(o.q || '')}" placeholder="${esc(o.ph || (sorte === 'page' ? 'chercher une page…' : 'chercher une note…'))}" autocomplete="off" aria-label="${esc(o.ph || 'Chercher')}"></label><div class="nbfindres">${o.closed ? '' : nbFindRows(sorte, attr, o)}</div></div>`;
}
const NB_FIND = {};
document.addEventListener('input', e => {
  const i = e.target.closest && e.target.closest('[data-nbfindq]'); if (!i) return;
  const F = NB_FIND[i.dataset.nbfindq]; if (!F) return;
  F.o.q = i.value;
  const box = i.closest('.nbfind'), res = box && box.querySelector('.nbfindres'); if (res) res.innerHTML = nbFindRows(F.sorte, F.attr, F.o);
  if (typeof nbPop !== 'undefined' && nbPop && nbPop.el.contains(i) && typeof nbPopPlace === 'function') nbPopPlace();
});
document.addEventListener('focusin', e => {
  const i = e.target.closest && e.target.closest('[data-nbfindq]'); if (!i) return;
  const F = NB_FIND[i.dataset.nbfindq]; if (!F || !F.o.closed) return;
  const res = i.closest('.nbfind').querySelector('.nbfindres'); if (res && !res.innerHTML) { res.innerHTML = nbFindRows(F.sorte, F.attr, F.o); if (typeof nbPop !== 'undefined' && nbPop && nbPop.el.contains(i)) nbPopPlace(); }
});

/* ============ une fenêtre en onglets, au cadre de l'app (Réglages de la page, d'un module) ============ */
/* titre : « Réglages de « … » » ; info : la phrase (ⓘ à côté du titre) ; tabs : nbTabs(...) ; body : le contenu de l'onglet ouvert */
function nbWinHTML(titre, info, tabs, body) {
  return `<div class="nbwin"><div class="nbwinh"><span class="k nbwint">${esc(titre)}</span>${info ? nbI(info) : ''}</div>${tabs || ''}<div class="nbwinb">${body}</div></div>`;
}

/* ============ l'allure ============ */
document.head.insertAdjacentHTML('beforeend', `<style id="nb-habit">
.nbi { display: inline-flex; align-items: center; justify-content: center; width: 18px; height: 18px; padding: 0; margin: 0 0 0 2px; opacity: .45; vertical-align: middle; flex: none; cursor: help; }
.nbi svg { width: 13px; height: 13px; display: block; overflow: visible; }
.nbi:hover, .nbi:focus-visible { opacity: .85; }
#nbibulle { position: fixed; z-index: 400; max-width: min(280px, calc(100vw - 20px)); padding: 8px 11px; border-radius: 7px; font-family: var(--f-text); font-size: 13.5px; line-height: 1.35; box-shadow: 0 6px 22px rgba(0,0,0,.28); border: 1px solid var(--ink-18); pointer-events: none; }
#nbibulle.surface { background: color-mix(in srgb, var(--paper) 92%, var(--ink)); color: var(--ink); font-style: italic; }
/* hors de #app (la bulle, les listes posées dans body) : le thème suit la classe recopiée */
.surface.t-papier { --paper: var(--white); --ink: var(--black); } .surface.t-nuit { --paper: var(--black); --ink: var(--white); } .surface.t-cafe { --paper: var(--beige); --ink: var(--espresso); }
.nbsel { position: relative; display: inline-flex; vertical-align: middle; }
.nbselb { display: inline-flex; align-items: center; gap: 7px; padding: 3px 8px; border-radius: 5px; background: color-mix(in srgb, currentColor 8%, transparent); font-size: 14px; white-space: nowrap; line-height: 1.3; }
.nbselb > svg:not(.nbchev) { flex: none; }
.nbchev { width: 10px; height: 10px; opacity: .6; flex: none; overflow: visible; }
.nbselist { position: fixed; z-index: 300; display: grid; gap: 1px; min-width: 150px; max-width: min(320px, calc(100vw - 16px)); padding: 6px; border-radius: 8px; box-shadow: 0 10px 30px rgba(0,0,0,.35); overflow: auto; overscroll-behavior: contain; }
.nbselist.surface { background: color-mix(in srgb, var(--paper) 90%, var(--ink)); }
.nbselist[hidden] { display: none !important; }
.nbselo { display: flex; align-items: center; gap: 10px; text-align: left; padding: 5px 26px 5px 8px; border-radius: 5px; font-size: 14px; position: relative; white-space: nowrap; opacity: .9; }
.nbselo:hover { background: color-mix(in srgb, var(--ink) 7%, transparent); }
.nbselo[aria-current="true"] { background: color-mix(in srgb, var(--ink) 9%, transparent); opacity: 1; }
.nbselo[aria-current="true"]::after { content: ''; position: absolute; right: 9px; top: 50%; width: 4px; height: 4px; margin-top: -2px; border-radius: 50%; background: currentColor; }
.nbchk { display: inline-flex; align-items: center; gap: 7px; font-size: 14px; padding: 2px 0; opacity: .7; white-space: nowrap; }
.nbchk.on { opacity: 1; }
.nbchk svg { width: 13px; height: 13px; overflow: visible; flex: none; }
.nbchkrow { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 18px; }
.nbtabs { position: relative; display: flex; align-items: flex-end; gap: 0; padding-left: 2px; margin-top: 4px; }
.nbtabline { position: absolute; left: -6px; bottom: 0; width: calc(100% + 12px); height: 2px; overflow: visible; }
.nbtab { position: relative; padding: 6px 9px 8px; font-family: var(--f-title); font-size: 16px; opacity: .45; }
.nbtab.on { z-index: 1; padding: 6px 13px 9px; margin-bottom: -1px; opacity: 1; background: var(--paper); }
.pop .nbtab.on, .nbwin .nbtab.on { background: inherit; }
.nbtabsvg { position: absolute; left: 0; top: 0; width: 100%; height: 100%; overflow: visible; pointer-events: none; }
.nbthumbs { display: flex; flex-wrap: wrap; gap: 6px 10px; align-items: flex-start; }
.nbthumb { position: relative; display: inline-flex; padding: 2px 2px 9px; opacity: .45; }
.nbthumb.on { opacity: 1; }
.nbthumb.on::after { content: ''; position: absolute; left: 50%; bottom: 1px; width: 4px; height: 4px; margin-left: -2px; border-radius: 50%; background: currentColor; }
.nbmini0 { display: inline-block; border: 1px dashed color-mix(in srgb, currentColor 30%, transparent); border-radius: 2px; }
.nbnotch { position: relative; width: min(260px, 100%); padding: 6px 8px 0; user-select: none; -webkit-user-select: none; }
.nbntrack { position: relative; height: 16px; cursor: pointer; touch-action: none; }
.nbnline { position: absolute; left: 0; right: 0; top: 50%; height: 1px; background: currentColor; opacity: .35; }
.nbntick { position: absolute; top: 4px; width: 1px; height: 8px; background: currentColor; opacity: .35; }
.nbnknob { position: absolute; top: 50%; width: 11px; height: 11px; margin: -5.5px 0 0 -5.5px; border-radius: 50%; background: currentColor; transition: left .12s; }
.nbnlabels { position: relative; height: 24px; margin-top: 2px; }
.nbnl { position: absolute; top: 0; transform: translateX(-50%); white-space: nowrap; font-size: 14px; opacity: .45; }
.nbnl:first-child { transform: none; margin-left: -8px; }
.nbnl:last-child { transform: translateX(-100%); margin-left: 8px; }
.nbnl.on { opacity: 1; }
.nbchips2 { display: flex; flex-wrap: wrap; align-items: center; gap: 5px 8px; }
.nbchip2 { display: inline-flex; align-items: center; gap: 6px; padding: 2px 6px 2px 8px; border-radius: 5px; background: color-mix(in srgb, currentColor 7%, transparent); font-size: 13px; line-height: 1.3; white-space: nowrap; }
.nbchip2.on { background: color-mix(in srgb, currentColor 14%, transparent); }
.nbchip2 .x { opacity: .4; font-size: 9px; padding: 2px 1px; }
.nbchip2 .x:hover { opacity: .9; }
.nbplus2 { font-size: 18px; line-height: 1; opacity: .55; padding: 0 4px; }
.nbplus2:hover { opacity: 1; }
.nbfind { display: grid; gap: 4px; min-width: 0; }
.nbfindq { display: flex; align-items: center; gap: 8px; padding: 6px 10px; border-radius: 6px; background: color-mix(in srgb, currentColor 7%, transparent); }
.nbfindq input { flex: 1; min-width: 0; border: 0; background: none; color: inherit; font: italic 14px var(--f-text); outline: none; padding: 0; }
.nbfindq input::-webkit-search-cancel-button { -webkit-appearance: none; }
.nbloupe { width: 15px; height: 15px; flex: none; opacity: .6; overflow: visible; }
.nbfindres { display: grid; gap: 0; }
.nbfindres .nbfindk { margin: 6px 0 2px; }
.nbfindr { display: flex; align-items: baseline; gap: 12px; padding: 4px 2px; text-align: left; position: relative; }
.nbfindr .t { flex: 1; min-width: 0; font-style: italic; font-size: 15px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.nbfindr .t u { text-underline-offset: 3px; text-decoration-thickness: 1px; }
.nbfindr .w { font-family: var(--f-mono); font-size: 9px; letter-spacing: .1em; text-transform: uppercase; opacity: .5; white-space: nowrap; }
.nbfindr:hover .t { text-decoration: underline; text-underline-offset: 3px; text-decoration-thickness: 1px; }
.nbfindr.on .t { font-weight: 600; }
.nbdot { display: inline-block; width: 4px; height: 4px; border-radius: 50%; background: currentColor; flex: none; align-self: center; }
.nbico { overflow: visible; display: inline-block; vertical-align: -2px; fill: none; stroke: currentColor; stroke-width: 1.1; stroke-linecap: round; stroke-linejoin: round; }
.nbico path { opacity: .45; }
.nbico.on path { opacity: 1; fill: currentColor; fill-opacity: .85; }
.nbico.on path.l { fill: none; stroke: var(--paper); opacity: .8; }
.nbnumf { overflow: visible; display: inline-block; vertical-align: middle; flex: none; }
.nbnumf g path { fill: none; opacity: .5; stroke-width: 1.6; }
.nbnumf g.on path { fill: currentColor; opacity: 1; }
.nbnumf g.on path.l { fill: none; }
.nbvis { overflow: visible; flex: none; opacity: .9; }
.nbwin { display: grid; gap: 8px; }
.nbwinh { display: flex; align-items: center; gap: 4px; }
.nbwinb { display: grid; gap: 14px; padding: 14px 2px 2px; }
.nbfield { display: grid; gap: 6px; }
.nbfield > .k2 { display: flex; align-items: center; gap: 4px; }
.nbline { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 14px; }
.nbnum { width: 3.6em; font: inherit; font-size: 14px; background: none; border: 0; border-bottom: 1px solid var(--ink-35, currentColor); color: inherit; padding: 1px 2px; }
</style>`);
document.head.insertAdjacentHTML('beforeend', `<style id="nb-habit2">
#app .nbchip2 > button, .nbsub .nbchip2 > button, .nbselist .nbchip2 > button { padding: 0; min-height: 0; min-width: 0; background: none; border: 0; }
#app .nbchip2 > button.x { padding: 2px 1px; width: auto; height: auto; display: inline; }
</style>`);
