import type { BossEntity } from '../../world/Entities';
import { flicker } from '../GlowSprites';
import { Ctx, HURT, asPortrait, glow, part } from './Parts';
import { WorldPicture, worldArt } from './WorldArt';

/**
 * The six bosses. Each is built in its own way and moves like what it is: a machine on tracks, a queen
 * that floats, a toad that squashes, a smith that swings a hammer, a seraph with wings, an eye with claws.
 */

/** The light each of them throws, in rock, ice, acid, embers, crystal and alarm red. */
export const BOSS_LIGHT = ['#ffb056', '#8ff0ff', '#c6ff3d', '#ff7a2c', '#f0abfc', '#ff4d67'] as const;

/** The longer side of the body in world units. */
const SIZE = [218, 226, 202, 214, 222, 200] as const;

const { sin, cos, abs, max, min, PI, random } = Math;

/** Everything a rig needs in one frame. */
interface Shot {
  b: BossEntity;
  t: number;
  tint?: string;
  stunned: boolean;
  loads: boolean;
  /** 1 in the last phase. */
  rage: number;
}

export class BossArt {
  /** `floor` is where the ground is. Those that stand squash against it. */
  draw(ctx: Ctx, b: BossEntity, floor: number, time: number): void {
    if (b.sunk >= 1) return;
    const s: Shot = {
      b, t: time,
      tint: b.hurtTimer > 0.17 ? HURT : undefined,
      stunned: b.actionState === 'stunned',
      loads: b.actionState === 'telegraph',
      rage: b.phase >= 3 ? 1 : 0,
    };
    const light = BOSS_LIGHT[b.tier];
    glow(ctx, light, b.x, b.y, 168, (0.4 + 0.08 * sin(time * 4)) * (1 - b.sunk));
    if (s.rage) glow(ctx, '#ff3b30', b.x, b.y, 128, 0.3 + 0.16 * sin(time * 9));

    ctx.save();
    if (b.sunk > 0 || b.plea?.bore) {
      // Goes down into the floor, not behind it.
      ctx.beginPath();
      ctx.rect(b.x - 260, floor - 500, 520, 500);
      ctx.clip();
    }
    ctx.translate(b.x, b.y);
    if (s.loads || b.dying > 0) {
      const shake = b.plea ? (b.plea.bore ? 7 : 1.5) : b.dying > 0 ? 9 : 2 + 3 * min(1, b.age * 2);
      ctx.translate((random() - 0.5) * shake, (random() - 0.5) * shake);
    }
    RIGS[b.tier](ctx, s, floor - b.y);
    ctx.restore();

    if (s.stunned && b.dying <= 0) this.stars(ctx, b, time);
  }

  /** A copy in thin air. */
  mirage(ctx: Ctx, b: BossEntity, x: number, y: number, time: number): void {
    ctx.save();
    ctx.globalAlpha = 0.62 + 0.12 * sin(time * 7 + x);
    ctx.translate(x, y);
    seraph(ctx, { b, t: time + x, stunned: false, loads: false, rage: 0, tint: 'rgba(232,121,249,0.4)' });
    ctx.restore();
  }

  private stars(ctx: Ctx, b: BossEntity, t: number): void {
    const y = b.y - b.r - 26;
    for (let i = 0; i < 4; i++) {
      const a = t * 5 + (i / 4) * PI * 2;
      const near = 0.7 + 0.3 * sin(a);
      glow(ctx, '#fde047', b.x + cos(a) * 46, y + sin(a) * 11, 13 * near, 0.95);
      glow(ctx, '#ffffff', b.x + cos(a) * 46, y + sin(a) * 11, 5 * near, 1);
    }
  }
}

/** Squash is around the feet: wide and low when it lands, tall and thin when it leaps. */
function press(ctx: Ctx, amount: number, feet: number): void {
  ctx.translate(0, feet);
  ctx.scale(1 + amount * 0.16, 1 - amount * 0.2);
  ctx.translate(0, -feet);
}

/** With its feet on the ground. */
function stand(ctx: Ctx, id: WorldPicture, size: number, feet: number, tint?: string): void {
  ctx.translate(0, feet + 3);
  part(ctx, id, size, 0.5, 1, tint);
  ctx.translate(0, -feet - 3);
}

function hurtRing(ctx: Ctx, b: BossEntity): void {
  if (b.hurtTimer <= 0) return;
  const ring = sin(b.hurtTimer * 44) * b.hurtTimer * 0.2;
  ctx.scale(1 + ring, 1 - ring);
}

