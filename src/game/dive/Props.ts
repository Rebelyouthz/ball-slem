import { ringCrate } from './Rings';
import { cardLid } from './Cards';
import { note } from './Temper';
import { shootLamp } from './LampShots';
import { anyChest, CHEST_KINDS, chestExtra, isClassic, type ChestKind } from '../../rpg/catalog/ChestKinds';
import { grades } from '../../rpg/Grade';
import type { RewardChestTier } from '../../rpg/catalog/Chests';
import { post } from './Letters';
import { sfx } from '../../audio/AudioEngine';
import { SHAFT_L, SHAFT_R } from '../../core/Constants';
import { bus } from '../../core/EventBus';
import { fx } from '../../core/ParticlePool';
import { tr } from '../../i18n';
import { input } from '../../input/InputManager';
import { achievements } from '../../platform/Achievements';
import { cam } from '../../rendering/Camera2D';
import { rpg } from '../../rpg/Progression';
import { GOLD, SHARDS } from '../../rpg/Economy';
import { saveStore } from '../../rpg/SaveStore';
import { storyRewards } from '../../rpg/StoryAndRewards';
import { slimeware } from '../../slimeware/SlimewareSystem';
import { coach } from '../../ui/TutorialCoach';
import type { WorldProp } from '../../world/Entities';
import { tilts } from '../../world/Ground';
import { updatePatch } from './Ground';
import { maxTilt, railEase } from '../../world/PlatformLayout';
import type { GameSimulation } from '../GameSimulation';
import { roofOf } from '../side/Tunnel';
import {
  announceCyberChest,
  announceGoldChest,
  announceMythicChest,
  announceRelic,
  announceSecretClinic,
  announceWoodChest,
} from '../RunRewards';
import { damageBoss } from '../boss/Fight';
import { damagePlayer } from './Damage';
import { killEnemy } from './Enemies';
import { decalStays, icicleStays, lanternStays, platformStays, propStays, prune, secretStays } from './Lists';
import { throwUp } from './HeadBounce';
import { feel, trick } from './Moves';
import { addFever, awardGold, checkComboMilestones, gainXP, spawnGoldCoins } from './Rewards';
import { HP, hazardDamage } from '../../rpg/Vitality';
import { takeLump } from './Lump';

