import { TOSS } from '../src/game/dive/Toss';
import { slimeware } from '../src/slimeware/SlimewareSystem';
import { cardFace } from '../src/ui/KeyCues';
import { awaitLanding } from '../src/game/dive/Falls';
import { LATE } from '../src/game/Landing';
import { findAnchor, throwRope, kickOff } from '../src/game/dive/Rope';
import { jump } from '../src/game/dive/Player';
import { fireEquippedCyberWeapon } from '../src/game/dive/Weapons';
import { updateProjectilesAndPickups } from '../src/game/dive/Projectiles';
import { vi } from "vitest";
import { swing } from "../src/game/dive/Rope";
import { input } from "../src/input/InputManager";
import type { Enemy } from "../src/world/Entities";
import { wipeDisk } from '../tools/balance/browser';
import { beforeEach, expect, it } from 'vitest';
import { GameSimulation } from '../src/game/GameSimulation';
import { resumeSuspendedRun, saveCheckpointSuspend } from '../src/game/dive/Checkpoints';
import { awardStunt, trackStunt, stuntRecap, stompStunts } from '../src/game/dive/Stunts';
import { rpg } from '../src/rpg/Progression';
import { dash, parry } from '../src/game/dive/Abilities';
import { headBounce } from '../src/game/dive/HeadBounce';
import { beatLift } from '../src/game/dive/Heartbeat';
import { CEIL_SPIKE_H, ZONES } from '../src/core/Constants';
import { newSave, saveStore } from '../src/rpg/SaveStore';
import { profile } from '../src/rpg/Profile';

let sim: GameSimulation;
beforeEach(() => {
  wipeDisk();
  saveStore.data = newSave();
  sim = new GameSimulation();
  sim.startRun('stunt');
  sim.checkpointPhase = 'none';
});

const hit = (target: object) => stompStunts(sim, target, 240, 450);

it('counts distinct bodies, never counts bonus ladder steps, and saves first-time merit once', () => {
  const boss = {};
  const before = profile().merit;
  sim.tricks.climb = 6;
  hit(boss);
  hit(boss);
  expect(hit({})?.count).toBe(2);
  expect(saveStore.data.stunts).toBeUndefined();
  expect(hit({})?.badge?.id).toBe('hats');
  hit(boss);
  hit({});
  expect(saveStore.data.bestHeadRun).toBe(4);
  expect(saveStore.data.stunts?.hats).toBe(1);
  sim.tricks.endFlight();
  hit({}); hit({}); hit({});
  expect(saveStore.data.stunts?.hats).toBe(2);
  expect(profile().merit).toBe(before + 1);
  saveStore.save();
  saveStore.data = newSave();
  saveStore.load();
  expect(saveStore.data.bestHeadRun).toBe(4);
  expect(saveStore.data.stunts?.hats).toBe(2);
});

it('gives Vex two different reactions on the way to a hat trick', () => {
  const bounce = () => headBounce(sim, sim.stats, { target: {}, x: 250, y: 460, r: 20, spring: 1 });
  bounce(); bounce();
  expect(sim.player.mood).toBe('puffed');
  bounce();
  expect(sim.player.mood).toBe('cheeky');
  sim.tricks.hurt();
  expect(hit({})?.count).toBe(1);
});

it('checks hook identity, time and interrupted flights before recording a setup', () => {
  const air = sim.tricks.flight;
  const target = {};
  Object.assign(air, {hooked: target, hookUntil: sim.time + 1});
  hit({}); hit(target);
  Object.assign(air, {hooked: target, hookUntil: sim.time - 1});
  hit(target);
  expect(saveStore.data.stunts).toBeUndefined();
  Object.assign(air, {hooked: target, hookUntil: sim.time + 1, wall: true});
  hit(target);
  hit(target);
  expect(saveStore.data.stunts).toEqual({hook: 1, wall: 1});
  air.wall = true;
  sim.tricks.hurt();
  hit({});
  expect(saveStore.data.stunts?.wall).toBe(1);
});

