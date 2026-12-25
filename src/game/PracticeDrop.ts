import { FALL_PULL, FALL_SPEED, fallTime, GRAVITY } from './Gravity';
import { contactHands, DOWN_CALL, GUIDED_SPEED, heightOf, judgeLanding, LandingHands, LATE, leadTime, SLOW_AT, type Verdict } from './Landing';

// A fixed ledge, with no equipment modifiers or changes to the current dive.
const GAP = 1150;
const HEIGHT = heightOf(GAP);
const TIME = fallTime(GAP, 0);
const LEAD = leadTime(HEIGHT);
const ACCELERATION = GRAVITY * FALL_PULL;

export class PracticeDrop {
  readonly hands = new LandingHands();
  readonly duration = TIME;
  left = TIME;
  result: Verdict | null = null;
  offset = Infinity;
  private speed = 1;

  constructor(readonly guided: boolean) {}

  get fraction(): number {
    const time = Math.min(TIME, TIME - this.left);
    const accelerating = Math.min(time, FALL_SPEED / ACCELERATION);
    return (0.5 * ACCELERATION * accelerating ** 2 + FALL_SPEED * (time - accelerating)) / GAP;
  }

  get cue() {
    if (this.result) return 'result';
    if (this.hands.done || this.hands.both < 1) return 'caught';
    if (this.left > LEAD) return 'ready';
    if (this.hands.up > LEAD) return 'up';
    return this.left > DOWN_CALL ? 'hold' : 'down';
  }

  advance(dt: number, y: number, rightUp = false, jump = false): void {
    if (this.result) return;
    const target = this.guided && this.left < SLOW_AT ? GUIDED_SPEED : 1;
    this.speed += (target - this.speed) * Math.min(1, dt * 14);
    const elapsed = Math.min(this.left + LATE, this.speed * dt);
    this.left -= elapsed;
    this.hands.feel(elapsed, y, rightUp, jump);
    if (this.left > 0 || (!this.hands.done && this.left > -LATE + 1e-8)) return;
    const seen = contactHands(this.hands, -this.left);
    this.offset = Math.min(seen.down, seen.both);
    this.result = judgeLanding(seen, HEIGHT, 0.19);
  }
}
