import sys, numpy as np, librosa
NAMES='C C# D D# E F F# G G# A A# B'.split()
maj=np.array([6.35,2.23,3.48,2.33,4.38,4.09,2.52,5.19,2.39,3.66,2.29,2.88]); mi=np.array([6.33,2.68,3.52,5.38,2.60,3.53,2.54,4.75,3.98,2.69,3.34,3.17])
for f in sys.argv[1:]:
    y,sr=librosa.load(f,sr=22050,mono=True)
    on=librosa.onset.onset_strength(y=y,sr=sr,hop_length=256)
    t,b=librosa.beat.beat_track(onset_envelope=on,sr=sr,hop_length=256)
    ch=librosa.feature.chroma_cqt(y=librosa.effects.harmonic(y),sr=sr).mean(1)
    best=max(((np.corrcoef(np.roll(p,k),ch)[0,1],NAMES[k]+n) for k in range(12) for p,n in((maj,''),(mi,'m'))))
    rms=librosa.feature.rms(y=y)[0]
    print(f.split('/')[-1], 'bpm %.1f'%float(np.atleast_1d(t)[0]), 'key %s %.2f'%(best[1],best[0]), 'dur %.2f'%(len(y)/sr), 'rms %.3f'%rms.mean())
