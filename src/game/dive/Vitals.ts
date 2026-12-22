import { sfx } from '../../audio/AudioEngine';
import { bus } from '../../core/EventBus';
import { fx } from '../../core/ParticlePool';
import { rpg } from '../../rpg/Progression';
import { slimeware } from '../../slimeware/SlimewareSystem';
import type { GameSimulation } from '../GameSimulation';
import { damagePlayer } from './Damage';
import { killEnemy } from './Enemies';
import type { Implants, Stats } from './Types';
import { fireChainLightning } from './Weapons';
import { HP, LIFE_SCORE } from '../../rpg/Vitality';

/** Plasma refills, overclocked chrome heats up, and Overdrive burns down. */
export function burnAndRecharge(sim: GameSimulation, dt: number, sw: Implants): void {
  const p = sim.player;
  // Bio-Plasma regeneration + Overclock Heat management.
  const airBonus = !p.onGround ? 1.35 : 1.0;
  rpg.addPlasma(14 * sw.plasmaRegenMult * airBonus * dt);
  if (p.mirrorShieldCd > 0) p.mirrorShieldCd = Math.max(0, p.mirrorShieldCd - dt);

  if (sw.overclockPct > 0 && sim.checkpointPhase === 'none') {
    // Edgerunner Overclock heats up slowly unless cooled by kills & crystals.
    slimeware.overheat += (4.5 + sw.overclockPct * 12) * dt;
    if (slimeware.overheat >= 100) {
      slimeware.overheat = 45;
      fx.spawnText(p.x, p.y - 36, 'Kortslutning', '#f0abfc', 17);
      damagePlayer(sim, 16, -180, true);
    }
  } else {
    slimeware.coolOverheat(18 * dt);
  }

  // Overdrive Fever decay
  if (rpg.feverTimer > 0) {
    rpg.feverTimer = Math.max(0, rpg.feverTimer - dt);
    rpg.fever = (rpg.feverTimer / (rpg.hasRelic('rel_quantum') ? 9.2 : 7.4)) * 100;
    // Berserk burning aura in Fever.
    if (sw.hasBerserkBurn) {
      for (const e of sim.enemies) {
        if (!e.dead && Math.hypot(e.x - p.x, e.y - p.y) < 110) {
          e.hp -= 45 * dt;
          if (e.hp <= 0) killEnemy(sim, e, false);
        }
      }
    }
  } else {
    rpg.fever = Math.max(0, rpg.fever - dt * 3.6);
  }
}

/** Every so many points give another life. */
export function grantExtraLife(sim: GameSimulation): void {
  const p = sim.player;
  // Score Extra Life
  if (sim.score >= rpg.nextExtraLifeScore) {
    const life = rpg.gainLife();
    rpg.nextExtraLifeScore = Math.round(rpg.nextExtraLifeScore * LIFE_SCORE.grow);
    sfx.playSkillUnlock();
    fx.spawnText(p.x, p.y - 46, life ? '+1 liv' : 'Full hälsa', '#ff3358', 19);
    bus.emit('hud:dirty', undefined);
  }
}

/** The first body mutation heals a little every hundred metres. */
export function healWithDepth(sim: GameSimulation): void {
  const p = sim.player;
  // Depth Regen Skill
  if (rpg.hasSkill('v1') && Math.floor(sim.depth / 100) > rpg.lastRegenDepth) {
    rpg.lastRegenDepth = Math.floor(sim.depth / 100);
    rpg.heal(HP.membraneHeal);
    fx.spawnText(p.x, p.y - 28, `+${HP.membraneHeal} HP`, '#2ef79f', 14);
    bus.emit('hud:dirty', undefined);
  }
}

/** A chain ends when nothing has been hit for a while. */
export function coolCombo(sim: GameSimulation, dt: number, sw: Implants): void {
  const p = sim.player;
  // Combo decay (Freezes mid-air if Kiroshi Combo-Overclocker equipped!)
  if (sim.combo > 0) {
    const freezeAir = sw.hasAirComboFreeze && (!p.onGround || p.grappleActive);
    if (!freezeAir) sim.comboTimer -= dt;
    if (sim.comboTimer <= 0) {
      sim.combo = 0;
      sim.comboMilestoneTier = 0;
      bus.emit('hud:dirty', undefined);
    }
  }
}

/** Four storm relics: lightning strikes by itself while Vex is in the air. */
export function callStorm(sim: GameSimulation, dt: number, stats: Stats): void {
  const p = sim.player;
  // 4x [Blixt] STORM-AVATAR Set-Bonus: Auto sky-lightning while airborne or in Fever.
  if (stats.setStormAvatar && (!p.onGround || rpg.feverTimer > 0)) {
    sim.stormAvatarTimer -= dt;
    if (sim.stormAvatarTimer <= 0) {
      sim.stormAvatarTimer = 1.05;
      fireChainLightning(sim, p.x, p.y, stats.weaponDmg * 2.1);
    }
  }
}
