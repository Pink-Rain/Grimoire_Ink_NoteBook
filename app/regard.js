/* Grimoire Ink Notebook — le regard : une seule façon de dire « quelles notes » (chargé après organiser.js).
   Il sert aux règles des pages (liées, miroir) et aux modules des tableaux de bord.

   Une condition c = { k, tag, op, val, val2, n, precis } :
   - k (le sujet) : 'tag' (une étiquette, tag = id de son type ; par défaut) | 'type' (val = la sorte de note) | 'fav'
     | 'modif' (op 'ilya' | 'derniers', n jours) | 'ouvert' (pas rouverte depuis n jours, sur cet appareil) | 'image' | 'cite' ;
   - op selon la sorte d'étiquette (nbOpsOf) ; val (une valeur, ou une liste : « est l'une de ») ; val2 (« entre … et … ») ;
     n : un nombre de jours (dates qui glissent) ; precis : un « plus précis » d'Échelle.
   Un regard = trois tiroirs : { tiroirs: { toutes: [c…], une: [c…], aucune: [c…] } } (et, ou, sauf ; jamais de groupe dans un groupe).
   Les anciens regards (une seule condition posée à plat, avec « sauf ») restent lisibles : nbR() les range dans les tiroirs.
   Une règle de page = un regard + { mode: 'lie' | 'miroir' | 'reflet', scope, reste, attente, depuis, page } :
   - liée : scope 'soeurs' | id d'un chapitre au-dessus | 'livre' ; reste = « tout ce qui ne va ailleurs » ;
     attente = l'aperçu n'a pas encore été accepté ; depuis = seulement les notes modifiées après cette date ;
   - miroir : scope 'parent' | 'livre' | 'tous' ;
   - reflet : page = la page dont celle-ci montre les notes (ce qu'on y écrit va là-bas).
   page.vue (Réglages de la page, pages.js) : repos, arrivee… (utilisés ici par nbRehome). */
/* global db, state, settings, persist, render, toast, esc, $, $$, view, typeById, nodeById, bookById, pagesOf, notesOf, pathOf,
   children, touch, kindOf, GNAME, GENRES, echLabel, refTitle, nbPopOpen, nbPopFill, nbPop, nbDescendants, nbRerender, plural,
   applyStyleTo, styleById, openForm */

/* ============ les sujets et les conditions ============ */
const NB_DATE_OPS = [['passe', 'Passé'], ['auj', 'Aujourd’hui'], ['avenir', 'À venir'], ['semaine', 'Cette semaine'], ['mois', 'Ce mois-ci'],
  ['annee', 'Cette année'], ['prochains', 'Les N prochains jours'], ['derniers', 'Les N derniers jours'], ['ilya', 'Il y a plus de N jours'],
  ['entre', 'Entre deux dates'], ['jour', 'Tombe un…'], ['matin', 'Le matin'], ['apm', 'L’après-midi'], ['soir', 'Le soir'],
  ['cejour', 'Ce jour-là, les années passées'], ['moisla', 'Ce mois-là, les années passées'], ['sansdate', 'Sans date']];
const NB_N_OPS = ['prochains', 'derniers', 'ilya'];
const NB_JOURS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];
const NB_SUJETS = [['type', 'Type de note'], ['fav', 'Favorite'], ['image', 'Avec une image'], ['modif', 'Modifiée'], ['ouvert', 'Rouverte'], ['cite', 'Citée ici']];
function nbOpsOf(c) {
  const k = c.k || 'tag';
  if (k === 'modif') return [['ilya', 'Pas depuis N jours'], ['derniers', 'Ces N derniers jours']];
  if (k === 'ouvert') return [['ilya', 'Pas depuis N jours']];
  if (k !== 'tag') return [];
  const t = typeById(c.tag); if (!t) return [];
  const o = t.opts || {};
  switch (t.kind) {
    case 'case': return [['coche', 'Cochée'], ['pascoche', 'Pas cochée']];
    case 'date': case 'auto': return [...NB_DATE_OPS, ...(o.mode === 'jours' ? [['encours', 'En cours aujourd’hui']] : [])];
    case 'nombre': return [['plus', 'Plus de'], ['moins', 'Moins de'], ['entre', 'Entre'], ['egal', 'Égal à'], ['vide', 'Vide']];
    case 'note': return [['plus', 'Plus de'], ['moins', 'Moins de'], ['entre', 'Entre'], ['egal', 'Égal à'], ['pasnote', 'Pas notée']];
    case 'echelle': return [['niv', 'Est l’un de'], ['vide', 'Vide']];
    case 'texte': return [['contient', 'Contient'], ['commence', 'Commence par'], ['exact', 'Est exactement'], ['nom', 'Contient le nom de cet endroit'], ['vide', 'Est vide']];
    case 'choix': return [['eq', 'Est l’un de'], ['nom', 'Est le nom de cet endroit'], ['vide', 'Vide']];
    case 'multi': return [['eq', 'Contient l’un de'], ['toutes', 'Contient tous'], ['nom', 'Contient le nom de cet endroit'], ['vide', 'Vide']];
    case 'lien': return [['lie', 'Liée à'], ['liechap', 'Liée à ce chapitre'], ['a', 'A un lien'], ['sanslien', 'Aucun lien']];
    default: return [['a', 'La porte']];
  }
}
const nbVals = c => Array.isArray(c.val) ? c.val : c.val != null && c.val !== '' ? [c.val] : [];
const nbCondReady = c => !!c && ((c.k && c.k !== 'tag') ? (c.k !== 'type' || !!c.val) : !!typeById(c.tag));

/* ============ les dates ============ */
const nbDay = d => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
const nbISO = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const nbParseDay = s => { const [y, m, d] = String(s || '').split('-').map(Number); return y ? new Date(y, (m || 1) - 1, d || 1) : null; };
function nbDateOf(n, t, tg) {
  if (t.kind === 'auto') return new Date(((t.opts || {}).auto === 'modifie' ? n.updatedAt : n.createdAt));
  const v = tg && tg.v; return v && v.d ? nbParseDay(v.d) : null;
}
function nbHourOf(n, t, tg) {
  if (t.kind === 'auto') return new Date(((t.opts || {}).auto === 'modifie' ? n.updatedAt : n.createdAt)).getHours();
  const s = tg && tg.v && tg.v.t; return s ? +String(s).split(':')[0] : null;
}
function nbDateIn(dt, op, N, c) {
  if (op === 'sansdate') return !dt;
  if (!dt) return false;
  const today = nbDay(new Date()), day = nbDay(dt), j = Math.round((day - today) / 864e5), n = N == null || N === '' ? 7 : +N;
  switch (op) {
    case 'passe': return j < 0;
    case 'auj': return j === 0;
    case 'avenir': return j > 0;
    case 'semaine': { const lun = new Date(today); lun.setDate(today.getDate() - ((today.getDay() + 6) % 7)); const dim = new Date(lun); dim.setDate(lun.getDate() + 6); return day >= lun && day <= dim; }
    case 'mois': return day.getFullYear() === today.getFullYear() && day.getMonth() === today.getMonth();
    case 'annee': return day.getFullYear() === today.getFullYear();
    case 'prochains': return j >= 0 && j <= n;
    case 'derniers': return j <= 0 && j >= -n;
    case 'ilya': return j < -n;
    case 'cejour': return day.getFullYear() < today.getFullYear() && day.getMonth() === today.getMonth() && day.getDate() === today.getDate();
    case 'moisla': return day.getFullYear() < today.getFullYear() && day.getMonth() === today.getMonth();
    case 'entre': { const a = nbParseDay(c && c.val), b = nbParseDay(c && c.val2); return (!a || day >= a) && (!b || day <= b) && !!(a || b); }
    case 'jour': return ((day.getDay() + 6) % 7) + 1 === +((c && c.val) || 1);
  }
  return false;
}

