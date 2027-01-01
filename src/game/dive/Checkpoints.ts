import { meritDifference, resumeMerits } from '../../rpg/Profile';
import { saveStore } from '../../rpg/SaveStore';
import { recordCard } from '../../rpg/CardAlbum';
import { AFTER_LIFT } from './Gripen';
import { sfx } from '../../audio/AudioEngine';
import { BRIDGE_LINE, H, W, zoneAt, ZONES } from '../../core/Constants';
import { bus } from '../../core/EventBus';
import { fx } from '../../core/ParticlePool';
import { tr } from '../../i18n';
import { input } from '../../input/InputManager';
import { achievements } from '../../platform/Achievements';
import { cam } from '../../rendering/Camera2D';
import type { Stop } from '../../rpg/Lift';
import { RELIC_CATALOG } from '../../rpg/catalog/Relics';
import { rpg } from '../../rpg/Progression';
import { storyGoal } from '../../rpg/Story';
import { slimeware } from '../../slimeware/SlimewareSystem';
import { coach } from '../../ui/TutorialCoach';
import { BOSS_ROSTER } from '../../world/Entities';
import { PLATFORM_CLEARANCE } from '../../world/PlatformLayout';
import type { GameSimulation } from '../GameSimulation';
import { clearRoomsBelow, storyDepth } from '../rooms/Rooms';
import { lumpAhead } from './Lump';
import { levelUp } from './Rewards';

export function retractBridgeAndDrop(sim: GameSimulation, overloadRisk = false): void {
  if (sim.checkpointPhase !== 'active_bridge' && sim.checkpointPhase !== 'lab_intro') return;
  coach.completeIfActive('tut_outpost_station');
  const wasLab = sim.checkpointPhase === 'lab_intro';
  sim.riskOverloadActive = overloadRisk;
  sim.checkpointPhase = 'retracting';
  sfx.safeMode = false;
  sfx.playBridgeRetract();
  cam.addTrauma(0.6);
  input.rumble(0.7, 0.4, 240);

  fx.spawnText(
    W / 2,
    sim.bridge.y - 38,
    wasLab
      ? tr`Schakt 9 är öppet`
      : overloadRisk
      ? tr`Riskdyk: dubbelt guld`
      : tr`Bron dras undan`,
    overloadRisk ? '#ff3358' : '#ffbe3b',
    20
  );

  if (wasLab) {
    // Remove Lab 9 Holo-Dummy when dropping into Shaft 9
    sim.enemies = sim.enemies.filter((e) => !e.isHoloDummy);
  } else {
    sim.nextCheckpointDepth = outpostAfter(sim);
  }
  bus.emit('hud:dirty', undefined);
}

/** From an outpost down to what the story is about, so there is always a place to get ready. */
const BEFORE = 60;
const LEG = 420;

/** How deep the outpost after this one is. */
export function outpostAfter(sim: GameSimulation): number {
  const at = sim.nextCheckpointDepth;
  const next = at + 310 + Math.floor(sim.depth * 0.16);
  const goal = sim.isDailyRun ? Infinity : (storyGoal()?.depth ?? Infinity) - BEFORE;
  if (goal < at + 200 || goal > next + 150) return next;
  // A long way gets one in the middle too.
  return goal - at > LEG ? at + Math.round((goal - at) / 20) * 10 : goal;
}

export function triggerCheckpointBridge(sim: GameSimulation): void {
  sim.checkpointPhase = 'active_bridge';
  sim.riskOverloadActive = false;
  // Dock the bridge below the last platform the player can already see, then clear what was
  // generated further down so nothing sticks through the deck.
  let above = H - 60;
  for (const pl of sim.platforms) if (pl.y <= H + 60) above = Math.max(above, pl.y);
  const deckY = above + PLATFORM_CLEARANCE + 24;
  sim.bridge = { y: deckY, targetY: BRIDGE_LINE, openGap: 0, triggered: false };
  clearWorldBelow(sim, deckY - 70);
  sim.lastSpawnY = deckY + 130;
  sim.enemies = sim.enemies.filter((e) => e.y < BRIDGE_LINE * 0.69);
  fx.spawnText(W / 2, BRIDGE_LINE * 0.69, tr`Utpostens bro fälls ut`, '#2ef79f', 22);
  bus.emit('comms:show', {
    who: 'kaelen', speaker: 'Dr Kaelen',
    avatar: 'DK',
    text: tr`Landa på bron. Där finns läkning, nycklar och reliker.`,
    dur: 4.5,
    tone: 'kaelen',
  });
  bus.emit('hud:dirty', undefined);
}

