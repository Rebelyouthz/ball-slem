import identSound from '../assets/brand/ident.mp3';
import reliefUrl from '../assets/brand/ttgames-relief.avif';
import { saveStore } from '../rpg/SaveStore';
import { CUE, Show } from './ident/Show';
import { Stage } from './ident/Stage';

/** More pixels than this cost more than they show. */
const MOST_PIXELS = 3.4e6;
/** Milliseconds for a picture, on average, before the resolution goes down a step. */
const TOO_SLOW = 23;
/** The still version for whoever wants less motion: how long it stays, and the moment it shows. */
const STILL = { stays: 1.7, at: 3.3 } as const;
const FADE = 0.45;

const soon = <T>(p: Promise<T>, ms: number): Promise<T | null> =>
  Promise.race([p.catch(() => null), new Promise<null>((r) => setTimeout(() => r(null), ms))]);

/**
 * TTGames before the game. The logo is drawn in fire, comes in like a hammer and cools from white hot to
 * gold, and then green slime runs down over it and takes it along, so the start screen is what is left.
 */
export class Ident {
  private root = document.getElementById('ident')!;
  private logo = this.root.querySelector<HTMLElement>('.ident__logo')!;
  private canvas = this.root.querySelector('canvas')!;
  private sound = new Audio(identSound);
  private show = new Show();
  private stage: Stage | null = null;
  private calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  private density = 1;
  private t = 0;
  /** 0 to 1 while the slime runs down. Below 0 before that. */
  private slime = -1;
  private opened = false;
  private over = false;
  private held = true;
  private slow = { frames: 0, ms: 0 };

  /** `ready` is called while nothing of the page can be seen, `done` when the last of the intro is gone. */
  constructor(private ready: () => void, private done: () => void) {}

  /** Tests and a page that only changed language go straight to the game. */
  static wanted(): boolean {
    if (sessionStorage.getItem('abyssal_no_ident')) {
      sessionStorage.removeItem('abyssal_no_ident');
      return false;
    }
    return !(import.meta.env.DEV && navigator.webdriver && !location.search.includes('ident'));
  }

  static remove(): void {
    document.getElementById('ident')?.remove();
  }

  async play(): Promise<void> {
    // The first in line, so a press that skips the logo does not press something in the game as well.
    addEventListener('keydown', this.onKey, true);
    this.root.addEventListener('pointerdown', this.skip);
    this.sound.preload = 'auto';
    const painting = this.logo.querySelector('img')!;
    const relief = new Image();
    relief.src = reliefUrl;
    const [seen, shaped] = await Promise.all([soon(painting.decode().then(() => true), 3500), soon(relief.decode().then(() => true), 3500)]);
    if (this.over) return;
    if (seen) this.stage = Stage.make(this.canvas, painting, shaped ? relief : null);
    this.root.classList.add(this.stage ? 'is-lit' : 'is-flat');
    if (this.calm) this.rewind(STILL.at);
    this.resize();
    addEventListener('resize', this.resize);
    this.hear();
    if (import.meta.env.DEV && location.search.includes('ident=film')) {
      Object.assign(window, { __ident: { to: (t: number) => this.film(t) } });
      return;
    }
    let last = performance.now();
    const frame = (now: number) => {
      const ms = now - last;
      last = now;
      if (!this.step(Math.min(0.05, ms / 1000))) return;
      this.keepUp(ms);
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }

  private hear(): void {
    if (this.calm) return;
    const { musicVolume, effectsVolume } = saveStore.data.settings;
    this.sound.volume = saveStore.data.settings.soundOn ? 0.8 * Math.max(musicVolume, effectsVolume) : 0;
    // Browsers keep quiet until somebody has touched the page. The picture does not need the sound.
    this.sound.play().catch(() => {});
  }

  private onKey = (e: KeyboardEvent): void => {
    e.stopImmediatePropagation();
    if (e.key === 'Tab' || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault();
    this.skip();
  };

  private skip = (): void => {
    this.t = Math.max(this.t, CUE.slime);
  };

  private resize = (): void => {
    const w = innerWidth;
    const h = innerHeight;
    const { offsetLeft: x, offsetTop: y, offsetWidth, offsetHeight } = this.logo;
    this.show.resize(w, h, { x, y, w: offsetWidth, h: offsetHeight });
    this.density = Math.min(devicePixelRatio || 1, 3, Math.sqrt(MOST_PIXELS / (w * h)));
    this.stage?.resize(w, h, this.density);
    if (this.calm) this.draw();
  };

  /** A phone that cannot keep up gets fewer pixels, not fewer pictures. */
  private keepUp(ms: number): void {
    const { slow } = this;
    // The first pictures wait for the shaders, and a page in the background waits for everything.
    if (++slow.frames <= 6 || ms > 400) return;
    slow.ms += ms;
    if (slow.frames < 26) return;
    if (slow.ms / 20 > TOO_SLOW && this.density > 0.8) {
      this.density *= 0.74;
      this.stage?.resize(innerWidth, innerHeight, this.density);
    }
    slow.frames = 6;
    slow.ms = 0;
  }

  private step(dt: number): boolean {
    this.pad();
    this.t += dt;
    // The eye forgives a skipped picture, but not a blow that is heard at the wrong time.
    const late = this.sound.currentTime - this.t;
    if (!this.sound.paused && this.t < CUE.slime && Math.abs(late) < 0.4) this.t += late * 0.12;
    if (this.calm || !this.stage) return this.fade();
    if (this.t >= CUE.slime) this.slime = (this.t - CUE.slime) / (CUE.end - CUE.slime);
    const more = this.show.step(Math.max(0, this.t - this.show.t), this.slime);
    this.draw();
    if (this.slime >= 0.52) this.open();
    if (!more) this.end();
    return more;
  }

  private draw(): void {
    const { show } = this;
    this.stage?.draw(show.look, show.specks, show.count);
  }

  /** Without slime: it stands there, and then it lets the start screen through. */
  private fade(): boolean {
    const stays = this.calm ? STILL.stays : 2.6;
    if (this.t < Math.min(stays, CUE.slime)) return true;
    if (this.t < CUE.slime) this.t = CUE.slime;
    this.open();
    this.root.style.opacity = `${Math.max(0, 1 - (this.t - CUE.slime) / FADE)}`;
    if (this.t < CUE.slime + FADE) return true;
    this.end();
    return false;
  }

  /** Straight to a moment, in steps small enough for everything that falls. */
  private rewind(to: number): void {
    while (this.show.t < to) this.show.step(Math.min(1 / 90, to - this.show.t + 1e-4), to > CUE.slime ? (this.show.t - CUE.slime) / (CUE.end - CUE.slime) : -1);
  }

  private film(t: number): void {
    this.rewind(t);
    this.draw();
    if (t >= CUE.slime + 0.55 * (CUE.end - CUE.slime)) this.open();
  }

  /** Any button on a pad skips too, once the ones held from before have been let go. */
  private pad(): void {
    const down = navigator.getGamepads?.().some((g) => g?.buttons.some((b) => b.pressed)) ?? false;
    if (down && !this.held) this.skip();
    this.held = down;
  }

  private open(): void {
    if (this.opened) return;
    this.opened = true;
    this.root.classList.add('is-gone');
    this.ready();
  }

  private end(): void {
    this.over = true;
    removeEventListener('keydown', this.onKey, true);
    removeEventListener('resize', this.resize);
    this.sound.pause();
    this.sound.removeAttribute('src');
    this.stage?.dispose();
    this.root.remove();
    this.done();
  }
}
