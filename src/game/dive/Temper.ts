import { fx } from '../../core/ParticlePool';
import { tr } from '../../i18n';
import type { Mood } from '../../rendering/vex/Face';
import type { GameSimulation } from '../GameSimulation';
import { eligible } from './Stunts';

/**
 * Vex remembers how it has been going. The same thing over and over takes him one step further each time, and now and
 * then he has something to say about it. What is good for one mood is the end of another.
 */
export type Turn = 'perfect' | 'clumsy' | 'kill' | 'miss' | 'blow' | 'flip' | 'grey' | 'brink';
/** The first, second, third, fifth and eighth time in a row. */
const STEPS = [1, 2, 3, 5, 8] as const;

interface Ladder {
  /** No face of its own where something else already decides it. */
  faces: readonly (Mood | null)[];
  /** What he says from the third step on, two to choose from. */
  words: readonly (readonly [string, string])[];
  color: string;
  /** Seconds between two before it starts from the beginning. */
  within: number;
  /** What it puts an end to. */
  ends: readonly Turn[];
}

export const LADDERS: Readonly<Record<Turn, Ladder>> = {
  perfect: {
    faces: ['content', 'proud', 'stars', 'smug', 'bliss'], color: '#ffe28a', within: Infinity, ends: ['clumsy'],
    words: [[tr`Såg ni?`, tr`Igen. Igen!`], [tr`Tack. Tack. Sluta inte.`, tr`Jag bugar. Åt fel håll.`], [tr`Jag svimmar. Vänta. Klar.`, tr`Det här börjar bli pinsamt för golvet`]],
  },
  clumsy: {
    faces: ['wince', 'dazed', 'crosseyed', 'love', 'brave'], color: '#ffb48a', within: Infinity, ends: ['perfect'],
    words: [[tr`Det var golvets fel`, tr`Ingen såg det där`], [tr`Snällt golv. Fint golv.`, tr`Vi har en relation nu, golvet och jag`], [tr`Jag blundar den här gången`, tr`Någon borde flytta på golvet`]],
  },
  kill: {
    faces: ['cheeky', 'yum', 'menace', 'evil', 'goofy'], color: '#ff9aa8', within: 5, ends: ['miss'],
    words: [[tr`Nästa!`, tr`Köa snyggt`], [tr`Det är inget personligt. Jo.`, tr`Ingen mår bra av det här. Utom jag.`], [tr`Vi förstår varandra, pistolen och jag`, tr`Någon borde stoppa mig`]],
  },
  miss: {
    faces: ['curious', 'focus', 'crosseyed', 'puffed', 'angry'], color: '#9fdcf4', within: 9, ends: [],
    words: [[tr`Varningsskott`, tr`Pistolen sköt åt fel håll`], [tr`Jag siktar med fel öga`, tr`De rörde på sig. Fusk.`], [tr`Jag hotar luften`, tr`Kan ni gå fram till mig i stället?`]],
  },
  blow: {
    faces: [null, null, null, null, null], color: '#ff8ea0', within: 14, ends: ['kill', 'perfect'],
    words: [[tr`Slå någon i din egen storlek`, tr`Jag räknar, bara så du vet`], [tr`Ha ha. Aj. Ha ha.`, tr`Det där ögat använde jag`], [tr`Slå på. Jag är mest vatten.`, tr`Nu är vi nog kvitt`]],
  },
  flip: {
    faces: ['whee', 'goofy', 'dizzy', 'cocky', 'cool'], color: '#a9ffd8', within: Infinity, ends: [],
    words: [[tr`Vilket håll var upp?`, tr`Frukosten är på väg upp`], [tr`Titta, utan händer!`, tr`Jag ser mitt eget bakhuvud`], [tr`Jag bor här uppe nu`, tr`Har världen alltid snurrat?`]],
  },
  grey: {
    faces: ['content', 'calm', 'weary', 'yuck', 'sleepy'], color: '#c4cdd4', within: Infinity, ends: [],
    words: [[tr`En låda till. Kul.`, tr`Den var i alla fall inte tom. Nästan.`], [tr`Säg inte vad det är`, tr`Hoppet är det sista som lämnar en låda`], [tr`Jag öppnar med foten`, tr`Jag samlar på besvikelser`]],
  },
  brink: {
    faces: ['panic', 'brave', 'content', 'calm', 'smug'], color: '#ffd0d8', within: Infinity, ends: [],
    words: [[tr`Om jag dör vill jag inte ha blommor`, tr`Jag är inte rädd. Jag är genomskinlig.`], [tr`Det är lugnt. Konstigt lugnt.`, tr`Hälsa mamma. Jag har ingen mamma.`], [tr`Vi borde sluta träffas så här, döden`, tr`Jag känner igen ljuset vid det här laget`]],
  },
};

const row: Record<Turn, { n: number; at: number }> = { perfect: { n: 0, at: 0 }, clumsy: { n: 0, at: 0 }, kill: { n: 0, at: 0 }, miss: { n: 0, at: 0 }, blow: { n: 0, at: 0 }, flip: { n: 0, at: 0 }, grey: { n: 0, at: 0 }, brink: { n: 0, at: 0 } };
const TURNS = Object.keys(row) as Turn[];
/** A face that waits until the body has done its part, and when he last opened his mouth. */
let face: Mood | null = null, faceAt = 0, faceFor = 0, spoke = -99, coin = 0;
const QUIET = 6.5;

export function calmDown(): void {
  for (const t of TURNS) row[t].n = 0;
  face = null;
  spoke = -99;
}

export const inRow = (t: Turn): number => row[t].n;

/** Something happened again. `wait` is how long the face has to hold back. */
export function note(sim: GameSimulation, turn: Turn, wait = 0): void {
  if (!eligible(sim) || sim.school) return;
  const l = LADDERS[turn], r = row[turn];
  r.n = r.n > 0 && sim.time >= r.at && sim.time - r.at <= l.within ? r.n + 1 : 1;
  r.at = sim.time;
  // Three falls on the nose and then one that sits: that is not joy, that is revenge.
  const revenge = turn === 'perfect' && row.clumsy.n >= 3;
  for (const t of l.ends) row[t].n = 0;
  let step = STEPS.length - 1;
  while (step > 0 && r.n < STEPS[step]) step--;
  // Beyond the last step he goes on between the last two.
  const at = r.n > 8 && r.n % 2 ? 3 : step, mood = revenge ? 'evil' : l.faces[at];
  if (mood) {
    face = mood;
    faceAt = sim.time + wait;
    faceFor = 0.8 + step * 0.16;
  }
  const says = revenge || (STEPS as readonly number[]).includes(r.n) || (r.n > 8 && r.n % 4 === 0);
  if (!says || (step < 2 && !revenge) || sim.time - spoke < QUIET) return;
  spoke = sim.time;
  coin++;
  const p = sim.player;
  fx.spawnText(p.x, p.y - 78, revenge ? tr`Hämnd` : l.words[step - 2][coin % 2], revenge ? '#ff9aa8' : l.color, 15);
}

/** One step: the face that was held back comes when it is time. */
export function temper(sim: GameSimulation): void {
  if (!face || sim.time < faceAt) return;
  if (sim.time < faceAt + 1 && sim.player.hurtAnim <= 0) {
    sim.player.mood = face;
    sim.player.moodTimer = faceFor;
  }
  face = null;
}
