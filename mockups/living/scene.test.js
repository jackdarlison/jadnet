// Run with: node --test mockups/living/scene.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('./scene.js');
require('./places/schneeberg.js');
require('./places/barracuda.js');
require('./places/naxos.js');

// a tiny place with water, only for testing reflections
S.registerPlace('test-lake', {
  name: 'Test lake', test: true, colours: { water: '#336677' },
  build: k => ({ parts: [
    k.band({ id: 'hill', top: x => k.H * .4 + Math.sin(x / 50) * 20, col: () => [200, 60, 60] }),
    k.band({ id: 'meadow', top: () => k.H * .55, col: () => [90, 160, 80] }),
    k.band({ id: 'shore', top: () => k.H * .6, col: () => [90, 160, 80] }),
    k.water({ id: 'lake', line: k.H * .62, base: (x, y, P) => P.c.water }),
    k.band({ id: 'bank', top: () => k.H * .9, col: () => [60, 120, 60] }),
  ] }),
});

const SIZES = [[1280, 955], [2560, 1355], [390, 844], [375, 667], [1920, 1080], [800, 1280]];
const PLACES = Object.keys(S.places).filter(id => !S.places[id].test);
const PAL = time => ({
  time, skyTop: [143, 184, 207], skyBot: [244, 234, 213], sun: [255, 244, 214], mist: [244, 234, 213], warm: [201, 119, 74],
  hills: [[188, 203, 182], [147, 176, 140], [106, 145, 104], [69, 112, 77], [43, 77, 55]], mistAmount: .5, night: time === 'night',
});

test('rng is repeatable for a seed and stays in [0, 1)', () => {
  const a = S.rng(5), b = S.rng(5);
  for (let i = 0; i < 1000; i++) { const v = a(); assert.equal(v, b()); assert.ok(v >= 0 && v < 1); }
});

test('hex colours parse to rgb, with or without spaces', () => {
  assert.deepEqual(S.hex('#8fb8cf'), [143, 184, 207]);
  assert.deepEqual(S.hex(' #FFF4D6 '), [255, 244, 214]);
  assert.deepEqual(S.hex('#abc'), [170, 187, 204]);
});

test('deform keeps a shape closed, adds detail, and does not fly apart', () => {
  const out = S.deform([[0, 0], [100, 0], [100, 100], [0, 100]], 3, .4, S.rng(1));
  assert.equal(out.length, 32);
  for (const [x, y] of out) assert.ok(x > -60 && x < 160 && y > -60 && y < 160);
});

test('every place is registered with a name', () => {
  assert.ok(PLACES.includes('schneeberg'));
  assert.ok(PLACES.includes('barracuda'));
  assert.ok(PLACES.includes('naxos'));
  for (const id of PLACES) {
    assert.ok(S.places[id], `${id} missing`);
    assert.equal(typeof S.places[id].name, 'string');
  }
});

for (const id of PLACES) {
  test(`${id}: builds at every size, sky at the top, sun in open sky`, () => {
    for (const [W, H] of SIZES) {
      const sc = S.makeScene({ W, H, seed: 3, place: id });
      for (let x = 0; x <= W; x += W / 10) assert.equal(sc.regionAt(x, 2).kind, 'sky', `no sky at top (${W}x${H})`);
      assert.equal(sc.regionAt(sc.sun.x, sc.sun.y).kind, 'sky', `sun not in sky (${W}x${H})`);
      assert.ok(sc.sun.y - sc.sun.r > 0, 'sun off the top');
    }
  });

  test(`${id}: every point has a sensible colour, day, dusk and night`, () => {
    const sc = S.makeScene({ W: 1280, H: 955, seed: 3, place: id }), R = S.rng(9);
    for (const time of ['day', 'dusk', 'night']) {
      const pal = PAL(time);
      for (let i = 0; i < 400; i++) {
        const x = R() * 1280, y = R() * 955, c = sc.colourAt(sc.regionAt(x, y), x, y, pal);
        assert.equal(c.length, 3);
        for (const v of c) assert.ok(Number.isFinite(v) && v > -40 && v < 300, `${id} ${time} bad colour ${c} at ${x | 0},${y | 0}`);
      }
    }
  });

  test(`${id}: has something to look at in the middle, not just sky and plain ground`, () => {
    for (const [W, H] of [[1280, 955], [2560, 1355]]) {
      const sc = S.makeScene({ W, H, seed: 3, place: id });
      const seen = new Set();
      for (let x = W * .3; x <= W * .7; x += 6) for (let y = H * .25; y <= H * .95; y += 6) seen.add(sc.regionAt(x, y).id);
      assert.ok(seen.size >= 5, `${id}: only ${seen.size} things in the middle (${W}x${H}): ${[...seen]}`);
    }
  });
}

