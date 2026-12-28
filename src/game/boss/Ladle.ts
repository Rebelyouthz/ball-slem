import { sfx } from '../../audio/AudioEngine';
import { SHAFT_L, SHAFT_R, SHAFT_W } from '../../core/Constants';
import { fx } from '../../core/ParticlePool';
import { tr } from '../../i18n';
import { input } from '../../input/InputManager';
import { cam } from '../../rendering/Camera2D';
import { storyRewards } from '../../rpg/StoryAndRewards';
import { hitDamage } from '../../rpg/Vitality';
import { damagePlayer } from '../dive/Damage';
import { throwUp } from '../dive/HeadBounce';
import { trick } from '../dive/Moves';
import { damageBoss, stunBoss } from './Fight';
import type { Attack, Scene } from './Minds';

/**
 * The last thing the Alchemist does is what it was built for: it stirs. The ladle goes round and round,
 * past Vex in front and back behind its own belly, and everything in the pot is dragged along. Lut says
 * where to hit it.
 */
export interface Ladle {
  x: number;
  y: number;
  /** Where on its way around, and which way it goes. */
  at: number;
  way: 1 | -1;
  /** 1 right in front of Vex, 0 behind the boss. */
  front: number;
  /** 0..1 how far it has been lifted out for the first stroke. */
  up: number;
  hits: number;
  /** Seconds since it was knocked back at its owner. */
  back: number;
  fromX: number;
  fromY: number;
}

export const LADLE = { r: 40, rounds: 2.5, speed: 1.95, drag: 430, shots: 3, bite: 0.09, down: 2.8 } as const;
const { sin, cos, min, max, PI, hypot, abs } = Math;

function place(s: Scene, l: Ladle): void {
  const wide = min(SHAFT_W * 0.44, 340);
  l.front = (sin(l.at) + 1) / 2;
  l.x = max(SHAFT_L + 34, min(SHAFT_R - 34, s.b.x + cos(l.at) * wide));
  l.y = s.floor - 34 - (1 - l.front) * 62;
}

export const STIR: Attack = {
  move: 'stir',
  from: 3,
  warn: 1,
  aim(s) {
    const { b } = s;
    if (!b.ladle) {
      const way = s.sim.player.x >= b.x ? -1 : 1;
      // It is dipped in on the far side, so the first stroke can be seen coming.
      b.ladle = { x: 0, y: 0, at: way > 0 ? -0.5 : PI + 0.5, way, front: 0, up: 0, hits: 0, back: 0, fromX: 0, fromY: 0 };
      fx.spawnText(b.x, b.y - b.r - 46, tr`Den rör om!`, '#d9ff7a', 22);
      sfx.sound('smelt', b.x, 0.9, 0.7);
    }
    b.ladle.up = min(1, b.age * 1.6);
    place(s, b.ladle);
    b.squash = 0.12 * sin(b.age * 14);
  },
  begin(s) {
    sfx.playSwoosh(1, s.b.x);
    s.b.vx = 0;
  },
  run(s) {
    const { b, a, sim, dt } = s;
    const l = b.ladle;
    if (!l) return true;
    const p = sim.player;
    if (l.back > 0) return knocked(s, l);
    const before = l.at;
    l.at += l.way * LADLE.speed * s.haste * dt;
    l.up = 1;
    place(s, l);
    b.squash = 0.14 * cos(l.at * 2);
    b.tilt = 0.09 * cos(l.at);
    // Through the soup in front of the belly everything goes its way.
    const pull = max(0, sin(l.at));
    a.wind = -l.way * pull * LADLE.drag;
    if (pull > 0.2 && Math.random() < 46 * dt) {
      fx.spawnParticles(l.x, s.floor - 8, 2, '#c6ff3d', 230, 4, 460, false, -PI / 2 - l.way * 0.6, 1.1, true);
    }
    if (sin(before) <= 0 && sin(l.at) > 0) sfx.playSwoosh(0.8, l.x);

    if (l.front > 0.56) {
      for (const pj of sim.projectiles) {
        if (!pj.fromPlayer || pj.life <= 0 || hypot(pj.x - l.x, pj.y - l.y) > LADLE.r + pj.r) continue;
        pj.life = 0;
        l.hits++;
        sfx.playArmorClang(l.x);
        fx.spawnParticles(pj.x, pj.y, 7, '#ffe9b0', 220, 3, 260, false, null, PI * 2, true);
      }
      const near = hypot(p.x - l.x, p.y - l.y) < p.r + LADLE.r;
      const above = p.vy > -60 && p.y < l.y - 8;
      if (near && (above || p.dashTimer > 0 || p.meteorSlamActive)) {
        throwUp(sim, sim.stats.jumpVel * 1.12);
        p.airLeft = sim.stats.airJumps;
        p.meteorSlamActive = false;
        trick(sim, 'stomp');
        l.hits = LADLE.shots;
      } else if (near && p.invulnTimer <= 0) {
        damagePlayer(sim, hitDamage(22, sim.depth) * storyRewards.getDifficulty().enemyDmgMult, -320, { by: tr`Skopan`, end: 'boss_soup' });
        p.vx = -l.way * 520;
      }
      if (l.hits >= LADLE.shots) {
        l.back = 0.001;
        l.fromX = l.x;
        l.fromY = l.y;
        a.wind = 0;
        sim.freeze(0.07);
        sfx.sound('bell', l.x, 1, 0.8);
        input.rumble(0.7, 0.6, 160);
        cam.addTrauma(0.4);
        fx.spawnShockwave(l.x, l.y, '#fff3b8', 130, 0.26);
      }
    }
    if (abs(l.at - (l.way > 0 ? -0.5 : PI + 0.5)) < LADLE.rounds * PI * 2) return false;
    a.wind = 0;
    b.ladle = undefined;
    return true;
  },
};

/** Up in a curve and down on the head it belongs to. */
function knocked(s: Scene, l: Ladle): boolean {
  const { b, sim, dt } = s;
  l.back += dt / 0.34;
  const k = min(1, l.back);
  l.front = 1;
  l.x = l.fromX + (b.x - l.fromX) * k;
  l.y = l.fromY + (b.y - b.r * 0.8 - l.fromY) * k - sin(k * PI) * 150;
  if (k < 1) return false;
  b.ladle = undefined;
  b.squash = 1.3;
  cam.addTrauma(0.8);
  cam.triggerShockwave(b.x, b.y - b.r);
  sfx.sound('anvil', b.x, 1, 0.7);
  fx.spawnShockwave(b.x, b.y - b.r, '#d9ff7a', 200);
  fx.spawnParticles(b.x, b.y - b.r, 36, '#c6ff3d', 380, 5, 520, false, -PI / 2, 2.6, true);
  fx.spawnText(b.x, b.y - b.r - 60, tr`Rakt i soppan`, '#d9ff7a', 26);
  stunBoss(sim, LADLE.down);
  damageBoss(sim, b.maxHp * LADLE.bite);
  return true;
}
