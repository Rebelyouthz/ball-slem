import { parry } from '../src/game/dive/Abilities';
import { cardStatus } from "../src/ui/screens/loadout";
import { beforeEach, expect, it } from 'vitest';
import { wipeDisk } from '../tools/balance/browser';
import { GameSimulation } from '../src/game/GameSimulation';
import { resumeSuspendedRun, saveCheckpointSuspend } from '../src/game/dive/Checkpoints';
import { damagePlayer } from '../src/game/dive/Damage';
import { updateQuakes } from '../src/game/dive/Enemies';
import { headBounce } from '../src/game/dive/HeadBounce';
import { updateProjectilesAndPickups } from '../src/game/dive/Projectiles';
import { fireEquippedCyberWeapon } from '../src/game/dive/Weapons';
import { rpg } from '../src/rpg/Progression';
import { newSave, saveStore } from '../src/rpg/SaveStore';
import type { Enemy } from '../src/world/Entities';

let sim: GameSimulation;
beforeEach(() => {
  wipeDisk();
  saveStore.data = newSave();
  sim = new GameSimulation();
  sim.startRun('cards');
  sim.checkpointPhase = 'none';
  sim.mode = 'playing';
});

it('hooks loot along the real segment and keeps it moving after release', () => {
  Object.assign(sim.player, { x: 360, y: 680, grappleX: 360, grappleY: 260, grappleActive: true });
  sim.pickups = [[392,380], [393,380], [360,220]].map(([x,y])=>({ kind:'gem', anim:0, x, y }));
  const tick = () => updateProjectilesAndPickups(sim, 1/120, 1/120, sim.stats);
  tick();
  expect(sim.pickups.every(p => !p.reeled)).toBe(true);
  rpg.unlockedSkills.add('k12');
  tick();
  expect(sim.pickups.map(p=>!!p.reeled)).toEqual([true, false, false]);
  expect(sim.mutations.tally.reeled).toBe(0);
  sim.player.grappleActive = false;
  const gems = rpg.gems;
  for (let i=0; i<70; i++) tick();
  expect(sim.pickups).toHaveLength(2);
  expect(rpg.gems).toBeGreaterThan(gems);
  expect(sim.mutations.tally.reeled).toBe(1);
  sim.mutations.haul = { landed:0 };
  sim.player.grappleActive = true;
  rpg.cards.grades.k12 = 5;
  tick();
  expect(sim.pickups.every(p=>p.reeled)).toBe(true);
  expect(sim.stuntLog.haul).toBeUndefined();
  sim.player.grappleActive = false;
  sim.mutations.haul = { landed:0 };
  for (let i=0; i<70; i++) tick();
  expect(sim.stuntLog.haul?.count).toBe(1);
  expect(sim.mutations.haul.landed).toBe(0);
});

it('only a perfect stomp on a real target sends a delayed pulse at its scrolling impact point', () => {
  rpg.unlockedSkills.add('e12');
  const head = { x:320, y:460, r:20, spring:1 };
  headBounce(sim, sim.stats, { ...head, target:{} });
  sim.player.jumpBuffer = sim.stats.timedWindow;
  headBounce(sim, sim.stats, head);
  expect(sim.mutations.quakes).toHaveLength(0);
  sim.player.jumpBuffer = sim.stats.timedWindow;
  headBounce(sim, sim.stats, { ...head, target:{} });
  sim.travel += 150;
  sim.enemies = [320,440,441,320].map(x=>({x,y:300,hp:500} as Enemy));
  sim.enemies[3].isHoloDummy = true;
  updateQuakes(sim,.17);
  expect(sim.enemies[0].hp).toBe(500);
  updateQuakes(sim,.02);
  updateQuakes(sim,.21);
  expect(sim.mutations.tally.hits).toBe(2);
  expect(sim.stuntLog.twins?.count).toBe(1);
  const damaged = 500 - sim.stats.stompDmg * .45;
  expect(sim.enemies.map(e=>e.hp)).toEqual([damaged,damaged,500,500]);
});

