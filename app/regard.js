/* Grimoire Ink Notebook — le regard : une seule façon de dire « quelles notes » (chargé après organiser.js).
   Il sert aux règles des pages (liées, miroir) et aux modules des tableaux de bord.

   Une condition c = { k, tag, op, val, n, sauf } :
   - k (le sujet) : 'tag' (une étiquette, tag = id de son type ; c'est le sujet par défaut) | 'type' (val = la sorte de note)
     | 'fav' (favorite) | 'modif' (op 'ilya' | 'derniers', n jours) | 'ouvert' (pas rouverte depuis n jours, sur cet appareil)
     | 'image' (contient une image) | 'cite' (une étiquette Lien vers cet endroit) ;
   - op, selon la sorte d'étiquette (nbOpsOf) ; val : la valeur ; n : un nombre de jours (dates qui glissent) ;
   - sauf : vrai = toutes les notes, sauf celles-là.
   Une règle de page = une condition + { mode: 'lie' | 'miroir', scope } :
   - liée : scope 'soeurs' (par défaut : les pages liées d'un même chapitre se partagent leurs notes) | id d'un chapitre
     au-dessus | 'livre' (la page attire les notes de tout cet endroit qui suivent sa règle) ;
   - miroir : scope 'parent' (ce chapitre) | 'livre' | 'tous' (tous les livres).
   Les anciennes règles (sans k) restent valables : k vaut 'tag'. */
/* global db, state, settings, persist, render, toast, esc, $, $$, view, typeById, nodeById, bookById, pagesOf, notesOf, pathOf,
   children, touch, kindOf, GNAME, GENRES, echLabel, refTitle, nbPopOpen, nbPopFill, nbPop, nbDescendants, nbRerender, plural */

/* ============ les sujets et les conditions ============ */
const NB_DATE_OPS = [['passe', 'Passé'], ['auj', 'Aujourd’hui'], ['avenir', 'À venir'], ['semaine', 'Cette semaine'], ['mois', 'Ce mois-ci'],
  ['annee', 'Cette année'], ['prochains', 'Les N prochains jours'], ['derniers', 'Les N derniers jours'], ['ilya', 'Il y a plus de N jours'],
  ['cejour', 'Ce jour-là, les années passées'], ['sansdate', 'Sans date']];
const NB_N_OPS = ['prochains', 'derniers', 'ilya'];
const NB_SUJETS = [['type', 'Type de note'], ['fav', 'Favorite'], ['image', 'Avec une image'], ['modif', 'Modifiée'], ['ouvert', 'Rouverte'], ['cite', 'Citée ici']];
function nbOpsOf(c) {
  const k = c.k || 'tag';
  if (k === 'modif') return [['ilya', 'Pas depuis N jours'], ['derniers', 'Ces N derniers jours']];
  if (k === 'ouvert') return [['ilya', 'Pas depuis N jours']];
  if (k !== 'tag') return [];
  const t = typeById(c.tag); if (!t) return [];
  if (t.kind === 'case') return [['coche', 'Cochée'], ['pascoche', 'Pas cochée']];
  if (t.kind === 'date' || t.kind === 'auto') return (t.opts || {}).mode === 'jours' ? [...NB_DATE_OPS, ['encours', 'En cours aujourd’hui']] : NB_DATE_OPS;
  if (t.kind === 'nombre') return [['plus', 'Plus que'], ['moins', 'Moins que'], ['a', 'Rempli']];
  if (t.kind === 'note') return [['min', 'Au moins'], ['a', 'Notée']];
  if (t.kind === 'echelle') return [['emin', 'Au moins'], ['eeq', 'Exactement'], ['a', 'Remplie']];
  if (t.kind === 'texte') return [['contient', 'Contient'], ['a', 'Rempli']];
  if (t.kind === 'lien') return [['lie', 'Liée à'], ['a', 'A un lien']];
  if (t.kind === 'choix' || t.kind === 'multi') return [['eq', 'Valeur']];
  return [['a', 'La porte']];
}
const nbCondReady = c => !!c && ((c.k && c.k !== 'tag') ? (c.k !== 'type' || !!c.val) : !!typeById(c.tag));

