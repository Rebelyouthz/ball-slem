import { expect, it } from 'vitest';
import { answerPose, childPose } from '../src/rendering/world/AnswerArt';

it('lets the two little hearts jump in order before Mother follows them',()=>{
  expect(childPose(.25,0,0).hop).toBeCloseTo(43);
  expect(childPose(.25,0,1).hop).toBe(0);
  expect(childPose(.65,0,1).hop).toBeCloseTo(43);
  expect(answerPose(1.05,0).stretch).toBeLessThan(0);
  expect(answerPose(1.675,0).flight).toBeCloseTo(1);
  expect(answerPose(2.1,0)).toMatchObject({flight:0,landing:1});
  for(const n of [0,1]) {
    expect(childPose(2.41,0,n).hop).toBeGreaterThan(72);
    expect(childPose(3,0,n)).toMatchObject({spoken:false,hop:0});
  }
});

it('whispers each name in turn without a mountain landing on Nova’s route',()=>{
  expect(childPose(.59,1,0).spoken).toBe(false);
  expect(childPose(.95,1,0)).toMatchObject({spoken:true,flash:1});
  expect(childPose(.95,1,1).spoken).toBe(false);
  expect(childPose(1.95,1,1)).toMatchObject({spoken:true,flash:1});
  for(const t of [.95,1.95])expect(answerPose(t,1).whisper).toBeCloseTo(1);
  for(const t of [.4,1.675,2.1,2.35,6])expect(answerPose(t,1)).toMatchObject({flight:0,impact:-1,landing:0});
});
