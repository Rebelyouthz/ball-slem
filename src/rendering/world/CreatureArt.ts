import { finishArt } from './FinisherArt';
import type { Enemy } from '../../world/Entities';
import { flicker } from '../GlowSprites';
import { drawBossPortrait } from './BossArt';
import { Ctx, HURT, flashing, asPortrait, glow, isPortrait, part } from './Parts';
import { WorldPicture, worldArt } from './WorldArt';

/**
 * Enemies. Each is one or two painted parts, and everything that lives about them is
 * movement: wings that beat, legs that step as far as the body travels, a cannon that kicks back.
 */

/** A dead creature turns over once and is gone after this long. */
const DYING = 0.55;

interface Rest {
  /** Where the picture sits: its middle, or its feet at the floor. */
  size: number;
  feet?: boolean;
}

/** In the middle of it, or the moment it has gone wrong: those two have pictures of their own. */
const strikes = (e: Enemy, near: number): boolean =>
  e.type === 'bat' ? e.attackTimer > 1.5 : e.type === 'spider' ? e.attackTimer > 1.1 : e.type === 'drone' ? e.stateTimer > 0
  : e.type === 'leech' ? e.latched : e.type === 'prism' ? e.attackTimer < 0.6 : e.type === 'spore' ? near < 100
  : e.type === 'beetle' || e.type === 'puff' || e.type === 'crawler' ? near < 120
  : e.type === 'mimic' ? e.attackTimer > 0 : e.type === 'turret' ? e.attackTimer > 1.9 : e.type === 'mech' ? near < 150 : e.type === 'thorn' ? e.stateTimer > 0 : e.type === 'jelly' ? e.stateTimer > 0
  : e.type === 'stamp' || e.type === 'floor' || e.type === 'worm' ? e.stateTimer > 0
  : e.type === 'frog' ? (e.meal ?? 0) > 0 && e.attackTimer < 0.22 || e.attackTimer > 1.35
  : e.type === 'clerk' ? !!e.loot
  : e.type === 'fake' ? e.attackTimer > 1.62
  : e.type === 'scissor' ? e.attackTimer > 2.05
  : e.stateTimer > 0.75;
let vexAt = 0, vexHigh = 0, clock = 0;
/** When each one last changed its pose, and into which. The change itself gets a squash. */
const poses = new WeakMap<Enemy, { pose: string; at: number }>();
const SNAP = 0.12;
/** Which of its pictures it is in right now. The change into another one gives it a squash. */
function poseOf(ctx: Ctx, e: Enemy): string {
  if (isPortrait()) return '';
  const pose = e.dead || e.hurtTimer > 0 || (e.iced ?? 0) > 0 && e.flippedTimer > 0 ? '_ow' : strikes(e, Math.hypot(vexAt - e.x, vexHigh - e.y)) ? '_go' : '';
  let was = poses.get(e);
  if (!was) poses.set(e, (was = { pose, at: -9 }));
  if (was.pose !== pose) {
    was.pose = pose;
    was.at = clock;
  }
  const t = (clock - was.at) / SNAP;
  if (t >= 0 && t < 1) {
    const k = Math.sin(t * Math.PI) * (pose === '_go' ? -0.16 : 0.2);
    ctx.scale(1 + k, 1 - k);
  }
  return pose;
}
function posed(ctx: Ctx, e: Enemy, size: number, py: number, tint?: string): void {
  const pose = poseOf(ctx, e);
  if (pose && part(ctx, `en_${e.type}${pose}` as WorldPicture, size * 1.12, 0.5, py, tint)) return;
  part(ctx, `en_${e.type}` as WorldPicture, size, 0.5, py, tint);
}
/** These are put together from moving parts, so in the middle of it one whole picture takes over. */
const WHOLE: Partial<Record<Enemy['type'], number>> = { bat: 72, spider: 80, drone: 84, leech: 88, prism: 82, spore: 68 };

const NEW = new Set<Enemy['type']>(['stamp', 'floor', 'frog', 'clerk', 'fake', 'scissor', 'worm', 'hush']);
export const REST: Partial<Record<Enemy['type'], Rest>> = {
  spore: { size: 58 },
  drone: { size: 46 },
  leech: { size: 86 },
  prism: { size: 64 },
  turret: { size: 58, feet: true },
  mimic: { size: 62, feet: true },
  mech: { size: 66, feet: true },
  beetle: { size: 60, feet: true },
  crawler: { size: 60, feet: true },
  spider: { size: 40 },
  bat: { size: 38 },
  puff: { size: 62, feet: true },
  thorn: { size: 72, feet: true },
  jelly: { size: 66 },
  gripen: { size: 84 },
  stamp: { size: 66, feet: true },
  floor: { size: 78, feet: true },
  frog: { size: 68, feet: true },
  clerk: { size: 66, feet: true },
  fake: { size: 62, feet: true },
  scissor: { size: 66 },
  worm: { size: 96 },
  hush: { size: 82 },
};