/* ============ les dates ============ */
const nbDay = d => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
const nbISO = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const nbParseDay = s => { const [y, m, d] = String(s || '').split('-').map(Number); return y ? new Date(y, (m || 1) - 1, d || 1) : null; };
function nbDateOf(n, t, tg) {
  if (t.kind === 'auto') return new Date(((t.opts || {}).auto === 'modifie' ? n.updatedAt : n.createdAt));
  const v = tg && tg.v; return v && v.d ? nbParseDay(v.d) : null;
}
function nbDateIn(dt, op, N) {
  if (op === 'sansdate') return !dt;
  if (!dt) return false;
  const today = nbDay(new Date()), day = nbDay(dt), j = Math.round((day - today) / 864e5), n = N == null || N === '' ? 7 : +N;
  if (op === 'passe') return j < 0;
  if (op === 'auj') return j === 0;
  if (op === 'avenir') return j > 0;
  if (op === 'semaine') { const lun = new Date(today); lun.setDate(today.getDate() - ((today.getDay() + 6) % 7)); const dim = new Date(lun); dim.setDate(lun.getDate() + 6); return day >= lun && day <= dim; }
  if (op === 'mois') return day.getFullYear() === today.getFullYear() && day.getMonth() === today.getMonth();
  if (op === 'annee') return day.getFullYear() === today.getFullYear();
  if (op === 'prochains') return j >= 0 && j <= n;
  if (op === 'derniers') return j <= 0 && j >= -n;
  if (op === 'ilya') return j < -n;
  if (op === 'cejour') return day.getFullYear() < today.getFullYear() && day.getMonth() === today.getMonth() && day.getDate() === today.getDate();
  return false;
}

/* ============ ce qui reste sur l'appareil : les notes rouvertes, les pages visitées ============ */
function nbLocal(key) { try { return JSON.parse(localStorage.getItem(key) || '{}'); } catch (e) { return {}; } }
function nbLocalSet(key, id) { try { const o = nbLocal(key); o[id] = Date.now(); localStorage.setItem(key, JSON.stringify(o)); } catch (e) { } }
const nbOpenForm0 = openForm;
openForm = function (id, type) {
  if (id) {
    nbLocalSet('nb-ouvertes', id);
    const n = db.notes.find(x => x.id === id); if (n && n.until && !n.nbBack && n.until <= nbISO(new Date())) { n.nbBack = true; persist(); }
  }
  return nbOpenForm0.apply(this, arguments);
};

