import '../tools/balance/browser';
import { describe, expect, it } from 'vitest';
import { flares } from '../src/core/Flares';
import { RAYS, ShadowMap } from '../src/rendering/light/ShadowMap';
import type { GpuPointLight } from '../src/rendering/WebGLPostFX';

const lamp = (x: number, y: number, more: Partial<GpuPointLight> = {}): GpuPointLight => ({ x, y, z: 60, radius: 400, r: 1, g: 1, b: 1, intensity: 1, isPlayerLight: false, ...more });
/** How far the light gets that way, in px. */
const far = (m: ShadowMap, row: number, dx: number, dy: number, radius = 400): number => (m.data[row * RAYS + (Math.floor((Math.atan2(dy, dx) / (Math.PI * 2) + 0.5) * RAYS) % RAYS)] / 255) * radius;

describe('the shadow map', () => {
  it('stops the light at a ledge and lets it past on both sides', () => {
    const m = new ShadowMap(2);
    m.box(150, 300, 100, 20);
    m.build([lamp(200, 200)], 1);
    expect(far(m, 0, 0, 1)).toBeCloseTo(100, -1);
    expect(far(m, 0, 1, 0)).toBe(400);
    expect(far(m, 0, 0, -1)).toBe(400);
    expect(far(m, 0, 120, 100)).toBe(400);
  });
  it('works across the seam where the circle begins', () => {
    const m = new ShadowMap(1);
    m.box(50, 180, 20, 40);
    m.disc(100, 100, 15);
    m.build([lamp(200, 200)], 1);
    for (const dy of [-0.05, 0, 0.05]) expect(far(m, 0, -1, dy)).toBeLessThan(140);
    expect(far(m, 0, -1, -1)).toBeLessThan(150);
    expect(far(m, 0, 1, 0)).toBe(400);
  });
  it('moves with the lamp, forgets the last picture, and never puts Vex in his own way', () => {
    const m = new ShadowMap(2);
    m.disc(200, 200, 20, true);
    m.build([lamp(230, 200, { isPlayerLight: true }), lamp(260, 200)], 2);
    expect(far(m, 0, -1, 0)).toBe(400);
    expect(far(m, 1, -1, 0)).toBeLessThan(70);
    m.clear();
    m.build([lamp(260, 200), lamp(260, 200)], 2);
    expect(m.data.every((v) => v === 255)).toBe(true);
  });
  it('lets a lamp shine that sits in what it hangs from', () => {
    const m = new ShadowMap(1);
    m.box(100, 190, 200, 20);
    m.build([lamp(200, 200)], 1);
    expect(m.data.every((v) => v === 255)).toBe(true);
  });
});

describe('the gun', () => {
  it('burns on between quick shots and is out soon after the last one', () => {
    flares.clear();
    let low = 9;
    for (let i = 0; i < 60; i++) {
      if (i % 8 === 0) flares.fire('#fff', 1);
      flares.update(1 / 60, 0);
      if (i > 8) low = Math.min(low, flares.muzzle.level);
    }
    // No blinking: it never gets dark while the trigger is held.
    expect(low).toBeGreaterThan(0.28);
    for (let i = 0; i < 45; i++) flares.update(1 / 60, 0);
    expect(flares.muzzle.level).toBe(0);
  });
});
