"""sfx_master.py outdir [names…] — trims, cleans and levels raw takes so they sit beside the sounds the game already has.
Writes <name>-<n>.mp3 (44.1 kHz mono) and prints one line each. Ambience has its own script."""
import sys,glob,os,subprocess,json,re,numpy as np,librosa,concurrent.futures as cf
from scipy.signal import butter,sosfiltfilt
S='/tmp/claude-0/s/826518629976/scratchpad'
SOFT={'step','drip','plasma','spark','land-soft','hop-low','roll','ratchet','nail','pane','latch','glass-creak'}   # quiet by nature
LONG={'steam','chain','rocks','crumble','weld','tank','quench','crane','power-on','vault-door','bell','knock','glass-break'}
def one(f):
    n,k=re.match(r'(.+)\.(\d+)$',os.path.basename(f)[:-4]).groups()
    y,sr=librosa.load(f,sr=44100,mono=False); y=np.atleast_2d(y)
    m=y.mean(0) if y.shape[0]>1 and (y.mean(0)**2).sum()>.55*max((c**2).sum() for c in y) else y[np.argmax((y**2).sum(1))]
    m=sosfiltfilt(butter(2,32/(sr/2),'high',output='sos'),m)
    w=int(.004*sr); e=np.sqrt(np.convolve(m*m,np.ones(w)/w,'same'))+1e-9; top=e.max(); db=20*np.log10(e/top)
    a=max(0,np.argmax(db>-30)-int(.004*sr)); b=len(db)-np.argmax(db[::-1]>(-52 if n in LONG or n.startswith(('reward','death','built','fuse','boot')) else -44))
    m=m[a:min(len(m),b+int(.03*sr))]
    fi=int(.0015*sr); m[:fi]*=np.linspace(0,1,fi); fo=min(len(m)//2,int(max(.03,min(.22,len(m)/sr*.16))*sr)); m[-fo:]*=np.cos(np.linspace(0,np.pi/2,fo))**1.5
    w=int(.05*sr); loud=lambda x:10*np.log10(np.convolve(x*x,np.ones(w)/w,'same').max()+1e-12)
    aim=-19 if n in SOFT else -14
    g=10**((aim-loud(m))/20); m=m*min(g,30)
    # A soft knee above -6 dB instead of a hard ceiling.
    t=.5; o=np.abs(m)>t; m[o]=np.sign(m[o])*(t+(.86-t)*np.tanh((np.abs(m[o])-t)/(.86-t)))
    out=f'{sys.argv[1]}/{n}-{k}.mp3'
    r=subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar','44100','-ac','1','-i','-','-codec:a','libmp3lame','-b:a','96k',out],input=m.astype('<f4').tobytes(),capture_output=True)
    return n,int(k),len(m)/sr,20*np.log10(np.abs(m).max()),loud(m),os.path.getsize(out),r.stderr.decode()[:80]
if __name__=='__main__':
    os.makedirs(sys.argv[1],exist_ok=True); want=set(sys.argv[2:])
    fs=[f for f in sorted(glob.glob(f'{S}/gen/sfx/*.mp3')) if not os.path.basename(f).startswith('amb-') and (not want or os.path.basename(f).split('.')[0] in want)]
    with cf.ProcessPoolExecutor(4) as ex: res=list(ex.map(one,fs))
    for r in res: print(f'{r[0]:14}{r[1]:2} {r[2]:5.2f}s peak {r[3]:5.1f} loud {r[4]:6.1f} {r[5]//1024:3}k {r[6]}')
    print(len(res),'files',sum(r[5] for r in res)//1024,'KB',round(sum(r[2] for r in res)),'s')