/* ============ ce qui reste sur l'appareil : les notes rouvertes, les pages visitées ============ */
function nbLocal(key) { try { return JSON.parse(localStorage.getItem(key) || '{}'); } catch (e) { return {}; } }
function nbLocalSet(key, id) { try { const o = nbLocal(key); o[id] = Date.now(); localStorage.setItem(key, JSON.stringify(o)); } catch (e) { } }
const nbOpenForm0 = openForm;
openForm = function (id) {
  if (id) {
    nbLocalSet('nb-ouvertes', id);
    const n = db.notes.find(x => x.id === id); if (n && n.until && !n.nbBack && n.until <= nbISO(new Date())) { n.nbBack = true; persist(); }
  }
  return nbOpenForm0.apply(this, arguments);
};

/* ============ une note suit-elle la condition ? ============ */
/* « ici » : une page ; un chapitre = ses pages ; un livre = lui et ses pages (cite, liechap) ; son nom (nom) */
function nbHere(ctx) {
  const ids = new Set(); if (!ctx) return ids;
  if (ctx.page) { ids.add(ctx.page.id); }
  if (ctx.node) nbDescendants(ctx.node).forEach(x => ids.add(x.id));
  if (ctx.book) { ids.add(ctx.book.id); pagesOf(ctx.book.id).forEach(p => ids.add(p.id)); }
  return ids;
}
function nbChapIds(ctx) {   /* « ce chapitre » : celui de la page, ou l'endroit lui-même */
  if (!ctx) return new Set();
  if (ctx.page) { const par = nodeById(ctx.page.parentId); return par ? new Set([par.id, ...nbDescendants(par).map(x => x.id)]) : new Set(pagesOf(ctx.page.bookId).filter(p => !p.parentId).map(p => p.id)); }
  return nbHere(ctx);
}
const nbCtxName = ctx => String((ctx && ((ctx.page && ctx.page.title) || (ctx.node && ctx.node.title) || (ctx.book && ctx.book.title))) || '').trim().toLowerCase();
function nbTest(n, c, ctx) {
  const k = c.k || 'tag';
  if (k === 'type') return kindOf(n) === c.val;
  if (k === 'fav') return !!n.fav;
  if (k === 'image') { const b = n.blocks[0] || {}; return b.t === 'image' ? !!b.src : b.t === 'gallery' ? (b.items || []).some(x => x.k === 'image' || x.src) : /<img\b/.test(b.html || ''); }
  if (k === 'modif') return nbDateIn(new Date(n.updatedAt), c.op || 'ilya', c.n);
  if (k === 'ouvert') { const t = nbLocal('nb-ouvertes')[n.id]; return nbDateIn(new Date(t || n.createdAt), 'ilya', c.n); }
  if (k === 'cite') { const here = ctx && (ctx.ids || (ctx.ids = nbHere(ctx))); return !!here && nbRefs(n).some(r => (r.k === 'page' || r.k === 'book') && here.has(r.id)); }
  const t = typeById(c.tag); if (!t) return false;
  const tg = (n.tagv || []).find(x => x.t === c.tag), v = tg ? tg.v : null, vals = nbVals(c);
  const empty = v == null || v === '' || (Array.isArray(v) && !v.length) || (t.kind === 'date' && !(v || {}).d && !(v || {}).t) || (t.kind === 'echelle' && !(v || {}).n);
  const op = c.op || (t.kind === 'choix' || t.kind === 'multi' ? 'eq' : 'a');
  const txt = () => (Array.isArray(v) ? v.join(' ') : String(v == null ? '' : v)).toLowerCase();
  const lab = id => (((t.values || []).find(x => x.id === id) || {}).label || '').trim().toLowerCase();
  switch (op) {
    case 'eq': if (!tg || empty) return false; if (!vals.length) return true; return Array.isArray(v) ? vals.some(x => v.includes(x)) : vals.includes(v);
    case 'toutes': return !empty && Array.isArray(v) && vals.length > 0 && vals.every(x => v.includes(x));
    case 'nom': { const nm = nbCtxName(ctx); if (!nm || empty) return false; if (t.kind === 'texte') return txt().includes(nm); return (Array.isArray(v) ? v : [v]).some(id => lab(id) === nm); }
    case 'vide': case 'pasnote': case 'sanslien': return empty;
    case 'coche': return !!(tg && v);
    case 'pascoche': return !!tg && !v;
    case 'encours': { if (!tg || empty) return false; const a = nbParseDay(v.d), b = nbParseDay(v.d2) || a, d = nbDay(new Date()); return !!a && a <= d && d <= b; }
    case 'plus': return !empty && c.val != null && c.val !== '' && +v > +c.val;
    case 'moins': return !empty && c.val != null && c.val !== '' && +v < +c.val;
    case 'egal': return !empty && c.val != null && c.val !== '' && +v === +c.val;
    case 'min': return !empty && +v >= +(c.val || 1);   /* (anciennes règles : « au moins ») */
    case 'neq': return !empty && +v === +c.val;
    case 'emin': return !empty && +v.n >= +(c.val || 1);
    case 'eeq': return !empty && +v.n === +(c.val || 1);
    case 'niv': return !empty && (!vals.length || vals.map(Number).includes(+v.n)) && (!c.precis || (v.d || []).includes(c.precis));
    case 'contient': return !empty && !!c.val && txt().includes(String(c.val).toLowerCase());
    case 'commence': return !empty && !!c.val && txt().startsWith(String(c.val).toLowerCase());
    case 'exact': return !empty && !!c.val && txt().trim() === String(c.val).trim().toLowerCase();
    case 'lie': return !empty && !!c.val && v.some(r => r.k === c.val.k && r.id === c.val.id);
    case 'liechap': { if (empty) return false; const ids = nbChapIds(ctx); return v.some(r => ids.has(r.id)); }
    case 'a': return !!tg && !empty;
    case 'matin': case 'apm': case 'soir': { if (t.kind !== 'auto' && !tg) return false; const h = nbHourOf(n, t, tg); if (h == null) return false; return op === 'matin' ? h >= 5 && h < 12 : op === 'apm' ? h >= 12 && h < 18 : h >= 18 || h < 5; }
    case 'entre':
      if (t.kind === 'nombre' || t.kind === 'note') return !empty && (c.val == null || c.val === '' || +v >= +c.val) && (c.val2 == null || c.val2 === '' || +v <= +c.val2);
      if (t.kind !== 'auto' && !tg) return false; return nbDateIn(nbDateOf(n, t, tg), 'entre', c.n, c);
    default:
      if (NB_DATE_OPS.some(x => x[0] === op)) { if (t.kind !== 'auto' && !tg) return op === 'sansdate'; return nbDateIn(nbDateOf(n, t, tg), op, c.n, c); }
      return !!tg && !empty;
  }
}
const nbRefs = n => (n.tagv || []).flatMap(tg => { const t = tg.t && typeById(tg.t); return t && t.kind === 'lien' ? (tg.v || []) : []; });
/* une seule condition (anciennes règles : « sauf » posé sur la condition) */
function nbMatches(n, c, ctx) { if (!nbCondReady(c)) return false; const r = nbTest(n, c, ctx); return c.sauf ? !r : r; }

