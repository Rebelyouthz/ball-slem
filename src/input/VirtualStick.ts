/**
 * One thumb stick on the glass. The base leans towards where the thumb lands and follows if the thumb
 * goes too far, so nobody has to look down to find it. But it is tied to its home and never wanders
 * off over anything else on the screen. Knows nothing about the page.
 */
/** Part of the travel that counts as no direction at all: a trembling thumb, and no more than that. */
export const DEAD = 0.05;
/** For aiming, where a direction out of two pixels would point anywhere. */
export const DEAD_AIM = 0.14;
/** The base is dragged along when the thumb is this many travels away. */
const TETHER = 1.4;
/** Less than this upwards is not up, and more than that is a flick. */
const CALM = -0.45;
const UP = -0.82;
/** A flick goes from the middle to the edge within this many milliseconds. */
const FLICK_TIME = 170;
/** A thumb that lies still sends nothing, so a flick starts at most this long before its first event. */
const EVENT_GAP = 40;

export class VirtualStick {
  /** The pointer that holds the stick, or null. */
  pointer: number | null = null;
  baseX = 0;
  baseY = 0;
  private homeX = 0;
  private homeY = 0;
  /** How far the base can get from home. */
  private slackX = Infinity;
  private slackY = Infinity;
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

  /** How many times longer than a flick the way to full push is: a long stick must not make the jump slower. */
  reach = 1;

  /** `travel` is the distance from rest to full push. */
  constructor(public travel = 50, private dead = DEAD) {}

  /** Ties the base to a place. */
  tie(x: number, y: number, slackX: number, slackY: number): void {
    this.homeX = x;
    this.homeY = y;
    this.slackX = slackX;
    this.slackY = slackY;
  }

  private settle(x: number, y: number): void {
    this.baseX = Math.max(this.homeX - this.slackX, Math.min(this.homeX + this.slackX, x));
    this.baseY = Math.max(this.homeY - this.slackY, Math.min(this.homeY + this.slackY, y));
  }

  /** Times are in milliseconds, as events carry them. */
  press(pointer: number, x: number, y: number, now: number): void {
    this.pointer = pointer;
    this.settle(x, y);
    this.age = 0;
    this.set((x - this.baseX) / this.travel, (y - this.baseY) / this.travel);
    this.dragged = false;
    this.calmAt = now;
    // A thumb that lands above the middle is no flick.
    this.calm = this.armed = this.pushY > CALM / this.reach;
  }

  move(x: number, y: number, now: number): void {
    let dx = x - this.baseX;
    let dy = y - this.baseY;
    const far = Math.hypot(dx, dy);
    const most = this.travel * TETHER;
    if (far > most) {
      this.settle(this.baseX + dx * (1 - most / far), this.baseY + dy * (1 - most / far));
      dx = x - this.baseX;
      dy = y - this.baseY;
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
    if (this.pushY > CALM / this.reach) {
      this.calmAt = now;
      this.calm = true;
      this.armed = true;
      return;
    }
    if (this.calm) {
      this.calm = false;
      this.calmAt = Math.max(this.calmAt, now - EVENT_GAP);
    }
    if (this.armed && this.pushY < UP / this.reach && Math.abs(this.pushX) < -this.pushY * 0.7) {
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
    if (mag <= this.dead) {
      this.x = this.y = 0;
      return;
    }
    this.dragged = true;
    // Starts from zero at the edge of the dead zone, so there is no jump.
    const out = (mag - this.dead) / (1 - this.dead) / len;
    this.x = dx * out;
    this.y = dy * out;
  }
}
