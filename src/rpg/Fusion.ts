import { tr } from '../i18n';
import type { CyberWeaponKind } from '../slimeware/Implants';
import { slimeware } from '../slimeware/SlimewareSystem';
import { GRAFTS, graftLevel, partsOf } from './BossParts';
import { saveStore } from './SaveStore';

/**
 * Two weapons become one: the pattern of the one that is held, and what happens in the hit from the other.
 * It sits on the weapon like any other part (`Fit.heart`), so it follows saves, the mirror and the numbers by itself.
 */
export type Heart = CyberWeaponKind | 'coffin';

/** Stars that both of them need, shards, how hard the hit itself becomes, and what one that hits nothing else gets. */
export const FUSE = { mk: 3, shards: 60, bite: 1.1, alone: 0.24 } as const;

export interface HeartDef {
  id: Heart;
  color: string;
  /** What it is called when it sits in something else. */
  adds: string;
  does: string;
}

export const HEARTS: Readonly<Record<Heart, HeartDef>> = {
  pistol: { id: 'pistol', color: '#ffd9a0', adds: tr`eftertanke`, does: tr`Varje träff slår en gång till, för säkerhets skull` },
  shotgun: { id: 'shotgun', color: '#ff9a3d', adds: tr`hagel i magen`, does: tr`Träffen spricker i tre hagel som letar upp grannarna` },
  smart: { id: 'smart', color: '#38e8ff', adds: tr`eget sinne`, does: tr`En nål hoppar ur såret och söker upp nästa` },
  railgun: { id: 'railgun', color: '#fff08a', adds: tr`genomslag`, does: tr`En stråle går vidare genom alla som står bakom` },
  monowire: { id: 'monowire', color: '#ff5a78', adds: tr`rakblad`, does: tr`En tråd klyver allt runt träffen, även skott` },
  graviton: { id: 'graviton', color: '#c98bff', adds: tr`tyngd`, does: tr`Alla i närheten dras in mot den som blev träffad` },
  saw: { id: 'saw', color: '#7dffb8', adds: tr`klinga`, does: tr`En såg hoppar loss och studsar mellan två till` },
  harpoon: { id: 'harpoon', color: '#ffb04a', adds: tr`krok`, does: tr`Drar in den närmaste så att de slår ihop` },
  snot: { id: 'snot', color: '#c6e83a', adds: tr`förkylning`, does: tr`Klibb i ansiktet på målet och grannen: de ser inget` },
  coffin: { id: 'coffin', color: '#ffb34e', adds: tr`sista vila`, does: tr`Slår hårdare ju närmare döden målet är, och liket flyger vidare` },
};

const WEAPONS: Readonly<Record<string, Heart>> = {
  wpn_pistol: 'pistol', wpn_shotgun: 'shotgun', wpn_smartswarm: 'smart', wpn_railgun: 'railgun', wpn_monowire: 'monowire', wpn_graviton: 'graviton', wpn_orbitalsaw: 'saw', wpn_coffin: 'coffin', wpn_harpoon: 'harpoon', wpn_snot: 'snot',
};

