import { sfx } from '../../audio/AudioEngine';
import { CEIL_SPIKE_H, SHAFT_L, SHAFT_R, SHAFT_W, W } from '../../core/Constants';
import { bus } from '../../core/EventBus';
import { fx } from '../../core/ParticlePool';
import { tr } from '../../i18n';
import { input } from '../../input/InputManager';
import { cam } from '../../rendering/Camera2D';
import { BOSS_ENDS } from '../../rpg/Ends';
import { rpg } from '../../rpg/Progression';
import { saveStore } from '../../rpg/SaveStore';
import { storyRewards } from '../../rpg/StoryAndRewards';
import { hazardDamage, hitDamage } from '../../rpg/Vitality';
import { BOSS_ROSTER, BossEntity } from '../../world/Entities';
import { damagePlayer } from '../dive/Damage';
import { headBounce, throwUp } from '../dive/HeadBounce';
import { trick } from '../dive/Moves';
import type { Stats } from '../dive/Types';
import type { GameSimulation } from '../GameSimulation';
import type { Arena } from './Arena';
import { beatBoss } from './Defeat';
import { Attack, MINDS, Mind, Scene } from './Minds';
import { clearStrikes, toSegment } from './Strikes';
import { softness } from '../dive/Ammo';

/** How many heads in a row a boss puts up with before it strikes back, in each phase. */
const PATIENCE = [4, 3, 3] as const;
/** Once it is worn out, a good row keeps it down for this many hits. */
const DOWN_ROW = 6;
/** Turning beams reach every corner. */
export const BEAM_LENGTH = 1500;

const { abs, max, min, sin, cos, sign, PI } = Math;

/** Waits outside the arena until it makes its entrance. */
export function summonBoss(sim: GameSimulation, a: Arena): void {
  const info = BOSS_ROSTER[a.tier];
  const mind = MINDS[a.tier];
  const hp = Math.round(info.hp * storyRewards.getDifficulty().enemyHpMult * a.scale);
  const name = a.endless ? tr`${info.name}, uppväckt` : info.name;
  const clone = () => ({ x: W / 2, y: 0, alive: false });
  sim.activeBoss = {
    tier: a.tier, name, x: W / 2, y: -200, vx: 0, vy: 0, r: mind.r, hp, maxHp: hp, phase: 1,
    actionState: 'enter', move: null, lastMove: null, stateTimer: 0, age: 0, step: 0,
    aimX: W / 2, aimY: a.floor.y, face: sim.player.x >= W / 2 ? 1 : -1,
    tilt: 0, squash: 0, arm: 0, sunk: a.tier === 0 ? 1 : 0, stagger: 0, row: 0, hurtTimer: 0, dying: 0,
    beams: 0, laserAngle: 0, acidLevel: 0, trueCloneIdx: 1,
    clonePositions: [clone(), clone(), clone()], cryoWebs: [],
  };
  sfx.wantBoss(a.tier);
  bus.emit('boss:spawn', { name, hp, maxHp: hp, phase: 1 });
}

/** Comes in the way it moves: out of the ground, from above, or floating down. `k` goes from 0 to 1. */
export function enterBoss(sim: GameSimulation, a: Arena, k: number): void {
  const b = sim.activeBoss;
  if (!b) return;
  const mind = MINDS[a.tier];
  const floor = a.floor.y;
  const rest = floor - mind.height;
  const before = b.y;
  b.fromX = b.x;
  b.fromY = b.y;
  if (a.tier === 0) {
    // The drill digs its way up through the floor.
    b.sunk = max(0, 1 - max(0, k - 0.45) / 0.2);
    b.y = rest;
    if (k < 0.5) {
      cam.addTrauma(0.03);
      if (Math.random() < 0.4) fx.spawnParticles(b.x + (Math.random() - 0.5) * 110, floor - 4, 2, '#a8a29e', 260, 4, 520, false, -PI / 2, 1.2);
    }
  } else if (mind.walks) {
    // Falls the last bit and lands so that the whole floor shakes.
    const fall = min(1, max(0, k - 0.15) / 0.3);
    b.y = -160 + (rest + 160) * fall * fall;
  } else {
    const glide = 1 - Math.pow(1 - min(1, k / 0.75), 3);
    b.y = -160 + (rest + 160) * glide;
  }
  const lands = a.tier === 0 ? k >= 0.65 && b.step === 0 : mind.walks ? before < rest - 0.5 && b.y >= rest - 0.5 : k >= 0.75 && b.step === 0;
  if (lands) {
    b.step = 1;
    b.squash = 0.9;
    sfx.playExplosion(b.x, true);
    sfx.boss(a.tier, 'roar', b.x);
    cam.addTrauma(0.85);
    cam.kickZoom(1.1);
    cam.triggerShockwave(b.x, b.y);
    input.rumble(0.9, 0.7, 340);
    fx.spawnShockwave(b.x, mind.walks ? floor : b.y, '#ffffff', 240);
    if (mind.walks) {
      fx.spawnGibs(b.x, floor - 10, 14, '#64748b', '#334155');
      fx.spawnParticles(b.x, floor - 6, 34, '#94a3b8', 420, 5, 520, false, -PI / 2, 2.6);
    }
    fx.spawnText(W / 2, max(CEIL_SPIKE_H + 90, b.y - b.r - 70), b.name, '#fde047', 30);
  }
  b.squash += (0 - b.squash) * 0.06;
  // Vex is pushed aside, not hurt.
  const p = sim.player;
  if (b.step === 1 && b.sunk < 0.5 && Math.hypot(p.x - b.x, p.y - b.y) < p.r + b.r) p.vx = (p.x < b.x ? -1 : 1) * 420;
  if (k >= 1) rest0(b, 0.9);
}