/* ============ les trois tiroirs ============ */
const NB_TIROIRS = [['toutes', 'Toutes celles-ci'], ['une', 'Au moins une de celles-là'], ['aucune', 'Aucune de celles-ci']];
const NB_LEGACY = ['k', 'tag', 'op', 'val', 'val2', 'n', 'sauf', 'precis'];
function nbR(obj) {
  if (!obj) return { toutes: [], une: [], aucune: [] };
  if (obj.tiroirs) return obj.tiroirs;
  if (!nbCondReady(obj)) return { toutes: [], une: [], aucune: [] };
  const c = {}; NB_LEGACY.forEach(f => { if (obj[f] !== undefined && f !== 'sauf') c[f] = obj[f]; });
  return obj.sauf ? { toutes: [], une: [], aucune: [c] } : { toutes: [c], une: [], aucune: [] };
}
/* on passe un ancien regard dans les tiroirs (au moment de le modifier) */
function nbEnsureT(obj) { if (!obj.tiroirs) { obj.tiroirs = JSON.parse(JSON.stringify(nbR(obj))); NB_LEGACY.forEach(f => delete obj[f]); } return obj.tiroirs; }
const nbAllConds = obj => { const R = nbR(obj); return [...R.toutes, ...R.une, ...R.aucune].filter(nbCondReady); };
const nbReadyR = obj => !!obj && (!!obj.reste || nbAllConds(obj).length > 0);
function nbMatchR(n, obj, ctx) {
  const R = nbR(obj), T = R.toutes.filter(nbCondReady), U = R.une.filter(nbCondReady), A = R.aucune.filter(nbCondReady);
  return T.every(c => nbTest(n, c, ctx)) && (!U.length || U.some(c => nbTest(n, c, ctx))) && !A.some(c => nbTest(n, c, ctx));
}

