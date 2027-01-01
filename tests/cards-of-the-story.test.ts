import '../tools/balance/browser';
import { beforeEach, describe, expect, it } from 'vitest';
import { wipeDisk } from '../tools/balance/browser';
import { bus } from '../src/core/EventBus';
import { SeededRNG } from '../src/core/SeededRNG';
import { addressed, CARD, cardCost, cardDeath, cardEmpty, cardFood, cardHurt, cardKill, cardLanding, cardLid, cardMiss, cardPull, cardShield, cardShot, cardStomp, tickCards } from '../src/game/dive/Cards';
import type { Projectile } from '../src/game/dive/Types';
import { GameSimulation } from '../src/game/GameSimulation';
import { rpg } from '../src/rpg/Progression';
import { newSave, saveStore } from '../src/rpg/SaveStore';
import { CARDS_FROM, SKILL_NODES } from '../src/rpg/catalog/Skills';
import { getSkillStatLines } from '../src/rpg/StatLines';
import { chunkDirector } from '../src/world/ChunkGenerator';

let sim: GameSimulation;
const hold = (...ids: string[]) => ids.forEach((id) => rpg.unlockedSkills.add(id));
const foe = (dx: number, hp = 1000) => {
  const e = chunkDirector.makeEnemy('spider', sim.player.x + dx, sim.player.y, 60, 'standard', null, new SeededRNG(`c${dx}`));
  Object.assign(e, { elite: 'none', hp, maxHp: 1000 });
  sim.enemies.push(e);
  return e;
};
const tick = (dt = 1 / 120) => tickCards(sim, sim.stats, dt);
const shot = (more: Partial<Projectile> = {}) => ({ x: 500, y: 350, vx: 1, vy: 0, r: 4, dmg: 20, life: 1, color: '#fff', kind: 'pellet', fromPlayer: true, ...more }) as Projectile;

