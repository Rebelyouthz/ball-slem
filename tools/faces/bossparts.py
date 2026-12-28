"""The part that each boss leaves behind, cut out of its own painting. python tools/faces/bossparts.py [picture to check]"""
import sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ART = 'src/assets/art/world/'
OUT = 'src/assets/art/items/'
SIZE = 220
# File, shape, and its corners as shares of the picture.
PARTS = [
    ('bx_0', 'poly', [(.545, .27), (.63, .2), (.74, .2), (.79, .3), (1, .3), (1, .42), (.78, .52), (.76, .62), (.62, .64), (.56, .5)]),
    ('bx_1', 'poly', [(.24, .06), (.5, 0), (.76, .06), (.74, .205), (.6, .158), (.5, .143), (.4, .158), (.27, .205)]),
    ('bx_2', 'round', [(.235, .425), (.768, .845)]),
    ('bx_3_arm', 'poly', [(.28, .6), (.72, .6), (1, .66), (1, 1), (0, 1), (0, .66)]),
    ('bx_4_wing', 'poly', [(0, 0), (1, 0), (1, 1), (0, 1)]),
    ('bx_5', 'round', [(.225, .275), (.79, .79)]),
]


def edge(im, r=5):
    """A dark line and a light rim, like everything else on the shelves."""
    a = im.getchannel('A')
    wide = a.filter(ImageFilter.MaxFilter(r * 2 + 1)).filter(ImageFilter.GaussianBlur(1))
    out = Image.new('RGBA', im.size, (6, 12, 16, 255)); out.putalpha(wide); out.alpha_composite(im)
    return out


def main():
    import glob
    sheet = Image.new('RGB', (6 * 240, 240), (60, 66, 72))
    for i, (name, shape, at) in enumerate(PARTS):
        src = Image.open(glob.glob(f'src/assets/art/*/{name}.webp')[0]).convert('RGBA')
        big = src.resize((src.width * 2, src.height * 2), Image.LANCZOS)
        m = Image.new('L', big.size, 0)
        box = [(x * big.width, y * big.height) for x, y in at]
        d = ImageDraw.Draw(m)
        d.polygon(box, fill=255) if shape == 'poly' else d.ellipse([*box[0], *box[1]], fill=255)
        m = m.filter(ImageFilter.GaussianBlur(1.4))
        big.putalpha(Image.fromarray(np.minimum(np.asarray(big.getchannel('A')), np.asarray(m))))
        big = big.crop(big.getchannel('A').point(lambda v: 255 if v > 20 else 0).getbbox())
        k = (SIZE - 16) / max(big.size)
        big = big.resize((round(big.width * k), round(big.height * k)), Image.LANCZOS)
        c = Image.new('RGBA', (SIZE, SIZE)); c.alpha_composite(big, ((SIZE - big.width) // 2, (SIZE - big.height) // 2))
        c = edge(c)
        c.save(f'{OUT}bp_{i}.webp', quality=88, method=6)
        sheet.paste(c, (i * 240 + 10, 10), c)
    if len(sys.argv) > 1: sheet.save(sys.argv[1])


main()
