import { SeededRNG } from '../../core/SeededRNG';
import type { Attack } from './Minds';
import { sfx } from '../../audio/AudioEngine';
import { CLEAR_H, H, SHAFT_L, SHAFT_R, SHAFT_W, UPRIGHT, W } from '../../core/Constants';
import { bus } from '../../core/EventBus';
import { fx } from '../../core/ParticlePool';
import { tr } from '../../i18n';
import { input } from '../../input/InputManager';
import { cam } from '../../rendering/Camera2D';
import { Platform, PlatformType } from '../../world/Entities';
import { PLATFORM_CLEARANCE } from '../../world/PlatformLayout';
import { clearWorldBelow } from '../dive/Checkpoints';
import { breakRooms } from '../rooms/Rooms';
import type { GameSimulation } from '../GameSimulation';
import { ArenaDevice, makeDevices, updateDevices } from './Devices';
import { enterBoss, summonBoss } from './Fight';
import { Strike, clearStrikes, makeStrikes, updateStrikes } from './Strikes';

export const arenaCalls = [
  tr`Borrväktaren vill prata. Akta tänderna.`,
  tr`Kryomatriarken har spunnit en vagga åt dig. Försök se tacksam ut.`,
  tr`Möt Alkemistkolossen. Du är lösningsmedlet.`,
  tr`Vulkansmeden tar beställningar. Hur vill du vara stekt?`,
  tr`Prismaserafen har övat på din spegelbild.`,
  tr`Jag är själva schaktet, Vex. Kom ner.`,
] as const;

/**
 * Where a boss is fought: a floor over the whole width of the shaft, with springs, ledges and machinery
 * that can be turned against the boss. The shaft stands still until the fight is over. Then the
 * floor gives way.
 *
 * fall: the floor is on its way up to meet Vex. meet: the boss makes its entrance. fight. won: the
 * wreck burns. break: the floor cracks.
 */
export interface Arena {
  /** Combat decisions must not consume the shaft's stream or depend on cosmetic randomness. */
  pattern: SeededRNG;
  attack: Attack | null;
  tier: number;
  scale: number;
  endless: boolean;
  stage: 'fall' | 'meet' | 'fight' | 'won' | 'break';
  timer: number;
  floor: Platform;
  ledges: Platform[];
  devices: ArenaDevice[];
  strikes: Strike[];
  /** Pushes Vex sideways, px/s². */
  wind: number;
  /** What the fight has cost so far, and the best that was landed in it. */
  hits: number;
  mult: number;
}

export const ENTRANCE = 1.5;
const BREAKING = 1.5;
/** Heights over the floor. A spring reaches the low ledges, and from there one reaches the high one. */
const LOW = 158;
const HIGH = 292;
const PAD_W = 92;

const blank = (type: PlatformType, h: number): Platform => ({
  type, x: 0, y: 0, w: 100, h, vx: 0, railMin: 0, railMax: 0, angle: 0, angVel: 0,
  crumbleTimer: 0, crumbling: false, broken: false, bounceSquish: 0, spots: [], icicles: [],
});

const BROKEN: Platform = { ...blank('normal', 20), broken: true };

/** Where the floor stops: low, but above the thumbs. */
export const floorLine = (): number => (UPRIGHT ? CLEAR_H - 26 : H - 128);

/** Puts everything at its place around the floor. Also after the phone was turned. */
export function layOut(a: Arena, y: number): void {
  a.floor.x = SHAFT_L;
  a.floor.w = SHAFT_W;
  a.floor.y = y;
  const [padL, padR, lowL, lowR, high] = a.ledges;
  const low = UPRIGHT ? 128 : 182;
  const place = (p: Platform, middle: number, w: number, up: number) => {
    p.w = w;
    p.x = middle - w / 2;
    p.y = y - up;
  };
  // The middle of the floor and a strip by each wall stay free: that is where bosses get stuck.
  const off = UPRIGHT ? 0.345 : 0.245;
  place(lowL, SHAFT_L + SHAFT_W * off, low, LOW);
  place(lowR, SHAFT_R - SHAFT_W * off, low, LOW);
  place(high, W / 2, UPRIGHT ? 124 : 190, HIGH);
  const pad = UPRIGHT ? 0.2 : 0.37;
  place(padL, SHAFT_L + SHAFT_W * pad, PAD_W, 9);
  place(padR, SHAFT_R - SHAFT_W * pad, PAD_W, 9);
  for (const d of a.devices) d.place();
}

/** The depth of a boss is reached. The shaft below turns into an arena. */
export function openArena(sim: GameSimulation, tier: number, scale = 1, endless = false): void {
  const floor = blank('arena', 46);
  floor.skin = tier;
  const ledges = [blank('bounce', 20), blank('bounce', 20), blank('normal', 26), blank('normal', 26), blank('normal', 26)];
  ledges[0].spring = ledges[1].spring = 1.24;
  const a: Arena = {
    pattern: new SeededRNG(`${sim.rng.seedString}/boss/${tier}/${endless ? sim.endlessLoopCount : 0}`),
    attack: null,
    tier, scale, endless, stage: 'fall', timer: 0, floor, ledges,
    devices: [], strikes: makeStrikes(), wind: 0, hits: 0, mult: 1,
  };
  a.devices = makeDevices(a);

  // All of it comes in below what can already be seen.
  let above = H - 40;
  for (const pl of sim.platforms) if (pl.y <= H + 60) above = Math.max(above, pl.y);
  const y = above + HIGH + PLATFORM_CLEARANCE;
  clearWorldBelow(sim, y - HIGH - 40);
  layOut(a, y);
  sim.platforms.push(floor, ...ledges);
  sim.arena = a;

  cam.addTrauma(0.35);
  input.rumble(0.5, 0.3, 260);
  bus.emit('comms:show', {
    who: 'overseer', speaker: 'Overseer-9',
    avatar: 'AI',
    text: arenaCalls[tier],
    dur: 3.6,
    tone: 'overseer',
  });
}