it('requires a beat jump in the Heart and a downward dash near real saws', () => {
  sim.zoneIdx = ZONES.findIndex(z => z.id === 'heart');
  sim.time = 0;
  expect(beatLift(sim)).toBeGreaterThan(1);
  hit({});
  expect(saveStore.data.stunts?.pulse).toBe(1);
  const p = sim.player;
  p.onGround = false;
  p.y = CEIL_SPIKE_H + p.r + 10;
  dash(sim, sim.stats, 1, 0);
  expect(saveStore.data.stunts?.shave).toBeUndefined();
  dash(sim, sim.stats, 0, 1);
  expect(saveStore.data.stunts?.shave).toBe(1);
});

it('leaves the record book alone in daily, practice and competitive runs', () => {
  sim.isDailyRun = true;
  hit({});
  sim.isDailyRun = false;
  sim.checkpointPhase = 'lab_intro';
  hit({});
  sim.checkpointPhase = 'none';
  sim.race = {} as NonNullable<GameSimulation['race']>;
  hit({});
  expect(saveStore.data.stunts).toBeUndefined();
  expect(saveStore.data.bestHeadRun).toBeUndefined();
});

it.each([1,-1])('registers a Yo-yo off an actual swing in direction %i', dir => {
  const p = sim.player;
  const e = { x: 290, y: 536, r: 16 } as Enemy;
  sim.enemies = [e];
  Object.assign(p,{x:290-dir*24,y:438,vx:dir*410,vy:0,grappleX:290,grappleY:258,
    lineLength:180,lineTarget:180,grappleActive:true,grappleTimer:3,onGround:false});
  sim.tricks.flight.yoyo.clear(p.x);
  const held = vi.spyOn(input,'isHeld').mockImplementation(a=>a==='grapple');
  try {
    for(let i=0;i<100 && p.grappleActive;i++){
      if (p.swingDir===-dir) held.mockReturnValue(false);
      swing(sim,1/120,sim.stats,0);
      p.x+=p.vx/120;
      p.y+=p.vy/120;
      sim.time+=1/120;
    }
    expect(p.grappleActive).toBe(false);
    expect(p.mood).toBe('scared');
    expect((p.x-e.x)*dir).toBeGreaterThan(32);
    p.x=e.x;
    sim.time+=.6;
    headBounce(sim,sim.stats,{target:e,x:e.x,y:e.y,r:e.r,spring:1});
    expect(p.mood).toBe('smug');
    expect(saveStore.data.stunts?.yoyo).toBe(1);
    expect(hit(e)?.badge).toBeUndefined();
  } finally { held.mockRestore(); }
});

it('cancels a Yo-yo on a late release, wrong head, short return, hit, landing or another line', () => {
  const yo=sim.tricks.flight.yoyo;
  const e={x:200,y:480,r:18} as Enemy;
  const setup=()=>{
    yo.clear(185);
    yo.sweep(205,400,[e],0);
    expect(yo.atTurn(245,450,.1)).toBeNull();
    expect(yo.atTurn(310,70,.3)).toBe(e);
    expect(yo.atTurn(310,0,.32)).toBeNull();
  };
  setup();
  expect(yo.letGo(310,.56)).toBe(false);
  for(const cancel of [()=>hit({}),()=>sim.tricks.hurt(),()=>sim.tricks.endFlight(),()=>yo.clear(245),()=>yo.bounce(e,304,.6)]) {
    setup();
    expect(yo.letGo(310,.44)).toBe(true);
    cancel();
    expect(yo.bounce(e,205,.85)).toBe(false);
  }
  setup();
  yo.letGo(310,.44);
  expect(yo.bounce(e,205,2)).toBe(false);
});

function juggle() {
  Object.assign(sim.player, { x:380,y:380,onGround:false,aimAngle:0 });
  sim.tricks.ask('grab',1);
  sim.tricks.update(1.2,false);
  expect(sim.tricks.ask('grab',1)?.trick.id).toBe('toss');
  sim.tricks.update(1.2,false);
  expect(sim.tricks.flight.catchTime).toBe(.65);
  sim.enemies = [{x:475,y:380,r:23,hp:5000,type:'crawler'} as Enemy];
}

