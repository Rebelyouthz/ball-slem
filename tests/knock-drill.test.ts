import { expect, it } from 'vitest';
import { KnockDrill, FLOOR_Y, BEAM } from '../src/game/KnockDrill';
import { ARMS, HOLD } from '../src/game/CeilingRules';

const radius = 21.4;
it.each([30,60,120])('supports repeated knocks on gold in both directions and at either pace at %i Hz', hz => {
  for (const slow of [true,false]) {
    const d = new KnockDrill(slow,radius);
    expect(d.cue).toBe('knock');
    for (let i=0; i<3; i++) {
      for (let f=0; f<6*hz && !d.ready; f++) d.advance(1/hz);
      expect(d.cue).toBe('knockNow');
      d.start();
      for (let f=0; f<hz && !d.grip; f++) d.advance(1/hz);
      expect(d.cue).toBe('flipped');
      expect(d.success).toBe(true);
      expect(d.y).toBeCloseTo(BEAM.y+BEAM.h+radius*ARMS);
      if (i===1) d.held=false;
      for(let f=0; f<3*hz && d.active; f++) d.advance(1/hz);
      expect(d.active).toBe(false);
      expect(d.peeled-d.impact).toBeCloseTo(i===1?.075:HOLD,1);
      expect(d.y).toBe(FLOOR_Y);
      if(i<2)for(let f=0; f<5*hz && d.direction===(i===0?1:-1); f++)d.advance(1/hz);
    }
  }
});

it('distinguishes a cut hop from hitting the right place too soon', () => {
  const d = new KnockDrill(false,radius);
  d.start();
  d.held=false;
  for(let f=0; f<90 && d.active; f++)d.advance(1/120);
  expect(d.cue).toBe('shortHop');
  expect(d.success).toBe(false);
  const early = new KnockDrill(true,radius);
  early.start();
  for(let f=0; f<90 && !early.grip; f++)early.advance(1/120);
  expect(early.cue).toBe('wide');
  expect(early.success).toBe(false);
});
