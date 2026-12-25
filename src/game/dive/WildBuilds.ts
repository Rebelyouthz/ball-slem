import { bus } from '../../core/EventBus';
import { grades } from '../../rpg/Grade';
import { saveStore } from '../../rpg/SaveStore';
import { wildBuilds, type WildId } from '../../rpg/WildBuilds';
import type { GameSimulation } from '../GameSimulation';
import { eligible } from './Stunts';

export function discoverBuild(sim: GameSimulation, id: WildId) {
  if (!eligible(sim)) return;
  const found = saveStore.data.wild ??= {};
  found[id] = (found[id] ?? 0) + 1;
  saveStore.saveSoon();
  if (found[id] !== 1) return;
  const w = wildBuilds.find(b => b.id === id)!;
  bus.emit('wild:found', { name: w.name, art: w.part || w.relic, color: grades[w.tier].color });
}
