import { recipeHit, tickRecipe } from './Recipes';
import { ringHit, ringSoup, tickRings } from './Rings';
import { tickPower } from './Powers';
import { tickTraits, traitHit, traitMiss } from './Traits';
import { cardFood, cardMiss, cardShot, tickCards } from './Cards';
import { executes, tickTrinkets } from './Trinkets';
import { lidCatches } from './Oddities';
import { fork, PART, tickParts } from './Parts';
import { note } from './Temper';
import { takeLamp } from './Lamps';
import { didMove } from '../../rpg/Mastery';
import { reelBait, bankCoin, payToll, carryLoot, fairyDelivery } from './PairEffects';
import { tentacleRange, lootRange, mailPct } from '../../rpg/Variants';
import { awardStunt, cardStunt, catchHit } from './Stunts';
import { sfx } from '../../audio/AudioEngine';
import { H, SHAFT_L, SHAFT_R, W, ZONES } from '../../core/Constants';
import { bus } from '../../core/EventBus';
import { fx } from '../../core/ParticlePool';
import { tr } from '../../i18n';
import { input } from '../../input/InputManager';
import { achievements } from '../../platform/Achievements';
import { cam } from '../../rendering/Camera2D';
import { rpg } from '../../rpg/Progression';
import { GOLD, SHARDS } from '../../rpg/Economy';
import { saveStore } from '../../rpg/SaveStore';
import { slimeware } from '../../slimeware/SlimewareSystem';
import { coach } from '../../ui/TutorialCoach';
import type { GameSimulation } from '../GameSimulation';
import { shootDevice } from '../boss/Devices';
import { damageBoss } from '../boss/Fight';
import { infect, softness, tickAmmo } from './Ammo';
import { fuse, reel, smear } from './Fused';
import { damagePlayer } from './Damage';
import { finishEnemy, killEnemy } from './Enemies';
import { throwUp } from './HeadBounce';
import { trick } from './Moves';
import { smashWorldProp, tryCrackSecretWall } from './Props';
import { addFever, awardGold, gainXP } from './Rewards';
import type { Enemy } from '../../world/Entities';
import type { Projectile, Stats } from './Types';
import { fireChainLightning, fireProjectile } from './Weapons';
import { hasFilm, heartHeal } from '../../rpg/Vitality';

/** Off an enemy and on to the next one, or just up and away when there is none. */
function glance(sim: GameSimulation, pj: Projectile): void {
  const speed = Math.hypot(pj.vx, pj.vy);
  let best: Enemy | null = null;
  let least = 300;
  for (const e of sim.enemies) {
    if (e.dead || e === pj.last) continue;
    const d = Math.hypot(e.x - pj.x, e.y - pj.y);
    if (d >= least) continue;
    least = d;
    best = e;
  }
  if (best && least > 1) {
    pj.vx = ((best.x - pj.x) / least) * speed;
    pj.vy = ((best.y - pj.y) / least) * speed;
  } else pj.vy *= -1;
  pj.life = Math.max(pj.life, 0.5);
}

