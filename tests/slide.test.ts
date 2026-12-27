import '../tools/balance/browser';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { ACT } from '../src/story/Act';
import { ACT_SECONDS } from '../src/story/ActSeconds';
import { bus } from '../src/core/EventBus';
import { GameSimulation } from '../src/game/GameSimulation';
import { startSlide } from '../src/game/side/Run';
import { PLACE } from '../src/game/side/Slide';
import { visitSchool } from '../src/game/school/Visit';
import { input } from '../src/input/InputManager';
import { can, knows, learn, limbs, type MoveId, needsPrologue, startNaked } from '../src/rpg/Mastery';
import { rpg } from '../src/rpg/Progression';
import { newSave, saveStore } from '../src/rpg/SaveStore';
import { wipeDisk } from '../tools/balance/browser';

const DT = 1 / 120;
const off: (() => void)[] = [];
let done = false;

/** The lesson itself has its own tests. Here it only matters that it happens and that the way back works. */
function lesson(sim: GameSimulation, id: MoveId): void {
  const p = sim.player;
  const before = { x: p.x, y: p.y, gone: sim.side?.gone, foes: sim.enemies.length, floor: sim.side?.floor, depth: sim.depth, hp: rpg.hp };
  visitSchool(sim, id);
  expect(sim.school?.lesson.id).toBe(id);
  for (let i = 0; i < 30; i++) sim.fixedUpdate(DT);
  learn(id);
  sim.school!.back!();
  expect(sim.school).toBeNull();
  expect({ x: p.x, y: p.y, gone: sim.side?.gone, foes: sim.enemies.length, floor: sim.side?.floor, depth: sim.depth, hp: rpg.hp }).toEqual(before);
}

beforeEach(() => {
  wipeDisk();
  saveStore.data = newSave();
  rpg.reset();
  done = false;
});
afterEach(() => {
  off.splice(0).forEach((f) => f());
  input.moveX = 0;
  input.clearPresses();
});

function begin(): GameSimulation {
  startNaked();
  const sim = new GameSimulation();
  sim.startRun('slide');
  startSlide(sim);
  sim.mode = 'playing';
  const found: MoveId[] = [];
  const hear = ({ id }: { id: MoveId }) => found.push(id);
  const end = () => (done = true);
  (sim as unknown as { found: MoveId[] }).found = found;
  off.push(bus.on('limb:found', hear), bus.on('slide:done', end));
  return sim;
}

describe('what is said', () => {
  it('has a recording and a length in both languages', () => {
    for (const id of Object.keys(ACT)) for (const lang of ['sv', 'en'] as const) {
      expect(existsSync(`public/audio/lines/${lang}/${id}.mp3`), `${lang} ${id}`).toBe(true);
      expect(ACT_SECONDS[lang][id], `${lang} ${id}`).toBeGreaterThan(0.2);
    }
  });
});

describe('the pieces in the shaft', () => {
  it('lie on a ledge, dash first and then the rope, and nothing works before', () => {
    startNaked();
    for (const id of ['hop', 'shoot', 'stomp', 'land'] as const) learn(id);
    const sim = new GameSimulation();
    sim.startRun('pieces');
    const found: MoveId[] = [];
    off.push(bus.on('limb:found', ({ id }) => found.push(id)));
    const p = sim.player;
    const seen: string[] = [];
    for (let i = 0; i < 120 * 240 && found.length < 2; i++) {
      sim.mode = 'playing';
      rpg.hp = rpg.maxHp;
      p.invulnTimer = 1;
      // Fall past everything, and land where the piece is.
      if (sim.limb?.plat) {
        if (!seen.includes(sim.limb.id)) seen.push(sim.limb.id);
        if (sim.limb.plat.y < 700 && sim.limb.t > 0) {
          p.x = sim.limb.plat.x + sim.limb.dx;
          p.y = sim.limb.plat.y - 30;
          p.vy = 0;
        }
      } else if (p.onGround && p.groundPlat) p.groundPlat.broken = true;
      const n = found.length;
      sim.fixedUpdate(DT);
      if (found.length > n) {
        expect(can(sim, found[n])).toBe(false);
        lesson(sim, found[n]);
        expect(can(sim, found[n])).toBe(true);
        expect(sim.limb).toBeNull();
      }
    }
    expect(found).toEqual(['dash', 'rope']);
  });
});

