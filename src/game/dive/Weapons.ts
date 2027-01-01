import { assisted } from '../Assistance';
import { recipePull } from './Recipes';
import { ringCost, ringCrit, ringPull } from './Rings';
import { traitCost, traitPull } from './Traits';
import { cardCost, cardEmpty, cardPull } from './Cards';
import { pay, trinketPull } from './Trinkets';
import { kick, pull } from './Parts';
import { flares } from '../../core/Flares';
import { launchShark } from './PairEffects';
import { pressurePct } from '../../rpg/Variants';
import { cardStunt, catchHit, catchVolley } from './Stunts';
import { slimeware } from '../../slimeware/SlimewareSystem';
import { tr } from '../../i18n';
import { FLANK_SHARE, WIRE_SHARE, pistolRounds, plasmaPerShot } from '../../rpg/Salvo';
import { sfx } from '../../audio/AudioEngine';
import { CEIL_SPIKE_H, SHAFT_L, SHAFT_R } from '../../core/Constants';
import { bus } from '../../core/EventBus';
import { fx } from '../../core/ParticlePool';
import { catchReward } from './Toss';
import { input } from '../../input/InputManager';
import { softSlime } from '../../physics/SoftBodySlime';
import { achievements } from '../../platform/Achievements';
import { cam } from '../../rendering/Camera2D';
import { rpg } from '../../rpg/Progression';
import { modById, type ModId } from '../../rpg/catalog/WeaponMods';
import { storyRewards } from '../../rpg/StoryAndRewards';
import { coach } from '../../ui/TutorialCoach';
import type { Enemy } from '../../world/Entities';
import type { GameSimulation } from '../GameSimulation';
import { shootDevicesAlong } from '../boss/Devices';
import { damageBoss } from '../boss/Fight';
import { infect, softness } from './Ammo';
import { fuse } from './Fused';
import { heartOf } from '../../rpg/Fusion';
import { killEnemy } from './Enemies';
import { detonateTNT, smashWorldProp, tryCrackSecretWall } from './Props';
import type { Projectile, Stats } from './Types';

export type WeaponKind = Stats['sw']['weaponKind'];

/** A shot that is one of many around Vex: paid for already, weaker, and without recoil. */
export interface RingShot {
  damage: number;
  loud: boolean;
}

export function updateAimAngle(sim: GameSimulation): void {
  const p = sim.player;
  p.aiming = true;
  // Shooting all around, the weapon goes with the turn and nobody steers it.
  if (p.ring > 0) return;
  const guide = assisted(sim);
  if (!guide && input.hasManualAim) {
    const aim = Math.atan2(input.aimY, input.aimX);
    p.aimAngle = input.aimFromStick ? aim + aimHelp(sim, aim) : aim;
    return;
  }
  // Kiroshi Smart-Lock: automatically tracks the closest threat below or around Vex.
  // With nothing to shoot at the weapon rests: forwards on a floor, down in the air where the
  // recoil is what it is good for.
  const rest = p.onGround ? (p.facing < 0 ? Math.PI : 0) : Math.PI / 2;
  let bestAng = rest;
  let bestScore = 440;
  if (sim.activeBoss) {
    bestAng = Math.atan2(sim.activeBoss.y - p.y, sim.activeBoss.x - p.x);
    p.aimAngle = bestAng;
    return;
  }
  for (const e of sim.enemies) {
    if (e.dead || (guide && (sim.side?.slide ? e !== sim.side.slide.lock : e.isHoloDummy))) continue;
    const d = Math.hypot(e.x - p.x, e.y - p.y);
    const belowWeight = e.y >= p.y - 30 ? 0.8 : 1.15;
    if (d * belowWeight < bestScore) {
      bestScore = d * belowWeight;
      bestAng = Math.atan2(e.y - p.y, e.x - p.x);
    }
  }
  p.aiming = bestScore < 440;
  p.aimAngle = bestAng;
}

/** Radians around the aim of a stick in which a target pulls at it, and how much at most. */
const HELP_CONE = 0.24;
const HELP_PULL = 0.8;

