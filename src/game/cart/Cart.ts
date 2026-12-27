import { sfx } from '../../audio/AudioEngine';
import { H, openWalls, setStage, type StageShape, UPRIGHT, W } from '../../core/Constants';
import { bus } from '../../core/EventBus';
import { fx } from '../../core/ParticlePool';
import { tr } from '../../i18n';
import { input } from '../../input/InputManager';
import { softSlime } from '../../physics/SoftBodySlime';
import { cam } from '../../rendering/Camera2D';
import { saveStore } from '../../rpg/SaveStore';
import { fitDeck } from '../dive/Deck';
import { feel, impulseSquish } from '../dive/Moves';
import { resetSlime, spill, sprayAround, updateSlime } from '../dive/Slime';
import type { GameSimulation } from '../GameSimulation';
import { suspend } from '../Suspend';
import { heightAt, type Leg, LEGS, LOW, type Need, needOf, ROOF, TALL, type Thing } from './Line';

const G = 2098;
/** A jump with the cart, and the one out of it. */
const LEAP = 640;
const OUT = 590;
/** Half a cart. */
export const HALF = 58;
/** How high Vex sits in it, sitting up and as a puddle. */
const SEAT = 92;
const PUDDLE = 60;
/** Where the cart is held on the screen. */
export const lead = (): number => W * (UPRIGHT ? 0.3 : 0.32);
export const railY = (): number => Math.round(UPRIGHT ? H * 0.47 : H * 0.7);
/** So many parts can fall off before there is nothing left to sit in. */
export const PARTS = 5;
const LOST = 1.15;
export const DROP = 3.4;

interface Shot {
  x: number;
  y: number;
  vx: number;
  vy: number;
  t: number;
}

export interface Cart {
  leg: Leg;
  at: number;
  /** Seconds in this leg. */
  t: number;
  s: number;
  v: number;
  /** Height over sea level, so to speak, and how fast it changes. */
  alt: number;
  vy: number;
  air: boolean;
  /** 0 sitting up, 1 a puddle with eyes. */
  duck: number;
  /** Seconds a duck lasts at least, so a quick tap is enough. */
  stay: number;
  /** Vex is in it, or somewhere over it. */
  aboard: boolean;
  /** Where Vex is when not in it: px in front of the cart, and height. */
  ox: number;
  oy: number;
  ovx: number;
  ovy: number;
  onRoof: boolean;
  lane: number;
  laneX: number;
  leaned: boolean;
  parts: number;
  hurt: number;
  /** Counts up after a crash that ended it, and is 0 otherwise. */
  lost: number;
  /** What did it, the last time. */
  why: string;
  tries: number;
  crashes: number;
  coins: number;
  purse: number;
  save: number;
  known: Set<Need>;
  /** What time is waiting for. */
  ask: Need | null;
  flow: number;
  /** The camera's height. */
  eye: number;
  shots: Shot[];
  fire: number;
  /** Company: how far behind, and how much they can take. */
  foes: { gap: number; hp: number; hurt: number; gone: number } | null;
  said: Set<string>;
  /** Falling beside the rail's end. */
  tilt: number;
  spin: number;
  grade: number;
  /** The picture between two legs: seconds, 0 for none. */
  veil: number;
  swapped: boolean;
  done: boolean;
  back: (won: boolean) => void;
}

export function enterCart(sim: GameSimulation, after: (won: boolean, c: Cart) => void): void {
  const restore = suspend(sim);
  Object.assign(sim, { home: null, side: null, passage: null, arena: null, activeBoss: null, wreck: null, limb: null, platforms: [], enemies: [], projectiles: [], beams: [], worldProps: [], icicles: [], gears: [], secrets: [], pickups: [], wallDecals: [], lanterns: [], checkpointPhase: 'none', combo: 0, scrolled: 0, scrollSpeed: 0, hitstop: 0, slowMoTimer: 0 });
  openWalls(true);
  resetSlime();
  fx.clearAll();
  sim.script.reset();
  const p = sim.player;
  Object.assign(p, { vx: 0, vy: 0, slipX: 0, slipY: 0, drop: 0, onGround: false, groundPlat: null, grappleActive: false, hooked: null, meteorSlamActive: false, dashTimer: 0, stun: 0, judge: 0, stance: null, hurtAnim: 0, cling: 0, flung: 0, invulnTimer: 0, facing: 1, led: 0, wet: false });
  const c: Cart = {
    leg: LEGS[0](), at: 0, t: 0, s: 0, v: 0, alt: 0, vy: 0, air: false, duck: 0, stay: 0, aboard: false, ox: -270, oy: 0, ovx: 0, ovy: 0, onRoof: false, lane: 0, laneX: 0, leaned: false, parts: 0, hurt: 0, lost: 0, why: '', tries: 0, crashes: 0,
    coins: 0, purse: 0, save: 0, known: new Set(), ask: null, flow: 1, eye: 0, shots: [], fire: 0, foes: null, said: new Set(), tilt: 0, spin: 0, grade: -1, veil: 0, swapped: true, done: false,
    back: () => {},
  };
  c.back = (won) => {
    sfx.loop('loop-cart-slow', 0);
    sfx.loop('loop-cart-fast', 0);
    sim.cart = null;
    restore();
    after(won, c);
  };
  c.ox = -Math.min(270, lead() - 56);
  // The eye may roll on without Vex, but not in here.
  sim.burst = null;
  sim.looseEye = null;
  sim.cart = c;
  sim.mode = 'playing';
  sfx.isPlaying = true;
  sfx.want('cart', 'gore', 'world');
  sfx.hasBoss = false;
  sfx.safeMode = false;
  sim.script.say('k6-01', 'k6-02');
  place(sim, c);
  p.prevX = p.x;
  p.prevY = p.y;
  bus.emit('hud:dirty', undefined);
}

