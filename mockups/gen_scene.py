"""Generate the painted scene (ridgelines, trees) and paint filters for 2b-painting-styles.html.

Writes between marker comments in the HTML so it can be re-run:
  <!-- PAINT:start --> ... <!-- PAINT:end -->
  <!-- RIDGES:start --> ... <!-- RIDGES:end -->
"""
import math
import random
import re
import urllib.parse
from pathlib import Path

HTML = Path(__file__).with_name("2b-painting-styles.html")
X0, X1, BOTTOM = -80, 1680, 1120


# ---------------------------------------------------------------- shapes
def ridgeline(seed, keys, rough, step=10):
    """Midpoint displacement between key points -> natural silhouette."""
    rnd = random.Random(seed)
    pts = keys[:]
    spread = max(abs(b[1] - a[1]) for a, b in zip(keys, keys[1:])) * 0.5 + 30
    while max(b[0] - a[0] for a, b in zip(pts, pts[1:])) > step:
        nxt = [pts[0]]
        for a, b in zip(pts, pts[1:]):
            mx = (a[0] + b[0]) / 2
            my = (a[1] + b[1]) / 2 + rnd.uniform(-1, 1) * spread * (b[0] - a[0]) / 400
            nxt += [(mx, my), b]
        pts = nxt
        spread *= rough * 1.6
    # light smoothing so it is not spiky at pixel level
    sm = [pts[0]] + [
        (p[0], (q[1] + 2 * p[1] + r[1]) / 4) for q, p, r in zip(pts, pts[1:], pts[2:])
    ] + [pts[-1]]
    return sm


def ridge_path(pts):
    d = "M" + " L".join(f"{x:.0f} {y:.1f}" for x, y in pts)
    return d + f" L{X1} {BOTTOM} L{X0} {BOTTOM}Z"


def pine(rnd, cx, top, h, w):
    """A pine with uneven tiers of branches. Base runs well down so the next hill hides it."""
    tiers = rnd.randint(7, 9)
    left, right = [], []
    for i in range(tiers):
        t = (i + 1) / tiers
        y = top + h * t
        reach = w / 2 * (0.12 + 0.88 * t) * rnd.uniform(0.85, 1.15)
        notch = reach * rnd.uniform(0.2, 0.35)
        droop = h / tiers * rnd.uniform(0.3, 0.6)
        left += [(cx - notch, y - h / tiers * 0.7), (cx - reach, y + droop)]
        right += [(cx + notch, y - h / tiers * 0.75), (cx + reach * rnd.uniform(0.9, 1.1), y + droop)]
    base = top + h + 12  # faded out by the treeFade mask
    pts = ([(cx + rnd.uniform(-2, 2), top)] + right + [(right[-1][0], base), (left[-1][0], base)] + left[::-1])
    return "M" + " L".join(f"{x:.1f} {y:.1f}" for x, y in pts) + "Z"


