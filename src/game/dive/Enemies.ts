import { recipeKill } from './Recipes';
import { ringBlow, ringKill } from './Rings';
import { traitKill } from './Traits';
import { cardKill, cardStomp } from './Cards';
import { trinketKill } from './Trinkets';
import { oddKill } from './Oddities';
import { note } from './Temper';
import { lens } from '../../rendering/LensGoo';
import { feat } from '../../rpg/Emblems';
import { rain } from './PairEffects';
import { cardStunt, eligible } from './Stunts';
import { quakeRadius } from '../../rpg/Variants';
import { input } from '../../input/InputManager';
import { sfx } from '../../audio/AudioEngine';
import { SHAFT_L, SHAFT_R } from '../../core/Constants';
import { bus } from '../../core/EventBus';
import { fx } from '../../core/ParticlePool';
import { tr } from '../../i18n';
import { achievements } from '../../platform/Achievements';
import { rpg } from '../../rpg/Progression';
import { PALM } from '../CeilingRules';
import { ENDS_BY } from '../../rpg/Ends';
import { GOLD, SHARDS } from '../../rpg/Economy';
import { saveStore } from '../../rpg/SaveStore';
import { storyRewards } from '../../rpg/StoryAndRewards';
import { slimeware } from '../../slimeware/SlimewareSystem';
import { isNewFoe, moveNewFoe, refund, taxed } from './NewFoes';
import { ENEMY_INFO, type Enemy } from '../../world/Entities';
import { CASE_CLOSE, MATTER } from '../../world/Foes';
import { softness } from './Ammo';
import type { GameSimulation } from '../GameSimulation';
import { updateWreck } from '../boss/Defeat';
import { updateFight } from '../boss/Fight';
import { damagePlayer } from './Damage';
import { shatter } from './Chunks';
import { bleed } from './Slime';
import { enemyStays, prune } from './Lists';
import { catchGripen, touchGripen } from './Gripen';
import { headBounce, throwUp } from './HeadBounce';
import { shiftTo } from './Motion';
import { smashWorldProp } from './Props';
import { awardGold, gainXP, spawnMitosisClone } from './Rewards';
import type { Stats } from './Types';
import { fireProjectile } from './Weapons';
import { HP, hitDamage } from '../../rpg/Vitality';

const latchTime = .55 * (1 - CASE_CLOSE);

