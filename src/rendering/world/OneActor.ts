import type { Phase, School } from '../../game/school/School';
import { drawGlow } from '../GlowSprites';
import { drawStamp, worldArt } from './WorldArt';

type LessonClock = Pick<School, 'phase' | 'since' | 'waiting' | 'waited'>;
type Student = { x: number; onGround: boolean; grappleActive: boolean };
const { sin, exp, max, min, PI } = Math;

// The camera and the lesson can both slow down. Read the lesson's clock,
// never wall time. One keeps watching even when the student pauses mid-jump.
export class OneActor {
  private lesson?: LessonClock;
  private phase?: Phase;
  private tookOff = -1;
  private landed = -1;
  private last = 0;
  private turned = -1;
  facing = 1;
  frame = 0;
  lean = 0;
  rise = 0;
  squeeze = 0;

  watch(s: LessonClock, p: Student, x: number): void {
    const t = s.since;
    const dx = p.x - x;
    if (this.lesson !== s || this.phase !== s.phase || t < this.last) {
      this.tookOff = this.landed = this.turned = -1;
      if (this.lesson !== s) this.facing = dx < 0 ? -1 : 1;
      this.phase = s.phase;
      this.lesson = s;
    }
    this.last = t;
    if (dx * this.facing < -28) {
      this.facing *= -1;
      this.turned = t;
    }
    const turn = max(0, 1 - (t - this.turned) / .16);
    this.lean = sin(t * 2.2) * .014 - .08 * turn;
    this.rise = 0;
    this.squeeze = .014 * sin(t * 3.2) + .038 * turn;
    if (s.phase === 'good' || s.phase === 'done') {
      // Wind up, applaud twice, then jump on the second beat.
      this.frame = t < .09 ? 12 : t < .2 ? 14 : t < .29 ? 13 : t < .39 ? 14 : t < .52 ? 13
        : t < .61 ? 14 : t < .87 ? 15 : t < 1.16 ? 14 : t % 3 < .13 ? 2 : 0;
      const flight = (t - .59) / .29;
      this.rise = 64 * max(0, flight * (1 - flight));
      this.squeeze += .06 * max(0, 1 - Math.abs(t - .55) * 15) + .05 * max(0, 1 - Math.abs(t - .9) * 16);
      this.lean += .035 * sin(27 * t) * exp(-t);
      return;
    }
    if (s.phase === 'miss') {
      this.frame = t < .09 ? 7 : t < .18 ? 8 : t < .31 ? 9 : t < .56 ? 10 : t < .67 ? 9 : 11;
      this.lean += .07 * sin(28 * t) * sin(PI * min(1, t / .8)) + .05;
      this.squeeze += .042 * sin(PI * min(1, t / .8));
      return;
    }
    if ((s.phase === 'try' || s.phase === 'show') && !p.onGround) {
      if (this.tookOff < 0) this.tookOff = t;
      const a = t - this.tookOff;
      this.frame = a < .08 ? 4 : a < .19 ? 5 : a < .46 ? 6 : p.grappleActive ? 7 : (a - .46) % 1.36 < .85 ? 7 : 6;
      this.lean += -.105 * sin(min(1, a / .43) * PI) + .024 * sin(39 * a) * exp(-a);
      this.squeeze += .035 * sin(19 * a) * exp(-a * 2);
      return;
    }
    if (this.tookOff >= 0) {
      this.landed = t;
      this.tookOff = -1;
    }
    const idle = t % 5.3;
    this.frame = t - this.landed < .18 ? 12 : s.waiting && s.waited > 1 ? (s.waited % 4 < 2.5 ? 3 : 4)
      : idle < 1.05 ? 0 : idle < 1.43 ? 1 : idle < 1.54 ? 2 : idle < 2.2 ? 1 : idle < 3.9 ? 3 : idle < 4.03 ? 2 : 0;
  }

  draw(ctx: CanvasRenderingContext2D, x: number, floor: number, speaking: boolean): void {
    const atlas = worldArt.image('nb_one_v1');
    const k = this.squeeze + (speaking ? .013 * sin(this.last * 18) : 0);
    drawGlow(ctx, '#000000', x, floor + 2, 54 - this.rise, .8, 10);
    drawGlow(ctx, '#7dffb0', x, floor - 66, 92, .2);
    ctx.save();
    ctx.translate(x, floor + 3 - this.rise);
    ctx.scale(this.facing, 1);
    ctx.rotate(this.lean);
    ctx.scale(1 + .6 * k, 1 - k);
    ctx.globalAlpha *= .95;
    if (atlas) {
      const i = this.frame;
      // All poses registered at the soles, not the centre of their silhouette.
      ctx.scale(132 / 294, 132 / 294);
      ctx.drawImage(atlas, (i % 4) * 320, (i >> 2) * 320, 320, 320, -160, -306, 320, 320);
    } else {
      ctx.scale(-1, 1);
      drawStamp(ctx, 'nb_one', 132, 0, -66);
    }
    ctx.restore();
  }
}
