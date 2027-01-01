import { assisted } from '../Assistance';
import { capChests } from '../dive/Hoard';
import { playScene } from './Scene';
import { playTake } from './Nova';
import { sfx } from '../../audio/AudioEngine';
import { H, openWalls, W } from '../../core/Constants';
import { bus } from '../../core/EventBus';
import { fx } from '../../core/ParticlePool';
import { slime } from '../../core/SlimeDrops';
import { tr } from '../../i18n';
import { input } from '../../input/InputManager';
import { cam } from '../../rendering/Camera2D';
import type { StoryStep } from '../../rpg/catalog/Story';
import { rpg } from '../../rpg/Progression';
import { saveStore } from '../../rpg/SaveStore';
import { giveLook } from '../../rpg/Looks';
import { finishStep } from '../../rpg/Story';
import { ceilingDamage, hitDamage } from '../../rpg/Vitality';
import { makePlatform } from '../../world/ChunkGenerator';
import { damagePlayer } from '../dive/Damage';
import { prune } from '../dive/Lists';
import { feel, impulseSquish, trick } from '../dive/Moves';
import { awardGold } from '../dive/Rewards';
import { resetSlime, sprayAround } from '../dive/Slime';
import type { GameSimulation } from '../GameSimulation';
import { Door, doorX, pushesUp } from '../rooms/Door';
import { leaveStreet, streetDoor, updateStreet } from './Street';
import { leaveSlide, slideDoor, startAt, updateSlide } from './Slide';
import { emptyRooms, storyDepth } from '../rooms/Rooms';
import { buildTunnel, pickBeats } from './Beats';
import { END_WALL, floorLevel, lead, Passage, Pit, SAW_LINE, Shelf, SPAN, Tunnel } from './Tunnel';

/** Seconds the picture closes around Vex, and opens again. */
export const BLINK = { shut: 0.3, open: 0.42 } as const;
/** How deep a pit is before it bites, below the level of the ground. */
const BITE = 58;
/** Out of a pit again, high enough to get to the edge. */
const SPIT = 760;

/** px per second the saws follow at. */
export const sawPace = (depth: number): number => 162 + Math.min(170, depth * 0.08);

/** Seconds for a thing to get from the ground into the tube. */
export const SENT = 1.05;

export function startPassage(sim: GameSimulation, door: Door | null, way: Passage['way']): void {
  if (sim.passage) return;
  sim.passage = { t: 0, way, door, swapped: false };
  sfx.playSwoosh(0.8, sim.player.x);
  input.rumble(0.3, 0.3, 160);
}

/** The dark opens around Vex, at the place Vex already is. */
export function arrive(sim: GameSimulation): void {
  sim.passage = { t: BLINK.shut, way: 'in', door: null, swapped: true };
}

/** Runs the blink. True while the world has to hold still. */
export function updatePassage(sim: GameSimulation, dt: number): boolean {
  const g = sim.passage;
  if (!g) return false;
  g.t += dt;
  if (!g.swapped) {
    if (g.t < BLINK.shut) return true;
    g.swapped = true;
    if (!g.door) bus.emit('home:dive', sim.home?.ride ?? null);
    else if (g.way === 'in') enter(sim, g.door);
    else leave(sim, g.door);
    // A new dive clears everything, but the picture still has to open again.
    sim.passage = g;
    return true;
  }
  if (g.t >= BLINK.shut + BLINK.open) sim.passage = null;
  return false;
}

function shelve(sim: GameSimulation): Shelf {
  const { platforms, enemies, projectiles, beams, worldProps, icicles, gears, secrets, lanterns, pickups, wallDecals, rooms } = sim;
  return { platforms, enemies, projectiles, beams, worldProps, icicles, gears, secrets, lanterns, pickups, wallDecals, rooms };
}

const emptyShelf = (): Shelf => ({
  platforms: [], enemies: [], projectiles: [], beams: [], worldProps: [], icicles: [], gears: [], secrets: [], lanterns: [], pickups: [], wallDecals: [], rooms: emptyRooms(),
});

