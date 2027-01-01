import { eligible } from './Stunts';
import { best, feat } from '../../rpg/Emblems';
import { diveGoal } from './Letters';
import { sendFairy } from './PairEffects';
import { fireProjectile } from './Weapons';
import { edgeMs, toothPct } from '../../rpg/Variants';
import { hearse } from './Combinations';
import { sfx, type Ground } from '../../audio/AudioEngine';
import { CEIL_SPIKE_H, H, SHAFT_L, SHAFT_R, W } from '../../core/Constants';
import { bus } from '../../core/EventBus';
import { fx } from '../../core/ParticlePool';
import { tr } from '../../i18n';
import { input } from '../../input/InputManager';
import { achievements } from '../../platform/Achievements';
import { cam } from '../../rendering/Camera2D';
import { rpg } from '../../rpg/Progression';
import { grown } from '../../rpg/Growth';
import { GOLD } from '../../rpg/Economy';
import { saveStore } from '../../rpg/SaveStore';
import { storyRewards } from '../../rpg/StoryAndRewards';
import { slimeware } from '../../slimeware/SlimewareSystem';
import type { Platform } from '../../world/Entities';
import { tilts } from '../../world/Ground';
import type { GameSimulation } from '../GameSimulation';
import { type Divider, pushOut } from '../rooms/Divider';
import { grown as hasGrown } from '../../rpg/Mastery';
import { saveCheckpointSuspend } from './Checkpoints';
import { meetCeiling } from './Cling';
import { damagePlayer } from './Damage';
import { BRIDGE_DECK } from './Deck';
import { addWallDecal } from './Decals';
import { finishEnemy } from './Enemies';
import { strike, touchDown } from './Falls';
import { feelGround } from './Ground';
import { findFooting, impactOf, shiftTo } from './Motion';
import { throwUp } from './HeadBounce';
import { landTricks } from './AirTricks';
import { impulseSquish, trick } from './Moves';
import { smashWorldProp, tryCrackSecretWall } from './Props';
import { kickOff } from './Rope';
import { gelColor, landSplash, wallSplash } from './Slime';
import { addFever, awardGold } from './Rewards';
import type { Stats } from './Types';
import { ceilingDamage, HP } from '../../rpg/Vitality';

/** Vex slaps against the wall: flat for a moment, with a wet sound and a mark that stays. */
function hitWall(sim: GameSimulation, side: -1 | 1): void {
  const p = sim.player;
  const speed = p.vx * side;
  if (speed < 260 || p.wallTouchTimer > 0) return;
  const hard = Math.min(1, (speed - 260) / 420);
  p.wallSlap = side * (.4 + .6 * hard);
  p.slapAt = sim.time;
  impulseSquish(sim, 0.7 - hard * 0.2, 1.28 + hard * 0.24);
  if (!sfx.sound('cling', p.x, .3 + hard * .45, 1.08 - hard * .2, .1)) sfx.playSquish(0.86, 0.08 + hard * 0.1, p.x);
  wallSplash(sim, side, hard);
  cam.kickDir(side * (2 + hard * 4), 0);
}

/** Against a wall that stands in the shaft. Vex slides along it, or slaps against its side. */
/** The walls that stop him just now. A puddle goes under a grate, and a dash with bones to spare goes through bars. */
function solid(sim: GameSimulation, prevX: number): readonly Divider[] {
  const p = sim.player, all = sim.rooms.dividers;
  if (p.puddle > 0) return all.filter((d) => !d.low);
  if (p.dashTimer <= 0 || !all.some((d) => d.low || d.bars) || !hasGrown(sim, 'bones', 'stopped')) return all;
  for (const d of all) {
    if (!(d.low || d.bars) || p.y < d.y - p.r || p.y > d.y + d.h + p.r) continue;
    // Nobody stops halfway through a grate.
    if (Math.abs(p.x - d.x) < d.half + p.r) p.dashTimer = Math.max(p.dashTimer, 0.03);
    if ((prevX - d.x) * (p.x - d.x) <= 0 && prevX !== p.x) sliced(sim, d.x);
  }
  return all.filter((d) => !d.low && !d.bars);
}

/** In strips on one side, whole on the other. */
function sliced(sim: GameSimulation, x: number): void {
  const p = sim.player, way = Math.sign(p.vx) || 1;
  impulseSquish(sim, 1.5, 0.55);
  sfx.sound('slice', x, 0.8);
  sfx.sound('hit-armour', x, 0.5, 1.4);
  cam.kickDir(way * 7, 0);
  input.rumble(0.4, 0.6, 90);
  for (let i = -2; i <= 2; i++) fx.spawnParticles(x + way * 8, p.y + i * 8, 4, i % 2 ? '#3df28f' : '#8dffd6', 420, 4, 260, false, way > 0 ? 0 : Math.PI, 0.16);
  fx.spawnParticles(x, p.y, 7, '#ffe9b0', 260, 2.6, 400, false, null, Math.PI * 2, true);
}

