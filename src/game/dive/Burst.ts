import { sheetOffset, sheetY, slime } from '../../core/SlimeDrops';
import type { Platform } from '../../world/Entities';
import { sfx } from '../../audio/AudioEngine';
import { CLEAR_H, SHAFT_L, SHAFT_R, W } from '../../core/Constants';
import { bus } from '../../core/EventBus';
import { fx } from '../../core/ParticlePool';
import { input } from '../../input/InputManager';
import { cam } from '../../rendering/Camera2D';
import { softSlime } from '../../physics/SoftBodySlime';
import type { GameSimulation } from '../GameSimulation';
import type { EndId } from '../../rpg/Ends';
import { type Aftermath, beginAftermath, stepAftermath } from './Aftermath';
import { shatterVex } from './Chunks';
import { ACTS, type Fate, pickFate, leave, playAct } from './Demise';
import { splashAll, spill, updateSlime } from './Slime';

/** The end of a dive: Vex bursts, the slime runs down, and two eyes are left looking around. */
export interface Burst {
  /** Seconds since it burst. */
  t: number;
  eyes: Eye[];
  snapped?: number;
  cause: 'saw' | 'pancake' | 'pop';
  /** What it was, and the act that goes with it: `t` starts below zero and he comes apart at nothing. */
  end?: EndId;
  fate?: Fate;
  hot?: boolean;
  way: number;
  after?: Aftermath;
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
  /** Somebody else decides where it is. */
  held?: boolean;
  rest?: Platform;
}

/** Seconds until the report. Long enough to be seen, short enough to try again. */
export const LAST_LOOK = 2.35;
/** From here on a press goes straight to the report. */
const ENOUGH = 0.75;
/** How near the camera goes. */
const CLOSE = 1.75;
export const EYE_R = 9;

export function burstApart(sim: GameSimulation, cause: Burst['cause'] = 'pop', end?: EndId): void {
  const p = sim.player, fate = end && pickFate(end, sim.finalEnd?.count ?? 2), act = fate && ACTS[fate];
  if (fate) sim.fate = { id: fate, line: Math.floor(Math.random() * 3) };
  p.grappleActive = false;
  sim.burst = { t: act ? -act.hold : 0, eyes: [], cause: act ? act.as : fate === 'flat' ? 'pancake' : fate === 'slices' ? 'saw' : fate === 'pop' ? 'pop' : cause, end, fate, hot: end === 'lava', way: Math.sign(p.vx) || p.facing || 1, x: p.x, y: p.y };
  if (!act) return comeApart(sim, sim.burst);
  // Everybody sees what went wrong, and he understands it a little before his body does.
  cam.addTrauma(0.35);
  cam.kickZoom(1.1);
  input.rumble(0.7, 0.4, 160);
  playAct(sim.burst, -act.hold - 1e-6);
}

function comeApart(sim: GameSimulation, b: Burst): void {
  const p = sim.player, { cause } = b, act = b.fate && ACTS[b.fate];
  if (b.fate === 'glass') {
    b.x = W / 2;
    b.y = CLEAR_H / 2 + 80;
  } else if (b.fate === 'headless') b.x += 78 * b.way;
  p.x = p.prevX = b.x = Math.max(SHAFT_L + p.r, Math.min(SHAFT_R - p.r, b.x));
  p.y = p.prevY = b.y;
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
  b.eyes = eyes;
  if (b.end) b.after = beginAftermath(b, sim.platforms);
  if (act) {
    const soft = Math.max(0.3, Math.min(1, act.force * 1.6));
    for (const e of eyes) {
      e.vx *= soft;
      e.vy *= soft;
    }
    splashAll(sim, cause, act.mess, b.fate === 'melt' ? 1.1 : act.mess);
    shatterVex(p.x, p.y, p.r, p.vx, cause, act);
    leave(b);
    if (act.mess < 0.2) {
      input.rumble(0.5, 0.5, 220);
      return;
    }
  } else {
    splashAll(sim, cause);
    shatterVex(p.x, p.y, p.r, p.vx, cause);
  }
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
  if (before < 0) {
    // Whoever has seen it before is let through.
    const skip = before > -0.5 && (input.consumePress('jump') || input.consumePress('menuConfirm'));
    if (b.t < 0 && !skip) playAct(b, before);
    else {
      b.t = 0;
      comeApart(sim, b);
      if (skip) b.t = ENOUGH;
    }
    fx.update(dt, sim.platforms, spill);
    updateSlime(sim, dt);
    softSlime.updateMembrane(dt, sim.slimeStateAt(b.x, b.y));
    if (b.fate !== 'glass') cam.lookAt(b.x, b.y, CLOSE);
    cam.update(dt, sim.player.x, 0, true, 0);
    return;
  }
  if (b.t > ENOUGH && b.t < LAST_LOOK && (input.consumePress('jump') || input.consumePress('menuConfirm'))) b.t = LAST_LOOK;
  // Slow at first, so there is time to see it happen.
  const step = dt * (b.t < 0.32 ? 0.4 : 1);
  stepEyes(b,sim.platforms,step);
  if (b.after && b.t < LAST_LOOK) stepAftermath(b, b.after);
  if (before < 0.62 && b.t >= 0.62) sfx.playSquish(1.9, 0.07, b.eyes[0].x);
  fx.update(step, sim.platforms, spill);
  updateSlime(sim, step);
  softSlime.updateMembrane(step, sim.slimeStateAt(sim.player.x, sim.player.y));
  if (b.after && b.t < LAST_LOOK - 0.15) cam.lookAt(b.x, b.y, CLOSE);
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
  if (length>=EYE_R*2 || length<.001 || a.held || z.held) return;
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
  if (e.held) return;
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
