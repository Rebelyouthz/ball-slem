import type { RewardShowcasePayload } from '../core/EventBus';

/**
 * RunFlow owns "which blocking screen is shown next" and "is the simulation allowed to run".
 *
 * The game used to remember the previous simulation mode in several places. When a level-up
 * draft handed over to a reward screen, that memory was overwritten with 'paused' and the run
 * stayed paused with no screen open. Here the mode is never remembered, only derived:
 *
 *     a run is paused  <=>  a blocking screen is open
 */
export type SimMode = 'title' | 'playing' | 'paused' | 'gameover' | 'victory';

export type RunScreen =
  /** Something the story was waiting for, by step. */
  | { kind: 'talk'; id: string }
  /** Finer things than ever can be found from now on. */
  | { kind: 'ceiling'; from: number; to: number }
  /** The cart is gone, and so is the rail. */
  | { kind: 'derailed' }
  | { kind: 'reward'; payload: RewardShowcasePayload }
  | { kind: 'levelup'; level: number }
  | { kind: 'outpost' }
  /** The story could have ended here. */
  | { kind: 'credits' }
  | { kind: 'end'; result: 'gameover' | 'victory' };

/** Lower runs first: what somebody has to say, loot, level-ups, the outpost, and the end-of-run report last. */
const PRIORITY: Record<RunScreen['kind'], number> = { talk: 0, ceiling: 1, derailed: 1, reward: 2, levelup: 3, outpost: 4, credits: 5, end: 6 };

export class RunScreenQueue {
  private items: RunScreen[] = [];

  get size(): number {
    return this.items.length;
  }

  push(screen: RunScreen): void {
    // A dead run cannot level up, and it only ends once.
    if (screen.kind === 'end') {
      if (this.items.some((s) => s.kind === 'end')) return;
      if (screen.result === 'gameover') this.items = this.items.filter((s) => s.kind !== 'levelup');
    }
    if (screen.kind === 'outpost' && this.items.some((s) => s.kind === 'outpost')) return;
    this.items.push(screen);
  }

  /** Removes and returns the next screen, first-in-first-out within the same priority. */
  next(): RunScreen | null {
    if (this.items.length === 0) return null;
    let best = 0;
    for (let i = 1; i < this.items.length; i++) {
      if (PRIORITY[this.items[i].kind] < PRIORITY[this.items[best].kind]) best = i;
    }
    return this.items.splice(best, 1)[0];
  }

  count(kind: RunScreen['kind']): number {
    let n = 0;
    for (const s of this.items) if (s.kind === kind) n++;
    return n;
  }

  clear(): void {
    this.items.length = 0;
  }
}

/** Title, game over and victory are states of their own. Only a live run toggles paused/playing. */
export function resolveRunMode(mode: SimMode, screenOpen: boolean): SimMode {
  if (mode === 'playing' && screenOpen) return 'paused';
  if (mode === 'paused' && !screenOpen) return 'playing';
  return mode;
}