/* ============ la phrase : la même dans le pop-up et sous le titre ============ */
function nbCondX(c) {   /* « où Statut est Fait », « qui sont favorites »… (toujours après « les notes … ») */
  const k = c.k || 'tag', N = c.n == null || c.n === '' ? 7 : c.n;
  if (k === 'type') return c.val ? `qui sont des « ${GNAME[c.val] || c.val} »` : 'd’un type à choisir';
  if (k === 'fav') return 'qui sont favorites';
  if (k === 'image') return 'qui ont une image';
  if (k === 'modif') return (c.op || 'ilya') === 'ilya' ? `qui n’ont pas été modifiées depuis ${N} jours` : `modifiées ces ${N} derniers jours`;
  if (k === 'ouvert') return `qui n’ont pas été rouvertes depuis ${N} jours`;
  if (k === 'cite') return 'qui citent cet endroit (étiquette Lien)';
  const t = typeById(c.tag); if (!t) return 'qui… (choisis une étiquette)';
  const nm = `« ${t.name} »`, o = t.opts || {}, op = c.op || (nbOpsOf(c)[0] || [])[0], u = o.unit ? ' ' + o.unit : '';
  const labels = () => nbVals(c).map(id => '« ' + (((t.values || []).find(x => x.id === id) || {}).label || '…') + ' »');
  const ou = a => a.length > 1 ? a.slice(0, -1).join(', ') + ' ou ' + a[a.length - 1] : a[0] || '';
  const et = a => a.length > 1 ? a.slice(0, -1).join(', ') + ' et ' + a[a.length - 1] : a[0] || '';
  const fd = s => s ? new Date(s + 'T12:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }) : '…';
  switch (op) {
    case 'eq': return nbVals(c).length ? `où ${nm} ${t.kind === 'multi' ? 'contient' : 'est'} ${ou(labels())}` : `qui portent ${nm}`;
    case 'toutes': return `où ${nm} contient ${et(labels())}`;
    case 'nom': return t.kind === 'texte' ? `où ${nm} contient le nom de cet endroit` : `où ${nm} est le nom de cet endroit`;
    case 'vide': return `où ${nm} est vide`;
    case 'pasnote': return `qui ne sont pas notées (${nm})`;
    case 'sanslien': return `sans aucun lien (${nm})`;
    case 'coche': return `où ${nm} est cochée`;
    case 'pascoche': return `où ${nm} n’est pas cochée`;
    case 'sansdate': return `qui n’ont pas de ${nm}`;
    case 'plus': case 'min': return `où ${nm} vaut ${op === 'min' ? 'au moins' : 'plus de'} ${c.val ?? '…'}${u}`;
    case 'moins': return `où ${nm} vaut moins de ${c.val ?? '…'}${u}`;
    case 'egal': case 'neq': return `où ${nm} vaut ${c.val ?? '…'}${u}`;
    case 'emin': return `où ${nm} est au moins « ${echLabel(o, +c.val || 1)} »`;
    case 'eeq': return `où ${nm} est « ${echLabel(o, +c.val || 1)} »`;
    case 'niv': { const ls = nbVals(c).map(x => '« ' + echLabel(o, +x) + ' »'); return `où ${nm} est ${ls.length ? ou(ls) : 'rempli'}${c.precis ? `, plus précisément « ${c.precis} »` : ''}`; }
    case 'contient': return `où ${nm} contient « ${c.val || '…'} »`;
    case 'commence': return `où ${nm} commence par « ${c.val || '…'} »`;
    case 'exact': return `où ${nm} est exactement « ${c.val || '…'} »`;
    case 'lie': return c.val ? `liées à « ${refTitle(c.val)} »` : `liées à… (choisis)`;
    case 'liechap': return `liées à quelque chose de ce chapitre`;
    case 'a': return `qui portent ${nm}`;
    case 'matin': return `où ${nm} tombe le matin`;
    case 'apm': return `où ${nm} tombe l’après-midi`;
    case 'soir': return `où ${nm} tombe le soir`;
    case 'jour': return `où ${nm} tombe un ${NB_JOURS[(+c.val || 1) - 1]}`;
    case 'entre': return t.kind === 'nombre' || t.kind === 'note' ? `où ${nm} vaut entre ${c.val ?? '…'} et ${c.val2 ?? '…'}${u}` : `où ${nm} tombe entre le ${fd(c.val)} et le ${fd(c.val2)}`;
    default: {
      const dd = { passe: 'est passée', auj: 'est aujourd’hui', avenir: 'est à venir', semaine: 'tombe cette semaine', mois: 'tombe ce mois-ci', annee: 'tombe cette année',
        prochains: `tombe dans les ${N} prochains jours`, derniers: `tombe dans les ${N} derniers jours`, ilya: `date d’il y a plus de ${N} jours`,
        cejour: 'tombe ce jour-là, une année passée', moisla: 'tombe ce mois-là, une année passée', encours: 'est en cours aujourd’hui' };
      return dd[op] ? `où ${nm} ${dd[op]}` : `qui portent ${nm}`;
    }
  }
}
/* le nom court d'une condition (titre d'un module, puces des tiroirs) */
function nbCondShort(c) {
  if (!nbCondReady(c)) return 'à choisir';
  const k = c.k || 'tag', N = c.n == null || c.n === '' ? 7 : c.n;
  if (k === 'type') return GNAME[c.val] || 'Type';
  if (k === 'fav') return 'Favorites';
  if (k === 'image') return 'Avec une image';
  if (k === 'modif') return (c.op || 'ilya') === 'ilya' ? `Pas modifiées depuis ${N} j` : `Modifiées ces ${N} j`;
  if (k === 'ouvert') return `Pas rouvertes depuis ${N} j`;
  if (k === 'cite') return 'Citées ici';
  const t = typeById(c.tag), o = t.opts || {}, op = c.op || (nbOpsOf(c)[0] || [])[0];
  const lab = id => ((t.values || []).find(x => x.id === id) || {}).label || '…';
  const val = op === 'eq' || op === 'toutes' ? nbVals(c).map(lab).join(op === 'toutes' ? ' + ' : ', ') : op === 'niv' ? nbVals(c).map(x => echLabel(o, +x)).join(', ') + (c.precis ? ' · ' + c.precis : '')
    : op === 'plus' ? '> ' + (c.val ?? '…') : op === 'moins' ? '< ' + (c.val ?? '…') : op === 'egal' || op === 'neq' ? '= ' + (c.val ?? '…') : op === 'min' ? '≥ ' + (c.val || 1)
      : op === 'entre' ? (t.kind === 'nombre' || t.kind === 'note' ? `${c.val ?? '…'} à ${c.val2 ?? '…'}` : 'entre deux dates') : op === 'emin' ? '≥ ' + echLabel(o, +c.val || 1) : op === 'eeq' ? echLabel(o, +c.val || 1)
        : op === 'contient' || op === 'commence' || op === 'exact' ? '« ' + (c.val || '…') + ' »' : op === 'lie' ? (c.val ? refTitle(c.val) : '') : op === 'jour' ? NB_JOURS[(+c.val || 1) - 1] : op === 'a' ? ''
          : ((nbOpsOf(c).find(x => x[0] === op) || [, ''])[1] || '').replace('N ', N + ' ').toLowerCase();
  return t.name + (val ? ' · ' + val : '');
}
/* la phrase entière : lead + les tiroirs (« et », « soit … soit », « sauf ») */
function nbPhraseR(lead, obj) {
  const R = nbR(obj), T = R.toutes.filter(nbCondReady).map(nbCondX), U = R.une.filter(nbCondReady).map(nbCondX), A = R.aucune.filter(nbCondReady).map(nbCondX);
  if (!T.length && !U.length && !A.length) return lead;
  let s = lead;
  if (T.length) s += ' ' + T.join(' et ');
  if (U.length) s += (T.length ? ', et ' : ' ') + (U.length > 1 ? 'soit ' + U.join(', soit ') : U[0]);
  if (A.length) s += ', sauf celles ' + A.join(' ou celles ');
  return s;
}
const nbPhrase = nbPhraseR;
function nbShortR(obj) {
  const cs = nbAllConds(obj); if (!cs.length) return 'Des notes';
  const R = nbR(obj), first = R.toutes.find(nbCondReady) || R.une.find(nbCondReady);
  return first ? nbCondShort(first) + (cs.length > 1 ? ' …' : '') : 'Sauf : ' + nbCondShort(R.aucune.find(nbCondReady)) + (cs.length > 1 ? ' …' : '');
}
function nbRuleLead(pg) {
  const r = pg.rule || {};
  if (r.mode === 'miroir') return 'Montre aussi les notes ' + ({ livre: 'de tout le livre', tous: 'de tous les livres' }[r.scope] || 'de ce chapitre');
  const sc = r.scope || 'soeurs', ch = sc !== 'soeurs' && sc !== 'livre' && nodeById(sc);
  return 'Reçoit les notes ' + (sc === 'livre' ? 'de tout le livre' : ch ? `de tout « ${ch.title || 'Chapitre sans nom'} »` : 'de ses pages sœurs');
}
function nbRuleText(pg) {
  const r = pg.rule; if (!r || !r.mode) return '';
  if (r.mode === 'reflet') { const t = nodeById(r.page); return t && !t.deleted ? `Reflet de « ${t.title || 'Page sans nom'} » : ses notes sont ici aussi.` : ''; }
  if (r.mode === 'lie' && r.reste) return 'Reçoit les notes de ses pages sœurs qui ne vont sur aucune autre.';
  return nbReadyR(r) ? nbPhraseR(nbRuleLead(pg), r) + '.' : '';
}

/* ============ le pop-up qui construit la phrase (règles et modules) ============ */
const nbFamR = (rows, attr, cur) => `<div class="famrow">${rows.map(([v, l]) => `<button class="famb" ${attr}="${esc(v)}" aria-current="${cur(v)}">${esc(l)}</button>`).join('')}</div>`;
/* une condition : at = { b: le livre, types: les étiquettes proposées, here: vrai si « citée ici » a un sens } */
function nbCondHTML(c, at) {
  const k = c.k || 'tag', t = k === 'tag' && typeById(c.tag), fam = nbFamR, vals = nbVals(c);
  let h = `<span class="k2">Quoi</span>${fam(at.types.map(x => ['tag:' + x.id, x.name]), 'data-nbck', v => v === 'tag:' + c.tag && k === 'tag')}
    ${fam(NB_SUJETS.filter(([s]) => s !== 'cite' || at.here), 'data-nbck', v => v === k && !!c.k)}`;
  if (!at.types.length) h += `<p class="hint">Aucune étiquette ici pour l’instant (Atelier › Étiquettes).</p>`;
  if (k === 'type' && c.k) h += `<span class="k2">Le type</span>${fam(GENRES, 'data-nbcval', v => v === c.val)}`;
  const ops = nbOpsOf(c), op = c.op || (ops[0] || [])[0];
  if (ops.length > 1) h += `<span class="k2">Condition</span>${fam(ops.map(([v, l]) => [v, l.replace('N ', (c.n ?? 7) + ' ')]), 'data-nbcop', v => v === op)}`;
  if (NB_N_OPS.includes(op)) h += `<label class="field ink nbcn" data-ink="line"><input data-nbcn type="number" min="0" inputmode="numeric" value="${c.n ?? 7}"> <span class="k2">jours</span></label>`;
  if (t) {
    const o = t.opts || {};
    if ((t.kind === 'choix' || t.kind === 'multi') && (op === 'eq' || op === 'toutes')) h += `<span class="k2">${op === 'toutes' ? 'Toutes ces valeurs' : 'L’une de ces valeurs'}</span><div class="famrow">${(t.values || []).map(v => `<button class="famb" data-nbcmulti="${v.id}" aria-current="${vals.includes(v.id)}">${esc(v.label)}</button>`).join('')}</div>`;
    if (t.kind === 'echelle' && op === 'niv') {
      const L = Math.max(2, +o.levels || 5);
      h += `<span class="k2">L’un de ces niveaux</span><div class="famrow">${Array.from({ length: L }, (_, i) => `<button class="famb" data-nbcmulti="${i + 1}" aria-current="${vals.map(Number).includes(i + 1)}">${esc(echLabel(o, i + 1))}</button>`).join('')}</div>`;
      const dets = [...new Set(vals.flatMap(x => (o.details || [])[+x - 1] || []))];
      if (dets.length) h += `<span class="k2">Plus précis</span>${fam([['', 'Peu importe'], ...dets.map(d => [d, d])], 'data-nbcprecis', v => v === (c.precis || ''))}`;
    }
    if (['plus', 'moins', 'egal'].includes(op)) h += `<label class="field ink" data-ink="line"><input data-nbcnum="val" type="number" inputmode="decimal" value="${c.val ?? ''}" placeholder="Nombre"></label>`;
    if (op === 'entre' && (t.kind === 'nombre' || t.kind === 'note')) h += `<div class="nbentre"><label class="field ink" data-ink="line"><input data-nbcnum="val" type="number" inputmode="decimal" value="${c.val ?? ''}" placeholder="De"></label><label class="field ink" data-ink="line"><input data-nbcnum="val2" type="number" inputmode="decimal" value="${c.val2 ?? ''}" placeholder="À"></label></div>`;
    if (op === 'entre' && (t.kind === 'date' || t.kind === 'auto')) h += `<div class="nbentre nbdates"><input data-nbcdate="val" type="date" value="${esc(c.val || '')}"> → <input data-nbcdate="val2" type="date" value="${esc(c.val2 || '')}"></div>`;
    if (op === 'jour') h += fam(NB_JOURS.map((j, i) => [String(i + 1), j]), 'data-nbcval', v => +v === +(c.val || 1));
    if (['contient', 'commence', 'exact'].includes(op)) h += `<label class="field ink" data-ink="line"><input data-nbctxt value="${esc(c.val || '')}" placeholder="Un mot" autocomplete="off"></label>`;
    if (op === 'lie') h += `<span class="k2">Liée à</span>${fam(pagesOf(at.b.id).slice(0, 60).map(p => ['page:' + p.id, p.title || 'Page sans nom']), 'data-nbcref', v => c.val && v === c.val.k + ':' + c.val.id)}`;
    if (op === 'nom') h += `<p class="hint">Renomme la page (ou le chapitre), et elle montre autre chose, sans rien régler.</p>`;
  }
  return h;
}
/* un regard entier : la phrase, les trois tiroirs, et la condition qu'on règle */
function nbRegardHTML(obj, at, lead) {
  const R = nbEnsureT(obj), ed = nbPop && nbPop.edit;
  let h = `<p class="nbphrase">${esc(nbPhraseR(lead, obj))}</p>`;
  NB_TIROIRS.forEach(([d, l]) => {
    h += `<div class="nbtiroir"><span class="k2">${l}</span><div class="nbchips">${R[d].map((c, i) => `<span class="nbchip${ed && ed.d === d && ed.i === i ? ' on' : ''}"><button data-nbred="${d}:${i}">${esc(nbCondShort(c))}</button><button class="x" data-nbrdel="${d}:${i}" aria-label="Retirer">✕</button></span>`).join('')}<button class="nbplus" data-nbradd="${d}" aria-label="Ajouter une condition" title="Ajouter une condition">+</button></div></div>`;
  });
  const c = ed && R[ed.d] && R[ed.d][ed.i];
  if (c) h += `<div class="nbcondbox">${nbCondHTML(c, at)}</div>`;
  return h;
}
/* ouvrir le regard dans le pop-up courant : refresh() redessine le pop-up après chaque geste */
function nbRegardBind(obj, refresh) {
  const R = nbEnsureT(obj);
  nbPop.R = obj; nbPop.regDone = refresh;
  if (!nbPop.edit) { if (!R.toutes.length && !R.une.length && !R.aucune.length) R.toutes.push({}); const d = R.toutes.length ? 'toutes' : R.une.length ? 'une' : 'aucune'; nbPop.edit = { d, i: 0 }; }
  const ed = nbPop.edit; nbPop.cond = R[ed.d] && R[ed.d][ed.i]; nbPop.condDone = refresh;
}
document.addEventListener('click', e => {
  if (!nbPop || !nbPop.R || !nbPop.el.contains(e.target)) return;
  const b = e.target.closest('[data-nbred], [data-nbrdel], [data-nbradd]'); if (!b) return;
  e.stopPropagation();
  const R = nbEnsureT(nbPop.R), d = b.dataset;
  if (d.nbradd) { R[d.nbradd].push({}); nbPop.edit = { d: d.nbradd, i: R[d.nbradd].length - 1 }; }
  else if (d.nbred) { const [dd, i] = d.nbred.split(':'); nbPop.edit = { d: dd, i: +i }; }
  else { const [dd, i] = d.nbrdel.split(':'); R[dd].splice(+i, 1); nbPop.edit = null; }
  nbPop.cond = nbPop.edit ? R[nbPop.edit.d][nbPop.edit.i] : null;
  nbPop.regDone();
}, true);
/* les gestes d'une condition : ils changent nbPop.cond, puis appellent nbPop.condDone() */
document.addEventListener('click', e => {
  if (!nbPop || !nbPop.cond || !nbPop.el.contains(e.target)) return;
  const b = e.target.closest('button'); if (!b) return;
  const c = nbPop.cond, d = b.dataset;
  if (d.nbck) {
    const [k, id] = d.nbck.split(':');
    Object.keys(c).forEach(f => delete c[f]);
    c.k = k; if (k === 'tag') c.tag = id;
    c.op = (nbOpsOf(c)[0] || [])[0] || null;
    if (['modif', 'ouvert'].includes(k)) c.n = 30;
  }
  else if (d.nbcop) { c.op = d.nbcop; c.val = null; c.val2 = null; c.precis = null; }
  else if (d.nbcmulti != null) { const t = typeById(c.tag), x = t && t.kind === 'echelle' ? +d.nbcmulti : d.nbcmulti, vs = nbVals(c); c.val = vs.includes(x) ? vs.filter(y => y !== x) : [...vs, x]; c.precis = null; }
  else if (d.nbcprecis != null) c.precis = d.nbcprecis || null;
  else if (d.nbcval != null) c.val = d.nbcval === '' ? null : d.nbcval;
  else if (d.nbcref) { const [k, id] = d.nbcref.split(':'); c.val = { k, id }; }
  else return;
  nbPop.condDone();
});
document.addEventListener('change', e => {
  if (!nbPop || !nbPop.cond || !nbPop.el.contains(e.target)) return;
  const c = nbPop.cond, el = e.target;
  if (el.matches('[data-nbcn]')) c.n = el.value === '' ? 7 : Math.max(0, +el.value);
  else if (el.matches('[data-nbcnum]')) c[el.dataset.nbcnum] = el.value === '' ? null : +el.value;
  else if (el.matches('[data-nbcdate]')) c[el.dataset.nbcdate] = el.value || null;
  else if (el.matches('[data-nbctxt]')) c.val = el.value.trim() || null;
  else return;
  nbPop.condDone();
});

/* ============ la règle d'une page ============ */
function nbTypesAt(pg) {
  const up = pathOf(pg.id).map(c => c.id);
  return db.tagTypes.filter(t => !t.deleted && t.bookId === pg.bookId && (t.nodeId == null || up.includes(t.nodeId)));
}
function nbRuleHTML(pg) {
  const r = pg.rule || {}, mode = r.mode || '', fam = nbFamR;
  let h = `<span class="k">Règle de « ${esc(pg.title || 'Page sans nom')} »</span>${fam([['', 'Aucune'], ['lie', 'Liée'], ['miroir', 'Miroir'], ['reflet', 'Reflet']], 'data-nbrmode', v => v === mode)}`;
  if (!mode) return h + `<p class="hint">Une page liée reçoit les notes qui suivent sa règle (elles changent de page d’elles-mêmes). Une page miroir montre aussi, sans les déplacer, les notes qui la suivent. Un reflet montre exactement les notes d’une autre page.</p>`;
  if (mode === 'reflet') {
    const ps = db.nodes.filter(p => p.kind === 'page' && !p.deleted && p.id !== pg.id && p.bookId === pg.bookId && !(p.rule && p.rule.mode === 'reflet'));
    return h + `<p class="nbphrase">${esc(nbRuleText(pg) || 'Reflet de… (choisis la page)')}</p><span class="k2">La page</span>${fam(ps.map(p => [p.id, p.title || 'Page sans nom']), 'data-nbrrefl', v => v === r.page)}
      <p class="hint">Ce qu’on écrit ici va dans cette page-là, et ce qu’on y change se voit des deux côtés.</p>`;
  }
  if (mode === 'lie') {
    const ups = pathOf(pg.id).slice().reverse(), sis = nbSistersLie(pg);
    if (sis.length) h += `<span class="k2">Régler</span>${fam([['0', 'Cette page'], ['1', `Tout le groupe (${sis.length + 1} pages)`]], 'data-nbrgroupe', v => !!(nbPop && nbPop.groupe) === (v === '1'))}${nbPop && nbPop.groupe ? '<p class="hint">« Prend les notes de » et l’aperçu valent pour toutes les pages liées de ce chapitre ; chaque page garde sa propre phrase.</p>' : ''}`;
    h += `<span class="k2">Reçoit</span>${fam([['0', 'Les notes qui…'], ['1', 'Tout le reste']], 'data-nbrreste', v => !!r.reste === (v === '1'))}`;
    if (r.reste) return h + `<p class="nbphrase">${esc(nbRuleText(pg))}</p><p class="hint">Les notes de ses pages sœurs liées qui ne vont sur aucune d’elles viennent ici : c’est le tiroir « divers ».</p>${nbApercuHTML(pg)}`;
    h += `<span class="k2">Prend les notes de</span>${fam([['soeurs', 'Ses pages sœurs'], ...ups.map(c => [c.id, 'Tout « ' + (c.title || 'Chapitre sans nom') + ' »']), ['livre', 'Tout le livre']], 'data-nbrscope', v => (r.scope || 'soeurs') === v)}`;
  } else h += `<span class="k2">Où chercher</span>${fam([['parent', 'Ce chapitre'], ['livre', 'Tout le livre'], ['tous', 'Tous les livres']], 'data-nbrscope', v => (r.scope || 'parent') === v)}`;
  h += nbRegardHTML(r, { b: bookById(pg.bookId), types: mode === 'miroir' && r.scope === 'tous' ? db.tagTypes.filter(t => !t.deleted) : nbTypesAt(pg), here: true }, nbRuleLead(pg));
  if (mode === 'lie') h += `<p class="hint">Si plusieurs pages liées conviennent à une note, la plus haute dans le sommaire la garde. Une note posée ici à la main prend la valeur de la page quand c’est possible.</p>` + nbApercuHTML(pg);
  return h;
}
/* l'aperçu : avant de bouger quoi que ce soit, on dit combien de notes changeraient de page */
function nbApercuHTML(pg) {
  const r = pg.rule || {}; if (!r.attente) return '';
  const k = nbRulePreview(pg);
  return `<div class="nbapercu"><p>${k > 1 ? k + ' notes vont changer de page.' : 'Une note va changer de page.'}</p><div class="famrow"><button class="famb" data-nbrapply="tout">Aussi celles déjà là</button><button class="famb" data-nbrapply="prochaines">Seulement les prochaines</button></div></div>`;
}
const nbSistersLie = pg => db.nodes.filter(q => q !== pg && q.kind === 'page' && !q.deleted && q.bookId === pg.bookId && (q.parentId || null) === (pg.parentId || null) && q.rule && q.rule.mode === 'lie');
function nbRuleOpen(anchor, pg) {
  pg.rule = pg.rule || {};
  nbPopOpen(anchor, ''); nbPop.page = pg; nbPop.edit = null;
  if (pg.rule.mode === 'lie' || pg.rule.mode === 'miroir') nbRegardBind(pg.rule, () => nbRuleChanged(pg));
  nbPopFill(nbRuleHTML(pg));
}
function nbRuleChanged(pg, decided) {
  const r = pg.rule || {};
  if (!r.mode) delete pg.rule;
  else if (r.mode === 'lie' && !decided) { r.attente = false; r.attente = nbRulePreview(pg) > 0; r.depuis = null; }
  touch(pg); nbRehome(); persist();
  const y = view.scrollTop; render(); view.scrollTop = y;
  const a = $(`[data-nbrule="${pg.id}"]`, view); if (a && nbPop) nbPop.anchor = a;
  if (nbPop) {
    pg.rule = pg.rule || {};
    if (pg.rule.mode === 'lie' || pg.rule.mode === 'miroir') nbRegardBind(pg.rule, () => nbRuleChanged(pg)); else { nbPop.R = null; nbPop.cond = null; }
    nbPopFill(nbRuleHTML(pg));
  }
}
document.addEventListener('click', e => {
  if (!nbPop || !nbPop.page || !nbPop.el.contains(e.target)) return;
  const b = e.target.closest('button'); if (!b) return;
  const pg = nbPop.page, r = pg.rule = pg.rule || {}, d = b.dataset;
  const all = nbPop.groupe && r.mode === 'lie' ? [pg, ...nbSistersLie(pg)] : [pg];
  if (d.nbrgroupe != null) { nbPop.groupe = d.nbrgroupe === '1'; return nbPopFill(nbRuleHTML(pg)); }
  if (d.nbrmode != null) { r.mode = d.nbrmode || null; r.scope = null; r.reste = false; nbPop.edit = null; }
  else if (d.nbrscope) { all.forEach(p => { if (p.rule && !p.rule.reste) { p.rule.scope = d.nbrscope; touch(p); } }); if (all.length > 1) { all.forEach(p => { if (p !== pg && p.rule) p.rule.attente = false; }); } }
  else if (d.nbrreste) r.reste = d.nbrreste === '1';
  else if (d.nbrrefl) r.page = d.nbrrefl;
  else if (d.nbrapply) { const dep = d.nbrapply === 'prochaines' ? new Date().toISOString() : null; all.forEach(p => { if (p.rule) { p.rule.attente = false; p.rule.depuis = dep; touch(p); } }); return nbRuleChanged(pg, true); }
  else return;
  nbRuleChanged(pg);
});

/* ============ les pages liées : chaque note va sur la page dont la règle est la sienne ============ */
/* une note posée sur une page liée prend sa valeur quand c'est possible : si elle n'en a pas, ou (force) si on l'y a posée à la main.
   Chaque condition du tiroir « toutes » qui peut se donner se donne. */
function nbGiveCond(n, c, force, ctx) {
  const k = c.k || 'tag';
  if (k === 'fav') { if (!force || n.fav) return false; n.fav = true; return true; }
  if (k !== 'tag') return false;
  const t = typeById(c.tag); if (!t) return false;
  let tg = (n.tagv || []).find(x => x.t === t.id);
  const v0 = tg ? tg.v : null, empty = v0 == null || (Array.isArray(v0) && !v0.length) || (t.kind === 'date' && !(v0 || {}).d) || (t.kind === 'echelle' && !(v0 || {}).n);
  if (!empty && !force) return false;
  if (!empty && nbTest(n, c)) return false;
  const op = c.op || (t.kind === 'choix' || t.kind === 'multi' ? 'eq' : 'a'), vals = nbVals(c);
  let v;
  if ((t.kind === 'choix' || t.kind === 'multi') && (op === 'eq' || op === 'toutes') && vals.length) v = t.kind === 'multi' ? [...new Set([...(Array.isArray(v0) ? v0 : []), ...(op === 'toutes' ? vals : [vals[0]])])] : vals[0];
  else if (t.kind === 'case' && (op === 'coche' || op === 'pascoche')) v = op === 'coche';
  else if (t.kind === 'date' && op === 'auj') v = { ...(v0 || {}), d: nbISO(new Date()) };
  else if (t.kind === 'echelle' && (op === 'eeq' || op === 'emin') && c.val) v = { n: +c.val, d: [] };
  else if (t.kind === 'echelle' && op === 'niv' && vals.length) v = { n: +vals[0], d: c.precis ? [c.precis] : [] };
  else if (t.kind === 'note' && (op === 'min' || op === 'egal' || op === 'neq') && c.val != null && c.val !== '') v = +c.val;
  else if (t.kind === 'nombre' && op === 'egal' && c.val != null && c.val !== '') v = +c.val;
  else if (t.kind === 'texte' && op === 'exact' && c.val) v = [c.val];
  else if (t.kind === 'lien' && op === 'lie' && c.val) v = [...(Array.isArray(v0) ? v0 : []).filter(r => !(r.k === c.val.k && r.id === c.val.id)), c.val];
  else if (t.kind === 'texte' && op === 'contient' && c.val && empty) v = [c.val];
  else if (op === 'nom' && ctx) {
    const nm = String((ctx.page && ctx.page.title) || (ctx.node && ctx.node.title) || '').trim(); if (!nm) return false;
    if (t.kind === 'texte') v = [nm];
    else { const val = (t.values || []).find(x => (x.label || '').trim().toLowerCase() === nm.toLowerCase()); if (!val) return false; v = t.kind === 'multi' ? [...new Set([...(Array.isArray(v0) ? v0 : []), val.id])] : val.id; }
  }
  else if ((op === 'vide' || op === 'pasnote' || op === 'sanslien') && force) v = emptyValue(t);
  else return false;
  if (!tg) { tg = { t: t.id, v: null }; (n.tagv = n.tagv || []).push(tg); }
  tg.v = v; return true;
}
function nbGiveValue(n, obj, force, ctx) {
  if (!obj || obj.reste) return false;
  const R = nbR(obj); let ch = false;
  R.toutes.filter(nbCondReady).forEach(c => { if (nbGiveCond(n, c, force, ctx)) ch = true; });
  if (force && R.une.filter(nbCondReady).length && !R.une.filter(nbCondReady).some(c => nbTest(n, c, ctx))) { const c = R.une.find(nbCondReady); if (nbGiveCond(n, c, true, ctx)) ch = true; }
  if (ch) touch(n);
  return ch;
}
/* les gestes d'une page quand une note y arrive (Réglages de la page › À l'arrivée) */
function nbArrive(n, pg) {
  const a = pg && pg.vue && pg.vue.arrivee; if (!a) return false;
  let ch = false;
  if (a.dater) { const t = typeById(a.dater); if (t) { let tg = (n.tagv || []).find(x => x.t === t.id); if (!tg) { tg = { t: t.id, v: null }; (n.tagv = n.tagv || []).push(tg); } tg.v = { ...(tg.v || {}), d: nbISO(new Date()) }; ch = true; } }
  if (a.cocher) { const t = typeById(a.cocher); if (t) { let tg = (n.tagv || []).find(x => x.t === t.id); if (!tg) { tg = { t: t.id, v: null }; (n.tagv = n.tagv || []).push(tg); } tg.v = true; ch = true; } }
  if (a.fav && !n.fav) { n.fav = true; ch = true; }
  if (a.style) { const st = styleById(a.style); if (st) { applyStyleTo(n, st); ch = true; } }
  if (ch) touch(n);
  return ch;
}
/* l'ordre du sommaire (la plus haute page gagne) */
function nbTocOrder() {
  const pos = new Map(); let i = 0;
  db.books.forEach(b => (function f(pid) { children(b.id, pid).forEach(x => { pos.set(x.id, i++); if (x.kind !== 'page') f(x.id); }); })(null));
  return p => pos.has(p.id) ? pos.get(p.id) : 1e9;
}
function nbAttractPages(pg) {
  const sc = (pg.rule || {}).scope;
  if (!sc || sc === 'soeurs') return null;
  if (sc === 'livre') return pagesOf(pg.bookId);
  const c = nodeById(sc); return c && !c.deleted ? nbDescendants(c).filter(x => x.kind === 'page') : null;
}
const nbHeld = n => n.nbStay && n.nbStay === n.pageId && n.nbStayAt === n.updatedAt;   /* « Annuler » : elle reste là jusqu'à sa prochaine modification */
const nbFresh = (n, p) => !p.rule || !p.rule.depuis || n.updatedAt > p.rule.depuis;   /* « seulement les prochaines » */
/* le cœur : où va chaque note. dry = on compte sans rien changer (l'aperçu) */
function nbRehome(opts = {}) {
  const dry = !!opts.dry, only = opts.only || null;
  const live = p => p.kind === 'page' && !p.deleted && p.rule && p.rule.mode === 'lie' && (!p.rule.attente || p === only) && (p.rule.reste || nbReadyR(p.rule));
  const lies = db.nodes.filter(live);
  const order = nbTocOrder(); lies.sort((a, b) => order(a) - order(b));
  const byId = new Map(lies.map(p => [p.id, p])), where = new Map(), snaps = new Map(), moves = [];
  const pid = n => where.has(n) ? where.get(n) : n.pageId;
  const snap = n => { if (!dry && !snaps.has(n)) snaps.set(n, { pageId: n.pageId, bookId: n.bookId, tagv: JSON.stringify(n.tagv || []), fav: n.fav, look: JSON.stringify(n.look || null), stickers: JSON.stringify(n.stickers || []), style: n.style, passages: JSON.stringify(n.passages || []), updatedAt: n.updatedAt }); };
  const passage = (n, from, to) => { n.passages = [...(n.passages || []), { de: from, p: to, t: new Date().toISOString() }].slice(-12); };
  const move = (n, dest) => {
    const from = pid(n); if (from === dest.id) return;
    moves.push({ n, from, to: dest });
    if (dry) { where.set(n, dest.id); return; }
    snap(n); n.pageId = dest.id; n.bookId = dest.bookId; nbArrive(n, dest); touch(n); passage(n, from, dest.id); n._nbp = n.pageId;
  };
  const match = (n, p) => nbMatchR(n, p.rule, { page: p });
  let changed = false;
  /* 1. une note posée à la main sur une page en prend la valeur (si liée) et ses gestes d'arrivée */
  if (!dry) db.notes.forEach(n => {
    if (n.deleted || !n.pageId) return;
    if (n._nbp !== undefined && n._nbp !== n.pageId) {
      const home = byId.get(n.pageId), pg = nodeById(n.pageId);
      snap(n);
      if (home && nbGiveValue(n, home.rule, true, { page: home })) changed = true;
      if (nbArrive(n, pg)) changed = true;
      passage(n, n._nbp, n.pageId); changed = true;
    }
    if (n._nbp !== n.pageId) n._nbp = n.pageId;
  });
  const sisters = p => lies.filter(q => q !== p && q.bookId === p.bookId && (q.parentId || null) === (p.parentId || null));
  /* 2. les pages sœurs se partagent leurs notes ; « le reste » prend ce qui ne va nulle part */
  lies.forEach(p => {
    db.notes.filter(n => !n.deleted && pid(n) === p.id).forEach(n => {
      if (!dry && !p.rule.reste && nbGiveValue(n, p.rule, false, { page: p })) changed = true;
      if (nbHeld(n)) return;
      const sis = sisters(p), keep = p.rule.reste ? !sis.some(q => !q.rule.reste && match(n, q)) : match(n, p);
      if (keep) return;
      const dest = sis.find(q => !q.rule.reste && match(n, q) && nbFresh(n, q)) || (!p.rule.reste && sis.find(q => q.rule.reste && nbFresh(n, q)));
      if (dest && nbFresh(n, p)) move(n, dest);
    });
  });
  /* 3. les pages qui attirent : les notes de tout un chapitre (ou du livre) qui suivent leur règle, sauf celles déjà gardées */
  lies.filter(p => !p.rule.reste).forEach(p => {
    const pool = nbAttractPages(p); if (!pool) return;
    const ids = new Set(pool.map(x => x.id)), volantes = (p.rule.scope || '') === 'livre';
    db.notes.filter(n => !n.deleted && pid(n) !== p.id && (ids.has(pid(n)) || (volantes && !pid(n) && n.bookId === p.bookId))).forEach(n => {
      if (nbHeld(n) || !nbFresh(n, p)) return;
      const home = byId.get(pid(n)); if (home && (home.rule.reste ? false : match(n, home))) return;
      if (match(n, p)) move(n, p);
    });
  });
  /* 4. Au repos : les notes pas touchées depuis N mois y glissent ; une note qu'on y touche revient d'où elle venait */
  if (!only) db.nodes.filter(p => p.kind === 'page' && !p.deleted && p.vue && p.vue.repos && p.vue.repos.mois).forEach(p => {
    const R = p.vue.repos, gard = R.garde && typeById(R.garde), restIds = new Set(db.nodes.filter(q => q.kind === 'page' && !q.deleted && q.bookId === p.bookId && !(q.vue && q.vue.repos && q.vue.repos.mois)).map(q => q.id));
    db.notes.filter(n => !n.deleted && restIds.has(pid(n))).forEach(n => {
      if (nbHeld(n) || !nbDateIn(new Date(n.updatedAt), 'ilya', R.mois * 30)) return;
      if (gard && (n.tagv || []).some(tg => tg.t === gard.id && tg.v)) return;
      move(n, p);
    });
    db.notes.filter(n => !n.deleted && pid(n) === p.id).forEach(n => {
      const last = (n.passages || []).slice().reverse().find(x => x.p === p.id), back = last && nodeById(last.de);
      if (last && back && !back.deleted && back.id !== p.id && n.updatedAt > last.t) move(n, back);
    });
  });
  if (dry) return moves;
  if (moves.length && !opts.quiet) nbMovedToast(moves, snaps);
  return moves.length || changed;
}
/* l'aperçu : combien de notes entreraient ou sortiraient de cette page si la règle s'appliquait */
function nbRulePreview(pg) { return nbRehome({ dry: true, only: pg }).filter(m => m.to.id === pg.id || m.from === pg.id).length; }
/* « 3 notes sont passées dans Fait · Annuler » */
function nbMovedToast(moves, snaps) {
  const dests = [...new Set(moves.map(m => m.to))], n = new Set(moves.map(m => m.n)).size;
  const msg = dests.length === 1 ? `${n > 1 ? n + ' notes sont passées' : 'Une note est passée'} dans « ${dests[0].title || 'Page sans nom'} ».` : `${n} notes ont changé de page.`;
  setTimeout(() => toast(msg, 'Annuler', () => {
    snaps.forEach((s, note) => {
      if (!moves.some(m => m.n === note)) return;
      Object.assign(note, { pageId: s.pageId, bookId: s.bookId, tagv: JSON.parse(s.tagv), fav: s.fav, look: JSON.parse(s.look) || note.look, stickers: JSON.parse(s.stickers), style: s.style, passages: JSON.parse(s.passages), updatedAt: s.updatedAt });
      note._nbp = note.pageId; note.nbStay = note.pageId; note.nbStayAt = note.updatedAt;
    });
    persist(); nbRerender();
  }), 0);
}

/* ============ « Pas avant le… » : une note qui attend sa date ============ */
const nbWaiting = n => !!n.until && n.until > nbISO(new Date());
/* (ne pas l'appeler nbBack : ce nom est celui du bouton Retour d'Android, window.nbBack dans ext.js) */
const nbRevenue = n => !!n.until && !nbWaiting(n) && !n.nbBack;

/* ============ ce que montre une page ============ */
/* ses notes (sauf celles qui attendent) ; un miroir, aussi celles qui suivent sa règle ; un reflet, celles de l'autre page */
function nbPageNotes(pg, depth = 0) {
  const r = pg.rule;
  if (r && r.mode === 'reflet') { const t = nodeById(r.page); if (t && !t.deleted && t.id !== pg.id && depth < 3) return nbPageNotes(t, depth + 1); }
  const own = notesOf(pg.id).filter(n => !nbWaiting(n));
  let out = own;
  if (r && r.mode === 'miroir' && nbReadyR(r)) {
    let pages;
    if (r.scope === 'tous') pages = db.nodes.filter(p => p.kind === 'page' && !p.deleted);
    else if (r.scope === 'livre') pages = pagesOf(pg.bookId);
    else { const parent = pg.parentId; pages = parent ? [nodeById(parent), ...nbDescendants(nodeById(parent))].filter(x => x && x.kind === 'page') : pagesOf(pg.bookId).filter(p => !p.parentId); }
    const ids = new Set(pages.map(p => p.id)), ctx = { page: pg };
    const mirrored = db.notes.filter(n => !n.deleted && !nbWaiting(n) && n.pageId !== pg.id && ids.has(n.pageId) && nbMatchR(n, r, ctx)).sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
    out = [...own, ...mirrored];
  }
  if (r && r.mode === 'lie' && !r.reste && nbReadyR(r) && !r.attente) {
    const others = new Set(db.nodes.filter(q => q.kind === 'page' && !q.deleted && q.id !== pg.id && q.bookId === pg.bookId && q.rule && q.rule.mode === 'lie').map(q => q.id)), ctx = { page: pg };
    const aussi = db.notes.filter(n => !n.deleted && !nbWaiting(n) && others.has(n.pageId) && nbMatchR(n, r, ctx));
    out = [...out, ...aussi];
  }
  out = typeof nbSortPage === 'function' ? nbSortPage(pg, out) : out;
  return [...out.filter(nbRevenue), ...out.filter(n => !nbRevenue(n))];   /* les notes revenues d'abord */
}
/* où une note apparaît aussi (miroirs, reflets) : pour Rangement, dans le formulaire */
function nbAussiDans(n) {
  if (!n || !n.pageId) return [];
  const out = [];
  db.nodes.forEach(p => {
    if (p.kind !== 'page' || p.deleted || p.id === n.pageId || !p.rule) return;
    if (p.rule.mode === 'reflet' && p.rule.page === n.pageId) out.push(p);
    else if ((p.rule.mode === 'miroir' || p.rule.mode === 'lie') && nbReadyR(p.rule) && nbPageNotes(p).includes(n)) out.push(p);
  });
  return out;
}
