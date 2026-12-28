import { straightDown } from '../dive/Edge';
import { H, SHAFT_L, SHAFT_R, W } from '../../core/Constants';
import { tr } from '../../i18n';
import { input, type ActionName } from '../../input/InputManager';
import type { MoveId } from '../../rpg/Mastery';
import type { Enemy, Platform } from '../../world/Entities';
import type { GameSimulation } from '../GameSimulation';
import { perfectWindow } from '../Swing';
import { GRAVITY } from '../Gravity';
import type { School } from './School';

/** What a lesson can see: the dive it runs in, and what it has written down for itself since Vex was put in place. */
export interface Room {
  sim: GameSimulation;
  s: School;
  floor: number;
  mid: number;
  ledge(x: number, up: number, w: number): Platform;
  dummy(x: number, up: number): Enemy;
  lamp(x: number, up: number): void;
  start(x: number, up: number): void;
}

/** The hands of whoever shows how it is done. */
export interface Show {
  x: number;
  y: number;
  aim: number | null;
  press: Set<ActionName>;
  hold: Set<ActionName>;
}

/** What to press, by the name the key pictures know it under. */
export type Key = 'move' | 'jump' | 'aim' | 'fire' | 'land' | 'catch' | 'dash' | 'grapple' | 'slam' | 'chrono';

export interface Cue {
  text: string;
  key: Key;
  /** What the hand does with it. A short press if nothing else is said, and 'rest' for hands off. */
  how?: 'hold' | 'free' | 'spin' | 'rest';
  /** There is more than one way to do it: the sign shows them in turn. `way`: where the stick goes, in radians. */
  ways?: readonly { text: string; way: number }[];
  /** A second one, together with the first. */
  and?: Key;
  /** The moment has come. While it is learnt slowly everything waits here for the right hand. */
  due?(r: Room): boolean;
  /** The right thing is being done. */
  ask?(r: Room): boolean;
  done(r: Room): boolean;
}

export interface Lesson {
  id: MoveId;
  /** What One says before it slowly, at full speed, and for real. */
  says: readonly [number, number, number];
  build(r: Room): void;
  cues: readonly [Cue, Cue, Cue];
  /** It cannot be done any more from here. */
  lost?(r: Room): boolean;
  show(r: Room, h: Show): void;
  /** What the gym does to make it work out, whichever way Vex comes. */
  ease?(r: Room, dt: number): void;
}

/** Off a ledge. Rolling works, but there is more flow in the other two. */
const OVER = [
  { text: tr`Snett upp: tippa ut`, way: -Math.PI / 3 },
  { text: tr`Snett ner: glid ut`, way: Math.PI / 3 },
];

const pressed = (a: ActionName) => (): boolean => input.peekPress(a) || input.isHeld(a);
const onLedge = (r: Room, i: number): boolean => r.sim.player.onGround && r.sim.player.groundPlat === r.s.ledges[i];
const airborne = (r: Room): boolean => !r.sim.player.onGround;

const hop: Lesson = {
  id: 'hop', says: [17, 18, 19],
  build(r) {
    r.ledge(r.mid + 40, 46, 210);
    r.start(r.mid - 190, 0);
  },
  cues: [
    { text: tr`Rulla mot hyllan`, key: 'move', done: (r) => r.sim.player.x > r.mid - 62 },
    { text: tr`Hoppa!`, key: 'jump', due: (r) => r.sim.player.x > r.mid - 44, ask: pressed('jump'), done: (r) => airborne(r) && r.sim.player.vy < 0 },
    { text: tr`Styr in över kanten`, key: 'move', done: (r) => onLedge(r, 0) },
  ],
  lost: (r) => r.s.step === 2 && r.sim.player.onGround && !onLedge(r, 0),
  show(r, h) {
    const p = r.sim.player;
    h.x = 1;
    if (p.onGround && p.x > r.mid - 40 && p.x < r.mid + 20) h.press.add('jump');
    if (p.vy < 0) h.hold.add('jump');
  },
};