export function updateWorldObjects(sim: GameSimulation, dt: number, wDt: number): void {
  const p = sim.player;
  for (const pl of sim.platforms) {
    if (pl.slack) pl.slack = Math.max(0, pl.slack - dt);
    if (pl.bounceSquish > 0) pl.bounceSquish = Math.max(0, pl.bounceSquish - dt * 5);
    // Drops run fast at first and slower the longer they get.
    for (const s of pl.spots) if (s.drip < s.maxDrip) s.drip += (0.6 + (s.maxDrip - s.drip) * 0.9) * dt;

    // Laser Gate Hazard pulsing on platforms.
    if (pl.hasLaserGate && !pl.broken) {
      pl.laserPhase = (pl.laserPhase || 0) + wDt * 2.6;
      const laserHot = Math.sin(pl.laserPhase) > 0.35;
      if (
        laserHot &&
        p.invulnTimer <= 0 &&
        p.dashTimer <= 0 &&
        p.x > pl.x + 12 &&
        p.x < pl.x + pl.w - 12 &&
        Math.abs(p.y - (pl.y - 26)) < 24
      ) {
        damagePlayer(sim, hazardDamage(20, sim.depth) * (1 - sim.stats.hazardRes), -260, { by: tr`En lasergrind`, look:'short', end: 'laser' });
      }
    }

    if (pl.patch) updatePatch(sim, pl, wDt);

    if (pl.type === 'moving') {
      const oldX = (pl.fromX = pl.x);
      const railVx = pl.vx * railEase(pl);
      pl.x += railVx * wDt;
      if (pl.x < pl.railMin) {
        pl.x = pl.railMin;
        pl.vx = Math.abs(pl.vx);
      }
      if (pl.x + pl.w > pl.railMax) {
        pl.x = pl.railMax - pl.w;
        pl.vx = -Math.abs(pl.vx);
      }
      const dx = pl.x - oldX;
      pl.surfaceVx = dt > 0 ? dx / dt : 0;
      if (p.onGround && p.groundPlat === pl) {
        p.x += dx;
        p.platLiftVx = railVx;
        p.platLiftBuffer = 0.12;
      }
      for (const pr of sim.worldProps) if (pr.plat === pl) pr.x += dx;
    } else if (tilts(pl)) {
      if (p.onGround && p.groundPlat === pl) {
        const off = (p.x - (pl.x + pl.w / 2)) / (pl.w / 2);
        pl.angVel += off * 2.1 * dt;
      } else pl.angVel += -pl.angle * 3.4 * dt;
      pl.angVel *= Math.pow(0.87, dt * 60);
      const tilt = maxTilt(pl), previous = pl.angle;
      pl.angle = Math.max(-tilt, Math.min(tilt, pl.angle + pl.angVel * dt));
      pl.surfaceSpin = dt > 0 ? (pl.angle - previous) / dt : 0;
    } else if (pl.type === 'crumble' && pl.crumbling) {
      pl.crumbleTimer -= dt;
      if (pl.crumbleTimer <= 0) {
        pl.broken = true;
        sfx.playExplosion(pl.x + pl.w / 2, false);
        cam.addTrauma(0.25);
        fx.spawnGibs(pl.x + pl.w / 2, pl.y, 7, '#a8a29e', '#57534e');
      }
    }
  }
  prune(sim.platforms, platformStays);

  for (const lt of sim.lanterns) {
    const lx = lt.ax + Math.sin(lt.angle) * lt.len;
    const ly = lt.ay + Math.cos(lt.angle) * lt.len;
    if (Math.hypot(p.x - lx, p.y - ly) < 44) {
      lt.angVel += p.vx * 0.0085;
      if (Math.abs(p.vx) > 110 && Math.random() < 25 * dt) fx.spawnParticles(lx, ly, 2, lt.color, 75, 2, 200);
    }
    shootLamp(sim, lt, lx, ly);
    lt.angVel += -Math.sin(lt.angle) * 14 * dt;
    lt.angVel *= Math.pow(0.97, dt * 60);
    lt.angle += lt.angVel * dt;
  }
  prune(sim.lanterns, lanternStays);

  // World Props (dt-independent steam vents, TNT chains, Street-Autodocs!)
  for (const pr of sim.worldProps) {
    if (pr.broken) continue;
    if (pr.plat && pr.plat.broken) {
      pr.broken = true;
      continue;
    }
    if (pr.opened) {
      pr.openAnim = Math.min(15, (pr.openAnim || 0) + dt * 40);
      continue;
    }
    if (pr.type === 'tnt' && pr.lit) {
      pr.fuse -= dt;
      if (Math.random() < 42 * dt) fx.spawnParticles(pr.x, pr.y - 22, 1, '#fde047', 90, 2.5, 160);
      if (pr.fuse <= 0) {
        detonateTNT(sim, pr);
        continue;
      }
    }
    if (pr.type === 'vent') {
      if (Math.random() < 24 * dt) {
        fx.spawnSingleDrip(
          pr.x + (Math.random() - 0.5) * 38,
          pr.y - 4,
          (Math.random() - 0.5) * 20,
          -(215 + Math.random() * 140),
          3.5 + Math.random() * 3.5,
          'rgba(186,230,253,0.55)',
          0.62,
          -40,
          false
        );
      }
      // Steam lifts, but never into the saws, and whoever holds down sinks through it.
      if (Math.abs(p.x - pr.x) < 36 && p.y < pr.y && p.y > pr.y - 220 && p.y > roofOf(sim) + 175 && input.moveY < 0.4) {
        p.vy -= 2200 * dt;
        p.vy = Math.max(p.vy, -480);
      }
      continue;
    }
    if (pr.type === 'autodoc') {
      // Street-Autodoc in shaft: press Interact [Y / E] when close or touch it to heal + open Ripperdoc.
      if (!pr.used && Math.hypot(p.x - pr.x, p.y - pr.y) < p.r + 28) {
        pr.used = true;
        rpg.heal(HP.autodoc);
        rpg.gems += 18;
        sfx.playRipperSurgery();
        fx.spawnShockwave(pr.x, pr.y, '#2ef79f', 120);
        fx.spawnText(pr.x, pr.y - 34, tr`Autodoc: +${HP.autodoc} HP, +18 kristaller`, '#2ef79f', 16);
        bus.emit('hud:dirty', undefined);
      }
      continue;
    }
    if (pr.type === 'remains') {
      if (Math.hypot(p.x - pr.x, p.y - pr.y) < p.r + 30) takeLump(sim, pr);
      continue;
    }
    if (pr.lockNoticeCd && pr.lockNoticeCd > 0) pr.lockNoticeCd -= dt;
    if (Math.hypot(p.x - pr.x, p.y - pr.y) < p.r + 24) {
      if (pr.type === 'tnt') {
        if (!pr.lit) {
          pr.lit = true;
          pr.fuse = 0.38;
          sfx.playVoiceComms('overseer');
          fx.spawnText(pr.x, pr.y - 26, tr`Tänd`, '#f97316', 15);
          if (p.vy > 40) {
            throwUp(sim, 500);
            trick(sim, 'bounce');
          }
        }
      } else {
        smashWorldProp(sim, pr);
      }
    }
  }
  prune(sim.worldProps, propStays);

  // Secret Wall Alcoves.
  for (const sc of sim.secrets) {
    if (sc.crackedOpen && !sc.used) {
      const sx = sc.side === 'L' ? SHAFT_L + 18 : SHAFT_R - 18;
      if (Math.hypot(p.x - sx, p.y - (sc.y + sc.h * 0.5)) < 48) {
        sc.used = true;
        if (sc.rewardType === 'autodoc') {
          const shards = SHARDS.secret;
          const bonusGold = awardGold(sim, GOLD.secret);
          sim.runShardsEarned += shards;
          saveStore.addCoreShards(shards);
          rpg.gems += 18;
          rpg.heal(HP.chest);
          sfx.playRipperSurgery();
          fx.spawnShockwave(sx, sc.y + 40, '#2ef79f', 150);
          announceSecretClinic({ shards, gold: bonusGold, gems: 18, hp: HP.chest });
        } else {
          const rel = rpg.grantRandomRelic();
          sfx.playSkillUnlock();
          cam.triggerShockwave(sx, sc.y + 40);
          fx.spawnShockwave(sx, sc.y + 40, '#c074ff', 150);
          if (!rel) fx.spawnText(sx, sc.y, tr`+40 kristaller`, '#c074ff', 18);
          if (rel) {
            announceRelic(rel, tr`Hemligt altare`);
          } else {
            rpg.gems += 40;
          }
        }
        bus.emit('hud:dirty', undefined);
      }
    }
  }
  prune(sim.secrets, secretStays);
  prune(sim.wallDecals, decalStays);

  // Falling Frost Icicles.
  for (const ic of sim.icicles) {
    if (ic.broken) continue;
    if (ic.state === 'hanging') {
      if (Math.abs(p.x - ic.x) < 62 && p.y > ic.y - 30 && p.y < ic.y + 260) {
        ic.state = 'shaking';
        ic.timer = 0.28;
      }
    } else if (ic.state === 'shaking') {
      ic.timer -= wDt;
      if (ic.timer <= 0) {
        ic.state = 'falling';
        ic.vy = 110;
      }
    } else if (ic.state === 'falling') {
      ic.vy = Math.min(760, ic.vy + 1150 * wDt);
      ic.y += ic.vy * wDt;
      if (Math.hypot(p.x - ic.x, p.y - ic.y) < p.r + 14) {
        ic.broken = true;
        damagePlayer(sim, hazardDamage(18, sim.depth) * (1 - sim.stats.hazardRes), 120, { by: tr`En istapp`, end: ['drip', 'frost'] });
        sfx.playCrystalBreak(ic.x);
        fx.spawnParticles(ic.x, ic.y, 12, '#a5f3fc', 210, 4, 380);
        continue;
      }
      for (const e of sim.enemies) {
        if (!e.dead && !e.isHoloDummy && Math.hypot(e.x - ic.x, e.y - ic.y) < e.r + 16) {
          ic.broken = true;
          e.hp -= 85;
          sfx.playCrystalBreak(ic.x);
          fx.spawnParticles(ic.x, ic.y, 14, '#67e8f9', 230, 4, 380);
          if (e.hp <= 0) killEnemy(sim, e, true);
          break;
        }
      }
    }
  }
  prune(sim.icicles, icicleStays);
}

