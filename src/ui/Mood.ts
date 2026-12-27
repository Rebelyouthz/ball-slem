import type { Mood } from '../rendering/vex/Face';

/** What a line is said with. Every face knows how to do these in its own way. */
export type Tone = 'plain' | 'glad' | 'laugh' | 'angry' | 'sad' | 'scared' | 'ask' | 'think' | 'sly' | 'shout' | 'wow' | 'weary';

/** In order: the first that fits wins. Both languages at once. */
const SIGNS: readonly (readonly [RegExp, Tone])[] = [
  [/ha ?ha|hehe|\bhah|^ha!/i, 'laugh'],
  [/(^|[^a-zåäö])(spring|akta|se upp|vänta!|run|watch out|wait!|hissen!|nu!|now!)/i, 'shout'],
  [/(^|[^a-zåäö])(rädd|skrik|hjälp|mörk|faller|scared|scream|help me|dark|afraid|biter)/i, 'scared'],
  [/(^|[^a-zåäö])(förlåt|saknar|dog\b|död|ensam|borta|grät|tyst|sorry|miss you|miss him|died|dead|alone|gone|cried|quiet)/i, 'sad'],
  [/(^|[^a-zåäö])(idiot|jävla|förbannat|aldrig!|sluta|ljög|ljuger|damn|stop it|lied|liar|never!)/i, 'angry'],
  [/(^|[^a-zåäö])(tack|bra|grattis|välkommen|äntligen|stolt|fint|vackert|älskar|hem\b|thank|good|congrat|welcome|finally|proud|beautiful|love|home\b)/i, 'glad'],
  [/^(…|\.\.\.)|…/, 'weary'],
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
  plain: 'content', glad: 'happy', laugh: 'joy', angry: 'angry', sad: 'sob', scared: 'scared', ask: 'curious', think: 'focus', sly: 'smug', shout: 'wow', wow: 'wow', weary: 'weary',
};

/** The cells on a sheet for every mood: one to rest in, and one to speak with. See `face/Mouths.ts` for the order. */
export const LOOKS: Record<Tone, readonly [rest: number, speak: number]> = {
  plain: [0, 1], glad: [4, 7], laugh: [4, 5], angry: [12, 13], sad: [8, 9], scared: [10, 11], ask: [3, 1], think: [3, 1], sly: [6, 7], shout: [12, 13], wow: [14, 14], weary: [15, 9],
};

/** What is written beside a line in the script, and what that looks like. */
const SCRIPT: Readonly<Record<string, Tone>> = {
  calm: 'plain', talk: 'plain', wide: 'wow', think: 'think', warm: 'glad', laugh: 'laugh', smug: 'sly', sly: 'sly', sad: 'sad', hurt: 'sad', scared: 'scared', cry: 'scared', angry: 'angry', shout: 'shout', astonished: 'wow', weary: 'weary',
};
/** The same for Vex, who has more faces than all of them together. */
const VEX_SCRIPT: Readonly<Record<string, Mood>> = {
  calm: 'calm', talk: 'content', wide: 'wow', blink: 'content', wave: 'happy', happy: 'happy', laugh: 'joy', stars: 'starry', smug: 'smug', sly: 'cool', wink: 'cheeky', evil: 'evil', heartbroken: 'sob', sad: 'sob', bawl: 'sob', exhausted: 'weary', nervous: 'shiver', scared: 'scared', scream: 'shock', stalks: 'shock', grumpy: 'angry', angry: 'angry', roar: 'angry', suspicious: 'curious', think: 'focus', crosseyed: 'crosseyed', disgust: 'sick', love: 'love', yawn: 'yawn', asleep: 'doze', silly: 'goofy', hero: 'proud',
};
export const vexScripted = (mood: string | undefined): Mood | null => (mood && VEX_SCRIPT[mood]) || null;
export const scripted = (mood: string | undefined): Tone | null => (mood && SCRIPT[mood]) || null;

/** From where in a line, 0 to 1, it is said with which face. */
export interface Beat {
  at: number;
  tone: Tone;
}

/** Strong enough to be heard in one sentence, whatever the rest of the line is like. */
const LOUD: ReadonlySet<Tone> = new Set(['laugh', 'shout', 'scared', 'angry', 'sad']);

/** Cuts a line into its sentences. `marks` says when every word starts, in thousandths. */
export function beatsOf(line: string, tone: Tone, marks: readonly number[] | null): Beat[] {
  const parts = line.split(/(?<=[.!?…])\s+/).filter(Boolean);
  const words = line.split(/\s+/).length;
  const out: Beat[] = [];
  let n = 0;
  for (const part of parts) {
    const own = toneOf(part);
    // One word on its own is a cough, not a feeling, unless it is a loud one.
    const next = parts.length === 1 ? tone : LOUD.has(own) || part.length > 16 ? (own === 'sly' || own === 'plain' ? tone : own) : tone;
    const at = marks?.[n] !== undefined ? marks[n] / 1000 : n / words;
    if (out[out.length - 1]?.tone !== next) out.push({ at, tone: next });
    n += part.split(/\s+/).length;
  }
  return out;
}
