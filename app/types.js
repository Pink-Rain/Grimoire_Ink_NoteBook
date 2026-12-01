/* Grimoire Ink Notebook — des types de note (chargé en dernier).
   - Observation (Suivre) : deux étiquettes (une case ou un choix ; une Échelle, une Note ou un Nombre), et la note écrit, en mots,
     ce qu'elle remarque jour après jour : « Les jours avec Marche, les valeurs de Humeur sont un peu plus hautes ».
     Elle reste muette tant qu'il n'y a pas assez de jours. Bloc : { t: 'observe', a, av, b } (av : la valeur d'un Choix).
   - Suivi d'habitudes : un objectif par semaine (b.obj) ; la ligne montre alors des ronds qui se remplissent, et repart à zéro le lundi. */
/* global db, state, form, esc, $, $$, typeById, nodeById, GL, GO, S, FILL, handLine, handCircle, handBlob, jitterLine, hash, touch, persist,
   touchF, refreshForm, findNote, nbRerender, nbISO, HABW, addDaysIso, mondayOf, dayFr, echLabel */

GL.observe = s => S(handLine(4, 17, 4, 11, s, GO), 1.4, .9) + S(handLine(9, 17, 9, 7, s + 1, GO), 1.4, .9) + S(jitterLine([[12.5, 12], [15, 8.5], [17.5, 4.5]], s + 2, .2, false), 1.1, .85) + S(jitterLine([[15, 4.2], [17.8, 4.2], [17.8, 7]], s + 3, .1, false), 1, .8);

/* ============ Observation ============ */
const nbObsBook = n => (n.pageId && (nodeById(n.pageId) || {}).bookId) || n.bookId || (form.note === n && form.dest && ((form.dest.kind === 'page' && (nodeById(form.dest.id) || {}).bookId) || form.dest.bookId)) || state.book;
function nbObserve(b, note) {
  const A = typeById(b.a), B = typeById(b.b); if (!A || !B) return null;
  const book = nbObsBook(note), days = {};
  const valB = n => { const tg = (n.tagv || []).find(x => x.t === B.id), v = tg && tg.v; if (v == null || v === '') return null; return B.kind === 'echelle' ? (v.n || null) : +v || (v === 0 ? 0 : null); };
  const hasA = n => { const tg = (n.tagv || []).find(x => x.t === A.id), v = tg && tg.v; if (!tg) return false; if (A.kind === 'case') return !!v; if (!v || (Array.isArray(v) && !v.length)) return false; return !b.av || (Array.isArray(v) ? v.includes(b.av) : v === b.av); };
  db.notes.forEach(n => {
    if (n.deleted || n.id === note.id || n.bookId !== book) return;
    const d = nbISO(new Date(n.createdAt)), x = days[d] || (days[d] = { a: false, bs: [] });
    if (hasA(n)) x.a = true;
    const v = valB(n); if (v != null && !Number.isNaN(v)) x.bs.push(v);
  });
  const mean = a => a.reduce((s, v) => s + v, 0) / a.length;
  const withA = [], without = [];
  Object.values(days).forEach(x => { if (!x.bs.length) return; (x.a ? withA : without).push(mean(x.bs)); });
  const o = B.opts || {}, all = [...withA, ...without];
  const range = B.kind === 'echelle' ? Math.max(1, (+o.levels || 5) - 1) : B.kind === 'note' ? Math.max(1, (+o.max || 5) - 1) : Math.max(1e-9, Math.max(...all, 0) - Math.min(...all, 0));
  return { withA: withA.length, without: without.length, r: withA.length && without.length ? (mean(withA) - mean(without)) / range : 0 };
}
function nbObsHTML(b, note, big) {
  const A = typeById(b.a), B = typeById(b.b);
  if (!A || !B) return `<div class="nbobs"><p class="hint">${big ? 'Choisis les deux étiquettes dans les Réglages de la note.' : 'Une observation, à régler.'}</p></div>`;
  const o = nbObserve(b, note), aName = A.kind === 'case' || !b.av ? A.name : `${A.name} : ${((A.values || []).find(v => v.id === b.av) || {}).label || '…'}`;
  if (o.withA < 5 || o.without < 5) return `<div class="nbobs"><p class="nbobsq">Les jours avec « ${esc(aName)} », et « ${esc(B.name)} »…</p><p class="nbobsn">Pas encore assez de jours pour le dire honnêtement (${o.withA} avec, ${o.without} sans).</p></div>`;
  const r = o.r, a = Math.abs(r), desc = a < .08 ? 'à peu près les mêmes que les autres jours' : `${a < .2 ? 'un peu' : 'nettement'} plus ${r > 0 ? 'hautes' : 'basses'}`;
  return `<div class="nbobs"><p class="nbobsq">Les jours avec « ${esc(aName)} », les valeurs de « ${esc(B.name)} » sont ${desc}.</p><p class="nbobsn">D’après ${o.withA} jours avec, ${o.without} sans. Une simple observation.</p></div>`;
}