export function tryCrackSecretWall(sim: GameSimulation, side: 'L' | 'R', y: number): void {
  for (const sc of sim.secrets) {
    if (!sc.crackedOpen && sc.side === side && y > sc.y - 45 && y < sc.y + sc.h + 45) {
      sc.crackedOpen = true;
      saveStore.data.totalSecretsCracked = (saveStore.data.totalSecretsCracked || 0) + 1;
      saveStore.saveSoon();
      achievements.unlock('ach_secret');
      const done = saveStore.tryCompleteContract('c_secret1');
      if (done) rpg.runContractsDone.push(done);
      const wx = side === 'L' ? SHAFT_L : SHAFT_R;
      sfx.playExplosion(wx, false);
      cam.addTrauma(0.5);
      fx.spawnGibs(wx, sc.y + sc.h * 0.5, 12, '#334155', '#38e8ff');
      fx.spawnText(wx + (side === 'L' ? 90 : -90), sc.y + 20, tr`Lönnrum`, '#38e8ff', 18);
    }
  }
}

export function detonateTNT(sim: GameSimulation, prop: WorldProp): void {
  prop.broken = true;
  saveStore.data.totalTntDetonated = (saveStore.data.totalTntDetonated || 0) + 1;
  saveStore.saveSoon();
  achievements.unlock('ach_tntchain');
  sfx.playExplosion(prop.x, true);
  cam.addTrauma(0.88);
  cam.kickZoom(1.1);
  cam.flash('#fb923c', 0.28);
  cam.chroma = 0.9;
  cam.triggerShockwave(prop.x, prop.y);
  input.rumble(0.95, 0.75, 240);
  sim.freeze(0.06);
  fx.spawnShockwave(prop.x, prop.y, '#fb923c', 210);
  fx.spawnShockwave(prop.x, prop.y, '#fef08a', 135);
  fx.spawnSlash(prop.x, prop.y, '#fde047', 180);
  fx.spawnParticles(prop.x, prop.y, 44, '#f97316', 370, 6.5, 420);
  fx.spawnGibs(prop.x, prop.y, 10, '#dc2626', '#1e293b');
  fx.spawnText(prop.x, prop.y - 24, tr`Kedjeexplosion`, '#ffbe3b', 20);

  if (prop.x < SHAFT_L + 160) tryCrackSecretWall(sim, 'L', prop.y);
  if (prop.x > SHAFT_R - 160) tryCrackSecretWall(sim, 'R', prop.y);

  for (const e of sim.enemies) {
    if (!e.dead && Math.hypot(e.x - prop.x, e.y - prop.y) < 210) {
      sim.combo += 1;
      sim.comboTimer = rpg.getStats().comboDur;
      checkComboMilestones(sim);
      addFever(sim, 12);
      killEnemy(sim, e, true);
    }
  }
  if (sim.activeBoss && Math.hypot(sim.activeBoss.x - prop.x, sim.activeBoss.y - prop.y) < 220) {
    damageBoss(sim, 135);
  }
  for (const o of sim.worldProps) {
    if (o !== prop && !o.broken && Math.hypot(o.x - prop.x, o.y - prop.y) < 195) {
      if (o.type === 'tnt' && !o.lit) {
        o.lit = true;
        o.fuse = 0.14;
      } else if (o.type === 'crate' || o.type === 'crystal') {
        smashWorldProp(sim, o);
      }
    }
  }
  const p = sim.player;
  if (Math.hypot(p.x - prop.x, p.y - prop.y) < 175) {
    throwUp(sim, 735);
    trick(sim, 'bounce');
    p.invulnTimer = Math.max(p.invulnTimer, 0.4);
  }
}

