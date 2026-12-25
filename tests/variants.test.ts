import { bouncePlasma, edgeMs } from "../src/rpg/Variants";
import { getSkillStatLines } from "../src/rpg/StatLines";
import { healWithDepth } from "../src/game/dive/Vitals";
import { GameSimulation } from "../src/game/GameSimulation";
import { wipeDisk } from '../tools/balance/browser';
import { beforeEach,expect,it } from 'vitest';
import { newSave,saveStore } from '../src/rpg/SaveStore';
import { earnGrowth, grow, pinTrait, growthOffer } from '../src/rpg/Growth';
import { rpg } from '../src/rpg/Progression';
import { rollGrade, canRefine } from '../src/rpg/Variants';
import { SKILL_NODES } from '../src/rpg/catalog/Skills';

beforeEach(()=>{wipeDisk();saveStore.data=newSave();rpg.reset()});

it('matches depth and boss weights, normalising only eligible grades',()=>{
  const counts=(depth:number,boss=false,dry=0)=>{
    const histogram=[0,0,0,0,0,0];
    for (let i=0;i<100;i++)histogram[rollGrade(depth,boss,dry,()=>(i+.5)/100)]++;
    return histogram;
  };
  expect(counts(349)).toEqual([56,30,11,3,0,0]);
  expect(counts(350)).toEqual([38,32,20,8,2,0]);
  expect(counts(1350)).toEqual([24,29,27,14,5,1]);
  expect(counts(0,true)).toEqual([0,0,52,32,13,3]);
  expect(counts(0,false,4).slice(0,2)).toEqual([0,0]);
});

it('rolls only one variant and never rerolls on a redraw',()=>{
  rpg.cards.dry=4;
  rpg.rollLevelUpSkillChoices(20);
  expect(Object.keys(rpg.cards.grades)).toHaveLength(1);
  const state=JSON.stringify(rpg.cards);
  const id=Object.keys(rpg.cards.grades)[0];
  expect(canRefine(id)).toBe(true);
  expect(rpg.variant(id)).toBeGreaterThanOrEqual(2);
  expect(rpg.cards.dry).toBe(0);
  rpg.rollLevelUpSkillChoices(3,true);
  expect(JSON.stringify(rpg.cards)).toEqual(state);
});

it('adds the actual grade bonus to each refined starter',()=>{
  rpg.cards.grades={k1:5,e1:5,b1:5};
  const base=rpg.getStats();
  for(const id of ['k1','e1','b1']){
    const card=SKILL_NODES.find(n=>n.id===id)!;
    rpg.pendingSkillChoices=[card];rpg.takeSkill(card);
  }
  const now=rpg.getStats();
  expect(now.accel/base.accel).toBeCloseTo(1.5);
  expect(now.comboDur-base.comboDur).toBeCloseTo(.6);
  expect(rpg.maxPlasma).toBe(150);
  rpg.reset();
  expect(rpg.variant('k1')).toBe(0);
});

it('keeps an existing tank hand when pinning and forces the third offer',()=>{
  const earn=()=>earnGrowth(500,()=>.99999);
  earn();
  const first=growthOffer();
  pinTrait('word');
  earn();
  expect(growthOffer()).toBe(first);
  for(let i=0;i<3;i++) {
    grow(growthOffer()![0]);earn();
    expect(growthOffer()!.includes('word')).toBe(i===2);
    expect(new Set(growthOffer()).size).toBe(3);
  }
});

it('normalises the Uncommon floor instead of giving it the weight of Common too', () => {
  const count = [0,0,0,0,0,0];
  for (let i=0; i<44; i++) count[rollGrade(0,false,0,()=>(i+.5)/44,1)]++;
  expect(count).toEqual([0,30,11,3,0,0]);
  expect(rollGrade(1500,false,4,()=>0,1)).toBe(2);
  expect(rollGrade(0,false,0,()=>0,4)).toBe(4);
});

it('offers immediate starter effects and multiple branches, including on redraw', () => {
  for (let i=0; i<100; i++) {
    for (const redraw of [false,true]) {
      const hand = rpg.rollLevelUpSkillChoices(3,redraw);
      expect(hand.some(n => ['v1','b1','k1','e1','v6'].includes(n.id))).toBe(true);
      expect(new Set(hand.map(n => n.branch)).size).toBeGreaterThan(1);
      expect(new Set(hand.map(n => n.id)).size).toBe(3);
    }
  }
});

it('cannot bank an unrolled boss or pity boost through a redraw', () => {
  rpg.pendingSkillChoices = SKILL_NODES.filter(n => ['k7','e7','b8'].includes(n.id));
  rpg.cards.boss = true;
  rpg.cards.dry = 4;
  rpg.rollLevelUpSkillChoices(3,true);
  expect(rpg.cards).toEqual({boss:true,dry:4,grades:{}});
  rpg.rollLevelUpSkillChoices();
  expect(rpg.cards.dry).toBe(0);
  expect(rpg.cards.boss).toBe(false);
  expect(Object.values(rpg.cards.grades)[0]).toBeGreaterThanOrEqual(2);
});

it('matches Mythical stats in the card text and the dive', () => {
  rpg.cards.grades={b2:5,v2:5,k2:5,e6:5,v1:5};
  rpg.offerDepth=280;
  for (const [id,value] of Object.entries({k2:260,b2:80,e6:18,v1:10,v2:350})) {
    const n=SKILL_NODES.find(n=>n.id===id)!;
    expect(getSkillStatLines(n).some(l => l.text.includes(String(value)))).toBe(true);
    rpg.pendingSkillChoices=[n];
    rpg.takeSkill(n);
  }
  expect(rpg.getStats().magnetRange).toBe(350);
  expect(rpg.getStats().hazardRes).toBeCloseTo(.8);
  expect(bouncePlasma(rpg.variant('e6'))).toBe(18);
  expect(edgeMs(rpg.variant('k2'))).toBe(260);
  const sim = new GameSimulation();
  rpg.hp=40;
  sim.depth=281;
  healWithDepth(sim);
  expect(rpg.hp).toBe(40);
  sim.depth=300;
  healWithDepth(sim);
  healWithDepth(sim);
  expect(rpg.hp).toBe(50);
});
