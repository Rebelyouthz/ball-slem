"""sfx_look.py names… — envelope of a sound as text: peak level per 25 ms, onset, length above -45 dB."""
import sys,glob,numpy as np,librosa
for pat in sys.argv[1:]:
    for f in sorted(glob.glob(f'/tmp/claude-0/s/826518629976/scratchpad/gen/sfx/{pat}.mp3')):
        y,sr=librosa.load(f,sr=22050,mono=True); n=int(.025*sr); p=np.array([np.abs(y[i:i+n]).max() for i in range(0,len(y),n)])+1e-6
        db=20*np.log10(p); top=db.max(); on=np.argmax(db>top-30)*.025; off=(len(db)-np.argmax(db[::-1]>top-40))*.025
        bars=''.join('▁▂▃▄▅▆▇█'[int(np.clip((d-(top-42))/42*7.99,0,7))] for d in db)
        print(f"{f.split('/')[-1][:-4]:16} peak {top:5.1f} on {on:.2f} off {off:.2f} {bars}")
