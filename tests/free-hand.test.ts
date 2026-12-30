import { describe, expect, it } from 'vitest';
import { FreeHand, type HandInput } from '../src/rendering/vex/Hands';

/** The line starts in this hand. If the hand is nowhere, so is the line, while Vex goes on swinging in it. */
const swinging = { x: 300, y: 300, r: 22, vx: 200, vy: 0, grappleActive: true, grappleX: 360, grappleY: 180, onGround: false } as unknown as HandInput;
const hold = (hand: FreeHand, dt: number, n: number) => { for (let i = 0; i < n; i++) hand.update(dt, swinging, 12, 0, () => 24); };
const near = (hand: FreeHand) => Math.hypot(hand.x, hand.y) < 90;

describe('the hand that holds the line', () => {
  it('stays on the body when the phone stutters', () => {
    const hand = new FreeHand();
    hold(hand, 0.05, 400);
    expect(near(hand)).toBe(true);
  });

  it('comes back if it was ever lost', () => {
    const hand = new FreeHand();
    hand.x = NaN;
    hold(hand, 1 / 120, 60);
    expect(near(hand)).toBe(true);
  });
});