function hitDivider(sim: GameSimulation, nx: number, ny: number): void {
  const p = sim.player;
  const into = -(p.vx * nx + p.vy * ny);
  if (Math.abs(nx) > 0.7) {
    const side = nx > 0 ? -1 : 1;
    if (into > 260 && p.wallTouchTimer <= 0) {
      const hard = Math.min(1, (into - 260) / 420);
      p.wallSlap = side * (.4 + .6 * hard);
      p.slapAt = sim.time;
      impulseSquish(sim, 0.7 - hard * 0.2, 1.28 + hard * 0.24);
      sfx.playSquish(0.86, 0.08 + hard * 0.1, p.x);
      cam.kickDir(side * (2 + hard * 4), 0);
    }
    p.wallTouch = side;
    p.wallTouchTimer = 0.16;
    if (rpg.getStats().sw.hasIceGrip) {
      p.lastWallDir = side;
      p.wallStickBuffer = 0.12;
    }
  }
  if (into <= 0) return;
  const back = into > 220 ? 1.18 : 1;
  p.vx += nx * into * back;
  p.vy += ny * into;
}

/** Long enough for the highest throw and the way back down. */
const SLACK = 2.2;

/** What it sounds like to land there. */
export function groundOf(pl: Platform | null, x: number): Ground {
  if (!pl) return 'stone';
  const wet = pl.patch;
  if (wet && wet.kind !== 'spikes' && x > pl.x + wet.rx && x < pl.x + wet.rx + wet.w) return 'water';
  switch (pl.type) {
    case 'ice': return 'ice';
    case 'poison': return 'water';
    case 'moss': case 'bounce': return 'soft';
    case 'crumble': case 'tipping': return 'wood';
    case 'rail': case 'moving': case 'bridge': case 'arena': return 'metal';
    default: return 'stone';
  }
}

/** Flat as a pancake, and slime to all sides. */
function splat(sim: GameSimulation, pl: Platform, y: number, impact: number): void {
  impulseSquish(sim, 1.24 + impact * 0.46, 0.76 - impact * 0.3);
  sfx.playTouch(groundOf(pl, sim.player.x), sim.player.x, impact);
  landSplash(sim, pl, y, impact);
}