/** Enemies stand with their middle this far above the floor. */
const FLOOR = 21;

const ELITE = { overclocked: '#fde047', vampiric: '#ff3358', shielded: '#c074ff' } as const;

/** Picture, size against the calm one, and where the middle of the ball is. */
const GRIPEN = {
  calm: ['gr_calm', 1, 0.5, 0.42],
  scared: ['gr_scared', 0.94, 0.5, 0.36],
  empty: ['gr_empty', 0.87, 0.47, 0.36],
} as const;

export class CreatureArt {
  /** Draws the creature around (e.x, e.y). `face` is where Vex is, for those that only look. */
  enemy(ctx: Ctx, e: Enemy, time: number, vexX: number, vexY = e.y): void {
    vexHigh = vexY;
    clock = time;
    const rest = REST[e.type];
    if (!rest || (e.dead && e.shattered)) return;
    const tint = !e.dead && flashing(e, time) ? HURT : undefined;

    if (!e.dead) this.aura(ctx, e, time);

    ctx.save();
    ctx.translate(e.x, e.y);
    if (e.dead) {
      const t = 1 - e.deadTimer / DYING;
      if(e.finish){
        finishArt(ctx,e,Math.max(0,Math.min(1,t)),()=>this.paint(ctx,e,time,vexX,rest));
        ctx.restore();
        return;
      }
      ctx.globalAlpha = Math.max(0, 1 - t * t);
      const heavy = e.type === 'mech' || e.type === 'turret';
      const drift = e.type === 'bat' || e.type === 'drone';
      const spin = Math.sign(e.vx || e.x - vexX || 1);
      // A broken rotor spirals. A heavy body crumples closer to its point of impact.
      if (drift) ctx.translate(spin * Math.sin(t * Math.PI) * e.r * .6, -Math.sin(t * Math.PI) * 5);
      ctx.rotate(spin * t * (heavy ? 1.2 : drift ? 6.15 : 4.2));
      // Flat right after the blow, then back into shape on the way down.
      const flat = Math.max(0, 1 - t * 5);
      ctx.scale(1 + flat * 0.35 - t * 0.2, 1 - flat * 0.5 - t * 0.2);
    } else if (e.hurtTimer > 0) {
      const ring = Math.sin(e.hurtTimer * 46) * e.hurtTimer * 0.7;
      const recoil = Math.min(1, e.hurtTimer * 6);
      if (!e.isHoloDummy) ctx.rotate(Math.sign(e.x - vexX) * ring * recoil * .58);
      ctx.scale(1 + ring, 1 - ring);
    }

    this.paint(ctx,e,time,vexX,rest,tint);
    ctx.restore();
    if (e.elite !== 'none' && !e.dead && !e.isHoloDummy && !isPortrait()) {
      // Better than the others, and it wants everybody to know.
      ctx.save();
      ctx.translate(e.x, e.y - Math.max(e.r, rest.size * 0.42) - 9 + Math.sin(time * 3 + e.baseY) * 2.5);
      ctx.rotate(Math.sin(time * 2.1 + e.baseY) * 0.12 + (e.hurtTimer > 0 ? 0.3 : 0));
      part(ctx, e.hurtTimer > 0 ? 'elite_crown_ow' : 'elite_crown_go', 27, 0.5, 1);
      ctx.restore();
    }
    if (e.elite === 'shielded' && !e.dead) {
      ctx.translate(e.x, e.y);
      this.bubble(ctx, e, time);
      ctx.translate(-e.x, -e.y);
    }
  }

