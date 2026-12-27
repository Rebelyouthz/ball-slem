"""Small pictures for the plan page: python pictures.py <face sheets from ElevenLabs>

Every painted name in pictures.json gets a thumbnail, every talking person a small sheet with their sixteen faces
(Vex has thirty-two), and those without a sheet a portrait cut out of a finished painting.
"""
import json
import sys
from pathlib import Path
from PIL import Image

GEN = Path(sys.argv[1])
ROOT = Path(__file__).resolve().parents[2]
ART = ROOT / 'src/assets/art'
OUT = ROOT / 'src/plan/art'
FACE, THUMB = 160, 160
OUT.mkdir(parents=True, exist_ok=True)


def save(im, name, q=78):
    im.save(OUT / f'{name}.webp', quality=q, method=4)


def grid(path, n, cell=FACE):
    return Image.open(GEN / f'{path}.png').convert('RGBA').resize((n * cell, n * cell), Image.LANCZOS)


for who, sheet in {'kaelen': 'kaelen_faces', **{w: f'expression_sheet_{w}' for w in 'ripper smith radio engineer nova overseer mother'.split()}}.items():
    save(grid(sheet, 4), f'face-{who}')

vex = Image.new('RGBA', (8 * FACE, 4 * FACE))
for i, sheet in enumerate(('vex_faces_one', 'vex_faces_two')):
    vex.paste(grid(sheet, 4), (i * 4 * FACE, 0))
save(vex, 'face-vex')

# x, y and width as shares of the painting's width and height. The cut is square.
CUTS = {
    'one': ('scene_school', .756, .285, .125),
    'elva': ('scene_queue', .69, .345, .135),
    'body': ('scene_queue', .372, .672, .078),
    'crew': ('scene_queue', .0, .555, .115),
}
for who, (scene, x, y, w) in CUTS.items():
    im = Image.open(GEN / f'{scene}.png').convert('RGB')
    side = round(w * im.width)
    left, top = round(x * im.width), round(y * im.height)
    save(im.crop((left, top, left + side, top + side)).resize((FACE, FACE), Image.LANCZOS), f'who-{who}')


def find(name):
    for folder in ('items', 'world', 'cards', 'deaths'):
        p = ART / folder / f'{name}.webp'
        if p.exists():
            return Image.open(p).convert('RGBA')
    raise SystemExit(f'no picture: {name}')


def thumb(name, out, size=THUMB):
    im = find(name)
    im = im.crop(im.getchannel('A').point(lambda v: 255 if v > 12 else 0).getbbox())
    im.thumbnail((size, size), Image.LANCZOS)
    save(im, out)


wanted = {v for v in json.loads((ROOT / 'tools/plan/pictures.json').read_text()).values() if v[0] != '@'}
wanted |= {f'chest_{c}' for c in 'wood gold cyber mythic lunch tools organ mail clam safe pig hive fridge clock bell ribs hand teeth'.split()}
wanted |= {'stamp_clock', 'season_card', 'cur_life', 'cur_shards', 'cur_gold', 'tab_archive', 'tab_quests', 'record', 'mem_gel', 'tab_genetics', 'tab_relics', 'contract', 'btn_pause'}
for name in sorted(wanted):
    thumb(name, f't-{name}')
thumb('contract', 'who-hr', FACE)
thumb('en_gripen', 'who-gripen', FACE)
print(len(list(OUT.glob('*.webp'))), 'pictures,', sum(p.stat().st_size for p in OUT.glob('*.webp')) // 1024, 'KB')
