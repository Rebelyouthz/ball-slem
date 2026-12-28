import { bus } from '../core/EventBus';
import { tr } from '../i18n';
import { saveStore } from './SaveStore';

export type MoveId = 'hop' | 'shoot' | 'stomp' | 'land' | 'dash' | 'rope' | 'flip' | 'pound' | 'wall' | 'parry' | 'puddle' | 'quiet' | 'whirl' | 'rope3';
/** What makes a move stronger without anything new to learn. */
export type PieceId = MoveId | 'rope2' | 'palms' | 'bones' | 'mouth' | 'sail';

export interface MoveDef<Id = MoveId> {
  id: Id;
  name: string;
  /** The piece of One that remembers it. */
  limb: string;
  art: string;
  color: string;
  what: string;
}

/** In the order they are taught. */
export const MOVES: readonly MoveDef[] = [
  { id: 'hop', name: tr`Hopp`, limb: tr`Foten`, art: 'btn_jump', color: '#4fe07c', what: tr`Upp på en hylla.` },
  { id: 'shoot', name: tr`Skott`, limb: tr`Handen`, art: 'wpn_pistol', color: '#ffb224', what: tr`Sikta åt ett håll, åk åt ett annat.` },
  { id: 'stomp', name: tr`Skallestuds`, limb: tr`Pannan`, art: 'btn_stomp', color: '#ff8a5a', what: tr`Tryck hopp precis när du träffar huvudet.` },
  { id: 'land', name: tr`Landning`, limb: tr`Knäna`, art: 'film_foot2', color: '#5fd9f5', what: tr`Spaken upp i luften, ner i marken.` },
  { id: 'dash', name: tr`Dash`, limb: tr`Vaden`, art: 'btn_dash', color: '#ff9f43', what: tr`Bli ett streck över hålet.` },
  { id: 'rope', name: tr`Rep`, limb: tr`Armen`, art: 'btn_rope', color: '#38e8ff', what: tr`Kasta, gunga i takt och släpp när bågen blir guld.` },
  { id: 'flip', name: tr`Volt`, limb: tr`Innerörat`, art: 'tab_tricks', color: '#e879f9', what: tr`Hoppa, snurra, och hinn landa.` },
  { id: 'pound', name: tr`Markslag`, limb: tr`Rumpan`, art: 'fm_anchor', color: '#818cf8', what: tr`Rakt ner. Allt under dig går sönder.` },
  { id: 'wall', name: tr`Väggspark`, limb: tr`Hälarna`, art: 'jump_wall', color: '#7fdcff', what: tr`Mot väggen, och ifrån den.` },
  { id: 'parry', name: tr`Parering`, limb: tr`Ögat`, art: 'btn_parry', color: '#c074ff', what: tr`Skicka tillbaka skottet.` },
  { id: 'puddle', name: tr`Pöl`, limb: tr`Ryggraden`, art: 'sl_blob', color: '#2fd985', what: tr`Rinn under det som inte går att hoppa över.` },
  { id: 'quiet', name: tr`Tyst landning`, limb: tr`Hälsenorna`, art: 'film_foot', color: '#9fe8d0', what: tr`Perfekt ner, så hörs du inte och inget går sönder.` },
  { id: 'whirl', name: tr`Virvel`, limb: tr`Magen`, art: 'st_heart', color: '#ff6f9a', what: tr`Snurra siktet, och skjut åt alla håll.` },
  { id: 'rope3', name: tr`Nytt tag`, limb: tr`Axeln`, art: 'btn_rope', color: '#8df3ff', what: tr`Släpp ett rep och snappa nästa i farten.` },
];
export const LONG_ARM: MoveDef<PieceId> = { id: 'rope2', name: tr`Längre arm`, limb: tr`Armbågen`, art: 'btn_rope', color: '#38e8ff', what: tr`Repet når längre, och du har två i luften.` };
export const PALMS: MoveDef<PieceId> = { id: 'palms', name: tr`Takgrepp`, limb: tr`Handflatorna`, art: 'opt_naked', color: '#8fb4ff', what: tr`Håll in hopp under en hylla: häng tre gånger så länge och klättra fort. Släpp tyst på ett huvud, så gör det tre gånger så ont.` };
export const BONES: MoveDef<PieceId> = { id: 'bones', name: tr`Genom galler`, limb: tr`Någon annans skelett`, art: 'btn_dash', color: '#f3e6c4', what: tr`Dasha rakt igenom galler. Skelettet får följa med så gott det kan.` };
export const MOUTH: MoveDef<PieceId> = { id: 'mouth', name: tr`Sluka`, limb: tr`Munnen`, art: 'sl_teeth_open', color: '#ff8fb0', what: tr`Slå någon yr, svälj den och skjut iväg den på nästa.` };
export const SKIN: MoveDef<PieceId> = { id: 'sail', name: tr`Hinnsegel`, limb: tr`Hinnan`, art: 'mv_sail', color: '#5dffa6', what: tr`Håll in hopp när du faller och segla. Spaken ner ger fart, spaken upp gör farten till höjd.` };
const PIECES: Partial<Record<PieceId, MoveDef<PieceId>>> = { palms: PALMS, bones: BONES, mouth: MOUTH, sail: SKIN };
export const moveById = (id: PieceId): MoveDef<PieceId> => MOVES.find((m) => m.id === id) ?? PIECES[id] ?? LONG_ARM;

