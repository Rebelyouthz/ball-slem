import '../tools/balance/browser';
import { expect, it } from 'vitest';
import { GameSimulation } from '../src/game/GameSimulation';
import { rpg } from '../src/rpg/Progression';
import { PARRY_COST } from '../src/game/Parry';
import { parry } from '../src/game/dive/Abilities';

it('marks only the closest incoming shot and still reflects the entire volley',()=>{
  const sim=new GameSimulation();
  const p=sim.player;
  sim.mode='playing';
  const shot={x:p.x-100,y:p.y,vx:120,vy:0,life:1,kind:'pellet' as const,dmg:2,r:4,fromPlayer:false,color:'#f00',bounces:0};
  const closer={...shot,x:p.x-60};
  const leaving={...shot,x:p.x-20,vx:-120};
  sim.projectiles.push(shot,closer,leaving);
  const plasma=rpg.plasma, fever=rpg.feverTimer;
  try {
    rpg.plasma=PARRY_COST-1;
    rpg.feverTimer=0;
    expect(sim.parryTarget).toBeUndefined();
    rpg.feverTimer=1;
    expect(sim.parryTarget).toBe(closer);
    sim.checkpointPhase='active_bridge';
    expect(sim.parryTarget).toBeUndefined();
    sim.checkpointPhase='none';
    p.hijackTimer=.1;
    expect(sim.parryTarget).toBeUndefined();
    p.hijackTimer=0;
    rpg.feverTimer=0;
    rpg.plasma=PARRY_COST;
    expect(sim.parryTarget).toBe(closer);
    parry(sim,sim.stats);
    expect(sim.parryTarget).toBeUndefined();
    expect(sim.projectiles.every(pj=>pj.fromPlayer)).toBe(true);
    sim.stats.sw.wetwareKind='katamari';
    p.katamariStacks=1;
    rpg.plasma=PARRY_COST;
    sim.projectiles.push({...shot,fromPlayer:false,vx:120});
    expect(sim.parryTarget).toBeUndefined();
  } finally {
    rpg.plasma=plasma;
    rpg.feverTimer=fever;
  }
});

it('bases the gold line on the real swing, independent of render interpolation',()=>{
  const sim=new GameSimulation();
  const p=sim.player;
  Object.assign(p,{grappleActive:true,grappleX:100,grappleY:150,x:215,y:230,vx:480,vy:-180});
  expect(sim.slimeStateAt(99,160).perfectWindow).toBe(true);
  p.vx=-480;
  expect(sim.slimeStateAt(215,230).perfectWindow).toBe(false);
  p.vx=480;
  p.grappleActive=false;
  expect(sim.slimeStateAt(215,230).perfectWindow).toBe(false);
});
