import { BANK } from './Bank.generated';

export type Group = keyof typeof BANK;
type NamesOf<G> = G extends Group ? keyof (typeof BANK)[G] : never;
export type SoundName = NamesOf<Group> & string;

type Marks = readonly number[];
interface Bag { group: Group; marks: Marks; order: number[]; last: number }
export interface Take { buffer: AudioBuffer; start: number; length: number }

/** Where the tick sits that every bank begins with. What a browser adds before it is added to all marks. */
const TICK = 0.05;
/** Seconds of sound kept decoded. A phone has less room, and gets a lower sample rate as well. */
const small = typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0;
const ROOM = small ? 420 : 1100;
const RATE = small ? 32000 : 44100;
/** Never thrown out: what the player hears all the time, and what has to come at the exact moment. */
const KEPT: ReadonlySet<Group> = new Set<Group>(['move', 'ui', 'gore', 'vex']);

const bags = new Map<string, Bag>();
for (const g of Object.keys(BANK) as Group[])
  for (const [name, marks] of Object.entries(BANK[g]) as [string, Marks][]) bags.set(name, { group: g, marks, order: [], last: -1 });

export function groupOf(name: SoundName): Group {
  return bags.get(name)!.group;
}

export function takesOf(name: SoundName): number {
  return bags.get(name)!.marks.length / 2;
}

/**
 * Hundreds of sounds with several takes each, in one file per monster, boss, menu and so on.
 * A bank is fetched the first time somebody asks for it, or a little before by `want`.
 */
export class SoundBank {
  private readonly ready = new Map<Group, { buffer: AudioBuffer; shift: number; used: number }>();
  private readonly loading = new Map<Group, Promise<void>>();
  private readonly failed = new Map<Group, number>();
  private clock = 0;

  has(group: Group): boolean {
    return this.ready.has(group);
  }

  want(group: Group): Promise<void> {
    const have = this.ready.get(group);
    if (have) {
      have.used = ++this.clock;
      return Promise.resolve();
    }
    const busy = this.loading.get(group);
    if (busy) return busy;
    // Without a network it is no use asking sixty times a second.
    if ((this.failed.get(group) ?? 0) > performance.now()) return Promise.resolve();
    const task = this.fetch(group)
      .catch(() => void this.failed.set(group, performance.now() + 8000))
      .finally(() => this.loading.delete(group));
    this.loading.set(group, task);
    return task;
  }

  private async fetch(group: Group): Promise<void> {
    const answer = await fetch(`./audio/bank/${group}.mp3`);
    if (!answer.ok) throw new Error(group);
    const buffer = await new OfflineAudioContext(1, 1, RATE).decodeAudioData(await answer.arrayBuffer());
    this.ready.set(group, { buffer, shift: shiftOf(buffer), used: ++this.clock });
    this.tidy();
  }

  /** Throws out what has been quiet the longest when there is too much. */
  private tidy(): void {
    let sum = 0;
    for (const b of this.ready.values()) sum += b.buffer.duration;
    while (sum > ROOM) {
      let oldest: Group | undefined;
      let used = this.clock;
      for (const [g, b] of this.ready) if (!KEPT.has(g) && b.used < used) [oldest, used] = [g, b.used];
      if (!oldest) return;
      sum -= this.ready.get(oldest)!.buffer.duration;
      this.ready.delete(oldest);
    }
  }

  /** The next take. All of them are heard before any comes back, and never the same twice in a row. */
  take(name: SoundName, out: Take): boolean {
    const bag = bags.get(name);
    if (!bag) return false;
    const bank = this.ready.get(bag.group);
    if (!bank) {
      void this.want(bag.group);
      return false;
    }
    bank.used = ++this.clock;
    const n = bag.marks.length / 2;
    if (!bag.order.length) {
      for (let i = 0; i < n; i++) bag.order.push(i);
      for (let i = n - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [bag.order[i], bag.order[j]] = [bag.order[j], bag.order[i]];
      }
      if (n > 1 && bag.order[n - 1] === bag.last) bag.order.unshift(bag.order.pop()!);
    }
    const pick = bag.order.pop()!;
    bag.last = pick;
    out.buffer = bank.buffer;
    out.start = Math.max(0, bag.marks[pick * 2] + bank.shift);
    out.length = bag.marks[pick * 2 + 1];
    return true;
  }
}

/** How much later than intended the tick came out of this browser's decoder. */
export function shiftOf(buffer: { getChannelData(c: number): Float32Array; sampleRate: number }): number {
  const data = buffer.getChannelData(0);
  const end = Math.min(data.length, Math.floor(buffer.sampleRate * 0.118));
  let top = 0;
  for (let i = 0; i < end; i++) top = Math.max(top, Math.abs(data[i]));
  if (top < 0.1) return 0;
  // The middle of everything loud: steadier than the first loud sample.
  let sum = 0;
  let weight = 0;
  for (let i = 0; i < end; i++) {
    const v = data[i] * data[i];
    if (v < top * top * 0.1) continue;
    sum += v * i;
    weight += v;
  }
  const shift = sum / weight / buffer.sampleRate - TICK - 0.00102;
  return Math.abs(shift) < 0.0015 ? 0 : shift;
}
