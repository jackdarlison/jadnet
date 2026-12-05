/* ------------------------------------------------------------------ *
 *  The scene: what is where, and what colour it should be.
 *
 *  No drawing happens here.  A place (places/*.js) lists its parts,
 *  back to front:
 *    band   - everything below a top edge: hills, a skyline, the sea
 *    shape  - an outline: a tree, a house, a boat
 *    water  - a band that mirrors whatever stands above it
 *  Each part says what colour it is at a point, how strokes should run
 *  across it (its hint), and may draw fine details now and then.
 *
 *  The painter (paint.js) asks regionAt(x, y) - which part is here? -
 *  and colourAt(part, x, y, palette), then lays a stroke there.
 * ------------------------------------------------------------------ */
(function (root) {
'use strict';

const TAU = Math.PI * 2;
const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
const smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const lerp = (r, t) => r[0] + (r[1] - r[0]) * t;

function hex(s) {
  s = s.trim().replace('#', '');
  if (s.length === 3) s = s.split('').map(c => c + c).join('');
  return [parseInt(s.slice(0, 2), 16), parseInt(s.slice(2, 4), 16), parseInt(s.slice(4, 6), 16)];
}

// mulberry32: small, fast, repeatable
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const gauss = R => (R() + R() + R() + R() - 2) / 2;

function noise1(seed) {
  const R = rng(seed), v = new Float32Array(1024);
  for (let i = 0; i < v.length; i++) v[i] = R();
  return x => {
    const i = Math.floor(x), f = x - i, t = f * f * (3 - 2 * f);
    return v[i & 1023] * (1 - t) + v[(i + 1) & 1023] * t;
  };
}
function fbm1(n, x, oct = 4) {
  let s = 0, a = .5, f = 1, norm = 0;
  for (let o = 0; o < oct; o++) { s += n(x * f + o * 17.3) * a; norm += a; a *= .5; f *= 2.07; }
  return s / norm;
}
function noise2(seed) {
  const R = rng(seed), p = new Uint8Array(512), v = new Float32Array(256), q = [...Array(256).keys()];
  for (let i = 255; i > 0; i--) { const j = (R() * (i + 1)) | 0; [q[i], q[j]] = [q[j], q[i]]; }
  for (let i = 0; i < 512; i++) p[i] = q[i & 255];
  for (let i = 0; i < 256; i++) v[i] = R();
  const h = (x, y) => v[p[(p[x & 255] + y) & 255]];
  return (x, y) => {
    const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
    const u = fx * fx * (3 - 2 * fx), w = fy * fy * (3 - 2 * fy);
    const a = h(ix, iy), b = h(ix + 1, iy), c = h(ix, iy + 1), d = h(ix + 1, iy + 1);
    return a + (b - a) * u + (c - a) * w + (a - b - c + d) * u * w;
  };
}

// Push each edge's midpoint out a random amount, `depth` times over: the ragged edge of a wash.
function deform(pts, depth, spread, R) {
  let out = pts;
  for (let d = 0; d < depth; d++) {
    const next = [];
    for (let i = 0; i < out.length; i++) {
      const a = out[i], b = out[(i + 1) % out.length];
      const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy);
      const off = gauss(R) * spread * len;
      next.push(a, [(a[0] + b[0]) / 2 - dy / (len || 1) * off, (a[1] + b[1]) / 2 + dx / (len || 1) * off]);
    }
    out = next;
    spread *= .62;
  }
  return out;
}

function inPoly(pts, x, y) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i], [xj, yj] = pts[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/* ---------------------------------------------------------- shape makers */
// A pine: tiers of drooping branches, wider towards the bottom.
function pine(R, cx, top, h, w) {
  const tiers = 7 + ((R() * 3) | 0), left = [], right = [];
  for (let i = 0; i < tiers; i++) {
    const t = (i + 1) / tiers, y = top + h * t, step = h / tiers;
    const reach = w / 2 * (.12 + .88 * t) * (.85 + R() * .3);
    const notch = reach * (.2 + R() * .15), droop = step * (.3 + R() * .3);
    left.push([cx - notch, y - step * .7], [cx - reach, y + droop]);
    right.push([cx + notch, y - step * .75], [cx + reach * (.9 + R() * .2), y + droop]);
  }
  const base = top + h + h * .08;
  return [[cx, top], ...right, [right[right.length - 1][0], base], [left[left.length - 1][0], base], ...left.reverse()];
}
const circle = (cx, cy, rx, ry = rx, n = 18) => Array.from({ length: n }, (_, i) => [cx + Math.cos(i / n * TAU) * rx, cy + Math.sin(i / n * TAU) * ry]);
const rect = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];

// A ridgeline: a few octaves of noise, optionally jagged, with optional peaks [[fx, height, width], ...]
function ridge({ seed, base, amp, freq, ridged = false, oct, peaks = [], floor = -Infinity }, W, H, U) {
  const n = noise1(seed);
  return x => {
    let v = fbm1(n, x * freq / U, oct ?? (ridged ? 5 : 3));
    if (ridged) v = Math.pow(1 - Math.abs(2 * v - 1), 1.6);
    let y = H * (base - amp * v);
    for (const [px, ph, pw] of peaks) { const d = (x / W - px) / pw; y -= H * ph * Math.exp(-d * d); }
    return Math.max(y, floor);
  };
}