  private paint(ctx:Ctx,e:Enemy,time:number,vexX:number,rest:Rest,tint?:string) {
    vexAt = vexX;
    if (e.prop === 'rb_box') {
      ctx.rotate(Math.sin(time * 1.6) * 0.07);
      return part(ctx, e.prop, 74, 0.5, 1, tint);
    }
    const walks = e.type === 'spider' || e.type === 'beetle' || e.type === 'mech' || e.type === 'crawler' || e.type === 'turret' || e.type === 'puff' || e.type === 'thorn' || NEW.has(e.type);
    const looks = e.type === 'mimic' || e.type === 'leech';
    const dir = looks ? (vexX < e.x ? -1 : 1) : walks ? (e.vx < 0 ? -1 : 1) : 1;
    const flipped = e.flippedTimer > 0 && !e.dead && e.type !== 'bat' && e.type !== 'spore' && e.type !== 'prism' && e.type !== 'drone';

    // A hit from below rolls the creature around its middle. Keep the shadow on the deck.
    if (flipped && e.knock) {
      const age = Math.max(0, time - e.knock.at);
      const turn = Math.min(1, age / .26, e.flippedTimer / .19);
      const arc = 4 * turn * (1 - turn);
      const tilt = e.plat?.angle ?? 0;
      const offset = tilt && e.plat ? (e.x - e.plat.x - e.plat.w / 2) * Math.tan(tilt) : 0;
      ctx.translate(0, Math.max(-12, Math.min(12, offset)) * turn - arc * 16);
      if (age < .66) this.dizzy(ctx, age, rest.size);
      ctx.rotate(tilt * turn);
      if (rest.feet) {
        const image = worldArt.image(`en_${e.type}` as WorldPicture);
        const height = image ? rest.size * image.height / Math.max(image.width, image.height) : rest.size;
        const urge = e.flippedTimer < .8 ? .22 : .09;
        ctx.translate(0, FLOOR - height / 2);
        ctx.rotate((Math.PI * e.knock.dir + Math.sin(time * 13) * urge) * turn);
        ctx.translate(0, height / 2);
      } else if (e.type === 'spider') {
        // Spider legs already mirror vertically in the flipped pose.
        ctx.rotate(-Math.PI * e.knock.dir * (1 - turn));
      }
    } else if (rest.feet) {
      ctx.translate(0, FLOOR);
      if (flipped) {
        const urge = e.flippedTimer < 0.8 ? 0.22 : 0.09;
        ctx.translate(0, -rest.size * 0.62);
        ctx.rotate(Math.PI + Math.sin(time * 13) * urge);
      }
    }
    if (dir < 0) ctx.scale(-1, 1);

    const whole = WHOLE[e.type];
    if (whole) {
      const pose = poseOf(ctx, e);
      if (pose && worldArt.image(`en_${e.type}${pose}` as WorldPicture)) {
        if (!walks && !looks && vexX < e.x) ctx.scale(-1, 1);
        if (pose === '_go') glow(ctx, '#ff7a4a', 0, 0, whole * 0.6, 0.3);
        if (e.type === 'spider') ctx.translate(0, FLOOR);
        part(ctx, `en_${e.type}${pose}` as WorldPicture, whole, 0.5, e.type === 'spider' ? 1 : 0.5, tint);
        return;
      }
    }
    switch (e.type) {
      case 'bat': this.bat(ctx, e, time, tint); break;
      case 'spider': this.spider(ctx, e, time, dir, flipped, tint); break;
      case 'drone': this.drone(ctx, e, time, tint); break;
      case 'leech': this.leech(ctx, e, time, tint); break;
      case 'prism': this.prism(ctx, e, time, tint); break;
      case 'gripen': this.gripen(ctx, e, time, tint); break;
      case 'jelly': this.jelly(ctx, e, time, tint); break;
      case 'spore': {
        const breath = Math.sin(time * 3.1 + e.baseY);
        ctx.rotate(Math.sin(time * 1.3 + e.baseY) * 0.12);
        ctx.scale(1 + breath * 0.05, 1 - breath * 0.05);
        glow(ctx, '#a3e635', 0, 0, 44, 0.24 + breath * 0.08);
        part(ctx, 'en_spore', rest.size, 0.5, 0.46, tint);
        break;
      }
      case 'turret': {
        // Glows before a shot and kicks back after it.
        const kick = Math.max(0, e.attackTimer - 1.95) * 34;
        const load = e.attackTimer < 0.55 ? 1 - Math.max(0, e.attackTimer) / 0.55 : 0;
        ctx.translate(-kick, 0);
        ctx.rotate(-kick * 0.012);
        posed(ctx, e, rest.size, 1, tint);
        if (load > 0) glow(ctx, '#a5f3fc', rest.size * 0.42, -rest.size * 0.42, 10 + load * 18, load);
        break;
      }
      case 'mimic':
        if (e.attackTimer <= 0 && !e.dead && e.hurtTimer <= 0) {
          // Looks exactly like the crystals next to it, apart from a slow breath.
          const breath = Math.sin(time * 1.7 + e.x) * 0.015;
          if (dir < 0) ctx.scale(-1, 1);
          ctx.scale(1 + breath, 1 - breath);
          glow(ctx, '#38e8ff', 0, -22, 52, 0.42);
          part(ctx, 'pr_crystal', 54, 0.5, 1);
        } else {
          const bite = Math.abs(Math.sin(time * 9));
          ctx.scale(1 + bite * 0.06, 1 - bite * 0.12);
          ctx.rotate(Math.sin(time * 18) * 0.05);
          posed(ctx, e, rest.size, 1, tint);
        }
        break;
      case 'puff': {
        // Waddles, and the cap wobbles after.
        const step = e.x * 0.16;
        ctx.rotate(Math.sin(step) * 0.1);
        ctx.translate(0, -Math.abs(Math.sin(step)) * 4);
        const puff = Math.sin(time * 5.2 + e.baseY) * 0.035;
        ctx.scale(1 + puff, 1 - puff);
        glow(ctx, '#5eead4', 0, -rest.size * 0.55, 46, 0.34);
        posed(ctx, e, rest.size, 1, tint);
        break;
      }
      case 'thorn': {
        // Draws itself together before it throws itself forwards.
        const coil = e.telegraphTimer > 0 ? 1 : 0;
        const step = e.x * 0.18;
        ctx.translate(coil ? Math.sin(time * 60) * 1.4 : 0, -Math.abs(Math.sin(step)) * 2);
        ctx.scale(1 + coil * 0.12, 1 - coil * 0.22);
        ctx.rotate(Math.sin(step) * 0.05);
        posed(ctx, e, rest.size, 1, tint);
        glow(ctx, '#ffb02e', 0, -rest.size * 0.32, coil ? 34 : 18, coil ? 0.95 : 0.4);
        break;
      }
      case 'stamp': {
        // Down in the knees before it goes, long on the way up, flat as it lands.
        const coil = e.telegraphTimer > 0 ? 1 - e.telegraphTimer / 0.36 : 0, fly = e.stateTimer > 0 ? Math.sin((1 - e.stateTimer / 0.62) * Math.PI) : 0, flat = !fly && e.attackTimer > 0.62 ? Math.max(0, 1 - Math.abs(e.attackTimer - 0.72) * 10) : 0;
        ctx.scale(1 + coil * 0.2 - fly * 0.14 + flat * 0.3, 1 - coil * 0.3 + fly * 0.22 - flat * 0.34);
        posed(ctx, e, rest.size, 1, tint);
        break;
      }
      case 'floor': {
        const up = e.stateTimer > 0 || e.dead || e.hurtTimer > 0;
        if (up) {
          ctx.rotate(Math.sin(time * 22) * 0.07);
          posed(ctx, e, rest.size, 1, tint);
        } else {
          // Eyes shut and legs drawn in: a slab like any other, apart from the breathing.
          ctx.beginPath();
          ctx.rect(-60, -60, 120, 60);
          ctx.clip();
          ctx.globalAlpha *= 0.96;
          part(ctx, 'en_floor', rest.size, 0.5, 0.5 + Math.sin(time * 1.4) * 0.012, tint);
        }
        break;
      }
      case 'frog': {
        const full = e.meal ?? 0, breath = Math.sin(time * 3.2) * 0.03 + full * 0.07;
        ctx.scale(1 + breath, 1 + full * 0.04 - Math.sin(time * 3.2) * 0.03);
        if (full) glow(ctx, '#8dff5a', rest.size * 0.2, -rest.size * 0.42, 20 + full * 12, 0.75);
        posed(ctx, e, rest.size, 1, tint);
        break;
      }
      case 'clerk':
      case 'fake': {
        const step = e.x * (e.type === 'clerk' ? 0.17 : 0.12), aim = e.telegraphTimer > 0 ? 1 : 0;
        ctx.translate(-aim * 4, -Math.abs(Math.sin(step)) * 5);
        ctx.rotate(Math.sin(step) * 0.09 - aim * 0.06);
        posed(ctx, e, rest.size, 1, tint);
        if (aim) glow(ctx, '#c6ff3d', rest.size * 0.46, -rest.size * 0.5, 22, 0.8);
        break;
      }
      case 'scissor': {
        const flap = Math.sin(time * 19 + e.baseY);
        ctx.translate(0, flap * 3);
        ctx.scale(1 - flap * 0.05, 1 + flap * 0.07);
        ctx.rotate(Math.sin(time * 5) * 0.09);
        posed(ctx, e, rest.size, 0.5, tint);
        break;
      }
      case 'worm': {
        // The rest of it comes after, one joint at a time.
        const run = e.stateTimer > 0 ? 1 : 0, shake = e.telegraphTimer > 0 ? Math.sin(time * 70) * 3 : 0;
        ctx.translate(shake, 0);
        if (run) for (let i = 6; i > 0; i--) {
          ctx.save();
          ctx.translate(-34 - i * 27, Math.sin(time * 14 - i * 0.8) * 8);
          ctx.beginPath();
          ctx.ellipse(0, 0, 21 - i * 1.6, 24 - i * 2.1, 0, 0, Math.PI * 2);
          ctx.fillStyle = i % 2 ? '#b8788a' : '#4f4a47';
          ctx.fill();
          ctx.strokeStyle = '#15110f';
          ctx.lineWidth = 3;
          ctx.stroke();
          ctx.restore();
        }
        posed(ctx, e, rest.size, 0.5, tint);
        break;
      }
      case 'hush': {
        const seen = e.dead || e.hurtTimer > 0 ? 1 : 0.1 + Math.min(1, e.stateTimer) * 0.85;
        ctx.globalAlpha *= seen;
        ctx.rotate(Math.sin(time * 1.7) * 0.06);
        glow(ctx, '#e8e2d0', 0, 0, 52, 0.35);
        posed(ctx, e, rest.size, 0.5, tint);
        break;
      }
      case 'mech':
      case 'beetle':
      case 'crawler': {
        // Steps follow the ground covered, so feet do not slide when it speeds up.
        const step = flipped ? time * 3 : e.x * (e.type === 'mech' ? 0.13 : 0.2);
        const lift = Math.abs(Math.sin(step)) * (e.type === 'mech' ? 3 : 1.6);
        if (e.type === 'crawler') {
          const pull = Math.sin(step) * 0.09;
          ctx.scale(1 + pull, 1 - pull);
        } else {
          ctx.translate(0, -lift);
          ctx.rotate(Math.sin(step) * (e.type === 'mech' ? 0.05 : 0.03));
        }
        posed(ctx, e, rest.size, 1, tint);
        break;
      }
    }
  }