it('banks distinct tricks and spends the charge on one paid shot, never on a ring or dry trigger', () => {
  const m = sim.mutations;
  m.addTrick(sim,'before');
  rpg.unlockedSkills.add('b12');
  for (const id of ['one','one','two','three','four']) m.addTrick(sim,id);
  const stats = rpg.getStats();
  stats.sw.critChance = 0;
  Object.assign(sim.player,{grappleActive:true,onGround:false});
  rpg.plasma = 0;
  fireEquippedCyberWeapon(sim, stats, { damage:.5, loud:false });
  fireEquippedCyberWeapon(sim, stats);
  expect(m.pressure).toEqual(['one','two','three']);
  expect(m.tally.volleys).toBe(0);
  expect(sim.stuntLog.boiler).toBeUndefined();
  rpg.plasma = 100;
  fireEquippedCyberWeapon(sim, stats);
  expect(m.pressure).toHaveLength(0);
  expect(sim.chains.shot?.power).toBeCloseTo(stats.weaponDmg * 1.65);
  fireEquippedCyberWeapon(sim, stats);
  expect(sim.chains.shot?.power).toBeCloseTo(stats.weaponDmg);
  expect(m.tally.volleys).toBe(1);
  expect(sim.stuntLog.boiler?.count).toBe(1);
});

it('uses the film first, then Last Rind, then the spare core, even across a checkpoint', () => {
  rpg.unlockedSkills.add('v12');
  rpg.unlockedSkills.add('b12');
  rpg.cards.grades.v12 = 5;
  rpg.lives = 2;
  const saw = () => {
    sim.player.invulnTimer = 0;
    damagePlayer(sim, 1000, 0, { saw:true });
  };
  saw();
  expect(sim.mutations.rindUsed).toBe(false);
  saw();
  expect(rpg.hp).toBe(14);
  expect(rpg.lives).toBe(2);
  sim.depth = 240;
  sim.mutations.addTrick(sim,'first');
  saveCheckpointSuspend(sim);
  expect(resumeSuspendedRun(sim)).toBe(true);
  expect(sim.mutations.pressure).toEqual(['first']);
  expect(sim.mutations.rindUsed).toBe(true);
  sim.mode='playing';
  rpg.hp = 1;
  saw();
  expect(rpg.lives).toBe(1);
  sim.startRun('fresh');
  expect(sim.mutations.pressure).toHaveLength(0);
  expect(sim.mutations.rindUsed).toBe(false);
});

it('records only the hits at the shifted location in a horizontal tunnel', () => {
  rpg.unlockedSkills.add('e12');
  sim.side = { gone: 130 } as NonNullable<GameSimulation['side']>;
  sim.mutations.quakes.push({ x:450, y:400, damage:8, delay:.18, room:sim.side });
  sim.enemies = [{x:180,y:400,hp:100} as Enemy];
  sim.side.gone += 140;
  updateQuakes(sim,.2);
  expect(sim.enemies[0].hp).toBe(92);
  sim.mutations.quakes.push({ x:180, y:400, damage:8, delay:.18, room:sim.side });
  sim.side = null;
  updateQuakes(sim,.2);
  expect(sim.mutations.tally.hits).toBe(1);
  expect(sim.mutations.quakes).toHaveLength(0);
});

it('carries dive totals across a checkpoint and only displays known trick names', () => {
  sim.depth = 240;
  Object.assign(sim.mutations.tally, { reeled:5, hits:4, volleys:3 });
  sim.mutations.pressure = ['back', '<old-id>'];
  saveCheckpointSuspend(sim);
  expect(resumeSuspendedRun(sim)).toBe(true);
  expect(sim.mutations.tally).toEqual({reeled:5,hits:4,volleys:3});
  const summary = cardStatus('b12', sim.mutations);
  expect(summary).toContain('2/3');
  expect(summary).not.toContain('old-id');
  expect(cardStatus('v12',sim.mutations)).toBe('Protection intact');
  sim.startRun('clear');
  expect(sim.mutations.tally).toEqual({reeled:0,hits:0,volleys:0});
});

it.each([4.99,5.01])('checks the Last Rind parry window at %s seconds', elapsed => {
  rpg.hp = 1;
  sim.player.invulnTimer = 0;
  rpg.unlockedSkills.add('v12');
  damagePlayer(sim,1000,0,{saw:true});
  expect(sim.mutations.rindUsed).toBe(true);
  sim.time += elapsed;
  const {x,y} = sim.player;
  sim.projectiles = [40,50].map(dx=>({x:x+dx,y,vx:-330,vy:0,r:5,dmg:2,color:'#ff0000',life:1,kind:'pellet',fromPlayer:false,bounces:0}));
  rpg.plasma = 100;
  parry(sim,sim.stats);
  expect(sim.projectiles.every(p=>p.fromPlayer)).toBe(true);
  expect(sim.stuntLog.second?.count ?? 0).toBe(elapsed < 5 ? 1 : 0);
});
