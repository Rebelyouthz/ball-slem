import { hear, heard } from '../Moments';
import { sfx } from '../../audio/AudioEngine';
import { CLEAR_H, SHAFT_L, SHAFT_R, SHAFT_W, W, ZONES } from '../../core/Constants';
import { bus } from '../../core/EventBus';
import { fx } from '../../core/ParticlePool';
import { tr } from '../../i18n';
import { input } from '../../input/InputManager';
import { cam } from '../../rendering/Camera2D';
import { GOLD, SHARDS } from '../../rpg/Economy';
import { keepMemory, memoriesFound, memoryIn } from '../../rpg/Memories';
import { saveStore } from '../../rpg/SaveStore';
import { radio, stepsDone } from '../../rpg/Story';
import { FAREWELLS, MEMORIES, TAUNTS } from '../../rpg/catalog/Memories';
import { STORY } from '../../rpg/catalog/Story';
import type { Enemy } from '../../world/Entities';
import { chunkDirector } from '../../world/ChunkGenerator';
import type { GameSimulation } from '../GameSimulation';
import { stopAhead } from '../rooms/Rooms';
import { headBounce } from './HeadBounce';
import { feel } from './Moves';
import { awardGold, spawnGoldCoins } from './Rewards';
import type { Stats } from './Types';

/**
 * Gripen, the claw that took the other pod. It turns up in every dive, zigzags away below Vex and is
 * gone again after a while. It never hurts anybody. Three good hits and it lets go of a memory.
 */
export interface Chase {
  /** Metres where it turns up next. */
  at: number;
  foe: Enemy | null;
  /** Seconds since it turned up. */
  t: number;
  /** Hits left before it lets go. */
  left: number;
  /** Seconds left of tumbling after a hit. Nothing can hurt it meanwhile. */
  dizzy: number;
  /** -1 or 1: which wall it is on its way to. */
  way: 1 | -1;
  leaving: boolean;
}

/** Metres until it is seen for the first time, soon enough for a very first dive. */
const FIRST = 62;
const STAY = 15;
export const HITS = 3;
/** It keeps this far below Vex, but is slower downwards than somebody who lets go and falls. */
const LEAD = 205;
const SINK = 300;
/** Metres it wants for itself before an outpost, a boss or the story's door. */
const ROOM = 42;
/** And this far below an outpost where a dive begins. */
export const AFTER_LIFT = 70;

export const newChase = (): Chase => ({ at: FIRST, foe: null, t: 0, left: HITS, dizzy: 0, way: 1, leaving: false });

/** Before Nova is home it carries her pod. After that it only has memories. */
export const carriesPod = (): boolean => stepsDone() <= STORY.findIndex((s) => s.who === 'nova');

/** Nothing else is going on, and nothing will for a while. */
function free(sim: GameSimulation): boolean {
  if (sim.isDailyRun || sim.side || sim.arena || sim.checkpointPhase !== 'none') return false;
  return Math.min(stopAhead(sim), sim.storyAt < sim.depth ? Infinity : sim.storyAt) - sim.depth > ROOM;
}

const say = (text: string, dur = 2.6): void => bus.emit('comms:show', { who: 'gripen', speaker: tr`Gripen`, avatar: 'GR', text, dur, tone: 'overseer' });

