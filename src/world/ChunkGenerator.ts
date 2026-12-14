import { SHAFT_L, SHAFT_R, SHAFT_W, W } from '../core/Constants';
import { SeededRNG } from '../core/SeededRNG';

export type PlatformType = 'normal' | 'moving' | 'tipping' | 'bounce' | 'ice' | 'poison' | 'lava' | 'crumble' | 'rail' | 'bridge';

export interface DecalSpot {
  rx: number;
  w: number;
  drip: number;
  maxDrip: number;
  color: string;
}

export interface Platform {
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
  slimeSpots: DecalSpot[];
  bloodSpots: DecalSpot[];
  icicles: { rx: number; h: number }[];
  hasLaserGate?: boolean;
  laserPhase?: number;
}

export type PropType = 'crate' | 'tnt' | 'crystal' | 'relic' | 'vent' | 'autodoc' | 'altar';

export interface WorldProp {
  type: PropType;
  x: number;
  y: number;
  plat: Platform | null;
  broken: boolean;
  fuse: number;
  lit: boolean;
  used?: boolean;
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

export type PickupKind = 'gem' | 'heal' | 'plasma' | 'chrono' | 'shield' | 'shard';

export interface Pickup {
  x: number;
  y: number;
  kind: PickupKind;
  anim: number;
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

export interface Enemy {
  type: EnemyType;
  x: number;
  y: number;
  baseY: number;
  vx: number;
  vy: number;
  r: number;
  hp: number;
  maxHp: number;
  anim: number;
  hurtTimer: number;
  attackTimer: number;
  stateTimer: number;
  telegraphTimer: number;
  flippedTimer: number; // For armored beetle flipped onto its vulnerable back!
  latched: boolean;     // For Void-Leech draining Fever!
  hijacked: boolean;
  dead: boolean;
  deadTimer: number;
  plat: Platform | null;
}

export interface BossEntity {
  tier: number; // 0..5 -> 6 Unique Biome Bosses!
  name: string;
  x: number;
  y: number;
  targetY: number;
  vx: number;
  vy: number;
  r: number;
  hp: number;
  maxHp: number;
  phase: number; // 1, 2, 3
  actionState: 'patrol' | 'telegraph' | 'charge' | 'stunned' | 'laser_sweep';
  stateTimer: number;
  anim: number;
  hurtTimer: number;
  cloneOffsets?: number[]; // For Prism-Seraph clones!
}

export const BOSS_ROSTER: readonly { depth: number; name: string; hp: number }[] = [
  { depth: 350,  name: 'BORR-VÄKTAREN MK-IV // SCHAKTBOSS',      hp: 340 },
  { depth: 800,  name: 'KRYO-MATRIARKEN // ARACHNO-ZERO',        hp: 520 },
  { depth: 1350, name: 'ALKEMIST-KOLOSSEN // SYRAKOKAREN',       hp: 740 },
  { depth: 1950, name: 'VULKAN-SMEDEN // VULCAN-CORE',           hp: 980 },
  { depth: 2550, name: 'PRISMA-SERAFEN // SPEGELVÄKTAREN',       hp: 1250 },
  { depth: 3000, name: 'OVERSEER-9 // PROJEKT OMEGA (SLUTBOSS)', hp: 1750 },
];

export function makePlatform(rng: SeededRNG, x: number, y: number, w: number, type: PlatformType, depth: number): Platform {
  return {
    x,
    y,
    w,
    h: 24,
    type,
    vx: type === 'moving' ? rng.sign() * (72 + Math.min(125, depth * 0.085)) : 0,
    railMin: SHAFT_L + 16,
    railMax: SHAFT_R - 16,
    angle: 0,
    angVel: 0,
    crumbleTimer: type === 'crumble' ? 0.74 : 0,
    crumbling: false,
    broken: false,
    bounceSquish: 0,
    slimeSpots: [],
    bloodSpots: [],
    icicles:
      type === 'ice'
        ? Array.from({ length: Math.floor(w / 20) }, (_, i) => ({
            rx: 10 + i * 20 + rng.range(0, 6),
            h: rng.range(9, 25),
          }))
        : [],
    hasLaserGate: depth > 450 && type === 'normal' && rng.chance(0.11),
    laserPhase: rng.range(0, Math.PI * 2),
  };
}

function choosePlatformType(rng: SeededRNG, depth: number): PlatformType {
  if (depth < 75) return rng.chance(0.88) ? 'normal' : 'bounce';
  const r = rng.next();
  if (depth < 350) {
    if (r < 0.50) return 'normal';
    if (r < 0.65) return 'rail';
    if (r < 0.80) return 'moving';
    if (r < 0.91) return 'tipping';
    return 'bounce';
  }
  if (depth < 800) {
    if (r < 0.28) return 'normal';
    if (r < 0.54) return 'ice';
    if (r < 0.66) return 'rail';
    if (r < 0.78) return 'moving';
    if (r < 0.88) return 'crumble';
    return 'bounce';
  }
  if (depth < 1350) {
    if (r < 0.22) return 'normal';
    if (r < 0.48) return 'poison';
    if (r < 0.62) return 'bounce';
    if (r < 0.76) return 'moving';
    if (r < 0.88) return 'tipping';
    return 'crumble';
  }
  if (depth < 1950) {
    if (r < 0.20) return 'normal';
    if (r < 0.46) return 'lava';
    if (r < 0.60) return 'rail';
    if (r < 0.74) return 'moving';
    if (r < 0.88) return 'crumble';
    return 'bounce';
  }
  // Crystal Cathedral & Abyssal Core
  if (r < 0.24) return 'normal';
  if (r < 0.42) return 'rail';
  if (r < 0.58) return 'moving';
  if (r < 0.72) return 'lava';
  if (r < 0.86) return 'crumble';
  return 'bounce';
}

export class ChunkDirector {
  private chunkCounter = 0;