/** How far the aim of a stick bends towards the target that is closest to where it points. */
function aimHelp(sim: GameSimulation, aim: number): number {
  const p = sim.player;
  const cone = HELP_CONE * sim.stats.mods.steady;
  let off = cone;
  const consider = (x: number, y: number, r: number) => {
    const d = Math.hypot(x - p.x, y - p.y);
    if (d > 560) return;
    let diff = Math.atan2(y - p.y, x - p.x) - aim;
    diff -= Math.round(diff / (Math.PI * 2)) * Math.PI * 2;
    // Already on the target: leave it to the thumb.
    if (Math.abs(diff) < Math.asin(Math.min(1, (r * 0.4) / Math.max(1, d)))) diff = 0;
    if (Math.abs(diff) < Math.abs(off)) off = diff;
  };
  for (const e of sim.enemies) if (!e.dead) consider(e.x, e.y, e.r);
  if (sim.activeBoss) consider(sim.activeBoss.x, sim.activeBoss.y, sim.activeBoss.r);
  if (off === cone) return 0;
  const near = off / cone;
  return off * HELP_PULL * (1 - near * near);
}

/** What burns in front of each barrel. */
const FLAME: Partial<Record<Stats['sw']['weaponKind'], string>> = { pistol: '#ffc46b', shotgun: '#ff9a3d', smart: '#5fe4ff', railgun: '#fff08a', monowire: '#ff5a78', graviton: '#c98bff', saw: '#7dffb8', harpoon: '#ffc46b', snot: '#c6e83a' };