// An outline traced through points given as fractions of the screen [[fx, fy], ...], smoothed between them.
// Outside the points there is nothing (Infinity), so a band can cover only part of the width.
function profile(pts, W, H) {
  const P = pts.map(([fx, fy]) => [fx * W, fy * H]);
  return x => {
    if (x < P[0][0] || x > P[P.length - 1][0]) return Infinity;
    let i = 0;
    while (i < P.length - 2 && x > P[i + 1][0]) i++;
    const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)];
    const t = (x - p1[0]) / (p2[0] - p1[0] || 1), t2 = t * t, t3 = t2 * t;   // Catmull-Rom through the points
    return .5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
  };
}

// A ribbon along a smooth line through `pts` (pixels), as wide as width(y) at each point: a path, a stream.
function ribbon(pts, width) {
  const line = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
    for (let k = 0; k < 10; k++) {
      const t = k / 10, t2 = t * t, t3 = t2 * t, f = (a, b, c, d) => .5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      line.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  line.push(pts[pts.length - 1]);
  const left = [], right = [];
  for (let i = 0; i < line.length; i++) {
    const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)];
    const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, w = width(line[i][1]) / 2;
    left.push([line[i][0] - dy / l * w, line[i][1] + dx / l * w]);
    right.push([line[i][0] + dy / l * w, line[i][1] - dx / l * w]);
  }
  return { pts: [...left, ...right.reverse()], line };
}