export const screenX = (c: Cart, s: number): number => lead() + s - c.s;
export const screenY = (c: Cart, alt: number): number => railY() - alt + c.eye;

/** One step of the ride. */
export function updateCart(sim: GameSimulation, dt: number, c: Cart): void {
  sim.scrolled = 0;
  sim.script.tick(dt);
  if (c.done) return;
  if (sim.hitstop > 0) {
    sim.hitstop -= dt;
    sim.stepTime = 0;
    cam.update(dt, sim.player.x, 0, false, 0);
    return;
  }
  if (c.veil > 0) {
    c.veil += dt;
    if (!c.swapped && c.veil > 0.34) {
      c.swapped = true;
      nextLeg(sim, c);
    }
    if (c.veil > 0.8) c.veil = 0;
  }
  waitFor(sim, c, dt);
  const step = dt * c.flow;
  sim.stepTime = step;
  c.t += step;
  if (c.hurt > 0) c.hurt -= step;
  if (c.lost > 0) {
    c.lost += dt;
    c.s += c.v * 0.3 * step;
    if (c.lost > LOST) again(sim, c);
  } else if (c.leg.id === 'station') station(sim, c, step);
  else if (c.leg.id === 'drop') fall(sim, c, step);
  else if (c.leg.id === 'wheel') wheel(sim, c);
  else ride(sim, c, step);
  shoot(sim, c, step);
  hum(c);
  place(sim, c);
  const p = sim.player;
  p.animTime += step * 8;
  fx.update(step, sim.platforms, spill);
  if (!c.leg || c.leg.view === 'side') fx.scrollAll(0, c.lost ? 0 : c.v * step);
  softSlime.updateMembrane(dt, sim.slimeStateAt(p.x, p.y));
  updateSlime(sim, step);
  cam.update(dt, p.x, p.vy, false, 0);
}

/** The first of every kind, and all of them after three crashes in a row: time stands still until it is done. */
function waitFor(sim: GameSimulation, c: Cart, dt: number): void {
  let want = 1;
  const before = c.ask;
  c.ask = null;
  if (!c.lost && !c.veil && c.leg.speed > 0 && saveStore.data.settings.tutorialEnabled !== false) {
    for (const o of c.leg.things) {
      const need = needOf(o, c.leg.view);
      if (!need || o.gone || o.s + o.w < c.s) continue;
      const left = (o.s - c.s - HALF) / Math.max(120, c.v);
      if (left > 0.62) break;
      if (c.known.has(need) && c.tries < 3) continue;
      const soon = need === 'duck' ? 0.2 : need === 'out' ? 0.42 : need === 'lane' ? 0.5 : 0.24;
      if (left > soon || left < -0.05 || met(c, o, need)) continue;
      c.ask = need;
      want = 0;
      break;
    }
  }
  if (before && !c.ask) {
    c.known.add(before);
    sfx.sound('right', sim.player.x, 0.5);
  } else if (!before && c.ask) sfx.sound('slow-in', sim.player.x, 0.4);
  c.flow += (want - c.flow) * Math.min(1, dt * (want < 1 ? 26 : 14));
}

/** Whether Vex is already doing what it takes. */
function met(c: Cart, o: Thing, need: Need): boolean {
  if (need === 'duck') return input.moveY > 0.45 || c.duck > 0.7;
  if (need === 'jump') return c.air && c.vy < 200;
  // On the way up there is nothing to wait for. At the top there is.
  if (need === 'out') return !c.aboard || (c.air && c.vy < -90);
  if (need === 'lane') return c.lane !== o.lane || o.lane !== Math.round(c.laneX);
  return false;
}

