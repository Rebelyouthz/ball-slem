import { assisted } from '../Assistance';
import { ringPain } from './Rings';
import { powerGains } from './Powers';
import { cardLanding } from './Cards';
import { trinketLanding } from './Trinkets';
import { note } from './Temper';
import { feat } from '../../rpg/Emblems';
import { can, didMove, schooled } from '../../rpg/Mastery';
import { tellSchool } from '../school/School';
import { freeSeconds } from '../../rpg/Variants';
import { bus } from '../../core/EventBus';
import { feedback, landingTip, landingName } from '../../audio/Lines';
import { leadTime, GUIDED_SPEED, DOWN_CALL, SLOW_AT, contactHands } from '../Landing';
import { groundOf } from './Collide';
import { post } from './Letters';
import { slimeware } from '../../slimeware/SlimewareSystem';
import { landHeart } from './Combinations';
import { sfx } from '../../audio/AudioEngine';
import { fx } from '../../core/ParticlePool';
import { tr } from '../../i18n';
import { input } from '../../input/InputManager';
import { cam } from '../../rendering/Camera2D';
import { rpg } from '../../rpg/Progression';
import { HP } from '../../rpg/Vitality';
import { coach } from '../../ui/TutorialCoach';
import { onPatch } from '../../world/Ground';
import type { Platform } from '../../world/Entities';
import type { GameSimulation } from '../GameSimulation';
import { throwUp } from './HeadBounce';
import { fallTime, weight } from '../Gravity';
import { crashShare, DROP, dropDanger, heightOf, judgeLanding, LATE, rankOf, type Verdict } from '../Landing';
import { STANCE_OF, STANCES, type StanceId } from '../../rendering/vex/Stances';
import { saveStore } from '../../rpg/SaveStore';
import { damagePlayer } from './Damage';
import { RUN_TOP } from './Motion';
import { feel, impulseSquish, trick } from './Moves';
import { addFever, checkComboMilestones } from './Rewards';
import { burstRing, jumpStrands, sprayDown } from './Slime';
import type { Stats } from './Types';

/** A stomp is meant to hit the ground, so it may come from higher up. */
const STOMP_REACH = 1.5;
const ANCHOR_REACH = 2.4;
/** The ball saves a miss from this much further than the limit. */
const BALL_REACH = 1.55;
/** So close to the ground, in seconds, everything the hands do is meant for the landing. */
const CLOSE = 0.66;
/** Long falls that are landed whole before the help steps back. */
export const LEARNED = 6;

/** How many times shorter a fall counts, for whoever comes down with a stomp. */
function stompReach(sim: GameSimulation): number {
  return !sim.player.meteorSlamActive ? 1 : sim.stats.perks.mode.fall === 'fm_anchor' ? ANCHOR_REACH : STOMP_REACH;
}

/** Where Vex is about to come down, how soon, and from how high. Kept up to date for everything that asks. */
function lookDown(sim: GameSimulation): void {
  const { ahead, player: p } = sim;
  ahead.floor = null;
  ahead.left = Infinity;
  ahead.height = 0;
  if (p.onGround || p.vy <= 0 || p.drop <= 0) return;
  let floor: Platform | null = null;
  for (const o of sim.platforms) {
    if (o.broken || o.slack || o.y < p.y || p.x < o.x - p.r || p.x > o.x + o.w + p.r) continue;
    if (!floor || o.y < floor.y) floor = o;
  }
  if (!floor) return;
  const gap = Math.max(0, floor.y - p.y - p.r);
  ahead.floor = floor;
  ahead.left = fallTime(gap, p.vy, Math.max(p.vy, weight.speed));
  // These take any fall by themselves.
  if (floor.type === 'arena' || floor.type === 'bounce' || floor.type === 'moss' || (floor.patch?.kind === 'water' && onPatch(floor, p.x, 0))) return;
  ahead.height = heightOf((p.drop + gap) / stompReach(sim), sim.stats.perks.fallReach);
}

