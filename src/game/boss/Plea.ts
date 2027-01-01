import { sfx } from '../../audio/AudioEngine';
import { CEIL_SPIKE_H, H, SHAFT_L, SHAFT_W, W } from '../../core/Constants';
import { fx } from '../../core/ParticlePool';
import { input } from '../../input/InputManager';
import { cam } from '../../rendering/Camera2D';
import type { BossEntity } from '../../world/Entities';
import { bus } from '../../core/EventBus';
import { finishStep, storyStep } from '../../rpg/Story';
import { rewardStep } from '../side/Run';
import { spawnGoldCoins } from '../dive/Rewards';
import { bleed } from '../dive/Slime';
import type { GameSimulation } from '../GameSimulation';
import { hear, heard } from '../Moments';

/** The first time each of them is beaten it does not just blow up. The Drill Warden has a question. */
export interface Plea {
  t: number;
  asked: boolean;
  /** Seconds it has been allowed to drill. */
  bore: number;
}

/** Seconds from the last hit until it dares to ask. */
const ASKS = 1.1;
/** Seconds to get the nose down before it goes. */
const AIMS = 0.7;

/** What it is remembered as when it has happened. */
const NAMED = ['bored', 'cold', 'salt', 'stopped', 'misfiled', 'released'] as const;

export const begs = (sim: GameSimulation, b: BossEntity): boolean => b.tier < NAMED.length && !sim.arena?.endless && !sim.isDailyRun && !heard(NAMED[b.tier])
  // The machine only lets go for somebody who has the code.
  && (b.tier < 5 || storyStep()?.id === 'overseer');

/** True until it has drilled itself out of sight. */
export function updatePlea(sim: GameSimulation, b: BossEntity, dt: number): boolean {
  const q = b.plea!;
  const floor = sim.arena?.floor.y ?? H;
  if (b.tier === 1) return melt(sim, b, q, floor, dt);
  if (b.tier === 2) return taste(sim, b, q, floor, dt);
  if (b.tier === 3) return stop(sim, b, q, floor, dt);
  if (b.tier === 4) return misfile(sim, b, q, floor, dt);
  if (b.tier === 5) return release(sim, b, q, floor, dt);
  const rest = floor - b.r * 0.7;
  q.t += dt;
  if (b.hurtTimer > 0) b.hurtTimer -= dt;
  if (!q.asked) {
    b.y = Math.min(rest, b.y + 300 * dt);
    b.tilt += (-b.tilt) * Math.min(1, dt * 5);
    if (Math.random() < dt * 9) fx.spawnParticles(b.x + (Math.random() - 0.5) * 90, b.y - 40, 3, '#94a3b8', 60, 5, -90);
    if (q.t < ASKS) return true;
    q.asked = true;
    b.y = rest;
    sim.script.reset();
    sim.script.say('k5-08', 'k5-09', 'k5-10');
    return true;
  }
  if (!q.bore && !sim.script.ending(1.7)) {
    // It holds its breath, as far as a drilling machine can.
    b.tilt = Math.sin(q.t * 5) * 0.03;
    b.squash = Math.sin(q.t * 9) * 0.05;
    return true;
  }
  if (!q.bore) sfx.sound('drill', b.x, 1.15);
  q.bore += dt;
  const down = Math.min(1, q.bore / AIMS);
  b.tilt = b.face * (Math.PI / 2) * down * down * (3 - 2 * down);
  if (q.bore < AIMS) {
    b.y = rest - Math.sin(down * Math.PI) * 74;
    return true;
  }
  // Straight down, faster and faster, with the floor flying around it.
  const s = q.bore - AIMS;
  b.y += (70 + s * 560) * dt;
  b.x += Math.sin(s * 70) * 90 * dt;
  cam.addTrauma(dt * 2.4);
  if (Math.random() < dt * 34) {
    fx.spawnGibs(b.x + (Math.random() - 0.5) * 110, floor, 3, '#64748b', '#8a5a3a');
    fx.spawnParticles(b.x + (Math.random() - 0.5) * 90, floor, 5, Math.random() < 0.5 ? '#ffd27a' : '#cbd5e1', 380, 4.4, 620, false, -Math.PI / 2, 1.9, true);
  }
  if (b.y < Math.max(H, floor) + 190) return true;
  hear('bored');
  sfx.playExplosion(b.x, false);
  sfx.sound('boss-win', W / 2, 0.9, 1, 1, 'impact', 0.35);
  sfx.jingle('gold-rain', 0.5, 0.5);
  cam.addTrauma(0.7);
  cam.triggerShockwave(b.x, floor);
  input.rumble(0.8, 1, 420);
  fx.spawnShockwave(b.x, floor, '#ffd27a', 220);
  spawnGoldCoins(sim, b.x, floor - 40, 13);
  return false;
}