function say(sim: GameSimulation, c: Cart, key: string, when: boolean, ...lines: Parameters<GameSimulation['script']['say']>): void {
  if (!when || c.said.has(key)) return;
  c.said.add(key);
  sim.script.say(...lines);
}

// ---------------------------------------------------------------- Getting in

/** The cart stands there, and somebody has to be stupid enough. */
function station(sim: GameSimulation, c: Cart, dt: number): void {
  const p = sim.player;
  if (c.aboard) {
    c.v = Math.min(420, c.v + 300 * dt);
    c.s += c.v * dt;
    if (c.s > c.leg.length) change(sim, c);
    return;
  }
  c.ovx += (input.moveX * 288 - c.ovx) * Math.min(1, dt * 11);
  if (input.consumePress('jump') && c.oy <= 0) {
    c.ovy = LEAP;
    sfx.playJump(1, p.x);
    impulseSquish(sim, 0.7, 1.42);
  }
  c.ovy -= G * dt;
  c.ox = Math.max(-lead() + 34, Math.min(300, c.ox + c.ovx * dt));
  c.oy = Math.max(0, c.oy + c.ovy * dt);
  if (c.oy <= 0) c.ovy = Math.max(0, c.ovy);
  // The side of it is a wall, the opening is not.
  if (Math.abs(c.ox) < HALF + 16 && c.oy < 62) c.ox = Math.sign(c.ox || -1) * (HALF + 16);
  else if (Math.abs(c.ox) < HALF && c.ovy < 0 && c.oy < 96) aboard(sim, c);
  if (Math.abs(c.ovx) > 20) p.facing = c.ovx > 0 ? 1 : -1;
}

function aboard(sim: GameSimulation, c: Cart): void {
  const p = sim.player;
  c.aboard = true;
  c.onRoof = false;
  p.facing = 1;
  sfx.sound('cart-land', p.x, 0.9);
  sfx.playSquish(0.9, 0.5, p.x);
  sprayAround(sim, 12, 240, 3.2);
  impulseSquish(sim, 1.5, 0.6);
  cam.addTrauma(0.16);
  feel(sim, c.leg.id === 'station' ? 'whee' : 'triumph', 1.2);
  if (c.leg.id === 'station') {
    sfx.sound('cart-lever', p.x, 0.8);
    sim.script.drop();
    sim.script.say('k6-05', 'k6-06', 'k6-07');
  } else fx.spawnText(p.x, p.y - 50, tr`Tillbaka i vagnen`, '#7dff9a', 20);
}

// ---------------------------------------------------------------- Riding

function ride(sim: GameSimulation, c: Cart, dt: number): void {
  const { leg } = c;
  const p = sim.player;
  const front = leg.view === 'front';
  // Downhill it runs, uphill it groans.
  const slope = front ? 0 : (heightAt(leg, c.s + 30) - heightAt(leg, c.s - 30)) / 60;
  const want = leg.speed * (1 - Math.max(-0.45, Math.min(0.3, slope * 0.9))) * (c.hurt > 0.5 ? 0.72 : 1);
  c.v += (want - c.v) * Math.min(1, dt * 2.4);
  c.s += c.v * dt;
  talk(sim, c);
  if (c.s > leg.length && !c.veil) return change(sim, c);

  if (input.moveY > 0.45 && !c.air) c.stay = Math.max(c.stay, c.duck < 0.05 ? 0.46 : 0.08);
  else if (c.stay > 0) c.stay -= dt;
  const down = c.stay > 0 && !c.air;
  if (down && c.duck < 0.05) sfx.sound('cart-duck', p.x, 0.5);
  c.duck += ((down && c.aboard ? 1 : 0) - c.duck) * Math.min(1, dt * (down ? 26 : 13));

  if (front) {
    // Leaning is a push, not a hold: one track at a time.
    const x = input.moveX;
    if (Math.abs(x) < 0.3) c.leaned = false;
    else if (!c.leaned && Math.abs(x) > 0.5) {
      c.leaned = true;
      const to = Math.max(-1, Math.min(1, c.lane + Math.sign(x)));
      if (to !== c.lane) {
        c.lane = to;
        sfx.sound('cart-spark', p.x, 0.6);
        input.rumble(0.2, 0.3, 60);
      }
    }
    c.laneX += (c.lane - c.laneX) * Math.min(1, dt * 11);
  }

  const ground = front ? 0 : heightAt(leg, c.s);
  const gap = front ? undefined : leg.things.find((o) => o.kind === 'gap' && c.s > o.s && c.s < o.s + o.w);
  const jump = input.consumePress('jump');
  if (jump && !c.air && c.aboard) {
    c.stay = 0;
    c.air = true;
    c.vy = -LEAP - Math.max(0, slope) * 120;
    c.duck = 0;
    sfx.sound('cart-jump', p.x, 0.8);
    impulseSquish(sim, 0.8, 1.3);
    sparks(c, 10);
  } else if (jump && c.air && c.aboard && !front) {
    // Out of it. The cart goes on by itself, as carts do.
    c.aboard = false;
    c.ox = 0;
    c.oy = c.alt + SEAT;
    c.ovx = 0;
    c.ovy = OUT;
    sfx.playJump(1.2, p.x);
    impulseSquish(sim, 0.62, 1.5);
    sprayAround(sim, 10, 260, 3);
    feel(sim, 'whee', 0.8);
  } else if (jump && !c.aboard && c.onRoof) {
    c.onRoof = false;
    c.ovy = OUT;
    sfx.playJump(1, p.x);
  }
  if (c.air) {
    c.vy += G * (c.vy < 0 && input.isHeld('jump') ? 0.66 : 1) * dt;
    c.alt -= c.vy * dt;
    if (c.vy > 0 && c.alt <= ground && !gap) {
      c.air = false;
      c.alt = ground;
      sfx.sound('cart-land', p.x, 0.75);
      cam.addTrauma(Math.min(0.3, c.vy / 3400));
      input.rumble(0.3, 0.4, 70);
      impulseSquish(sim, 1.36, 0.72);
      sparks(c, 16);
    }
  } else if (gap) {
    c.air = true;
    c.vy = 0;
  } else c.alt = ground;
  if (gap && c.alt < ground - 44) return crash(sim, c, true);

  if (!c.aboard) alone(sim, c, dt);
  meet(sim, c);
  company(sim, c, dt);
}

