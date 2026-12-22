# Copyright 2026 Paolo Bonaccorsi (somehippie), https://github.com/somehippie/dapped-up
# SPDX-License-Identifier: Apache-2.0
"""Draws the dap: your hand and theirs, clasped.

The logo, the launcher and quick settings icons, and the animations in the app, in the README and for your own
website all come from the numbers here, so they can't drift apart.

    python tools/dap.py          (needs shapely)

Your hand carries the likeness, so it's the one with a wrist, stepped fingertips and a thumb. Theirs is behind
it, palm to us, and all you see is what folds over the top: four plain rounded bars, then just the tip of the
thumb, hooked over beside yours. Keep theirs plain. More detail there makes it look less like a hand, not more.

It's drawn on a square grid turned 45 degrees. `x` runs along your arm, up and to the right. `y` runs along
theirs, up and to the left. The arms make an up arrow.
"""
import math
import pathlib

from shapely.affinity import affine_transform, scale, translate
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

ROOT = pathlib.Path(__file__).resolve().parent.parent
RES = ROOT / "app/src/main/res"
UI = ROOT / "app/src/main/assets/ui"

BONE, GREEN, TILE = "#E6E8E6", "#8FB8A4", "#121417"
TURN = math.sqrt(.5)
GAP = 2.1             # the clear line between any two things
STEP = 7              # from one of their fingers to the next. What the gap leaves is the finger
THEIRS = -11.6        # their arm crosses yours here
TOP, REACH = 15.95, 4.6       # their fingers stand a little above your hand and come down to here. A grip hides the rest
SNUG = .86            # then all four are drawn this much smaller. At full size they look wider than your hand
ELBOW = 62


# ---- drawing with curves ----

def spline(points, n=12):
    """A smooth curve through the points. Each can carry a third number, a thickness, which is smoothed too."""
    p, out = [points[0], *points, points[-1]], []
    for a, b, c, d in zip(p, p[1:], p[2:], p[3:]):
        for t in (i / n for i in range(n)):
            out.append(tuple(.5 * (2 * q + (r - o) * t + (2 * o - 5 * q + 4 * r - s) * t * t + (3 * q - o - 3 * r + s) * t ** 3)
                             for o, q, r, s in zip(a, b, c, d)))
    return out + [points[-1]]


def limb(*points):
    """A finger or a thumb: (x, y, half its width) from root to tip."""
    rings = [Point(x, y).buffer(r, quad_segs=20) for x, y, r in spline(points)]
    return unary_union([unary_union(pair).convex_hull for pair in zip(rings, rings[1:])])


def outline(top, low):
    return Polygon(spline(top, 40) + spline(low, 40)[::-1]).buffer(0)


def pill(x0, y0, x1, y1, r):
    return grow(LineString([(x0, y0), (x1, y1)]), r)


def grow(shape, by):
    return shape.buffer(by, quad_segs=20)


def fill_corners(shape, r):
    return grow(grow(shape, r), -r)


def mirrored(shape):
    """Your right hand becomes theirs, lying along their arm with its palm to us."""
    return affine_transform(shape, [0, 1, 1, 0, THEIRS, 0])


# ---- the hands ----

ROWS = (-9.7, -3.24, 3.24, 9.7)               # little finger to index, across your hand
TIPS = (17.8, 21.0, 21.9, 20.8)
ROUND = 3.25                                  # half a fingertip
SLITS = (6.0, 6.5, 5.2)                       # how far the lines between your fingers come in
FOREARM = 12                                  # half an arm. It's nearly as wide as your hand, or it looks frail

palm = outline(
    top=[(-75, 12), (-60, 12), (-45, 12), (-30, 11.2), (-15, 11.8), (0, 12.75), (10, 12.95)],
    low=[(-75, -12), (-60, -12), (-45, -12), (-30, -11.2), (-15, -12.4), (0, -12.95), (10, -12.95)])
fingers = fill_corners(unary_union([pill(0, y, x, y, ROUND) for x, y in zip(TIPS, ROWS)]), .25)
thumb = limb((3.0, 3, 4.6), (5.7, 10.5, 4.1), (5.7, 16.6, 3.4), (5.1, 18.1, 3.25))
your_arm = unary_union([box(-130, -FOREARM, -60, FOREARM), palm])
your_hand = unary_union([fill_corners(unary_union([your_arm, thumb]), 1.6), fingers])
their_arm = box(THEIRS - FOREARM, -130, THEIRS + FOREARM, 0)