export function fireEquippedCyberWeapon(sim: GameSimulation, stats: Stats, ring?: RingShot): void {
  const p = sim.player;
  const sw = stats.sw;
  if (!ring) {
    const cost = plasmaPerShot(stats, rpg.hasSkill('b8'));
    if (!pay(sim, stats, cost * cardCost() * traitCost(stats) * ringCost(sim))) return cardEmpty(sim, stats);
    const refund = sim.mutations.refund(cost);
    if (refund) {
      rpg.addPlasma(refund);
      fx.spawnText(p.x,p.y-34,'+'+refund+' plasma','#86e4ff',16);
    }
    sim.gear.shots++;
    p.fireCdTimer = stats.fireInterval;
  }
  const fresh = sim.tricks.flight.catchTime, volley = ring ? undefined : catchVolley(sim);
  const slap = volley ? catchReward(sim, fresh) : 1;
  const firstRound = sim.projectiles.length;
  p.weaponRecoil = 1.0;
  coach.completeIfActive('tut_lab_fire_recoil', 'tut_lab_dash');
  const isCrit = Math.random() < sw.critChance * ringCrit(sim);
  const speedRatio = stats.setMach3Kinetic ? Math.min(0.55, Math.hypot(p.vx, p.vy) / 1400) : 0;
  const fourth=!ring && sim.gear.shots%4===0;
  let charged=fourth && slimeware.equipped.weapon==='wpn_coffin';
  const teeth=!ring && sim.gear.teeth>=sim.time;
  if (teeth) sim.gear.teeth=-1;
  const catchBoost = volley ? sim.tank.catchBonus : 0;
  if (catchBoost) fx.spawnShockwave(p.x, p.y, '#ffb850', 60, .18);
  // The weapon has paid its plasma cost. Bonus ring shots never spend a charge.
  const steam = !ring && sim.mutations.pressure.length === 3 ? pressurePct(rpg.variant('b12')) : 0;
  if (steam) {
    sim.mutations.tally.volleys++;
    launchShark(sim, stats.weaponDmg);
    sim.mutations.pressure.length = 0;
    fx.spawnParticles(p.x, p.y, 13, '#ffca76', 320, 4, -130, false, p.aimAngle, .6);
    fx.spawnParticles(p.x, p.y, 7, '#fff8db', 165, 5, -250, false, p.aimAngle, .95);
    p.mood = 'menace';
    p.moodTimer = .42;
    if (p.grappleActive && !p.onGround) cardStunt(sim, 'boiler', p.x, p.y);
  }
  const dmg = stats.weaponDmg * (1 + steam / 100) * (1 + catchBoost) * (teeth?1.24:1) * (1 + speedRatio) * (isCrit ? 1.65 : 1.0) * slap * (ring ? 1 : pull(sim, stats) * trinketPull(sim, stats) * cardPull(sim) * traitPull(sim, stats) * ringPull(sim) * recipePull(sim)) * (ring?.damage ?? 1);
  const ang = p.aimAngle;
  if (!ring && sim.mutations.echo) {
    sim.mutations.echo = false;
    fireProjectile(sim,p.x,p.y,ang+Math.PI,dmg*.35,'pellet','#dd9fff',640,0,true,true);
    fx.spawnText(p.x,p.y-38,tr`Hick!`,'#dda2ff',18);
    p.mood = 'dizzy';
    p.moodTimer = .25;
  }
  /** The funnel sends a weak shot out on each side of the real ones. */
  const wide = stats.fit.barrel === 'mod_flare';
  const flank = (shoot: (a: number, share: number) => void) => {
    if (wide) for (const side of [-1, 1]) shoot(ang + side * 0.34, FLANK_SHARE);
  };

  // The recoil lifts Vex: a nudge from the pistol, a real push from the shotgun and the railgun.
  if (!p.onGround && !ring && !charged) {
    const evoBonus = 0.72 + storyRewards.computeVisualEvolutionTier() * 0.12;
    const recoilPush = 195 * (stats.fit.barrel==='mod_hic' ? (fourth?1.3:.92) : 1) * sw.recoilLiftMult * stats.recoilBoost * evoBonus;
    p.vx -= Math.cos(ang) * recoilPush * 0.45;
    if (Math.sin(ang) > 0.3) {
      // Right below the saws the gun only slows the fall: it must not hold Vex up there.
      const room = Math.max(0, Math.min(1, (p.y - p.r - CEIL_SPIKE_H - 40) / 170));
      const pushed = p.vy - Math.sin(ang) * recoilPush * (0.35 + 0.65 * room);
      const lift = -210 * sw.recoilLiftMult * evoBonus * room;
      p.vy = room > 0 ? Math.min(pushed, lift) : Math.max(Math.min(p.vy, 0), pushed);
    }
  }

  if (!ring) kick(sim, stats, p.x + Math.cos(ang) * (p.r + 8), p.y + Math.sin(ang) * (p.r + 8), ang, dmg);
  const origins: [number, number][] = [[p.x, p.y]];
  if(!ring)sim.chains.shot={angle:ang,power:dmg};
  if (p.mitosisTimer > 0 && sim.time>=sim.chains.muteUntil) origins.push([p.cloneX, p.cloneY]);
  // One in each hand.
  if (sim.fall && sim.fall.dual > 0) origins.push([p.x + Math.sin(ang) * 17, p.y - Math.cos(ang) * 17]);

  if (!ring || ring.loud) flares.fire(FLAME[sw.weaponKind] ?? '#ffd9a0', sw.weaponKind === 'pistol' ? 0.85 : 1.2);
  if (!ring || ring.loud) sfx.playCyberWeapon(sw.weaponKind, p.x);
  if (!ring) cam.kickDir(-Math.cos(ang) * (sw.weaponKind === 'pistol' ? 1.8 : 3.5), -Math.sin(ang) * (sw.weaponKind === 'pistol' ? 1.8 : 3.5));
  input.rumble(sw.weaponKind === 'pistol' ? 0.1 : 0.18, sw.weaponKind === 'pistol' ? 0.2 : 0.32, 48);
  if (isCrit) {
    fx.spawnParticles(p.x + Math.cos(ang) * 24, p.y + Math.sin(ang) * 24, 6, '#fde047', 280, 3.5, 90, false, ang, 0.5, true);
  }

  // Kicked by the shot, the gel ripples away from the barrel.
  const push = sw.weaponKind === 'pistol' ? 95 : 190;
  if (!ring) softSlime.jelly.shove(-Math.cos(ang) * push, -Math.sin(ang) * push);
  for (const [ox, oy] of origins) {
    // Out of the barrel, but never so far out that something close is missed.
    const mx = ox + (ring ? Math.cos(ang) * (p.r + 8) : softSlime.muzzleX);
    const my = oy + (ring ? Math.sin(ang) * (p.r + 8) : softSlime.muzzleY);

    if (sw.weaponKind === 'pistol') {
      const pMk = stats.pistolMk;
      const bulletCol = pMk >= 5 ? '#fde047' : pMk >= 3 ? '#38e8ff' : '#e2e8f0';
      const bulletSpd = 670 + (pMk - 1) * 52;
      fx.spawnParticles(mx, my, 4, bulletCol, 170, 2.8, 120, false, ang, 0.38);
      fx.spawnGibs(ox, oy, 1, '#94a3b8', '#cbd5e1');
      const rounds = pistolRounds(pMk);
      for (let i = 0; i < rounds.length; i++) {
        const twin = rounds.length === 2;
        const side = twin ? (i ? 1 : -1) : i === 1 ? -1 : i === 2 ? 1 : 0;
        const offset = twin ? side * 4 : 0;
        const centre = rounds.length === 3 && !side;
        fireProjectile(sim, mx + Math.sin(ang) * offset, my - Math.cos(ang) * offset,
          ang + side * (twin ? 0.025 : 0.07), dmg * rounds[i], 'pellet',
          rounds.length === 3 && side ? '#38e8ff' : bulletCol, bulletSpd + (centre ? 60 : 0));
      }
      if (charged) {
        const round=sim.projectiles[sim.projectiles.length-1];
        round.coffin=true; round.r=10; round.color='#ffc152'; charged=false;
      }
      flank((a, share) => fireProjectile(sim, mx, my, a, dmg * share, 'pellet', bulletCol, bulletSpd * 0.9));
    } else if (sw.weaponKind === 'shotgun') {
      fx.spawnParticles(mx, my, 8, '#fb923c', 230, 3.6, 180, false, ang, 0.72);
      // Eject glowing brass shell casing sideways.
      fx.spawnGibs(ox, oy, 1, '#fbbf24', '#f59e0b');
      for (let i = -2; i <= 2; i++) {
        fireProjectile(sim, mx, my, ang + i * 0.11, dmg, 'pellet', '#fb923c', 760);
      }
      flank((a, share) => fireProjectile(sim, mx, my, a, dmg * share, 'pellet', '#fb923c', 700));
    } else if (sw.weaponKind === 'smart') {
      const count = rpg.hasRelic('rel_quantum') && Math.random() < 0.35 ? 4 : 3;
      for (let i = 0; i < count; i++) {
        fireProjectile(sim, mx, my, ang + (i - 1) * 0.22, dmg, 'smart', '#38e8ff', 640);
      }
      flank((a, share) => fireProjectile(sim, mx, my, a, dmg * share, 'smart', '#38e8ff', 600));
    } else if (sw.weaponKind === 'railgun') {
      achievements.unlock('ach_railgun');
      const beam = (x1: number, y1: number, a: number, bounces: number, power: number): void => {
        const wall = Math.cos(a) > 0 ? SHAFT_R : SHAFT_L;
        const far = bounces > 0 && Math.abs(Math.cos(a)) > 0.05 ? Math.min(950, (wall - x1) / Math.cos(a)) : 950;
        const x2 = x1 + Math.cos(a) * far;
        const y2 = y1 + Math.sin(a) * far;
        sim.beams.push({ x1, y1, x2, y2, color: modById(stats.fit.ammo)?.color ?? heartOf(stats.fit.heart)?.color ?? '#fde047', life: 0.24, maxLife: 0.24 });
        damageAlongRay(sim, x1, y1, x2, y2, power, stats.fit.ammo, volley, stats.fit.heart);
        if (far < 950) beam(x2, y2, Math.PI - a, bounces - 1, power * (stats.fit.ammo==='mod_wrap' && bounces===turns ? .45 : .8));
      };
      cam.addTrauma(0.38);
      cam.chroma = 0.65;
      const turns = (stats.perks.mode.shot === 'sm_bounce' ? 2 : 0) + (stats.fit.ammo==='mod_wrap'?1:0);
      beam(mx, my, ang, turns, dmg);
      flank((a, share) => beam(mx, my, a, turns, dmg * share));
    } else if (sw.weaponKind === 'monowire') {
      // A longer or wider mouth lets out more wire.
      const reach = 145 * (wide ? 1.3 : stats.mods.reach > 1 ? 1.2 : 1);
      fx.spawnSlash(ox + Math.cos(ang) * 48, oy + Math.sin(ang) * 48, '#ff3358', reach * 0.93, ang + Math.PI / 2);
      // Slice enemies & erase enemy projectiles in a wide cone.
      for (const e of sim.enemies) {
        if (!e.dead && Math.hypot(e.x - ox, e.y - oy) < reach) {
          catchHit(sim, volley, e);
          e.hp -= dmg * WIRE_SHARE * softness(e);
          e.hurtTimer = 0.2;
          infect(sim, e, stats.fit.ammo, dmg, e.x, e.y, Math.atan2(e.y - oy, e.x - ox));
          fuse(sim, e, stats.fit.heart, dmg, e.x, e.y, Math.atan2(e.y - oy, e.x - ox));
          if (e.hp <= 0) killEnemy(sim, e, true);
        }
      }
      if (sim.activeBoss && Math.hypot(sim.activeBoss.x - ox, sim.activeBoss.y - oy) < reach + 20) {
        const boss = sim.activeBoss;
        if (damageBoss(sim, dmg)) catchHit(sim, volley, boss);
        if (sim.activeBoss) infect(sim, sim.activeBoss, stats.fit.ammo, dmg, sim.activeBoss.x, sim.activeBoss.y, ang);
        if (sim.activeBoss) fuse(sim, sim.activeBoss, stats.fit.heart, dmg, sim.activeBoss.x, sim.activeBoss.y, ang);
      }
      sim.projectiles = sim.projectiles.filter((pj) => pj.fromPlayer || Math.hypot(pj.x - ox, pj.y - oy) > reach);
      if (stats.fit.ammo==='mod_wrap') fireProjectile(sim,mx,my,ang+.15,dmg*.45,'pellet','#67d9ff',665);
      // A wire cannot bounce, but what flies off it can.
      if (stats.perks.mode.shot === 'sm_bounce') fireProjectile(sim, mx, my, ang, dmg * 0.55, 'pellet', '#ff3358', 700);
    } else if (sw.weaponKind === 'graviton') {
      achievements.unlock('ach_graviton');
      fireProjectile(sim, mx, my, ang, dmg, 'graviton', '#c074ff', 440);
      flank((a, share) => fireProjectile(sim, mx, my, a, dmg * share, 'pellet', '#c074ff', 620));
    } else if (sw.weaponKind === 'harpoon') {
      fireProjectile(sim, mx, my, ang, dmg, 'hook', '#ffb04a', 930);
      flank((a, share) => fireProjectile(sim, mx, my, a, dmg * share, 'hook', '#ffb04a', 860));
    } else if (sw.weaponKind === 'snot') {
      fx.spawnParticles(mx, my, 5, '#c6e83a', 170, 3.4, 420, false, ang, 0.5);
      for (const side of [-1, 1]) fireProjectile(sim, mx, my, ang + side * 0.055, dmg, 'snot', '#c6e83a', 560 + side * 40);
      flank((a, share) => fireProjectile(sim, mx, my, a, dmg * share, 'snot', '#c6e83a', 520));
    } else if (sw.weaponKind === 'saw') {
      fireProjectile(sim, mx, my, ang, dmg, 'saw', '#2ef79f', 620, 2);
      flank((a, share) => fireProjectile(sim, mx, my, a, dmg * share, 'saw', '#2ef79f', 560, 1));
    }
  }
  if (volley && sw.weaponKind !== 'railgun' && sw.weaponKind !== 'monowire') {
    for (let i = firstRound; i < sim.projectiles.length; i++) {
      if (sim.projectiles[i].fromPlayer) sim.projectiles[i].volley = volley;
    }
  }
  bus.emit('hud:dirty', undefined);
}