function advanceShots() {
  for(let i=0;i<30;i++) updateProjectilesAndPickups(sim,1/120,1/120,sim.stats);
}

it.each(['pistol','shotgun','railgun','monowire','graviton','saw','smart'] as const)('pays one catch for a complete %s volley', kind => {
  juggle();
  const stats = {...sim.stats,sw:{...sim.stats.sw,weaponKind:kind}};
  fireEquippedCyberWeapon(sim,stats);
  advanceShots();
  expect(sim.enemies[0].hp).toBeLessThan(5000);
  expect(saveStore.data.stunts?.catch).toBe(1);
  expect(sim.player.mood).toBe('cocky');
});

it('ignores a prior round and a second trigger pull even when both hit', () => {
  Object.assign(sim.player, {x:380,y:380,onGround:false,aimAngle:0});
  fireEquippedCyberWeapon(sim,sim.stats);
  juggle();
  sim.player.aimAngle=Math.PI;
  fireEquippedCyberWeapon(sim,sim.stats);
  sim.player.aimAngle=0;
  fireEquippedCyberWeapon(sim,sim.stats);
  advanceShots();
  expect(sim.enemies[0].hp).toBeLessThan(5000);
  expect(saveStore.data.stunts?.catch).toBeUndefined();
});

it('rejects a catch if the projectile arrives after landing', () => {
  juggle();
  fireEquippedCyberWeapon(sim,sim.stats);
  sim.tricks.endFlight();
  advanceShots();
  expect(saveStore.data.stunts?.catch).toBeUndefined();
});

function goldSwing(speed=480) {
  Object.assign(sim.player,{onGround:false,x:400,y:400,vx:speed,vy:-speed,grappleX:300,grappleY:300,
    grappleActive:true,grappleTimer:2,anchorTo:null,lineLength:Math.SQRT2*100,lineTarget:Math.SQRT2*100});
  const held=vi.spyOn(input,'isHeld').mockReturnValue(false);
  try { swing(sim,1/120,sim.stats,0); } finally { held.mockRestore(); }
}

it('counts Head Office only on the next bounce after a perfect release',()=>{
  goldSwing(80);
  expect(hit({})?.badge).toBeUndefined();
  goldSwing();
  sim.tricks.endFlight();
  expect(hit({})?.badge).toBeUndefined();
  goldSwing();
  sim.tricks.hurt();
  expect(hit({})?.badge).toBeUndefined();
  goldSwing();
  expect(hit({})?.badge?.id).toBe('office');
  hit({});
  expect(saveStore.data.stunts?.office).toBe(1);
});

function sendBack(hanging:boolean,damageable=true) {
  Object.assign(sim.player,{x:380,y:380,onGround:false,grappleActive:hanging});
  rpg.plasma=60;
  const target={x:490,y:380,r:20,hp:1,maxHp:1,type:'crawler',elite:'none',isHoloDummy:!damageable} as Enemy;
  sim.enemies=[target];
  sim.projectiles=[{x:430,y:380,vx:-330,vy:0,r:5,dmg:2,color:'#ff0000',life:1,kind:'pellet',fromPlayer:false,bounces:0}];
  parry(sim,sim.stats);
  advanceShots();
  return target;
}

it('can chain Hanging Jury into Dead Letter on the same reflected round',()=>{
  const enemy=sendBack(true);
  expect(enemy.finish?.kind).toBe('letter');
  expect(enemy.finish?.banked).toBeFalsy();
  expect(sim.kills).toBe(1);
  expect(saveStore.data.stunts).toEqual({jury:1,letter:1});
  const merit=profile().merit;
  sendBack(true);
  expect(profile().merit).toBe(merit);
  expect(saveStore.data.stunts).toEqual({jury:2,letter:2});
});

