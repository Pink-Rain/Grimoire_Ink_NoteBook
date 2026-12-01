/* Note Book — le sceau d'un livre (bibliothèque).
   FICHIER GÉNÉRÉ par « node moteur/export-sceau.cjs » depuis moteur/encre.js (dépôt ClaudeIcones) : ne pas retoucher.
   Aucune dépendance. Mode d'emploi : export/notebook/LISEZ-MOI.md, section « Le sceau d'un livre ». */
(function (racine) {
  'use strict';
  var TAU = Math.PI * 2;
  var OPQ = function (v) { return Math.round(v * 1000) / 1000; };
  var angDiff = function (a, b) { return ((a - b) % TAU + 3 * Math.PI) % TAU - Math.PI; };
  function hash(str) { var h = 2166136261; for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function rng(seed) { var s = (seed >>> 0) || 1; return function () { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
  function noise1(seed) {
    var r = rng(seed), v = []; for (var i = 0; i < 97; i++) v.push(r() * 2 - 1);
    return function (t) { var i = Math.floor(t), f = t - i, u = f * f * (3 - 2 * f), a = v[((i % 97) + 97) % 97], b = v[(((i + 1) % 97) + 97) % 97]; return a + (b - a) * u; };
  }
  function f1(n) { return (Math.round(n * 10) / 10).toString(); }
  function curve(pts, closed) {
    if (pts.length < 2) return '';
    var P = closed ? [pts[pts.length - 1]].concat(pts, [pts[0], pts[1]]) : [pts[0]].concat(pts, [pts[pts.length - 1]]);
    var d = 'M' + f1(P[1][0]) + ' ' + f1(P[1][1]);
    for (var i = 1; i < P.length - 2; i++) {
      var p0 = P[i - 1], p1 = P[i], p2 = P[i + 1], p3 = P[i + 2];
      d += ' C' + f1(p1[0] + (p2[0] - p0[0]) / 6) + ' ' + f1(p1[1] + (p2[1] - p0[1]) / 6) + ' ' + f1(p2[0] - (p3[0] - p1[0]) / 6) + ' ' + f1(p2[1] - (p3[1] - p1[1]) / 6) + ' ' + f1(p2[0]) + ' ' + f1(p2[1]);
    }
    return d + (closed ? ' Z' : '');
  }
  function polyD(pts, closed) {
    var px = Math.round(pts[0][0] * 10), py = Math.round(pts[0][1] * 10), d = 'M' + px / 10 + ' ' + py / 10 + 'l';
    for (var i = 1; i < pts.length; i++) {
      var x = Math.round(pts[i][0] * 10), y = Math.round(pts[i][1] * 10), dx = (x - px) / 10, dy = (y - py) / 10;
      d += (i > 1 && dx >= 0 ? ' ' : '') + dx + (dy >= 0 ? ' ' : '') + dy; px = x; py = y;
    }
    return d + (closed ? 'z' : '');
  }
  function handLine(x0, y0, x1, y1, seed, o) {
    var r = rng(seed), n = noise1(seed + 1);
    var dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L, nx = -uy, ny = ux;
    var e0 = o.over * (0.2 + r()), e1 = o.over * (0.2 + r()), bow = (r() * 2 - 1) * o.bow;
    var m = Math.max(3, Math.round(L / 22)), pts = [];
    for (var k = 0; k <= m; k++) {
      var t = k / m, along = -e0 + (L + e0 + e1) * t, off = o.amp * n(k * 0.7) + bow * Math.sin(Math.PI * t);
      pts.push([x0 + ux * along + nx * off, y0 + uy * along + ny * off]);
    }
    return curve(pts);
  }
  function sceauLivre(pen, livre, o) {
    /* Le sceau d'un livre, d'après les images 1, 13 et 14 de la planche de recherche.
       — un anneau par chapitre, le premier au centre ; l'espace qui suit un anneau dépend du nombre de pages
         du chapitre (6 + 4 × √pages, 30 au plus) ; tracé comme à la plume, l'anneau gonfle en fuseau là où ses post-it partent (image 13)
         et devient presque invisible ailleurs ;
       — un trait par post-it, qui part de l'anneau de son chapitre vers l'extérieur et s'arrête sur l'anneau
         suivant (pour le dernier chapitre, sur un anneau invisible) ; ceux d'une même page sont côte à côte,
         en éventail depuis leur fuseau (images 13 et 14) ; la largeur du post-it donne l'épaisseur du trait
         (1 très fin, 2 normal, 3 un peu plus épais) ;
       — les sous-chapitres : des fils transparents qui suivent le chapitre et ondulent, d'autant plus qu'il
         y a de sous-chapitres. o.faisceau : 'voile' (adopté : un voile de fils, image 1) ou 'fils'.
       o.decentre (0 à 1, adopté : 1) : les anneaux ne partagent plus tout à fait le même centre.
       Tout est fixé par le tirage : un même livre donne toujours le même sceau.
       livre = { chapitres: [noeud] } ; noeud = { pages: [page], sous: [noeud] } ;
       page = { postits: n, largeurs: [1|2|3, …] } ou { postits: [{ largeur }, …] } */
    o = Object.assign({ cx: 0, cy: 0, seed: 1, r0: 16, decentre: 1, faisceau: 'voile' }, o);
    var C = o.couches || { anneaux: 1, postits: 1, sous: 1 }, nCh = livre.chapitres.length;
    var toutesPages = function (n, out) { (n.pages || []).forEach(function (p) { out.push(p); }); (n.sous || []).forEach(function (s2) { toutesPages(s2, out); }); return out; };
    var nbSous = function (n) { var k = 0; (n.sous || []).forEach(function (s2) { k += 1 + nbSous(s2); }); return k; };
    var largeurs = function (p) {
      if (Array.isArray(p.postits)) return p.postits.map(function (x) { return (x && x.largeur) || 1; });
      var out = []; for (var i = 0; i < (p.postits || 0); i++) out.push((p.largeurs && p.largeurs[i]) || 1); return out;
    };
    var EPAIS = { 1: .2, 2: .45, 3: .8 };
    /* un bruit qui fait le tour sans couture : K ondulations par tour */
    var tourne = function (n, K, ang, off) { var t = ((ang / TAU) % 1 + 1) % 1, v = n(t * K + (off || 0)) * (1 - t) + n((t - 1) * K + (off || 0)) * t; return v / Math.sqrt((1 - t) * (1 - t) + t * t); };
    /* la forme de chaque anneau : son rayon (selon les pages des chapitres qui le précèdent), son centre,
       son tremblé. Le dernier reste invisible : il borne les post-it du dernier chapitre. */
    var A = [], Rk = o.r0;
    for (var ka = 0; ka <= nCh; ka++) (function (k) {
      var sd = hash('sceau-ch' + o.seed + '-' + k), r = rng(sd), R = Rk + (r() - .5) * 1.5, n1 = noise1(sd + 3), n2 = noise1(sd + 4);
      var da = r() * TAU, dm = o.decentre * Math.min(4.5, 1.2 + R * .035) * (.5 + r() * .5), cx = o.cx + Math.cos(da) * dm, cy = o.cy + Math.sin(da) * dm;
      var G = { sd: sd, r: r, R: R, cx: cx, cy: cy };
      G.at = function (ang) { return R + 1.1 * tourne(n1, 10, ang, 7) + .35 * tourne(n2, Math.round(R * .75), ang); };
      G.pt = function (ang, rad) { return [cx + Math.cos(ang) * rad, cy + Math.sin(ang) * rad]; };
      /* là où un rayon parti d'un autre centre rencontre cet anneau */
      G.touche = function (x0, y0, ang) {
        var ux = Math.cos(ang), uy = Math.sin(ang), vx = x0 - cx, vy = y0 - cy, b = vx * ux + vy * uy, rho = G.at(ang);
        var t = -b + Math.sqrt(Math.max(0, b * b - (vx * vx + vy * vy) + rho * rho)); return [x0 + ux * t, y0 + uy * t];
      };
      A.push(G);
      if (k < nCh) Rk += Math.min(30, 6 + 4 * Math.sqrt(toutesPages(livre.chapitres[k], []).length));
    })(ka);
    livre.chapitres.forEach(function (ch, k) {
      var G = A[k], sd = G.sd, r = G.r, R = G.R, suivant = A[k + 1];
      /* 1. placer les post-it : une page = des traits côte à côte, du vide entre les pages */
      var P = toutesPages(ch, []).map(largeurs).filter(function (l) { return l.length; }), blocs = [], besoin = 0;
      P.forEach(function (l) { l.forEach(function (w) { besoin += (EPAIS[w] || .2) + .6; }); });
      if (P.length) {
        var trous = P.map(function () { return 5 + r() * r() * 40; });
        trous.forEach(function (t) { besoin += t; });
        var k2 = Math.min(1, TAU * .97 * R / besoin), a = r() * TAU;
        P.forEach(function (l, pi) {
          var angs = [];
          l.forEach(function (w) { var e = (EPAIS[w] || .2) + .6; a += e / 2 * k2 / R; angs.push({ a: a, w: EPAIS[w] || .2 }); a += e / 2 * k2 / R; });
          var c = (angs[0].a + angs[angs.length - 1].a) / 2;
          blocs.push({ angs: angs, c: c, demi: (angs[angs.length - 1].a - angs[0].a) / 2, n: l.length });
          a += trous[pi] * k2 / R;
        });
      }
      /* l'épaisseur de l'anneau : une pression de plume qui va du presque rien au plein,
         et un fuseau autour de chaque page (plus elle a de post-it, plus il est gros) */
      var np = noise1(sd + 9), epais = function (ang) {
        var v = Math.max(0, tourne(np, 14, ang, 3)); var w = .1 + 1.5 * v * v;
        if (C.postits) blocs.forEach(function (b) {
          var d = Math.abs(angDiff(ang, b.c)) * R, L = b.demi * R + 4 + Math.sqrt(b.n) * 2.2;
          if (d < L) w += Math.min(3.4, .7 + Math.sqrt(b.n) * .55) * Math.pow(1 - d / L, 1.7);
        });
        return w;
      };
      /* 2. les sous-chapitres */
      var ns = nbSous(ch);
      if (C.sous && ns) {
        var nb = noise1(sd + 80), nw = noise1(sd + 81), m = Math.max(140, Math.round(R * 7)), gap = suivant.R - R;
        if (o.faisceau === 'voile') {
          /* un voile de fils très fins qui ondulent ensemble et s'écartent par bouffées (image 1) */
          var N = Math.min(24, 8 + 3 * ns), agitV = (3 + Math.min(ns, 8) * 2) * 1.3, K = Math.max(6, Math.round(R * .3)), ouv = Math.min(gap * .45, 3 + ns * .9); var nr2 = noise1(sd + 82), Kr = Math.round(R * 1.5);
          for (var j = 0; j < N; j++) {
            var f = j / (N - 1), q = [];
            for (var i = 0; i < m; i++) {
              var ang = TAU * i / m, env = Math.pow(Math.max(0, tourne(nb, 7, ang, 1)), 1.2) * agitV;
              var onde = tourne(nw, K, ang, f * .3), dep = Math.min(gap * .85, f * ouv + env * f * (1 + .6 * onde + .55 * tourne(nr2, Kr, ang, f * .12)));
              q.push(G.pt(ang, G.at(ang) - .3 + dep));
            }
            pen.s(polyD(q, true), .3, OPQ(.3 + .06 * r()));
          }
        } else {
          var fils = 3 + 2 * Math.min(ns, 6), agit = 1 + Math.min(ns, 8) * 1.1;
          for (var j2 = 0; j2 < fils; j2++) {
            var q2 = [], base = (j2 - (fils - 1) / 2) * .6, part = .55 + .45 * (j2 / Math.max(1, fils - 1)), ph = r() * .6;
            for (var i2 = 0; i2 < m; i2++) {
              var ang2 = TAU * i2 / m, env2 = Math.pow(Math.max(0, tourne(nb, 15, ang2, 1)), 1.6) * agit;
              var onde2 = .5 + .5 * tourne(nw, Math.round(R * 1.3), ang2, j2 * .22 + ph), dep2 = Math.min(gap * .75, env2 * part * (.4 + 1.6 * onde2));
              q2.push(G.pt(ang2, G.at(ang2) + base + dep2));
            }
            pen.s(polyD(q2, true), .28, OPQ(.14 + .16 * r()));
          }
        }
      }
      /* 3. les post-it : un trait chacun, de l'anneau du chapitre jusqu'à l'anneau suivant */
      if (C.postits && blocs.length) {
        var parW = {};
        blocs.forEach(function (b, bi) {
          b.angs.forEach(function (x, t) {
            var a0 = b.c + (x.a - b.c) * .55, p0 = G.pt(a0, G.at(a0)), p1 = suivant.touche(p0[0], p0[1], x.a);
            (parW[x.w] = parW[x.w] || []).push(handLine(p0[0], p0[1], p1[0], p1[1], sd + 300 + bi * 97 + t, { amp: .12, bow: .25, over: 0 }));
          });
        });
        Object.keys(parW).forEach(function (w) { pen.s(parW[w].join(' '), +w, .92); });
      }
      /* 4. l'anneau du chapitre, posé par-dessus : une forme pleine d'épaisseur variable */
      if (C.anneaux) {
        var M = Math.max(160, Math.round(R * 9)), ext = [], int = [];
        for (var i3 = 0; i3 < M; i3++) { var a3 = TAU * i3 / M, rr = G.at(a3), w = epais(a3) / 2; ext.push(G.pt(a3, rr + w)); int.unshift(G.pt(a3, rr - w)); }
        pen.f(polyD(ext, true) + polyD(int, true));
        /* un fil d'encre qui suit le geste, pour que l'anneau ne disparaisse jamais tout à fait */
        var fil = []; for (var i4 = 0; i4 < M; i4 += 2) fil.push(G.pt(TAU * i4 / M, G.at(TAU * i4 / M)));
        pen.s(polyD(fil, true), .22, .55);
      }
    });
    return { rayon: A[nCh].R + 2 };
  }
  function sceauRayon(livre, o) {
    var R = (o && o.r0) || 16, pages = function (n) { var k = (n.pages || []).length; (n.sous || []).forEach(function (s2) { k += pages(s2); }); return k; };
    livre.chapitres.forEach(function (ch) { R += Math.min(30, 6 + 4 * Math.sqrt(pages(ch))); });
    return R + 2;
  }

  /* La plume : elle reçoit les tracés du sceau et les écrit en SVG, à la couleur courante (currentColor). */
  function Plume() { this.items = []; }
  Plume.prototype.s = function (d, w, op) { this.items.push('<path d="' + d + '" fill="none" stroke="currentColor" stroke-width="' + w + '" opacity="' + op + '" stroke-linecap="round" stroke-linejoin="round"/>'); };
  Plume.prototype.f = function (d, op) { this.items.push('<path d="' + d + '" fill="currentColor" opacity="' + (op == null ? 1 : op) + '"/>'); };

  /* sceau(livre, { tirage }) → { svg, taille }
     livre = { chapitres: [chapitre] } ; chapitre = { pages: [page], sous: [chapitre] } ;
     page = { postits: [{ largeur: 1 | 2 | 3 }] }   (ou { postits: n, largeurs: [1, 2, …] })
     tirage : le numéro de tirage du livre (un entier, fixé à sa création).
     taille : la largeur et la hauteur du SVG, en pixels CSS. Le sceau s'affiche à cette taille, jamais mis à l'échelle. */
  function sceau(livre, o) {
    o = o || {};
    var R = Math.ceil(sceauRayon(livre)) + 8, p = new Plume();
    sceauLivre(p, livre, { cx: R, cy: R, seed: o.tirage == null ? 1 : o.tirage });
    return {
      taille: 2 * R,
      svg: '<svg xmlns="http://www.w3.org/2000/svg" width="' + 2 * R + '" height="' + 2 * R + '" viewBox="0 0 ' + 2 * R + ' ' + 2 * R + '" aria-hidden="true">' + p.items.join('') + '</svg>'
    };
  }

  /* dessiner(canvas, livre, { tirage, couleur }) → taille
     La même chose dans un <canvas> : plus léger pour la page quand la bibliothèque a beaucoup de livres.
     couleur : par défaut la couleur CSS du canvas (mettre « color: var(--encre) » dessus) ;
     à redessiner quand le thème change. */
  function dessiner(canvas, livre, o) {
    o = o || {};
    var R = Math.ceil(sceauRayon(livre)) + 8, T = 2 * R, ratio = (typeof devicePixelRatio === 'number' && devicePixelRatio) || 1, traits = [];
    sceauLivre({ s: function (d, w, op) { traits.push([d, w, op]); }, f: function (d, op) { traits.push([d, 0, op == null ? 1 : op]); } }, livre, { cx: R, cy: R, seed: o.tirage == null ? 1 : o.tirage });
    canvas.width = Math.round(T * ratio); canvas.height = Math.round(T * ratio); canvas.style.width = T + 'px'; canvas.style.height = T + 'px';
    var ctx = canvas.getContext('2d'), couleur = o.couleur || getComputedStyle(canvas).color;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0); ctx.clearRect(0, 0, T, T);
    ctx.fillStyle = couleur; ctx.strokeStyle = couleur; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    traits.forEach(function (t) { ctx.globalAlpha = t[2]; var p = new Path2D(t[0]); if (t[1]) { ctx.lineWidth = t[1]; ctx.stroke(p); } else ctx.fill(p); });
    ctx.globalAlpha = 1;
    return T;
  }
  var NoteBookSceau = { sceau: sceau, dessiner: dessiner, rayon: sceauRayon };
  if (typeof module === 'object' && module.exports) module.exports = NoteBookSceau; else racine.NoteBookSceau = NoteBookSceau;
})(typeof globalThis !== 'undefined' ? globalThis : this);
