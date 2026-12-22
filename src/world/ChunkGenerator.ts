import { SHAFT_L, SHAFT_R, SHAFT_W, W } from '../core/Constants';
import { SeededRNG } from '../core/SeededRNG';
import { DIFFICULTY_MODES, DifficultyId } from '../rpg/StoryAndRewards';
import { settlePlatforms } from './PlatformLayout';

export type PlatformType =
  | 'normal'
  | 'moving'
  | 'tipping'
  | 'bounce'
  | 'ice'
  | 'poison'
  | 'lava'
  | 'crumble'
  | 'rail'
  | 'bridge';

export interface DecalSpot {
  /** From the left edge of the platform. */
  rx: number;
  w: number;
  drip: number;
  /** 0: no drop hangs from this spot. */
  maxDrip: number;
  /** How far beside the middle the drop hangs. */
  lean: number;
  color: string;
}

/** Where something was before the latest step, so it can be drawn between two steps. */
export interface Moves {
  x: number;
  y: number;
  fromX?: number;
  fromY?: number;
}

export interface Platform extends Moves {
  x: number;
  y: number;
  w: number;
  h: number;
  type: PlatformType;
  vx: number;
  railMin: number;
  railMax: number;
  angle: number;
  angVel: number;
  crumbleTimer: number;
  crumbling: boolean;
  broken: boolean;
  bounceSquish: number;
  spots: DecalSpot[];
  icicles: { rx: number; h: number }[];
  hasLaserGate?: boolean;
  laserPhase?: number;
}

export type PropType =
  | 'crate'
  | 'tnt'
  | 'crystal'
  | 'relic'
  | 'vent'
  | 'autodoc'
  | 'altar'
  | 'chest_wood'
  | 'chest_gold'
  | 'chest_cyber'
  | 'chest_mythic';

export interface WorldProp {
  type: PropType;
  x: number;
  y: number;
  plat: Platform | null;
  broken: boolean;
  opened?: boolean;
  openAnim?: number;
  fuse: number;
  lit: boolean;
  used?: boolean;
  lockNoticeCd?: number;
}

export interface FallingIcicle {
  x: number;
  y: number;
  vy: number;
  state: 'hanging' | 'shaking' | 'falling';
  timer: number;
  broken: boolean;
}

export interface SecretWallRoom {
  side: 'L' | 'R';
  y: number;
  h: number;
  crackedOpen: boolean;
  rewardType: 'autodoc' | 'altar' | 'hoard';
  used: boolean;
}

export interface Lantern {
  ax: number;
  ay: number;
  len: number;
  angle: number;
  angVel: number;
  color: string;
}

export type PickupKind = 'gem' | 'heal' | 'plasma' | 'chrono' | 'shield' | 'shard' | 'gold' | 'key';

export interface Pickup extends Moves {
  x: number;
  y: number;
  kind: PickupKind;
  anim: number;
  vx?: number;
  vy?: number;
  /** Grows while the magnet has hold of it. */
  pull?: number;
}

export type EnemyType =
  | 'spider'
  | 'bat'
  | 'beetle'
  | 'crawler'
  | 'drone'
  | 'turret'
  | 'spore'
  | 'mech'
  | 'leech'
  | 'prism'
  | 'mimic';

export type EliteAffix = 'none' | 'overclocked' | 'vampiric' | 'shielded';

export const ENEMY_INFO: Record<EnemyType, { name: string; role: string; counter: string }> = {
  spider:  { name: 'Gruvspindel',      role: 'Gör snabba utfall',              counter: 'Flippa på den eller skjut med hagel' },
  bat:     { name: 'Fladdermus',       role: 'Dyker uppifrån',                 counter: 'Studsa på flera i rad för hög combo' },
  beetle:  { name: 'Kristallskalbagge', role: 'Taggar på ryggen',              counter: 'Vält den med chockvåg eller stomp-dash' },
  crawler: { name: 'Giftlarv',         role: 'Lämnar syra när den dör',        counter: 'Studsa vidare direkt' },
  drone:   { name: 'Sågdrönare',       role: 'Siktar och rusar',               counter: 'Flippa precis när den kommer' },
  turret:  { name: 'Kryotorn',         role: 'Skjuter isklot',                 counter: 'Isklotet går att studsa på' },
  spore:   { name: 'Sporballong',      role: 'Ofarlig studsmatta',             counter: 'Hoppa på den för ett superhopp' },
  mech:    { name: 'Sköldvakt',        role: 'Sköld framåt',                   counter: 'Dasha förbi och ta den bakifrån' },
  leech:   { name: 'Tomrumsigel',      role: 'Suger ut Overdrive',             counter: 'Dasha så släpper den' },
  prism:   { name: 'Prismaskytt',      role: 'Snabba laserklot',               counter: 'Parera skotten tillbaka' },
  mimic:   { name: 'Kristallmimik',    role: 'Ser ut som en skatt',            counter: 'Krossa den för dubbla kristaller' },
};

