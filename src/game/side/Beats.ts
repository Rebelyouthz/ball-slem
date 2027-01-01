import { grown } from '../../rpg/Mastery';
import { buildStreet } from './Street';
import { startScene } from './Scene';
import { ledges } from './Nova';
import { buildSlide } from './Slide';
import { can } from '../../rpg/Mastery';
import type { SeededRNG } from '../../core/SeededRNG';
import type { DifficultyId } from '../../rpg/catalog/Difficulty';
import { chunkDirector, makePlatform } from '../../world/ChunkGenerator';
import type { Enemy, EnemyType, Platform, PlatformType, PropType } from '../../world/Entities';
import { gearSpeed, placeGear } from '../../world/Gears';
import { makePatch } from '../../world/Ground';
import type { GameSimulation } from '../GameSimulation';
import type { PitKind, Tunnel } from './Tunnel';

/** One idea in a tunnel, a screen or so long. Each asks for something else. */
export type Beat = 'saws' | 'spikes' | 'pendulums' | 'swing' | 'chasm' | 'stones' | 'seesaw' | 'balloons' | 'pool' | 'lift' | 'pillars' | 'nest' | 'rails' | 'bars' | 'catwalk' | 'switchback';

/** Metres where each one can turn up for the first time. */
const FROM: Record<Beat, number> = {
  saws: 0, stones: 0, swing: 0, nest: 0, pool: 0, spikes: 60, pillars: 120, balloons: 200, pendulums: 260, seesaw: 330, lift: 380, chasm: 500, rails: 1900, bars: 1950, catwalk: 220, switchback: 760,
};

/** A tunnel starts with something easy, and never does the same thing twice in a row. */
export function pickBeats(rng: SeededRNG, depth: number): Beat[] {
  const open = (Object.keys(FROM) as Beat[]).filter((b) => depth >= FROM[b]);
  const n = 5 + (depth > 500 ? 1 : 0) + (depth > 1400 ? 1 : 0);
  const out: Beat[] = [rng.pick(['saws', 'stones'] as const)];
  let bag: Beat[] = [];
  while (out.length < n) {
    if (!bag.length) bag = [...open];
    const i = rng.int(0, bag.length - 1);
    const [b] = bag.splice(i, 1);
    if (b !== out[out.length - 1]) out.push(b);
  }
  return out;
}

/** Lays things out from left to right. Everything it makes goes straight into the world. */
export class Mason {
  constructor(
    readonly sim: GameSimulation,
    readonly t: Tunnel,
    readonly rng: SeededRNG,
    readonly depth: number,
    readonly diff: DifficultyId
  ) {}

  get x(): number {
    return this.t.edge;
  }
  /** 0..1 how hard it gets. */
  get heat(): number {
    return Math.min(1, this.depth / 2200);
  }
  get lava(): PitKind {
    return this.depth > 1300 ? 'lava' : this.depth > 750 ? 'poison' : this.rng.chance(0.5) ? 'lava' : 'spikes';
  }

  ground(w: number): Platform {
    const pl = this.block(this.x, this.t.floor, w, 'normal');
    pl.rock = 'floor';
    this.t.edge += w;
    return pl;
  }

  pit(w: number, kind: PitKind = this.lava, wait = false): number {
    const x = this.x;
    this.t.pits.push({ x, w, kind, wait });
    this.t.edge += w;
    return x;
  }

  block(x: number, y: number, w: number, type: PlatformType): Platform {
    const pl = makePlatform(this.rng, x, y, w, type, this.depth, this.diff);
    pl.hasLaserGate = false;
    this.sim.platforms.push(pl);
    return pl;
  }

  hook(x: number, up: number): void {
    const len = Math.max(20, this.t.floor - up - this.t.roof);
    this.sim.lanterns.push({ ax: x, ay: this.t.roof, len, angle: this.rng.range(-0.1, 0.1), angVel: 0, color: '#ffd9a0', hook: true });
  }

