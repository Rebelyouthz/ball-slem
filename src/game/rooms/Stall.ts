import { ringPrice } from '../dive/Rings';
import { sfx } from '../../audio/AudioEngine';
import { SHAFT_W, W } from '../../core/Constants';
import { bus } from '../../core/EventBus';
import type { SeededRNG } from '../../core/SeededRNG';
import { fx } from '../../core/ParticlePool';
import { tr } from '../../i18n';
import { input } from '../../input/InputManager';
import { cam } from '../../rendering/Camera2D';
import { rpg } from '../../rpg/Progression';
import { HP } from '../../rpg/Vitality';
import type { DifficultyId } from '../../rpg/catalog/Difficulty';
import { makePlatform } from '../../world/ChunkGenerator';
import type { Platform } from '../../world/Entities';
import { feel } from '../dive/Moves';
import type { GameSimulation } from '../GameSimulation';
import { announceRelic } from '../RunRewards';

/** A merchant on a ledge. Stand still in front of something and it is yours, for crystals. */
export interface Stall {
  floor: Platform;
  goods: Ware[];
  keeperX: number;
  calm: number;
  /** Has said hello. */
  greeted: boolean;
}

export type WareKind = 'heal' | 'key' | 'shield' | 'chrono' | 'shard' | 'relic' | 'life';

export interface Ware {
  kind: WareKind;
  x: number;
  price: number;
  sold: boolean;
  /** 0..1 how long Vex has stood here. */
  hold: number;
  /** Shakes when there is not enough to pay with. */
  no: number;
}

const PRICE: Record<WareKind, number> = { heal: 10, key: 14, shield: 12, chrono: 12, shard: 16, relic: 28, life: 90 };
export const WARE_NAME: Record<WareKind, string> = {
  heal: 'Biogel', key: tr`Nyckel`, shield: tr`Sköld`, chrono: tr`Tidsklot`, shard: tr`Skärvor`, relic: tr`Relik`, life: tr`Extraliv`,
};
const HOLD = 0.6;

export function buildStall(sim: GameSimulation, rng: SeededRNG, top: number, depth: number, diff: DifficultyId): number {
  const w = Math.min(620, SHAFT_W - 150);
  const y = top + 120;
  const floor = makePlatform(rng, W / 2 - w / 2, y, w, 'normal', depth, diff);
  floor.hasLaserGate = false;
  sim.platforms.push(floor);
  const more = 1 + Math.floor(depth / 600) * 0.25;
  const kinds: WareKind[] = ['heal', rng.pick(['key', 'shield', 'chrono', 'shard'] as const), depth > 500 && rng.chance(0.3) ? 'life' : 'relic'];
  const left = rng.chance(0.5);
  const from = left ? W / 2 - w / 2 + w * 0.36 : W / 2 - w / 2 + w * 0.12;
  sim.rooms.stalls.push({
    floor,
    keeperX: left ? W / 2 - w / 2 + w * 0.13 : W / 2 + w / 2 - w * 0.13,
    goods: kinds.map((kind, i) => ({ kind, x: from + i * w * 0.255, price: Math.round(PRICE[kind] * more * ringPrice()), sold: false, hold: 0, no: 0 })),
    calm: 11,
    greeted: false,
  });
  return y + 116;
}

export function updateStall(sim: GameSimulation, s: Stall, dt: number): void {
  const p = sim.player;
  const here = p.onGround && p.groundPlat === s.floor;
  if (here && !s.greeted) {
    s.greeted = true;
    fx.spawnText(s.keeperX, s.floor.y - 216, tr`Stå still så är den din`, '#ffe1a6', 17);
    sfx.playVoiceComms('ripper');
  }
  for (const w of s.goods) {
    if (w.no > 0) w.no -= dt;
    if (w.sold) continue;
    const at = here && Math.abs(p.x - w.x) < 32 && Math.abs(p.vx) < 60;
    if (!at) {
      w.hold = Math.max(0, w.hold - dt * 3);
      continue;
    }
    if (rpg.gems < w.price) {
      if (w.no <= 0) {
        w.no = 1.4;
        fx.spawnText(w.x, s.floor.y - 150, tr`Saknar ${w.price - rpg.gems} kristaller`, '#ff8c9c', 15);
        sfx.playArmorClang(w.x);
      }
      continue;
    }
    w.hold += dt / HOLD;
    if (w.hold >= 1) buy(sim, s, w);
  }
}

function buy(sim: GameSimulation, s: Stall, w: Ware): void {
  const p = sim.player;
  w.sold = true;
  rpg.gems -= w.price;
  sfx.playDopamineReward('standard');
  input.rumble(0.3, 0.5, 120);
  cam.kickZoom(1.04);
  feel(sim, 'joy', 0.9);
  const y = s.floor.y - 62;
  fx.spawnShockwave(w.x, y, '#fde047', 110);
  fx.spawnParticles(w.x, y, 22, '#fde047', 260, 4, 260, false, null, Math.PI * 2, true);
  if (w.kind === 'relic') {
    const rel = rpg.grantRandomRelic(true);
    if (rel) announceRelic(rel, tr`Köpt av handlaren`);
    else rpg.gems += w.price;
  } else if (w.kind === 'life') {
    rpg.gainLife();
    fx.spawnText(w.x, y - 40, tr`+1 liv`, '#fde047', 20);
  } else if (w.kind === 'heal') {
    rpg.heal(HP.biogel);
    fx.spawnText(w.x, y - 40, `+${HP.biogel} HP`, '#2ef79f', 20);
  } else {
    // The same things lie about in the shaft, so they are simply dropped on Vex.
    for (let i = 0; i < (w.kind === 'shard' ? 3 : 1); i++) sim.pickups.push({ x: p.x, y: p.y - 4 - i * 6, kind: w.kind, anim: 0 });
  }
  bus.emit('hud:dirty', undefined);
}
