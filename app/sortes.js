/* Grimoire Ink Notebook — les sortes d'étiquettes (0.7.0), chargé juste après habit.js.
   Ce qui a été décidé en A–C (cahier de l'Atelier) :
   - Choix : une seule sorte. opts.plusieurs (l'ancien « multi » : le type garde kind 'multi', pour que tout ce qui lit déjà
     une liste continue de marcher ; kind 'choix' = une seule valeur), opts.niveaux (l'ancienne Échelle : les choix vont du plus
     bas au plus haut), opts.nombres (chaque choix a un nombre à part). Une valeur : { id, label, num, precis: [nuances] }.
     Sur une note : tg.v (id, ou liste d'ids), tg.p (les nuances choisies : « en cours » › « premier jet »).
   - Nombre : { unit, min, max, forme: chiffre|barre|anneau|crans|fiole|batons|curseur|icones, icone } ; l'ancienne Note devient
     un Nombre de 0 à n, en forme Icônes (ou Curseur).
   - Moment (l'ancienne Date, kind 'date') : opts.genre 'evenement' | 'emploi' | 'periode', opts.heure (avec l'heure),
     opts.plage (du … au … / de … à …), opts.pauses (emploi du temps : les Périodes qui le mettent en pause).
     Valeur d'un événement { d, t, d2, t2 } ; d'une période { d, d2 } ; d'un emploi du temps
     { r: 'semaine' | 'deux' | 'jours', j: [1…7] (lundi = 1), dates: [iso], d: depuis (iso), t, t2 }.
   La migration (nbMigrateSortes) est idempotente : au chargement, et après chaque synchro (NBHost.learnStamps).
   Aussi ici : l'affichage des valeurs (sans trou), la saisie d'un Moment en mots (« 12 mars », « demain », « lundi »),
   et la recherche des étiquettes (menu de la note, note en grand, Où le ranger ?). */
/* global db, state, form, settings, persist, render, toast, esc, $, $$, view, sheet, uid, hash, norm, typeById, nodeById, bookById,
   pathOf, notesOf, KINDS, VISUELS, fmtDay, refTitle, backlinks, noteWhere, defaultOpts:writable, fmtValue:writable, tagGroups:writable,
   typeOptText:writable, tagEditHTML:writable, emptyValue:writable, numOf:writable, typesIn, chainOfDest, destOfNote, newType, syncType,
   touchF, tagRefresh, curTag, nbIconSVG, nbNumFormSVG, NB_ICONES, NB_ICONE_OLD, nbSel, nbChk, nbI */

/* ============ les noms des sortes, dans l'ordre de « Nouvelle étiquette » ============ */
(function () {
  const order = [['choix', 'Choix'], ['texte', 'Texte'], ['nombre', 'Nombre'], ['case', 'Case à cocher'], ['date', 'Moment'], ['lien', 'Lien'], ['auto', 'Automatique'], ['multi', 'Choix']];
  Object.keys(KINDS).forEach(k => delete KINDS[k]);
  order.forEach(([k, l]) => { KINDS[k] = l; });
})();
const NB_GENRES = [['evenement', 'Événement'], ['emploi', 'Emploi du temps'], ['periode', 'Période']];
const nbGenre = t => ((t && t.opts) || {}).genre || 'evenement';
const nbMulti = t => !!t && t.kind === 'multi';
const nbIsChoix = t => !!t && (t.kind === 'choix' || t.kind === 'multi');
const nbOldDefaultOpts = defaultOpts;
defaultOpts = function (kind) {
  if (kind === 'date') return { genre: 'evenement' };
  if (kind === 'nombre') return { unit: '', forme: 'chiffre' };
  if (kind === 'choix') return {};
  if (kind === 'multi') return { plusieurs: true };
  return nbOldDefaultOpts(kind);
};

/* ============ la migration ============ */
function nbMigrateSortes(d) {
  d = d || db; if (!d || !d.tagTypes) return false;
  let changed = false;
  const ech = {}, note = {};
  d.tagTypes.forEach(t => {
    const o = t.opts = t.opts || {};
    if (t.kind === 'echelle') {
      const L = Math.max(2, +o.levels || 5), nums = o.nums || [], words = o.words || [], emojis = o.emojis || [], det = o.details || [];
      const named = words.some(Boolean) || emojis.some(Boolean), base = t.syncId || t.id;
      const vals = Array.from({ length: L }, (_, i) => {
        const k = i + 1, raw = nums[i], num = raw == null || raw === '' || Number.isNaN(+String(raw).replace(',', '.')) ? k : +String(raw).replace(',', '.');
        const label = [words[i], emojis[i]].filter(Boolean).join(' ') || (raw === '' ? String(k) : String(raw == null ? k : raw));
        return { id: base + '-n' + k, label, num, precis: (det[i] || []).slice() };
      });
      ech[t.id] = vals;
      t.kind = 'choix'; t.values = vals;
      t.opts = { visuel: o.visuel, niveaux: true, nombres: named };
      if (!t.opts.visuel) delete t.opts.visuel;
      changed = true;
    } else if (t.kind === 'note') {
      note[t.id] = true;
      t.kind = 'nombre';
      t.opts = { unit: '', min: 0, max: Math.max(1, +o.max || 5), forme: o.display === 'curseur' ? 'curseur' : 'icones', icone: NB_ICONE_OLD[o.icon] || 'etoile', ...(o.visuel ? { visuel: o.visuel } : {}) };
      changed = true;
    } else if (t.kind === 'date' && !o.genre) {
      const m = o.mode || 'date';
      o.genre = 'evenement'; o.heure = m === 'heure' || m === 'dateheure' || m === 'heures'; o.plage = m === 'jours' || m === 'heures';
      delete o.mode; changed = true;
    } else if (t.kind === 'multi' && !o.plusieurs) { o.plusieurs = true; changed = true; }
    else if (t.kind === 'choix' && o.plusieurs) { t.kind = 'multi'; changed = true; }
    else if (t.kind === 'nombre' && !o.forme) { o.forme = 'chiffre'; changed = true; }
  });
  if (Object.keys(ech).length) {
    (d.notes || []).forEach(n => (n.tagv || []).forEach(tg => {
      const vals = tg.t && ech[tg.t]; if (!vals) return;
      const v = tg.v;
      if (v && typeof v === 'object' && !Array.isArray(v)) { const x = vals[(+v.n || 0) - 1]; tg.v = x ? x.id : null; if ((v.d || []).length) tg.p = v.d.slice(); else delete tg.p; }
      else if (typeof v === 'number') { const x = vals[v - 1]; tg.v = x ? x.id : null; }
    }));
    /* les conditions (règles des pages, regards des modules) qui lisaient des niveaux */
    nbEachCond(d, c => {
      const vals = c.tag && ech[c.tag]; if (!vals) return;
      const id = k => (vals[(+k || 1) - 1] || {}).id;
      if (c.op === 'niv') { c.op = 'eq'; c.val = (Array.isArray(c.val) ? c.val : c.val != null ? [c.val] : []).map(id).filter(Boolean); }
      else if (c.op === 'eeq') { c.op = 'eq'; c.val = [id(c.val)].filter(Boolean); }
      else if (c.op === 'emin') { c.op = 'min'; c.val = (vals[(+c.val || 1) - 1] || {}).num; }
    });
  }
  if (Object.keys(note).length) nbEachCond(d, c => { if (c.tag && note[c.tag] && c.op === 'pasnote') c.op = 'vide'; });
  return changed;
}
/* toutes les conditions du livre : règles des pages, modules des tableaux de bord (et leurs modèles) */
function nbEachCond(d, fn) {
  const walk = o => {
    if (!o || typeof o !== 'object') return;
    if (o.tiroirs) ['toutes', 'une', 'aucune'].forEach(k => (o.tiroirs[k] || []).forEach(c => c && fn(c)));
    if (o.tag && (o.op || o.k === 'tag' || !o.k)) fn(o);   /* les anciens regards, à plat */
  };
  (d.nodes || []).forEach(p => { if (p.rule) walk(p.rule); });
  const mods = x => Object.values(x || {}).forEach(list => (Array.isArray(list) ? list : []).forEach(m => { if (m) { walk(m.regard); walk(m); } }));
  mods(d.garde); mods(d.gardeModele);
}
/* au chargement, et après une synchro */
if (nbMigrateSortes(db)) persist();
if (window.NBHost && NBHost.learnStamps) {
  const nbLearn0 = NBHost.learnStamps;
  NBHost.learnStamps = function (d) { try { nbMigrateSortes(d); } catch (e) { console.error(e); } return nbLearn0.apply(this, arguments); };
}

