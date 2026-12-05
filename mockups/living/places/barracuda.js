/* ------------------------------------------------------------------ *
 *  Barracuda Lake, Coron Island, Palawan: the cove at the foot of the
 *  karst, where the bangkas tie up before the climb over the rocks.
 *
 *  On the left a steep hill of limestone smothered in jungle, falling
 *  away to the middle; right of centre a cluster of sharp grey karst
 *  spires, fluted by the rain and tufted with green; on the right a
 *  sheer cliff hung with trees.  Between them a gap of grey-blue sky
 *  and heaped cloud.  Below, still dark green water that mirrors it
 *  all, and a white outrigger bangka moored by the spires, its stove
 *  sending up a thread of smoke.  A sea eagle or two turns overhead.
 * ------------------------------------------------------------------ */
(function () {
'use strict';
const Scene = typeof module !== 'undefined' && module.exports ? require('../scene.js') : window.Scene;

Scene.registerPlace('barracuda', {
  name: 'Barracuda Lake',
  sky: { day: { top: '#6f90b0', bot: '#e6e5de' } },
  colours: {
    jungleDark: '#24452a', jungle: '#3f6f2f', jungleLit: '#7fa83f', canopy: '#5d8c34',
    ridge: '#6d8a72', stone: '#80878a', stoneLit: '#c3c5c0', stoneDark: '#394044', moss: '#56783a',
    cliff: '#5e6461', lakeTop: '#2c5646', lakeDeep: '#0f3436', glint: '#c9d6d6',
    hull: '#eeeee8', hullShade: '#a9b2b8', stripe: '#2f5d9a', cabin: '#4e5864', awning: '#f1efe6',
    bamboo: '#5a4a38', smoke: '#e4e6e6', eagle: '#3b3029', eagleWhite: '#f2f0ea',
  },

  build(k) {
    const { W, H, U, R, mix, smooth, clamp, tone } = k;
    const rough = (seed, amp, freq) => { const n = k.noise1(seed); return x => (k.fbm1(n, x * freq / U, 3) - .5) * amp * H; };
    // tree crowns along a skyline: little rounded bumps
    const crowns = (seed, amp, size) => { const n = k.noise1(seed); return x => -Math.abs(Math.sin(x / (size * U) + n(x / (size * 3 * U)) * 4)) * amp * U; };
    // sharp karst teeth: ridged noise, plus a few spikes [fx, height, width]
    const teeth = (seed, amp, size, spikes = []) => {
      const n = k.noise1(seed), span = Math.max(W, 900 * U);
      return x => {
        let y = -Math.pow(1 - Math.abs(2 * k.fbm1(n, x / (size * U), 4) - 1), 2) * amp * H;
        for (const [fx, h, w] of spikes) y -= H * h * Math.max(0, 1 - Math.abs(x - fx * W) / (w * span));
        return y;
      };
    };
    const floor = H * .035;                                   // keep a strip of sky along the very top
    const sum = (...fs) => x => fs.reduce((s, f) => s + f(x), 0);

    // ---- outlines, as fractions of the screen ----
    const line = H * .69;                                       // the waterline
    const ridgeTop = sum(k.profile([[-.06, .34], [.3, .32], [.45, .3], [.6, .29], [.7, .295], [.8, .28], [.9, .3], [1.06, .33]]), crowns(5, 4, 9), rough(7, .01, 1 / 60));
    const jungleTop = x => Math.max(floor, sum(k.profile([[-.06, -.01], [.07, .05], [.14, .12], [.21, .18], [.29, .2], [.33, .245], [.38, .28], [.44, .31], [.52, .33], [.6, .345], [.7, .37], [.85, .4]]),
      crowns(11, 5, 7), rough(13, .012, 1 / 50))(x));
    const leftRockTop = sum(k.profile([[-.06, .45], [0, .46], [.03, .48], [.055, .55], [.065, .64], [.07, .72]]), teeth(17, .012, 6));
    const spireTop = sum(k.profile([[.405, .74], [.42, .68], [.46, .6], [.5, .54], [.55, .47], [.59, .42], [.63, .385], [.67, .37], [.72, .37], [.77, .375], [.82, .39], [.87, .42], [.92, .46]]),
      teeth(19, .03, 7, [[.53, .03, .012], [.565, .025, .01], [.6, .05, .012], [.645, .06, .015], [.672, .1, .03], [.705, .035, .01], [.718, .05, .012], [.748, .03, .012], [.785, .035, .012]]));
    const cliffTop = x => Math.max(floor, sum(k.profile([[.83, .78], [.845, .52], [.86, .4], [.88, .3], [.9, .22], [.93, .12], [.96, .07], [1, .045], [1.06, .04]]), teeth(23, .02, 5))(x));

    // ---- colours ----
    const jungleCol = (x, y, P) => {
      const t = tone(x * .012 / U, y * .016 / U), crown = tone(x * .05 / U + 3, y * .06 / U);
      let c = mix(P.c.jungleDark, P.c.jungle, smooth(.25, .65, t));
      c = mix(c, P.c.jungleLit, smooth(.55, .85, crown) * .55);                               // sunlit crowns
      c = mix(c, P.c.jungleLit, Math.exp(-(((x / W - .45) / .07) ** 2) - (((y / H - .58) / .08) ** 2)) * .5); // the bright hollow
      c = mix(c, P.c.stone, smooth(.72, .82, tone(x * .03 / U + 9, y * .008 / U)) * .6);     // grey karst showing through
      c = mix(c, P.c.jungleDark, smooth(line - 40 * U, line, y) * .5);                         // shade along the water
      return mix(c, P.c.ridge, (1 - smooth(H * .05, H * .45, y)) * .18);                       // a little air up high
    };
    const stoneCol = (top, lit) => (x, y, P) => {
      const flute = tone(x * .05 / U, y * .004 / U), face = tone(x * .015 / U + 4, y * .01 / U);
      const turn = (top(x + 5 * U) - top(x - 5 * U)) / (10 * U), near = 1 - smooth(0, 90 * U, y - top(x));
      let c = mix(P.c.stone, P.c.stoneLit, smooth(.45, .8, face) * lit * .8);
      c = turn > 0 ? mix(c, P.c.stoneLit, clamp(turn) * near * .6) : mix(c, P.c.stoneDark, clamp(-turn) * near * .55);  // faces to the sun, faces away
      c = mix(c, P.c.stoneDark, smooth(H * .4, line, y) * .25);                                  // darker low down
      c = mix(c, P.c.stoneDark, smooth(.5, .85, flute) * .45);                                 // rain-cut grooves
      c = mix(c, P.c.moss, smooth(.7, .85, tone(x * .04 / U + 12, y * .05 / U)) * .7);         // tufts of green
      c = mix(c, P.c.stoneLit, (1 - smooth(0, 7 * U, line - y)) * .5);                         // pale foot where the tide washes
      return P.night ? mix(c, P.c.stoneDark, .3) : c;                                          // limestone holds less light at night
    };
    const cliffCol = (x, y, P) => {
      const t = tone(x * .02 / U + 20, y * .012 / U);
      let c = mix(P.c.cliff, P.c.stoneDark, smooth(.5, .8, tone(x * .08 / U, y * .006 / U)) * .6);
      c = mix(c, P.c.jungle, smooth(.4, .65, t) * .85);                                       // trees cling all over it
      return mix(c, P.c.jungleLit, smooth(.7, .9, tone(x * .06 / U + 5, y * .06 / U)) * .4);
    };

    const parts = [];
    parts.push(k.band({ id: 'ridge', top: ridgeTop, col: (x, y, P) => mix(P.c.ridge, P.skyBot, .3), hint: { dir: 'level', a: .1, w: [10, 22] } }));
    parts.push(k.band({
      id: 'jungle', top: jungleTop, col: jungleCol, hint: { dir: 'slope', len: [30, 80], w: [10, 22], a: .15, edge: .02 },
      detail(D, P) {                                             // tree crowns, piled up the hill
        for (let i = 0; i < 2; i++) {
          const x = D.R() * W * .62, t = jungleTop(x), y = t + 12 * U + D.R() * (line - t - 20 * U);
          const s = .7 + smooth(0, H, y) * .6, here = jungleCol(x, y, P);
          D.clump(x, y, (26 + D.R() * 30) * U * s, (12 + D.R() * 10) * U * s, mix(here, D.R() < .5 ? P.c.jungleLit : P.c.jungleDark, .25 + D.R() * .3), .4);
        }
      },
    }));
    parts.push(k.band({ id: 'left-rock', top: leftRockTop, col: stoneCol(leftRockTop, .6), hint: { dir: 'up', len: [16, 40], w: [5, 10], a: .2, edge: .03 } }));
    parts.push(k.band({
      id: 'spires', top: spireTop, col: stoneCol(spireTop, 1), hint: { dir: 'up', len: [20, 60], w: [5, 12], a: .17, edge: .04 },
      detail(D, P) {
        const x = W * (.44 + D.R() * .42), t = spireTop(x);
        if (t > line) return;
        if (D.R() < .15) {                                       // a bush in a crack of the rock
          const y = t + 10 * U + D.R() * (line - t - 12 * U);
          D.clump(x, y, (14 + D.R() * 18) * U, (7 + D.R() * 7) * U, mix(mix(P.c.moss, P.c.jungleDark, D.R() * .5), stoneCol(spireTop, 1)(x, y, P), .35), .4);
        } else {                                                 // a dark crevice running down the face
          const y = t + 4 * U, len = (20 + D.R() * 60) * U, pts = [];
          for (let s = 0; s <= 4; s++) pts.push([x + (D.R() - .5) * 3 * U, Math.min(line - 2 * U, y + len * s / 4)]);
          D.line(pts, P.c.stoneDark, (1 + D.R()) * U, .45);
        }
      },
    }));
    parts.push(k.band({
      id: 'cliff', top: cliffTop, col: cliffCol, hint: { dir: 'up', len: [20, 60], w: [6, 14], a: .17, edge: .03 },
      detail(D, P) {                                             // trees hanging off the cliff, thickest along its edge
        if (D.R() < .6) {
          const x = W * (.84 + D.R() * .2), t = cliffTop(x), y = t + 6 * U + D.R() * Math.max(0, line - t - 10 * U);
          D.clump(x, y, (22 + D.R() * 26) * U, (10 + D.R() * 9) * U, mix(cliffCol(x, y, P), D.R() < .5 ? P.c.jungleLit : P.c.jungleDark, .3 + D.R() * .3), .45);
        }
      },
    }));

    // ---- the bangka: placed in its own units, so it keeps its shape on any screen ----
    const L = Math.min(W * .31, 400 * U), u = L / 400, bx = W * .83, by = line + Math.max(H * .065, 34 * u);
    const bp = pts => pts.map(([px, py]) => [bx + px * u, by + py * u]);
    const lakeCol = (x, y, P) => {
      const t = smooth(line, H, y);
      return mix(mix(P.c.lakeTop, P.c.lakeDeep, t), P.c.lakeDeep, (tone(x * .006 / U, y * .03 / U) - .5) * .5);
    };
    parts.push(k.water({
      id: 'lake', line, base: lakeCol, reflect: .6,
      detail(D, P) {                                             // a few ripples catching the sky
        for (let i = 0; i < 3; i++) {
          const y = line + 6 * U + Math.pow(D.R(), .7) * (H - line), x = D.R() * W, l = (8 + D.R() * 30) * U * (1 + (y - line) / H);
          D.line([[x - l / 2, y], [x + l / 2, y + (D.R() - .5) * U]], mix(P.c.glint, P.skyBot, .3), (.8 + D.R() * .8) * U, .35);
        }
      },
    }));
    // the boat's bright reflection, broken up by the ripples
    parts.push(k.shape({
      id: 'bangka-shine', pts: k.deform(bp([[-140, 4], [-40, 6], [90, 4], [184, 2], [150, 30], [40, 40], [-100, 32]]), 3, .18, R), feed: true,
      col: (x, y, P) => mix(mix(P.c.glint, lakeCol(x, y, P), .68 + smooth(by, by + 40 * u, y) * .3), P.c.lakeDeep, smooth(.4, .7, tone(x * .05 / U, y * .3 / U)) * .4),
      hint: { dir: 'level', len: [8, 26], w: [2, 4], a: .22 },
    }));
    const chimney = [bx + 60 * u, by - 62 * u];
    parts.push(k.shape({
      id: 'bangka-cabin', pts: bp([[-140, -64], [122, -64], [126, -14], [-136, -18]]), feed: true,
      col: (x, y, P) => mix(P.c.cabin, P.c.stripe, smooth(.45, .75, tone(x * .012 / U, y * .02 / U)) * .45),
      hint: { dir: 'level', len: [12, 26], w: [6, 11], a: .45 },
      detail(D, P) {                                             // the poles holding up the awning, the stove pipe, a lantern
        const pole = mix(P.c.awning, P.c.cabin, .3);
        for (const px of [-136, -10, 120]) D.line(bp([[px, -64], [px, -16]]), pole, 1.2 * U, .7);
        D.line([chimney, [chimney[0], chimney[1] - 34 * u]], P.c.cabin, 1.6 * U, .8);
        if (D.night) D.light(bx - 70 * u, by - 40 * u, 3 * U);
      },
    }));
    parts.push(k.shape({
      id: 'bangka-canopy', pts: bp([[-150, -80], [132, -80], [150, -64], [-162, -64]]), feed: true,
      col: (x, y, P) => mix(P.c.awning, P.c.hullShade, smooth(by - 80 * u, by - 64 * u, y) * .4),
      hint: { dir: 'level', len: [8, 20], w: [3, 6], a: .35 },
    }));
    parts.push(k.shape({
      id: 'bangka-hull', pts: bp([[-210, -24], [-150, -20], [130, -16], [188, -30], [200, -26], [186, -2], [120, 6], [-120, 4], [-172, -6]]), feed: true,
      col: (x, y, P) => mix(P.c.hull, P.c.hullShade, smooth(by - 20 * u, by + 6 * u, y) * .8),
      hint: { dir: 'level', len: [10, 24], w: [3, 6], a: .35 },
      detail(D, P) {
        D.line(bp([[-200, -20], [-150, -14], [130, -10], [190, -24]]), P.c.stripe, 2 * u + .6 * U, .7);   // the painted band
        // bamboo outriggers: the arms across, and the long float out in front
        D.line(bp([[-150, -18], [-206, -2]]), P.c.bamboo, 1.6 * U, .75);
        D.line(bp([[-50, -14], [-80, 18]]), P.c.bamboo, 1.6 * U, .75);
        D.line(bp([[-238, -10], [-120, 10], [-10, 26]]), P.c.bamboo, 2 * U, .75);
        D.line(bp([[150, -16], [214, -6]]), P.c.bamboo, 1.4 * U, .6);
        // smoke from the stove, rising and drifting left against the rock
        if (!D.night || D.R() < .5) {
          const at = t => [chimney[0] - t * t * 90 * u + Math.sin(t * 6 + D.time * .2) * 8 * u, chimney[1] - 36 * u - t * 240 * u];
          const t0 = D.R() * .8, pts = [0, 1, 2, 3].map(i => at(t0 + i * .07));
          D.line(pts, mix(P.c.smoke, P.skyBot, .3), (5 + t0 * 22) * u, .16 * (1 - t0 * .6));
        }
      },
    }));

    // ---- sea eagles, turning slowly in the gap ----
    const movers = [[.2, .07], [.82, .22]].map(([fx, fy]) => eagle(fx * W, fy * H, R));
    return {
      parts, movers, sun: { fx: .78, fy: .13 },
      clouds: [[.5, .19, 380, 74], [.28, .06, 440, 52], [.72, .06, 320, 44], [1, .2, 280, 46]],
    };

    function eagle(cx, cy, R) {
      const me = {
        kind: 'bird', cx, cy, a: R() * Math.PI * 2, r: (20 + R() * 20) * U, w: (.04 + R() * .03) * (R() < .5 ? -1 : 1), s: (11 + R() * 4) * U,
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
          const [x, y] = me.pos(), s = me.s, tilt = Math.cos(me.a) * .08;
          const pt = (p, q) => [x + p * s, y + (q + p * tilt) * s];
          return [
            {                                                    // broad wings, fingered at the tips, held a little raised
              id: 'wings', pts: [pt(-1, -.22), pt(-.8, -.2), pt(-.4, -.1), pt(-.1, -.06), pt(.1, -.06), pt(.4, -.1), pt(.8, -.2), pt(1, -.22), pt(.85, -.08), pt(.4, .06), pt(.1, .1), pt(0, .22), pt(-.1, .1), pt(-.4, .06), pt(-.85, -.08)],
              col: (px, py, P) => mix(P.c.eagle, P.skyTop, .1), hint: { len: [3, 8], w: [1.5, 3], a: .75 },
            },
            {                                                    // the white head and breast
              id: 'breast', pts: [pt(-.07, -.12), pt(.07, -.12), pt(.07, .1), pt(0, .14), pt(-.07, .1)],
              col: (px, py, P) => mix(P.c.eagleWhite, P.skyBot, .2), hint: { len: [2, 4], w: [1, 2], a: .8 },
            },
          ];
        },
      };
      return me;
    }
  },
});
})();