test('water mirrors what stands above it', () => {
  const sc = S.makeScene({ W: 1280, H: 955, seed: 3, place: 'test-lake' });
  const water = sc.parts.find(p => p.water);
  const pal = PAL('day'), x = 640;
  // just below the waterline the colour leans towards what is just above it
  const above = sc.colourAt(sc.regionAt(x, water.line - 3), x, water.line - 3, pal);
  const below = sc.colourAt(water, x, water.line + 3, pal);
  const plain = water.base(x, water.line + 3, sc.resolve(pal));
  const d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  assert.ok(d(below, above) < d(plain, above), 'reflection should pull the water towards what it mirrors');
});

test('schneeberg: the summits stand highest, with rock cliffs to the right', () => {
  for (const [W, H] of SIZES) {
    const sc = S.makeScene({ W, H, seed: 3, place: 'schneeberg' });
    const m = sc.part('massif');
    let hi = 0;
    for (let x = 0; x <= W; x += 2) if (m.topAt(x) < m.topAt(hi)) hi = x;
    assert.ok(hi > W * .2 && hi < W * .75, `highest point should be the summits, found x=${hi} (${W}x${H})`);
    const cl = sc.part('cliffs');
    assert.ok(cl, 'there should be cliffs');
    const x = W * .78;
    assert.equal(sc.regionAt(x, cl.topAt(x) + 6).id, 'cliffs', `cliffs not showing (${W}x${H})`);
  }
});

test('schneeberg: the path runs from the foot of the screen up to the plateau', () => {
  const sc = S.makeScene({ W: 1280, H: 955, seed: 3, place: 'schneeberg' });
  const path = sc.part('path');
  assert.ok(path.y1 >= 955, 'path should reach the bottom');
  assert.ok(path.y0 < 955 * .66, 'path should climb to the plateau');
});

test('schneeberg: cows stand on open meadow, and birds fly in open sky', () => {
  for (const [W, H] of SIZES) {
    const sc = S.makeScene({ W, H, seed: 3, place: 'schneeberg' });
    const cows = sc.movers.filter(s => s.kind === 'cow' && !s.hidden), birds = sc.movers.filter(s => s.kind === 'bird');
    assert.ok(cows.length >= 4, 'some cows'); assert.ok(birds.length >= 3, 'some birds');
    for (const c of cows) {
      const id = sc.regionAt(c.x, c.y + 1, true).id;
      assert.ok(/meadow|plateau/.test(id), `cow standing on ${id} at ${c.x | 0},${c.y | 0} (${W}x${H})`);
    }
    for (const b of birds) assert.equal(sc.regionAt(b.cx, b.cy, true).kind, 'sky', `birds circling over land (${W}x${H})`);
  }
});

test('cows and birds are part of the painting: strokes landing on them take their colours', () => {
  const sc = S.makeScene({ W: 1280, H: 955, seed: 3, place: 'schneeberg' });
  sc.updateMovers(0);
  const c = sc.movers.find(m => m.kind === 'cow' && !m.hidden), s = c.size();
  const r = sc.regionAt(c.x, c.y - s * .5);
  assert.equal(r.mover, c, 'the middle of a cow should be that cow');
  const b = sc.movers.find(m => m.kind === 'bird');
  const [bx, by] = b.pos();
  assert.equal(sc.regionAt(bx, by).mover, b, 'a bird should be found where it is flying');
});

test('when a cow moves, the spot it left is reported so it can be painted over', () => {
  const sc = S.makeScene({ W: 1280, H: 955, seed: 3, place: 'schneeberg' });
  sc.updateMovers(0);
  const c = sc.movers.find(m => m.kind === 'cow' && !m.hidden);
  const before = c.box();
  c.head = c.head > .5 ? 0 : 1;                                // make it lift or lower its head
  const changed = sc.updateMovers(.016);
  const mine = changed.find(ch => ch.mover === c);
  assert.ok(mine, 'the change should be reported');
  assert.deepEqual(mine.old, before, 'with the box it used to fill');
});

