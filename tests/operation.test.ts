import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BED, CUT, NODES, Operation, OP_H, OP_W, type Hands, type OpEvent, type OpStep } from '../src/game/detours/Operation';

const DT = 1 / 60;
const idle: Hands = { at: null, dx: 0, dy: 0, grip: false, press: false, hold: false };

/** Somebody with steady hands. Moves no faster than a thumb does. */
class Surgeon {
  x = 500;
  y = 300;
  private way = 1;
  constructor(readonly op: Operation, readonly speed = 900) {}

  private to(x: number, y: number, speed = this.speed): boolean {
    const d = Math.hypot(x - this.x, y - this.y), s = Math.min(d, speed * DT);
    if (d > 0.01) {
      this.x += ((x - this.x) / d) * s;
      this.y += ((y - this.y) / d) * s;
    }
    return d < 10;
  }

  step(): void {
    const { op } = this;
    const h: Hands = { ...idle, hold: true };
    if (op.step === 'cut') {
      const [x, y] = CUT[Math.min(CUT.length - 1, op.done + (op.cutting ? 4 : 0))];
      h.grip = this.to(x, y, 420) || op.cutting;
    } else if (op.step === 'bubbles' || op.step === 'scrap') {
      const next = op.things.find((o) => o.state === 'in');
      if (op.held) {
        this.to(op.held.x, op.held.y < 416 ? -60 : OP_H + 60);
        h.grip = true;
      } else if (next) h.grip = this.to(next.x, next.y);
    } else if (op.step === 'nerves') {
      const [x, y] = NODES[op.wired || !op.joined ? op.joined : op.joined - 1];
      const near = op.sparks.some((s) => {
        const [sx, sy] = op.sparkAt(s);
        return Math.hypot(sx - this.x, sy - this.y) < 84;
      });
      // Sideways around whatever comes.
      if (near && op.wired) {
        const l = Math.hypot(x - this.x, y - this.y) || 1;
        this.to(this.x - ((y - this.y) / l) * 90 * this.way, this.y + ((x - this.x) / l) * 90 * this.way);
      } else this.to(x, y);
      h.grip = true;
    } else if (op.step === 'eye') {
      this.to(op.eye.x, op.eye.y);
      h.grip = true;
    } else if (op.step === 'heart') {
      op.choose('core_biosync');
      if (!op.chromeAt.set) {
        this.to(...(op.chromeAt.held ? BED : ([op.chromeAt.x, op.chromeAt.y] as const)));
        h.grip = true;
      } else h.press = h.grip = Math.abs(op.beat) < 0.02;
    } else if (op.step === 'sew') {
      this.to(...op.stitchAt(op.done));
      h.grip = true;
    }
    h.at = { x: this.x, y: this.y };
    op.update(DT, h);
  }
}

describe('the operation', () => {
  it('can be done by steady hands, in a couple of minutes at most, and gets gold', () => {
    const op = new Operation();
    const seen: OpStep[] = ['cut'];
    const events = new Set<OpEvent>();
    op.on = (e) => {
      events.add(e);
      if (e === 'step') seen.push(op.step);
    };
    const s = new Surgeon(op);
    for (let i = 0; i < 60 * 150 && op.step !== 'done'; i++) s.step();
    expect(op.step).toBe('done');
    expect(seen).toEqual(['cut', 'bubbles', 'nerves', 'scrap', 'eye', 'heart', 'sew']);
    expect(op.time).toBeGreaterThan(20);
    expect(op.time).toBeLessThan(120);
    expect(op.misses, 'misses').toBeLessThanOrEqual(5);
    // The fish, the spring and the eye always get away once.
    expect(events).toContain('slip');
    expect(op.chrome).toBe('core_biosync');
  });

  it('takes back a bit of the cut when the knife slips, never all of it', () => {
    const op = new Operation();
    const s = new Surgeon(op);
    while (op.done < 80) s.step();
    const at = op.done;
    op.update(DT, { ...idle, grip: true, at: { x: CUT[at][0], y: CUT[at][1] + 120 } });
    expect(op.misses).toBe(1);
    expect(op.done).toBeLessThan(at);
    expect(op.done).toBeGreaterThan(at - 30);
    expect(op.medal).toBe('gold');
  });

  it('lets nobody rush along the line', () => {
    const op = new Operation();
    op.update(DT, { ...idle, grip: true, at: { x: CUT[0][0], y: CUT[0][1] } });
    const end = CUT[CUT.length - 1];
    op.update(DT, { ...idle, grip: true, at: { x: end[0], y: end[1] } });
    expect(op.step).toBe('cut');
    expect(op.misses).toBe(1);
  });

  it('needs the other hand where the wound closes', () => {
    const op = new Operation();
    op.help();
    expect(op.step).toBe('bubbles');
    const coin = op.things[0];
    const at = { x: coin.x, y: coin.y };
    for (let i = 0; i < 60; i++) op.update(DT, { ...idle, at, grip: true });
    expect(op.held).toBeNull();
    for (let i = 0; i < 60 && !op.held; i++) op.update(DT, { ...idle, at, grip: true, hold: true });
    expect(op.held).toBe(coin);
    for (let i = 0; i < 90 && op.held; i++) op.update(DT, { ...idle, at, grip: true });
    expect(op.held).toBeNull();
    expect(op.misses).toBe(1);
    expect(coin.state).toBe('in');
  });

  it('can always be got through: Skarv takes over any step', () => {
    const op = new Operation();
    for (let i = 0; i < 7; i++) op.help();
    expect(op.step).toBe('done');
    expect(op.chrome).toBeTruthy();
  });

  it('has a painting for every layer and everything in it', () => {
    for (const id of ['1', '2', '3', '4', '5', '6', 'coin', 'button', 'tooth', 'fish', 'key', 'spring', 'screw', 'bolt', 'fork']) expect(existsSync(`src/assets/art/scenes/op-${id}.webp`), id).toBe(true);
    for (const [x, y] of [...CUT, ...NODES]) {
      expect(x).toBeGreaterThan(40);
      expect(x).toBeLessThan(OP_W - 40);
      expect(y).toBeGreaterThan(40);
      expect(y).toBeLessThan(OP_H - 40);
    }
  });
});