def scene():
    far = ridgeline(11, [(X0, 560), (150, 470), (330, 400), (470, 300), (560, 360), (700, 330),
                         (860, 440), (1050, 470), (1230, 380), (1330, 330), (1450, 420), (X1, 450)], .52)
    mid = ridgeline(23, [(X0, 610), (300, 570), (620, 590), (900, 540), (1250, 580), (X1, 545)], .5)
    near = ridgeline(37, [(X0, 690), (350, 660), (700, 690), (1000, 655), (1350, 690), (X1, 670)], .5)
    front = ridgeline(41, [(X0, 785), (400, 755), (800, 785), (1150, 750), (X1, 775)], .48)
    fore = ridgeline(53, [(X0, 880), (500, 850), (950, 875), (1300, 845), (X1, 865)], .45)

    rnd = random.Random(7)
    trees_l = [(118, 600, 120, 64), (170, 632, 92, 50), (212, 655, 66, 36)]
    trees_r = [(1385, 585, 135, 72), (1442, 615, 104, 56), (1490, 640, 78, 42), (1532, 660, 56, 30)]
    trees = " ".join(pine(rnd, *t) for t in trees_l + trees_r)

    def mist(y, op=1):
        o = f' opacity="{op}"' if op != 1 else ""
        return f'    <rect x="{X0}" y="{y}" width="{X1 - X0}" height="{BOTTOM - y}" fill="url(#mist)"{o}/>'

    fade = ('    <defs><linearGradient id="treeFadeG" gradientUnits="userSpaceOnUse" x1="0" y1="680" x2="0" y2="740">'
            '<stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#000"/></linearGradient>'
            f'<mask id="treeFade" maskUnits="userSpaceOnUse" x="{X0}" y="0" width="{X1 - X0}" height="{BOTTOM}">'
            f'<rect x="{X0}" y="0" width="{X1 - X0}" height="{BOTTOM}" fill="url(#treeFadeG)"/></mask></defs>')
    return "\n".join([
        fade,
        f'    <path class="r1" style="fill:var(--h1)" d="{ridge_path(far)}"/>',
        mist(440),
        f'    <path class="r2" style="fill:var(--h2)" d="{ridge_path(mid)}"/>',
        mist(540),
        f'    <path class="r3" style="fill:var(--h3)" d="{ridge_path(near)}"/>',
        f'    <g mask="url(#treeFade)"><path class="tr" style="fill:var(--h4)" d="{trees}"/></g>',
        mist(640),
        f'    <path class="r4" style="fill:var(--h4)" d="{ridge_path(front)}"/>',
        mist(740, .6),
        f'    <path class="r5" style="fill:var(--h5)" d="{ridge_path(fore)}"/>',
    ])


# ---------------------------------------------------------------- filters
def smooth_edge(src, big_seed, small_seed, big=36, small=6, soften=2.2, freq=(".004 .012", ".03")):
    """Large gentle wobble + small wobble, then blur and re-sharpen the alpha.
    This gives organic edges without pixel stair-steps or loose specks."""
    return f'''      <feTurbulence type="fractalNoise" baseFrequency="{freq[0]}" numOctaves="2" seed="{big_seed}" result="w1"/>
      <feDisplacementMap in="{src}" in2="w1" scale="{big}" xChannelSelector="R" yChannelSelector="G" result="d1"/>
      <feTurbulence type="fractalNoise" baseFrequency="{freq[1]}" numOctaves="2" seed="{small_seed}" result="w2"/>
      <feDisplacementMap in="d1" in2="w2" scale="{small}" xChannelSelector="R" yChannelSelector="G" result="d2"/>
      <feGaussianBlur in="d2" stdDeviation="{soften}" result="db"/>
      <feComponentTransfer in="db" result="shape"><feFuncA type="linear" slope="2.6" intercept="-.8"/></feComponentTransfer>'''


def watercolour(fid, seed, big=36, small=6, soften=2.2, rim=6, grain=".11", region='x="-5%" y="-25%" width="110%" height="150%"',
                patch_freq=".003 .008", grain_amt=.22):
    return f'''    <filter id="{fid}" {region} color-interpolation-filters="sRGB">
{smooth_edge("SourceGraphic", seed, seed + 1, big, small, soften)}
      <!-- uneven pigment: big soft patches, never fully transparent -->
      <feTurbulence type="fractalNoise" baseFrequency="{patch_freq}" numOctaves="3" seed="{seed + 2}" result="pn"/>
      <feColorMatrix in="pn" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1.5 0 0 0 .05" result="pa"/>
      <feComposite in="shape" in2="pa" operator="in" result="patchy"/>
      <!-- pigment pools at the edge as it dries, more in some places than others -->
      <feGaussianBlur in="shape" stdDeviation="{rim}" result="soft"/>
      <feComposite in="shape" in2="soft" operator="out" result="rim"/>
      <feTurbulence type="fractalNoise" baseFrequency=".01" numOctaves="2" seed="{seed + 3}" result="rn"/>
      <feColorMatrix in="rn" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  2.2 0 0 0 -.5" result="ra"/>
      <feComposite in="rim" in2="ra" operator="in" result="rimV"/>
      <feColorMatrix in="rimV" values=".6 0 0 0 0  0 .6 0 0 0  0 0 .65 0 0  0 0 0 .75 0" result="rimD"/>
      <!-- soft granulation, a few pixels across, not per-pixel static -->
      <feTurbulence type="fractalNoise" baseFrequency="{grain}" numOctaves="2" seed="{seed + 4}" result="gn"/>
      <feColorMatrix in="gn" values="{grain_amt} 0 0 0 {1 - grain_amt * .9:.3f}  {grain_amt} 0 0 0 {1 - grain_amt * .9:.3f}  {grain_amt} 0 0 0 {1 - grain_amt * .9:.3f}  0 0 0 0 1" result="gg"/>
      <feComposite in="patchy" in2="gg" operator="arithmetic" k1="1" result="gran"/>
      <feMerge><feMergeNode in="gran"/><feMergeNode in="rimD"/></feMerge>
    </filter>'''