def between():
    """The lines between your fingers, as (where they start, how high)."""
    notches = [min(a, b) + ROUND for a, b in zip(TIPS, TIPS[1:])]
    return [(n - s, (a + b) / 2) for n, s, a, b in zip(notches, SLITS, ROWS, ROWS[1:])]


def their_grip(gap=GAP):
    """Their four fingers, little one first, then the tip of their thumb."""
    r = (STEP - gap) / 2
    four = [pill(x, TOP - r, x, REACH, r) for x in (THEIRS + STEP * (i - 1.5) for i in range(4))]
    corner = (THEIRS + 2 * STEP - gap / 2, ROWS[-1] + ROUND)     # they shrink toward here, so the first one still hugs your thumb
    return [scale(f, SNUG, SNUG, origin=corner) for f in four] + [pill(14.7, 16.2, 13.6, 13.4, r)]


def mark(gap=GAP):
    """The finished clasp in parts that never overlap, so the gaps are see-through: (yours, theirs)."""
    over = unary_union(their_grip(gap))
    lines = unary_union([pill(x, y, 40, y, gap / 2) for x, y in between()])
    return your_hand.difference(grow(over, gap)).difference(lines), unary_union([their_arm.difference(grow(your_hand, gap)), over])


def path(shape, cx, cy, k=1.0, clip=None):
    """A shape on the turned grid as path data on an upright one."""
    m = affine_transform(shape, [k * TURN, -k * TURN, -k * TURN, -k * TURN, cx, cy])
    m = (m.intersection(clip) if clip else m).simplify(.008)
    out = ""
    for p in getattr(m, "geoms", [m]):
        for ring in [p.exterior, *p.interiors]:
            out += "M" + "L".join(f"{x:.2f},{y:.2f}" for x, y in list(ring.coords)[:-1]) + "z"
    return out


# ---- icons ----

def vector(size, paths):
    body = "\n".join(f'    <path android:fillColor="{c}" android:pathData="{d}" />' for c, d in paths)
    return ('<?xml version="1.0" encoding="utf-8"?>\n<!-- Drawn by tools/dap.py -->\n'
            '<vector xmlns:android="http://schemas.android.com/apk/res/android"\n'
            f'    android:width="{size}dp" android:height="{size}dp"\n'
            f'    android:viewportWidth="{size}" android:viewportHeight="{size}">\n{body}\n</vector>\n')


def fitted(shape, size, margin):
    """Where to draw a shape, and how big, so it fills an upright square: (cx, cy, k)."""
    x0, y0, x1, y1 = affine_transform(shape, [TURN, -TURN, -TURN, -TURN, 0, 0]).bounds
    k = (size - 2 * margin) / max(x1 - x0, y1 - y0)
    return size / 2 - (x0 + x1) / 2 * k, size / 2 - (y0 + y1) / 2 * k, k


def icons():
    full = box(0, 0, 108, 108)
    draw = lambda s: path(s, 57, 55, .99, clip=full)
    yours, theirs = mark()
    (RES / "drawable/ic_dap.xml").write_text(vector(108, [(GREEN, draw(theirs)), (BONE, draw(yours))]))
    # One color, for themed icons and the quick settings tile, needs wider gaps to read.
    (RES / "drawable/ic_dap_mono.xml").write_text(vector(108, [("#FFFFFF", draw(unary_union(mark(2.5))))]))
    # Nothing crops the tile's icon, so the arms get ends of their own.
    hands = unary_union(mark(2.7)).intersection(box(-31, -27, 40, 40))
    (RES / "drawable/ic_tile.xml").write_text(vector(24, [("#FFFFFF", path(hands, *fitted(hands, 24, 1.2)))]))
    (RES / "mipmap-anydpi-v26/ic_launcher.xml").write_text(
        '<?xml version="1.0" encoding="utf-8"?>\n<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\n'
        '    <background android:drawable="@color/tile" />\n    <foreground android:drawable="@drawable/ic_dap" />\n'
        '    <monochrome android:drawable="@drawable/ic_dap_mono" />\n</adaptive-icon>\n')


