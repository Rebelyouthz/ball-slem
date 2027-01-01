import { chosenLang, DEFAULT_LANG, type Lang } from './choice';
import { EN } from './en';

/**
 * Every text for people is written in Swedish where it is used, inside tr`…`, and the Swedish is the key to the
 * other language: tr`${n} m kvar` looks up "{0} m kvar". The language is settled once, before any other part of
 * the game is loaded, so a list of names at the top of a file is right from the start. A change reloads the page.
 */
export const lang: Lang = chosenLang() ?? DEFAULT_LANG;

type Piece = string | number;
/** A text is only looked up the first time its line of code runs. After that it costs a glance. */
const compiled = new WeakMap<TemplateStringsArray, readonly Piece[]>();

const keyOf = (parts: readonly string[]): string => parts.reduce((all, part, i) => (i ? `${all}{${i - 1}}${part}` : part), '');

/** "{1} of {0}" as pieces: text, and numbers that point at the values. */
const split = (text: string): Piece[] => text.split(/\{(\d+)\}/).map((p, i) => (i % 2 ? Number(p) : p));

export function tr(parts: TemplateStringsArray, ...values: readonly unknown[]): string {
  let pieces = compiled.get(parts);
  if (!pieces) {
    const key = keyOf(parts);
    pieces = split(lang === 'en' ? (EN[key] ?? key) : key);
    compiled.set(parts, pieces);
  }
  let out = '';
  for (const p of pieces) out += typeof p === 'number' ? values[p] : p;
  return out;
}

/** For a word that also names something in the code, such as the element of a relic. */
export function word(swedish: string): string {
  return lang === 'en' ? (EN[swedish] ?? swedish) : swedish;
}

/** A name in the middle of a sentence: small first letter, unless somebody or something is called that. */
export function midway(name: string): string {
  return /^(Skarv|Rost|Sprak|Lut|Nova|Kaelen|Splice|Rust|Static|Lye|McTwist|MK)\b/.test(name) ? name : name.charAt(0).toLowerCase() + name.slice(1);
}

export const AND = lang === 'en' ? ' and ' : ' och ';

/** "A and B". */
export const listed = (names: readonly string[]): string => names.join(AND);

export const THOUSANDS = lang === 'en' ? ',' : '\u202f';

/** The decimal mark of the language. */
export function decimals(n: number, digits?: number): string {
  const s = digits === undefined ? String(n) : n.toFixed(digits);
  return lang === 'en' ? s : s.replace('.', ',');
}
