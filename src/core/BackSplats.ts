/**
 * Slime that hit the wall far behind and runs down it. A handful of places that are used again and
 * again: the oldest splat makes room for the newest.
 */
export interface BackSplat {
  x: number;
  y: number;
  r: number;
  /** Seconds left. */
  life: number;
  /** How far it has run, and how far it will. */
  run: number;
  reach: number;
  /** Changes with every new splat, so whoever draws it knows that it has to be made again. */
  id: number;
}

export const SPLAT_LIFE = 9;
const MOST = 22;

export class BackSplats {
  readonly all: BackSplat[] = Array.from({ length: MOST }, () => ({ x: 0, y: 0, r: 0, life: 0, run: 0, reach: 0, id: 0 }));
  private cursor = 0;
  private count = 0;

  add(x: number, y: number, r: number): void {
    const s = this.all[this.cursor];
    this.cursor = (this.cursor + 1) % MOST;
    s.x = x;
    s.y = y;
    s.r = r;
    s.life = SPLAT_LIFE;
    s.run = 0;
    s.reach = r * (1.1 + Math.random() * 1.6);
    s.id = ++this.count;
  }

  update(dt: number): void {
    for (const s of this.all) {
      if (s.life <= 0) continue;
      s.life -= dt;
      s.run += (s.reach - s.run) * Math.min(1, dt * 0.55);
    }
  }

  scroll(by: number): void {
    for (const s of this.all) s.y -= by;
  }

  clear(): void {
    for (const s of this.all) s.life = 0;
  }
}

export const backSplats = new BackSplats();
