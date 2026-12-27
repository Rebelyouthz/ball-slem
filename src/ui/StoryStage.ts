import { INTRO, STORY, type Line, type Speaker } from '../rpg/catalog/Story';
import type { BuildingId } from '../rpg/Settlement';
import { STAGES, type StoryPicture } from '../rendering/living/story';

export type StoryStage = StoryPicture | { house: BuildingId };

// Replays preserve the original line identities. No translated text or numeric chapter offsets.
const scenes = new Map<Line, StoryStage>();
function remember(lines: readonly Line[], stage: StoryStage) {
  for (const line of lines) scenes.set(line, stage);
}
remember(INTRO, STAGES.intro);
for (const part of STORY) {
  remember(part.found, STAGES[part.id + '!']);
  remember(part.home, STAGES[part.id]);
  if (part.built && part.house) remember(part.built, STAGES[part.id + '+'] ?? { house: part.house });
}

export function replayStage(line: Line) {
  return scenes.get(line);
}

const homes: Partial<Record<Speaker, BuildingId>> = {
  ripper: 'clinic', smith: 'forge', radio: 'mast', nova: 'pods', engineer: 'refinery',
};

// An unfinished house must not show up fully furnished in a letter.
export function letterStage(who: Speaker, level: (id: BuildingId) => number): StoryStage {
  const house = homes[who];
  return house && level(house) > 0 ? { house } : STAGES.intro;
}