export function fireProjectile(
  sim: GameSimulation,
  x: number,
  y: number,
  ang: number,
  dmg: number,
  kind: Projectile['kind'],
  color: string,
  speed: number,
  bounces = 0,
  fromPlayer = true,
  echo = false,
  signature?: Projectile['signature']
): void {
  const mode = fromPlayer && !echo ? sim.stats.perks.mode.shot : '';
  const { fit, mods } = sim.stats;
  const reach = fromPlayer ? mods.reach : 1;
  const loaded = fromPlayer && !echo ? fit.ammo : undefined;
  const heart = fromPlayer && !echo ? fit.heart : undefined;
  sim.projectiles.push({
    x,
    y,
    vx: Math.cos(ang) * speed * reach,
    vy: Math.sin(ang) * speed * reach,
    r: (kind === 'graviton' ? 13 : kind === 'cryo' ? 14 : kind === 'snot' ? 8 : kind === 'hook' ? 7 : 5.5) * (mode === 'sm_heavy' ? 1.5 : mode === 'sm_fast' ? 0.85 : 1),
    dmg,
    color: (kind !== 'graviton' && ((loaded && modById(loaded)?.color) || (heart && heartOf(heart)?.color))) || color,
    signature,
    ammo: loaded,
    heart,
    life: (kind === 'graviton' ? 1.35 : kind === 'cryo' ? 3.2 : 1.1) * reach,
    fromPlayer,
    kind,
    bounces: mode === 'sm_bounce' && kind !== 'graviton' ? bounces + 2 : bounces + (fromPlayer && !echo && fit.sight === 'mod_angle' && kind !== 'graviton' ? 1 : 0),
    pierce: fromPlayer ? sim.stats.perks.pierce + (!echo && fit.barrel === 'mod_screw' ? 1 : 0) : 0,
    fork: fromPlayer && !echo && fit.barrel === 'mod_fork' && kind !== 'graviton' && kind !== 'hook',
  });
}