/** Vex without a cart: as fast as the cart was, and the stick decides the rest. */
function alone(sim: GameSimulation, c: Cart, dt: number): void {
  const p = sim.player;
  const at = c.s + c.ox;
  c.ovx += (input.moveX * 230 - c.ovx) * Math.min(1, dt * 7);
  c.ox = Math.max(-lead() + 40, Math.min(W - lead() - 60, c.ox + c.ovx * dt));
  // Nothing on the stick, and the cart is found again without help.
  if (Math.abs(input.moveX) < 0.2) c.ox += -c.ox * Math.min(1, dt * 1.8);
  const roof = c.leg.things.find((o) => o.kind === 'roof' && at > o.s - 14 && at < o.s + o.w + 14);
  const top = roof ? heightAt(c.leg, at) + ROOF + p.r : -Infinity;
  if (c.onRoof) {
    if (roof) c.oy = top;
    else {
      c.onRoof = false;
      c.ovy = 120;
    }
    p.onGround = true;
    return;
  }
  p.onGround = false;
  const was = c.oy;
  c.ovy -= G * dt;
  c.oy += c.ovy * dt;
  if (c.ovy < 0 && roof && was >= top - 14 && c.oy <= top) {
    c.onRoof = true;
    c.oy = top;
    c.ovy = 0;
    sfx.playLanding(0, p.x);
    impulseSquish(sim, 1.3, 0.76);
    fx.spawnText(p.x, p.y - 46, tr`Taksurfning!`, '#ffd76a', 20);
    return;
  }
  if (c.ovy < 0 && Math.abs(c.ox) < HALF + 14 && c.oy < c.alt + SEAT + 6 && c.oy > c.alt + 20) return aboard(sim, c);
  if (c.oy < heightAt(c.leg, at) + p.r) {
    // Onto the rail with the face first. A string of slime is still stuck to the cart, luckily.
    c.aboard = true;
    c.onRoof = false;
    hit(sim, c, tr`Fel tåg`);
    sfx.sound('stretch', p.x, 0.8);
  }
}