function turnUp(sim: GameSimulation, c: Chase): void {
  const { rng, stats } = sim;
  c.way = sim.player.x < W / 2 ? 1 : -1;
  const foe = chunkDirector.makeEnemy('gripen', c.way > 0 ? SHAFT_R + 30 : SHAFT_L - 30, Math.min(CLEAR_H - 90, sim.player.y + LEAD), sim.depth, 'standard', null, rng);
  // Three jumps on its back, or about a dozen shots for each of them.
  foe.elite = 'none';
  foe.maxHp = foe.hp = Math.max(1, Math.round(Math.max(stats.stompDmg, stats.weaponDmg * 6) * HITS * 0.94));
  foe.r = 25;
  c.foe = foe;
  c.t = 0;
  c.left = HITS;
  c.dizzy = 0;
  c.leaving = false;
  sim.enemies.push(foe);
  sfx.playWarning(foe.x);
  fx.spawnShockwave(foe.x, foe.y, '#facc15', 90);
  const known = saveStore.data.tutorialsSeen;
  if (saveStore.data.limbs && !known.includes('gripen') && !heard('thief') && stepsDone() < 3) {
    // The very first time it only takes something, and nobody else will admit to having seen it.
    hear('thief');
    const p = sim.player;
    if (saveStore.data.gold > 0) saveStore.data.gold--;
    fx.spawnText(p.x, p.y - 40, '-1', '#ffd76a', 20);
    fx.spawnParticles(p.x, p.y, 7, '#ffd76a', 260, 4, 60, true);
    feel(sim, 'angry', 2.4);
    sim.script.reset();
    sim.script.say('k1-12', 'k1-13', 'k1-14');
  } else if (!known.includes('gripen')) {
    known.push('gripen');
    radio('kaelen', tr`Där! Klon där har något som är ditt. Hoppa på den eller skjut, tre gånger, så släpper den.`, 6);
  } else say(TAUNTS[rng.int(0, TAUNTS.length - 1)]);
}

/** Off it goes. `why` is null when something else begins, and nobody has time to listen. */
function leave(c: Chase, why: string | null): void {
  if (c.leaving) return;
  c.leaving = true;
  c.dizzy = 0;
  if (why) say(why);
}

function gone(sim: GameSimulation, c: Chase): void {
  if (c.foe) {
    const at = sim.enemies.indexOf(c.foe);
    if (at >= 0) sim.enemies.splice(at, 1);
  }
  c.foe = null;
  c.at = sim.depth + sim.rng.range(170, 260);
}

/** Moves it. Runs before the enemies, which only look at whether it was hit. */
export function updateGripen(sim: GameSimulation, dt: number, wDt: number): void {
  const c = sim.gripen;
  const e = c.foe;
  if (sim.side) return;
  if (!e) {
    if (sim.depth >= c.at && free(sim)) turnUp(sim, c);
    return;
  }
  if (e.dead || !sim.enemies.includes(e)) return gone(sim, c);
  const p = sim.player;
  c.t += dt;
  if (sim.arena || sim.checkpointPhase !== 'none') leave(c, null);
  else if (c.t > STAY) leave(c, FAREWELLS[sim.rng.int(0, FAREWELLS.length - 1)]);

  if (c.leaving) {
    hold(c, e);
    e.vy = Math.min(900, e.vy + 1500 * wDt);
    e.vx *= 1 - Math.min(1, wDt * 3);
    e.x += e.vx * wDt;
    e.y += e.vy * wDt;
    if (e.y > CLEAR_H + 140) gone(sim, c);
    return;
  }

  // From wall to wall, a little wobbly. It turns early when Vex is right above it.
  const span = SHAFT_W * 0.36;
  const near = Math.abs(p.x - e.x) < 70 && e.y - p.y < 130 && e.y > p.y;
  if ((e.x - W / 2) * c.way > span || (near && (p.x - e.x) * c.way > 24)) c.way = c.way > 0 ? -1 : 1;
  const hurry = c.dizzy > 0 ? 1.7 : near ? 1.15 : 0.8;
  const pace = (150 + SHAFT_W * 0.13) * hurry;
  e.vx += (c.way * pace - e.vx) * Math.min(1, wDt * 4.2);
  const goal = Math.max(150, Math.min(CLEAR_H - 80, p.y + LEAD)) + Math.sin(c.t * 2.6) * 34;
  const want = Math.max(-260, Math.min(SINK, (goal - e.y) * 2.6));
  e.vy += (want - e.vy) * Math.min(1, wDt * 5);
  e.x = Math.max(SHAFT_L + 34, Math.min(SHAFT_R - 34, e.x + e.vx * wDt));
  e.y += e.vy * wDt;

  hold(c, e);
  if (c.dizzy > 0) {
    c.dizzy -= wDt;
    e.hp = (e.maxHp * c.left) / HITS;
  } else if (e.hp > 0 && e.hp <= (e.maxHp * (c.left - 1)) / HITS + 0.5) knock(sim, c, e);
}

