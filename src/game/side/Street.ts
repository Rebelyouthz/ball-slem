import { sfx } from '../../audio/AudioEngine';
import { W, ZONES, zoneAt } from '../../core/Constants';
import { bus } from '../../core/EventBus';
import { fx } from '../../core/ParticlePool';
import { tr } from '../../i18n';
import { input } from '../../input/InputManager';
import { cam } from '../../rendering/Camera2D';
import { rpg } from '../../rpg/Progression';
import { stepsDone } from '../../rpg/Story';
import type { ActLine } from '../../story/Act';
import type { Platform } from '../../world/Entities';
import { coverWith } from '../../world/Ground';
import { feel } from '../dive/Moves';
import { awardGold } from '../dive/Rewards';
import type { GameSimulation } from '../GameSimulation';
import { hear, heard } from '../Moments';
import type { Door } from '../rooms/Door';
import type { Mason } from './Beats';
import { settle, slide, startPassage } from './Run';
import { lead, type Tunnel } from './Tunnel';

/**
 * Kvarnens gata, the sunken street. Overseer-9 listens. Everything Vex does makes a sound, and above forty
 * decibels an eye opens in the roof. Water muffles, and nobody is heard while the bell in the tower rings.
 */
export const LIMIT = 40;
/** How one stands after a landing nobody hears. */
const QUIET = new Set(['hero', 'star', 'handplant', 'balance']);
export const STREET = { start: 130, roofs: 760, water: 1560, planks: 2380, tower: 3260, drop: 3890, home: 4700, length: 5000 } as const;
/** Where one comes back to. */
export const MARKS = [STREET.start, 700, 1480, 2320, 3180, 4180] as const;
/** The bell rings this often, for so long. */
export const BELL = { every: 9.5, rings: 3.4 } as const;

export interface Street {
  t: number;
  /** What is heard right now, 0..100, and what it is on its way to. */
  noise: number;
  /** 0..1 how far the eye has opened. */
  alarm: number;
  /** Seconds since it saw something. */
  seen: number;
  caught: number;
  mark: number;
  air: boolean;
  /** How far Vex has fallen in this fall, and where from. */
  top: number;
  /** Seconds into the round of the bell. */
  bell: number;
  said: Set<string>;
  /** Pieces of floor with glass and tiles on them. */
  loud: { x: number; w: number }[];
  door: number;
  done: number;
  /** Where in the shaft Vex was. */
  from: { x: number; facing: number };
  splash: number;
  /** A long fall whose landing has not been judged yet. */
  judged: number;
}

export const streetDoor = (floor: Platform): Door => ({ floor, side: -1, name: tr`Kvarnens gata`, item: null, street: true, push: 0, called: false, used: false, calm: 0 });

export const ringing = (s: Street): boolean => s.bell > BELL.every - BELL.rings;

/** Once, on the way through the sunken city, when Lut is home and can tell who lived there. */
export function callStreet(sim: GameSimulation): void {
  if (heard('street') || stepsDone() < 4 || sim.depth < 1105 || sim.depth > 1320 || ZONES[zoneAt(sim.depth)].id !== 'city') return;
  if (sim.isDailyRun || sim.race || sim.side || sim.arena || sim.activeBoss || sim.wreck || sim.passage || sim.limb || sim.checkpointPhase !== 'none') return;
  const p = sim.player;
  if (!p.onGround || !p.groundPlat || p.judge > 0 || sim.script.busy) return;
  hear('street');
  startPassage(sim, streetDoor(p.groundPlat), 'in');
}