/** What a chest pays. With luck it is twice as much. */
function chestGold(sim: GameSimulation, pr: WorldProp, base: number): number {
  const lucky = Math.random() < sim.stats.perks.luck;
  if (lucky) {
    fx.spawnText(pr.x, pr.y - 52, tr`Tur! Dubbelt guld`, '#ffe28a', 18);
    fx.spawnShockwave(pr.x, pr.y, '#ffd257', 120, 0.34);
  }
  return awardGold(sim, Math.round(base * (lucky ? 2 : 1) * (pr.kind ? chestExtra(pr.kind) : 1)));
}

/** Open in a third of a second, with the sound of what it is. Nothing stops for it down here. */
function popOpen(sim: GameSimulation, pr: WorldProp, tier: RewardChestTier): ChestKind {
  const kind = (pr.kind ??= anyChest(tier));
  sim.watch.chest(sim, kind);
  const { light, grade } = CHEST_KINDS[kind];
  if (grade === 0) note(sim, 'grey', 0.4);
  cardLid(sim, pr.x, pr.y);
  const fine = grade * 0.7;
  sfx.sound('chest-quick', pr.x, 0.8, 1, 0.05, 'impact');
  if (!isClassic(kind)) sfx.sound(`chest-${kind}`, pr.x, 0.6, 1.12, 0.05, 'impact', 0.04);
  fx.spawnShockwave(pr.x, pr.y - 6, grades[grade].color, 80 + fine * 34, 0.26);
  fx.spawnParticles(pr.x, pr.y - 14, Math.round(12 + fine * 9), light, 330 + fine * 70, 3.6, 520, false, -Math.PI / 2, 1.1, true);
  cam.kickZoom(1.02 + fine * 0.015);
  input.rumble(0.25 + fine * 0.15, 0.4, 70 + fine * 30);
  return kind;
}

