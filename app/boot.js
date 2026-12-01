/* Ink Notebook — le démarrage : on attend que les données soient lues sur l'appareil (host.js),
   puis on charge l'app (notebook.js, la maquette) et ce que l'app y ajoute (ext.js). */
(function () {
  'use strict';
  window.NB_APP = true;
  /* les données d'un premier lancement : une bibliothèque vide */
  window.nbEmptyDb = function () {
    return { books: [], nodes: [], notes: [], tagTypes: [], presets: [], styles: [], scopeCfg: {}, libStickers: { pc: [], phone: [] } };
  };
  function load(src) {
    return new Promise(function (res, rej) {
      var s = document.createElement('script');
      s.src = src; s.async = false; s.onload = res; s.onerror = function () { rej(new Error('Chargement impossible : ' + src)); };
      document.body.appendChild(s);
    });
  }
  window.NBHost.ready().then(function () { return load('notebook.js'); }).then(function () { return load('ext.js'); }).then(function () { return load('organiser.js'); }).catch(function (e) {
    console.error(e);
    document.body.insertAdjacentHTML('beforeend', '<p style="font-family:serif;padding:24px">Ink Notebook n’a pas pu démarrer : ' + String(e.message || e) + '</p>');
  });
})();
