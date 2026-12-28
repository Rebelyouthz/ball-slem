import { heatRate, plasmaRate } from '../../rpg/Salvo';
import { sfx } from '../../audio/AudioEngine';
import { bus } from '../../core/EventBus';
import { fx } from '../../core/ParticlePool';
import { tr } from '../../i18n';
import { cam } from '../../rendering/Camera2D';
import { rpg } from '../../rpg/Progression';
import { slimeware } from '../../slimeware/SlimewareSystem';
import type { GameSimulation } from '../GameSimulation';
import { damagePlayer } from './Damage';
import { killEnemy } from './Enemies';
import type { Implants, Stats } from './Types';
import { fireChainLightning } from './Weapons';
import { membraneHeal } from '../../rpg/Vitality';

/** Plasma refills, overclocked chrome heats up, and Overdrive burns down. */
export function burnAndRecharge(sim: GameSimulation, dt: number, sw: Implants): void {
  const p = sim.player;
  // Bio-Plasma regeneration + Overclock Heat management.
  rpg.addPlasma(plasmaRate(sw.plasmaRegenMult,!p.onGround) * dt);
  if (p.mirrorShieldCd > 0) p.mirrorShieldCd = Math.max(0, p.mirrorShieldCd - dt);

  if (sw.overclockPct > 0 && sim.checkpointPhase === 'none') {
    // Edgerunner Overclock heats up slowly unless cooled by kills & crystals.
    slimeware.overheat += heatRate(sw.overclockPct) * dt;
    if (slimeware.overheat >= 100) {
      slimeware.overheat = 45;
      fx.spawnText(p.x, p.y - 36, tr`Kortslutning`, '#f0abfc', 17);
      damagePlayer(sim, 16, -180, { inner: true, by: tr`En kortslutning`, look:'short', end: ['short', 'volt'] });
    }
  } else {
    slimeware.coolOverheat(-heatRate(0) * dt);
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

/** The first body mutation heals a little every hundred metres. */
export function healWithDepth(sim: GameSimulation): void {
  const p = sim.player;
  // Depth Regen Skill
  if (rpg.hasSkill('v1') && Math.floor(sim.depth / 100) > rpg.lastRegenDepth) {
    rpg.lastRegenDepth = Math.floor(sim.depth / 100);
    const amount = Math.min(membraneHeal(rpg.variant('v1')), rpg.maxHp - rpg.hp);
    if (amount <= 0) return;
    rpg.heal(amount);
    fx.spawnText(p.x, p.y - 28, `+${Math.round(amount)} HP`, '#2ef79f', 14);
    bus.emit('hud:dirty', undefined);
  }
}

/** Seconds without a hit before the flesh starts to knit, and how much health it stops at. */
const MEND = { wait: 5, rate: 1.6, until: 0.6 } as const;
/** How close a shot has to be for the reflexes, how long they last, and how long they rest. */
const REFLEX = { near: 105, slow: 0.45, rest: 6 } as const;

/** What the body does by itself: heals when it gets some peace, or sees the shot before it hits. */
export function lookAfter(sim: GameSimulation, dt: number, stats: Stats): void {
  const p = sim.player;
  const mode = stats.perks.mode.body;
  p.sinceHurt += dt;
  if (p.reflexCd > 0) p.reflexCd -= dt;
  if (mode === 'bm_heal' && p.sinceHurt > MEND.wait && rpg.hp < rpg.maxHp * MEND.until) {
    const before = Math.floor(rpg.hp);
    rpg.heal(MEND.rate * dt);
    if (Math.floor(rpg.hp) !== before) {
      fx.spawnParticles(p.x, p.y, 2, '#7dffb0', 60, 2.6, -90, false, -Math.PI / 2, 1.2, true);
      bus.emit('hud:dirty', undefined);
    }
  }
  if (mode !== 'bm_reflex' || p.reflexCd > 0 || p.invulnTimer > 0) return;
  for (const s of sim.projectiles) {
    if (s.fromPlayer) continue;
    const dx = p.x - s.x;
    const dy = p.y - s.y;
    if (dx * dx + dy * dy > REFLEX.near * REFLEX.near || dx * s.vx + dy * s.vy <= 0) continue;
    p.reflexCd = REFLEX.rest;
    sim.slowMoTimer = Math.max(sim.slowMoTimer, REFLEX.slow);
    cam.kickZoom(1.035);
    cam.chroma = Math.max(cam.chroma, 0.45);
    sfx.playSwoosh(0.5, p.x);
    fx.spawnShockwave(p.x, p.y, '#ff9aa6', 96, 0.3);
    return;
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
