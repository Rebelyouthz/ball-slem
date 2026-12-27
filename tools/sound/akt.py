"""New story lines: fetches what has been recorded, masters it like every other voice and writes how long each one is.
Usage: python akt.py <raw folder with sv-p2-01.mp3 …>. Run from tools/sound. Reads src/story/ActSeconds.ts and only replaces what is there."""
import sys, os, json, re, glob
TAKES = os.path.abspath(sys.argv[1]); HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(HERE, '..', '..')
sys.argv = ['roster.py', 'a', 'b', 'c']
src = open(os.path.join(HERE, 'roster.py')).read().split('def one(x)')[0]
exec(src.replace('os.path.dirname(__file__)', repr(HERE)))
to = os.path.join(ROOT, 'src/story/ActSeconds.ts'); text = open(to).read()
have = {l: json.loads(re.search(rf'  {l}: (\{{.*?\}})', text, re.S)[1]) for l in ('sv', 'en')}
def do(f):
    lang, name = os.path.basename(f)[:-4].split('-', 1)
    _, sec = master(f, os.path.join(ROOT, f'public/audio/lines/{lang}/{name}.mp3')); return lang, name, round(sec, 2)
with cf.ThreadPoolExecutor(4) as ex:
    for lang, name, sec in ex.map(do, sorted(glob.glob(TAKES + '/*.mp3'))): have[lang][name] = sec
line = lambda l: json.dumps(dict(sorted(have[l].items())))
open(to, 'w').write("/** Written by tools/sound/akt.py: how long each recording is. */\nexport const ACT_SECONDS: Record<'sv' | 'en', Record<string, number>> = {\n  sv: " + line('sv') + ',\n  en: ' + line('en') + ',\n};\n')
print({l: len(have[l]) for l in have}, 'sekunder', round(sum(sum(v.values()) for v in have.values())))
