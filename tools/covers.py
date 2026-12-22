# Copyright 2026 Paolo Bonaccorsi (somehippie), https://github.com/somehippie/dapped-up
# SPDX-License-Identifier: Apache-2.0
"""Draws the covers the blank cards start with, from the same hands and arms as the logo.

    python tools/covers.py          (needs shapely)

A card shows a strip of its cover, from about 2.4 to 4 times as wide as it's tall, so what matters runs across
the middle and the rest can go.
"""
from shapely.affinity import translate
from shapely.geometry import box
from shapely.ops import unary_union

import dap

OUT = dap.UI / "cards/img"
W, H = 1200, 496
FRAME = box(0, 0, W, H)


def svg(name, ground, *paths):
    body = "".join(f'<path fill="{color}" d="{d}"/>' for color, d in paths)
    (OUT / f"{name}.svg").write_text(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}"><rect width="{W}" height="{H}" fill="{ground}"/>{body}</svg>\n')


def clasp():
    """The dap itself, arms running off both corners."""
    yours, theirs = (dap.path(hand, 612, 258, 5.7, clip=FRAME) for hand in dap.mark())
    svg("clasp", "#2F5644", ("#8DB9A2", theirs), ("#F2F3F1", yours))


def arms():
    """Pairs of arms, one behind the next."""
    def pair(step):
        a, b = 200, 13
        return translate(unary_union([box(-a, -b, b, b), box(-b, -a, b, b)]), step, step)
    light, dark = (dap.path(unary_union([pair(s) for s in steps]), 600, 300, 4.6, clip=FRAME) for steps in ((-76, 0, 76), (-38, 38, 114)))
    svg("arms", "#22344F", ("#E9C46A", light), ("#6F8FB8", dark))


def fingers():
    """A row of raised hands: four fingers each, in the lengths the logo uses. All one color, and never a skin tone."""
    r, step, row = 34, 76, ""
    for hand in range(4):
        for i, tip in enumerate(dap.TIPS):
            x, top = 46 + hand * 4 * step + hand * 24 + i * step, 640 - tip * 23
            row += f"M{x - r},{H}V{top:.0f}a{r},{r} 0 0 1 {2 * r},0V{H}z"
    svg("fingers", "#E3A73F", ("#2F5644", row))


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    clasp()
    arms()
    fingers()
