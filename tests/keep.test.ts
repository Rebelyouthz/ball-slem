import { HP } from '../src/rpg/Vitality';
import type { WorldProp } from '../src/world/Entities';
import { smashWorldProp } from '../src/game/dive/Props';
import { pinLook, recordLook, lastLooks } from '../src/rpg/LastLooks';
import { meritSources } from '../src/rpg/Profile';
import { wipeDisk } from '../tools/balance/browser';
import { beforeEach, describe, expect, it } from 'vitest';
import { LYING, setStage } from '../src/core/Constants';
import { endDive, placeLump, takeLump } from '../src/game/dive/Lump';
import { nextTarget, targetsBelow } from '../src/game/dive/Targets';
import { GameSimulation } from '../src/game/GameSimulation';
import { callDoor, doorHere, doorX, updateDoor } from '../src/game/rooms/Door';
import { callOut, wayOut } from '../src/game/side/Run';
import { input } from '../src/input/InputManager';
import { favouriteDue, tankFull, traitChange, traitOf, pinTrait, earnGrowth, grow, growthNeed, growthOffer, rankOf, RANKS, TRAITS } from '../src/rpg/Growth';
import { pack, packable, packedNow, packRoom } from '../src/rpg/Pack';
import { rpg } from '../src/rpg/Progression';
import { lump, leaveLump, fetchLump } from '../src/rpg/Remains';
import { newSave, saveStore } from '../src/rpg/SaveStore';
import { STORY } from '../src/rpg/catalog/Story';

const STEP = 1 / 120;
beforeEach(() => {
  wipeDisk();
  saveStore.data = newSave();
  saveStore.data.settings.tutorialEnabled = false;
  setStage(LYING);
  input.moveX = input.moveY = 0;
  input.clearPresses();
});

/** A dive in a certain place, with a Vex who does not die of it. */
function dive(depth = 0): GameSimulation {
  const sim = new GameSimulation();
  sim.startRun('KEEP');
  sim.depth = depth;
  rpg.runGoldEarned = 0;
  return sim;
}

describe('what grows in the tank', () => {
  it('needs a dive of some length, a little longer every time', () => {
    expect(earnGrowth(growthNeed() - 1)).toBe(false);
    expect(growthOffer()).toBeNull();
    const first = growthNeed();
    expect(earnGrowth(first)).toBe(true);
    expect(new Set(growthOffer()).size).toBe(3);
    expect(grow(growthOffer()![0])).toBe(true);
    expect(growthNeed()).toBeGreaterThan(first);
  });

  it('keeps the same three until one of them is chosen, and gives only that one', () => {
    earnGrowth(500);
    const offer = [...growthOffer()!];
    earnGrowth(500);
    expect(growthOffer()).toEqual(offer);
    const other = TRAITS.find((t) => !offer.includes(t.id))!.id;
    expect(grow(other)).toBe(false);
    expect(grow(offer[1])).toBe(true);
    expect(grow(offer[0])).toBe(false);
    expect(TRAITS.map((t) => rankOf(t.id)).reduce((a, b) => a + b)).toBe(1);
    expect(rankOf(offer[1])).toBe(1);
  });

  it('has an end', () => {
    let n = 0;
    while (earnGrowth(1e6) && n < 500) {
      grow(growthOffer()![0]);
      n++;
    }
    expect(n).toBe(TRAITS.length * RANKS);
    expect(growthOffer()).toBeNull();
  });
});

describe('the lump that is left behind', () => {
  it('lies in the shaft with some of the gold, and gives it back once', () => {
    const sim = dive(160);
    rpg.runGoldEarned = 100;
    saveStore.data.gold = 100;
    const end = endDive(sim, true);
    expect(end.left).toBeGreaterThan(0);
    expect(end.left).toBeLessThan(60);
    expect(end.grew).toBe(true);
    expect(saveStore.data.gold).toBe(100 - end.left);
    expect(lump()!.depth).toBe(160);

    sim.startRun('BACK');
    expect(nextTarget(sim)!.kind).toBe('lump');
    sim.depth = 152;
    placeLump(sim);
    const pr = sim.lump!.prop!;
    expect(pr.type).toBe('remains');
    rpg.hp = 10;
    takeLump(sim, pr);
    takeLump(sim, pr);
    expect(saveStore.data.gold).toBe(100);
    expect(rpg.hp).toBeGreaterThan(10);
    expect(lump()).toBeNull();
    expect(targetsBelow(sim).some((t) => t.kind === 'lump')).toBe(false);
  });

  it('is not there for a dive that starts below it', () => {
    const sim = dive(160);
    rpg.runGoldEarned = saveStore.data.gold = 100;
    endDive(sim, true);
    saveStore.data.settlement.mast = 1;
    saveStore.data.story = { step: 4, told: ['intro', ...STORY.slice(0, 4).flatMap((s) => [s.id, `${s.id}+`])], chats: {} };
    sim.rideDown({ depth: 620, fare: 0, levels: 0, gems: 0 });
    expect(sim.lump).toBeNull();
    expect(lump()).not.toBeNull();
  });
});