  /** What marks an elite: sparks, rising blood mist or a bubble. Training dummies stand in a beam. */
  private aura(ctx: Ctx, e: Enemy, time: number): void {
    if (e.prop) return;
    if (e.isHoloDummy) {
      glow(ctx, '#38e8ff', e.x, e.y + FLOOR, 46, 0.8, 9);
      glow(ctx, '#38e8ff', e.x, e.y - 6, 40, 0.42 + 0.12 * Math.sin(time * 23), 52);
      return;
    }
    if (e.elite === 'none') return;
    const col = ELITE[e.elite];
    glow(ctx, col, e.x, e.y, e.r + 38, 0.55 + 0.15 * Math.sin(time * 9));
    if (e.elite === 'overclocked') {
      const tick = Math.floor(time * 22);
      ctx.strokeStyle = '#fff7c2';
      ctx.lineWidth = 1.7;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      for (let i = 0; i < 3; i++) {
        // The same tick always gives the same bolt, so it flickers instead of boiling.
        let a = flicker(tick * 1.7, i * 5.1) * Math.PI * 4 + i * 2.1;
        for (let k = 0; k < 5; k++) {
          const r = e.r + 10 + flicker(tick * 2.3 + k, i) * 13;
          const x = e.x + Math.cos(a) * r;
          const y = e.y + Math.sin(a) * r;
          if (k) ctx.lineTo(x, y);
          else ctx.moveTo(x, y);
          a += 0.3;
        }
      }
      ctx.stroke();
    } else if (e.elite === 'vampiric') {
      for (let i = 0; i < 6; i++) {
        const k = (time * 0.9 + i / 6) % 1;
        const x = e.x + Math.sin(i * 2.4 + time * 2) * (e.r + 4) * (1 - k * 0.5);
        glow(ctx, '#ff2445', x, e.y + 16 - k * 60, 10 - k * 5, Math.sin(k * Math.PI) * 0.9, 15 - k * 5);
      }
    }
  }