/** How fast the shaft moves on the way down to a boss: quick, but it waits for a Vex who is close to the saws. */
export function approachSpeed(y: number): number {
  return 34 + 206 * Math.max(0, Math.min(1, (y - 130) / 250));
}

/** Never past the point where the floor is in place. */
export function limitToFloor(sim: GameSimulation, step: number): number {
  const a = sim.arena;
  if (!a) return step;
  return a.stage === 'fall' ? Math.min(step, Math.max(0, a.floor.y - floorLine())) : 0;
}

export function updateArena(sim: GameSimulation, dt: number, wDt: number): void {
  const a = sim.arena;
  if (!a) return;
  a.timer += dt;
  const p = sim.player;

  if (a.stage === 'fall') {
    if (a.floor.y - floorLine() > 0.5) return;
    layOut(a, floorLine());
    // Whatever else is left from above gives way, so the arena is always the same.
    for (const pl of sim.platforms) {
      if (pl === a.floor || a.ledges.includes(pl) || pl.broken) continue;
      pl.broken = true;
      fx.spawnGibs(pl.x + pl.w / 2, pl.y, 6, '#64748b', '#334155');
    }
    breakRooms(sim);
    for (const e of sim.enemies) {
      if (e.dead) continue;
      e.dead = true;
      e.deadTimer = 0.4;
      fx.spawnShockwave(e.x, e.y, '#94a3b8', 60);
    }
    // What stood up there falls down on the floor and can be opened, or blown up, there.
    for (const pr of sim.worldProps) if (!pr.broken) pr.plat = floorOf(a, pr.type === 'vent' || pr.type === 'autodoc');
    sim.icicles = [];
    sim.gears = [];
    a.stage = 'meet';
    a.timer = 0;
    summonBoss(sim, a);
  } else if (a.stage === 'meet') {
    enterBoss(sim, a, a.timer / ENTRANCE);
    if (a.timer >= ENTRANCE) {
      a.stage = 'fight';
      a.timer = 0;
    }
  } else if (a.stage === 'won') {
    clearStrikes(a.strikes);
    a.wind = 0;
    if (!sim.wreck) {
      a.stage = 'break';
      a.timer = 0;
    }
  } else if (a.stage === 'break') {
    if (a.timer > 0.5 && !a.floor.crumbling) {
      a.floor.crumbling = true;
      for (const l of a.ledges) l.crumbling = true;
      sfx.playBridgeRetract();
      cam.addTrauma(0.5);
      input.rumble(0.5, 0.5, 400);
    }
    if (a.floor.crumbling && Math.random() < 40 * dt) {
      fx.spawnParticles(SHAFT_L + Math.random() * SHAFT_W, a.floor.y + 6, 3, '#94a3b8', 150, 4, 520);
    }
    if (a.timer > BREAKING) giveWay(sim, a);
    return;
  }

  for (const pr of sim.worldProps) {
    if (pr.plat === a.floor && pr.y < a.floor.y - 22) pr.y = Math.min(a.floor.y - 22, pr.y + 780 * dt);
  }
  updateDevices(sim, a, dt, wDt);
  updateStrikes(sim, a.strikes, a.floor.y, wDt);
  if (a.wind !== 0 && !p.onGround) p.vx += a.wind * dt;
  else if (a.wind !== 0) p.vx += a.wind * 0.55 * dt;
}

/** Machinery that belongs to its own ledge goes down with it. */
const floorOf = (a: Arena, stays: boolean): Platform => (stays ? BROKEN : a.floor);

/** The floor breaks into pieces and the dive goes on. */
function giveWay(sim: GameSimulation, a: Arena): void {
  a.floor.broken = true;
  for (const l of a.ledges) {
    l.broken = true;
    fx.spawnGibs(l.x + l.w / 2, l.y, 6, '#64748b', '#334155');
  }
  for (let x = SHAFT_L + 40; x < SHAFT_R; x += 74) {
    fx.spawnGibs(x, a.floor.y + 10, 5, '#64748b', '#334155');
    fx.spawnParticles(x, a.floor.y + 8, 5, '#cbd5e1', 260, 5, 560);
  }
  sfx.playExplosion(W / 2, true);
  cam.addTrauma(0.9);
  cam.kickZoom(1.08);
  cam.triggerShockwave(W / 2, a.floor.y);
  input.rumble(1, 0.7, 320);
  sim.arena = null;
  sim.lastSpawnY = Math.max(H + 40, a.floor.y + 190);
  sim.crusherGraceTimer = 1.4;
}

/** Called once the boss is beaten. */
export function endFight(sim: GameSimulation): void {
  const a = sim.arena;
  if (!a) return;
  a.stage = 'won';
  a.timer = 0;
}
