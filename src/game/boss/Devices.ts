import { sfx } from '../../audio/AudioEngine';
import { SHAFT_L, SHAFT_R, SHAFT_W, UPRIGHT } from '../../core/Constants';
import { fx } from '../../core/ParticlePool';
import { tr } from '../../i18n';
import { input } from '../../input/InputManager';
import { achievements } from '../../platform/Achievements';
import { cam } from '../../rendering/Camera2D';
import { saveStore } from '../../rpg/SaveStore';
import { SHARDS } from '../../rpg/Economy';
import { hazardDamage } from '../../rpg/Vitality';
import type { Moves } from '../../world/Entities';
import { damagePlayer } from '../dive/Damage';
import { throwUp } from '../dive/HeadBounce';
import { trick } from '../dive/Moves';
import { spawnGoldCoins } from '../dive/Rewards';
import type { GameSimulation } from '../GameSimulation';
import type { Arena } from './Arena';
import { damageBoss, stunBoss } from './Fight';
import { toSegment } from './Strikes';

/**
 * Machinery in the arena that Vex can turn against the boss: something to drop, roll, blow or point back.
 *
 * weight, icicle: hang and fall when touched or shot. barrel: rolls at the boss and blows up. vent:
 * erupts when stepped on. mirror: sends the light of the seraph back. coil: charges, then strikes.
 */
export type DeviceKind = 'weight' | 'icicle' | 'barrel' | 'vent' | 'mirror' | 'coil';

export interface ArenaDevice extends Moves {
  kind: DeviceKind;
  side: -1 | 1;
  /** For what falls, `y` is the lower end. For what stands on the floor, the middle. */
  x: number;
  y: number;
  r: number;
  homeX: number;
  homeY: number;
  state: 'ready' | 'going' | 'spent';
  t: number;
  vx: number;
  vy: number;
  /** 0..1 how much of it is back, or how far it has charged. */
  charge: number;
  spin: number;
  place(): void;
}

interface Spec {
  kind: DeviceKind;
  /** Share of the shaft from the nearest wall, lying and upright. */
  at: number;
  atUpright: number;
  up: number;
  r: number;
  /** Seconds until it can be used again. */
  back: number;
  /** Share of the health of the boss it takes. */
  bite: number;
  done: string;
}

export const DEVICES: readonly Spec[] = [
  { kind: 'weight', at: 0.08, atUpright: 0.12, up: 285, r: 36, back: 6, bite: 0.17, done: tr`Krossad av berget` },
  { kind: 'icicle', at: 0.37, atUpright: 0.16, up: 318, r: 34, back: 6.5, bite: 0.16, done: tr`Spetsad av sin egen is` },
  { kind: 'barrel', at: 0.1, atUpright: 0.1, up: 25, r: 26, back: 4.5, bite: 0.15, done: tr`Sprängd av sin egen syra` },
  { kind: 'vent', at: 0.14, atUpright: 0.38, up: 10, r: 44, back: 5.5, bite: 0.16, done: tr`Bränd i sin egen ässja` },
  { kind: 'mirror', at: 0.16, atUpright: 0.38, up: 52, r: 42, back: 6.5, bite: 0.17, done: tr`Bländad av sitt eget ljus` },
  { kind: 'coil', at: 0.07, atUpright: 0.08, up: 52, r: 38, back: 5, bite: 0.15, done: tr`Kortsluten` },
];

export function makeDevices(a: Arena): ArenaDevice[] {
  const spec = DEVICES[a.tier % DEVICES.length];
  return ([-1, 1] as const).map((side) => {
    const d: ArenaDevice = {
      kind: spec.kind, side, x: 0, y: 0, r: spec.r, homeX: 0, homeY: 0, state: 'ready', t: 0, vx: 0, vy: 0,
      charge: spec.kind === 'coil' ? 0.35 : 1, spin: 0,
      place() {
        const off = SHAFT_W * (UPRIGHT ? spec.atUpright : spec.at);
        this.homeX = side < 0 ? SHAFT_L + off : SHAFT_R - off;
        this.homeY = a.floor.y - spec.up;
        this.x = this.homeX;
        this.y = this.homeY;
        this.fromX = this.fromY = undefined;
        if (this.state === 'going') this.state = 'ready';
      },
    };
    return d;
  });
}

const specOf = (d: ArenaDevice) => DEVICES.find((s) => s.kind === d.kind)!;

