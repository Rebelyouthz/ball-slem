"""klipp.py <sheet> <cols> <rows> <key: blue|magenta|green> <max px> <out dir> name1 name2 … — cuts a painted sheet on a flat
background into loose pictures with soft edges. '-' skips a cell. The colour of the background is taken out of the edges too."""
import sys,numpy as np
from PIL import Image
from scipy import ndimage as nd
def alpha(a,key):
    r,g,b=[a[...,i].astype(np.float32) for i in range(3)]
    # How much more of the key colour there is than of the rest.
    k={'blue':b-np.maximum(r,g),'green':g-np.maximum(r,b),'magenta':np.minimum(r,b)-g}[key]
    al=1-np.clip((k-26)/(178-26),0,1); al=np.where(k>178,0,al)
    out=a.astype(np.float32); m=np.maximum(al,.05)[...,None]; bg=np.array({'blue':(0,0,255),'green':(0,255,0),'magenta':(255,0,255)}[key],np.float32)
    out=np.clip((out-bg*(1-al[...,None]))/m,0,255)
    # What is left of its light in the paint.
    r,g,b=out[...,0],out[...,1],out[...,2]
    edge=nd.minimum_filter(al,7)<.98
    if key=='blue': lim=np.maximum(r,g)*1.12+8; out[...,2]=np.where(edge&(b>lim),lim,b)
    if key=='green': lim=np.maximum(r,b)*1.1+8; out[...,1]=np.where(edge&(g>lim),lim,g)
    if key=='magenta':
        ex=np.clip(np.minimum(r,b)-g*1.12-8,0,None)*edge; out[...,0]=r-ex; out[...,2]=b-ex
    return np.dstack([out,al*255]).astype(np.uint8)
def main():
    f,c,r,key,most,out,*names=sys.argv[1:]; c,r,most=int(c),int(r),int(most)
    im=alpha(np.array(Image.open(f).convert('RGB')),key); H,W=im.shape[:2]
    # Every connected thing belongs to the cell its middle is in, so nothing is cut where it leans over a line.
    lab,n=nd.label(nd.binary_dilation(im[...,3]>40,iterations=5)); boxes=nd.find_objects(lab)
    cell={}
    for i,s in enumerate(boxes,1):
        cy,cx=(s[0].start+s[0].stop)/2,(s[1].start+s[1].stop)/2; cell.setdefault(int(cy*r/H)*c+int(cx*c/W),[]).append(i)
    for k,n in enumerate(names):
        if n=='-' or k not in cell: 
            if n!='-': print('TOM',n)
            continue
        mask=np.isin(lab,cell[k]); q=im.copy(); q[...,3]=np.where(mask,q[...,3],0); ys,xs=np.where(q[...,3]>18)
        p=Image.fromarray(q[max(0,ys.min()-2):ys.max()+3,max(0,xs.min()-2):xs.max()+3],'RGBA'); p.thumbnail((most,most),Image.LANCZOS); p.save(f'{out}/{n}.webp',quality=88,method=4); print(n,p.size,end='  ')
    print()
main()
