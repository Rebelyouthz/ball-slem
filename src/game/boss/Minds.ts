import { sfx } from '../../audio/AudioEngine';
import { CEIL_SPIKE_H, SHAFT_L, SHAFT_R, SHAFT_W, W } from '../../core/Constants';
import { fx } from '../../core/ParticlePool';
import { tr } from '../../i18n';
import { cam } from '../../rendering/Camera2D';
import { saveStore } from '../../rpg/SaveStore';
import { chunkDirector } from '../../world/ChunkGenerator';
import type { BossEntity, BossMove } from '../../world/Entities';
import { prey } from '../dive/Split';
import { fireProjectile } from '../dive/Weapons';
import type { GameSimulation } from '../GameSimulation';
import { hear, heard } from '../Moments';
import type { Arena } from './Arena';
import { LANCE_RANGE, reflect } from './Devices';
import { EXAM_ATTACK } from './Exam';
import { stunBoss } from './Fight';
import { STIR } from './Ladle';
import { strike } from './Strikes';

/** What a boss has to work with in one step. One object, filled in again every time. */
export interface Scene {
  sim: GameSimulation;
  a: Arena;
  b: BossEntity;
  /** The floor, and how close to the walls the boss can come. */
  floor: number;
  left: number;
  right: number;
  dt: number;
  /** Faster in later phases. */
  haste: number;
}

export interface Attack {
  move: BossMove;
  /** First phase it is used in. */
  from: 1 | 2 | 3;
  /** Seconds of warning. */
  warn: number;
  /** Called through the warning. */
  aim?(s: Scene): void;
  begin?(s: Scene): void;
  /** True when it is over. */
  run(s: Scene): boolean;
}

export interface Mind {
  /** Stands on the floor. The others float. */
  walks: boolean;
  /** Middle of the body over the floor, and where it hangs when it is worn out. */
  height: number;
  low: number;
  r: number;
  /** Seconds between attacks in each phase. */
  rest: readonly [number, number, number];
  idle(s: Scene): void;
  attacks: readonly Attack[];
}

const { sin, abs, sign, min, max, PI } = Math;
const clamp = (v: number, lo: number, hi: number) => max(lo, min(hi, v));
const towards = (from: number, to: number, share: number) => from + (to - from) * min(1, share);

const facing = (s: Scene): 1 | -1 => (prey(s.sim).x >= s.b.x ? 1 : -1);

/** Rolls or walks along the floor after Vex. */
function chase(s: Scene, speed: number): void {
  const { b, dt } = s;
  const gap = prey(s.sim).x - b.x;
  if (abs(gap) > 30) b.face = facing(s);
  b.vx = towards(b.vx, abs(gap) > 40 ? b.face * speed : 0, dt * 5);
  b.x = clamp(b.x + b.vx * dt, s.left, s.right);
}

function float(s: Scene, x: number, y: number, pull: number): void {
  const { b, dt } = s;
  const nx = clamp(towards(b.x, x, dt * pull), s.left, s.right);
  b.vx = (nx - b.x) / max(dt, 1e-4);
  b.x = nx;
  b.y = towards(b.y, y, dt * pull);
  if (abs(b.vx) > 20) b.face = b.vx > 0 ? 1 : -1;
}

function dust(s: Scene, x: number, n: number, color = '#94a3b8'): void {
  fx.spawnParticles(x, s.floor - 4, n, color, 190, 4, 420, false, -PI / 2, 2.2);
}

function rocks(s: Scene, n: number, kind: 'rock' | 'bomb'): void {
  for (let i = 0; i < n; i++) {
    // The first one is meant for Vex, the rest are spread out.
    const x = i === 0 ? prey(s.sim).x : SHAFT_L + 50 + s.a.pattern.next() * (SHAFT_W - 100);
    strike(s.a.strikes, kind, { x: clamp(x, SHAFT_L + 30, SHAFT_R - 30), y: CEIL_SPIKE_H, life: 3, warn: 0.7 + i * 0.22, w: 44, dmg: 20 });
  }
}

