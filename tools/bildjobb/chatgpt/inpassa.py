# Cuts repainted sheets in exactly the frames of the old pictures. Change D, M and SH for each order. Needs Pillow and numpy.
import glob,os
import numpy as np
from PIL import Image
D='<folder with the unpacked PNGs>/'; A='/home/user/ball-slem/src/assets/art/world/'; M='/home/user/ball-slem/material/bilder/akt12/'
F={os.path.basename(f)[:-4]:f for f in glob.glob(D+'**/*.png',recursive=True)}
SH={'HUS1':(3,3,40,30,'hs_clinic hs_forge hs_genelab hs_lift hs_pods hs_radio hs_refinery hs_tower hs_vault'),
'SAK1':(4,3,40,30,'dv_barrel dv_coil dv_icicle dv_mirror dv_vent dv_weight hz_icicle sd_door sd_hook sd_tube saw_blade pr_crate'),
'FIENDE1':(4,2,40,30,'en_beetle en_mimic en_puff en_crawler en_turret en_mech en_thorn en_jelly'),
'GOLV1':(2,8,0,0,'pl_mine pl_glow pl_frost pl_acid pl_city pl_magma pl_crystal pl_crusher pl_root pl_heart pl_moss pl_ice pl_lava pl_poison pl_crumble pl_bounce'),
'GOLV2':(2,5,0,0,'pl_arena0 pl_arena1 pl_arena2 pl_arena3 pl_arena4 pl_arena5 pl_moving pl_tipping pl_rail pl_bridge')}
for k,(c,r,mx,my,n) in SH.items():
    im=Image.open(F[k]).convert('RGBA'); im.save(f'{M}{k}.webp',quality=94,method=3); W,H=1536//c,1024//r
    for i,x in enumerate(n.split()):
        o=Image.open(f'{A}{x}.webp').convert('RGBA'); w,h=o.size; q=min((W-40)/w,(H-30)/h) if mx else 728/w
        rw,rh=round(w*q),round(h*q); X=i%c*W+((W-rw)//2 if mx else 20); Y=i//c*H+(H-rh)//2; cy0=round(i//c*1024/r); cy1=round((i//c+1)*1024/r)
        cell=np.asarray(im.crop((i%c*W,cy0,(i%c+1)*W,cy1)))[...,3]; ys,xs=np.where(cell>60); bb=(xs.min()+i%c*W-X,ys.min()+cy0-Y,xs.max()+1+i%c*W-X-rw,ys.max()+1+cy0-Y-rh)
        out=im.crop((X,Y,X+rw,Y+rh)); a=np.asarray(out).astype(np.float32); p=np.dstack([a[...,:3]*a[...,3:]/255,a[...,3]]); ch=[np.asarray(Image.fromarray(p[...,j]).resize((w,h),Image.LANCZOS)) for j in range(4)]; al=np.clip(ch[3],0,255); rgb=np.dstack(ch[:3])*255/np.maximum(al,1)[...,None]
        res=np.dstack([np.clip(rgb,0,255),al]); res[al<2]=0; Image.fromarray((res+.5).astype(np.uint8)).save(f'{A}{x}.webp',quality=86,method=5)
        if max(map(abs,bb))>7: print(x,(w,h),'skillnad v,o,h,n',tuple(int(v) for v in bb),'av',(rw,rh))