export function updateEnemiesAndBoss(sim: GameSimulation, dt: number, wDt: number, stats: Stats): void {
  const p = sim.player;
  const sw = stats.sw;

  // Orbital Saw-Drone melee shredding.
  const hasOrbitalSaws = sw.weaponKind === 'saw';

  for (const e of sim.enemies) {
    e.fromX = e.x;
    e.fromY = e.y;
    if (e.hurtTimer > 0) e.hurtTimer -= dt;
    if (e.flippedTimer > 0) {
      e.flippedTimer -= wDt;
      if (e.flippedTimer <= 0) e.knock = undefined;
    }
    if (e.dead) {
      const before=e.deadTimer;
      e.deadTimer -= dt;
      if(e.finish){
        if(e.finish.kind==='letter' && before>.3025 && e.deadTimer<=.3025) {
          sfx.playSquish(1.15,.16,e.x);
          if (e.finish.banked) {
            // The envelope gets express delivery. Only the defeated body moves.
            e.vy = -260 - e.finish.speed * 100;
            e.vx = e.finish.dir * (160 + e.finish.speed * 130);
            sfx.playSwoosh(.85, e.x);
          }
        }
        if (e.finish.kind === 'eviction' && before > latchTime && e.deadTimer <= latchTime) {
          sfx.playChomp(e.x);
        }
        if(e.finish.kind==='press' && before>.2475 && e.deadTimer<=.2475) sfx.playSquish(.7,.12,e.x);
        if(e.finish.kind==='bite' && before>.38 && e.deadTimer<=.38) sfx.playArmorClang(e.x);
      }
      e.vy += 1150 * dt;
      e.x += e.vx * 0.5 * dt;
      e.y += e.vy * dt;
      continue;
    }

    // How each kind moves and attacks.
    const dist = Math.hypot(p.x-e.x, p.y-e.y);
    if (!e.isHoloDummy) listen(e, dist, wDt, p.x);
    // Only steer ordinary enemies. Contact damage still uses the real body.
    const skin = sim.mutations.husk;
    if (e.blind && e.blind > 0) {
      e.blind -= wDt;
      // Stumbles about and cannot take aim at anything.
      blur.x = e.x + Math.sin(sim.time * 2.7 + e.baseY) * 240;
      blur.y = e.y + sim.travel + 400;
      e.telegraphTimer = 0;
      e.attackTimer = Math.max(e.attackTimer, 0.6);
    }
    const lure = (e.blind ?? 0) > 0 && !e.latched ? blur : skin && skin.until > sim.time && !e.latched && e.type !== 'gripen' ? skin : sim.half && sim.half.home < 0 && !e.latched && e.type !== 'gripen' ? sim.half : null;
    const dx = (lure ? lure.x : p.x) - e.x;
    const dy = (lure ? lure.y - sim.travel : p.y) - e.y;

    if (e.isHoloDummy) {
      e.y = e.baseY + Math.sin(sim.time * 3.5) * 8;
      if (e.hp < 9000) e.hp = 9999;
      if (dist < p.r + e.r && p.vy > 20) {
        headBounce(sim, stats, { x: e.x, y: e.y, r: e.r, spring: 1.05 });
        rpg.addPlasma(30);
        fx.spawnText(e.x, e.y - 34, tr`${Math.round(stats.stompDmg * 1.7)} skada`, '#38e8ff', 16);
      }
      continue;
    }

    if (e.type === 'gripen') {
      if (dist < p.r + e.r + 4) touchGripen(sim, e, stats);
      if (e.hp <= 0) killEnemy(sim, e, true);
      continue;
    }

    if (isNewFoe(e.type)) moveNewFoe(sim, e, dx, dy, wDt);
    else if (e.type === 'bat' || e.type === 'spore') {
      e.x += e.vx * wDt;
      e.y = e.baseY + Math.sin(sim.time * (e.type === 'spore' ? 2.4 : 4.8) + e.x * 0.02) * 20;
      if (e.x < SHAFT_L + 28 || e.x > SHAFT_R - 28) e.vx *= -1;
      // Bat diagonal sonic swoop when Vex passes underneath.
      if (e.type === 'bat' && dist < 185 && dy > 20 && e.attackTimer <= 0) {
        e.attackTimer = 2.2;
        e.baseY += 65 * wDt;
        e.vx = Math.sign(dx) * 195;
      }
      e.attackTimer -= wDt;
    } else if (e.type === 'drone') {
      // Magma Saw-Drone: locks red horizontal laser sight for 0.45s, then charges across shaft.
      if (e.telegraphTimer > 0) {
        e.telegraphTimer -= wDt;
        if (e.telegraphTimer <= 0) {
          e.vx = (dx >= 0 ? 1 : -1) * 420;
          e.stateTimer = 0.75;
        }
      } else if (e.stateTimer > 0) {
        e.stateTimer -= wDt;
        e.x += e.vx * wDt;
        if (e.x < SHAFT_L + 28 || e.x > SHAFT_R - 28) {
          e.vx *= -0.5;
          e.stateTimer = 0;
        }
      } else {
        e.x += e.vx * 0.45 * wDt;
        if (e.x < SHAFT_L + 30 || e.x > SHAFT_R - 30) e.vx *= -1;
        if (Math.abs(dy) < 42 && dist < 380) e.telegraphTimer = 0.48;
      }
    } else if (e.type === 'leech') {
      // Void-Leech: homes toward Vex; latches on to drain Fever unless shaken off by Dash.
      if (e.latched) {
        e.x = p.x + Math.sin(sim.time * 18) * 18;
        e.y = p.y + 12;
        rpg.fever = Math.max(0, rpg.fever - 14 * dt);
        if (p.dashTimer > 0 || p.flipTimer > 0) {
          e.latched = false;
          killEnemy(sim, e, true);
          continue;
        }
      } else {
        const ang = Math.atan2(dy, dx);
        e.x += Math.cos(ang) * 135 * wDt;
        e.y += Math.sin(ang) * 135 * wDt;
      }
    } else if (e.type === 'jelly') {
      // Glowworm of a jellyfish: dark, then a flicker of warning, then nobody should touch it.
      e.x += (e.vx + Math.sign(dx) * 26) * wDt;
      e.y = e.baseY + Math.sin(sim.time * 1.7 + e.r) * 16;
      if (e.x < SHAFT_L + 34 || e.x > SHAFT_R - 34) e.vx = Math.abs(e.vx) * (e.x < SHAFT_L + 34 ? 1 : -1);
      if (e.stateTimer > 0) e.stateTimer -= wDt;
      else if (e.telegraphTimer > 0) {
        e.telegraphTimer -= wDt;
        if (e.telegraphTimer <= 0) {
          e.stateTimer = 0.8;
          sfx.playJelly(e.x, false, dist);
        }
      } else if ((e.attackTimer -= wDt) <= 0) {
        e.attackTimer = 1.5;
        e.telegraphTimer = 0.45;
        sfx.playJelly(e.x, true, dist);
      }
    } else if (e.type === 'prism') {
      // Prism-Sniper: floats & fires fast laser orbs.
      e.x += e.vx * wDt;
      if (e.x < SHAFT_L + 36 || e.x > SHAFT_R - 36) e.vx *= -1;
      e.attackTimer -= wDt;
      if (e.attackTimer <= 0 && dist < 430) {
        e.attackTimer = 2.05;
        const orbDmg = Math.round(hitDamage(24, sim.depth) * storyRewards.getDifficulty().enemyDmgMult);
        fireProjectile(sim, e.x, e.y, Math.atan2(dy, dx), orbDmg, 'laser_orb', '#e879f9', 365, 0, false);
      }
    } else if (e.plat && !e.plat.broken) {
      e.y = e.plat.y - 21;
      if (e.type === 'turret') {
        e.vx = dx >= 0 ? 1 : -1;
        e.attackTimer -= wDt;
        if (e.attackTimer <= 0 && dist < 440) {
          e.attackTimer = 2.2;
          const cryoDmg = Math.round(hitDamage(21, sim.depth) * storyRewards.getDifficulty().enemyDmgMult);
          // Shoots STOMPABLE Cryo-Orbs.
          fireProjectile(sim, e.x, e.y - 6, dx >= 0 ? 0 : Math.PI, cryoDmg, 'cryo', '#67e8f9', 215, 0, false);
        }
      } else if (e.type === 'mimic') {
        // Pretends to be a crystal vein until Vex gets within 130px.
        if (dist < 135) {
          e.attackTimer = 0.5;
          e.x += Math.sign(dx) * 145 * wDt;
        }
      } else if (e.type === 'thorn' && e.telegraphTimer > 0) {
        // Coiled up, and then off in one go.
        e.telegraphTimer -= wDt;
        if (e.telegraphTimer <= 0) {
          e.vx = Math.sign(dx || 1) * 360;
          e.stateTimer = 0.42;
          sfx.playSwoosh(0.6, e.x);
        }
      } else if (e.flippedTimer <= 0) {
        if (e.type === 'thorn') {
          if (e.stateTimer > 0 && (e.stateTimer -= wDt) <= 0) e.vx = Math.sign(e.vx) * 70;
          else if (e.stateTimer <= 0 && dist < 210 && Math.abs(dy) < 50 && e.attackTimer <= 0) {
            e.attackTimer = 1.9;
            e.telegraphTimer = 0.42;
          }
        }
        // Spider leap telegraph.
        if (e.type === 'spider' && dist < 135 && Math.abs(dy) < 40 && e.attackTimer <= 0) {
          e.attackTimer = 1.6;
          e.vx = Math.sign(dx) * 210;
        }
        if (e.attackTimer > 0) e.attackTimer -= wDt;
        e.x += e.vx * wDt;
        if (e.x < e.plat.x + 20) {
          e.x = e.plat.x + 20;
          e.vx = Math.abs(e.vx);
        }
        if (e.x > e.plat.x + e.plat.w - 20) {
          e.x = e.plat.x + e.plat.w - 20;
          e.vx = -Math.abs(e.vx);
        }
      }
    } else {
      e.y += 330 * wDt;
    }

    // Orbital Saw-Drone passive shred.
    if (hasOrbitalSaws && dist < p.r + e.r + 24) {
      e.hp -= stats.weaponDmg * (sim.chains.blade?1.6:2.4) * dt;
      e.hurtTimer = 0.1;
      if (e.hp <= 0) {
        finishEnemy(sim,e,false,'saw');
        continue;
      }
    }

    // Player <-> Enemy Collision & Tactical Counterplay.
    if (dist < p.r + e.r) {
      if (e.type === 'leech' && !e.latched && p.dashTimer <= 0 && p.vy <= 30) {
        e.latched = true;
        fx.spawnText(p.x, p.y - 28, tr`Dasha för att lossna`, '#c074ff', 15);
        continue;
      }

      if (sw.wetwareKind === 'parasite' && p.dashTimer > 0 &&
          (e.type === 'mech' || e.type === 'drone' || e.type === 'beetle') && hijack(sim, e, 'dash')) continue;

      const isRazorCut = sw.hasRazorGel && (p.dashTimer > 0 || Math.hypot(p.vx, p.vy) > 540);
      const isDashKill = p.dashTimer > 0 && (stats.hasPhantomDash || isRazorCut);
      // A stomp has to land on the upper half, coming from above.
      const isMarioHeadStomp = p.vy > 12 && p.y + p.r * 0.38 <= e.y + 6;
      const live = e.type === 'jelly' && e.stateTimer > 0;
      const isStomp = !live && (isMarioHeadStomp || p.meteorSlamActive || isDashKill);

      // Shells and shields turn some of the hits away.
      if (
        isStomp &&
        (e.type === 'beetle' || e.elite === 'shielded') &&
        e.flippedTimer <= 0 &&
        !p.meteorSlamActive &&
        !isDashKill &&
        !stats.setPlagueArmorMelt
      ) {
        throwUp(sim, stats.jumpVel * 0.85);
        sfx.playArmorClang(e.x);
        fx.spawnParticles(e.x, e.y - 14, 10, '#38e8ff', 190, 3.5, 300);
        fx.spawnText(e.x, e.y - 32, tr`Pansar: skjut eller vält den`, '#38e8ff', 14);
        continue;
      }

      if (!isStomp && e.type === 'mech' && Math.sign(p.x - e.x) === Math.sign(e.vx) && !p.meteorSlamActive) {
        sfx.playArmorClang(e.x);
        p.vx = Math.sign(p.x - e.x) * 320;
        fx.spawnText(e.x, e.y - 30, tr`Sköld: ta den bakifrån`, '#38e8ff', 14);
        continue;
      }

      if (isStomp) {
        sim.gear.stunt(sim,e);
        const slam = p.meteorSlamActive;
        const incoming=Math.hypot(p.vx,p.vy);
        shiftTo(p, p.x, Math.min(p.y, e.y - e.r - p.r * 0.65));
        const fell = p.drop;
        const hit = headBounce(sim, stats, { target: e, x: e.x, y: e.y, r: e.r, spring: sim.mutations.follow(sim,e) * (e.type === 'spore' ? 1.3 : e.type === 'puff' ? 1.18 : 1) });
        const timedFlip = hit.grade >= 2;
        // Hitting a charging drone just in time turns its own speed against it.
        const droneParry = e.type === 'drone' && e.stateTimer > 0 && timedFlip;
        if (slam) e.hp-=sim.gear.spill(sim,e.x,e.y-e.r,false,!e.isHoloDummy);
        e.hp -= softness(e) * stats.stompDmg * ringBlow(fell) * (sim.player.ambush > 0 ? PALM.drop : 1) * hit.crit * (timedFlip && stats.hasSupernova ? 1.28 : 1) * (slam ? 1.85 * (sim.mutations.boosted ? 1.1 : 1) : 1) * (droneParry ? 2.5 : 1);
        e.hurtTimer = 0.28;
        cardStomp(sim, e, stats.stompDmg, fell);
        if (droneParry) fx.spawnText(e.x, e.y - 62, tr`Parerat`, '#fde047', 20);

        if (sw.wetwareKind === 'mitosis' && timedFlip) spawnMitosisClone(sim);
        if (timedFlip && (sw.hasSandevistan || saveStore.data.selectedClass === 'chronozero')) {
          sim.slowMoTimer = Math.max(sim.slowMoTimer, 0.34);
        }

        const sprayAng = Math.atan2(e.y - p.y, e.x - p.x);
        const { spill, spray, sparks } = MATTER[e.type];
        fx.spawnParticles(e.x, e.y, timedFlip ? 9 : 5, spray, 290, 4.8, 540, false, sprayAng, 1.8);
        if (sparks) fx.spawnParticles(e.x, e.y, timedFlip ? 9 : 5, sparks, 340, 3, 420, false, sprayAng, 2.2, true);
        bleed(e.x, e.y, sprayAng, 0.9, spill, timedFlip ? 0.6 : 0.35, e.vx * 0.2);

        if (stats.hasShockwave) {
          fx.spawnShockwave(e.x, e.y, '#f97316', 155);
          for (const other of sim.enemies) {
            if (other !== e && !other.dead && Math.hypot(other.x - e.x, other.y - e.y) < 155) {
              other.flippedTimer = 3.2;
              other.hp -= 44;
              if (other.hp <= 0) killEnemy(sim, other, timedFlip);
            }
          }
          for (const pr of sim.worldProps) {
            if (!pr.broken && Math.hypot(pr.x - e.x, pr.y - e.y) < 135 && (pr.type === 'crate' || pr.type === 'crystal')) {
              smashWorldProp(sim, pr);
            }
          }
        }
        if (e.hp <= 0) {
          const finish=slam?'press':isDashKill && isRazorCut?'saw':timedFlip?'bite':null;
          if(finish) finishEnemy(sim,e,timedFlip,finish,incoming);
          else killEnemy(sim,e,timedFlip);
        }
      } else {
        if (taxed(sim, e)) continue;
        if (e.elite === 'vampiric') e.hp = Math.min(e.maxHp, e.hp + 25);
        const diff = storyRewards.getDifficulty();
        const heavy = e.type === 'drone' || e.type === 'mech' || e.type === 'beetle' || e.type === 'mimic';
        const hitDmg = Math.round(hitDamage((heavy ? 38 : 30) + (e.elite !== 'none' ? 7 : 0), sim.depth) * diff.enemyDmgMult);
        if (damagePlayer(sim, hitDmg, -245, { by: ENEMY_INFO[e.type].name, end: ENDS_BY[e.type] }) && e.type === 'mimic') feat('mk-intekista');
        p.vx = (p.x < e.x ? -1 : 1) * 295;
      }
    }
  }
  prune(sim.enemies, enemyStays);

  updateFight(sim, dt, wDt, stats);
  updateWreck(sim, wDt);
}

