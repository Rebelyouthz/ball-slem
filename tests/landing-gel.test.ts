import '../tools/balance/browser';
import { expect, it, vi } from 'vitest';
import { slime, sheetOffset, sheetY } from '../src/core/SlimeDrops';
import { GameSimulation } from '../src/game/GameSimulation';
import { BRIDGE_DECK } from '../src/game/dive/Deck';
import { landSplash, loseSlime, resetSlime } from '../src/game/dive/Slime';
import type { Platform } from '../src/world/Entities';

it('reuses landing drops to curl higher off steel and skim low across ice', () => {
  const sim = new GameSimulation();
  sim.startRun('GEL');
  Object.assign(sim.player,{x:320,vx:0});
  const tips = vi.spyOn(slime,'crest');
  const drops = vi.spyOn(slime,'spawn');
  try {
    function impact(type: Platform['type'], power: number) {
      resetSlime();
      tips.mockClear();
      drops.mockClear();
      landSplash(sim, {...BRIDGE_DECK, x:120, w:400, type, y:340}, 340, power);
      expect(drops.mock.calls.length).toBeLessThanOrEqual(26);
      return tips.mock.calls.map(([,vx,vy])=>[Math.abs(vx), -vy]);
    }
    expect(impact('ice', .3)).toEqual([]);
    const steel = impact('bridge',1), ice = impact('ice',1), soft = impact('moss',1);
    expect(steel).toHaveLength(2);
    expect(steel[0]).toEqual(steel[1]);
    expect(ice[0][0]).toBeGreaterThan(steel[0][0]);
    expect(ice[0][1]).toBeLessThan(soft[0][1]);
    expect(soft[0][1]).toBeLessThan(steel[0][1]);
  } finally { vi.restoreAllMocks(); }
});

it('roots a footprint in the tilted deck and carries its spray with the rail', () => {
  const sim = new GameSimulation();
  sim.startRun('RAIL');
  const pl = {...BRIDGE_DECK, x:120, w:400, y:340, angle:.18, surfaceVx:210};
  Object.assign(sim.player,{x:400,vx:420,vy:0,onGround:true,groundPlat:pl});
  const spawn = vi.spyOn(slime,'spawn');
  try {
    for(let i=0;i<10;i++) loseSlime(sim,1/120);
    const step = spawn.mock.calls.find(args=>args[6]===.8)!;
    expect(step[1]).toBeCloseTo(sheetY(pl, sheetOffset(pl,step[0]))-2);
    expect(step[2]).toBeGreaterThan(0);
  } finally { vi.restoreAllMocks(); }
});
