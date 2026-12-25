import { CUT_PULL, FALL_PULL, GRAVITY, HOP_SPEED, TOP_PULL, TOP_SPEED } from './Gravity';
import { ARMS, HOLD, KNOCK_RANGE, TOUCH } from './CeilingRules';

const STEP = 1 / 120;
const WALK = 146;
const HALF = 130;
const RADIUS = 21;
export const BEAM = { x: 52, y: 120, w: 360, h: 24, angle: 0, broken: false };
export const CENTER = BEAM.x + BEAM.w / 2;
export const FLOOR_Y = 216;

/** Practice uses an unmodified hop and the same underside and knock distances as a dive. */
export class KnockDrill {
  active = false;
  held = false;
  success = false;
  time = 0;
  y = FLOOR_Y;
  vy = 0;
  bugX = CENTER - HALF;
  direction = 1;
  grip = 0;
  impact = -Infinity;
  peeled = -Infinity;
  side = 1;
  private carry = 0;
  private result: 'flipped' | 'shortHop' | 'wide' | undefined;
  private readonly stop: number;
  private readonly lead: number;

  constructor(readonly slow: boolean, radius: number) {
    this.stop = BEAM.y + BEAM.h + radius * ARMS;
    // Predict where the beetle will be at contact, not at takeoff.
    let y = FLOOR_Y, v = -HOP_SPEED, ticks = 0;
    while (y > this.stop && v < 0) {
      y += (v += GRAVITY * STEP) * STEP;
      ticks++;
    }
    this.lead = WALK * ticks * STEP;
  }

  get age() { return this.time - this.impact; }
  get ready() {
    return !this.active && Math.abs(this.bugX + this.direction * this.lead - CENTER) <= KNOCK_RANGE + RADIUS;
  }
  get cue() {
    if (this.result) return this.result;
    if (this.active) return 'reach';
    return this.ready ? 'knockNow' : 'knock';
  }
  start() {
    if (this.active) return;
    this.active = this.held = true;
    this.result = undefined;
    this.success = false;
    this.impact = this.peeled = -Infinity;
    this.vy = -HOP_SPEED;
  }
  advance(dt: number) {
    this.carry += Math.min(dt, .1) * (this.slow ? .55 : 1);
    while (this.carry >= STEP - 1e-10) {
      this.carry -= STEP;
      this.time += STEP;
      this.step();
    }
  }
  private step() {
    if (!this.success || !this.active) {
      this.bugX += this.direction * WALK * STEP;
      if (Math.abs(this.bugX - CENTER) >= HALF) this.direction = -Math.sign(this.bugX - CENTER);
    }
    if (!this.active) {
      if (this.age >= 1.15 || (this.age > .42 && this.ready)) this.result = undefined;
      return;
    }
    if (this.grip > 0) {
      this.grip -= STEP;
      if (this.grip > 0 && (this.held || this.age < TOUCH)) return;
      this.grip = 0;
      this.peeled = this.time;
      this.vy = 60;
    }
    let factor = Math.abs(this.vy) < TOP_SPEED ? TOP_PULL : this.vy > 35 ? FALL_PULL : 1;
    if (!this.held && this.vy < -85) {
      factor = CUT_PULL;
      this.vy *= Math.pow(.86, STEP * 60);
    }
    this.vy += factor * GRAVITY * STEP;
    this.y += this.vy * STEP;
    if (this.y <= this.stop && this.vy < 0) {
      this.y = this.stop;
      this.vy = 0;
      this.impact = this.time;
      this.grip = this.held ? HOLD : TOUCH;
      this.success = Math.abs(this.bugX - CENTER) <= KNOCK_RANGE + RADIUS;
      this.side = Math.sign(this.bugX - CENTER) || this.direction;
      this.result = this.success ? 'flipped' : 'wide';
    } else if (this.y >= FLOOR_Y) {
      this.y = FLOOR_Y;
      this.vy = 0;
      if (!this.result) {
        this.result = 'shortHop';
        this.impact = this.time;
      }
      this.active = false;
    }
  }
}
