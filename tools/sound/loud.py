"""loud.py files… — peak and loudest 50 ms (dBFS, K-weighted-ish) and length above -40 dB of peak."""
import sys,numpy as np,librosa
from scipy.signal import lfilter,butter
for f in sys.argv[1:]:
    y,sr=librosa.load(f,sr=44100,mono=False); y=np.atleast_2d(y); m=y.mean(0)
    b,a=butter(2,60/(sr/2),'high'); k=lfilter(b,a,m); w=int(.05*sr); e=np.convolve(k*k,np.ones(w)/w,'same')
    p=20*np.log10(np.abs(y).max()+1e-9); l=10*np.log10(e.max()+1e-12); g=10*np.log10((k[np.abs(k)>np.abs(k).max()*.01]**2).mean()+1e-12)
    print(f"{f.split('/')[-1]:22} peak {p:6.1f}  loudest50ms {l:6.1f}  body {g:6.1f}  len {y.shape[1]/sr:.2f}")