/* ============ les nombres d'un Choix ============ */
const nbChoixNum = t => !!t && nbIsChoix(t) && !!((t.opts || {}).nombres || (t.opts || {}).niveaux);
function nbValNum(t, id) {
  const vs = t.values || [], i = vs.findIndex(x => x.id === id); if (i < 0) return null;
  const v = vs[i], o = t.opts || {};
  if (o.nombres && v.num != null && v.num !== '' && !Number.isNaN(+v.num)) return +v.num;
  if (o.niveaux) return v.num != null && v.num !== '' && !Number.isNaN(+v.num) ? +v.num : i + 1;
  return null;
}
/* la valeur en nombre d'une étiquette (graphiques, calculs, moyennes, conditions plus / moins) */
numOf = (t, v) => {
  if (!t) return null;
  if (t.kind === 'nombre') return v === '' || v == null || Number.isNaN(+v) ? null : +v;
  if (t.kind === 'choix') return v ? nbValNum(t, v) : null;
  if (t.kind === 'multi') { const xs = (v || []).map(id => nbValNum(t, id)).filter(x => x != null); return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null; }
  return null;
};
emptyValue = t => ({ texte: [], choix: null, multi: [], nombre: null, case: false, date: {}, lien: [], auto: null }[t.kind]);

/* ============ un Moment : en mots, sans trou ============ */
const NB_MOIS_C = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const NB_MOIS_L = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const NB_JOURS_L = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];
const nbIsoP = s => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || '')); return m ? { y: +m[1], m: +m[2], d: +m[3] } : null; };
function nbHeure(s) { if (!s) return ''; const [h, m] = String(s).split(':').map(Number); return Number.isNaN(h) ? String(s) : `${h} h${m ? ' ' + String(m).padStart(2, '0') : ''}`; }
function nbJourTxt(s, withYear = true) { const p = nbIsoP(s); return p ? `${p.d === 1 ? '1er' : p.d} ${NB_MOIS_C[p.m - 1]}${withYear ? ' ' + p.y : ''}` : ''; }
/* « 12 → 18 mars 2027 », « 30 mars → 2 avr. 2027 », « 30 déc. 2026 → 2 janv. 2027 » */
function nbPlageTxt(a, b) {
  const A = nbIsoP(a), B = nbIsoP(b);
  if (!A) return B ? nbJourTxt(b) : '';
  if (!B || b === a) return nbJourTxt(a);
  if (A.y === B.y && A.m === B.m) return `${A.d === 1 ? '1er' : A.d} → ${nbJourTxt(b)}`;
  if (A.y === B.y) return `${nbJourTxt(a, false)} → ${nbJourTxt(b)}`;
  return `${nbJourTxt(a)} → ${nbJourTxt(b)}`;
}
function nbEmploiTxt(v) {
  v = v || {};
  const js = (v.j || []).slice().sort((a, b) => a - b).map(k => NB_JOURS_L[k - 1]).filter(Boolean);
  const et = a => a.length > 1 ? a.slice(0, -1).join(', ') + ' et ' + a[a.length - 1] : a[0] || '';
  let s = '';
  if (v.r === 'jours') s = (v.dates || []).slice().sort().map(d => nbJourTxt(d, false)).join(', ');
  else if (js.length) s = v.r === 'deux' ? `un ${et(js)} sur deux` : js.length === 7 ? 'chaque jour' : `chaque ${et(js)}`;
  const h = [nbHeure(v.t), nbHeure(v.t2)].filter(Boolean).join(' → ');
  return [s, h].filter(Boolean).join(', ');
}
function nbMomentTxt(t, v) {
  v = v || {}; const o = (t && t.opts) || {}, g = nbGenre(t);
  if (g === 'emploi') return nbEmploiTxt(v);
  const jour = nbPlageTxt(v.d, g === 'periode' || o.plage ? v.d2 : null);
  if (g === 'periode') return jour;
  const h = [nbHeure(o.heure !== false || v.t ? v.t : ''), nbHeure(o.plage ? v.t2 : '')].filter(Boolean).join(' → ');
  return [jour, h].filter(Boolean).join(', ');
}
/* saisir une date en mots : « 12 mars », « 12/03 », « 12 mars 2027 », « demain », « hier », « aujourd'hui », « lundi », « 2027-03-12 » */
function nbParseJour(q, base) {
  const s = norm(String(q || '').trim()).replace(/\s+/g, ' '); if (!s) return null;
  const today = base ? new Date(base) : new Date(); today.setHours(12, 0, 0, 0);
  const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const plus = k => { const d = new Date(today); d.setDate(d.getDate() + k); return iso(d); };
  if (/^(aujourd'?hui|aujourd’hui|auj)$/.test(s)) return plus(0);
  if (s === 'demain') return plus(1);
  if (s === 'apres-demain' || s === 'apres demain') return plus(2);
  if (s === 'hier') return plus(-1);
  if (s === 'avant-hier' || s === 'avant hier') return plus(-2);
  let m;
  if ((m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s))) return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
  const jn = NB_JOURS_L.findIndex(j => norm(j) === s || norm(j).slice(0, 3) === s.replace('.', ''));
  if (jn >= 0 && s.length >= 3) { const cur = (today.getDay() + 6) % 7; let k = jn - cur; if (k <= 0) k += 7; return plus(k); }
  if ((m = /^(\d{1,2})[/.](\d{1,2})(?:[/.](\d{2,4}))?$/.exec(s))) {
    let y = m[3] ? +m[3] : today.getFullYear(); if (y < 100) y += 2000;
    const d = new Date(y, +m[2] - 1, +m[1], 12); if (d.getMonth() !== +m[2] - 1) return null;
    if (!m[3] && d < new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1)) { /* « 12/03 » : le prochain */ }
    return iso(d);
  }
  if ((m = /^(1er|\d{1,2}) ([a-zéû.]+)(?: (\d{4}))?$/.exec(s))) {
    const w = m[2].replace('.', ''), mi = NB_MOIS_L.findIndex(x => norm(x).startsWith(w) && w.length >= 3);
    if (mi < 0) return null;
    const y = m[3] ? +m[3] : today.getFullYear(), dd = m[1] === '1er' ? 1 : +m[1];
    let d = new Date(y, mi, dd, 12); if (d.getMonth() !== mi) return null;
    /* sans l'année : la date la plus proche d'aujourd'hui (en décembre, « 12 mars » est le prochain ; « 28 nov. », le dernier) */
    if (!m[3]) [y - 1, y + 1].forEach(z => { const e = new Date(z, mi, dd, 12); if (e.getMonth() === mi && Math.abs(e - today) < Math.abs(d - today)) d = e; });
    return iso(d);
  }
  return null;
}
/* une heure en mots : « 14 h », « 14h30 », « 14:30 », « 9 » */
function nbParseHeure(q) {
  const s = String(q || '').trim().toLowerCase(); if (!s) return null;
  const m = /^(\d{1,2})\s*(?:h|:|heures?)?\s*(\d{2})?$/.exec(s); if (!m) return null;
  const h = +m[1], mi = +(m[2] || 0); if (h > 23 || mi > 59) return null;
  return `${String(h).padStart(2, '0')}:${String(mi).padStart(2, '0')}`;
}
/* ——— un emploi du temps : les jours où il tombe ——— */
const nbIsoOf = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const nbDateOfIso = s => { const p = nbIsoP(s); return p ? new Date(p.y, p.m - 1, p.d, 12) : null; };
function nbPaused(t, iso) {
  const ps = ((t && t.opts) || {}).pauses || []; if (!ps.length) return false;
  return db.notes.some(n => !n.deleted && (n.tagv || []).some(tg => { if (!ps.includes(tg.t)) return false; const v = tg.v || {}; return v.d && v.d <= iso && iso <= (v.d2 || v.d); }));
}
function nbEmploiOn(t, v, iso) {
  v = v || {}; if (!iso) return false;
  if (v.d && iso < v.d && v.r !== 'jours') return false;
  let on = false;
  if (v.r === 'jours') on = (v.dates || []).includes(iso);
  else {
    const d = nbDateOfIso(iso), wd = (d.getDay() + 6) % 7 + 1;
    on = (v.j || []).includes(wd);
    if (on && v.r === 'deux') { const ref = nbDateOfIso(v.d) || d, mon = x => { const y = new Date(x); y.setDate(y.getDate() - ((y.getDay() + 6) % 7)); y.setHours(12, 0, 0, 0); return y; }; on = Math.round((mon(d) - mon(ref)) / (7 * 864e5)) % 2 === 0; }
  }
  return on && !nbPaused(t, iso);
}
/* une étiquette Moment tombe-t-elle ce jour-là ? (calendriers, Aujourd'hui, la main levée) */
function nbMomentOn(t, v, iso) {
  if (!t || t.kind !== 'date' || !v) return false;
  if (nbGenre(t) === 'emploi') return nbEmploiOn(t, v, iso);
  if (!v.d) return false;
  return v.d2 ? v.d <= iso && iso <= v.d2 : v.d === iso;
}
/* le prochain jour (à partir de from, compris) où l'emploi du temps tombe ; sinon le dernier, dans les 400 jours passés */
function nbEmploiNext(t, v, from) {
  const d = nbDateOfIso(from || nbIsoOf(new Date()));
  for (let k = 0; k < 400; k++) { const x = new Date(d); x.setDate(d.getDate() + k); const s = nbIsoOf(x); if (nbEmploiOn(t, v, s)) return s; }
  for (let k = 1; k < 400; k++) { const x = new Date(d); x.setDate(d.getDate() - k); const s = nbIsoOf(x); if (nbEmploiOn(t, v, s)) return s; }
  return null;
}
/* les jours d'une étiquette Moment entre deux dates (calendrier d'une page, d'un module) */
function nbMomentDays(t, v, a, b) {
  const out = []; if (!t || !v) return out;
  if (nbGenre(t) !== 'emploi') { if (!v.d) return out; const e = v.d2 || v.d; for (let x = nbDateOfIso(v.d > a ? v.d : a); x && nbIsoOf(x) <= (e < b ? e : b); x.setDate(x.getDate() + 1)) out.push(nbIsoOf(x)); return out; }
  for (let x = nbDateOfIso(a); x && nbIsoOf(x) <= b; x.setDate(x.getDate() + 1)) { const s = nbIsoOf(x); if (nbEmploiOn(t, v, s)) out.push(s); }
  return out;
}
/* le jour qui représente une valeur de Moment (tri, groupes par mois, frise) */
function nbMomentDay(t, v) {
  if (!t || !v) return null;
  if (nbGenre(t) === 'emploi') return nbEmploiNext(t, v);
  return v.d || null;
}