function waves(s: Scene, x: number, speed: number, sides: readonly number[] = [-1, 1]): void {
  for (const d of sides) strike(s.a.strikes, 'wave', { x: x + d * 46, y: s.floor, vx: d * speed, w: 40, h: 40, life: 4, dmg: 20 });
}

// ---------------------------------------------------------------- 0: the drill

const RUSH: Attack = {
  move: 'rush',
  from: 1,
  warn: 0.85,
  aim(s) {
    const { b, dt } = s;
    if (b.age < 0.1) b.face = facing(s);
    // Backs up and digs in before it lets go.
    b.x = clamp(b.x - b.face * 46 * dt, s.left, s.right);
    b.tilt = -b.face * 0.07 * min(1, b.age * 3);
    if (Math.random() < 40 * dt) dust(s, b.x - b.face * 50, 1, '#fb923c');
  },
  begin(s) {
    s.b.vx = s.b.face * (600 + s.b.phase * 60);
    sfx.playStompDiveWhistle(s.b.x);
  },
  run(s) {
    const { b, dt } = s;
    b.tilt = b.face * 0.06;
    if (b.step === 1) {
      // Turns on the spot for the second run.
      b.vx = 0;
      if (b.age < 0.34) return false;
      b.step = 2;
      b.face = b.face === 1 ? -1 : 1;
      b.vx = b.face * 760;
    }
    b.x += b.vx * dt;
    if (Math.random() < 70 * dt) dust(s, b.x - b.face * 56, 2);
    if (b.x > s.left && b.x < s.right) return false;
    b.x = clamp(b.x, s.left, s.right);
    b.vx = 0;
    sfx.playExplosion(b.x, false);
    cam.addTrauma(0.6);
    cam.kickDir(b.face * 10, 0);
    fx.spawnGibs(b.x + b.face * 60, b.y, 8, '#64748b', '#78716c');
    if (b.phase >= 2) rocks(s, b.phase, 'rock');
    if (b.phase >= 3 && b.step === 0) {
      b.step = 1;
      b.age = 0;
      return false;
    }
    stunBoss(s.sim, 2.1);
    return true;
  },
};

const DIG: Attack = {
  move: 'dig',
  from: 2,
  warn: 0.5,
  aim(s) {
    s.b.tilt = s.b.face * 0.18 * min(1, s.b.age * 3);
    if (Math.random() < 50 * s.dt) dust(s, s.b.x, 2);
  },
  run(s) {
    const { b, dt, sim } = s;
    if (b.step === 0) {
      b.sunk = min(1, b.age / 0.4);
      if (b.age > 0.4) next(b);
    } else if (b.step === 1) {
      const gap = prey(sim).x - b.x;
      b.x = clamp(b.x + sign(gap) * min(360 * dt, abs(gap)), s.left, s.right);
      if (Math.random() < 46 * dt) dust(s, b.x + (Math.random() - 0.5) * 60, 1, '#a8a29e');
      if (b.age > 1.15) {
        next(b);
        strike(s.a.strikes, 'column', { x: b.x, y: s.floor, life: 0.18, warn: 0.52, w: 92, h: 70, dmg: 24 });
      }
    } else if (b.step === 2) {
      if (b.age < 0.52) return false;
      next(b);
      b.vy = -880;
      b.sunk = 0;
      b.y = s.floor - 20;
      cam.addTrauma(0.55);
      fx.spawnGibs(b.x, s.floor, 14, '#64748b', '#78716c');
    } else {
      b.vy += 1900 * dt;
      b.y += b.vy * dt;
      b.tilt = -b.face * 1.25 * clamp(1 - b.age / 0.8, 0, 1);
      if (b.vy < 0 || b.y < s.floor - 66) return false;
      b.y = s.floor - 66;
      b.vy = 0;
      b.squash = 0.8;
      cam.addTrauma(0.5);
      sfx.playExplosion(b.x, false);
      waves(s, b.x, 330 + b.phase * 25);
      stunBoss(sim, 1.7);
      return true;
    }
    return false;
  },
};