def gouache(fid, seed, big=24, small=4, soften=1.6, region='x="-5%" y="-20%" width="110%" height="140%"',
            streak=".005 .04", mottle=".02"):
    return f'''    <filter id="{fid}" {region} color-interpolation-filters="sRGB">
{smooth_edge("SourceGraphic", seed, seed + 1, big, small, soften)}
      <!-- brush marks: long soft streaks plus a light mottle -->
      <feTurbulence type="fractalNoise" baseFrequency="{streak}" numOctaves="3" seed="{seed + 2}" result="sn"/>
      <feTurbulence type="fractalNoise" baseFrequency="{mottle}" numOctaves="2" seed="{seed + 3}" result="mn"/>
      <feComposite in="sn" in2="mn" operator="arithmetic" k2=".6" k3=".4" result="tex"/>
      <feColorMatrix in="tex" values=".2 0 0 0 .86  .2 0 0 0 .86  .2 0 0 0 .86  0 0 0 0 1" result="t"/>
      <feComposite in="shape" in2="t" operator="arithmetic" k1="1"/>
    </filter>'''


def pencil_lines(W, H, x0, y0, seed, gap=(6, 11), width=(.6, 1.4)):
    """Diagonal strokes with uneven spacing, angle and weight, drawn as a big image."""
    rnd = random.Random(seed)
    out = []
    span = W + H
    pos = -H
    while pos < W:
        pos += rnd.uniform(*gap)
        ang = math.radians(45 + rnd.uniform(-4, 4))
        dx = math.cos(ang) * span
        dy = math.sin(ang) * span
        # each stroke is broken into a few pieces with small gaps
        t = rnd.uniform(-.1, 0)
        while t < 1:
            t2 = t + rnd.uniform(.08, .3)
            ax, ay = pos + dx * t, H - dy * t
            bx, by = pos + dx * t2, H - dy * t2
            out.append(f"<path d='M{ax:.0f} {ay:.0f} L{bx:.0f} {by:.0f}' stroke-width='{rnd.uniform(*width):.2f}' "
                       f"stroke-opacity='{rnd.uniform(.55, 1):.2f}'/>")
            t = t2 + rnd.uniform(0, .03)
    svg = (f"<svg xmlns='http://www.w3.org/2000/svg' width='{W}' height='{H}'><g stroke='black' stroke-linecap='round'>"
           + "".join(out) + "</g></svg>")
    return ("data:image/svg+xml," + urllib.parse.quote(svg), x0, y0, W, H)