  reset(): void {
    this.chunkCounter = 0;
  }

  /**
   * Generates authored + seeded tactical patterns ("Spelunky / Downwell" style) with sawtooth pacing
   * and guaranteed horizontal/vertical reachability!
   */
  spawnNextChunk(
    rng: SeededRNG,
    startY: number,
    depth: number,
    platforms: Platform[],
    props: WorldProp[],
    lanterns: Lantern[],
    pickups: Pickup[],
    enemies: Enemy[],
    secrets: SecretWallRoom[]
  ): number {
    this.chunkCounter++;

    // Sawtooth Pacing: Every 9th chunk is a Dopamine Stomp Cascade or Rail Slalom Setpiece!
    const roll = rng.next();

    // Secret Cracked Wall Street-Autodoc / Cursed Altar every ~7 chunks!
    if (depth > 120 && this.chunkCounter % 7 === 0) {
      const side = rng.chance(0.5) ? 'L' : 'R';
      secrets.push({
        side,
        y: startY + 40,
        h: 92,
        crackedOpen: false,
        rewardType: rng.chance(0.6) ? 'autodoc' : 'altar',
        used: false,
      });
    }

    // SETPIECE A: Dopamine Bat / Spore Stomp Cascade (6 aerial targets in an S-curve + Gem ribbon!)
    if (depth > 95 && this.chunkCounter % 8 === 0) {
      const dir = rng.sign();
      for (let i = 0; i < 5; i++) {
        const y = startY + i * 76;
        const x = W / 2 + Math.sin(i * 0.85) * 240 * dir;
        const eType: EnemyType = depth > 800 && depth < 1350 ? 'spore' : 'bat';
        enemies.push(this.makeEnemy(eType, x, y, depth, null, rng));
        pickups.push({ x, y: y - 34, kind: i === 4 ? 'shard' : 'gem', anim: rng.range(0, 16) });
      }
      // Safety catch platforms on flanks
      platforms.push(makePlatform(rng, SHAFT_L + 30, startY + 190, 150, 'bounce', depth));
      platforms.push(makePlatform(rng, SHAFT_R - 180, startY + 350, 150, 'normal', depth));
      return startY + 410;
    }

    // SETPIECE B: TNT Chain-Reaction Funnel!
    if (depth > 140 && roll < 0.14) {
      const pLeft = makePlatform(rng, SHAFT_L + 40, startY, 270, 'normal', depth);
      const pRight = makePlatform(rng, SHAFT_R - 310, startY, 270, 'normal', depth);
      const pCenter = makePlatform(rng, W / 2 - 140, startY + 108, 280, 'crumble', depth);
      platforms.push(pLeft, pRight, pCenter);
      props.push({ type: 'tnt', x: pLeft.x + pLeft.w - 40, y: pLeft.y - 22, plat: pLeft, broken: false, fuse: 0, lit: false });
      props.push({ type: 'tnt', x: pRight.x + 40, y: pRight.y - 22, plat: pRight, broken: false, fuse: 0, lit: false });
      props.push({ type: 'tnt', x: W / 2, y: pCenter.y - 22, plat: pCenter, broken: false, fuse: 0, lit: false });
      props.push({ type: 'crystal', x: W / 2 - 70, y: pCenter.y - 20, plat: pCenter, broken: false, fuse: 0, lit: false });
      props.push({ type: 'crystal', x: W / 2 + 70, y: pCenter.y - 20, plat: pCenter, broken: false, fuse: 0, lit: false });
      this.spawnEnemyOnPlat(rng, pCenter, depth, enemies);
      return startY + 210;
    }

    // SETPIECE C: Cyberpunk Grind-Rail Slalom + Grapple Lanterns!
    if (depth > 110 && roll >= 0.14 && roll < 0.28) {
      const r1 = makePlatform(rng, SHAFT_L + 50, startY, 380, 'rail', depth);
      const r2 = makePlatform(rng, SHAFT_R - 430, startY + 112, 380, 'rail', depth);
      platforms.push(r1, r2);
      lanterns.push({
        ax: W / 2,
        ay: startY - 32,
        len: 44,
        angle: 0.15,
        angVel: 0,
        color: '#38e8ff',
      });
      for (let k = 0; k < 4; k++) {
        pickups.push({ x: r1.x + 70 + k * 75, y: r1.y - 28, kind: 'gem', anim: k * 2 });
        pickups.push({ x: r2.x + 70 + k * 75, y: r2.y - 28, kind: 'gem', anim: k * 2 });
      }
      this.spawnEnemyOnPlat(rng, r2, depth, enemies);
      return startY + 216;
    }

    // STANDARD BALANCED TIER (Guaranteed reachable gap!)
    const count = rng.chance(0.45) ? 2 : 3;
    const segW = SHAFT_W / count;
    const skipIdx = rng.int(0, count - 1);

    if (rng.chance(0.42)) {
      lanterns.push({
        ax: SHAFT_L + rng.range(70, SHAFT_W - 70),
        ay: startY - 52,
        len: rng.range(36, 56),
        angle: rng.range(-0.22, 0.22),
        angVel: 0,
        color: depth > 1350 ? '#f97316' : depth > 350 && depth < 800 ? '#67e8f9' : '#fbbf24',
      });
    }

    for (let i = 0; i < count; i++) {
      if (i === skipIdx && rng.chance(0.74)) continue;
      const minW = depth < 160 ? 155 : 104;
      const maxW = Math.min(268, segW - 24);
      const pw = rng.range(minW, Math.max(minW + 20, maxW));
      const px = SHAFT_L + i * segW + 10 + rng.range(0, Math.max(4, segW - pw - 20));
      const type = choosePlatformType(rng, depth);
      const plat = makePlatform(rng, px, startY, pw, type, depth);
      platforms.push(plat);

      if (type !== 'lava' && type !== 'bounce' && pw > 118 && rng.chance(0.42)) {
        const pr = rng.next();
        let ptype: PropType = 'crate';
        if (pr < 0.25) ptype = 'tnt';
        else if (pr < 0.52) ptype = 'crystal';
        else if (pr < 0.70) ptype = 'vent';
        else if (pr < 0.80 && depth > 100) ptype = 'relic';
        else if (pr < 0.89 && depth > 160) ptype = 'autodoc';
        props.push({
          type: ptype,
          x: px + rng.range(30, pw - 30),
          y: startY - (ptype === 'vent' ? 10 : ptype === 'autodoc' ? 32 : 22),
          plat,
          broken: false,
          fuse: 0,
          lit: false,
        });
      }

      if (rng.chance(0.5)) {
        const rr = rng.next();
        let kind: PickupKind = 'gem';
        if (rr < 0.09) kind = 'shard';
        else if (rr < 0.18) kind = 'heal';
        else if (rr < 0.26) kind = 'chrono';
        else if (rr < 0.33) kind = 'shield';
        pickups.push({
          x: px + pw * 0.5 + rng.range(-pw * 0.2, pw * 0.2),
          y: startY - 28,
          kind,
          anim: rng.range(0, 16),
        });
      }

      const eChance = Math.min(0.56, 0.16 + depth * 0.00035);
      if (type !== 'lava' && type !== 'bounce' && rng.chance(eChance)) {
        this.spawnEnemyOnPlat(rng, plat, depth, enemies);
      }
    }

    // Aerial Biome Enemies
    if (depth > 70 && rng.chance(Math.min(0.42, 0.14 + depth * 0.00022))) {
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
          startY - 48,
          depth,
          null,
          rng
        )
      );
    }