describe('the thirty-six cards of the story', () => {
  beforeEach(() => {
    wipeDisk();
    saveStore.data = newSave();
    sim = new GameSimulation();
    sim.startRun('CARDS');
    rpg.unlockedSkills.clear();
    Object.assign(sim, { enemies: [], projectiles: [], pickups: [], time: 50, mode: 'playing' });
    Object.assign(sim.player, { x: 500, y: 350, vx: 0, vy: 0, onGround: false, drop: 0, sinceHurt: 99, dashTimer: 0, fireCdTimer: 0 });
  });

  it('come thirteen at a time, when the story has come that far', () => {
    for (const act of [1, 2, 3] as const) expect(SKILL_NODES.filter((n) => n.act === act)).toHaveLength(13);
    const deck = (step: number) => {
      saveStore.data.story.step = step;
      rpg.unlockedSkills.clear();
      const seen = new Set<number>();
      for (let i = 0; i < 400; i++) for (const n of rpg.rollLevelUpSkillChoices()) seen.add(n.act ?? 0);
      return [...seen].sort();
    };
    expect(deck(0)).toEqual([0]);
    expect(deck(CARDS_FROM[1])).toEqual([0, 1]);
    expect(deck(CARDS_FROM[2])).toEqual([0, 1, 2]);
    expect(deck(CARDS_FROM[3])).toEqual([0, 1, 2, 3]);
    for (const n of SKILL_NODES.filter((c) => c.act)) expect(getSkillStatLines(n), n.id).not.toHaveLength(0);
  });

  it('make a pull of the trigger worth more', () => {
    expect(cardPull(sim)).toBe(1);
    hold('b14');
    expect([cardPull(sim), cardPull(sim)].sort()).toEqual([CARD.down, CARD.up]);
    rpg.unlockedSkills.clear();
    hold('b20');
    sim.player.sinceHurt = 1;
    expect(cardPull(sim)).toBeCloseTo(CARD.drill);
    rpg.unlockedSkills.clear();
    hold('k16');
    sim.player.drop = CARD.bus + 1;
    tick();
    expect(cardPull(sim)).toBe(CARD.busHit);
    expect(cardPull(sim)).toBe(1);
    rpg.unlockedSkills.clear();
    hold('k14');
    sim.tricks.air.count = 3;
    expect(cardPull(sim)).toBeCloseTo(1 + 3 * CARD.spin);
  });

  it('change what shots do when they hit, miss, kill or cannot be paid', () => {
    hold('b16', 'b15', 'b19', 'b18', 'v19');
    const dead = foe(60, 0), next = foe(200);
    cardShot(sim, dead, shot(), sim.stats);
    expect(sim.projectiles.at(-1)!.returned).toBe(true);
    const gold = rpg.runGoldEarned;
    cardKill(sim, dead);
    expect(rpg.runGoldEarned).toBeGreaterThan(gold);
    next.x = 500; next.y = 350;
    const before = next.hp;
    cardMiss(sim, shot());
    expect(addressed().some((l) => l.until > sim.time)).toBe(true);
    tick();
    expect(next.hp).toBeLessThan(before);
    const n = sim.projectiles.length;
    cardEmpty(sim, sim.stats);
    cardEmpty(sim, sim.stats);
    expect(sim.projectiles.length).toBe(n + 5);
    rpg.hp = 5;
    expect(cardCost()).toBe(0.5);
    hold('b17');
    const heavy = foe(90);
    heavy.flippedTimer = 0;
    cardShot(sim, heavy, shot({ dmg: sim.stats.weaponDmg * 2 }), sim.stats);
    expect(heavy.flippedTimer).toBeGreaterThan(0);
  });

  it('light the shots after three seconds of shooting', () => {
    hold('b13');
    sim.player.fireCdTimer = 1;
    const e = foe(50);
    cardShot(sim, e, shot(), sim.stats);
    expect(e.burn ?? 0).toBeFalsy();
    for (let i = 0; i < 480; i++) tick();
    cardShot(sim, e, shot(), sim.stats);
    expect(e.burn).toBeTruthy();
  });

  it('make heads worth landing on', () => {
    hold('e13', 'e14', 'e16', 'e17', 'e18', 'e19', 'e20');
    const a = foe(0), b = foe(60);
    sim.player.vy = -400;
    cardStomp(sim, a, 40, 0);
    expect(a.hp).toBe(1000);
    cardStomp(sim, a, 40, 2600);
    expect(a.hp).toBeLessThan(1000);
    expect(sim.player.vy).toBeLessThan(-400);
    b.flippedTimer = 0;
    cardStomp(sim, a, 40, 0);
    expect(b.flippedTimer).toBeGreaterThan(0);
    const left = b.hp;
    a.hp = 0;
    a.elite = 'vampiric';
    const shield = rpg.heart.shield;
    cardStomp(sim, a, 40, 0);
    expect(b.hp).toBeLessThan(left);
    expect(rpg.heart.shield).toBe(shield + CARD.hat);
    const echo = b.hp;
    sim.time += 1.1;
    tick();
    expect(b.hp).toBeLessThan(echo);
  });

  it('give the lid of a chest and the neighbours something to do', () => {
    hold('e15', 'e21');
    const a = foe(200), b = foe(240);
    cardLid(sim, 500, 350);
    expect(sim.projectiles).toHaveLength(1);
    tick();
    expect(a.hp).toBeLessThan(1000);
    expect(b.hp).toBeLessThan(1000);
  });

  it('help him to get about', () => {
    hold('k15', 'k18', 'k19', 'k20', 'k21');
    rpg.plasma = 10;
    sim.player.vx = 600;
    tick(1);
    expect(rpg.plasma).toBeGreaterThan(10);
    Object.assign(sim.player, { dashTimer: 0.1, dashCdTimer: 1, wet: true });
    const e = foe(10);
    tick();
    expect(sim.player.dashCdTimer).toBe(0);
    expect(e.hp).toBeLessThan(1000);
    sim.perfectSwingAt = sim.time;
    sim.slowMoTimer = 0;
    tick();
    expect(sim.slowMoTimer).toBeGreaterThan(0);
    cardLanding(sim);
    expect(e.blind).toBe(CARD.sneak);
  });

  it('look after the body', () => {
    hold('v13', 'v14', 'v16', 'v17', 'v18', 'b21');
    rpg.hp = rpg.maxHp;
    cardFood(rpg.hp, 12);
    rpg.hp = 5;
    tick(0.5);
    expect(rpg.hp).toBeGreaterThan(5);
    expect(cardPull(sim)).toBeCloseTo(1 + CARD.sandwich);
    expect(cardShield()).toBe(CARD.sweatShare);
    const most = rpg.maxHp;
    foe(120);
    cardHurt(sim);
    expect(rpg.maxHp).toBe(most + CARD.scar);
    expect(sim.projectiles).toHaveLength(1);
    for (let i = 0; i < 30; i++) cardHurt(sim);
    expect(rpg.maxHp).toBe(most + CARD.scarMost);
    rpg.hp = 5;
    cardLanding(sim);
    expect(rpg.hp).toBe(5 + CARD.knees);
  });

  it('show their face when they work, but not all the time', () => {
    const seen: string[] = [];
    const off = bus.on('card:works', ({ id }) => void seen.push(id));
    hold('b14', 'v17');
    rpg.hp = 5;
    tick();
    cardPull(sim);
    cardPull(sim);
    cardShield();
    expect(seen).toEqual(['b14']);
    sim.time += 2;
    tick();
    cardPull(sim);
    cardShield();
    expect(seen).toEqual(['b14', 'v17']);
    sim.time += 10;
    tick();
    cardPull(sim);
    expect(seen).toEqual(['b14', 'v17', 'b14']);
    off?.();
  });

  it('fetch the coins, and leave something to the next one', () => {
    hold('v15', 'v20', 'v21', 'e1');
    sim.pickups.push({ kind: 'gold', x: 560, y: 350, vx: 0, vy: 0 } as never);
    tick();
    expect(sim.pickups[0].pull).toBeGreaterThan(0);
    rpg.runGoldEarned = 100;
    cardDeath(sim);
    expect(rpg.runGoldEarned).toBeGreaterThan(100);
    expect(['v15', 'v20', 'e1']).toContain(saveStore.data.heir);
    const { heir } = saveStore.data;
    sim.startRun('NEXT');
    expect(rpg.hasSkill(heir!)).toBe(true);
    expect(saveStore.data.heir).toBeUndefined();
  });
});
