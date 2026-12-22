/**
 * One thumb stick on the glass. The base settles where the thumb lands and follows if the thumb
 * goes too far, so nobody has to look down to find it. Knows nothing about the page.
 */
/** Part of the travel that counts as no direction at all. */
export const DEAD = 0.14;
/** The base is dragged along when the thumb is this many travels away. */
const TETHER = 1.4;
/** A flick goes from the middle to the edge within this many milliseconds. */
const FLICK_TIME = 170;
/** A thumb that lies still sends nothing, so a flick starts at most this long before its first event. */
const EVENT_GAP = 40;

export class VirtualStick {
  /** The pointer that holds the stick, or null. */
  pointer: number | null = null;
  baseX = 0;
  baseY = 0;
  /** Direction and strength after the dead zone, each -1..1. */
  x = 0;
  y = 0;
  /** Where the thumb is from the base, in travels, at most 1 long. */
  pushX = 0;
  pushY = 0;
  /** Seconds since the thumb landed. */
  age = 0;
  /** True once the thumb has left the dead zone. */
  dragged = false;
  /** Time of the latest event in which the stick was not pushed up. */
  private calmAt = 0;
  private calm = true;
  private armed = false;
  private flicked = false;

  /** `travel` is the distance from rest to full push. */
  constructor(public travel = 50) {}

  /** Times are in milliseconds, as events carry them. */
  press(pointer: number, x: number, y: number, now: number): void {
    this.pointer = pointer;
    this.baseX = x;
    this.baseY = y;
    this.age = 0;
    this.dragged = false;
    this.calmAt = now;
    this.calm = true;
    this.armed = true;
    this.set(0, 0);
  }

  move(x: number, y: number, now: number): void {
    let dx = x - this.baseX;
    let dy = y - this.baseY;
    const far = Math.hypot(dx, dy);
    const most = this.travel * TETHER;
    if (far > most) {
      this.baseX += dx * (1 - most / far);
      this.baseY += dy * (1 - most / far);
      dx *= most / far;
      dy *= most / far;
    }
    this.set(dx / this.travel, dy / this.travel);
    this.feelFlick(now);
  }

  release(): void {
    this.pointer = null;
    this.set(0, 0);
  }

  /** Call once a frame. True if the stick was flicked straight up since the last call. */
  update(dt: number): boolean {
    if (this.pointer !== null) this.age += dt;
    const up = this.flicked;
    this.flicked = false;
    return up;
  }

  /** Works on the time of the events, so a slow frame never eats a flick. */
  private feelFlick(now: number): void {
    if (this.pushY > -0.45) {
      this.calmAt = now;
      this.calm = true;
      this.armed = true;
      return;
    }
    if (this.calm) {
      this.calm = false;
      this.calmAt = Math.max(this.calmAt, now - EVENT_GAP);
    }
    if (this.armed && this.pushY < -0.82 && Math.abs(this.pushX) < -this.pushY * 0.7) {
      this.armed = false;
      if (now - this.calmAt < FLICK_TIME) this.flicked = true;
    }
  }

  private set(dx: number, dy: number): void {
    const len = Math.hypot(dx, dy);
    const k = len > 1 ? 1 / len : 1;
    this.pushX = dx * k;
    this.pushY = dy * k;
    const mag = Math.min(1, len);
    if (mag <= DEAD) {
      this.x = this.y = 0;
      return;
    }
    this.dragged = true;
    // Starts from zero at the edge of the dead zone, so there is no jump.
    const out = (mag - DEAD) / (1 - DEAD) / len;
    this.x = dx * out;
    this.y = dy * out;
  }
}
