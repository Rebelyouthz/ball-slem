import { bus } from '../core/EventBus';
import { saveStore } from './SaveStore';
import type { BuildingId } from './Settlement';
import { ACT } from '../story/Act';
import { TALES } from './catalog/Quests';
import { ASIDES } from './catalog/Memories';
import { CHATS, INTRO, Line, NOT_YET, PEOPLE, Speaker, STORY, StoryStep, WAKE } from './catalog/Story';

/** How far the story has come. It has nothing to do with how deep Vex has been. */
export interface StorySave {
  /** Steps done. */
  step: number;
  stage?: import('./Scenes').StageBooking;
  cinema?: import('./Nova').Cinema;
  decisions?: Record<string,import('./Letters').Decision>;
  /** Talks at home that have been held. */
  told: string[];
  /** How many times each person has been chatted with, so nobody says the same thing twice in a row. */
  chats: Partial<Record<Speaker, number>>;
}

export const newStory = (): StorySave => ({ step: 0, told: [], chats: {} });

const save = (): StorySave => saveStore.data.story;

/** What Vex is doing now, or nothing when it is all told. */
export const storyStep = (): StoryStep | null => STORY[save().step] ?? null;

/** The talk that is held in a house once it stands again. */
const inHouse = (s: StoryStep): string => `${s.id}+`;

/**
 * What Vex knows to look for in the shaft. Where the next one is gets told at home: by whoever came up
 * last, and not before that one has a house to tell it in. So a dive finds one at most, and every find
 * asks for something to be built.
 */
export function storyGoal(): StoryStep | null {
  const { step, told } = save();
  const last = STORY[step - 1];
  if (last && (!told.includes(last.id) || (last.built && !told.includes(inHouse(last))))) return null;
  return storyStep();
}

/** The house the story is waiting for, once its owner has asked for it. */
export function storyHouse(): BuildingId | null {
  const { step, told } = save();
  const last = STORY[step - 1];
  return last?.house && last.built && told.includes(last.id) && saveStore.getBuildingLevel(last.house) < 1 ? last.house : null;
}

/** Shards for a house that stands again. */
export const houseGift = (s: StoryStep): number => 8 + 2 * STORY.indexOf(s);
export const stepsDone = (): number => Math.min(STORY.length, save().step);

/**
 * The house belongs to somebody, and that somebody has to be home. The gene lab has never been closed,
 * and nobody is locked out of what has already been built.
 */
export function houseOpen(id: BuildingId): boolean {
  if (saveStore.getBuildingLevel(id) > 0) return true;
  const at = STORY.findIndex((s) => s.house === id);
  return at < 0 || save().step > at;
}

/** Which step opens the house. */
export const stepOf = (id: BuildingId): StoryStep | undefined => STORY.find((s) => s.house === id);

export function isHome(who: Speaker): boolean {
  if (who === 'kaelen' || who === 'ripper') return true;
  const at = STORY.findIndex((s) => s.who === who);
  return at >= 0 && save().step > at;
}

/** Whether this is what the story was waiting for. */
export function finishStep(id: string): StoryStep | null {
  const step = storyStep();
  if (!step || step.id !== id) return null;
  save().step++;
  saveStore.save();
  return step;
}

export interface Talk {
  id: string;
  lines: readonly Line[];
  /** The chapter whose house it is held in. */
  from?: StoryStep;
}

/** Said when Vex wakes up in the tank for the first time. */
const FIRST_DEATH: readonly Line[] = [ACT['k1-05'], ACT['k1-06'], ACT['k1-07'], ACT['k1-08'], ACT['k1-09'], ACT['k1-10'], ACT['k1-11']];
/** On Skarv's table, before and after. */
export const BEFORE_KNIFE: readonly Line[] = [ACT['k3-01'], ACT['k3-02'], ACT['k3-03']];
export const AFTER_KNIFE: readonly Line[] = [ACT['k3-09'], ACT['k3-10'], ACT['k3-11']];
/** Said the first time somebody comes in to work on the gun. */
export const ANVIL: readonly Line[] = [ACT['k4-03'], ACT['k4-04'], ACT['k4-05'], ACT['k4-06']];

/** Whatever happened since the last time Vex was home, in order. */
export function talkWaiting(): Talk | null {
  const { told, step } = save();
  if (!told.includes('intro')) return { id: 'intro', lines: INTRO };
  const { limbs, runsPlayed } = saveStore.data;
  if (limbs && runsPlayed > 0 && runsPlayed < 5 && step < 2 && !told.includes('first-death')) return { id: 'first-death', lines: FIRST_DEATH };
  for (let i = 0; i < Math.min(step, STORY.length); i++) if (!told.includes(STORY[i].id)) return { id: STORY[i].id, lines: STORY[i].home };
  // Only the latest house has news in it. The ones before have said theirs long ago.
  const last = STORY[Math.min(step, STORY.length) - 1];
  if (last?.built && last.house && !told.includes(inHouse(last)) && saveStore.getBuildingLevel(last.house) > 0) return { id: inHouse(last), lines: last.built, from: last };
  // What the memories have stirred up can wait until there is nothing to build.
  if (storyHouse()) return null;
  const tale = TALES.find(q => saveStore.data.claimedQuests.includes(q.id) && !told.includes(q.id));
  if (tale?.reply) return { id: tale.id, lines: tale.reply };
  const aside = ASIDES.find((a) => !told.includes(a.id) && step >= (a.from ?? 0) && step <= (a.to ?? Infinity) && a.needs.every((id) => saveStore.data.memories.includes(id)));
  return aside ? { id: aside.id, lines: aside.lines } : null;
}

/** Whether what is waiting is the story itself, and not just gossip. Nobody goes down again before it has been heard. */
export function mustHear(): boolean {
  const id = talkWaiting()?.id;
  return !!id && id !== 'intro' && STORY.some((s) => s.id === id || inHouse(s) === id);
}

/** Remembers that it has been said. In a new house there is a gift too: returns the shards. */
export function talkHeld(id: string): number {
  if (save().told.includes(id)) return 0;
  save().told.push(id);
  const step = STORY.find((s) => inHouse(s) === id);
  const gift = step ? houseGift(step) : 0;
  saveStore.data.coreShards += gift;
  saveStore.save();
  return gift;
}

/** Something small from one of the people at home. */
export function chatWith(who: Speaker): Line[] {
  const { step, chats } = save();
  const fits = CHATS.filter((c) => c.who === who && step >= c.from && step <= (c.to ?? Infinity));
  if (!fits.length) return [];
  // What is newest is said first.
  fits.sort((a, b) => b.from - a.from);
  const n = chats[who] ?? 0;
  chats[who] = n + 1;
  saveStore.saveSoon();
  return [[who, fits[n % fits.length].text]];
}

/** Kaelen's remark when Vex is grown again. */
export function wakeLine(cause: string, runs: number): string {
  const { texts } = WAKE.find((w) => w.by.test(cause || '?'))!;
  return texts[runs % texts.length];
}

/** What was said on the spot. Overseer-9 can fall without the story being ready for it. */
export const foundLines = (id: string): readonly Line[] => (id === 'not-yet' ? NOT_YET : STORY.find((s) => s.id === id)?.found ?? []);

/** Tells about something over the radio while the dive goes on. */
export function radio(who: Speaker, text: string, dur = 5): void {
  bus.emit('comms:show', { who, speaker: PEOPLE[who].name, avatar: who === 'overseer' ? 'AI' : who === 'vex' ? 'VX' : 'DK', text, dur, tone: who === 'overseer' ? 'overseer' : who === 'vex' ? 'vex' : 'kaelen' });
}