    return startY + rng.range(94, 118);
  }

  private spawnEnemyOnPlat(rng: SeededRNG, plat: Platform, depth: number, enemies: Enemy[]): void {
    let type: EnemyType = 'spider';
    const r = rng.next();
    if (depth > 1700 && r < 0.20) type = 'mimic';
    else if (depth > 950 && r < 0.34) type = 'mech';
    else if (depth > 340 && depth < 950 && r < 0.28) type = 'turret';
    else if (depth > 360 && r < 0.52) type = 'crawler';
    else if (depth > 150 && r < 0.76) type = 'beetle';

    enemies.push(this.makeEnemy(type, plat.x + plat.w * 0.5, plat.y - 21, depth, plat, rng));
  }

  makeEnemy(type: EnemyType, x: number, y: number, depth: number, plat: Platform | null, rng: SeededRNG): Enemy {
    const scale = 1 + depth * 0.0011;
    const baseHp: Record<EnemyType, number> = {
      spider: 38,
      bat: 34,
      beetle: 74,
      crawler: 48,
      drone: 64,
      turret: 58,
      spore: 32,
      mech: 96,
      leech: 28,
      prism: 62,
      mimic: 82,
    };
    const hp = Math.round(baseHp[type] * scale);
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
      x,
      y,
      baseY: y,
      vx: rng.sign() * spd[type],
      vy: 0,
      r: type === 'mech' ? 25 : 21,
      hp,
      maxHp: hp,
      anim: rng.range(0, 16),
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