/** The Cryo Matriarch looks down into her arms. There is nobody in them. */
function melt(sim: GameSimulation, b: BossEntity, q: Plea, floor: number, dt: number): boolean {
  q.t += dt;
  const rest = floor - b.r * 1.15;
  if (b.hurtTimer > 0) b.hurtTimer -= dt;
  if (!q.bore) {
    b.x += (W / 2 - b.x) * Math.min(1, dt * 1.6);
    b.y += (rest - b.y) * Math.min(1, dt * 2.2);
    b.tilt += (0.1 * b.face - b.tilt) * Math.min(1, dt * 2);
    if (Math.random() < dt * 16) fx.spawnParticles(b.x + (Math.random() - 0.5) * 150, b.y - 70, 1, '#e8fbff', 40, 3.4, 60, true);
  }
  if (!q.asked) {
    if (q.t < 1.5) return true;
    q.asked = true;
    sim.script.reset();
    sim.script.say('k8-05');
    sfx.sound('sob', b.x, 0.5, 0.8);
    return true;
  }
  if (!q.bore && !sim.script.ending(0.5)) return true;
  if (!q.bore) sfx.sound('dissolve', b.x, 1);
  q.bore += dt;
  const k = Math.min(1, q.bore / 2.1);
  b.squash = k * k * 3.4;
  b.y = rest + k * k * 230;
  if (Math.random() < dt * 40) fx.spawnParticles(b.x + (Math.random() - 0.5) * 170 * (1 - k * 0.4), floor - 6, 2, Math.random() < 0.6 ? '#bfeeff' : '#ffffff', 150, 4, 420, false, -Math.PI / 2, 2.4, true);
  if (k < 1) return true;
  // One warm drop is left. It rises, and it is violet.
  fx.spawnParticles(b.x, floor - 30, 22, '#c79bff', 90, 4.6, -140, true);
  fx.spawnShockwave(b.x, floor - 20, '#c79bff', 150);
  hear('cold');
  sfx.jingle('gold-rain', 0.5, 0.5);
  spawnGoldCoins(sim, b.x, floor - 60, 16);
  sim.script.say('k8-06', 'k8-07');
  return false;
}

/** The Alchemist tastes its own soup at last. */
function taste(sim: GameSimulation, b: BossEntity, q: Plea, floor: number, dt: number): boolean {
  q.t += dt;
  const rest = floor - b.r * 0.8;
  if (b.hurtTimer > 0) b.hurtTimer -= dt;
  b.y = Math.min(rest, b.y + 420 * dt);
  b.tilt += -b.tilt * Math.min(1, dt * 5);
  if (!q.asked) {
    b.squash = 0.25 * Math.sin(q.t * 11) * Math.exp(-q.t * 1.6);
    if (q.t < 1.3) return true;
    q.asked = true;
    sfx.sound('gulp', b.x, 1, 0.6);
    fx.spawnParticles(b.x + b.face * 40, b.y - 60, 18, '#c6ff3d', 190, 5, 420, false, -Math.PI / 2, 1.6, true);
    sim.script.reset();
    sim.script.say('k11-08');
    return true;
  }
  if (!q.bore && !sim.script.ending(0.4)) {
    b.squash = 0.06 * Math.sin(q.t * 7);
    return true;
  }
  q.bore += dt;
  // It swells. That was a great deal of salt.
  const k = Math.min(1, q.bore / 1.25);
  b.squash = 1.7 * k + 0.3 * Math.sin(q.bore * (20 + 40 * k)) * k;
  b.hurtTimer = 0.1;
  cam.addTrauma(dt * 1.6 * k);
  if (k < 1) return true;
  hear('salt');
  sfx.sound('puke', b.x, 1, 0.7);
  sfx.playExplosion(b.x, true);
  sfx.jingle('gold-rain', 0.5, 0.5);
  cam.addTrauma(1);
  cam.triggerShockwave(b.x, b.y);
  input.rumble(1, 1, 460);
  fx.spawnGibs(b.x, b.y, 30, '#b87333', '#6b8f2a');
  fx.spawnParticles(b.x, b.y, 60, '#c6ff3d', 520, 6.4, 620, false, null, Math.PI * 2, true);
  fx.spawnParticles(b.x, b.y - 30, 40, '#ffffff', 420, 3, 480, false, null, Math.PI * 2);
  for (let i = 0; i < 5; i++) bleed(b.x + (Math.random() - 0.5) * 120, b.y, -Math.PI / 2, Math.PI * 1.4, '#a6ee3a', 1);
  spawnGoldCoins(sim, b.x, b.y, 16);
  return false;
}