/** The ground is near and Vex comes from far up: this one has to be landed. */
export const mustLand = (sim: GameSimulation): boolean => sim.ahead.height > 1 && sim.ahead.left < CLOSE;

/** Follows the hands on the way down. `pressed`: the jump button went down just now. */
export function feelHands(sim: GameSimulation, dt: number, pressed: boolean): void {
  const p = sim.player;
  const { hands } = sim;
  const before = hands.serial;
  // On the ground a second press changes nothing any more.
  hands.feel(dt, input.moveY, input.activelyAiming && input.aimY < -0.6, pressed && !(p.judge > 0 && hands.button < 1));
  if (before === hands.serial || !(mustLand(sim) || p.judge > 0)) return;
  // Every half of the move is felt in the body and heard at once, whatever comes of it.
  const caught = hands.down === 0;
  impulseSquish(sim, caught ? 1.16 : 0.74, caught ? 0.86 : 1.34);
  sfx.playSquish(caught ? 1.15 : 1.9, 0.2, p.x);
  input.rumble(0.1, 0.3, 30);
  if (p.judge <= 0) feel(sim, caught ? 'grit' : 'focus', 0.4);
  fx.spawnParticles(p.x, p.y + (caught ? p.r : -p.r), 5, caught ? '#ffbe3b' : '#d9fff0', 150, 2.6, 60, false, caught ? Math.PI / 2 : -Math.PI / 2, 0.9, true);
}

export function guidedFall(sim:GameSimulation):boolean {
  const d=saveStore.data;
  return !assisted(sim) && !schooled('land') && !sim.isDailyRun && !sim.race && !sim.side && !sim.home && !sim.arena &&
    d.settings.tutorialEnabled && (d.guidedFalls ?? Math.min(3,d.landed))<3;
}

/** Give the thumb time to react. Never call down if up was missed or both sticks already caught it. */
function callLanding(sim:GameSimulation):void {
  const {ahead,hands,player}=sim;
  if(ahead.height<=1 || player.meteorSlamActive || hands.done || hands.both<1)return;
  const lead=leadTime(ahead.height);
  if(ahead.left>lead)return;
  if(sim.fallCue==='ready' && ahead.left>.19){
    sim.fallCue='up';
    if(hands.up>lead)void sfx.speak('up');
  }
  if(sim.fallCue!=='down' && hands.up<=lead && ahead.left<=DOWN_CALL && ahead.left>.034){
    sim.fallCue='down';
    void sfx.speak('down');
  }
}

/** The first long falls go slower near the ground, for Vex too, so there is time to see what to do. */
export function lessonPace(sim: GameSimulation, dt: number): number {
  const guided=guidedFall(sim);
  const wants = sim.ahead.height > 1 && sim.ahead.left < SLOW_AT && (guided || (saveStore.data.landed < 3 && !schooled('land') && saveStore.data.settings.tutorialEnabled));
  const slow=guided ? GUIDED_SPEED : .5;
  sim.lesson += ((wants || (sim.player.judge > 0 && sim.lesson < 0.8) ? slow : 1) - sim.lesson) * Math.min(1, dt * 14);
  return sim.lesson > 0.99 ? 1 : sim.lesson;
}