it('ignores a dry parry, a practice dummy and daily stunt credit',()=>{
  Object.assign(sim.player,{grappleActive:true,onGround:false});
  rpg.plasma=60;
  parry(sim,sim.stats);
  expect(sendBack(false,false).finish).toBeUndefined();
  expect(saveStore.data.stunts).toBeUndefined();
  sim.isDailyRun=true;
  expect(sendBack(true).finish?.kind).toBe('letter');
  expect(saveStore.data.stunts).toBeUndefined();
});

it('keeps new discoveries separate from repeats and consumes only the tracked goal',()=>{
  trackStunt('jury');
  sim.depth=82.9;
  awardStunt(sim,'office',100,200);
  expect(saveStore.data.stuntTarget).toBe('jury');
  sim.depth=113;
  awardStunt(sim,'jury',100,200);
  expect(saveStore.data.stuntTarget).toBeUndefined();
  sim.depth=294;
  awardStunt(sim,'jury',100,200);
  const report=stuntRecap(sim.stuntLog);
  expect(report).toMatchObject({points:2,total:3});
  expect(report.entries[0]).toMatchObject({def:{id:'jury'},depth:113,count:2,target:true,first:true});
  expect(report.entries[1].depth).toBe(82);
  sim.startRun('next');
  sim.checkpointPhase='none';
  expect(stuntRecap(sim.stuntLog).total).toBe(0);
  awardStunt(sim,'jury',100,200);
  expect(stuntRecap(sim.stuntLog)).toMatchObject({points:0,total:1});
});

it('preserves a goal across daily runs, saving and reloading until replaced or untracked',()=>{
  trackStunt('letter');
  trackStunt('invalid');
  sim.isDailyRun=true;
  awardStunt(sim,'letter',100,200);
  saveStore.data=newSave();
  saveStore.load();
  expect(stuntRecap(sim.stuntLog)).toMatchObject({total:0,target:{id:'letter'}});
  trackStunt('hats');
  expect(saveStore.data.stuntTarget).toBe('hats');
  trackStunt('hats');
  expect(saveStore.data.stuntTarget).toBeUndefined();
});

it('restores a suspended stunt log without awarding the discovery again',()=>{
  const base=profile().merit;
  sim.depth=240;
  awardStunt(sim,'office',200,300);
  saveCheckpointSuspend(sim);
  sim.stuntLog={};
  expect(resumeSuspendedRun(sim)).toBe(true);
  expect(stuntRecap(sim.stuntLog)).toMatchObject({points:1,total:1});
  expect(profile().merit).toBe(base+1);
  expect(saveStore.data.stunts?.office).toBe(1);
});

it('fires one free ricochet along the perfect release and retains its tier at a checkpoint', () => {
  rpg.unlockedSkills.add('b10');
  rpg.cards.grades.b10 = 5;
  sim.depth = 240;
  saveCheckpointSuspend(sim);
  rpg.reset();
  expect(resumeSuspendedRun(sim)).toBe(true);
  expect(rpg.variant('b10')).toBe(5);
  rpg.plasma = 0;
  goldSwing(80);
  expect(sim.projectiles).toHaveLength(0);
  goldSwing();
  expect(sim.projectiles).toHaveLength(1);
  const shot = sim.projectiles[0];
  expect(shot).toMatchObject({ bounces: 1, fromPlayer: true });
  expect(shot.dmg).toBeCloseTo(sim.stats.weaponDmg * 1.5);
  expect(Math.atan2(shot.vy, shot.vx)).toBeCloseTo(Math.atan2(sim.player.vy, sim.player.vx));
});

it('heals once on a live reflection regardless of the volley size', () => {
  rpg.unlockedSkills.add('v10');
  rpg.plasma = 100;
  rpg.hp = 10;
  parry(sim, sim.stats);
  expect(rpg.hp).toBe(10);
  const { x, y } = sim.player;
  sim.projectiles = [1,2,3].map(i => ({ x: x + i, y, vx: -330, vy: 0, r: 5, dmg: 2, color: '#ff0000',
    life: 1, kind: 'pellet', fromPlayer: false, bounces: 0 }));
  parry(sim, sim.stats);
  expect(sim.projectiles.every(p => p.reflected)).toBe(true);
  expect(rpg.hp).toBe(13);
  parry(sim, sim.stats);
  expect(rpg.hp).toBe(13);
});

