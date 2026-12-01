/* Note Book — le menu d'un livre : le décor de l'axe et les cadres des boîtes.
   FICHIER GÉNÉRÉ par « node moteur/export-menu.cjs » depuis moteur/encre.js (dépôt ClaudeIcones) : ne pas retoucher.
   Aucune dépendance. Mode d'emploi : export/notebook/LISEZ-MOI.md, section « Le menu d'un livre ». */
(function (racine) {
  'use strict';
    var TAU = Math.PI * 2;
    var DETAIL = 1;
    var STYLES = {
    vivant: { amp: 2.1, bow: 3.4, over: 7, step: 22, passes: [[1.35, .92], [.6, .3]] },
    encre: { amp: 2.1, bow: 3.4, over: 7, step: 22, passes: [[1.5, .95], [.95, .5], [.7, .26], [.8, .36]], echo: [5, 6], echoW: 1, echoOp: .18 },
    pointille: { amp: 2.1, bow: 3.4, over: 7, step: 22, passes: [[1.7, .85, '0.4 5.4'], [.6, .14]] },
    fin: { amp: 1.2, bow: 2, over: 4, step: 18, passes: [[.6, .75]] },
    icone: { amp: .45, bow: .6, over: .9, step: 5, passes: [[1.5, .95]] },
    icone_vivant: { amp: .45, bow: .6, over: .9, step: 5, passes: [[1.5, .95], [.6, .3]] }
  };
    var PASS_SEEDS = [0, 7, 13, 19, 23];
    var Formes = {
    ligne: function (x0, y0, x1, y1) { return [[x0, y0], [x1, y1]]; },
    rect: function (x, y, w, h) { return [[x, y], [x + w, y], [x + w, y + h], [x, y + h]]; },
    ellipse: function (cx, cy, rx, ry, rot, a0, n) {
      rot = rot || 0; a0 = a0 || 0; n = n || Math.min(360, Math.max(24, Math.ceil(TAU * Math.max(rx, ry) / 4)));
      var c = Math.cos(rot), s = Math.sin(rot), out = [];
      for (var i = 0; i < n; i++) { var a = a0 + TAU * i / n, x = Math.cos(a) * rx, y = Math.sin(a) * ry; out.push([cx + x * c - y * s, cy + x * s + y * c]); }
      return out;
    },
    cercle: function (cx, cy, r, a0) { return Formes.ellipse(cx, cy, r, r, 0, a0); },
    arc: function (cx, cy, r, a0, a1, n) {
      n = n || Math.max(6, Math.ceil(Math.abs(a1 - a0) * r / 4)); var out = [];
      for (var i = 0; i <= n; i++) { var a = a0 + (a1 - a0) * i / n; out.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); }
      return out;
    },
    rrect: function (x, y, w, h, r) {
      r = Math.min(r, w / 2, h / 2); var A = Formes.arc, P = Math.PI;
      return [].concat(A(x + w - r, y + r, r, -P / 2, 0, 5), A(x + w - r, y + h - r, r, 0, P / 2, 5), A(x + r, y + h - r, r, P / 2, P, 5), A(x + r, y + r, r, P, 1.5 * P, 5));
    },
    bezier: function (p0, p1, p2, p3, n) {
      n = n || 24; var out = [];
      for (var i = 0; i <= n; i++) {
        var t = i / n, u = 1 - t, a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t;
        out.push([a * p0[0] + b * p1[0] + c * p2[0] + d * p3[0], a * p0[1] + b * p1[1] + c * p2[1] + d * p3[1]]);
      }
      return out;
    },
    polygone: function (cx, cy, r, k, rot) { var out = []; rot = rot == null ? -Math.PI / 2 : rot; for (var i = 0; i < k; i++) { var a = rot + TAU * i / k; out.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); } return out; },
    etoile: function (cx, cy, r0, r1, k, rot) { var out = []; rot = rot == null ? -Math.PI / 2 : rot; for (var i = 0; i < 2 * k; i++) { var a = rot + Math.PI * i / k, r = i % 2 ? r1 : r0; out.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); } return out; },
    spirale: function (cx, cy, r0, r1, tours, a0) {
      a0 = a0 || 0; var n = Math.max(24, Math.ceil(tours * 48)), out = [];
      for (var i = 0; i <= n; i++) { var t = i / n, a = a0 + TAU * tours * t, r = r0 + (r1 - r0) * t; out.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); }
      return out;
    },
    /* amp : hauteur ; periode : longueur d'une ondulation ; enveloppe : 'plat' | 'fuseau' (gonfle au milieu) | fonction(t) */
    vague: function (x0, x1, y, amp, periode, phase, enveloppe) {
      var n = Math.max(16, Math.ceil(Math.abs(x1 - x0) / (periode / 12))), out = [];
      var env = typeof enveloppe === 'function' ? enveloppe : enveloppe === 'fuseau' ? function (t) { return Math.sin(Math.PI * t); } : function () { return 1; };
      for (var i = 0; i <= n; i++) { var t = i / n, x = x0 + (x1 - x0) * t; out.push([x, y + amp * env(t) * Math.sin(TAU * (x - x0) / periode + (phase || 0))]); }
      return out;
    },
    deplacer: function (pts, dx, dy) { return pts.map(function (p) { return [p[0] + dx, p[1] + dy]; }); },
    echelle: function (pts, k, cx, cy) { cx = cx || 0; cy = cy || 0; return pts.map(function (p) { return [cx + (p[0] - cx) * k, cy + (p[1] - cy) * k]; }); },
    tourner: function (pts, a, cx, cy) { cx = cx || 0; cy = cy || 0; var c = Math.cos(a), s = Math.sin(a); return pts.map(function (p) { var x = p[0] - cx, y = p[1] - cy; return [cx + x * c - y * s, cy + x * s + y * c]; }); },
    /* le point d'un tracé à une fraction t de sa longueur, avec sa direction */
    le_long: function (pts, t) {
      var L = polyLen(pts) * Math.max(0, Math.min(1, t)), acc = 0;
      for (var i = 1; i < pts.length; i++) {
        var l = dist(pts[i - 1], pts[i]);
        if (acc + l >= L || i === pts.length - 1) { var u = l ? Math.min(1, (L - acc) / l) : 0, p = mixPt(pts[i - 1], pts[i], u); return { x: p[0], y: p[1], a: Math.atan2(pts[i][1] - pts[i - 1][1], pts[i][0] - pts[i - 1][0]) }; }
        acc += l;
      }
      return { x: pts[0][0], y: pts[0][1], a: 0 };
    },
    dedans: function (pts, x, y) {
      var c = false;
      for (var i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        var a = pts[i], b = pts[j];
        if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c;
      }
      return c;
    },
    boite: function (pts) { var x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; pts.forEach(function (p) { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); }); return { x0: x0, y0: y0, x1: x1, y1: y1 }; }
  };
    var GABARITS = ['orbite', 'cadre', 'grille', 'equerres', 'reperes', 'constellation', 'cible', 'axes', 'triangulation', 'arcs', 'cartouche'];
    var COTES = ['plein', 'moitie', 'absent', 'double', 'interrompu', 'gradue'];
  var DESSINS_MENU = {}; /* les dessins sont livrés à part, déjà dessinés (illustrations/) */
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
    function handCircle(cx, cy, r, seed, amp, turns) {
    turns = turns || 1.04;
    var n = noise1(seed), a0 = rng(seed + 3)() * Math.PI * 2, N = Math.max(22, Math.round(r * 0.9 * turns)), pts = [];
    for (var i = 0; i <= N; i++) {
      var a = a0 + (Math.PI * 2 * turns * i) / N, rad = r + amp * n(i * 0.3) + (i / N) * amp * 0.5;
      pts.push([cx + Math.cos(a) * rad, cy + Math.sin(a) * rad]);
    }
    return curve(pts);
  }
    function circleD(x, y, r) { return 'M' + f1(x - r) + ' ' + f1(y) + ' a' + f1(r) + ' ' + f1(r) + ' 0 1 0 ' + f1(2 * r) + ' 0 a' + f1(r) + ' ' + f1(r) + ' 0 1 0 ' + f1(-2 * r) + ' 0'; }
    function dist(a, b) { return Math.hypot(b[0] - a[0], b[1] - a[1]); }
    function polyLen(pts) { var L = 0; for (var i = 1; i < pts.length; i++) L += dist(pts[i - 1], pts[i]); return L; }
    function orient(pts) { var A = 0; for (var i = 0; i < pts.length; i++) { var p = pts[i], q = pts[(i + 1) % pts.length]; A += p[0] * q[1] - q[0] * p[1]; } return A > 0 ? pts.slice().reverse() : pts; }
    function mixPt(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; }
    function sstep(t) { t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); }
    function wobble(pts, seed, o) {
    var r = rng(seed), n = noise1(seed + 1), step = o.step || 22, freq = o.freq || 0.7 / step, amp = o.amp || 0;
    var P = pts.map(function (p) { return [p[0], p[1]]; }), N = pts.length, bow = 0;
    if (o.closed) {
      P.push([pts[0][0], pts[0][1]]);
      var ov = (o.overlap == null ? 0.05 : o.overlap) * polyLen(P), acc = 0;
      for (var i = 0; acc < ov && i < 4 * N; i++) {
        var a = pts[i % N], b = pts[(i + 1) % N], l = dist(a, b);
        if (acc + l >= ov) { P.push(mixPt(a, b, l ? (ov - acc) / l : 0)); break; }
        P.push([b[0], b[1]]); acc += l;
      }
    } else if (P.length > 1) {
      var e0 = (o.over || 0) * (0.2 + r()), e1 = (o.over || 0) * (0.2 + r()), A = P[0], B = P[1], Y = P[P.length - 2], Z = P[P.length - 1];
      var la = dist(A, B) || 1, lz = dist(Y, Z) || 1;
      P[0] = [A[0] - (B[0] - A[0]) / la * e0, A[1] - (B[1] - A[1]) / la * e0];
      P[P.length - 1] = [Z[0] + (Z[0] - Y[0]) / lz * e1, Z[1] + (Z[1] - Y[1]) / lz * e1];
      bow = (r() * 2 - 1) * (o.bow || 0);
    }
    var S = [], tot = 0;
    for (var k = 0; k < P.length - 1; k++) {
      var p = P[k], q = P[k + 1], len = dist(p, q), m = Math.max(P.length === 2 ? 3 : 1, Math.round(len / step));
      for (var j = 0; j < m; j++) S.push([p[0] + (q[0] - p[0]) * j / m, p[1] + (q[1] - p[1]) * j / m, tot + len * j / m]);
      tot += len;
    }
    S.push([P[P.length - 1][0], P[P.length - 1][1], tot]);
    var L = tot || 1;
    return S.map(function (q, i) {
      var a = S[Math.max(0, i - 1)], b = S[Math.min(S.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
      var off = amp * n(q[2] * freq) + bow * Math.sin(Math.PI * q[2] / L) + (o.closed ? amp * 0.5 * q[2] / L : 0);
      return [q[0] - dy / l * off, q[1] + dx / l * off];
    });
  }
    function handPath(pts, seed, o) {
    if (!o.sharp) return curve(wobble(pts, seed, o));
    var P = o.closed ? pts.concat([pts[0]]) : pts, out = [];
    for (var i = 0; i < P.length - 1; i++) out.push(curve(wobble([P[i], P[i + 1]], seed + 11 * (i + 1), Object.assign({}, o, { closed: false }))));
    return out.join(' ');
  }
    function hatchSegs(poly, angle, gap, shift) {
    var ca = Math.cos(angle), sa = Math.sin(angle), proj = function (p) { return -sa * p[0] + ca * p[1]; };
    var lo = Infinity, hi = -Infinity; poly.forEach(function (p) { var v = proj(p); lo = Math.min(lo, v); hi = Math.max(hi, v); });
    var out = [];
    for (var s = lo + gap * (0.5 + (shift || 0)); s < hi; s += gap) {
      var us = [];
      for (var i = 0; i < poly.length; i++) {
        var a = poly[i], b = poly[(i + 1) % poly.length], va = proj(a) - s, vb = proj(b) - s;
        if ((va < 0) !== (vb < 0)) { var t = va / (va - vb), x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t; us.push(ca * x + sa * y); }
      }
      us.sort(function (p, q) { return p - q; });
      for (var k = 0; k + 1 < us.length; k += 2) out.push([[-sa * s + ca * us[k], ca * s + sa * us[k]], [-sa * s + ca * us[k + 1], ca * s + sa * us[k + 1]]]);
    }
    return out;
  }
    function style(o) { o = o || {}; return Object.assign({}, STYLES[o.style || 'vivant'], o); }
    function ruban(pts, ws, wmin) {
    wmin = wmin == null ? .12 : wmin;
    var out = [], run = [];
    var flush = function () {
      if (run.length >= 2) {
        var L = [], R = [];
        run.forEach(function (q, i) {
          var a = run[Math.max(0, i - 1)], b = run[Math.min(run.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, h = q[2] / 2;
          L.push([q[0] - dy / l * h, q[1] + dx / l * h]); R.push([q[0] + dy / l * h, q[1] - dx / l * h]);
        });
        var A = run[0], B = run[1], Y = run[run.length - 2], Z = run[run.length - 1], la = dist(A, B) || 1, lz = dist(Y, Z) || 1;
        var t0 = [A[0] - (B[0] - A[0]) / la * A[2] * .9, A[1] - (B[1] - A[1]) / la * A[2] * .9], t1 = [Z[0] + (Z[0] - Y[0]) / lz * Z[2] * .9, Z[1] + (Z[1] - Y[1]) / lz * Z[2] * .9];
        out.push(polyD(orient(L.concat([t1], R.reverse(), [t0])), true));
      }
      run = [];
    };
    for (var i = 0; i < pts.length; i++) { if (ws[i] >= wmin) run.push([pts[i][0], pts[i][1], ws[i]]); else flush(); }
    flush();
    return out;
  }
    function attr(v) { return String(v).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;'); }
    function toSVG(layers, o) {
    o = Object.assign({ x: 0, y: 0, w: 24, h: 24 }, o);
    var W = o.size || o.w, H = o.size ? o.size * o.h / o.w : o.h, out = [], anim = !!o.anime, dur = o.duree || 1.4, n = layers.length;
    out.push('<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + [o.x, o.y, o.w, o.h].join(' ') + '" width="' + W + '" height="' + H + '"' + (anim ? ' class="encre-anime"' : '') + (o.titre ? ' role="img" aria-label="' + attr(o.titre) + '"' : ' aria-hidden="true"') + '>');
    if (anim) out.push('<style>.encre-anime .t{stroke-dasharray:1;stroke-dashoffset:1;animation:encre-trace ease-out forwards}.encre-anime .p{animation:encre-pose ease-out backwards}@keyframes encre-trace{to{stroke-dashoffset:0}}@keyframes encre-pose{from{opacity:0}}@media (prefers-reduced-motion:reduce){.encre-anime .t{stroke-dashoffset:0;animation:none}.encre-anime .p{animation:none}}</style>');
    if (o.fond) out.push('<rect x="' + o.x + '" y="' + o.y + '" width="' + o.w + '" height="' + o.h + '" fill="' + attr(o.fond) + '"/>');
    layers.forEach(function (l, i) {
      var a = ' d="' + attr(l.d) + '" fill="' + attr(l.fill) + '" stroke="' + attr(l.stroke) + '"';
      if (l.stroke !== 'none') a += ' stroke-width="' + l.sw + '" stroke-linecap="round" stroke-linejoin="round"' + (l.dash && l.dash !== 'none' ? ' stroke-dasharray="' + l.dash + '"' : '');
      if (l.op !== 1) a += ' opacity="' + l.op + '"';
      if (l.tf && l.tf !== 'translate(0 0)') a += ' transform="' + attr(l.tf) + '"';
      if (anim) {
        var delay = (dur * 0.7 * i / Math.max(1, n)).toFixed(3), len = (dur * 0.45).toFixed(3);
        if (l.stroke !== 'none' && l.fill === 'none' && (!l.dash || l.dash === 'none')) a += ' pathLength="1" class="t" style="animation-delay:' + delay + 's;animation-duration:' + len + 's"';
        else a += ' class="p" style="animation-delay:' + delay + 's;animation-duration:' + len + 's"';
      }
      out.push('<path' + a + '/>');
    });
    out.push('</svg>');
    return out.join('');
  }
    function Pen(seed) { this.items = []; this.tf = 'translate(0 0)'; this.col = 'ink'; this.opk = 1; this.sd = (seed >>> 0) || 1; }
    Pen.prototype._op = function (op) { return this.opk === 1 ? op : op * this.opk; };
    Pen.prototype.s = function (d, w, op, dash) { this.items.push({ d: d, fill: 'none', stroke: this.col, sw: w, op: this._op(op), dash: dash || 'none', tf: this.tf }); };
    Pen.prototype.f = function (d, op, col) { this.items.push({ d: d, fill: col || this.col, stroke: 'none', sw: 0, op: this._op(op == null ? 1 : op), dash: 'none', tf: this.tf }); };
    Pen.prototype.fs = function (d, fill, w) { this.items.push({ d: d, fill: fill, stroke: this.col, sw: w, op: this._op(1), dash: 'none', tf: this.tf }); };
    Pen.prototype.dot = function (x, y, r, op) { this.f(circleD(x, y, r), op); };
    Pen.prototype.at = function (tf, fn) { var old = this.tf; this.tf = tf; fn(); this.tf = old; };
    Pen.prototype.layers = function (theme, o) {
    var T = theme && typeof theme === 'object' ? theme : (THEMES[theme] || THEMES.papier), map = {}, order = [];
    var fusion = (o && o.fusion) || 'tout', lastRaw = null, grp = 0;
    var col = function (c) { return c === 'ink' ? T.ink : c === 'paper' ? T.paper : c; };
    this.items.forEach(function (it, i) {
      var raw = [it.fill, it.stroke, it.sw, it.op, it.dash, it.tf].join('|'), key = raw;
      if (fusion === 'aucune') key += '|' + i;
      else if (fusion === 'suite') { if (raw !== lastRaw) grp += 1; key += '|' + grp; }
      else if (it.fill === 'paper') key += '|' + order.length; /* garder l'ordre des pastilles */
      lastRaw = raw;
      if (!map[key]) { map[key] = { d: [], fill: col(it.fill), stroke: col(it.stroke), sw: it.sw, op: it.op, dash: it.dash, tf: it.tf }; order.push(key); }
      map[key].d.push(it.d);
    });
    return order.map(function (k) { var l = map[k]; return { d: l.d.join(' '), fill: l.fill, stroke: l.stroke, sw: l.sw, op: l.op, dash: l.dash, tf: l.tf }; });
  };
    Pen.prototype.graine = function () { this.sd = (Math.imul(this.sd, 1664525) + 1013904223) >>> 0; return this.sd; };
    Pen.prototype._sd = function (o) { return o && o.seed != null ? o.seed : this.graine(); };
    Pen.prototype.gomme = function (fn) { var c = this.col; this.col = 'paper'; fn(); this.col = c; };
    Pen.prototype.trait = function (pts, o) {
    o = style(o); var sd = this._sd(o), self = this, ep = o.epaisseur || 1, ink = o.encre || 1;
    o.passes.forEach(function (ps, k) { self.s(handPath(pts, sd + PASS_SEEDS[k % PASS_SEEDS.length], o), ps[0] * ep, Math.min(1, ps[1] * ink), ps[2] || o.dash); });
    if (o.echo) this.echo(function () { self.s(handPath(pts, sd + 40, o), (o.echoW || .8) * ep, 1); }, { dx: o.echo[0], dy: o.echo[1], op: o.echoOp || .12 });
    return this;
  };
    Pen.prototype.noeud = function (x, y, rad, o) {
    o = Object.assign({ forme: 'creux', w: .9, amp: Math.min(.5, rad * .08) }, o);
    var sd = this._sd(o);
    if (o.forme === 'plein') { this.dot(x, y, rad, o.op); return this; }
    this.fs(handCircle(x, y, rad, sd, o.amp, 1.02), 'paper', o.w);
    if (o.forme === 'double') this.dot(x, y, rad * .45, o.op);
    return this;
  };
    Pen.prototype.hachures = function (poly, o) {
    o = Object.assign({ angle: Math.PI / 4, gap: 6.5, w: .8, op: .5, amp: .35, bow: .5, over: 1, marge: 0 }, o);
    var sd = this._sd(o), self = this, angles = [o.angle].concat(o.croise ? [o.angle - Math.PI / 2] : []);
    angles.forEach(function (ang, ai) {
      hatchSegs(poly, ang, o.gap, rng(sd + ai)() * 0.6).forEach(function (sg, j) {
        var l = dist(sg[0], sg[1]); if (l <= 2 * o.marge + 0.5) return;
        var a = mixPt(sg[0], sg[1], o.marge / l), b = mixPt(sg[0], sg[1], 1 - o.marge / l);
        self.s(handLine(a[0], a[1], b[0], b[1], sd + 60 + j + ai * 997, { amp: o.amp, bow: o.bow, over: o.over }), o.w, o.op);
      });
    });
    return this;
  };
    Pen.prototype.ruban = function (pts, ws, o) { var d = ruban(pts, ws, o && o.wmin); if (d.length) this.f(d.join(' '), o && o.op != null ? o.op : 1); return this; };
    Pen.prototype.reserve = function (pts) { var self = this; this.gomme(function () { self.f(pts.length < 16 ? polyD(orient(pts), true) : curve(orient(pts), true), 1); }); return this; };
    function regle(pen, x0, y0, x1, y1, sd, w, op, dash) { pen.s(handLine(x0, y0, x1, y1, sd, { amp: .12, bow: .25, over: 1.2 }), w || .55, op == null ? .85 : op, dash); }
    function carreau(pen, x, y, s) { pen.f(polyD([[x - s / 2, y - s / 2], [x + s / 2, y - s / 2], [x + s / 2, y + s / 2], [x - s / 2, y + s / 2]], true), 1); }
    function mire(pen, x, y, s, sd) { pen.s(handCircle(x, y, s * .55, sd, .1, 1.02), .55, .9); regle(pen, x - s, y, x + s, y, sd + 1, .5); regle(pen, x, y - s, x, y + s, sd + 2, .5); }
    function coteMesure(pen, a, b, sd, o) {
    /* une ligne de cote : deux petites barres aux bouts, un tiret au milieu pour la valeur */
    o = o || {}; var dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l * 3.5, ny = dx / l * 3.5;
    regle(pen, a[0], a[1], b[0], b[1], sd, .45, .85, o.dash);
    [a, b].forEach(function (p, i) { regle(pen, p[0] - nx, p[1] - ny, p[0] + nx, p[1] + ny, sd + 1 + i, .55, 1); });
    var m = mixPt(a, b, .5); pen.ruban([[m[0] - dx / l * 4 + nx * 1.4, m[1] - dy / l * 4 + ny * 1.4], [m[0] + dx / l * 4 + nx * 1.4, m[1] + dy / l * 4 + ny * 1.4]], [.9, .9]);
  }
    function coteBoite(pen, a, b, sorte, seed, dedans) {
    var r = rng(seed), o = { style: 'fin', seed: seed, epaisseur: 1.05 }, n = [b[1] - a[1], -(b[0] - a[0])], l = Math.hypot(n[0], n[1]) || 1;
    n = [n[0] / l * dedans, n[1] / l * dedans];
    var seg = function (p, q, ep, sd2) { pen.trait([p, q], Object.assign({}, o, { seed: sd2 || seed, epaisseur: ep || 1.05 })); };
    if (sorte === 'plein') seg(a, b);
    else if (sorte === 'moitie') { var f = .35 + .35 * r(); if (r() < .5) seg(a, mixPt(a, b, f)); else seg(mixPt(a, b, 1 - f), b); }
    else if (sorte === 'absent') { var t = .08 + .1 * r(); if (r() < .5) seg(a, mixPt(a, b, t)); else seg(mixPt(a, b, 1 - t), b); }
    else if (sorte === 'double') { seg(a, b); var d = 3.2, f0 = .08 * r(), f1 = .6 + .35 * r(), p0 = mixPt(a, b, f0), p1 = mixPt(a, b, f1); seg([p0[0] + n[0] * d, p0[1] + n[1] * d], [p1[0] + n[0] * d, p1[1] + n[1] * d], .55, seed + 7); }
    else if (sorte === 'interrompu') { var g0 = .3 + .3 * r(), g1 = g0 + .1 + .15 * r(); seg(a, mixPt(a, b, g0)); seg(mixPt(a, b, g1), b, 1.05, seed + 9); }
    else { seg(a, b); var nb = Math.max(4, Math.round(l / 9)); for (var k = 1; k < nb; k++) { var p = mixPt(a, b, k / nb), lg = k % 5 === 0 ? 5 : 2.5; pen.ruban([p, [p[0] + n[0] * lg, p[1] + n[1] * lg]], [.5, .3]); } }
  }
    function cadreBoite(pen, w, h, seed) {
    var r = rng(seed), C = [[0, 0], [w, 0], [w, h], [0, h]], poids = [30, 16, 14, 13, 15, 12], tot = 100;
    var tire = function () { var x = r() * tot, k = 0; while (x > poids[k]) { x -= poids[k]; k++; } return COTES[k]; };
    var sortes = [tire(), tire(), tire(), tire()], forts = function () { return sortes.filter(function (s) { return s !== 'moitie' && s !== 'absent'; }).length; };
    while (forts() < 2) sortes[Math.floor(r() * 4)] = r() < .7 ? 'plein' : 'double';
    for (var i = 0; i < 4; i++) coteBoite(pen, C[i], C[(i + 1) % 4], sortes[i], seed + 10 * (i + 1), -1);
    if (r() < .3) { var q = C[Math.floor(r() * 4)]; carreau(pen, q[0], q[1], 3.8); }
    return sortes;
  }
    function entourePlume(pen, seed) {
    var r = rng(seed);
    pen.s(handCircle(50, 50, 47, seed + 3, .9, 1.12 + .08 * r()), 1.1, .95);
    pen.s(handCircle(50, 51, 45, seed + 4, 1.2, 1.02), .5, .45);
    return this;
  }
    function menuPlan(chapitres, o) {
    o = Object.assign({ w: 390, axe: 195, tete: 200, boiteW: 160, S: 236, decal: 34, min: 300, marge: 16, fin: 270 }, o);
    /* la hauteur d'un tronçon est fixe : le menu ne grandit pas quand un chapitre se remplit ; une boîte longue
       déborde sur le tronçon suivant, où la boîte est de l'autre côté */
    var H = Math.max(o.min, o.S + 50), y = o.tete, T = chapitres.map(function (c, i) {
      var cote = i % 2 ? -1 : 1, bh = c.boiteH || 120;
      var bx = cote > 0 ? Math.min(o.w - o.marge - o.boiteW, o.axe + 26) : Math.max(o.marge, o.axe - 26 - o.boiteW);
      var t = { i: i, y0: y, y1: y + H, cote: cote, seed: c.seed || hash('chapitre' + i), dessin: c.dessin,
        centre: [o.axe - cote * o.decal, y + H * .5 + 6], S: o.S,
        boite: { x: bx, y: y + 34, w: o.boiteW, h: bh }, noeud: [o.axe, y + 34 + 14] };
      y += H; return t;
    });
    return Object.assign({}, o, { troncons: T, finY: y, h: y + o.fin });
  }
    function decorTroncon(pen, P, T) {
    var ax = P.axe, sd = T.seed, r = rng(sd), c = T.cote, S = T.S, B = T.boite, cy = T.centre[1], u0 = (ax - T.centre[0]) * c;
    var L = function (u, y) { return [ax - c * u, y]; }, umax = P.w / 2 - 10;
    var uMin = function (y) { return y > B.y - 10 && y < B.y + B.h + 10 ? -18 : -umax; };
    var ligne = function (ua, ub, y, sd2, w, op, dash) { ua = Math.max(ua, uMin(y)); ub = Math.min(ub, umax); if (ub - ua < 6) return null; var a = L(ua, y), b = L(ub, y); regle(pen, a[0], a[1], b[0], b[1], sd2, w || .5, op == null ? .6 : op, dash); return [ua, ub]; };
    var bout = function (u, y, k) { var p = L(u, y); if (k < .4) carreau(pen, p[0], p[1], 3.6); else if (k < .7) pen.noeud(p[0], p[1], 2.2, { w: .6 }); else pen.dot(p[0], p[1], 1.3); };
    var arc = function (R, a0, da, w, op, dash) { var pts = Formes.arc(0, 0, R, a0, a0 + da, 90).map(function (q) { return L(u0 + q[0], cy + q[1]); }); pen.s(curve(pts), w, op, dash); return pts; };
    var nG = GABARITS.length, gi = Math.floor(r() * nG), saut = 1 + Math.floor(r() * (nG - 1)), g = T.force || GABARITS[gi], k, y;
    if (!T.force && T.eviter === g) g = GABARITS[(gi + saut) % nG];
    var cote2 = r() < .5 ? 1 : -1; /* certains gabarits se posent au-dessus ou au-dessous du dessin */
    T.gabarit = g;
    /* commun à tous : le nœud du chapitre et le fil vers sa boîte */
    var bxIn = c > 0 ? B.x : B.x + B.w;
    regle(pen, ax, T.noeud[1], bxIn - c * 2, T.noeud[1], sd + 1, .55, .9);
    pen.noeud(ax, T.noeud[1], 4.2, { w: .9, forme: r() < .5 ? 'creux' : 'double' });
    if (g === 'orbite') {
      var forme = r(), R = S * (.42 + .22 * r()), a0 = r() * TAU, da = Math.PI * (1.1 + .7 * r()), tir = r() < .5 ? '1.6 3' : '5 3.5';
      if (forme < .4) arc(R, a0, da, .55, .75, tir);
      else if (forme < .7) { arc(R, a0, da, .55, .75, tir); arc(R * (.8 + .08 * r()), a0 + 1 + r(), Math.PI * (.5 + .5 * r()), .45, .6, tir === '1.6 3' ? '5 3.5' : '1.6 3'); }
      else { var inc = .3 + .3 * r(), rot = (r() - .5) * 1.2, E2 = Formes.ellipse(0, 0, R * 1.08, R * inc, rot, 0, 90).map(function (q) { return L(u0 + q[0], cy + q[1]); }); pen.s(curve(E2, true), .55, .75, tir); var pl = E2[Math.floor(r() * 90)]; pen.noeud(pl[0], pl[1], 3.4, { forme: r() < .5 ? 'double' : 'plein', w: .7 }); }
      if (r() < .7) { var ag = a0 + da * (.2 + .5 * r()), R2 = R + 7; arc(R2, ag, .4 + .3 * r(), .6, .9);
        for (k = 0; k <= 11; k++) { var aa = ag + .55 * k / 11, p0 = L(u0 + Math.cos(aa) * R2, cy + Math.sin(aa) * R2), p1 = L(u0 + Math.cos(aa) * (R2 + (k % 4 ? 3 : 6)), cy + Math.sin(aa) * (R2 + (k % 4 ? 3 : 6))); regle(pen, p0[0], p0[1], p1[0], p1[1], sd + 60 + k, .45); } }
      var nl = Math.floor(r() * 3);
      for (k = 0; k < nl; k++) { y = T.y0 + (T.y1 - T.y0) * (.2 + .6 * r()); var s2 = ligne(-umax * (.3 + .6 * r()), umax * (.4 + .5 * r()), y, sd + 20 + k, .5, .6, r() < .3 ? '1.5 2.5' : 'none'); if (s2) bout(r() < .5 ? s2[0] : s2[1], y, r()); }
    } else if (g === 'cadre') {
      var fw = S * (.48 + .12 * r()), fh = S * (.55 + .14 * r()), fu = u0 - fw / 2 + (r() - .5) * 16, fy = cy - fh / 2 + (r() - .5) * 16;
      var Cn = [[fu, fy], [fu + fw, fy], [fu + fw, fy + fh], [fu, fy + fh]], on = [1, 1, 1, 1]; on[Math.floor(r() * 4)] = r() < .6 ? 0 : 1;
      var demi = Math.floor(r() * 4);
      for (k = 0; k < 4; k++) { if (!on[k]) continue; var A = Cn[k], Bq = Cn[(k + 1) % 4]; if (k === demi) Bq = mixPt(A, Bq, .45 + .2 * r()); var pa = L(A[0], A[1]), pb = L(Bq[0], Bq[1]); regle(pen, pa[0], pa[1], pb[0], pb[1], sd + 4 + k, .6, .85); }
      [0, 2].forEach(function (q) { var p = L(Cn[q][0], Cn[q][1]); carreau(pen, p[0], p[1], 4.4); });
      var vu = Math.min(umax - 4, fu + fw + 12 + 18 * r()), v0 = fy - 10, v1 = fy + fh * (.6 + .3 * r()), pv0 = L(vu, v0), pv1 = L(vu, v1);
      regle(pen, pv0[0], pv0[1], pv1[0], pv1[1], sd + 30, .5, .6); pen.noeud(pv0[0], pv0[1], 2, { w: .6 }); carreau(pen, pv1[0], pv1[1], 3.4);
      var pm = L(fu + fw, fy + fh); mire(pen, pm[0], pm[1], 6, sd + 40);
      y = fy + fh * (.3 + .4 * r()); var s3 = ligne(-umax * .7, fu + 4, y, sd + 21); if (s3) bout(s3[0], y, r());
    } else if (g === 'grille') {
      var cs = 9 + Math.floor(r() * 4), nc = 5 + Math.floor(r() * 3), nr = 4 + Math.floor(r() * 3), gu = u0 + S * (.05 + .1 * r()) - nc * cs * .3, gy = cy - S * .35 + r() * S * .1, d = [];
      for (k = 0; k <= nc; k++) { var ga = L(gu + k * cs, gy), gb = L(gu + k * cs, gy + nr * cs); if (Math.abs(gu + k * cs) < umax) d.push(polyD([ga, gb])); }
      for (k = 0; k <= nr; k++) { var gc = L(gu, gy + k * cs), gd = L(Math.min(umax, gu + nc * cs), gy + k * cs); d.push(polyD([gc, gd])); }
      pen.s(d.join(' '), .35, .45);
      var gx = L(gu + cs * Math.floor(nc * .6), gy + cs * Math.floor(nr * .5)); pen.dot(gx[0], gx[1], 1.8);
      for (k = 0; k < 2; k++) { y = T.y0 + (T.y1 - T.y0) * (.3 + .55 * r()); var s4 = ligne(-umax * (.2 + .7 * r()), umax * (.3 + .6 * r()), y, sd + 22 + k, .5, .6, r() < .4 ? '1.5 2.5' : 'none'); if (s4) bout(s4[1], y, r()); }
      var lz = L(u0 - S * .3, T.y1 - 50); pen.s(polyD([[lz[0], lz[1] - 4], [lz[0] + 3, lz[1]], [lz[0], lz[1] + 4], [lz[0] - 3, lz[1]]], true), .6, .9);
    } else if (g === 'equerres') {
      var ew = S * (.5 + .1 * r()), eh = S * (.6 + .1 * r()), eu = u0 - ew / 2, ey = cy - eh / 2, quatre = r() < .5, lg = 14 + 6 * r();
      [[0, 0, 1, 1], [1, 1, -1, -1], [1, 0, -1, 1], [0, 1, 1, -1]].slice(0, quatre ? 4 : 2).forEach(function (q, i) { var base = [eu + q[0] * ew, ey + q[1] * eh], p = L(base[0], base[1]), ph = L(base[0] + q[2] * lg, base[1]), pv = L(base[0], base[1] + q[3] * lg); regle(pen, p[0], p[1], ph[0], ph[1], sd + 8 + i, .75, 1); regle(pen, p[0], p[1], pv[0], pv[1], sd + 12 + i, .75, 1); });
      var R3 = S * (.42 + .06 * r()), a3 = r() * TAU; arc(R3, a3, Math.PI * .8, .5, .7, '1.5 2.5'); arc(R3 + 8, a3 + .3, Math.PI * .6, .5, .6, '1.5 2.5');
      for (k = 0; k < 3; k++) { var an = a3 + Math.PI * (.1 + .3 * k), pn = L(u0 + Math.cos(an) * R3, cy + Math.sin(an) * R3); pen.noeud(pn[0], pn[1], 2.4, { w: .6, forme: k === 1 ? 'double' : 'creux' }); }
      y = T.y0 + (T.y1 - T.y0) * (.6 + .3 * r()); var s5 = ligne(-umax * .5, umax * .8, y, sd + 23); if (s5) bout(s5[1], y, r());
    } else if (g === 'reperes') {
      var ru = Math.min(umax - 6, u0 + S * (.42 + .06 * r())), r0 = cy - S * .35, r1 = cy + S * .35, pr0 = L(ru, r0), pr1 = L(ru, r1);
      regle(pen, pr0[0], pr0[1], pr1[0], pr1[1], sd + 31, .6, .9);
      for (k = 0; k <= 20; k++) { var ty = r0 + (r1 - r0) * k / 20, t0 = L(ru, ty), t1 = L(ru - (k % 5 ? 3 : 7), ty); regle(pen, t0[0], t0[1], t1[0], t1[1], sd + 70 + k, .45); }
      y = cy + (r() - .5) * S * .3; ligne(-umax * .4, ru, y, sd + 24, .5, .6, '1.5 2.5'); var pc = L(ru, y); mire(pen, pc[0], pc[1], 6, sd + 41);
      var yb = T.y1 - 30 - 20 * r(); ligne(-umax * .3, u0 + S * .3, yb, sd + 25, .45, .5);
      for (k = 0; k < 4; k++) { var pk = L(-umax * .3 + (u0 + S * .3 + umax * .3) * (k + .5) / 4, yb); pen.noeud(pk[0], pk[1], 2, { w: .6, forme: k % 2 ? 'plein' : 'creux' }); }
    } else if (g === 'constellation') {
      var n = 4 + Math.floor(r() * 3), pts = [];
      for (k = 0; k < n; k++) { var b2 = -Math.PI * .9 + k / (n - 1) * Math.PI * 1.8 + (r() - .5) * .3, rr = S * (.45 + .15 * r()); pts.push([u0 + Math.cos(b2) * rr, cy + Math.sin(b2) * rr]); }
      pts = pts.filter(function (q) { return q[0] < umax && q[0] > uMin(q[1]); });
      for (k = 1; k < pts.length; k++) { var pa2 = L(pts[k - 1][0], pts[k - 1][1]), pb2 = L(pts[k][0], pts[k][1]); regle(pen, pa2[0], pa2[1], pb2[0], pb2[1], sd + 80 + k, .45, .7, '1 2.2'); }
      pts.forEach(function (q, i) { var p = L(q[0], q[1]); if (i % 2) pen.noeud(p[0], p[1], 2.6, { forme: 'double', w: .6 }); else pen.dot(p[0], p[1], 1.6); });
      arc(S * (.35 + .05 * r()), r() * TAU, Math.PI * .9, .5, .6, '4 3');
      y = T.y0 + (T.y1 - T.y0) * (.3 + .5 * r()); var s6 = ligne(-umax * .6, umax * .5, y, sd + 26); if (s6) bout(s6[0], y, r());
    } else if (g === 'cible') {
      var tu = u0 + (r() - .3) * S * .5, ty = cy + cote2 * S * (.22 + .12 * r()), nb = 3 + Math.floor(r() * 3), rc = 6 + 4 * r();
      for (k = 0; k < nb; k++) { var rk = rc * (k + 1) * (1 + .15 * r()), ak = r() * TAU, pts2 = Formes.arc(0, 0, rk, ak, ak + Math.PI * (1.2 + .7 * r()), 40).map(function (q) { return L(tu + q[0], ty + q[1]); }); pen.s(curve(pts2), k === nb - 1 ? .7 : .45, .8, k % 2 ? '1.5 2' : 'none'); }
      var lc = rc * (nb + 1.5), pc1 = L(tu - lc, ty), pc2 = L(tu + lc, ty), pc3 = L(tu, ty - lc), pc4 = L(tu, ty + lc);
      regle(pen, pc1[0], pc1[1], pc2[0], pc2[1], sd + 90, .45, .7); regle(pen, pc3[0], pc3[1], pc4[0], pc4[1], sd + 91, .45, .7); var pc0 = L(tu, ty); pen.dot(pc0[0], pc0[1], 1.6);
      if (r() < .6) { y = ty; var s7 = ligne(-umax * .5, tu - lc, y, sd + 27, .45, .5, '1.5 2.5'); if (s7) bout(s7[0], y, r()); }
    } else if (g === 'axes') {
      var oy = cy + S * (.32 + .06 * r()), ou = u0 - S * (.32 + .08 * r()), lx2 = S * (.62 + .2 * r()), ly2 = S * (.55 + .15 * r()), po = L(ou, oy), pxe = L(Math.min(umax, ou + lx2), oy), pye = L(ou, oy - ly2);
      regle(pen, po[0], po[1], pxe[0], pxe[1], sd + 92, .6, .9); regle(pen, po[0], po[1], pye[0], pye[1], sd + 93, .6, .9);
      pen.f(polyD([[pye[0], pye[1] - 6], [pye[0] - 3, pye[1]], [pye[0] + 3, pye[1]]], true), 1);
      var fl2 = L(Math.min(umax, ou + lx2) + 6, oy), fl3 = L(Math.min(umax, ou + lx2), oy - 3), fl4 = L(Math.min(umax, ou + lx2), oy + 3); pen.f(polyD([fl2, fl3, fl4], true), 1);
      var pas2 = 8 + Math.floor(r() * 5);
      for (k = 1; k * pas2 < lx2 - 4; k++) { var ta = L(ou + k * pas2, oy), tb = L(ou + k * pas2, oy - (k % 5 ? 3 : 6)); if (ou + k * pas2 < umax) regle(pen, ta[0], ta[1], tb[0], tb[1], sd + 100 + k, .4); }
      for (k = 1; k * pas2 < ly2 - 4; k++) { var tc = L(ou, oy - k * pas2), td = L(ou + (k % 5 ? 3 : 6), oy - k * pas2); regle(pen, tc[0], tc[1], td[0], td[1], sd + 130 + k, .4); }
      var courbe = []; for (k = 0; k <= 12; k++) { var fx = k / 12, py = oy - ly2 * (.15 + .7 * Math.pow(fx, .6 + r() * .2) * (.85 + .3 * r())); courbe.push(L(ou + lx2 * .9 * fx, py)); }
      pen.s(curve(courbe), .5, .7, '1 2.2'); courbe.forEach(function (q, i) { if (i % 3 === 0) pen.dot(q[0], q[1], 1.3); });
    } else if (g === 'triangulation') {
      var np = 3 + Math.floor(r() * 2), P3 = [];
      for (k = 0; k < np; k++) { var bk = r() * TAU, rk2 = S * (.38 + .2 * r()); var q3 = [Math.max(-umax * .2, Math.min(umax - 4, u0 + Math.cos(bk) * rk2)), cy + Math.sin(bk) * rk2 * .9]; P3.push(q3); }
      P3.forEach(function (a, i) { P3.forEach(function (b, j) { if (j <= i) return; var pa4 = L(a[0], a[1]), pb4 = L(b[0], b[1]); regle(pen, pa4[0], pa4[1], pb4[0], pb4[1], sd + 140 + i * 7 + j, .4, .55, (i + j) % 2 ? '1.5 2.5' : 'none'); }); var pp = L(a[0], a[1]); carreau(pen, pp[0], pp[1], 3.6); });
      var v0 = P3[0], a1 = Math.atan2(P3[1][1] - v0[1], P3[1][0] - v0[0]), a2 = Math.atan2(P3[2][1] - v0[1], P3[2][0] - v0[0]); if (a2 < a1) { var tmp = a1; a1 = a2; a2 = tmp; } if (a2 - a1 > Math.PI) { tmp = a1; a1 = a2; a2 = tmp + TAU; }
      var arcT = Formes.arc(0, 0, 16, a1, a2, 16).map(function (q) { return L(v0[0] + q[0], v0[1] + q[1]); }); pen.s(curve(arcT), .55, .9);
    } else if (g === 'arcs') {
      var au = u0 + S * (.05 + .1 * r()), na = 4 + Math.floor(r() * 4), ra0 = S * (.38 + .06 * r()), ab = -Math.PI * (.35 + .2 * r()), ae = Math.PI * (.3 + .25 * r());
      for (k = 0; k < na; k++) { var rr2 = ra0 + k * (5 + 3 * r()), d1 = ab + (r() - .5) * .3, d2 = ae + (r() - .5) * .3, ap = Formes.arc(0, 0, rr2, d1, d2, 40).map(function (q) { return L(au + q[0], cy + q[1]); }); pen.s(curve(ap), (k === 0 ? .8 : .45) * (1 - k * .06), .85 - k * .07, r() < .3 ? '1.5 2.2' : 'none'); }
      if (r() < .6) { var tk = ra0 + na * 6 + 4; for (k = 0; k <= 8; k++) { var at = ab + (ae - ab) * k / 8, q4 = L(au + Math.cos(at) * tk, cy + Math.sin(at) * tk), q5 = L(au + Math.cos(at) * (tk + 4), cy + Math.sin(at) * (tk + 4)); regle(pen, q4[0], q4[1], q5[0], q5[1], sd + 160 + k, .45); } }
    } else if (g === 'cartouche') {
      var cw = S * (.22 + .08 * r()), ch = S * (.1 + .05 * r()), cu = Math.min(umax - cw - 2, u0 + S * (.12 + .15 * r())), cyy = cy + cote2 * S * (.3 + .08 * r()) - ch / 2;
      var Cq = [L(cu, cyy), L(cu + cw, cyy), L(cu + cw, cyy + ch), L(cu, cyy + ch)];
      pen.reserve(Cq); for (k = 0; k < 4; k++) regle(pen, Cq[k][0], Cq[k][1], Cq[(k + 1) % 4][0], Cq[(k + 1) % 4][1], sd + 170 + k, .55, .9);
      for (k = 0; k < 3; k++) { var ly3 = cyy + ch * (k + 1) / 4, la3 = L(cu + 5, ly3), lb3 = L(cu + 5 + (cw - 10) * (k === 2 ? .5 : .85), ly3); pen.s(polyD([la3, lb3]), k === 0 ? 1.6 : .9, k === 0 ? .7 : .45); }
      var ld = L(cu + (cote2 > 0 ? 0 : 0), cyy + (cote2 > 0 ? 0 : ch)), ldc = L(u0 + S * .05, cy + cote2 * S * .1); regle(pen, ld[0], ld[1], ldc[0], ldc[1], sd + 175, .45, .7); pen.dot(ldc[0], ldc[1], 1.5);
      var yc = cy - cote2 * S * .42; coteMesure(pen, L(u0 - S * .3, yc), L(Math.min(umax, u0 + S * .3), yc), sd + 176);
    }
    /* des touches piochées dans une réserve commune : c'est ce qui fait que deux tirages d'un même gabarit diffèrent */
    var place = function () { for (var e = 0; e < 12; e++) { var uu = -umax * .2 + (umax * 1.15) * r(), yy = T.y0 + 20 + (T.y1 - T.y0 - 40) * r(); if (uu > uMin(yy) + 6 && Math.hypot(uu - u0, yy - cy) > S * .3) return [uu, yy]; } return [umax * .8, T.y0 + 30]; };
    var TOUCHES = [
      function () { var q = place(), p = L(q[0], q[1]); mire(pen, p[0], p[1], 5 + 3 * r(), sd + 300); },
      function () { var q = place(), p = L(q[0], q[1]); pen.s(polyD([[p[0], p[1] - 4], [p[0] + 3, p[1]], [p[0], p[1] + 4], [p[0] - 3, p[1]]], true), .6, .9); },
      function () { var q = place(), n2 = 3 + Math.floor(r() * 3), dv = r() < .5; for (var e = 0; e < n2; e++) { var p = L(q[0] + (dv ? 0 : e * 9), q[1] + (dv ? e * 9 : 0)); pen.noeud(p[0], p[1], 1.9, { w: .55, forme: e === 0 ? 'double' : 'creux' }); } },
      function () { var q = place(), a0 = r() * TAU, Ra = 26 + 10 * r(), da = 1 + .6 * r(), ne = 14; for (var e = 0; e <= ne; e++) { var aa = a0 + da * e / ne, p0 = L(q[0] + Math.cos(aa) * Ra, q[1] + Math.sin(aa) * Ra), p1 = L(q[0] + Math.cos(aa) * (Ra + (e % 5 ? 3.5 : 7)), q[1] + Math.sin(aa) * (Ra + (e % 5 ? 3.5 : 7))); regle(pen, p0[0], p0[1], p1[0], p1[1], sd + 310 + e, .45); } pen.s(curve(Formes.arc(0, 0, Ra, a0, a0 + da, 24).map(function (z) { return L(q[0] + z[0], q[1] + z[1]); })), .55, .9); var pc = L(q[0], q[1]), pe = L(q[0] + Math.cos(a0 + da * .6) * Ra, q[1] + Math.sin(a0 + da * .6) * Ra); regle(pen, pc[0], pc[1], pe[0], pe[1], sd + 330, .45, .7, '1.5 2'); pen.dot(pc[0], pc[1], 1.4); },
      function () { var q = place(), p = L(q[0], q[1]), l = 3 + 2 * r(); regle(pen, p[0] - l, p[1] - l, p[0] + l, p[1] + l, sd + 320, .55); regle(pen, p[0] - l, p[1] + l, p[0] + l, p[1] - l, sd + 321, .55); },
      function () { var q = place(); for (var e = 0; e < 3; e++) { var p0 = L(q[0], q[1] + e * 5), p1 = L(q[0] + 10 + 12 * r(), q[1] + e * 5); pen.s(polyD([p0, p1]), e ? .9 : 1.6, e ? .4 : .6); } },
      function () { var q = place(), p = L(q[0], q[1]); pen.s(handCircle(p[0], p[1], 4 + 2 * r(), sd + 340, .15, 1.02), .5, .9); pen.s(handCircle(p[0], p[1], 7 + 3 * r(), sd + 341, .15, 1.02), .45, .7, '1.2 2'); },
      function () { var q = place(), a = L(q[0], q[1]), lg = 16 + 14 * r(), an = r() * TAU, b = L(q[0] + Math.cos(an) * lg, q[1] + Math.sin(an) * lg); regle(pen, a[0], a[1], b[0], b[1], sd + 350, .55, .9); var d = Math.atan2(b[1] - a[1], b[0] - a[0]); pen.f(polyD([[b[0] + Math.cos(d) * 5, b[1] + Math.sin(d) * 5], [b[0] + Math.cos(d + 2.5) * 4, b[1] + Math.sin(d + 2.5) * 4], [b[0] + Math.cos(d - 2.5) * 4, b[1] + Math.sin(d - 2.5) * 4]], true), 1); },
      function () { for (var e = 0; e < 1 + Math.floor(r() * 2); e++) carreau(pen, ax, T.y0 + (T.y1 - T.y0) * (.15 + .7 * r()), 3 + 2 * r()); }
    ];
    var ordre = TOUCHES.map(function (f, i) { return i; }).sort(function () { return r() - .5; }), nt = 2 + (r() < .4 ? 1 : 0);
    for (k = 0; k < nt; k++) TOUCHES[ordre[k]]();
    /* commun : de petits carrés et un anneau sur l'axe */
    var nq = 1 + Math.floor(r() * 3); for (k = 0; k < nq; k++) carreau(pen, ax, T.y0 + (T.y1 - T.y0) * (.62 + .3 * r()), 3.4 + r() * 1.4);
    pen.noeud(ax, T.y1 - 10, 2.6, { w: .7 });

  }
    function menuDecor(pen, P, o) {
    o = o || {};
    var ax = P.axe, sd0 = o.seed || 7;
    /* l'axe, d'un seul trait fin, du titre à l'atelier */
    regle(pen, ax, 34, ax, P.finY + 150, sd0, .8, 1);
    /* la tête : une flèche, un cercle en pointillé autour du titre, deux carrés */
    pen.f(polyD([[ax, 22], [ax - 4.5, 34], [ax + 4.5, 34]], true), 1);
    pen.s(curve(Formes.arc(ax, 112, 74, Math.PI * .62, Math.PI * 2.38, 80)), .6, .8, '2 3.2');
    regle(pen, ax - 118, 112, ax + 118, 112, sd0 + 3, .5, .5);
    carreau(pen, ax - 74, 112, 4); carreau(pen, ax + 74, 112, 4);
    pen.noeud(ax, 186, 3.2, { w: .8 });
    var precedent = null;
    P.troncons.forEach(function (T) {
      var sd = T.seed, r = rng(sd), c = T.cote, cx = T.centre[0], cy = T.centre[1], S = T.S, B = T.boite;
      T.eviter = precedent;
      /* le dessin */
      decorTroncon(pen, P, T); precedent = T.gabarit;
      if (!o.sansDessins) { var Dn = DESSINS_MENU[T.dessin] || DESSINS_MENU.rose; Dn(pen, cx, cy, S * .92, sd); }
    });
    /* la fin : la flèche vers l'atelier */
    var fy = P.finY + 150, ya = P.finY + 178, rf = rng(sd0 + 77), k;
    pen.f(polyD([[ax, fy + 12], [ax - 4.5, fy], [ax + 4.5, fy]], true), 1);
    /* la fin a toujours la même structure (l'atelier dans son cercle, comme le titre en haut), mais ses détails viennent du
       tirage du livre : deux livres ne finissent pas pareil */
    var reg0 = P.finY + 10 + 40 * rf(), nreg = 10 + Math.floor(rf() * 16), pasR = 4.5 + 2 * rf();
    if (rf() < .75) for (k = 0; k <= nreg; k++) { var yk = reg0 + k * pasR; if (yk > fy - 6) break; regle(pen, ax, yk, ax + (k % 5 ? 4 : 9), yk, sd0 + 400 + k, .45, .8); }
    carreau(pen, ax, P.finY + 18 + 20 * rf(), 3.6 + rf() * 1.4); pen.noeud(ax, P.finY + 60 + 30 * rf(), 3, { w: .8, forme: rf() < .5 ? 'double' : 'creux' });
    var Rc = 62 + 14 * rf(), ac = -Math.PI * (.3 + .15 * rf());
    pen.s(curve(Formes.arc(ax, ya, Rc, ac, ac + Math.PI * (1.55 + .3 * rf()), 80)), .6, .8, rf() < .5 ? '2 3.2' : '5 3.5');
    regle(pen, ax - Rc - 30 - 20 * rf(), ya, ax + Rc + 30 + 20 * rf(), ya, sd0 + 9, .5, .5);
    carreau(pen, ax - Rc, ya, 4); carreau(pen, ax + Rc, ya, 4);
    var nArcs = 1 + Math.floor(rf() * 3);
    for (var i2 = 0; i2 < nArcs; i2++) { var a0 = rf() * TAU, R2 = Rc + 14 + 10 * i2 + 8 * rf(), da = .5 + .7 * rf(); pen.s(curve(Formes.arc(ax, ya, R2, a0, a0 + da, 24)), .5, .8, rf() < .3 ? '1.5 2.5' : 'none'); if (rf() < .7) for (var e = 0; e <= 12; e++) { var aa = a0 + da * e / 12; regle(pen, ax + Math.cos(aa) * R2, ya + Math.sin(aa) * R2, ax + Math.cos(aa) * (R2 + (e % 4 ? 3 : 6)), ya + Math.sin(aa) * (R2 + (e % 4 ? 3 : 6)), sd0 + 500 + 20 * i2 + e, .45); } }
    var nN = 2 + Math.floor(rf() * 3); for (k = 0; k < nN; k++) pen.noeud(ax - (nN - 1) * 9 + k * 18, ya + 82, 2, { w: .6, forme: k === Math.floor(nN / 2) ? 'double' : 'creux' });
    var cotes = rf() < .5 ? 1 : -1; mire(pen, ax + cotes * (110 + 30 * rf()), ya - 30 - 30 * rf(), 6, sd0 + 600);
    if (rf() < .6) { var lx = ax - cotes * (115 + 25 * rf()), ly = ya + 20 + 30 * rf(); pen.s(polyD([[lx, ly - 4], [lx + 3, ly], [lx, ly + 4], [lx - 3, ly]], true), .6, .9); }
    if (rf() < .5) { var gx = ax - cotes * (120 + 20 * rf()), gy = ya - 60 - 20 * rf(); for (k = 0; k < 3; k++) pen.noeud(gx, gy + k * 9, 1.9, { w: .55, forme: k ? 'creux' : 'double' }); }
  }

  var COULEURS = { ink: 'currentColor', paper: 'var(--papier, #fbfbf8)' };
  function enSVG(fn, w, h, o) { var pen = new Pen(1); fn(pen); return toSVG(pen.layers(COULEURS, { fusion: 'suite' }), Object.assign({ w: w, h: h }, o)); }

  /* plan(chapitres, o) → le plan du menu (les positions, en pixels CSS)
     chapitres : dans l'ordre du livre, [{ tirage, boiteH }] — tirage : le numéro de tirage du chapitre (fixé à sa
     création) ; boiteH : la hauteur de sa boîte fermée (sert seulement à ne pas faire passer de ligne dessus).
     o : largeur (390 sur téléphone, 440 dans la colonne du PC), boiteL (largeur des boîtes : 160 / 178), S (taille du dessin : 236 / 250).
     Rend { largeur, hauteur, axe, troncons: [{ y0, y1, cote (1 boîte à droite, -1 à gauche), centre: [x, y], S, boite: { x, y, w } }], finY }. */
  function plan(chapitres, o) {
    o = o || {}; var L = o.largeur || 390, PC = L > 400;
    var P = menuPlan(chapitres.map(function (c) { return { seed: c.tirage, boiteH: c.boiteH || 120 }; }), { w: L, axe: L / 2, boiteW: o.boiteL || (PC ? 178 : 160), S: o.S || (PC ? 250 : 236) });
    return { largeur: P.w, hauteur: P.h, axe: P.axe, finY: P.finY, interne: P,
      troncons: P.troncons.map(function (T) { return { y0: T.y0, y1: T.y1, cote: T.cote, centre: T.centre, S: T.S, tailleDessin: T.S * .92, boite: { x: T.boite.x, y: T.boite.y, w: T.boite.w }, noeud: T.noeud }; }) };
  }
  /* decor(plan, { tirage }) → le SVG du décor de tout le menu (tirage : celui du livre, il décide des détails de la fin de l'axe) (l'axe, la tête, les gabarits de chaque chapitre, la fin), sans les dessins.
     Il prend la couleur du texte : le poser avec « color: var(--encre) ». Taille : plan.largeur × plan.hauteur. */
  function decor(p, o) { o = o || {}; return enSVG(function (pen) { menuDecor(pen, p.interne, { seed: o.tirage == null ? 7 : o.tirage, sansDessins: true }); }, p.largeur, p.hauteur); }
  /* gabarits(plan) → le nom du gabarit tiré pour chaque chapitre (après decor) */
  function gabarits(p) { return p.interne.troncons.map(function (T) { return T.gabarit; }); }
  /* cadre(w, h, tirage) → le SVG du cadre d'une boîte, tracé à la main. À étirer sur la boîte (preserveAspectRatio="none",
     les traits gardent leur épaisseur avec vector-effect: non-scaling-stroke, déjà posé). */
  /* ici(tirage) → le SVG de « où l'on est » : l'ovale tracé à la plume autour de la ligne de la page ouverte.
     À poser en absolu sur la ligne : left -7px, top -2px, largeur 100 % + 12px, hauteur 100 % + 4px (il s'étire,
     les traits gardent leur épaisseur). tirage : celui de la page ouverte. */
  function ici(tirage) { return enSVG(function (pen) { entourePlume(pen, tirage); }, 100, 100).replace('<svg ', '<svg preserveAspectRatio="none" style="overflow:visible" ').replace(/<path /g, '<path vector-effect="non-scaling-stroke" '); }
  function cadre(w, h, tirage) { return enSVG(function (pen) { cadreBoite(pen, w, h, tirage); }, w, h).replace('<svg ', '<svg preserveAspectRatio="none" style="overflow:visible" ').replace(/<path /g, '<path vector-effect="non-scaling-stroke" '); }
  var NoteBookMenu = { plan: plan, decor: decor, gabarits: gabarits, cadre: cadre, ici: ici, GABARITS: GABARITS, COTES: COTES };
  if (typeof module === 'object' && module.exports) module.exports = NoteBookMenu; else racine.NoteBookMenu = NoteBookMenu;
})(typeof globalThis !== 'undefined' ? globalThis : this);