/** Everything along the rail that has an opinion about Vex. */
function meet(sim: GameSimulation, c: Cart): void {
  const p = sim.player;
  const front = c.leg.view === 'front';
  const up = front ? c.alt : c.alt - heightAt(c.leg, c.s);
  for (const o of c.leg.things) {
    const d = o.s - c.s;
    if (d > 900 && !front) break;
    if (o.gone > 0) {
      o.gone += sim.stepTime;
      continue;
    }
    if (o.hurt > 0) o.hurt -= sim.stepTime;
    if (d < -240 - o.w) continue;
    if (o.kind === 'coin') {
      const near = front ? Math.abs(d) < 46 && Math.abs(c.laneX - o.lane) < 0.42 : c.aboard ? Math.abs(d) < 62 && Math.abs(up + 74 - o.up) < 62 : Math.abs(d - c.ox) < 44 && Math.abs(c.oy - heightAt(c.leg, o.s) - o.up) < 56;
      if (!near) continue;
      o.gone = 0.001;
      c.coins++;
      sfx.sound('coin', p.x, 0.5, 1 + (c.coins % 8) * 0.06);
      fx.spawnParticles(front ? W / 2 + c.laneX * W * 0.2 : screenX(c, o.s), front ? H * 0.66 : screenY(c, heightAt(c.leg, o.s) + o.up), 6, '#ffd76a', 150, 3, 160, false, null, Math.PI * 2, true);
      continue;
    }
    if (front ? Math.abs(d) > 34 : Math.abs(d) > HALF + (o.kind === 'roof' ? 0 : 14)) {
      if (o.kind !== 'roof' || d > 0 || d < -o.w) continue;
    }
    if (o.kind === 'roof') {
      if (c.aboard) {
        o.gone = 0.001;
        hit(sim, c, tr`Lågt i tak`);
        // The gears spit the cart out again at the other end, somewhat narrower.
        o.gone = 0;
        o.s -= 2000;
      }
      continue;
    }
    if (c.hurt > 0) continue;
    if (front) {
      const need = needOf(o, 'front');
      if (need === 'lane' && Math.abs(c.laneX - o.lane) < 0.55 && up < 60) strike(sim, c, o);
      else if (need === 'duck' && c.duck < 0.55) strike(sim, c, o);
    } else if (o.kind === 'beam' || o.kind === 'log' || o.kind === 'bat') {
      const head = c.aboard ? up + SEAT - (SEAT - PUDDLE) * c.duck + p.r * (1 - c.duck * 0.5) : 0;
      if (c.aboard && head > LOW && Math.abs(d) < 34) strike(sim, c, o);
    } else if (TALL[o.kind] && up < TALL[o.kind]! - 6) strike(sim, c, o);
  }
}

const AWAY: Partial<Record<Thing['kind'], string>> = { crates: '#c98a4a', barrel: '#ff9a3c', tnt: '#ff9a3c', bat: '#7a6fd0', bats: '#7a6fd0', goat: '#efe4d2' };

function strike(sim: GameSimulation, c: Cart, o: Thing): void {
  const by: Partial<Record<Thing['kind'], string>> = { beam: tr`Bjälken vann`, smile: tr`Bjälken vann`, log: tr`Stock i ansiktet`, bat: tr`Väckte en fladdermus`, bats: tr`Fladdermöss i munnen`, rock: tr`Droppsten`, goat: tr`Get.`, tnt: tr`Dynamit`, barrel: tr`Dynamit`, crates: tr`Lådor`, gear: tr`Kugghjul`, boulder: tr`Sten` };
  if (AWAY[o.kind]) smash(sim, c, o);
  if (o.kind === 'goat') sfx.sound('boing', sim.player.x, 0.9);
  hit(sim, c, by[o.kind] ?? '');
}

/** Whatever it was is in pieces now. */
function smash(sim: GameSimulation, c: Cart, o: Thing): void {
  const front = c.leg.view === 'front';
  const x = front ? W / 2 + (o.lane - 0) * W * 0.2 : screenX(c, o.s);
  const y = front ? H * 0.6 : screenY(c, heightAt(c.leg, o.s) + (o.kind === 'bat' ? 110 : 30));
  o.gone = 0.001;
  const boom = o.kind === 'tnt' || o.kind === 'barrel';
  sfx.sound(boom ? 'crash' : o.kind === 'crates' ? 'land-wood' : 'bat-wings', x, boom ? 1 : 0.8);
  if (boom) {
    sfx.playExplosion(x, true);
    cam.addTrauma(0.5);
    fx.spawnShockwave(x, y, '#ffb24a', 210);
    if (c.foes && c.foes.hp > 0 && !front) harm(sim, c, 3);
  }
  fx.spawnParticles(x, y, boom ? 44 : 22, AWAY[o.kind]!, boom ? 480 : 300, 5, 520, false, null, Math.PI * 2, boom);
}

function hit(sim: GameSimulation, c: Cart, by: string): void {
  if (c.hurt > 0 || c.lost) return;
  const p = sim.player;
  c.parts++;
  c.crashes++;
  c.why = by;
  c.hurt = 1.3;
  sim.freeze(0.09);
  cam.addTrauma(0.62);
  cam.flash('#ff2a55', 0.2);
  input.rumble(0.8, 0.6, 220);
  sfx.sound('cart-crash', p.x, 1);
  sfx.playHurt(p.x, 0.4);
  feel(sim, c.parts > 3 ? 'scared' : 'dizzy', 1.2);
  impulseSquish(sim, 1.5, 0.56);
  sprayAround(sim, 20, 330, 3.6);
  fx.spawnParticles(p.x, p.y + 20, 18, '#b8895a', 380, 5, 700);
  if (by) fx.spawnText(p.x, p.y - 58, by, '#ff8a9a', 22);
  if (c.parts > PARTS) crash(sim, c, false);
}

