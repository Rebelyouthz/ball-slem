import { tr } from '../i18n';
import type { EnemyType } from '../world/Entities';
import { SHARDS_PER_END } from './Economy';
import { saveStore } from './SaveStore';

/**
 * The Book of the Dead: every way there is to end a dive, with a painting of the moment itself.
 * `die_<id>.webp` in `assets/art/deaths` is the picture.
 */
const def = <T extends string>(id: T, title: string, line: string, hint: string) => ({ id, title, line, hint });

export const ENDS = [
  def('floor', tr`Golvet vann`, tr`Du och golvet har aldrig stått varandra närmare.`, tr`Fall för långt.`),
  def('saw', tr`Skivad`, tr`Finns nu i fyra delar och tre åsikter.`, tr`Dröj kvar vid sågtaket.`),
  def('headless', tr`Huvudlös`, tr`Kroppen fortsatte. Den hade ändå aldrig lyssnat.`, tr`Dö av sågarna mer än en gång.`),
  def('gear', tr`Kugghjulet`, tr`En liten kugge i ett stort maskineri. Bokstavligen.`, tr`Fastna i ett kugghjul.`),
  def('spikes', tr`Upphängd`, tr`Hänger på tork. Hämtas inom sju dagar.`, tr`Landa på spikar.`),
  def('acid', tr`Upplöst`, tr`Upplöst. Precis som ditt anställningsavtal.`, tr`Bada i syra.`),
  def('lava', tr`Tummen upp`, tr`Femton av femton möjliga grader för varmt.`, tr`Bada i lava.`),
  def('laser', tr`Delad mening`, tr`Halva du håller med. Halva du gör det inte.`, tr`Gå genom ett rött streck.`),
  def('shot', tr`Munken`, tr`Nu med hål. Går bra till kaffe.`, tr`Stanna i vägen för ett skott.`),
  def('snip', tr`På tu man hand`, tr`Ni har bestämt er för att gå skilda vägar.`, tr`Bli biten på mitten av något litet.`),
  def('eaten', tr`Kistan åt först`, tr`Du öppnade kistan. Kistan öppnade dig.`, tr`Lita på fel kista.`),
  def('bomb', tr`Väggdekoration`, tr`Konsten är ny. Konstnären är också ny.`, tr`Bli mosad mot en vägg.`),
  def('volt', tr`Ström i kroppen`, tr`Så det var dit ankan tog vägen.`, tr`Ta i något som är laddat.`),
  def('short', tr`Kortslutning`, tr`Tre delar gick hem själva. De hinner före dig.`, tr`Överhetta ditt eget krom.`),
  def('frost', tr`Frusen i steget`, tr`Bäst före: se locket.`, tr`Stå still där det är som kallast.`),
  def('drip', tr`Istappen`, tr`Du skulle just säga något.`, tr`Titta upp i fel ögonblick.`),
  def('void', tr`Inåt`, tr`Någonstans kommer du ut igen. Förmodligen baklänges.`, tr`Låt tomrummet suga tag i dig.`),
  def('rocks', tr`Nästan uppe`, tr`Bara en sten till. Den ligger ovanför.`, tr`Stå under något som rasar.`),
  def('pressure', tr`Fickformat`, tr`Samma Vex. Nu i resestorlek.`, tr`Fall för långt, långt ner.`),
  def('press', tr`Klämd`, tr`Klämman hälsar. Den menade det inte personligt.`, tr`Bli kvar under Klämman.`),
  def('cart', tr`Galjonsfiguren`, tr`Bästa platsen på tåget. En gång.`, tr`Spåra ur tre gånger.`),
  def('form', tr`Pappersarbete`, tr`Dödsfallet godkänns när blanketten är ifylld.`, tr`Dö tillräckligt ofta för att få en handläggare.`),
  def('boss_drill', tr`Halsduken`, tr`Borrväktaren har aldrig haft en halsduk förut.`, tr`Förlora mot den som borrar.`),
  def('boss_ice', tr`Vaggad`, tr`Hon sjöng. Du kunde inte klappa händerna.`, tr`Förlora mot den som fryser.`),
  def('boss_soup', tr`Avsmakad`, tr`Kocken säger: mer salt. Och mindre Vex.`, tr`Förlora mot den som lagar mat.`),
  def('boss_smith', tr`Skeden`, tr`Ett gott hantverk. Tål maskindisk.`, tr`Förlora mot den som smider.`),
  def('boss_seraph', tr`Arkiverad`, tr`Sorterad under V, som i Va?`, tr`Förlora mot den som arkiverar.`),
  def('boss_overseer', tr`Färdigbehandlad`, tr`Ärendet är avslutat. Du är ärendet.`, tr`Förlora mot den som ser allt.`),
] as const;

export type EndId = (typeof ENDS)[number]['id'];
export type EndLog = Partial<Record<EndId, number>>;
export interface EndResult {
  id: EndId;
  /** How many times it has happened now. 0 when the dive does not count. */
  count: number;
}

export const BOSS_ENDS = ['boss_drill', 'boss_ice', 'boss_soup', 'boss_smith', 'boss_seraph', 'boss_overseer'] as const satisfies readonly EndId[];
/** What each of them does to somebody made of jelly. */
export const ENDS_BY: Record<EnemyType, EndId | readonly EndId[]> = {
  spider: 'snip', bat: 'snip', beetle: ['spikes', 'bomb'], crawler: 'acid', drone: ['saw', 'snip'], turret: ['frost', 'shot'], spore: 'bomb', mech: 'bomb',
  leech: 'void', prism: 'laser', mimic: 'eaten', puff: 'acid', jelly: 'volt', thorn: 'spikes', gripen: 'snip',
  stamp: 'press', scissor: 'snip', floor: 'eaten', frog: 'acid', clerk: 'form', worm: 'gear', fake: 'shot', hush: 'void',
};
/** From this many on somebody has to fill in the papers. */
const PAPERWORK = 10;
/** Metres where a fall squeezes as well as flattens. */
const SQUEEZE = 900;

const log = (): EndLog => (saveStore.data.ends ??= {});
export const endCount = (id: EndId): number => {
  const n = saveStore.data.ends?.[id];
  return typeof n === 'number' && n > 0 ? Math.floor(n) : 0;
};
export const endsFound = (): number => ENDS.filter((e) => endCount(e.id) > 0).length;
export const endDef = (id: EndId): (typeof ENDS)[number] => ENDS.find((e) => e.id === id)!;

export interface EndCause {
  end?: EndId | readonly EndId[];
  saw?: boolean;
  fall?: boolean;
}

/** Which of them it was. Where more than one fits, the one that has been seen the least is next. */
export function endOf(cause: EndCause, depth: number, last = true): EndId {
  const said = cause.end;
  const fits: readonly EndId[] = said ? (typeof said === 'string' ? [said] : said) : cause.saw ? ['saw', 'headless'] : cause.fall ? (depth >= SQUEEZE ? ['floor', 'pressure'] : ['floor']) : ['form'];
  const total = ENDS.reduce((sum, e) => sum + endCount(e.id), 0);
  if (last && total >= PAPERWORK && !endCount('form') && !String(fits[0]).startsWith('boss_')) return 'form';
  return fits.reduce((a, b) => (endCount(b) < endCount(a) ? b : a));
}

/** Written into the book. The first time there is a small sum to those left behind, which is also Vex. */
export function recordEnd(id: EndId): EndResult {
  const count = endCount(id) + 1;
  log()[id] = count;
  if (count === 1) saveStore.data.coreShards += SHARDS_PER_END;
  return { id, count };
}