/** Mutters when Vex is near, and yelps when something new hits it. */
function listen(e: Enemy, dist: number, dt: number, vexX: number): void {
  if (e.mutter === undefined) {
    sfx.want(`foe-${e.type}`);
    e.mutter = 0.5 + Math.random() * 3;
  }
  if (e.hurtTimer > (e.sore ?? 0) + 0.02) {
    sfx.foe(e.type, 'hurt', e.x);
    // It comes out on the far side.
    const away = Math.sign(e.x - vexX) || 1;
    bleed(e.x + away * e.r * 0.5, e.y, away > 0 ? -0.35 : Math.PI + 0.35, 0.5, MATTER[e.type].spill, 0.12);
  }
  e.sore = e.hurtTimer;
  if (dist > 420) return;
  e.mutter -= dt;
  if (e.mutter > 0) return;
  e.mutter = 3.5 + Math.random() * 5;
  sfx.foe(e.type, 'call', e.x, 1 - dist / 620);
}

/** While a finisher has its own idea of how somebody ends. */
let finishing = false;
export function finishEnemy(sim:GameSimulation,e:Enemy,timed:boolean,kind:NonNullable<Enemy['finish']>['kind'],speed=Math.hypot(sim.player.vx,sim.player.vy)) {
  if(e.dead)return;
  finishing=true;
  killEnemy(sim,e,timed);
  finishing=false;
  if (!e.dead || e.type === 'gripen' || e.isHoloDummy) return;
  // A lethal reflection still delivers its letter, including the Air Mail variant.
  if (e.finish?.kind === 'eviction' && kind !== 'letter') return;
  const dir=Math.sign(e.x-sim.player.x) || sim.player.facing || 1;
  e.finish={kind,dir,speed:Math.min(1,speed/860)};
  if (kind === 'saw') shatter(e, dir, 1 + e.finish.speed * 0.4, 'halves');
  else if (kind === 'press') for (const side of [0, Math.PI]) bleed(e.x, e.y + e.r * 0.7, side, 0.22, MATTER[e.type].spill, 0.8);
  e.shattered = kind === 'saw';
  if(kind==='saw')sfx.sound('slice',e.x,.8,1,.08,'impact');
  else if(kind==='press')sfx.sound('flatten',e.x,.75,1,.08,'impact');
  else if(kind==='bite')sfx.sound('crunch',e.x,.8,1,.08,'impact');
}