/** What can be seen of it: what it holds, and how badly it was just hit. */
function hold(c: Chase, e: Enemy): void {
  e.stateTimer = c.left <= 0 ? 0 : carriesPod() ? 1 : 2;
  e.telegraphTimer = c.dizzy;
}

/** Lost a third of what it had: something falls out, and it panics. */
function knock(sim: GameSimulation, c: Chase, e: Enemy): void {
  c.left--;
  c.dizzy = 0.75;
  // Whatever was too much is not carried over, so every hit counts as one.
  e.hp = Math.max(1, (e.maxHp * c.left) / HITS);
  c.way = sim.player.x < e.x ? 1 : -1;
  e.vx = c.way * 520;
  e.vy = 120;
  spawnGoldCoins(sim, e.x, e.y - 10, 1);
  sfx.playArmorClang(e.x);
  cam.addTrauma(0.24);
  fx.spawnShockwave(e.x, e.y, '#facc15', 110, 0.28);
  fx.spawnParticles(e.x, e.y, 14, '#ffd75e', 300, 3.6, 420, false, null, Math.PI * 2, true);
  fx.spawnText(e.x, e.y - 44, c.left > 1 ? tr`${c.left} kvar` : tr`En till!`, '#ffd75e', 18);
}

/** What happens when Vex and it meet: from above it is a head like any other, otherwise it slips away. */
export function touchGripen(sim: GameSimulation, e: Enemy, stats: Stats): void {
  const p = sim.player;
  const above = p.vy > 12 && p.y + p.r * 0.38 <= e.y + 6;
  if (sim.gripen.dizzy > 0 || sim.gripen.leaving || !(above || p.meteorSlamActive || p.dashTimer > 0)) return;
  if (above || p.meteorSlamActive) headBounce(sim, stats, { target: e, x: e.x, y: e.y, r: e.r, spring: 1.05 });
  e.hp -= stats.stompDmg;
  e.hurtTimer = 0.28;
}

/** Caught. It drops what it holds and rattles off, and Vex gets something back. */
export function catchGripen(sim: GameSimulation, e: Enemy): void {
  const c = sim.gripen;
  // One hit counts as one, however hard it was, and none counts while it tumbles.
  if (c.leaving || c.dizzy > 0) {
    e.hp = Math.max(1, (e.maxHp * c.left) / HITS);
    return;
  }
  if (c.left > 1) return knock(sim, c, e);
  const memory = memoryIn(ZONES[sim.zoneIdx].id);
  e.hp = 1;
  c.left = 0;
  leave(c, memory ? null : tr`BZZT. TOMT HÄR. LÄNGRE NER.`);
  e.vx = c.way * 260;
  e.vy = -330;
  saveStore.recordKill('gripen');
  awardGold(sim, memory ? GOLD.memory : GOLD.gripen);
  spawnGoldCoins(sim, e.x, e.y, memory ? 1 : 2);
  sim.freeze(0.09);
  sim.slowMoTimer = Math.max(sim.slowMoTimer, 0.5);
  cam.kickZoom(1.08);
  cam.triggerShockwave(e.x, e.y);
  input.rumble(0.5, 0.8, 240);
  feel(sim, 'joy', 1.6);
  fx.spawnShockwave(e.x, e.y, memory ? '#c79bff' : '#facc15', 200);
  fx.spawnParticles(e.x, e.y, 34, memory ? '#d9bcff' : '#ffd75e', 340, 4.4, 200, false, null, Math.PI * 2, true);
  if (!memory) {
    sfx.playDopamineReward('standard');
    fx.spawnText(e.x, e.y - 50, tr`Fast!`, '#ffd75e', 22);
    return;
  }
  keepMemory(memory);
  sim.runShardsEarned += SHARDS.memory;
  saveStore.addCoreShards(SHARDS.memory);
  sfx.playDopamineReward('iconic');
  fx.spawnText(e.x, e.y - 50, tr`Minne ${memoriesFound().length} av ${MEMORIES.length}`, '#d9bcff', 23);
  bus.emit('memory:found', { id: memory.id });
}