const shoot: Lesson = {
  id: 'shoot', says: [27, 18, 19],
  build(r) {
    r.dummy(r.mid + 150, 190);
    r.start(r.mid - 120, 0);
  },
  cues: [
    { text: tr`Sikta på dockan`, key: 'aim', done: (r) => aimed(r) },
    { text: tr`Skjut!`, key: 'fire', due: () => true, ask: pressed('fire'), done: (r) => r.sim.projectiles.some((q) => q.fromPlayer) },
    { text: tr`Håll kvar siktet`, key: 'aim', done: (r) => r.s.hits >= 3 },
  ],
  show(r, h) {
    const e = r.sim.enemies[0];
    const p = r.sim.player;
    if (!e) return;
    h.aim = Math.atan2(e.y - p.y, e.x - p.x);
    if (r.s.t > 0.5) h.hold.add('fire');
  },
};
function aimed(r: Room): boolean {
  const e = r.sim.enemies[0];
  const p = r.sim.player;
  if (!e) return false;
  const off = Math.atan2(e.y - p.y, e.x - p.x) - p.aimAngle;
  return Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) < 0.22;
}

/** How far it is down to the head, from the lower edge of Vex. */
const overHead = (r: Room): number => {
  const e = r.sim.enemies[0];
  const p = r.sim.player;
  return e ? e.y - e.r - p.y - p.r : 999;
};
const stomp: Lesson = {
  id: 'stomp', says: [29, 18, 19],
  build(r) {
    r.ledge(r.mid - 260, 190, 190);
    // Where a roll at full speed comes down, so nobody sails over it.
    r.dummy(r.mid + 34, 44);
    r.start(r.mid - 190, 190);
  },
  cues: [
    { text: tr`Ut över kanten`, key: 'move', ways: OVER, done: (r) => airborne(r) && r.sim.player.vy > 30 },
    { text: tr`Hopp precis före träffen!`, key: 'jump', due: (r) => r.sim.player.vy > 60 && overHead(r) < 26, ask: pressed('jump'), done: (r) => r.sim.player.jumpBuffer > 0 || r.sim.player.vy < -200 },
    { text: tr`Upp igen!`, key: 'jump', how: 'rest', done: (r) => r.s.bounced >= 2 },
  ],
  // Back on the ledge is no miss, only another go at getting out.
  lost: (r) => r.s.step > 0 && r.sim.player.onGround && r.sim.player.y > r.floor - 90,
  // One kicks the dummy to where Vex comes down. This is about when, and not about where.
  ease(r, dt) {
    const p = r.sim.player;
    const e = r.sim.enemies[0];
    if (!e || p.onGround || p.y > e.y - 30) return;
    const drop = Math.max(0, overHead(r));
    const fall = (-p.vy + Math.sqrt(p.vy * p.vy + 2 * GRAVITY * drop)) / GRAVITY;
    const at = Math.max(r.mid - 60, Math.min(SHAFT_R - 70, p.x + p.vx * fall * 0.7));
    e.x += Math.max(-620 * dt, Math.min(620 * dt, at - e.x));
  },
  show(r, h) {
    const p = r.sim.player;
    const e = r.sim.enemies[0];
    h.x = p.onGround ? 1 : Math.max(-1, Math.min(1, (e.x - p.x - p.vx * 0.12) / 30));
    if (p.onGround) h.y = -0.9;
    if (p.vy > 60 && overHead(r) < 22) h.press.add('jump');
  },
};

const land: Lesson = {
  id: 'land', says: [103, 18, 19],
  build(r) {
    r.ledge(r.mid - 250, r.floor - 118, 170);
    r.start(r.mid - 190, r.floor - 118);
  },
  cues: [
    { text: tr`Ut över kanten`, key: 'move', ways: OVER, done: airborne },
    { text: tr`UPP, strax före marken`, key: 'land', due: (r) => r.sim.ahead.height > 1 && r.sim.ahead.left < 0.24, ask: () => input.moveY < -0.5, done: (r) => r.sim.hands.up < 1 },
    { text: tr`NER när du tar i!`, key: 'catch', due: (r) => r.sim.player.judge > 0 || r.sim.ahead.left < 0.016, ask: () => input.moveY > 0.34, done: (r) => r.s.landed > 0 },
  ],
  lost: (r) => r.s.landed < 0,
  show(r, h) {
    const p = r.sim.player;
    const { ahead, hands } = r.sim;
    if (p.onGround && p.judge <= 0) {
      h.x = r.s.t > 0.3 && p.y < r.floor - 200 ? 1 : 0;
      h.y = h.x * 0.9;
    }
    else if (ahead.left < 0.02 || p.judge > 0) h.y = 1;
    else if (ahead.left < 0.22 || hands.up < 0.1) h.y = -1;
  },
};