/* ============ une note suit-elle la condition ? ============ */
/* cite : les cibles qui valent « ici » (une page ; un chapitre = ses pages ; un livre = lui et ses pages) */
function nbHere(ctx) {
  const ids = new Set(); if (!ctx) return ids;
  if (ctx.page) ids.add(ctx.page.id);
  if (ctx.node) nbDescendants(ctx.node).forEach(x => ids.add(x.id));
  if (ctx.book) { ids.add(ctx.book.id); pagesOf(ctx.book.id).forEach(p => ids.add(p.id)); }
  return ids;
}
function nbTest(n, c, ctx) {
  const k = c.k || 'tag';
  if (k === 'type') return kindOf(n) === c.val;
  if (k === 'fav') return !!n.fav;
  if (k === 'image') { const b = n.blocks[0] || {}; return b.t === 'image' ? !!b.src : b.t === 'gallery' ? (b.items || []).some(x => x.k === 'image' || x.src) : /<img\b/.test(b.html || ''); }
  if (k === 'modif') return nbDateIn(new Date(n.updatedAt), c.op || 'ilya', c.n);
  if (k === 'ouvert') { const t = nbLocal('nb-ouvertes')[n.id]; return nbDateIn(new Date(t || n.createdAt), 'ilya', c.n); }
  if (k === 'cite') { const here = ctx && (ctx.ids || (ctx.ids = nbHere(ctx))); return !!here && (n.tagv || []).some(tg => { const t = tg.t && typeById(tg.t); return t && t.kind === 'lien' && (tg.v || []).some(r => (r.k === 'page' || r.k === 'book') && here.has(r.id)); }); }
  const t = typeById(c.tag); if (!t) return false;
  const tg = (n.tagv || []).find(x => x.t === c.tag), v = tg ? tg.v : null;
  const empty = v == null || v === '' || (Array.isArray(v) && !v.length) || (t.kind === 'date' && !(v || {}).d && !(v || {}).t) || (t.kind === 'echelle' && !(v || {}).n);
  const op = c.op || (t.kind === 'choix' || t.kind === 'multi' ? 'eq' : 'a');
  switch (op) {
    case 'eq': if (!tg || empty) return false; return !c.val || (Array.isArray(v) ? v.includes(c.val) : v === c.val);
    case 'coche': return !!(tg && v);
    case 'pascoche': return !!tg && !v;
    case 'encours': { if (!tg || empty) return false; const a = nbParseDay(v.d), b = nbParseDay(v.d2) || a, d = nbDay(new Date()); return !!a && a <= d && d <= b; }
    case 'plus': return !empty && c.val != null && +v > +c.val;
    case 'moins': return !empty && c.val != null && +v < +c.val;
    case 'min': return !empty && +v >= +(c.val || 1);
    case 'emin': return !empty && +v.n >= +(c.val || 1);
    case 'eeq': return !empty && +v.n === +(c.val || 1);
    case 'neq': return !empty && +v === +c.val;   /* (Répartition : exactement tant d'étoiles) */
    case 'contient': { if (!tg || empty || !c.val) return false; const s = (Array.isArray(v) ? v.join(' ') : String(v)).toLowerCase(); return s.includes(String(c.val).toLowerCase()); }
    case 'lie': return !empty && !!c.val && v.some(r => r.k === c.val.k && r.id === c.val.id);
    case 'a': return !!tg && !empty;
    default:
      if (NB_DATE_OPS.some(x => x[0] === op)) { if (t.kind !== 'auto' && !tg) return op === 'sansdate'; return nbDateIn(nbDateOf(n, t, tg), op, c.n); }
      return !!tg && !empty;
  }
}
function nbMatches(n, c, ctx) { if (!nbCondReady(c)) return false; const r = nbTest(n, c, ctx); return c.sauf ? !r : r; }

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
  const nm = `« ${t.name} »`, o = t.opts || {}, op = c.op || nbOpsOf(c)[0]?.[0];
  const label = id => ((t.values || []).find(x => x.id === id) || {}).label || '…';
  const dd = { passe: 'est passée', auj: 'est aujourd’hui', avenir: 'est à venir', semaine: 'tombe cette semaine', mois: 'tombe ce mois-ci', annee: 'tombe cette année',
    prochains: `tombe dans les ${N} prochains jours`, derniers: `tombe dans les ${N} derniers jours`, ilya: `date d’il y a plus de ${N} jours`,
    cejour: 'tombe ce jour-là, une année passée', encours: 'est en cours aujourd’hui' };
  switch (op) {
    case 'eq': return c.val ? `où ${nm} est « ${label(c.val)} »` : `qui portent ${nm}`;
    case 'coche': return `où ${nm} est cochée`;
    case 'pascoche': return `où ${nm} n’est pas cochée`;
    case 'sansdate': return `qui n’ont pas de ${nm}`;
    case 'plus': return `où ${nm} est plus que ${c.val ?? '…'}${o.unit ? ' ' + o.unit : ''}`;
    case 'moins': return `où ${nm} est moins que ${c.val ?? '…'}${o.unit ? ' ' + o.unit : ''}`;
    case 'min': return `où ${nm} vaut au moins ${c.val || 1}`;
    case 'emin': return `où ${nm} est au moins « ${echLabel(o, +c.val || 1)} »`;
    case 'eeq': return `où ${nm} est « ${echLabel(o, +c.val || 1)} »`;
    case 'contient': return `où ${nm} contient « ${c.val || '…'} »`;
    case 'lie': return c.val ? `liées à « ${refTitle(c.val)} »` : `liées à… (choisis)`;
    case 'a': return `qui portent ${nm}`;
    default: return dd[op] ? `où ${nm} ${dd[op]}` : `qui portent ${nm}`;
  }
}
/* le nom court (titre d'un module) : « Statut · Fait », « Favorites », « Sauf : Lu · cochée »… */
function nbCondShort(c) {
  if (!nbCondReady(c)) return 'Des notes';
  const k = c.k || 'tag', N = c.n == null || c.n === '' ? 7 : c.n;
  let s;
  if (k === 'type') s = GNAME[c.val] || 'Type';
  else if (k === 'fav') s = 'Favorites';
  else if (k === 'image') s = 'Avec une image';
  else if (k === 'modif') s = (c.op || 'ilya') === 'ilya' ? `Pas modifiées depuis ${N} j` : `Modifiées ces ${N} j`;
  else if (k === 'ouvert') s = `Pas rouvertes depuis ${N} j`;
  else if (k === 'cite') s = 'Citées ici';
  else {
    const t = typeById(c.tag), o = t.opts || {}, op = c.op || (nbOpsOf(c)[0] || [])[0];
    const val = op === 'eq' ? (c.val ? ((t.values || []).find(x => x.id === c.val) || {}).label : '') : op === 'min' ? '≥ ' + (c.val || 1) : op === 'plus' ? '> ' + (c.val ?? '…') : op === 'moins' ? '< ' + (c.val ?? '…')
      : op === 'emin' ? '≥ ' + echLabel(o, +c.val || 1) : op === 'eeq' ? echLabel(o, +c.val || 1) : op === 'contient' ? '« ' + (c.val || '…') + ' »' : op === 'lie' ? (c.val ? refTitle(c.val) : '') : op === 'a' ? ''
        : ((nbOpsOf(c).find(x => x[0] === op) || [, ''])[1] || '').replace('N ', N + ' ').toLowerCase();
    s = t.name + (val ? ' · ' + val : '');
  }
  return c.sauf ? 'Sauf : ' + s : s;
}
/* lead : « Montre aussi les notes de tout le livre » ; la phrase entière, avec « sauf » */
function nbPhrase(lead, c) { if (!nbCondReady(c)) return lead + '…'; return c.sauf ? `${lead}, sauf celles ${nbCondX(c)}` : `${lead} ${nbCondX(c)}`; }
function nbRuleLead(pg) {
  const r = pg.rule || {};
  if (r.mode === 'miroir') return 'Montre aussi les notes ' + ({ livre: 'de tout le livre', tous: 'de tous les livres' }[r.scope] || 'de ce chapitre');
  const sc = r.scope || 'soeurs', ch = sc !== 'soeurs' && sc !== 'livre' && nodeById(sc);
  return 'Reçoit les notes ' + (sc === 'livre' ? 'de tout le livre' : ch ? `de tout « ${ch.title || 'Chapitre sans nom'} »` : 'de ses pages sœurs');
}
function nbRuleText(pg) { const r = pg.rule; return r && r.mode && nbCondReady(r) ? nbPhrase(nbRuleLead(pg), r) + '.' : ''; }

