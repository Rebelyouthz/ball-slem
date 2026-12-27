import { sheetOffset, sheetY, slime } from '../../core/SlimeDrops';
import type { Platform } from '../../world/Entities';
import { sfx } from '../../audio/AudioEngine';
import { SHAFT_L, SHAFT_R } from '../../core/Constants';
import { bus } from '../../core/EventBus';
import { fx } from '../../core/ParticlePool';
import { input } from '../../input/InputManager';
import { cam } from '../../rendering/Camera2D';
import { softSlime } from '../../physics/SoftBodySlime';
import type { GameSimulation } from '../GameSimulation';
import { shatterVex } from './Chunks';
import { splashAll, spill, updateSlime } from './Slime';

/** The end of a dive: Vex bursts, the slime runs down, and two eyes are left looking around. */
export interface Burst {
  /** Seconds since it burst. */
  t: number;
  eyes: Eye[];
  snapped?: number;
  cause: 'saw' | 'pancake' | 'pop';
  x: number;
  y: number;
}
export interface Eye {
  x: number;
  y: number;
  vx: number;
  vy: number;
  roll: number;
  still: boolean;
  squash?: number;
  rest?: Platform;
}

/** Seconds until the report. Long enough to be seen, short enough to try again. */
export const LAST_LOOK = 2.35;
/** From here on a press goes straight to the report. */
const ENOUGH = 0.75;
export const EYE_R = 9;

export function burstApart(sim: GameSimulation, cause: Burst['cause'] = 'pop'): void {
  const p = sim.player;
  const eye = (side: number): Eye => ({ x: p.x + side * 9, y: p.y - 4, vx: side * (50 + Math.random() * 40) + p.vx * 0.15, vy: -330 - Math.random() * 60, roll: 0, still: false });
  const eyes = [eye(-1), eye(1)];
  if (cause === 'saw') {
    // The blade spits one eye out after the other.
    eyes[0].vy = 165;
    eyes[1].vy = 310;
    eyes[1].vx *= 1.8;
  } else if (cause === 'pancake') {
    for (const e of eyes) {
      e.vy *= 0.53;
      e.vx *= 1.6;
    }
  }
  sim.burst = { t: 0, eyes, cause, x: p.x, y: p.y };
  p.grappleActive = false;
  splashAll(sim, cause);
  shatterVex(p.x, p.y, p.r, p.vx, cause);
  fx.spawnShockwave(p.x, p.y, '#b8ffe0', 170, 0.4);
  cam.addTrauma(0.7);
  cam.kickZoom(1.12);
  input.rumble(1, 1, 420);
  sfx.playDeath(p.x, cause);
}

/** The world stands still, only what is liquid goes on. */
export function updateBurst(sim: GameSimulation, dt: number): void {
  const b = sim.burst;
  sim.scrolled = 0;
  sim.stepTime = 0;
  if (!b) return;
  const before = b.t;
  b.t += dt;
  if (b.t > ENOUGH && b.t < LAST_LOOK && (input.consumePress('jump') || input.consumePress('menuConfirm'))) b.t = LAST_LOOK;
  // Slow at first, so there is time to see it happen.
  const step = dt * (b.t < 0.32 ? 0.4 : 1);
  stepEyes(b,sim.platforms,step);
  if (before < 0.62 && b.t >= 0.62) sfx.playSquish(1.9, 0.07, b.eyes[0].x);
  fx.update(step, sim.platforms, spill);
  updateSlime(sim, step);
  softSlime.updateMembrane(step, sim.slimeStateAt(sim.player.x, sim.player.y));
  cam.update(dt, sim.player.x, 0, true, 0);
  if (before < LAST_LOOK && b.t >= LAST_LOOK) bus.emit('screen:changed', { top: 'gameover' });
}