/* ============ l'affichage d'une valeur ============ */
const nbChoixLabel = (t, id) => ((t.values || []).find(x => x.id === id) || {}).label || '';
/* chaque nuance va avec le choix dont elle est le détail : « Presset › Livre · Page, Utilisation › Bujo » */
const nbPrecisOf = (x, d) => (x.precis || []).some(y => norm(y) === norm(d));
function nbChoixTxt(t, v, tg) {
  const vals = (Array.isArray(v) ? v : v ? [v] : []).map(id => (t.values || []).find(x => x.id === id)).filter(x => x && x.label);
  if (!vals.length) return '';
  const p = tg ? (tg.p || []).filter(Boolean) : [], used = new Set();
  const parts = vals.map(x => { const mine = p.filter(d => nbPrecisOf(x, d)); mine.forEach(d => used.add(d)); return x.label + (mine.length ? ' › ' + mine.join(' · ') : ''); });
  const rest = p.filter(d => !used.has(d));   /* une nuance qui n'est plus le détail d'aucun choix posé */
  return parts.join(', ') + (rest.length ? ' › ' + rest.join(' · ') : '');
}
/* les nuances d'un choix, à toucher, et « plus précis… » pour en écrire une ; lab : le nom du choix quand il y en a plusieurs */
function nbPrecisRowHTML(x, p, lab) {
  return `<div class="nbprecis"><span class="k2">${lab ? esc(x.label) + ' ›' : 'plus précis'}</span>${(x.precis || []).map(d => `<button class="famb" data-nbvp="${esc(d)}" data-nbvpv="${x.id}" aria-current="${p.some(y => norm(y) === norm(d))}">${esc(d)}</button>`).join('')}<input class="nbmd" data-nbv="pnew" data-nbvpv="${x.id}" placeholder="plus précis…" autocomplete="off" enterkeyhint="done"></div>`;
}
function nbNombreTxt(t, v) {
  if (v == null || v === '' || Number.isNaN(+v)) return '';
  const o = t.opts || {}, x = String(+v).replace('.', ',');
  if (!o.unit && (o.forme === 'icones' || o.forme === 'curseur' || o.forme === 'crans') && o.max != null && o.max !== '') return `${x} / ${o.max}`;
  return `${x}${o.unit ? ' ' + o.unit : ''}`;
}
const nbTgOf = (note, t) => note && (note.tagv || []).find(x => x.t === t.id);
const nbFmtValue0 = fmtValue;
fmtValue = function (t, v, note) {
  if (!t) return '';
  if (t.kind === 'date') return nbMomentTxt(t, v);
  if (t.kind === 'nombre') return nbNombreTxt(t, v);
  if (nbIsChoix(t)) return nbChoixTxt(t, v, nbTgOf(note, t));
  return nbFmtValue0(t, v, note);
};
/* un Nombre dessiné : les icônes (pleines jusqu'à la valeur), ou la forme choisie */
function nbNombreHTML(t, v) {
  const o = t.opts || {}, f = o.forme || 'chiffre';
  if (v == null || v === '' || Number.isNaN(+v)) return '';
  if (f === 'chiffre' || o.max == null || o.max === '') return '';
  const min = +o.min || 0, max = +o.max, x = +v;
  if (f === 'icones') { const N = Math.max(1, Math.min(20, Math.round(max))); return `<span class="nbicos" title="${esc(nbNombreTxt(t, v))}">${Array.from({ length: N }, (_, k) => nbIconSVG(o.icone || 'etoile', k < x, 13)).join('')}</span>`; }
  const fr = max > min ? (x - min) / (max - min) : 0;
  return `<span class="nbnumv" title="${esc(nbNombreTxt(t, v))}">${nbNumFormSVG(f, fr, String(x), o.icone, 34, 16)}${['barre', 'anneau', 'fiole', 'curseur'].includes(f) ? `<span class="nbnumx">${esc(String(x).replace('.', ','))}${o.unit ? ' ' + esc(o.unit) : ''}</span>` : ''}</span>`;
}
const nbTagGroups0 = tagGroups;
tagGroups = function (note) {
  const g = nbTagGroups0(note);
  /* les Nombres dessinés : le même texte, avec leur dessin à la place */
  const draw = {};
  (note.tagv || []).forEach(tg => { const t = tg.t && typeById(tg.t); if (t && t.kind === 'nombre') { const h = nbNombreHTML(t, tg.v); if (h) draw[t.name + '\u0000' + nbNombreTxt(t, tg.v)] = h; } });
  if (Object.keys(draw).length) Object.values(g).forEach(list => list.forEach(x => { const h = draw[x.name + '\u0000' + x.val]; if (h && !x.html) x.html = h; }));
  /* les Cases à cocher : dans la zone des étiquettes, leur nom puis la case dessinée, cochée d'un toucher (organiser.js) */
  (note.tagv || []).forEach((tg, i) => {
    const t = tg.t && typeById(tg.t); if (!t || t.kind !== 'case') return;
    const vis = (t.opts && t.opts.visuel) || 'bas', list = g[vis] || g.bas;
    list.push({ name: t.name, val: tg.v ? 'oui' : 'non', html: `<button type="button" class="nbcasetag" data-nbcasetoggle="${note.id}:${i}" aria-label="${esc(t.name)} : ${tg.v ? 'cochée' : 'pas cochée'}">${nbCaseHTML(!!tg.v, (note.seed || 0) + i)}</button>` });
  });
  return g;
};
typeOptText = function (t) {
  const o = t.opts || {};
  if (nbIsChoix(t)) return [t.kind === 'multi' ? 'plusieurs valeurs' : '', o.niveaux ? 'en niveaux' : '', o.nombres ? 'avec des nombres' : ''].filter(Boolean).join(' · ');
  if (t.kind === 'date') return (NB_GENRES.find(x => x[0] === nbGenre(t)) || [])[1] || '';
  if (t.kind === 'nombre') return [o.unit, o.forme && o.forme !== 'chiffre' ? (NB_FORMES_NUM.find(x => x[0] === o.forme) || [])[1] : ''].filter(Boolean).join(' · ');
  if (t.kind === 'lien') return o.link === 'lie' ? 'lié' : 'simple';
  if (t.kind === 'auto') return o.auto === 'modifie' ? 'modifiée le' : 'créée le';
  return '';
};

