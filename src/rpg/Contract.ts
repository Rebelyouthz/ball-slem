import { tr } from '../i18n';
import { DIFFICULTY_MODES, type DifficultyConfig, type DifficultyId } from './catalog/Difficulty';
import { saveStore } from './SaveStore';

/** For whoever thinks it is too easy: clauses to sign. Each makes the dive worse and the pay better. */
export type ClauseId = 'overtime' | 'lunch' | 'open' | 'quiet' | 'slip' | 'cuts' | 'wellness' | 'zero';
export interface Clause { id: ClauseId; name: string; what: string; small: string; pay: number }

export const CLAUSES: readonly Clause[] = [
  { id: 'overtime', name: tr`Övertid`, what: tr`Sågen går 25 % fortare`, small: tr`Obetald, förstås.`, pay: 15 },
  { id: 'lunch', name: tr`Egen matlåda`, what: tr`Inga hjärtan ligger framme`, small: tr`Kylen är sönder sedan 1926.`, pay: 20 },
  { id: 'open', name: tr`Öppet landskap`, what: tr`Fler fiender på hyllorna`, small: tr`Det främjar samtal.`, pay: 15 },
  { id: 'quiet', name: tr`Tyst arbetsplats`, what: tr`Fler elitfiender`, small: tr`De har klagat på dig.`, pay: 15 },
  { id: 'slip', name: tr`Halkrisk`, what: tr`Nästan allt golv är is`, small: tr`Skylten har halkat.`, pay: 15 },
  { id: 'cuts', name: tr`Sparkrav`, what: tr`Golv som rasar rasar dubbelt så fort`, small: tr`Skruvarna är sålda.`, pay: 10 },
  { id: 'wellness', name: tr`Friskvård`, what: tr`Fiender tål 60 % mer`, small: tr`De har fått gymkort. Inte du.`, pay: 20 },
  { id: 'zero', name: tr`Nollvision`, what: tr`Alla smällar tar dubbelt`, small: tr`Visionen är noll av dig.`, pay: 40 },
];
/** What it is worth to have signed every one of them. */
export const FOR_GOOD = 50;
/** How deep somebody has to have been before Human Resources shows any interest. */
export const HIRED_AT = 600;

/** Only ordinary dives are work. Set when one begins. */
export const work = { on: true };

export const contractOpen = (): boolean => saveStore.data.bestDepth >= HIRED_AT;
export const signed = (id: ClauseId): boolean => !!saveStore.data.clauses?.includes(id);
export const signedCount = (): number => saveStore.data.clauses?.length ?? 0;
export const contractPay = (): number => CLAUSES.reduce((n, c) => n + (signed(c.id) ? c.pay : 0), 0) + (signedCount() === CLAUSES.length ? FOR_GOOD : 0);

export function sign(id: ClauseId): boolean {
  const list = (saveStore.data.clauses ??= []), at = list.indexOf(id);
  if (at < 0) list.push(id);
  else list.splice(at, 1);
  saveStore.save();
  return at < 0;
}

/** In force right now, in the dive that is going on. */
export const applies = (id: ClauseId): boolean => work.on && signed(id);

let key = '', made: DifficultyConfig = DIFFICULTY_MODES.standard;
/** The difficulty with everything that has been signed on top of it. Worked out again only when something has changed. */
export function terms(id: DifficultyId): DifficultyConfig {
  const base = DIFFICULTY_MODES[id] ?? DIFFICULTY_MODES.standard;
  if (!work.on || !signedCount()) return base;
  const now = `${id}${signedCount()}${saveStore.data.clauses!.join()}`;
  if (now === key) return made;
  key = now;
  const pay = 1 + contractPay() / 100, all = signed('zero') ? 2 : 1;
  made = {
    ...base,
    scrollSpeedMult: base.scrollSpeedMult * (signed('overtime') ? 1.25 : 1),
    crumbleTimeMult: base.crumbleTimeMult * (signed('cuts') ? 0.5 : 1),
    enemyHpMult: base.enemyHpMult * (signed('wellness') ? 1.6 : 1),
    enemyDmgMult: base.enemyDmgMult * all,
    ceilingDmgMult: base.ceilingDmgMult * all,
    eliteBonus: base.eliteBonus + (signed('quiet') ? 0.2 : 0),
    goldMult: base.goldMult * pay,
    shardMult: base.shardMult * pay,
    xpMult: base.xpMult * (1 + contractPay() / 200),
  };
  return made;
}
