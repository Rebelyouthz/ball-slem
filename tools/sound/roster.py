"""roster.py <dir with raw takes> <missing.json from svenska.mjs> <ids.json> — masters Swedish lines like the ones that were
there, finds when each word is said, and writes the mp3s, credits.json, src/audio/SideTakesSv.ts and timings.sv.

The words are placed from the sound itself: the pauses that are heard are matched to the marks in the text, and between
two pauses the words share the time by how long they take to say."""
import sys,json,re,os,subprocess,numpy as np,concurrent.futures as cf
sys.path.insert(0,os.path.dirname(__file__)); import serie
SR=serie.SR; RAW,MISS,IDS=sys.argv[1:4]; OUT='public/audio/lines/sv'
VOICE=dict(kaelen='gogTUgPTtS2VqAfhOWJg',vex='hEY7iwvy8xiSt9L5crUT',ripper='xLSuMqE8lY6L2H1GZA74',smith='9fK0keAumlIiFbAVbyo9',overseer='wVebHqxy2EFBILywVrdC',gripen='rnQGZ02KW5bdMteXp4DW',engineer='Cu8zBLZATMEvxva2xzc3',nova='tPrL2xYfkQnwJhHMMdRM',radio='cLAH1kXlkAivJHxCW601',mother='a2RZfOPKpyNO38vDv3DD')
def weight(w):
    if re.search(r'\d',w): return 3.2*len(re.sub(r'\D','',w))
    if w.upper().startswith('BZZT'): return 7
    return 1.2+1.5*len(re.findall(r'[aeiouyåäö]+',w.lower()))+.28*len(re.sub(r'\W','',w)) if re.search(r'\w',w) else .4
def words(m,text):
    ws=text.split(); hop=int(.01*SR); e=20*np.log10(serie.env(m,25)[::hop]); top=np.percentile(e,95); quiet=e<top-26
    gaps=[]; i=0
    while i<len(quiet):
        if quiet[i]:
            j=i
            while j<len(quiet) and quiet[j]: j+=1
            if j-i>=9 and i>5 and j<len(quiet)-5: gaps.append((i,j))
            i=j
        else: i+=1
    stops=[k for k,w in enumerate(ws[:-1]) if re.search(r'[.!?…:,”]$',w)]
    W=[weight(w) for w in ws]; cum=np.concatenate([[0],np.cumsum(W)]); total=len(e); said=total-sum(b-a for a,b in gaps)
    # Which pause belongs to which mark: in order, close to where the text says it ought to be, long ones at full stops.
    def spoken(t): return t-sum(min(b,t)-a for a,b in gaps if a<t)
    n,k=len(gaps),len(stops); best=np.full((n+1,k+1),1e9); best[0,:]=np.arange(k+1)*.5; back={}
    for a in range(1,n+1):
        g=gaps[a-1]
        for b in range(k+1):
            c=best[a-1,b]+min(1.5,(g[1]-g[0])/40); back[a,b]=(a-1,b,None); 
            if b:
                off=abs(spoken(g[0])/said-cum[stops[b-1]+1]/cum[-1])*9; soft=.35 if ws[stops[b-1]][-1] in ',' else 0
                if best[a-1,b-1]+off+soft<c: c=best[a-1,b-1]+off+soft; back[a,b]=(a-1,b-1,b-1)
                if best[a,b-1]+.5<c: c=best[a,b-1]+.5; back[a,b]=(a,b-1,None)
            best[a,b]=c
    pins={}; a,b=n,k
    while a>0:
        pa,pb,s=back[a,b]
        if s is not None: pins[stops[s]]=gaps[a-1]
        a,b=pa,pb
    marks=[0.]*len(ws); start=0; at=0
    for end in sorted(pins)+[len(ws)-1]:
        until=pins[end][0] if end in pins else total
        share=cum[start:end+2]-cum[start]
        for i in range(start,end+1): marks[i]=at+(until-at)*share[i-start]/share[-1]
        if end in pins: at=pins[end][1]; start=end+1
    out=[min(995,max(0,round(1000*x/total))) for x in marks]; out[0]=0
    return [max(out[:i+1]) for i in range(len(out))],len(pins)