const QUAKE: Attack = {
  move: 'quake',
  from: 3,
  warn: 0.6,
  aim: (s) => void (s.b.tilt = sin(s.b.age * 60) * 0.03),
  begin(s) {
    cam.addTrauma(0.6);
    sfx.playExplosion(s.b.x, true);
    rocks(s, 6, 'rock');
  },
  run: (s) => s.b.age > 1.5,
};

// ---------------------------------------------------------------- 1: the ice queen

const ORBS: Attack = {
  move: 'orbs',
  from: 1,
  warn: 0.55,
  begin(s) {
    const n = 5 + s.b.phase;
    for (let i = 0; i < n; i++) {
      fireProjectile(s.sim, s.b.x, s.b.y, (i / n) * PI * 2 + s.sim.time, 18, 'cryo', '#67e8f9', 215 * s.haste, 0, false);
    }
    sfx.playCrystalBreak(s.b.x);
  },
  run: (s) => s.b.age > 0.5,
};

const SPIKES: Attack = {
  move: 'spikes',
  from: 1,
  warn: 0.7,
  aim: (s) => void (s.b.arm = min(1, s.b.age * 2.4)),
  begin(s) {
    s.b.arm = 0;
    sfx.playCrystalBreak(s.b.x);
    cam.addTrauma(0.35);
    // Out from under her to both walls, one after the other.
    for (const d of [-1, 1]) {
      for (let i = 0; i < 18; i++) {
        const x = s.b.x + d * (30 + i * 58);
        if (x < SHAFT_L + 12 || x > SHAFT_R - 12) break;
        strike(s.a.strikes, 'spike', { x, y: s.floor, warn: 0.28 + i * (0.105 - s.b.phase * 0.012), life: 0.42, w: 34, h: 56, dmg: 20 });
      }
    }
  },
  run(s) {
    if (s.b.age < 0.9) return false;
    stunBoss(s.sim, 1.9);
    return true;
  },
};

const WEB: Attack = {
  move: 'web',
  from: 2,
  warn: 0.45,
  begin(s) {
    if (s.b.cryoWebs.length === 0) s.b.cryoWebs.push({ y: s.floor - 112, x1: SHAFT_L + 30, x2: SHAFT_R - 30, hp: 3, life: 8 });
    ORBS.begin!(s);
  },
  run: (s) => s.b.age > 0.6,
};

const BLIZZARD: Attack = {
  move: 'blizzard',
  from: 3,
  warn: 0.6,
  begin(s) {
    s.b.aimX = s.a.pattern.sign();
    sfx.playStompDiveWhistle(W / 2);
  },
  run(s) {
    const { b, a, dt } = s;
    const over = b.age > 2.7;
    a.wind = over ? 0 : b.aimX * 880;
    if (Math.random() < 55 * dt) {
      const x = b.aimX > 0 ? SHAFT_L + 6 : SHAFT_R - 6;
      fx.spawnParticles(x, CEIL_SPIKE_H + Math.random() * (s.floor - CEIL_SPIKE_H), 2, '#e0f2fe', 760, 2.6, 40, false, b.aimX > 0 ? 0 : PI, 0.2, true);
    }
    if (b.age > b.step * 0.42 + 0.2 && !over) {
      b.step++;
      const x = b.aimX > 0 ? SHAFT_L + 20 : SHAFT_R - 20;
      fireProjectile(s.sim, x, s.floor - 40 - s.a.pattern.next() * 190, b.aimX > 0 ? 0 : PI, 16, 'cryo', '#67e8f9', 330, 0, false);
    }
    return over;
  },
};

// ---------------------------------------------------------------- 2: the toad