export interface Enemy extends Moves {
  type: EnemyType;
  elite: EliteAffix;
  isHoloDummy?: boolean;
  x: number;
  y: number;
  baseY: number;
  vx: number;
  vy: number;
  r: number;
  hp: number;
  maxHp: number;
  hurtTimer: number;
  attackTimer: number;
  stateTimer: number;
  telegraphTimer: number;
  flippedTimer: number;
  latched: boolean;
  hijacked: boolean;
  dead: boolean;
  deadTimer: number;
  plat: Platform | null;
}

export interface CryoWeb {
  y: number;
  x1: number;
  x2: number;
  hp: number;
}

export interface BossEntity extends Moves {
  tier: number; // 0..5 -> 6 Bespoke Biome Bosses!
  name: string;
  x: number;
  y: number;
  targetY: number;
  vx: number;
  vy: number;
  r: number;
  hp: number;
  maxHp: number;
  phase: number;
  actionState: 'patrol' | 'telegraph' | 'charge' | 'stunned' | 'laser_sweep' | 'acid_surge' | 'prism_split';
  stateTimer: number;
  hurtTimer: number;
  /** Seconds until the wreck blows up. 0 while the boss is alive. */
  dying: number;
  laserAngle: number;     // Vulcan-Core 4-beam rotating laser cross!
  acidLevel: number;      // Alchemist Colossus rising acid tide!
  trueCloneIdx: number;   // Prism-Seraph real body vs mirror decoys!
  clonePositions: { x: number; y: number; alive: boolean }[];
  cryoWebs: CryoWeb[];    // Cryo-Matriarch bouncy ice webs!
}

export const BOSS_ROSTER: readonly { depth: number; name: string; hp: number }[] = [
  { depth: 350,  name: 'Borrväktaren',      hp: 350 },
  { depth: 800,  name: 'Kryomatriarken',        hp: 620 },
  { depth: 1350, name: 'Alkemistkolossen',       hp: 960 },
  { depth: 1950, name: 'Vulkansmeden',           hp: 1420 },
  { depth: 2550, name: 'Prismaserafen',       hp: 1950 },
  { depth: 3000, name: 'Overseer-9', hp: 2800 },
];

export function makePlatform(
  rng: SeededRNG,
  x: number,
  y: number,
  w: number,
  type: PlatformType,
  depth: number,
  diffId: DifficultyId = 'standard'
): Platform {
  const diff = DIFFICULTY_MODES[diffId] || DIFFICULTY_MODES.standard;
  // Moving platforms progressively speed up the deeper you descend (+ scale with Difficulty Mode!)
  const basePlatSpd = (68 + Math.min(220, depth * 0.12 + Math.pow(depth / 850, 1.35) * 34)) * diff.platSpeedMult;
  return {
    x,
    y,
    w,
    h: 24,
    type,
    vx: type === 'moving' ? rng.sign() * basePlatSpd : 0,
    // A moving platform gets its own stretch of rail from settlePlatforms().
    railMin: x,
    railMax: x + w,
    angle: 0,
    angVel: 0,
    crumbleTimer:
      type === 'crumble' ? Math.max(0.32, (0.88 - Math.min(0.38, depth * 0.00018)) * diff.crumbleTimeMult) : 0,
    crumbling: false,
    broken: false,
    bounceSquish: 0,
    spots: [],
    icicles:
      type === 'ice'
        ? Array.from({ length: Math.floor(w / 20) }, (_, i) => ({
            rx: 10 + i * 20 + rng.range(0, 6),
            h: rng.range(9, 25),
          }))
        : [],
    hasLaserGate:
      depth > 310 &&
      (type === 'normal' || type === 'moving') &&
      rng.chance(Math.min(0.36, (0.06 + (depth - 310) * 0.00009) * diff.laserChanceMult)),
    laserPhase: rng.range(0, Math.PI * 2),
  };
}