it.each([true, false])('boosts only the third distinct head per flight, daily %s', daily => {
  sim.isDailyRun = daily;
  rpg.unlockedSkills.add('e10');
  const bounce = (target: object) => headBounce(sim, sim.stats, { target, x: 320, y: 460, r: 20, spring: 1 }).crit;
  const first = {}, third = {};
  const normal = bounce(first);
  expect(bounce(first)).toBe(normal);
  expect(bounce({})).toBe(normal);
  expect(bounce(third)).toBeCloseTo(normal * 1.6);
  expect(bounce(third)).toBe(normal);
  sim.tricks.endFlight();
  expect(bounce({})).toBe(normal);
  if (daily) expect(saveStore.data.stunts).toBeUndefined();
});

it('saves Kickback until Dash is cooling down and resets the benefit on landing', () => {
  rpg.unlockedSkills.add('k10');
  const kick = () => {
    Object.assign(sim.player, { wallTouchTimer: .1, wallTouch: 1, kicks: 0, coyoteTimer: 0, onGround: false });
    jump(sim, { ...sim.stats, perks: { ...sim.stats.perks, wallKicks: 1 } });
    return sim.player.dashCdTimer;
  };
  sim.player.dashCdTimer = 0;
  expect(kick()).toBe(0);
  sim.player.dashCdTimer = .6;
  expect(kick()).toBeCloseTo(.25);
  expect(kick()).toBeCloseTo(.25);
  sim.tricks.endFlight();
  expect(kick()).toBe(0);
});

it('matches Gut String previews to physical anchors and resets for the daily shaft', () => {
  saveStore.data.growth.ranks = { silk: 10, bubble: 10, sleight: 10, buckler: 10, jam: 10, boot: 10, dynamo: 10, salvage: 10 };
  const setup = () => {
    Object.assign(sim.player, { x: 320, y: 570, onGround: false });
    sim.platforms = [];
    sim.lanterns = [{ ax: 320, ay: 180, len: 30, angle: 0, angVel: 0, color: '#ffc' }];
  };
  setup();
  expect(findAnchor(sim)).toBe(false);
  sim.startRun('longer');
  setup();
  expect(findAnchor(sim)).toBe(true);
  throwRope(sim, sim.stats);
  expect(sim.player.lineLength).toBe(360);
  sim.startRun(undefined, true);
  setup();
  expect(findAnchor(sim)).toBe(false);
  expect(Object.values(sim.tank).every(value => value === 0)).toBe(true);
});

it('extends both the visible cue and the actual reflection by the same radius', () => {
  saveStore.data.growth.ranks.buckler = 10;
  sim.startRun('guard');
  sim.checkpointPhase = 'none';
  sim.mode = 'playing';
  rpg.plasma = 60;
  const { x, y } = sim.player;
  const shots = sim.projectiles = [184, 185].map(d => ({ x: x + d, y, vx: -330, vy: 0, r: 5, dmg: 2,
    color: '#ff0000', life: 1, kind: 'pellet' as const, fromPlayer: false, bounces: 0 }));
  expect(sim.parryTarget).toBe(shots[0]);
  parry(sim, sim.stats);
  expect(shots.map(s => s.fromPlayer)).toEqual([true, false]);
  expect(sim.parryTarget).toBeUndefined();
});

it('boosts only the first paid volley after a midair gun catch', () => {
  saveStore.data.growth.ranks.sleight = 10;
  sim.startRun('catch');
  sim.checkpointPhase = 'none';
  sim.stats.sw.critChance = 0;
  juggle();
  const shot = () => {
    sim.projectiles.length = 0;
    fireEquippedCyberWeapon(sim, sim.stats);
    return sim.projectiles[0].dmg;
  };
  const first = shot();
  // Fired the very moment it is back in the hand, it hits harder still.
  expect(first).toBeCloseTo(shot() * 1.3 * TOSS.reward);
});