// Both entries reserve the same Death rattle charge. Keep challenge rope damage unchanged.
export function hijack(sim: GameSimulation, e: Enemy, entry: 'dash' | 'rope') {
  const p = sim.player;
  if (e.dead || (eligible(sim) && (p.hijackTimer > 0 || e.isHoloDummy || e.type === 'gripen'))) return false;
  p.x = e.x;
  p.y = e.y;
  sim.chains.acidHeld = (entry === 'dash' || eligible(sim)) && saveStore.data.selectedClass === 'myco' && rpg.hasSkill('b7');
  killEnemy(sim, e, true, true, sim.chains.acidHeld);
  p.hijackTimer = 3.4;
  p.hijackFireCd = .05;
  achievements.unlock('ach_parasite');
  sfx.playRipperSurgery();
  fx.spawnShockwave(p.x, p.y, '#ff3358', entry === 'dash' ? 140 : 135);
  fx.spawnText(p.x, p.y - 36, tr`Kapad`, '#ff3358', 19);
  return true;
}

/** Where somebody with slime in the eyes thinks that he is. */
const blur = { x: 0, y: 0 };

export function killEnemy(sim: GameSimulation, e: Enemy, timedFlip: boolean, collectScrap = true, deferAcid = false): void {
  if (e.dead) return;
  if (e.isHoloDummy) {
    e.hp = 9999;
    fx.spawnText(e.x, e.y - 26, tr`Träff`, '#38e8ff', 15);
    return;
  }
  if (e.type === 'gripen') return catchGripen(sim, e);
  e.dead = true;
  e.deadTimer = 0.55;
  if (e.knock && e.flippedTimer > 0) {
    e.finish = { kind: 'eviction', dir: e.knock.dir, speed: 0 };
  }
  sim.kills++;
  note(sim, 'kill', 0.3);
  oddKill(sim, e.x, e.y);
  trinketKill(sim, e);
  traitKill(sim, e);
  ringKill();
  recipeKill(sim, e);
  cardKill(sim, e);
  // Close to the glass, and with some speed on it: then some of it ends up there.
  const spilt = MATTER[e.type].spill;
  if (spilt && !e.isHoloDummy && (sim.combo >= 3 || sim.player.meteorSlamActive || e.elite !== 'none')) lens.splat(spilt, Math.min(0.6, 0.08 + sim.combo * 0.04));
  sfx.foe(e.type, 'die', e.x);
  if (e.type === 'beetle') achievements.unlock('ach_beetleflip');
  if (e.elite !== 'none') {
    achievements.unlock('ach_elite');
    sim.runShardsEarned += SHARDS.elite;
    saveStore.addCoreShards(SHARDS.elite);
  }
  saveStore.recordKill(e.type);
  const back = refund(e);
  if (back) {
    rpg.runGoldEarned += back;
    saveStore.addGold(back);
    sfx.playGem();
    fx.spawnText(e.x, e.y - 48, tr`+${back} guld, med ränta`, '#ffd76a', 18);
  }
  slimeware.coolOverheat(20);

  const stats = rpg.getStats();
  // 4x [Magma] SUPERNOVA Set-Bonus: Every 4th kill erupts in a thermal blast.
  if (stats.setSupernovaLava && sim.kills % 4 === 0) {
    fx.spawnShockwave(e.x, e.y, '#f97316', 145);
    for (const other of sim.enemies) {
      if (!other.dead && !other.isHoloDummy && Math.hypot(other.x - e.x, other.y - e.y) < 145) {
        other.hp -= stats.weaponDmg * 1.8;
        if (other.hp <= 0) killEnemy(sim, other, false);
      }
    }
  }
  const mult = (1 + sim.combo * 0.45 + (rpg.hasSkill('e3') && timedFlip ? 0.55 : 0)) * (rpg.feverTimer > 0 ? 2 : 1);
  const pts = Math.round(75 * mult);
  sim.score += pts;
  rpg.gems += Math.max(1, Math.round((e.type === 'mimic' ? 5 : timedFlip ? 2 : 1) * stats.gemMult));
  if (rpg.hasSkill('v8')) awardGold(sim, 2);
  awardGold(sim, e.type === 'mimic' ? GOLD.mimic : e.elite !== 'none' ? GOLD.eliteKill : timedFlip ? GOLD.timedKill : GOLD.kill);
  if (e.type === 'mimic' || (e.elite !== 'none' && Math.random() < 0.42)) {
    sim.pickups.push({ x: e.x, y: e.y - 12, kind: 'key', anim: 0, vx: (Math.random() - 0.5) * 90, vy: -220 });
  }
  const xpComboMult = 1 + Math.min(1.4, sim.combo * 0.14);
  gainXP(sim, Math.round(14 * xpComboMult));
  rpg.addPlasma(13);

  if (saveStore.data.selectedClass === 'volt9' && !sim.player.onGround) {
    sim.player.dashCdTimer *= 0.45;
  }
  if (collectScrap && stats.sw.wetwareKind === 'katamari') {
    sim.player.katamariStacks = Math.min(8, sim.player.katamariStacks + 1);
  }

  const healAmt =
    (stats.hasBloodthirst ? (timedFlip ? HP.flipKill : HP.kill) : 0) +
    (rpg.hasRelic('rel_vamp') && timedFlip ? (rpg.feverTimer > 0 ? HP.vampFever : HP.vamp) : 0);
  if (healAmt > 0) rpg.heal(healAmt);

  // Acid Crawler / Acid Nova Relic poison explosion.
  const acid = sim.gear.bank(sim,(rpg.hasRelic('rel_acid_nova') ? 35 : 0) + (!deferAcid && rpg.hasSkill('b7') ? 18 : 0), input.isHeld('slam') || input.moveY>.65);
  if (e.type === 'crawler' || acid) {
    fx.spawnShockwave(e.x, e.y, '#84cc16', 110);
    if (acid) {
      for (const other of sim.enemies) {
        if (!other.dead && Math.hypot(other.x - e.x, other.y - e.y) < 115) {
          other.hp -= acid;
          if (other.hp <= 0) killEnemy(sim, other, false);
        }
      }
    }
  }

  if (!e.finish && !finishing) {
    e.shattered = true;
    shatter(e, Math.sign(e.x - sim.player.x) || sim.player.facing || 1, timedFlip ? 1.35 : 1);
  }
  // Off the platform in a small hop, turning over.
  e.vy = -190;
  const { spill, spray, sparks, gibs } = MATTER[e.type];
  fx.spawnGibs(e.x, e.y, timedFlip ? 11 : 6, gibs[0], gibs[1]);
  bleed(e.x, e.y, -Math.PI / 2, 2.6, spill, timedFlip ? 1.25 : 0.95, e.vx * 0.25);
  fx.spawnParticles(e.x, e.y, spill ? 7 : 20, spray, 310, 5.2, 580, false);
  if (sparks) fx.spawnParticles(e.x, e.y, 12, sparks, 380, 3.2, 460, false, null, Math.PI * 2, true);
  fx.spawnShockwave(e.x, e.y, sparks ?? spray, 62, 0.24);
  sim.freeze(0.028);
  // Keep the payout clear of the spring-loaded eyes, even against a wall.
  const bag = e.finish?.kind === 'eviction';
  const scoreX = bag ? e.x + (e.x < (SHAFT_L + SHAFT_R) / 2 ? 80 : -80) : e.x;
  fx.spawnText(scoreX, e.y - (bag ? 48 : 12), `+${pts}`, '#fde047', 16);
  bus.emit('hud:dirty', undefined);
}

