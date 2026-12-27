"""Cuts the painted faces for the talks: lines the sixteen up on the head, and makes one sheet per person.

    python tools/faces/prepare.py <out folder> [who …]

The paintings are four by four and nearly in the same place. Nearly is not enough when the mouth of one
is laid over the face of another, so every cell is moved until its head lies over the first one.
"""
import sys, json, pathlib
import numpy as np
from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parents[2]
WHO = ['smith', 'kaelen', 'ripper', 'radio', 'engineer', 'mother', 'overseer', 'nova']
CELL = 440
# The part of the head that does not move when somebody speaks: brow, nose bridge, hair. x0 y0 x1 y1 as shares.
STILL = {'smith': (.25, .02, .8, .3), 'kaelen': (.2, .05, .85, .45), 'ripper': (.2, .02, .8, .3), 'radio': (.1, .1, .9, .45),
         'engineer': (.1, .02, .9, .32), 'mother': (.2, .02, .8, .28), 'overseer': (.1, .1, .9, .3), 'nova': (.1, .5, .9, .95)}

# Those who hang in the air: nothing of theirs is lower than this.
# Whose hat or head needs a little more air over it.
DOWN = {'mother': .022}
ENDS = {'mother': .985, 'overseer': .985, 'nova': .985}


def grey(im):
    a = np.asarray(im.convert('RGBA'), float) / 255
    return (a[..., :3] @ [.3, .59, .11]) * a[..., 3]


def shift(a, b):
    """How far `b` has to move to lie over `a`, by phase correlation, to a third of a pixel."""
    w = np.outer(np.hanning(a.shape[0]), np.hanning(a.shape[1]))
    f = np.fft.fft2((a - a.mean()) * w) * np.conj(np.fft.fft2((b - b.mean()) * w))
    c = np.fft.ifft2(f / (np.abs(f) + 1e-3)).real
    y, x = np.unravel_index(c.argmax(), c.shape)

    def fine(l, m, r):
        d = l - 2 * m + r
        return 0 if d == 0 else .5 * (l - r) / d
    H, W = c.shape
    fy = y + fine(c[(y - 1) % H, x], c[y, x], c[(y + 1) % H, x])
    fx = x + fine(c[y, (x - 1) % W], c[y, x], c[y, (x + 1) % W])
    return (fx - W if fx > W / 2 else fx, fy - H if fy > H / 2 else fy)


def main():
    out = pathlib.Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
    for who in sys.argv[2:] or WHO:
        sheet = Image.open(ROOT / f'material/miner/{who}.webp').convert('RGBA')
        n = sheet.width // 4
        cells = [sheet.crop((i % 4 * n, i // 4 * n, i % 4 * n + n, i // 4 * n + n)) for i in range(16)]
        x0, y0, x1, y1 = [round(v * n) for v in STILL[who]]
        ref = grey(cells[0])[y0:y1, x0:x1]
        res = Image.new('RGBA', (CELL * 4, CELL * 4))
        moved = []
        for i, c in enumerate(cells):
            dx, dy = shift(ref, grey(c)[y0:y1, x0:x1]) if i else (0, 0)
            if abs(dx) > n * .06 or abs(dy) > n * .06 or who == 'nova': dx = dy = 0
            moved.append((round(float(dx), 1), round(float(dy), 1)))
            # Out of the whole sheet: some heads reach a little into the cell above. What comes in from the
            # one below is wiped away, and there is an empty pixel all around.
            c = sheet.transform((n, n), Image.AFFINE, (1, 0, i % 4 * n - dx, 0, 1, i // 4 * n - dy - DOWN.get(who, 0) * n), Image.BICUBIC).resize((CELL, CELL), Image.LANCZOS)
            a = np.asarray(c).copy(); a[:2] = a[-2:] = 0; a[:, :2] = a[:, -2:] = 0
            if who in ENDS: a[round(ENDS[who] * CELL):] = 0
            res.paste(Image.fromarray(a), (i % 4 * CELL, i // 4 * CELL))
        res.save(out / f'faces_{who}.webp', quality=76, alpha_quality=85, method=6)
        print(who, (out / f'faces_{who}.webp').stat().st_size // 1024, 'KB', moved)


main()