export function clearWorldBelow(sim: GameSimulation, y: number): void {
  sim.platforms = sim.platforms.filter((o) => o.y < y);
  sim.worldProps = sim.worldProps.filter((o) => o.y < y && (!o.plat || o.plat.y < y));
  sim.enemies = sim.enemies.filter((o) => o.y < y);
  sim.pickups = sim.pickups.filter((o) => o.y < y);
  sim.icicles = sim.icicles.filter((o) => o.y < y);
  sim.gears = sim.gears.filter((o) => o.midY + o.chain + o.r < y);
  sim.lanterns = sim.lanterns.filter((o) => o.ay + o.len < y);
  sim.secrets = sim.secrets.filter((o) => o.y + o.h < y);
  clearRoomsBelow(sim, y);
}

export function saveCheckpointSuspend(sim: GameSimulation): void {
  if (!sim.usesStoryStop) return;
  achievements.saveSuspendedRun({
    seed: sim.rng.seedString,
    depth: sim.depth,
    score: sim.score,
    kills: sim.kills,
    meritGains:meritDifference(sim.meritStart),
    train:{waiting:sim.train.waiting,stops:sim.train.stops},
    stuntLog:sim.stuntLog,
    zoneIdx: sim.zoneIdx,
    nextCheckpointDepth: sim.nextCheckpointDepth,
    nextBossRosterIdx: sim.nextBossRosterIdx,
    level: rpg.level,
    xp: rpg.xp,
    xpNext: rpg.xpNext,
    sp: rpg.sp,
    gems: rpg.gems,
    keys: rpg.keys,
    relicOffer: rpg.pendingRelicChoices.map(c => c.id),
    lives: rpg.lives,
    hp: rpg.hp,
    maxHp: rpg.maxHp,
    unlockedSkills: [...rpg.unlockedSkills],
    cards:{...rpg.cards,grades:{...rpg.cards.grades}},
    hardware:{heads:sim.gear.totalHeads, landed:sim.gear.landed, released:sim.gear.released, shots:sim.gear.shots, urn:sim.gear.urn, urnLeft:sim.gear.urnLeft},
    mutations: {stitched:sim.mutations.stitched,parryLeft:Math.max(0,sim.mutations.comebackUntil-sim.time),
      toll:sim.mutations.toll,
      snapLeft:Math.max(0,sim.mutations.snapUntil-sim.time),
      bait:sim.mutations.bait,pairHits:{...sim.mutations.pairHits},reserve:sim.mutations.reserve, huskZone:sim.mutations.huskZone, echo:sim.mutations.echo,
      jamZone:sim.mutations.jamZone, rindUsed:sim.mutations.rindUsed, pressure:[...sim.mutations.pressure], tally:{...sim.mutations.tally}},
    heart: { ...rpg.heart },
    relics: [...rpg.relics],
    relicsBought: rpg.relicsBought,
    lastDraftDepth: rpg.lastDraftDepth,
    toothPaid: rpg.toothPaid,
    beacon: rpg.beacon,
    equippedSlimeware: { ...slimeware.equipped },
    slimewareLevels: { ...slimeware.levels },
  });
}

/** startRun() built the mouth of the shaft. The deck of an outpost at `depth` replaces it, with Vex on it. */
function dockAt(sim: GameSimulation, depth: number): void {
  sim.looseEye = null;
  sim.gripen.at = depth + AFTER_LIFT;
  sim.platforms = [];
  sim.worldProps = [];
  sim.enemies = [];
  sim.pickups = [];
  sim.lanterns = [];
  sim.icicles = [];
  sim.gears = [];
  sim.secrets = [];
  sim.depth = depth;
  sim.travel = depth * 26;
  sim.startDepth = depth;
  sim.lump = lumpAhead(depth);
  sim.storyAt = storyDepth(depth);
  sim.rooms.nextAt = Math.max(sim.rooms.nextAt, depth + 60);
  rpg.lastRegenDepth = Math.floor(depth / 100);
  sim.checkpointPhase = 'active_bridge';
  sim.bridge = { y: BRIDGE_LINE, targetY: BRIDGE_LINE, openGap: 0, triggered: true };
  sim.lastSpawnY = sim.bridge.y + 130;
  const p = sim.player;
  p.x = W / 2;
  p.y = sim.bridge.y - p.r;
  p.prevX = p.x;
  p.prevY = p.y;
}

/** Down with the lift: the dive starts at a stop, past the bosses above it, with a few levels for the way. */
export function rideDown(sim: GameSimulation, stop: Stop): void {
  sim.startRun();
  dockAt(sim, stop.depth);
  sim.nextBossRosterIdx = BOSS_ROSTER.filter((b) => b.depth <= stop.depth).length;
  sim.nextCheckpointDepth = stop.depth;
  while (sim.nextEndlessBossDepth <= stop.depth) {
    sim.nextEndlessBossDepth += 600;
    sim.endlessLoopCount++;
  }
  sim.zoneIdx = zoneAt(stop.depth);
  sfx.zone = sim.zoneIdx;
  for (let i = 0; i < stop.levels; i++) levelUp(sim);
  rpg.hp = rpg.maxHp;
  rpg.gems = stop.gems;
  bus.emit('outpost:arrived', undefined);
  bus.emit('zone:entered', { index: sim.zoneIdx, name: ZONES[sim.zoneIdx].name, accent: ZONES[sim.zoneIdx].accent });
}