def pencil(fid, seed, lines, big=10, small=3, soften=1.2, erode=2.2, region='x="-5%" y="-20%" width="110%" height="140%"'):
    href, x, y, W, H = lines
    return f'''    <filter id="{fid}" {region} color-interpolation-filters="sRGB">
{smooth_edge("SourceGraphic", seed, seed + 1, big, small, soften, (".006 .015", ".04"))}
      <feImage href="{href}" x="{x}" y="{y}" width="{W}" height="{H}" preserveAspectRatio="none" result="lines"/>
      <!-- lines wander a little, and pressure varies over the page -->
      <feTurbulence type="fractalNoise" baseFrequency=".015" numOctaves="2" seed="{seed + 2}" result="jn"/>
      <feDisplacementMap in="lines" in2="jn" scale="7" xChannelSelector="R" yChannelSelector="G" result="jl"/>
      <feTurbulence type="fractalNoise" baseFrequency=".006 .012" numOctaves="2" seed="{seed + 3}" result="pn"/>
      <feColorMatrix in="pn" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  2 0 0 0 -.35" result="pr"/>
      <feComposite in="jl" in2="pr" operator="in" result="pl"/>
      <feComposite in="shape" in2="pl" operator="in" result="h"/>
      <feColorMatrix in="h" values=".75 0 0 0 0  0 .75 0 0 0  0 0 .78 0 0  0 0 0 .85 0" result="hatched"/>
      <feColorMatrix in="shape" values="1.04 0 0 0 0  0 1.04 0 0 0  0 0 1.04 0 0  0 0 0 .85 0" result="fill"/>
      <!-- outline: heavier in places, fading out in others -->
      <feMorphology in="shape" operator="erode" radius="{erode}" result="inner"/>
      <feComposite in="shape" in2="inner" operator="out" result="edge"/>
      <feGaussianBlur in="edge" stdDeviation=".5" result="edgeS"/>
      <feTurbulence type="fractalNoise" baseFrequency=".008" numOctaves="2" seed="{seed + 4}" result="en"/>
      <feColorMatrix in="en" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  2.6 0 0 0 -.6" result="ea"/>
      <feComposite in="edgeS" in2="ea" operator="in" result="edgeV"/>
      <feColorMatrix in="edgeV" values=".42 0 0 0 0  0 .42 0 0 0  0 0 .46 0 0  0 0 0 .9 0" result="line"/>
      <feMerge><feMergeNode in="fill"/><feMergeNode in="hatched"/><feMergeNode in="line"/></feMerge>
    </filter>'''


def paint():
    small = 'x="-10%" y="-10%" width="120%" height="120%"'
    return "\n".join([
        "    <!-- watercolour: soft organic edges, uneven pigment, pooled rims, gentle granulation -->",
        watercolour("wc1", 100),
        watercolour("wc2", 200),
        watercolour("wc3", 300),
        watercolour("wcS", 400, big=6, small=2, soften=.9, rim=1.6, grain=".25", region=small, patch_freq=".02", grain_amt=.12),
        watercolour("wcSun", 450, big=8, small=2, soften=1.2, rim=3, region=small, patch_freq=".012", grain_amt=0),
        watercolour("wcT", 470, big=8, small=2.5, soften=1, rim=2.5, grain=".15", region=small, patch_freq=".01"),
        "    <!-- gouache: flat and opaque, with soft brush marks -->",
        gouache("gou", 500),
        gouache("gouT", 650, big=7, small=2, soften=.9, region=small),
        gouache("gouS", 600, big=4, small=1.5, soften=.7, region=small, streak=".03 .2", mottle=".08"),
        "    <!-- coloured pencil: loose hatching and a drawn outline -->",
        pencil("pencil", 700, pencil_lines(1900, 1400, -150, -200, 1)),
        pencil("pencilS", 800, pencil_lines(210, 140, -15, -15, 2, gap=(3.5, 6), width=(.4, .9)),
               big=3, small=1.2, soften=.6, erode=1, region=small),
    ])


def put(html, name, body):
    pat = re.compile(rf"(<!-- {name}:start -->\n).*?([ \t]*<!-- {name}:end -->)", re.S)
    assert pat.search(html), name
    return pat.sub(lambda m: m.group(1) + body + "\n" + m.group(2), html, count=1)


if __name__ == "__main__":
    html = HTML.read_text()
    html = put(html, "PAINT", paint())
    html = put(html, "RIDGES", scene())
    HTML.write_text(html)
    print("ok", len(html))
