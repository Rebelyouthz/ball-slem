import { tr } from '../i18n';
import { saveStore } from './SaveStore';
import { BUILDINGS, type BuildingId } from './Settlement';

/**
 * The crate by the shaft. Every house at home puts something in it, and Vex can carry one of the things
 * down. A better gene lab makes room for more. What was packed stays packed until something else is.
 */
export interface Pack {
  name: string;
  text: string;
  art: string;
}

export const PACKS: Record<BuildingId, Pack> = {
  clinic: { name: tr`Skarvs stygn`, text: '+12 max HP', art: 'pk_clinic' },
  forge: { name: tr`Rosts slipsten`, text: tr`+10 % vapenskada`, art: 'pk_forge' },
  genelab: { name: tr`Kaelens provrör`, text: tr`En mutation direkt`, art: 'pk_genelab' },
  mast: { name: tr`Spraks hörlur`, text: tr`+15 % XP`, art: 'pk_mast' },
  refinery: { name: tr`Luts vaskpanna`, text: tr`+15 % guld`, art: 'pk_refinery' },
  pods: { name: tr`Nova följer med`, text: tr`Skjuter med dig i 40 s`, art: 'pk_pods' },
  vault: { name: tr`Kristallpung`, text: tr`+8 kristaller`, art: 'pk_vault' },
};

export const PACK = { hp: 12, weapon: 0.1, xp: 0.15, gold: 0.15, gems: 8, nova: 40 } as const;

/** How many things there is room for. */
export const packRoom = (): number => Math.max(1, saveStore.getBuildingLevel('genelab'));

/** What there is to choose from: one thing from every house that stands. */
export const packable = (): BuildingId[] => BUILDINGS.map((b) => b.id).filter((id) => saveStore.getBuildingLevel(id) > 0);

/** What goes down with the next dive. */
export const packedNow = (): BuildingId[] => saveStore.data.pack.filter((id) => saveStore.getBuildingLevel(id) > 0).slice(0, packRoom());

/** Puts one thing in or takes it out. When it is full the oldest one makes room. */
export function pack(id: BuildingId): void {
  const now = packedNow();
  const next = now.includes(id) ? now.filter((o) => o !== id) : [...now, id].slice(-packRoom());
  saveStore.data.pack = next;
  saveStore.save();
}