# ---- motion ----
# What a dap does, in milliseconds: open hands swing in, the palms clap at 110, the fingers fold over by 240,
# then one short pull. Quick enough to go with the phone's double buzz.

CLAP, GRIP, DONE = 110, 240, 530
SWING, LAND, SETTLE = "cubic-bezier(.4,0,1,.75)", "cubic-bezier(0,.5,.4,1)", "cubic-bezier(.4,0,.2,1)"
SLITS_TO = 30         # the lines between your fingers grow from out here
OPEN_TIPS, OPEN_THUMB = (6, 0), (-2.5, 5)     # where an open hand's fingertips and thumb are, from where they end up
AWAY = "scaleY(.25)"                          # their open hand, tucked out of sight behind yours


def close_by(start, end="none", by=GRIP):
    return [(0, f"transform:{start}", None), (CLAP, f"transform:{start}", SETTLE), (by, f"transform:{end}", None)]


def fold(late, half, room=0):
    """Comes over the top of your hand, rounded tip first, once the open finger behind has gone.

    `half` is half its width, and `room` is how far the clear line round it keeps ahead of it."""
    a, r = CLAP + 40 + late, half + room
    away, there = (f"clip-path:inset(calc({top} - {room:g}px) {-room:g}px {-room:g}px {-room:g}px round {r:g}px) fill-box" for top in ("100%", "0%"))
    return [(0, f"opacity:0;{away}", None), (a, f"opacity:0;{away}", None), (a + 1, f"opacity:1;{away}", SETTLE),
            (a + 74, f"opacity:1;{there}", None), (a + 75, "opacity:1;clip-path:none", None)]


ORDER = (12, 8, 4, 0, 15)          # index finger first, thumb last
HALF = [(STEP - GAP) / 2 * k for k in (SNUG, SNUG, SNUG, SNUG, 1)]
MOVES = {
    "you": [(0, "transform:rotate(34deg)", SWING), (CLAP, "transform:rotate(-2deg)", LAND), (190, "transform:none", None)],
    "them": [(0, "transform:rotate(-34deg)", SWING), (CLAP, "transform:rotate(2deg)", LAND), (190, "transform:none", None)],
    "tips": close_by("translate({}px,{}px)".format(*OPEN_TIPS)),
    "slits": close_by("scaleX(1.4)"),
    "thumb": close_by("translate({}px,{}px)".format(*OPEN_THUMB)),
    "reach": close_by("none", AWAY, CLAP + 60),
    **{f"e{i}": fold(late, half, GAP) for i, (late, half) in enumerate(zip(ORDER, HALF))},     # the clear line round each finger
    **{f"f{i}": fold(late, half) for i, (late, half) in enumerate(zip(ORDER, HALF))},          # the finger itself
    "pull": [(0, "transform:none", None), (GRIP - 10, "transform:none", SETTLE), (335, "transform:translate(-4px,-4px)", SETTLE), (DONE, "transform:none", None)],
    "snap": [(0, "opacity:0;transform:scale(.7)", None), (CLAP - 1, "opacity:0;transform:scale(.7)", None), (CLAP, "opacity:1;transform:scale(.8)", LAND),
             (275, "opacity:1;transform:none", None), (400, "opacity:0;transform:scale(1.06)", None)],
}


def keyframes(total):
    css = ""
    for name, steps in MOVES.items():
        rows = "".join(f"{100 * ms / total:.2f}%{{{rule}{';animation-timing-function:' + curve if curve else ''}}}" for ms, rule, curve in steps)
        css += f"@keyframes dap-{name}{{{rows}100%{{{steps[-1][1]}}}}}\n"
    return css