// work out an outline's bounding box and how to tell if a point is inside it
function finishShape(p) {
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (const [x, y] of p.pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  Object.assign(p, { x0, x1, y0, y1, area: (x1 - x0) * (y1 - y0) });
  p.cx ??= (x0 + x1) / 2; p.cy ??= (y0 + y1) / 2;
  p.contains = (x, y) => x >= x0 && x <= x1 && y >= y0 && y <= y1 && inPoly(p.pts, x, y);
  return p;
}

/* ---------------------------------------------------------- colour by light */
// Places give their colours as seen by day.  Dusk warms and dims them, night cools and darkens them.
function tint(c, pal) {
  if (pal.time === 'dusk') return mix(mix(mix(c, pal.sun, .1), pal.skyTop, .2), [0, 0, 0], .12);
  if (pal.time === 'night') {
    const l = c[0] * .3 + c[1] * .55 + c[2] * .15;
    return mix(mix(c, [l, l, l], .5), pal.skyTop, .45).map(v => v * .6);
  }
  return c;
}

/* ---------------------------------------------------------- places */
const places = {};
function registerPlace(id, def) { places[id] = def; }

const HINTS = {
  sky: { dir: 'level', len: [170, 390], w: [40, 90], a: .1 },
  band: { dir: 'slope', len: [60, 170], w: [14, 36], a: .13, edge: .025 },
  shape: { dir: 'level', len: [14, 40], w: [5, 12], a: .25 },
  water: { dir: 'level', len: [40, 140], w: [6, 16], a: .15 },
};

function makeScene({ W, H, seed = 1, place = 'mountains' }) {
  const def = places[place] || places[Object.keys(places).find(id => !places[id].test)];
  const U = clamp(Math.min(W, H * 1.8) / 1600, .45, 2);
  const tone = noise2(seed * 13 + 5);
  const pad = 40, n = Math.ceil(W) + pad * 2 + 1;
  const parts = [];
  let S = null;                                             // the scene, filled in below

  // ---- part makers handed to the place ----
  const band = o => ({ kind: 'band', ...o, hint: { ...HINTS.band, ...o.hint } });
  const shape = o => ({ kind: 'shape', ...o, hint: { ...HINTS.shape, ...o.hint } });
  const water = o => {
    const reflect = o.reflect ?? .55;
    return band({
      ...o, water: true, top: () => o.line, hint: { ...HINTS.water, ...o.hint },
      col(x, y, P) {
        const base = o.base(x, y, P);
        const d = y - o.line, my = o.line - d - 1;                // mirrored point, just above the waterline
        if (my < 0) return base;
        const wob = Math.sin(y * .35 / U + x * .01 / U) * 3 * U;  // ripples break the mirror up a little
        const r = S.regionAt(x + wob, my);
        if (r.water) return base;
        const k = reflect * (1 - smooth(0, H * .35, d));
        return mix(base, S.colourAt(r, x + wob, my, P), k);
      },
    });
  };

  const kit = {
    W, H, U, R: rng(seed + 7), seed, TAU, mix, smooth, clamp, lerp, hex, noise1, fbm1, tone, inPoly, deform,
    pine, circle, rect, ribbon, ridge: o => ridge(o, W, H, U), profile: pts => profile(pts, W, H), band, shape, water,
    part: id => S.part(id), colourAt: (p, x, y, P) => S.colourAt(p, x, y, P), regionAt: (x, y, still) => S.regionAt(x, y, still),
  };
  const built = def.build(kit);

  // ---- sky first, then the place's parts, back to front ----
  const sky = { kind: 'sky', id: 'sky', hint: { ...HINTS.sky } };
  parts.push(sky, ...built.parts);
  parts.forEach((p, i) => { p.index = i; });

  for (const p of parts) {
    if (p.kind === 'band') {
      const arr = new Float32Array(n);
      for (let k = 0; k < n; k++) { const v = p.top(k - pad); arr[k] = Number.isFinite(v) ? v : 1e6; }
      p.topAt = x => {
        const f = clamp(x + pad, 0, n - 1.001), k = f | 0, t = f - k;
        return arr[k] * (1 - t) + arr[k + 1] * t;
      };
      p.contains = (x, y) => y >= p.topAt(x);
    } else if (p.kind === 'shape') finishShape(p);
    else p.contains = () => true;
  }

  // the skyline: the highest top of any band, for the sky's gradient
  const skyArr = new Float32Array(n);
  for (let k = 0; k < n; k++) {
    let m = H;
    for (const p of parts) if (p.kind === 'band') m = Math.min(m, p.topAt(k - pad));
    skyArr[k] = clamp(m, H * .25, H);
  }
  const skyline = x => skyArr[clamp(Math.round(x + pad), 0, n - 1)];

  // the sun (or moon): up and to the right, in open sky, unless the place says otherwise
  const sr = (built.sun?.r ?? 38) * U, sx = W * (built.sun?.fx ?? .79);
  const sun = { x: sx, r: sr, y: Math.min(H * (built.sun?.fy ?? .26), skyline(sx) - sr * 2.2) };

  sky.col = (x, y, P) => {
    const t = Math.pow(clamp(y / skyline(x)), .85);
    const c = mix(P.skyTop, P.skyBot, t);
    const d = Math.hypot(x - sun.x, y - sun.y) / (sun.r * 5);
    return mix(c, P.sun, .45 * (1 - smooth(0, 1, d)));
  };

  // the palette with this place's own colours, shifted for the light (worked out once per palette)
  const cache = new WeakMap();
  function resolve(pal) {
    let P = cache.get(pal);
    if (!P) {
      const c = {};
      for (const [k, v] of Object.entries(def.colours || {})) c[k] = tint(hex(v), pal);
      P = { ...pal, c };
      const own = def.sky && def.sky[pal.time];                  // a place may have a sky of its own at some hours
      if (own) { P.skyTop = hex(own.top); P.skyBot = hex(own.bot); P.mist = P.skyBot; }
      cache.set(pal, P);
    }
    return P;
  }

  // `still`: only the land and sky, ignoring anything that moves
  function regionAt(x, y, still) {
    if (!still) for (let i = live.length - 1; i >= 0; i--) if (live[i].contains(x, y)) return live[i];
    for (let i = parts.length - 1; i > 0; i--) if (parts[i].contains(x, y)) return parts[i];
    return sky;
  }
  function colourAt(part, x, y, pal) {
    const P = pal.c ? pal : resolve(pal);
    return part.col(x, y, P);
  }
  const byId = Object.fromEntries(parts.map(p => [p.id, p]));

  /* Things that move (cows, birds) are part of the painting too.  Each gives the pieces it is made of
     in its current pose; strokes landing on a piece take its colours, and nothing else paints over it.
     When its pose changes, the box it used to fill is reported, so the ground can be painted back in. */
  const movers = built.movers || [];
  let live = [];
  function updateMovers(dt) {
    const changed = [];
    for (const m of movers) {
      if (m.update) m.update(dt);
      const key = m.key();
      if (key === m.shownKey && m.pieces) continue;
      const old = m.pieces ? m.box() : null;
      m.shownKey = key;
      m.pieces = (m.shapes() || []).map((p, i) => {
        const q = finishShape({ kind: 'shape', id: `${m.kind}-${p.id || i}`, ...p, hint: { ...HINTS.shape, ...p.hint } });
        q.mover = m; q.order = i;
        return q;
      });
      changed.push({ mover: m, old });
    }
    live = movers.filter(m => m.pieces && m.pieces.length).sort((a, b) => a.depth() - b.depth()).flatMap(m => m.pieces);
    return changed;
  }
  for (const m of movers) {
    m.depth ??= () => m.y ?? m.cy ?? 0;
    m.box = () => {
      if (!m.pieces || !m.pieces.length) return null;
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      for (const p of m.pieces) { x0 = Math.min(x0, p.x0); x1 = Math.max(x1, p.x1); y0 = Math.min(y0, p.y0); y1 = Math.max(y1, p.y1); }
      return { x0, x1, y0, y1 };
    };
  }

  S = {
    W, H, U, place, name: def.name, parts, movers, sun, clouds: built.clouds, skyline, tone, regionAt, colourAt, resolve, updateMovers,
    live: () => live, part: id => byId[id],
  };
  for (const m of movers) if (m.init) m.init(S);
  return S;
}

const api = { TAU, clamp, smooth, mix, lerp, hex, rng, gauss, noise1, noise2, fbm1, deform, pine, circle, rect, ribbon, profile, inPoly, tint, places, registerPlace, makeScene };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
else root.Scene = api;
})(this);