/** Keeps count of how far Vex has dropped since something last caught the fall, and shows when it gets dangerous. */
export function countDrop(sim: GameSimulation, dt: number): void {
  const p = sim.player;
  const caught =
    p.onGround || p.grappleActive || p.wallStick !== 0 || p.vy < DROP.calm || (p.dashTimer > 0 && Math.sin(p.dashAngle) < 0.6);
  // Whoever is on the way to a boss falls for as long as it takes, and lands on their feet.
  if (caught || sim.arena || sim.side || sim.checkpointPhase === 'active_bridge') {
    if(p.judge<=0) sim.fallCue='ready';
    p.drop = 0;
    return lookDown(sim);
  }
  const reach = sim.stats.perks.fallReach;
  const before = dropDanger(p.drop, reach);
  p.drop += p.vy * dt;
  lookDown(sim);
  if(guidedFall(sim)) callLanding(sim);
  const danger = dropDanger(p.drop, reach);
  if (danger <= 0) return;
  if (before <= 0) sfx.playFall(p.x);
  if (before < 1 && danger >= 1) {
    feel(sim, 'scared', 1.2);
    cam.kickZoom(1.035);
    input.rumble(0.15, 0.4, 90);
    if(!assisted(sim) && !guidedFall(sim) && !saveStore.data.guidedFalls)coach.tryTrigger('tut_shaft_landing');
  }
  cam.tremble(danger * 0.15);
  if (Math.random() < danger * 46 * dt) {
    const side = (Math.random() - 0.5) * 2;
    fx.spawnParticles(p.x + side * p.r * 1.1, p.y - p.r * 0.3, 1, danger >= 1 ? '#ff5a78' : '#ffbe3b', 70, 2.6, -260, false, -Math.PI / 2, 0.5, true);
  }
}

/** The ground is so close that a press is for the landing, and not for a jump in the air. */
export function groundBelow(sim: GameSimulation): boolean {
  return sim.ahead.height > 1 && sim.ahead.left <= sim.player.jumpBuffer + 0.03;
}

/**
 * Vex comes down on a ledge. Returns true if it was far enough to have to be landed. The verdict falls
 * at once when the hands are done, or a moment later, so catching the ground a hair late still counts.
 */
export function touchDown(sim: GameSimulation, pl: Platform, y: number, stats: Stats): boolean {
  const p = sim.player;
  const { fallReach } = stats.perks;
  const drop = p.drop / stompReach(sim);
  p.drop = 0;
  if (drop <= DROP.soft * fallReach || pl.type === 'arena') return false;
  if (pl.type === 'moss' && sim.hands.up > 1) {
    // Moss takes it all. Whoever times it anyway gets paid for that.
    sfx.playSquish(0.7, 0.4, p.x);
    fx.spawnParticles(p.x, y, 16, '#a7fff0', 190, 3.4, 60, false, -Math.PI / 2, 2.6, true);
    strike(sim, 'squat');
    return false;
  }
  p.jumpBuffer = 0;
  p.judgedDown = assisted(sim) && input.moveY > .35;
  p.judged = drop;
  p.judgedAt = y;
  p.judgedSlam = p.meteorSlamActive;
  p.judgedMoss = pl.type === 'moss';
  if (p.judgedMoss) feat('ml-famn');
  p.judge = LATE;
  impulseSquish(sim, 1.6, 0.5);
  return true;
}

/** The moment between hitting the ground and knowing how it went. */
export function awaitLanding(sim: GameSimulation, dt: number, stats: Stats): void {
  const p = sim.player;
  if (p.judge <= 0) return;
  p.judge -= dt;
  p.jumpBuffer = 0;
  const { hands } = sim;
  if (p.judge > 0 && !hands.done) return;
  const since = LATE - Math.max(0, p.judge);
  p.judge = 0;
  const seen = contactHands(hands, since);
  hands.clear();
  const height = heightOf(p.judged, stats.perks.fallReach);
  const verdict = judgeLanding(seen, height, stats.landWindow);
  if (assisted(sim) && (p.judgedDown || input.moveY > .35) && rankOf(verdict.grade) < rankOf('good')) {
    verdict.grade = 'good';
    verdict.pain = 0;
    verdict.spring = false;
    verdict.slip = 'none';
  }
  if (p.judgedMoss) {
    verdict.pain = 0;
    if (rankOf(verdict.grade) < rankOf('good')) verdict.grade = 'good';
  }
  const y = p.judgedAt;
  const report=guidedFall(sim) && !p.judgedMoss && !p.judgedSlam;
  sim.fallCue='ready';
  tellSchool(sim, rankOf(verdict.grade) >= rankOf('good') ? 'land' : 'crash');
  if (rankOf(verdict.grade) >= rankOf('good')) {
    didMove(sim, 'land');
    landWhole(sim, y, verdict, p.judged, stats);
  }
  else if (p.bags > 0 && verdict.pain > 0.3) popBag(sim, y);
  else if (stats.perks.mode.fall === 'fm_ball' && height <= BALL_REACH && !p.judgedSlam) ballOff(sim, y, verdict, stats);
  else landHurt(sim, y, verdict, stats);
  if(report && sim.mode==='playing' && !sim.burst) {
    const d=saveStore.data;
    const take=(d.guidedFalls??0)+1;
    d.guidedFalls=take;
    saveStore.save();
    const tip = landingTip(verdict.slip);
    bus.emit('comms:show',{speaker:'Dr Kaelen · '+take+'/3',avatar:'KA',text:feedback[tip],dur:3.6,tip});
  }
}

