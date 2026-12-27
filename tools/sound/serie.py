"""serie.py <in dir> <out dir> [names…] — cuts a take that holds several versions of one sound into single sounds,
cleans, fades and levels them, and writes <name>-<n>.mp3. Prints how many each name gave."""
import sys,glob,os,subprocess,re,numpy as np,librosa,concurrent.futures as cf
from scipy.signal import butter,sosfiltfilt
SR=44100
MOST=6
# Quiet by nature: these stay under the rest.
SOFT=re.compile(r'^(ui-|vex-(blink|snore$|mumble|hum|whistle|scratch|bubble$|phew)|pebbles|lantern|rope-creak|gust|chalk|beat|toast|eyeball|polish|engrave|hush-call|spore-call)')
SINGLE=re.compile(r'^(medal|level-up|new-move|record|quest|chapter|secret|season|streak|star|almost|revive|evolve|unlock|gold-rain|drumroll|loop-|boss-)')
def load(f):
    y,_=librosa.load(f,sr=SR,mono=False); y=np.atleast_2d(y)
    m=y.mean(0) if y.shape[0]==1 or (y.mean(0)**2).sum()>.55*max((c**2).sum() for c in y) else y[np.argmax((y**2).sum(1))]
    return sosfiltfilt(butter(2,38/(SR/2),'high',output='sos'),m)
def env(m,ms=8):
    w=int(ms/1000*SR); return np.sqrt(np.convolve(m*m,np.ones(w)/w,'same'))+1e-9
LENGTH=[(r'^(borr|kryo|kolos|smed|seraf|eye)-roar',2.4),(r'^(borr|kryo|kolos|smed|seraf|eye)-die',3.2),(r'^(borr|kryo|kolos|smed|seraf|eye)-attack',1.7),(r'^(borr|kryo|kolos|smed|seraf|eye)-hurt',.9),
 (r'-call$',.85),(r'-hurt$',.42),(r'-die$',1.3),(r'^chest-quick',.5),(r'^chest-',1.7),(r'^cart-',1.0),(r'^(ui-|toast)',.35),(r'^vex-(hum|whistle|mumble|snore|dizzy)',1.5),(r'^vex-',.6),
 (r'^(crowd|smelt|pour|guts|gush|bits|bolts|glassbits|teeth|slide|stretch|gust|boulder|bat-wings|pebbles|tally|fuse-burn|slow-)',1.3)]
length=lambda n:next((v for k,v in LENGTH if re.search(k,n)),.7)
def spans(d,hop,limit,gap):
    on=d>limit; out=[]; i=0
    while i<len(on):
        if on[i]:
            j=i
            while j<len(on) and on[j:j+gap].any(): j+=1
            out.append([i*hop,j*hop]); i=j
        else: i+=1
    return out
def cut(m,name):
    """Where the single sounds are: [start, end] in samples."""
    want=length(name); e=env(m,14); db=20*np.log10(e/e.max()); hop=int(.005*SR); d=db[::hop]; best=[]
    power=lambda a,b:10*np.log10((m[a:b]**2).max()+1e-12)
    # Silence between them, if there is any.
    for limit in (-36,-30,-25,-20,-16):
        for gap in (34,20,12):
            got=spans(d,hop,limit,gap); top=max((power(a,b) for a,b in got),default=0)
            good=[x for x in got if .05*SR<x[1]-x[0]<max(2.2*want,1.0)*SR and power(*x)>top-15]
            if len(good)>=3 and len(good)>len(best) and (not best or len(good)<=9): best=good
        if len(best)>=4: break
    if len(best)>=3: return best,False
    # One long take: the loudest places, each from the valley before to the valley after.
    w=int(.045*SR); q=np.convolve(m*m,np.ones(w)/w,'same')[::hop]+1e-12; q=10*np.log10(q/q.max()); L=int(want*SR/hop); free=np.ones(len(q),bool); out=[]
    rise=np.array([q[i]-q[max(0,i-24):i+1].min() for i in range(len(q))])
    score=q+rise*.6
    for _ in range(MOST):
        s2=np.where(free,score,-1e9); p=int(np.argmax(s2))
        if s2[p]<-22: break
        lo=max(0,p-int(.22*L)-10); a=lo+int(np.argmin(q[lo:max(lo+1,p-3)])) if p>4 else 0
        r0=min(len(q)-1,a+int(.7*L)); r1=min(len(q),a+int(1.45*L)); z=r0+int(np.argmin(q[r0:max(r0+1,r1)]))
        free[max(0,a-int(.35*L)):min(len(q),z+int(.2*L))]=False
        if z-a>.5*L: out.append([a*hop,z*hop])
    return sorted(out),True
