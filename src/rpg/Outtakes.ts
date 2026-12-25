import { tr } from '../i18n';
import type { Mood } from '../rendering/vex/Face';
import { saveStore } from './SaveStore';

// Keep the order stable. Saves hold just the number of performances discovered.
export const outtakes = [
  { mood: 'smug', name: tr`Oskyldig tills upplöst`, color: '#62fdd3' },
  { mood: 'sick', name: tr`Lunch på återbesök`, color: '#cbfa5c' },
  { mood: 'scared', name: tr`Såg du sågen?`, color: '#ffac70' },
  { mood: 'sleepy', name: tr`Tillfälligt avliden`, color: '#8ebfff' },
  { mood: 'dazed', name: tr`Vems skalle var det?`, color: '#ffce6b' },
  { mood: 'love', name: tr`Dödligt förälskad`, color: '#ff8cb0' },
] as const satisfies readonly { mood: Mood; name: string; color: string }[];

export type Outtake = typeof outtakes[number];

export function foundFaces(): number {
  const count = saveStore.data.outtakes ?? 0;
  return Number.isInteger(count) && count >= 0 && count <= outtakes.length ? count : 0;
}

export function collectFace(repeat: number) {
  const count = foundFaces();
  if (count === outtakes.length) return { face: outtakes[repeat % count], discovered: false, count };
  saveStore.data.outtakes = count + 1;
  saveStore.save();
  return { face: outtakes[count], discovered: true, count: count + 1 };
}