/** Whatever hung on Vex belongs to the place that was left. */
export function settle(sim: GameSimulation, x: number, y: number, facing: number): void {
  const p = sim.player;
  Object.assign(p, {
    x, y, prevX: x, prevY: y, vx: facing * 210, vy: 0, slipX: 0, slipY: 0, onGround: false, groundPlat: null, grappleActive: false, anchorTo: null, cling: 0, clingTo: null,
    led: 0, flung: 0, drop: 0, wallStick: 0, wallTouchTimer: 0, dashTimer: 0, meteorSlamActive: false, mitosisTimer: 0, facing, wet: false,
  });
  p.invulnTimer = Math.max(p.invulnTimer, 0.9);
  resetSlime();
  fx.clearAll();
}

function enter(sim: GameSimulation, door: Door): void {
  const shelf = shelve(sim);
  Object.assign(sim, emptyShelf());
  openWalls(true);
  const floor = floorLevel();
  const roof = floor - SPAN;
  const diff = saveStore.data.difficulty || 'standard';
  const roofRock = makePlatform(sim.rng, -400, roof - 24, W + 800, 'normal', 0, diff);
  roofRock.rock = 'roof';
  roofRock.hasLaserGate = false;
  sim.platforms.push(roofRock);
  const t: Tunnel = {
    door, shelf, floor, roof, roofRock, pits: [], edge: -160, gone: 0, length: 1, saw: -160, grace: 1.5, prize: { x: 0, id: null, taken: false, t: 0 }, exitX: 0, leaving: false, calm: false, slid: 0,
  };
  sim.side = t;
  buildTunnel(sim, t, door.beats ?? pickBeats(sim.rng, sim.depth), sim.depth, diff);
  capChests(sim, sim.worldProps);
  settle(sim, 96, floor - sim.player.r - 2, 1);
  if (t.slide) startAt(sim, t);
  sim.scrollSpeed = 0;
  // On the rock over the roof, not in the way of the first jump.
  fx.spawnText(W / 2, t.street ? floor - 210 : roof - 26, door.name, door.item ? '#ffd97a' : '#bfe9ff', 30);
  bus.emit('hud:dirty', undefined);
}

function leave(sim: GameSimulation, door: Door): void {
  const t = sim.side;
  if (!t) return;
  if (t.slide) return leaveSlide();
  if (t.street) {
    Object.assign(sim, t.shelf);
    sim.side = null;
    openWalls(false);
    leaveStreet(sim, t);
    sim.crusherGraceTimer = Math.max(sim.crusherGraceTimer, 2.6);
    sim.scrollSpeed = 0;
    bus.emit('hud:dirty', undefined);
    return;
  }
  if (t.rewardChest?.opened && !sim.isDailyRun && !sim.race && !sim.school) {
    saveStore.data.fieldTunnels = Math.min(3, (saveStore.data.fieldTunnels ?? 0) + 1);
    saveStore.saveSoon();
  }
  Object.assign(sim, t.shelf);
  sim.side = null;
  openWalls(false);
  settle(sim, doorX(door) - door.side * 34, door.floor.y - sim.player.r - 2, -door.side);
  // The saws have been waiting too, and wait a moment longer.
  sim.crusherGraceTimer = Math.max(sim.crusherGraceTimer, 2.2);
  sim.scrollSpeed = 0;
  bus.emit('hud:dirty', undefined);
}

/** The very first thing in the game: a jar on a shelf in the landslide. */
export function startSlide(sim: GameSimulation): void {
  enter(sim, slideDoor(makePlatform(sim.rng, 0, 0, 10, 'normal', 0, 'standard')));
  arrive(sim);
}

/** The sunken street once more, from the Archive. */
export function startStreet(sim: GameSimulation): void {
  enter(sim, streetDoor(makePlatform(sim.rng, 0, 0, 10, 'normal', 0, 'standard')));
  arrive(sim);
}

/** A dive ends or begins somewhere else: whatever is on the shelf is let go. */
export function closeTunnel(sim: GameSimulation): void {
  if (sim.side) openWalls(false);
  sim.side = null;
  sim.passage = null;
}