function rest0(b: BossEntity, seconds: number): void {
  b.actionState = 'idle';
  b.move = null;
  b.stateTimer = seconds;
  b.age = 0;
  b.step = 0;
  b.tilt = 0;
}

/** It can do nothing for a while, and hits on the head hurt more. */
export function stunBoss(sim: GameSimulation, seconds: number): void {
  const b = sim.activeBoss;
  if (!b) return;
  b.actionState = 'stunned';
  b.stateTimer = seconds;
  b.age = 0;
  b.row = 0;
  b.vx = b.vy = 0;
  b.beams = 0;
  b.sunk = 0;
  b.ladle = undefined;
  for (const c of b.clonePositions) c.alive = false;
  if (sim.arena) {
    sim.arena.wind = 0;
    for (const s of sim.arena.strikes) if (s.kind === 'ray') s.alive = false;
  }
}

function pick(b: BossEntity, mind: Mind, arena: Arena): Attack {
  const can = mind.attacks.filter((m) => m.from <= b.phase);
  // What came with the phase is shown first.
  const fresh = can.find((m) => m.from === b.phase && b.phase > 1 && b.row < 0);
  if (fresh) return fresh;
  const other = can.filter((m) => m.move !== b.lastMove);
  const list = other.length ? other : can;
  return arena.pattern.pick(list);
}

const scene = {} as Scene;

export function updateFight(sim: GameSimulation, dt: number, wDt: number, stats: Stats): void {
  const b = sim.activeBoss;
  const a = sim.arena;
  if (!b || !a) return;
  if (b.hurtTimer > 0) b.hurtTimer -= dt;
  if (a.stage !== 'fight') return;
  b.fromX = b.x;
  b.fromY = b.y;
  const mind = MINDS[b.tier];
  const s = scene;
  s.sim = sim;
  s.a = a;
  s.b = b;
  s.floor = a.floor.y;
  s.left = SHAFT_L + b.r + 12;
  s.right = SHAFT_R - b.r - 12;
  s.dt = wDt;
  s.haste = 1 + (b.phase - 1) * 0.16;

  turnPhase(sim, a, b);
  if (b.stagger > 0) b.stagger -= wDt;
  else think(s, mind);
  settle(s, mind);

  webs(sim, b, stats, wDt);
  acid(sim, a, b, stats);
  beams(sim, b, stats);
  mirages(sim, b, stats);
  if (sim.activeBoss === b) contact(sim, a, b, stats);
}

function turnPhase(sim: GameSimulation, a: Arena, b: BossEntity): void {
  const left = b.hp / b.maxHp;
  const phase = left <= 0.34 ? 3 : left <= 0.67 ? 2 : 1;
  if (phase === b.phase) return;
  b.phase = phase;
  sfx.sound('boss-angry', W / 2, .8, 1, 1, 'impact');
  sfx.boss(b.tier, 'roar', b.x);
  cam.addTrauma(0.75);
  cam.flash('#ff3358', 0.22);
  cam.kickZoom(1.08);
  cam.triggerShockwave(b.x, b.y);
  fx.spawnShockwave(b.x, b.y, '#ff3358', 240);
  fx.spawnParticles(b.x, b.y, 30, '#ff5a72', 420, 5, 200, false, null, PI * 2, true);
  fx.spawnText(b.x, b.y - b.r - 40, phase === 3 ? tr`Sista krafterna` : tr`Nu blir den arg`, '#ff3358', 22);
  // A breather before it goes on: something to heal with, and energy to shoot with.
  sim.pickups.push({ x: W / 2 + a.pattern.range(-.2,.2) * SHAFT_W, y: a.floor.y - 190, kind: 'heal', anim: 0, vx: 0, vy: 0 });
  rpg.addPlasma(40);
  bus.emit('boss:update', { hp: b.hp, maxHp: b.maxHp, phase });
  if (b.actionState !== 'stunned') {
    clearStrikes(a.strikes);
    a.wind = 0;
    b.beams = 0;
    b.sunk = 0;
    b.ladle = undefined;
    for (const c of b.clonePositions) c.alive = false;
    rest0(b, 0.8);
  }
  // Below zero: the next attack is the new one.
  b.row = -1;
}

