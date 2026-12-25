import type { Enemy } from '../world/Entities';

/** A line cast, a pass above a real head, then one short opportunity to come back. */
export class YoYo {
  private lastX = NaN;
  private head: Enemy | null = null;
  private direction = 0;
  private releaseX = NaN;
  private turn = -Infinity;
  private expires = -Infinity;

  clear(x = NaN): void {
    this.lastX = x;
    this.head = null;
    this.releaseX = NaN;
    this.turn = this.expires = -Infinity;
  }

  /** Sample actual positions, including any collision corrections, not a projected swing. */
  sweep(x: number, y: number, enemies: readonly Enemy[], now: number): void {
    const from = this.lastX;
    this.lastX = x;
    if (!Number.isFinite(from) || from === x) return;
    let gap = 200;
    for (const e of enemies) {
      if (e.dead || e.isHoloDummy || e.hijacked || e.latched) continue;
      if (from < x ? e.x <= from || e.x > x : e.x >= from || e.x < x) continue;
      const above = e.y - e.r - y;
      if (above < 12 || above > gap) continue;
      gap = above;
      this.head = e;
      this.direction = Math.sign(x - from);
      this.turn = -Infinity;
      this.expires = now + 1.15;
    }
  }

  /** Pulse once at the outer turn. A touch release can land a few frames late. */
  atTurn(x: number, along: number, now: number): Enemy | null {
    if (!this.head || this.head.dead || now > this.expires || Number.isFinite(this.turn)) return null;
    if ((x - this.head.x) * this.direction < 32 || Math.abs(along) > 145) return null;
    this.turn = now;
    return this.head;
  }

  letGo(x: number, now: number): boolean {
    if (!this.head || this.head.dead || now - this.turn > .23 || now > this.expires) {
      this.clear();
      return false;
    }
    this.lastX = NaN;
    this.releaseX = x;
    this.expires = now + 1.45;
    return true;
  }

  bounce(target: object, x: number, now: number): boolean {
    const success = this.head === target && now <= this.expires && (this.releaseX - x) * this.direction >= 20;
    this.clear();
    return success;
  }
}
