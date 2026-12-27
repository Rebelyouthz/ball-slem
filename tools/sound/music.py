"""music.py — evens out the loudness of the tracks in material/musik, cuts them right after their loop, and writes
public/audio/music/*.mp3 and src/audio/Tracks.generated.ts (tempo, first downbeat, where the loop begins and ends)."""
import json,subprocess,os,re,concurrent.futures as cf,numpy as np,librosa
D='material/musik'; O='public/audio/music'; T=json.load(open(D+'/spar.json')); os.makedirs(O,exist_ok=True)
def waltz(f,bpm):
    # No loop was measured for the one in three-four: the place 32 to 48 bars later that sounds most like the start.
    y,sr=librosa.load(f,sr=11025); bar=3*60/bpm; hop=256; m=librosa.power_to_db(librosa.feature.melspectrogram(y=y,sr=sr,hop_length=hop,n_mels=40)); L=int(2*bar*sr/hop); best=(1e9,)
    for a in np.arange(2,14,.05):
        i=int(a*sr/hop)
        for bars in (16,20,24,28,32,36,40):
            j=int((a+bars*bar)*sr/hop)
            if j+L<m.shape[1]: best=min(best,(float(np.abs(m[:,i:i+L]-m[:,j:j+L]).mean()),float(a),float(a+bars*bar)))
    return best
def one(k):
    t=T[k]; f=f'{D}/{k}.mp3'
    if 'loops' in t: l=t['loops'][0]; a=l['start']; b=a+l['bars']*240/t['bpm']; first=t['first']
    else: s,a,b=waltz(f,t['bpm']); first=0; print(k,'seam',round(s,2))
    i=subprocess.run(['ffmpeg','-hide_banner','-i',f,'-af','loudnorm=print_format=json','-f','null','-'],capture_output=True,text=True).stderr; i=json.loads(i[i.rindex('{'):i.rindex('}')+1]); lufs=float(i['input_i']); peak=float(i['input_tp'])
    gain=min(-15.5-lufs,-.8-peak)
    subprocess.run(['ffmpeg','-y','-v','error','-i',f,'-t',f'{b+1.2:.3f}','-af',f'volume={gain:.2f}dB','-c:a','libmp3lame','-b:a','112k',f'{O}/{k}.mp3'],check=True)
    return k,[round(t['bpm'],2),round(first,3),round(a,3),round(b,3)],lufs,gain
with cf.ThreadPoolExecutor(4) as x: R=list(x.map(one,T))
for k,v,l,g in R: print(f'{k:11}{v} {l:6.1f} LUFS {g:+.1f} dB {os.path.getsize(f"{O}/{k}.mp3")//1024} KB')
open('src/audio/Tracks.generated.ts','w').write('// Written by tools/sound/music.py. [beats a minute, first downbeat, loop from, loop to]\nexport const TRACKS={\n'+'\n'.join(f" {k}:{json.dumps(v)}," for k,v,_,_ in R)+'\n} as const;\n')