function crash(sim: GameSimulation, c: Cart, gap: boolean): void {
  if (c.lost) return;
  const p = sim.player;
  c.lost = 0.001;
  c.tries++;
  c.crashes++;
  c.why = gap ? 'gap' : 'parts';
  c.aboard = false;
  c.oy = c.alt + SEAT;
  c.ovy = 760;
  sim.script.drop();
  sfx.sound('cart-crash', p.x, 1);
  sfx.sound('fall-scream', p.x, 0.8);
  sprayAround(sim, 30, 420, 4);
  cam.addTrauma(0.7);
  feel(sim, 'scared', 1.4);
  if (gap) fx.spawnText(p.x, p.y - 60, tr`Rälsen var på semester`, '#ff8a9a', 24);
  else fx.spawnText(p.x, p.y - 60, tr`Det var hela vagnen`, '#ff8a9a', 24);
}

/** Back to the last lamp, with a cart somebody has nailed together. */
function again(sim: GameSimulation, c: Cart): void {
  const s = c.save;
  const coins = c.purse;
  begin(c, c.at);
  c.s = c.save = s;
  c.leg.things = c.leg.things.filter((o) => o.s + o.w > s - 60);
  c.coins = coins;
  c.parts = Math.min(c.parts, 2);
  c.alt = c.leg.view === 'side' ? heightAt(c.leg, s) : 0;
  c.v = c.leg.speed * 0.6;
  c.hurt = 1.1;
  c.veil = 0.36;
  sim.script.reset();
  resetSlime();
}

function begin(c: Cart, at: number): void {
  Object.assign(c, { at, leg: LEGS[at](), t: 0, s: 0, alt: 0, vy: 0, air: false, duck: 0, stay: 0, aboard: true, onRoof: false, lane: 0, laneX: 0, lost: 0, foes: null, tilt: 0, spin: 0, grade: -1, save: 0, eye: 0, shots: [] });
}

/** Through a door, and everything looks different on the other side. */
function change(sim: GameSimulation, c: Cart): void {
  if (c.veil) return;
  c.veil = 0.001;
  c.swapped = false;
  sfx.sound('cart-door', sim.player.x, 0.9);
}

function nextLeg(sim: GameSimulation, c: Cart): void {
  const v = c.v;
  begin(c, c.at + 1);
  c.v = c.leg.speed ? Math.max(v, c.leg.speed * 0.7) : 0;
  c.tries = 0;
  c.purse = c.coins;
  resetSlime();
  fx.clearAll();
  const p = sim.player;
  if (c.leg.id === 'danger') {
    sim.script.drop();
    sim.script.say('k6-10', 'k6-11', 'k6-12');
    cam.addTrauma(0.5);
  }
  if (c.leg.id === 'drop') {
    sfx.sound('fall-scream', p.x, 0.7);
    feel(sim, 'scared', 3);
    c.spin = 0.9;
  }
  if (c.leg.id === 'wheel') {
    sim.script.drop();
    sfx.sound('glass-break', undefined, 1);
    sfx.sound('ice-crack', undefined, 1);
    sfx.loop('loop-cart-fast', 0);
  }
}

/** What is said, and the lamps that remember how far Vex has come. */
function talk(sim: GameSimulation, c: Cart): void {
  const { id, saves } = c.leg;
  for (const s of saves) {
    if (s <= c.save || c.s < s) continue;
    c.save = s;
    c.purse = c.coins;
    c.tries = 0;
  }
  if (id === 'hill') say(sim, c, 'rail', c.s > 4000, 'k6-08', 'k6-09');
  if (id !== 'bridge') return;
  // Somebody knocks: three, and then two. Kaelen hears it too, and talks about something else.
  for (const at of [1500, 1590, 1680, 1980, 2070]) {
    const key = `knock${at}`;
    if (c.s > at && !c.said.has(key)) {
      c.said.add(key);
      sfx.sound('knock', undefined, 0.85, 0.62);
      cam.addTrauma(0.05);
    }
  }
  if (c.s > 1500 && c.s < 2300) feel(sim, 'wow', 0.3);
  say(sim, c, 'knocks', c.s > 2300, 'k6-13', 'k6-14');
  say(sim, c, 'bend', c.s > 5000, 'k6-15', 'k6-16');
}

// ---------------------------------------------------------------- Company and shooting