  saw(x: number, reach: number, r: number): void {
    const g = { kind: 'rail' as const, x, y: this.t.floor + 2, r, midX: x, midY: this.t.floor + 2, reach, chain: 0, heat: 0, spin: 5.6, angle: 0, phase: this.rng.range(0, 6.28), pace: 0 };
    g.pace = Math.min(3, (gearSpeed(this.depth) * 0.9) / Math.max(30, reach));
    placeGear(g);
    this.sim.gears.push(g);
  }

  swinger(x: number, phase: number): void {
    const chain = this.t.floor - this.t.roof - 52;
    const g = { kind: 'swing' as const, x, y: 0, r: 32, midX: x, midY: this.t.roof, reach: 0.86, chain, heat: 0, spin: 4.4, angle: 0, phase, pace: 1.75 + this.heat * 0.5 };
    placeGear(g);
    this.sim.gears.push(g);
  }

  coins(x: number, w: number, up: number, n: number, arc = 0): void {
    for (let i = 0; i < n; i++) {
      const k = n === 1 ? 0.5 : i / (n - 1);
      this.sim.pickups.push({ x: x + w * k, y: this.t.floor - up - Math.sin(k * Math.PI) * arc, kind: 'gem', anim: i * 2 });
    }
  }

  gift(x: number, up: number, kind: 'gold' | 'heal' | 'key' | 'shard'): void {
    this.sim.pickups.push({ x, y: this.t.floor - up, kind, anim: 0 });
  }

  prop(type: PropType, x: number, pl: Platform, free = false): void {
    this.sim.worldProps.push({ type, x, y: pl.y - 22, plat: pl, broken: false, fuse: 0, lit: false, free });
  }

  foe(type: EnemyType, x: number, pl: Platform | null, up = 21): Enemy {
    const e = chunkDirector.makeEnemy(type, x, (pl ? pl.y : this.t.floor) - up, this.depth, this.diff, pl, this.rng);
    if (!pl) e.vx = 0;
    this.sim.enemies.push(e);
    return e;
  }

  /** What walks about at this depth. */
  walker(): EnemyType {
    const r = this.rng.next();
    if (this.depth > 950 && r < 0.4) return 'mech';
    if (this.depth > 360 && r < 0.65) return 'crawler';
    if (this.depth > 200 && r < 0.8) return 'beetle';
    return 'spider';
  }
}