describe('the slide', () => {
  it('is only for those who have never played', () => {
    expect(needsPrologue()).toBe(saveStore.data.runsPlayed === 0);
    expect(knows('rope')).toBe(true);
    startNaked();
    expect(limbs()).toHaveLength(0);
    expect(needsPrologue()).toBe(true);
    expect(can({ school: null, race: null, isDailyRun: false }, 'hop')).toBe(false);
    expect(can({ school: {}, race: null, isDailyRun: false }, 'hop')).toBe(true);
  });

  it('cannot be passed without the foot', () => {
    const sim = begin();
    sim.limb = null;
    input.moveX = 1;
    for (let i = 0; i < 120 * 14; i++) {
      sim.limb = null;
      input.puppet = { x: 0, y: 0, aim: null, press: new Set(i % 30 ? [] : ['jump']), hold: new Set() } as never;
      sim.fixedUpdate(DT);
      input.puppet = null;
    }
    expect(sim.player.x + sim.side!.gone).toBeLessThan(PLACE.low);
  });

  it('gives foot, hand and forehead in order, and then the lift', () => {
    const sim = begin();
    const found = (sim as unknown as { found: MoveId[] }).found;
    const p = sim.player;
    let taught = 0;
    let t = 0;
    let over = false;
    for (; t < 90 && !done; t += DT) {
      if (found.length > taught) lesson(sim, found[taught++]);
      const side = sim.side;
      if (!side?.slide) break;
      const at = p.x + side.gone;
      const s = side.slide;
      input.moveX = 1;
      input.hasManualAim = false;
      const wall = [PLACE.low, PLACE.mid].some((x) => at > x - 75 && at < x);
      const gap = side.pits.some((o) => p.x > o.x - 34 && p.x < o.x);
      const stump = sim.rooms.dividers.some((d) => d.h < 80 && p.x > d.x - 70 && p.x < d.x);
      let shoot = false;
      if (taught >= 2 && s.lock && at > PLACE.lock - 260) {
        input.moveX = 0;
        input.hasManualAim = true;
        const a = Math.atan2(s.lock.y - p.y, s.lock.x - p.x);
        input.aimX = Math.cos(a);
        input.aimY = Math.sin(a);
        shoot = true;
      }
      const e = s.crawler && !s.crawler.dead ? s.crawler : null;
      let hop = (wall || gap || stump) && p.onGround;
      if (taught >= 3 && at < PLACE.high + 10 && at > PLACE.forehead) {
        // Up, over the head, and the button right before it. A good one carries over the wall.
        if (p.vy < -600) over = true;
        if (p.onGround) over = false;
        if (over) input.moveX = 1;
        else if (!e) input.moveX = p.x + side.gone > PLACE.crawler - 120 ? -1 : 0;
        else {
          const dx = e.x - p.x;
          if (p.onGround) {
            input.moveX = dx > 90 ? 1 : dx < 60 ? -1 : 1;
            hop = dx > 55 && dx < 100;
          } else if (p.vy > 0 && at < PLACE.high - 30 && p.y < e.y) {
            input.moveX = Math.max(-1, Math.min(1, dx / 20));
            if (e.y - e.r - p.y - p.r < 20 && Math.abs(dx) < 30) hop = true;
          }
        }
      }
      input.puppet = { x: 0, y: 0, aim: null, press: new Set(hop ? ['jump'] : []), hold: new Set([...(p.vy < 0 ? ['jump'] : []), ...(shoot ? ['fire'] : [])]) } as never;
      sim.fixedUpdate(DT);
      input.puppet = null;
    }
    expect(found).toEqual(['hop', 'shoot', 'stomp']);
    expect(done, `kom till ${Math.round(p.x + (sim.side?.gone ?? 0))} efter ${t.toFixed(0)} s`).toBe(true);
    expect(t).toBeGreaterThan(14);
    expect(rpg.hp).toBeGreaterThan(0);
  });
});
