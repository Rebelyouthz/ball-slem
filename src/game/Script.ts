import { bus } from '../core/EventBus';
import { PEOPLE, type Speaker } from '../rpg/catalog/Story';
import { ACT, type ActLine, actTime } from '../story/Act';

/** Lines waiting to be said over the radio, one after the other, while Vex keeps moving. */
export class Script {
  private queue: ActLine[] = [];
  private left = 0;
  /** Who is on the radio right now. */
  who: Speaker | null = null;

  say(...lines: ActLine[]): void {
    this.queue.push(...lines);
  }

  /** Something more important happened. Whoever is talking may finish the sentence. */
  drop(): void {
    this.queue.length = 0;
  }

  reset(): void {
    this.queue.length = 0;
    this.left = 0;
    this.who = null;
  }

  get busy(): boolean {
    return this.left > 0 || this.queue.length > 0;
  }

  /** Whether the last line has this many seconds left, or fewer. */
  ending(seconds: number): boolean {
    return !this.queue.length && this.left <= seconds;
  }

  tick(dt: number): void {
    if (this.left > 0) this.left -= dt;
    if (this.left > 0) return;
    this.who = null;
    const id = this.queue.shift();
    if (!id) return;
    const [who, text] = ACT[id];
    this.left = actTime(id);
    this.who = who;
    bus.emit('comms:show', { who, speaker: PEOPLE[who].name, avatar: who === 'vex' ? 'VX' : 'KA', text, dur: this.left + 0.2, take: id });
  }
}
