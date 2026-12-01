/* Grimoire · Note Book — l'encre.
   Fonctions pures qui fabriquent les tracés à la main (SVG). Aucune dépendance.
   Chaque élément garde un "numéro de tirage" (seed) : son trait est unique et toujours le même.
   Ce fichier est partagé par le carnet de conception et la maquette de l'app ; il passera tel quel dans l'app. */
(function (g) {
  'use strict';

  /* ——— Hasard reproductible ——— */
  function hash(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function rng(seed) { let s = (seed >>> 0) || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
  function noise1(seed) {
    const r = rng(seed), v = Array.from({ length: 97 }, () => r() * 2 - 1);
    return t => { const i = Math.floor(t), f = t - i, u = f * f * (3 - 2 * f), a = v[((i % 97) + 97) % 97], b = v[(((i + 1) % 97) + 97) % 97]; return a + (b - a) * u; };
  }
  const f1 = n => (Math.round(n * 10) / 10).toString();

  /* ——— Courbes ——— */
  function curve(pts, closed) {
    if (pts.length < 2) return '';
    const P = closed ? [pts[pts.length - 1], ...pts, pts[0], pts[1]] : [pts[0], ...pts, pts[pts.length - 1]];
    let d = `M${f1(P[1][0])} ${f1(P[1][1])}`;
    for (let i = 1; i < P.length - 2; i++) {
      const p0 = P[i - 1], p1 = P[i], p2 = P[i + 1], p3 = P[i + 2];
      d += ` C${f1(p1[0] + (p2[0] - p0[0]) / 6)} ${f1(p1[1] + (p2[1] - p0[1]) / 6)} ${f1(p2[0] - (p3[0] - p1[0]) / 6)} ${f1(p2[1] - (p3[1] - p1[1]) / 6)} ${f1(p2[0])} ${f1(p2[1])}`;
    }
    return d + (closed ? ' Z' : '');
  }
  /* Un côté tracé à la main : un peu courbé, qui dépasse aux coins. o = { amp, bow, over } */
  function handLine(x0, y0, x1, y1, seed, o) {
    const r = rng(seed), n = noise1(seed + 1);
    const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L, nx = -uy, ny = ux;
    const e0 = o.over * (0.2 + r()), e1 = o.over * (0.2 + r()), bow = (r() * 2 - 1) * o.bow;
    const m = Math.max(3, Math.round(L / 22)), pts = [];
    for (let k = 0; k <= m; k++) {
      const t = k / m, along = -e0 + (L + e0 + e1) * t;
      const off = o.amp * n(k * 0.7) + bow * Math.sin(Math.PI * t);
      pts.push([x0 + ux * along + nx * off, y0 + uy * along + ny * off]);
    }
    return curve(pts);
  }
  function handRect(w, h, seed, o) {
    const r = rng(seed), j = () => (r() * 2 - 1) * o.amp;
    const c = [[j(), j()], [w + j(), j()], [w + j(), h + j()], [j(), h + j()]];
    return [0, 1, 2, 3].map(i => handLine(c[i][0], c[i][1], c[(i + 1) % 4][0], c[(i + 1) % 4][1], seed + 11 * (i + 1), o));
  }
  /* Forme pleine qui suit un rectangle, bords irréguliers. */
  function handBlob(w, h, seed, amp, x = 0, y = 0) {
    const n = noise1(seed), pts = [], per = 2 * (w + h), N = Math.max(12, Math.round(per / 16));
    for (let i = 0; i < N; i++) {
      let d = (i / N) * per, px, py, nx, ny;
      if (d < w) { px = d; py = 0; nx = 0; ny = -1; }
      else if ((d -= w) < h) { px = w; py = d; nx = 1; ny = 0; }
      else if ((d -= h) < w) { px = w - d; py = h; nx = 0; ny = 1; }
      else { d -= w; px = 0; py = h - d; nx = -1; ny = 0; }
      const off = amp * n(i * 0.55);
      pts.push([x + px + nx * off, y + py + ny * off]);
    }
    return curve(pts, true);
  }
  function handArc(cx, cy, r, seed, amp, a0, a1) {
    const n = noise1(seed), N = Math.max(5, Math.round(r * Math.abs(a1 - a0) * 0.16)), pts = [];
    for (let i = 0; i <= N; i++) { const a = a0 + (a1 - a0) * i / N, rad = r + amp * n(i * 0.3 + a0); pts.push([cx + Math.cos(a) * rad, cy + Math.sin(a) * rad]); }
    return curve(pts);
  }
  function handCircle(cx, cy, r, seed, amp, turns = 1.04) {
    const a0 = rng(seed + 3)() * Math.PI * 2, n = noise1(seed);
    const N = Math.max(22, Math.round(r * 0.9 * turns)), pts = [];
    for (let i = 0; i <= N; i++) {
      const a = a0 + (Math.PI * 2 * turns * i) / N, rad = r + amp * n(i * 0.3) + (i / N) * amp * 0.5;
      pts.push([cx + Math.cos(a) * rad, cy + Math.sin(a) * rad]);
    }
    return curve(pts);
  }
  function jitterLine(pts, seed, amp, smooth = true) {
    const r = rng(seed), p = pts.map(([x, y]) => [x + (r() * 2 - 1) * amp, y + (r() * 2 - 1) * amp]);
    return smooth ? curve(p) : 'M' + p.map(q => f1(q[0]) + ' ' + f1(q[1])).join(' L');
  }
  /* Une ligne-onde (réf. 7) : nulle aux deux bouts, vibrante au milieu. */
  function waveLine(x0, y0, x1, y1, seed, amp, wavelength, phase = 0) {
    const n = noise1(seed), dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L, nx = -uy, ny = ux;
    const m = Math.max(8, Math.round(L / 3)), pts = [];
    for (let k = 0; k <= m; k++) {
      const t = k / m, env = Math.pow(Math.sin(Math.PI * t), 0.6);
      const off = amp * env * (0.75 * Math.sin((t * L / wavelength) * Math.PI * 2 + phase) + 0.45 * n(k * 0.35));
      pts.push([x0 + ux * L * t + nx * off, y0 + uy * L * t + ny * off]);
    }
    return curve(pts);
  }
  const S = (d, w, op, extra = '') => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="${f1(w)}" stroke-linecap="round" stroke-linejoin="round" opacity="${op}" ${extra}/>`;
  const FILL = (d, op = 1) => `<path d="${d}" fill="currentColor" opacity="${op}"/>`;
  const DOT = (x, y, r, op = 1) => `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(r)}" fill="currentColor" opacity="${op}"/>`;
  /* Goutte d'encre qui coule (réf. 9). */
  function drip(x, y, len, wt) {
    return `<path d="M${f1(x - wt / 2)} ${f1(y)} Q${f1(x - wt * 0.2)} ${f1(y + len * 0.6)} ${f1(x)} ${f1(y + len)} Q${f1(x + wt * 0.2)} ${f1(y + len * 0.6)} ${f1(x + wt / 2)} ${f1(y)} Z" fill="currentColor"/>` +
      DOT(x, y + len, wt * 0.62) + `<ellipse cx="${f1(x)}" cy="${f1(y)}" rx="${f1(wt * 0.9)}" ry="${f1(wt * 0.5)}" fill="currentColor"/>`;
  }
  /* Aiguille : trait très fin qui s'amincit (réf. 9). */
  function needle(x0, y0, x1, y1, wt) {
    const L = Math.hypot(x1 - x0, y1 - y0) || 1, nx = -(y1 - y0) / L * wt / 2, ny = (x1 - x0) / L * wt / 2;
    return `<path d="M${f1(x0 + nx)} ${f1(y0 + ny)} L${f1(x1)} ${f1(y1)} L${f1(x0 - nx)} ${f1(y0 - ny)} Z" fill="currentColor"/>`;
  }

  /* Trait validé : « vivant ». */
  const STROKE = { amp: 2.1, bow: 3.4, over: 7 };

  /* =======================================================================
     Post-it = un contour + un fond + des détails.
     ======================================================================= */
  const CONTOURS = { aucun: 'Aucun', trait: 'Trait', encre: 'Encre', pointille: 'Pointillé', onde: 'Onde', aiguille: 'Aiguille' };
  const FONDS = { aucun: 'Aucun', grain: 'Grain', trame: 'Trame', lavis: 'Lavis', plein: 'Plein' };
  const DETAILS = { cafe: 'Café', hachures: 'Hachures', gouttes: 'Gouttes', points: 'Points', constellation: 'Constellation', caviardage: 'Caviardage' };
  /* Place à laisser sous le post-it dans la mosaïque, pour les détails qui débordent. */
  const DETAIL_BELOW = { gouttes: 30, caviardage: 14 };

  function contourSVG(kind, w, h, seed, o) {
    let s = '';
    const R = (sd, wd, op, extra) => handRect(w, h, sd, o).forEach(d => { s += S(d, wd, op, extra); });
    switch (kind) {
      case 'aucun': break;
      case 'encre':
        s += '<g transform="translate(5 6)">'; handRect(w, h, seed + 40, o).forEach(d => { s += S(d, .8, .12); }); s += '</g>';
        R(seed, 1.15, .9); R(seed + 7, .8, .42); R(seed + 13, .6, .2); break;
      case 'pointille': R(seed, 1.7, .85, 'stroke-dasharray="0.4 5.4"'); R(seed + 7, .6, .14); break;
      case 'onde': {
        const c = [[0, 0], [w, 0], [w, h], [0, h]];
        for (let i = 0; i < 4; i++) {
          const a = c[i], b = c[(i + 1) % 4];
          s += S(waveLine(a[0], a[1], b[0], b[1], seed + i * 7, 2.6, 26, i), 1.1, .9);
          s += S(waveLine(a[0], a[1], b[0], b[1], seed + i * 7 + 3, 2.2, 19, i + 1.3), .55, .38);
          s += S(waveLine(a[0], a[1], b[0], b[1], seed + i * 7 + 5, 1.2, 33, i + 2.4), .45, .2);
        }
        break;
      }
      case 'aiguille': {
        const r = rng(seed + 5);
        handRect(w, h, seed, { amp: o.amp * .35, bow: o.bow * .3, over: 16 + o.over }).forEach(d => { s += S(d, .7, .9); });
        const corner = Math.floor(r() * 4), cx = corner % 3 ? w : 0, cy = corner < 2 ? 0 : h;
        s += DOT(cx, cy, 2.2);
        break;
      }
      default: R(seed, 1.35, .92); R(seed + 7, .6, .3);
    }
    return s;
  }
  function fondSVG(kind, w, h, seed, o) {
    const r = rng(seed + 200);
    switch (kind) {
      case 'plein': return FILL(handBlob(w, h, seed, o.amp * 1.2));
      case 'lavis': {
        let s = '';
        for (let i = 0; i < 3; i++) {
          const bw = w * (.45 + r() * .45), bh = h * (.4 + r() * .45), bx = r() * (w - bw), by = r() * (h - bh);
          const d = handBlob(bw, bh, seed + 300 + i, 6 + r() * 6, bx, by);
          s += `<path d="${d}" fill="currentColor" opacity="${i === 2 ? .07 : .045}" stroke="currentColor" stroke-width=".5" stroke-opacity="${i === 2 ? .16 : .07}"/>`;
        }
        return s;
      }
      case 'trame': {
        const n = noise1(seed + 400); let s = '';
        for (let x = 5, k = 0; x < w - 4; x += 4.2, k++) {
          const half = (h / 2 - 8) * (0.35 + 0.65 * Math.abs(n(k * 0.09))), y0 = h / 2 - half, y1 = h / 2 + half;
          s += `<path d="M${f1(x + (r() - .5))} ${f1(y0)} L${f1(x + (r() - .5))} ${f1(y1)}" stroke="currentColor" stroke-width=".7" opacity=".09"/>`;
        }
        return s;
      }
      default: return ''; /* « grain » est une texture CSS (masque), voir GRAIN_MASK. */
    }
  }
  function detailSVG(kind, w, h, seed, onInk) {
    const r = rng(seed + 500 + kind.length * 13);
    const inside = onInk ? g2 => `<g style="color:var(--paper)">${g2}</g>` : g2 => g2;
    switch (kind) {
      case 'cafe': {
        const corner = Math.floor(r() * 4), rad = 26 + r() * 16;
        const cx = (corner % 2 ? w - rad * .6 : rad * .6) + (r() - .5) * 20, cy = (corner < 2 ? rad * .5 : h - rad * .5) + (r() - .5) * 16;
        let s = S(handCircle(cx, cy, rad, seed + 100, 2.2, 1), 6, .06) + S(handCircle(cx, cy, rad - 2, seed + 101, 1.6, .82), 1, .18) + S(handCircle(cx + 2, cy + 1, rad * .7, seed + 102, 2.6, .5), .6, .1);
        for (let i = 0; i < 4; i++) { const a = r() * 6.28, d = rad + 6 + r() * 14; s += DOT(cx + Math.cos(a) * d, cy + Math.sin(a) * d, .6 + r() * 1.8, .16); }
        return inside(s);
      }
      case 'hachures': {
        const Lg = Math.min(58, w * .3, h * .5), d = 6.5, k0 = Math.floor(Lg / d); let s = '';
        for (let i = 0; i < k0; i++) s += S(handLine(w - Lg + i * d, 5, w - 5, Lg - i * d + 5, seed + 60 + i, { amp: .35, bow: .5, over: 1 }), .8, .5);
        return inside(s);
      }
      case 'gouttes': {
        let s = ''; const n = 1 + Math.floor(r() * 2.6);
        for (let i = 0; i < n; i++) s += drip(w * (.12 + r() * .76), h - .5, 10 + r() * 20, 1.4 + r() * 1.5);
        return s;
      }
      case 'points': {
        let s = '', y = 12;
        for (let i = 0; i < 7; i++) { const rad = .7 + i * .34; s += DOT(-10, y, rad); y += 5 + i * 1.7 + rad; }
        return s;
      }
      case 'constellation': {
        const pts = [], ox = w - 6, oy = 4;
        for (let i = 0; i < 6; i++) pts.push([ox - 4 - r() * 44 + (i > 3 ? 22 : 0), oy - 16 + r() * 34]);
        let s = '';
        for (let i = 0; i < pts.length - 1; i++) s += S(`M${f1(pts[i][0])} ${f1(pts[i][1])} L${f1(pts[i + 1][0])} ${f1(pts[i + 1][1])}`, .6, .55);
        pts.forEach((p, i) => { s += i % 2 ? DOT(p[0], p[1], 1.8 + r() * 1.6) : `<circle cx="${f1(p[0])}" cy="${f1(p[1])}" r="${f1(2.2 + r() * 2.2)}" fill="var(--paper)" stroke="currentColor" stroke-width=".8"/>`; });
        s += `<text x="${f1(pts[2][0] + 6)}" y="${f1(pts[2][1] - 4)}" font-family="IBM Plex Mono, monospace" font-size="6.5" fill="currentColor" opacity=".7">n°${1 + Math.floor(r() * 40)}</text>`;
        return `<g style="color:var(--ink)">${s}</g>`;
      }
      case 'caviardage': {
        let s = '';
        for (let i = 0; i < 3; i++) { const len = 16 + r() * 34; s += FILL(handBlob(len, 4.2, seed + 700 + i, .5, w - 8 - len - r() * 14, h + 4 + i * 6.5)); }
        return `<g style="color:var(--ink)">${s}</g>`;
      }
    }
    return '';
  }
  /* Ancien style unique (maquette 1) → contour + fond + détails. */
  const LEGACY = {
    trait: { contour: 'trait', fond: 'aucun', details: [] },
    encre: { contour: 'encre', fond: 'aucun', details: [] },
    pointille: { contour: 'pointille', fond: 'aucun', details: [] },
    hachures: { contour: 'trait', fond: 'aucun', details: ['hachures'] },
    plein: { contour: 'trait', fond: 'plein', details: [] },
    grain: { contour: 'trait', fond: 'grain', details: [] },
    cafe: { contour: 'trait', fond: 'grain', details: ['cafe'] },
  };
  function lookOf(note) { return note.look || LEGACY[note.style] || LEGACY.trait; }
  function noteSVG(look, w, h, seed, o = STROKE) {
    const onInk = look.fond === 'plein', d = look.details || [];
    return fondSVG(look.fond, w, h, seed, o) + (d.includes('cafe') ? detailSVG('cafe', w, h, seed, onInk) : '') +
      contourSVG(look.contour, w, h, seed, o) + d.filter(k => k !== 'cafe').map(k => detailSVG(k, w, h, seed, onInk)).join('');
  }
  const extraBelow = look => Math.max(0, ...(look.details || []).map(k => DETAIL_BELOW[k] || 0));

  /* =======================================================================
     Sceau d'un livre (bibliothèque).
     ======================================================================= */
  const SIGIL_DEFAULT = { density: 1, inner: .42, amp: 1, grow: 1, strokes: 2, weight: 1, echo: 1, breaks: 0, dots: 0, needles: 0, drips: 0 };
  const SIGIL_PRESETS = {
    sceau: { name: 'Sceau · maquette 1', p: { ...SIGIL_DEFAULT } },
    tatouage: { name: 'Tatouage', p: { ...SIGIL_DEFAULT, inner: .3, amp: .8, grow: .5, strokes: 3, weight: 1.3, echo: 0, breaks: .55, dots: 7, needles: 2, drips: 2 } },
    onde: { name: 'Onde dense', p: { ...SIGIL_DEFAULT, density: 3.5, inner: .5, amp: 1.5, grow: 2.2, strokes: 1, weight: .6, echo: 0 } },
    cellule: { name: 'Cellule', p: { ...SIGIL_DEFAULT, inner: .7, amp: 2.4, grow: .3, strokes: 2, weight: 1.1, echo: 1, breaks: .2, dots: 3 } },
  };
  function sigilSVG(cx, cy, R, rings, seed, p0) {
    const p = { ...SIGIL_DEFAULT, ...p0 }, r = rng(seed + 77), N = Math.max(1, Math.round(rings * p.density));
    let s = '';
    for (let k = 0; k < N; k++) {
      const t = N === 1 ? 1 : k / (N - 1), rad = R * (p.inner + (1 - p.inner) * t), a = (1 + p.grow * t * 4) * p.amp * 1.4;
      for (let st = 0; st < p.strokes; st++) {
        const sd = seed + k * 13 + st * 5, rr = rad + st * 2.3, aa = a * (1 + st * .35);
        const wd = p.weight * (st ? .5 : 1.3 - .5 * t), op = st ? .26 : .95 - .35 * t;
        if (p.breaks > 0) {
          const segs = 1 + Math.floor(r() * 3), gap = p.breaks * .5 * Math.PI * 2 / segs, len = (Math.PI * 2 - gap * segs) / segs;
          let a0 = r() * Math.PI * 2;
          for (let q = 0; q < segs; q++) { s += S(handArc(cx, cy, rr, sd + q, aa, a0, a0 + len * (.7 + r() * .3)), wd, op); a0 += len + gap; }
        } else s += S(handCircle(cx, cy, rr, sd, aa, 1.03), wd, op);
      }
    }
    if (p.echo) s += `<g transform="translate(5 6)">${S(handCircle(cx, cy, R, seed + 400, 6 * p.amp, 1.02), .7, .1)}</g>`;
    if (p.dots) { const ang = r() * Math.PI * 2; let d = R + 9; for (let i = 0; i < p.dots; i++) { const rad = .8 + i * .36; s += DOT(cx + Math.cos(ang) * d, cy + Math.sin(ang) * d, rad); d += 5 + i * 1.4 + rad; } }
    for (let i = 0; i < p.needles; i++) { const ang = r() * Math.PI * 2, a0 = R * .5, a1 = R * (1.5 + r() * .8); s += needle(cx + Math.cos(ang) * a0, cy + Math.sin(ang) * a0, cx + Math.cos(ang) * a1, cy + Math.sin(ang) * a1, 1.1); }
    for (let i = 0; i < p.drips; i++) { const ang = Math.PI / 2 + (r() - .5) * 1.2, x = cx + Math.cos(ang) * R * .97, y = cy + Math.sin(ang) * R * .97; s += drip(x, y, R * (.35 + r() * .9), 1.6 + r() * 1.2); }
    return s;
  }

  /* ——— Petites icônes d'interface (provisoires, en attendant les icônes dessinées) ——— */
  const ICON = {
    menu: s => `<svg viewBox="0 0 26 26">${[7, 13, 19].map((y, i) => S(handLine(4, y, i === 1 ? 18 : 22, y, s + i, { amp: .5, bow: .7, over: 1 }), 1.5, .95)).join('')}</svg>`,
    search: s => `<svg viewBox="0 0 26 26">${S(handCircle(11, 11, 7, s, .6, 1.08), 1.5, .95)}${S(handLine(16, 16, 22.5, 22.5, s + 5, { amp: .4, bow: .4, over: .5 }), 1.6, .95)}</svg>`,
    close: s => `<svg viewBox="0 0 18 18">${S(handLine(3, 3, 15, 15, s, { amp: .4, bow: .6, over: 1 }), 1.5, 1)}${S(handLine(15, 3, 3, 15, s + 2, { amp: .4, bow: .6, over: 1 }), 1.5, 1)}</svg>`,
    chev: s => `<svg viewBox="0 0 14 14">${S(jitterLine([[5, 3], [10, 7], [5, 11]], s, .3, false), 1.4, 1)}</svg>`,
    page: s => `<svg viewBox="0 0 14 14">${S(handLine(3, 7, 11, 7, s, { amp: .3, bow: .4, over: .5 }), 1.2, .9)}</svg>`,
    blot: s => {
      const r = rng(s); let dots = '';
      for (let i = 0; i < 5; i++) { const a = r() * 6.28, d = 30 + r() * 9; dots += DOT(32 + Math.cos(a) * d, 32 + Math.sin(a) * d, .8 + r() * 1.8); }
      const n = noise1(s), pts = [];
      for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283, rad = 23 + 3.2 * n(i * 0.8); pts.push([32 + Math.cos(a) * rad, 32 + Math.sin(a) * rad]); }
      return `<svg viewBox="0 0 64 64">${FILL(curve(pts, true))}${dots}<g style="color:var(--paper)">${S(handLine(32, 23, 32.5, 41, s + 7, { amp: .5, bow: .8, over: .5 }), 2.2, 1)}${S(handLine(23, 32.5, 41, 32, s + 9, { amp: .5, bow: .8, over: .5 }), 2.2, 1)}</g></svg>`;
    },
    ring: s => `<svg viewBox="0 0 120 120">${[0, 1, 2].map(i => S(handCircle(60, 60, 26 + i * 12, s + i * 7, 1.5 + i * 1.3, 1.02), .9 - i * .2, .7 - i * .22)).join('')}</svg>`,
  };

  /* ——— Autocollants (provisoires) ——— */
  const STICKERS = {
    etoile: { name: 'Étoile', draw: () => { const p = []; for (let i = 0; i <= 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rad = i % 2 ? 5.5 : 12.5; p.push([20 + Math.cos(a) * rad, 20 + Math.sin(a) * rad]); } return [[p, false]]; } },
    oeil: { name: 'Œil', draw: () => [[[[6, 20], [13, 13.5], [20, 12], [27, 13.5], [34, 20]], true], [[[6, 20], [13, 26.5], [20, 28], [27, 26.5], [34, 20]], true]], dot: [20, 20, 3.6] },
    lune: { name: 'Lune', draw: () => { const o = [], i = []; for (let k = 0; k <= 12; k++) { const a = -Math.PI * .62 + k / 12 * Math.PI * 1.24 + Math.PI; o.push([22 + Math.cos(a) * 12, 20 + Math.sin(a) * 12]); } for (let k = 0; k <= 12; k++) { const a = Math.PI * .58 - k / 12 * Math.PI * 1.16 + Math.PI; i.push([27 + Math.cos(a) * 9.5, 20 + Math.sin(a) * 9.5]); } return [[o, true], [i, true]]; } },
    spirale: { name: 'Spirale', draw: () => { const p = []; for (let k = 0; k <= 40; k++) { const a = k / 40 * Math.PI * 5.2, rad = 1 + a * 0.75; p.push([20 + Math.cos(a) * rad, 20 + Math.sin(a) * rad]); } return [[p, true]]; } },
    cle: { name: 'Clé', draw: () => { const c = []; for (let k = 0; k <= 14; k++) { const a = k / 14 * Math.PI * 2.1; c.push([12 + Math.cos(a) * 5.5, 20 + Math.sin(a) * 5.5]); } return [[c, true], [[[17.5, 20], [34, 20]], false], [[[29, 20], [29, 25]], false], [[[33, 20], [33, 24]], false]]; } },
    croix: { name: 'Croix', draw: () => [[[[11, 11], [29, 29]], false], [[[29, 11], [11, 29]], false]] },
  };
  function stickerSVG(kind, seed) {
    const st = STICKERS[kind]; if (!st) return '';
    const parts = st.draw(); let gg = '';
    for (let pass = 0; pass < 2; pass++) for (const [pts, smooth] of parts) gg += S(jitterLine(pts, seed + pass * 31 + pts.length, pass ? .7 : .35, smooth), pass ? .8 : 1.7, pass ? .35 : 1);
    if (st.dot) gg += DOT(st.dot[0], st.dot[1], st.dot[2]);
    return `<svg viewBox="0 0 40 40"><path d="${handCircle(20, 20, 18, seed + 5, .8, 1.0)}" fill="var(--paper)" stroke="currentColor" stroke-width=".9" style="color:var(--ink)"/><g style="color:var(--ink)">${gg}</g></svg>`;
  }

  /* ——— Croquis de démonstration ——— */
  function sketchSVG(kind, seed) {
    const o = { amp: .6, bow: 1, over: 1.5 };
    const L = (x0, y0, x1, y1, k, w = 1.3, op = .9) => S(handLine(x0, y0, x1, y1, seed + k, o), w, op);
    const C = (x, y, r, k, w = 1.3, op = .9) => S(handCircle(x, y, r, seed + k, .7), w, op);
    const T = (x, y, t) => `<text x="${x}" y="${y}" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="8" letter-spacing=".6" fill="currentColor" opacity=".65">${t}</text>`;
    if (kind === 'famille') return `<svg viewBox="0 0 240 118">${C(80, 22, 11, 1)}${C(160, 22, 11, 2)}${L(91, 22, 149, 22, 3, 1, .6)}${L(120, 22, 120, 56, 4, 1, .6)}${L(70, 56, 170, 56, 5, 1, .6)}${L(70, 56, 70, 80, 6, 1, .6)}${L(170, 56, 170, 80, 7, 1, .6)}${C(70, 91, 11, 8)}${C(170, 91, 11, 9)}${S(handCircle(170, 91, 15, seed + 10, 1.2), .7, .3, 'stroke-dasharray="1 4"')}${T(80, 7, 'LE PÈRE')}${T(160, 7, '?')}${T(70, 116, 'JEANNE')}${T(170, 116, 'PAUL')}</svg>`;
    if (kind === 'bateau') return `<svg viewBox="0 0 240 110">${S(jitterLine([[4, 78], [40, 75], [80, 80], [120, 76], [160, 80], [200, 75], [236, 79]], seed, 1.2), 1.2, .8)}${S(jitterLine([[20, 92], [70, 89], [120, 93], [170, 89], [220, 92]], seed + 1, 1.2), .8, .4)}${S(jitterLine([[92, 66], [150, 66], [140, 77], [102, 77], [92, 66]], seed + 2, .5, false), 1.4, .95)}${L(121, 66, 121, 18, 3)}${S(jitterLine([[123, 22], [146, 60], [123, 60]], seed + 4, .5, false), 1.1, .8)}${S(jitterLine([[40, 30], [46, 26], [52, 30]], seed + 5, .4), 1, .7)}${S(jitterLine([[58, 22], [63, 19], [68, 22]], seed + 6, .4), 1, .6)}${T(200, 40, 'NORD-OUEST')}</svg>`;
    return `<svg viewBox="0 0 240 110">${L(20, 92, 220, 94, 1, 1.2, .8)}${S(jitterLine([[120, 92], [117, 70], [121, 50], [118, 34]], seed + 2, .6), 1.4, .95)}${S(jitterLine([[119, 52], [100, 40], [92, 44], [104, 54], [119, 54]], seed + 3, .5), 1.1, .85)}${S(jitterLine([[119, 40], [138, 28], [146, 32], [134, 42], [119, 42]], seed + 4, .5), 1.1, .85)}${T(60, 108, 'SEMIS · 12 MARS')}</svg>`;
  }
  function checkSVG(done, seed) {
    const box = handRect(14, 14, seed, { amp: .5, bow: .6, over: 1.4 }).map(d => S(d, 1.1, .85)).join('');
    return `<svg viewBox="0 0 14 14">${box}${done ? S(jitterLine([[2, 8], [6, 12.5], [16, -1]], seed + 3, .4), 1.7, 1) : ''}</svg>`;
  }

  /* Grain : un masque de bruit ; la couleur vient de l'encre du thème. */
  const GRAIN_MASK = `url("data:image/svg+xml;utf8,${encodeURIComponent("<svg xmlns='http://www.w3.org/2000/svg' width='170' height='170'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='2' stitchTiles='stitch' seed='4'/><feColorMatrix values='0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1.6 0 0 0 -.72'/></filter><rect width='100%' height='100%' filter='url(#n)'/></svg>")}")`;

  g.Ink = {
    hash, rng, noise1, f1, curve, handLine, handRect, handBlob, handArc, handCircle, jitterLine, waveLine, S, FILL, DOT, drip, needle,
    STROKE, CONTOURS, FONDS, DETAILS, contourSVG, fondSVG, detailSVG, noteSVG, lookOf, extraBelow, LEGACY,
    SIGIL_DEFAULT, SIGIL_PRESETS, sigilSVG, ICON, STICKERS, stickerSVG, sketchSVG, checkSVG, GRAIN_MASK,
  };
})(window);