/** The tunnel moves left past Vex: the saws set the pace, and running fast catches up. */
export function scrollTunnel(sim: GameSimulation, t: Tunnel, dt: number, worldScale: number): void {
  const p = sim.player;
  sim.scrolled = 0;
  sim.scrollSpeed = 0;
  if (t.grace > 0) t.grace -= dt;
  const calm = (t.calm ||= t.prize.x - 330 < p.x);
  // While it is calm the picture only follows, and never past the door.
  const waiting = t.pits.some((o) => o.wait && o.x - p.x < 320 && o.x + o.w > p.x);
  const pace = t.grace > 0 || calm || (t.slide && assisted(sim)) ? 0 : Math.min(waiting ? 84 : Infinity, sawPace(sim.depth) * hurry(sim));
  // Story stages are safe to explore in either direction, including on narrow screens.
  if ((t.scene || t.take || t.street || (t.slide && t.calm)) && p.x < W*.26 && t.gone>0) {
    const back=Math.min(t.gone,(W*.26-p.x)*dt*8);
    t.slid=-back;
    slide(sim,t,-back);
    return;
  }
  const ahead = Math.max(0, p.x - lead()) * 7;
  const room = Math.max(0, t.exitX - W * 0.74);
  const step = Math.min(calm ? room : Infinity, Math.max(pace * worldScale, ahead) * dt);
  const from = calm ? -190 : t.grace > 0 ? -120 : SAW_LINE;
  t.saw += (from - t.saw) * Math.min(1, dt * 3);
  t.slid = step;
  if (step > 0) slide(sim, t, step);
}

/** Every difficulty has its own pace, and holding still never helps. */
const hurry = (sim: GameSimulation): number => (sim.riskOverloadActive ? 1.2 : 1);

const inView = (o: { x: number }): boolean => o.x > -260;

/** Everything moves `step` px to the left. */
export function slide(sim: GameSimulation, t: Tunnel, step: number): void {
  const p = sim.player;
  t.gone += step;
  t.exitX -= step;
  t.prize.x -= step;
  for (const pit of t.pits) pit.x -= step;
  for (const pl of sim.platforms) {
    if (pl === t.roofRock) continue;
    pl.x -= step;
    pl.railMin -= step;
    pl.railMax -= step;
  }
  for (const e of sim.enemies) e.x -= step;
  for (const pr of sim.worldProps) pr.x -= step;
  for (const ic of sim.icicles) ic.x -= step;
  for (const g of sim.gears) {
    g.x -= step;
    g.midX -= step;
  }
  for (const lt of sim.lanterns) lt.ax -= step;
  for (const pk of sim.pickups) pk.x -= step;
  for (const pj of sim.projectiles) pj.x -= step;
  for (const bm of sim.beams) {
    bm.x1 -= step;
    bm.x2 -= step;
  }
  for (const d of sim.rooms.dividers) d.x -= step;
  if (sim.half) sim.half.x -= step;
  if (sim.goo) sim.goo.x -= step;
  p.x -= step;
  if (p.grappleActive) {
    p.grappleX -= step;
    if (p.anchorTo === t.roofRock) p.anchorOff -= step;
  }
  if (sim.gear.priest) sim.gear.priest.x -= step;
  const blade = sim.chains.blade;
  if (blade) {
    blade.x -= step;
    blade.crestX -= step;
    for (const point of blade.tail) point.x -= step;
  }
  if (sim.chains.bill) sim.chains.bill.x -= step;
  if (sim.chains.ghost) sim.chains.ghost.x -= step;
  if (sim.chains.runner) sim.chains.runner.x -= step;
  if (p.mitosisTimer > 0) p.cloneX -= step;
  fx.scrollAll(0, step);
  slime.scroll(0, step);

  if (t.take || t.scene || t.slide || t.street) return;
  while (t.pits.length && t.pits[0].x + t.pits[0].w < -80) t.pits.shift();
  prune(sim.platforms, (o) => o === t.roofRock || o.x + o.w > -120);
  prune(sim.enemies, inView);
  prune(sim.worldProps, inView);
  prune(sim.pickups, inView);
  prune(sim.icicles, inView);
  prune(sim.gears, (g) => g.midX + g.reach > -200);
  prune(sim.lanterns, (l) => l.ax > -260);
}

