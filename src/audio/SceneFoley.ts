import { W } from '../core/Constants';
import type { Scene } from '../rpg/Scenes';
import { sfx, type effects } from './AudioEngine';

type Cue = readonly [at:number,sound:typeof effects[number],level:number,rate:number,dx?:number];
type Takes = readonly [readonly Cue[],readonly Cue[]];

// Recorded in-game props, retriggered by the same clock as the drawing. Offsets
// are relative to the centre of the set, so left and right survive rotation.
const tracks:Partial<Record<Scene,Takes>>={
  tale_receipt:[
    [[2.34,'metal',.34,1.67,-65],[2.37,'splash',.40,1.28,-67]],
    [[1.55,'tear',.32,1.48,78],[1.89,'burst',.32,1.72,78]],
  ],
  tale_lift:[
    [[.5,'land',.32,1.31,-62],[.86,'button',.25,1.04,66],[1.31,'button',.25,1.37,103],
      [1.91,'button',.27,1.74,103],[2.23,'arc',.34,1.22,79]],
    [[.5,'land',.32,1.31],[1.03,'wood',.37,.96],[1.83,'tear',.21,1.51,48],[2.37,'drip',.42,1.27,106]],
  ],
  tale_answer:[
    [[.45,'land',.27,1.38,-137],[.85,'land',.27,1.62,137],[2.1,'pulse',.48,.78],[2.1,'splash',.43,.67]],
    [[.6,'glass',.31,.86,-137],[1.6,'glass',.32,1.29,137]],
  ],
  tale_parcel:[
    [[.36,'land',.29,.94],[1.1,'snore',.29,1.21],[1.6,'glass',.25,1.47]],
    [[.36,'wood',.33,1.26],[1.1,'strain',.25,1.68],[1.6,'wow',.34,1.61]],
  ],
};

export function sceneFoley(id:Scene,pick:number,start:number,before:number,now:number,center=W/2) {
  const cues=tracks[id]?.[pick];
  if (!cues || before>=start+cues[cues.length-1][0]) return;
  for (const [at,sound,level,rate,dx=0] of cues) {
    if (start+at>now) break;
    if (before<start+at) sfx.playFoley(sound,center+dx,level,rate);
  }
}

// An already delivered parcel is visible on the next visit, with no second greeting.
export function parcelFoley(h:{awake:number;left:number;parcelAt?:number},before:number,route:0|1,address:number) {
  if(h.parcelAt===undefined)return;
  const center=h.left+address+(route?124:100);
  if(center>=-60 && center<=W+60)sceneFoley('tale_parcel',route,h.parcelAt,before,h.awake,center);
}
