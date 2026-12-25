import type { PairHits } from '../../rpg/CardPairs';
import type { Pearl, Shark, Snap } from './PairEffects';
import { fx } from '../../core/ParticlePool';
import { tr } from '../../i18n';
import { grown } from '../../rpg/Growth';
import { rpg } from '../../rpg/Progression';
import type { Enemy } from '../../world/Entities';
import type { GameSimulation } from '../GameSimulation';

/** Per-dive charges. Never retain a platform, saw or target across a new dive. */
export class Mutations {
  pairHits: PairHits = {};
  pearls: Pearl[] = [];
  bait = false;
  sharks: Shark[] = [];
  snaps: Snap[] = [];
  snapUntil = -1;
  toll = 0;
  reserve = true;
  tally = { reeled: 0, hits: 0, volleys: 0 };
  jamZone = -1;
  haul = { landed: 0 };
  comebackUntil = -1;
  stitched = false;
  mendAt = -Infinity;
  rindUsed = false;
  shards?: {x:number; y:number; at:number};
  pressure: string[] = [];
  quakes: {x:number; y:number; delay:number; damage:number; room:GameSimulation['side']}[] = [];

  addTrick(sim: GameSimulation, id: string) {
    if (!rpg.hasSkill('b12') || this.pressure.length >= 3 || this.pressure.includes(id)) return;
    this.pressure.push(id);
    if (this.pressure.length === 3) {
      const p = sim.player;
      fx.spawnText(p.x, p.y - 56, tr`Fullt tryck!`, '#ffc264', 17);
      fx.spawnShockwave(p.x, p.y, '#ff972c', 63, .22);
    }
  }

  echo = false;
  huskZone = -1;
  husk?: {x:number; y:number; until:number};
  eye?: {enemy:Enemy; links:number; until:number};
  pools = new WeakSet<object>();
  grazed = new WeakSet<object>();
  // These times belong to the successful effects, independent of input and render rate.
  kickAt = -Infinity;
  punchAt = -Infinity;
  slugAt = -Infinity;
  refundAt = -Infinity;
  teethAt = -Infinity;
  mailAt = -Infinity;
  lootUntil = -1;
  freeParryUntil = -1;
  kickUntil = -1;
  coolAt = 0;
  slamUntil = -1;
  boosted = false;

  refund(cost:number):number {
    if (!this.reserve || rpg.feverTimer > 0 || rpg.plasma >= cost || !grown('drop')) return 0;
    this.reserve = false;
    return grown('drop');
  }
  water(pool:object):number {
    if (this.pools.has(pool)) return 0;
    this.pools.add(pool);
    return grown('dry');
  }
  cool(now:number):number {
    if (now < this.coolAt) return 0;
    this.coolAt = now + 1;
    return grown('ear');
  }
  graze(saw:object, now:number) {
    if (this.grazed.has(saw) || !rpg.hasSkill('k9')) return;
    this.grazed.add(saw);
    this.kickUntil = now + .6;
  }
  kick(now:number):boolean {
    if (now > this.kickUntil) return false;
    this.kickUntil = -1;
    return true;
  }
  shed(sim:GameSimulation, before:number) {
    const limit = rpg.maxHp * .2;
    if (rpg.hp <= 0 || rpg.hp >= limit || before < limit || this.huskZone === sim.zoneIdx || !rpg.hasSkill('v9')) return;
    const {x,y} = sim.player;
    this.huskZone = sim.zoneIdx;
    this.husk = {x, y:y+sim.travel, until:sim.time+2};
    fx.spawnText(x,y-48,tr`Jag tar det här.`,'#ffb85b',18);
    fx.spawnShockwave(x,y,'#ffd59d',58);
  }
  follow(sim:GameSimulation, hit:Enemy) {
    if (!rpg.hasSkill('e9')) return 1;
    const links = this.eye && this.eye.enemy === hit && sim.time <= this.eye.until ? this.eye.links : 0;
    this.eye = undefined;
    if (links) fx.spawnShockwave(hit.x,hit.y,'#6acbff',80);
    if (links < 2) {
      let nearest = 310;
      for (const e of sim.enemies) {
        if (e===hit || e.dead || e.isHoloDummy || e.y<180 || e.y<hit.y-55 || e.type==='drone' || e.type==='thorn' || e.type==='gripen') continue;
        const d = Math.hypot(e.x-hit.x,e.y-hit.y);
        if (d>=nearest || !safeTarget(sim,e)) continue;
        this.eye = {enemy:e, links:links+1, until:sim.time+.9};
        nearest = d;
      }
    }
    return links ? 1.12 : 1;
  }
}
export function safeTarget(sim:GameSimulation,e:Enemy) {
  return !e.dead && e.y>=180 && !sim.gears.some(g=>Math.hypot(g.x-e.x,g.y-e.y)<g.r+e.r+65);
}