def drawing(k, middle, cy, height, fine=.006):
    """The clasp in layers that can move. Here the gaps are strokes in the color behind it."""
    def d(shape):
        return "".join("M" + "L".join(f"{x:.2f} {y:.2f}" for x, y in list(p.exterior.coords)[:-1]) + "Z"
                       for p in getattr(shape.simplify(fine), "geoms", [shape.simplify(fine)]))
    edge = lambda s, move="": f'<path class="{f"edge {move}".strip()}" d="{d(s)}"/>'
    part = lambda who, s, move="": f'<path class="{f"{who} {move}".strip()}" d="{d(s)}"/>'
    group = lambda name, inside: f'<g class="dap-{name}">{inside}</g>'

    # Their open hand is yours in the mirror, fingers out.
    reach = unary_union([palm.intersection(box(-38, -60, 60, 60)), translate(fingers, *OPEN_TIPS), translate(thumb, *OPEN_THUMB)])
    their_lines = "".join(f'<path class="line" d="M{THEIRS + y:.2f} {x - 4:.2f}V36"/>' for x, y in between())
    your_lines = "".join(f'<path class="line" d="M{x:.2f} {y:.2f}H{SLITS_TO}"/>' for x, y in between())

    them = group("reach", part("them", mirrored(fill_corners(reach, 1.0))) + their_lines) + part("them", their_arm)
    you = group("thumb", edge(thumb)) + group("tips", edge(fingers)) + edge(your_arm)
    you += group("thumb", part("you", thumb)) + group("tips", part("you", fingers)) + part("you", your_hand.difference(fingers.union(thumb).difference(your_arm)))
    you += group("slits", your_lines)
    grip = their_grip()
    over = "".join(edge(p, f"dap-e{i}") for i, p in enumerate(grip)) + "".join(part("them", p, f"dap-f{i}") for i, p in enumerate(grip))

    ticks = "".join(f"M{middle + 31 * k * math.sin(a):.1f} {cy - 31 * k * math.cos(a):.1f}L{middle + 38 * k * math.sin(a):.1f} {cy - 38 * k * math.cos(a):.1f}"
                    for a in (math.radians(t) for t in (-34, 0, 34)))
    return (f'<svg class="dap" viewBox="0 0 {2 * middle:g} {height:g}" aria-hidden="true">'
            f'<g transform="matrix({k * TURN:.4f} {-k * TURN:.4f} {-k * TURN:.4f} {-k * TURN:.4f} {middle + 3.5 * k:g} {cy:g})">'
            + group("pull", group("them", them) + group("you", you) + group("them", over)) +
            f'</g><path class="dap-snap" stroke-width="{2.2 * k:.1f}" style="transform-origin:{middle:g}px {cy:g}px" d="{ticks}"/></svg>')


LOOK = f""".dap .you{{fill:var(--yours)}} .dap .them{{fill:var(--theirs)}}
.dap .edge{{fill:var(--behind);stroke:var(--behind);stroke-width:{2 * GAP:g};stroke-linejoin:round}}
.dap .line{{fill:none;stroke:var(--behind);stroke-width:{GAP:g};stroke-linecap:round}}
.dap-you{{transform-origin:-{ELBOW}px 0}} .dap-them{{transform-origin:{THEIRS}px -{ELBOW}px}} .dap-slits{{transform-origin:{SLITS_TO}px 0}}
.dap-reach{{transform-origin:0 0;transform:{AWAY}}}
.dap-snap{{fill:none;stroke:var(--yours);stroke-linecap:round;opacity:0}}
"""
NOTE = """/* Copyright 2026 Paolo Bonaccorsi (somehippie), https://github.com/somehippie/dapped-up
 * SPDX-License-Identifier: Apache-2.0 */
/* Drawn by tools/dap.py, which explains the grip and the moves. Change it there. */
"""


def motion():
    rules = lambda pre, tail: "".join(f"{pre}.dap-{n}{{animation:dap-{n} {tail}}}\n" for n in MOVES)
    (UI / "dap.js").write_text(NOTE + "window.DAP = '" + drawing(2.1, 118, 104, 187) + "';\n")
    (UI / "dap.css").write_text(NOTE + LOOK + "@media (prefers-reduced-motion: no-preference) {\n" + rules(".on ", f"{DONE}ms linear both") + "}\n" + keyframes(DONE))
    loop = 4200    # one dap every few seconds, three times, then it rests
    svg = drawing(2.4, 180, 119, 210).replace("<svg ", '<svg xmlns="http://www.w3.org/2000/svg" width="360" height="210" ', 1)
    start = svg.index(">") + 1
    style = f":root{{--yours:{BONE};--theirs:{GREEN};--behind:{TILE}}}\n" + LOOK + "@media (prefers-reduced-motion:no-preference){\n" + rules("", f"{loop}ms linear 3 both") + "}\n" + keyframes(loop)
    (ROOT / "docs/dap.svg").write_text(svg[:start] + f'<style>{style}</style><rect width="360" height="210" rx="6" fill="{TILE}"/>' + svg[start:] + "\n")