it('extends a perfect bounce guard without shortening unrelated invulnerability', () => {
  saveStore.data.growth.ranks.bubble = 10;
  sim.startRun('bubble');
  const bounce = (jumpBuffer: number, invulnTimer = 0) => {
    Object.assign(sim.player, { jumpBuffer, invulnTimer });
    headBounce(sim, sim.stats, { x: 320, y: 460, r: 20, spring: 1 });
    return sim.player.invulnTimer;
  };
  expect(bounce(0)).toBeCloseTo(.25);
  expect(bounce(sim.stats.timedWindow)).toBeCloseTo(.37);
  expect(bounce(sim.stats.timedWindow, 1)).toBe(1);
});

it('sends six non-reflected envelopes only from a real Dead Letter kill', () => {
  rpg.unlockedSkills.add('b11');
  sendBack(false, false);
  expect(sim.projectiles.some(s => s.signature === 'mail')).toBe(false);
  sendBack(false);
  const burst = sim.projectiles.filter(s => s.signature === 'mail');
  expect(burst).toHaveLength(6);
  expect(burst.every(s => s.fromPlayer && !s.reflected)).toBe(true);
  expect(burst[0].dmg).toBeCloseTo(sim.stats.weaponDmg * .30);
  expect(burst.reduce((sum, s) => sum + s.vx, 0)).toBeCloseTo(0);
});

it('limits the magnet burst to its dash window', () => {
  const { x, y } = sim.player;
  const check = () => {
    sim.pickups = [{ kind: 'gem', anim: 0, x: x + sim.stats.magnetRange + 100, y }];
    updateProjectilesAndPickups(sim, 1/120, 1/120, sim.stats);
    return sim.pickups[0].pull;
  };
  rpg.unlockedSkills.add('k11');
  expect(check()).toBe(0);
  dash(sim, sim.stats, 1, 0);
  expect(check()).toBeGreaterThan(.5);
  sim.time += .71;
  expect(check()).toBe(0);
});

it('grants one timed free parry on a clean perfect long fall and preserves it in Overdrive', () => {
  rpg.unlockedSkills.add('v11');
  const land = () => {
    Object.assign(sim.player, { judge: LATE, judged: 730, judgedAt: 550 });
    Object.assign(sim.hands, { up: .12, down: .01 });
    awaitLanding(sim, .01, sim.stats);
    rpg.plasma = 0;
    rpg.feverTimer = 0;
  };
  land();
  expect(sim.parryCharge).toBe(1);
  rpg.feverTimer = 1;
  parry(sim, sim.stats);
  rpg.feverTimer = 0;
  expect(sim.parryCharge).toBe(1);
  parry(sim, sim.stats);
  expect(sim.parryCharge).toBe(0);
  expect(rpg.plasma).toBe(0);
  land();
  sim.time += 3;
  expect(sim.parryCharge).toBe(0);
});

it('shows card faces only while their bonuses are live and protects urgent cues', () => {
  const m = sim.mutations;
  expect(cardFace('chrono', sim)).toBeUndefined();
  m.freeParryUntil = sim.time + 3;
  expect(cardFace('chrono', sim)).toBe('clock');
  m.teethAt = m.slugAt = m.mailAt = sim.time;
  m.lootUntil = sim.time + .7;
  expect(cardFace('jump', sim)).toBe('gaps');
  expect(cardFace('jump', sim, 'panic')).toBe('panic');
  expect(cardFace('grapple', sim)).toBe('spit');
  expect(cardFace('grapple', sim, 'stars')).toBe('stars');
  expect(cardFace('chrono', sim)).toBe('posted');
  expect(cardFace('chrono', sim, 'alert')).toBe('alert');
  expect(cardFace('dash', sim)).toBe('coins');
  sim.time += .71;
  expect(cardFace('dash', sim)).toBeUndefined();
  expect(cardFace('jump', sim)).toBeUndefined();
  expect(cardFace('grapple', sim)).toBeUndefined();
  expect(cardFace('chrono', sim)).toBe('clock');
  m.punchAt = m.kickAt = m.refundAt = sim.time;
  expect(cardFace('jump', sim)).toBe('skull');
  expect(cardFace('dash', sim)).toBe('wired');
  expect(cardFace('chrono', sim)).toBe('smitten');
  sim.startRun('again');
  expect(cardFace('chrono', sim)).toBeUndefined();
  expect(cardFace('jump', sim)).toBeUndefined();
});