describe('targets', () => {
  it('are always there, nearest first, however deep it goes', () => {
    const sim = dive();
    for (const depth of [0, 90, 400, 1500, 2900, 9000]) {
      sim.depth = depth;
      sim.nextCheckpointDepth = depth + 120;
      const list = targetsBelow(sim);
      expect(list.length).toBeGreaterThan(0);
      expect(list.every((t, i) => t.at >= depth && (i === 0 || t.at >= list[i - 1].at))).toBe(true);
      expect(nextTarget(sim)).not.toBeNull();
    }
  });
});

describe('the crate', () => {
  it('has something from every house that stands, and room for some of it', () => {
    expect(packable()).toEqual([]);
    Object.assign(saveStore.data.settlement, { genelab: 1, clinic: 1, forge: 1 });
    expect(new Set(packable())).toEqual(new Set(['genelab', 'clinic', 'forge']));
    const before = packRoom();
    for (const id of packable()) pack(id);
    expect(packedNow().length).toBe(before);
    saveStore.data.settlement.genelab = 3;
    expect(packRoom()).toBeGreaterThan(before);
  });

  it('goes along on the next dive', () => {
    Object.assign(saveStore.data.settlement, { genelab: 1, clinic: 1 });
    const sim = new GameSimulation();
    sim.startRun('BARE');
    const bare = rpg.maxHp;
    pack('clinic');
    sim.startRun('PACKED');
    expect(rpg.maxHp).toBe(bare + 12);
  });
});

describe('a door', () => {
  /** Until there is a door, with Vex on its ledge. */
  const atDoor = (sim: GameSimulation) => {
    for (let i = 0; i < 120 * 90 && !sim.rooms.doors.some((d) => d.floor.y > 260 && d.floor.y < 620); i++) {
      Object.assign(sim.player, { x: 600, y: 300, vx: 0, vy: 0, invulnTimer: 1 });
      rpg.hp = rpg.maxHp;
      sim.fixedUpdate(STEP);
      if (sim.side) return null;
    }
    const d = sim.rooms.doors.find((o) => o.floor.y > 260 && o.floor.y < 620)!;
    Object.assign(sim.player, { x: doorX(d) - d.side * 110, y: d.floor.y - sim.player.r, vx: 0, vy: 0, invulnTimer: 9 });
    for (let i = 0; i < 20; i++) sim.fixedUpdate(STEP);
    return d;
  };
  const goes = (sim: GameSimulation, step?: () => void) => {
    for (let i = 0; i < 120 * 3 && !sim.side && !sim.passage; i++) {
      step?.();
      sim.fixedUpdate(STEP);
    }
    return !!(sim.side || sim.passage);
  };

  it('takes Vex in with one press, with the stick straight up, and not by itself', () => {
    for (const way of ['press', 'stick', 'none'] as const) {
      const sim = dive();
      const d = atDoor(sim)!;
      expect(doorHere(sim)).toBe(d);
      if (way === 'press') callDoor(sim, d);
      const lift = input as unknown as { device: string };
      const was = lift.device;
      lift.device = 'touch';
      const went = goes(sim, () => (input.moveY = way === 'stick' ? -1 : 0));
      lift.device = was;
      input.moveY = 0;
      expect(went, way).toBe(way !== 'none');
    }
  });

  it('never sends a player into the wall door by running sideways', () => {
    const sim = dive();
    const d = atDoor(sim)!;
    Object.assign(sim.player, { x: doorX(d), onGround: true });
    input.moveX = d.side;
    try {
      for (let i = 0; i < 120; i++) updateDoor(sim, d, STEP);
      expect([d.used, d.push, !!sim.passage]).toEqual([false, 0, false]);
    } finally { input.moveX = 0; }
  });

  it('lets Vex out again the same way', () => {
    const sim = dive();
    callDoor(sim, atDoor(sim)!);
    for (let i = 0; i < 120 * 6 && !sim.side; i++) sim.fixedUpdate(STEP);
    const t = sim.side!;
    expect(t).toBeTruthy();
    expect(wayOut(sim)).toBe(false);
    for (let i = 0; i < 60 * 120 && !wayOut(sim); i++) {
      Object.assign(sim.player, { x: t.exitX - 40, y: t.floor - sim.player.r, vx: 0, vy: 0, invulnTimer: 9 });
      rpg.hp = rpg.maxHp;
      sim.fixedUpdate(STEP);
      if (!sim.side) break;
    }
    if (sim.side) {
      expect(wayOut(sim)).toBe(true);
      callOut(sim);
      for (let i = 0; i < 120 * 5 && sim.side; i++) sim.fixedUpdate(STEP);
    }
    expect(sim.side).toBeNull();
  });
});