/** The same as a landing, but the floor must not find out. */
const quiet: Lesson = {
  id: 'quiet', says: [1012, 18, 19],
  build(r) {
    r.ledge(r.mid - 250, r.floor - 118, 170);
    const thin = r.ledge(r.mid - 70, 74, 280);
    thin.type = 'crumble';
    thin.crumbleTimer = 0.45;
    r.start(r.mid - 190, r.floor - 118);
  },
  cues: [
    { text: tr`Ut över den spruckna hyllan`, key: 'move', ways: OVER, done: airborne },
    { text: tr`UPP, i sista stund`, key: 'land', due: land.cues[1].due, ask: land.cues[1].ask, done: land.cues[1].done },
    { text: tr`NER, exakt när du tar i!`, key: 'catch', due: land.cues[2].due, ask: land.cues[2].ask, done: (r) => (!!r.s.ledges[1].hushed || r.s.help) && r.s.landed > 0 },
  ],
  lost: (r) => r.s.landed < 0 || (r.s.landed > 0 && !r.s.ledges[1].hushed && !r.s.help) || r.s.ledges[1].broken,
  show: land.show,
};

const dash: Lesson = {
  id: 'dash', says: [203, 18, 19],
  build(r) {
    r.ledge(r.mid - 260, 120, 160);
    r.ledge(r.mid + 128, 120, 150);
    r.start(r.mid - 225, 120);
  },
  cues: [
    { text: tr`Full fart mot kanten`, key: 'move', done: (r) => r.sim.player.x > r.mid - 128 },
    { text: tr`Hoppa!`, key: 'jump', due: (r) => r.sim.player.x > r.mid - 108, ask: pressed('jump'), done: (r) => airborne(r) && r.sim.player.vy < 0 },
    { text: tr`Dasha i toppen!`, key: 'dash', due: (r) => airborne(r) && r.sim.player.vy > -60 && r.s.dashed === 0, ask: pressed('dash'), done: (r) => r.s.dashed > 0 && onLedge(r, 1) },
  ],
  lost: (r) => r.s.step > 0 && r.sim.player.y > r.floor - 90,
  show(r, h) {
    const p = r.sim.player;
    h.x = 1;
    if (p.onGround && p.x > r.mid - 108 && p.x < r.mid) h.press.add('jump');
    if (p.vy < 0) h.hold.add('jump');
    if (!p.onGround && p.vy > -40 && !r.s.dashed) h.press.add('dash');
  },
};

const rope: Lesson = {
  id: 'rope', says: [302, 18, 19],
  build(r) {
    r.ledge(r.mid - 270, 140, 130);
    // A golden throw goes far, so there is a lot of floor on the other side.
    r.ledge(r.mid + 150, 140, Math.min(400, SHAFT_R - r.mid - 150));
    r.lamp(r.mid - 14, Math.min(360, r.floor - 110));
    r.start(r.mid - 235, 140);
  },
  cues: [
    { text: tr`Hoppa ut i tomma intet`, key: 'jump', due: (r) => r.sim.player.x > r.mid - 158, ask: pressed('jump'), done: (r) => airborne(r) },
    { text: tr`Kasta linan, och håll kvar!`, key: 'grapple', how: 'hold', due: (r) => airborne(r) && r.sim.player.vy > -40, ask: pressed('grapple'), done: (r) => r.sim.player.grappleActive },
    { text: tr`Släpp när ringen blir guld!`, key: 'grapple', how: 'free', due: (r) => golden(r), ask: () => !input.isHeld('grapple'), done: (r) => r.s.released === 2 && onLedge(r, 1) },
  ],
  lost: (r) => r.s.step > 0 && r.sim.player.y > r.floor - 60,
  show(r, h) {
    const p = r.sim.player;
    h.x = r.s.released && p.x > r.mid + 170 ? -1 : 1;
    if (p.onGround && p.x > r.mid - 156 && p.x < r.mid) h.press.add('jump');
    if (airborne(r) && !r.s.released && !p.grappleActive && p.vy > -40) h.press.add('grapple');
    if ((p.grappleActive || h.press.has('grapple')) && !golden(r)) h.hold.add('grapple');
  },
};
const golden = (r: Room): boolean => {
  const p = r.sim.player;
  return p.grappleActive && p.vx > 0 && p.x > p.grappleX && perfectWindow(p, r.sim.stats.perks.ease);
};