/* ============ Suivi d'habitudes : un objectif par semaine ============ */
function nbHabObjHTML(b, note, big) {
  const sem = b.mode === 'semaines', start = sem ? addDaysIso(mondayOf(new Date()), 7 * (HABW[note.id] || 0)) : b.start, today = nbISO(new Date());
  const ti = (new Date().getDay() + 6) % 7, keyOf = (hi, d) => hi + ':' + (sem ? addDaysIso(start, d) : d);
  const todayIn = sem ? today >= start && today <= addDaysIso(start, 6) : true;
  const dot = (on, sd) => `<svg viewBox="0 0 14 14">${on ? FILL(handBlob(11, 11, sd, .6, 1.5, 1.5), .9) : S(handCircle(7, 7, 5.2, sd, .3), 1, .6)}</svg>`;
  return `<div class="k-habits nbhabo"><table>${b.habits.map((h, hi) => {
    let k = 0; for (let d = 0; d < 7; d++) if (b.marks[keyOf(hi, d)]) k++;
    const tk = keyOf(hi, sem ? Math.round((new Date(today + 'T12:00') - new Date(start + 'T12:00')) / 864e5) : ti), tOn = !!b.marks[tk];
    const dots = Array.from({ length: Math.max(b.obj, k) }, (_, i) => {
      const on = i < k, act = todayIn && ((!tOn && i === k) || (tOn && i === k - 1));
      return act ? `<button class="hb" data-nbhabo="${note.id}:${tk}" aria-pressed="${on}" aria-label="${on ? 'Décocher aujourd’hui' : 'Fait aujourd’hui'}">${dot(on, note.seed + hi * 7 + i)}</button>` : `<span class="hb">${dot(on, note.seed + hi * 7 + i)}</span>`;
    }).join('');
    return `<tr><td class="hn" ${big ? `contenteditable="true" data-habn="${hi}" data-ph="Une habitude"` : ''}>${esc(h)}</td><td class="nbhabdots">${dots}</td><td class="nbhabk">${k} / ${b.obj}</td></tr>`;
  }).join('')}</table>${sem ? `<div class="hweek hnav"><button data-habw="${note.id}:-1" aria-label="Semaine d’avant">‹</button><span>Semaine du ${esc(dayFr(start))}</span><button data-habw="${note.id}:1" aria-label="Semaine d’après">›</button></div>` : ''}</div>`;
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-nbhabo]'); if (!b) return;
  e.stopPropagation(); e.preventDefault();
  const [id, hi, d] = b.dataset.nbhabo.split(':'), n = findNote(id); if (!n) return; const bl = n.blocks[0], key = hi + ':' + d;
  if (bl.marks[key]) delete bl.marks[key]; else bl.marks[key] = true;
  if (form.note && form.note.id === id) { touchF(); refreshForm(); } else { touch(n); persist(); nbRerender(); }
}, true);