/* ============ le pop-up qui construit la phrase (règles et modules) ============
   nbCondHTML(c, at) : at = { b: le livre, types: les étiquettes proposées, here: vrai si « citée ici » a un sens } */
function nbCondHTML(c, at) {
  const k = c.k || 'tag', t = k === 'tag' && typeById(c.tag), fam = (rows, attr, cur) => `<div class="famrow">${rows.map(([v, l]) => `<button class="famb" ${attr}="${esc(v)}" aria-current="${cur(v)}">${esc(l)}</button>`).join('')}</div>`;
  let h = `<span class="k2">Quoi</span>${fam(at.types.map(x => ['tag:' + x.id, x.name]), 'data-nbck', v => v === 'tag:' + c.tag && k === 'tag')}
    ${fam(NB_SUJETS.filter(([s]) => s !== 'cite' || at.here), 'data-nbck', v => v === k)}`;
  if (!at.types.length) h += `<p class="hint">Aucune étiquette ici pour l’instant (Atelier › Étiquettes).</p>`;
  if (k === 'type') h += `<span class="k2">Le type</span>${fam(GENRES, 'data-nbcval', v => v === c.val)}`;
  const ops = nbOpsOf(c), op = c.op || (ops[0] || [])[0];
  if (ops.length > 1) h += `<span class="k2">Condition</span>${fam(ops.map(([v, l]) => [v, l.replace('N ', (c.n ?? 7) + ' ')]), 'data-nbcop', v => v === op)}`;
  if (NB_N_OPS.includes(op)) h += `<label class="field ink nbcn" data-ink="line"><input data-nbcn type="number" min="0" inputmode="numeric" value="${c.n ?? 7}"> <span class="k2">jours</span></label>`;
  if (t) {
    const o = t.opts || {};
    if (t.kind === 'choix' || t.kind === 'multi') h += `<span class="k2">Valeur</span><div class="famrow"><button class="famb" data-nbcval="" aria-current="${!c.val}">Toutes</button>${(t.values || []).map(v => `<button class="famb" data-nbcval="${v.id}" aria-current="${c.val === v.id}">${esc(v.label)}</button>`).join('')}</div>`;
    if (op === 'min') { const N = Math.max(1, +o.max || 5); h += fam(Array.from({ length: N }, (_, i) => [String(i + 1), String(i + 1)]), 'data-nbcval', v => +v === +(c.val || 1)); }
    if (op === 'emin' || op === 'eeq') { const L = Math.max(2, +o.levels || 5); h += fam(Array.from({ length: L }, (_, i) => [String(i + 1), echLabel(o, i + 1)]), 'data-nbcval', v => +v === +(c.val || 1)); }
    if (op === 'plus' || op === 'moins') h += `<label class="field ink" data-ink="line"><input data-nbcnum type="number" inputmode="decimal" value="${c.val ?? ''}" placeholder="Nombre"></label>`;
    if (op === 'contient') h += `<label class="field ink" data-ink="line"><input data-nbctxt value="${esc(c.val || '')}" placeholder="Un mot" autocomplete="off"></label>`;
    if (op === 'lie') h += `<span class="k2">Liée à</span>${fam(pagesOf(at.b.id).slice(0, 60).map(p => ['page:' + p.id, p.title || 'Page sans nom']), 'data-nbcref', v => c.val && v === c.val.k + ':' + c.val.id)}`;
  }
  if (nbCondReady(c)) h += `<span class="k2">Garder</span>${fam([['0', 'Celles-là'], ['1', 'Toutes sauf celles-là']], 'data-nbcsauf', v => !!c.sauf === (v === '1'))}`;
  return h;
}
/* les gestes du pop-up : ils changent nbPop.cond, puis appellent nbPop.condDone() */
document.addEventListener('click', e => {
  if (!nbPop || !nbPop.cond || !nbPop.el.contains(e.target)) return;
  const b = e.target.closest('button'); if (!b) return;
  const c = nbPop.cond, d = b.dataset;
  if (d.nbck) {
    const [k, id] = d.nbck.split(':');
    c.k = k; c.tag = k === 'tag' ? id : null; c.val = null; c.sauf = c.sauf || false;
    c.op = (nbOpsOf(c)[0] || [])[0] || null;
    if (k === 'tag') { const t = typeById(id); if (t && t.kind === 'note') c.val = 1; if (t && t.kind === 'echelle') c.val = 1; }
    if (['modif', 'ouvert'].includes(k)) c.n = c.n ?? 30;
  }
  else if (d.nbcop) { c.op = d.nbcop; const t = typeById(c.tag); if (t && (c.op === 'emin' || c.op === 'eeq') && !c.val) c.val = 1; }
  else if (d.nbcval != null) { const t = typeById(c.tag); c.val = d.nbcval === '' ? null : t && ['note', 'echelle'].includes(t.kind) ? +d.nbcval : d.nbcval; }
  else if (d.nbcref) { const [k, id] = d.nbcref.split(':'); c.val = { k, id }; }
  else if (d.nbcsauf) c.sauf = d.nbcsauf === '1';
  else return;
  nbPop.condDone();
});
document.addEventListener('change', e => {
  if (!nbPop || !nbPop.cond || !nbPop.el.contains(e.target)) return;
  const c = nbPop.cond, el = e.target;
  if (el.matches('[data-nbcn]')) c.n = el.value === '' ? 7 : Math.max(0, +el.value);
  else if (el.matches('[data-nbcnum]')) c.val = el.value === '' ? null : +el.value;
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
  const r = pg.rule || {}, mode = r.mode || '', fam = (rows, attr, cur) => `<div class="famrow">${rows.map(([v, l]) => `<button class="famb" ${attr}="${esc(v)}" aria-current="${cur(v)}">${esc(l)}</button>`).join('')}</div>`;
  let h = `<span class="k">Règle de « ${esc(pg.title || 'Page sans nom')} »</span>${fam([['', 'Aucune'], ['lie', 'Liée'], ['miroir', 'Miroir']], 'data-nbrmode', v => v === mode)}`;
  if (!mode) return h + `<p class="hint">Une page liée reçoit les notes qui suivent sa règle (elles changent de page d’elles-mêmes). Une page miroir montre aussi, sans les déplacer, les notes qui la suivent.</p>`;
  h += `<p class="nbphrase">${esc(nbPhrase(nbRuleLead(pg), r))}</p>`;
  if (mode === 'lie') {
    const ups = pathOf(pg.id).slice().reverse();
    h += `<span class="k2">Prend les notes de</span>${fam([['soeurs', 'Ses pages sœurs'], ...ups.map(c => [c.id, 'Tout « ' + (c.title || 'Chapitre sans nom') + ' »']), ['livre', 'Tout le livre']], 'data-nbrscope', v => (r.scope || 'soeurs') === v)}`;
  } else h += `<span class="k2">Où chercher</span>${fam([['parent', 'Ce chapitre'], ['livre', 'Tout le livre'], ['tous', 'Tous les livres']], 'data-nbrscope', v => (r.scope || 'parent') === v)}`;
  h += nbCondHTML(r, { b: bookById(pg.bookId), types: mode === 'miroir' && r.scope === 'tous' ? db.tagTypes.filter(t => !t.deleted) : nbTypesAt(pg), here: true });
  if (mode === 'lie') h += `<p class="hint">Si plusieurs pages liées conviennent à une note, la plus haute dans le sommaire la garde. Une note posée ici à la main prend la valeur de la page quand c’est possible.</p>`;
  return h;
}
function nbRuleOpen(anchor, pg) {
  nbPopOpen(anchor, nbRuleHTML(pg));
  pg.rule = pg.rule || {};
  nbPop.page = pg; nbPop.cond = pg.rule; nbPop.condDone = () => nbRuleChanged(pg);
}
function nbRuleChanged(pg) {
  if (pg.rule && !pg.rule.mode) delete pg.rule;
  touch(pg); nbRehome(); persist();
  const y = view.scrollTop; render(); view.scrollTop = y;
  const a = $(`[data-nbrule="${pg.id}"]`, view); if (a && nbPop) nbPop.anchor = a;
  if (nbPop) { pg.rule = pg.rule || {}; nbPop.cond = pg.rule; nbPopFill(nbRuleHTML(pg)); }
}
document.addEventListener('click', e => {
  if (!nbPop || !nbPop.page || !nbPop.el.contains(e.target)) return;
  const b = e.target.closest('button'); if (!b) return;
  const pg = nbPop.page, r = pg.rule = pg.rule || {}, d = b.dataset;
  if (d.nbrmode != null) { r.mode = d.nbrmode || null; r.scope = null; }
  else if (d.nbrscope) r.scope = d.nbrscope;
  else return;
  nbRuleChanged(pg);
});

/* ============ les pages liées : chaque note va sur la page dont la règle est la sienne ============ */
/* une note posée sur une page liée prend sa valeur quand c'est possible : si elle n'en a pas, ou (force) si on l'y a posée à la main */
function nbGiveValue(n, c, force) {
  if (!c || c.sauf) return false;
  const k = c.k || 'tag';
  if (k === 'fav') { if (!force || n.fav) return false; n.fav = true; touch(n); return true; }
  if (k !== 'tag') return false;
  const t = typeById(c.tag); if (!t) return false;
  let tg = (n.tagv || []).find(x => x.t === t.id);
  const v0 = tg ? tg.v : null, empty = v0 == null || (Array.isArray(v0) && !v0.length) || (t.kind === 'date' && !(v0 || {}).d) || (t.kind === 'echelle' && !(v0 || {}).n);
  if (!empty && !force) return false;
  if (!empty && nbTest(n, c)) return false;
  const op = c.op || (t.kind === 'choix' || t.kind === 'multi' ? 'eq' : 'a');
  let v;
  if ((t.kind === 'choix' || t.kind === 'multi') && op === 'eq' && c.val) v = t.kind === 'multi' ? [...new Set([...(Array.isArray(v0) ? v0 : []), c.val])] : c.val;
  else if (t.kind === 'case' && (op === 'coche' || op === 'pascoche')) v = op === 'coche';
  else if (t.kind === 'date' && op === 'auj') v = { ...(v0 || {}), d: nbISO(new Date()) };
  else if (t.kind === 'echelle' && (op === 'eeq' || op === 'emin') && c.val) v = { n: +c.val, d: [] };
  else if (t.kind === 'note' && op === 'min' && c.val) v = +c.val;
  else return false;
  if (!tg) { tg = { t: t.id, v: null }; (n.tagv = n.tagv || []).push(tg); }
  tg.v = v; touch(n); return true;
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
function nbRehome() {
  const lies = db.nodes.filter(p => p.kind === 'page' && !p.deleted && p.rule && p.rule.mode === 'lie' && nbCondReady(p.rule));
  const order = nbTocOrder(); lies.sort((a, b) => order(a) - order(b));
  const byId = new Map(lies.map(p => [p.id, p])), snaps = new Map(), moves = [];
  const snap = n => { if (!snaps.has(n)) snaps.set(n, { pageId: n.pageId, bookId: n.bookId, tagv: JSON.stringify(n.tagv || []), fav: n.fav, updatedAt: n.updatedAt }); };
  const move = (n, dest) => { snap(n); moves.push({ n, to: dest }); n.pageId = dest.id; n.bookId = dest.bookId; touch(n); };
  let changed = false;
  /* 1. une note posée à la main sur une page liée en prend la valeur */
  db.notes.forEach(n => {
    if (n.deleted || !n.pageId) return;
    const home = byId.get(n.pageId);
    if (home && n._nbp !== undefined && n._nbp !== n.pageId) { snap(n); if (nbGiveValue(n, home.rule, true)) changed = true; }
    if (n._nbp !== n.pageId) { n._nbp = n.pageId; }
  });
  /* 2. les pages sœurs se partagent leurs notes */
  lies.forEach(p => {
    db.notes.filter(n => !n.deleted && n.pageId === p.id).forEach(n => {
      if (nbGiveValue(n, p.rule, false)) changed = true;
      if (nbHeld(n) || nbMatches(n, p.rule, { page: p })) return;
      const dest = lies.find(q => q !== p && q.bookId === p.bookId && (q.parentId || null) === (p.parentId || null) && nbMatches(n, q.rule, { page: q }));
      if (dest) move(n, dest);
    });
  });
  /* 3. les pages qui attirent : les notes de tout un chapitre (ou du livre) qui suivent leur règle, sauf celles déjà gardées */
  lies.forEach(p => {
    const pool = nbAttractPages(p); if (!pool) return;
    const ids = new Set(pool.map(x => x.id));
    db.notes.filter(n => !n.deleted && n.pageId !== p.id && ids.has(n.pageId)).forEach(n => {
      if (nbHeld(n)) return;
      const home = byId.get(n.pageId); if (home && nbMatches(n, home.rule, { page: home })) return;
      if (nbMatches(n, p.rule, { page: p })) move(n, p);
    });
  });
  moves.forEach(m => { m.n._nbp = m.n.pageId; });
  if (moves.length) nbMovedToast(moves, snaps);
  return moves.length || changed;
}
/* « 3 notes sont passées dans Fait · Annuler » */
function nbMovedToast(moves, snaps) {
  const dests = [...new Set(moves.map(m => m.to))], n = new Set(moves.map(m => m.n)).size;
  const msg = dests.length === 1 ? `${n > 1 ? n + ' notes sont passées' : 'Une note est passée'} dans « ${dests[0].title || 'Page sans nom'} ».` : `${n} notes ont changé de page.`;
  setTimeout(() => toast(msg, 'Annuler', () => {
    snaps.forEach((s, note) => {
      if (!moves.some(m => m.n === note)) return;
      Object.assign(note, { pageId: s.pageId, bookId: s.bookId, tagv: JSON.parse(s.tagv), fav: s.fav, updatedAt: s.updatedAt });
      note._nbp = note.pageId; note.nbStay = note.pageId; note.nbStayAt = note.updatedAt;
    });
    persist(); nbRerender();
  }), 0);
}

/* ============ « Pas avant le… » : une note qui attend sa date ============ */
const nbWaiting = n => !!n.until && n.until > nbISO(new Date());
const nbBack = n => !!n.until && !nbWaiting(n) && !n.nbBack;

/* ============ ce que montre une page : ses notes (sauf celles qui attendent), et, en miroir, celles qui suivent la règle ============ */
function nbPageNotes(pg) {
  const own = notesOf(pg.id).filter(n => !nbWaiting(n)), r = pg.rule;
  let out = own;
  if (r && r.mode === 'miroir' && nbCondReady(r)) {
    let pages;
    if (r.scope === 'tous') pages = db.nodes.filter(p => p.kind === 'page' && !p.deleted);
    else if (r.scope === 'livre') pages = pagesOf(pg.bookId);
    else { const parent = pg.parentId; pages = parent ? [nodeById(parent), ...nbDescendants(nodeById(parent))].filter(x => x && x.kind === 'page') : pagesOf(pg.bookId).filter(p => !p.parentId); }
    const ids = new Set(pages.map(p => p.id)), ctx = { page: pg };
    const mirrored = db.notes.filter(n => !n.deleted && !nbWaiting(n) && n.pageId !== pg.id && ids.has(n.pageId) && nbMatches(n, r, ctx)).sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
    out = [...own, ...mirrored];
  }
  out = typeof nbSortPage === 'function' ? nbSortPage(pg, out) : out;
  return [...out.filter(nbBack), ...out.filter(n => !nbBack(n))];   /* les notes revenues d'abord */
}