/** The ones somebody has bothered to name. */
const NAMED: Readonly<Record<string, readonly [name: string, joke: string]>> = {
  'wpn_coffin+wpn_graviton': [tr`Familjegraven`, tr`Plats för alla. Ingen får välja sida.`],
  'wpn_orbitalsaw+wpn_smartswarm': [tr`Alternativmedicin`, tr`Akupunktur med cirkelsåg. Inga klagomål hittills.`],
  'wpn_graviton+wpn_orbitalsaw': [tr`Blodpuddingen`, tr`Samla ihop, mal fint, servera varmt.`],
  'wpn_pistol+wpn_coffin': [tr`Testamentet`, tr`Du får ingenting. De får allt.`],
  'wpn_smartswarm+wpn_monowire': [tr`Brännässlan`, tr`Rör den inte. Den rör dig.`],
  'wpn_shotgun+wpn_snot': [tr`Nysningen`, tr`Håll för näsan. Håll för allt.`],
  'wpn_harpoon+wpn_shotgun': [tr`Släktträffen`, tr`Alla dras in. Ingen ville komma.`],
  'wpn_monowire+wpn_snot': [tr`Tandtråden`, tr`Används inte tillräckligt ofta.`],
  'wpn_railgun+wpn_harpoon': [tr`Fjärrkontrollen`, tr`Du behöver aldrig resa dig igen.`],
  'wpn_snot+wpn_railgun': [tr`Halsbrännan`, tr`Kommer upp när man minst vill.`],
  'wpn_harpoon+wpn_coffin': [tr`Ankdammen`, tr`Alla får ett pris. Priset är döden.`],
  'wpn_pistol+wpn_pistol': [tr`Envisheten`, tr`Samma pistol, två gånger. Den har rätt och det vet den.`],
};

export const heartOf = (weapon: string | undefined): HeartDef | null => (weapon && WEAPONS[weapon] ? HEARTS[WEAPONS[weapon]] : null);
export const fusionKey = (body: string, heart: string): string => `${body}+${heart}`;
export const madeFusion = (body: string, heart: string): boolean => !!saveStore.data.fusions?.includes(fusionKey(body, heart));
/** Every weapon can carry every other. Only the pistol can carry itself. */
export const canMix = (body: string, heart: string): boolean => !!WEAPONS[body] && !!WEAPONS[heart] && (body !== heart || body === 'wpn_pistol');
export const starsNeeded = (body: string, heart: string): number => (body === heart ? 5 : FUSE.mk);

/** It is the old apprentice of Rost who knows how it is done, and he only talks to whoever has beaten him. */
export const fusionOpen = (): boolean => !!saveStore.data.fusions?.length || partsOf(3) > 0 || graftLevel(3) > 0 || !!saveStore.data.heard?.includes('k14-08');

export function fusionName(body: string, heart: string): string {
  const own = NAMED[fusionKey(body, heart)];
  return own ? own[0] : tr`${slimeware.getImplant(body).name} med ${heartOf(heart)!.adds}`;
}
/** The same, where the weapon it sits in is already known. */
export const fusionShort = (body: string, heart: string): string => NAMED[fusionKey(body, heart)]?.[0] ?? tr`Med ${heartOf(heart)!.adds}`;
export const fusionJoke = (body: string, heart: string): string => NAMED[fusionKey(body, heart)]?.[1] ?? '';

/** The part of a boss that goes into the pot: whatever there is the most of. */
export function coreFor(): (typeof GRAFTS)[number] | null {
  let most: (typeof GRAFTS)[number] | null = null;
  for (const g of GRAFTS) if (partsOf(g.tier) > (most ? partsOf(most.tier) : 0)) most = g;
  return most;
}

/** What is missing before the two can be melted together, or nothing. */
export function fusionLacks(body: string, heart: string): string {
  if (!fusionOpen()) return tr`Rost lär sig det här av Vulkansmeden. Slå den först.`;
  const need = starsNeeded(body, heart);
  for (const id of [body, heart]) {
    if (!slimeware.unlocked.has(id)) return tr`Du äger inte ${slimeware.getImplant(id).name} än.`;
    if (slimeware.getLevel(id) < need) return tr`${slimeware.getImplant(id).name} måste upp till MK ${need}.`;
  }
  if (!coreFor()) return tr`Det behövs en del från en boss att smälta ihop dem med.`;
  return '';
}

/** Into the pot. The drawings stay with Rost, so neither of the two is lost. */
export function melt(body: string, heart: string): boolean {
  const core = coreFor();
  if (!canMix(body, heart) || madeFusion(body, heart) || fusionLacks(body, heart) || !core) return false;
  saveStore.data.bossParts![core.tier] = partsOf(core.tier) - 1;
  (saveStore.data.fusions ??= []).push(fusionKey(body, heart));
  return true;
}