/** Leaps so that it comes down on `x` after `time` seconds. */
function leap(b: BossEntity, x: number, time: number, gravity: number): void {
  b.vy = -(gravity * time) / 2;
  b.vx = (x - b.x) / time;
}

function drop(s: Scene, gravity: number, height: number): boolean {
  const { b, dt } = s;
  b.vy += gravity * dt;
  b.y += b.vy * dt;
  b.x = clamp(b.x + b.vx * dt, s.left, s.right);
  if (b.y < s.floor - height || b.vy < 0) return false;
  b.y = s.floor - height;
  b.vx = b.vy = 0;
  return true;
}

const SLAM: Attack = {
  move: 'slam',
  from: 1,
  warn: 0.7,
  aim(s) {
    s.b.squash = min(1, s.b.age * 2.6);
    s.b.aimX = prey(s.sim).x;
  },
  begin(s) {
    s.b.squash = -0.7;
    leap(s.b, clamp(s.b.aimX, s.left, s.right), 0.95, 2000);
    sfx.playJump(0.6, s.b.x);
  },
  run(s) {
    s.b.squash = towards(s.b.squash, -0.2, s.dt * 4);
    if (!drop(s, 2000, 80)) return false;
    s.b.squash = 1.2;
    sfx.playExplosion(s.b.x, true);
    cam.addTrauma(0.7);
    cam.kickDir(0, 14);
    dust(s, s.b.x, 22);
    waves(s, s.b.x, 350 + s.b.phase * 35);
    stunBoss(s.sim, 1.7);
    return true;
  },
};

const SPIT: Attack = {
  move: 'spit',
  from: 1,
  warn: 0.55,
  aim: (s) => void (s.b.squash = min(0.6, s.b.age * 1.4)),
  begin(s) {
    const { b, sim } = s;
    b.squash = -0.35;
    sfx.playSquish(0.7, 0.3, b.x);
    const n = 2 + b.phase;
    for (let i = 0; i < n; i++) {
      const to = clamp(prey(sim).x + (i - (n - 1) / 2) * 130, SHAFT_L + 30, SHAFT_R - 30);
      const time = 0.95 + i * 0.09;
      strike(s.a.strikes, 'glob', { x: b.x, y: b.y - 30, vx: (to - b.x) / time, vy: -(900 * time) / 2 + 60 / time, w: 30, life: 4, dmg: 17 });
    }
  },
  run: (s) => s.b.age > 0.7,
};

const FLOOD: Attack = {
  move: 'flood',
  from: 2,
  warn: 1,
  aim(s) {
    s.b.squash = sin(s.b.age * 40) * 0.2;
    if (s.b.age < s.dt * 1.5) fx.spawnText(W / 2, s.floor - 190, tr`Syran stiger, upp från golvet`, '#d9ff7a', 20);
  },
  run(s) {
    const { b, dt } = s;
    b.acidLevel = towards(b.acidLevel, b.age < 2.9 ? 74 + b.phase * 6 : 0, dt * 3.4);
    if (b.age < 3.6) return false;
    b.acidLevel = 0;
    return true;
  },
};

// ---------------------------------------------------------------- 3: the smith

const HAMMER: Attack = {
  move: 'hammer',
  from: 1,
  warn: 0.78,
  aim(s) {
    if (s.b.age < 0.4) s.b.face = facing(s);
    s.b.arm = min(1, s.b.age * 2);
    s.b.tilt = -s.b.face * 0.08 * s.b.arm;
  },
  run(s) {
    const { b, dt } = s;
    b.arm = max(-0.12, b.arm - dt * 11);
    b.tilt = b.face * 0.1;
    if (b.step === 0 && b.arm <= 0) {
      b.step = 1;
      const x = b.x + b.face * 108;
      strike(s.a.strikes, 'blast', { x, y: s.floor - 24, w: 74, life: 0.12, dmg: 26 });
      waves(s, x, 360 + b.phase * 30, b.phase >= 2 ? [-1, 1] : [b.face]);
      sfx.playExplosion(x, true);
      cam.addTrauma(0.75);
      cam.kickDir(0, 16);
      fx.spawnShockwave(x, s.floor, '#fb923c', 170);
      fx.spawnParticles(x, s.floor - 8, 28, '#fb923c', 380, 5, 520, false, -PI / 2, 2.2, true);
    }
    if (b.age < 0.4) return false;
    stunBoss(s.sim, 1.7);
    return true;
  },
};

