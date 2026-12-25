import { fx } from '../../core/ParticlePool';
import { tr } from '../../i18n';
import { saveStore } from '../../rpg/SaveStore';
import type { GameSimulation } from '../GameSimulation';

export const stunts = [
  { id: 'hats', name: tr`Tre i rad`, goal: tr`Studsa på tre olika huvuden utan markkontakt.`, color: '#55f4bd', mood: 'cheeky' },
  { id: 'wall', name: tr`Vägglus`, goal: tr`Sparka från väggen och landa på ett huvud.`, color: '#7fdcff', mood: 'menace' },
  { id: 'catch', name: tr`Vådaskott`, goal: tr`Håll uppåt och gör två lufttrick. Fånga vapnet och träffa med första salvan före landning.`, color: '#70ebff', mood: 'cocky' },
  { id: 'yoyo', name: tr`Jojo`, goal: tr`Svinga över ett huvud, släpp när guldringen syns och studsa tillbaka på samma huvud.`, color: '#ffde78', mood: 'smug' },
  { id: 'hook', name: tr`Tandtråd`, goal: tr`Kroka en fiende och studsa på just den.`, color: '#c4f963', mood: 'puffed' },
  { id: 'shave', name: tr`Gratis frisyr`, goal: tr`Dasha nedåt inom en kroppslängd från sågtaket.`, color: '#ffac79', mood: 'wince' },
  { id: 'blade', name: tr`Returporto`, goal: tr`Volt-9 + Krokben + Orbitala sågar. Träffa på återvägen efter ett perfekt linsläpp.`, color: '#d3a7ff', mood: 'smug' },
  { id: 'pulse', name: tr`Hjärtstartare`, goal: tr`Hoppa på ett hjärtslag och landa på en fiende.`, color: '#ff93bf', mood: 'stars' },
  { id: 'office', name: tr`Huvudkontoret`, goal: tr`Släpp den gyllene linan och studsa på ett huvud innan du landar, tar skada eller fäster en ny lina.`, color: '#fff090', mood: 'triumph' },
  { id: 'jury', name: tr`Hängande jury`, goal: tr`Parera ett skott medan du svingar i linan.`, color: '#b5c5ff', mood: 'cool' },
  { id: 'letter', name: tr`Dött brev`, goal: tr`Fäll en fiende med ett skott du parerat.`, color: '#ffacac', mood: 'evil' },
] as const;
export type Stunt = typeof stunts[number]['id'];

export function eligible(sim: GameSimulation): boolean {
  return !sim.home && !sim.isDailyRun && !sim.race && sim.checkpointPhase !== 'lab_intro';
}

/** Stunts are profile discoveries, never damage or extra currency in a ranked dive. */
export function awardStunt(sim: GameSimulation, id: Stunt, x: number, y: number) {
  if (!eligible(sim)) return;
  const counts = saveStore.data.stunts ??= {};
  counts[id] = (counts[id] ?? 0) + 1;
  saveStore.saveSoon();
  const def = stunts.find(s => s.id === id)!;
  fx.spawnShockwave(x, y, def.color, 94, .29);
  return def;
}

/** One flight can contain several setups, but each is consumed on the next real head. */
export function stompStunts(sim: GameSimulation, target: object, x: number, y: number) {
  if (!eligible(sim)) return;
  const air = sim.tricks.flight;
  const before = air.heads.size;
  air.heads.add(target);
  const count = air.heads.size;
  const fresh = count !== before;
  if (count > (saveStore.data.bestHeadRun ?? 0)) {
    saveStore.data.bestHeadRun = count;
    saveStore.saveSoon();
  }
  let badge;
  if (air.goldenRelease) badge = awardStunt(sim, 'office', x, y);
  air.goldenRelease = false;
  if (air.hooked === target && sim.time <= air.hookUntil) badge = awardStunt(sim, 'hook', x, y);
  if (air.wall) badge = awardStunt(sim, 'wall', x, y);
  if (air.pulse) badge = awardStunt(sim, 'pulse', x, y);
  if (fresh && count === 3) badge = awardStunt(sim, 'hats', x, y);
  if (air.yoyo.bounce(target, sim.player.x, sim.time)) badge = awardStunt(sim, 'yoyo', x, y);
  air.wall = air.pulse = false;
  air.hooked = null;
  return { count, fresh, badge };
}

/** All pellets, ricochets and clones in one trigger pull share one attempt. */
export function catchVolley(sim: GameSimulation): object | undefined {
  const air = sim.tricks.flight;
  if (!air.catchTime || sim.player.onGround || !eligible(sim)) return;
  air.catchTime = 0;
  return air.volley = {};
}

export function catchHit(sim: GameSimulation, volley: object | undefined, target: { x:number; y:number; isHoloDummy?:boolean }): void {
  if (!volley || target.isHoloDummy || sim.tricks.flight.volley !== volley) return;
  sim.tricks.flight.volley = undefined;
  const badge = awardStunt(sim, 'catch', target.x, target.y);
  if (!badge) return;
  sim.player.mood = badge.mood;
  sim.player.moodTimer = .67;
  fx.spawnText(target.x, target.y - 46, badge.name, badge.color, 16);
}
