"""bank.py <cut series dir> — packs every take into one sound file per group, so that the game can load a whole monster
or a whole menu with one request and decode it in one go. Writes public/audio/bank/*.mp3 and src/audio/Bank.generated.ts.

Every file begins with a tick at 50 ms. Browsers disagree on how much silence an mp3 starts with; the game finds the tick
and moves all the marks by the difference. Loops and rooms are files of their own."""
import sys,os,re,glob,subprocess,json,collections,concurrent.futures as cf,numpy as np
sys.path.insert(0,os.path.dirname(__file__)); import serie
SR=serie.SR; CUT=sys.argv[1]; RAW='material/ljud'; OUT='public/audio/bank'
GROUPS=[ # the first pattern that fits decides
 ('foe-mimic',r'mimic-'),*[('foe-'+k,k+'-(call|hurt|die)$') for k in 'bat spider beetle crawler spore drone turret mech leech prism puff jelly thorn gripen stamp scissor floor frog clerk worm fake hush'.split()],
 *[('boss-'+k,k+'-(roar|attack|hurt|die)$') for k in 'borr kryo kolos smed seraf eye'.split()],('boss','boss-'),
 ('chest','chest-'),('cart','cart-'),('school',r'(whistle|crowd|springboard|chalk|right|wrong)'),
 ('prize',r'(medal|level-up|new-move|record|quest|chapter|secret|season|streak|star$|almost|revive|evolve|unlock|gold-rain|drumroll|reward-|stamp-day|tally)'),
 ('ui',r'(ui-|toast|stamp$)'),
 ('vex',r'(vex-|yelp|whoop|grumble|gasp|gulp|sob|laugh)'),
 ('death',r'(death-|eye-pop|eye-roll|flat$|fry|fall-scream|crash|post|party)'),
 ('gore',r'(splat|squelch|rip$|slice|crunch|bones|spurt|gush|guts|bits|bolts|glassbits|boing|teeth|eyeball|suck|stretch|slide|hole|flatten|zap|puke|burst-|dissolve|squash-kill)'),
 ('guns',r'(pistol|wire|swarm|disc|graviton|shotgun|rail|reload|empty|charge-up|harpoon|snot|coffin|ricochet)'),
 ('world',r'(lava-|acid-|ice-crack|crystal-touch|mushroom|gust|pebbles|lantern|rope-creak|gears|press|spikes|fuse|boulder|bat-wings|pipe-steam|hatch|wake-lamp|rocks|crumble|glass-break|pane|steam|door|vault-door|power-on|neon|bell)'),
 ('work',r'(anvil|beam|brick|built|chain|crane|crew|drill|hammers|implant|knock|latch|nail|part$|plate|quench|ratchet|roof|stitch|surgery-saw|syringe|tank|weld|smelt|pour|attach|engrave|polish|glass-creak)'),
 ('move',r'(hop|land-|cling|wall-kick|dash|step|rope-|head|roll|pound|rocket-jump|boot|perfect|slow-|beat|hit-|crit|parry|coin|shard|plasma|drip|spark)')]
# The sounds the game has always had go on living among the new ones.
OLD={'jump':'hop','land':'land-firm','wall':'cling','tear':'rip','coin':'coin','pistol':'pistol','splash':'splat-big','ouch':'yelp','snore':'vex-snore','lick':'vex-lick','belch':'vex-burp','smooch':'vex-kiss','giggle':'vex-ha','snicker':'vex-evil','strain':'vex-effort','wow':'gasp','whimper':'sob','dazed':'vex-dizzy','drip':'drip','burst':'burst-goo','gib':'guts','button':'ui-tap','shotgun':'shotgun','rail':'rail','metal':'hit-armour','glass':'burst-crystal','dash':'dash','card':'ui-card','wood':'beam','skewer':'spikes','plunge':'land-water'}
def group(n): return next(g for g,p in GROUPS if re.match(p,n))
def one(n,f,raw):
    m=serie.load(f)
    if raw:
        e=20*np.log10(serie.env(m)/serie.env(m).max()); on=np.where(e>-46)[0]; a=max(0,on[0]-int(.004*SR)); m=m[a:on[-1]+int(.05*SR)].copy()
        m=serie.finish(m,bool(serie.SOFT.match(n)))
    return m
