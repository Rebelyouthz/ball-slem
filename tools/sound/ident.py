"""ident.py — the sound of the studio's intro. Takes the fire, the blow and the drops from ident-base.mp3 and puts the
game's own sounds on top, at the moments that src/ui/ident/Act.ts says. Writes public/audio/ident.mp3."""
import json, pathlib, re, subprocess
import numpy as np

ROOT = pathlib.Path(__file__).resolve().parents[2]
SR = 44100
ACT = (ROOT / 'src/ui/ident/Act.ts').read_text()
CUE = {k: float(v) for k, v in re.findall(r'(\w+): ([\d.]+)', ACT[ACT.index('export const CUE'):ACT.index('} as const')])}
BANK = json.loads(subprocess.run(['node', '-e', '''
const t=require("fs").readFileSync("src/audio/Bank.generated.ts","utf8"), i=t.indexOf("{",t.indexOf("BANK"));
console.log(JSON.stringify(eval("("+t.slice(i,t.lastIndexOf("}")+1)+")")))'''], cwd=ROOT, capture_output=True, text=True, check=True).stdout)


def load(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(path), '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, 2).copy()


files = {}
out = np.zeros((int((CUE['end'] + 2.4) * SR), 2), np.float32)


def add(m, at, gain=1., pan=0., speed=1., fade=0.):
    if speed != 1.:
        x = np.arange(0, len(m) - 1, speed)
        m = np.stack([np.interp(x, np.arange(len(m)), m[:, c]) for c in (0, 1)], 1)
    m = m * gain * np.array([min(1, 1 - pan), min(1, 1 + pan)])
    if fade:
        n = min(len(m), int(fade * SR)); m[-n:] *= np.linspace(1, 0, n)[:, None] ** 1.5
    a = int(at * SR); n = min(len(m), len(out) - a)
    out[a:a + n] += m[:n]


def take(name, n=0):
    group = next(g for g, s in BANK.items() if name in s)
    if group not in files:
        b = load(ROOT / f'public/audio/bank/{group}.mp3')
        # Every bank begins with a tick at 50 ms. What the decoder adds before it moves all marks.
        tick = np.argmax(np.abs(b[:int(.2 * SR)]).max(1) > .05) / SR
        files[group] = (b, tick - .05)
    b, late = files[group]
    at, long_ = BANK[group][name][n * 2:n * 2 + 2]
    m = b[int((at + late) * SR):int((at + late + long_) * SR)].copy()
    # The bangs in the banks are pressed much harder than the intro is, so they come down to its level.
    return m / max(.05, np.abs(m).max()) * .52


def made(name, start=0., stop=99.):
    m = load(ROOT / f'tools/sound/ident/{name}.mp3')[int(start * SR):int(stop * SR)].copy()
    return m / max(.02, np.abs(m).max()) * .8


base = load(ROOT / 'tools/sound/ident-base.mp3')
add(base[:int(3.5 * SR)], 0, .95, fade=.9)
# The pieces are drawn together, with the blow itself backwards underneath, and then it falls.
blow = made('blow')
add(made('shards', 1.5 - CUE['blow'], 1.55), 0, .75)
riser = blow[int(.02 * SR):int(1.15 * SR)][::-1].copy()
riser *= np.linspace(0, 1, len(riser))[:, None] ** 2.2
add(riser, CUE['blow'] - len(riser) / SR - .03, .55)
add(made('arcs', .1), .5, .22, -.3, fade=.4)
add(blow[:int(2.6 * SR)], CUE['blow'], .8, fade=1.7)
add(made('arcs', .25), CUE['blow'] + .12, .34, .35, 1.15, fade=.8)
add(made('choir'), CUE['blow'] + .02, .42, fade=1.4)
# Somebody with a voice like a landslide says who made it, a little faster than he wanted to.
say = made('voice', .2)
say = np.stack([np.convolve(say[:, c], np.ones(3) / 3, 'same') for c in (0, 1)], 1)
add(say, CUE['blow'] + .2, .85, 0, 1.06)
deep = np.concatenate([np.zeros((int(.11 * SR), 2), np.float32), say * .5, np.zeros((SR, 2), np.float32)])
for n in (1, 2, 3):
    add(deep, CUE['blow'] + .2 + n * .085, .2 / n, (-1) ** n * .5, 1.06)
add(take('crystal-touch', 1), CUE['accent'], .3)
# Vex comes in, sees it, and gets an idea.
add(take('hop', 0), CUE['enter'] - .02, .3, -.8)
add(take('vex-hup', 0), CUE['enter'] + .04, .34, -.7)
add(take('land-water', 0), CUE['land'], .5, -.6)
add(take('squelch', 0), CUE['land'], .3, -.6)
add(take('hop', 2), CUE['land'] + .05, .25, -.5)
add(take('land-water', 1), CUE['stop'], .55, -.35)
add(take('squelch', 2), CUE['stop'], .34, -.35)
add(take('gasp', 0), CUE['stop'] + .06, .4, -.3)
add(take('stretch', 1), 3.17, .5, -.3, .8)
add(take('vex-evil', 2), 3.2, .62, -.3)
# The leap, and straight into it.
add(take('hop-high', 0), CUE['leap'], .55, -.2)
add(take('whoop', 0), CUE['leap'] + .01, .5, -.1)
add(take('pound', 0), CUE['hit'], .75)
add(take('splat-huge', 0), CUE['hit'], 1.)
add(take('burst-goo', 0), CUE['hit'] + .02, .6)
add(take('hit-armour', 0), CUE['hit'], .6, 0, .55)
# It cracks, and the slime pulls it together again.
add(made('shards', 1.2, 1.5)[::-1], CUE['hit'] + .02, .6, .3)
add(made('shards', .9, 1.5), CUE['hit'] + .45, .45, -.3)
add(take('bell', 0), CUE['hit'] + .01, .34, 0, 1.25, .8)
# Two turns, slower and slower: one breath of air every time an edge goes by.
half = [CUE['hit'] + (CUE['spun'] - CUE['hit']) * (1 - (1 - (i + .5) / 4) ** (1 / 2.3)) for i in range(4)]
for i, t in enumerate(half):
    add(take('gust', i), t - .12, .5 - i * .07, .5 * (-1) ** i, 1.7 - i * .22, .3)
    add(take('spurt', i), t, .28, -.5 * (-1) ** i)
add(take('vex-dizzy', 1), CUE['hit'] + .42, .55)
add(take('vex-wobble', 2), 4.52, .45)
# It sways, somebody understands, and down it comes.
add(take('rope-creak', 0), 4.6, .5, .3, .7)
add(take('rope-creak', 2), 4.86, .6, -.3, .62)
add(take('vex-ohno', 3), 5.02, .8)
add(take('gust', 5), 5.3, .6, 0, .9, .1)
add(take('cart-crash', 0), CUE['thud'], .95)
add(take('pound', 1), CUE['thud'], .95, 0, .8)
add(take('squash-kill', 0), CUE['thud'] + .01, 1.)
add(take('splat-huge', 0), CUE['thud'] + .03, .8, 0, .8)
# Up over everything.
add(base[int(4.7 * SR):int(6 * SR)], CUE['slime'] - .02, .9, fade=.4)
add(take('gush', 2), CUE['slime'] + .1, .4, -.4)
add(take('gush', 4), CUE['slime'] + .25, .4, .4)
# The name.
add(take('stretch', 3), CUE['cover'] + .02, .5, 0, .7)
add(take('squelch', 4), CUE['cover'] + .1, .55, 0, .8)
add(take('splat-big', 2), CUE['cover'] + .26, .9)
add(take('beat', 0), CUE['cover'] + .26, .8)
add(take('unlock', 0), CUE['cover'] + .24, .62, fade=1.6)
add(take('vex-tada', 1), CUE['cover'] + .62, .5)
add(made('choir-2'), CUE['cover'] + .24, .5, 0, 1.12, 1.)
# It swells, and squeaks, and there is no more room.
add(take('stretch', 1), CUE['swell'] - .08, .6, 0, .75, .1)
add(take('rope-creak', 1), CUE['swell'] + .1, .3, 0, 1.7, .1)
add(made('pop'), CUE['lift'] - .02, 1.05)
add(take('splat-huge', 0), CUE['lift'], .7, 0, .9)
add(take('gust', 3), CUE['lift'] + .08, .4, .2, .8)
for i in range(5):
    add(take('drip', i % 5), CUE['lift'] + .35 + i * .13, .26, (-1) ** i * .6)

# A gentle ceiling instead of a hard one, so that the blows can be loud without breaking.
out = np.tanh(out * 1.05) * .94
wav = pathlib.Path('/tmp') / 'ident-mix.f32'
wav.write_bytes(out.astype(np.float32).tobytes())
to = ROOT / 'public/audio/ident.mp3'
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-i', str(wav), '-af', f'afade=t=out:st={CUE["end"] + 1.2}:d=1.1', '-b:a', '160k', str(to)], check=True)
wav.unlink()
print(round(len(out) / SR, 2), 's', to.stat().st_size // 1024, 'KB')
