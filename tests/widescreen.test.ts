import { it, expect } from 'vitest';
import { margin } from '../src/rendering/world/Widescreen';

it('fills only unused horizontal space and keeps the central scale uniform', () => {
  for (const [w, h] of [[1920,1080], [1280,720], [852,393], [3440,1440]]) {
    const wing = margin(w,h) * h / 800;
    expect((w - 2 * wing) / 1200).toBeCloseTo(h / 800);
  }
  expect(margin(1920,1080) * 1080 / 800).toBeCloseTo(150);
  for (const [w,h] of [[1200,800], [393,852], [400,0]]) expect(margin(w,h)).toBe(0);
});
