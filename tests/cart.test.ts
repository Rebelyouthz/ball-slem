import { beforeEach, describe, expect, it } from 'vitest';
import { newSave, saveStore } from '../src/rpg/SaveStore';
import { wipeDisk } from '../tools/balance/browser';
import { GameSimulation } from '../src/game/GameSimulation';
import { bus } from '../src/core/EventBus';
import { type Cart, CHANCES, enterCart, HALF, lead, leanOf, rideOn, screenY } from '../src/game/cart/Cart';
import { heightAt, LEGS, needOf, POINTS, ROOF } from '../src/game/cart/Line';
import { plugged } from '../src/game/cart/Plug';
import { input } from '../src/input/InputManager';
import { rpg } from '../src/rpg/Progression';

const DT = 1 / 120;
beforeEach(() => {
  wipeDisk();
  saveStore.data = newSave();
  rpg.reset();
  input.clearPresses();
  input.moveX = input.moveY = 0;
});

function board(): { sim: GameSimulation; c: Cart; won: () => boolean | null } {
  const sim = new GameSimulation();
  sim.startRun('ore');
  let end: boolean | null = null;
  enterCart(sim, (won) => (end = won));
  return { sim, c: sim.cart!, won: () => end };
}

/** Somebody who can see what comes, and has thumbs. `lazy` never does anything. */
function drive(sim: GameSimulation, c: Cart, until: () => boolean, seconds: number, lazy = false, log?: (s: string) => void): number {
  let t = 0;
  let last = 0;
  const press = new Set<string>();
  const hold = new Set<string>();
  for (; t < seconds && !until(); t += DT) {
    press.clear();
    hold.clear();
    input.moveX = input.moveY = 0;
    const view = c.leg.view;
    if (!lazy) {
      if (c.leg.id === 'station' && !c.aboard) {
        input.moveX = 1;
        if (c.ox > -150 && c.oy <= 0) press.add('jump');
      } else if (c.leg.id === 'drop') input.moveX = Math.max(-1, Math.min(1, -Math.atan2(Math.sin(c.tilt), Math.cos(c.tilt)) * 3 - c.spin * 1.2));
      else if (c.leg.id === 'wheel') press.add('jump');
      else {
        for (const o of c.leg.things) {
          const need = needOf(o, view);
          const d = o.s - c.s;
          if (!need || o.gone || d + o.w < -HALF) continue;
          const left = (d - HALF) / Math.max(200, c.v);
          if (left > 0.6) break;
          if (need === 'duck' && left < 0.2 && d > -50) input.moveY = 1;
          if (need === 'jump' && left < 0.13 && !c.air && c.aboard) press.add('jump');
          if (need === 'jump') hold.add('jump');
          if (need === 'lane' && left < 0.55 && Math.round(c.lane) === o.lane) {
            const open = [c.lane - 1, c.lane + 1, c.lane - 2, c.lane + 2].find((l) => l >= -1 && l <= 1 && !c.leg.things.some((q) => needOf(q, view) === 'lane' && q.lane === l && Math.abs(q.s - o.s) < 200));
            input.moveX = c.leaned ? 0 : Math.sign((open ?? 0) - c.lane);
          }
          if (need === 'out' && c.aboard) {
            hold.add('jump');
            if (left < 0.34 && !c.air) press.add('jump');
            else if (c.air && c.vy > -60 && d + o.w > 0) press.add('jump');
          }
        }
        // When time stands still the sign says what to do.
        if (c.ask === 'jump' || c.ask === 'out') press.add('jump');
        if (c.ask === 'duck') input.moveY = 1;
        if (c.ask === 'shoot') hold.add('fire');
        if (c.foes && c.foes.hp > 0) hold.add('fire');
      }
    }
    if (saveStore.data.settings.beginner) hold.delete('fire');
    input.puppet = { x: 0, y: 0, aim: null, press, hold } as never;
    sim.fixedUpdate(DT);
    input.puppet = null;
    if (c.crashes > last) {
      log?.(`${c.leg.id} ${Math.round(c.s)} ${c.why} vid ${c.leg.things.filter((o) => Math.abs(o.s - c.s) < 150 && o.kind !== 'coin').map((o) => o.kind)}`);
      last = c.crashes;
    }
  }
  return t;
}