/** Follow the point of impact in shaft space, even after the first enemy dies. */
export function updateQuakes(sim: GameSimulation, dt: number) {
  const pulses = sim.mutations.quakes;
  for (let i = pulses.length - 1; i >= 0; i--) {
    const wave = pulses[i];
    if (wave.room === sim.side && (wave.delay -= dt) > 0) continue;
    pulses.splice(i, 1);
    if (wave.room !== sim.side) continue;
    const x = wave.x - (sim.side?.gone ?? 0), y = wave.y - sim.travel;
    fx.spawnShockwave(x, y, '#ff9027', quakeRadius, .23);
    fx.spawnShockwave(x, y, '#ffe280', quakeRadius * .72, .29);
    fx.spawnParticles(x, y, 13, '#ffcb57', 260, 3, 480, false, null, Math.PI * 2, true);
    sfx.playStomp(1, false, x);
    rain(sim,x,y);
    let hits = 0;
    for (const e of sim.enemies) {
      if (e.dead || e.isHoloDummy || e.type === 'gripen' || Math.hypot(e.x - x, e.y - y) > quakeRadius) continue;
      sim.mutations.tally.hits++;
      if (++hits === 2) cardStunt(sim, 'twins', x, y);
      e.hp -= wave.damage * softness(e);
      e.hurtTimer = .2;
      if (e.hp <= 0) killEnemy(sim, e, false);
    }
  }
}
