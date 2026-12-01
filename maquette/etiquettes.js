/* Note Book — les visuels d'étiquettes d'un post-it (neutre en haut, en bas, épinglé, tampons, suspendues).
   FICHIER GÉNÉRÉ par « node moteur/export-etiquettes.cjs » depuis moteur/encre.js (dépôt ClaudeIcones) : ne pas retoucher.
   Aucune dépendance. Mode d'emploi : export/notebook/LISEZ-MOI.md, section « Les étiquettes d'un post-it ». */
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
    function carreau(pen, x, y, s) { pen.f(polyD([[x - s / 2, y - s / 2], [x + s / 2, y - s / 2], [x + s / 2, y + s / 2], [x - s / 2, y + s / 2]], true), 1); }
    function filetEtiquettes(pen, w, seed, o) {
    o = o || {}; var r = rng(seed), l = w * (.35 + .4 * r()), x0 = o.aligne === 'droite' ? w - l : o.aligne === 'gauche' ? 0 : (r() < .7 ? 0 : (w - l) * r()), y = 2;
    pen.s(handLine(x0, y, x0 + l, y + (r() - .5) * 1.2, seed + 1, { amp: .35, bow: .6, over: o.simple ? .4 : 1.5 }), .7, .75);
    if (o.simple) return { l: l, x0: x0 };
    var fin = r(), bx = r() < .5 ? x0 : x0 + l;
    if (fin < .35) pen.dot(bx, y, 1.3); else if (fin < .6) carreau(pen, bx, y, 3); else if (fin < .75) pen.noeud(bx, y, 2, { w: .55 });
    return { l: l, x0: x0 };
  }
    function etiquetteEpinglee(pen, w, h, seed) {
    var r = rng(seed), j = function (k) { return (r() - .5) * k; };
    var P = [[j(2), j(2)], [w + j(2), j(2)], [w + j(2), h + j(2)], [j(2), h + j(2)]];
    pen.reserve(P);
    pen.trait(P, { style: 'fin', closed: true, sharp: true, seed: seed + 3, epaisseur: .8 });
    /* un coin un peu corné, parfois */
    if (r() < .35) { var c = 7 + 4 * r(); pen.reserve([[w - c, h], [w, h - c], [w + 1, h + 1]]); pen.trait([[w - c, h], [w - c * .3, h - c * .35], [w, h - c]], { style: 'fin', seed: seed + 5, epaisseur: .9 }); }
    /* l'épingle : une tête ronde (une petite sphère), ou une punaise, ou un bout de ruban adhésif */
    var px = w * (.25 + .5 * r()), sorte = r();
    if (sorte < .45) {
      pen.ruban([[px, 3], [px + 6 + 3 * r(), 11 + 3 * r()]], [1, .25]);
      pen.dot(px, 3, 3.4); pen.gomme(function () { pen.dot(px - 1.1, 1.9, 1); });
    } else if (sorte < .8) {
      pen.fs(handCircle(px, 4, 4.4, seed + 7, .2, 1.03), 'paper', 1); pen.s(handCircle(px, 4, 2.4, seed + 8, .15, 1.03), .7, 1); pen.dot(px, 4, .9);
    } else {
      var a = j(.6), lw = 22, lh = 8, ca = Math.cos(a), sa = Math.sin(a), Q = [[-lw / 2, -lh / 2], [lw / 2, -lh / 2], [lw / 2, lh / 2], [-lw / 2, lh / 2]].map(function (q) { return [px + q[0] * ca - q[1] * sa, 1 + q[0] * sa + q[1] * ca]; });
      pen.reserve(Q); pen.hachures(Q, { angle: a + 1.2, gap: 2, w: .35, op: .45, seed: seed + 9 }); pen.trait(Q, { style: 'fin', closed: true, seed: seed + 10, epaisseur: .6 });
    }
    return this;
  }
    function tamponEncreur(pen, w, h, seed, o) {
    o = o || {}; var r = rng(seed), v = r(), ep = 1.3 + .5 * r();
    if (o.forme === 'rond') {
      var cx = w / 2, cy = h / 2, R = Math.min(w, h) / 2 - 1;
      pen.s(handCircle(cx, cy, R, seed + 1, .3, 1.04), ep, .85);
      if (v < .45) pen.s(handCircle(cx, cy, R - 3.4, seed + 2, .2, 1.02), .55, .8);
      else if (v < .75) pen.s(handCircle(cx, cy, R - 3.6, seed + 2, .15, 1), .9, .8, '0.3 3');
    } else {
      var q = function (k) { return (r() - .5) * k; }, Rc = function (i) { return [[i + q(.8), i + q(.8)], [w - i + q(.8), i + q(.8)], [w - i + q(.8), h - i + q(.8)], [i + q(.8), h - i + q(.8)]]; };
      pen.trait(Rc(0), { style: 'fin', closed: true, sharp: true, seed: seed + 3, epaisseur: ep });
      if (v < .45) pen.trait(Rc(3.2), { style: 'fin', closed: true, sharp: true, seed: seed + 4, epaisseur: .6 });
      else if (v < .7) [[3, 3], [w - 3, 3], [w - 3, h - 3], [3, h - 3]].forEach(function (c) { pen.dot(c[0], c[1], .9); });
    }
    /* l'usure */
    var cote = r() * Math.PI * 2, n = Math.round(w * h / 90);
    pen.gomme(function () {
      for (var k = 0; k < n; k++) {
        var u = r(), t = r(), x = u * w, y = t * h, d = (Math.cos(cote) * (u - .5) + Math.sin(cote) * (t - .5));
        if (r() < .35 + d * 1.3) pen.dot(x, y, .3 + .55 * r() * r());
      }
      if (r() < .5) { var y0 = h * (.3 + .4 * r()); pen.s(handLine(w * .1, y0, w * (.35 + .4 * r()), y0 + (r() - .5) * 3, seed + 9, { amp: .2, bow: .4, over: 0 }), .5 + .4 * r(), .9); }
    });
    return this;
  }
    function etiquettesSuspendues(pen, w, h, tailles, seed, o) {
    o = o || {}; var de = o.de || 0, a0 = o.a == null ? w : o.a, place = a0 - de;
    var r = rng(seed), n = tailles.length, ecart = 8, tot = tailles.reduce(function (a, t) { return a + t.w; }, 0) + (n - 1) * ecart;
    var libre = Math.max(0, place - 20 - tot), serre = tot > place - 16, xs = [], hy = h - 9, out = [];
    var x = de + 10 + (o.milieu ? libre * (.5 + (r() - .5) * .3) : o.droite ? libre * (.85 + .15 * r()) : libre * r() * .6);
    tailles.forEach(function (t, i) { if (serre) xs.push(de + place * (i + .5) / n); else { xs.push(x + t.w / 2); x += t.w + ecart; } });
    tailles.forEach(function (t, i) {
      var hx = Math.max(7, Math.min(w - 7, xs[i] + (r() - .5) * 5)), L = 24 + 16 * r() + (serre && i % 2 ? t.h * .8 + 8 : 0);
      var tx = hx + (r() - .5) * 7, ty = hy + L, a = (r() - .5) * .26, ca = Math.cos(a), sa = Math.sin(a);
      var T = function (u, v) { return [tx + u * ca - v * sa, ty + u * sa + v * ca]; }, hw = t.w / 2, c = 5;
      var Q = [T(-hw, -7 + c), T(-hw + c, -7), T(hw - c, -7), T(hw, -7 + c), T(hw, t.h - 7), T(-hw, t.h - 7)];
      /* le trou du post-it */
      pen.s(handCircle(hx, hy, 2.3, seed + 20 + i, .12, 1.02), .6, .9);
      pen.ruban([[hx - 1.8, hy - .6], [hx, hy - 1.6], [hx + 1.8, hy - .6]], [.1, .7, .1]);
      /* l'étiquette */
      pen.reserve(Q);
      pen.trait(Q, { style: 'fin', closed: true, sharp: true, seed: seed + 30 + i, epaisseur: .75 });
      pen.s(handCircle(tx, ty, 1.9, seed + 40 + i, .1, 1.02), .6, .9);
      if (r() < .5) pen.s(handCircle(tx, ty, 3.6, seed + 50 + i, .12, 1.02), .45, .55);
      /* le fil : une boucle, deux brins qui se croisent un peu */
      var b = (r() - .5) * 4;
      pen.s(handLine(hx - .7, hy, tx - .5, ty, seed + 60 + i, { amp: .25, bow: b, over: 0 }), .55, .9);
      pen.s(handLine(hx + .7, hy, tx + .5, ty, seed + 70 + i, { amp: .25, bow: -b * .6, over: 0 }), .55, .9);
      if (r() < .45) pen.dot(tx + (r() - .5) * 1.5, ty - 4.5, 1.1);
      out.push({ x: tx, y: ty, a: a * 180 / Math.PI });
    });
    return out;
  }
    function noteSuspendue(pen, w, h, cw, ch, seed, o) {
    o = o || {}; var r = rng(seed), deux = r() < .6, hy = h - 9;
    var x = Math.max(cw / 2 + 6, Math.min(w - cw / 2 - 6, o.gauche ? cw / 2 + 10 + 8 * r() : cw / 2 + 8 + (w - cw - 16) * (.1 + .8 * r())));
    var y = hy + 22 + 12 * r(), a = (r() - .5) * (deux ? .08 : .2), ca = Math.cos(a), sa = Math.sin(a);
    var T = function (u, v) { return [x + u * ca - v * sa, y + u * sa + v * ca]; }, hw = cw / 2;
    var Q = [T(-hw, 0), T(hw, 0), T(hw, ch), T(-hw, ch)];
    var oe = deux ? [T(-hw + 9, 8), T(hw - 9, 8)] : [T(0, 8)];
    oe.forEach(function (e, i) {
      var hx = Math.max(7, Math.min(w - 7, e[0] + (r() - .5) * 8));
      pen.s(handCircle(hx, hy, 2.3, seed + 20 + i, .12, 1.02), .6, .9);
      pen.ruban([[hx - 1.8, hy - .6], [hx, hy - 1.6], [hx + 1.8, hy - .6]], [.1, .7, .1]);
      e.push(hx);
    });
    pen.reserve(Q);
    pen.trait(Q, { style: 'fin', closed: true, sharp: true, seed: seed + 30, epaisseur: .8 });
    if (r() < .4) { var c = 6 + 3 * r(); pen.reserve([T(hw - c, ch), T(hw, ch - c), T(hw + 1, ch + 1)]); pen.trait([T(hw - c, ch), T(hw - c * .3, ch - c * .35), T(hw, ch - c)], { style: 'fin', seed: seed + 31, epaisseur: .7 }); }
    oe.forEach(function (e, i) {
      pen.s(handCircle(e[0], e[1], 1.9, seed + 40 + i, .1, 1.02), .6, .9);
      if (r() < .5) pen.s(handCircle(e[0], e[1], 3.6, seed + 50 + i, .12, 1.02), .45, .55);
      var b = (r() - .5) * 4;
      pen.s(handLine(e[2] - .7, hy, e[0] - .5, e[1], seed + 60 + i, { amp: .25, bow: b, over: 0 }), .55, .9);
      pen.s(handLine(e[2] + .7, hy, e[0] + .5, e[1], seed + 70 + i, { amp: .25, bow: -b * .6, over: 0 }), .55, .9);
      if (r() < .45) pen.dot(e[0] + (r() - .5) * 1.5, e[1] - 4.5, 1.1);
    });
    return { x: x, y: y, a: a * 180 / Math.PI };
  }

  var COULEURS = { ink: 'currentColor', paper: 'var(--papier, #fbfbf8)' };
  function enSVG(fn, o) { var pen = new Pen(1); fn(pen); return toSVG(pen.layers(COULEURS, { fusion: 'suite' }), o).replace('<svg ', '<svg style="overflow:visible" '); }
  /* Les décalages de tirage : chaque morceau d'un même post-it tire ses propres nombres, toujours les mêmes. */
  var T = { epingle: 0, haut: 2, bas: 3, note: 7, une: 9, tampon: 50 };

  /* estEmoji(valeur) → vrai si la valeur n'est qu'un emoji (son tampon est rond) */
  function estEmoji(v) { try { return new RegExp('\\p{Extended_Pictographic}', 'u').test(v) && Array.from(v).length <= 3; } catch (e) { return false; } }

  /* filet(largeur, tirage, ou) → le SVG du petit trait (largeur × 6) entre une ligne d'étiquettes neutres et le contenu.
     ou : 'haut' (un trait simple, qui part de la droite) ou 'bas' (part de la gauche, un petit bout tiré au bout). */
  function filet(largeur, tirage, ou) {
    var haut = ou === 'haut';
    return enSVG(function (pen) { filetEtiquettes(pen, largeur, tirage + (haut ? T.haut : T.bas), haut ? { aligne: 'droite', simple: true } : { aligne: 'gauche' }); }, { w: largeur, h: 6 });
  }

  /* epingle(texteL, texteH, tirage, marges) → le petit papier épinglé en travers du coin en haut à droite.
     texteL, texteH : la taille mesurée du texte des étiquettes épinglées (posé avec un padding 13 10 8 11).
     marges : le padding du contenu du post-it, { haut: 16, droite: 17 } par défaut.
     Rend { svg, l, h, droite, haut, angle, retrait: { l, h } } : la boîte (l × h) se pose en position absolue,
     right: droite px, top: haut px (négatifs : elle déborde), rotate(angle deg) autour de 50 % 20 % ; le svg dedans à
     left/top -16px. retrait : la place à garder en haut à droite du contenu (un flotteur à droite), pour que le texte s'écarte. */
  function epingle(texteL, texteH, tirage, marges) {
    marges = marges || { haut: 16, droite: 17 };
    var r = rng(tirage + T.epingle), l = Math.max(54, Math.ceil(texteL) + 23), h = Math.ceil(texteH) + 22;
    var angle = (r() - .5) * 9, droite = -(8 + Math.round(r() * 9)), haut = -(10 + Math.round(r() * 8));
    return { l: l, h: h, droite: droite, haut: haut, angle: +angle.toFixed(2),
      retrait: { l: Math.max(0, Math.round(l + droite - marges.droite + 6)), h: Math.max(0, Math.round(haut + h + 4 - marges.haut)) },
      svg: enSVG(function (pen) { etiquetteEpinglee(pen, l, h, tirage + 1); }, { x: -16, y: -16, w: l + 32, h: h + 32 }) };
  }

  /* tailleTampon(valeur, texteL) → { l, h, rond } : un emoji seul → rond de 28 (sans le nom) ;
     sinon un rectangle de 24 de haut, aussi large que le plus long de ses deux textes (nom, valeur) + 13. */
  function tailleTampon(valeur, texteL) { return estEmoji(valeur) ? { l: 28, h: 28, rond: true } : { l: Math.ceil(texteL) + 13, h: 24, rond: false }; }

  /* tampons(tailles, tirage) → la grappe dans le coin en bas à droite. tailles : [{ l, h, rond }] dans l'ordre des étiquettes.
     Le 1er dans le coin, le 2e au-dessus, le 3e à sa gauche, puis en diagonale, encore au-dessus, encore à gauche…
     Rend { l, h, tampons: [{ droite, bas, angle, svg }] } : une boîte l × h posée dans le coin (elle mord un peu sur le
     contour : marge droite -9px, bas -7px) ; chaque tampon en absolu dedans (right, bottom, rotate), son svg à left/top -4px,
     PAR-DESSUS son texte (l'usure du tampon mange un peu les lettres). */
  var CASES = [[0, 0], [0, 1], [1, 0], [1, 1], [0, 2], [2, 0], [2, 1], [1, 2]];
  function tampons(tailles, tirage) {
    var cols = {}, larges = {}, out = tailles.map(function (s, k) {
      var rr = rng(tirage + T.tampon + k * 11), angle = (rr() - .5) * 12, jx = (rr() - .5) * 3, jy = rr() * 2;
      var c = CASES[k % CASES.length][0], li = CASES[k % CASES.length][1], rx = 0;
      for (var q = 0; q < c; q++) rx += (larges[q] || 0) + 2;
      var by = cols[c] || 0;
      cols[c] = by + s.h + 1; if (!li) larges[c] = s.l;
      return { l: s.l, h: s.h, droite: Math.round(rx + jx + (li ? (k % 2 ? 3 : -2) : 0)), bas: Math.round(by + jy), angle: +angle.toFixed(1),
        svg: enSVG(function (pen) { tamponEncreur(pen, s.l, s.h, tirage + T.tampon + 10 + k * 11, { forme: s.rond ? 'rond' : 'rect' }); }, { x: -4, y: -4, w: s.l + 8, h: s.h + 8 }) };
    });
    return { l: Math.max.apply(null, out.map(function (s) { return s.droite + s.l; })), h: Math.max.apply(null, out.map(function (s) { return s.bas + s.h; })), tampons: out };
  }

  /* largeurNote(l, avecUneParUne) → la largeur maximale du TEXTE de la note unique (au-delà, ses étiquettes reviennent à la ligne) */
  function largeurNote(l, avecUne) { return (avecUne ? l * .5 : l * .62) - 24; }
  /* suspendues(l, h, quoi, tirage) → ce qui pend sous le post-it (l × h : sa taille réelle, mesurée).
     quoi : { note: { l, h } ou null — la note unique : texte + 26 de large, 17 + lignes × 17 + 7 de haut ;
              une: [{ l, h }] — chaque étiquette une par une : max(34, texte + 16) de large, 43 de haut ;
              grappe : la largeur de la grappe de tampons s'il y en a (les fils ne percent pas les tampons) }.
     Rend { svg, dessous, note, une } : le svg (trous, fils, papiers) se pose en absolu à left/top -20px du post-it ;
     dessous : la place à laisser sous le post-it. note : { x, y, angle } — sa boîte de texte à left x - l/2, top y,
     rotate(angle) autour de (l/2, 0), padding 17 12 0. une : [{ x, y, angle }] — chaque boîte à left x - l/2, top y - 7,
     rotate(angle) autour de (l/2, 7), padding-top 13. La note pend à gauche ; les étiquettes une par une au milieu,
     ou à droite de la note s'il y en a une ; trop serrées, elles se décalent en hauteur une sur deux. */
  function suspendues(l, h, quoi, tirage) {
    var note = quoi.note || null, une = quoi.une || [], pos = null, posU = [], fin = l - (quoi.grappe ? quoi.grappe + 4 : 0);
    var pen = new Pen(1);
    if (note) pos = noteSuspendue(pen, l, h, note.l, note.h, tirage + T.note, { gauche: true });
    if (une.length) posU = etiquettesSuspendues(pen, l, h, une.map(function (t) { return { w: t.l, h: t.h }; }), tirage + T.une, pos ? { de: pos.x + note.l / 2 + 4, a: fin, droite: true } : { a: fin, milieu: true });
    var bas = Math.max.apply(null, [pos ? pos.y + note.h + 6 : 0].concat(posU.map(function (p, k) { return p.y + une[k].h - 7; })));
    var dessous = Math.max(0, Math.ceil(bas - h + 12));
    var svg = toSVG(pen.layers(COULEURS, { fusion: 'suite' }), { x: -20, y: -20, w: l + 40, h: h + dessous + 40 }).replace('<svg ', '<svg style="overflow:visible" ');
    return { svg: svg, dessous: dessous,
      note: pos ? { x: +pos.x.toFixed(1), y: +pos.y.toFixed(1), angle: +pos.a.toFixed(2) } : null,
      une: posU.map(function (p) { return { x: +p.x.toFixed(1), y: +p.y.toFixed(1), angle: +p.a.toFixed(2) }; }) };
  }
  var NoteBookEtiquettes = { filet: filet, epingle: epingle, tailleTampon: tailleTampon, tampons: tampons, largeurNote: largeurNote, suspendues: suspendues, estEmoji: estEmoji };
  if (typeof module === 'object' && module.exports) module.exports = NoteBookEtiquettes; else racine.NoteBookEtiquettes = NoteBookEtiquettes;
})(typeof globalThis !== 'undefined' ? globalThis : this);