/** On tracks: rattles as it rolls, throws sparks from the drill, noses down when it digs. */
function drill(ctx: Ctx, s: Shot, feet: number): void {
  const { b, t } = s;
  const speed = min(1, abs(b.vx) / 500);
  const runs = b.actionState === 'attack' && b.move === 'rush';
  ctx.translate(0, b.sunk * 150);
  ctx.scale(b.face, 1);
  press(ctx, b.squash, feet);
  hurtRing(ctx, b);
  ctx.translate(0, sin(t * (30 + speed * 40)) * (0.6 + speed * 1.6));
  ctx.rotate(b.tilt * b.face);
  if (runs || s.loads) {
    // Exhaust behind and a glowing drill in front.
    for (let i = 0; i < 3; i++) glow(ctx, '#ff8a3c', -84 - i * 22 * (0.6 + speed), 8 + i * 3, 30 - i * 6, 0.75 * flicker(t * 5, i) + 0.2);
    glow(ctx, '#ffd9a0', 84, 22, 46, 0.6 + 0.4 * flicker(t * 6, 9));
  }
  stand(ctx, 'bx_0', SIZE[0], feet, s.tint);
  if (s.stunned) for (let i = 0; i < 3; i++) glow(ctx, '#94a3b8', -30 + i * 26, -90 - ((t * 70 + i * 30) % 60), 22, 0.35);
}

/** Floats. Skirt and shards sway behind the way she goes. */
function queen(ctx: Ctx, s: Shot): void {
  const { b, t } = s;
  ctx.rotate(max(-0.22, min(0.22, b.vx * 0.0006)) + b.tilt + sin(t * 1.4) * 0.03);
  hurtRing(ctx, b);
  press(ctx, b.squash * 0.7, 60);
  const shards = (front: boolean) => {
    const n = 5 + b.phase;
    for (let i = 0; i < n; i++) {
      const a = t * (1.1 + (s.loads ? 3 : 0) + s.rage) + (i / n) * PI * 2;
      if (sin(a) > 0 !== front) continue;
      const near = 0.8 + sin(a) * 0.3;
      ctx.save();
      ctx.translate(cos(a) * 88, sin(a) * 18 + 22);
      ctx.rotate(sin(t * 2 + i) * 0.4);
      ctx.scale(near, near);
      part(ctx, 'hz_icicle', 34);
      ctx.restore();
    }
  };
  glow(ctx, '#c8f7ff', 0, 92, 70, 0.5, 26);
  shards(false);
  // The crown is where one lands, so the figure hangs from there.
  ctx.translate(0, -b.r - 12);
  part(ctx, 'bx_1', SIZE[1], 0.5, 0, s.tint);
  if (b.arm > 0) glow(ctx, '#ffffff', 0, 70, 30 + b.arm * 60, b.arm);
  if (s.loads) glow(ctx, '#e6fbff', 0, 6, 40, 0.6 + 0.4 * sin(t * 30));
  ctx.translate(0, b.r + 12);
  shards(true);
}

/** All belly. Squats before it leaps, stretches in the air and spreads out when it lands. */
function toad(ctx: Ctx, s: Shot, feet: number): void {
  const { b, t } = s;
  const breath = sin(t * 3) * 0.05;
  const air = max(0, feet - 84);
  ctx.scale(b.face, 1);
  press(ctx, b.squash + breath, min(feet, 80));
  hurtRing(ctx, b);
  ctx.rotate(b.tilt + (air > 4 ? max(-0.3, min(0.3, b.vy * 0.0002)) : 0));
  part(ctx, 'bx_2', SIZE[2], 0.5, 0.52, s.tint);
  // The acid in the glass belly slops and lights up before it is used.
  const full = s.loads ? 0.6 + 0.4 * sin(t * 24) : 0.3 + 0.12 * sin(t * 3 + 1);
  glow(ctx, '#c6ff3d', 6 + sin(t * 4) * 4, 16, 62, full, 48);
}

/** The arm with the hammer is a part of its own and swings from the shoulder. */
function smith(ctx: Ctx, s: Shot, feet: number): void {
  const { b, t } = s;
  const walk = b.actionState === 'idle' ? abs(sin(t * 7)) * 4 : 0;
  ctx.scale(b.face, 1);
  press(ctx, b.squash, feet);
  hurtRing(ctx, b);
  ctx.translate(0, -walk);
  ctx.rotate(b.tilt * b.face);
  stand(ctx, 'bx_3', SIZE[3], feet, s.tint);
  glow(ctx, '#ff7a2c', 0, 4, 54, 0.4 + 0.25 * flicker(t * 2, 3) + (s.loads ? 0.3 : 0));
  ctx.save();
  ctx.translate(44, -30);
  // From hanging in front to high over the back.
  ctx.rotate(-0.35 - b.arm * 2.5 + (b.arm < 0 ? -b.arm * 2 : 0));
  part(ctx, 'bx_3_arm', 150, 0.5, 0.07, s.tint);
  if (s.loads && b.move === 'hammer') glow(ctx, '#ffd23c', 0, 118, 50, 0.6 + 0.4 * sin(t * 30));
  ctx.restore();
}

