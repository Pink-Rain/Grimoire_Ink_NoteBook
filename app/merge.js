/* Note Book — la fusion de deux versions des données (cet appareil et le Drive).
   Élément par élément (un livre, un chapitre, une page, une note, un type d'étiquette, un style…) :
   on garde la version modifiée le plus récemment (« _m », tenue par host.js). Rien n'est jamais effacé
   pour de vrai (« deleted »), donc une suppression se propage comme une modification.
   Les collections-objets (scopeCfg, libStickers…) se fusionnent clé par clé, avec les dates de db._stamps.
   L'ordre d'une collection (ex. les livres réordonnés) suit le côté qui l'a changé en dernier. */
(function (racine) {
  'use strict';
  function stampsOf(db) { return (db && db._stamps) || {}; }

  function mergeArray(col, L, R, sl, sr, out) {
    var byL = new Map(), byR = new Map();
    L.forEach(function (r) { if (r && r.id != null) byL.set(r.id, r); });
    R.forEach(function (r) { if (r && r.id != null) byR.set(r.id, r); });
    var pick = new Map();
    byL.forEach(function (l, id) { var r = byR.get(id); pick.set(id, !r || (l._m || 0) >= (r._m || 0) ? l : r); });
    byR.forEach(function (r, id) { if (!byL.has(id)) pick.set(id, r); });
    /* l'ordre : celui du côté le plus récent, puis, à la fin, ce qui n'y figure pas (un livre créé ailleurs
       prend la place suivante, sans déplacer les autres) */
    var oKey = col + '#ordre', lFirst = (sl[oKey] || 0) >= (sr[oKey] || 0);
    var first = lFirst ? L : R, second = lFirst ? R : L, ids = [], seen = new Set();
    first.forEach(function (r) { if (r && r.id != null && !seen.has(r.id)) { seen.add(r.id); ids.push(r.id); } });
    second.forEach(function (r) { if (r && r.id != null && !seen.has(r.id)) { seen.add(r.id); ids.push(r.id); } });
    out.stamps[oKey] = Math.max(sl[oKey] || 0, sr[oKey] || 0);
    return ids.map(function (id) { return pick.get(id); });
  }

  function mergeObject(col, L, R, sl, sr, out) {
    var res = {}, keys = new Set(Object.keys(L || {}).concat(Object.keys(R || {})));
    keys.forEach(function (k) {
      var key = col + '.' + k, inL = L && k in L, inR = R && k in R;
      var useL = inL && (!inR || (sl[key] || 0) >= (sr[key] || 0));
      res[k] = useL ? L[k] : R[k];
      out.stamps[key] = Math.max(sl[key] || 0, sr[key] || 0);
    });
    return res;
  }

  /* fusionne deux « db » ; renvoie une nouvelle db (les éléments eux-mêmes sont partagés, pas copiés) */
  function merge(local, remote) {
    if (!remote) return local;
    if (!local) return remote;
    var sl = stampsOf(local), sr = stampsOf(remote), out = { stamps: {} }, db = {};
    var cols = new Set(Object.keys(local).concat(Object.keys(remote)));
    cols.forEach(function (col) {
      if (col === '_stamps') return;
      var L = local[col], R = remote[col];
      if (Array.isArray(L) || Array.isArray(R)) db[col] = mergeArray(col, L || [], R || [], sl, sr, out);
      else if ((L && typeof L === 'object') || (R && typeof R === 'object')) db[col] = mergeObject(col, L, R, sl, sr, out);
      else db[col] = L !== undefined ? L : R;
    });
    /* garder aussi les dates qui ne concernent aucune clé vue ici */
    [sr, sl].forEach(function (s) { Object.keys(s).forEach(function (k) { if (!(k in out.stamps)) out.stamps[k] = s[k]; }); });
    db._stamps = out.stamps;
    return db;
  }

  /* vrai si les deux db ont le même contenu (sans compter les dates d'ordre) */
  function same(a, b) { return JSON.stringify(a) === JSON.stringify(b); }

  var NBMerge = { merge: merge, same: same };
  if (typeof module === 'object' && module.exports) module.exports = NBMerge; else racine.NBMerge = NBMerge;
})(typeof globalThis !== 'undefined' ? globalThis : this);