function choosePlatformType(rng: SeededRNG, depth: number): PlatformType {
  if (depth < 55) return rng.chance(0.82) ? 'normal' : 'moving';
  const r = rng.next();
  if (depth < 350) {
    if (r < 0.36) return 'normal';
    if (r < 0.58) return 'moving';
    if (r < 0.72) return 'rail';
    if (r < 0.84) return 'crumble';
    if (r < 0.93) return 'tipping';
    return 'bounce';
  }
  if (depth < 800) {
    if (r < 0.18) return 'normal';
    if (r < 0.44) return 'ice';
    if (r < 0.66) return 'moving';
    if (r < 0.80) return 'crumble';
    if (r < 0.90) return 'rail';
    return 'bounce';
  }
  if (depth < 1350) {
    if (r < 0.16) return 'normal';
    if (r < 0.40) return 'poison';
    if (r < 0.64) return 'moving';
    if (r < 0.80) return 'crumble';
    if (r < 0.90) return 'tipping';
    return 'bounce';
  }
  if (depth < 1950) {
    if (r < 0.14) return 'normal';
    if (r < 0.38) return 'lava';
    if (r < 0.64) return 'moving';
    if (r < 0.80) return 'crumble';
    if (r < 0.90) return 'rail';
    return 'bounce';
  }
  if (r < 0.14) return 'normal';
  if (r < 0.42) return 'moving';
  if (r < 0.58) return 'rail';
  if (r < 0.74) return 'lava';
  if (r < 0.88) return 'crumble';
  return 'bounce';
}

export class ChunkDirector {
  private chunkCounter = 0;

  reset(): void {
    this.chunkCounter = 0;
  }

  /** Spawns one chunk at startY and returns the y where the next one begins. */
  spawnNextChunk(
    rng: SeededRNG,
    startY: number,
    depth: number,
    diffId: DifficultyId,
    platforms: Platform[],
    props: WorldProp[],
    lanterns: Lantern[],
    pickups: Pickup[],
    enemies: Enemy[],
    secrets: SecretWallRoom[],
    icicles: FallingIcicle[]
  ): number {
    const firstNew = platforms.length;
    const nextY = this.buildChunk(
      rng, startY, depth, diffId, platforms, props, lanterns, pickups, enemies, secrets, icicles
    );
    settlePlatforms(platforms, firstNew);
    return nextY;
  }

  private buildChunk(
    rng: SeededRNG,
    startY: number,
    depth: number,
    diffId: DifficultyId,
    platforms: Platform[],
    props: WorldProp[],
    lanterns: Lantern[],
    pickups: Pickup[],
    enemies: Enemy[],
    secrets: SecretWallRoom[],
    icicles: FallingIcicle[]
  ): number {
    this.chunkCounter++;
    const roll = rng.next();
    const diff = DIFFICULTY_MODES[diffId] || DIFFICULTY_MODES.standard;

    // Secret Cracked Wall Street-Autodoc / Cursed Altar every 7 chunks!
    if (depth > 110 && this.chunkCounter % 7 === 0) {
      const side = rng.chance(0.5) ? 'L' : 'R';
      secrets.push({
        side,
        y: startY + 35,
        h: 92,
        crackedOpen: false,
        rewardType: rng.chance(0.58) ? 'autodoc' : 'altar',
        used: false,
      });
    }

    // SETPIECE 1: Dopamine Bat / Spore Stomp Cascade!
    if (depth > 90 && this.chunkCounter % 8 === 0) {
      const dir = rng.sign();
      for (let i = 0; i < 5; i++) {
        const y = startY + i * 76;
        const x = W / 2 + Math.sin(i * 0.85) * 240 * dir;
        const eType: EnemyType = depth > 800 && depth < 1350 ? 'spore' : 'bat';
        enemies.push(this.makeEnemy(eType, x, y, depth, diffId, null, rng));
        pickups.push({ x, y: y - 34, kind: i === 4 ? 'shard' : 'gem', anim: rng.range(0, 16) });
      }
      platforms.push(makePlatform(rng, SHAFT_L + 30, startY + 190, 150, 'bounce', depth, diffId));
      platforms.push(makePlatform(rng, SHAFT_R - 180, startY + 350, 150, 'normal', depth, diffId));
      return startY + 452;
    }

    // SETPIECE 2: Pinball Bounce Reactor + Prism Shard Ring!
    if (depth > 220 && this.chunkCounter % 11 === 0) {
      const bL = makePlatform(rng, SHAFT_L + 60, startY + 60, 165, 'bounce', depth, diffId);
      const bR = makePlatform(rng, SHAFT_R - 225, startY + 60, 165, 'bounce', depth, diffId);
      const bC = makePlatform(rng, W / 2 - 110, startY + 185, 220, 'bounce', depth, diffId);
      platforms.push(bL, bR, bC);
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2;
        pickups.push({
          x: W / 2 + Math.cos(a) * 110,
          y: startY + 90 + Math.sin(a) * 55,
          kind: k === 0 ? 'shard' : 'gem',
          anim: k * 2,
        });
      }
      enemies.push(this.makeEnemy('drone', W / 2, startY + 90, depth, diffId, null, rng));
      return startY + 285;
    }

