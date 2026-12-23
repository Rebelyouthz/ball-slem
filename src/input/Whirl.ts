/** Radians the aim has to go around, and what is taken off every second so that ordinary aiming never adds up. */
const LAP = 4.5;
const LEAK = 2.6;
const TAU = Math.PI * 2;

/** Feels when the aim is whirled once around: the sign for shooting in every direction. */
export class Whirl {
  private last = 0;
  private sum = 0;
  private on = false;

  /** `active` is false while nobody aims. Returns the way it went around, 1 or -1, or 0. */
  update(dt: number, x: number, y: number, active: boolean): number {
    if (!active) {
      this.on = false;
      this.sum = 0;
      return 0;
    }
    const at = Math.atan2(y, x);
    if (!this.on) {
      this.on = true;
      this.last = at;
      return 0;
    }
    let d = at - this.last;
    d -= Math.round(d / TAU) * TAU;
    this.last = at;
    // Turning the other way starts over.
    if (d * this.sum < 0) this.sum = 0;
    this.sum += d;
    this.sum = Math.sign(this.sum) * Math.max(0, Math.abs(this.sum) - LEAK * dt);
    if (Math.abs(this.sum) < LAP) return 0;
    const way = Math.sign(this.sum);
    this.sum = 0;
    return way;
  }
}