export function buildStreet(sim: GameSimulation, t: Tunnel, m: Mason): void {
  t.roof = t.floor - 680;
  t.roofRock.y = t.roof - 24;
  const loud: Street['loud'] = [];
  const wade = (w: number): void => coverWith(m.rng, m.ground(w), 'water', 1100);
  m.ground(STREET.roofs + 160 - 40);
  // Up on the roofs, and down again: straight down is heard, one roof at a time is not.
  const r = STREET.roofs;
  m.block(r, t.floor - 62, 170, 'normal');
  m.block(r + 150, t.floor - 124, 220, 'normal');
  m.block(r + 420, t.floor - 64, 130, 'normal');
  m.ground(STREET.water - m.x);
  wade(330);
  m.ground(110);
  wade(250);
  m.ground(STREET.planks - m.x);
  // Broken glass and roof tiles. Only the bell is louder.
  for (const w of [300, 260]) {
    loud.push({ x: m.x + 40, w: w - 40 });
    m.ground(w + 120);
  }
  m.ground(STREET.tower - m.x);
  // The tower: six steps up, and one long way down.
  for (let i = 0; i < 6; i++) m.block(STREET.tower + 40 + i * 88, t.floor - 62 * (i + 1), i === 5 ? 170 : 92, 'normal');
  m.ground(STREET.length + 700 - m.x);
  m.coins(r + 170, 180, 160, 4);
  m.coins(STREET.tower + 500, 130, 420, 3);
  t.exitX = t.length = STREET.length;
  t.prize.x = STREET.home;
  t.calm = true;
  const p = sim.player;
  t.street = { t: 0, noise: 0, alarm: 0, seen: 0, caught: 0, mark: 0, air: false, top: 0, bell: 0, said: new Set(), loud, door: STREET.home, done: 0, judged: 0, from: { x: p.x, facing: p.facing }, splash: 0 };
}

/** Whoever has been caught a few times gets a deaf ear turned to them. */
export const limitOf = (s: Street): number => LIMIT + Math.min(3, Math.floor(s.caught / 2)) * 7;

export function updateStreet(sim: GameSimulation, t: Tunnel, dt: number): void {
  const s = t.street!;
  const p = sim.player;
  const at = p.x + t.gone;
  s.t += dt;
  rpg.hp = Math.min(rpg.maxHp, rpg.hp + dt * 12);
  const before = s.bell;
  s.bell = (s.bell + dt) % BELL.every;
  if (!ringing({ ...s, bell: before }) && ringing(s)) sfx.sound('bell', W * 0.7, 0.8, 0.55);
  if (ringing(s) && Math.floor(before / 1.1) !== Math.floor(s.bell / 1.1)) sfx.sound('bell', W * 0.7, 0.6, 0.55);

  // What Vex does right now.
  const wet = p.wet ? 0.35 : 1;
  const flat = p.puddle > 0;
  const top = Math.max(1, sim.stats.moveSpeed);
  let is = 6;
  if (p.onGround) {
    is = flat ? 9 : 8 + 42 * Math.min(1.25, Math.abs(p.vx) / top) ** 1.3 * wet;
    if (!flat && Math.abs(p.vx) > 30 && s.loud.some((l) => at > l.x && at < l.x + l.w)) is += 26;
  }
  if (p.dashTimer > 0) is = 66;
  if (sim.script.busy && s.said.has('whisper') && s.t < 14) is += 5;
  let hit = 0;
  if (!p.onGround) {
    if (!s.air) {
      s.top = p.y;
      hit = 24;
    }
    s.top = Math.min(s.top, p.y);
  } else if (s.air) {
    const drop = Math.max(0, p.y - s.top);
    // A short one is as loud as it was long. A long one is as loud as it was bad, and that is judged in a moment.
    if (p.judge > 0) s.judged = drop;
    else hit = drop > 230 && input.moveY > 0.5 ? 0 : (15 + drop * 0.21) * wet;
    if (p.wet) {
      s.splash = 1;
      sfx.sound('land-water', p.x, 0.5);
    }
  }
  if (s.judged > 0 && p.judge <= 0) {
    hit = QUIET.has(p.stance ?? '') ? 0 : p.stance === 'squat' ? 34 : 15 + s.judged * 0.21;
    if (!hit) {
      s.noise = 0;
      fx.spawnText(p.x, p.y - 74, '0 dB', '#7dffc6', 26);
    }
    s.judged = 0;
  }
  s.air = !p.onGround;
  s.splash = Math.max(0, s.splash - dt * 2);
  s.noise = Math.max(hit, s.noise + (is - s.noise) * Math.min(1, dt * (is > s.noise ? 9 : 3.4)));
  for (const q of sim.projectiles) if (q.fromPlayer) s.noise = Math.max(s.noise, 72);

  const over = s.noise - limitOf(s);
  if (s.seen > 0) {
    s.seen += dt;
    if (s.seen > 0.95) back(sim, t, s);
  } else if (over > 0 && !ringing(s) && !s.done && s.t > 1.5) {
    s.alarm = Math.min(1, s.alarm + dt * (1.1 + over * 0.075));
    if (Math.floor(s.alarm * 6) !== Math.floor((s.alarm - dt) * 6)) sfx.sound('ui-tick', p.x, 0.3, 0.7 + s.alarm * 0.7);
    if (s.alarm >= 1) see(sim, s);
  } else s.alarm = Math.max(0, s.alarm - dt * 0.55);

  for (let i = s.mark + 1; i < MARKS.length; i++) if (at > MARKS[i] && p.onGround) {
    s.mark = i;
    sfx.sound('unlock', p.x, 0.4);
    fx.spawnShockwave(p.x, p.y, '#ffd98a', 80, 0.3);
  }
  talk(sim, s, at);
  if (s.done > 0) {
    s.done += dt;
    p.vx *= 1 - Math.min(1, dt * 9);
    if (s.done > 1.2 && !sim.script.busy && !sim.passage) startPassage(sim, t.door, 'out');
  }
}