/** Starts the acting that goes with a landing. Never the same faces twice in a row. */
export function strike(sim: GameSimulation, id: StanceId): void {
  const p = sim.player;
  const { faces } = STANCES[id];
  p.stance = id;
  p.stanceT = 0;
  p.stanceDir = Math.abs(p.vx) > 30 ? Math.sign(p.vx) : p.facing;
  p.stanceFace = (p.stanceFace + 1 + Math.floor(Math.random() * (faces.length - 1))) % faces.length;
}

/** One step of the acting. It ends as soon as Vex has somewhere to be. */
export function actStance(sim: GameSimulation, dt: number): void {
  const p = sim.player;
  if (!p.stance) return;
  const s = STANCES[p.stance];
  p.stanceT += dt / s.time;
  const faces = s.faces[p.stanceFace % s.faces.length];
  if (p.stanceT >= 1 || !p.onGround || p.dashTimer > 0 || (Math.abs(p.vx) > 190 && p.stanceT > 0.16)) {
    // The last face stays for a moment, wherever Vex is off to.
    if (p.hurtAnim <= 0) feel(sim, faces[faces.length - 1], 0.45);
    p.stance = null;
    return;
  }
  // The first face is only the hit itself.
  const at = p.stanceT < 0.24 ? 0 : faces.length > 2 && p.stanceT < 0.6 ? 1 : faces.length - 1;
  feel(sim, faces[at], 0.2);
}

/** Up out of a landing with both sticks up. */
export function springUp(sim: GameSimulation, stats: Stats): void {
  const p = sim.player;
  if (!p.spring) return;
  throwUp(sim, stats.jumpVel * (p.spring === 3 ? 1.46 : 1.26) * stats.perks.spring);
  p.spring = 0;
  p.onGround = false;
  p.groundPlat = null;
  p.coyoteTimer = 0;
  p.airLeft = stats.airJumps;
  p.stance = null;
  trick(sim, 'bounce', true);
  impulseSquish(sim, 0.6, 1.56);
  jumpStrands(sim, null);
  sprayDown(sim, 16, 300);
  sfx.playJump(1.5, p.x);
  fx.spawnText(p.x, p.y - 58, tr`Superhopp`, '#ff7ad9', 19);
}

interface Prize {
  color: string;
  plasma: number;
  fever: number;
  /** Points per metre. */
  score: number;
  freeze: number;
  slow: number;
  kick: number;
  zoom: number;
  ring: number;
  sparks: number;
  combo: number;
  heal: number;
  /** Times the running speed when Vex rolls on. */
  speed: number;
  size: number;
}

