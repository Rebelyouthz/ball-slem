import { wipeDisk } from '../tools/balance/browser';
import { beforeEach, expect, it } from 'vitest';
import { GameSimulation } from '../src/game/GameSimulation';
import { parry } from '../src/game/dive/Abilities';
import { updateProjectilesAndPickups } from '../src/game/dive/Projectiles';
import { armBank } from '../src/game/dive/Stunts';
import type { Projectile } from '../src/game/dive/Types';
import { completedPairs } from '../src/rpg/CardPairs';
import { equipFrame, meritSources } from '../src/rpg/Profile';
import { rpg } from '../src/rpg/Progression';
import { newSave, saveStore } from '../src/rpg/SaveStore';
import type { Enemy } from '../src/world/Entities';

let sim: GameSimulation;
const shot = (x=400, y=350, vx=-330, vy=0): Projectile => ({
  x, y, vx, vy, dmg:4, r:5, life:1, bounces:0, fromPlayer:false, kind:'pellet', color:'#ff6666',
});
const coins = () => sim.projectiles.filter(p => p.signature === 'interest');

beforeEach(() => {
  wipeDisk();
  saveStore.data = newSave();
  sim = new GameSimulation();
  sim.startRun('interest');
  sim.checkpointPhase = 'none';
  sim.mode = 'playing';
  sim.enemies = [];
  sim.platforms = [];
  sim.worldProps = [];
  sim.pickups = [];
  rpg.unlockedSkills = new Set(['k10', 'v10']);
  sim.stats = rpg.getStats();
  Object.assign(sim.player, { x:350, y:350, onGround:false });
  sim.projectiles = [shot()];
  rpg.plasma = 90;
});

it('can complete both Blood Refund recipes with a single pick', () => {
  expect(completedPairs('v10', new Set(['v12','k10'])).map(p=>p.id)).toEqual(['stitch','interest']);
});

it('issues one payout per Bank Shot centred on the highlighted projectile in a volley', () => {
  const centre = shot();
  sim.projectiles = [shot(350,480,0,-410), centre, shot(340,350,-360,0)];
  expect(sim.parryTarget).toBe(centre);
  const gold = saveStore.data.gold, earned = rpg.runGoldEarned;
  armBank(sim);
  parry(sim, sim.stats);
  const bonus = coins();
  expect(bonus).toHaveLength(2);
  expect(sim.projectiles.filter(p=>p.reflected)).toHaveLength(3);
  expect(bonus[0].vx).toBeCloseTo(bonus[1].vx);
  expect(bonus[0].vy).toBeCloseTo(-bonus[1].vy);
  expect(bonus[0].vx).toBeGreaterThan(0);
  for (const p of bonus) {
    expect(p).toMatchObject({ x:400, y:350, kind:'pellet', bounces:0, fromPlayer:true, life:.8 });
    expect(p.dmg).toBeCloseTo(sim.stats.weaponDmg*.5);
    expect(p.reflected || p.pierce || p.ammo).toBeFalsy();
  }
  expect(sim.mutations.pairHits.interest).toBe(1);
  expect(saveStore.data.gold).toBe(gold);
  expect(rpg.runGoldEarned).toBe(earned);
  expect(sim.mutations.toll).toBe(0);
  expect(meritSources().pairs).toBe(1);
  expect(equipFrame('interest')).toBe(true);
  sim.projectiles = [shot()];
  armBank(sim);
  parry(sim, sim.stats);
  expect(sim.mutations.pairHits.interest).toBe(2);
  expect(meritSources().pairs).toBe(1);
});

it('sends two single-hit coins through separate targets with no extra parry credit', () => {
  armBank(sim);
  parry(sim, sim.stats);
  sim.enemies = coins().map(p=>({
    x:p.x+p.vx*.24,y:p.y+p.vy*.24,hp:1000,maxHp:1000,r:10,type:'crawler',elite:'none',
  } as Enemy));
  for (let i=0; i<120; i++) updateProjectilesAndPickups(sim, 1/120, 1/120, sim.stats);
  for (const e of sim.enemies) expect(e.hp).toBeCloseTo(1000 - sim.stats.weaponDmg*.5);
  expect(coins()).toHaveLength(0);
  expect(saveStore.data.stunts).toEqual({bank:1});
  expect(sim.mutations.pairHits.interest).toBe(1);
});

it.each(['daily','race','home','ordinary','late','empty','k10','v10'])('does not pay on %s', reason => {
  if (reason==='daily') sim.isDailyRun=true;
  if (reason==='race') sim.race={} as NonNullable<GameSimulation['race']>;
  if (reason==='home') sim.home={} as NonNullable<GameSimulation['home']>;
  if (reason==='empty') sim.projectiles=[];
  if (reason==='k10' || reason==='v10') rpg.unlockedSkills.delete(reason);
  if (reason!=='ordinary') armBank(sim);
  if (reason==='late') sim.time+=1.01;
  parry(sim,sim.stats);
  expect(coins()).toHaveLength(0);
  expect(sim.mutations.pairHits.interest).toBeUndefined();
  expect(saveStore.data.pairs).toBeUndefined();
  expect(equipFrame('interest')).toBe(false);
});
