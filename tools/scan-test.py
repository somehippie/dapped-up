# Copyright 2026 Paolo Bonaccorsi (somehippie), https://github.com/somehippie/dapped-up
# SPDX-License-Identifier: Apache-2.0
"""Scans the codes off real screenshots, the way a phone camera would meet them.

  node tools/shots.mjs /tmp/shots && python tools/scan-test.py /tmp/shots        your own cards
  node tools/shots.mjs /tmp/shots --cards tools/test-cards/filled                or the made-up ones

Needs opencv-python, numpy and zbar's zbarimg, which gives two separate decoders. Either may be the one that reads
a code, as with two phones, and neither may ever read the wrong link.
"""
import json
import pathlib
import subprocess
import sys
import tempfile

import cv2
import numpy as np

rng = np.random.default_rng(7)


def scene(shot, width, tilt=0, turn=0, blur=0.0, light=1.0, lift=0, noise=0.0, glare=0.0, cover=0.0):
    """The phone, photographed: `width` is how many camera pixels wide the phone looks."""
    h, w = shot.shape[:2]
    k = width / w
    img = cv2.resize(shot, None, fx=k, fy=k, interpolation=cv2.INTER_AREA)
    h, w = img.shape[:2]
    if cover:  # a thumb over one corner of the code
        cv2.circle(img, (int(w * .84), int(h * .74)), int(w * cover), (150, 170, 215), -1)
    pad = int(max(h, w) * .35)
    img = cv2.copyMakeBorder(img, pad, pad, pad, pad, cv2.BORDER_CONSTANT, value=(96, 104, 110))
    H, W = img.shape[:2]
    if tilt or turn:
        a, b = np.radians(tilt), np.radians(turn)
        f = 2.2 * W
        ry = np.array([[np.cos(a), 0, np.sin(a)], [0, 1, 0], [-np.sin(a), 0, np.cos(a)]])
        rz = np.array([[np.cos(b), -np.sin(b), 0], [np.sin(b), np.cos(b), 0], [0, 0, 1]])
        src = np.float32([[0, 0], [W, 0], [W, H], [0, H]])
        pts = []
        for x, y in src:
            p = ry @ rz @ np.array([x - W / 2, y - H / 2, 0.0])
            pts.append([f * p[0] / (f + p[2]) + W / 2, f * p[1] / (f + p[2]) + H / 2])
        img = cv2.warpPerspective(img, cv2.getPerspectiveTransform(src, np.float32(pts)), (W, H), flags=cv2.INTER_AREA, borderValue=(96, 104, 110))
    out = img.astype(np.float32) * light + lift
    if glare:
        yy, xx = np.mgrid[0:H, 0:W]
        spot = np.exp(-(((xx - W * .56) / (W * .17)) ** 2 + ((yy - H * .56) / (H * .10)) ** 2))
        out += (255 * glare * spot)[..., None]
    if blur:
        out = cv2.GaussianBlur(out, (0, 0), blur)
    if noise:
        out += rng.normal(0, noise, out.shape)
    return np.clip(out, 0, 255).astype(np.uint8)


def opencv(img):
    ok, texts, *_ = cv2.QRCodeDetector().detectAndDecodeMulti(img)
    return {t for t in texts if t} if ok else set()


def zbar(img):
    with tempfile.NamedTemporaryFile(suffix=".png") as f:
        cv2.imwrite(f.name, img)
        r = subprocess.run(["zbarimg", "-q", "--raw", "-Sdisable", "-Sqrcode.enable", f.name], capture_output=True, text=True)
    return {t for t in r.stdout.splitlines() if t}


SCENES = [
    ("straight on, arm's length", dict(width=700)),
    ("across a table", dict(width=300)),
    ("tilted 40 degrees", dict(width=700, tilt=40)),
    ("tilted 30, turned 25", dict(width=600, tilt=30, turn=25)),
    ("upside down", dict(width=600, turn=180)),
    # A screen makes its own light, so in the dark a camera exposes for it and the cost is grain.
    ("dim room, grainy", dict(width=600, light=.75, noise=18, blur=.8)),
    # Sun on the glass lifts the black squares to mid gray.
    ("washed out by the sun", dict(width=600, light=.45, lift=120, noise=4)),
    ("shaky hand", dict(width=700, blur=2.2)),
    ("a light reflecting on it", dict(width=700, glare=.55)),
    ("thumb over a corner", dict(width=700, cover=.045)),
]


# Grain is different in every frame, and a camera keeps looking until one reads.
FRAMES = 5


def main(folder):
    links = json.loads((pathlib.Path(folder) / "links.json").read_text())     # what each code should say
    if not links:
        sys.exit("There are no codes to scan: the cards are still blank. Fill one in, or use the made-up ones.")
    shots = [(t, i, v) for t in ("light", "dark") for i in links for v in ("", "-client")]
    bad = 0
    print(f"{'':28}{'OpenCV':>10}{'ZBar':>10}{'either':>10}")
    for name, how in SCENES:
        hits = [0, 0, 0]
        for theme, card, view in shots:
            shot = cv2.imread(str(pathlib.Path(folder) / f"{theme}-{card}{view}.png"))
            a, b = set(), set()
            for _ in range(FRAMES if "noise" in how else 1):
                img = scene(shot, **how)
                a |= opencv(img)
                b |= zbar(img)
            for found in (a, b):
                wrong = found - {links[card]}
                if wrong:
                    print("WRONG LINK", name, theme, card, view, wrong)
                    bad += 1
            hits[0] += links[card] in a
            hits[1] += links[card] in b
            hits[2] += links[card] in a | b
        print(f"{name:28}" + "".join(f"{h:>7}/{len(shots)}" for h in hits))
        bad += hits[2] < len(shots)
    return bad


if __name__ == "__main__":
    sys.exit(1 if main(sys.argv[1]) else 0)