def main():
    takes=collections.defaultdict(list)
    for f in sorted(glob.glob(RAW+'/*.mp3')):
        n=re.sub(r'\.\d+\.mp3$','',os.path.basename(f))
        if not n.startswith(('amb-','loop-')): takes[n].append((f,True))
    for f in sorted(glob.glob(CUT+'/*.mp3')):
        n=re.sub(r'-\d+\.mp3$','',os.path.basename(f))
        if not n.startswith('loop-'): takes[n].append((f,False))
    for k,n in OLD.items():
        for f in sorted(glob.glob(f'public/audio/{k}[01].mp3')): takes[n].append((f,True))
    jobs=[(n,f,r) for n,l in takes.items() for f,r in l]
    with cf.ThreadPoolExecutor(4) as x: done=list(x.map(lambda j:(j[0],one(j[0],j[1],j[2])),jobs))
    banks=collections.defaultdict(lambda:collections.defaultdict(list))
    for n,m in done:
        if m is not None and len(m)>.03*SR: banks[group(n)][n].append(m)
    os.makedirs(OUT,exist_ok=True)
    for f in glob.glob(OUT+'/*.mp3'): os.remove(f)
    index={}; gap=np.zeros(int(.06*SR))
    tick=np.zeros(int(.12*SR)); i=int(.05*SR); tick[i:i+90]=np.hanning(90)*.9*np.sin(np.arange(90)*.9)
    def write(g):
        parts=[tick]; at=len(tick); marks={}
        for n,l in sorted(banks[g].items()):
            for m in l:
                marks.setdefault(n,[]).extend([round(at/SR,3),round(len(m)/SR,3)]); parts+=[m,gap]; at+=len(m)+len(gap)
        pcm=(np.clip(np.concatenate(parts),-1,1)*32767).astype('<i2').tobytes()
        subprocess.run(['ffmpeg','-y','-v','error','-f','s16le','-ar',str(SR),'-ac','1','-i','-','-c:a','libmp3lame','-b:a','96k',f'{OUT}/{g}.mp3'],input=pcm,check=True)
        return g,marks,at/SR
    with cf.ThreadPoolExecutor(4) as x:
        for g,marks,dur in x.map(write,sorted(banks)): index[g]=marks; print(f'{g:13}{len(marks):4} namn {sum(len(v)//2 for v in marks.values()):4} ljud {dur:6.1f} s {os.path.getsize(f"{OUT}/{g}.mp3")//1024:5} KB')
    loops=[]
    for f in sorted(glob.glob(RAW+'/amb-*.mp3')+glob.glob(RAW+'/serier/loop-*.mp3')):
        n=re.sub(r'\.\d+\.mp3$','',os.path.basename(f))
        if n in loops: continue
        loops.append(n); subprocess.run(['ffmpeg','-y','-v','error','-i',f,'-af','highpass=f=35,loudnorm=I=-21:TP=-3','-ar','44100','-c:a','libmp3lame','-b:a','96k',f'{OUT}/{n}.mp3'],check=True)
    body=',\n'.join(f" '{g}':{{"+','.join(f"'{n}':{json.dumps(v,separators=(',',':'))}" for n,v in m.items())+'}' for g,m in index.items())
    open('src/audio/Bank.generated.ts','w').write(f"// Written by tools/sound/bank.py. [start, length, start, length …] in seconds.\nexport const BANK={{\n{body},\n}} as const;\nexport const LOOPS={json.dumps(loops)} as const;\n")
if __name__=='__main__': main()