const BUILD: Record<Beat, (m: Mason) => void> = {
  // The old inspection gallery: follow the upper coins or take cover below.
  catwalk(m) {
    const x = m.x;
    const floor = m.ground(940);
    m.block(x+96, m.t.floor-88, 158, 'normal');
    m.block(x+310, m.t.floor-166, 186, 'normal');
    m.block(x+580, m.t.floor-144, 148, 'normal');
    m.coins(x+105, 130, 120, 4, 12);
    m.coins(x+315, 385, 197, 8, 24);
    m.coins(x+274, 294, 32, 5);
    m.foe(m.walker(), x+641, floor);
  },
  // Follow the signal across the gap. A lower shelf catches a short jump.
  switchback(m) {
    const x = m.x;
    m.ground(224);
    m.pit(458);
    m.block(x+272, m.t.floor-53, 144, 'normal');
    m.block(x+478, m.t.floor-92, 152, 'normal');
    m.hook(x+433, 242);
    m.coins(x+188, 528, 123, 10, 112);
    m.coins(x+298, 84, 84, 3);
    m.ground(200);
  },
  /** Saws in the floor: hop over them. */
  saws(m) {
    const n = 2 + Math.round(m.heat * 2);
    for (let i = 0; i < n; i++) {
      const x = m.x + 150;
      m.ground(270 - m.heat * 40);
      m.saw(x, i === 0 ? 34 : 60 + m.heat * 26, 24 + (i % 2) * 5);
      m.coins(x - 50, 100, 96, 3, 26);
    }
  },
  /** Spikes that go up in waves. Follow the wave. */
  spikes(m) {
    const n = 3 + Math.round(m.heat * 2);
    for (let i = 0; i < n; i++) {
      const pl = m.ground(216);
      pl.patch = makePatch(m.rng, 'spikes', 58, 116, true, m.depth);
      pl.patch.t = -i * 0.34 + 4;
      m.coins(pl.x + 80, 70, 40, 2);
    }
  },
  /** Blades on chains from the roof. Run when they have just gone by. */
  pendulums(m) {
    const n = 2 + Math.round(m.heat);
    for (let i = 0; i < n; i++) {
      const pl = m.ground(430);
      m.swinger(pl.x + 215, i * 1.9);
      m.gift(pl.x + 215, 26, 'gold');
    }
  },
  /** Too wide to jump. There is a hook. */
  swing(m) {
    for (let i = 0; i < 2; i++) {
      const w = 390 + m.heat * 50;
      const x = m.pit(w);
      m.hook(x + w * 0.47, 214);
      m.coins(x + w * 0.2, w * 0.6, 70, 5, -34);
      m.ground(i === 0 ? 210 : 120);
    }
  },
  /** One line after the other, without ground in between. */
  chasm(m) {
    const w = 860;
    const x = m.pit(w);
    for (const [k, up] of [[0.2, 214], [0.5, 230], [0.8, 214]] as const) m.hook(x + w * k, up);
    m.coins(x + w * 0.1, w * 0.8, 96, 9, 30);
    m.gift(x + w * 0.5, 60, 'shard');
    m.ground(140);
  },
  /** A ceiling with handholds and nothing at all underneath. Without the palms there are lines to swing in instead. */
  rails(m) {
    if (!grown(m.sim, 'palms', 'stopped')) return BUILD.chasm(m);
    const w = 640;
    const x = m.pit(w);
    // As high as an ordinary jump reaches with the hands up, and he hops up into it from the edge.
    const rib = m.block(x - 70, m.t.floor - 128, w + 4, 'normal');
    rib.h = 30;
    rib.rail = true;
    m.coins(x + 40, w - 200, 46, 7, 0);
    m.gift(x + w - 150, 48, 'shard');
    m.ground(150);
  },
  /** Iron from the roof to the floor, and something shiny behind it. Without the bones for it there are pillars to hop on. */
  bars(m) {
    if (!grown(m.sim, 'bones', 'stopped')) return BUILD.pillars(m);
    for (let i = 0; i < 3; i++) {
      const pl = m.ground(i ? 430 : 360);
      m.sim.rooms.dividers.push({ x: pl.x + pl.w - 130, y: m.t.roof - 30, h: m.t.floor - m.t.roof + 30, half: 11, kind: 'door', bars: true });
      m.coins(pl.x + pl.w - 100, 80, 40, 3);
      if (i === 1) m.gift(pl.x + pl.w - 34, 46, 'shard');
    }
    m.ground(140);
  },
  /** Loose stones. Whoever stops falls. */
  stones(m) {
    const n = 4;
    const x = m.pit(n * 150 + 60);
    for (let i = 0; i < n; i++) {
      const up = [0, 34, 8, 40][i];
      m.block(x + 62 + i * 150, m.t.floor - up, 96 - m.heat * 14, 'crumble');
      m.gift(x + 110 + i * 150, up + 58, i === 3 ? 'gold' : 'gold');
    }
    m.ground(120);
  },
  /** Ice that tips under whoever stands on its end. */
  seesaw(m) {
    const x = m.pit(620, 'spikes');
    for (const at of [70, 350]) {
      const pl = m.block(x + at, m.t.floor - 6, 200, 'ice');
      pl.tilts = true;
      pl.icicles.length = 0;
      m.coins(pl.x + 40, 120, 60, 3);
    }
    m.ground(120);
  },
  /** Balloons over a pit. Bounce from one to the next. */
  balloons(m) {
    const n = 3 + Math.round(m.heat);
    const x = m.pit(n * 158 + 90);
    for (let i = 0; i < n; i++) {
      m.foe('spore', x + 122 + i * 158, null, 40 + (i % 2) * 26);
      m.coins(x + 122 + i * 158, 1, 150, 1);
    }
    m.hook(x + (n * 158 + 90) / 2, 230);
    m.ground(140);
  },
  /** Water up to the chest, and ice over the head. */
  pool(m) {
    const w = 430;
    const pl = m.ground(w);
    pl.patch = makePatch(m.rng, 'water', 10, w - 20, false, m.depth);
    for (let i = 0; i < 3; i++) {
      m.sim.icicles.push({ x: pl.x + 110 + i * 110, y: m.t.roof + 6, vy: 0, state: 'hanging', timer: 0.4, broken: false });
    }
    m.coins(pl.x + 90, 250, 52, 4);
    m.ground(130);
  },
  /** A slab that goes back and forth over the pit. */
  lift(m) {
    const w = 600;
    const x = m.pit(w, undefined, true);
    const pl = m.block(x + 50, m.t.floor - 4, 140, 'moving');
    pl.railMin = x + 34;
    pl.railMax = x + w - 34;
    pl.vx = Math.abs(pl.vx) || 120;
    m.hook(x + w * 0.62, 220);
    m.coins(x + 120, 360, 60, 5);
    m.ground(130);
  },
  /** Pillars out of the pit, each a step higher, and a way down again. */
  pillars(m) {
    const n = 4;
    const x = m.pit(n * 142 + 50, 'spikes');
    for (let i = 0; i < n; i++) {
      const up = [26, 74, 116, 60][i];
      const at = x + 96 + i * 142;
      const pl = m.block(at - 46, m.t.floor - up, 92, 'normal');
      if (i === 2) m.gift(at, up + 34, m.rng.chance(0.5) ? 'key' : 'shard');
      else m.coins(at, 1, up + 34, 1);
      if (i === 1 && m.heat > 0.3) m.foe('bat', at + 70, null, up + 96);
      void pl;
    }
    m.ground(120);
  },
  /** Somebody lives here. */
  nest(m) {
    const pl = m.ground(600);
    m.foe(m.walker(), pl.x + 260, pl);
    m.foe(m.walker(), pl.x + 470, pl);
    m.foe('bat', pl.x + 370, null, 150);
    const shelf = m.block(pl.x + 300, m.t.floor - 112, 150, 'normal');
    m.prop(m.depth > 260 && m.rng.chance(0.4) ? 'chest_gold' : 'chest_wood', shelf.x + 75, shelf);
    m.prop('crate', pl.x + 545, pl);
  },
};

