"""Crops the three card covers, and the small pictures beside "Text this card", from the original photos.

  img/orb-wide.webp  Linktree: the wide shot of The Orb that's the profile picture there
  img/orb.webp       Small Tech: the photo of The Orb from the top of its home page, closer in
  img/hills.webp     Real estate: the hills from the top of its home page

A card only has room for a thin strip, from about 2.4 to 4 times as wide as it's tall, so each crop keeps what
matters across the middle. Two cards share a subject, so one is wide and one is close.

  python tools/covers.py <folder with ORB.png, ORB1.webp and REhills.jpg>        (needs Pillow)
"""
import io
import pathlib
import sys

from PIL import Image, ImageCms

OUT = pathlib.Path(__file__).resolve().parent.parent / "app/src/main/assets/ui/img"
SHAPE = 496 / 1200

# (photo, left, top, width) for each cover, then (photo, left, top, size) for the square marks
COVERS = {"orb-wide": ("ORB.png", 0, 560, 1648), "orb": ("ORB1.webp", 560, 560, 2250), "hills": ("REhills.jpg", 0, 108, 1280)}
MARKS = {"orb": ("ORB.png", 640, 405, 350), "hills": ("REhills.jpg", 850, 180, 300)}


def photo(folder, name):
    """A photo in plain sRGB, whatever the camera used. Nothing hidden in the file comes along."""
    im = Image.open(pathlib.Path(folder) / name)
    profile = im.info.get("icc_profile")
    if profile:
        im = ImageCms.profileToProfile(im, ImageCms.ImageCmsProfile(io.BytesIO(profile)), ImageCms.createProfile("sRGB"), outputMode="RGB")
    im = im.convert("RGB")
    im.info.clear()
    return im


def square(folder, mark, room=0.0):
    """One of the marks, with some extra around it when the icon crops the edges."""
    name, x, y, size = MARKS[mark]
    pad = round(size * room)
    return photo(folder, name).crop((x - pad, y - pad, x + size + pad, y + size + pad))


def main(folder):
    OUT.mkdir(parents=True, exist_ok=True)
    for cover, (name, x, y, w) in COVERS.items():
        band = photo(folder, name).crop((x, y, x + w, y + round(w * SHAPE)))
        if w > 1440:
            band = band.resize((1440, round(1440 * SHAPE)), Image.LANCZOS)
        band.save(OUT / f"{cover}.webp", quality=82, method=6)
    for mark in MARKS:
        square(folder, mark).resize((160, 160), Image.LANCZOS).save(OUT / f"{mark}-mark.webp", quality=84, method=6)


if __name__ == "__main__":
    main(sys.argv[1])