/** A cart full of crawlers. They have a steering wheel, which does not help anybody. */
function company(sim: GameSimulation, c: Cart, dt: number): void {
  if (c.leg.id !== 'coaster') return;
  if (!c.foes) {
    if (c.said.has('foes') || c.s < 6100) return;
    c.said.add('foes');
    c.foes = { gap: 520, hp: 9, hurt: 0, gone: 0 };
    sfx.sound('cart-larvae', 0, 1);
    sfx.sound('cart-horn', 0, 0.9);
    feel(sim, 'scared', 1);
    fx.spawnText(W * 0.24, railY() - 190, tr`Sällskap bakifrån. Skjut!`, '#ff9a4a', 24);
  }
  const f = c.foes;
  if (f.hurt > 0) f.hurt -= dt;
  if (f.hp <= 0) {
    f.gone += dt;
    f.gap += 240 * dt;
    return;
  }
  // They come closer all the time, and bump when they are there.
  f.gap = Math.max(118, f.gap - 34 * dt);
  if (f.gap <= 119 && c.hurt <= 0 && c.aboard && !c.air) {
    f.gap = 300;
    hit(sim, c, tr`Påkörd bakifrån`);
    sfx.sound('cart-larvae', 0, 0.8);
  }
}

function harm(sim: GameSimulation, c: Cart, n: number): void {
  const f = c.foes!;
  f.hp -= n;
  f.hurt = 0.16;
  f.gap += 26;
  const x = lead() - f.gap;
  sfx.sound('hit-soft', x, 0.7);
  fx.spawnParticles(x, railY() + c.eye - 70, 10, '#b6e04a', 260, 4, 460);
  if (f.hp > 0) return;
  sfx.sound('splat-big', x, 1);
  sfx.sound('cart-larvae', x, 1);
  sim.freeze(0.08);
  cam.addTrauma(0.4);
  feel(sim, 'triumph', 1.4);
  fx.spawnParticles(x, railY() + c.eye - 60, 50, '#b6e04a', 460, 6, 620);
  fx.spawnText(Math.max(150, x), railY() - 200, tr`De skulle ändå av här`, '#7dff9a', 24);
}

function shoot(sim: GameSimulation, c: Cart, dt: number): void {
  const p = sim.player;
  c.fire -= dt;
  const front = c.leg.view === 'front';
  const pressed = input.consumePress('fire') || input.isHeld('fire');
  if (input.hasManualAim) p.aimAngle = Math.atan2(input.aimY, input.aimX);
  else if (c.foes && c.foes.hp > 0 && !front) p.aimAngle = Math.PI;
  else p.aimAngle = 0;
  if (pressed && c.fire <= 0 && !c.lost && c.leg.speed > 0 && c.shots.length < 40) {
    c.fire = 0.17;
    p.weaponRecoil = 1;
    sfx.playCyberWeapon('pistol', p.x);
    const a = p.aimAngle;
    if (front) c.shots.push({ x: c.laneX, y: 0, vx: 0, vy: 0, t: 0 });
    else c.shots.push({ x: p.x + Math.cos(a) * 26, y: p.y + Math.sin(a) * 26, vx: Math.cos(a) * 1250, vy: Math.sin(a) * 1250, t: 0 });
  }
  if (p.weaponRecoil > 0) p.weaponRecoil = Math.max(0, p.weaponRecoil - dt * 7);
  for (const q of c.shots) {
    q.t += dt;
    if (front) {
      q.y += 2600 * dt;
      for (const o of c.leg.things) {
        const d = o.s - c.s;
        if (o.hp <= 0 || o.gone || d < 0 || Math.abs(d - q.y) > 70 || (o.kind !== 'bats' && Math.abs(o.lane - q.x) > 0.5)) continue;
        q.t = 9;
        wound(sim, c, o);
        break;
      }
      continue;
    }
    q.x += q.vx * dt;
    q.y += q.vy * dt;
    if (c.foes && c.foes.hp > 0 && Math.abs(q.x - (lead() - c.foes.gap)) < 54 && Math.abs(q.y - (railY() + c.eye - 60)) < 74) {
      q.t = 9;
      harm(sim, c, 1);
      continue;
    }
    for (const o of c.leg.things) {
      if (o.hp <= 0 || o.gone) continue;
      const y = screenY(c, heightAt(c.leg, o.s) + (o.kind === 'bat' ? 118 : 26));
      if (Math.abs(screenX(c, o.s) - q.x) > 34 || Math.abs(y - q.y) > 40) continue;
      q.t = 9;
      wound(sim, c, o);
      break;
    }
  }
  if (c.shots.length) c.shots = c.shots.filter((q) => q.t < 0.9 && q.x > -60 && q.x < W + 60);
}

function wound(sim: GameSimulation, c: Cart, o: Thing): void {
  o.hurt = 0.14;
  if (--o.hp <= 0) smash(sim, c, o);
  else sfx.sound('hit-soft', undefined, 0.6);
}

// ---------------------------------------------------------------- The end of the rail