/** Builds all of it, from the door Vex comes through to the one at the other end. */
export function buildTunnel(sim: GameSimulation, t: Tunnel, beats: readonly Beat[], depth: number, diff: DifficultyId): void {
  const m = new Mason(sim, t, sim.rng, depth, diff);
  if (t.door.slide) {
    t.mason = m;
    return buildSlide(sim, t, m);
  }
  if (t.door.street) return buildStreet(sim, t, m);
  if (t.door.scene) {
    t.scene=startScene(t.door.scene);
    t.calm=true;
    m.ground(2900);
    t.exitX=t.length=1590;
    t.prize.x=1290;
    return;
  }
  if (t.door.film!==undefined) {
    t.take={done:false,perfect:false,miss:false,swing:false};
    t.calm=true;
    m.ground(3100);
    if (t.door.film===0) {
      for (const [x,h] of ledges) m.block(x,t.floor-h,136,'normal');
    } else {
      m.hook(600,265); m.hook(1020,255);
    }
    t.exitX=t.length=1900;
    t.prize.x=1600;
    return;
  }
  m.ground(560);
  // Nobody has to swing who has nothing to swing with.
  if (!can(sim, 'rope')) beats = beats.map((b) => (b === 'swing' || b === 'chasm' ? 'stones' : b));
  beats.forEach((beat, i) => {
    BUILD[beat](m);
    // Breath between two ideas. Half way there is a heart, for whoever needs a second chance.
    const rest = m.ground(130);
    if (i === Math.floor(beats.length / 2)) m.gift(rest.x + 65, 30, 'heal');
  });
  const last = m.ground(1500);
  const x = last.x + 330;
  const id = t.door.item;
  t.prize = { x, id, taken: false, t: 0 };
  if (!id) {
    const deep = depth > 1500 ? 'chest_mythic' : depth > 420 ? 'chest_cyber' : 'chest_gold';
    m.prop(deep, x, last, true);
    t.rewardChest = sim.worldProps[sim.worldProps.length - 1];
    m.coins(x - 80, 160, 90, 5, 30);
  }
  t.exitX = last.x + 560;
  t.length = t.exitX;
}