/** Two lines, and nothing under the feet in between. */
const rope3: Lesson = {
  id: 'rope3', says: [1110, 18, 19],
  build(r) {
    r.ledge(r.mid - 300, 140, 130);
    r.lamp(r.mid - 30, Math.min(350, r.floor - 120));
    r.lamp(Math.min(r.mid + 250, SHAFT_R - 70), Math.min(430, r.floor - 90));
    r.start(r.mid - 265, 140);
  },
  cues: [
    { text: tr`Hoppa ut och kasta linan`, key: 'grapple', how: 'hold', and: 'jump', due: (r) => airborne(r) && r.sim.player.vy > -40, ask: pressed('grapple'), done: (r) => r.sim.player.grappleActive },
    { text: tr`Släpp på väg uppåt`, key: 'grapple', how: 'free', due: (r) => golden(r) || rising(r), ask: () => !input.isHeld('grapple'), done: (r) => r.s.released > 0 && r.sim.player.x > r.mid - 34 },
    { text: tr`Kasta igen, genast!`, key: 'grapple', how: 'hold', due: (r) => airborne(r) && !r.sim.player.grappleActive && r.sim.player.lineRest < 0.42, ask: () => input.peekPress('grapple'), done: (r) => r.s.snapped > 0 && r.sim.player.grappleActive && r.sim.player.grappleX > r.mid },
  ],
  // Let go too soon, or back on the same line: neither of them leads anywhere.
  lost: (r) => (r.s.step > 0 && r.sim.player.y > r.floor - 60) || (r.s.released > 0 && (r.s.step === 1 || (r.sim.player.lineRest < 0.1 && !r.s.snapped) || (r.sim.player.grappleActive && r.sim.player.grappleX < r.mid))),
  show(r, h) {
    const p = r.sim.player;
    h.x = 1;
    if (p.onGround && p.x > r.mid - 188 && p.x < r.mid) h.press.add('jump');
    if (p.vy < 0) h.hold.add('jump');
    if (airborne(r) && !p.grappleActive && p.vy > -40 && !r.s.released) h.press.add('grapple');
    if (r.s.released && !r.s.snapped && p.lineRest < 0.45) h.press.add('grapple');
    if ((p.grappleActive || h.press.has('grapple')) && (r.s.snapped || !(golden(r) || rising(r)))) h.hold.add('grapple');
  },
};
/** Past the lamp and on the way up: that is good enough to let go. */
const rising = (r: Room): boolean => {
  const p = r.sim.player;
  return p.grappleActive && p.x > p.grappleX + 24 && p.vx > 120 && p.vy < -120;
};