/** Rock, pits, the saws behind and the thing at the end. Runs after Vex has moved. */
export function updateTunnel(sim: GameSimulation, dt: number): void {
  const t = sim.side;
  if (!t) return;
  const p = sim.player;
  if (p.y - p.r < t.roof) {
    p.y = t.roof + p.r;
    if (p.vy < 0) p.vy = 0;
  }
  const pit = t.pits.find((o) => p.x > o.x && p.x < o.x + o.w);
  if (pit && p.y + p.r > t.floor + 16) inPit(sim, t, pit);

  if (p.x - p.r < t.saw + 2) {
    if (p.invulnTimer <= 0) {
      sfx.playExplosion(p.x, false);
      fx.spawnParticles(t.saw, p.y, 30, '#ff2a55', 330, 5.6, 560);
    }
    damagePlayer(sim, ceilingDamage(sim.depth), -250, { by: tr`Sågarna i sidogången`, saw: true });
    p.x = t.saw + p.r + 12;
    p.vx = Math.max(430, p.vx);
    t.grace = Math.max(t.grace, 0.5);
  }
  p.x = Math.max(p.r, Math.min(W - p.r - 4, p.x));
  // The rock closes right behind the way out, so not even the longest throw goes past it.
  const end = t.exitX + END_WALL - p.r;
  if (p.x > end) {
    p.x = end;
    if (p.vx > 260) {
      sfx.playLanding(0, p.x);
      sprayAround(sim, 10, 260, 3.4);
      p.squishX = 0.62;
      p.squishY = 1.36;
    }
    p.vx = Math.min(0, -p.vx * 0.32);
  }

  if (t.scene) playScene(sim,t,dt);
  if (t.take) playTake(sim,t);
  if (t.slide) {
    const end = t.exitX + 26 - p.r;
    if (p.x > end) p.x = end;
    return updateSlide(sim, t, dt);
  }
  if (t.street) return updateStreet(sim, t, dt);
  updatePrize(sim, t, dt);
  // Observe the stick even before the prize lands. Holding up through
  // a jump, a reward or a screen rotation cannot confirm the exit.
  const up = pushesUp();
  const press = up && !t.exitHeld;
  t.exitHeld = up || (!!t.exitHeld && input.moveY < -.32);
  if (sim.passage || !rewardReady(t)) return;
  const off = t.exitX - p.x;
  if (!t.leaving && off < 130 && press) callOut(sim);
  if (t.leaving && input.moveX < -0.4) t.leaving = false;
  p.led = t.leaving && off > -8 ? 1 : 0;
  if (t.leaving && p.onGround && off < 30) {
    p.led = 0;
    startPassage(sim, t.door, 'out');
  }
}

export function rewardReady(t: Tunnel): boolean {
  const box = t.rewardChest;
  if (box && !box.opened && !box.broken) return false;
  const z = t.prize;
  return !z.id || (z.taken && (!z.step || z.t > SENT));
}

/** Vex can go back out to the shaft from here. */
export function wayOut(sim: GameSimulation): boolean {
  const t = sim.side;
  if (!t || sim.passage || t.slide || t.street) return false;
  return rewardReady(t) && t.exitX - sim.player.x < 240;
}

export function callOut(sim: GameSimulation): void {
  if (!sim.side || !wayOut(sim)) return;
  sim.side.leaving = true;
  input.consumePress('jump');
}