  /** The bubble lies over the creature, so it is drawn last. */
  private bubble(ctx: Ctx, e: Enemy, time: number): void {
    const r = e.r + 15 + Math.sin(time * 4) * 1.2;
    ctx.fillStyle = 'rgba(192,116,255,0.14)';
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(220,180,255,0.8)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.lineCap = 'round';
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.arc(0, 0, r - 4, -2.5, -1.7);
    ctx.stroke();
    ctx.lineCap = 'butt';
  }

  health(ctx: Ctx, x: number, y: number, w: number, v: number): void {
    const left = x - w / 2;
    ctx.fillStyle = 'rgba(3,6,9,0.88)';
    ctx.fillRect(left - 2, y - 2, w + 4, 8);
    ctx.fillStyle = '#3a0c16';
    ctx.fillRect(left, y, w, 4);
    ctx.fillStyle = '#ff3358';
    ctx.fillRect(left, y, w * Math.max(0, v), 4);
    ctx.fillStyle = 'rgba(255,255,255,0.4)';
    ctx.fillRect(left, y, w * Math.max(0, v), 1.3);
  }

  /** The machine Vex has taken over. */
  ride(ctx: Ctx, x: number, y: number, facing: number, step: number): void {
    ctx.save();
    ctx.translate(x, y + 24 - Math.abs(Math.sin(step)) * 4);
    ctx.scale(facing < 0 ? -1 : 1, 1);
    ctx.rotate(Math.sin(step) * 0.05);
    part(ctx, 'en_mech', 88, 0.5, 1);
    ctx.restore();
  }