describe('the ore line', () => {
  it('can be ridden to the end by somebody with thumbs, in minutes and not in hours', () => {
    const { sim, c, won } = board();
    const seen: string[] = [];
    const t = drive(sim, c, () => won() !== null, 420, false, (s) => seen.push(s));
    expect(won(), `${c.leg.id} ${Math.round(c.s)} efter ${Math.round(t)} s: ${seen.join(' | ')}`).toBe(true);
    if (process.env.RIDE) console.log('tid', Math.round(t), 'smällar', c.crashes, 'mynt', c.coins, seen);
    expect(t).toBeGreaterThan(120);
    expect(t).toBeLessThan(600);
    expect(c.crashes).toBeLessThan(6);
    expect(c.coins).toBeGreaterThan(60);
    expect(sim.cart).toBeNull();
  });

  it('forgives a short tap on the way under the first beam', () => {
    const { sim, c } = board();
    drive(sim, c, () => c.leg.id === 'hill', 30);
    drive(sim, c, () => c.ask === 'duck', 14, true);
    for (let i = 0; i < 24; i++) {
      input.moveY = 1;
      sim.fixedUpdate(DT);
    }
    drive(sim, c, () => c.s > 1420, 3, true);
    expect(c.crashes).toBe(0);
  });

  it('waits for whoever does nothing', () => {
    const { sim, c } = board();
    drive(sim, c, () => c.leg.id === 'hill', 30);
    drive(sim, c, () => false, 40, true);
    // Time stands still in front of the first beam.
    expect(c.ask).toBe('duck');
    expect(c.crashes).toBe(0);
  });

  it('starts again from the last lamp, with one chance less, and the third time it is over', () => {
    const { sim, c } = board();
    saveStore.data.settings.tutorialEnabled = false;
    drive(sim, c, () => c.leg.id === 'hill' && c.s > 3500, 60);
    expect(c.save).toBe(3300);
    expect(c.left).toBe(CHANCES);
    drive(sim, c, () => c.lost > 0, 30, true);
    expect(c.left).toBe(CHANCES - 1);
    drive(sim, c, () => !c.lost, 3, true);
    expect(c.s).toBeGreaterThanOrEqual(3300);
    expect(c.s).toBeLessThan(3500);
    let over = '';
    const off = bus.on('cart:over', ({ why }) => (over = why));
    drive(sim, c, () => !!over, 40, true);
    off();
    expect(over).not.toBe('');
    expect(c.left).toBe(0);
    expect(c.leg.id).toBe('pit');
    expect(c.done).toBe(true);
    expect(sim.burst?.eyes).toHaveLength(2);
    // A new cart starts at the top, and nobody is in pieces any more.
    rideOn(sim, c);
    expect(sim.burst).toBeNull();
    expect([c.leg.id, c.left, c.coins, c.done]).toEqual(['hill', CHANCES, 0, false]);
  });

  it('gives a chance back behind every door, and never more than there were', () => {
    const { sim, c } = board();
    drive(sim, c, () => c.leg.id === 'hill', 30);
    c.left = 1;
    c.s = c.leg.length - 40;
    drive(sim, c, () => c.leg.id === 'danger', 4);
    expect([c.left, c.mended]).toEqual([2, true]);
    c.left = CHANCES;
    c.s = c.leg.length - 40;
    drive(sim, c, () => c.leg.id === 'bridge', 4);
    expect(c.left).toBe(CHANCES);
  });

  it('shows the sign again to whoever has made the same mistake twice', () => {
    const { sim, c } = board();
    drive(sim, c, () => c.leg.id === 'hill' && c.s > 600, 40);
    c.known.add('duck');
    for (let i = 0; i < 2; i++) {
      const crashes = c.crashes;
      c.s = 1100;
      c.leg.things.forEach((o) => (o.gone = 0));
      drive(sim, c, () => c.crashes > crashes, 6, true);
      drive(sim, c, () => c.hurt <= 0, 4, true);
    }
    expect(c.known.has('duck')).toBe(false);
  });

  it('lets Vex find his shape again after a crash, and keeps him in his seat uphill', () => {
    const { sim, c } = board();
    drive(sim, c, () => c.leg.id === 'hill' && c.s > 600, 40);
    sim.player.squishX = 1.6;
    sim.player.squishY = 0.5;
    drive(sim, c, () => false, 1.2, true);
    expect(sim.player.squishY).toBeGreaterThan(0.85);
    expect(sim.player.squishX).toBeLessThan(1.15);
    c.s = 2300;
    c.alt = heightAt(c.leg, 2300);
    drive(sim, c, () => false, 0.1, true);
    const a = leanOf(c);
    expect(Math.abs(a)).toBeGreaterThan(0.1);
    // Along the cart he sits right in the middle, however it leans.
    const dx = sim.player.x - lead();
    const dy = sim.player.y - screenY(c, c.alt);
    expect(dx * Math.cos(a) + dy * Math.sin(a)).toBeCloseTo(-6, 0);
  });

  it('comes back to the same dive', () => {
    const sim = new GameSimulation();
    sim.startRun('ore');
    for (let i = 0; i < 240; i++) sim.fixedUpdate(DT);
    const { platforms, depth } = sim;
    const at = [sim.player.x, sim.player.y, rpg.hp];
    let back = false;
    enterCart(sim, () => (back = true));
    for (let i = 0; i < 100; i++) sim.fixedUpdate(DT);
    sim.cart!.back(false);
    expect(back).toBe(true);
    expect(sim.platforms).toBe(platforms);
    expect(sim.depth).toBe(depth);
    expect([sim.player.x, sim.player.y, rpg.hp]).toEqual(at);
  });

  it('never asks for the impossible: things that need different hands are far enough apart', () => {
    for (const make of LEGS) {
      const leg = make();
      // A sign is a favour: whoever leaves it alone can lean over instead.
      const list = leg.things.filter((o) => (needOf(o, leg.view) ?? 'shoot') !== 'shoot').sort((a, b) => a.s - b.s);
      for (let i = 1; i < list.length; i++) {
        const [a, b] = [list[i - 1], list[i]];
        if (needOf(a, leg.view) === needOf(b, leg.view)) continue;
        expect((b.s - a.s - a.w) / leg.speed, `${leg.id} ${a.kind} ${a.s} → ${b.kind} ${b.s}`).toBeGreaterThan(0.8);
      }
      // Every place to begin again has room to breathe.
      for (const s of leg.saves) for (const o of list) expect(o.s + o.w < s - 20 || o.s - s > leg.speed * 0.7, `${leg.id} ${s} ${o.kind} ${o.s}`).toBe(true);
    }
    expect(ROOF).toBeGreaterThan(110);
  });

  it('has signs that lead away from trouble and never into it', () => {
    const leg = LEGS.map((make) => make()).find((l) => l.id === 'danger')!;
    const signs = leg.things.filter((o) => o.from !== undefined);
    expect(signs.length).toBeGreaterThan(4);
    for (const o of signs) {
      const end = o.s + POINTS;
      const next = leg.things.filter((q) => needOf(q, 'front') === 'lane' && q.s >= o.s && q.s < end + 900);
      expect(next[0].s, `${o.s}`).toBeGreaterThan(end);
      const first = next.filter((q) => q.s === next[0].s).map((q) => q.lane);
      expect(first, `${o.s}`).toContain(o.from);
      expect(first, `${o.s}`).not.toContain(o.to);
    }
  });

  it('only stands in the way once, and not before Rost is home', () => {
    const sim = new GameSimulation();
    sim.startRun('ore');
    expect(plugged(sim)).toBe(false);
    saveStore.data.story.step = 2;
    expect(plugged(sim)).toBe(true);
    saveStore.data.cart = { coins: 1, crashes: 1, trips: 1 };
    expect(plugged(sim)).toBe(false);
  });

  const front = (): { sim: GameSimulation; c: Cart } => {
    const { sim, c } = board();
    drive(sim, c, () => c.leg.id === 'danger' && !c.veil, 90);
    c.leg.things = [];
    Object.assign(c, { lane: 0, laneX: 0, left: 3, hurt: 0, known: new Set(['jump', 'duck', 'lane', 'out', 'shoot']) });
    return { sim, c };
  };
  const press = (sim: GameSimulation, x: number, n: number, ...keys: string[]): void => {
    for (let i = 0; i < n; i++) {
      input.moveX = x;
      input.puppet = { x, y: 0, aim: null, press: new Set(i === 0 ? keys : []), hold: new Set(keys) } as never;
      sim.fixedUpdate(DT);
      input.puppet = null;
    }
    input.moveX = 0;
  };
  const sign = (s: number, from: number, to: number) => ({ kind: 'red' as const, s, w: 0, lane: (from + to) / 2, up: 0, hp: 1, gone: 0, hurt: 0, from, to });

  it('leads the cart over when the sign has been shot, and not otherwise', () => {
    for (const shot of [true, false]) {
      const { sim, c } = front();
      c.leg.things = [sign(c.s + 600, 0, 1)];
      press(sim, 0, 200, ...(shot ? ['fire'] : []));
      expect(c.lane, `skott ${shot}`).toBe(shot ? 1 : 0);
      press(sim, 0, 60);
      expect(c.laneX).toBeCloseTo(shot ? 1 : 0, 1);
      expect(c.points).toBeNull();
    }
  });

  it('hops over two tracks for whoever has wound the cart up against the wall first', () => {
    const { sim, c } = front();
    Object.assign(c, { lane: 1, laneX: 1 });
    press(sim, 1, 60);
    expect(c.swing).toBeGreaterThan(0.55);
    press(sim, 0, 3, 'jump');
    expect(c.air).toBe(true);
    press(sim, -1, 4);
    expect(c.lane).toBe(-1);
    // Without a run-up it is one track at a time.
    const two = front();
    Object.assign(two.c, { lane: 1, laneX: 1 });
    press(two.sim, 0, 3, 'jump');
    press(two.sim, -1, 4);
    expect(two.c.lane).toBe(0);
  });

  it('looks back when nothing is coming, and never when something is', () => {
    const { sim, c } = front();
    c.turnAt = c.s;
    press(sim, 0, 4);
    expect(c.turn).toBeGreaterThan(1);
    c.leg.things = [{ ...sign(c.s + 300, 0, 1), kind: 'barrel', lane: 1, from: undefined, to: undefined }];
    press(sim, 0, 24);
    expect(c.turn).toBe(0);
    c.turnAt = c.s;
    press(sim, 0, 4);
    expect(c.turn).toBe(0);
  });
});