/** What a landing without harm gives and how much of the screen it gets. */
const PRIZES: Record<'good' | 'great' | 'perfect' | 'amazing', Prize> = {
  good: { color: '#2ef79f', plasma: 10, fever: 6, score: 10, freeze: 0.025, slow: 0, kick: 7, zoom: 1.02, ring: 92, sparks: 8, combo: 0, heal: 0, speed: 1.1, size: 17 },
  great: { color: '#5fd9f5', plasma: 18, fever: 10, score: 16, freeze: 0.045, slow: 0.08, kick: 9, zoom: 1.035, ring: 118, sparks: 13, combo: 0, heal: 0, speed: 1.2, size: 19 },
  perfect: { color: '#ffbe3b', plasma: 28, fever: 18, score: 26, freeze: 0.085, slow: 0.22, kick: 13, zoom: 1.07, ring: 156, sparks: 22, combo: 1, heal: HP.landing, speed: 1.35, size: 23 },
  amazing: { color: '#ff7ad9', plasma: 45, fever: 28, score: 42, freeze: 0.13, slow: 0.4, kick: 17, zoom: 1.11, ring: 196, sparks: 34, combo: 2, heal: HP.landing * 2, speed: 1.5, size: 27 },
};

/** What to do better next time. */
function advice(v: Verdict): string {
  switch (v.slip) {
    case 'early':
      return tr`Lite för tidigt`;
    case 'late':
      return tr`Lite för sent`;
    case 'uncaught':
      return tr`Fånga marken: ner!`;
    case 'button':
      return tr`Knappen räddar bara hälften`;
    case 'untried':
      return tr`Upp och ner med spaken`;
    default:
      return '';
  }
}

/** Not a scratch. The better it was, the longer the world holds its breath. */
function landWhole(sim: GameSimulation, y: number, v: Verdict, drop: number, stats: Stats): void {
  const p = sim.player;
  const prize = PRIZES[v.grade as keyof typeof PRIZES];
  const { color } = prize;
  const top = rankOf(v.grade) >= rankOf('perfect');
  if (top) sim.chains.arm(sim);
  if (top && rpg.hasSkill('v11')) {
    sim.mutations.freeParryUntil = sim.time + freeSeconds(rpg.variant('v11'));
    fx.spawnText(p.x, y + 23, tr`Gratis parering`, '#ffe88b', 15);
  }
  if (top && slimeware.equipped.core==='core_stitch' && sim.time>=sim.gear.stitchAt) {
    sim.gear.stitchAt=sim.time+4;
    slimeware.coolOverheat(12);
    fx.spawnShockwave(p.x,p.y,'#72cffd',94);
  }
  if (top) slimeware.coolOverheat(sim.mutations.cool(sim.time));
  const metres = Math.round(drop / 26);
  const runs = Math.abs(input.moveX) > 0.4;
  p.invulnTimer = Math.max(p.invulnTimer, top ? 0.3 : 0.16);
  if (runs) p.vx = Math.sign(input.moveX) * Math.max(Math.abs(p.vx), stats.moveSpeed * RUN_TOP * prize.speed);
  else p.vx *= 0.25;
  if (top && can(sim, 'quiet')) hush(sim, y);
  strike(sim, STANCE_OF[v.grade]);
  if (v.spring) p.spring = top ? 3 : 2;
  else if (runs) trick(sim, 'roll', top);
  impulseSquish(sim, top ? 1.85 : 1.6, top ? 0.36 : 0.48);
  rpg.addPlasma(prize.plasma);
  addFever(sim, prize.fever);
  sim.score += metres * prize.score;
  sim.landings++;
  sim.watch.landed(sim, v.grade, metres, top);
  if (top) note(sim, 'perfect', 0.7);
  if (top) trinketLanding(sim);
  if (top) cardLanding(sim);
  if (top) powerGains(sim, 'landing');
  landHeart(sim);
  sim.botched = 0;
  sim.gear.stunt(sim,'land');
  post(sim, 'land');
  if (saveStore.data.landed < 999) saveStore.data.landed++;
  if (rpg.hasSkill('v7')) rpg.heal(4);
  if (prize.heal) rpg.heal(prize.heal);
  // Natural healing is applied first. A full jar waits for a landing that needs it.
  if (top && sim.tank.jamHP && rpg.hp < rpg.maxHp && sim.mutations.jamZone !== sim.zoneIdx) {
    sim.mutations.jamZone = sim.zoneIdx;
    const before = rpg.hp;
    rpg.heal(sim.tank.jamHP);
    fx.spawnText(p.x, p.y - 54, `+${Math.ceil(rpg.hp - before)} HP`, '#8bffbf', 16);
    fx.spawnParticles(p.x, p.y, 10, '#8bffbf', 160, 4, 280, false, -Math.PI / 2, 1.8);
  }
  if (prize.combo) {
    sim.combo += prize.combo;
    sim.maxCombo = Math.max(sim.maxCombo, sim.combo);
    checkComboMilestones(sim);
  }
  if (sim.combo > 0) sim.comboTimer = stats.comboDur;
  sim.freeze(prize.freeze);
  if (prize.slow) sim.slowMoTimer = Math.max(sim.slowMoTimer, prize.slow);
  if (top) {
    cam.triggerShockwave(p.x, y);
    cam.chroma = Math.max(cam.chroma, v.grade === 'amazing' ? 0.7 : 0.45);
    fx.spawnShockwave(p.x, y, '#ffffff', prize.ring * 0.55, 0.2);
    // Dust thrown out along the floor, both ways.
    for (const side of [0, Math.PI]) fx.spawnParticles(p.x, y - 3, 9, '#fff3cf', 420, 3.4, 40, false, side, 0.22, true);
  }
  if (v.grade === 'amazing') {
    cam.flash(color, 0.16);
    fx.spawnShockwave(p.x, y - 20, '#ffe36b', prize.ring * 1.25, 0.5);
    fx.spawnParticles(p.x, y, 16, '#ffe36b', 430, 4.2, 420, false, -Math.PI / 2, 0.9, true);
  }
  cam.kickDir(0, prize.kick);
  cam.kickZoom(prize.zoom);
  input.rumble(0.3 + prize.kick * 0.03, 0.5 + prize.kick * 0.025, 60 + prize.kick * 6);
  sfx.playLanding(rankOf(v.grade) - rankOf('good') + 1, p.x, groundOf(p.groundPlat, p.x));
  burstRing(p.x, y - 4, 6 + Math.round(prize.sparks * 0.35), 190 + prize.kick * 9);
  fx.spawnShockwave(p.x, y, color, prize.ring, 0.3);
  fx.spawnParticles(p.x, y, prize.sparks, color, 260, 3.8, 320, false, -Math.PI / 2, 2.7, true);
  fx.spawnText(p.x, y - 118, `${landingName(v.grade)} ${metres} m`, color, prize.size);
}

