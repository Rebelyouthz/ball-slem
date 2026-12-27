/**
 * Short light from things that go off. Nothing here is drawn: the light rig picks it up and lets it
 * fall on whatever is around. A fixed ring of objects, written over again and again.
 */
interface Flare {
  x: number;
  y: number;
  color: string;
  radius: number;
  power: number;
  left: number;
  lasts: number;
}

const POOL = 14;
/** The muzzle goes out this slowly, in seconds, so rapid fire burns and shivers instead of blinking. */
const EMBER = 0.115;

class Flares {
  readonly all: Flare[] = Array.from({ length: POOL }, () => ({ x: 0, y: 0, color: '#fff', radius: 0, power: 0, left: 0, lasts: 1 }));
  private at = 0;
  /** The gun: how brightly it still burns, and what the flame looks like this time. */
  readonly muzzle = { level: 0, flame: 0, color: '#ffffff', power: 1, seed: 0 };

  add(x: number, y: number, color: string, radius: number, power: number, lasts: number): void {
    const f = this.all[this.at];
    this.at = (this.at + 1) % POOL;
    f.x = x;
    f.y = y;
    f.color = color;
    f.radius = radius;
    f.power = power;
    f.left = f.lasts = lasts;
  }

  fire(color: string, power: number): void {
    const m = this.muzzle;
    m.level = Math.min(1.15, m.level * 0.4 + 1);
    m.flame = 1;
    m.color = color;
    m.power = power;
    m.seed = (m.seed * 16807 + 11) % 2147483647;
  }

  /** `up`: how far the world has moved up since last time. */
  update(dt: number, up: number): void {
    for (const f of this.all) {
      if (f.left <= 0) continue;
      f.left -= dt;
      f.y -= up;
    }
    const m = this.muzzle;
    m.level *= Math.exp(-dt / EMBER);
    if (m.level < 0.01) m.level = 0;
    m.flame = Math.max(0, m.flame - dt / 0.065);
  }

  clear(): void {
    for (const f of this.all) f.left = 0;
    this.muzzle.level = this.muzzle.flame = 0;
  }
}

export const flares = new Flares();