describe('tank catalogue', () => {
  it('previews every rank, then shows the final bonus without an eleventh rank', () => {
    for (const t of TRAITS) {
      expect(traitChange(t, 0)).not.toContain('→');
      for (let rank = 1; rank < RANKS; rank++) expect(traitChange(t, rank)).toContain('→');
      expect(traitChange(t, RANKS)).not.toContain('→');
    }
    expect(traitChange(traitOf('word'), 6)).toContain('240 → 280');
    expect(traitChange(traitOf('bubble'), 10)).toContain('120');
    expect(traitChange(traitOf('sleight'), 9)).toContain('27 → 30');
  });

  it('protects the pending hand, ignores completed favourites and unpins at rank ten', () => {
    const offer = ['silk', 'sleight', 'buckler'] as const;
    saveStore.data.growth = { offer: [...offer], ranks: { silk: 9, bubble: 10 } };
    pinTrait('silk');
    pinTrait('bubble');
    expect(saveStore.data.growth.favorite).toBe('silk');
    expect(growthOffer()).toEqual(offer);
    expect(grow('silk')).toBe(true);
    expect(rankOf('silk')).toBe(10);
    expect(saveStore.data.growth.favorite).toBeUndefined();
  });
});

describe('reunions',()=>{
  it('keeps the original cause through smaller losses, a changed favourite and a reload',()=>{
    const sim=dive(160);
    sim.finalLook=recordLook('shot',160);
    rpg.runGoldEarned=saveStore.data.gold=100;
    endDive(sim,true);
    sim.finalLook=recordLook('soup',300);
    rpg.runGoldEarned=30;
    endDive(sim,true);
    pinLook('soup');
    saveStore.data=newSave();saveStore.load();
    expect(lump()).toMatchObject({gold:30,face:'shot',depth:160});
    sim.startRun('BACK');
    sim.depth=152;
    placeLump(sim);
    const pr=sim.lump!.prop!;
    expect(pr.face).toBe('shot');
    takeLump(sim,pr);
    takeLump(sim,pr);
    expect(meritSources().reunions).toBe(1);
    expect(saveStore.data.reunions).toEqual({shot:1});
    expect(saveStore.data.gold).toBe(100);
  });

  it('counts returns once per cause even after another death, ignores older saves and invalid ids',()=>{
    saveStore.data.gold=500;
    for(const l of [...lastLooks,lastLooks[0]]) {
      recordLook(l.id,48);
      leaveLump(48,100,l.id);
      expect(fetchLump()).toBe(30);
      expect(fetchLump()).toBe(0);
    }
    leaveLump(48,100);
    expect(fetchLump()).toBe(30);
    saveStore.data=newSave();saveStore.load();
    expect(meritSources().reunions).toBe(6);
    expect(saveStore.data.reunions?.saw).toBe(2);
    saveStore.data.reunions!.shot=-5;
    expect(meritSources().reunions).toBe(5);
  });

  it('cannot pay a regular recovery during a daily dive',()=>{
    const sim=dive(160);
    saveStore.data.gold=500;
    recordLook('pop',48);
    leaveLump(48,100,'pop');
    sim.startRun('TODAY',true);
    expect(sim.lump).toBeNull();
    endDive(sim,true);
    expect(lump()?.face).toBe('pop');
    expect(meritSources().reunions).toBe(0);
  });
});

it('heals extra on a wooden chest once and leaves daily chest health alone',()=>{
  saveStore.data.growth.ranks.lunch=6;
  for(const daily of [false,true]) {
    const sim=dive();
    sim.startRun('lunch',daily);
    sim.checkpointPhase='none';
    rpg.hp=10;
    const chest:WorldProp={x:355,y:410,type:'chest_wood',broken:false,fuse:0,lit:false,plat:null};
    smashWorldProp(sim,chest);
    smashWorldProp(sim,chest);
    expect(rpg.hp).toBe(10+HP.woodChest+(daily?0:6));
  }
});

it('extends reunion protection without overwriting a longer effect',()=>{
  saveStore.data.growth.ranks.veil=10;
  for(const time of [0,1.5]){
    saveStore.data.remains={depth:160,gold:14};
    const sim=dive(152);
    placeLump(sim);
    sim.player.invulnTimer=time;
    takeLump(sim,sim.lump!.prop!);
    expect(sim.player.invulnTimer).toBe(Math.max(1,time));
  }
});

it('counts only newly rolled offers for a favourite and respects a full tank',()=>{
  const roll=()=>earnGrowth(600,()=>.999);
  expect(favouriteDue()).toBeUndefined();
  pinTrait('veil');
  expect(favouriteDue()).toBe(3);
  for(const due of [2,1,0]){
    roll();roll();
    saveStore.data=newSave();saveStore.load();
    expect(favouriteDue()).toBe(due);
    if(!due)expect(growthOffer()).toContain('veil');
    grow(growthOffer()![0]);
  }
  for(const t of TRAITS)saveStore.data.growth.ranks[t.id]=RANKS;
  expect(tankFull()).toBe(true);
  expect(favouriteDue()).toBeUndefined();
  expect(endDive(dive(15),true)).toMatchObject({grew:false,short:0});
});
