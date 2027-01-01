import type { Mood } from './Face';

/** What Vex does with his face when nothing in particular is going on, sorted by what he is up to. */
export const WHIMS = {
  still: ['curious', 'smug', 'goofy', 'happy', 'crosseyed', 'whistle', 'content', 'cheeky'],
  run: ['happy', 'cheeky', 'whistle', 'goofy', 'proud', 'cocky', 'crosseyed', 'curious', 'cool'],
  up: ['whee', 'joy', 'wow', 'goofy', 'starry', 'cheeky'],
  hang: ['curious', 'scared', 'wow', 'whistle', 'strain', 'shock', 'goofy', 'crosseyed'],
  sore: ['wince', 'sob', 'dazed', 'strain', 'angry', 'dizzy', 'shock', 'phew'],
  down: ['puffed', 'crosseyed', 'goofy', 'wow', 'whee', 'shock'],
} satisfies Record<string, readonly Mood[]>;
export type Doing = keyof typeof WHIMS;

/** A new face every other second or so, never the same twice in a row, and his ordinary one in between. */
export class Whims {
  mood: Mood | null = null;
  private left = 1.2;
  private last: Mood | null = null;
  private doing: Doing = 'still';

  constructor(private random: () => number = Math.random) {}

  update(dt: number, doing: Doing): void {
    this.left -= dt;
    // Pain does not wait, and off the ground there is no time to wait for the next one.
    const leapt = doing !== this.doing && (doing === 'up' || doing === 'down' || doing === 'sore' || doing === 'hang');
    this.doing = doing;
    if (this.left > 0 && !(leapt && this.left > 0.3)) return;
    if (this.mood && !leapt && doing !== 'sore') {
      this.mood = null;
      this.left = 0.5 + this.random() * 1.1;
      return;
    }
    const pool = (WHIMS[doing] as readonly Mood[]).filter((m) => m !== this.last);
    this.mood = this.last = pool[Math.floor(this.random() * pool.length)];
    this.left = 0.8 + this.random() * 0.8;
  }
}
