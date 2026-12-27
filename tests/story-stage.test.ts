import '../tools/balance/browser';
import '../src/rpg/SaveStore';
import { expect, it } from 'vitest';
import { scenes } from '../src/audio/StoryVoices';
import { INTRO, STORY } from '../src/rpg/catalog/Story';
import { letterStage, replayStage } from '../src/ui/StoryStage';

it('restores a painting for every archived line and changes location within a chapter', () => {
  for (const scene of scenes) for (const line of scene.lines) expect(replayStage(line)).toBeDefined();
  expect(replayStage(INTRO[0])).toBe('h01');
  expect(replayStage(STORY[0].found[0])).toBe('h02');
  expect(replayStage(STORY[0].home[0])).toBe('h03');
  expect(replayStage(STORY[0].built![0])).toBe('h04');
  expect(replayStage(STORY[1].built![0])).toEqual({ house: 'forge' });
});

it('shows only homes that the player has actually built in letters', () => {
  expect(letterStage('smith', () => 0)).toBe('h01');
  expect(letterStage('smith', id => Number(id === 'forge'))).toEqual({ house: 'forge' });
  expect(letterStage('kaelen', () => 5)).toBe('h01');
});