it.each(['L', 'R'] as const)('leaves the shaft divider behind during the ride and restores the %s fork', danger => {
  const sim = new GameSimulation();
  sim.startRun('fork-cart');
  const shaft = sim.rooms;
  shaft.dividers.push({ x: 600, y: 120, half: 13, h: 1084, kind: 'rock' });
  shaft.forks.push({ danger, y: 84 });
  const wall = shaft.dividers.at(-1);
  enterCart(sim, () => {});
  expect(sim.rooms).not.toBe(shaft);
  expect(sim.rooms.dividers).toHaveLength(0);
  expect(sim.rooms.forks).toHaveLength(0);
  sim.cart!.back(false);
  expect(sim.rooms).toBe(shaft);
  expect(sim.rooms.dividers.at(-1)).toBe(wall);
  expect(sim.rooms.forks.at(-1)?.danger).toBe(danger);
});

it.each([.20,.5,1])('boards with only a right stick at %s in beginner mode', strength => {
  saveStore.data.settings.beginner = true;
  const {sim,c} = board();
  for(let i=0;i<120*8 && !c.aboard;i++){
    input.moveX = strength;
    sim.fixedUpdate(DT);
  }
  expect(c.aboard).toBe(true);
});

it('does not board automatically in normal mode', () => {
  saveStore.data.settings.beginner = false;
  const {sim,c} = board();
  for(let i=0;i<360;i++){input.moveX=1;sim.fixedUpdate(DT);}
  expect(c.aboard).toBe(false);
});

it('finishes the assisted ride without a manual fire button', () => {
  saveStore.data.settings.beginner = true;
  const {sim,c,won} = board();
  const t = drive(sim,c,()=>won()!==null,420);
  expect(won(), JSON.stringify({t,leg:c.leg.id,at:c.s,ask:c.ask,air:c.air,aboard:c.aboard})).toBe(true);
});