/** Nobody heard anything: a brittle floor holds, and whoever is near looks the other way for a moment. */
function hush(sim: GameSimulation, y: number): void {
  const p = sim.player;
  const pl = p.groundPlat;
  if (pl?.type === 'crumble') {
    pl.hushed = true;
    pl.crumbling = false;
  }
  let near = 0;
  for (const e of sim.enemies) {
    if (e.dead || e.isHoloDummy || Math.hypot(e.x - p.x, e.y - p.y) > 420) continue;
    e.attackTimer = Math.max(e.attackTimer, 1.6);
    near++;
  }
  didMove(sim, 'quiet');
  if (pl?.type !== 'crumble' && !near) return;
  fx.spawnText(p.x, y + 48, tr`… tyst`, '#9fe8d0', 17);
  fx.spawnShockwave(p.x, y, '#9fe8d0', 150, 0.6);
}

/** Too far, and the hands were not there: it costs what is left of the fall. All of it from high up is the end. */
function landHurt(sim: GameSimulation, y: number, v: Verdict, stats: Stats): void {
  const p = sim.player;
  const share = crashShare(p.judged, stats.perks.fallReach) * v.pain;
  const harm = share * rpg.maxHp * stats.perks.fallPain * ringPain(!!p.groundPlat?.spots?.length);
  const soft = v.grade === 'okay';
  sim.botched++;
  p.vx *= soft ? 0.4 : 0.15;
  p.stun = soft ? 0.12 : v.grade === 'bad' ? 0.26 : 0.4;
  strike(sim, STANCE_OF[v.grade]);
  sfx.playLanding(0, p.x);
  cam.kickDir(0, 8 + v.pain * 12);
  burstRing(p.x, y - 4, 6 + Math.round(v.pain * 14), 200 + v.pain * 150);
  if (!soft) {
    fx.spawnShockwave(p.x, y, '#ff3358', 100 + v.pain * 60, 0.34);
    fx.spawnGibs(p.x, y, 3 + Math.round(v.pain * 6), '#94a3b8', '#475569');
  }
  const hurt = damagePlayer(sim, harm, 0, { inner: true, by: tr`En kraschlandning`, fall: true });
  const died = hurt && sim.mode !== 'playing';
  if (!died && !soft) note(sim, 'clumsy', 0.95);
  sim.watch.landed(sim, died ? 'dead' : v.grade, Math.round(p.judged / 26), false);
  fx.spawnText(p.x, y - 128, landingName(died ? 'dead' : v.grade), soft ? '#ffd27a' : '#ff5a78', soft ? 18 : 21);
  if (!died && (!guidedFall(sim) || p.judgedSlam)) fx.spawnText(p.x, y - 152, advice(v), '#fff3cf', 15);
  impulseSquish(sim, soft ? 1.6 : 1.95, soft ? 0.5 : 0.36);
}