/** Sets it off. `towards` is where the blow came from going. */
function trigger(sim: GameSimulation, d: ArenaDevice): void {
  if (d.state !== 'ready' || sim.arena?.stage !== 'fight') return;
  if (d.kind === 'mirror' || (d.kind === 'coil' && d.charge < 1)) return;
  d.state = 'going';
  d.t = 0;
  d.vx = d.vy = 0;
  input.rumble(0.3, 0.4, 80);
  const b = sim.activeBoss;
  if (d.kind === 'barrel') {
    d.vx = (b ? Math.sign(b.x - d.x) || 1 : -d.side) * 640;
    sfx.playArmorClang(d.x);
  } else if (d.kind === 'vent') sfx.playStompDiveWhistle(d.x);
  else if (d.kind === 'coil') zap(sim, d);
  else {
    sfx.playArmorClang(d.x);
    fx.spawnParticles(d.x, d.y - 40, 8, '#cbd5e1', 150, 3, 420);
  }
}

function spend(d: ArenaDevice): void {
  d.state = 'spent';
  d.t = 0;
  d.charge = 0;
  d.vx = d.vy = 0;
}

/** The boss is where this would hit it right now. Whoever draws it makes it shine. */
export function inReach(sim: GameSimulation, d: ArenaDevice): boolean {
  const b = sim.activeBoss;
  if (!b || d.state !== 'ready' || b.sunk > 0.5 || sim.arena?.stage !== 'fight') return false;
  const gap = Math.abs(b.x - d.x);
  switch (d.kind) {
    case 'weight':
    case 'icicle': return gap < b.r + d.r * 0.6 && b.y > d.y;
    case 'vent': return gap < b.r + 92 && b.y + b.r > d.y - 50;
    case 'coil': return d.charge >= 1;
    case 'mirror': return b.move === 'lance' && b.actionState !== 'idle';
    case 'barrel': return b.y + b.r > sim.arena.floor.y - 70;
  }
}

/** The boss is caught in it. Weak enough, that is the end of it. */
function bite(sim: GameSimulation, d: ArenaDevice): void {
  const b = sim.activeBoss;
  if (!b) return;
  const spec = specOf(d);
  const dmg = b.maxHp * spec.bite;
  const last = b.hp - dmg <= b.maxHp * 0.06;
  cam.addTrauma(last ? 1 : 0.7);
  cam.kickZoom(last ? 1.14 : 1.08);
  cam.chroma = 1;
  cam.triggerShockwave(b.x, b.y);
  input.rumble(0.9, 0.9, 260);
  sim.freeze(last ? 0.16 : 0.1);
  sim.slowMoTimer = Math.max(sim.slowMoTimer, last ? 0.7 : 0.3);
  fx.spawnShockwave(b.x, b.y, '#fde047', 200);
  fx.spawnSlash(b.x, b.y, '#ffffff', 220);
  fx.spawnParticles(b.x, b.y, 34, '#fde047', 420, 5, 320, false, null, Math.PI * 2, true);
  sfx.playExplosion(b.x, true);
  if (!last) {
    fx.spawnText(b.x, b.y - b.r - 46, tr`Fångad i fällan`, '#fde047', 21);
    damageBoss(sim, dmg);
    stunBoss(sim, 2.3);
    return;
  }
  // Beaten by its own arena: a bigger end, and something extra for it.
  achievements.unlock('ach_arena');
  fx.spawnText(b.x, b.y - b.r - 64, spec.done, '#fde047', 26);
  const shards = SHARDS.arenaKill(b.tier);
  sim.runShardsEarned += shards;
  saveStore.addCoreShards(shards);
  spawnGoldCoins(sim, b.x, b.y, 5 + b.tier);
  sim.score += 900 + b.tier * 300;
  damageBoss(sim, b.hp + 1);
}

function zap(sim: GameSimulation, d: ArenaDevice): void {
  const b = sim.activeBoss;
  if (!b) return;
  // Broken into pieces, a beam looks like lightning.
  let x = d.x;
  let y = d.y - 40;
  for (let i = 1; i <= 6; i++) {
    const k = i / 6;
    const nx = i === 6 ? b.x : d.x + (b.x - d.x) * k + (Math.random() - 0.5) * 70;
    const ny = i === 6 ? b.y : d.y - 40 + (b.y - d.y + 40) * k + (Math.random() - 0.5) * 60;
    sim.beams.push({ x1: x, y1: y, x2: nx, y2: ny, color: '#c4b5fd', life: 0.34, maxLife: 0.34 });
    x = nx;
    y = ny;
  }
  fx.spawnShockwave(d.x, d.y - 40, '#c4b5fd', 120);
  bite(sim, d);
  spend(d);
}