let missedAt = -9;
export function updateProjectilesAndPickups(sim: GameSimulation, dt: number, wDt: number, stats: Stats): void {
  const p = sim.player;
  const jumpHeld = input.isHeld('jump');
  tickAmmo(sim, wDt);
  tickParts(sim, stats);
  tickTrinkets(sim, stats, dt);
  tickTraits(sim, stats, dt);
  tickPower(sim, dt);
  tickRings(sim, stats, dt);
  tickRecipe(sim);
  tickCards(sim, stats, dt);

  for (let i = sim.projectiles.length - 1; i >= 0; i--) {
    const pj = sim.projectiles[i];
    pj.life -= pj.fromPlayer ? dt : wDt;
    if (pj.life <= 0) {
      if (pj.fromPlayer) {
        cardMiss(sim, pj);
        traitMiss(sim, pj, stats);
      }
      // Into nothing, with somebody standing there.
      if (pj.fromPlayer && Math.abs(sim.time - missedAt) > 0.5 && sim.enemies.some((e) => !e.dead && e.y > 0 && e.y < H)) {
        missedAt = sim.time;
        note(sim, 'miss');
      }
      sim.projectiles.splice(i, 1);
      continue;
    }

    if (pj.fork && pj.life < 1.1 * PART.forkAt * stats.mods.reach) fork(sim, pj);

    // Smart-Needle Kiroshi Homing.
    if (pj.fromPlayer && pj.kind === 'smart') {
      let targetX: number | null = null;
      let targetY: number | null = null;
      let bd = 340;
      if (sim.activeBoss) {
        targetX = sim.activeBoss.x;
        targetY = sim.activeBoss.y;
      } else {
        for (const e of sim.enemies) {
          if (!e.dead) {
            const d = Math.hypot(e.x - pj.x, e.y - pj.y);
            if (d < bd) {
              bd = d;
              targetX = e.x;
              targetY = e.y;
            }
          }
        }
      }
      if (targetX !== null && targetY !== null) {
        const desired = Math.atan2(targetY - pj.y, targetX - pj.x);
        const cur = Math.atan2(pj.vy, pj.vx);
        let diff = desired - cur;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        const nextA = cur + Math.max(-11 * dt, Math.min(11 * dt, diff));
        const sp = Math.hypot(pj.vx, pj.vy);
        pj.vx = Math.cos(nextA) * sp;
        pj.vy = Math.sin(nextA) * sp;
      }
    }

    // Graviton Black-Hole Vortex Suction.
    if (pj.fromPlayer && pj.kind === 'graviton') {
      pj.vx *= Math.pow(0.94, dt * 60);
      pj.vy *= Math.pow(0.94, dt * 60);
      for (const e of sim.enemies) {
        if (!e.dead && Math.hypot(e.x - pj.x, e.y - pj.y) < 190) {
          e.x += (pj.x - e.x) * 4.5 * dt;
          e.y += (pj.y - e.y) * 4.5 * dt;
          if (pj.volley) catchHit(sim, pj.volley, e);
          e.hp -= pj.dmg * 0.8 * dt;
          if (e.hp <= 0) killEnemy(sim, e, false);
        }
      }
      for (const pr of sim.worldProps) {
        if (!pr.broken && pr.type === 'tnt' && Math.hypot(pr.x - pj.x, pr.y - pj.y) < 180) {
          pr.x += (pj.x - pr.x) * 4 * dt;
          pr.lit = true;
          pr.fuse = Math.min(pr.fuse || 0.3, 0.3);
        }
      }
    }

    // Thick stuff falls while it flies.
    if (pj.kind === 'snot') pj.vy += 210 * dt;
    const stepDt = pj.fromPlayer ? dt : wDt;
    pj.fromX = pj.x;
    pj.fromY = pj.y;
    pj.x += pj.vx * stepDt;
    pj.y += pj.vy * stepDt;

    if (pj.cargo) {
      const body=pj.cargo.body;
      body.x=pj.x; body.y=pj.y; body.vy=0; body.deadTimer=.45;
    }
    // Wall bounce or secret wall crack.
    if (pj.x < SHAFT_L + pj.r || pj.x > SHAFT_R - pj.r) {
      if (pj.fromPlayer) tryCrackSecretWall(sim, pj.x < W / 2 ? 'L' : 'R', pj.y);
      if (pj.ammo==='mod_wrap' && !pj.cargo) {
        pj.ammo=undefined;
        pj.dmg*=.45;
        pj.bounces++;
        fx.spawnShockwave(pj.x,pj.y,'#70caff',26);
      }
      if (pj.bounces > 0) {
        pj.bounces--;
        pj.last = undefined;
        pj.vx *= -1;
        pj.x = Math.max(SHAFT_L + pj.r, Math.min(SHAFT_R - pj.r, pj.x));
      } else {
        sim.projectiles.splice(i, 1);
        continue;
      }
    }

    if (pj.fromPlayer) {
      let hit = false;
      for (const e of sim.enemies) {
        if (!e.dead && e !== pj.last && !pj.cargo?.hit.has(e) && Math.hypot(e.x - pj.x, e.y - pj.y) < e.r + pj.r + 4) {
          // Riot Mech blocks front pellets unless Graviton/Saw/flanked.
          if (e.type === 'mech' && pj.kind === 'pellet' && pj.ammo !== 'mod_acid' && Math.sign(pj.vx) !== Math.sign(e.vx)) {
            sfx.playArmorClang(e.x);
            fx.spawnParticles(pj.x, pj.y, 6, '#38e8ff', 165, 2.8, 220);
            fx.spawnText(e.x, e.y - 26, tr`Sköld`, '#38e8ff', 12);
            hit = true;
            break;
          }
          const wasHighDmg = pj.dmg >= stats.weaponDmg * 1.45;
          const bite = pj.dmg * softness(e) * executes(stats, e);
          if (pj.volley) catchHit(sim, pj.volley, e);
          e.hp -= bite;
          e.hurtTimer = 0.18;
          cardShot(sim, e, pj, stats);
          traitHit(sim, e, pj, stats);
          ringHit(sim, e, pj);
          recipeHit(sim, e);
          didMove(sim, 'shoot');
          if (e.plat) {
            e.x = Math.max(e.plat.x + 18, Math.min(e.plat.x + e.plat.w - 18, e.x + Math.sign(pj.vx) * 3.5));
          } else {
            e.x += Math.sign(pj.vx) * 3.5;
          }
          const hitAng = Math.atan2(pj.vy, pj.vx);
          fx.spawnParticles(pj.x, pj.y, 6, pj.color, 180, 3.1, 250, false, hitAng, 0.9);
          if (e.hp > 0) {
            fx.spawnText(
              e.x + (Math.random() - 0.5) * 14,
              e.y - 24,
              `${Math.round(bite)}`,
              wasHighDmg ? '#fde047' : '#f8fafc',
              wasHighDmg ? 14 : 12
            );
          }
          infect(sim, e, pj.ammo, pj.dmg, pj.x, pj.y, hitAng);
          if (pj.kind === 'hook') reel(sim, e, pj.dmg);
          else if (pj.kind === 'snot') smear(e);
          // The small black hole eats all the time: its other half only takes a bite now and then.
          if (pj.heart && (pj.kind !== 'graviton' || sim.time - (pj.heartAt ?? -1) > 0.2)) {
            pj.heartAt = sim.time;
            fuse(sim, e, pj.heart, pj.dmg * (pj.kind === 'graviton' ? 5 : 1), pj.x, pj.y, hitAng);
          }
          if (e.hp <= 0 && pj.reflected) {
            finishEnemy(sim, e, false, 'letter', Math.hypot(pj.vx,pj.vy));
            if (e.finish?.kind === 'letter') {
              if (pj.banked) {
                e.finish.banked = true;
                e.finish.dir = Math.sign(pj.vx) || e.finish.dir;
              }
              if (rpg.hasSkill('b11')) {
                sim.mutations.mailAt = sim.time;
                const damage = stats.weaponDmg * mailPct(rpg.variant('b11')) / 100;
                for (let j = 0; j < 6; j++) {
                  fireProjectile(sim, e.x, e.y, hitAng + j * Math.PI / 3, damage, 'pellet', '#ffbc55', 575, 0, true, true, 'mail');
                }
                fx.spawnShockwave(e.x, e.y, '#ffbf77', 86, .2);
              }
              const badge = awardStunt(sim, 'letter', e.x, e.y);
              if (badge) {
                sim.player.mood = badge.mood;
                sim.player.moodTimer = .75;
                fx.spawnText(e.x, e.y + (pj.banked ? 49 : -56), badge.name, badge.color, 17);
              }
            }
          } else if (e.hp <= 0) killEnemy(sim, e, false);
          if (pj.coffin && e.dead && e.r<=32 && e.elite==='none') {
            pj.coffin=false;
            pj.cargo={body:e,hit:new Set()};
            pj.dmg*=.65; pj.r=e.r; pj.pierce=0; pj.bounces=0;
            fx.spawnText(e.x,e.y-35,tr`Frakt betald`,'#ffbb48',16);
            break;
          }
          if (pj.cargo) {
            pj.cargo.hit.add(e);
            hit=pj.cargo.hit.size>=2;
            break;
          }
          if (pj.pierce && pj.kind !== 'graviton') {
            // Straight on, with less force. What it bounces off comes after that.
            pj.pierce--;
            pj.last = e;
            pj.dmg *= 0.8;
            break;
          }
          if (pj.kind !== 'graviton' && pj.bounces <= 0) {
            hit = true;
            break;
          } else if (pj.bounces > 0) {
            pj.bounces--;
            pj.last = e;
            glance(sim, pj);
            break;
          }
        }
      }
      if (!hit && sim.activeBoss && !(pj.shard && pj.last === sim.activeBoss) && Math.hypot(sim.activeBoss.x - pj.x, sim.activeBoss.y - pj.y) < sim.activeBoss.r + pj.r) {
        const boss = sim.activeBoss;
        if (damageBoss(sim, pj.dmg) && pj.volley) catchHit(sim, pj.volley, boss);
        if (pj.kind !== 'graviton' && sim.activeBoss) infect(sim, sim.activeBoss, pj.ammo, pj.dmg, pj.x, pj.y, Math.atan2(-pj.vy, -pj.vx));
        if (pj.kind !== 'graviton' && sim.activeBoss) fuse(sim, sim.activeBoss, pj.heart, pj.dmg, pj.x, pj.y, Math.atan2(pj.vy, pj.vx));
        if (pj.kind !== 'graviton') hit = true;
      }
      if (!hit && shootDevice(sim, pj.x, pj.y, pj.r)) hit = true;
      if (!hit) {
        for (const pr of sim.worldProps) {
          if (!pr.broken && Math.hypot(pr.x - pj.x, pr.y - pj.y) < 24) {
            if (pr.type === 'tnt' && !pr.lit) {
              pr.lit = true;
              pr.fuse = 0.15;
              hit = true;
              break;
            } else if (pr.type === 'crate' || pr.type === 'crystal' || pr.type === 'chest_wood') {
              smashWorldProp(sim, pr);
              hit = true;
              break;
            }
          }
        }
      }
      if (hit) sim.projectiles.splice(i, 1);
    } else {
      // Enemy Projectile vs Player — note: Cryo-Orbs are STOMPABLE from above for aerial combos.
      const d = Math.hypot(p.x - pj.x, p.y - pj.y);
      if (d < p.r + pj.r) {
        if (pj.kind === 'cryo' && p.vy > 20 && p.y < pj.y + 8) {
          achievements.unlock('ach_icebounce');
          throwUp(sim, stats.jumpVel * (jumpHeld ? 1.15 : 0.9));
          trick(sim, 'bounce');
          sim.combo++;
          sim.comboTimer = stats.comboDur;
          sfx.playCrystalBreak(pj.x);
          fx.spawnParticles(pj.x, pj.y, 12, '#67e8f9', 200, 4, 300);
          fx.spawnText(pj.x, pj.y - 24, tr`Isstuds x${sim.combo}`, '#67e8f9', 16);
          sim.projectiles.splice(i, 1);
        } else {
          if (sim.mutations.toll===3 && payToll(sim,pj)) continue;
          if (!lidCatches(sim, pj.x, pj.y, pj.vx, pj.vy, pj.dmg)) damagePlayer(sim, pj.dmg, -190, { by: tr`Ett skott`, look:'shot', end: ZONES[sim.zoneIdx]?.id === 'frost' ? ['shot', 'frost'] : 'shot' });
          sim.projectiles.splice(i, 1);
        }
      }
    }
  }

  // Pickups (including physical bouncing Gold Coins 🪙, Mine Keys 🗝 & Prism Laser Relic!)
  const reach = p.grappleActive && rpg.hasSkill('k12') ? tentacleRange(rpg.variant('k12')) : 0;
  const lineX = p.grappleX - p.x, lineY = p.grappleY - p.y;
  const lengthSq = lineX * lineX + lineY * lineY;
  const vacuum = sim.time < sim.mutations.lootUntil;
  const dock = sim.checkpointPhase === 'active_bridge' ? sim.tank.dockRange : 0;
  const radius = stats.magnetRange + dock + (vacuum ? lootRange(rpg.variant('k11')) : 0);
  for (let i = sim.pickups.length - 1; i >= 0; i--) {
    const pk = sim.pickups[i];
    pk.anim += dt * 16;
    pk.fromX = pk.x;
    pk.fromY = pk.y;
    if (pk.vx !== undefined && pk.vy !== undefined) {
      pk.vy += 680 * dt;
      pk.x = Math.max(SHAFT_L + 16, Math.min(SHAFT_R - 16, pk.x + pk.vx * dt));
      pk.y += pk.vy * dt;
      pk.vx *= Math.pow(0.92, dt * 60);
      if (pk.vy > 180) {
        pk.vx = undefined;
        pk.vy = undefined;
      }
    }
    const dx = p.x - pk.x;
    const dy = p.y - pk.y;
    const d = Math.hypot(dx, dy);
    // Lets go of the ground slowly, then snaps to Vex however fast the fall is.
    if (reach && lengthSq && !pk.reeled && d >= p.r + 22) {
      const along = Math.max(0, Math.min(1, -(dx * lineX + dy * lineY) / lengthSq));
      if ((dx + along * lineX) ** 2 + (dy + along * lineY) ** 2 <= reach * reach) {
        pk.reeled = sim.mutations.haul;
        pk.pull = Math.max(pk.pull ?? 0, .68);
        pk.vx = pk.vy = undefined;
        fx.spawnParticles(pk.x, pk.y, 4, '#78ffe6', 145, 2.5, 0, false, Math.atan2(dy, dx), .52);
      }
    }
    const carried=pk.fairy && carryLoot(pk,dt);
    if (carried || pk.reeled || d < radius * (pk.pull ? 1.6 : 1)) {
      if (vacuum && d<radius && pk.kind==='gold' && rpg.hasSkill('v8')) pk.dashCoin=true;
      if (vacuum && !pk.pull) {
        pk.pull = .52;
        fx.spawnParticles(pk.x, pk.y, 3, '#ffe887', 100, 2, 0, false, Math.atan2(dy, dx), .45);
      }
      pk.pull = Math.min(1, (pk.pull ?? 0) + dt * 2.6);
      const pace = Math.min(d, (180 + 1250 * pk.pull * pk.pull) * dt);
      if (d > 0.01) {
        pk.x += (dx / d) * pace;
        pk.y += (dy / d) * pace;
      }
    } else { pk.pull = 0; pk.dashCoin=false; }
    if (d < p.r + 22) {
      if (carried) fairyDelivery(sim,pk);
      if (pk.reeled) {
        sim.mutations.tally.reeled++;
        reelBait(sim);
        if (++pk.reeled.landed === 2) cardStunt(sim, 'haul', p.x, p.y);
      }
      slimeware.coolOverheat(12);
      if (pk.kind === 'gold') {
        if(pk.dashCoin)bankCoin(sim);
        const earned = awardGold(sim, GOLD.coin(sim.depth));
        sim.score += 25;
        gainXP(sim, 4);
        sfx.playGem(pk.x);
        fx.spawnParticles(pk.x, pk.y, 6, '#facc15', 135, 3.4, 220);
        fx.spawnText(pk.x, pk.y - 16, `+${earned}`, '#fde047', 13);
      } else if (pk.kind === 'lamp') {
        takeLamp(sim, pk);
      } else if (pk.kind === 'key') {
        rpg.keys += 1;
        coach.completeIfActive('tut_key_pickup');
        sfx.playSkillUnlock();
        cam.kickZoom(1.04);
        fx.spawnShockwave(pk.x, pk.y, '#fde047', 95);
        fx.spawnParticles(pk.x, pk.y, 14, '#fde047', 200, 4.0, 180, false, null, Math.PI * 2, true);
        fx.spawnText(pk.x, pk.y - 22, tr`+1 nyckel`, '#fde047', 17);
      } else if (pk.kind === 'gem') {
        const amt = Math.max(1, Math.round(1 * stats.gemMult));
        rpg.gems += amt;
        sim.score += 30 * (rpg.feverTimer > 0 ? 2 : 1);
        gainXP(sim, 5);
        addFever(sim, 5);
        rpg.addPlasma(8);
        sfx.playGem(pk.x);
        fx.spawnParticles(pk.x, pk.y, 7, '#38e8ff', 140, 3.4, 200);
        if (rpg.hasRelic('rel_prism') || stats.setPrismOverlord) {
          p.gemLaserCounter++;
          if (stats.setPrismOverlord) rpg.addPlasma(8);
          if (stats.setPrismOverlord || p.gemLaserCounter % 3 === 0) {
            fireChainLightning(sim, p.x, p.y, stats.weaponDmg * 1.8);
          }
        }
      } else if (pk.kind === 'shard') {
        const amt = Math.max(1, Math.round(SHARDS.pickup * stats.sw.shardRewardMult));
        sim.runShardsEarned += amt;
        saveStore.addCoreShards(amt);
        rpg.gems += 6;
        sfx.playCrystalBreak(pk.x);
        fx.spawnText(pk.x, pk.y - 18, amt > 1 ? tr`+${amt} skärvor` : tr`+1 skärva`, '#c074ff', 16);
      } else if (pk.kind === 'heal') {
        const mends = !hasFilm(rpg.hp);
        const gain = Math.round(heartHeal(rpg.hp) * ringSoup());
        cardFood(rpg.hp, gain);
        rpg.heal(gain);
        sfx.playSkillUnlock();
        fx.spawnText(pk.x, pk.y - 16, mends ? tr`Hinnan är hel, +${gain} HP` : `+${gain} HP`, '#fb7185', 16);
        if (mends) fx.spawnShockwave(p.x, p.y, '#7dffcf', 110, 0.3);
      } else if (pk.kind === 'chrono') {
        p.chronoFieldTimer = 3.2;
        rpg.addPlasma(45);
        sfx.playSkillUnlock();
        fx.spawnText(pk.x, pk.y - 18, tr`Slowmotion`, '#fbbf24', 16);
      } else if (pk.kind === 'shield') {
        p.mirrorShieldCd = 0;
        p.invulnTimer = Math.max(p.invulnTimer, 2.5);
        rpg.addPlasma(40);
        sfx.playSkillUnlock();
        fx.spawnText(pk.x, pk.y - 18, tr`Sköld laddad`, '#e879f9', 16);
      }
      sim.pickups.splice(i, 1);
      bus.emit('hud:dirty', undefined);
    } else if (pk.y < -70) {
      sim.pickups.splice(i, 1);
    }
  }
}
