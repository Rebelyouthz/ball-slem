import { Growth, TOP_LEVEL } from '../rendering/living/growth';
import { LivingPicture, lay } from '../rendering/living/LivingPicture';
import { COVERS, type Picture } from '../rendering/living/pictures';
import { ROOMS } from '../rendering/living/rooms';
import { SCENES } from '../rendering/living/scenes';
import { play } from './sound';

const PICTURES = new Map<string, Picture>([...Object.values(SCENES), ...Object.values(ROOMS), ...COVERS.flatMap((c) => [c.wide, c.tall])].map((p) => [p.id, p]));
/** Milliseconds a picture has to stay in the middle before it comes alive. Flicking past ten of them should cost nothing. */
const SETTLE = 170;

/**
 * Lets the picture that is being looked at live, and only that one. There is one canvas for the whole page, and it
 * moves from picture to picture. Rooms are furnished while one watches.
 */
export class Alive {
  private life = matchMedia('(prefers-reduced-motion: reduce)').matches ? null : LivingPicture.get();
  private seen = new Map<HTMLElement, number>();
  private levels = new WeakMap<HTMLElement, number>();
  private now: HTMLElement | null = null;
  private growth: Growth | null = null;
  private wait = 0;
  private last = 0;
  private eye = new IntersectionObserver((all) => {
    for (const e of all) this.seen.set(e.target as HTMLElement, e.intersectionRatio);
    this.settle();
  }, { threshold: [0, 0.2, 0.4, 0.6, 0.8, 1] });

  constructor() {
    if (!this.life) return;
    addEventListener('resize', () => this.now && this.pose(this.now));
    // On a phone the picture follows how it is held.
    addEventListener('deviceorientation', (e) => {
      if (this.now && e.gamma !== null && e.beta !== null) this.life?.point(e.gamma / 28, (e.beta - 42) / 28);
    });
    document.addEventListener('pointermove', (e) => {
      const box = this.box(this.now);
      if (!box || e.pointerType === 'touch') return;
      const r = box.getBoundingClientRect();
      if (e.clientY > r.top - 80 && e.clientY < r.bottom + 80) this.life?.point(((e.clientX - r.left) / r.width) * 2 - 1, ((e.clientY - r.top) / r.height) * 2 - 1);
    }, { passive: true });
  }

  /** Watches the pictures of one part. */
  watch(part: HTMLElement): void {
    this.rest();
    this.eye.disconnect();
    this.seen.clear();
    if (!this.life) return;
    for (const pic of part.querySelectorAll<HTMLElement>('.pic[data-life]')) {
      this.eye.observe(pic);
      if (pic.closest('.rooms')) this.tools(pic);
    }
  }

  /** Everything stands still, for as long as the page moves. */
  rest(): void {
    clearTimeout(this.wait);
    this.life?.hide();
    this.now = null;
    this.growth = null;
  }

  /** Builds on in the room that is being looked at. False if there is none. */
  buildOn(): boolean {
    const button = this.now?.querySelector<HTMLButtonElement>('.grow .btn');
    button?.click();
    return !!button;
  }

  private box(pic: HTMLElement | null): HTMLElement | null {
    return pic?.querySelector<HTMLElement>('.pic__box') ?? null;
  }

  private settle(): void {
    let best: HTMLElement | null = null;
    let most = 0.35;
    for (const [pic, share] of this.seen) {
      // The one alive has a small lead, so two equals do not take turns.
      const score = share + (pic === this.now ? 0.15 : 0);
      if (score > most) [best, most] = [pic, score];
    }
    if (best === this.now) return clearTimeout(this.wait);
    clearTimeout(this.wait);
    this.wait = window.setTimeout(() => void this.wake(best), SETTLE);
  }