/** Two wings that beat slowly in the air and fold when it dives. */
function seraph(ctx: Ctx, s: Shot): void {
  const { b, t } = s;
  const dives = b.actionState === 'attack' && b.move === 'swoop';
  ctx.rotate(max(-0.5, min(0.5, b.vx * (dives ? 0.0007 : 0.0009))) + b.tilt);
  hurtRing(ctx, b);
  press(ctx, b.squash * 0.7, 50);
  const beat = s.stunned ? 0.55 + sin(t * 20) * 0.04 : dives ? -0.5 : sin(t * 5.2) * 0.32;
  glow(ctx, '#f0abfc', 0, -10, 120, 0.35);
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(side, 1);
    ctx.translate(16, -22);
    ctx.rotate(beat);
    ctx.scale(1, 1 - beat * 0.35);
    part(ctx, 'bx_4_wing', 168, 0.04, 0.66, s.tint);
    ctx.restore();
  }
  part(ctx, 'bx_4', SIZE[4], 0.5, 0.42, s.tint);
  if (s.loads) {
    const k = min(1, b.age * 1.4);
    glow(ctx, '#ffffff', 0, -16, 16 + k * 34, 0.5 + 0.5 * k);
    glow(ctx, '#f0abfc', 0, -16, 60 * (1.4 - k * 0.6), 0.9);
  }
}

/** An eye that never lets go of Vex, with claws hanging from it. */
function overseer(ctx: Ctx, s: Shot): void {
  const { b, t } = s;
  hurtRing(ctx, b);
  press(ctx, b.squash * 0.7, 60);
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(side, 1);
    ctx.translate(56, 18);
    const busy = b.actionState === 'attack' && b.move === 'claw';
    ctx.rotate(-0.32 - (busy ? 0.5 : 0) + sin(t * 2.4 + side) * 0.09 - b.vx * side * 0.0006);
    part(ctx, 'bx_5_arm', 128, 0.5, 0.04, s.tint);
    ctx.restore();
  }
  ctx.save();
  ctx.rotate(max(-0.12, min(0.12, b.vx * 0.0005)) + (s.stunned ? 0.18 + sin(t * 16) * 0.03 : 0));
  part(ctx, 'bx_5', SIZE[5], 0.5, 0.5, s.tint);
  ctx.restore();
  // The pupil: a light that points at what it looks at.
  const dx = b.aimX - b.x;
  const dy = b.aimY - b.y;
  const d = Math.hypot(dx, dy) || 1;
  const wide = s.loads ? 1.5 + 0.4 * sin(t * 30) : 1;
  glow(ctx, '#ff4d67', (dx / d) * 9, (dy / d) * 9, 52 * wide, s.stunned ? 0.25 + random() * 0.3 : 0.75);
  glow(ctx, '#fff1f2', (dx / d) * 13, (dy / d) * 13, 14 * wide, s.stunned ? 0.3 : 0.9);
}

const RIGS = [drill, queen, toad, smith, seraph, overseer] as const;
const PARTS: readonly (readonly WorldPicture[])[] = [
  ['bx_0'], ['bx_1'], ['bx_2'], ['bx_3', 'bx_3_arm'], ['bx_4', 'bx_4_wing'], ['bx_5', 'bx_5_arm'],
];

/** Alive and close up around the origin, for its big entrance. `how`: what it does with itself. */
export function drawBossLive(ctx: Ctx, tier: number, time: number, how: { shake: number; loads: boolean; tilt: number; squash: number; arm: number }): boolean {
  if (PARTS[tier].some((id) => !worldArt.image(id))) return false;
  const b = {
    tier, x: 0, y: 0, vx: 0, vy: 0, r: 56, phase: 1, actionState: how.loads ? 'telegraph' : 'idle', move: null, age: time, face: 1,
    tilt: how.tilt, squash: how.squash, arm: how.arm, sunk: 0, hurtTimer: 0, dying: 0, aimX: sin(time * 0.9) * 60, aimY: 120,
  } as unknown as BossEntity;
  asPortrait(() => {
    ctx.save();
    ctx.translate((random() - 0.5) * how.shake, (random() - 0.5) * how.shake);
    RIGS[tier](ctx, { b, t: time, stunned: false, loads: how.loads, rage: 0 }, 66);
    ctx.restore();
  });
  return true;
}

/** Alone around the origin, standing still. False until all its parts have loaded. */
export function drawBossPortrait(ctx: Ctx, tier: number): boolean {
  if (PARTS[tier].some((id) => !worldArt.image(id))) return false;
  const still = {
    tier, x: 0, y: 0, vx: 0, vy: 0, r: 56, phase: 1, actionState: 'idle', move: null, age: 0, face: 1,
    tilt: 0, squash: 0, arm: 0.25, sunk: 0, hurtTimer: 0, dying: 0, aimX: 0, aimY: 1,
  } as unknown as BossEntity;
  asPortrait(() => {
    ctx.save();
    ctx.scale(0.8, 0.8);
    RIGS[tier](ctx, { b: still, t: 0, stunned: false, loads: false, rage: 0 }, 66);
    ctx.restore();
  });
  return true;
}