/** Seconds between two blows of an arm that nobody has told to stop. */
const BLOW = 1.05;
/** How long he sits there, cooling, before he is gravel. */
const COOLS = 3.4;

/** The Volcano Smith is on his knees, and his arm goes on. It cannot be beaten. It has to be told. */
function stop(sim: GameSimulation, b: BossEntity, q: Plea, floor: number, dt: number): boolean {
  const was = q.t;
  q.t += dt;
  b.vx = 0;
  b.arm = 0;
  b.y = Math.min(floor - b.r * 0.9, b.y + 420 * dt);
  b.tilt += -b.tilt * Math.min(1, dt * 5);
  if (b.hurtTimer > 0) b.hurtTimer -= dt;
  if (!q.bore) {
    if (!q.asked && q.t > 1.5) {
      q.asked = true;
      sim.script.reset();
      sim.script.say('k14-06', 'k14-07');
    }
    // Every blow a little weaker, but there is always another one.
    if (Math.floor(q.t / BLOW) !== Math.floor(was / BLOW)) {
      const might = Math.max(0.35, 1 - q.t * 0.09);
      const x = b.x + b.face * 96;
      b.squash = 0.55 * might;
      sfx.sound('anvil', x, 0.9 * might, 0.7);
      cam.addTrauma(0.42 * might);
      cam.kickDir(0, 12 * might);
      fx.spawnShockwave(x, floor, '#ff9a5c', 130 * might);
      fx.spawnParticles(x, floor - 6, Math.round(16 * might), '#ffb347', 300, 4.4, 520, false, -Math.PI / 2, 2, true);
      input.rumble(0.5 * might, 0.4, 120);
    }
    b.squash += -b.squash * Math.min(1, dt * 6);
    if (!q.asked || !sim.script.ending(0.25)) return true;
    // One word. It is quiet at once.
    q.bore = 0.001;
    sim.freeze(0.16);
    sim.slowMoTimer = Math.max(sim.slowMoTimer, 0.6);
    sfx.sound('quench', b.x, 1, 0.8);
    cam.kickZoom(1.06);
    sim.script.say('k14-08', 'k14-09');
    return true;
  }
  q.bore += dt;
  b.squash = 0.05 * Math.sin(q.bore * 1.6);
  if (Math.random() < dt * 12) fx.spawnParticles(b.x + (Math.random() - 0.5) * 110, b.y - 40, 1, Math.random() < 0.5 ? '#cbd5e1' : '#ffb347', 26, 4, -60, true);
  if (q.bore < COOLS || !sim.script.ending(0.6)) return true;
  hear('stopped');
  sfx.sound('rocks', b.x, 0.9, 0.8);
  sfx.jingle('gold-rain', 0.5, 0.5);
  cam.addTrauma(0.3);
  fx.spawnGibs(b.x, b.y, 26, '#6b7280', '#374151');
  fx.spawnParticles(b.x, b.y, 40, '#cbd5e1', 130, 6, 160, false, null, Math.PI * 2);
  spawnGoldCoins(sim, b.x, floor - 60, 20);
  return false;
}

