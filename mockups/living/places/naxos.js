/* ------------------------------------------------------------------ *
 *  Naxos: the Chora from a rooftop in the lower town, looking along
 *  the harbour.
 *
 *  On the left the white town climbs its hill to the Venetian tower of
 *  the Kastro, with a blue-domed church on the way up.  The shore runs
 *  down to the right, with palms along the quay.  Beyond it, deep blue
 *  sea, the low line of Paros, and out on its islet at the end of the
 *  causeway the Portara, the great marble doorway, with the sun going
 *  down beside it.  In front, flat white roofs, and red bougainvillea
 *  spilling over the walls at both corners.  Gulls wheel overhead.
 * ------------------------------------------------------------------ */
(function () {
'use strict';
const Scene = typeof module !== 'undefined' && module.exports ? require('../scene.js') : window.Scene;

Scene.registerPlace('naxos', {
  name: 'Naxos',
  sky: { day: { top: '#2f6db4', bot: '#c9dbe8' } },
  colours: {
    wall: '#f5f0e4', cream: '#efe3c9', ochre: '#d8b98c', wallShade: '#8d9fba', roof: '#ece8de',
    window: '#3b4150', blue: '#2f6aa6', green: '#4d7a6a', brown: '#7a4a2c',
    kastro: '#cfb68c', kastroShade: '#8c7a60', dome: '#3b7cc6', town: '#c9c2b2', quay: '#c9bba0',
    sea: '#2a6aa6', seaNear: '#1f5b94', seaFar: '#5b8fbf', glint: '#eef3f6', paros: '#93a3b8',
    islet: '#b59d78', isletDark: '#7c6a52', marble: '#ece0c4', marbleShade: '#a8977a',
    bloom: '#d6263a', bloomDeep: '#981530', bloomLit: '#f2565a', leaf: '#4f7a34', bark: '#6e5c4a',
    palm: '#5c7d3c', hull: '#f4f2ec', gull: '#f6f6f2', gullTip: '#5a5f68',
  },

  build(k) {
    const { W, H, U, R, mix, smooth, clamp, tone } = k;
    const parts = [];
    const sun = { fx: .85, fy: .2 };

    // ---- outlines, as fractions of the screen ----
    const line = H * .46;                                       // the horizon
    const hillTop = k.profile([[-.06, .25], [.03, .25], [.08, .235], [.13, .24], [.18, .27], [.25, .32], [.32, .37], [.4, .41], [.46, .44],
      [.5, .455], [.54, .468], [.58, .478], [.62, .49], [.66, .53], [.7, .575], [.76, .595], [.9, .605], [1.06, .61]]);
    const isletTop = k.profile([[.735, .47], [.755, .452], [.78, .434], [.83, .425], [.9, .423], [.95, .429], [.99, .441], [1.03, .458]]);
    const stepN = k.noise1(31);
    const roofBase = k.profile([[-.06, .68], [.1, .665], [.25, .72], [.4, .74], [.55, .72], [.7, .74], [.85, .725], [1.06, .74]]);
    const roofsTop = x => roofBase(x) + Math.round((stepN(x / (70 * U)) - .5) * 4) * 5 * U;  // flat roofs, stepping up and down

    // ---- the far shore and the sea ----
    parts.push(k.band({
      id: 'paros', top: k.profile([[.4, .462], [.46, .447], [.53, .44], [.6, .443], [.66, .452], [.72, .462]]),
      col: (x, y, P) => mix(P.c.paros, P.skyBot, .45), hint: { dir: 'level', a: .1, w: [6, 14] },
    }));
    const sunX = W * sun.fx;
    const seaCol = (x, y, P) => {
      const t = smooth(line, H * .75, y);
      let c = mix(P.c.seaFar, mix(P.c.sea, P.c.seaNear, t), smooth(line, line + 30 * U, y));
      c = mix(c, P.c.seaNear, (tone(x * .01 / U, y * .06 / U) - .5) * .6);
      const path = Math.exp(-(((x - sunX) / (W * .05 + (y - line) * .4)) ** 2));          // the sun's road across the water
      return mix(c, P.sun, path * smooth(.45, .75, tone(x * .08 / U, y * .5 / U)) * .6);
    };
    parts.push(k.water({
      id: 'sea', line, base: seaCol, reflect: .25,
      detail(D, P) {                                             // glints along the sun's road, and the odd whitecap
        for (let i = 0; i < 3; i++) {
          const y = line + 3 * U + D.R() * H * .2, near = D.R() < .7, x = near ? sunX + (D.R() - .5) * (W * .1 + (y - line) * .8) : D.R() * W;
          if (k.regionAt(x, y, true).id !== 'sea') continue;
          const l = (4 + D.R() * 14) * U * (1 + (y - line) / (H * .2));
          D.line([[x - l / 2, y], [x + l / 2, y]], mix(P.c.glint, P.sun, .4), (.7 + D.R() * .7) * U, .45);
        }
      },
    }));

    // ---- the islet, the causeway, and the Portara ----
    const islet = [];
    for (let x = W * .735; x <= W * 1.03; x += 6 * U) islet.push([x, isletTop(x) + (tone(x * .05 / U, 7) - .5) * 3 * U]);
    parts.push(k.shape({
      id: 'islet', pts: [[W * .5, line + H * .014], [W * .72, line + H * .011], ...islet, [W * 1.04, line + H * .02], [W * .5, line + H * .02]],
      col: (x, y, P) => mix(mix(P.c.islet, P.c.isletDark, smooth(.4, .8, tone(x * .05 / U, y * .1 / U)) * .6), P.skyBot, .2),
      hint: { dir: 'level', len: [8, 20], w: [3, 6], a: .25 },
      detail(D, P) {                                             // fallen marble blocks lying about
        const x = W * (.76 + D.R() * .24), y = isletTop(x) + (2 + D.R() * 5) * U;
        if (k.regionAt(x, y, true).id === 'islet') D.clump(x, y, (3 + D.R() * 5) * U, 2 * U, mix(P.c.marble, P.skyBot, .2), .5);
      },
    }));
    const gx = W * .87, gy = isletTop(gx) + 2 * U, gh = Math.min(H * .1, 110 * U), gw = gh * .78;
    const postW = gw * .21, lintelH = gh * .16, plinthH = gh * .07;
    const marble = part => (x, y, P) => {
      const f = (x - part.x0) / (part.x1 - part.x0 || 1);
      let c = mix(P.c.marbleShade, P.c.marble, smooth(.15, .7, f));                            // lit from the right, where the sun is
      c = mix(c, P.c.marbleShade, smooth(.6, .85, tone(x * .2 / U, y * .03 / U)) * .4);       // weathered seams
      return P.night ? mix(c, [226, 190, 140], .45) : c;                                       // floodlit at night
    };
    const gatePart = (id, pts) => { const p = k.shape({ id, pts, feed: true, hint: { dir: 'up', len: [5, 12], w: [2, 4], a: .4 } }); p.col = marble(p); parts.push(p); return p; };
    gatePart('portara-left', [[gx - gw / 2, gy - plinthH], [gx - gw / 2 + 1 * U, gy - gh + lintelH], [gx - gw / 2 + postW, gy - gh + lintelH], [gx - gw / 2 + postW, gy - plinthH]]);
    gatePart('portara-right', [[gx + gw / 2 - postW, gy - plinthH], [gx + gw / 2 - postW, gy - gh + lintelH], [gx + gw / 2 - 1 * U, gy - gh + lintelH], [gx + gw / 2, gy - plinthH]]);
    gatePart('portara-base', k.rect(gx - gw * .58, gy - plinthH, gw * 1.16, plinthH + 2 * U));
    const lintel = gatePart('portara-lintel', k.rect(gx - gw * .53, gy - gh, gw * 1.06, lintelH));
    lintel.detail = (D, P) => {                                  // the two bosses on the lintel, left from the stonemasons
      for (const f of [-.26, .12]) D.dab(gx + gw * f, gy - gh + lintelH * .55, lintelH * .22, P.c.marbleShade, .6);
    };

    // ---- the town on its hill ----
    const townCol = (x, y, P) => {                               // what shows between the houses: more houses, alleys, gardens
      let c = mix(P.c.town, P.c.wallShade, .45 + (tone(x * .015 / U, y * .02 / U) - .5) * .3);
      c = mix(c, P.c.ochre, smooth(.65, .85, tone(x * .012 / U + 5, y * .015 / U)) * .35);
      c = mix(c, P.c.leaf, smooth(.75, .9, tone(x * .03 / U + 9, y * .03 / U)) * .4);
      c = mix(c, P.c.kastro, (1 - smooth(H * .22, H * .34, y)) * .4);                         // old stone up by the Kastro
      return mix(c, P.c.quay, Math.max(smooth(W * .45, W * .55, x) * (1 - smooth(0, 14 * U, y - hillTop(x))), smooth(W * .6, W * .68, x)) * .8);   // the quay
    };
    const town = k.band({
      id: 'hill', top: hillTop, col: townCol, hint: { dir: 'slope', len: [20, 50], w: [8, 16], a: .16, edge: .02 },
      detail(D, P) {                                             // windows, doors and shutters, lit here and there at night
        for (let i = 0; i < 6; i++) windows(D, P, houses[(D.R() * houses.length) | 0]);
      },
    });
    parts.push(town);

    // the houses: whitewashed cubes, flat roofed, some stepped, shaded on the side away from the sun
    const houses = [], hill = [];
    const area = W * .7 * (H * .25), n = clamp(Math.round(area / (44 * 34 * U * U * .7)), 40, 220);
    for (let tries = 0; hill.length < n && tries < n * 8; tries++) {
      const x = W * (-.03 + R() * 1.02), t = hillTop(x);
      if (!Number.isFinite(t)) continue;
      const s = .75 + smooth(H * .25, H * .7, t) * .6;
      const w = (28 + R() * 34) * U * s, h = (20 + R() * 20) * U * s * (x > W * .6 ? .7 : 1);
      if (x > W * .6 && R() < .5) continue;                        // fewer along the quay than up the hill
      const lo = Math.max(t + h * .5, hillTop(x + w) + 2 * U), hi = roofsTop(x + w / 2) + 6 * U;
      if (!(hi > lo)) continue;
      hill.push({ x, w, h, base: lo + Math.pow(R(), 1.5) * (hi - lo), s });
    }
    hill.push({ church: true, x: W * .16, w: 40 * U, h: 28 * U, base: hillTop(W * .18) + 48 * U });
    hill.push({ tower: true, x: W * .085, w: 36 * U, h: 66 * U, base: hillTop(W * .1) + 30 * U });
    const landmarks = hill.slice(-2);
    for (let i = hill.length - 3; i >= 0; i--) {               // keep the church and the tower in sight
      const o = hill[i];
      if (landmarks.some(m => o.base > m.base && o.x < m.x + m.w + 4 * U && o.x + o.w > m.x - 4 * U && o.base - o.h < m.base + 4 * U)) hill.splice(i, 1);
    }
    hill.sort((a, b) => a.base - b.base);
    let blossoms = 0;
    hill.forEach((o, i) => {
      if (o.tower) return parts.push(tower(o));
      if (o.church) return church(o);
      house(`house-${i}`, o, .08);
      if (blossoms < 9 && o.x < W * .58 && R() < .07) {          // a bougainvillea tree in a courtyard
        blossoms++;
        const bx = o.x + o.w * (R() < .5 ? .1 : .85), r = (9 + R() * 9) * U * o.s, by = o.base - r * 1.4;
        parts.push(k.shape({ id: `blossom-trunk-${blossoms}`, pts: [[bx - 1.2 * U, o.base], [bx - .6 * U, by], [bx + .6 * U, by], [bx + 1.4 * U, o.base]], feed: true, col: (x, y, P) => P.c.bark, hint: { dir: 'up', len: [3, 8], w: [1.5, 3], a: .5 } }));
        parts.push(blossom(`blossom-${blossoms}`, bx, by, r * 1.15, r * .8, .45, .3));
      }
    });

    // palms along the quay
    for (const f of [.47, .515, .56]) {
      const px = W * f, pb = hillTop(px) + 4 * U, ph = 40 * U;
      parts.push(k.shape({ id: `palm-trunk-${f}`, pts: [[px - 1.5 * U, pb], [px - .5 * U, pb - ph], [px + 1 * U, pb - ph], [px + 1.5 * U, pb]], col: (x, y, P) => P.c.bark, hint: { dir: 'up', len: [4, 10], w: [1.5, 3], a: .5 }, feed: true }));
      const fr = [];
      for (let a = 0; a < 14; a++) { const ang = Math.PI + a / 14 * Math.PI * 2, r = a % 2 ? 5 * U : 17 * U; fr.push([px + Math.cos(ang) * r, pb - ph + Math.sin(ang) * r * .55 + (a % 2 ? 0 : 3 * U)]); }
      parts.push(k.shape({ id: `palm-${f}`, pts: fr, feed: true, col: (x, y, P) => mix(P.c.palm, P.c.leaf, tone(x * .2 / U, y * .2 / U)), hint: { dir: 'radial', len: [4, 10], w: [2, 4], a: .45 } }));
    }

    // two yachts at anchor, masts bare
    for (const [fx, fy] of [[.79, .53], [.94, .515]]) {
      const bx = W * fx, by = H * fy, L = 18 * U;
      parts.push(k.shape({
        id: `boat-${fx}`, pts: [[bx - L, by - .3 * L], [bx + L, by - .38 * L], [bx + .78 * L, by + .1 * L], [bx - .82 * L, by + .12 * L]], feed: true,
        col: (x, y, P) => mix(P.c.hull, P.c.wallShade, smooth(by - .3 * L, by + .12 * L, y) * .5), hint: { dir: 'level', len: [4, 10], w: [2, 3], a: .5 },
        detail(D, P) {
          D.line([[bx, by - .35 * L], [bx + .05 * L, by - 2.1 * L]], mix(P.c.window, P.skyBot, .3), .9 * U, .7);
          D.line([[bx - .05 * L, by + .2 * L], [bx - .1 * L, by + 1.1 * L]], mix(P.c.hull, P.c.sea, .5), .8 * U, .2);   // its wobbly reflection
        },
      }));
    }

    // ---- the rooftops in front ----
    const roofCol = (x, y, P) => {
      let c = mix(P.c.roof, P.c.wallShade, .15 + smooth(.5, .75, tone(x * .01 / U + 3, y * .015 / U)) * .35);
      c = mix(c, P.c.cream, smooth(.6, .8, tone(x * .015 / U, y * .02 / U + 2)) * .35);
      return mix(c, P.c.wallShade, smooth(.78, .9, tone(x * .012 / U, 4)) * .55);            // the shadow of an alley below
    };
    parts.push(k.band({
      id: 'roofs', top: roofsTop, col: roofCol, hint: { dir: 'level', len: [24, 60], w: [8, 18], a: .2, edge: .03 },
      detail(D, P) {                                             // fallen petals under the bougainvillea
        if (D.R() < .5) return;
        const left = D.R() < .55, x = left ? D.R() * W * .3 : W * (.72 + D.R() * .3), y = H * (.84 + D.R() * .16);
        const id = k.regionAt(x, y, true).id;
        if (id === 'roofs' || /^house-near/.test(id)) D.dab(x, y, (1 + D.R() * 1.5) * U, mix(P.c.bloom, P.c.bloomLit, D.R()), .7);
        if (nearParts.length) for (let i = 0; i < 2; i++) windows(D, P, nearParts[(D.R() * nearParts.length) | 0]);
      },
    }));
    const near = [];
    for (const [y0, y1, base, gap] of [[.68, .72, .88, .5], [.8, .85, 1.02, .9]]) {
      for (let x = -W * .04 - R() * 60 * U; x < W * 1.04;) {
        const w = (110 + R() * 120) * U, top = H * (y0 + R() * (y1 - y0));
        if (R() < .75) near.push({ x, w, h: H * base - top, base: H * base, s: 2.4, near: true, roof: (12 + R() * 10) * U });
        x += w * (gap + R() * .5);
      }
    }
    near.forEach((o, i) => house(`house-near-${i}`, o, .04));
    const nearParts = parts.filter(p => /^house-near/.test(p.id));

    // ---- bougainvillea at the corners ----
    const Tl = Math.min(W * .22, 300 * U), ly = H * .72;
    parts.push(k.shape({ id: 'trunk-left', pts: k.ribbon([[Tl * .3, H + 6], [Tl * .22, H * .92], [Tl * .38, ly + Tl * .15], [Tl * .3, ly - Tl * .3]], () => 9 * U).pts, feed: true,
      col: (x, y, P) => mix(P.c.bark, P.c.wallShade, smooth(.4, .7, tone(x * .1 / U, y * .02 / U)) * .4), hint: { dir: 'up', len: [8, 20], w: [3, 6], a: .4 } }));
    [[.2, -.6, .4, .3], [.5, -.72, .3, .2], [.62, -.3, .34, .24], [.15, -.15, .38, .3], [.88, -.55, .22, .16], [.45, .05, .3, .24], [.1, .3, .3, .22],
      [1.12, -.3, .18, .12], [.75, -.05, .2, .15], [1.3, -.42, .12, .08]].forEach(([dx, dy, rx, ry], i) =>
      parts.push(blossom(`bougainvillea-left-${i}`, dx * Tl, ly + dy * Tl, rx * Tl, ry * Tl)));
    const Tr = Math.min(W * .2, 260 * U), ry0 = H * .8;
    parts.push(k.shape({ id: 'trunk-right', pts: k.ribbon([[W - Tr * .35, H + 6], [W - Tr * .28, H * .93], [W - Tr * .4, ry0]], () => 7 * U).pts, feed: true,
      col: (x, y, P) => P.c.bark, hint: { dir: 'up', len: [8, 20], w: [3, 6], a: .4 } }));
    [[-.25, -.12, .32, .22], [-.62, .02, .28, .18], [-.1, .2, .34, .24], [-.48, -.28, .22, .14], [-.9, -.08, .16, .1], [-.38, .22, .22, .16]].forEach(([dx, dy, rx, ry], i) =>
      parts.push(blossom(`bougainvillea-right-${i}`, W + dx * Tr, ry0 + dy * Tr, rx * Tr, ry * Tr)));

    // ---- gulls: above the town, and out by the sun ----
    const movers = [];
    for (const [fx, fy, m] of [[.18, .1, 2], [.75, .16, 2]]) for (let i = 0; i < m; i++) movers.push(gull(fx * W, fy * H, R));

    return { parts, movers, sun, clouds: [[.32, .07, 260, 30], [.6, .13, 200, 24], [1, .1, 240, 28]] };

    /* ---- makers ---- */
    function house(id, o, wins) {
      const { x, w, h, base } = o, top = base - h;
      const step = !o.near && R() < .35, sw = w * (.4 + R() * .3), dh = h * (.15 + R() * .25);
      const paint = o.near ? 'wall' : ['wall', 'wall', 'wall', 'wall', 'cream', 'cream', 'ochre'][(R() * 7) | 0];
      const side = x + w * (o.near ? .07 + R() * .08 : .12 + R() * .18);
      // the front, and the side in shade, as two pieces so a stroke on one does not spill onto the other
      const pts = step ? [[side, base], [side, top], [x + sw, top], [x + sw, top + dh], [x + w, top + dh], [x + w, base]] : k.rect(side, top, x + w - side, h);
      const hint = o.near ? { dir: 'level', len: [20, 50], w: [8, 16], a: .28 } : { dir: 'level', len: [5, 12], w: [3, 6], a: .35 };
      const foot = (c, py, P) => o.near ? c : mix(c, P.c.wallShade, smooth(base - 4 * U * o.s, base, py) * .6);  // its foot, in the alley's shade
      parts.push(k.shape({ id: `shade-${id}`, pts: k.rect(x, top, side - x, h), feed: !o.near, hint,
        col: (px, py, P) => foot(mix(P.c[paint], P.c.wallShade, o.near ? .8 : .75), py, P) }));
      const p = k.shape({
        id, pts, feed: !o.near, hint,
        col(px, py, P) {
          let c = P.c[paint];
          if (o.near) c = mix(c, P.c.wallShade, .38 + (py < top + o.roof + 5 * U ? .3 : 0));        // facing us, away from the sun; the parapet's shadow
          else if (py < top + 2 * U + (step && px > x + sw ? dh : 0)) c = mix(c, P.sun, .15);  // sunlit parapet
          c = mix(c, P.c.wallShade, smooth(top, base, py) * .15);
          return foot(c, py, P);
        },
      });
      parts.push(p);
      if (o.near && R() < .5) {                                  // an outside stair climbing to the roof
        const sx = x + w * (.55 + R() * .3), n = 6, st = 7 * U, sy = top + o.roof + n * st;
        const sp = [[sx, sy + 4 * U]];
        for (let i = 0; i < n; i++) sp.push([sx + i * st * 1.2, sy - i * st], [sx + (i + 1) * st * 1.2, sy - i * st]);
        sp.push([sx + n * st * 1.2, sy - (n - 1) * st], [sx + n * st * 1.2, sy + 4 * U]);
        parts.push(k.shape({ id: `stair-${id}`, pts: sp, hint: { dir: 'level', len: [8, 20], w: [3, 6], a: .35 },
          col: (px, py, P) => mix(P.c.wall, P.c.wallShade, .1 + ((sy - py) / st % 1) * .5) }));
      }
      if (o.near) parts.push(k.shape({ id: `roof-${id}`, pts: k.rect(x - 1, top, w + 2, o.roof), hint: { dir: 'level', len: [20, 50], w: [4, 8], a: .3 },
        col: (px, py, P) => mix(mix(P.c.roof, P.sun, .3), P.c.wallShade, smooth(.6, .85, tone(px * .02 / U, py * .05 / U)) * .25) }));   // its flat roof, in the sun
      // windows and doors, fixed for each house: [x, y, width, height, colour]
      p.wins = [];
      const nw = o.near ? 2 : R() < .6 ? 1 : 2, ww = o.near ? 7 * U : Math.max(1.1 * U, w * .045), wh = o.near ? 16 * U : Math.min(h * .35, ww * 2.4);
      const tint = () => ['window', 'window', 'window', 'blue', 'blue', 'green'][(R() * 6) | 0];
      for (let i = 0; i < nw; i++) {
        const fx = side + (x + w - side) * (o.near ? .5 + i * .3 : nw > 1 ? .25 + i * .45 : .3 + R() * .4);
        p.wins.push([fx, top + (o.near ? o.roof + 16 * U : h * (.25 + R() * .15)), ww, wh, o.near ? 'blue' : tint()]);
      }
      if (o.near) p.wins.push([side + (x + w - side) * .2, top + o.roof + 22 * U, 10 * U, Math.min(46 * U, base - top - o.roof - 26 * U), 'blue']);   // a big blue door, its foot out of sight
      else if (R() < .25) p.wins.push([side + (x + w - side) * (.3 + R() * .4), base - h * .4, ww * 1.3, h * .38, 'blue']);
      p.lit = R() < .4;
      if (o.near) p.pots = Array.from({ length: 2 + ((R() * 3) | 0) }, () => [x + w * (.08 + R() * .84), top + o.roof * .55, R() < .6 ? 'bloom' : 'leaf']);
      houses.push(p);
      return p;
    }
    function windows(D, P, p) {
      if (!p) return;
      if (p.pots) for (const [px, py, pc] of p.pots) if (k.regionAt(px, py, true)?.id === `roof-${p.id}`) D.clump(px, py, 11 * U, 6 * U, P.c[pc], .75);
      for (const [wx, wy, ww, wh, c] of p.wins) {
        if (k.regionAt(wx, wy, true) !== p || k.regionAt(wx, wy + wh, true) !== p) continue;   // only where the house shows
        if (D.night && p.lit && c !== 'blue') D.light(wx, wy + wh / 2, ww * 1.1);
        else D.line([[wx, wy], [wx, wy + wh]], mix(P.c[c], P.c.window, c === 'window' ? 0 : .2), ww, .7);
      }
    }
    function tower(o) {                                          // the Glezos tower of the Kastro, crenellated
      const { x, w, h, base } = o, top = base - h, m = w / 5, pts = [[x, base]];
      for (let i = 0; i < 5; i++) pts.push([x + i * m, i % 2 ? top + 4 * U : top], [x + (i + 1) * m, i % 2 ? top + 4 * U : top]);
      pts.push([x + w, base]);
      const p = k.shape({
        id: 'kastro', pts, feed: true, hint: { dir: 'up', len: [6, 16], w: [3, 6], a: .35 },
        col: (px, py, P) => mix(mix(P.c.kastroShade, P.c.kastro, smooth(x, x + w * .4, px)), P.c.kastroShade, smooth(.6, .85, tone(px * .2 / U, py * .2 / U)) * .4),
        detail(D, P) {                                           // arrow slits
          for (const [fx, fy] of [[.35, .3], [.7, .3], [.55, .6]]) if (k.regionAt(x + w * fx, top + h * fy, true) === p) D.line([[x + w * fx, top + h * fy], [x + w * fx, top + h * fy + 6 * U]], P.c.window, 1.6 * U, .7);
        },
      });
      p.wins = []; houses.push(p);
      return p;
    }
    function church(o) {                                         // a white chapel with a blue dome and a little bell gable
      const p = house('church', o, .1);
      p.wins = [[o.x + o.w * .45, o.base - o.h * .55, 3 * U, o.h * .5, 'blue']];
      const cx = o.x + o.w * .6, top = o.base - o.h, r = o.w * .28;
      const dome = [];
      for (let i = 0; i <= 12; i++) { const a = Math.PI + i / 12 * Math.PI; dome.push([cx + Math.cos(a) * r, top + 1 * U + Math.sin(a) * r * 1.1]); }
      parts.push(k.shape({
        id: 'church-dome', pts: dome, feed: true, hint: { dir: 'radial', len: [4, 9], w: [2, 4], a: .45 },
        col: (px, py, P) => mix(P.c.dome, P.c.glint, smooth(cx - r * .2, cx + r, px) * .3),
        detail(D, P) { D.line([[cx, top - r * 1.1], [cx, top - r * 1.1 - 7 * U]], P.c.window, 1 * U, .7); D.line([[cx - 2.5 * U, top - r * 1.1 - 5 * U], [cx + 2.5 * U, top - r * 1.1 - 5 * U]], P.c.window, 1 * U, .7); },
      }));
      parts.push(k.shape({ id: 'church-bell', pts: [[o.x + 3 * U, top + 1], [o.x + 3 * U, top - 10 * U], [o.x + 8 * U, top - 14 * U], [o.x + 13 * U, top - 10 * U], [o.x + 13 * U, top + 1]], feed: true,
        col: (px, py, P) => P.c.wall, hint: { dir: 'up', len: [3, 7], w: [2, 3], a: .45 },
        detail(D, P) { D.line([[o.x + 8 * U, top - 8 * U], [o.x + 8 * U, top - 4 * U]], P.c.window, 2.4 * U, .7); } }));
    }
    // red bracts in heaps, deep in the shade, bright where the sun gets in, a few green leaves between
    function blossom(id, cx, cy, rx, ry, leafy = .3, rag = .26) {
      const p = k.shape({
        id, pts: k.deform(k.circle(cx, cy, rx, ry, 9), 3, rag, R), feed: true, soft: true,
        hint: { dir: () => Math.random() * Math.PI * 2, len: [7, 18], w: [4, 10], a: .4 },
        col(x, y, P) {
          const t = tone(x * .022 / U, y * .022 / U), lit = clamp((x - cx) / rx * .5 - (y - cy) / ry * .5 + .2);
          let c = mix(P.c.bloomDeep, P.c.bloom, smooth(.3, .6, t));
          c = mix(c, P.c.bloomLit, smooth(.5, .8, tone(x * .04 / U + 3, y * .04 / U)) * lit * .8);
          return mix(c, P.c.leaf, smooth(.85 - leafy * .6, .95, tone(x * .09 / U + 11, y * .09 / U)) * .85);
        },
        detail(D, P) {                                           // single flowers, picked out
          const x = cx + (D.R() - .5) * rx * 1.6, y = cy + (D.R() - .5) * ry * 1.6;
          if (k.regionAt(x, y, true) === p) D.dab(x, y, (1.5 + D.R() * 2) * U, mix(P.c.bloom, P.c.bloomLit, D.R()), .7);
        },
      });
      return p;
    }
    function gull(gx, gy, R) {
      const me = {
        kind: 'bird', cx: gx + (R() - .5) * 30 * U, cy: gy + (R() - .5) * 24 * U, a: R() * Math.PI * 2, r: (22 + R() * 34) * U,
        w: (.05 + R() * .05) * (R() < .5 ? -1 : 1), s: (11 + R() * 4) * U,
        init(S) { me.S = S; },
        pos: () => [me.cx + Math.cos(me.a) * me.r * 1.35, me.cy + Math.sin(me.a) * me.r * .5],
        update(dt) { me.a += me.w * dt; },
        depth: () => -1e6,
        night: () => me.S && me.S.night,
        key() {
          if (me.night()) return 'roosting';
          const [x, y] = me.pos();
          return `${Math.round(x / 2)}|${Math.round(y / 2)}`;
        },
        shapes() {
          if (me.night()) return [];
          const [x, y] = me.pos(), s = me.s, tilt = Math.cos(me.a) * .1;
          const pt = (u, v) => [x + u * s, y + (v + u * tilt) * s];
          return [{                                              // long bent wings, white, with dark tips
            id: 'wings', pts: [pt(-1, .05), pt(-.6, -.2), pt(-.25, -.05), pt(0, -.02), pt(.25, -.05), pt(.6, -.2), pt(1, .05), pt(.55, -.08), pt(.2, .08), pt(0, .14), pt(-.2, .08), pt(-.55, -.08)],
            col: (px, py, P) => Math.abs(px - x) > s * .7 ? P.c.gullTip : mix(P.c.gull, P.skyTop, .08), hint: { len: [3, 8], w: [1.5, 3], a: .8 },
          }];
        },
      };
      return me;
    }
  },
});
})();
