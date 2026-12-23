import { wipeDisk } from './browser';
import { bus } from '../../src/core/EventBus';
import { LYING, setStage } from '../../src/core/Constants';
import { uprightShape } from '../../src/core/StageFit';
import { GameSimulation } from '../../src/game/GameSimulation';
import { achievements } from '../../src/platform/Achievements';
import { liftStop, payLift } from '../../src/rpg/Lift';
import { rpg } from '../../src/rpg/Progression';
import { saveStore } from '../../src/rpg/SaveStore';
import { HP } from '../../src/rpg/Vitality';
import { grow, growthOffer, timesGrown, TraitId } from '../../src/rpg/Growth';
import { stepsDone, talkHeld, talkWaiting } from '../../src/rpg/Story';
import { STORY } from '../../src/rpg/catalog/Story';
import { SHOP_ITEMS } from '../../src/rpg/catalog/Shop';
import type { DifficultyId } from '../../src/rpg/catalog/Difficulty';
import { slimeware } from '../../src/slimeware/SlimewareSystem';
import { Diver } from './Diver';
import { HABITS, Habits, Pilot } from './Pilot';
import { Runner } from './Runner';
import { Income, Purchase, claimAll, owned, spend } from './Shopper';

/** Plays a whole career: dive, go home, take the rewards, spend them, dive again. */

export interface DiveLog {
  dive: number;
  depth: number;
  seconds: number;
  level: number;
  bosses: number;
  kills: number;
  chests: number;
  end: string;
  /** Picked up on the way down, contracts included. */
  run: Income;
  /** Claimed at home, per source. */
  home: Record<string, Income>;
  bought: Purchase[];
  left: Income;
  owned: ReturnType<typeof owned>;
  /** Steps of the story done. */
  story: number;
  /** Times something has grown in the tank. */
  grown: number;
}

export interface Setup {
  habits: keyof typeof HABITS;
  dives: number;
  seed: number;
  upright?: boolean;
  difficulty?: DifficultyId;
  /** Dives a player does in a day. The weekly chests follow the calendar. */
  perDay?: number;
  /** False: nothing is ever bought, to see how far skill alone gets. */
  shop?: boolean;
  /** At least this much gold before every dive. */
  purse?: number;
  /** Every dive meets the story at this step, whatever came of the one before. */
  step?: number;
  /** Takes the lift whenever there is gold for it. */
  lift?: boolean;
  /** Starts with this share of the genes bought, and what one would have of the rest by then. */
  gear?: number;
}

const STEP = 1 / 120;
/** A dive longer than this is a robot that has got stuck. */
const LONGEST = 25 * 60;