/** Shots hit machinery too. True if something was there. */
export function shootDevice(sim: GameSimulation, x: number, y: number, r: number): boolean {
  const a = sim.arena;
  if (!a || a.stage !== 'fight') return false;
  for (const d of a.devices) {
    if (d.state !== 'ready' || d.kind === 'mirror' || d.kind === 'vent') continue;
    const dy = d.kind === 'weight' || d.kind === 'icicle' ? d.y - 34 : d.y;
    if (Math.hypot(d.x - x, dy - y) > d.r + r + 8) continue;
    fx.spawnParticles(x, y, 5, '#e2e8f0', 160, 3, 300);
    if (d.kind === 'coil' && d.charge < 1) return true;
    trigger(sim, d);
    return true;
  }
  return false;
}

/** The same for a shot that is a whole line. */
export function shootDevicesAlong(sim: GameSimulation, x1: number, y1: number, x2: number, y2: number): void {
  const a = sim.arena;
  if (!a) return;
  for (const d of a.devices) {
    if (d.kind !== 'mirror' && d.kind !== 'vent' && toSegment(d.x, d.y, x1, y1, x2, y2) < d.r + 10) trigger(sim, d);
  }
}

export const LANCE_RANGE = 1400;

/** Pure so drawing a warning can never trigger a device. */
export function firstMirror(a: Arena, x1: number, y1: number, x2: number, y2: number): ArenaDevice | null {
  let first: ArenaDevice | null = null;
  let near = Infinity;
  for (const d of a.devices) {
    if (d.kind !== 'mirror' || d.state !== 'ready') continue;
    if (toSegment(d.x, d.y, x1, y1, x2, y2) > d.r) continue;
    const far = Math.hypot(d.x - x1, d.y - y1);
    if (far < near) {
      near = far;
      first = d;
    }
  }
  return first;
}

export function reflect(sim: GameSimulation, x1: number, y1: number, x2: number, y2: number): ArenaDevice | null {
  const d = sim.arena && firstMirror(sim.arena, x1, y1, x2, y2);
  if (!d) return null;
  sfx.playCrystalBreak(d.x);
  fx.spawnParticles(d.x, d.y, 22, '#f0abfc', 300, 4, 360, false, null, Math.PI * 2, true);
  bite(sim, d);
  spend(d);
  return d;
}

