"""Writes the three shortcut icons: two photos, and the wave that is Small Tech's own mark. dap.py draws the app's icon.

  python tools/icons.py ../small-tech-llc <the folder of photos covers.py uses>        (needs Pillow)
"""
import importlib.util
import pathlib
import sys

from PIL import Image

from covers import square

RES = pathlib.Path(__file__).resolve().parent.parent / "app/src/main/res"
NS = 'xmlns:android="http://schemas.android.com/apk/res/android"'
HEAD = '<?xml version="1.0" encoding="utf-8"?>\n'


def load(path):
    spec = importlib.util.spec_from_file_location("favicon", path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def vector(size, box, paths, note=""):
    x, y, w = box
    body = "\n".join(f'        <path android:fillColor="{c}" android:pathData="{d}" />' for c, d in paths)
    return (f'{HEAD}{note}<vector {NS}\n    android:width="{size}dp" android:height="{size}dp"\n'
            f'    android:viewportWidth="{w}" android:viewportHeight="{w}">\n'
            f'    <group android:translateX="{-x}" android:translateY="{-y}">\n{body}\n    </group>\n</vector>\n')


def polygon(points, scale, dx, dy):
    return "M" + "L".join(f"{x * scale + dx:.1f},{y * scale + dy:.1f}" for x, y in points) + "z"


def adaptive(background, foreground, mono=None):
    mono = f'\n    <monochrome android:drawable="{mono}" />' if mono else ""
    return (f'{HEAD}<adaptive-icon {NS}>\n    <background android:drawable="{background}" />\n'
            f'    <foreground android:drawable="{foreground}" />{mono}\n</adaptive-icon>\n')


def write(path, text):
    (RES / path).parent.mkdir(parents=True, exist_ok=True)
    (RES / path).write_text(text)


def main(small_tech, photos):
    full = (0, 0, 108)
    st = load(pathlib.Path(small_tech) / "favicon.py")
    # The marks are drawn in a 32-unit square; an adaptive icon shows the middle 72 of 108.
    write("drawable/mark_wave.xml", vector(108, full, [(st.FG, polygon(st.BAND[::2], 2.25, 18, 18))]))
    write("drawable/shortcut_wave.xml", adaptive("@color/tile", "@drawable/mark_wave"))

    (RES / "drawable-nodpi").mkdir(parents=True, exist_ok=True)
    for mark in ("orb", "hills"):          # with a border, because an adaptive icon only shows the middle
        square(photos, mark, room=.25).resize((432, 432), Image.LANCZOS).save(RES / f"drawable-nodpi/mark_{mark}.webp", quality=84, method=6)
        write(f"drawable/shortcut_{mark}.xml", adaptive(f"@drawable/mark_{mark}", "@android:color/transparent"))


if __name__ == "__main__":
    main(*sys.argv[1:3])