  private bat(ctx: Ctx, e: Enemy, time: number, tint?: string): void {
    const dive = e.attackTimer > 1.5;
    const beat = time * (dive ? 24 : 13) + e.baseY * 0.1;
    const flap = Math.sin(beat);
    ctx.rotate(e.vx * 0.0011);
    ctx.translate(0, -flap * 3);
    for (const s of [-1, 1]) {
      ctx.save();
      ctx.scale(s, 1);
      ctx.translate(9, -2);
      ctx.rotate(-0.22 - flap * 0.62);
      // Foreshortened on the way down, spread on the way up.
      ctx.scale(1 - Math.max(0, -flap) * 0.16, 1);
      part(ctx, 'en_bat_wing', 44, 0.05, 0.4, tint);
      ctx.restore();
    }
    part(ctx, 'en_bat', 38, 0.5, 0.52, tint);
    if (dive) glow(ctx, '#ff5fa8', 0, -4, 26, 0.5);
  }

  private dizzy(ctx: Ctx, age: number, size: number): void {
    const fade = Math.min(1, (.66 - age) * 5, age * 18);
    if (fade <= 0) return;
    ctx.save();
    ctx.globalAlpha *= fade;
    ctx.strokeStyle = '#53230e';
    ctx.fillStyle = '#ffe575';
    ctx.lineWidth = 1.4;
    ctx.lineJoin = 'round';
    for (let i = 0; i < 3; i++) {
      const a = i * Math.PI * 2 / 3 + age * 11;
      const x = Math.cos(a) * size * .39;
      const y = -size * .56 - 8 + Math.sin(a) * 5;
      const r = 5 + Math.sin(a);
      ctx.beginPath();
      for (let j = 0; j < 10; j++) {
        const angle = j * Math.PI / 5 + age * 8;
        const radius = j % 2 ? r * .46 : r;
        ctx.lineTo(x + radius * Math.cos(angle), y + radius * Math.sin(angle));
      }
      ctx.closePath();
      ctx.stroke();
      ctx.fill();
    }
    ctx.restore();
  }