/** Waits, warns, strikes, rests. */
function think(s: Scene, mind: Mind): void {
  const { b, dt } = s;
  b.stateTimer -= dt;
  if (b.actionState === 'idle') {
    b.age += dt;
    mind.idle(s);
    if (b.stateTimer > 0 || (b.tier === 2 && b.step === 1)) return;
    const current = pick(b, mind, s.a);
    s.a.attack = current;
    b.move = b.lastMove = current.move;
    b.actionState = 'telegraph';
    b.stateTimer = current.warn / Math.sqrt(s.haste);
    b.age = 0;
    b.step = 0;
    b.vx = 0;
    b.row = 0;
    b.aimX = s.sim.player.x;
    b.aimY = s.sim.player.y;
    sfx.playWarning(b.x);
  } else if (b.actionState === 'telegraph') {
    s.a.attack?.aim?.(s);
    b.age += dt;
    if (b.stateTimer > 0) return;
    b.actionState = 'attack';
    b.age = 0;
    if (b.move !== 'sweep') b.step = 0;
    s.a.attack?.begin?.(s);
  } else if (b.actionState === 'attack') {
    const over = !s.a.attack || s.a.attack.run(s);
    b.age += dt;
    if (over && b.actionState === 'attack') rest0(b, mind.rest[b.phase - 1]);
  } else if (b.actionState === 'stunned') {
    b.age += dt;
    if (b.stateTimer <= 0) rest0(b, mind.rest[b.phase - 1] * 0.6);
  }
}

/** The body finds its way back to how it is held when nothing pulls at it. */
function settle(s: Scene, mind: Mind): void {
  const { b, dt } = s;
  if (b.actionState === 'attack' || b.actionState === 'telegraph') return;
  const calm = min(1, dt * 6);
  if (b.actionState === 'stunned') {
    b.squash -= b.squash * calm;
    b.arm -= (b.arm + (b.tier === 3 ? 0.12 : 0)) * calm;
    b.acidLevel -= b.acidLevel * calm;
    b.tilt += (sin(b.age * 9) * 0.05 * max(0, 1 - b.age) + (b.tier === 1 || b.tier === 4 ? 0.14 * b.face : 0) - b.tilt) * calm;
    b.y += (s.floor - mind.low - b.y) * min(1, dt * 7);
  } else if (b.tier !== 2) b.squash -= b.squash * calm;
}

function webs(sim: GameSimulation, b: BossEntity, stats: Stats, dt: number): void {
  const p = sim.player;
  for (let i = b.cryoWebs.length - 1; i >= 0; i--) {
    const web = b.cryoWebs[i];
    web.life -= dt;
    if (p.vy > 0 && p.x > web.x1 && p.x < web.x2 && abs(p.y + p.r - web.y) < 16) {
      throwUp(sim, stats.jumpVel * 1.48);
      p.airLeft = stats.airJumps;
      p.meteorSlamActive = false;
      trick(sim, 'bounce');
      web.hp--;
      sfx.playJump(1.4, p.x);
      fx.spawnParticles(p.x, web.y, 12, '#a5f3fc', 180, 3.5, 250);
    }
    if (web.hp > 0 && web.life > 0) continue;
    b.cryoWebs.splice(i, 1);
    sfx.playCrystalBreak(p.x);
    for (let x = web.x1; x < web.x2; x += 60) fx.spawnParticles(x, web.y, 3, '#cffafe', 130, 3, 380);
  }
}

function acid(sim: GameSimulation, a: Arena, b: BossEntity, stats: Stats): void {
  const p = sim.player;
  if (b.acidLevel < 8 || p.y + p.r < a.floor.y - b.acidLevel) return;
  const likesIt = saveStore.data.selectedClass === 'myco';
  if (!likesIt && p.invulnTimer <= 0) damagePlayer(sim, hazardDamage(18, sim.depth) * (1 - stats.hazardRes), 0, { by: tr`Syran`, look:'soup', end: ['boss_soup', 'acid'] });
  if (p.vy > -100) throwUp(sim, stats.jumpVel * 1.15);
}

