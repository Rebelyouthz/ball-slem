import './browser';
import { LYING, setStage } from '../../src/core/Constants';
import { uprightShape } from '../../src/core/StageFit';
import { GameSimulation } from '../../src/game/GameSimulation';
import type { Beat } from '../../src/game/side/Beats';
import { rpg } from '../../src/rpg/Progression';
import { mulberry } from './Campaign';
import { HABITS, Habits } from './Pilot';
import { Runner } from './Runner';

/** How often a player of each kind gets through a stretch of tunnel, and how it goes wrong. */
const BEATS: Beat[] = ['saws', 'spikes', 'pendulums', 'swing', 'chasm', 'stones', 'seesaw', 'balloons', 'pool', 'lift', 'pillars', 'nest'];
const STEP = 1 / 120;

export function tryTunnel(seed: number, beats: readonly Beat[] | undefined, depth: number, h: Habits, trace = false) {
  const sim = new GameSimulation();
  sim.startRun(`T${seed}`);
  const dice = mulberry(seed * 77 + 5);
  sim.depth = depth;
  sim.nextBossRosterIdx = 99;
  sim.nextEndlessBossDepth = 1e9;
  rpg.xp = -1e9;
  const runner = new Runner(sim, h, dice);
  const floor = sim.platforms[0];
  sim.passage = { t: 0, way: 'in', door: { floor, side: -1, name: '', item: 'st_key', beats, push: 1, used: true, calm: 0 }, swapped: false };
  let time = 0;
  let hits = 0;
  let was = rpg.hp;
  const why: string[] = [];
  for (; time < 90 && sim.mode === 'playing'; time += STEP) {
    if (sim.side) runner.play(STEP);
    sim.fixedUpdate(STEP);
    if (rpg.hp < was) {
      hits++;
      why.push(sim.lastHurt);
    }
    if (trace && Math.round(time * 120) % 12 === 0 && sim.side) {
      const p = sim.player;
      console.log(time.toFixed(2), 'x', Math.round(p.x + sim.side.gone), 'sx', Math.round(p.x), 'up', Math.round(sim.side.floor - p.y - p.r), 'v', Math.round(p.vx), Math.round(p.vy), p.onGround ? 'G' : p.grappleActive ? 'R' : '-', 'hp', Math.round(rpg.hp), 'pit', sim.side.pits[0] ? Math.round(sim.side.pits[0].x - p.x) : '');
    }
    was = rpg.hp;
    if (!sim.side && !sim.passage && time > 2) break;
  }
  return { ok: sim.mode === 'playing' && !sim.side, time, hits, why };
}

export function main([kind = 'expert', n = '12', depth = '150', one = '', up = '']: string[]): void {
  if (up) setStage(uprightShape(390, 844));
  else setStage(LYING);
  const h = HABITS[kind as keyof typeof HABITS];
  if (one.startsWith('trace:')) {
    const [, beat, seed] = one.split(':');
    console.log(tryTunnel(+seed, beat === 'mix' ? undefined : [beat as Beat], +depth, h, true));
  } else {
    for (const b of [...(one ? [] : BEATS), 'mix' as const]) {
      const runs = Array.from({ length: +n }, (_, i) => tryTunnel(i + 1, b === 'mix' ? undefined : [b], +depth, h));
      const why: Record<string, number> = {};
      for (const r of runs) for (const w of r.why) why[w] = (why[w] ?? 0) + 1;
      console.log(b.padEnd(10), 'klarar', runs.filter((r) => r.ok).length, '/', n, '| utan träff', runs.filter((r) => !r.hits && r.ok).length, '| tid', (runs.reduce((a, r) => a + r.time, 0) / runs.length).toFixed(1), JSON.stringify(why));
    }
  }
}
