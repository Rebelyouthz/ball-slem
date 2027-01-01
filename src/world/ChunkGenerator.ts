import { applies, terms } from '../rpg/Contract';
import { guest } from '../game/dive/Guests';
import { SHAFT_L, SHAFT_R, SHAFT_W, UPRIGHT, W, zoneAt, ZONES } from '../core/Constants';
import { SeededRNG } from '../core/SeededRNG';
import { DifficultyId } from '../rpg/catalog/Difficulty';
import type {
  EliteAffix,
  Enemy,
  EnemyType,
  FallingIcicle,
  Gear,
  Lantern,
  Pickup,
  PickupKind,
  Platform,
  PlatformType,
  PropType,
  SecretWallRoom,
  WorldProp,
} from './Entities';
import { gearsForRow } from './Gears';
import { addPatch, burns, coverWith, patchChance, pickGround } from './Ground';
import { DROP_GAP, PLATFORM_GAP, settlePlatforms } from './PlatformLayout';

/** Metres before the first enemy is put out, below the picture. The dive starts with a screenful of ledges. */
const MOUTH = 6;

/** Colour of the lamps. Everywhere else they are plain mining lanterns. */
const LAMP: Record<string, string> = {
  glow: '#5eead4', frost: '#67e8f9', city: '#8fc2ff', magma: '#f97316', crystal: '#f97316', core: '#f97316', root: '#ffc64a', heart: '#34f5a0',
};
/** Who lives in one area only, and how often it is them who stands on a ledge. */
const LOCALS: Record<string, readonly [EnemyType, number]> = { glow: ['puff', 0.5], root: ['thorn', 0.42], heart: ['thorn', 0.3] };

