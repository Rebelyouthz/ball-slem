import type { Speaker } from '../rpg/catalog/Story';
import type { Mood } from '../rendering/vex/Face';

import type { Tone } from '../i18n/tone';
export { toneOf, type Tone } from '../i18n/tone';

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