/** The Prism Seraph has read everything there is to read. Up there they are ashamed, and she finds a mistake. */
function misfile(sim: GameSimulation, b: BossEntity, q: Plea, floor: number, dt: number): boolean {
  q.t += dt;
  b.vx = 0;
  if (b.hurtTimer > 0) b.hurtTimer -= dt;
  b.x += (W / 2 - b.x) * Math.min(1, dt * 1.4);
  b.y += (floor - 134 + Math.sin(q.t * 1.7) * 8 - b.y) * Math.min(1, dt * 1.8);
  b.tilt = Math.sin(q.t * 1.1) * 0.05;
  if (Math.random() < dt * 14) fx.spawnParticles(b.x + (Math.random() - 0.5) * 120, b.y + (Math.random() - 0.5) * 120, 1, Math.random() < 0.5 ? '#f0abfc' : '#c4b5fd', 24, 3.4, 40, true);
  if (!q.asked) {
    // Nobody says anything on the radio. For a long time.
    if (q.t < 2.6) return true;
    q.asked = true;
    sim.script.reset();
    sim.script.say('k16-09', 'k16-10', 'k16-11');
    return true;
  }
  if (!q.bore) {
    if (!sim.script.ending(0.1)) return true;
    q.bore = 0.001;
    sfx.playCrystalBreak(b.x);
    sim.script.say('k16-12');
    fx.spawnShockwave(b.x, b.y, '#f0abfc', 170);
    return true;
  }
  q.bore += dt;
  if (q.bore < 2.4 || !sim.script.ending(0.2)) return true;
  hear('misfiled');
  sfx.playCrystalBreak(b.x);
  sfx.sound('glass-break', b.x, 1, 0.8);
  sfx.jingle('gold-rain', 0.5, 0.5);
  cam.flash('#f5d0fe', 0.3);
  cam.addTrauma(0.6);
  cam.triggerShockwave(b.x, b.y);
  fx.spawnGibs(b.x, b.y, 34, '#c084fc', '#f0abfc');
  fx.spawnParticles(b.x, b.y, 80, '#f5d0fe', 420, 4, 260, false, null, Math.PI * 2, true);
  fx.spawnParticles(b.x, b.y - 40, 9, '#f3e6c4', 70, 9, 26, false);
  spawnGoldCoins(sim, b.x, b.y, 22);
  return false;
}

/** Seconds he goes on holding up the roof, and how long it takes to put it down. */
const HOLDS = 3.2;
const SINKS = 3.4;

/** Overseer-9 has held up the roof for nine years. Nobody ever told him that he could stop. */
function release(sim: GameSimulation, b: BossEntity, q: Plea, floor: number, dt: number): boolean {
  q.t += dt;
  b.vx = 0;
  if (!q.asked) {
    // Everything shakes, and he is still up there with his arms against the ceiling.
    const might = Math.min(1, q.t / 1.2);
    b.x += (W / 2 - b.x) * Math.min(1, dt * 2);
    b.y += (floor - 250 + Math.sin(q.t * 38) * 3 * might - b.y) * Math.min(1, dt * 3);
    b.tilt = Math.sin(q.t * 31) * 0.02 * might;
    b.squash = 0.06 * Math.sin(q.t * 9);
    if (b.hurtTimer > 0) b.hurtTimer -= dt;
    cam.addTrauma(dt * 0.9);
    if (Math.random() < dt * 9) fx.spawnGibs(SHAFT_L + 40 + Math.random() * (SHAFT_W - 80), CEIL_SPIKE_H + 14, 2, '#64748b', '#334155');
    if (Math.random() < dt * 26) fx.spawnParticles(SHAFT_L + Math.random() * SHAFT_W, CEIL_SPIKE_H + 8, 1, '#94a3b8', 30, 4, 300);
    if (q.t < HOLDS) return true;
    q.asked = true;
    sim.script.reset();
    const step = finishStep('overseer');
    if (step) {
      rewardStep(sim, step);
      // "You can let go now." Everything waits until it has been said.
      bus.emit('story:found', { id: step.id });
    }
    return true;
  }
  if (!q.bore) {
    sfx.sound('press', b.x, 0.5, 0.5);
    sim.script.say('k19-08');
  }
  q.bore += dt;
  // No bang. He puts it down, slowly, and it stays where it is.
  const k = Math.min(1, q.bore / SINKS), soft = k * k * (3 - 2 * k);
  b.y = floor - 250 + (250 - b.r * 0.7) * soft;
  b.tilt = b.face * 0.16 * soft;
  b.squash = 0.12 * Math.sin(Math.min(1, k * 1.05) * Math.PI);
  if (Math.random() < dt * 15) fx.spawnParticles(SHAFT_L + Math.random() * SHAFT_W, CEIL_SPIKE_H + 20 + Math.random() * 300, 1, Math.random() < 0.6 ? '#ffe9c4' : '#a8ffd9', 14, 3, 12, true);
  if (q.bore < SINKS + 1.4 || !sim.script.ending(0.4)) return true;
  hear('released');
  sfx.jingle('gold-rain', 0.4, 0.5);
  spawnGoldCoins(sim, b.x, floor - 60, 24);
  return false;
}