it('links the parry face to a real reflected kill, with priority over the heal', () => {
  rpg.unlockedSkills.add('b11');
  rpg.unlockedSkills.add('v10');
  rpg.hp = 30;
  sendBack(false);
  expect(cardFace('chrono', sim, 'shades')).toBe('posted');
  expect(rpg.hp).toBeGreaterThan(30);
  sim.race = {} as NonNullable<GameSimulation['race']>;
  expect(cardFace('chrono', sim)).toBeUndefined();
});

it('springs off the first wall in each flight and keeps the normal kick on the next wall', () => {
  saveStore.data.growth.ranks.boot = 10;
  sim.startRun('boot');
  const kick = (side:number) => {
    Object.assign(sim.player, { wallTouchTimer:.1, wallTouch:side, kicks:0, coyoteTimer:0, onGround:false });
    jump(sim, { ...sim.stats, perks: { ...sim.stats.perks, wallKicks:1 } });
    return sim.player.vx / (sim.stats.moveSpeed * 1.2);
  };
  expect(kick(1)).toBeCloseTo(-1.15);
  expect(kick(-1)).toBeCloseTo(1);
  sim.tricks.endFlight();
  expect(kick(-1)).toBeCloseTo(1.15);
});

it('collects distant pickups only while the bridge is out', () => {
  saveStore.data.growth.ranks.salvage = 10;
  sim.startRun('bridge');
  const { x, y } = sim.player;
  const check = () => {
    sim.pickups = [239,241].map(d=>({kind:'gem',anim:0,x,y:y + sim.stats.magnetRange + d}));
    updateProjectilesAndPickups(sim, 1/120, 1/120, sim.stats);
    return sim.pickups.map(pk => !!pk.pull);
  };
  sim.checkpointPhase = 'none';
  expect(check()).toEqual([false,false]);
  sim.checkpointPhase = 'active_bridge';
  expect(check()).toEqual([true,false]);
  sim.checkpointPhase = 'retracting';
  expect(check()).toEqual([false,false]);
});

it('applies Backfeed to reflected shots only', () => {
  saveStore.data.growth.ranks.dynamo = 10;
  sim.startRun('dynamo');
  rpg.plasma = 60;
  const { x,y } = sim.player;
  sim.projectiles = [false,true].map(fromPlayer=>({x:x+40,y,vx:-330,vy:0,r:5,dmg:2,
    color:'#fff',life:1,kind:'pellet',fromPlayer,bounces:0}));
  parry(sim,sim.stats);
  expect(sim.projectiles[0].dmg).toBeCloseTo(sim.stats.weaponDmg * 2.2 * 1.2);
  expect(sim.projectiles[1].dmg).toBe(2);
});

it('keeps the jam while full and spends it at most once per zone across a checkpoint', () => {
  saveStore.data.growth.ranks.jam = 10;
  sim.startRun('jam');
  const land = (hp:number) => {
    sim.checkpointPhase = 'none';
    rpg.hp = hp;
    Object.assign(sim.player, { judge:LATE, judged:730, judgedAt:550 });
    Object.assign(sim.hands, { up:.12, down:.01 });
    awaitLanding(sim,.01,sim.stats);
    return rpg.hp - hp;
  };
  expect(land(rpg.maxHp)).toBe(0);
  expect(sim.mutations.jamZone).toBe(-1);
  const bonus = land(20);
  expect(sim.mutations.jamZone).toBe(0);
  const normal = land(20);
  expect(bonus-normal).toBe(10);
  sim.depth = 100;
  saveCheckpointSuspend(sim);
  expect(resumeSuspendedRun(sim)).toBe(true);
  expect(land(20)).toBe(normal);
  sim.zoneIdx++;
  expect(land(20)).toBe(bonus);
});

