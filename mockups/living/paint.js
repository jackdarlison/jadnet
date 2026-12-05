/* ------------------------------------------------------------------ *
 *  A painting that keeps being painted.
 *
 *  One canvas, never cleared.  Every frame a handful of strokes are
 *  laid over what is already there.  Where each stroke goes, the scene
 *  (scene.js) says what is there and what colour it should be.  The
 *  stroke is kept to that region, with an edge that wanders a little
 *  differently each time, so edges come out soft and uneven, built up
 *  from many strokes the way real paint is.
 *
 *  Changing the light sweeps a fresh coat across the old picture.
 *  Changing the medium first washes the old picture away.
 * ------------------------------------------------------------------ */
(function () {
'use strict';
const { TAU, clamp, smooth, mix, hex, rng, deform, noise1, makeScene } = window.Scene;

const u8 = v => v < 0 ? 0 : v > 255 ? 255 : v | 0;
const css = (c, a = 1) => `rgba(${u8(c[0])},${u8(c[1])},${u8(c[2])},${a})`;
const darken = (c, k) => mix(c, [0, 0, 0], k);
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------------------------------------------------------- brushes */
class Brush {
  constructor(ctx, seed) { this.c = ctx; this.R = rng(seed); this.U = 1; }
  jit(col, a) {
    const R = this.R, d = (R() - .5) * 2 * a;
    return [col[0] + d + (R() - .5) * a, col[1] + d + (R() - .5) * a, col[2] + d + (R() - .5) * a];
  }
  poly(p, fresh = true) {
    const c = this.c;
    if (fresh) c.beginPath();
    c.moveTo(p[0][0], p[0][1]);
    for (let i = 1; i < p.length; i++) c.lineTo(p[i][0], p[i][1]);
    c.closePath();
  }
  // the outline of a stroke: a lozenge with flattish sides
  lozenge(x1, y1, x2, y2, w, n = 10) {
    const cx = (x1 + x2) / 2, cy = (y1 + y2) / 2, dx = x2 - x1, dy = y2 - y1;
    const len = Math.hypot(dx, dy) || 1, ux = dx / len, uy = dy / len, pts = [];
    for (let i = 0; i < n; i++) {
      const t = i / n * TAU, ex = Math.cos(t), ey = Math.sin(t);
      const along = Math.sign(ex) * Math.pow(Math.abs(ex), .55) * len / 2;
      const across = Math.sign(ey) * Math.pow(Math.abs(ey), .75) * w / 2;
      pts.push([cx + ux * along - uy * across, cy + uy * along + ux * across]);
    }
    return pts;
  }

  // watercolour: several see-through copies of a ragged shape, a darker rim where it dried
  wash(x1, y1, x2, y2, w, col, o = {}) {
    const c = this.c, R = this.R, a = o.a ?? .1, layers = o.layers ?? 4, spread = o.spread ?? .3;
    const base = deform(o.pts || this.lozenge(x1, y1, x2, y2, w), 2, spread, R);
    const c0 = this.jit(col, o.jit ?? 5);
    c.fillStyle = css(c0, a / layers * 1.8);
    let p = base;
    for (let k = 0; k < layers; k++) { p = deform(base, 1, spread * .5, R); this.poly(p); c.fill(); }
    if (R() < (o.edge ?? .2)) {
      c.strokeStyle = css(darken(c0, .18), Math.min(.4, a * .9));
      c.lineWidth = (.5 + R() * .9) * this.U;
      this.poly(p); c.stroke();
    }
  }

  // gouache: a bundle of bristle marks, opaque, with dry gaps
  bristle(x1, y1, x2, y2, w, col, o = {}) {
    const c = this.c, R = this.R, U = this.U, a = o.a ?? .8, dry = o.dry ?? .2;
    const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len;
    const gap = 1.7 * U, n = Math.max(1, Math.round(w / gap)), bow = (R() - .5) * len * .1;
    const c0 = this.jit(col, o.jit ?? 7);
    c.lineCap = 'round';
    for (let i = 0; i < n; i++) {
      if (n > 3 && R() < dry) continue;
      const e = n > 1 ? i / (n - 1) - .5 : 0, off = e * w + (R() - .5) * gap;
      const trim = e * e * .6;                                // a rounded end, like a real brush
      const s0 = trim + R() * .15, s1 = 1 - trim - R() * .15;
      const ax = x1 + dx * s0 + nx * off, ay = y1 + dy * s0 + ny * off;
      const bx = x1 + dx * s1 + nx * off, by = y1 + dy * s1 + ny * off;
      const k = (R() - .5) * 14;
      c.strokeStyle = css([c0[0] + k, c0[1] + k, c0[2] + k], a * (.55 + R() * .45));
      c.lineWidth = gap * (.9 + R() * .9);
      c.beginPath(); c.moveTo(ax, ay);
      c.quadraticCurveTo((ax + bx) / 2 + nx * bow, (ay + by) / 2 + ny * bow, bx, by);
      c.stroke();
    }
  }

  // pencil: a few roughly parallel diagonal lines
  hatch(cx, cy, len, w, col, o = {}) {
    const c = this.c, R = this.R, U = this.U, a = o.a ?? .45;
    const ang = (o.ang ?? -.95) + (R() - .5) * .14, ux = Math.cos(ang), uy = Math.sin(ang);
    const n = Math.max(2, Math.round(w / (3 * U))), c0 = darken(this.jit(col, 8), o.dark ?? .18);
    c.lineCap = 'round';
    for (let i = 0; i < n; i++) {
      const off = (i / (n - 1) - .5) * w + (R() - .5) * 1.4 * U;
      const l = len * (.55 + R() * .45) / 2, sx = cx - uy * off + (R() - .5) * 4 * U, sy = cy + ux * off;
      const bow = (R() - .5) * 2.5 * U;
      c.strokeStyle = css(c0, a * (.5 + R() * .5));
      c.lineWidth = (.45 + R() * .5) * U;
      c.beginPath(); c.moveTo(sx - ux * l, sy - uy * l);
      c.quadraticCurveTo(sx - uy * bow, sy + ux * bow, sx + ux * l, sy + uy * l);
      c.stroke();
    }
  }

  // a wobbly line, gone over more than once
  line(pts, col, width, o = {}) {
    const c = this.c, R = this.R, U = this.U, wob = (o.wob ?? .7) * U, passes = o.passes ?? 2;
    c.lineCap = 'round'; c.lineJoin = 'round';
    for (let p = 0; p < passes; p++) {
      c.strokeStyle = css(this.jit(col, 6), (o.a ?? .6) * (.6 + R() * .4));
      c.lineWidth = width * (.7 + R() * .6);
      c.beginPath();
      for (let i = 0; i < pts.length; i++) {
        const x = pts[i][0] + (R() - .5) * 2 * wob, y = pts[i][1] + (R() - .5) * 2 * wob;
        i ? c.lineTo(x, y) : c.moveTo(x, y);
      }
      c.stroke();
    }
  }

  // a round wash: the sun, a puff of cloud, a bloom
  stain(x, y, r, col, o = {}) {
    const pts = [];
    for (let i = 0; i < 14; i++) { const t = i / 14 * TAU; pts.push([x + Math.cos(t) * r * (o.sx ?? 1), y + Math.sin(t) * r]); }
    this.wash(0, 0, 0, 0, 0, col, { ...o, pts, spread: o.spread ?? .18 });
  }

  // fill a given outline in the current medium (used for the small pictures)
  fill(pts, col, medium, o = {}) {
    const c = this.c, R = this.R, U = this.U;
    if (medium === 'watercolour') {
      for (let i = 0; i < (o.coats ?? 3); i++) this.wash(0, 0, 0, 0, 0, col, { pts, a: o.a ?? .32, spread: .06, edge: .6 });
      return;
    }
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const p of pts) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
    c.save(); this.poly(pts); c.clip();
    const area = (x1 - x0) * (y1 - y0);
    if (medium === 'gouache') {
      c.fillStyle = css(col, .92); c.fill();                  // a solid coat first
      for (let i = 0; i < Math.max(2, area / (260 * U * U)); i++) {   // then a few gentle marks
        const x = x0 + R() * (x1 - x0), y = y0 + R() * (y1 - y0), l = 10 * U + R() * 12 * U;
        this.bristle(x - l, y - l * .08, x + l, y + l * .08, 6 * U, col, { a: .3, dry: .05, jit: 3 });
      }
    } else {
      c.fillStyle = css(col, .25); c.fill();
      for (let i = 0; i < Math.max(3, area / (60 * U * U)); i++)
        this.hatch(x0 + R() * (x1 - x0), y0 + R() * (y1 - y0), 14 * U, 8 * U, col, { a: .6 });
    }
    c.restore();
    if (medium === 'pencil') this.line([...pts, pts[0]], darken(col, .45), .9 * U, { a: .7, passes: 1, wob: .3 });
  }
}

/* --------------------------------------------------------- the painting */
const MIST = { watercolour: .55, gouache: .25, pencil: .35 };
const PAPER = [244, 237, 222];
const pick = (r, R) => r[0] + (r[1] - r[0]) * R();

function readPalette(el, medium) {
  const s = getComputedStyle(el), v = n => hex(s.getPropertyValue(n));
  const sky = v('--sky-bot');
  return {
    time: el.dataset.time || 'day',
    skyTop: v('--sky-top'), skyBot: sky, sun: v('--sun'), mist: sky, warm: v('--warm'),
    hills: ['--h1', '--h2', '--h3', '--h4', '--h5'].map(v), mistAmount: MIST[medium] ?? .4,
    cloud: mix(mix(sky, [255, 255, 255], .45), v('--sun'), .2),
    night: el.dataset.time === 'night',
  };
}

class Painting {
  constructor(canvas, seed = 3) {
    this.cv = canvas;
    this.c = canvas.getContext('2d');
    this.B = new Brush(this.c, seed); this.seed = seed;
    this.repairs = new Map();                                 // spots a moving thing has just left, to paint back in
    this.medium = 'watercolour'; this.place = null; this.pal = null; this.P = null;
    this.coat = null; this.budget = 0; this.time = 0;
    this.wob = noise1(91);
    this.clouds = []; this.stars = []; this.birds = [];
  }

  resize(force) {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = innerWidth, H = innerHeight;
    if (!force && W === this.W && H === this.H && dpr === this.dpr) return;
    this.W = W; this.H = H; this.dpr = dpr;
    this.cv.width = Math.round(W * dpr); this.cv.height = Math.round(H * dpr);
    this.c.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.build();
    this.c.fillStyle = css(this.paper()); this.c.fillRect(0, 0, W, H);
    this.startCoat(REDUCED ? 0 : 2.4, false);
  }

  build() {
    this.sc = makeScene({ W: this.W, H: this.H, seed: this.seed, place: this.place });
    this.B.U = this.sc.U;
    this.repairs = new Map();
    this.sky = this.sc.parts[0];
    this.feeders = this.sc.parts.filter(p => p.feed);
    this.detailers = this.sc.parts.filter(p => p.detail);
    if (this.pal) this.P = this.sc.resolve(this.pal);
    if (this.P) this.sc.night = this.P.night;
    this.sc.updateMovers(0);
    this.layout();
  }

  layout() {
    const { W, H, U } = this.sc, R = rng(this.seed + 7);
    this.clouds = (this.sc.clouds || [[.15, .1, 300, 46], [.48, .07, 380, 40], [.7, .17, 240, 34], [.95, .12, 320, 42]])
      .map(([x, y, w, h]) => ({ x: x * W, y: y * H + 20 * U, w: w * U, h: h * U, sp: (3 + R() * 3) * U, seed: R() * 100 }));
    this.stars = Array.from({ length: 70 }, () => ({ x: R() * W, y: R() * H * .5, r: (.6 + R() * R() * 1.4) * U }))
      .filter(s => this.sc.regionAt(s.x, s.y).kind === 'sky');
  }

  paper() { return this.medium === 'gouache' && this.pal ? this.pal.skyBot : PAPER; }

  setPalette(pal, sweep = true) {
    const first = !this.pal;
    this.pal = pal;
    if (this.sc) { this.P = this.sc.resolve(pal); this.sc.night = this.P.night; }
    if (!first && sweep) this.startCoat(REDUCED ? 0 : 3, false);
  }
  setMedium(m) {
    if (m === this.medium) return;
    this.medium = m;
    this.startCoat(REDUCED ? 0 : 3.2, true);
  }
  setPlace(id) {
    if (id === this.place) return;
    this.place = id;
    if (!this.W) return;
    this.build();
    this.startCoat(REDUCED ? 0 : 3.2, true);
  }

  // a coat sweeps left to right; `clean` washes the old picture away just ahead of it
  startCoat(dur, clean) {
    this.coat = { t0: this.time, dur, clean };
    if (dur === 0 && this.sc) {                               // reduced motion: paint it all at once
      if (clean) { this.c.fillStyle = css(this.paper()); this.c.fillRect(0, 0, this.W, this.H); }
      for (let i = 0; i < 6000; i++) this.stroke(this.B.R() * this.W, this.B.R() * this.H, 1);
      this.feed(400); this.details(1);
      this.coat = null;
    }
  }

  /* ---- keep each stroke to its part, with edges that wander ---- */
  clipTo(part, xa, xb, ya, yb) {
    const c = this.c, sc = this.sc, U = sc.U, R = this.B.R, H = this.H, step = 5;
    const ph = R() * 500, amp = (1.5 + R() * 3) * U;
    const wob = x => (this.wob(x * .05 / U + ph) - .5) * 2 * amp;
    xa = Math.floor(xa - 4 * U); xb = Math.ceil(xb + 4 * U);
    c.save();
    // its own area
    if (part.mover) {
      this.B.poly(part.pts); c.clip();
    } else if (part.kind === 'band') {
      c.beginPath(); c.moveTo(xa, Math.min(H + 20, part.topAt(xa) + wob(xa)));
      for (let x = xa + step; x <= xb; x += step) c.lineTo(x, Math.min(H + 20, part.topAt(x) + wob(x)));
      c.lineTo(xb, H + 20); c.lineTo(xa, H + 20); c.closePath(); c.clip();
    } else if (part.kind === 'shape') {
      const j = .6 * U;
      this.B.poly(part.pts.map(p => [p[0] + (R() - .5) * j, p[1] + (R() - .5) * j])); c.clip();
    }
    // a piece of a moving thing: minus its own pieces in front of it, and that is all
    if (part.mover) {
      for (const q of part.mover.pieces) {
        if (q.order <= part.order || q.x1 < xa || q.x0 > xb || q.y1 < ya || q.y0 > yb) continue;
        c.beginPath(); c.rect(xa - 10, -50, xb - xa + 20, H + 100); this.B.poly(q.pts, false); c.clip('evenodd');
      }
      return;
    }
    // anything else keeps off the animals standing here...
    for (const q of sc.live()) {
      if (q.x1 < xa || q.x0 > xb || q.y1 < ya || q.y0 > yb) continue;
      c.beginPath(); c.rect(xa - 10, -50, xb - xa + 20, H + 100); this.B.poly(q.pts, false); c.clip('evenodd');
    }
    // ...and off whatever stands in front of it
    const parts = sc.parts;
    for (let i = part.index + 1; i < parts.length; i++) {
      const q = parts[i];
      if (q.kind === 'band') {
        if (q.topAt(xa) > yb && q.topAt(xb) > yb && q.topAt((xa + xb) / 2) > yb) continue;
        const ph2 = R() * 500, w2 = x => (this.wob(x * .05 / U + ph2) - .5) * 2 * amp;
        c.beginPath(); c.moveTo(xa, -50); c.lineTo(xb, -50);
        for (let x = xb; x >= xa; x -= step) c.lineTo(x, Math.min(H + 60, q.topAt(x) + w2(x)));
        c.closePath(); c.clip();
      } else if (q.kind === 'shape') {
        if (q.x1 < xa || q.x0 > xb || q.y1 < ya || q.y0 > yb) continue;
        if (this.coat && q.under) continue;                   // during a coat the ground is painted under trees too
        c.beginPath(); c.rect(xa - 10, -50, xb - xa + 20, H + 100);
        // the foot of a tree is left open, so the ground's own strokes can run over it
        const cut = q.foot ? q.y0 + (q.y1 - q.y0) * q.foot : Infinity;
        this.B.poly(q.pts.map(p => [p[0], Math.min(p[1], cut)]), false);
        c.clip('evenodd');
      }
    }
  }

  cloudAt(x, y) {
    let best = 0;
    for (const cl of this.clouds) {
      const dx = (x - cl.x) / (cl.w / 2), dy = (y - cl.y) / (cl.h / 2);
      const wav = this.wob(x * .02 / this.sc.U + cl.seed) * .5;
      best = Math.max(best, 1 - Math.hypot(dx, dy * (dy < 0 ? 1 : 1.8)) + wav * .5);
    }
    return best;
  }

  angleFor(part, x, y) {
    const R = this.B.R, d = part.hint.dir, U = this.sc.U;
    if (d === 'level') return (R() - .5) * .1;
    if (d === 'up') return Math.PI / 2 + (R() - .5) * .2;
    if (d === 'slope') {
      const s = part.slope ? part.slope(x) : part.topAt ? (part.topAt(x + 8 * U) - part.topAt(x - 8 * U)) / (16 * U) : 0;
      return Math.atan(s) * .8 + (R() - .5) * .25;
    }
    if (d === 'branch') return x > part.cx ? .55 + (R() - .5) * .4 : Math.PI - .55 + (R() - .5) * .4;
    if (d === 'radial') return Math.atan2(y - part.cy, x - part.cx) + (R() - .5) * .3;
    return (typeof d === 'function' ? d(x, y) : d) + (R() - .5) * .2;
  }

  /* ---- one stroke wherever (x, y) falls; returns roughly the area it covered ---- */
  stroke(x, y, scale = 1, strength = 1, only = null) {
    const sc = this.sc, U = sc.U, R = this.B.R, P = this.P, B = this.B, m = this.medium;
    const part = only || sc.regionAt(x, y), h = part.hint;
    let col = sc.colourAt(part, x, y, P);
    let len = pick(h.len, R) * U, w = pick(h.w, R) * U, a = h.a;

    if (part.kind === 'sky') {
      if (Math.hypot(x - sc.sun.x, y - sc.sun.y) < sc.sun.r * 1.3) return this.sunStroke();
      const cl = !P.night || R() < .3 ? this.cloudAt(x, y) : 0;
      if (cl > .15) {
        col = mix(col, P.night ? mix(P.skyTop, P.skyBot, .6) : P.cloud, smooth(.15, .7, cl));
        len = (60 + R() * 90) * U; w = (16 + R() * 22) * U; a = .14;
      }
    } else if (part.kind === 'band' && h.edge && R() < h.edge) return this.edgeStroke(part, x);
    else if (part.kind === 'shape' && m === 'pencil' && !part.soft && R() < .04) return this.outline(part);   // no hard outline round soft things

    const ang = this.angleFor(part, x, y);
    len *= scale; w *= scale;
    const dx = Math.cos(ang) * len / 2, dy = Math.sin(ang) * len / 2, reach = Math.abs(dx) + w, rv = Math.abs(dy) + w;
    this.clipTo(part, x - reach, x + reach, y - rv, y + rv);
    if (m === 'watercolour') {
      B.wash(x - dx, y - dy, x + dx, y + dy, w, col, { a: Math.min(part.mover ? .85 : .4, a * strength) });
      if (part.kind !== 'shape' && R() < .01) B.stain(x, y, (6 + R() * 14) * U, mix(col, PAPER, .25), { a: .06, spread: .4, edge: .7, sx: 1.6 }); // a bloom
    } else if (m === 'gouache') {
      B.bristle(x - dx, y - dy, x + dx, y + dy, w, col, { a: part.kind === 'sky' ? .55 : .75, dry: part.kind === 'sky' ? .2 : .07 });
    } else {
      const sky = part.kind === 'sky';
      if (R() < (sky ? .18 : .3)) B.wash(x - dx, y - dy, x + dx, y + dy, w, col, { a: sky ? .045 : .065, edge: 0 });
      B.hatch(x, y, Math.min(len, 50 * U), Math.min(w, 22 * U), col, { a: sky ? .32 : .52, dark: sky ? .06 : .2 });
    }
    this.c.restore();
    return len * w * (m === 'pencil' ? .5 : 1);
  }

  sunStroke() {
    const sc = this.sc, s = sc.sun, R = this.B.R, U = sc.U;
    this.clipTo(this.sky, s.x - s.r * 2, s.x + s.r * 2, s.y - s.r * 2, s.y + s.r * 2);
    const col = this.P.sun;
    if (this.medium === 'watercolour') this.B.stain(s.x + (R() - .5) * 2 * U, s.y + (R() - .5) * 2 * U, s.r * (.92 + R() * .1), col, { a: .2, edge: .5 });
    else if (this.medium === 'gouache') {
      const an = R() * TAU, r = R() * s.r * .8;
      this.B.bristle(s.x + Math.cos(an) * r - 12 * U, s.y + Math.sin(an) * r, s.x + Math.cos(an) * r + 12 * U, s.y + Math.sin(an) * r, 10 * U, col, { a: .8 });
    } else {
      const pts = [];
      for (let i = 0; i <= 28; i++) { const t = i / 28 * TAU; pts.push([s.x + Math.cos(t) * s.r, s.y + Math.sin(t) * s.r]); }
      this.B.line(pts, darken(col, .45), .9 * U, { a: .5, passes: 1 });
      this.B.hatch(s.x, s.y, s.r * 1.4, s.r * 1.2, col, { a: .3, dark: .1 });
    }
    this.c.restore();
    return s.r * s.r * 2;
  }

  // a line along the top of a band: pooled pigment, or a pencil outline
  edgeStroke(part, x) {
    const sc = this.sc, U = sc.U, R = this.B.R, span = (40 + R() * 110) * U, pts = [];
    for (let px = x - span / 2; px <= x + span / 2; px += 6 * U) {
      const t = part.topAt(px);
      if (t > this.H) { if (pts.length) break; else continue; }
      pts.push([px, t + (R() - .5) * .8 * U + 1.2 * U]);
    }
    if (pts.length < 2) return span * U;
    const col = darken(sc.colourAt(part, x, part.topAt(x) + 2, this.P), this.medium === 'pencil' ? .45 : .25);
    if (this.medium === 'watercolour') this.B.line(pts, col, (.6 + R() * .8) * U, { a: .09, passes: 1, wob: .5 });
    else if (this.medium === 'pencil') this.B.line(pts, col, .9 * U, { a: .55, passes: 1, wob: .5 });
    else this.B.line(pts, col, 2.5 * U, { a: .3, passes: 1, wob: .6 });
    return span * 2 * U;
  }

  outline(part) {
    const col = darken(this.sc.colourAt(part, part.cx, part.cy, this.P), .45);
    this.B.line([...part.pts, part.pts[0]], col, .8 * this.sc.U, { a: .45, passes: 1, wob: .4 });
    return part.area * .05;
  }

  rubOut(x, y) {
    const U = this.sc.U, R = this.B.R, l = (40 + R() * 60) * U, w = (14 + R() * 18) * U, ang = (R() - .5) * .6;
    const dx = Math.cos(ang) * l / 2, dy = Math.sin(ang) * l / 2;
    this.B.wash(x - dx, y - dy, x + dx, y + dy, w, PAPER, { a: .05, edge: 0, jit: 1 });
    return l * w;
  }

  // small shapes are rarely found by random strokes: feed them directly, bigger ones a bit more often
  feed(k) {
    const R = this.B.R, f = this.feeders;
    if (!f.length) return;
    const total = f.reduce((s, p) => s + Math.sqrt(p.area), 0);
    for (let n = 0; n < k; n++) {
      let r = R() * total, p = f[0];
      for (const q of f) { r -= Math.sqrt(q.area); if (r <= 0) { p = q; break; } }
      for (let tries = 0; tries < 8; tries++) {
        const x = p.x0 + R() * (p.x1 - p.x0), y = p.y0 + R() * (p.y1 - p.y0);
        if (this.sc.regionAt(x, y) === p) { this.stroke(x, y, 1); break; }
      }
    }
  }

  // fine details (windows, oars, reeds...), drawn over the paint now and then
  details(chance) {
    const B = this.B, U = this.sc.U, m = this.medium, P = this.P;
    const D = {
      U, R: B.R, P, medium: m, night: P.night, time: this.time, sun: this.sc.sun,
      line: (pts, col, w, a = .6) => {
        if (m === 'pencil') B.line(pts, darken(col, .2), Math.max(.7 * U, w * .6), { a: Math.min(1, a * 1.1), passes: 1, wob: .35 });
        else if (m === 'gouache') B.line(pts, col, w * 1.15, { a: Math.min(1, a * 1.1), passes: 1, wob: .3 });
        else B.line(pts, col, w, { a: a * .75, passes: 1, wob: .3 });
      },
      dab: (x, y, r, col, a = .7) => {
        if (m === 'watercolour') B.stain(x, y, r, col, { a: a * .5, edge: .5 });
        else { this.c.fillStyle = css(col, a); this.c.beginPath(); this.c.arc(x, y, r, 0, TAU); this.c.fill(); }
      },
      light: (x, y, r, col = [255, 214, 140]) => {             // a lit window (or a beacon) at night
        const g = this.c.createRadialGradient(x, y, 0, x, y, r * 2.2);
        g.addColorStop(0, css(col, .55)); g.addColorStop(1, css(col, 0));
        this.c.fillStyle = g; this.c.beginPath(); this.c.arc(x, y, r * 2.2, 0, TAU); this.c.fill();
        this.c.fillStyle = css(mix(col, [255, 255, 255], .3), .8); this.c.fillRect(x - r * .45, y - r * .35, r * .9, r * .7);
      },
      // a low rounded clump: a bush, a rock, a patch of snow
      clump: (x, y, w, h, col, a = .7) => {
        const R = B.R;
        if (m === 'watercolour') {
          const n = 2 + ((w / h) | 0);
          for (let i = 0; i < n; i++) {
            const px = x + (i / Math.max(1, n - 1) - .5) * w * .6 + (R() - .5) * h, r = h * (.35 + R() * .3);
            B.stain(px, y + (R() - .5) * h * .3, r, i % 2 ? darken(col, .1) : col, { a: a * .45, sx: 1.2 + R() * .8, spread: .4, edge: .5 });
          }
          B.stain(x + (R() - .5) * w * .2, y + h * .25, h * .3, darken(col, .2), { a: a * .3, sx: w / h * .6, spread: .4, edge: .2 });
        } else if (m === 'gouache') {
          for (let i = 0; i < Math.max(2, w / (6 * U)); i++) {
            const px = x + (R() - .5) * w * .8, py = y + (R() - .5) * h * .6, l = (4 + R() * 6) * U;
            B.bristle(px - l, py, px + l, py + (R() - .5) * 2 * U, Math.min(h, 7 * U), i % 3 ? col : darken(col, .15), { a, dry: .1, jit: 5 });
          }
        } else {                                               // pencil: a little cluster of shading, no outline
          for (let i = 0; i < 1 + ((w / h) | 0); i++)
            B.hatch(x + (R() - .5) * w * .6, y + (R() - .5) * h * .3, Math.max(h * 1.4, 6 * U), Math.max(h * .9, 4 * U), col, { a: a * .85, dark: .2 });
        }
      },
    };
    for (const p of this.detailers) if (B.R() < chance) p.detail(D, P);
  }

  starStroke() {
    const s = this.stars[(this.B.R() * this.stars.length) | 0];
    if (!s) return;
    this.c.fillStyle = css([250, 248, 235], .5 + this.B.R() * .4);
    this.c.beginPath(); this.c.arc(s.x, s.y, s.r, 0, TAU); this.c.fill();
  }

  /* ---- a frame's worth ---- */
  frame(dt) {
    if (!this.pal || !this.sc) return;
    if (!this.P) this.P = this.sc.resolve(this.pal);
    this.time += dt;
    const { W, H } = this, area = W * H, R = this.B.R;
    let spent = 0, n = 0;
    const MAX = 600;

    for (const cl of this.clouds) { cl.x -= cl.sp * dt; if (cl.x < -cl.w) cl.x = W + cl.w; }
    this.moveThings(dt);

    if (this.coat) {
      const cz = this.coat, p = clamp((this.time - cz.t0) / cz.dur), band = W * .35;
      const front = -band + (W + band * 1.6) * p;
      if (cz.clean) {
        // broad strokes of clean paper just ahead of the new coat, overlapping so nothing old shows through
        const U = this.sc.U, step = 40 * U;
        for (let y = -step; y < H + step; y += step * .7) {
          const x = front + band * .05 + R() * band * .3;
          this.B.wash(x - 90 * U, y, x + 90 * U, y + (R() - .5) * 20 * U, 90 * U, this.paper(), { a: .9, layers: 2, spread: .15, edge: 0, jit: 2 });
        }
      }
      // how thickly the coat goes on: washes need many layers, pencil only a few passes
      const thick = { watercolour: 14, gouache: 7, pencil: 4 }[this.medium] ?? 8;
      const want = area * thick * dt / (band / W);
      for (spent = 0; spent < want && n < MAX; n++) {
        const x = front - R() * band, y = R() * H;
        if (x < -40 || x > W + 40) { spent += 2000; continue; }
        spent += this.stroke(x, y, 1, 1.7) || 0;
      }
      this.feed(this.medium === 'pencil' ? 6 : 14);
      this.details(.25);
      if (p >= 1) this.coat = null;
    }

    if (!REDUCED || this.coat) {
      // pencil is not topped up much: it would fill in solid over time
      this.budget += area * (this.medium === 'pencil' ? .14 : .35) * dt;
      while (this.budget > 0 && n < MAX) {
        // pencil: now and then rub a little back out, so it settles instead of filling in solid
        if (this.medium === 'pencil' && R() < .25) { this.budget -= this.rubOut(R() * W, R() * H); n++; continue; }
        this.budget -= this.stroke(R() * W, R() * H, 1) || 1000; n++;
      }
      if (R() < .6) this.feed(1);
      this.details(.04);
      if (this.P.night) for (let k = 0; k < 3; k++) this.starStroke();
    }
  }

  /* ---- things that move are painted where they are, and the spot they left is painted back in ---- */
  moveThings(dt) {
    const sc = this.sc, U = sc.U, R = this.B.R, pad = 3 * U;
    for (const { mover, old } of sc.updateMovers(dt)) {
      if (old) {                                                 // grow this mover's repair box to cover where it was
        const r = this.repairs.get(mover);
        const box = { x0: old.x0 - pad, y0: old.y0 - pad, x1: old.x1 + pad, y1: old.y1 + pad };
        if (r) { r.x0 = Math.min(r.x0, box.x0); r.y0 = Math.min(r.y0, box.y0); r.x1 = Math.max(r.x1, box.x1); r.y1 = Math.max(r.y1, box.y1); r.until = this.time + .6; }
        else this.repairs.set(mover, { ...box, until: this.time + .6 });
      }
      this.paintMover(mover, mover.kind === 'bird' ? 4 : 30);   // its new pose
    }
    for (const [m, r] of this.repairs) {                         // paint the ground (or sky) back over the spot it left
      const area = (r.x1 - r.x0) * (r.y1 - r.y0), n = Math.min(10, 2 + Math.ceil(area / (500 * U * U)));
      for (let i = 0; i < n; i++) this.stroke(r.x0 + R() * (r.x1 - r.x0), r.y0 + R() * (r.y1 - r.y0), .3, 1.6);
      if (this.time > r.until) this.repairs.delete(m);
    }
    // and keep each one fresh
    for (const m of sc.movers) this.paintMover(m, this.coat ? 4 : R() < .5 ? 1 : 0);
  }

  paintMover(m, k) {
    const R = this.B.R, ps = m.pieces;
    if (!ps || !ps.length) return;
    const total = ps.reduce((s, p) => s + Math.sqrt(p.area), 0);
    for (let n = 0; n < k; n++) {
      let r = R() * total, p = ps[0];
      for (const q of ps) { r -= Math.sqrt(q.area); if (r <= 0) { p = q; break; } }
      for (let tries = 0; tries < 6; tries++) {
        const x = p.x0 + R() * (p.x1 - p.x0), y = p.y0 + R() * (p.y1 - p.y0);
        if (p.contains(x, y)) { this.stroke(x, y, 1, 1.4, p); break; }
      }
    }
  }

}

/* --------------------------------------------------- the small pictures */
function paintTile(cv, kind, pal, medium) {
  const dpr = Math.min(2, window.devicePixelRatio || 1), r = cv.getBoundingClientRect();
  if (!r.width) return;
  cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr);
  const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0);
  const W = r.width, H = r.height, B = new Brush(c, kind.length * 31 + 7);
  B.U = W / 180;
  const U = B.U, R = B.R;
  // a light wash for the ground
  const bg = mix(pal.hills[0], PAPER, .35);
  const rect = [[4 * U, 4 * U], [W - 4 * U, 4 * U], [W - 4 * U, H - 4 * U], [4 * U, H - 4 * U]];
  if (medium === 'watercolour') for (let i = 0; i < 3; i++) B.wash(0, 0, 0, 0, 0, bg, { pts: rect, a: .25, spread: .03, edge: .5 });
  else B.fill(rect, bg, medium);
  const circle = (x, y, rad) => Array.from({ length: 16 }, (_, i) => [x + Math.cos(i / 16 * TAU) * rad, y + Math.sin(i / 16 * TAU) * rad]);
  const sq = (x, y, s) => [[x, y], [x + s, y], [x + s, y + s], [x, y + s]];
  const dark = pal.hills[3], mid = pal.hills[2];
  if (kind === 'asteroids') {
    B.fill(circle(52 * U, 52 * U, 22 * U), dark, medium);
    B.fill(circle(128 * U, 34 * U, 11 * U), mid, medium);
    B.fill(circle(146 * U, 80 * U, 7 * U), mid, medium);
    B.fill([[92 * U, 86 * U], [103 * U, 64 * U], [114 * U, 86 * U]], pal.warm, medium);
  } else if (kind === 'cells') {
    for (const [x, y] of [[40, 26], [54, 40], [26, 54], [40, 54], [54, 54]]) B.fill(sq(x * U, y * U, 13 * U), dark, medium, { coats: 2 });
    for (const x of [110, 124, 138]) B.fill(sq(x * U, 48 * U, 13 * U), pal.warm, medium, { coats: 2 });
  } else {
    const ring = [];
    for (let i = 0; i <= 40; i++) { const t = i / 40 * TAU; ring.push([90 * U + Math.cos(t) * 32 * U, 55 * U + Math.sin(t) * 32 * U]); }
    for (let i = 0; i < 40; i += 2) B.line(ring.slice(i, i + 2), dark, 2 * U, { a: .8, passes: 1, wob: .3 });
    B.fill(circle(90 * U, 55 * U, 12 * U), pal.warm, medium);
    B.fill(circle(122 * U, 55 * U, 6 * U), dark, medium);
  }
}

window.LivingPaint = { Painting, Brush, readPalette, paintTile };
})();