    // SETPIECE 3: Double Pendulum Grapple Treasure Vault (Key under swing + Locked Gold/Cyber/Mythic Chest!)
    if (depth > 130 && roll < 0.12) {
      lanterns.push({ ax: SHAFT_L + 280, ay: startY - 20, len: 52, angle: 0.22, angVel: 0, color: '#2ef79f' });
      lanterns.push({ ax: SHAFT_R - 280, ay: startY + 75, len: 52, angle: -0.22, angVel: 0, color: '#38e8ff' });
      pickups.push({ x: SHAFT_L + 280, y: startY + 72, kind: 'key', anim: 0 });
      const catchP = makePlatform(rng, W / 2 - 150, startY + 215, 300, 'normal', depth, diffId);
      platforms.push(catchP);
      const chestType: PropType =
        depth > 950 && rng.chance(0.28)
          ? 'chest_mythic'
          : depth > 260 && rng.chance(0.45 + diff.bpBonusChance)
          ? 'chest_cyber'
          : 'chest_gold';
      props.push({ type: chestType, x: W / 2, y: catchP.y - 23, plat: catchP, broken: false, fuse: 0, lit: false });
      this.spawnEnemyOnPlat(rng, catchP, depth, diffId, enemies);
      return startY + 305;
    }

    // SETPIECE 4: Frost Falling Icicle Gauntlet (Sector B & E!)
    if (depth >= 330 && depth <= 900 && roll >= 0.11 && roll < 0.24) {
      const pTop = makePlatform(rng, SHAFT_L + 80, startY, SHAFT_W - 160, 'ice', depth, diffId);
      const pBotL = makePlatform(rng, SHAFT_L + 35, startY + 145, 240, 'ice', depth, diffId);
      const pBotR = makePlatform(rng, SHAFT_R - 275, startY + 145, 240, 'normal', depth, diffId);
      platforms.push(pTop, pBotL, pBotR);
      for (let k = 0; k < 4; k++) {
        icicles.push({
          x: pTop.x + 80 + k * ((pTop.w - 160) / 3),
          y: pTop.y + pTop.h + 4,
          vy: 0,
          state: 'hanging',
          timer: 0.32,
          broken: false,
        });
      }
      this.spawnEnemyOnPlat(rng, pBotR, depth, diffId, enemies);
      return startY + 245;
    }

    // SETPIECE 5: TNT Chain-Reaction Funnel!
    if (depth > 130 && roll >= 0.24 && roll < 0.36) {
      const pLeft = makePlatform(rng, SHAFT_L + 40, startY, 270, 'normal', depth, diffId);
      const pRight = makePlatform(rng, SHAFT_R - 310, startY, 270, 'normal', depth, diffId);
      const pCenter = makePlatform(rng, W / 2 - 140, startY + 108, 280, 'crumble', depth, diffId);
      platforms.push(pLeft, pRight, pCenter);
      props.push({ type: 'tnt', x: pLeft.x + pLeft.w - 40, y: pLeft.y - 22, plat: pLeft, broken: false, fuse: 0, lit: false });
      props.push({ type: 'tnt', x: pRight.x + 40, y: pRight.y - 22, plat: pRight, broken: false, fuse: 0, lit: false });
      props.push({ type: 'tnt', x: W / 2, y: pCenter.y - 22, plat: pCenter, broken: false, fuse: 0, lit: false });
      props.push({ type: 'crystal', x: W / 2 - 70, y: pCenter.y - 20, plat: pCenter, broken: false, fuse: 0, lit: false });
      props.push({ type: 'crystal', x: W / 2 + 70, y: pCenter.y - 20, plat: pCenter, broken: false, fuse: 0, lit: false });
      this.spawnEnemyOnPlat(rng, pCenter, depth, diffId, enemies);
      return startY + 210;
    }

