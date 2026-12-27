"""Finds the exact tempo and the best seamless loop of a whole number of bars."""
import sys, json, numpy as np, librosa
def analyse(path, want, bars_try=(32,24,16,12,8)):
    y,sr=librosa.load(path,sr=22050,mono=True); hop=128
    on=librosa.onset.onset_strength(y=y,sr=sr,hop_length=hop,n_mels=64); on=on-on.mean(); n=len(on); fps=sr/hop
    # Tempo: strongest comb over the whole piece, refined to 0.01 bpm around what was asked for.
    F=np.fft.rfft(on,1<<19); fr=np.fft.rfftfreq(1<<19,1/fps)*60
    def score(b): return sum(np.abs(np.interp(b*k,fr,np.abs(F)))*w for k,w in((1,1),(2,.8),(4,.5)))
    c=np.arange(want*.97,want*1.03,.01); bpm=c[np.argmax([score(b) for b in c])]
    beat=60/bpm*fps
    # Phase of the beat, then which of four beats is the "one" (most low-frequency energy).
    ph=max(np.arange(0,beat,1),key=lambda p:on[np.clip((p+np.arange(int((n-p)/beat))*beat).astype(int),0,n-1)].sum())
    S=np.abs(librosa.stft(y,n_fft=2048,hop_length=hop)); low=S[1:14].sum(0); lo=np.maximum(0,np.diff(low,prepend=low[0]))
    k=np.arange(int((n-ph-beat)/beat)); at=lambda o:lo[np.clip((ph+(k[k%4==o])*beat).astype(int),0,n-1)].mean()
    ch=librosa.feature.chroma_stft(S=S**2,sr=sr); cf=np.linalg.norm(np.diff(ch,axis=1,prepend=ch[:,:1]),axis=0)
    ca=lambda o:cf[np.clip((ph+(k[k%4==o])*beat).astype(int),0,n-1)].mean()
    down=max(range(4),key=lambda o:at(o)/max(at(i) for i in range(4))+.6*ca(o)/max(ca(i) for i in range(4)))
    first=(ph+down*beat)/fps; bar=4*60/bpm; dur=len(y)/sr
    M=librosa.power_to_db(librosa.feature.melspectrogram(S=S**2,sr=sr,n_mels=48)); 
    out=[]
    for bars in bars_try:
        L=bars*bar
        s=first
        while s+L+.3<dur:
            a=int(s*fps); b=int((s+L)*fps); w=int(1.2*fps)
            if s>.5 and b+w<M.shape[1]:
                d=np.abs(M[:,a-int(.4*fps):a+w]-M[:,b-int(.4*fps):b+w]).mean()
                out.append((round(float(d),2),bars,round(s,3)))
            s+=bar
    rms=librosa.feature.rms(y=y,frame_length=sr//2,hop_length=sr)[0]
    return dict(bpm=round(float(bpm),2),first=round(float(first),3),dur=round(dur,2),loops=sorted(out)[:6],long=sorted([o for o in out if o[1]==max(x[1] for x in out)])[:3],db=[int(20*np.log10(v+1e-6)) for v in rms])
if __name__=='__main__':
    for a in sys.argv[1:]:
        p,b=a.split('@'); print(p.split('/')[-1],json.dumps(analyse(p,float(b))))