def master(f,to):
    m=serie.load(f); e=20*np.log10(serie.env(m,20)); on=np.where(e>e.max()-38)[0]; m=m[max(0,on[0]-int(.02*SR)):on[-1]+int(.09*SR)]
    p='aresample=44100,acompressor=threshold=-20dB:ratio=2.4:attack=8:release=140'
    pcm=(np.clip(m/np.abs(m).max()*.7,-1,1)*32767).astype('<i2').tobytes()
    info=subprocess.run(['ffmpeg','-hide_banner','-f','s16le','-ar',str(SR),'-ac','1','-i','-','-af',p+',loudnorm=print_format=json','-f','null','-'],input=pcm,capture_output=True).stderr.decode()
    d=json.loads(info[info.rindex('{'):info.rindex('}')+1]); loud=float(d['input_i']); loud=loud if loud>-60 else -20
    subprocess.run(['ffmpeg','-y','-v','error','-f','s16le','-ar',str(SR),'-ac','1','-i','-','-af',f'{p},volume={-16.2-loud:.2f}dB,alimiter=limit=0.76:level=false:attack=2:release=60','-c:a','libmp3lame','-b:a','112k','-ar','44100',to],input=pcm,check=True)
    return m,len(m)/SR
def one(x):
    f=f"{RAW}/{x['id']}.mp3"
    if not os.path.exists(f): return x['id'],None
    m,sec=master(f,f"{OUT}/talk{x['id']}.mp3"); marks,pins=words(m,x['sv']); return x['id'],(round(sec,3),marks,pins)
if __name__=='__main__':
    lines=json.load(open(MISS)); ids=json.load(open(IDS))
    with cf.ThreadPoolExecutor(4) as ex: done=dict(ex.map(one,lines))
    cred=json.load(open(OUT+'/credits.json')); lack=[k for k,v in done.items() if v is None]
    for x in lines:
        if done[x['id']]: cred['lines'][f"talk{x['id']}"]={'speaker':x['who'],'voice_id':VOICE[x['who']],'generation_id':ids[str(x['id'])],'seconds':done[x['id']][0]}
    json.dump(cred,open(OUT+'/credits.json','w'),ensure_ascii=False,indent=2)
    side=[x for x in lines if x['id']>=95 and done[x['id']]]
    open('src/audio/SideTakesSv.ts','w').write("import type { Speaker } from '../rpg/catalog/Story';\n\n// Written by tools/sound/roster.py. Speaker, Swedish subtitle, permanent recording number, mastered seconds, word starts in thousandths.\nexport const sideTakesSv: readonly [Speaker, string, number, number, number[]][] = [\n"+''.join(f"  {json.dumps([x['who'],x['sv'],x['id'],done[x['id']][0],done[x['id']][1]],separators=(',',':'),ensure_ascii=False)},\n" for x in side)+'];\n')
    main=sorted((x for x in lines if x['id']<95 and done[x['id']]),key=lambda x:x['id'])
    if main and [x['id'] for x in main]==list(range(21,95)):
        t=open('src/audio/Timings.ts').read(); i=t.index('sv: ['); j=t.index(']],',i)+1; have=t[i:j].count('\n')+1
        if have==21: open('src/audio/Timings.ts','w').write(t[:j]+',\n'+',\n'.join('  '+json.dumps(done[x['id']][1],separators=(',',':')) for x in main)+t[j:])
    print(len(lines)-len(lack),'klara, saknas',lack[:40]); s=sum(v[0] for v in done.values() if v); print(round(s),'sekunder, i snitt',round(s/max(1,len(done)-len(lack)),2)); print('pauser träffade',sum(v[2] for v in done.values() if v))
