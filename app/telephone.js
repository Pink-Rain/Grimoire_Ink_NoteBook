/* Grimoire Ink Notebook — le téléphone (chargé en dernier, voir app/boot.js).
   - Le clavier. Sur Android, l'app est « bord à bord » : le clavier se posait par-dessus la page sans qu'elle le sache.
     Depuis la 0.6.2, l'app Android rétrécit la page de la hauteur du clavier (src/App.tsx). Ici, ce que la page fait
     quand elle rétrécit pendant qu'on écrit :
     - elle ne redessine pas le formulaire (nbKbResize, demandé par la retouche « le clavier ne redessine pas le
       formulaire » de scripts/port-maquette.mjs) : sinon le champ disparaîtrait et le clavier se refermerait ;
     - elle ramène en vue le champ (ou le curseur, dans un long texte), un peu au-dessus du clavier ;
     - elle replace le pop-up ouvert (nbPopPlace, organiser.js) ;
     - le bouton + se retire pendant qu'on écrit (il cachait la fin des lignes).
   - Les messages (toasts) : lisibles en entier au téléphone, sur deux lignes au plus ; avec « Annuler », le début du
     message n'est plus coupé. */
/* global app, form, isPhone, refreshForm:writable, nbPop, nbPopPlace */

/* un champ où l'on écrit au clavier (pas une case, une date, un curseur…) */
const NB_SANS_CLAVIER = new Set(['checkbox', 'radio', 'range', 'color', 'file', 'date', 'time', 'datetime-local', 'month', 'week', 'button', 'submit', 'reset', 'hidden', 'image']);
function nbEcritIci(el) {
  return !!el && (el.isContentEditable || el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && !NB_SANS_CLAVIER.has((el.type || 'text').toLowerCase())));
}

/* ============ le clavier ne redessine pas le formulaire ============ */
/* la largeur pour laquelle le formulaire a été dessiné : si elle n'a pas changé et qu'on écrit, c'est le clavier
   (seule la hauteur bouge) ; si elle a changé (on a tourné le téléphone, élargi la fenêtre), on redessine comme avant */
let nbFormW = window.innerWidth;
const nbRefreshForm0 = refreshForm;
refreshForm = function () { nbFormW = window.innerWidth; return nbRefreshForm0.apply(this, arguments); };
window.nbKbResize = () => nbEcritIci(document.activeElement) && window.innerWidth === nbFormW;

/* ============ ramener en vue ce qu'on écrit ============ */
const NB_MARGE = 28;   /* la ligne qu'on écrit reste à cette distance du clavier */
/* là où est le curseur (dans un long texte), sinon le champ entier */
function nbOuEcrit(el) {
  const b = el.getBoundingClientRect();
  if (b.height < window.innerHeight * 0.6 || !el.isContentEditable) return { top: b.top, bottom: b.bottom };
  const s = getSelection();
  if (s.rangeCount) {
    const r = s.getRangeAt(0).cloneRange(); r.collapse(false);
    const rs = r.getClientRects(), c = rs.length ? rs[rs.length - 1] : null;
    if (c && (c.height || c.top)) return { top: c.top, bottom: c.bottom };
    let n = r.startContainer; if (n.nodeType !== 1) n = n.parentElement;
    if (n && n.getBoundingClientRect) { const nb = n.getBoundingClientRect(); return { top: nb.top, bottom: Math.min(nb.bottom, nb.top + 24) }; }
  }
  return { top: b.top, bottom: Math.min(b.bottom, b.top + 24) };
}
/* fait défiler chaque conteneur (la feuille, le pop-up, la page) juste ce qu'il faut */
function nbRevealFocus() {
  const el = document.activeElement; if (!nbEcritIci(el)) return;
  let r = nbOuEcrit(el);
  for (let n = el.parentElement; n && n !== document.documentElement; n = n.parentElement) {
    const cs = getComputedStyle(n);
    if (!/(auto|scroll)/.test(cs.overflowY) || n.scrollHeight <= n.clientHeight + 1) continue;
    const box = n.getBoundingClientRect();
    const haut = Math.max(box.top, 0) + 8, bas = Math.min(box.bottom, window.innerHeight) - NB_MARGE;
    let d = 0;
    if (r.bottom > bas) d = r.bottom - bas;
    if (r.top - d < haut) d = r.top - haut;
    if (!d) continue;
    const avant = n.scrollTop; n.scrollTop += d; const fait = n.scrollTop - avant;
    r = { top: r.top - fait, bottom: r.bottom - fait };
  }
}
let nbH = window.innerHeight, nbResizeT = 0;
window.addEventListener('resize', () => {
  const plusPetit = window.innerHeight < nbH; nbH = window.innerHeight;
  if (!nbEcritIci(document.activeElement)) nbFormW = window.innerWidth;
  clearTimeout(nbResizeT);
  /* après la maquette (qui réagit 120 ms après le dernier changement de taille) */
  nbResizeT = setTimeout(() => {
    if (typeof nbPop !== 'undefined' && nbPop && typeof nbPopPlace === 'function') nbPopPlace();
    if (plusPetit) nbRevealFocus();
  }, 170);
});
/* un pop-up qui reçoit le focus tout seul (ajouter une page…) : le champ est ramené en vue quand le clavier est déjà là */
document.addEventListener('focusin', e => { if (nbEcritIci(e.target) && e.target.closest('.nbpop')) setTimeout(nbRevealFocus, 60); });

/* ============ le bouton + se retire pendant qu'on écrit ============ */
function nbEcrit() { app.classList.toggle('nbecrit', isPhone() && nbEcritIci(document.activeElement)); }
document.addEventListener('focusin', nbEcrit);
document.addEventListener('focusout', () => setTimeout(nbEcrit, 0));

document.head.insertAdjacentHTML('beforeend', `<style id="nb-telephone">
#app.nbecrit #fab, #app.nbecrit #arc { opacity: 0; pointer-events: none; transition: opacity .15s; }
/* les messages : « .act » (rangée de boutons, à droite) ne doit pas pousser le message hors de sa bulle */
#toast.act { justify-content: flex-start; gap: 0; margin-top: 0; }
#toast .toastact { flex: none; }
#app.phone #toast { white-space: normal; width: max-content; max-width: calc(100% - 32px); border-radius: 18px; line-height: 1.3;
  text-align: left; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; }
#app.phone #toast.act { display: flex; align-items: center; }
</style>`);
