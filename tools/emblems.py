"""Puts the 72 painted emblems on eight sheets, three by three, one for every set. python tools/emblems.py"""
import csv, pathlib, re
import numpy as np
from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parents[1]
SRC = ROOT / 'material/bilder'
CELL = 224
order = re.findall(r"e\('(\w+)', '([\w-]+)'", (ROOT / 'src/rpg/catalog/Emblems.ts').read_text())
boxes = {r['id']: r for r in csv.DictReader(open(SRC / 'medaljer.csv'))}
sheets = {}
for n, (name, id) in enumerate(order):
    i = n % 9
    sheet = sheets.setdefault(name, Image.new('RGBA', (CELL * 3, CELL * 3)))
    r = boxes[id]
    im = Image.open(SRC / pathlib.Path(r['file']).name.replace('.png', '.webp')).convert('RGBA')
    x, y, w, h = (int(r[k]) for k in 'xywh')
    c = im.crop((max(0, x - 14), max(0, y - 14), min(im.width, x + w + 14), min(im.height, y + h + 14)))
    # The ring in the middle of the cell, whatever sticks out over it.
    a = np.asarray(c)[..., 3] > 40
    ys, xs = np.where(a)
    c = c.crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1))
    k = (CELL - 6) / max(c.size)
    c = c.resize((round(c.width * k), round(c.height * k)), Image.LANCZOS)
    sheet.alpha_composite(c, (i % 3 * CELL + (CELL - c.width) // 2, i // 3 * CELL + (CELL - c.height) // 2))
for name, sheet in sheets.items():
    out = ROOT / f'src/assets/art/cards/emblems_{name}.webp'
    sheet.save(out, quality=80, alpha_quality=88, method=6)
    print(name, out.stat().st_size // 1024, 'KB')