const flip: Lesson = {
  id: 'flip', says: [313, 18, 19],
  build(r) {
    r.ledge(r.mid - 250, 170, 170);
    r.start(r.mid - 200, 170);
  },
  cues: [
    { text: tr`Hoppa ut från kanten`, key: 'jump', due: (r) => r.sim.player.x > r.mid - 100, ask: pressed('jump'), done: (r) => airborne(r) && r.sim.player.vy < 0 },
    { text: tr`Hopp en gång till: volt!`, key: 'jump', due: (r) => airborne(r) && r.sim.player.vy > -70, ask: () => input.peekPress('jump'), done: (r) => r.s.flips > 0 },
    { text: tr`Rör ingenting. Landa.`, key: 'move', how: 'rest', done: (r) => r.s.flips > 0 && r.sim.player.onGround && r.sim.player.stance !== 'faceplant' },
  ],
  lost: (r) => r.sim.player.onGround && r.sim.player.y > r.floor - 60 && (r.s.flips === 0 || r.sim.player.stance === 'faceplant'),
  show(r, h) {
    const p = r.sim.player;
    if (p.onGround) h.x = 1;
    if (p.onGround && p.x > r.mid - 100 && p.x < r.mid - 40) h.press.add('jump');
    if (p.vy < -160) h.hold.add('jump');
    if (airborne(r) && p.vy > -70 && !r.s.flips) h.press.add('jump');
  },
};

const pound: Lesson = {
  id: 'pound', says: [402, 18, 19],
  build(r) {
    r.ledge(r.mid - 250, 220, 180);
    r.sim.worldProps.push({ type: 'crate', x: r.mid + 10, y: r.floor - 22, plat: null, broken: false, fuse: 0, lit: false });
    r.start(r.mid - 190, 220);
  },
  cues: [
    { text: tr`Hoppa ut över lådan`, key: 'jump', due: (r) => r.sim.player.x > r.mid - 92, ask: pressed('jump'), done: (r) => airborne(r) && r.sim.player.vy < 0 },
    { text: tr`Håll rakt ner!`, key: 'slam', how: 'hold', due: (r) => airborne(r) && r.sim.player.vy > -30 && r.sim.player.x > r.mid - 34, ask: () => pressed('slam')() || straightDown(), done: (r) => r.sim.player.meteorSlamActive },
    { text: tr`Sitt.`, key: 'slam', how: 'rest', done: (r) => r.sim.player.onGround && r.sim.player.y > r.floor - 60 },
  ],
  lost: (r) => r.s.step > 0 && r.s.step < 2 && r.sim.player.onGround,
  show(r, h) {
    const p = r.sim.player;
    if (p.onGround && p.y < r.floor - 100) h.x = 1;
    else if (!p.meteorSlamActive) h.x = p.x < r.mid - 10 ? 1 : 0;
    if (p.onGround && p.x > r.mid - 92 && p.x < r.mid - 40 && p.y < r.floor - 100) h.press.add('jump');
    if (p.vy < 0) h.hold.add('jump');
    if (airborne(r) && p.vy > -30 && p.x > r.mid - 34) h.press.add('slam');
  },
};

const wall: Lesson = {
  id: 'wall', says: [604, 18, 19],
  build(r) {
    r.ledge(SHAFT_R - 330, 118, 170);
    r.start(SHAFT_R - 130, 0);
  },
  cues: [
    { text: tr`Hoppa mot väggen`, key: 'jump', due: (r) => r.sim.player.x > SHAFT_R - 96, ask: pressed('jump'), done: (r) => airborne(r) && r.sim.player.vy < 0 },
    { text: tr`Hopp när du tar i väggen!`, key: 'jump', due: (r) => airborne(r) && r.sim.player.wallTouchTimer > 0, ask: () => input.peekPress('jump'), done: (r) => r.s.kicked > 0 },
    { text: tr`Styr in över hyllan`, key: 'move', done: (r) => onLedge(r, 0) },
  ],
  lost: (r) => r.s.step > 0 && r.sim.player.onGround && !onLedge(r, 0),
  show(r, h) {
    const p = r.sim.player;
    h.x = r.s.kicked ? (p.x > SHAFT_R - 230 ? -1 : 0) : 1;
    if (p.onGround && !r.s.kicked && p.x > SHAFT_R - 96) h.press.add('jump');
    if (p.vy < 0 && p.wallTouchTimer <= 0) h.hold.add('jump');
    if (airborne(r) && p.wallTouchTimer > 0 && !r.s.kicked) h.press.add('jump');
  },
};