    // SETPIECE 6: Cyberpunk Magnetic Grind-Rail Slalom!
    if (depth > 105 && roll >= 0.36 && roll < 0.49) {
      const r1 = makePlatform(rng, SHAFT_L + 50, startY, 380, 'rail', depth, diffId);
      const r2 = makePlatform(rng, SHAFT_R - 430, startY + 112, 380, 'rail', depth, diffId);
      platforms.push(r1, r2);
      lanterns.push({ ax: W / 2, ay: startY - 32, len: 44, angle: 0.15, angVel: 0, color: '#38e8ff' });
      for (let k = 0; k < 4; k++) {
        pickups.push({ x: r1.x + 70 + k * 75, y: r1.y - 28, kind: 'gem', anim: k * 2 });
        pickups.push({ x: r2.x + 70 + k * 75, y: r2.y - 28, kind: 'gem', anim: k * 2 });
      }
      this.spawnEnemyOnPlat(rng, r2, depth, diffId, enemies);
      return startY + 216;
    }

    // STANDARD BALANCED TIER
    const count = rng.chance(0.45) ? 2 : 3;
    const segW = SHAFT_W / count;
    const skipIdx = rng.int(0, count - 1);

    if (rng.chance(0.42)) {
      // Hangs in the open column between this level and the one above, clear of every platform.
      lanterns.push({
        ax: SHAFT_L + (skipIdx + rng.range(0.35, 0.65)) * segW,
        ay: startY - 62,
        len: rng.range(34, 46),
        angle: rng.range(-0.22, 0.22),
        angVel: 0,
        color: depth > 1350 ? '#f97316' : depth > 350 && depth < 800 ? '#67e8f9' : '#fbbf24',
      });
    }

    let lowest = startY;
    for (let i = 0; i < count; i++) {
      // Ensure clear descending gaps (cannot smash solid floors, so every tier MUST have navigable gaps!)
      if (i === skipIdx) continue;
      const widthShrink = diffId === 'very_hard' ? 0.88 : diffId === 'hard' ? 0.94 : 1.0;
      const minW = (depth < 220 ? 156 : depth < 850 ? 128 : depth < 1850 ? 110 : 96) * widthShrink;
      const maxW = Math.min((depth < 350 ? 270 : 244) * widthShrink, segW - 26);
      const pw = rng.range(minW, Math.max(minW + 18, maxW));
      const px = SHAFT_L + i * segW + 12 + rng.range(0, Math.max(4, segW - pw - 24));
      const type = choosePlatformType(rng, depth);
      const py = startY + rng.range(0, 18);
      lowest = Math.max(lowest, py);
      const plat = makePlatform(rng, px, py, pw, type, depth, diffId);
      platforms.push(plat);
      // Loot goes on one half and pickups on the other, so nothing is drawn on top of each other.
      const lootSide = rng.chance(0.5) ? 0 : 1;

      if (type === 'ice' && rng.chance(0.45)) {
        icicles.push({ x: px + pw * 0.5, y: py + 26, vy: 0, state: 'hanging', timer: 0.32, broken: false });
      }

      if (type !== 'lava' && type !== 'bounce' && pw > 112 && rng.chance(0.32)) {
        const pr = rng.next();
        let ptype: PropType = 'crate';
        if (pr < 0.24) ptype = 'crate';
        else if (pr < 0.44) ptype = 'tnt';
        else if (pr < 0.66) ptype = 'crystal';
        else if (pr < 0.80) ptype = 'vent';
        else if (pr < 0.90) ptype = 'chest_wood';
        else if (pr < 0.955 && depth > 65) ptype = 'chest_gold';
        else if (pr < 0.988 && depth > 170) ptype = depth > 950 && rng.chance(0.25) ? 'chest_mythic' : 'chest_cyber';
        else if (depth > 280) ptype = 'relic';
        props.push({
          type: ptype,
          x: px + (lootSide === 0 ? rng.range(30, pw * 0.34) : pw - rng.range(30, pw * 0.34)),
          y: py - (ptype === 'vent' ? 10 : 22),
          plat,
          broken: false,
          fuse: 0,
          lit: false,
        });
      }

      if (rng.chance(0.28)) {
        const rr = rng.next();
        let kind: PickupKind = 'gold';
        if (rr < 0.38) kind = 'gold';
        else if (rr < 0.68) kind = 'gem';
        else if (rr < 0.78 && depth > 55) kind = 'key';
        else if (rr < 0.84 && depth > 200) kind = 'shard';
        else if (rr < 0.93) kind = 'heal';
        else if (rr < 0.97 && depth > 150) kind = 'chrono';
        else if (depth > 150) kind = 'shield';
        pickups.push({
          x: px + pw * (lootSide === 0 ? 0.76 : 0.24),
          y: py - 28,
          kind,
          anim: rng.range(0, 16),
        });
      }

      const eChance = Math.min(0.68, 0.17 + depth * 0.00036 + diff.eliteBonus * 0.5);
      if (type !== 'lava' && type !== 'bounce' && rng.chance(eChance)) {
        this.spawnEnemyOnPlat(rng, plat, depth, diffId, enemies);
      }
    }