export function mulberry(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let sim: GameSimulation | null = null;
let blank = '';

function freshSave(): void {
  blank ||= JSON.stringify(saveStore.data);
  wipeDisk();
  saveStore.data = JSON.parse(blank);
  saveStore.data.settings.tutorialEnabled = false;
  slimeware.levels = {};
  slimeware.loadPersistentState(saveStore.data);
  achievements.unlocked.clear();
}

/** The cards after a new level. Someone who knows the game goes for what keeps Vex alive. */
function pickSkill(h: Habits, dice: () => number): void {
  const cards = rpg.rollLevelUpSkillChoices(3);
  if (!cards.length) return;
  const like = ['v1', 'v3', 'b1', 'e2', 'e1', 'k1', 'v5'];
  const wise = dice() < h.alert * 0.7;
  const card = (wise && cards.find((c) => like.includes(c.id))) || cards[Math.floor(dice() * cards.length)];
  rpg.unlockedSkills.add(card.id);
  rpg.pendingSkillChoices = [];
  if (card.id === 'v1') {
    rpg.maxHp += HP.membrane;
    rpg.hp += HP.membrane;
  }
  if (card.id === 'v5') rpg.gainLife();
}

/** What to keep out of the tank. Whoever thinks about it wants to live longer and jump further. */
function pickTrait(dice: () => number): void {
  const offer = growthOffer();
  if (!offer) return;
  const like: TraitId[] = ['hide', 'spring', 'bite', 'nose'];
  grow(like.find((t) => offer.includes(t) && dice() < 0.6) ?? offer[Math.floor(dice() * offer.length)]);
}

const tellAll = (): void => {
  for (let t = talkWaiting(); t; t = talkWaiting()) talkHeld(t.id);
};

function visitOutpost(dice: () => number): void {
  const price = (id: string) => SHOP_ITEMS.find((i) => i.id === id)!.cost;
  const relic = () => {
    const c = rpg.pendingRelicChoices;
    if (c.length) rpg.pickRelicFromDraft(c[Math.floor(dice() * c.length)].id);
  };
  relic();
  while (rpg.hp < rpg.maxHp * 0.7 && rpg.gems >= price('heal')) {
    rpg.gems -= price('heal');
    rpg.heal(HP.biogel);
  }
  while (rpg.gems >= price('draft')) {
    rpg.gems -= price('draft');
    rpg.rollRelicDraftChoices(3);
    relic();
  }
  if (rpg.keys < 1 && rpg.gems >= price('key')) {
    rpg.gems -= price('key');
    rpg.keys++;
  }
}

function dive(h: Habits, dice: () => number, lift = false): Pick<DiveLog, 'depth' | 'seconds' | 'level' | 'bosses' | 'kills' | 'chests' | 'end' | 'run'> {
  const s = (sim ??= new GameSimulation());
  const pilot = h === HABITS.diver ? new Diver(s, h, dice) : new Pilot(s, h, dice);
  const runner = new Runner(s, h, dice);
  let levels = 0;
  let docked = 0;
  let bosses = 0;
  const off = [
    bus.on('levelup:draft', () => void levels++),
    bus.on('outpost:arrived', () => {
      visitOutpost(dice);
      docked = 0.6;
    }),
  ];
  const before: Income = { gold: saveStore.data.gold, shards: saveStore.data.coreShards };
  achievements.clearSuspendedRun();
  const stop = lift ? liftStop() : null;
  const ride = !!stop && payLift(stop);
  if (ride) s.rideDown(stop);
  else s.startRun(`B${Math.floor(dice() * 1e9)}`);
  pilot.rest();
  let t = 0;
  let end = 'tid';
  let hp = rpg.hp;
  let lives = rpg.lives;
  let next = 0;
  while (s.mode === 'playing' && t < LONGEST) {
    while (levels > 0) {
      levels--;
      pickSkill(h, dice);
    }
    if (docked > 0 && (docked -= STEP) <= 0) s.retractBridgeAndDrop(false);
    if (s.side) runner.play(STEP);
    else pilot.play(STEP);
    const top = s.side ? s.player.x - s.side.saw < 60 : s.player.y < 130;
    s.fixedUpdate(STEP);
    if (rpg.hp < hp - 0.5 || rpg.lives < lives) end = top ? 'sågar' : s.arena ? `boss ${s.nextBossRosterIdx}` : 'träff';
    hp = rpg.hp;
    lives = rpg.lives;
    if (s.nextBossRosterIdx > next) next = s.nextBossRosterIdx;
    bosses = next - (s.arena && !s.wreck && s.arena.stage !== 'break' && s.arena.stage !== 'won' ? 1 : 0);
    t += STEP;
  }
  if (s.mode === 'playing') s.abandonRun();
  off.forEach((f) => f());
  if (end === 'träff') end = s.lastHurt;
  return {
    depth: Math.floor(s.depth),
    seconds: Math.round(t),
    level: rpg.level,
    bosses: Math.max(0, bosses),
    kills: s.kills,
    chests: rpg.runChestsOpened,
    end,
    run: { gold: saveStore.data.gold - before.gold, shards: saveStore.data.coreShards - before.shards },
  };
}

export function career(c: Setup): DiveLog[] {
  const dice = mulberry(c.seed * 7919 + 13);
  const real = Math.random;
  Math.random = mulberry(c.seed * 104729 + 7);
  setStage(c.upright ? uprightShape(390, 844) : LYING);
  freshSave();
  saveStore.data.difficulty = c.difficulty ?? 'standard';
  if (c.gear) {
    for (let guard = 0; owned().genes < c.gear && guard < 500; guard++) {
      saveStore.data.gold += 150;
      saveStore.data.coreShards += 40;
      spend(dice);
    }
    saveStore.data.gold = saveStore.data.coreShards = 0;
  }
  const log: DiveLog[] = [];
  for (let n = 1; n <= c.dives; n++) {
    if (c.step) {
      const done = STORY.slice(0, c.step);
      saveStore.data.story = { step: c.step, told: ['intro', ...done.flatMap((s) => [s.id, `${s.id}+`])], chats: {} };
    }
    if (c.purse) saveStore.data.gold = Math.max(saveStore.data.gold, c.purse);
    const d = dive(HABITS[c.habits], dice, c.lift);
    if (n % (c.perDay ?? 8) === 0) saveStore.data.unlockedLoginDays = Math.min(7, (saveStore.data.unlockedLoginDays || 1) + 1);
    pickTrait(dice);
    tellAll();
    const home = claimAll();
    const bought = c.shop === false ? [] : spend(dice);
    // Whoever moved in has something to say, and a new trophy or quest can come out of a purchase.
    tellAll();
    const more = claimAll();
    for (const k in more) {
      home[k].gold += more[k].gold;
      home[k].shards += more[k].shards;
    }
    log.push({ dive: n, ...d, home, bought, left: { gold: saveStore.data.gold, shards: saveStore.data.coreShards }, owned: owned(), story: stepsDone(), grown: timesGrown() });
  }
  Math.random = real;
  return log;
}
