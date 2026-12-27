"""Builds the reference boards for the picture package: python ref.py <pictures from ElevenLabs> <out>

A board shows the model what things look like, so it has no text, one calm background and big pictures.
No job needs more than three boards, because Antigravity takes no more than three.
"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage

GEN, OUT = Path(sys.argv[1]), Path(sys.argv[2])
ART = Path(__file__).resolve().parents[2] / 'src/assets/art'
OUT.mkdir(parents=True, exist_ok=True)
BACK = (43, 52, 58)


def trim(im):
    im = im.convert('RGBA')
    box = im.getchannel('A').point(lambda v: 255 if v > 12 else 0).getbbox()
    return im.crop(box) if box else im


def item(name):
    for folder in ('items', 'world', 'cards', 'deaths'):
        p = ART / folder / f'{name}.webp'
        if p.exists():
            return Image.open(p).convert('RGBA')
    raise SystemExit('no picture: ' + name)


def cell(sheet, cols, rows, at, pad=0):
    im = Image.open(GEN / f'{sheet}.png').convert('RGBA')
    w, h = im.width / cols, im.height / rows
    c, r = at % cols, at // cols
    return im.crop((round(c * w + pad), round(r * h + pad), round((c + 1) * w - pad), round((r + 1) * h - pad)))


def alone(im):
    """Take away what sticks in from the neighbouring cells."""
    a = np.asarray(im).copy()
    lab, n = ndimage.label(a[..., 3] > 12)
    if n < 2:
        return im
    size = ndimage.sum(np.ones_like(lab), lab, range(1, n + 1))
    edge = set(np.unique(np.concatenate([lab[:3].ravel(), lab[-3:].ravel(), lab[:, :3].ravel(), lab[:, -3:].ravel()])))
    for k in range(1, n + 1):
        if k in edge and size[k - 1] < size.max():
            a[lab == k] = 0
    return Image.fromarray(a)


def crop(sheet, box):
    im = Image.open(GEN / f'{sheet}.png').convert('RGBA')
    x0, y0, x1, y1 = box
    return im.crop((round(x0 * im.width), round(y0 * im.height), round(x1 * im.width), round(y1 * im.height)))


def fit(im, w, h, grow=2.2):
    k = min(w / im.width, h / im.height, grow)
    return im.resize((max(1, round(im.width * k)), max(1, round(im.height * k))), Image.LANCZOS)


def board(name, pictures, cols, rows, cw, ch, gap=18, fill=False, foot=False, grow=2.2, back=BACK):
    im = Image.new('RGB', (cols * cw + (cols + 1) * gap, rows * ch + (rows + 1) * gap), (0, 0, 0) if fill else back)
    for i, p in enumerate(pictures):
        if p is None:
            continue
        x, y = gap + (i % cols) * (cw + gap), gap + (i // cols) * (ch + gap)
        if fill:
            k = max(cw / p.width, ch / p.height)
            q = p.convert('RGB').resize((round(p.width * k), round(p.height * k)), Image.LANCZOS)
            dx, dy = (q.width - cw) // 2, (q.height - ch) // 2
            im.paste(q.crop((dx, dy, dx + cw, dy + ch)), (x, y))
        else:
            q = fit(trim(p), cw, ch, grow)
            im.paste(q, (x + (cw - q.width) // 2, y + (ch - q.height if foot else (ch - q.height) // 2)), q)
    save(name, im)


def save(name, im, side=2048):
    if max(im.size) > side:
        k = side / max(im.size)
        im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
    im.convert('RGB').save(OUT / f'{name}.jpg', quality=88, optimize=True, progressive=True)
    print(name, im.size, (OUT / f'{name}.jpg').stat().st_size // 1024, 'kB')


def scene(name, sheet, width=1792):
    im = Image.open(GEN / f'{sheet}.png').convert('RGB')
    save(name, im.resize((width, round(im.height * width / im.width)), Image.LANCZOS))


# Style and people
board('stil', [Image.open(GEN / f'{n}.png') for n in ('cover_fall_wide', 'scene_jar', 'cover_family_wide', 'room_clinic', 'scene_street', 'scene_steps')], 3, 2, 672, 378, 8, fill=True)
one, two = 'vex_faces_one', 'vex_faces_two'
board('vex', [alone(cell(one, 4, 4, i)) for i in (0, 2, 6, 9)] + [alone(cell(two, 4, 4, i)) for i in (0, 4, 8, 14)], 4, 2, 480, 480)
board('ettan', [crop('scene_school', (.655, .29, .985, .86)), crop('scene_upwards', (.22, .06, .40, .43))], 2, 1, 900, 900, back=(16, 20, 22), grow=3)
heads = [('kaelen_faces', 0), ('expression_sheet_ripper', 0), ('expression_sheet_smith', 0), ('expression_sheet_radio', 0), ('expression_sheet_engineer', 0)]
board('folk', [item('nb_' + n) for n in ('kaelen', 'ripper', 'smith', 'radio', 'engineer')] + [cell(s, 4, 4, i) for s, i in heads], 5, 2, 380, 560, foot=True)
board('nova', [cell('expression_sheet_nova', 4, 4, 0), crop('scene_queue', (.645, .34, .865, .62)), cell('expression_sheet_mother', 4, 4, 0)], 3, 1, 660, 760, grow=3)
board('maskiner', [item(f'bx_{i}') for i in range(6)] + [cell('expression_sheet_overseer', 4, 4, 0), item('en_gripen')], 4, 2, 480, 560)

# Creatures and things
ENEMIES = 'crawler bat beetle spider leech drone jelly spore puff thorn mech turret prism mimic stamp scissor floor frog clerk worm fake hush gripen'.split()
board('fiender', [item('en_' + n) for n in ENEMIES] + [item('sh_keeper')], 6, 4, 320, 320, 12)
guns = 'pistol shotgun smartswarm railgun monowire graviton orbitalsaw coffin'.split()
mods = 'long flare cool hic fire acid shard wrap kick steady feed teeth'.split()
board('vapen', [item('wpn_' + n) for n in guns] + [item('mod_' + n) for n in mods], 4, 5, 480, 300)
board('saker', [item(n) for n in 'st_key st_hammer st_seal st_valve pr_lantern pr_crate rel_goldtooth rel_hourglass rel_bioheart cur_gold tab_archive record gw_lunch pr_tnt st_code tab_quests'.split()], 4, 4, 460, 420)
board('medaljer', [item('medal_' + n) for n in 'boiler second twins group haul gold'.split()], 3, 2, 640, 640)
board('kort', [item(n) for n in 'k9 k11 e10 e11 b10 b12 v9 v12'.split()], 4, 2, 480, 604, 12, fill=True)
board('dodar', [item('die_' + n) for n in 'saw gear floor press shot spikes lava acid laser frost volt bomb'.split()], 4, 3, 480, 480)
board('kistor', [item('chest_' + n) for n in 'wood gold cyber mythic lunch tools organ mail clam safe pig hive fridge clock bell ribs hand teeth'.split()] + [item('stamp_clock'), item('season_card')], 5, 4, 390, 390)

# Village
stages = ['building_stages_clinic', 'forge_stages', 'building_stages_genelab', 'building_stages_pods', 'building_stages_mast', 'building_stages_refinery', 'building_stages_vault']
board('hus', [cell(s, 2, 2, 3) for s in stages] + [cell('building_stages_clinic', 2, 2, 0)], 4, 2, 490, 560, foot=True)
board('figurer', [Image.open(GEN / 'puppet_parts_kaelen.png'), Image.open(GEN / 'smith_parts.png')], 2, 1, 960, 1000)
board('miner', [Image.open(GEN / 'kaelen_faces.png')], 1, 1, 1500, 1500, 24)

# Finished paintings
for name, sheet in dict(burken='scene_jar', lampor='scene_lamps', vagnen='cover_cart_wide', ogat='cover_eye_wide', kliniken='rich_clinic', salen='scene_school', gatan='scene_street', trappan='scene_steps', kon='scene_queue', uppat='scene_upwards').items():
    scene(name, sheet)