/* ============ saisir une valeur (le formulaire de la note, et le double-clic) ============ */
/* Les champs portent data-nbv="champ" ; leur boîte porte data-nbvfor : « form » (la note du formulaire) ou « idNote:i ». */
function nbTgFor(el) {
  const box = el.closest('[data-nbvfor]'); if (!box) return null;
  const f = box.dataset.nbvfor;
  if (f === 'form') { const tg = typeof curTag === 'function' && form.note ? curTag() : null; return tg ? { n: form.note, tg, form: true } : null; }
  const [id, i] = f.split(':'), n = db.notes.find(x => x.id === id); return n && n.tagv && n.tagv[+i] ? { n, tg: n.tagv[+i] } : null;
}
function nbMomentEditHTML(t, v, forAttr) {
  v = v || {}; const o = t.opts || {}, g = nbGenre(t);
  const inp = (f, val, ph, cls = '') => `<input class="nbmd ${cls}" data-nbv="${f}" value="${esc(val || '')}" placeholder="${esc(ph)}" autocomplete="off" enterkeyhint="done">`;
  let h = '';
  if (g === 'emploi') {
    const r = v.r || 'semaine';
    h += `<div class="nbline">${nbSel('data-nbvr', [['semaine', 'Chaque semaine'], ['deux', 'Une semaine sur deux'], ['jours', 'Des jours choisis']], r)}</div>`;
    if (r === 'jours') h += `<div class="nbchips2">${(v.dates || []).slice().sort().map(d => `<span class="nbchip2">${esc(nbJourTxt(d))}<button class="x" data-nbvdatedel="${d}" aria-label="Retirer">✕</button></span>`).join('')}${inp('dateadd', '', 'un jour, puis Entrée')}</div>`;
    else h += `<div class="nbjours">${['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((l, k) => `<button class="nbjour${(v.j || []).includes(k + 1) ? ' on' : ''}" data-nbvj="${k + 1}" aria-pressed="${(v.j || []).includes(k + 1)}" aria-label="${NB_JOURS_L[k]}">${l}</button>`).join('')}</div>${r === 'deux' ? `<div class="nbline"><span class="k2">à partir du</span>${inp('d', v.d ? nbJourTxt(v.d) : '', 'un jour')}</div>` : ''}`;
    if (o.heure) h += `<div class="nbline">${inp('t', nbHeure(v.t), 'l’heure', 'h')}${o.plage ? `<span class="nbarrow">→</span>${inp('t2', nbHeure(v.t2), 'jusqu’à', 'h')}` : ''}</div>`;
  } else {
    h += `<div class="nbline">${inp('d', v.d ? nbJourTxt(v.d) : '', g === 'periode' ? 'du…' : 'un jour')}${g === 'periode' || o.plage ? `<span class="nbarrow">→</span>${inp('d2', v.d2 ? nbJourTxt(v.d2) : '', 'au…')}` : ''}</div>`;
    if (g !== 'periode' && o.heure) h += `<div class="nbline">${inp('t', nbHeure(v.t), 'l’heure', 'h')}${o.plage ? `<span class="nbarrow">→</span>${inp('t2', nbHeure(v.t2), 'jusqu’à', 'h')}` : ''}</div>`;
  }
  return `<div class="nbmoment" data-nbvfor="${esc(forAttr)}">${h}</div>`;
}
/* un Nombre : au clavier (Chiffre), ou au toucher (les formes dessinées) */
function nbNombreEditHTML(t, v, forAttr) {
  const o = t.opts || {}, f = o.forme || 'chiffre', min = +o.min || 0, max = o.max == null || o.max === '' ? null : +o.max;
  const num = `<span class="nbline"><input class="nbnum" data-nbv="num" type="number" inputmode="decimal" ${o.min != null && o.min !== '' ? `min="${o.min}"` : ''} ${max != null ? `max="${max}"` : ''} value="${v ?? ''}" aria-label="${esc(t.name)}">${o.unit ? `<span>${esc(o.unit)}</span>` : ''}</span>`;
  if (f === 'chiffre' || max == null || max - min > 40) return `<div data-nbvfor="${esc(forAttr)}">${num}</div>`;
  const steps = []; for (let k = Math.ceil(min); k <= max; k++) steps.push(k);
  if (f === 'icones') return `<div class="nbicotap" data-nbvfor="${esc(forAttr)}">${steps.filter(k => k > 0).map(k => `<button data-nbvset="${k}" aria-label="${k}">${nbIconSVG(o.icone || 'etoile', (+v || 0) >= k, 20)}</button>`).join('')}</div>`;
  return `<div class="nbformtap" data-nbvfor="${esc(forAttr)}"><span class="nbformpic">${nbNumFormSVG(f, max > min ? ((+v || min) - min) / (max - min) : 0, String(v ?? ''), o.icone, 120, 44)}<span class="nbformhit">${steps.map(k => `<button data-nbvset="${k}" aria-label="${k}" title="${k}"></button>`).join('')}</span></span><span class="nbnumx">${v == null || v === '' ? '' : esc(nbNombreTxt(t, v))}</span></div>`;
}
/* un Choix : ses valeurs, ses nuances (« plus précis »), et « Une valeur, puis Entrée » */
function nbChoixEditHTML(t, tg, forAttr) {
  const v = tg.v, on = id => Array.isArray(v) ? v.includes(id) : v === id, chosen = (t.values || []).filter(x => on(x.id));
  const p = tg.p || [];
  return `<div class="nbchoix" data-nbvfor="${esc(forAttr)}"><div class="famrow">${(t.values || []).map(x => `<button class="famb" data-nbvval="${x.id}" aria-current="${on(x.id)}">${esc(x.label)}</button>`).join('')}</div>
    ${chosen.map(x => nbPrecisRowHTML(x, p, chosen.length > 1)).join('')}
    <label class="field ink" data-ink="line"><input data-nbv="valnew" placeholder="Une valeur, puis Entrée" autocomplete="off" enterkeyhint="done"></label></div>`;
}
/* le formulaire de la note : Choix, Nombre et Moment passent par ici */
const nbTagEditHTML0 = tagEditHTML;
tagEditHTML = function (tg, i) {
  const t = typeById(tg.t); if (!t) return '';
  let ed = null;
  if (t.kind === 'date') ed = nbMomentEditHTML(t, tg.v, 'form');
  else if (t.kind === 'nombre') ed = nbNombreEditHTML(t, tg.v, 'form');
  else if (nbIsChoix(t)) ed = nbChoixEditHTML(t, tg, 'form');
  if (ed == null) return nbTagEditHTML0(tg, i);
  return `<span class="k">${esc(t.name)} <span style="opacity:.6">· ${esc(KINDS[t.kind])}${t.nodeId ? ' · ' + esc((nodeById(t.nodeId) || {}).title || '') : ''}</span></span>${ed}
    <div class="popacts"><button class="popback" data-tagback>← étiquettes</button><span class="popright"><button class="popok soft" data-tagdel="${i}" aria-label="Retirer l’étiquette" title="Retirer l’étiquette">${trashSVG()}</button><button class="popok" data-panel-ok aria-label="Valider" title="Valider">${okSVG()}</button></span></div>`;
};
/* après un changement : le formulaire se redessine ; ailleurs (double-clic), l'appelant donne nbValDone */
function nbValChanged(X, keepFocus) {
  X.n.updatedAt = new Date().toISOString();
  if (X.form) { touchF(); tagRefresh(keepFocus); return; }
  persist();
  if (typeof window.nbValDone === 'function') window.nbValDone(X, keepFocus); else if (typeof nbRerender === 'function') nbRerender();
}
const nbFocusAfter = (f) => setTimeout(() => { const i = document.querySelector(`[data-nbvfor] [data-nbv="${f}"]`); if (i) { i.focus({ preventScroll: true }); } }, 30);
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-nbvset], [data-nbvval], [data-nbvp], [data-nbvj], [data-nbvr], [data-nbvdatedel]'); if (!b) return;
  const X = nbTgFor(b); if (!X) return;
  e.stopPropagation(); e.preventDefault();
  const t = typeById(X.tg.t), d = b.dataset, tg = X.tg;
  if (d.nbvset != null) { const k = +d.nbvset; tg.v = tg.v === k && (t.opts || {}).forme === 'icones' ? k - 1 : k; }
  else if (d.nbvval) {
    const id = d.nbvval;
    if (t.kind === 'multi') {
      const off = (tg.v || []).includes(id);
      tg.v = off ? tg.v.filter(x => x !== id) : [...(tg.v || []), id];
      /* un choix retiré emporte ses nuances (sauf celles d'un autre choix encore posé) */
      if (off && tg.p) { const x = (t.values || []).find(y => y.id === id), rest = (t.values || []).filter(y => tg.v.includes(y.id)); if (x) tg.p = tg.p.filter(dd => !nbPrecisOf(x, dd) || rest.some(y => nbPrecisOf(y, dd))); }
    } else { tg.v = tg.v === id ? null : id; tg.p = []; }
  }
  else if (d.nbvp != null) { const p = tg.p || []; tg.p = p.includes(d.nbvp) ? p.filter(x => x !== d.nbvp) : [...p, d.nbvp]; }
  else if (d.nbvj) { const v = tg.v = { ...(tg.v || {}) }, k = +d.nbvj; v.r = v.r || 'semaine'; v.j = (v.j || []).includes(k) ? v.j.filter(x => x !== k) : [...(v.j || []), k]; if (v.r === 'deux' && !v.d) v.d = nbIsoOf(new Date()); }
  else if (d.nbvr) { const v = tg.v = { ...(tg.v || {}) }; v.r = d.nbvr; if (v.r === 'deux' && !v.d) v.d = nbIsoOf(new Date()); }
  else if (d.nbvdatedel) { const v = tg.v = { ...(tg.v || {}) }; v.dates = (v.dates || []).filter(x => x !== d.nbvdatedel); }
  if (tg.p && !tg.p.length) delete tg.p;
  nbValChanged(X);
}, true);
function nbValInput(el, final) {
  const X = nbTgFor(el); if (!X) return false;
  const t = typeById(X.tg.t), f = el.dataset.nbv, tg = X.tg, s = el.value.trim();
  if (f === 'num') { tg.v = s === '' ? null : +s.replace(',', '.'); if (Number.isNaN(tg.v)) tg.v = null; return final ? (nbValChanged(X), true) : (X.n.updatedAt = new Date().toISOString(), X.form ? touchF() : persist(), true); }
  if (!final) return true;
  if (f === 'd' || f === 'd2') { const v = tg.v = { ...(tg.v || {}) }; if (!s) delete v[f]; else { const x = nbParseJour(s); if (!x) { toast('Une date comme « 12 mars », « demain » ou « lundi ».'); return true; } v[f] = x; if (v.d2 && v.d && v.d2 < v.d) [v.d, v.d2] = [v.d2, v.d]; } }
  else if (f === 't' || f === 't2') { const v = tg.v = { ...(tg.v || {}) }; if (!s) delete v[f]; else { const x = nbParseHeure(s); if (!x) { toast('Une heure comme « 14 h » ou « 9 h 30 ».'); return true; } v[f] = x; } }
  else if (f === 'dateadd') { if (!s) return true; const x = nbParseJour(s); if (!x) { toast('Une date comme « 12 mars » ou « jeudi ».'); return true; } const v = tg.v = { ...(tg.v || {}) }; v.r = 'jours'; v.dates = [...new Set([...(v.dates || []), x])]; nbValChanged(X, 'nbvdateadd'); nbFocusAfter('dateadd'); return true; }
  else if (f === 'valnew') {
    if (!s) return true;
    let v = (t.values || []).find(x => norm(x.label) === norm(s));
    if (!v) { v = { id: uid('tv'), label: s }; if ((t.opts || {}).niveaux) v.num = (t.values || []).length + 1; t.values.push(v); t.updatedAt = new Date().toISOString(); syncType(t); }
    if (t.kind === 'multi') { if (!(tg.v || []).includes(v.id)) tg.v = [...(tg.v || []), v.id]; } else tg.v = v.id;
    nbValChanged(X); nbFocusAfter('valnew'); return true;
  }
  else if (f === 'pnew') {
    if (!s) return true;
    const ids = Array.isArray(tg.v) ? tg.v : tg.v ? [tg.v] : [], vid = el.dataset.nbvpv || ids[ids.length - 1], v = (t.values || []).find(x => x.id === vid); if (!v) return true;
    v.precis = v.precis || []; if (!v.precis.some(x => norm(x) === norm(s))) { v.precis.push(s); t.updatedAt = new Date().toISOString(); syncType(t); }
    const s2 = v.precis.find(x => norm(x) === norm(s)) || s;
    tg.p = [...new Set([...(tg.p || []), s2])];
    nbValChanged(X); setTimeout(() => { const i = document.querySelector(`[data-nbvfor] [data-nbv="pnew"][data-nbvpv="${v.id}"]`); if (i) i.focus({ preventScroll: true }); }, 30); return true;
  }
  else return false;
  nbValChanged(X);
  return true;
}
document.addEventListener('keydown', e => {
  const el = e.target; if (e.key !== 'Enter' || !el.dataset || !el.dataset.nbv) return;
  e.preventDefault(); e.stopPropagation(); el._nbv = el.value; nbValInput(el, true);
}, true);
/* (après Entrée, le champ perd la main quand le pop-up se redessine : son « change » ne doit pas tout refaire une seconde fois) */
document.addEventListener('change', e => { const el = e.target; if (el.dataset && el.dataset.nbv && !['valnew', 'pnew', 'dateadd'].includes(el.dataset.nbv)) { e.stopPropagation(); if (el._nbv === el.value) return; nbValInput(el, true); } }, true);
document.addEventListener('input', e => { const el = e.target; if (el.dataset && el.dataset.nbv === 'num') { e.stopPropagation(); nbValInput(el, false); } }, true);

