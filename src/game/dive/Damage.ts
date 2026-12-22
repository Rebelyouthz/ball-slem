import { sfx } from '../../audio/AudioEngine';
import { CLEAR_H } from '../../core/Constants';
import { bus } from '../../core/EventBus';
import { fx } from '../../core/ParticlePool';
import { input } from '../../input/InputManager';
import { achievements } from '../../platform/Achievements';
import { cam } from '../../rendering/Camera2D';
import { rpg } from '../../rpg/Progression';
import { saveStore } from '../../rpg/SaveStore';
import { slimeware } from '../../slimeware/SlimewareSystem';
import type { GameSimulation } from '../GameSimulation';
import { killEnemy } from './Enemies';
import { feel, impulseSquish } from './Moves';
import { sprayAround } from './Slime';

export function damagePlayer(sim: GameSimulation, rawAmount: number, knockY = 0, bypassMirror = false): void {
  const p = sim.player;
  if (p.invulnTimer > 0 || sim.mode !== 'playing') return;
  const stats = rpg.getStats();

  // Katamari Scrap-Armor absorbs 1 hit per 3 stacks.
  if (!bypassMirror && p.katamariStacks >= 3) {
    p.katamariStacks -= 3;
    p.invulnTimer = 0.9;
    sfx.playArmorClang(p.x);
    fx.spawnShockwave(p.x, p.y, '#fbbf24', 120);
    fx.spawnText(p.x, p.y - 30, 'Skrotet tog smällen', '#fbbf24', 16);
    return;
  }

  // Reactive Mirror-Chrome Implant reflects hit every 12s.
  if (!bypassMirror && stats.sw.hasMirrorShield && p.mirrorShieldCd <= 0) {
    p.mirrorShieldCd = 12.0;
    p.invulnTimer = 1.15;
    if (knockY !== 0) p.vy = knockY;
    sfx.playExplosion(p.x, false);
    cam.addTrauma(0.5);
    cam.flash('#e879f9', 0.22);
    cam.chroma = 0.7;
    fx.spawnShockwave(p.x, p.y, '#e879f9', 170);
    fx.spawnText(p.x, p.y - 30, 'Reflekterat', '#e879f9', 17);
    for (const e of sim.enemies) {
      if (!e.dead && Math.hypot(e.x - p.x, e.y - p.y) < 170) {
        e.hp -= 85;
        if (e.hp <= 0) killEnemy(sim, e, true);
      }
    }
    return;
  }

  const amount = rawAmount * stats.sw.damageTakenMult;
  rpg.hp -= amount;
  p.invulnTimer = 1.05;
  // 4x [Krono] TIME-LORD Set-Bonus: Taking damage triggers 1.4s free Witch-Time.
  if (stats.setTimeLord) {
    p.chronoFieldTimer = Math.max(p.chronoFieldTimer, 1.4);
  }
  p.hurtAnim = 0.48;
  sim.tricks.hurt();
  feel(sim, 'dizzy', 1.35);
  cam.addTrauma(0.68);
  cam.flash('#ff2a55', 0.28);
  cam.chroma = 1.0;
  input.rumble(0.85, 0.6, 210);
  sim.freeze(0.075);
  sim.combo = 0;
  sim.comboMilestoneTier = 0;
  sfx.playHurt();
  impulseSquish(sim, 1.5, 0.56);
  sprayAround(sim, 18, 300, 3.4);
  fx.spawnParticles(p.x, p.y, 20, '#ff3358', 260, 5, 520, true);
  fx.spawnText(p.x, p.y - 26, `−${Math.round(amount)}`, '#ff3358', 17);
  if (knockY !== 0) p.vy = knockY;

  if (rpg.hp <= 0) {
    rpg.lives--;
    if (rpg.lives > 0) {
      rpg.hp = rpg.maxHp;
      slimeware.overheat = 0;
      p.invulnTimer = 2.2;
      // Away from what killed: down when it was the ceiling, which also waits for a moment.
      const above = p.y < 195;
      p.y = Math.max(195, Math.min(CLEAR_H * 0.48, p.y));
      p.vy = above ? 260 : -310;
      if (above) sim.crusherGraceTimer = Math.max(sim.crusherGraceTimer, 1.4);
      fx.spawnShockwave(p.x, p.y, '#ff3358', 140);
      fx.spawnText(p.x, p.y - 44, rpg.lives === 1 ? 'Reservkärna: 1 liv kvar' : `Reservkärna: ${rpg.lives} liv kvar`, '#ffbe3b', 20);
    } else {
      rpg.hp = 0;
      sim.mode = 'gameover';
      sfx.isPlaying = false;
      achievements.clearSuspendedRun();
      saveStore.data.runsPlayed++;
      saveStore.recordRunStats(sim.depth, sim.score, sim.maxCombo);
      saveStore.save();
      bus.emit('screen:changed', { top: 'gameover' });
    }
  }
  bus.emit('hud:dirty', undefined);
}

/** Leave from the pause menu. A save from the last outpost, if there is one, can still be resumed. */
export function abandonRun(sim: GameSimulation): void {
  if (!achievements.loadSuspendedRun()) saveStore.data.runsPlayed++;
  saveStore.recordRunStats(sim.depth, sim.score, sim.maxCombo);
  saveStore.save();
  sfx.isPlaying = false;
  sim.mode = 'title';
}