const COLUMNS: Attack = {
  move: 'columns',
  from: 1,
  warn: 0.5,
  aim: (s) => void (s.b.arm = min(0.6, s.b.age * 2)),
  begin(s) {
    const { b, sim } = s;
    b.arm = 0;
    cam.addTrauma(0.3);
    const n = 2 + b.phase;
    for (let i = 0; i < n; i++) {
      const x = i === 0 ? prey(sim).x : SHAFT_L + 40 + ((i - 0.5 + s.a.pattern.next() * 0.4) / (n - 1)) * (SHAFT_W - 80);
      strike(s.a.strikes, 'column', { x: clamp(x, SHAFT_L + 30, SHAFT_R - 30), y: s.floor, warn: 0.85 + i * 0.12, life: 0.55, w: 54, h: 300, dmg: 22 });
    }
  },
  run: (s) => s.b.age > 1.5,
};

/** Turning beams from the middle of the body. */
const cross = (from: 2 | 3, beams: number, seconds: number): Attack => ({
  move: 'cross',
  from,
  warn: 0.75,
  begin(s) {
    s.b.beams = beams;
    s.b.laserAngle = PI / 4;
    s.b.step = prey(s.sim).x > s.b.x ? 1 : -1;
  },
  run(s) {
    // Slow to begin with, so there is time to see which way they go.
    s.b.laserAngle += s.b.step * min(1.15, 0.2 + s.b.age * 1.1) * s.dt;
    if (s.b.age < seconds) return false;
    s.b.beams = 0;
    return true;
  },
});

const BOMBS: Attack = {
  move: 'bombs',
  from: 3,
  warn: 0.5,
  aim: (s) => void (s.b.arm = min(1, s.b.age * 2.5)),
  begin(s) {
    s.b.arm = 0;
    rocks(s, 6, 'bomb');
  },
  run: (s) => s.b.age > 1.3,
};

// ---------------------------------------------------------------- 4: the seraph

const LANCE: Attack = {
  move: 'lance',
  from: 1,
  warn: 1.05,
  aim(s) {
    const { b, sim } = s;
    // Follows Vex and then holds still for the last moment.
    if (b.stateTimer > 0.3) {
      b.aimX = prey(sim).x;
      b.aimY = prey(sim).y;
    }
  },
  run(s) {
    const { b, sim, a } = s;
    const again = b.phase >= 2 ? b.phase : 1;
    if (b.age === 0 || b.age > b.step * 0.62) {
      if (b.step >= again) return b.age > again * 0.62 + 0.25;
      if (b.step > 0) {
        b.aimX = prey(sim).x;
        b.aimY = prey(sim).y;
      }
      b.step++;
      const dx = b.aimX - b.x;
      const dy = b.aimY - b.y;
      const d = Math.hypot(dx, dy) || 1;
      const far = LANCE_RANGE;
      const mirror = reflect(sim, b.x, b.y, b.x + (dx / d) * far, b.y + (dy / d) * far);
      strike(a.strikes, 'ray', {
        x: b.x, y: b.y,
        x2: mirror ? mirror.x : b.x + (dx / d) * far,
        y2: mirror ? mirror.y : b.y + (dy / d) * far,
        warn: 0, life: 0.26, w: 20, dmg: 22,
      });
      sfx.playCyberWeapon('railgun', b.x);
      cam.addTrauma(0.35);
      if (mirror) return true;
    }
    return false;
  },
};

