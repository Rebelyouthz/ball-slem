const identSound = './audio/ident.mp3';
import reliefUrl from '../assets/brand/ttgames-relief.avif';
import { saveStore } from '../rpg/SaveStore';
import { artUrl } from '../assets/artFiles';
import { SlimeActor } from '../rendering/SlimeActor';
import type { Mood } from '../rendering/vex/Face';
import { CUE } from './ident/Act';
import { Show } from './ident/Show';
import { Stage } from './ident/Stage';

/** More pixels than this cost more than they show. */
const MOST_PIXELS = 3.4e6;
/** Milliseconds for a picture, on average, before the resolution goes down a step. */
const TOO_SLOW = 23;
/** The still version for whoever wants less motion: how long it stays, and the moment it shows. */
const STILL = { stays: 1.7, at: 2.28 } as const;
/** Pixels across the picture of Vex. */
const VEX_PIXELS = 384;
const FADE = 0.45;

const soon = <T>(p: Promise<T>, ms: number): Promise<T | null> =>
  Promise.race([p.catch(() => null), new Promise<null>((r) => setTimeout(() => r(null), ms))]);

/**
 * TTGames before the game. Glowing pieces fly in from every direction and are welded together by one blow and some
 * lightning. Then Vex comes bouncing, sees it, and jumps. It cracks, the slime glues it, it spins, and it falls on
 * top of him. The slime from that rises over everything, the name of the game pushes out of it, and it swells and bursts.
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
  private vex = new SlimeActor();
  private picture = document.createElement('canvas');
  private mood: Mood | null = null;
  private name = new Image();
  /** When the name began to come out of the slime. */
  private named = Infinity;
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
    this.name.src = artUrl('logo') ?? '';
    const named = soon(this.name.decode().then(() => true), 3500);
    const [seen, shaped] = await Promise.all([soon(painting.decode().then(() => true), 3500), soon(relief.decode().then(() => true), 3500)]);
    if (this.over) return;
    if (seen) this.stage = Stage.make(this.canvas, painting, shaped ? relief : null);
    void named.then((ok) => ok && this.stage?.title(this.name));
    this.undress();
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
    if (this.t >= CUE.slime) return;
    this.t = CUE.slime;
    this.show.cut();
    if (!this.sound.paused) this.sound.currentTime = CUE.slime;
  };

  /** The Vex of the intro has nothing in his hands and is always green, whatever has been bought since. */
  private undress(): void {
    const { state } = this.vex;
    this.vex.sync();
    Object.assign(state, { species: 'vex01', skin: undefined, bare: true, evolutionTier: 0, portrait: true });
    this.picture.width = this.picture.height = VEX_PIXELS;
  }

  private act(dt: number): void {
    const { act } = this.show.look;
    if (!act.seen || !this.stage) return;
    const { vex, picture } = this;
    if (act.mood !== this.mood) vex.feel((this.mood = act.mood), 60);
    // Up at the logo while he is thinking, and otherwise where he is going.
    vex.lookAt(this.t < CUE.leap && this.t > CUE.stop ? 60 : 90, this.t < CUE.leap && this.t > CUE.stop ? -70 : 0);
    vex.update(dt);
    const ctx = picture.getContext('2d')!;
    ctx.clearRect(0, 0, VEX_PIXELS, VEX_PIXELS);
    vex.draw(ctx, VEX_PIXELS / 2, VEX_PIXELS * 0.97, VEX_PIXELS / 58);
    this.stage.dress(picture);
  }

  /** The name comes out of the slime in the middle of everything. When the curtain goes up it flies to its place on the page behind. */
  private spell(): void {
    const { stage, name } = this;
    if (!stage || !this.opened || !name.naturalWidth) return;
    if (this.named === Infinity) this.named = this.t;
    const since = this.t - this.named;
    const push = Math.min(1, since / 0.3);
    stage.name.up = push * push * (3 - 2 * push) * (1 + Math.exp(-since * 6) * Math.sin(since * 22) * 0.35);
    stage.name.on = Math.max(0, Math.min(1, (since - 0.2) / 0.36));
    const w = Math.min(innerWidth * 0.86, innerHeight * 1.25);
    // A breath in when the paint lands, and a small swing while it stands there.
    const pop = since > 0.2 ? 1 + Math.exp(-(since - 0.2) * 7) * Math.cos((since - 0.2) * 19) * 0.12 : 1.12;
    const big = { w: w * pop, h: (w * pop * name.naturalHeight) / name.naturalWidth };
    const from = { x: (innerWidth - big.w) / 2, y: innerHeight * 0.47 - big.h / 2, ...big };
    const home = Ident.home();
    const k = home ? Math.max(0, Math.min(1, (this.t - CUE.lift - 0.06) / (CUE.end - CUE.lift - 0.14))) : 0;
    const go = k * k * (3 - 2 * k);
    for (const side of ['x', 'y', 'w', 'h'] as const) stage.name[side] = from[side] + ((home?.[side] ?? 0) - from[side]) * go;
  }

  /** Where the page has the name: on the front page, or on the start screen where there is none. */
  private static home(): { x: number; y: number; w: number; h: number } | null {
    const at = (document.querySelector('#cover .cover__logo img') ?? document.querySelector('#title-screen.show .title-menu .logo img'))?.getBoundingClientRect();
    return at?.width ? { x: at.x, y: at.y, w: at.width, h: at.height } : null;
  }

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
    if (!this.sound.paused && this.t < CUE.end && Math.abs(late) < 0.6) this.t += late * 0.12;
    if (this.calm || !this.stage) return this.fade();
    const more = this.show.step(Math.max(0, this.t - this.show.t));
    this.act(dt);
    if (this.t >= CUE.cover) this.open();
    this.spell();
    this.draw();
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
    while (this.show.t < to) {
      this.t = Math.min(to, this.show.t + 1 / 90 + 1e-4);
      const dt = this.t - this.show.t;
      this.show.step(dt);
      this.act(dt);
      if (this.t >= CUE.cover) this.open();
      this.spell();
    }
  }

  private film(t: number): void {
    this.rewind(t);
    this.draw();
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
    // The page keeps its own name back until this one has landed on the very same spot.
    if (this.stage && !this.calm) document.documentElement.classList.add('is-naming');
    this.root.classList.add('is-gone');
    this.ready();
  }

  private end(): void {
    this.over = true;
    document.documentElement.classList.replace('is-naming', 'was-named');
    removeEventListener('keydown', this.onKey, true);
    removeEventListener('resize', this.resize);
    this.sound.pause();
    this.sound.removeAttribute('src');
    this.stage?.dispose();
    this.root.remove();
    this.done();
  }
}