  private async wake(pic: HTMLElement | null): Promise<void> {
    const { life } = this;
    if (!life) return;
    if (this.now) this.rest();
    const box = this.box(pic);
    if (!pic || !box) return;
    const id = pic.dataset.life!;
    const upright = pic.querySelector('picture') && innerHeight > innerWidth;
    const picture = PICTURES.get(upright ? id.replace('-wide', '-tall') : id);
    if (!picture) return;
    this.now = pic;
    this.pose(pic);
    if (picture.boxes) {
      const level = this.levels.get(pic) ?? 1;
      this.growth = new Growth(life, picture.boxes, level, (part) => this.landed(pic, part));
    }
    const lives = await life.show(picture, box);
    if (!lives || this.now !== pic) return;
    this.last = performance.now();
    requestAnimationFrame(this.frame);
    if (this.growth && !pic.closest('.rooms') && this.growth.level < TOP_LEVEL) {
      window.setTimeout(() => this.now === pic && this.grow(pic, TOP_LEVEL), 500);
    }
  }

  /** The still picture lies exactly as the living one on top of it, so nothing jumps when they change places. */
  private pose(pic: HTMLElement): void {
    const box = this.box(pic);
    const img = box?.querySelector('img');
    const upright = pic.querySelector('picture') && innerHeight > innerWidth;
    const picture = PICTURES.get(upright ? pic.dataset.life!.replace('-wide', '-tall') : pic.dataset.life!);
    if (!box || !img || !picture) return;
    const [sx, sy, x, y] = lay(upright ? 9 / 16 : 16 / 9, box.clientWidth / box.clientHeight, picture.focus);
    Object.assign(img.style, { inset: 'auto', maxWidth: 'none', width: `${100 / sx}%`, height: `${100 / sy}%`, left: `${(-x / sx) * 100}%`, top: `${(-y / sy) * 100}%` });
  }

  private frame = (now: number): void => {
    if (!this.now || !this.life?.shown) return;
    const ms = now - this.last;
    this.last = now;
    const dt = Math.min(0.05, ms / 1000);
    this.growth?.step(dt);
    this.life.draw(dt);
    this.life.keepUp(ms);
    requestAnimationFrame(this.frame);
  };

  private grow(pic: HTMLElement, level: number): void {
    this.growth?.build(level);
    this.levels.set(pic, level);
    this.sign(pic);
  }

  private landed(pic: HTMLElement, part: number): void {
    // Only somebody who pressed the button has asked for noise.
    if (!pic.dataset.loud) return;
    if (part) {
      play(part % 2 ? 'metal' : 'wood', { gain: 0.6, rate: 0.8 + part * 0.05 });
      navigator.vibrate?.(14);
    } else play('coin', { gain: 0.35 });
  }

  /** The level of the house, and the button that builds. */
  private tools(pic: HTMLElement): void {
    if (pic.querySelector('.grow')) return;
    const bar = document.createElement('div');
    bar.className = 'grow';
    bar.innerHTML = `<p class="grow__level"><span></span>${'<i></i>'.repeat(TOP_LEVEL)}</p><button type="button" class="btn btn--go" data-nav></button>`;
    this.box(pic)!.append(bar);
    bar.querySelector('button')!.addEventListener('click', () => {
      if (this.now !== pic || !this.growth || this.growth.busy) return;
      pic.dataset.loud = 'yes';
      const { level } = this.growth;
      if (level < TOP_LEVEL) this.grow(pic, level + 1);
      else {
        play('wall', { gain: 0.5 });
        this.growth.stand(1);
        this.life?.shake(0.8);
        this.levels.set(pic, 1);
        this.sign(pic);
      }
    });
    this.sign(pic);
  }

  private sign(pic: HTMLElement): void {
    const level = this.levels.get(pic) ?? 1;
    pic.querySelectorAll('.grow__level i').forEach((i, n) => i.classList.toggle('is-on', n < level));
    const word = pic.querySelector('.grow__level span');
    const button = pic.querySelector('.grow .btn');
    if (word) word.textContent = `Nivå ${level}`;
    if (button) button.textContent = level < TOP_LEVEL ? 'Bygg ut' : 'Riv och bygg om';
  }
}