const FEATHERS: Attack = {
  move: 'feathers',
  from: 1,
  warn: 0.55,
  begin(s) {
    const { b, sim } = s;
    const at = Math.atan2(prey(sim).y - b.y, prey(sim).x - b.x);
    const n = 5 + b.phase * 2;
    for (let i = 0; i < n; i++) fireProjectile(sim, b.x, b.y, at + (i - (n - 1) / 2) * 0.2, 18, 'laser_orb', '#e879f9', 300 * s.haste, 0, false);
    sfx.playCrystalBreak(b.x);
  },
  run: (s) => s.b.age > 0.6,
};

const MIRAGE: Attack = {
  move: 'mirage',
  from: 2,
  warn: 0.5,
  begin(s) {
    const { b } = s;
    b.trueCloneIdx = s.a.pattern.int(0, 2);
    b.clonePositions.forEach((c, i) => {
      c.x = SHAFT_L + SHAFT_W * (0.18 + i * 0.32);
      c.y = b.y;
      c.alive = true;
    });
    fx.spawnShockwave(b.x, b.y, '#f0abfc', 180);
    sfx.playCrystalBreak(b.x);
  },
  run(s) {
    const { b, sim, dt } = s;
    b.clonePositions.forEach((c, i) => (c.y = s.floor - 178 + sin(sim.time * 2.2 + i * 2.1) * 44));
    const mine = b.clonePositions[b.trueCloneIdx];
    b.x = towards(b.x, mine.x, dt * 7);
    b.y = towards(b.y, mine.y, dt * 7);
    if (b.age > 1.2 + b.step * 0.9) {
      const c = b.clonePositions[b.step++ % 3];
      if (c.alive) fireProjectile(sim, c.x, c.y, Math.atan2(prey(sim).y - c.y, prey(sim).x - c.x), 16, 'laser_orb', '#e879f9', 250, 0, false);
    }
    const over = b.age > 6.5 || b.row > 0;
    if (over) for (const c of b.clonePositions) c.alive = false;
    if (over && b.row > 0) stunBoss(sim, 1.6);
    return over;
  },
};

/** Those who signed order one, in the order they stand on the paper, and what is left of each of them in crystal. */
export const SIGNED = [
  { name: 'KAELEN', color: '#5fe08a', line: 'k16-03' },
  { name: tr`SKARV`, color: '#f4fbff', line: 'k16-04' },
  { name: tr`ROST`, color: '#ff9a3c', line: 'k16-05' },
  { name: tr`SPRAK`, color: '#ffe14d', line: 'k16-06' },
  { name: tr`LUT`, color: '#4fd8d0', line: 'k16-07' },
] as const;
/** Seconds for each name: long enough to hear who it is before it hurts. */
const CALL = 1.25;

const NAMES: Attack = {
  move: 'names',
  from: 2,
  warn: 0.9,
  begin(s) {
    // The first time she reads them out loud, and nobody up there says a word.
    if (!heard('names')) s.sim.script.reset();
  },
  run(s) {
    const { b, sim, a } = s;
    float(s, W / 2, s.floor - 236 + sin(sim.time * 1.9) * 20, 4);
    if (b.step < SIGNED.length && b.age >= b.step * CALL) {
      const who = SIGNED[b.step];
      const p = prey(sim);
      const at = Math.atan2(p.y - b.y, p.x - b.x);
      if (!heard('names')) sim.script.say(who.line);
      fx.spawnText(b.x, b.y - 96, who.name, who.color, 26);
      fx.spawnShockwave(b.x, b.y - 10, who.color, 150);
      sfx.playCrystalBreak(b.x);
      // Kaelen is long and sharp and straight at you, Splice is needles, Rust comes from above, Static along the floor and Lye up out of it.
      if (b.step === 0) for (let i = 0; i < 3; i++) fireProjectile(sim, b.x, b.y, at + (i - 1) * 0.1, 18, 'laser_orb', who.color, (250 + i * 45) * s.haste, 0, false);
      else if (b.step === 1) for (let i = 0; i < 7; i++) fireProjectile(sim, b.x, b.y, at + (i - 3) * 0.26, 14, 'laser_orb', who.color, 290, 0, false);
      else if (b.step === 2) rocks(s, 3, 'rock');
      else if (b.step === 3) waves(s, W / 2, 300);
      else for (let i = -1; i <= 1; i++) strike(a.strikes, 'column', { x: clamp(p.x + i * 128, SHAFT_L + 30, SHAFT_R - 30), y: s.floor, warn: 0.85 + abs(i) * 0.2, life: 0.4, w: 46, h: 240, dmg: 18 });
      b.step++;
    }
    if (b.age < SIGNED.length * CALL + 0.7) return false;
    if (!heard('names')) {
      hear('names');
      sim.script.say('k16-08');
    }
    // So much paper. She has to put it down for a moment.
    stunBoss(sim, 2);
    return true;
  },
};

