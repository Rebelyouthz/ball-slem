import type { Speaker } from '../rpg/catalog/Story';
import type { Mood } from '../rendering/vex/Face';

/** What a line is said with. Every face knows how to do these in its own way. */
export type Tone = 'plain' | 'glad' | 'laugh' | 'angry' | 'sad' | 'scared' | 'ask' | 'think' | 'sly' | 'shout' | 'wow';

const has = (...w: string[]): RegExp => new RegExp(`(^|[^a-zåäö])(${w.join('|')})`, 'i');
/** In order: the first that fits wins. Both languages at once. */
const SIGNS: readonly (readonly [RegExp, Tone])[] = [
  [/ha ?ha|hehe|\bhah/i, 'laugh'],
  [has('spring', 'akta', 'se upp', 'vänta!', 'run', 'watch out', 'wait!', 'hissen!', 'nu!', 'now!'), 'shout'],
  [has('rädd', 'skrik', 'hjälp', 'mörk', 'faller', 'scared', 'scream', 'help me', 'dark', 'afraid', 'biter'), 'scared'],
  [has('förlåt', 'saknar', 'dog\\b', 'död', 'ensam', 'borta', 'grät', 'tyst', 'sorry', 'miss you', 'miss him', 'died', 'dead', 'alone', 'gone', 'cried', 'quiet'), 'sad'],
  [has('idiot', 'jävla', 'förbannat', 'aldrig!', 'sluta', 'ljög', 'ljuger', 'damn', 'stop it', 'lied', 'liar', 'never!'), 'angry'],
  [has('tack', 'bra', 'grattis', 'välkommen', 'äntligen', 'stolt', 'fint', 'vackert', 'älskar', 'hem\\b', 'thank', 'good', 'congrat', 'welcome', 'finally', 'proud', 'beautiful', 'love', 'home\\b'), 'glad'],
  [/^(…|\.\.\.)|…/, 'think'],
];

/** Reads the mood off the words. A question is a question, and capitals are loud. */
export function toneOf(text: string): Tone {
  if (text.length > 6 && text === text.toUpperCase() && /[A-ZÅÄÖ]/.test(text)) return 'shout';
  for (const [sign, tone] of SIGNS) if (sign.test(text)) return tone;
  if (/\?/.test(text)) return 'ask';
  if (/!/.test(text)) return text.length < 34 ? 'wow' : 'glad';
  // Dry and short: somebody thinks it is funny.
  return text.length < 46 ? 'sly' : 'plain';
}

export const VEX_MOOD: Record<Tone, Mood> = {
  plain: 'content', glad: 'happy', laugh: 'joy', angry: 'angry', sad: 'sob', scared: 'scared', ask: 'curious', think: 'focus', sly: 'smug', shout: 'wow', wow: 'wow',
};

/** The painted sheets: which of the sixteen faces belong to a mood. More than one take turns while talking. */
export const SHEETS: Partial<Record<Speaker, { art: string; faces: Record<Tone, readonly number[]> }>> = {
  one: {
    art: 'faces_one',
    faces: { plain: [0, 1], glad: [4, 5], laugh: [5, 7], angry: [6, 12], sad: [8, 11], scared: [10, 11], ask: [3, 1], think: [3, 3], sly: [4, 6], shout: [2, 13], wow: [2, 14] },
  },
};