def finish(m,soft,raw=False):
    e=env(m,4); db=20*np.log10(e/e.max()); a=max(0,int(np.argmax(db>-32))-int(.003*SR)); b=len(db)-int(np.argmax(db[::-1]>-46))
    m=m[a:min(len(m),b+int(.03*SR))].copy()
    fi=int((.012 if raw else .0015)*SR); m[:fi]*=np.linspace(0,1,fi); fo=min(len(m)//2,int(max(.03,min(.3 if raw else .2,len(m)/SR*(.25 if raw else .16)))*SR)); m[-fo:]*=np.cos(np.linspace(0,np.pi/2,fo))**1.5
    w=int(.05*SR); loud=10*np.log10(np.convolve(m*m,np.ones(w)/w,'same').max()+1e-12)
    m*=min(30,10**(((-19 if soft else -14)-loud)/20))
    t=.5; o=np.abs(m)>t; m[o]=np.sign(m[o])*(t+(.86-t)*np.tanh((np.abs(m[o])-t)/(.86-t)))
    return m
def write(m,f):
    subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(SR),'-ac','1','-i','-','-codec:a','libmp3lame','-b:a','96k',f],input=m.astype('<f4').tobytes(),check=True)
    return os.path.getsize(f)
def one(a):
    name,files,out=a; k=0; size=0; long=[]
    for f in files:
        m=load(f)
        parts,raw=([[0,len(m)]],False) if SINGLE.match(name) else cut(m,name)
        pick=[finish(m[max(0,s-(0 if raw else int(.02*SR))):e+(0 if raw else int(.12*SR))],bool(SOFT.match(name)),raw) for s,e in parts]
        pick=[p for p in pick if .035<len(p)/SR<(12 if SINGLE.match(name) else 5.5)]
        # Of many, the ones nearest the usual length: neither the clipped one nor two that ran together.
        if len(pick)>MOST:
            mid=np.median([len(p) for p in pick]); keep=set(np.argsort([abs(len(p)-mid) for p in pick])[:MOST]); pick=[p for i,p in enumerate(pick) if i in keep]
        for p in pick:
            if k>=MOST: break
            k+=1; size+=write(p,f'{out}/{name}-{k}.mp3'); long.append(round(len(p)/SR,2))
    return name,k,size,long
if __name__=='__main__':
    src,out=sys.argv[1:3]; want=set(sys.argv[3:]); os.makedirs(out,exist_ok=True); by={}
    for f in sorted(glob.glob(src+'/*.mp3')):
        n=os.path.basename(f)[:-4].rsplit('.',1)[0]
        if not want or n in want: by.setdefault(n,[]).append(f)
    with cf.ProcessPoolExecutor(4) as ex: res=list(ex.map(one,[(n,fs,out) for n,fs in by.items()]))
    for n,k,s,l in res: print(f'{n:18}{k} st {s//1024:4} KB  {l}'+('   FÅ' if k<3 and not SINGLE.match(n) else ''))
    print(len(res),'namn',sum(r[1] for r in res),'ljud',sum(r[2] for r in res)//1024,'KB')