/** Moves Vex in small steps against walls, bridge and platforms. Returns what Vex stands on. */
export function moveAndCollide(sim: GameSimulation, dt: number, stats: Stats, moveX: number): Platform | null {
  const p = sim.player;
  const { sw } = stats;
  // 3-Substep Physics + 8px Celeste Ledge-Lip Corner Correction
  const steps = 3;
  const subDt = dt / steps;
  let landedPlat: Platform | null = null;
  p.wallStick = 0;

  for (let s = 0; s < steps; s++) {
    const prevX = p.x;
    const prevY = p.y;
    p.x += p.vx * subDt;
    p.y += p.vy * subDt;

    if (p.vy < 0) meetCeiling(sim, prevY);

    if (p.x - p.r < SHAFT_L) {
      p.x = SHAFT_L + p.r;
      hitWall(sim, -1);
      p.wallTouch = -1;
      p.wallTouchTimer = 0.16;
      if (sw.hasIceGrip && moveX < -0.1) {
        p.wallStick = -1;
        p.lastWallDir = -1;
        p.wallStickBuffer = 0.12;
        addWallDecal(sim, 'L', p.y, gelColor());
      }
      if (p.dashTimer > 0) tryCrackSecretWall(sim, 'L', p.y);
      if (!kickOff(sim, -1)) p.vx = p.vx < -220 ? p.vx * (p.grappleActive ? -0.6 : -0.18) : Math.max(0, p.vx);
    } else if (p.x + p.r > SHAFT_R) {
      p.x = SHAFT_R - p.r;
      hitWall(sim, 1);
      p.wallTouch = 1;
      p.wallTouchTimer = 0.16;
      if (sw.hasIceGrip && moveX > 0.1) {
        p.wallStick = 1;
        p.lastWallDir = 1;
        p.wallStickBuffer = 0.12;
        addWallDecal(sim, 'R', p.y, gelColor());
      }
      if (p.dashTimer > 0) tryCrackSecretWall(sim, 'R', p.y);
      if (!kickOff(sim, 1)) p.vx = p.vx > 220 ? p.vx * (p.grappleActive ? -0.6 : -0.18) : Math.min(0, p.vx);
    }
    if (sim.rooms.dividers.length) pushOut(solid(sim, prevX), p, (nx, ny) => hitDivider(sim, nx, ny));

    if (p.vy >= 0) {
      const footPrev = prevY + p.r;
      const footCurr = p.y + p.r;

      if (
        sim.checkpointPhase === 'lab_intro' ||
        sim.checkpointPhase === 'active_bridge' ||
        sim.checkpointPhase === 'retracting'
      ) {
        const hg = sim.bridge.openGap / 2;
        if ((p.x < W / 2 - hg || p.x > W / 2 + hg) && footPrev <= sim.bridge.y + 14 && footCurr >= sim.bridge.y) {
          p.y = sim.bridge.y - p.r;
          BRIDGE_DECK.y = sim.bridge.y;
          if (!p.onGround && p.vy > 130) splat(sim, BRIDGE_DECK, sim.bridge.y, impactOf(p.vy));
          p.vy = 0;
          landedPlat = BRIDGE_DECK;
          if (sim.checkpointPhase === 'active_bridge' && !sim.bridge.triggered) {
            sim.bridge.triggered = true;
            rpg.heal(rpg.hasSkill('b5') ? rpg.maxHp : HP.autodoc);
            awardGold(sim, GOLD.outpost);
            slimeware.coolOverheat(100);
            sfx.playSkillUnlock();
            cam.kickZoom(1.05);
            input.rumble(0.3, 0.5, 160);
            fx.spawnShockwave(p.x, p.y + 20, '#2ef79f', 165);
            if (stats.perks.airbag >= 2) p.bags = 1;
            saveCheckpointSuspend(sim);
            bus.emit('outpost:arrived', undefined);
            bus.emit('hud:dirty', undefined);
          }
          break;
        }
      }

      for (let i = 0; i < sim.platforms.length; i++) {
        const pl = sim.platforms[i];
        if (pl.broken || pl.slack) continue;
        if (p.x + p.r * 0.72 + 8 > pl.x && p.x - p.r * 0.72 - 8 < pl.x + pl.w) {
          const relX = p.x - (pl.x + pl.w / 2);
          const surfY = pl.y + (tilts(pl) ? Math.tan(pl.angle) * relX : 0);
          if (footPrev <= surfY + 15 && footCurr >= surfY) {
            const slippery = (pl.type === 'ice' && !sw.hasIceGrip) || tilts(pl) || p.dashTimer > 0;
            const foot = findFooting(p, pl, moveX, slippery, subDt);
            // A stomp goes wherever it is aimed.
            if (!foot.holds && !p.meteorSlamActive) continue;
            p.x += foot.shift;

            // Ground pound: a shockwave for everyone. Level 1 breaks cracked floors and ice, level 2 also hatches, with a wider blast,
            // level 3 gives plasma back and crystals. Steel and rock always hold.
            if (p.meteorSlamActive && pl.type !== 'bounce') {
              p.meteorSlamActive = false;
              // The anchor: whatever Vex has fallen is put into the ground.
              const heft = stats.perks.mode.fall === 'fm_anchor' ? 1 + Math.min(1, p.drop / 700) : 1;
              const baseBlast = (stats.stompDashTier >= 3 ? 205 : stats.stompDashTier >= 2 ? 175 : stats.stompDashTier >= 1 ? 130 : 105) * (1 + (heft - 1) * 0.8);
              const blastR = rpg.hasRelic('rel_nitro') ? baseBlast + 55 : baseBlast;
              diveGoal(sim,'slam');
              hearse(sim, surfY);
              if (rpg.hasSkill('e11')) {
                sim.mutations.teethAt = sim.time;
                sendFairy(sim);
                const damage = stats.stompDmg * toothPct(rpg.variant('e11')) / 100;
                for (const angle of [-.055, Math.PI + .055]) {
                  fireProjectile(sim, p.x, surfY - 13, angle, damage, 'pellet', '#fff4cc', 670, 0, true, true, 'tooth');
                  fx.spawnParticles(p.x, surfY - 8, 6, '#fff4cc', 270, 3, 380, false, angle, .48, true);
                }
              }
              const contact = sim.gear.urn && sim.enemies.some(e =>
                !e.dead && !e.isHoloDummy && Math.hypot(e.x-p.x, e.y-surfY)<blastR);
              const acid=sim.gear.spill(sim,p.x,surfY,false,contact);
              const stompMul = (sim.mutations.boosted?1.1:1) * (rpg.hasSkill('b3') ? 1.9 : 1.25) * (stats.stompDashTier >= 2 ? 1.35 : stats.stompDashTier >= 1 ? 1 : 0.8) * heft;
              let flat = 0;
              for (const e of sim.enemies) {
                if (!e.dead && Math.hypot(e.x - p.x, e.y - surfY) < blastR) {
                  e.flippedTimer = 3.8;
                  e.vy = -190;
                  e.hp -= stats.stompDmg * stompMul + acid;
                  if (e.hp <= 0) {
                    finishEnemy(sim,e,true,'press');
                    flat++;
                  }
                }
              }
              if (eligible(sim)) best('ml-grannarna', flat);
              for (const pr of sim.worldProps) {
                if (!pr.broken && !pr.opened && Math.hypot(pr.x - p.x, pr.y - surfY) < 95) {
                  if (pr.type === 'crate' || pr.type === 'crystal' || pr.type === 'chest_wood') {
                    smashWorldProp(sim, pr);
                  }
                }
              }

              const canSmashFloor =
                (stats.stompDashTier >= 1 && (pl.type === 'crumble' || pl.type === 'ice')) || (pl.type === 'tipping' && stats.stompDashTier >= 2);

              if (canSmashFloor) {
                achievements.unlock('ach_meteor');
                pl.broken = true;
                sfx.playExplosion(p.x, rpg.hasRelic('rel_nitro'));
                cam.addTrauma(0.62);
                cam.kickZoom(1.07);
                cam.kickDir(0, 10);
                cam.triggerShockwave(p.x, surfY);
                input.rumble(0.75, 0.5, 150);
                sim.freeze(0.055);
                sim.score += 110;
                addFever(sim, 10);
                fx.spawnSlash(p.x, surfY, '#a5b4fc', 145);
                fx.spawnParticles(p.x, surfY, 24, '#818cf8', 290, 5.5, 540);
                fx.spawnGibs(p.x, surfY, 8, '#64748b', '#818cf8');
                fx.spawnShockwave(p.x, surfY, '#818cf8', blastR);
                fx.spawnText(p.x, surfY - 14, tr`Kross`, '#c7d2fe', 16);
                if (stats.stompDashTier >= 3 || rpg.hasSkill('b3')) {
                  rpg.addPlasma(12);
                  rpg.gems += 3;
                  fx.spawnText(p.x, surfY + 16, '+3', '#38e8ff', 14);
                }
                continue;
              } else {
                // Solid platform: seismic shockwave on top of the deck without breaking the floor.
                p.y = surfY - p.r;
                p.meteorSlamActive = true;
                const far = touchDown(sim, pl, surfY, stats);
                p.meteorSlamActive = false;
                p.vy = 0;
                landedPlat = pl;
                if (!far) impulseSquish(sim, 1.75, 0.42);
                landSplash(sim, pl, surfY, 1.25);
                sfx.playExplosion(p.x, false);
                cam.addTrauma(0.45);
                cam.kickDir(0, 7);
                input.rumble(0.55, 0.4, 110);
                fx.spawnShockwave(p.x, surfY, '#818cf8', blastR);
                fx.spawnParticles(p.x, surfY, 16, '#818cf8', 220, 4.5, 380);
                fx.spawnText(p.x, surfY - 18, tr`Chockvåg`, '#c7d2fe', 15);
                break;
              }
            }

            if (pl.type === 'bounce') {
              sim.tricks.endFlight();
              p.y = surfY - p.r;
              throwUp(sim, stats.jumpVel * 1.44 * (pl.spring ?? 1));
              p.airLeft = stats.airJumps;
              p.meteorSlamActive = false;
              trick(sim, 'bounce');
              impulseSquish(sim, 0.6, 1.58);
              landSplash(sim, pl, surfY, 0.75);
              pl.bounceSquish = 1.0;
              // One big throw, and then down past it: a pad never keeps Vex up by the saws.
              if (!sim.arena) pl.slack = SLACK;
              sfx.playJump(1.48, p.x);
              cam.kickZoom(1.04);
              cam.kickDir(0, -7);
              input.rumble(0.25, 0.45, 80);
              fx.spawnShockwave(p.x, surfY, '#e879f9', 88);
              fx.spawnParticles(p.x, surfY, 16, '#e879f9', 190, 4.5, 300);
              break;
            }

            if (!p.onGround && footCurr - surfY > 3) shiftTo(p, p.x, surfY - p.r);
            else p.y = surfY - p.r;
            if (!p.onGround && p.vy > 130) {
              const hit = p.vy;
              landTricks(sim);
              const impact = impactOf(p.vy);
              const far = touchDown(sim, pl, surfY, stats);
              // Coming in fast and sideways, Vex rolls and keeps the speed.
              const rolls = !far && p.vy > 300 && Math.abs(p.vx) > 200 && trick(sim, 'roll') !== null;
              if (rolls) p.vx *= 1.12;
              if (!far && !p.stance && pl.type !== 'crumble') p.bounce = hit;
              if (far) landSplash(sim, pl, surfY, 1.3);
              else splat(sim, pl, surfY, impact);
              if (!far && !rolls && !p.stance && impact > .5 && Math.abs(p.vx) < 130) {
                const slip = p.vx - (pl.surfaceVx ?? 0);
                if (tilts(pl) && Math.abs(pl.angle) > .075) {
                  strike(sim, 'balance');
                  p.stanceDir = Math.sign(pl.angle);
                } else if (pl.type === 'moving' && Math.abs(slip) > 85) {
                  strike(sim, 'skid');
                  p.stanceDir = Math.sign(slip);
                } else strike(sim, 'squat');
              }
              if (impact > 0.45) {
                cam.kickDir(0, impact * 7);
                input.rumble(0.12 + impact * 0.2, 0.15, 55);
              }
              // Hard landing on same platform flips armored Crystal Beetles onto their backs.
              if (p.vy > 480 || saveStore.data.selectedClass === 'obsidian') {
                for (const e of sim.enemies) {
                  if (!e.dead && e.type === 'beetle' && e.plat === pl) {
                    e.flippedTimer = 3.8;
                    e.vy = -180;
                    fx.spawnText(e.x, e.y - 26, tr`Vält`, '#38e8ff', 14);
                  }
                }
              }
            }
            p.vy = 0;
            p.meteorSlamActive = false;
            landedPlat = pl;
            if (pl.type === 'crumble' && !pl.hushed) pl.crumbling = true;
            break;
          }
        }
      }
    }
  }
  return landedPlat;
}