/** The airbag takes this one: a bubble of gel that bursts under Vex. */
function popBag(sim: GameSimulation, y: number): void {
  const p = sim.player;
  p.bags--;
  p.vx *= 0.6;
  p.invulnTimer = Math.max(p.invulnTimer, 0.5);
  feel(sim, 'whee', 0.9);
  impulseSquish(sim, 1.6, 0.5);
  sfx.playSquish(0.62, 0.55, p.x);
  sfx.playLanding(1, p.x);
  cam.kickDir(0, 10);
  cam.kickZoom(1.04);
  sim.freeze(0.04);
  burstRing(p.x, y - 4, 22, 360);
  fx.spawnShockwave(p.x, y - 8, '#8ff0ff', 150, 0.36);
  fx.spawnShockwave(p.x, y - 8, '#ffffff', 86, 0.22);
  fx.spawnParticles(p.x, y - 10, 20, '#8ff0ff', 250, 4, 260, false, -Math.PI / 2, 2.8, true);
  fx.spawnText(p.x, y - 72, tr`Krockkudden tog det`, '#8ff0ff', 20);
}

/** A near miss: it hurts half as much, and Vex bounces on. */
function ballOff(sim: GameSimulation, y: number, v: Verdict, stats: Stats): void {
  const p = sim.player;
  p.spring = 0;
  const harm = crashShare(p.judged, stats.perks.fallReach) * v.pain * rpg.maxHp * stats.perks.fallPain * 0.5 * ringPain(!!p.groundPlat?.spots?.length);
  damagePlayer(sim, harm, 0, { inner: true, by: tr`En kraschlandning`, fall: true });
  if (sim.mode !== 'playing') return;
  p.rebound = stats.jumpVel * 1.02;
  impulseSquish(sim, 1.7, 0.44);
  sfx.playSquish(0.9, 0.4, p.x);
  burstRing(p.x, y - 4, 16, 320);
  fx.spawnShockwave(p.x, y, '#ffbe3b', 120, 0.3);
  fx.spawnText(p.x, y - 72, tr`Studs`, '#ffbe3b', 19);
}

/** Up again right after the ground has been dealt with. */
export function rebound(sim: GameSimulation, stats: Stats): void {
  const p = sim.player;
  if (!p.rebound) return;
  throwUp(sim, p.rebound);
  p.rebound = 0;
  p.onGround = false;
  p.groundPlat = null;
  p.coyoteTimer = 0;
  p.airLeft = stats.airJumps;
  trick(sim, 'bounce');
}
