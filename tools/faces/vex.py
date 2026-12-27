"""The thirty-two faces of Vex on one sheet, eight by four, all of them standing in the same place.

    python tools/faces/vex.py [picture with the mouths drawn in]

Prints where the mouth is in every painting that has it open, for src/ui/face/Mouths.ts.
"""
import sys, pathlib
import numpy as np
from PIL import Image, ImageDraw
from collections import deque

ROOT = pathlib.Path(__file__).resolve().parents[2]
CELL = 380
OUT = ROOT / 'src/assets/art/cards/faces_vex.webp'
#          calm talk wide blink wave happy laugh stars smug sly wink evil heartbroken sad bawl exhausted
#          nervous scared scream stalks grumpy angry roar suspicious think crosseyed disgust love yawn asleep silly hero
SPEAKS = [1, 2, 5, 6, 7, 9, 13, 14, 15, 17, 18, 21, 22, 27, 28]

def flood(m):
    """The separate pieces of a mask."""
    seen = np.zeros_like(m); parts = []
    H, W = m.shape
    for y, x in zip(*np.where(m)):
        if seen[y, x]: continue
        q = deque([(y, x)]); seen[y, x] = True; part = []
        while q:
            v, u = q.popleft(); part.append((v, u))
            for dv, du in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                p, o = v + dv, u + du
                if 0 <= p < H and 0 <= o < W and m[p, o] and not seen[p, o]: seen[p, o] = True; q.append((p, o))
        parts.append(np.array(part))
    return parts


def alone(sheet, i, n):
    """One face with everything that flies around it, also what reaches into the cells beside. `M` more on every side."""
    x, y = i % 4 * n, i // 4 * n
    im = sheet.crop((x - M, y - M, x + n + M, y + n + M))
    side = 240
    small = im.resize((side, side), Image.LANCZOS)
    a = np.asarray(small)[..., 3] > 30
    keep = np.zeros_like(a)
    lo, hi = side * M / (n + 2 * M), side * (n + M) / (n + 2 * M)
    for part in flood(a):
        cy, cx = part.mean(0)
        # Whatever has its middle in here belongs here.
        if lo <= cx <= hi and lo <= cy <= hi: keep[part[:, 0], part[:, 1]] = True
    k = np.asarray(Image.fromarray((keep * 255).astype('uint8')).resize(im.size, Image.BILINEAR), float) / 255
    out = np.asarray(im).copy(); out[..., 3] = (out[..., 3] * np.clip(k * 2.4, 0, 1)).astype('uint8')
    return Image.fromarray(out)


M = 90
cells = []
for name in ('vex-1', 'vex-2'):
    sheet = Image.open(ROOT / f'material/miner/{name}.webp').convert('RGBA')
    n = sheet.width // 4
    cells += [alone(sheet, i, n) for i in range(16)]


def body(im):
    """The jelly itself, without tears, hearts and steam: where it stands and how wide it is."""
    a = np.asarray(im).astype(int)
    green = (a[..., 3] > 120) & (a[..., 1] > a[..., 0] + 25) & (a[..., 1] > a[..., 2] + 12)
    cols = np.where(green.sum(0) > im.height * .16)[0]
    rows = np.where(green.sum(1) > im.width * .3)[0]
    return cols.min(), rows.min(), cols.max(), rows.max()


# Every one of them is laid over the first: same middle, same floor, same width.
x0, y0, x1, y1 = body(cells[0])
wide, mid, floor = x1 - x0, (x0 + x1) / 2, y1
res = Image.new('RGBA', (CELL * 8, CELL * 4))
done = []
for i, c in enumerate(cells):
    a0, b0, a1, b1 = body(c)
    k = min(1.08, max(.94, wide / (a1 - a0)))
    n = c.width - 2 * M
    # The middle of the body in the middle of the cell, and the floor a little above the lower edge.
    scale = CELL / (n * 1.13) * k
    t = Image.new('RGBA', (CELL, CELL))
    s = c.resize((round(c.width * scale), round(c.height * scale)), Image.LANCZOS)
    t.paste(s, (round(CELL * .485 - (a0 + a1) / 2 * scale), round(CELL * .92 - b1 * scale)))
    arr = np.asarray(t).copy(); arr[:2] = arr[-2:] = 0; arr[:, :2] = arr[:, -2:] = 0
    t = Image.fromarray(arr); done.append(t)
    res.paste(t, (i % 8 * CELL, i // 8 * CELL))
res.save(OUT, quality=80, alpha_quality=88, method=6)
print(OUT.stat().st_size // 1024, 'KB')


def mouth(im):
    """The biggest dark red hole in the lower half of the face, with the tongue in it."""
    a = np.asarray(im).astype(int)
    r, g, b, al = a[..., 0], a[..., 1], a[..., 2], a[..., 3]
    m = (al > 200) & (g < 105) & (r > g + 7) & (r > b - 12)
    m[:int(CELL * .56)] = False; m[int(CELL * .93):] = False; m[:, :int(CELL * .36)] = False; m[:, int(CELL * .8):] = False
    best = max(flood(m), key=len)
    p = np.array(best); ys, xs = p[:, 0], p[:, 1]
    lx, rx = xs.min(), xs.max(); cx = (lx + rx) // 2
    ly, ry = ys[xs <= lx + 2].mean(), ys[xs >= rx - 2].mean()
    column = ys[np.abs(xs - cx) <= 2]
    top, bottom = column.min(), column.max()
    # How square it is: how much of its box it fills. A bow fills two thirds.
    fill = len(p) / ((rx - lx + 1) * (ys.max() - ys.min() + 1))
    square = 2 if fill < .74 else 3 if fill < .82 else 4
    f = lambda v: round(float(v) / CELL, 4)
    return [f(lx - 3), f(ly), f(rx + 3), f(ry), f(top), f(bottom), square, round(min(.89, f(bottom) + .12), 4)]


view = Image.new('RGBA', res.size, (30, 36, 38, 255)); view.alpha_composite(res); d = ImageDraw.Draw(view)
for i in SPEAKS:
    m = mouth(done[i]); print(f'      {i}: {m},')
    ox, oy = i % 8 * CELL, i // 8 * CELL; P = lambda x, y: (ox + x * CELL, oy + y * CELL)
    d.line([P(m[0], m[1]), P((m[0] + m[2]) / 2, m[4]), P(m[2], m[3]), P((m[0] + m[2]) / 2, m[5]), P(m[0], m[1])], fill=(255, 255, 0, 255), width=3)
    d.line([P(.4, m[7]), P(.6, m[7])], fill=(255, 0, 255, 255), width=3)
if len(sys.argv) > 1: view.convert('RGB').resize((view.width * 2 // 3, view.height * 2 // 3)).save(sys.argv[1], quality=88)