/* ============ la recherche des étiquettes ============ */
/* Où chercher : les étiquettes valables pour la note (son livre, ses chapitres) ; « les plus utilisées » : sur la page (ou le
   chapitre, sinon le livre) où l'on est. Les Automatiques ne sont jamais proposées. */
function nbTagChain(n) {
  const c = chainOfDest(destOfNote(n)); if (c) return c;
  const pid = state.page && nodeById(state.page), bid = n.bookId || (pid && pid.bookId) || state.book;
  return bid ? { bookId: bid, nodeIds: pid ? pathOf(pid.id).map(x => x.id) : [] } : null;
}
function nbTagPlaceNotes(n) {
  const here = n.pageId || (state.view === 'page' && state.page);
  if (here) return db.notes.filter(x => !x.deleted && x.pageId === here);
  const chap = state.view === 'chap' && state.chap;
  if (chap && typeof nbDescendants === 'function') { const ids = new Set(nbDescendants(nodeById(chap)).map(x => x.id)); return db.notes.filter(x => !x.deleted && ids.has(x.pageId)); }
  const bid = n.bookId || state.book; return db.notes.filter(x => !x.deleted && x.bookId === bid);
}
const nbPropKey = (tid, v, p) => tid + '|' + JSON.stringify(v == null ? null : v) + '|' + (p || []).join('›');
/* les étiquettes les plus posées ici, avec leur valeur (celles que la note porte déjà sont écartées) */
function nbTagTop(n, max = 6) {
  const chain = nbTagChain(n); if (!chain) return [];
  const ok = new Set(typesIn(chain).filter(t => t.kind !== 'auto').map(t => t.id)), mine = new Set((n.tagv || []).map(tg => tg.t));
  const cnt = {};
  const add = (t, v, p) => { const k = nbPropKey(t.id, v, p); (cnt[k] = cnt[k] || { t, v, p, c: 0 }).c++; };
  nbTagPlaceNotes(n).forEach(x => (x.tagv || []).forEach(tg => {
    const t = tg.t && typeById(tg.t); if (!t || !ok.has(t.id) || mine.has(t.id)) return;
    if (t.kind === 'multi') (tg.v || []).forEach(id => add(t, id));
    else if (t.kind === 'lien') (tg.v || []).forEach(r => add(t, r));
    else if (t.kind === 'texte') { const s = (tg.v || []).join(', ').trim(); if (s) add(t, s); }
    else if (t.kind === 'case') add(t, true);
    else if (t.kind === 'date') { /* une date posée ailleurs n'a pas de sens ici */ }
    else if (tg.v != null && tg.v !== '') add(t, tg.v, tg.p);
  }));
  let list = Object.values(cnt).sort((a, b) => b.c - a.c);
  if (list.length < max) typesIn(chain).filter(t => t.kind !== 'auto' && !mine.has(t.id) && !list.some(x => x.t === t)).forEach(t => list.push({ t, v: undefined, c: 0 }));
  return list.slice(0, max).map(x => nbProp(x.t, x.v, x.p, ''));
}
/* une proposition : { t, v (undefined : l'étiquette seule, ses valeurs s'ouvrent), p, name, val, html } */
function nbProp(t, v, p, q) {
  let val = '';
  if (v !== undefined) {
    if (t.kind === 'multi' || t.kind === 'choix') val = nbChoixLabel(t, v) + (p && p.length ? ' › ' + p.join(' › ') : '');
    else if (t.kind === 'lien') val = refTitle(v);
    else if (t.kind === 'texte') val = String(v);
    else if (t.kind === 'case') val = '';
    else if (t.kind === 'date') val = nbMomentTxt(t, v);
    else if (t.kind === 'nombre') val = nbNombreTxt(t, v);
  }
  const u = s => { const qq = norm(q || ''); if (!qq) return esc(s); const i = norm(s).indexOf(qq); return i < 0 ? esc(s) : esc(s.slice(0, i)) + '<u>' + esc(s.slice(i, i + qq.length)) + '</u>' + esc(s.slice(i + qq.length)); };
  const html = `<b class="tgk">${u(t.name)}</b>${val ? `<span class="v">${u(val)}</span>` : ''}`;
  return { t, v, p, name: t.name, val, html, key: nbPropKey(t.id, v, p) };
}
function nbTagSearch(n, q, max = 12) {
  const chain = nbTagChain(n); if (!chain) return [];
  const qq = norm(String(q || '').trim()); if (!qq) return nbTagTop(n);
  const types = typesIn(chain).filter(t => t.kind !== 'auto');
  /* les plus posées sur la page passent en premier */
  const used = {}; nbTagPlaceNotes(n).forEach(x => (x.tagv || []).forEach(tg => { if (tg.t) used[tg.t] = (used[tg.t] || 0) + 1; }));
  types.sort((a, b) => (used[b.id] || 0) - (used[a.id] || 0));
  const out = [], seen = new Set(), mine = new Set((n.tagv || []).flatMap(tg => {
    /* ce que la note porte déjà (un texte, les valeurs d'un Choix à plusieurs valeurs, les liens : un par un) */
    const t = tg.t && typeById(tg.t);
    if (t && t.kind === 'texte') return (tg.v || []).map(x => nbPropKey(tg.t, String(x), null));
    if (t && (t.kind === 'multi' || t.kind === 'lien')) return (tg.v || []).map(x => nbPropKey(tg.t, x, null));
    return [nbPropKey(tg.t, tg.v, tg.p)];
  }));
  const push = pr => { if (seen.has(pr.key) || mine.has(pr.key)) return; seen.add(pr.key); out.push(pr); };
  const jour = nbParseJour(q), num = /^-?\d+([.,]\d+)?$/.test(String(q).trim()) ? +String(q).trim().replace(',', '.') : null;
  if (jour) types.filter(t => t.kind === 'date' && nbGenre(t) !== 'emploi').forEach(t => push(nbProp(t, { d: jour }, null, '')));
  if (num != null) types.filter(t => t.kind === 'nombre').forEach(t => { const o = t.opts || {}; if ((o.min == null || o.min === '' || num >= +o.min) && (o.max == null || o.max === '' || num <= +o.max)) push(nbProp(t, num, null, '')); });
  types.forEach(t => {
    const nameHit = norm(t.name).includes(qq);
    if (nbIsChoix(t)) (t.values || []).forEach(x => {
      if (norm(x.label).includes(qq)) push(nbProp(t, x.id, null, q));
      (x.precis || []).forEach(d => { if (norm(d).includes(qq)) push(nbProp(t, x.id, [d], q)); });
    });
    if (t.kind === 'texte') { const vs = new Set(); db.notes.forEach(x => !x.deleted && (x.tagv || []).forEach(tg => { if (tg.t === t.id) (tg.v || []).forEach(s => { if (s && norm(s).includes(qq)) vs.add(String(s)); }); })); [...vs].slice(0, 4).forEach(s => push(nbProp(t, s, null, q))); }
    if (t.kind === 'case' && nameHit) push(nbProp(t, true, null, q));
    else if (nameHit) push(nbProp(t, undefined, null, q));
  });
  /* le nom d'une page : les étiquettes Lien vers cette page */
  const links = types.filter(t => t.kind === 'lien');
  if (links.length) db.nodes.filter(p => p.kind === 'page' && !p.deleted && p.bookId === chain.bookId && norm(p.title || '').includes(qq)).slice(0, 4)
    .forEach(p => links.forEach(t => push(nbProp(t, { k: 'page', id: p.id }, null, q))));
  return out.slice(0, max);
}
/* poser une proposition sur la note ; rend false si l'étiquette n'a pas de valeur (à l'appelant d'ouvrir ses valeurs) */
function nbTagApply(n, pr) {
  const t = pr.t; n.tagv = n.tagv || [];
  let tg = n.tagv.find(x => x.t === t.id);
  if (!tg) { tg = { t: t.id, v: emptyValue(t) }; n.tagv.push(tg); }
  if (pr.v === undefined) { n.updatedAt = new Date().toISOString(); return false; }
  if (t.kind === 'multi') { if (!(tg.v || []).includes(pr.v)) tg.v = [...(tg.v || []), pr.v]; }
  else if (t.kind === 'lien') { tg.v = tg.v || []; if (!tg.v.some(r => r.k === pr.v.k && r.id === pr.v.id)) tg.v.push(pr.v); }
  else if (t.kind === 'texte') tg.v = [pr.v];
  else tg.v = JSON.parse(JSON.stringify(pr.v));
  if (pr.p && pr.p.length) tg.p = pr.p.slice(); else if (nbIsChoix(t) && t.kind === 'choix') delete tg.p;
  n.updatedAt = new Date().toISOString();
  return true;
}
/* « + Créer l'étiquette « … » » : un Choix, tout de suite, au niveau du livre ; posé sur la note */
function nbTagCreate(n, name) {
  const chain = nbTagChain(n); if (!chain) return null;
  name = String(name || '').trim(); if (!name) return null;
  const same = typesIn(chain).find(t => norm(t.name) === norm(name));
  const t = same || newType(name, 'choix', chain.bookId, null, {}, []);
  n.tagv = n.tagv || []; if (!n.tagv.some(x => x.t === t.id)) n.tagv.push({ t: t.id, v: emptyValue(t) });
  n.updatedAt = new Date().toISOString();
  return t;
}
/* la liste HTML des propositions (attr sur chaque ligne = son rang dans NB_PROPS[key]) */
const NB_PROPS = {};
function nbPropsHTML(key, props, q, o = {}) {
  NB_PROPS[key] = props;
  if (!props.length) return q && String(q).trim() ? `<p class="hint nbrien">Rien trouvé</p><button type="button" class="nbpropnew" data-nbpropnew="${esc(key)}">+ Créer l’étiquette « ${esc(String(q).trim())} »</button>` : '';
  return props.map((pr, i) => `<button type="button" class="nbprop${o.row ? ' row' : ''}" data-nbprop="${esc(key)}:${i}">${pr.html}</button>`).join('');
}

