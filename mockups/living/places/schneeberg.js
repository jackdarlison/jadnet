/* ------------------------------------------------------------------ *
 *  Schneeberg, Lower Austria: seen from the high plateau.
 *
 *  The broad grassy dome of the Klosterwappen (2076 m) on the left,
 *  with its summit cross; a gentle saddle; the Kaiserstein with the
 *  Fischerhütte; then pale limestone cliffs, streaked with rust, falling
 *  away to the right towards the hazy lowlands.  In front, the plateau:
 *  olive meadows dotted with dwarf mountain pine, a gravel path winding
 *  up over the crest, a hut with a grey tin roof, white limestone in
 *  the grass, Fleckvieh cows grazing and alpine choughs wheeling about.
 * ------------------------------------------------------------------ */
(function () {
'use strict';
const Scene = typeof module !== 'undefined' && module.exports ? require('../scene.js') : window.Scene;

Scene.registerPlace('schneeberg', {
  name: 'Schneeberg',
  sky: { day: { top: '#3f7db3', bot: '#d6e4ea' } },
  colours: {
    grass: '#a3a84e', grassLit: '#c2b95e', grassDark: '#6f8a3e', pine: '#2e4a2b', pineLit: '#4f6e36',
    scree: '#c9c4b6', rock: '#c2bcb2', rockShadow: '#8e8a86', rust: '#c48766', snow: '#f3f5f6',
    haze: '#a9b8c6', path: '#e4dccb', wall: '#76716a', roof: '#aeb2b4', shed: '#57514a', window: '#2c2c2e',
    cowWhite: '#efe8dc', cowBrown: '#8c4a28', cowDark: '#3a2a22', bird: '#1e1e24',
    flowerA: '#7a5cc4', flowerB: '#f2e7a0', flowerC: '#ffffff',
  },

  build(k) {
    const { W, H, U, R, mix, smooth, clamp, tone } = k;
    const rough = (seed, amp, freq) => { const n = k.noise1(seed); return x => (k.fbm1(n, x * freq / U, 3) - .5) * amp * H; };
    const along = (f, r) => x => f(x) + r(x);
    const slopeOf = f => x => (f(x + 8 * U) - f(x - 8 * U)) / (16 * U);
    // round off an outline: a few points become a smooth closed curve
    const rounded = (pts) => {
      const out = [], n = pts.length;
      for (let i = 0; i < n; i++) {
        const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
        for (let k2 = 0; k2 < 4; k2++) {
          const t = k2 / 4, t2 = t * t, t3 = t2 * t, f = (a, b, c, d2) => .5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d2) * t2 + (-a + 3 * b - 3 * c + d2) * t3);
          out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
        }
      }
      return out;
    };
    const litBy = (c, P, s) => s > 0 ? mix(c, P.sun, clamp(s * 1.5) * .12) : mix(c, [0, 0, 0], clamp(-s * 1.5) * .1);

    // ---- outlines, as fractions of the screen ----
    const massifTop = along(k.profile([[-.06, .57], [.05, .53], [.15, .47], [.24, .415], [.3, .39], [.34, .388], [.38, .4], [.43, .427],
      [.48, .44], [.54, .432], [.6, .41], [.645, .394], [.675, .392], [.71, .41], [.76, .44], [.84, .48], [.93, .51], [1.06, .54]]), rough(11, .008, 1 / 90));
    const jag = k.noise1(19);
    const cliffTop = x => {
      const base = k.profile([[.55, .72], [.6, .58], [.65, .5], [.7, .468], [.75, .474], [.79, .458], [.84, .474], [.89, .5], [.94, .54], [.99, .58], [1.06, .61]])(x);
      return base + (Math.pow(Math.abs(2 * k.fbm1(jag, x / (28 * U), 4) - 1), .7) - .5) * H * .022;  // jagged
    };
    const hazeTop = along(k.profile([[.6, .56], [.8, .545], [.9, .55], [1.06, .555]]), rough(23, .006, 1 / 160));
    const plateauTop = along(k.profile([[-.06, .585], [.08, .565], [.18, .572], [.3, .598], [.42, .614], [.5, .62], [.6, .604], [.72, .594], [.85, .604], [1.06, .62]]), rough(29, .01, 1 / 140));
    const knollTop = along(k.profile([[.5, .8], [.55, .665], [.62, .606], [.7, .58], [.8, .568], [.9, .576], [.98, .6], [1.06, .61]]), rough(31, .012, 1 / 40));
    const meadowTop = along(k.profile([[-.06, .705], [.2, .712], [.4, .722], [.6, .732], [.8, .722], [1.06, .712]]), rough(37, .01, 1 / 120));
    const frontTop = along(k.profile([[-.06, .93], [.3, .94], [.6, .952], [1.06, .942]]), rough(41, .008, 1 / 80));
    const bankTop = along(k.profile([[.5, 1.1], [.56, .86], [.63, .8], [.72, .772], [.85, .762], [.95, .78], [1.06, .79]]), rough(43, .016, 1 / 26));

    // ---- the path, winding up from the foot of the screen to the crest of the plateau ----
    const pathPts = [[.07, 1.04], [.1, .955], [.2, .925], [.32, .905], [.39, .855], [.33, .8], [.22, .768], [.29, .728], [.41, .695], [.49, .66], [.53, .638], [.52, .624]]
      .map(([fx, fy]) => [fx * W, fy * H]);
    const pathWidth = y => (3 + 27 * Math.pow(clamp((y - H * .6) / (H * .42)), 1.3)) * U;
    const path = k.ribbon(pathPts, pathWidth);
    const nearPath = (x, y, gap) => path.line.some(([px, py]) => Math.abs(px - x) < pathWidth(py) / 2 + gap && Math.abs(py - y) < gap * .6);

    // ---- colours ----
    const grassAt = (x, y, P, lit) => {
      const t = tone(x * .004 / U, y * .008 / U);
      let c = mix(P.c.grassDark, P.c.grass, smooth(.25, .7, t));
      return mix(c, P.c.grassLit, lit * smooth(.5, .85, tone(x * .01 / U + 7, y * .02 / U)));
    };
    const massifSlope = slopeOf(massifTop);
    const massifCol = (x, y, P) => {
      const d = clamp((y - massifTop(x)) / (H * .16));
      let c = mix(grassAt(x, y, P, .3), P.c.grassDark, d * .35);
      const streak = smooth(.56, .72, tone(x * .035 / U, y * .004 / U + 3)) * (1 - d * .6);   // scree running down the slopes
      c = mix(c, P.c.scree, streak * .85 + smooth(.6, .78, x / W) * .25);
      c = litBy(c, P, massifSlope(x));
      return mix(c, P.c.haze, .14);                                                     // a little air in front of it
    };
    const cliffCol = (x, y, P) => {
      const gully = smooth(.4, .8, tone(x * .05 / U, y * .006 / U + 11));
      let c = mix(P.c.rock, P.c.rockShadow, gully * .7);
      c = mix(c, P.c.rust, smooth(.66, .8, tone(x * .02 / U + 5, y * .003 / U)) * .55);   // iron stains
      c = mix(c, P.c.grassDark, smooth(.68, .8, tone(x * .012 / U + 2, y * .04 / U)) * .6); // grassy ledges
      c = mix(c, P.c.pine, smooth(H * .62, H * .72, y) * .5);
      return mix(litBy(c, P, (x - W * .78) / W * 3), P.c.haze, .12);
    };
    const pineCol = (top, lift = .35) => (x, y, P) => {
      const t = tone(x * .02 / U, y * .03 / U);
      let c = mix(P.c.pine, P.c.pineLit, smooth(.45, .8, t) * .6);
      return mix(c, P.c.pineLit, (1 - smooth(0, 14 * U, y - top(x))) * lift);         // sun along the top
    };
    const fall = f => (x) => { const s = slopeOf(f)(x); return Math.atan(s) + (s >= 0 ? .5 : -.5); };

    const parts = [];
    parts.push(k.band({ id: 'haze', top: hazeTop, col: (x, y, P) => mix(P.c.haze, P.skyBot, .35), hint: { dir: 'level', a: .1 } }));
    const massif = k.band({
      id: 'massif', top: massifTop, col: massifCol, hint: { dir: fall(massifTop), len: [40, 120], w: [10, 26], a: .13, edge: .02 },
      detail(D, P) {
        const R = D.R, pick = R();
        if (pick < .5) {                                 // the Fischerhütte on the Kaiserstein
          let hx = W * .6; for (let x = W * .6; x < W * .72; x += 2) if (massifTop(x) < massifTop(hx)) hx = x;
          hx -= 14 * U;
          const hy = massifTop(hx) + 2 * U, wall = mix(P.c.wall, [255, 255, 255], .25);
          D.line([[hx - 9 * U, hy - 3 * U], [hx + 9 * U, hy - 3 * U]], wall, 6 * U, .8);
          D.line([[hx - 11 * U, hy - 6 * U], [hx, hy - 11 * U], [hx + 11 * U, hy - 6 * U]], mix(P.c.roof, [0, 0, 0], .3), 2 * U, .8);
          if (D.night) D.light(hx + 3 * U, hy - 3 * U, 2.5 * U);
        } else {                                                // the last of the snow, lying in ragged strips in gullies
          const snow = mix(P.c.snow, P.c.scree, .25), [fx, fy, n] = [[.2, .07, 3], [.565, .04, 2], [.7, .06, 3]][(D.R() * 3) | 0];
          for (let i = 0; i < n; i++) {
            const x = W * fx + (D.R() - .3) * 14 * U + i * 7 * U, y = massifTop(W * fx) + H * fy + i * 4 * U;
            D.clump(x, y, (6 + D.R() * 12) * U, (2 + D.R() * 2.5) * U, snow, .45);
          }
        }
      },
    });
    parts.push(massif);

    // ---- the summit cross on the Klosterwappen: the mark you see from the plateau ----
    let top = W * .25; for (let x = W * .25; x < W * .4; x += 2) if (massifTop(x) < massifTop(top)) top = x;
    const crH = 26 * U, crW = 2.4 * U, arm = 8 * U, crBase = massifTop(top) + 2 * U, crTop = crBase - crH, armY = crTop + 7 * U;
    parts.push(k.shape({
      id: 'cross', feed: true,
      pts: [[top - crW / 2, crTop], [top + crW / 2, crTop], [top + crW / 2, armY], [top + arm, armY], [top + arm, armY + crW], [top + crW / 2, armY + crW],
        [top + crW / 2, crBase], [top - crW / 2, crBase], [top - crW / 2, armY + crW], [top - arm, armY + crW], [top - arm, armY], [top - crW / 2, armY]],
      col: (x, y, P) => mix(P.c.cowDark, P.sun, x > top ? .12 : 0),
      hint: { dir: 'up', len: [3, 7], w: [1.2, 2.2], a: .7 },
    }));
    parts.push(k.band({ id: 'cliffs', top: cliffTop, col: cliffCol, hint: { dir: 'up', len: [24, 70], w: [7, 16], a: .14, edge: .03 } }));

    // dwarf pine scattered over the meadows, kept clear of the path
    // in little groups strung along the lie of the land, of uneven sizes, as dwarf pine grows
    const clumps = (top, below, n, seed) => {
      const out = [];
      for (let g = 0; g < n * 4 && out.length < n; g++) {
        let x = R() * W;
        const t = top(x), b = below(x);
        if (!(b - t > 14 * U)) continue;
        let y = t + 6 * U + R() * (b - t - 10 * U);
        const size = R(), count = 1 + ((R() * 4) | 0);
        for (let i = 0; i < count && out.length < n; i++) {
          if (!nearPath(x, y, 24 * U) && y > top(x) + 4 * U && y < below(x) - 3 * U) {
            const depth = .6 + smooth(H * .55, H, y);
            out.push({ x, y, w: (10 + size * 34 + R() * 14) * U * depth, h: (4 + size * 6 + R() * 3) * U * depth });
          }
          x += (16 + R() * 26) * U * depth(y); y += (R() - .5) * 6 * U;
        }
      }
      return out;
    };
    const depth = y => .6 + smooth(H * .55, H, y);
    const clumpDetail = list => (D, P) => {
      for (let i = 0; i < 4; i++) {
        const c = list[(D.R() * list.length) | 0];
        if (c) D.clump(c.x, c.y, c.w, c.h, mix(P.c.pine, P.c.pineLit, D.R() * .3), .75);
      }
    };

    const plateauClumps = clumps(plateauTop, x => Math.min(meadowTop(x), knollTop(x)), 34, 51);
    parts.push(k.band({
      id: 'plateau', top: plateauTop, col: (x, y, P) => litBy(grassAt(x, y, P, .6), P, slopeOf(plateauTop)(x)),
      hint: { dir: 'slope', len: [50, 130], w: [12, 28], a: .13 }, detail: clumpDetail(plateauClumps),
    }));
    parts.push(k.band({
      id: 'knoll', top: knollTop, col: pineCol(knollTop),
      hint: { dir: 'level', len: [34, 80], w: [12, 24], a: .2, edge: .02 },
      detail(D, P) {                                             // the knoll is all dwarf pine: show the bushes in it
        for (let i = 0; i < 3; i++) {
          const x = W * (.55 + D.R() * .5), t = knollTop(x), y = t + 8 * U + D.R() * Math.max(0, meadowTop(x) - t - 10 * U);
          if (y < meadowTop(x)) D.clump(x, y, (16 + D.R() * 26) * U, (6 + D.R() * 6) * U, mix(P.c.pine, [0, 0, 0], D.R() * .25), .5);
        }
      },
    }));
    const meadowClumps = clumps(meadowTop, x => Math.min(frontTop(x), bankTop(x)), 26, 53);
    parts.push(k.band({
      id: 'meadow', top: meadowTop, col: (x, y, P) => grassAt(x, y, P, .8),
      hint: { dir: 'slope', len: [50, 140], w: [12, 30], a: .13 }, detail: clumpDetail(meadowClumps),
    }));
    const rocks = Array.from({ length: 10 }, () => [R() * W, (6 + R() * 16) * U]);
    parts.push(k.band({
      id: 'foreground', top: frontTop, col: (x, y, P) => grassAt(x, y, P, 1),
      hint: { dir: 'slope', len: [40, 110], w: [10, 24], a: .14 },
      detail(D, P) {                                             // white limestone in the grass, and flowers
        const [x, s] = rocks[(D.R() * rocks.length) | 0], y = frontTop(x) + 10 * U + D.R() * 20 * U;
        if (!nearPath(x, y, 20 * U)) {
          D.clump(x, y, s * 1.6, s * .7, mix(P.c.scree, [255, 255, 255], .3), .85);
          D.clump(x + s * .2, y + s * .25, s * 1.2, s * .3, P.c.rockShadow, .4);
        }
        for (let i = 0; i < 4; i++) {
          const fx = D.R() * W, fy = frontTop(fx) + 6 * U + D.R() * (H - frontTop(fx));
          D.dab(fx, fy, (1.2 + D.R()) * U, [P.c.flowerA, P.c.flowerB, P.c.flowerC][(D.R() * 3) | 0], .8);
        }
      },
    }));

    // ---- the hut, bottom left ----
    const hx = W * .02, hw = Math.min(W * .2, 230 * U), hb = H * .885, wallH = 46 * U, roofH = 22 * U;
    const shedX = hx + hw + 4 * U, shedW = hw * .45, shedH = 34 * U;
    parts.push(k.shape({
      id: 'hut', pts: k.rect(hx, hb - wallH, hw, wallH), feed: true,
      col: (x, y, P) => mix(P.c.wall, [0, 0, 0], smooth(hb - wallH, hb, y) * .15),
      hint: { dir: 'up', len: [10, 24], w: [4, 9], a: .3 },
      detail(D, P) {                                             // windows, lit at night; a chimney
        const n = 5;
        for (let i = 0; i < n; i++) {
          const wx = hx + hw * (.12 + i * .17), wy = hb - wallH * .62;
          if (D.night) D.light(wx + 6 * U, wy + 6 * U, 3.5 * U);
          else D.clump(wx + 6 * U, wy + 6 * U, 9 * U, 9 * U, mix(P.c.window, P.skyTop, .35), .45);
        }
        const cx = hx + hw * .3;
        D.line([[cx, hb - wallH - roofH * .5], [cx, hb - wallH - roofH - 10 * U]], mix(P.c.wall, [0, 0, 0], .3), 6 * U, .75);
      },
    }));
    parts.push(k.shape({
      id: 'hut-roof', pts: [[hx - 8 * U, hb - wallH + 2 * U], [hx + hw * .18, hb - wallH - roofH], [hx + hw * .82, hb - wallH - roofH], [hx + hw + 8 * U, hb - wallH + 2 * U]],
      feed: true, col: (x, y, P) => mix(P.c.roof, P.sun, smooth(hb - wallH - roofH, hb - wallH, y) * .15),
      hint: { dir: 'level', len: [14, 30], w: [4, 8], a: .3 },
    }));
    parts.push(k.shape({
      id: 'shed', pts: [[shedX, hb - shedH], [shedX + shedW, hb - shedH - 6 * U], [shedX + shedW, hb], [shedX, hb]], feed: true,
      col: (x, y, P) => mix(P.c.shed, [0, 0, 0], smooth(hb - shedH, hb, y) * .15),
      hint: { dir: 'up', len: [10, 22], w: [4, 8], a: .3 },
      detail(D, P) {                                             // a fence running off to the right
        const fy = hb + 4 * U, x0 = shedX + shedW + 6 * U, x1 = Math.min(W * .3, x0 + 120 * U), col = mix(P.c.shed, [0, 0, 0], .2);
        D.line([[x0, fy - 9 * U], [x1, fy - 12 * U]], col, 1.2 * U, .6);
        for (let x = x0; x <= x1; x += 18 * U) D.line([[x, fy], [x, fy - 14 * U]], col, 1.4 * U, .65);
      },
    }));

    // ---- dwarf pine in front ----
    parts.push(k.band({
      id: 'bank', top: bankTop, col: pineCol(bankTop, .45), hint: { dir: 'level', len: [34, 90], w: [12, 26], a: .2, edge: .03 },
      detail(D, P) {
        for (let i = 0; i < 3; i++) {
          const x = W * (.56 + D.R() * .46), t = bankTop(x), y = t + 10 * U + D.R() * (H - t);
          if (!nearPath(x, y, 30 * U)) D.clump(x, y, (20 + D.R() * 34) * U, (7 + D.R() * 8) * U, mix(P.c.pine, [0, 0, 0], D.R() * .3), .45);
        }
      },
    }));
    const bx = W * .5, by = H * .885;
    parts.push(k.shape({
      id: 'bush', pts: k.deform(k.circle(bx, by, 60 * U, 24 * U, 14).map(([x, y]) => [x, Math.min(y, by + 14 * U)]), 2, .12, R),
      under: true, feed: true, col: pineCol(x => by - 24 * U, .4), hint: { dir: 'level', len: [18, 40], w: [8, 14], a: .25 },
    }));

    // the path goes in front of the pines: it is cut through them
    parts.push(k.shape({
      id: 'path', pts: path.pts, feed: true,
      col: (x, y, P) => mix(P.c.path, P.c.grassDark, tone(x * .05 / U, y * .05 / U) * .2),
      hint: { dir: 'level', len: [8, 22], w: [3, 7], a: .3 },
    }));

    // ---- cows and choughs: part of the painting, moving now and then ----
    const movers = [];
    const cowSpots = [[.24, .665], [.31, .684], [.12, .652], [.43, .79], [.27, .805], [.7, .745], [.16, .69]];
    for (const [fx, fy] of cowSpots) movers.push(cow(fx * W, fy * H, R));
    for (const [fx, fy, n] of [[.17, .2, 2], [.85, .26, 3]]) {
      for (let i = 0; i < n; i++) movers.push(chough(fx * W, fy * H, R));
    }
    return { parts, movers, sun: { fx: .84, fy: .2 } };

    // colour for a piece of an animal: lit along the top, shaded underneath, a little uneven
    function hide(base, cool) {
      return function (x, y, P) {
        const t = clamp((y - this.y0) / ((this.y1 - this.y0) || 1));
        let c = base(P);
        c = mix(c, P.sun, .22 * (1 - t) * (1 - t));
        c = mix(c, cool ? mix(P.skyTop, [0, 0, 0], .35) : [0, 0, 0], (cool ? .32 : .28) * Math.pow(t, 1.5));
        return mix(c, [0, 0, 0], (tone(x * .3 / U, y * .3 / U) - .5) * .12);
      };
    }

    /* -- a cow: grazes, looks up now and then, wanders a few steps -- */
    function cow(x0, y0, R) {
      const me = {
        kind: 'cow', x: x0, y: y0, home: x0, dir: R() < .5 ? -1 : 1,
        state: 'graze', t: 5 + R() * 30, head: 1, hops: 0, hopT: 0,
        init(S) {                                               // settle onto open meadow, clear of the path
          me.S = S;
          if (!me.clear(me.x)) {                                 // look for the nearest clear patch of meadow
            let best = null;
            for (let y = H * .6; y < H * .9; y += 6 * U) for (let x = W * .03; x < W * .97; x += 10 * U) {
              me.y = y;
              if (me.clear(x)) { const d = Math.hypot(x - x0, y - y0); if (!best || d < best[2]) best = [x, y, d]; }
            }
            if (best) { me.x = best[0]; me.y = best[1]; } else { me.x = x0; me.y = y0; me.hidden = true; }
          }
          me.home = me.x;
        },
        size: () => (28 + 34 * smooth(H * .6, H * .9, me.y)) * U,
        clear(x) {                                              // open meadow under the whole cow?
          const s = me.size(), at = (px, py) => me.S.regionAt(px, py, true);
          const ok = y => [-.6, -.3, 0, .3, .6].every(u => { const id = at(x + u * s, y).id; return id === 'plateau' || id === 'meadow'; });
          return ok(me.y + 1) && ok(me.y + 8 * U) && ok(me.y + 16 * U) && ok(me.y - s * .2) && ok(me.y - s * .45);
        },
        // mostly it just stands and grazes; now and then it looks up, and once in a while takes a step or two
        update(dt) {
          if ((me.t -= dt) > 0) return;
          const r = Math.random();
          if (me.head === 0 || r < .75) { me.head = 1; me.t = 15 + Math.random() * 25; }          // back to grazing
          else if (r < .93) { me.head = 0; me.t = 6 + Math.random() * 6; }                         // look up a while
          else {                                                                                   // a step
            if (Math.abs(me.x - me.home) > 20 * U) me.dir = me.x > me.home ? -1 : 1;
            const nx = me.x + me.dir * 5 * U;
            if (me.S && me.clear(nx)) me.x = nx; else me.dir *= -1;
            me.t = 3 + Math.random() * 4;
          }
        },
        key: () => me.hidden ? 'hidden' : `${Math.round(me.x)}|${me.dir}|${me.head}`,
        shapes() {
          if (me.hidden) return [];
          const s = me.size(), d = me.dir, h = me.head;
          const at = pts => pts.map(([u, v]) => [me.x + d * u * s, me.y + v * s]);
          const brown = hide(P => P.c.cowBrown), white = hide(P => P.c.cowWhite, true);
          const loose = { len: [8, 16], w: [4, 7], a: .45 }, small = { len: [5, 10], w: [3, 5], a: .5 }, legs = { dir: 'up', len: [5, 9], w: [2, 3], a: .5 };
          const ground = function (x, y, P) {                     // its shadow: the grass beneath, darker
            const r = me.S.regionAt(x, y, true);
            return mix(me.S.colourAt(r, x, y, P), [0, 0, 0], .28);
          };
          // the head, drawn looking forward; to graze it swings down until the muzzle is in the grass
          const lookHead = [[.44, -.66], [.52, -.71], [.6, -.7], [.7, -.61], [.73, -.55], [.67, -.52], [.55, -.55], [.45, -.56]];
          const piv = [.44, -.6], ang = 1.3;
          const swing = ([u, v]) => { const x = u - piv[0], y = v - piv[1]; return [piv[0] + x * Math.cos(ang) - y * Math.sin(ang), piv[1] + x * Math.sin(ang) + y * Math.cos(ang)]; };
          const drop = h ? -.02 - Math.max(...lookHead.map(p => swing(p)[1])) : 0;
          const pose = p => { if (!h) return p; const q = swing(p); return [q[0] + .04, q[1] + drop]; };
          const head = lookHead.map(pose);
          const neck = [[.28, -.6], pose([.44, -.66]), pose([.47, -.56]), [.36, -.36]];
          const ear = [[.48, -.68], [.4, -.73], [.47, -.65]].map(pose);
          const muzzle = [[.66, -.59], [.715, -.6], [.735, -.55], [.68, -.525]].map(pose);
          const legCol = hide(P => mix(P.c.cowWhite, P.c.cowBrown, .35), true);
          return [
            { id: 'shadow', pts: at(Array.from({ length: 10 }, (_, i) => [Math.cos(i / 10 * Math.PI * 2) * .48, .01 + Math.sin(i / 10 * Math.PI * 2) * .05])), col: ground, hint: { len: [10, 20], w: [3, 6], a: .3 } },
            ...[-.38, -.27, .25, .35].map((u, i) => ({ id: 'leg' + i, pts: at([[u - .04, -.32], [u + .04, -.32], [u + .03, 0], [u - .03, 0]]), col: legCol, hint: legs })),
            { id: 'body', pts: at(rounded([[-.48, -.56], [-.1, -.63], [.3, -.6], [.44, -.48], [.38, -.3], [0, -.26], [-.46, -.3]])), col: brown, hint: loose },
            { id: 'belly', pts: at(rounded([[-.4, -.36], [0, -.4], [.32, -.36], [.3, -.29], [0, -.27], [-.38, -.3]])), col: white, hint: small },
            { id: 'neck', pts: at(neck), col: brown, hint: small },
            { id: 'head', pts: at(rounded(head)), col: white, hint: { len: [3, 7], w: [2, 3.5], a: .5 } },
            { id: 'ear', pts: at(ear), col: brown, hint: { len: [2, 4], w: [1, 2], a: .7 } },
            { id: 'muzzle', pts: at(muzzle), col: hide(P => mix(P.c.cowWhite, [150, 110, 105], .45)), hint: { len: [2, 4], w: [1, 2], a: .7 } },
          ];
        },
      };
      return me;
    }

    /* -- an alpine chough, circling in a loose group -- */
    function chough(gx, gy, R) {
      const cx = gx + (R() - .5) * 30 * U;
      const me = {
        kind: 'bird', cx, cy: gy + (R() - .5) * 24 * U, a: R() * Math.PI * 2, r: (22 + R() * 34) * U, w: (.06 + R() * .06) * (R() < .5 ? -1 : 1),
        s: (8 + R() * 5) * U, flap: 0, t: 0,
        init(S) { me.S = S; },
        pos: () => [me.cx + Math.cos(me.a) * me.r * 1.35, me.cy + Math.sin(me.a) * me.r * .5],
        update(dt) {
          me.t += dt; me.a += me.w * dt;
        },
        depth: () => -1e6,
        key() {
          if (me.night()) return 'roosting';
          const [x, y] = me.pos();
          return `${Math.round(x / 2)}|${Math.round(y / 2)}`;
        },
        night: () => me.S && me.S.night,
        shapes() {
          if (me.night()) return [];
          const [x, y] = me.pos(), s = me.s, f = 0, tilt = Math.cos(me.a) * .1;
          const pt = (u, v) => [x + u * s, y + (v + u * tilt) * s];
          return [{
            id: 'wings', pts: [pt(-1, -.15 + f), pt(-.45, -.13), pt(-.12, -.06), pt(0, -.1), pt(.12, -.06), pt(.45, -.13), pt(1, -.15 + f), pt(.45, 0), pt(.12, .06), pt(0, .2), pt(-.12, .06), pt(-.45, 0)],
            col: function (px, py, P) { return mix(P.c.bird, P.skyTop, .08); }, hint: { len: [3, 8], w: [1.5, 3], a: .75 },
          }];
        },
      };
      return me;
    }
  },
});
})();