const parry: Lesson = {
  id: 'parry', says: [707, 18, 19],
  build(r) {
    r.dummy(Math.min(W - 90, r.mid + 230), 60);
    r.start(r.mid - 170, 0);
  },
  cues: [
    { text: tr`Vänta. Den skjuter.`, key: 'move', how: 'rest', done: (r) => r.sim.projectiles.some((q) => !q.fromPlayer) },
    { text: tr`Parera när skottet är nära!`, key: 'chrono', due: (r) => shotAt(r) < 112, ask: pressed('chrono'), done: (r) => r.s.parried > 0 },
    { text: tr`Retur till avsändaren`, key: 'chrono', how: 'rest', done: (r) => r.s.hits > 0 },
  ],
  lost: (r) => r.s.t > 1.6 && r.s.parried === 0 && r.s.fired > 0 && !r.sim.projectiles.length,
  show(r, h) {
    if (shotAt(r) < 108) h.press.add('chrono');
  },
};
/** Where the grate hangs. */
const GRATE = 30;
const puddle: Lesson = {
  id: 'puddle', says: [1002, 18, 19],
  build(r) {
    r.sim.rooms.dividers.push({ x: r.mid + GRATE, y: r.floor - 330, h: 304, half: 13, kind: 'door', low: true });
    r.start(r.mid - 200, 0);
  },
  cues: [
    { text: tr`Rulla mot gallret`, key: 'move', done: (r) => r.sim.player.x > r.mid - 96 },
    { text: tr`NER, och dash!`, key: 'dash', and: 'catch', due: (r) => r.sim.player.x > r.mid - 84, ask: () => input.moveY > 0.5 && (input.peekPress('dash') || input.isHeld('dash')), done: (r) => r.sim.player.puddle > 0 },
    { text: tr`Rinn under, åt höger`, key: 'move', done: (r) => r.sim.player.x > r.mid + GRATE + 44 },
  ],
  lost: (r) => r.s.step === 2 && r.sim.player.puddle <= 0 && r.sim.player.x < r.mid + GRATE + 44,
  show(r, h) {
    const p = r.sim.player;
    h.x = 1;
    if (p.x > r.mid - 84 && p.puddle <= 0 && p.x < r.mid) {
      h.y = 1;
      h.press.add('dash');
    }
  },
};

const whirl: Lesson = {
  id: 'whirl', says: [1107, 18, 19],
  build(r) {
    r.dummy(r.mid + 170, 150);
    r.dummy(r.mid - 170, 150);
    r.start(r.mid, 0);
  },
  cues: [
    { text: tr`Hoppa rakt upp`, key: 'jump', due: () => true, ask: pressed('jump'), done: (r) => airborne(r) && r.sim.player.vy < 0 },
    { text: tr`Snurra siktet ett varv!`, key: 'aim', how: 'spin', due: (r) => airborne(r) && r.sim.player.vy > -90, ask: () => input.peekPress('whirl'), done: (r) => r.sim.player.ring > 0 },
    { text: tr`Må illa.`, key: 'aim', how: 'rest', done: (r) => r.s.hits >= 2 },
  ],
  lost: (r) => r.s.step === 1 && r.sim.player.onGround,
  show(r, h) {
    const p = r.sim.player;
    if (p.onGround && r.s.t > 0.3 && r.s.step === 0) h.press.add('jump');
    if (p.vy < 0) h.hold.add('jump');
    if (airborne(r) && p.vy > -90 && p.ring <= 0 && !r.s.hits) h.press.add('whirl');
  },
};

function shotAt(r: Room): number {
  const q = r.sim.projectiles.find((o) => !o.fromPlayer);
  const p = r.sim.player;
  return q ? Math.hypot(q.x - p.x, q.y - p.y) : Infinity;
}

export const LESSONS: Record<MoveId, Lesson> = { hop, shoot, stomp, land, dash, rope, flip, pound, wall, parry, puddle, whirl, quiet, rope3 };
/** The ground of the gym, seen from above: as low as it can be without the thumbs in front of it. */
export const gymFloor = (clear: number): number => Math.round(Math.min(clear - 56, H * 0.86));
export { SHAFT_L };
