import { sfx } from '../../audio/AudioEngine';
import { H, SHAFT_L, SHAFT_R } from '../../core/Constants';
import { fx } from '../../core/ParticlePool';
import { pairs, type PairId } from '../../rpg/CardPairs';
import { rpg } from '../../rpg/Progression';
import { saveStore } from '../../rpg/SaveStore';
import type { Enemy, Platform } from '../../world/Entities';
import { tilts } from '../../world/Ground';
import type { GameSimulation } from '../GameSimulation';
import { softness } from './Ammo';
import { killEnemy } from './Enemies';
import { eligible } from './Stunts';

function credit(sim: GameSimulation, id: PairId, x: number, y: number) {
  const count = sim.mutations.pairHits;
  count[id] = (count[id] ?? 0) + 1;
  if (count[id] === 1) {
    const pair = pairs.find(p => p.id === id)!;
    fx.spawnText(x, y - 42, pair.name, pair.color, 19);
    const found = saveStore.data.pairs ??= {};
    if (!found[id]) {
      found[id] = true;
      saveStore.saveSoon();
      sfx.playTrick(2, true, x);
    }
  }
}

export interface Pearl {
  x: number; y: number; vx: number; vy: number; age: number;
  floor?: Platform; offset: number; angle: number;
  wave: { room:GameSimulation['side']; hit:Set<Enemy>; power:number };
}

export function rain(sim: GameSimulation, x:number, y:number) {
  if (!eligible(sim) || !rpg.hasSkill('b2') || !rpg.hasSkill('e12')) return;
  const drops = sim.mutations.pearls;
  const wave = { room:sim.side, hit:new Set<Enemy>(), power:sim.stats.stompDmg * .3 };
  for (const dir of [-1,0,1]) {
    drops.push({x,y,vx:dir*210,vy:dir ? -278 : -367,age:0,offset:0,angle:0,wave});
  }
  if (drops.length > 18) drops.splice(0, drops.length - 18);
  sfx.playSquish(.7,.19,x);
}

function surface(pl:Platform, offset:number) {
  return pl.y + (tilts(pl) ? Math.tan(pl.angle)*(offset-pl.w/2) : 0);
}

/** Airborne pearls use shaft coordinates. A puddle is anchored in the ledge's frame. */
export function updatePearls(sim: GameSimulation, dt:number) {
  const drops = sim.mutations.pearls;
  const scrollX = sim.side?.gone ?? 0;
  for (let i=drops.length-1;i>=0;i--) {
    const p = drops[i];
    p.age += dt;
    if (sim.side !== p.wave.room || p.age >= (p.floor ? 2 : 1.65) ||
        (p.floor && (p.floor.broken || !sim.platforms.includes(p.floor)))) {
      drops.splice(i,1);
      continue;
    }
    if (!p.floor) {
      const prev = p.y;
      p.x += p.vx * dt;
      if (p.x-scrollX < SHAFT_L+8 || p.x-scrollX > SHAFT_R-8) {
        p.x = scrollX + Math.max(SHAFT_L+8, Math.min(SHAFT_R-8,p.x-scrollX));
        p.vx *= -.54;
      }
      p.y += (p.vy += 940*dt)*dt;
      // Find the first crossed ledge even when the map stores them bottom first.
      if (p.vy > 0) for (const pl of sim.platforms) {
        const offset = p.x-scrollX-pl.x;
        if (pl.broken || offset<0 || offset>pl.w) continue;
        const top = surface(pl,offset)+sim.travel;
        if (prev+7>top || p.y+7<top) continue;
        p.y = top-7;
        p.floor = pl;
        p.offset = offset;
      }
      if (p.floor) {
        p.age = 0;
        fx.spawnParticles(p.x-scrollX,p.y-sim.travel,7,'#cdff55',105,3,420,false,-Math.PI/2,2.7);
        sfx.playSquish(1.35,.067,p.x-scrollX);
      }
    }
    if (p.floor) {
      p.x = p.floor.x+p.offset+scrollX;
      p.y = surface(p.floor,p.offset)+sim.travel;
      p.angle = tilts(p.floor) ? p.floor.angle : 0;
    }
    const x = p.x-scrollX, y = p.y-sim.travel;
    if (y>H+55) { drops.splice(i,1); continue; }
    for (const e of sim.enemies) {
      if (e.dead || e.isHoloDummy || e.type==='gripen' || p.wave.hit.has(e)) continue;
      const dx = e.x-x, dy = e.y-y;
      if (p.floor) {
        const along = dx*Math.cos(p.angle)+dy*Math.sin(p.angle);
        const above = dx*Math.sin(p.angle)-dy*Math.cos(p.angle);
        if (above < 0 || above>e.r+8 || Math.abs(along)>e.r+26) continue;
      } else {
        if (p.age<.09 || dx*dx+dy*dy>(e.r+8)**2) continue;
        if (dy > 0 && sim.platforms.some(pl => {
          if (pl.broken || x<pl.x || x>pl.x+pl.w) return false;
          const top = surface(pl,x-pl.x);
          return y<=top && top<e.y;
        })) continue;
      }
      p.wave.hit.add(e);
      e.hp -= p.wave.power * softness(e);
      e.hurtTimer = .18;
      credit(sim,'rain',e.x,e.y);
      fx.spawnParticles(e.x,e.y,9,'#b3ff4a',145,3.8,380,true);
      if (e.hp<=0) killEnemy(sim,e,false);
    }
  }
}
