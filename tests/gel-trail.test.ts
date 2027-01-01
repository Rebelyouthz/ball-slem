import { expect, it, vi } from 'vitest';
import { VexTrail } from '../src/rendering/vex/Trail';

it('leaves finite beads in a scrolling turn and clears them after a teleport', () => {
  const trail = new VexTrail();
  const dot = vi.fn(), edge = vi.fn();
  const ctx = { beginPath(){}, closePath(){}, moveTo(){}, fill(){}, save(){}, restore(){}, ellipse:dot, lineTo:edge } as unknown as CanvasRenderingContext2D;
  for(let i=0;i<24;i++){
    trail.update(1/90,1,1);
    trail.point(i*5,Math.abs(12-i)*4);
  }
  trail.draw(ctx,115,44,21,'#eee');
  expect(dot.mock.calls.length).toBeGreaterThan(0);
  expect(dot.mock.calls.length).toBeLessThanOrEqual(12);
  for (const n of [...dot.mock.calls,...edge.mock.calls].flat()) expect(Number.isFinite(n)).toBe(true);
  dot.mockClear();
  trail.draw(ctx,640,73,21,'#eee');
  trail.draw(ctx,115,44,21,'#eee');
  expect(dot).not.toHaveBeenCalled();
});