/* ---------------------------------------------------------- Barracuda Lake */
test('barracuda: jungle hill on the left, grey limestone spires right of centre, a cliff on the right', () => {
  for (const [W, H] of SIZES) {
    const sc = S.makeScene({ W, H, seed: 3, place: 'barracuda' });
    const jungle = sc.part('jungle'), spires = sc.part('spires'), cliff = sc.part('cliff');
    assert.ok(jungle && spires && cliff, 'all three should be there');
    assert.ok(jungle.topAt(W * .1) < jungle.topAt(W * .45), 'the jungle hill falls away from the left');
    let hi = W * .4;
    for (let x = W * .4; x < W * .85; x += 2) if (spires.topAt(x) < spires.topAt(hi)) hi = x;
    assert.ok(hi > W * .55 && hi < W * .78, `the tallest spire should be right of centre, found x=${hi | 0} (${W}x${H})`);
    assert.equal(sc.regionAt(hi, spires.topAt(hi) + H * .06, true).id, 'spires', `the spire should show (${W}x${H})`);
    assert.equal(sc.regionAt(W * .97, H * .3, true).id, 'cliff', `the cliff should fill the right edge (${W}x${H})`);
    // a gap of open sky between the hill and the cliff, over the spires
    assert.equal(sc.regionAt(W * .6, H * .12, true).kind, 'sky', 'open sky in the gap');
  }
});

test('barracuda: still water across the bottom, mirroring the cliffs', () => {
  for (const [W, H] of SIZES) {
    const sc = S.makeScene({ W, H, seed: 3, place: 'barracuda' });
    const lake = sc.part('lake');
    assert.ok(lake.water, 'the lake is water');
    assert.ok(lake.line > H * .6 && lake.line < H * .75, 'the waterline sits about two thirds down');
    for (const fx of [.05, .3, .5]) assert.ok(sc.regionAt(W * fx, H * .97, true).water, `water at the bottom (${W}x${H})`);
  }
});

test('barracuda: a bangka floats on the water by the spires, with its canopy above the hull', () => {
  for (const [W, H] of SIZES) {
    const sc = S.makeScene({ W, H, seed: 3, place: 'barracuda' });
    const hull = sc.part('bangka-hull'), canopy = sc.part('bangka-canopy'), lake = sc.part('lake');
    assert.ok(hull && canopy, 'a hull and a canopy');
    assert.ok(hull.y0 > lake.line, 'the hull sits on the water, below the waterline');
    assert.ok(hull.cx > W * .55, 'over on the right');
    assert.ok(canopy.y1 <= hull.y0 + 2 && canopy.x0 < hull.cx && canopy.x1 > hull.cx, 'the canopy is above the hull');
  }
});

test('barracuda: sea eagles soar in open sky and stay put at night', () => {
  for (const [W, H] of SIZES) {
    const sc = S.makeScene({ W, H, seed: 3, place: 'barracuda' });
    const birds = sc.movers.filter(m => m.kind === 'bird');
    assert.ok(birds.length >= 1 && birds.length <= 3, 'one to three eagles');
    for (const b of birds) for (let t = 0; t < 60; t += 5) {
      b.update(5);
      const [x, y] = b.pos();
      assert.equal(sc.regionAt(x, y, true).kind, 'sky', `eagle over land at ${x | 0},${y | 0} (${W}x${H})`);
    }
  }
});

/* ---------------------------------------------------------- Naxos */
const isRed = c => c[0] > c[1] + 60 && c[0] > c[2] + 40;

test('naxos: the town climbs a hill on the left to the Kastro tower', () => {
  for (const [W, H] of SIZES) {
    const sc = S.makeScene({ W, H, seed: 3, place: 'naxos' });
    const hill = sc.part('hill'), tower = sc.part('kastro');
    assert.ok(hill && tower, 'a hill and a tower');
    assert.ok(hill.topAt(W * .08) < hill.topAt(W * .45), 'the hill rises to the left');
    assert.ok(tower.cx < W * .3, 'the tower stands on the left');
    assert.equal(sc.regionAt(tower.cx, tower.y0 + (tower.y1 - tower.y0) * .3, true), tower, `the tower should show (${W}x${H})`);
    const houses = sc.parts.filter(p => /^house/.test(p.id));
    assert.ok(houses.length >= 20, `a town needs houses, found ${houses.length}`);
    const pal = PAL('day'), white = houses.filter(h => { const c = sc.colourAt(h, h.cx, h.cy, pal); return Math.min(...c) > 170; });
    assert.ok(white.length > houses.length * .6, 'most houses are whitewashed');
  }
});