/** The pieces that have been found. A game from before there was anything to find knows everything. */
export const limbs = (): readonly PieceId[] => saveStore.data.limbs ?? ALL;
const ALL: readonly MoveId[] = MOVES.map((m) => m.id);
export const knows = (id: PieceId): boolean => !saveStore.data.limbs || saveStore.data.limbs.includes(id);

/** Whether Vex can do it here. In the school there is nothing to do but try, and a race is the same for everyone. */
export const can = (sim: { school: unknown; race: unknown; isDailyRun: boolean }, id: PieceId): boolean => knows(id) || !!sim.school || !!sim.race || sim.isDailyRun;

/** What makes a move stronger. Never where everybody has to be alike, and an old save gets it when the story comes to it. */
export const grown = (sim: { race: unknown; isDailyRun: boolean } | null, id: PieceId, since: string): boolean =>
  !(sim?.race || sim?.isDailyRun) && (saveStore.data.limbs ? saveStore.data.limbs.includes(id) : !!saveStore.data.heard?.includes(since));

/** The first time ever: nothing at all. */
export function startNaked(): void {
  saveStore.data.limbs = [];
  saveStore.data.prologue = 1;
  saveStore.data.longArms = true;
  saveStore.save();
}

/** A game nobody has begun, or that was put away on the slide. */
export function needsPrologue(): boolean {
  const { limbs, prologue, runsPlayed, story } = saveStore.data;
  return prologue === 1 || (!limbs && prologue === undefined && runsPlayed === 0 && story.step === 0 && !story.told.length);
}

export function learn(id: PieceId): boolean {
  const { limbs } = saveStore.data;
  if (!limbs || limbs.includes(id)) return false;
  limbs.push(id);
  saveStore.save();
  return true;
}

/** 0 never tried, 1 slowly, 2 at full speed, 3 out there. */
export const stageOf = (id: MoveId): number => Math.max(0, Math.min(3, saveStore.data.school?.[id] ?? 0));

/** Learnt all the way in the gym: the shaft has no signs about it any more. */
export const schooled = (id: MoveId): boolean => stageOf(id) >= 2;

/** The next one to learn, if there is one left. */
export const nextMove = (): MoveDef | undefined => MOVES.find((m) => knows(m.id) && stageOf(m.id) < 2) ?? MOVES.find((m) => knows(m.id) && stageOf(m.id) < 3);
export const starsInAll = (): number => MOVES.reduce((n, m) => n + stageOf(m.id), 0);

/** 0 fresh out of the jar, 1 when nearly everything has been learnt and practised. It decides how quick Vex is. */
export function skill(): number {
  const { limbs } = saveStore.data;
  if (!limbs) return 1;
  let n = starsInAll();
  for (const m of MOVES) if (limbs.includes(m.id)) n++;
  return Math.min(1, n / (MOVES.length * 4 * 0.8));
}

export function reach(id: MoveId, stage: number): boolean {
  if (stageOf(id) >= stage) return false;
  (saveStore.data.school ??= {})[id] = stage;
  saveStore.saveSoon();
  return true;
}

/** Done for real in a dive. It only counts once it has been learnt at full speed. */
export function didMove(sim: { home: unknown; school: unknown; race: unknown; mode: string }, id: MoveId): void {
  if (stageOf(id) !== 2 || sim.home || sim.school || sim.race || sim.mode !== 'playing') return;
  reach(id, 3);
  bus.emit('move:mastered', { id });
}