function inPit(sim: GameSimulation, t: Tunnel, pit: Pit): void {
  const p = sim.player;
  // Between the rock on both sides.
  const l = pit.x + p.r * 0.8;
  const r = pit.x + pit.w - p.r * 0.8;
  if (p.x < l || p.x > r) {
    p.x = Math.max(l, Math.min(r, p.x));
    p.vx *= -0.2;
  }
  if (p.y + p.r < t.floor + BITE) return;
  p.grappleActive = false;
  const by = pit.kind === 'lava' ? tr`Lavan` : pit.kind === 'poison' ? tr`Syran` : tr`Ett hål med spikar`;
  damagePlayer(sim, hitDamage(24, sim.depth), 0, { by, look:pit.kind==='lava'||pit.kind==='poison'?'soup':undefined, end: pit.kind === 'lava' ? 'lava' : pit.kind === 'poison' ? 'acid' : 'spikes' });
  if (sim.mode !== 'playing') return;
  p.y = t.floor + BITE - p.r;
  p.vy = -SPIT;
  p.flung = 0.7;
  // Towards the nearer edge, but never back into the saws.
  const mid = pit.x + pit.w / 2;
  p.vx = p.x > mid || pit.x < t.saw + 170 ? 250 : -200;
  sprayAround(sim, 12, 320, 3.4);
  impulseSquish(sim, 0.6, 1.5);
  feel(sim, 'scared', 0.8);
  const color = pit.kind === 'lava' ? '#ff8a3c' : pit.kind === 'poison' ? '#a3e635' : '#cbd5e1';
  fx.spawnParticles(p.x, t.floor + BITE - 8, 22, color, 340, 4.6, 520, false, -Math.PI / 2, 1.2, pit.kind === 'lava');
  t.grace = Math.max(t.grace, 0.6);
}

/** What a finished step pays. The hearts are for the way on: whoever has come this far deserves them. */
export function rewardStep(sim: GameSimulation, step: StoryStep): void {
  sim.storyAt = storyDepth(sim.depth);
  if (step.look) giveLook(step.look);
  awardGold(sim, step.gold);
  sim.runShardsEarned += step.shards;
  saveStore.addCoreShards(step.shards);
  rpg.heal(rpg.maxHp);
  bus.emit('hud:dirty', undefined);
}

function updatePrize(sim: GameSimulation, t: Tunnel, dt: number): void {
  const z = t.prize;
  if (z.taken) {
    const before = z.t;
    z.t += dt;
    // It is on its way home. Now there is time to talk about it.
    if (z.step && before < SENT && z.t >= SENT) bus.emit('story:found', { id: z.step });
    return;
  }
  if (!z.id) return;
  const p = sim.player;
  if (Math.abs(p.x - z.x) > 44 || Math.abs(p.y - (t.floor - 46)) > 70) return;
  z.taken = true;
  sim.freeze(0.09);
  sim.slowMoTimer = Math.max(sim.slowMoTimer, 0.7);
  cam.kickZoom(1.09);
  cam.triggerShockwave(z.x, t.floor - 56);
  input.rumble(0.5, 0.8, 260);
  sfx.playDopamineReward('iconic');
  feel(sim, 'joy', 1.8);
  trick(sim, 'perfect', true);
  p.vy = -420;
  fx.spawnShockwave(z.x, t.floor - 56, '#ffd97a', 210);
  fx.spawnParticles(z.x, t.floor - 56, 40, '#ffe9ae', 330, 4.4, 220, false, null, Math.PI * 2, true);
  const step = t.door.step && finishStep(t.door.step.id);
  if (!step) return;
  z.step = step.id;
  rewardStep(sim, step);
}

/** The phone was turned in here: the tunnel moves to where its ground is now. */
export function reshapeTunnel(sim: GameSimulation): void {
  const t = sim.side;
  if (!t) return;
  openWalls(true);
  const lower = floorLevel() - t.floor;
  t.floor += lower;
  t.roof += lower;
  t.roofRock.w = W + 800;
  for (const pl of sim.platforms) {
    pl.y += lower;
    pl.fromX = pl.fromY = undefined;
  }
  for (const e of sim.enemies) {
    e.y += lower;
    e.baseY += lower;
  }
  for (const list of [sim.worldProps, sim.pickups, sim.icicles]) for (const o of list) o.y += lower;
  for (const g of sim.gears) {
    g.y += lower;
    g.midY += lower;
  }
  for (const lt of sim.lanterns) lt.ay += lower;
  for (const d of sim.rooms.dividers) d.y += lower;
  sim.projectiles = [];
  sim.beams = [];
  const p = sim.player;
  p.grappleActive = false;
  p.y = Math.min(H, p.y + lower);
  // A turn at the far wall used to scroll the prize past the left edge.
  const over = Math.min(p.x - lead(), t.exitX - W * .74);
  t.exitHeld = pushesUp();
  if (over > 0) slide(sim, t, over);
  p.prevX = p.x;
  p.prevY = p.y;
}
