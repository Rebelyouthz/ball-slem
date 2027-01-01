import { tr } from '../../i18n';
import { graftLevel, partsOf } from '../BossParts';
import { saveStore } from '../SaveStore';

/** Every great boss has a heart, and every heart can be worn. One at a time, and only style fills it. */
export interface PowerDef { id: `kr_${string}`; tier: number; name: string; gain: string; color: string }
export const POWERS: readonly PowerDef[] = [
  { id: 'kr_drill', tier: 0, name: tr`Borren`, gain: tr`Du går rakt ner genom allt i tre sekunder. Den är så glad.`, color: '#ff9a4a' },
  { id: 'kr_winter', tier: 1, name: tr`Vintern`, gain: tr`Allt i bild fryser. Rör vid det, så går det sönder.`, color: '#8fe6ff' },
  { id: 'kr_pot', tier: 2, name: tr`Grytan`, gain: tr`Du kokar över. En våg av dig rinner ner genom schaktet.`, color: '#8dff5a' },
  { id: 'kr_anvil', tier: 3, name: tr`Städet`, gain: tr`Något mycket stort faller ner från något mycket högt.`, color: '#ff7a3a' },
  { id: 'kr_mirror', tier: 4, name: tr`Spegelsalen`, gain: tr`I åtta sekunder skjuter fem av dig samtidigt.`, color: '#ff6fe0' },
  { id: 'kr_saws', tier: 5, name: tr`Paragraf 1`, gain: tr`Du ringer efter sågarna. För första gången är de på din sida.`, color: '#ff4a4a' },
  { id: 'kr_giant', tier: 6, name: tr`Jättevex`, gain: tr`Du sväljer allt som kommer nära i åtta sekunder.`, color: '#2ef79f' },
  { id: 'kr_family', tier: 7, name: tr`Familjen`, gain: tr`Alla du har varit rusar in. Med sina miner.`, color: '#ffd76a' },
];
/** The last two come from the story: the seed in the vault of roots, and Mother. */
const CHAPTERS: Readonly<Record<number, number>> = { 6: 10, 7: 11 };
export const hasPower = (d: PowerDef): boolean => (d.tier in CHAPTERS ? saveStore.data.story.step >= CHAPTERS[d.tier] : partsOf(d.tier) > 0 || graftLevel(d.tier) > 0);
/** The one he wears. Until he has chosen, it is the first he owns. */
export const powerWorn = (): PowerDef | undefined => {
  const { power } = saveStore.data;
  const own = POWERS.filter(hasPower);
  return own.find((d) => d.id === power) ?? own[0];
};
/** What Skarv has made of the same boss makes its heart stronger. */
export const powerForce = (d: PowerDef): number => 1 + 0.15 * (d.tier < 6 ? graftLevel(d.tier) : 2);