export function makePlatform(
  rng: SeededRNG,
  x: number,
  y: number,
  w: number,
  type: PlatformType,
  depth: number,
  diffId: DifficultyId = 'standard'
): Platform {
  const diff = terms(diffId);
  // Moving platforms progressively speed up the deeper you descend (+ scale with Difficulty Mode!)
  const basePlatSpd = (68 + Math.min(220, depth * 0.12 + Math.pow(depth / 850, 1.35) * 34)) * diff.platSpeedMult;
  if (type === 'normal' && depth > 20 && applies('slip')) type = 'ice';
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

export class ChunkDirector {
  private chunkCounter = 0;
  /** Height of the plain row that was laid last, or null after a set piece. */
  private row: number | null = null;
  /** The row above had nothing to stand on, so this one must. */
  private bare = false;

  /** The late arrivals only come to ordinary dives: a race stays as it always was. */
  guests = true;

  reset(): void {
    this.chunkCounter = 0;
    this.bare = false;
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
    icicles: FallingIcicle[],
    gears: Gear[] = []
  ): number {
    const firstNew = platforms.length;
    this.row = null;
    const nextY = this.buildChunk(
      rng, startY, depth, diffId, platforms, props, lanterns, pickups, enemies, secrets, icicles
    );
    settlePlatforms(platforms, firstNew);
    if (this.row !== null) gearsForRow(rng, platforms, firstNew, props, this.row, depth, terms(diffId), gears);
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
    const diff = terms(diffId);
    const zone = ZONES[zoneAt(depth)].id;

    // Secret Cracked Wall Street-Autodoc / Cursed Altar every 7 chunks.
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

    // SETPIECE 1: Dopamine Bat / Spore Stomp Cascade.
    if (depth > 90 && this.chunkCounter % 8 === 0) {
      const dir = rng.sign();
      for (let i = 0; i < 5; i++) {
        const y = startY + i * 76;
        const x = W / 2 + Math.sin(i * 0.85) * SHAFT_W * 0.227 * dir;
        const eType: EnemyType = zone === 'acid' || zone === 'glow' ? 'spore' : 'bat';
        enemies.push(this.makeEnemy(eType, x, y, depth, diffId, null, rng));
        pickups.push({ x, y: y - 34, kind: i === 4 ? 'shard' : 'gem', anim: rng.range(0, 16) });
      }
      platforms.push(makePlatform(rng, SHAFT_L + 30, startY + 190, 150, 'normal', depth, diffId));
      platforms.push(makePlatform(rng, SHAFT_R - 180, startY + 350, 150, 'normal', depth, diffId));
      this.bare = false;
      return startY + 452;
    }

    // SETPIECE 2: Pinball Bounce Reactor + Prism Shard Ring.
    if (depth > 220 && !this.bare && this.chunkCounter % 23 === 0) {
      this.bare = true;
      const inset = Math.min(60, SHAFT_W * 0.057);
      const bL = makePlatform(rng, SHAFT_L + inset, startY + 60, 165, 'bounce', depth, diffId);
      const bR = makePlatform(rng, SHAFT_R - inset - 165, startY + 60, 165, 'bounce', depth, diffId);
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
      const apart = SHAFT_W * 0.265;
      lanterns.push({ ax: SHAFT_L + apart, ay: startY - 20, len: 52, angle: 0.22, angVel: 0, color: '#2ef79f' });
      lanterns.push({ ax: SHAFT_R - apart, ay: startY + 75, len: 52, angle: -0.22, angVel: 0, color: '#38e8ff' });
      pickups.push({ x: SHAFT_L + apart, y: startY + 72, kind: 'key', anim: 0 });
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
      this.bare = false;
      return startY + 305;
    }

    // SETPIECE 4: Frost Falling Icicle Gauntlet (Sector B & E!)
    if (depth >= 330 && depth <= 900 && roll >= 0.11 && roll < 0.24) {
      const pTop = makePlatform(rng, SHAFT_L + 80, startY, SHAFT_W - 160, 'ice', depth, diffId);
      const low = Math.min(240, SHAFT_W * 0.36);
      const edge = Math.min(35, SHAFT_W * 0.033);
      const pBotL = makePlatform(rng, SHAFT_L + edge, startY + 145, low, 'ice', depth, diffId);
      const pBotR = makePlatform(rng, SHAFT_R - edge - low, startY + 145, low, 'normal', depth, diffId);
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
      this.bare = false;
      return startY + 245;
    }

    // SETPIECE 5: TNT Chain-Reaction Funnel.
    if (depth > 130 && roll >= 0.24 && roll < 0.36) {
      const side = Math.min(270, SHAFT_W * 0.37);
      const edge = Math.min(40, SHAFT_W * 0.038);
      const pLeft = makePlatform(rng, SHAFT_L + edge, startY, side, 'normal', depth, diffId);
      const pRight = makePlatform(rng, SHAFT_R - edge - side, startY, side, 'normal', depth, diffId);
      const pCenter = makePlatform(rng, W / 2 - 140, startY + 108, 280, 'crumble', depth, diffId);
      platforms.push(pLeft, pRight, pCenter);
      props.push({ type: 'tnt', x: pLeft.x + pLeft.w - 40, y: pLeft.y - 22, plat: pLeft, broken: false, fuse: 0, lit: false });
      props.push({ type: 'tnt', x: pRight.x + 40, y: pRight.y - 22, plat: pRight, broken: false, fuse: 0, lit: false });
      props.push({ type: 'tnt', x: W / 2, y: pCenter.y - 22, plat: pCenter, broken: false, fuse: 0, lit: false });
      props.push({ type: 'crystal', x: W / 2 - 70, y: pCenter.y - 20, plat: pCenter, broken: false, fuse: 0, lit: false });
      props.push({ type: 'crystal', x: W / 2 + 70, y: pCenter.y - 20, plat: pCenter, broken: false, fuse: 0, lit: false });
      this.spawnEnemyOnPlat(rng, pCenter, depth, diffId, enemies);
      this.bare = false;
      return startY + 210;
    }

    // Set piece: a slalom of rails to grind.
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
      this.bare = false;
      return startY + 216;
    }

    // STANDARD BALANCED TIER
    const rescue = this.bare;
    this.row = startY;
    // An upright shaft is narrow: two platforms beside each other are the exception there.
    const count = rng.chance(UPRIGHT ? 0.66 : 0.45) ? 2 : 3;
    const segW = SHAFT_W / count;
    const skipIdx = rng.int(0, count - 1);
    // Two side by side leave a hole that Vex really fits through, not one that only looks like it.
    const air = count === 3 ? DROP_GAP + 6 : PLATFORM_GAP;

    // Down among the roots there is more to swing from than to stand on.
    if (rng.chance(zone === 'root' ? 0.78 : 0.42)) {
      // Hangs in the open column between this level and the one above, clear of every platform.
      lanterns.push({
        ax: SHAFT_L + (skipIdx + rng.range(0.35, 0.65)) * segW,
        ay: startY - 62,
        len: rng.range(34, 46),
        angle: rng.range(-0.22, 0.22),
        angVel: 0,
        color: LAMP[zone] ?? '#fbbf24',
      });
    }

    let lowest = startY;
    this.bare = true;
    for (let i = 0; i < count; i++) {
      // Ensure clear descending gaps (cannot smash solid floors, so every tier MUST have navigable gaps!)
      if (i === skipIdx) continue;
      const widthShrink = diffId === 'very_hard' ? 0.88 : diffId === 'hard' ? 0.94 : 1.0;
      const minW = (depth < 220 ? 156 : depth < 850 ? 128 : depth < 1850 ? 110 : Math.max(74, 96 - Math.max(0, depth - 3000) * 0.01)) * widthShrink;
      const maxW = Math.min((depth < 350 ? 270 : depth < 1350 ? 236 : Math.max(120, 208 - Math.max(0, depth - 3000) * 0.02)) * widthShrink, segW - 26);
      const pw = Math.min(rng.range(minW, Math.max(minW + 18, maxW)), segW - air);
      const px = SHAFT_L + i * segW + air / 2 + rng.range(0, Math.max(0, segW - pw - air));
      const ground = pickGround(rng, depth, rescue);
      const { type } = ground;
      const py = startY + rng.range(0, 18);
      lowest = Math.max(lowest, py);
      const plat = makePlatform(rng, px, py, pw, type, depth, diffId);
      plat.tilts = ground.tilts;
      platforms.push(plat);
      if (!burns(plat) && type !== 'bounce') this.bare = false;
      let patched: 0 | 1 | null = null;
      if (ground.cover) coverWith(rng, plat, ground.cover, depth);
      else if ((type === 'normal' || type === 'moving') && !plat.hasLaserGate && rng.chance(patchChance(depth))) {
        patched = addPatch(rng, plat, depth);
      }
      // Loot goes on one half and pickups on the other, so nothing is drawn on top of each other. A
      // patch leaves its half to what hangs in the air: worth a try, for those who dare.
      const lootSide = patched !== null ? 1 - patched : rng.chance(0.5) ? 0 : 1;

      if (type === 'ice' && rng.chance(0.45)) {
        icicles.push({ x: px + pw * 0.5, y: py + 26, vy: 0, state: 'hanging', timer: 0.32, broken: false });
      }

      if (!burns(plat) && type !== 'bounce' && !ground.cover && pw > 112 && rng.chance(0.32)) {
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
        else if (rr < 0.93) kind = applies('lunch') ? 'gold' : 'heal';
        else if (rr < 0.97 && depth > 150) kind = 'chrono';
        else if (depth > 150) kind = 'shield';
        pickups.push({
          x: px + pw * (lootSide === 0 ? 0.76 : 0.24),
          y: py - 28,
          kind,
          anim: rng.range(0, 16),
        });
      }

      // Nobody waits in the first picture: a dive that ends before Vex has landed teaches nothing.
      const eChance = depth < MOUTH ? 0 : Math.min(0.68, 0.17 + depth * 0.00036 + diff.eliteBonus * 0.5) + (applies('open') ? 0.24 : 0);
      if (!burns(plat) && type !== 'bounce' && !ground.cover && rng.chance(eChance)) {
        this.spawnEnemyOnPlat(rng, plat, depth, diffId, enemies);
      }
    }

    if (depth > 65 && rng.chance(Math.min(0.52, 0.15 + depth * 0.00024 + diff.eliteBonus * 0.4))) {
      let aType: EnemyType = 'bat';
      const r = rng.next();
      if (zone === 'city' && r < 0.62) aType = 'jelly';
      else if (zone === 'heart' && r < 0.4) aType = 'jelly';
      else if (depth > 2200 && r < 0.36) aType = 'leech';
      else if (depth > 1850 && r < 0.45) aType = 'prism';
      else if (depth > 1200 && r < 0.55) aType = 'drone';
      else if (depth > 750 && depth < 1400 && r < 0.45) aType = 'spore';
      if (this.guests && aType !== 'spore') aType = guest(aType, depth, r, true);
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
    const local = LOCALS[ZONES[zoneAt(depth)].id];
    if (local && r < local[1]) type = local[0];
    else if (depth > 1700 && r < 0.20) type = 'mimic';
    else if (depth > 950 && r < 0.34) type = 'mech';
    else if (depth > 340 && depth < 950 && r < 0.28) type = 'turret';
    else if (depth > 360 && r < 0.52) type = 'crawler';
    else if (depth > 150 && r < 0.76) type = 'beetle';
    if (this.guests) type = guest(type, depth, r, false);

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
    const diff = terms(diffId);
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
      puff: 40,
      jelly: 52,
      thorn: 84,
      stamp: 62,
      scissor: 40,
      floor: 90,
      frog: 76,
      clerk: 44,
      worm: 120,
      fake: 70,
      hush: 54,
      gripen: 1,
    };
    const hp = Math.round(baseHp[type] * scale);
    const depthSpdScale = (1 + Math.min(0.46, depth * 0.00016) + Math.max(0, depth - 3000) * 0.00005) * diff.enemySpdMult;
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
      puff: 54,
      jelly: 46,
      thorn: 70,
      stamp: 60,
      scissor: 96,
      floor: 1,
      frog: 1,
      clerk: 64,
      worm: 1,
      fake: 46,
      hush: 30,
      gripen: 0,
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
