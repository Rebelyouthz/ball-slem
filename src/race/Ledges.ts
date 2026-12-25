import type { Platform } from '../world/Entities';
import type { Race, Row } from './Rules';

// Visual contact surfaces only. Rules handles all player collisions and never reads these.
const pairs=new WeakMap<Row,[Platform,Platform]>();

function ledge(x:number,w:number):Platform{
  return {x,w,y:0,h:24,type:'normal',rock:'floor',vx:0,railMin:0,railMax:0,angle:0,angVel:0,
    crumbleTimer:0,crumbling:false,broken:false,bounceSquish:0,spots:[],icicles:[]};
}

export function projectLedges(r:Race,platforms:Platform[]):Platform|null{
  // Broken glass gets one last slime update so its sheet can break into falling drops.
  let n=0;
  for(const pl of platforms){
    if(pl.broken)continue;
    pl.broken=true;
    platforms[n++]=pl;
  }
  platforms.length=n;
  let ground:Platform|null=null;
  for(const row of r.rows){
    const y=row.y-r.cam;
    if(y>990)break;
    let pair=pairs.get(row);
    if(row.half>=900){
      if(pair)pair[0].y=pair[1].y=y;
      continue;
    }
    if(!pair){
      const a=row.centre-row.half,b=row.centre+row.half;
      pair=[ledge(45,a-45),ledge(b,855-b)];
      pairs.set(row,pair);
      platforms.push(...pair);
    }
    pair[0].broken=pair[1].broken=false;
    pair[0].y=pair[1].y=y;
    if(r.ground && Math.abs(r.y+22-row.y)<.01)ground=pair[r.x<row.centre?0:1];
  }
  return ground;
}