/** What the floor does to Vex, and what standing on one gives back. */
export function standOn(sim: GameSimulation, dt: number, stats: Stats, landedPlat: Platform | null): void {
  const p = sim.player;
  if (landedPlat) {
    if (!p.onGround) {
      sim.tricks.endFlight();
      p.landedAt = sim.time;
      p.wallSlap = 0;
    }
    p.onGround = true;
    p.groundPlat = landedPlat;
    p.coyoteTimer = (rpg.hasSkill('k2') ? edgeMs(rpg.variant('k2')) / 1000 : 0.125) + grown('nerve') / 1000;
    p.airLeft = stats.airJumps;
    p.flipTimer = 0;
    p.kicks = 0;
    p.hop = false;
    p.cling = 0;

    feelGround(sim, landedPlat, stats, dt);
  } else {
    p.onGround = false;
    p.groundPlat = null;
  }
}

/** The saws push Vex down and cut deep: one touch can be survived, the next only after some healing. */
export function hitCeiling(sim: GameSimulation): void {
  const p = sim.player;
  if (p.y - p.r <= CEIL_SPIKE_H - 2 && !sim.side && !sim.home && sim.checkpointPhase !== 'lab_intro') {
    const diff = storyRewards.getDifficulty();
    const ceilDmg = Math.round(ceilingDamage(sim.depth) * diff.ceilingDmgMult);
    shiftTo(p, p.x, CEIL_SPIKE_H + p.r + 10);
    p.vy = Math.max(395, p.vy);
    // Right after a hit Vex is safe for a moment, so do not print damage that never happened.
    const hurts = p.invulnTimer <= 0;
    if (hurts) sfx.playExplosion(p.x, false);
    if (damagePlayer(sim, ceilDmg, 410, { by: tr`Sågtaket`, saw: true }) && sim.mode === 'playing' && eligible(sim)) feat('mu-rorej');
    fx.spawnParticles(p.x, CEIL_SPIKE_H, 32, '#ff2a55', 330, 5.6, 560);
    fx.spawnParticles(p.x, CEIL_SPIKE_H + 6, 14, '#fde047', 280, 3.8, 320, false, Math.PI * 0.5, 1.3, true);
    if (hurts) fx.spawnText(p.x, CEIL_SPIKE_H + 34, tr`Sågtaket`, '#ff3358', 20);
  }
  if (p.y > H - p.r - 12) p.y = H - p.r - 12;
}
