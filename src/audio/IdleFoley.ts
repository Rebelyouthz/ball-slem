import type { IdleAct } from '../rendering/vex/Idle';
import { sfx } from './AudioEngine';
import type { SoundName } from './SoundBank';

/** When in the act, what, how loud and how often. Two at the same moment: one of them. */
type Cue = readonly [at: number, sounds: readonly SoundName[], level: number, chance?: number];

const CUES: Record<IdleAct, readonly Cue[]> = {
  look: [[0.3, ['vex-blink'], 0.3], [0.62, ['vex-blink'], 0.3, 0.6], [0.9, ['vex-phew', 'vex-smack'], 0.4, 0.4]],
  yawn: [[0.14, ['vex-yawn'], 0.62], [0.78, ['vex-smack'], 0.5]],
  stretch: [[0.06, ['vex-effort'], 0.5], [0.68, ['vex-phew'], 0.55]],
  hum: [[0.05, ['vex-hum', 'vex-whistle'], 0.5], [0.52, ['vex-hum', 'vex-whistle'], 0.5]],
  twirl: [[0.04, ['dash'], 0.16], [0.82, ['vex-ha', 'attach'], 0.45]],
  smile: [[0.08, ['vex-ha', 'laugh'], 0.5]],
  bubble: [[0.03, ['vex-bubble'], 0.5], [0.78, ['vex-bubble-pop'], 0.7], [0.88, ['vex-ohno', 'vex-lick'], 0.45, 0.7]],
  sneeze: [[0.1, ['gasp'], 0.24], [0.34, ['gasp'], 0.36], [0.655, ['vex-sneeze'], 0.85], [0.86, ['vex-smack', 'vex-sorry', 'vex-eww'], 0.45]],
  lick: [[0.03, ['vex-tongue'], 0.34], [0.14, ['vex-lick'], 0.5], [0.46, ['vex-lick'], 0.5], [0.8, ['vex-smack'], 0.55]],
  toss: [[0.05, ['vex-hup'], 0.4], [0.86, ['cling'], 0.32], [0.93, ['vex-tada', 'vex-ha'], 0.45, 0.6]],
  spit: [[0.06, ['vex-chew', 'vex-gulp'], 0.45], [0.545, ['vex-spit'], 0.8], [0.72, ['splat-small'], 0.45], [0.84, ['vex-ha', 'vex-smack'], 0.45]],
  burp: [[0.1, ['vex-gulp'], 0.42], [0.415, ['vex-burp'], 0.85], [0.84, ['vex-ha', 'vex-sorry', 'vex-tada'], 0.45]],
  scratch: [[0.08, ['vex-scratch'], 0.55], [0.4, ['vex-scratch'], 0.6], [0.78, ['vex-phew'], 0.5]],
  hiccup: [[0.1, ['vex-hic'], 0.6], [0.36, ['vex-hic'], 0.66], [0.68, ['vex-hic'], 0.8], [0.86, ['vex-ohno', 'vex-raspberry'], 0.45]],
  poke: [[0.16, ['vex-wobble'], 0.5], [0.42, ['vex-wobble'], 0.55], [0.66, ['vex-raspberry', 'vex-ha'], 0.55]],
  doze: [
    [0.12, ['vex-snore'], 0.42], [0.26, ['vex-snore'], 0.5], [0.4, ['vex-snore', 'vex-snore-ugly'], 0.55],
    [0.54, ['vex-snore-ugly'], 0.7], [0.66, ['vex-mumble', 'vex-smack', 'vex-chew'], 0.5], [0.79, ['vex-snore', 'vex-snore-ugly'], 0.6], [0.93, ['vex-mumble', 'vex-bubble-pop'], 0.45],
  ],
};

/** Plays what the act has reached since last time. An act that began anew starts from its first sound. */
export function idleFoley(act: IdleAct | null, before: number, now: number, x: number): void {
  if (!act) return;
  for (const [at, sounds, level, chance = 1] of CUES[act]) {
    if (at > now) return;
    if (at < before || Math.random() > chance) continue;
    sfx.say(sounds[Math.floor(Math.random() * sounds.length)], x, level, 0);
  }
}
