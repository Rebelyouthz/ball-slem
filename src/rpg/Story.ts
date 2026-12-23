import { bus } from '../core/EventBus';
import { saveStore } from './SaveStore';
import type { BuildingId } from './Settlement';
import { CHATS, INTRO, Line, NOT_YET, PEOPLE, Speaker, STORY, StoryStep, WAKE } from './catalog/Story';

/** How far the story has come. It has nothing to do with how deep Vex has been. */
export interface StorySave {
  /** Steps done. */
  step: number;
  /** Talks at home that have been held. */
  told: string[];
  /** How many times each person has been chatted with, so nobody says the same thing twice in a row. */
  chats: Partial<Record<Speaker, number>>;
}

export const newStory = (): StorySave => ({ step: 0, told: [], chats: {} });

const save = (): StorySave => saveStore.data.story;

/** What Vex is doing now, or nothing when it is all told. */
export const storyStep = (): StoryStep | null => STORY[save().step] ?? null;

/** What Vex knows to look for in the shaft. Where the next one is gets told at home, so a dive finds one at most. */
export function storyGoal(): StoryStep | null {
  const { step, told } = save();
  return step > 0 && !told.includes(STORY[step - 1]?.id) ? null : storyStep();
}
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
}

/** Whatever happened since the last time Vex was home, in order. */
export function talkWaiting(): Talk | null {
  const { told, step } = save();
  if (!told.includes('intro')) return { id: 'intro', lines: INTRO };
  for (let i = 0; i < Math.min(step, STORY.length); i++) if (!told.includes(STORY[i].id)) return { id: STORY[i].id, lines: STORY[i].home };
  return null;
}

export function talkHeld(id: string): void {
  if (save().told.includes(id)) return;
  save().told.push(id);
  saveStore.save();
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
  bus.emit('comms:show', { speaker: PEOPLE[who].name, avatar: who === 'overseer' ? 'AI' : who === 'vex' ? 'VX' : 'DK', text, dur, tone: who === 'overseer' ? 'overseer' : who === 'vex' ? 'vex' : 'kaelen' });
}