# ---- on their phone ----

PAGE = """/* Dapped Up, on their phone. When somebody opens your page from a tap, two hands dap across the top of it for
 * about two seconds, and then they have your page. Put this file on your site, add it to the page, and give the
 * card `dap: true` in cards.js.
 *
 *   <script src="dapped-up.js" defer></script>
 *
 * A tap opens the page with #dap on the end of the address, and that's all this looks for. Somebody who scans the
 * code, or gets a text, sees the page as it always was. To change the words, put data-title or data-words on the
 * script tag.
 *
 * Drawn by tools/dap.py in https://github.com/somehippie/dapped-up
 * Copyright 2026 Paolo Bonaccorsi (somehippie)
 * SPDX-License-Identifier: Apache-2.0 */
(function () {
  "use strict";
  if (location.hash !== "#dap") return;
  /* Take it off the address straight away, so a reload or a copied link doesn't dap again. */
  try { history.replaceState(history.state, "", location.pathname + location.search); } catch (e) { /* some previews refuse */ }
  var tag = document.currentScript;
  function words(name, usual) { return tag && tag.getAttribute("data-" + name) || usual; }
  var title = words("title", "Dapped up"), line = words("words", "Good meeting you.");

  function dap() {
    var host = document.createElement("div"), inside = host.attachShadow({ mode: "open" });   // so neither can restyle the other
    host.setAttribute("aria-hidden", "true");
    inside.innerHTML = '<style>@STYLE@</style><div class="panel on"><div class="words"><b></b><span></span></div>@DRAWING@</div>';
    inside.querySelector("b").textContent = title;
    inside.querySelector("span").textContent = line;
    document.body.append(host);
    setTimeout(function () { host.remove(); }, @GONE@);
  }
  /* Once the page is really in front of them. A phone takes a moment to bring the browser up. */
  function whenSeen() {
    if (document.visibilityState === "visible") return setTimeout(dap, 250);
    document.addEventListener("visibilitychange", function seen() {
      if (document.visibilityState !== "visible") return;
      document.removeEventListener("visibilitychange", seen);
      setTimeout(dap, 250);
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", whenSeen); else whenSeen();
})();
"""
ARRIVES, STAYS, LEAVES = 180, 2300, 240      # it slides in, then the hands dap; how long it's there; how long it takes to go
PANEL = f""":host{{all:initial;position:fixed;inset:0 0 auto;z-index:2147483647;pointer-events:none;font-family:inherit}}
.panel{{--behind:#2f5644;--yours:#f2f3f1;--theirs:#8db9a2;display:flex;align-items:flex-end;justify-content:flex-end;overflow:hidden;box-sizing:border-box;
padding:calc(12px + env(safe-area-inset-top)) max(16px,50% - 224px) 0;background:var(--behind);color:var(--yours);-webkit-text-size-adjust:100%}}
.words{{flex:1;align-self:flex-start;padding-bottom:16px}} b,span{{display:block}}
b{{font-size:33px;line-height:1.1;font-weight:700;letter-spacing:-.01em}} span{{margin-top:8px;font-size:16px;line-height:1.35}}
svg{{flex:none;display:block;width:min(236px,57vw);margin:0 -16px 0 -40px;overflow:visible}}
"""


def website():
    """The same dap for a web page, with outlines a little coarser so it's quick to load."""
    rules = "".join(f".on .dap-{n}{{animation:dap-{n} {DONE}ms linear {ARRIVES}ms both}}" for n in MOVES)
    style = PANEL + LOOK + "@media (prefers-reduced-motion:no-preference){" + rules + f".panel{{animation:in {ARRIVES}ms ease-out both,out {LEAVES}ms ease-in {STAYS}ms forwards}}}}" \
        + "@keyframes in{from{transform:translateY(-100%)}}@keyframes out{to{transform:translateY(-100%)}}" + keyframes(DONE)
    text = PAGE.replace("@STYLE@", style.replace("\n", "")).replace("@DRAWING@", drawing(2.1, 118, 104, 187, .02)).replace("@GONE@", str(STAYS + LEAVES))
    (ROOT / "web").mkdir(exist_ok=True)
    (ROOT / "web/dapped-up.js").write_text(text)


if __name__ == "__main__":
    icons()
    motion()
    website()
