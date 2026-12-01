/* Ink Notebook — le lien entre l'app (la maquette devenue app) et l'appareil.
   La maquette gardait tout dans le stockage du navigateur. Dans l'app :
   - les données sont enregistrées dans un fichier de l'appareil (PC : dossier de l'app ; Android : fichiers de l'app) ;
   - les médias (images, vocaux, fichiers) sont rangés à part, un fichier par média, nommé par son empreinte :
     le fichier des données reste léger et la synchro n'envoie chaque média qu'une fois ;
   - chaque élément (livre, page, note, étiquette, style…) reçoit une date de modification « _m », tenue ici,
     pour que la synchro sache quelle version garder.
   Plateformes : window.grimoireDesktop (PC, voir desktop/preload.js), window.NBAndroid (Android, voir src/),
   sinon le navigateur (développement : localStorage + IndexedDB). */
(function () {
  'use strict';
  var MEDIA_MIN = 4096;          /* une donnée « data: » plus longue que ça devient un média à part */
  var REF = 'nbmedia:';
  var SAVE_DELAY = 700;

  /* ---------- les plateformes ---------- */
  function desktopBackend(d) {
    return {
      platform: 'desktop',
      load: function () { return d.store.load(); },
      save: function (s) { return d.store.save(s); },
      mediaGet: function (k) { return d.store.mediaGet(k); },
      mediaPut: function (k, v) { return d.store.mediaPut(k, v); },
      mediaList: function () { return d.store.mediaList(); },
    };
  }
  function bridgeBackend(b) {
    return {
      platform: 'android',
      load: function () { return b.call('load'); },
      save: function (s) { return b.call('save', s); },
      mediaGet: function (k) { return b.call('mediaGet', k); },
      mediaPut: function (k, v) { return b.call('mediaPut', k, v); },
      mediaList: function () { return b.call('mediaList'); },
    };
  }
  function browserBackend() {
    var KEY = 'grimoire-notebook-app';
    var dbp = null;
    function idb() {
      if (dbp) return dbp;
      dbp = new Promise(function (res, rej) {
        var r = indexedDB.open('grimoire-notebook-media', 1);
        r.onupgradeneeded = function () { r.result.createObjectStore('m'); };
        r.onsuccess = function () { res(r.result); };
        r.onerror = function () { rej(r.error); };
      });
      return dbp;
    }
    function tx(mode, fn) {
      return idb().then(function (db) {
        return new Promise(function (res, rej) {
          var t = db.transaction('m', mode), q = fn(t.objectStore('m'));
          t.oncomplete = function () { res(q && q.result); };
          t.onerror = function () { rej(t.error); };
        });
      });
    }
    return {
      platform: 'web',
      load: function () { try { return Promise.resolve(localStorage.getItem(KEY)); } catch (e) { return Promise.resolve(null); } },
      save: function (s) { try { localStorage.setItem(KEY, s); } catch (e) { } return Promise.resolve(); },
      mediaGet: function (k) { return tx('readonly', function (s) { return s.get(k); }); },
      mediaPut: function (k, v) { return tx('readwrite', function (s) { return s.put(v, k); }); },
      mediaList: function () { return tx('readonly', function (s) { return s.getAllKeys(); }); },
    };
  }
  /* Android : le pont est glissé dans la page au démarrage ; s'il arrive un peu après, on l'attend (3 s au plus) */
  var onAndroid = location.href.indexOf('file:///android_asset/') === 0;
  function pick() { return window.grimoireDesktop ? desktopBackend(window.grimoireDesktop) : window.NBAndroid ? bridgeBackend(window.NBAndroid) : browserBackend(); }
  var B = null;
  var backendP = new Promise(function (res) {
    if (!onAndroid || window.NBAndroid) return res(B = pick());
    var t0 = Date.now(), iv = setInterval(function () {
      if (window.NBAndroid || Date.now() - t0 > 3000) { clearInterval(iv); res(B = pick()); }
    }, 25);
  });

  /* ---------- les médias ---------- */
  var mediaKeyOf = new Map();   /* donnée « data: » → clé */
  var mediaByKey = new Map();   /* clé → donnée « data: » (ce qui est connu dans cette session) */
  var mediaStored = new Set();  /* clés déjà enregistrées sur l'appareil */
  function hex(buf) { return Array.prototype.map.call(new Uint8Array(buf), function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); }
  function keyOf(data) {
    var k = mediaKeyOf.get(data);
    if (k) return Promise.resolve(k);
    return crypto.subtle.digest('SHA-256', new TextEncoder().encode(data)).then(function (h) {
      k = 'm' + hex(h).slice(0, 40);
      mediaKeyOf.set(data, k); mediaByKey.set(k, data);
      return k;
    });
  }
  /* remplace chaque grosse donnée « data: » par une référence, et enregistre le média s'il est nouveau */
  function externalize(node, jobs) {
    if (Array.isArray(node)) { node.forEach(function (v, i) { if (typeof v === 'string' && v.length > MEDIA_MIN && v.slice(0, 5) === 'data:') jobs.push([node, i, v]); else if (v && typeof v === 'object') externalize(v, jobs); }); return; }
    for (var k in node) {
      var v = node[k];
      if (typeof v === 'string' && v.length > MEDIA_MIN && v.slice(0, 5) === 'data:') jobs.push([node, k, v]);
      else if (v && typeof v === 'object') externalize(v, jobs);
    }
  }
  function collectRefs(node, out) {
    if (Array.isArray(node)) { node.forEach(function (v, i) { if (typeof v === 'string' && v.slice(0, REF.length) === REF) out.push([node, i, v.slice(REF.length)]); else if (v && typeof v === 'object') collectRefs(v, out); }); return out; }
    for (var k in node) {
      var v = node[k];
      if (typeof v === 'string' && v.slice(0, REF.length) === REF) out.push([node, k, v.slice(REF.length)]);
      else if (v && typeof v === 'object') collectRefs(v, out);
    }
    return out;
  }
  function putMedia(k, data) {
    mediaByKey.set(k, data);
    if (mediaStored.has(k)) return Promise.resolve();
    return B.mediaPut(k, data).then(function () { mediaStored.add(k); });
  }
  function getMedia(k) {
    if (mediaByKey.has(k)) return Promise.resolve(mediaByKey.get(k));
    return Promise.resolve(B.mediaGet(k)).then(function (v) { if (v) { mediaByKey.set(k, v); mediaKeyOf.set(v, k); mediaStored.add(k); } return v || null; });
  }
  /* un document avec références → les données complètes (médias réinsérés) */
  function inline(doc) {
    var refs = collectRefs(doc, []);
    return Promise.all(refs.map(function (r) { return getMedia(r[2]).then(function (v) { r[0][r[1]] = v || ''; }); })).then(function () { return doc; });
  }
  /* les données complètes → un document avec références (les médias sont enregistrés au passage) */
  function outline(doc) {
    var jobs = [];
    externalize(doc, jobs);
    return Promise.all(jobs.map(function (j) { return keyOf(j[2]).then(function (k) { j[0][j[1]] = REF + k; return putMedia(k, j[2]); }); })).then(function () { return doc; });
  }

  /* ---------- les dates de modification (pour la synchro) ---------- */
  var stamps = new Map();   /* « collection:id » → { h: contenu, m: date } */
  function bare(rec) { var c = {}; for (var k in rec) if (k !== '_m') c[k] = rec[k]; return JSON.stringify(c); }
  function eachRecord(db, fn) {
    if (!db) return;
    Object.keys(db).forEach(function (col) {
      var v = db[col];
      if (col === '_stamps') return;
      if (Array.isArray(v)) v.forEach(function (r) { if (r && typeof r === 'object' && r.id != null) fn(col + ':' + r.id, r, null); });
      else if (v && typeof v === 'object') Object.keys(v).forEach(function (k) { fn(col + '.' + k, v[k], v); });
    });
  }
  /* note la date de chaque élément qui a changé depuis le dernier enregistrement */
  function stamp(db, now) {
    var objStamps = db._stamps || (db._stamps = {});
    eachRecord(db, function (key, rec, parent) {
      var h = parent ? JSON.stringify(rec) : bare(rec), prev = stamps.get(key);
      var m = prev ? (prev.h === h ? prev.m : now) : (parent ? (objStamps[key] || now) : (rec._m || Date.parse(rec.updatedAt || '') || now));
      stamps.set(key, { h: h, m: m });
      if (parent) objStamps[key] = m; else rec._m = m;
    });
    /* l'ordre des éléments (ex. les livres réordonnés dans la bibliothèque) */
    Object.keys(db).forEach(function (col) {
      if (!Array.isArray(db[col])) return;
      var key = col + '#ordre', h = db[col].map(function (r) { return r && r.id; }).join(','), prev = stamps.get(key);
      var m = prev ? (prev.h === h ? prev.m : now) : (objStamps[key] || 0);
      stamps.set(key, { h: h, m: m }); objStamps[key] = m;
    });
  }
  function learnStamps(db) {
    stamps.clear();
    var objStamps = (db && db._stamps) || {};
    eachRecord(db, function (key, rec, parent) { stamps.set(key, { h: parent ? JSON.stringify(rec) : bare(rec), m: parent ? (objStamps[key] || 0) : (rec._m || 0) }); });
    Object.keys(db || {}).forEach(function (col) {
      if (Array.isArray(db[col])) stamps.set(col + '#ordre', { h: db[col].map(function (r) { return r && r.id; }).join(','), m: objStamps[col + '#ordre'] || 0 });
    });
  }

  /* ---------- l'enregistrement ---------- */
  var cache = null;          /* le texte complet, tel que l'app le lit */
  var pending = null, timer = null, saving = Promise.resolve(), listeners = [];
  function writeNow() {
    clearTimeout(timer); timer = null;
    if (pending == null) return saving;
    var text = pending; pending = null;
    saving = saving.then(function () {
      var doc = JSON.parse(text);
      if (doc.db) stamp(doc.db, Date.now());
      return outline(doc).then(function (d) { return B.save(JSON.stringify(d)); });
    }).catch(function (e) { console.error('Enregistrement impossible', e); });
    saving.then(function () { listeners.forEach(function (f) { try { f(); } catch (e) { } }); });
    return saving;
  }

  var readyP = backendP.then(function () { return B.load(); }).then(function (text) {
    if (!text) return null;
    var doc = JSON.parse(text);
    return inline(doc).then(function (d) { if (d.db) learnStamps(d.db); return JSON.stringify(d); });
  }).catch(function (e) { console.error('Lecture impossible', e); return null; }).then(function (t) {
    cache = t;
    return Promise.resolve(B.mediaList()).then(function (l) { (l || []).forEach(function (k) { mediaStored.add(k); }); }).catch(function () { });
  });

  window.NBHost = {
    platform: '',
    ready: function () { return readyP; },
    /* lu par l'app au démarrage, comme localStorage.getItem */
    getItem: function () { return cache; },
    /* appelé par l'app à chaque changement, comme localStorage.setItem ; l'écriture attend un court instant */
    setItem: function (key, text) {
      cache = text; pending = text;
      clearTimeout(timer); timer = setTimeout(writeNow, SAVE_DELAY);
    },
    /* écrit tout de suite ce qui attend (avant de fermer, avant une synchro) */
    flush: function () { return writeNow(); },
    onSaved: function (f) { listeners.push(f); },
    /* pour la synchro */
    outline: function (doc) { return outline(doc); },
    inline: function (doc) { return inline(doc); },
    getMedia: getMedia,
    hasLocalMedia: function (k) { return mediaStored.has(k) || mediaByKey.has(k); },
    putMedia: putMedia,
    stampsNow: function (db) { stamp(db, Date.now()); },
    learnStamps: learnStamps,
    REF: REF,
    update: null,
    google: null,
    version: '',
  };
  /* ce que la plateforme offre (connu une fois le pont en place) */
  backendP.then(function () {
    var d = window.grimoireDesktop, a = window.NBAndroid, H = window.NBHost;
    H.platform = B.platform;
    H.update = (d && d.update) || (a && a.update) || null;
    H.google = (d && d.google) || (a && a.google) || null;
    H.version = (d && d.appVersion) || (a && a.appVersion) || '';
    /* PC : avant de fermer, on finit d'écrire */
    if (d && d.onBeforeClose) d.onBeforeClose(function () { return writeNow(); });
    /* Android : l'app passe en arrière-plan */
    if (a && a.onPause) a.onPause(function () { return writeNow(); });
  });
  window.addEventListener('pagehide', function () { writeNow(); });
})();