  private spider(ctx: Ctx, e: Enemy, time: number, dir: number, flipped: boolean, tint?: string): void {
    const crouch = e.attackTimer > 1.35 ? 4 : 0;
    const stride = flipped ? time * 15 : e.x * 0.24 * dir;
    if (flipped) ctx.scale(1, -1);
    const y0 = 1 + crouch;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const [width, color] of [[5, '#08060c'], [3.2, tint ?? '#43395c'], [1.1, tint ?? '#a390cf']] as const) {
      ctx.lineWidth = width;
      ctx.strokeStyle = color;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const side = i % 2 ? 1 : -1;
        const row = i >> 1;
        const phase = stride + row * 1.7 + (side > 0 ? Math.PI : 0);
        const reach = 17 + row * 3.4 + Math.cos(phase) * 5;
        const lift = Math.max(0, Math.sin(phase)) * 7;
        const foot = side * reach + (row - 1.5) * 1.5;
        ctx.moveTo(side * 8, y0 + (row - 1.5) * 2.4);
        ctx.lineTo(side * (reach * 0.72), y0 - 12 - row * 1.6 - lift * 0.4);
        ctx.lineTo(foot, FLOOR - 1 - lift);
      }
      ctx.stroke();
    }
    ctx.translate(0, y0 + Math.abs(Math.sin(stride)) * -1.4);
    part(ctx, 'en_spider', 40, 0.5, 0.56, tint);
  }

  private drone(ctx: Ctx, e: Enemy, time: number, tint?: string): void {
    const aims = e.telegraphTimer > 0;
    const runs = e.stateTimer > 0;
    if (aims) ctx.translate((Math.random() - 0.5) * 3.4, (Math.random() - 0.5) * 3.4);
    ctx.rotate(e.vx * (runs ? 0.0006 : 0.0011));
    glow(ctx, aims || runs ? '#ff5a2c' : '#ff8a3c', 0, 0, aims || runs ? 58 : 44, aims || runs ? 0.75 : 0.26);
    ctx.save();
    ctx.rotate(time * (runs ? 30 : aims ? 20 : 7));
    part(ctx, 'saw_blade', 68, 0.5, 0.5, tint);
    ctx.restore();
    part(ctx, 'en_drone', 44, 0.5, 0.5, tint);
    if (aims) glow(ctx, '#ff2a55', 0, 0, 22, 0.9);
  }

  /** Hits that are left, as dots. */
  pips(ctx: Ctx, x: number, y: number, left: number, of: number): void {
    for (let i = 0; i < of; i++) {
      const px = x + (i - (of - 1) / 2) * 15;
      ctx.beginPath();
      ctx.arc(px, y, 5, 0, Math.PI * 2);
      ctx.fillStyle = i < left ? '#ffd75e' : 'rgba(12,16,22,0.75)';
      ctx.fill();
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = i < left ? '#5c3d02' : 'rgba(255,215,94,0.5)';
      ctx.stroke();
    }
  }

  /** The claw drone, tilting into its turns, with what it stole hanging in its grip. */
  private gripen(ctx: Ctx, e: Enemy, time: number, tint?: string): void {
    const size = REST.gripen!.size;
    const dizzy = e.telegraphTimer > 0;
    ctx.rotate(Math.max(-0.5, Math.min(0.5, e.vx * 0.0011)) + (dizzy ? Math.sin(time * 34) * 0.24 : Math.sin(time * 3.4) * 0.05));
    ctx.translate(0, Math.sin(time * 5) * 2);
    // Jets: the one that pushes burns longer.
    for (const s of [-1, 1]) {
      const push = Math.max(0, -s * e.vx) / 300;
      glow(ctx, '#7cc6ff', s * size * 0.5, -size * 0.09, 15 + push * 20 + Math.sin(time * 47 + s) * 3, 0.75, 10);
    }
    if (e.stateTimer > 0 || isPortrait()) {
      const pod = e.stateTimer !== 2;
      ctx.save();
      ctx.translate(0, size * 0.22);
      ctx.rotate(Math.sin(time * 4.1) * 0.12 - e.vx * 0.0007);
      glow(ctx, '#b67cff', 0, 20, 46, 0.6 + Math.sin(time * 6) * 0.14);
      part(ctx, pod ? 'gr_pod' : 'st_memory', pod ? 56 : 48, 0.5, 0.06, tint);
      ctx.restore();
    }
    // Scared while it tumbles, and with the battery gone when it has nothing left to run with.
    const [id, k, px, py] = dizzy ? GRIPEN.scared : e.stateTimer === 0 && !isPortrait() ? GRIPEN.empty : GRIPEN.calm;
    if (!worldArt.image(id) || !part(ctx, id, size * k, px, py, tint)) part(ctx, 'en_gripen', size, 0.5, 0.42, tint);
    glow(ctx, dizzy ? '#fff2a8' : '#ff3a3a', 0, -size * 0.1, dizzy ? 24 : 14 + Math.sin(time * 9) * 3, 0.85);
  }

  /** Swims in beats. Dark it can be stood on, lit it cannot. */
  private jelly(ctx: Ctx, e: Enemy, time: number, tint?: string): void {
    const live = e.stateTimer > 0;
    const warns = e.telegraphTimer > 0;
    const beat = Math.sin(time * 3.4 + e.baseY);
    ctx.scale(1 + beat * 0.09, 1 - beat * 0.1);
    glow(ctx, live ? '#fff59a' : '#4b9dff', 0, 0, live ? 66 : warns ? 52 : 42, live ? 0.95 : warns ? 0.45 + Math.sin(time * 40) * 0.3 : 0.3);
    posed(ctx, e, REST.jelly!.size, 0.42, tint);
    if (!live || isPortrait()) return;
    const tick = Math.floor(time * 26);
    ctx.strokeStyle = '#fffbd0';
    ctx.lineWidth = 2;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      let a = flicker(tick * 1.3, i * 4.7) * Math.PI * 4 + i * 1.6;
      for (let k = 0; k < 5; k++) {
        const r = 26 + flicker(tick * 2.1 + k, i) * 16;
        if (k) ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        a += 0.34;
      }
    }
    ctx.stroke();
  }

  /** Drawn in slices, each a little behind the last, which makes the body swim. */
  private leech(ctx: Ctx, e: Enemy, time: number, tint?: string): void {
    const size = REST.leech!.size;
    const s = isPortrait() ? worldArt.image('en_leech') : worldArt.stamp('en_leech', size, tint);
    if (!s) return;
    const k = size / Math.max(s.width, s.height);
    const w = s.width * k;
    const h = s.height * k;
    const slices = 14;
    const cut = s.width / slices;
    const wide = w / slices;
    const speed = time * (e.latched ? 22 : 9);
    const bend = (i: number) => Math.sin(speed + i * 0.44) * (0.8 + (1 - i / slices) ** 1.3 * 6.2);
    glow(ctx, '#d946ef', 0, 0, 42, e.latched ? 0.7 : 0.32);
    for (let i = 0; i < slices; i++) {
      // Every slice leans to meet the next one, so the back stays a smooth line.
      const y = bend(i);
      const lean = (bend(i + 1) - y) / wide;
      ctx.save();
      ctx.transform(1, lean, 0, 1, -w / 2 + i * wide, y - h / 2);
      // Half a pixel of overlap hides the seams.
      ctx.drawImage(s, i * cut, 0, Math.min(cut + 1, s.width - i * cut), s.height, 0, 0, wide + 0.6, h);
      ctx.restore();
    }
  }

  private prism(ctx: Ctx, e: Enemy, time: number, tint?: string): void {
    const load = e.attackTimer < 0.6 ? 1 - Math.max(0, e.attackTimer) / 0.6 : 0;
    ctx.translate(0, Math.sin(time * 2.3 + e.baseY) * 4);
    ctx.rotate(Math.sin(time * 1.4 + e.baseY) * 0.13);
    glow(ctx, '#c084fc', 0, 0, 52, 0.3 + load * 0.4);
    const splinter = (front: boolean) => {
      for (let i = 0; i < 3; i++) {
        const a = time * (1.6 + load * 5) + (i / 3) * Math.PI * 2;
        if (Math.sin(a) > 0 !== front) continue;
        ctx.save();
        ctx.translate(Math.cos(a) * 34, Math.sin(a) * 9 + 3);
        ctx.scale(0.8 + Math.sin(a) * 0.25, 0.8 + Math.sin(a) * 0.25);
        part(ctx, 'en_prism', 17);
        ctx.restore();
      }
    };
    splinter(false);
    part(ctx, 'en_prism', REST.prism!.size, 0.5, 0.5, tint);
    if (load > 0) glow(ctx, '#7df9ff', 0, 0, 12 + load * 20, load);
    splinter(true);
  }
}

/** Standing still and in a good mood. */
const STILL: Omit<Enemy, 'type'> = {
  x: 0, y: 0, baseY: 0, vx: 0.01, vy: 0, r: 20, hp: 1, maxHp: 1, plat: null, elite: 'none',
  attackTimer: 1, stateTimer: 0, telegraphTimer: 0, flippedTimer: 0, hurtTimer: 0, deadTimer: 0,
  latched: false, hijacked: false, dead: false,
};

const creatures = new CreatureArt();

/** Draws one creature by itself around the origin, at whatever scale `ctx` has. False until its picture has loaded. */
export function drawPortrait(ctx: Ctx, who: Enemy['type'] | number): boolean {
  if (typeof who === 'number') return drawBossPortrait(ctx, who);
  if (!worldArt.image(`en_${who}` as WorldPicture)) return false;
  asPortrait(() => creatures.enemy(ctx, { ...STILL, type: who }, 0.4, 100));
  return true;
}
