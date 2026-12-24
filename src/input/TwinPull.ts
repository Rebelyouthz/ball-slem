/** Seconds within which the second stick has to follow the first. */
const TOGETHER = 0.28;
const FAR = 0.62;
const BACK = 0.4;

/**
 * Both sticks pulled straight down at the same time. One stick down is diving or aiming, and that
 * goes on all the time, so only two that go down together count.
 */
export class TwinPull {
  /** Seconds each stick has been down. Below 0: it is not. */
  private left = -1;
  private right = -1;

  private follow(age: number, x: number, y: number, dt: number): number {
    if (age >= 0) return y > BACK ? age + dt : -1;
    return y > FAR && Math.abs(x) < y * 0.85 ? 0 : -1;
  }

  /** Call once a frame. True once for every pull. */
  update(dt: number, lx: number, ly: number, rx: number, ry: number): boolean {
    const before = this.left >= 0 && this.right >= 0;
    this.left = this.follow(this.left, lx, ly, dt);
    this.right = this.follow(this.right, rx, ry, dt);
    return !before && this.left >= 0 && this.right >= 0 && Math.max(this.left, this.right) <= TOGETHER;
  }
}
