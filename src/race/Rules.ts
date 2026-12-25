/** The browser and the score worker both run this exact fixed-step simulation. */
export const VERSION = 'sprint-1';
export const TICKS = 120;
export const MAX_STEPS = 120 * 60 * 20;
export const SIZE = 900;
export const TOP = 72;
export const PITCH = 166;
export const week = (now = Date.now()) => Math.floor((now + 3 * 86400000) / 604800000);
export const opens = (id: number) => id * 604800000 - 3 * 86400000;
export const metres = (r: Race) => Math.floor(r.best / 26);
export interface Row { index: number; y: number; centre: number; half: number; glass: boolean; hazard: number; gem: number; }
export function row(seed: number, index: number): Row {
  let x = Math.imul(index + 41, 0x85ebca6b) ^ Math.imul(seed, 0x9e3779b1);
  x = Math.imul(x ^ x >>> 16, 0x7feb352d);
  x = Math.imul(x ^ x >>> 15, 0x846ca68b);
  const a = (x ^ x >>> 16) >>> 0;
  const centre = index === 0 ? 661 : 225 + (a % 451);
  const half = Math.max(75, 135 - index * .85);
  const side = centre > 450 ? 1 : -1;
  return { index, y: 318 + index * PITCH, centre, half,
    glass: index > 1 && (a >>> 9) % 4 === 1,
    hazard: index > 5 && index % 3 === 0 ? centre - side * (half + 70) : 0,
    gem: index > 0 && index % 5 === 0 ? centre : 0 };
}
export function createRace(seed: number) {
  return { seed, step: 0, x: 450, y: 296, vx: 0, vy: 0, dir: 1, ground: true,
    jump: 0, coyote: 8, dash: 0, cool: 0, smash: false, last: 0, hp: 3, hurt: 0,
    cam: 0, best: 0, end: false, passed: -1, chain: 0, maxChain: 0,
    rows: Array.from({length: 9}, (_,i) => row(seed,i)) };
}
export type Race = ReturnType<typeof createRace>;
export const HIT=1, BOUNCE=2, LEAP=4, BURST=8, SMASH=16, HEAL=32, CLEAN=64;

/** Low 5 bits encode the stick from -15 to 15. High bits request jump, dash and stamp. */
export function advance(r: Race, command: number): number {
  if (r.end) return 0;
  let event = 0;
  r.step++;
  const axis = ((command & 31)-15)/15;
  if (axis) r.dir = Math.sign(axis);
  if (r.hurt) r.hurt--;
  if (r.cool) r.cool--;
  if (r.jump) r.jump--;
  if (r.ground) r.coyote = 9;
  else if (r.coyote) r.coyote--;
  if (command & 32) r.jump = 16;
  if (r.jump && r.coyote) {
    r.vy = -480; r.jump = r.coyote = 0; r.smash = false; event |= LEAP;
  }
  if ((command & 64) && !r.cool) {
    r.cool = 85; r.dash = 17; r.vx = 940*r.dir; event |= BURST;
  }
  if (command & 128) r.smash = true;
  if (r.dash) r.dash--;
  else r.vx += Math.max(-55,Math.min(55,axis*475-r.vx));
  r.x = Math.min(832,Math.max(68,r.x + r.vx/TICKS));
  const bottom = r.y + 22;
  r.ground = false;
  r.vy = r.smash ? 1070 : Math.min(750, r.vy + 15);
  r.y += r.vy/TICKS;
  for (const p of r.rows) {
    if (p.hazard && !r.hurt && !r.dash && Math.abs(r.x-p.hazard)<37 && Math.abs(r.y-p.y+24)<40) {
      r.hp--; r.hurt=105; r.chain=0; r.vy=-290; r.smash=false; event|=HIT;
    }
    if (p.gem && Math.abs(r.y-p.y)<36 && Math.abs(r.x-p.gem)<48) {
      r.hp=Math.min(3,r.hp+1); r.cool=0; p.gem=0; event|=HEAL;
    }
    if (bottom>p.y || r.y+22<p.y || r.vy<=0 || p.half>=900) continue;
    if (Math.abs(r.x-p.centre) < p.half-12) {
      if (p.index>r.passed) {
        r.passed=p.index;
        if(Math.abs(r.x-p.centre)<36) {
          r.chain++; r.maxChain=Math.max(r.chain,r.maxChain);
          if(r.chain%3===0) r.cool=0;
          event|=CLEAN;
        } else r.chain=0;
      }
    } else if (r.smash && p.glass) {
      p.half=900; p.hazard=0; r.smash=false; event|=SMASH;
    } else {
      if (r.vy>150) event|=BOUNCE;
      r.ground=true; r.y=p.y-22; r.vy=0; r.smash=false;
    }
  }
  r.best=Math.max(r.best,r.y-296);
  const speed = Math.min(315, 78 + r.best*.015 + r.step*.005);
  r.cam=Math.max(r.cam+speed/TICKS,r.y-450);
  if (r.rows[0].y < r.cam-64) {
    r.rows.shift();
    r.rows.push(row(r.seed, r.rows[r.rows.length-1].index+1));
  }
  r.end = r.y-r.cam<=TOP || r.hp<=0 || r.step>=MAX_STEPS;
  return event;
}

// Keep short runs sparse. In a long analogue run a command can change every tick.
// One byte per tick fits the whole shift in 192,000 base64 characters.
export function encodeReplay(steps:number,changes:number[]):number[]|string{
  if(changes.length<=50000)return changes;
  const bytes=new Uint8Array(steps);
  for(let i=0;i<changes.length;i+=2){
    bytes.fill(changes[i+1],changes[i]-1,(changes[i+2]??steps+1)-1);
  }
  let raw='';
  for(let i=0;i<steps;i+=8192)raw+=String.fromCharCode(...bytes.subarray(i,i+8192));
  return btoa(raw);
}

export function replay(seed:number, steps:number, changes:number[]|string) {
  if (!Number.isInteger(steps) || steps<1 || steps>MAX_STEPS) return null;
  if (typeof changes==='string'){
    if(changes.length!==4*Math.ceil(steps/3))return null;
    let bytes:string;
    try{bytes=atob(changes)}catch{return null}
    if(bytes.length!==steps)return null;
    const r=createRace(seed);
    for(let i=0;i<steps;i++){
      const cmd=bytes.charCodeAt(i);
      if(r.end || (cmd&31)===31)return null;
      advance(r,cmd);
    }
    return metres(r);
  }
  if(!Array.isArray(changes) || changes.length>50000 || changes.length%2 || changes[0]!==1) return null;
  let prior=0;
  for (let i=0;i<changes.length;i+=2) {
    const t=changes[i], v=changes[i+1];
    if (!Number.isInteger(t) || t<=prior || t>steps || !Number.isInteger(v) || v<0 || v>255 || (v&31)===31) return null;
    prior=t;
  }
  const r=createRace(seed);
  let next=0, command=15;
  while (!r.end && r.step<steps) {
    if (r.step+1===changes[next]) { command=changes[next+1]; next+=2; }
    advance(r,command);
  }
  return r.step===steps ? metres(r) : null;
}