function beams(sim: GameSimulation, b: BossEntity, stats: Stats): void {
  const p = sim.player;
  if (b.beams === 0 || p.invulnTimer > 0 || p.dashTimer > 0) return;
  for (let i = 0; i < b.beams; i++) {
    const at = b.laserAngle + (i / b.beams) * PI * 2;
    // They begin a bit out, so standing on the head is safe.
    const x1 = b.x + cos(at) * (b.r + 14);
    const y1 = b.y + sin(at) * (b.r + 14);
    if (toSegment(p.x, p.y, x1, y1, b.x + cos(at) * BEAM_LENGTH, b.y + sin(at) * BEAM_LENGTH) < p.r * 0.7 + 6) {
      damagePlayer(sim, hazardDamage(20, sim.depth) * (1 - stats.hazardRes), -240, { by: b.name, end: BOSS_ENDS[b.tier] });
      return;
    }
  }
}

/** The false ones break like glass. */
function mirages(sim: GameSimulation, b: BossEntity, stats: Stats): void {
  const p = sim.player;
  b.clonePositions.forEach((c, i) => {
    if (!c.alive || i === b.trueCloneIdx || Math.hypot(p.x - c.x, p.y - c.y) > p.r + 42) return;
    c.alive = false;
    throwUp(sim, stats.jumpVel * 1.2);
    p.airLeft = stats.airJumps;
    rpg.addPlasma(25);
    trick(sim, 'stomp');
    sfx.playCrystalBreak(c.x);
    fx.spawnParticles(c.x, c.y, 24, '#e879f9', 280, 4.5, 320, false, null, PI * 2, true);
    fx.spawnShockwave(c.x, c.y, '#f0abfc', 100);
    fx.spawnText(c.x, c.y - 36, tr`Fel spegelbild`, '#e879f9', 16);
  });
}

function contact(sim: GameSimulation, a: Arena, b: BossEntity, stats: Stats): void {
  const p = sim.player;
  if (b.sunk > 0.5 || Math.hypot(p.x - b.x, p.y - b.y) >= p.r + b.r) return;
  const stunned = b.actionState === 'stunned';
  const fromAbove = (p.vy > -60 && p.y < b.y - b.r * 0.12) || p.meteorSlamActive;

  if (fromAbove || p.dashTimer > 0) {
    // Going up already: this touch has been counted.
    if (p.vy < -60 && p.dashTimer <= 0) return;
    const slam = p.meteorSlamActive;
    const { crit } = headBounce(sim, stats, { target: b, x: b.x, y: b.y, r: b.r, spring: stunned ? 0.94 : 1, big: true });
    b.row = max(0, b.row) + 1;
    b.squash = 0.85;
    // Worn out it takes everything. On its feet the armour takes some of it.
    const open = stunned ? 1.4 : 0.85;
    const dmg = stats.stompDmg * (rpg.hasSkill('v5') ? 1.55 : 1.1) * (slam ? 1.5 : 1) * open * crit;
    if (stunned && b.row < DOWN_ROW) b.stateTimer = max(b.stateTimer, 0.95);
    else if (b.actionState === 'idle' || b.actionState === 'telegraph') {
      // A quick bounce chain used to refresh the pause faster than the warning could advance.
      const impatient = b.row >= PATIENCE[b.phase - 1];
      b.stagger = impatient ? 0 : .5;
      if (b.actionState === 'idle' && impatient) b.stateTimer = 0;
    }
    damageBoss(sim, dmg + (slam ? sim.gear.spill(sim,b.x,b.y-b.r,true) : 0));
    return;
  }
  const side = p.x < b.x ? -1 : 1;
  if (stunned || p.vy < -60) {
    p.vx += side * 40;
    return;
  }
  if (p.invulnTimer > 0) return;
  damagePlayer(sim, hitDamage(b.actionState === 'attack' ? 24 : 20, sim.depth) * storyRewards.getDifficulty().enemyDmgMult, -300, { by: b.name, end: BOSS_ENDS[b.tier] });
  p.vx = side * 380;
  // Never squeezed between the boss and the wall.
  if (abs(p.x - (side < 0 ? SHAFT_L : SHAFT_R)) < 70) {
    p.vx = -sign(p.x - W / 2) * 260;
    p.vy = -520;
  }
  void a;
}

export function damageBoss(sim: GameSimulation, dmg: number): boolean {
  const b = sim.activeBoss;
  if (!b || b.actionState === 'enter' || b.sunk > 0.5) return false;
  dmg *= softness(b);
  b.hp -= dmg;
  b.hurtTimer = 0.28;
  sfx.boss(b.tier, 'hurt', b.x);
  fx.spawnText(b.x + (Math.random() - 0.5) * 40, b.y - b.r * 0.9, `${Math.round(dmg)}`, '#ffcb52', dmg > 60 ? 21 : 16);
  bus.emit('boss:update', { hp: max(0, b.hp), maxHp: b.maxHp, phase: b.phase });
  if (b.hp <= 0) beatBoss(sim, b);
  return true;
}
