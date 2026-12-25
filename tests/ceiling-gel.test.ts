import '../tools/balance/browser';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { sheetOffset, sheetX, sheetY, slime, SlimeDrops } from '../src/core/SlimeDrops';
import { GameSimulation } from '../src/game/GameSimulation';
import { hold, HOLD, meetCeiling } from '../src/game/dive/Cling';
import { loseSlime, resetSlime } from '../src/game/dive/Slime';
import { input } from '../src/input/InputManager';
import { CeilingContact } from '../src/physics/CeilingContact';
import { JellyBody, RING, type JellyDrive } from '../src/physics/JellyBody';
import type { Platform } from '../src/world/Entities';

const dt = 1 / 120;
function deck(angle = 0): Platform {
  return { x: 224, y: 460, w: 192, h: 20, angle, type: 'tipping', broken: false } as Platform;
}

describe('gel on an underside', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    resetSlime();
  });

  it('plants the hands in turn and keeps the grip inside the ledge', () => {
    const pl = deck(.25);
    const c = new CeilingContact();
    for (const rx of [0, 64, 80, 192]) {
      c.sample(pl, sheetX(pl, rx, pl.h), 500, 165, .5);
      for (const side of [-1, 1]) {
        const x = c.handX(side, 20);
        expect(x).toBeGreaterThan(c.left);
        expect(x).toBeLessThan(c.right);
        const lifted = rx === 80 ? side > 0 : side < 0;
        expect(c.handY(side, x) - c.at(x)).toBeCloseTo(lifted ? 6 : 0);
      }
    }
  });

  it.each([-.32, 0, .32])('presses the crown against a slope of %f, sags and springs free', angle => {
    const pl = deck(angle);
    const c = new CeilingContact().sample(pl, 320, 494, 0, HOLD);
    const j = new JellyBody(20, () => .5);
    const d: JellyDrive = { vx:0, vy:0, r:20, squishX:1, squishY:1, shear:0, onGround:false,
      wall:0, ledgeL:-500, ledgeR:500, wallL:-500, wallR:500, pullX:0, pullY:0, ceiling:c };
    for (let i=0; i<70; i++) j.update(dt,d);
    const before = j.skinY(Math.PI/2);
    c.sample(pl, 320, 494, 0, .05);
    for (let i=0; i<60; i++) j.update(dt,d);
    for (let i=0; i<RING; i++) expect(j.y[i]).toBeGreaterThanOrEqual(c.at(j.x[i]) - .001);
    expect(j.skinY(Math.PI/2)).toBeGreaterThan(before + 1);
    expect(j.skinY(1.5*Math.PI)).toBeCloseTo(c.at(j.skinX(1.5*Math.PI)), 0);
    d.ceiling = undefined;
    for (let i=0; i<120; i++) j.update(dt,d);
    expect(j.skinY(Math.PI/2)).toBeLessThan(before);
    expect(Math.abs(j.midY)).toBeLessThan(2);
  });

  it('keeps an underside root local while the deck rotates and scrolls', () => {
    const pl = deck(.28);
    const s = new SlimeDrops(8);
    const j = new JellyBody(20, () => .5);
    const x = sheetX(pl, 150, pl.h);
    expect(sheetOffset(pl, x, pl.h)).toBeCloseTo(150);
    s.strand(x, 0, -Math.PI/2, 4, 80, pl, false, pl.h);
    pl.x += 72;
    pl.y -= 90;
    pl.angle = -.33;
    s.scroll(90);
    const ax = sheetX(pl,150,pl.h), ay = sheetY(pl,150,pl.h);
    s.pull(dt, ax, ay + 85, j);
    expect(s.alive).toBe(0);
    s.pull(dt, ax, ay + 112, j);
    expect(s.alive).toBe(2);
    expect(s.x[0]).toBeCloseTo(ax, 2);
    expect(s.y[0]).toBeGreaterThan(ay);
  });

  it('splashes below the contact and peels three strands on release without a second jump', () => {
    resetSlime();
    const sim = new GameSimulation();
    const pl = deck(.2);
    sim.platforms = [pl];
    const p = sim.player;
    Object.assign(p,{ hop:true, onGround:false, x:320, y:490, vx:0, vy:-490 });
    const button = vi.spyOn(input,'isHeld').mockReturnValue(true);
    meetCeiling(sim, 500);
    expect(p.cling).toBe(HOLD);
    expect(slime.alive).toBe(4);
    for (let i=0; i<slime.capacity; i++) if (slime.life[i]>0) {
      expect(slime.y[i]).toBeGreaterThan(sheetY(pl, sheetOffset(pl, slime.x[i], pl.h), pl.h));
    }
    slime.clear();
    for (let i=0; i<12; i++) hold(sim,dt,0);
    button.mockReturnValue(false);
    hold(sim,dt,0);
    expect(p.cling).toBe(0);
    expect(p.vy).toBe(60);
    loseSlime(sim,dt);
    loseSlime(sim,dt);
    slime.pull(dt,p.x,p.y + 120,new JellyBody(p.r,() => .5));
    expect(slime.alive).toBe(6);
  });

  it.each(['dash', 'rope', 'broken'] as const)('clears the old grip after %s', reason => {
    resetSlime();
    const sim = new GameSimulation();
    const pl = deck();
    sim.platforms = [pl];
    const p = sim.player;
    Object.assign(p, { clingTo:pl, cling:.5, onGround:false, x:320, y:494, vy:0,
      dashTimer:reason === 'dash' ? .2 : 0, grappleActive:reason === 'rope' });
    pl.broken = reason === 'broken';
    const strands = vi.spyOn(slime, 'strand');
    hold(sim,dt,0);
    expect(p.cling).toBe(0);
    loseSlime(sim,dt);
    expect(p.clingTo).toBeNull();
    expect(strands).toHaveBeenCalledTimes(pl.broken ? 0 : 3);
    slime.clear();
    loseSlime(sim,dt);
    expect(strands).toHaveBeenCalledTimes(pl.broken ? 0 : 3);
  });
});