export function damageAlongRay(sim: GameSimulation, x1: number, y1: number, x2: number, y2: number, dmg: number, ammo?: ModId, volley?: object, heart?: string): void {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy || 1;
  const distToSeg = (px: number, py: number) => {
    const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
    return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
  };

  for (const e of sim.enemies) {
    if (!e.dead && distToSeg(e.x, e.y) < e.r + 16) {
      catchHit(sim, volley, e);
      e.flippedTimer = 2.0; // Pierces right through Beetle/Mech armor
      e.hp -= dmg * softness(e);
      e.hurtTimer = 0.24;
      infect(sim, e, ammo, dmg, e.x, e.y, Math.atan2(dy, dx));
      fuse(sim, e, heart, dmg, e.x, e.y, Math.atan2(dy, dx));
      fx.spawnParticles(e.x, e.y, 10, '#fde047', 220, 4, 300);
      if (e.hp <= 0) killEnemy(sim, e, true);
    }
  }
  if (sim.activeBoss && distToSeg(sim.activeBoss.x, sim.activeBoss.y) < sim.activeBoss.r + 18) {
    const boss = sim.activeBoss;
    if (damageBoss(sim, dmg)) catchHit(sim, volley, boss);
    if (sim.activeBoss) infect(sim, sim.activeBoss, ammo, dmg, sim.activeBoss.x, sim.activeBoss.y, Math.atan2(-dy, -dx));
    if (sim.activeBoss) fuse(sim, sim.activeBoss, heart, dmg, sim.activeBoss.x, sim.activeBoss.y, Math.atan2(-dy, -dx));
  }
  shootDevicesAlong(sim, x1, y1, x2, y2);
  for (const pr of sim.worldProps) {
    if (!pr.broken && distToSeg(pr.x, pr.y) < 28) {
      if (pr.type === 'tnt') detonateTNT(sim, pr);
      else if (pr.type === 'crate' || pr.type === 'crystal') smashWorldProp(sim, pr);
    }
  }
  if (x2 <= SHAFT_L + 40) tryCrackSecretWall(sim, 'L', y1 + dy * 0.5);
  if (x2 >= SHAFT_R - 40) tryCrackSecretWall(sim, 'R', y1 + dy * 0.5);
}

export function fireChainLightning(sim: GameSimulation, ox: number, oy: number, dmg: number): void {
  let best: Enemy | null = null;
  let bd = 280;
  for (const e of sim.enemies) {
    if (!e.dead) {
      const d = Math.hypot(e.x - ox, e.y - oy);
      if (d < bd) {
        bd = d;
        best = e;
      }
    }
  }
  if (best) {
    sim.beams.push({ x1: ox, y1: oy, x2: best.x, y2: best.y, color: '#38e8ff', life: 0.18, maxLife: 0.18 });
    best.hp -= dmg;
    best.hurtTimer = 0.2;
    if (best.hp <= 0) killEnemy(sim, best, false);
  }
}