/** The cart and Vex fall next to each other. It lands the way it is turned. */
function fall(sim: GameSimulation, c: Cart, dt: number): void {
  if (c.grade >= 0) {
    c.s += 400 * dt;
    if (c.t > DROP + 1.3 && !c.veil) change(sim, c);
    return;
  }
  c.spin += (input.moveX * 4.6 - c.spin * 0.6) * dt * 2.4 + Math.sin(c.t * 1.7 + 1) * 1.7 * dt;
  c.tilt += c.spin * dt;
  if (c.t < DROP) return;
  const off = Math.abs(Math.atan2(Math.sin(c.tilt), Math.cos(c.tilt)));
  c.grade = off < 0.22 ? 2 : off < 0.7 ? 1 : 0;
  c.tilt = 0;
  const p = sim.player;
  c.aboard = true;
  if (c.grade === 0) hit(sim, c, tr`Upp och ner räknas också`);
  else {
    sfx.sound('cart-land', p.x, 1);
    sfx.sound(c.grade === 2 ? 'perfect' : 'right', p.x, 0.8);
    cam.addTrauma(0.55);
    sprayAround(sim, 26, 360, 3.8);
    fx.spawnShockwave(p.x, p.y + 40, c.grade === 2 ? '#ffd76a' : '#7dff9a', 220);
    fx.spawnText(p.x, p.y - 70, c.grade === 2 ? tr`Rakt ner på rälsen!` : tr`Den står. Nästan.`, c.grade === 2 ? '#ffd76a' : '#7dff9a', 26);
    feel(sim, 'triumph', 1.6);
    if (c.grade === 2) c.coins += 10;
  }
}

/** White, quiet, and one wheel that has not heard yet. */
function wheel(sim: GameSimulation, c: Cart): void {
  if (c.t > 0.4 && !c.said.has('wheel')) {
    c.said.add('wheel');
    sfx.sound('cart-spark', undefined, 0.2);
  }
  say(sim, c, 'again', c.t > 3.6, 'k6-17');
  if (c.t > 4.4) feel(sim, 'joy', 0.5);
  if (c.t > 6 && (input.consumePress('jump') || input.consumePress('fire') || input.consumePress('menuConfirm') || c.t > 11)) {
    c.done = true;
    c.back(true);
  }
}

// ---------------------------------------------------------------- Vex on the screen, and noise

function place(sim: GameSimulation, c: Cart): void {
  const p = sim.player;
  const { id } = c.leg;
  const want = id === 'drop' || c.leg.view === 'front' ? 0 : heightAt(c.leg, c.s + 60);
  c.eye += (want - c.eye) * 0.07;
  if (c.lost > 0) {
    c.ovy -= G * sim.stepTime;
    c.oy += c.ovy * sim.stepTime;
    p.x = lead() + c.lost * 90;
    p.y = Math.min(H + 90, screenY(c, c.oy));
  } else if (c.leg.view === 'front') {
    p.x = W / 2 + c.laneX * W * 0.2;
    p.y = H * 0.7;
  } else if (id === 'drop' && c.grade < 0) {
    p.x = lead() + 150 + Math.sin(c.t * 2) * 18;
    p.y = railY() - 190 + Math.sin(c.t * 1.4) * 26;
  } else if (id === 'wheel') {
    p.x = W * 0.4;
    p.y = railY() - p.r;
  } else if (id === 'station' && !c.aboard) {
    p.x = lead() + c.ox;
    p.y = railY() - c.oy - p.r;
    p.onGround = c.oy <= 0;
  } else if (c.aboard) {
    p.x = lead() - 6;
    p.y = screenY(c, c.alt + SEAT - (SEAT - PUDDLE) * c.duck);
    p.onGround = false;
  } else {
    p.x = lead() + c.ox;
    p.y = screenY(c, c.oy);
  }
  p.vx = c.aboard ? Math.min(140, c.v * 0.2) : c.ovx + (id === 'station' ? 0 : 190);
  p.vy = c.aboard ? (c.air ? c.vy * 0.4 : 0) : -c.ovy;
}

function sparks(c: Cart, n: number): void {
  const y = screenY(c, c.alt) - 2;
  for (const dx of [-32, 30]) fx.spawnParticles(lead() + dx, y, n >> 1, '#ffcf6a', 260, 2.6, 420, false, Math.PI * 1.1, 1, true);
}

function hum(c: Cart): void {
  const rolls = c.leg.speed > 0 && !c.air && !c.lost ? c.v / 480 : 0;
  const slow = c.leg.id === 'bridge' ? 1 : 0;
  sfx.loop('loop-cart-fast', rolls * (1 - slow) * 0.5, 0.8 + rolls * 0.3);
  sfx.loop('loop-cart-slow', rolls * slow * 0.7, 1);
}

export function reshapeCart(shape: StageShape): void {
  openWalls(false);
  setStage(shape);
  openWalls(true);
  fitDeck();
  resetSlime();
  fx.clearAll();
}