export function smashWorldProp(sim: GameSimulation, pr: WorldProp): void {
  if (pr.broken || pr.opened || pr.type === 'remains') return;
  const stats = rpg.getStats();
  const diff = storyRewards.getDifficulty();
  if (stats.sw.wetwareKind === 'katamari') {
    sim.player.katamariStacks = Math.min(8, sim.player.katamariStacks + 1);
  }
  if (pr.type === 'crate') {
    pr.broken = true;
    sfx.playWoodBreak(pr.x);
    ringCrate(pr.x, pr.y);
    cam.addTrauma(0.16);
    fx.spawnGibs(pr.x, pr.y, 8, '#b45309', '#78350f');
    const g = Math.max(1, Math.round(2 * stats.gemMult));
    rpg.gems += g;
    sim.score += 55;
    gainXP(sim, 7);
    addFever(sim, 5);
    rpg.addPlasma(10);
    fx.spawnText(pr.x, pr.y - 16, `+${g}`, '#fde68a', 14);
  } else if (pr.type === 'crystal') {
    pr.broken = true;
    sfx.playCrystalBreak(pr.x);
    cam.addTrauma(0.15);
    fx.spawnParticles(pr.x, pr.y, 16, '#38e8ff', 210, 4.2, 420);
    fx.spawnGibs(pr.x, pr.y, 6, '#ecfeff', '#38e8ff');
    const g = Math.max(2, Math.round(3 * stats.gemMult));
    rpg.gems += g;
    sim.score += 75;
    gainXP(sim, 10);
    addFever(sim, 8);
    rpg.addPlasma(15);
    slimeware.coolOverheat(16);
    fx.spawnText(pr.x, pr.y - 16, `+${g}`, '#38e8ff', 14);
  } else if (pr.type === 'chest_wood') {
    pr.opened = true;
    const kind = popOpen(sim, pr, 'wood');
    feel(sim, 'rich', 1.4);
    pr.openAnim = 0;
    rpg.runChestsOpened++;
    post(sim, 'chest');
    saveStore.data.totalChestsOpened = (saveStore.data.totalChestsOpened || 0) + 1;
    coach.completeIfActive('tut_chest_wood');
    sfx.playWoodBreak(pr.x);
    sfx.playGem(pr.x);
    cam.addTrauma(0.22);
    fx.spawnParticles(pr.x, pr.y - 10, 14, '#fde047', 200, 4, 240, false, null, Math.PI * 2, true);
    const bonusGold = chestGold(sim, pr, GOLD.woodChest(sim.depth));
    const bonusGems = Math.max(3, Math.round(3 * stats.gemMult));
    const gotKey = Math.random() < (stats.perks.mode.pocket === 'pm_chest' ? 0.5 : 0.24);
    if (gotKey) rpg.keys += 1;
    rpg.gems += bonusGems;
    const lunch=HP.woodChest+sim.tank.chestHP;
    rpg.heal(lunch);
    rpg.addPlasma(22);
    saveStore.save();
    spawnGoldCoins(sim, pr.x, pr.y - 14, 2);
    gainXP(sim, 16);
    announceWoodChest({ kind, gold: bonusGold, gems: bonusGems, hp: lunch, key: gotKey });
  } else if (pr.type === 'chest_gold' || pr.type === 'chest_cyber' || pr.type === 'chest_mythic') {
    const reqKeys = pr.free ? 0 : pr.type === 'chest_mythic' ? 2 : 1;
    if (rpg.keys < reqKeys) {
      if (!pr.lockNoticeCd || pr.lockNoticeCd <= 0) {
        pr.lockNoticeCd = 1.25;
        sfx.playArmorClang(pr.x);
        fx.spawnText(pr.x, pr.y - 28, reqKeys > 1 ? tr`Låst: kräver ${reqKeys} nycklar` : tr`Låst: kräver en nyckel`, '#ffcb52', 16);
      }
      return;
    }
    rpg.keys -= reqKeys;
    pr.opened = true;
    const kind = popOpen(sim, pr, pr.type.slice(6) as RewardChestTier);
    feel(sim, 'rich', 1.4);
    pr.openAnim = 0;
    rpg.runChestsOpened++;
    rpg.runLockedChestsOpened++;
    post(sim, 'chest');
    saveStore.data.totalChestsOpened = (saveStore.data.totalChestsOpened || 0) + 1;
    saveStore.data.totalLockedChestsOpened = (saveStore.data.totalLockedChestsOpened || 0) + 1;
    coach.completeIfActive('tut_chest_locked');
    cam.kickZoom(1.07);
    cam.triggerShockwave(pr.x, pr.y);
    const waveCol = pr.type === 'chest_mythic' ? '#e879f9' : pr.type === 'chest_cyber' ? '#38e8ff' : '#fde047';
    fx.spawnShockwave(pr.x, pr.y, waveCol, 165);
    spawnGoldCoins(sim, pr.x, pr.y - 14, pr.type === 'chest_mythic' ? 5 : 3);
    gainXP(sim, pr.type === 'chest_mythic' ? 55 : 32);
    addFever(sim, pr.type === 'chest_mythic' ? 35 : 20);

    if (pr.type === 'chest_gold') {
      const bonusGold = chestGold(sim, pr, GOLD.goldChest(sim.depth));
      rpg.heal(HP.chest);
      const rel = rpg.grantRandomRelic();
      if (rel) fx.spawnText(pr.x, pr.y - 62, rel.name, rel.color, 20);
      announceGoldChest({ kind, gold: bonusGold, hp: HP.chest, relic: rel });
    } else if (pr.type === 'chest_mythic') {
      const bp = slimeware.discoverRandomBlueprint();
      const shards = Math.max(SHARDS.mythicChest, Math.round(SHARDS.mythicChest * stats.sw.shardRewardMult * diff.shardMult));
      sim.runShardsEarned += shards;
      saveStore.addCoreShards(shards);
      const bonusGold = chestGold(sim, pr, GOLD.mythicChest);
      const rel = rpg.grantRandomRelic();
      rpg.heal(rpg.maxHp);
      saveStore.save();
      if (bp) rpg.runBlueprintsFound.push(bp.name);
      fx.spawnText(pr.x, pr.y - 62, bp?.name ?? rel?.name ?? tr`Avgrundens skatt`, '#e6b8ff', 23);
      announceMythicChest({ kind, gold: bonusGold, shards, blueprint: bp, relic: rel });
    } else {
      // Cyber-Vault Blueprint Chest
      const bp = slimeware.discoverRandomBlueprint();
      const shards = Math.max(SHARDS.cyberChest, Math.round(SHARDS.cyberChest * stats.sw.shardRewardMult * diff.shardMult));
      sim.runShardsEarned += shards;
      saveStore.addCoreShards(shards);
      const bonusGold = chestGold(sim, pr, GOLD.cyberChest);
      saveStore.save();
      if (bp) {
        rpg.runBlueprintsFound.push(bp.name);
        fx.spawnText(pr.x, pr.y - 62, bp.name, bp.color, 21);
        announceCyberChest({ kind, gold: bonusGold, shards, blueprint: bp, relic: null });
      } else {
        const rel = rpg.grantRandomRelic();
        announceCyberChest({ kind, gold: bonusGold, shards: shards + SHARDS.noBlueprint, blueprint: null, relic: rel });
        sim.runShardsEarned += SHARDS.noBlueprint;
        saveStore.addCoreShards(SHARDS.noBlueprint);
      }
    }
  } else if (pr.type === 'relic') {
    pr.broken = true;
    const rel = rpg.grantRandomRelic();
    sfx.playSkillUnlock();
    cam.kickZoom(1.06);
    cam.triggerShockwave(pr.x, pr.y);
    fx.spawnShockwave(pr.x, pr.y, '#fde047', 120);
    rpg.gems += 15;
    gainXP(sim, 80);
    addFever(sim, 25);
    if (!rel) fx.spawnText(pr.x, pr.y - 26, tr`+30 kristaller`, '#fde047', 17);
    if (rel) {
      announceRelic(rel, tr`Relikkapsel`);
    } else {
      rpg.gems += 15;
    }
  }
  bus.emit('hud:dirty', undefined);
}