    if (depth > 65 && rng.chance(Math.min(0.52, 0.15 + depth * 0.00024 + diff.eliteBonus * 0.4))) {
      let aType: EnemyType = 'bat';
      const r = rng.next();
      if (depth > 2200 && r < 0.36) aType = 'leech';
      else if (depth > 1850 && r < 0.45) aType = 'prism';
      else if (depth > 1200 && r < 0.55) aType = 'drone';
      else if (depth > 750 && depth < 1400 && r < 0.45) aType = 'spore';
      enemies.push(
        this.makeEnemy(
          aType,
          SHAFT_L + rng.range(95, SHAFT_W - 95),
          startY - 50,
          depth,
          diffId,
          null,
          rng
        )
      );
    }

    return lowest + rng.range(96, 118);
  }

  private spawnEnemyOnPlat(
    rng: SeededRNG,
    plat: Platform,
    depth: number,
    diffId: DifficultyId,
    enemies: Enemy[]
  ): void {
    let type: EnemyType = 'spider';
    const r = rng.next();
    if (depth > 1700 && r < 0.20) type = 'mimic';
    else if (depth > 950 && r < 0.34) type = 'mech';
    else if (depth > 340 && depth < 950 && r < 0.28) type = 'turret';
    else if (depth > 360 && r < 0.52) type = 'crawler';
    else if (depth > 150 && r < 0.76) type = 'beetle';

    enemies.push(this.makeEnemy(type, plat.x + plat.w * 0.5, plat.y - 21, depth, diffId, plat, rng));
  }

  makeEnemy(
    type: EnemyType,
    x: number,
    y: number,
    depth: number,
    diffId: DifficultyId,
    plat: Platform | null,
    rng: SeededRNG
  ): Enemy {
    const diff = DIFFICULTY_MODES[diffId] || DIFFICULTY_MODES.standard;
    const depthElite = depth > 380 ? 0.04 + Math.min(0.28, (depth - 380) * 0.00012) : 0;
    const eliteChance = Math.min(0.62, depthElite + diff.eliteBonus);
    const elite: EliteAffix =
      rng.chance(eliteChance) ? rng.pick(['overclocked', 'vampiric', 'shielded'] as const) : 'none';
    const scale =
      (1 + depth * 0.00125 + Math.pow(depth / 1200, 1.4) * 0.28) *
      diff.enemyHpMult *
      (elite !== 'none' ? 1.65 : 1.0);
    const baseHp: Record<EnemyType, number> = {
      spider: 34,
      bat: 30,
      beetle: 74,
      crawler: 48,
      drone: 66,
      turret: 58,
      spore: 30,
      mech: 98,
      leech: 30,
      prism: 66,
      mimic: 86,
    };
    const hp = Math.round(baseHp[type] * scale);
    const depthSpdScale = (1 + Math.min(0.46, depth * 0.00016)) * diff.enemySpdMult;
    const spdMult = (elite === 'overclocked' ? 1.42 : 1.0) * depthSpdScale;
    const spd: Record<EnemyType, number> = {
      spider: 92,
      bat: 105,
      beetle: 58,
      crawler: 66,
      drone: 120,
      turret: 0,
      spore: 35,
      mech: 52,
      leech: 155,
      prism: 65,
      mimic: 0,
    };
    return {
      type,
      elite,
      x,
      y,
      baseY: y,
      vx: rng.sign() * spd[type] * spdMult,
      vy: 0,
      r: (type === 'mech' ? 25 : 21) * (elite !== 'none' ? 1.15 : 1),
      hp,
      maxHp: hp,
      hurtTimer: 0,
      attackTimer: rng.range(0.6, 2.0),
      stateTimer: 0,
      telegraphTimer: 0,
      flippedTimer: 0,
      latched: false,
      hijacked: false,
      dead: false,
      deadTimer: 0,
      plat,
    };
  }
}

export const chunkDirector = new ChunkDirector();