/* ============ le rendu, le texte, le contenu, les réglages ============ */
const nbBH0 = blockHTML;
blockHTML = function (b, note, big) {
  if (b && b.t === 'observe') return nbObsHTML(b, note, big);
  if (b && b.t === 'habits' && +b.obj > 0) return nbHabObjHTML(b, note, big);
  return nbBH0.apply(this, arguments);
};
const nbBT0 = blockText;
blockText = function (b) { if (b && b.t === 'observe') return ''; return nbBT0.apply(this, arguments); };
const nbHC0 = hasContent;
hasContent = function (n) { const b = n.blocks[0]; if (b && b.t === 'observe') return !!(b.a && b.b) || !!n.titre; return nbHC0.apply(this, arguments); };
const nbTS0 = typeSettingsHTML;
typeSettingsHTML = function (n) {
  const b = n.blocks[0], chips = (attr, list, cur) => `<div class="famrow">${list.map(([v, l]) => `<button class="famb" ${attr}="${esc(v)}" aria-current="${cur === v}">${esc(l)}</button>`).join('')}</div>`;
  if (b.t === 'observe') {
    const book = nbObsBook(n), ts = db.tagTypes.filter(t => !t.deleted && t.bookId === book), A = typeById(b.a);
    let h = `<span class="k2">Les jours avec</span>${chips('data-nbobsa', ts.filter(t => ['case', 'choix', 'multi'].includes(t.kind)).map(t => [t.id, t.name]), b.a) || ''}`;
    if (A && (A.kind === 'choix' || A.kind === 'multi')) h += `<span class="k2">La valeur</span>${chips('data-nbobsav', [['', 'N’importe laquelle'], ...(A.values || []).map(v => [v.id, v.label])], b.av || '')}`;
    h += `<span class="k2">Regarder</span>${chips('data-nbobsb', ts.filter(t => ['echelle', 'note', 'nombre'].includes(t.kind)).map(t => [t.id, t.name]), b.b)}`;
    if (!ts.some(t => ['case', 'choix', 'multi'].includes(t.kind)) || !ts.some(t => ['echelle', 'note', 'nombre'].includes(t.kind))) h += `<p class="hint">Il faut une étiquette Case ou Choix, et une Échelle, une Note ou un Nombre dans ce livre (Atelier › Étiquettes).</p>`;
    return h;
  }
  let h = nbTS0.apply(this, arguments);
  if (b.t === 'habits') h += `<span class="k2">Objectif par semaine</span>${chips('data-nbhabobj', [['0', 'Aucun'], ...[1, 2, 3, 4, 5, 6].map(x => [String(x), x + ' fois'])], String(+b.obj || 0))}`;
  return h;
};
document.addEventListener('click', e => {
  const el = e.target.closest('[data-nbobsa], [data-nbobsav], [data-nbobsb], [data-nbhabobj]'); if (!el || !form.note) return;
  e.stopPropagation();
  const b = form.note.blocks[0], d = el.dataset;
  if (d.nbobsa != null) { b.a = d.nbobsa; b.av = null; }
  else if (d.nbobsav != null) b.av = d.nbobsav || null;
  else if (d.nbobsb != null) b.b = d.nbobsb;
  else if (d.nbhabobj != null) {
    b.obj = +d.nbhabobj;
    if (b.obj && b.mode !== 'semaines') {   /* un objectif par semaine : les semaines changent (et repartent à zéro le lundi) */
      Object.keys(b.marks).forEach(k => { const [hi, dd] = k.split(':'); if (!isNaN(+dd)) { b.marks[hi + ':' + addDaysIso(b.start, +dd)] = true; delete b.marks[k]; } });
      b.mode = 'semaines'; HABW[form.note.id] = 0;
    }
  }
  touchF(); refreshForm();
}, true);

document.head.insertAdjacentHTML('beforeend', `<style id="nb-types">
.nbobs { display: grid; gap: 6px; }
.nbobsq { margin: 0; font-family: var(--f-title); font-style: italic; font-size: 19px; line-height: 1.3; }
.nbobsn { margin: 0; font-family: var(--f-mono); font-size: 9.5px; letter-spacing: .08em; opacity: .55; }
.nbhabo .nbhabdots { display: flex; gap: 4px; padding: 3px 0; }
.nbhabo .nbhabdots .hb { width: 20px; height: 20px; display: inline-grid; place-items: center; }
.nbhabo .nbhabdots svg { width: 15px; height: 15px; overflow: visible; display: block; }
.nbhabo .nbhabk { font-family: var(--f-mono); font-size: 10px; opacity: .5; text-align: right; white-space: nowrap; }
</style>`);