it('cools only on a perfect release and only during a regular dive',()=>{
  saveStore.data.growth.ranks.frostline=7;
  sim.startRun('cold');
  slimeware.overheat=20;
  goldSwing(80);
  expect(slimeware.overheat).toBe(20);
  goldSwing();
  expect(slimeware.overheat).toBe(13);
  sim.startRun('today',true);
  slimeware.overheat=20;
  goldSwing();
  expect(slimeware.overheat).toBe(20);
});

it('takes time off dash cooldown exactly once per two different heads in a flight',()=>{
  saveStore.data.growth.ranks.skates=10;
  sim.startRun('skates');
  const a={},b={};
  sim.player.dashCdTimer=.5;
  hit(a);hit(a);
  expect(sim.player.dashCdTimer).toBe(.5);
  hit(b);hit(b);hit({});
  expect(sim.player.dashCdTimer).toBeCloseTo(.15);
  sim.tricks.endFlight();
  hit(b);hit(a);
  expect(sim.player.dashCdTimer).toBe(0);
});

function wallKick() {
  Object.assign(sim.player, { wallTouchTimer:.1, wallTouch:1, kicks:0, coyoteTimer:0, onGround:false });
  jump(sim, { ...sim.stats, perks: { ...sim.stats.perks, wallKicks:1 } });
}

it('banks one airborne volley per wall kick, tracks the goal and chains into Dead Letter', () => {
  trackStunt('bank');
  wallKick();
  expect(sim.bankReady).toBe(true);
  sim.time += 1;
  const bat = sendBack(false);
  expect(bat.finish).toMatchObject({ kind:'letter', banked:true, dir:1 });
  expect(sim.stuntLog.bank).toMatchObject({ first:true, target:true, count:1 });
  expect(saveStore.data.stuntTarget).toBeUndefined();
  expect(sim.bankReady).toBe(false);
  expect(saveStore.data.stunts?.letter).toBe(1);
  sendBack(false);
  expect(saveStore.data.stunts?.bank).toBe(1);
});

it('also banks a real wall rebound after a rope throw but never just a touch', () => {
  Object.assign(sim.player, { x:400, y:400, vx:450, flung:0, onGround:false });
  expect(kickOff(sim, 1)).toBe(false);
  expect(sim.bankReady).toBe(false);
  goldSwing();
  expect(kickOff(sim, 1)).toBe(true);
  expect(sim.bankReady).toBe(true);
  sendBack(false);
  expect(saveStore.data.stunts?.bank).toBe(1);
});

it('requires a reflected shot before a landing, damage, another rope or timeout', () => {
  wallKick();
  rpg.plasma = 60;
  sim.projectiles = [];
  parry(sim, sim.stats);
  expect(saveStore.data.stunts?.bank).toBeUndefined();
  sim.time += 1.01;
  expect(sim.bankReady).toBe(false);
  wallKick();
  sim.tricks.endFlight();
  expect(sim.bankReady).toBe(false);
  wallKick();
  sim.tricks.hurt();
  expect(sim.bankReady).toBe(false);
  wallKick();
  sendBack(true);
  expect(saveStore.data.stunts?.jury).toBe(1);
  expect(saveStore.data.stunts?.bank).toBeUndefined();
});

it('keeps Bank Shot out of daily runs', () => {
  sim.isDailyRun = true;
  wallKick();
  expect(sim.bankReady).toBe(false);
  sendBack(false);
  expect(saveStore.data.stunts?.bank).toBeUndefined();
});