export function updateDevices(sim: GameSimulation, a: Arena, dt: number, wDt: number): void {
  const p = sim.player;
  const b = a.stage === 'fight' ? sim.activeBoss : null;
  const floorY = a.floor.y;
  for (const d of a.devices) {
    d.fromX = d.x;
    d.fromY = d.y;
    d.t += dt;
    const spec = specOf(d);
    const hangs = d.kind === 'weight' || d.kind === 'icicle';

    if (d.state === 'spent') {
      d.charge = Math.min(1, d.t / spec.back);
      if (hangs) {
        d.x = d.homeX;
        // A weight is winched up again, ice grows back where it was.
        d.y = d.kind === 'weight' ? d.homeY + (floorY - 4 - d.homeY) * (1 - d.charge) : d.homeY;
      } else if (d.kind === 'barrel') {
        // A new one rolls in along the wall.
        const wall = d.side < 0 ? SHAFT_L - 40 : SHAFT_R + 40;
        const k = Math.max(0, (d.charge - 0.75) / 0.25);
        d.x = wall + (d.homeX - wall) * k;
        d.y = d.homeY;
        d.spin = ((d.x - wall) / d.r) * 1;
      }
      if (d.charge >= 1 && d.kind !== 'coil') d.state = 'ready';
      if (d.kind === 'coil') {
        d.state = 'ready';
        d.charge = 0;
      }
      continue;
    }

    if (d.kind === 'coil' && b) {
      const before = d.charge;
      d.charge = Math.min(1, d.charge + dt / spec.back);
      if (before < 1 && d.charge >= 1) {
        sfx.playSkillUnlock();
        fx.spawnShockwave(d.x, d.y - 40, '#c4b5fd', 80);
      }
    }

    if (d.state === 'ready') {
      if (!b) continue;
      if (d.kind === 'vent') {
        const on = p.onGround && p.groundPlat === a.floor && Math.abs(p.x - d.x) < 40;
        if (on) {
          throwUp(sim, sim.stats.jumpVel * 1.72);
          p.onGround = false;
          trick(sim, 'bounce');
          trigger(sim, d);
        }
      } else if (d.kind !== 'mirror') {
        const y = hangs ? d.y - 20 : d.y;
        if (Math.hypot(p.x - d.x, p.y - y) < p.r + d.r) {
          const top = d.kind === 'coil' && d.charge >= 1 && p.y < d.y;
          trigger(sim, d);
          if (top) throwUp(sim, sim.stats.jumpVel * 1.3);
        }
      }
      continue;
    }

    // Going.
    if (hangs) {
      if (d.t < 0.16) {
        d.x = d.homeX + (Math.random() - 0.5) * 5;
        continue;
      }
      d.x = d.homeX;
      d.vy += 2300 * wDt;
      d.y += d.vy * wDt;
      if (Math.abs(p.x - d.x) < d.r * 0.7 + p.r * 0.6 && Math.abs(p.y - d.y + 20) < 34 + p.r) damagePlayer(sim, hazardDamage(18, sim.depth), 260, { by: tr`Rasande bråte`, end: 'rocks' });
      if (b && b.sunk < 0.5 && Math.abs(b.x - d.x) < b.r + d.r * 0.6 && d.y > b.y - b.r * 0.7 && d.y < b.y + b.r + 40) {
        shatter(d);
        bite(sim, d);
        spend(d);
      } else if (d.y > floorY - 4) {
        d.y = floorY - 4;
        cam.addTrauma(0.4);
        sfx.playExplosion(d.x, false);
        fx.spawnParticles(d.x, floorY, 16, '#94a3b8', 240, 4, 480, false, -Math.PI / 2, 2.4);
        shatter(d);
        spend(d);
      }
    } else if (d.kind === 'barrel') {
      d.x += d.vx * wDt;
      d.spin += (d.vx * wDt) / d.r;
      if (Math.random() < 50 * dt) fx.spawnParticles(d.x - Math.sign(d.vx) * 18, floorY - 4, 1, '#b8ff2e', 110, 3, 300);
      if (b && Math.abs(b.x - d.x) < b.r + d.r && b.y + b.r > floorY - 70) {
        fx.spawnParticles(d.x, d.y, 26, '#b8ff2e', 360, 5, 420);
        fx.spawnGibs(d.x, d.y, 10, '#fde047', '#1e293b');
        bite(sim, d);
        spend(d);
      } else if (d.x < SHAFT_L + d.r || d.x > SHAFT_R - d.r) {
        d.x = Math.max(SHAFT_L + d.r, Math.min(SHAFT_R - d.r, d.x));
        d.vx = 0;
        d.state = 'ready';
        sfx.playArmorClang(d.x);
      }
    } else if (d.kind === 'vent') {
      if (d.t < 0.34) continue;
      // The fountain spreads, so the boss is caught standing beside it as well.
      erupt(d, floorY);
      if (b && b.sunk < 0.5 && Math.abs(b.x - d.x) < b.r + 92 && b.y + b.r > floorY - 60) bite(sim, d);
      spend(d);
    }
  }
}

function shatter(d: ArenaDevice): void {
  if (d.kind !== 'icicle') return;
  sfx.playCrystalBreak(d.x);
  fx.spawnGibs(d.x, d.y - 20, 12, '#a5f3fc', '#67e8f9');
  fx.spawnParticles(d.x, d.y - 20, 18, '#cffafe', 280, 4, 420, false, null, Math.PI * 2, true);
}

function erupt(d: ArenaDevice, floorY: number): void {
  sfx.playExplosion(d.x, true);
  cam.addTrauma(0.55);
  fx.spawnShockwave(d.x, floorY, '#fb923c', 150);
  for (const [lean, n] of [[0, 26], [-0.42, 14], [0.42, 14]] as const) {
    fx.spawnParticles(d.x, floorY - 12, n, '#fb923c', 640, 6.4, 760, false, -Math.PI / 2 + lean, 0.34, true);
  }
}
