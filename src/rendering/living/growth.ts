import type { LivingPicture } from './LivingPicture';
import type { Picture } from './pictures';
import { PER_LEVEL } from './rooms';

/** Seconds: a drawing of light, the real thing from the floor up, and the short fall to where it stands. */
const LIGHT = 0.3;
const BUILD = 0.72;
const FALL = 0.17;
/** The next thing starts when the one before has come this far. */
const NEXT = 0.62;
/** How far above its place a thing is made. */
const ABOVE = 0.045;

export const TOP_LEVEL = 3;

/** Furnishes a room, one thing after the other. Whoever draws the picture calls `step` first. */
export class Growth {
  private queue: { part: number; t: number }[] = [];

  /** `landed` is called with the thing that just came to rest, and with 0 when all of them have. */
  constructor(private life: LivingPicture, private boxes: NonNullable<Picture['boxes']>, public level = 1, private landed: (part: number) => void = () => {}) {
    this.stand(level);
  }

  get busy(): boolean {
    return this.queue.length > 0;
  }

  /** The room as it is at a level, with nothing on its way. */
  stand(level: number): void {
    this.level = level;
    this.queue = [];
    this.life.coming.length = 0;
    this.life.on.forEach((_, i, on) => (on[i] = i <= (level - 1) * PER_LEVEL ? 1 : 0));
  }

  /** Builds what is missing up to a level. */
  build(level: number): void {
    const from = (this.level - 1) * PER_LEVEL;
    for (let i = from; i < Math.min(this.boxes.length, (level - 1) * PER_LEVEL); i++) this.queue.push({ part: i + 1, t: -(i - from) * NEXT });
    this.level = level;
  }

  step(dt: number): void {
    if (!this.queue.length) return;
    const { life } = this;
    life.coming.length = 0;
    for (const q of this.queue) {
      q.t += dt;
      if (q.t < 0) continue;
      const [x0, y0, x1, y1] = this.boxes[q.part - 1];
      const drop = Math.min(1, Math.max(0, (q.t - LIGHT - BUILD) / FALL));
      if (drop < 1) {
        life.coming.push({ part: q.part, x: 0, y: -ABOVE * (1 - drop * drop), built: Math.min(1, Math.max(0.02, (q.t - LIGHT) / BUILD)) });
        continue;
      }
      life.on[q.part] = 1;
      life.flash((x0 + x1) / 2, (y0 + y1) / 2, Math.max(0.16, (x1 - x0) * 0.8), 1.1, [1, 0.75, 0.4], 6);
      life.shake(0.3);
      this.landed(q.part);
    }
    this.queue = this.queue.filter((q) => !life.on[q.part]);
    if (!this.queue.length) this.landed(0);
  }
}