const SWOOP: Attack = {
  move: 'swoop',
  from: 1,
  warn: 0.6,
  aim(s) {
    s.b.y -= 40 * s.dt;
    s.b.face = facing(s);
  },
  begin(s) {
    s.b.aimX = s.b.x;
    s.b.aimY = s.b.y;
    sfx.playStompDiveWhistle(s.b.x);
  },
  run(s) {
    const { b } = s;
    const k = min(1, b.age / 1.05);
    const to = b.face > 0 ? s.right : s.left;
    const before = b.x;
    b.x = b.aimX + (to - b.aimX) * k;
    b.vx = (b.x - before) / max(s.dt, 1e-4);
    b.y = b.aimY + (s.floor - 66 - b.aimY) * sin(k * PI);
    if (Math.random() < 60 * s.dt) fx.spawnParticles(b.x, b.y, 2, '#f0abfc', 90, 3.4, 60, false, null, PI * 2, true);
    if (k < 1) return false;
    stunBoss(s.sim, 1.8);
    return true;
  },
};

// ---------------------------------------------------------------- 5: the eye

const CLAW: Attack = {
  move: 'claw',
  from: 1,
  warn: 0.4,
  run(s) {
    const { b, sim, a } = s;
    const n = 1 + b.phase;
    if (b.step < n && b.age >= b.step * 0.62) {
      b.step++;
      // Leads a little, so running straight on is not enough.
      const x = clamp(prey(sim).x + prey(sim).vx * 0.12, SHAFT_L + 36, SHAFT_R - 36);
      strike(a.strikes, 'claw', { x, y: s.floor, warn: 0.58, life: 0.5, w: 66, h: 600, dmg: 26 });
    }
    if (b.age < n * 0.62 + 0.8) return false;
    stunBoss(sim, 1.8);
    return true;
  },
};

const SWEEP: Attack = {
  move: 'sweep',
  from: 1,
  warn: 0.85,
  aim(s) {
    // Starts by the wall that is furthest from Vex.
    if (s.b.age < s.dt * 1.5) s.b.step = prey(s.sim).x > W / 2 ? 1 : -1;
    s.b.aimX = s.b.step > 0 ? SHAFT_L + 10 : SHAFT_R - 10;
    s.b.aimY = s.floor;
  },
  begin(s) {
    strike(s.a.strikes, 'ray', { x: s.b.x, y: s.b.y, x2: s.b.aimX, y2: s.floor, life: 6, w: 18, dmg: 22 });
  },
  run(s) {
    const { b, a, dt } = s;
    b.aimX += b.step * (430 + b.phase * 50) * dt;
    const ray = a.strikes.find((o) => o.alive && o.kind === 'ray');
    const over = b.aimX < SHAFT_L || b.aimX > SHAFT_R;
    if (ray) {
      ray.x = b.x;
      ray.y = b.y;
      ray.x2 = b.aimX;
      ray.spent = false;
      if (over) ray.alive = false;
    }
    if (Math.random() < 70 * dt) fx.spawnParticles(b.aimX, s.floor - 4, 2, '#ff5a72', 230, 3.6, 420, false, -PI / 2, 1.6, true);
    return over;
  },
};

