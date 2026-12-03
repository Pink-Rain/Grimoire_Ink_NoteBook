/* Ink Notebook — le démarrage : on attend que les données soient lues sur l'appareil (host.js),
   puis on charge l'app (notebook.js, la maquette) et ce que l'app y ajoute (ext.js… telephone.js, en dernier). */
(function () {
  'use strict';
  window.NB_APP = true;
  /* pour essayer dans un navigateur : ?demo ouvre les livres d'exemple de la maquette (jamais dans l'app) */
  window.NB_DEMO = !window.grimoireDesktop && !window.NBAndroid && /[?&]demo\b/.test(location.search);
  /* les données d'un premier lancement : une bibliothèque vide */
  window.nbEmptyDb = function () {
    return { books: [], nodes: [], notes: [], tagTypes: [], presets: [], styles: [], scopeCfg: {}, libStickers: { pc: [], phone: [] } };
  };
  /* une case dessinée à la main (le dessin des listes à cocher) : pour l'étiquette « Case à cocher » */
  window.nbCaseHTML = function (on, seed) {
    return '<span class="nbcase" aria-label="' + (on ? 'oui' : 'non') + '">' + window.Ink.checkSVG(on, seed || 7) + '</span>';
  };
  /* les étiquettes « Case à cocher » d'une note : sur la ligne de son titre (ou de sa première ligne), à gauche ;
     on les coche en les touchant (organiser.js) */
  window.nbCaseWrap = function (note, inner) {
    var tv = (note.tagv || []), boxes = '';
    tv.forEach(function (tg, i) {
      var t = tg.t && typeof typeById === 'function' ? typeById(tg.t) : null;   /* typeById : défini par la maquette */
      if (t && t.kind === 'case') boxes += '<button class="nbcasetitle" data-nbcasetoggle="' + note.id + ':' + i + '" title="' + String(t.name).replace(/"/g, '&quot;') + '" aria-label="' + String(t.name).replace(/"/g, '&quot;') + (tg.v ? ' : cochée' : ' : pas cochée') + '">' + window.nbCaseHTML(!!tg.v, note.seed + i) + '</button>';
    });
    /* 0.7.1 : les cases sont dans la zone des étiquettes (sortes.js, tagGroups) ; plus rien sur la ligne du titre */
    return window.NB_CASE_TITRE && boxes ? '<div class="nbcaseline"><span class="nbcases">' + boxes + '</span><div class="nbcasecontent">' + inner + '</div></div>' : inner;
  };
  /* l'espacement des notes (Réglages) : un facteur sur l'écart de la maquette */
  window.NB_GAPS = [['serre', 'Serré', 0.5], ['normal', 'Normal', 1], ['aere', 'Aéré', 1.75], ['large', 'Très aéré', 2.6]];
  window.nbGapK = function () {
    var k = (typeof settings !== 'undefined' && settings.nbGap) || 'normal';   /* settings : défini par la maquette */
    var g = window.NB_GAPS.filter(function (x) { return x[0] === k; })[0];
    return g ? g[2] : 1;
  };
  /* le Brouillon s'appelle « Page volante » ou « Pages volantes », selon ce qu'il contient */
  window.nbVolantes = function () {
    var n = typeof nbDrafts === 'function' ? nbDrafts().length : typeof drafts === 'function' ? drafts().length : 0;   /* drafts : défini par la maquette */
    return n === 1 ? 'Page volante' : 'Pages volantes';
  };
  /* le menu d'un livre ne montre pas les pages et chapitres « au repos » (Réglages de la page, Atelier › Sommaire) */
  window.nbMenuKids = function (kids) { return kids.filter(function (x) { return x.etat !== 'repos'; }); };
  /* une adresse neuve à chaque chargement (PC, 0.7.2) : après « Recharger » (mise à jour légère), Chromium reprenait
     notebook.js, sortes.js… de sa mémoire — mêmes adresses, app://notebook/… — sans même les redemander, et l'app restait
     l'ancienne jusqu'au redémarrage. Pas sur Android (file://) : chaque version y a déjà son propre dossier. */
  var BUST = location.protocol === 'file:' ? '' : '?r=' + Date.now().toString(36);
  function load(src) {
    return new Promise(function (res, rej) {
      var s = document.createElement('script');
      s.src = src + BUST; s.async = false; s.onload = res; s.onerror = function () { rej(new Error('Chargement impossible : ' + src)); };
      document.body.appendChild(s);
    });
  }
  /* l'ordre compte : chaque fichier peut reprendre ce que les précédents ont posé (0.7.0 : habit.js, sortes.js, puis les écrans) */
  var FILES = ['notebook.js', 'habit.js', 'sortes.js', 'ext.js', 'organiser.js', 'regard.js', 'formes.js', 'pages.js', 'modules.js', 'types.js', 'gestes.js',
    'atelier.js', 'reglages.js', 'tableau.js', 'note.js', 'autres.js', 'telephone.js'];
  FILES.reduce(function (p, f) { return p.then(function () { return load(f); }); }, window.NBHost.ready()).then(function () {
    /* tout est chargé : on redessine une fois, avec ce que les derniers fichiers ont posé (sinon le premier écran et le menu
       restent ceux de la maquette jusqu'au premier changement de page — 0.7.1) */
    try { if (typeof render === 'function') render(); } catch (e) { console.error(e); }
    window.NB_READY = true;
  }).catch(function (e) {
    console.error(e);
    document.body.insertAdjacentHTML('beforeend', '<p style="font-family:serif;padding:24px">Ink Notebook n’a pas pu démarrer : ' + String(e.message || e) + '</p>');
  });
})();
