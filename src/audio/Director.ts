import { ZONES } from '../core/Constants';
import type { GameSimulation } from '../game/GameSimulation';
import { rpg } from '../rpg/Progression';
import { saveStore } from '../rpg/SaveStore';
import type { BuildingId } from '../rpg/Settlement';
import { sfx, type LoopName, type Song } from './AudioEngine';

/** What the interface knows about where the player is looking. */
export interface Stage {
  /** The front page. */
  title: boolean;
  /** Inside this house. */
  house: BuildingId | null;
  /** A menu lies over the dive. */
  covered: boolean;
  /** Somebody is listening for something. */
  silent?: boolean;
  /** The report after a dive. */
  report: boolean;
}

const HOUSE: Record<BuildingId, readonly [Song, LoopName]> = {
  clinic: ['clinic', 'amb-clinic'], forge: ['forge', 'amb-forge'], genelab: ['genelab', 'amb-genelab'], pods: ['pods', 'amb-pods'],
  mast: ['radio', 'amb-mast'], refinery: ['refinery', 'amb-refinery'], vault: ['vault', 'amb-vault'],
};
/** By area, from the top down. */
const DEEP: readonly (readonly [readonly Song[], LoopName])[] = [
  [['mine', 'dive'], 'amb-mine'], [['glow'], 'amb-glow'], [['frost'], 'amb-frost'], [['acid', 'glow'], 'amb-acid'], [['city'], 'amb-city'],
  [['magma'], 'amb-magma'], [['crystal'], 'amb-crystal'], [['core'], 'amb-core'], [['roots'], 'amb-roots'], [['heart'], 'amb-heart'],
];
const BOSS: readonly Song[] = ['boss', 'kryo', 'acidboss', 'smithboss', 'prism', 'overseer'];

const TITLE: readonly Song[] = ['title'];
const QUIET: readonly Song[] = ['quiet'];
const OUTPOST: readonly Song[] = ['outpost'];
const TUNNEL: readonly Song[] = ['tunnel'];
const RACE: readonly Song[] = ['rush'];
const YOUNG: readonly Song[] = ['village', 'home'];
const GROWN: readonly Song[] = ['village2', 'village'];
const HOUSES = Object.fromEntries(Object.entries(HOUSE).map(([k, v]) => [k, [v[0]]])) as unknown as Record<BuildingId, readonly Song[]>;
const FIGHT = BOSS.map((s) => [s] as const);

let beat = 0;
let wait = 0;

/** Chooses music, air and everything that hums by itself. Called every frame, thinks a few times a second. */
export function direct(sim: GameSimulation, stage: Stage, dt: number): void {
  if (sfx.taken) return;
  heart(sim, stage, dt);
  if ((wait -= dt) > 0) return;
  wait = 0.12;
  const diving = (sim.mode === 'playing' || sim.mode === 'paused') && !sim.home;
  // The saws up there are heard before they are seen.
  const near = diving && !stage.covered && !sim.side && !sim.arena ? Math.max(0, 1 - (sim.player.y - 60) / 330) : 0;
  sfx.loop('loop-crusher', near * near * 0.55, 0.9 + near * 0.2);
  sfx.muffle(stage.title || stage.house || sim.home ? 0 : stage.covered ? 0.62 : sim.slowMoTimer > 0 ? 0.5 : rpg.hp / rpg.maxHp < 0.22 ? 0.42 : 0.16 * (1 - sfx.intensity));

  if (stage.silent) return set([], undefined, 0);
  if (stage.title) return set(TITLE, 'amb-village', 0.16);
  if (stage.house) return set(HOUSES[stage.house], HOUSE[stage.house][1], 0.34);
  if (sim.school) return set(OUTPOST, 'amb-camp', 0.14);
  if (sim.home) return set(Object.values(saveStore.data.settlement ?? {}).filter((n) => Number(n) > 0).length > 3 ? GROWN : YOUNG, 'amb-village', 0.3);
  if (stage.report || !diving) return set(QUIET, undefined, 0);
  if (sim.race) return set(RACE, undefined, 0);
  if (sim.arena && sim.arena.stage !== 'break') {
    const { tier } = sim.arena;
    sfx.wantSong(BOSS[tier] ?? 'overseer');
    sfx.wantBoss(tier);
    if (sim.arena.stage === 'fall') return set([], DEEP[sim.zoneIdx][1], 0.4);
    return set(FIGHT[tier] ?? FIGHT[5], undefined, 0, true);
  }
  if (sim.cart) {
    const { id } = sim.cart.leg;
    // Nothing at all over the bridge, and nothing after the ice.
    if (id === 'bridge' || id === 'wheel') return set([], 'amb-crystal', 0.4);
    return set(id === 'station' ? TUNNEL : RACE, 'amb-tunnel', 0.2);
  }
  if (sim.side) return set(TUNNEL, 'amb-tunnel', 0.36);
  if (sfx.safeMode) return set(OUTPOST, 'amb-camp', 0.3);
  const next = ZONES[sim.zoneIdx + 1];
  if (next && next.min - sim.depth < 90) sfx.wantSong(DEEP[sim.zoneIdx + 1][0][0]);
  const [songs, air] = DEEP[sim.zoneIdx];
  set(songs, air, 0.3);
}

function set(songs: readonly Song[], air: LoopName | undefined, level: number, atOnce = false): void {
  sfx.setMusic(songs, atOnce);
  sfx.ambience(air, level);
}

/** With hardly any life left the heart is heard, faster the less there is. */
function heart(sim: GameSimulation, stage: Stage, dt: number): void {
  const left = rpg.hp / rpg.maxHp;
  if (sim.mode !== 'playing' || sim.home || stage.covered || left > 0.25 || left <= 0) {
    beat = 0;
    return;
  }
  beat -= dt;
  if (beat > 0) return;
  beat = 0.5 + left * 1.6;
  sfx.sound('beat', undefined, 0.5 - left, 1, 0.2, 'impact');
}
