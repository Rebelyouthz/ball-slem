import { sfx } from '../../audio/AudioEngine';
import { CEIL_SPIKE_H } from '../../core/Constants';
import { fx } from '../../core/ParticlePool';
import { input } from '../../input/InputManager';
import { softSlime } from '../../physics/SoftBodySlime';
import { achievements } from '../../platform/Achievements';
import { cam } from '../../rendering/Camera2D';
import type { Mood } from '../../rendering/vex/Face';
import { TIER_COLORS } from '../../rendering/vex/shared';
import { rpg } from '../../rpg/Progression';
import { saveStore } from '../../rpg/SaveStore';
import type { GameSimulation } from '../GameSimulation';
import { SWING_SECONDS, letGo, stepSwing, throwLine } from '../Swing';
import type { TrickResult, TrickTrigger } from '../Tricks';
import { killEnemy } from './Enemies';
import { checkComboMilestones } from './Rewards';
import type { Stats } from './Types';

export function impulseSquish(sim: GameSimulation, sx: number, sy: number): void {
  sim.player.squishX = sx;
  sim.player.squishY = sy;
  sim.player.squishVx = (sx - 1) * 4.2;
  sim.player.squishVy = (sy - 1) * 4.2;
  softSlime.impulseAll((sx - sy) * 35);
}

/** Something happened that a move fits. Picks one, pays for it and shows its name. */
export function trick(sim: GameSimulation, trigger: TrickTrigger, perfect = false): TrickResult | null {
  const p = sim.player;
  const res = sim.tricks.start(trigger, Math.abs(p.vx) > 40 ? p.vx : p.facing, perfect);
  if (!res) return null;
  const { trick } = res;
  p.flipTimer = trick.time;
  saveStore.recordTrick(trick.id);
  sim.score += res.points * (rpg.feverTimer > 0 ? 2 : 1);
  sfx.playTrick(trick.tier, perfect, p.x);
  // A stomp already says what happened where the enemy was.
  if ((trick.tier > 0 || perfect) && trigger !== 'stomp' && trigger !== 'perfect' && trigger !== 'dash') {
    // Below: Vex is on the way up and would cover it.
    fx.spawnText(p.x, p.y + 52, perfect ? `Perfekt ${trick.name.toLowerCase()}` : trick.name, TIER_COLORS[trick.tier], 14 + trick.tier * 2);
  }
  // Good movement keeps a chain alive, but never starts one.
  if (sim.combo > 0) sim.comboTimer = Math.min(sim.stats.comboDur, sim.comboTimer + 0.5 + trick.tier * 0.25);
  if (trick.tier === 3) cam.kickZoom(1.03);
  return res;
}

/** Shows a feeling on Vex's face for a while. */
export function feel(sim: GameSimulation, mood: Mood, seconds: number): void {
  sim.player.mood = mood;
  sim.player.moodTimer = seconds;
}

export function swing(sim: GameSimulation, dt: number, stats: Stats, push: number): void {
  const p = sim.player;
  p.grappleTimer -= dt;
  const along = stepSwing(p, dt, push);
  const out = Math.abs(p.x - p.grappleX) > Math.abs(p.y - p.grappleY) * 0.5;
  // Turning around far out on the arc is time for a twirl.
  if (p.swingDir !== 0 && Math.sign(along) !== p.swingDir && out && p.y > p.grappleY) trick(sim, 'swing');
  if (Math.abs(along) > 40) p.swingDir = Math.sign(along);

  const age = SWING_SECONDS - p.grappleTimer;
  const jump = p.jumpBuffer > 0;
  const landed = p.onGround && age > 0.3;
  if (!jump && !landed && input.isHeld('grapple') && p.grappleTimer > 0 && p.grappleY > CEIL_SPIKE_H + 14) return;

  p.grappleActive = false;
  p.jumpBuffer = 0;
  p.wallKicked = false;
  p.doubleJumpsLeft = stats.hasDoubleJump ? 1 : 0;
  const perfect = letGo(p, stats.jumpVel, stats.moveSpeed);
  p.onGround = false;
  p.coyoteTimer = 0;
  impulseSquish(sim, 0.7, 1.4);
  sfx.playJump(perfect ? 1.45 : 1.25, p.x);
  const res = age > 0.16 || perfect ? trick(sim, 'release', perfect) : null;
  if (!perfect || !res) return;
  fx.spawnShockwave(p.x, p.y, TIER_COLORS[res.trick.tier], 88);
  feel(sim, 'stars', 0.5);
  input.rumble(0.3, 0.6, 90);
  // The same throw over and over does not build a chain.
  if (sim.combo > 0 && res.variety >= 1) {
    sim.combo++;
    checkComboMilestones(sim);
  }
}

export function tryStickyGrapple(sim: GameSimulation, stats: Stats): void {
  const p = sim.player;
  // 1. If Parasite Hijack Wetware equipped & an enemy/mech is close, HIJACK IT.
  if (stats.sw.wetwareKind === 'parasite') {
    for (const e of sim.enemies) {
      if (!e.dead && Math.hypot(e.x - p.x, e.y - p.y) < 190) {
        p.x = e.x;
        p.y = e.y;
        killEnemy(sim, e, true);
        p.hijackTimer = 3.4;
        p.hijackFireCd = 0.05;
        achievements.unlock('ach_parasite');
        sfx.playRipperSurgery();
        fx.spawnShockwave(p.x, p.y, '#ff3358', 135);
        fx.spawnText(p.x, p.y - 36, 'Kapad', '#ff3358', 19);
        return;
      }
    }
  }

  // 2. Grapple to closest Lantern or upper platform ledge.
  let bestX = 0;
  let bestY = 0;
  let bestD = 290;
  for (const lt of sim.lanterns) {
    const lx = lt.ax + Math.sin(lt.angle) * lt.len;
    const ly = lt.ay + Math.cos(lt.angle) * lt.len;
    const d = Math.hypot(lx - p.x, ly - p.y);
    if (ly < p.y + 40 && d < bestD) {
      bestD = d;
      bestX = lx;
      bestY = ly;
    }
  }
  if (bestD >= 290) {
    for (const pl of sim.platforms) {
      if (pl.broken || pl.y > p.y - 25) continue;
      const cx = Math.max(pl.x + 12, Math.min(pl.x + pl.w - 12, p.x + p.facing * 95));
      const d = Math.hypot(cx - p.x, pl.y - p.y);
      if (d < bestD) {
        bestD = d;
        bestX = cx;
        bestY = pl.y;
      }
    }
  }
  if (bestD < 290) {
    p.grappleActive = true;
    throwLine(p, bestX, bestY);
    p.grappleTimer = SWING_SECONDS;
    p.swingDir = 0;
    p.meteorSlamActive = false;
    sfx.playSquish(1.4, 0.22, p.x);
    input.rumble(0.2, 0.4, 70);
  }
}

export function spawnGooStrand(sim: GameSimulation, ax: number, ay: number, color: string): void {
  if (sim.player.gooStrands.length > 6) sim.player.gooStrands.shift();
  sim.player.gooStrands.push({ ax, ay, color, life: 0.28, maxLife: 0.28 });
}