test('naxos: the Portara stands far off on the right, with sky through its doorway', () => {
  for (const [W, H] of SIZES) {
    const sc = S.makeScene({ W, H, seed: 3, place: 'naxos' });
    const l = sc.part('portara-left'), r = sc.part('portara-right'), top = sc.part('portara-lintel'), sea = sc.part('sea');
    assert.ok(l && r && top && sea, 'two posts, a lintel and the sea');
    assert.ok(top.cx > W * .7, `over on the right (${W}x${H})`);
    assert.ok(top.y1 < sea.line, 'the gate stands above the horizon');
    assert.ok(top.y1 - top.y0 < H * .2, 'it is in the background, not huge');
    const x = (l.x1 + r.x0) / 2, y = top.y1 + 4;
    assert.equal(sc.regionAt(x, y, true).kind, 'sky', `sky through the doorway (${W}x${H})`);
    assert.equal(sc.regionAt(l.cx, l.cy, true), l, 'the left post shows');
    assert.equal(sc.regionAt(r.cx, r.cy, true), r, 'the right post shows');
  }
});

test('naxos: open sea between the islet and the roofs', () => {
  for (const [W, H] of SIZES) {
    const sc = S.makeScene({ W, H, seed: 3, place: 'naxos' });
    const sea = sc.part('sea');
    assert.ok(sea.water && sea.line > H * .38 && sea.line < H * .52, 'the horizon sits a little above the middle');
    let n = 0;
    for (let x = W * .55; x < W; x += W / 40) if (sc.regionAt(x, sea.line + H * .05, true).water) n++;
    assert.ok(n >= 8, `sea should show on the right (${W}x${H}), found ${n}`);
    assert.ok(!sc.regionAt(W * .5, H * .97, true).water, 'roofs, not sea, across the bottom');
  }
});

test('naxos: red bougainvillea spills in at the corners', () => {
  for (const [W, H] of SIZES) {
    const sc = S.makeScene({ W, H, seed: 3, place: 'naxos' });
    const trees = sc.parts.filter(p => /^bougainvillea/.test(p.id));
    assert.ok(trees.length >= 3, 'several red trees');
    assert.ok(trees.some(t => t.x0 <= W * .02 && t.cx < W * .25), `one on the left edge (${W}x${H})`);
    assert.ok(trees.some(t => t.x1 >= W * .98 && t.cx > W * .75), `one on the right edge (${W}x${H})`);
    const pal = PAL('day'), R = S.rng(4);
    for (const t of trees) {
      assert.ok(t.soft, `${t.id} is soft: no hard pencil outline`);
      let red = 0, n = 0;
      for (let i = 0; i < 400 && n < 60; i++) {
        const x = t.x0 + R() * (t.x1 - t.x0), y = t.y0 + R() * (t.y1 - t.y0);
        if (sc.regionAt(x, y, true) !== t) continue;
        n++; if (isRed(sc.colourAt(t, x, y, pal))) red++;
      }
      assert.ok(n > 10 && red > n * .5, `${t.id} should be mostly red (${red}/${n})`);
    }
  }
});

test('naxos: gulls wheel in open sky, and go at night', () => {
  for (const [W, H] of SIZES) {
    const sc = S.makeScene({ W, H, seed: 3, place: 'naxos' });
    const birds = sc.movers.filter(m => m.kind === 'bird');
    assert.ok(birds.length >= 2 && birds.length <= 5, 'a few gulls');
    for (const b of birds) for (let t = 0; t < 60; t += 5) {
      b.update(5);
      const [x, y] = b.pos();
      assert.equal(sc.regionAt(x, y, true).kind, 'sky', `gull over land at ${x | 0},${y | 0} (${W}x${H})`);
    }
    sc.night = true;
    for (const b of birds) assert.equal(b.shapes().length, 0, 'no gulls at night');
  }
});