export function resumeSuspendedRun(sim: GameSimulation): boolean {
  const snap = achievements.loadSuspendedRun();
  if (!snap) return false;
  sim.startRun(snap.seed, false);
  dockAt(sim, snap.depth);
  sim.score = snap.score;
  sim.displayedScore = snap.score;
  sim.kills = snap.kills;
  sim.stuntLog=snap.stuntLog ?? {};
  sim.train.restore(sim,snap.train?.waiting,snap.train?.stops);
  // Areas have been added since some of these were saved.
  sim.zoneIdx = zoneAt(snap.depth);
  sim.nextCheckpointDepth = snap.nextCheckpointDepth;
  sim.nextBossRosterIdx = snap.nextBossRosterIdx;
  while (sim.nextEndlessBossDepth <= snap.depth) {
    sim.nextEndlessBossDepth += 600;
    sim.endlessLoopCount++;
  }

  rpg.level = snap.level;
  rpg.xp = snap.xp;
  rpg.xpNext = snap.xpNext;
  rpg.sp = snap.sp;
  rpg.gems = snap.gems;
  rpg.keys = snap.keys ?? rpg.keys;
  rpg.lives = snap.lives;
  rpg.hp = snap.hp;
  rpg.maxHp = snap.maxHp;
  rpg.unlockedSkills = new Set(snap.unlockedSkills);
  if (snap.cards) rpg.cards={...snap.cards,grades:{...snap.cards.grades}};
  if (snap.hardware) {
    const {heads,landed,released,shots,urn}=snap.hardware;
    Object.assign(sim.gear,{carriedHeads:heads,landed,released,shots,urnLeft:urn ? Math.min(6,snap.hardware.urnLeft??6) : 0});
  }
  if (snap.mutations) {
    const {reserve,huskZone,echo} = snap.mutations;
    Object.assign(sim.mutations, {reserve,huskZone,echo});
    const remaining = snap.mutations.parryLeft ?? 0;
    if (snap.mutations.rindUsed && rpg.hasSkill('v12')) {
      sim.mutations.stitched = !!snap.mutations.stitched && rpg.hasSkill('v10');
      if (!sim.mutations.stitched && remaining>0) sim.mutations.comebackUntil = sim.time+Math.min(5,remaining);
    }
    sim.mutations.bait = !!snap.mutations.bait && rpg.hasSkill('k12') && rpg.hasSkill('b12');
    const toll=snap.mutations.toll;
    if(rpg.hasSkill('k11') && rpg.hasSkill('v8') && toll && Number.isInteger(toll) && toll>0 && toll<=3)
      sim.mutations.toll=toll;
    if(rpg.hasSkill('k6') && rpg.hasSkill('b10') && (snap.mutations.snapLeft??0)>0)
      sim.mutations.snapUntil=sim.time+Math.min(2,snap.mutations.snapLeft!);
    sim.mutations.pairHits = {...snap.mutations.pairHits};
    Object.assign(sim.mutations.tally, snap.mutations.tally);
    sim.mutations.jamZone = snap.mutations.jamZone ?? -1;
    sim.mutations.rindUsed = !!snap.mutations.rindUsed;
    sim.mutations.pressure = snap.mutations.pressure?.slice(0, 3) ?? [];
  }
  if (snap.heart && rpg.hasSkill('v6')) rpg.heart = { ...snap.heart };
  for (const id of rpg.unlockedSkills) recordCard(saveStore.data.cardAlbum ??= {}, id, rpg.variant(id));
  rpg.relics = [...snap.relics];
  for (const id of new Set(snap.relicOffer ?? [])) {
    const offer = RELIC_CATALOG.find(r => r.id === id);
    if (offer && !rpg.hasRelic(id)) rpg.pendingRelicChoices.push(offer);
  }
  rpg.relicsBought = snap.relicsBought ?? 0;
  rpg.lastDraftDepth = snap.lastDraftDepth ?? -1;
  rpg.toothPaid = snap.toothPaid ?? rpg.hasRelic('rel_goldtooth');
  if (rpg.hasRelic('rel_cryocool')) rpg.bonusSafeLoad += 25;
  rpg.beacon = snap.beacon ?? 'idle';
  Object.assign(slimeware.equipped, snap.equippedSlimeware);
  Object.values(snap.equippedSlimeware).forEach((id) => slimeware.unlocked.add(id));
  slimeware.levels = { ...snap.slimewareLevels };
  sim.loadHolster();
  sim.stats = rpg.getStats();

  sim.meritStart = resumeMerits(snap.meritGains);
  sfx.zone = sim.zoneIdx;
  bus.emit('outpost:arrived', undefined);
  bus.emit('hud:dirty', undefined);
  return true;
}