function talk(sim: GameSimulation, s: Street, at: number): void {
  const once = (key: string, when: boolean, ...lines: ActLine[]): boolean => {
    if (!when || s.said.has(key)) return false;
    s.said.add(key);
    sim.script.say(...lines);
    return true;
  };
  once('listens', s.t > 0.8, 'k10-01');
  once('whisper', s.t > 5 && !sim.script.busy, 'k10-02', 'k10-03');
  once('feet', at > STREET.roofs - 160 && !sim.script.busy, 'k10-04');
  once('land', at > STREET.tower - 60 && !sim.script.busy, 'k10-05');
  once('seven', at > STREET.drop + 260 && !sim.script.busy, 'k10-07');
  if (!s.done && at > s.door - 34 && sim.player.onGround) {
    s.done = 0.001;
    s.alarm = 0;
    sim.script.drop();
    once('doorpost', true, 'k10-08', 'k10-09', 'k10-10', 'k10-11');
    feel(sim, 'curious', 9);
  }
}

function see(sim: GameSimulation, s: Street): void {
  s.seen = 0.001;
  s.caught++;
  sfx.playWarning(sim.player.x);
  cam.flash('#ff2a2a', 0.35);
  cam.addTrauma(0.6);
  input.rumble(0.9, 0.9, 360);
  feel(sim, 'scared', 1.4);
  sim.script.reset();
  if (s.caught === 1) sim.script.say('k10-06');
  fx.spawnText(sim.player.x, sim.player.y - 80, tr`HÖRD: ${Math.round(s.noise)} dB`, '#ff5a5a', 26);
}

/** Three seconds back, like a film. Nothing is lost but dignity. */
function back(sim: GameSimulation, t: Tunnel, s: Street): void {
  const p = sim.player;
  const x = MARKS[s.mark];
  slide(sim, t, Math.max(0, x - lead()) - t.gone);
  settle(sim, x - t.gone, t.floor - p.r - 2, 1);
  p.vx = 0;
  p.puddle = 0;
  s.seen = s.alarm = s.noise = 0;
  s.air = false;
  s.top = p.y;
}

/** Out again, to the very ledge in the shaft Vex came from. */
export function leaveStreet(sim: GameSimulation, t: Tunnel): void {
  const s = t.street!;
  settle(sim, s.from.x, t.door.floor.y - sim.player.r - 2, s.from.facing);
  sim.player.vx = 0;
  bus.emit('street:done', { caught: s.caught, gold: awardGold(sim, s.caught ? 40 : 90) });
}
