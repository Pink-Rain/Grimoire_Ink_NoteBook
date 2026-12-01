/* Page de présentation : la poussière d'encre du fond et les sceaux des livres (sceau.js, fichier de ClaudeIcones).
   Les deux livres sont ceux de la maquette (exemple.html de ClaudeIcones), avec leur tirage : ils donnent
   toujours le même sceau. Taille d'affichage comme dans l'app : ×2,5 sur PC, ×1,5 sur téléphone. */
(function () {
  'use strict';
  function hash(str) { var h = 2166136261; for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function rng(seed) { var s = (seed >>> 0) || 1; return function () { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
  var f1 = function (n) { return Math.round(n * 10) / 10; };

  var page = function () { var l = []; for (var i = 0; i < arguments.length; i++) l.push({ largeur: arguments[i] }); return { postits: l }; };
  var LIVRES = {
    b1: { tirage: 40, livre: { chapitres: [
      { pages: [page(1, 1, 2, 1), page(3, 1), page(1, 2, 2, 1, 1)], sous: [{ pages: [page(1, 1)], sous: [] }] },
      { pages: [page(2, 2, 1), page(1)], sous: [] },
      { pages: [page(1, 1, 1, 3, 1, 1), page(2), page(1, 1), page(3, 3)], sous: [{ pages: [], sous: [] }, { pages: [page(1)], sous: [] }, { pages: [], sous: [] }] },
      { pages: [page(1, 2), page(1, 1, 1, 1)], sous: [] }] } },
    b2: { tirage: 41, livre: { chapitres: [
      { pages: [page(1, 1, 1), page(2, 1)], sous: [] },
      { pages: [page(3), page(1, 1, 2, 2, 1)], sous: [{ pages: [page(1)], sous: [] }] }] } }
  };

  var phone = function () { return window.matchMedia('(max-width: 860px)').matches; };

  /* Le sceau en SVG, agrandi de k (le dessin est vectoriel : il reste net). */
  function sealSVG(livre, tirage, k) {
    var s = window.NoteBookSceau.sceau(livre, { tirage: tirage }), T = Math.round(s.taille * k);
    return s.svg.replace(/width="\d+" height="\d+"/, 'width="' + T + '" height="' + T + '"');
  }

  function drawBooks() {
    var k = phone() ? 1.5 : 2.5;
    document.querySelectorAll('[data-book]').forEach(function (fig) {
      var b = LIVRES[fig.dataset.book], old = fig.querySelector('svg');
      if (old) old.remove();
      fig.insertAdjacentHTML('afterbegin', sealSVG(b.livre, b.tirage, k));
    });
    /* Le même livre qui grandit : 1, 2 puis 4 chapitres */
    var g = document.querySelector('.growth');
    if (g) {
      var L = LIVRES.b1, kg = phone() ? .9 : 1.2, html = '';
      [1, 2, 4].forEach(function (n) {
        html += '<figure>' + sealSVG({ chapitres: L.livre.chapitres.slice(0, n) }, L.tirage, kg) +
          '<figcaption class="mono faint">' + n + (n > 1 ? ' chapitres' : ' chapitre') + '</figcaption></figure>';
      });
      g.innerHTML = html;
    }
  }

  /* La poussière d'encre : des points semés par carreaux (comme dans la bibliothèque de l'app). */
  function drawDust() {
    var svg = document.querySelector('.poussiere');
    if (!svg) return;
    var W = document.documentElement.clientWidth, H = document.body.scrollHeight, C = 220, out = '';
    for (var gy = 0; gy * C < H; gy++) for (var gx = 0; gx * C < W; gx++) {
      var r = rng(hash('poussiere-' + gx + '-' + gy));
      for (var i = 0; i < 9; i++) {
        var x = (gx + r()) * C, y = (gy + r()) * C, a = r(), sz = r(), op = r();
        if (x > W - 4 || y > H - 8 || a > .45) continue;
        out += '<circle cx="' + f1(x) + '" cy="' + f1(y) + '" r="' + (.35 + sz * sz * 1.2).toFixed(2) + '" fill="currentColor" opacity="' + (.08 + .16 * op).toFixed(2) + '"/>';
      }
    }
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    svg.innerHTML = out;
  }

  function draw() { drawBooks(); drawDust(); }
  draw();
  requestAnimationFrame(function () { document.body.classList.add('is-ready'); });
  var wasPhone = phone(), t;
  window.addEventListener('resize', function () {
    clearTimeout(t);
    t = setTimeout(function () { if (phone() !== wasPhone) { wasPhone = phone(); drawBooks(); } drawDust(); }, 150);
  });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(drawDust);
})();
