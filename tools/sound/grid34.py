"""Same as grid.py for a tune in three: exact tempo, the one of the bar and the best loops."""
import sys,json,numpy as np,librosa
p,want=sys.argv[1],float(sys.argv[2])
y,sr=librosa.load(p,sr=22050,mono=True);hop=128;fps=sr/hop
on=librosa.onset.onset_strength(y=y,sr=sr,hop_length=hop,n_mels=64);on=on-on.mean();n=len(on)
F=np.fft.rfft(on,1<<19);fr=np.fft.rfftfreq(1<<19,1/fps)*60
sc=lambda b:sum(np.abs(np.interp(b*k,fr,np.abs(F)))*w for k,w in((1,1),(2,.8),(3,.5),(1/3,.6)))
c=np.arange(want*.95,want*1.05,.01);bpm=c[np.argmax([sc(b) for b in c])]
beat=60/bpm*fps
ph=max(np.arange(0,beat,1),key=lambda q:on[np.clip((q+np.arange(int((n-q)/beat))*beat).astype(int),0,n-1)].sum())
S=np.abs(librosa.stft(y,n_fft=2048,hop_length=hop));low=S[1:14].sum(0);lo=np.maximum(0,np.diff(low,prepend=low[0]))
k=np.arange(int((n-ph-beat)/beat));at=lambda o:lo[np.clip((ph+k[k%3==o]*beat).astype(int),0,n-1)].mean()
ch=librosa.feature.chroma_stft(S=S**2,sr=sr);cf=np.linalg.norm(np.diff(ch,axis=1,prepend=ch[:,:1]),axis=0)
ca=lambda o:cf[np.clip((ph+k[k%3==o]*beat).astype(int),0,n-1)].mean()
m=[at(o)/max(at(i) for i in range(3))+.6*ca(o)/max(ca(i) for i in range(3)) for o in range(3)]
down=int(np.argmax(m));first=(ph+down*beat)/fps;bar=3*60/bpm;dur=len(y)/sr
M=librosa.power_to_db(librosa.feature.melspectrogram(S=S**2,sr=sr,n_mels=48));out=[]
for bars in(24,16,12,8):
    L=bars*bar;s=first
    while s+L+.3<dur:
        a=int(s*fps);b=int((s+L)*fps);w=int(1.2*fps)
        if s>.5 and b+w<M.shape[1]:
            out.append((round(float(np.abs(M[:,a-int(.4*fps):a+w]-M[:,b-int(.4*fps):b+w]).mean()),2),bars,round(s,3)))
        s+=bar
rms=librosa.feature.rms(y=y,frame_length=sr//2,hop_length=sr)[0]
print(json.dumps(dict(bpm=round(float(bpm),2),first=round(float(first),3),ones=[round(v,2) for v in m],dur=round(dur,2),loops=sorted(out)[:8],db=[int(20*np.log10(v+1e-6)) for v in rms])))