/* ============ l'allure ============ */
document.head.insertAdjacentHTML('beforeend', `<style id="nb-sortes">
.nbicos { display: inline-flex; gap: 1px; vertical-align: -2px; }
.nbnumv { display: inline-flex; align-items: center; gap: 5px; vertical-align: middle; }
.nbnumx { font-size: .92em; }
.nbmoment, .nbchoix { display: grid; gap: 8px; }
.nbmd { font: inherit; font-size: 15px; background: none; border: 0; border-bottom: 1px solid var(--ink-35, currentColor); color: inherit; padding: 2px 2px; min-width: 0; width: 9.5em; }
.nbmd.h { width: 5em; }
.nbarrow { opacity: .55; }
.nbjours { display: flex; gap: 4px; }
.nbjour { width: 28px; height: 28px; border-radius: 50%; font-size: 13px; opacity: .5; border: 1px solid transparent; }
.nbjour.on { opacity: 1; border-color: currentColor; }
/* 0.7.1 : une valeur longue (plusieurs choix et leurs nuances) va à la ligne au lieu de sortir de la note */
.note .tgl > span { white-space: normal; max-width: 100%; overflow-wrap: anywhere; }
.nbcasetag { padding: 0; line-height: 0; vertical-align: -3px; margin-left: 1px; }
.nbcasetag .nbcase, .nbcasetag .nbcase svg { width: 15px; height: 15px; }
.nbprecis { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 10px; padding-left: 14px; }
.nbprecis .nbmd { width: 8em; font-size: 14px; }
.nbicotap { display: flex; gap: 4px; }
.nbicotap button { padding: 3px; }
.nbformtap { display: flex; align-items: center; gap: 12px; }
.nbformpic { position: relative; display: inline-block; }
.nbformhit { position: absolute; inset: 0; display: flex; }
.nbformhit button { flex: 1; min-width: 0; padding: 0; }
.nbprop { display: flex; align-items: baseline; gap: 8px; text-align: left; padding: 4px 6px; border-radius: 5px; font-size: 14px; line-height: 1.3; }
.nbprop .tgk { font-family: var(--f-mono); font-size: 10px; letter-spacing: .08em; text-transform: uppercase; opacity: .6; font-weight: 400; }
.nbprop .tgk::after { content: ' ·'; }
.nbprop:hover { background: color-mix(in srgb, var(--ink) 7%, transparent); }
.nbprop.row { background: color-mix(in srgb, currentColor 7%, transparent); }
.nbprop u { text-underline-offset: 3px; text-decoration-thickness: 1px; }
.nbrien { margin: 2px 6px; }
.nbpropnew { text-align: left; padding: 4px 6px; font-size: 14px; font-style: italic; }
/* le pop-up léger d'une condition (règles, modules) : par-dessus la fenêtre */
#app .pop.nbpop .nbpopin { -webkit-mask-image: none; mask-image: none; }
.nbsub { position: fixed; z-index: 260; display: grid; gap: 8px; align-content: start; width: min(340px, calc(100vw - 16px)); padding: 12px 14px 14px; border-radius: 9px; box-shadow: 0 12px 34px rgba(0,0,0,.38); overflow: auto; overscroll-behavior: contain; }
.nbsub.surface { background: color-mix(in srgb, var(--paper) 90%, var(--ink)); }
.nbsub .famrow { max-width: none; }
.nbcquoi .nbselb { padding: 4px 10px; }
.nbcsep { border: 0; border-top: 1px solid var(--ink-18, rgba(127,127,127,.3)); margin: 4px 0 2px; width: 100%; }
.nbtiroir { display: grid; gap: 5px; }
</style>`);