/** The bridge between the two eyes thins as they separate, then beads up and tears once. */
export function stepEyes(b:Burst, platforms:readonly Platform[], dt:number) {
  const [a,z]=b.eyes;
  for (const eye of b.eyes) roll(eye,platforms,dt);
  const dx=z.x-a.x,dy=z.y-a.y;
  const length=Math.hypot(dx,dy);
  if (b.snapped===undefined) {
    if (length>85 || b.t>.43) {
      b.snapped=b.t;
      const x=(a.x+z.x)/2;
      for (let i=0;i<5;i++) {
        const f=.28+.11*i;
        slime.spawn(a.x+dx*f,a.y+dy*f+7, (f-.5)*270, (a.vy+z.vy)*.32-54+22*i, i===2 ? 3.8 : 2);
      }
      sfx.playSquish(1.34,.1,x);
    } else if (length>38) {
      const tug=(length-38)*12*dt/length;
      if (!a.still) {a.vx+=dx*tug; a.vy+=dy*tug;}
      if (!z.still) {z.vx-=dx*tug; z.vy-=dy*tug;}
    }
  }
  // Exchange the closing velocity on a bump. Resting eyes can nudge apart on a ledge.
  if (length>=EYE_R*2 || length<.001) return;
  const nx=dx/length,ny=dy/length;
  const close=(a.vx-z.vx)*nx+(a.vy-z.vy)*ny;
  if (close>0) {
    const impulse=.72*close;
    a.vx-=nx*impulse; z.vx+=nx*impulse;
    a.vy-=ny*impulse; z.vy+=ny*impulse;
    if (close>110) sfx.playSquish(1.65,.11,a.x);
  }
  const push=(2*EYE_R-length)/2;
  for(const eye of b.eyes) {
    const dir=eye===a?-1:1;
    eye.x=Math.max(SHAFT_L+EYE_R,Math.min(SHAFT_R-EYE_R,eye.x+dir*push*nx));
    if (!eye.still) eye.y+=dir*push*ny;
  }
}

function thickness(pl:Platform,rx:number) {
  const s=pl.sheet;
  if (!s?.n) return 0;
  const cell=Math.max(0,Math.min(s.n-1,Math.floor(rx*s.n/pl.w)));
  return Math.min(10,s.height[cell]*.72);
}

function roll(e:Eye, platforms:readonly Platform[], dt:number) {
  e.squash=Math.max(0,(e.squash??0)-dt*6);
  if (e.still && e.rest) {
    const pl=e.rest;
    const rx=sheetOffset(pl,e.x);
    if (!pl.broken && rx>=0 && rx<=pl.w && platforms.includes(pl)) {
      e.y=sheetY(pl,rx)-EYE_R-thickness(pl,rx);
      return;
    }
    e.rest=undefined;
    e.still=false;
  }
  const was=e.y;
  e.vy+=1250*dt;
  e.x+=e.vx*dt;
  e.y+=e.vy*dt;
  e.roll+=e.vx*dt/EYE_R;
  if (e.x<SHAFT_L+EYE_R || e.x>SHAFT_R-EYE_R) {
    e.x=Math.max(SHAFT_L+EYE_R,Math.min(SHAFT_R-EYE_R,e.x));
    e.vx*=-.5;
  }
  if (e.vy<=0) return;
  let hit:Platform|undefined, surface=Infinity, wet=0;
  for (const pl of platforms) {
    if (pl.broken) continue;
    const rx=sheetOffset(pl,e.x);
    if (rx<0 || rx>pl.w) continue;
    const film=thickness(pl,rx);
    const top=sheetY(pl,rx)-EYE_R-film;
    if (was>top+2+film || e.y<top || top>=surface) continue;
    hit=pl; surface=top; wet=film;
  }
  if (!hit) return;
  e.y=surface;
  const angle=hit.angle||0;
  const sin=Math.sin(angle), cos=Math.cos(angle);
  const inward=Math.max(0,e.vy*cos-e.vx*sin);
  const slide=(e.vx*cos+e.vy*sin)*(wet>1 ? .35 : .64);
  const bounce=inward*(.42-.025*wet);
  e.vx=slide*cos+bounce*sin;
  e.vy=slide*sin-bounce*cos;
  if (inward>110) {
    e.squash=Math.min(.87,inward/530);
    sfx.playSquish(wet>1 ? .73 : 1.18,.12,e.x);
    for(const dir of [-1,1]) {
      slime.spawn(e.x+dir*6,surface+3,dir*(44+.11*inward),-Math.min(155,inward*.28),wet>1 ? 3.5 : 2.3);
    }
  }
  if (bounce<52 && Math.abs(slide)<68) {
    e.still=true;
    e.rest=hit;
    e.vx=e.vy=e.roll=0;
  }
}