const DRONES: Attack = {
  move: 'drones',
  from: 2,
  warn: 0.5,
  begin(s) {
    const { sim } = s;
    if (sim.enemies.filter((e) => !e.dead).length >= 3) return;
    for (const side of [-1, 1]) {
      const x = side < 0 ? SHAFT_L + 60 : SHAFT_R - 60;
      const e = chunkDirector.makeEnemy('drone', x, s.floor - 150, sim.depth, saveStore.data.difficulty || 'standard', null, sim.rng);
      sim.enemies.push(e);
      fx.spawnShockwave(x, s.floor - 150, '#ff3358', 70);
    }
  },
  run: (s) => s.b.age > 0.6,
};

// ---------------------------------------------------------------- All of them

function next(b: BossEntity): void {
  b.step++;
  b.age = 0;
}

export const MINDS: readonly Mind[] = [
  {
    walks: true, height: 66, low: 66, r: 58, rest: [1.5, 1.15, 0.8],
    idle: (s) => {
      chase(s, 88 * s.haste);
      s.b.tilt = towards(s.b.tilt, 0, s.dt * 6);
    },
    attacks: [RUSH, DIG, QUAKE],
  },
  {
    walks: false, height: 252, low: 82, r: 56, rest: [1.7, 1.3, 0.9],
    idle: (s) => float(s, W / 2 + sin(s.sim.time * 0.75) * SHAFT_W * 0.36, s.floor - 252 + sin(s.sim.time * 2.1) * 24, 2.4),
    attacks: [ORBS, SPIKES, WEB, BLIZZARD],
  },
  {
    walks: true, height: 80, low: 80, r: 66, rest: [1.9, 1.5, 1.1],
    idle: (s) => {
      // Never walks. Sits, squats and hops after Vex.
      const { b } = s;
      if (b.step === 0) {
        b.squash = b.age > 0.38 ? min(0.7, b.squash + s.dt * 4) : towards(b.squash, 0, s.dt * 8);
        if (b.age < 0.62) return;
        b.step = 1;
        b.squash = -0.45;
        b.face = facing(s);
        leap(b, clamp(b.x + clamp(prey(s.sim).x - b.x, -150, 150), s.left, s.right), 0.52, 1900);
      } else if (drop(s, 1900, 80)) {
        b.step = 0;
        b.age = 0;
        b.squash = 0.7;
        dust(s, b.x, 6);
        cam.addTrauma(0.1);
      }
    },
    attacks: [SLAM, SPIT, FLOOD, STIR],
  },
  {
    walks: true, height: 100, low: 100, r: 66, rest: [1.6, 1.2, 0.85],
    idle: (s) => {
      chase(s, 74 * s.haste);
      s.b.arm = towards(s.b.arm, 0, s.dt * 5);
      s.b.tilt = sin(s.sim.time * 7) * 0.035;
    },
    attacks: [HAMMER, COLUMNS, cross(2, 2, 3.8), BOMBS],
  },
  {
    walks: false, height: 238, low: 78, r: 54, rest: [1.4, 1.1, 0.8],
    idle: (s) => float(s, W / 2 + sin(s.sim.time * 0.95) * SHAFT_W * 0.34, s.floor - 238 + sin(s.sim.time * 1.9) * 46, 3),
    attacks: [LANCE, FEATHERS, SWOOP, NAMES, MIRAGE],
  },
  {
    walks: false, height: 250, low: 94, r: 72, rest: [1.2, 0.95, 0.7],
    idle: (s) => float(s, towards(s.b.x, prey(s.sim).x, 0.6), s.floor - 246 + sin(s.sim.time * 1.5) * 18, 1.5),
    attacks: [CLAW, SWEEP, DRONES, EXAM_ATTACK, cross(3, 3, 4.2)],
  },
];
