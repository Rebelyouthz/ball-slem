import { artUrl } from '../assets/artFiles';
import { sfx } from '../audio/AudioEngine';
import { tr } from '../i18n';
import { LivingPicture, lay } from '../rendering/living/LivingPicture';
import { COVERS, type CoverPicture } from '../rendering/living/pictures';
import { saveStore } from '../rpg/SaveStore';
import { logoImg } from './Logo';

const LAST = 'abyssal_cover';
/** Seconds: how long the cracks are seen at least, how long somebody can hold on to them, and how long the pieces fall. */
const HOLD = 0.17;
const GRIP = 2.4;
const FALL = 1.05;
const FADE = 0.4;

/**
 * The front page of the game: a painting that lives behind glass. A press cracks the glass and letting go breaks it,
 * and the start screen is what stands behind. The logo glides from the one to the other.
 */
export class Cover {
  private root = document.createElement('button');
  private still = new Image();
  private cover = Cover.turn();
  private picture!: CoverPicture;
  private calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  private life = this.calm ? null : LivingPicture.get();
  /** The rest of the page, which nobody can reach until the glass is gone. */
  private behind: HTMLElement[] = [];
  private before = document.activeElement as HTMLElement | null;
  private phase: 'waits' | 'open' | 'cracked' | 'falls' | 'gone' = 'waits';
  private t = 0;
  private last = 0;
  private held = true;
  private letGo = false;

  /** The one that hangs in front of the game right now. */
  private static up: Cover | null = null;

  /** `done` is called when the last piece is out of sight. */
  constructor(private done: () => void = () => {}) {
    const { root, still } = this;
    Cover.up = this;
    root.id = 'cover';
    root.type = 'button';
    root.innerHTML = `<span class="cover__logo">${logoImg()}</span><span class="cover__go">${tr`Tryck för att börja`}</span>`;
    still.className = 'cover__still';
    still.alt = '';
    still.draggable = false;
    root.prepend(still);
    document.body.append(root);
    this.pose();
    this.life?.warm(this.picture);
    void sfx.prepare('more/glass-creak-1');
    void sfx.prepare('more/glass-break-1');
    for (const el of document.body.children) {
      if (el instanceof HTMLElement && el !== root && el.id !== 'ident' && !el.inert) {
        el.inert = true;
        this.behind.push(el);
      }
    }
    // In line right after the logo and before the game, so a press here never presses something in there as well.
    addEventListener('keydown', this.onKey, true);
    addEventListener('keyup', this.onKeyUp, true);
    addEventListener('resize', this.pose);
    root.addEventListener('pointermove', (e) => this.life?.point((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1));
    root.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (e.button) return;
      this.life?.point((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1);
      this.crack((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1);
    });
    for (const up of ['pointerup', 'pointercancel'] as const) root.addEventListener(up, this.release);
    // A screen reader presses without a finger.
    root.addEventListener('click', () => {
      this.crack(0, 0);
      this.release();
    });
  }

  /** `fresh` is a real start, not a page that only changed language. */
  static wanted(fresh: boolean): boolean {
    return location.search.includes('cover') || (fresh && saveStore.data.settings.cover !== 'off');
  }

  /** They take turns, unless somebody has picked one. */
  private static turn(): (typeof COVERS)[number] {
    const asked = new URLSearchParams(location.search).get('cover') || saveStore.data.settings.cover;
    const picked = COVERS.find((c) => c.name === asked);
    if (picked) return picked;
    const n = (Number(localStorage.getItem(LAST) ?? -1) + 1) % COVERS.length || 0;
    localStorage.setItem(LAST, String(n));
    return COVERS[n];
  }

  /** True as long as nothing behind it can be seen, or should hear a button. */
  static get covers(): boolean {
    return !!Cover.up?.whole;
  }

  private get whole(): boolean {
    return this.phase === 'waits' || this.phase === 'open' || this.phase === 'cracked';
  }

  /** Seconds since it was unveiled. */
  get age(): number {
    return this.phase === 'open' ? this.t : 0;
  }

  /** The logo is out of the way. */
  reveal(): void {
    if (this.phase !== 'waits') return;
    this.phase = 'open';
    this.root.classList.add('is-open');
    this.root.focus({ preventScroll: true });
    this.last = performance.now();
    requestAnimationFrame(this.frame);
  }

  /** The painting that fits the way the screen is held, laid out exactly as the living one lies on top of it. */
  private pose = (): void => {
    const { root, still, cover, life } = this;
    const next = innerWidth > innerHeight ? cover.wide : cover.tall;
    if (next !== this.picture) {
      this.picture = next;
      still.src = artUrl(next.id);
      if (life && this.whole) void life.show(next, root);
    }
    const shape = next === cover.wide ? 16 / 9 : 9 / 16;
    const [sx, sy, x, y] = lay(shape, innerWidth / innerHeight, next.focus);
    Object.assign(still.style, { width: `${100 / sx}%`, height: `${100 / sy}%`, left: `${(-x / sx) * 100}%`, top: `${(-y / sy) * 100}%` });
    [...next.logo, next.go ?? 0.5].forEach((v, i) => root.style.setProperty(['--x', '--y', '--w', '--go'][i], String(v)));
  };

  private frame = (now: number): void => {
    const ms = now - this.last;
    this.last = now;
    const dt = Math.min(0.05, ms / 1000);
    // A slow phone may drop pictures, but nobody should have to wait longer for it.
    this.t += Math.min(0.25, ms / 1000);
    this.pad();
    this.life?.draw(dt);
    this.life?.keepUp(ms);
    if (this.phase === 'cracked' && ((this.letGo && this.t >= HOLD) || this.t > GRIP)) this.fall();
    if (this.phase === 'falls' && this.t > (this.life?.shown ? FALL : FADE)) return this.end();
    requestAnimationFrame(this.frame);
  };

  private onKey = (e: KeyboardEvent): void => {
    if (this.phase === 'falls') return;
    e.stopImmediatePropagation();
    if (e.key === 'Tab' || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault();
    if (!e.repeat) this.crack(...this.logoSpot());
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    if (this.phase === 'falls') return;
    e.stopImmediatePropagation();
    e.preventDefault();
    this.release();
  };

  /** Without a finger the blow lands beside the logo, a little different every time. */
  private logoSpot(): [number, number] {
    return [Math.random() * 0.7 - 0.35, Math.random() * 0.5 - 0.25];
  }

  private pad(): void {
    const pads = navigator.getGamepads?.() ?? [];
    const down = pads.some((g) => g?.buttons.some((b) => b.pressed));
    for (const g of pads) {
      const [x = 0, y = 0] = g?.axes ?? [];
      if (Math.hypot(x, y) > 0.25) this.life?.point(x, y);
    }
    if (down && !this.held) this.crack(...this.logoSpot());
    if (!down && this.held) this.release();
    this.held = down;
  }

  private crack(x: number, y: number): void {
    if (this.phase !== 'open') return;
    this.phase = 'cracked';
    this.t = 0;
    this.letGo = false;
    this.root.classList.add('is-cracked');
    this.life?.crack(x, y);
    sfx.init();
    sfx.playGlass('creak', x);
    if (saveStore.data.settings.hapticsEnabled) navigator.vibrate?.(12);
  }

  private release = (): void => {
    if (this.phase !== 'cracked') return;
    // Phones only let a page sound once the finger has left the glass.
    sfx.init();
    this.letGo = true;
  };

  private fall(): void {
    this.phase = 'falls';
    this.t = 0;
    const lives = !!this.life?.shown;
    this.root.classList.add('is-broken');
    this.root.classList.toggle('is-calm', !lives);
    for (const el of this.behind) el.inert = false;
    this.before?.focus({ preventScroll: true });
    if (saveStore.data.settings.hapticsEnabled) navigator.vibrate?.([20, 30, 45]);
    if (!lives) return;
    this.still.remove();
    this.life?.burst();
    sfx.playGlass('break', 0);
    this.fly();
  }

  /** The logo goes to its place on the start screen, and the menu comes in after it. */
  private fly(): void {
    const logo = this.root.querySelector<HTMLElement>('.cover__logo')!;
    const home = document.querySelector<HTMLElement>('#title-screen.show .title-menu .logo');
    const to = home?.querySelector('img')?.getBoundingClientRect();
    if (!home || !to?.width) {
      logo.animate({ opacity: 0, scale: 1.4 }, { duration: 260, fill: 'forwards' });
      return;
    }
    const from = logo.getBoundingClientRect();
    home.style.visibility = 'hidden';
    const move = `${to.x + to.width / 2 - from.x - from.width / 2}px, ${to.y + to.height / 2 - from.y - from.height / 2}px`;
    const land = logo.animate(
      [{ transform: 'none' }, { transform: `scale(1.12)`, offset: 0.18, easing: 'cubic-bezier(.6,0,.2,1)' }, { transform: `translate(${move}) scale(${to.width / from.width})` }],
      { duration: 640, fill: 'forwards', easing: 'ease-out' },
    );
    land.onfinish = land.oncancel = () => {
      home.style.visibility = '';
      logo.style.visibility = 'hidden';
    };
    [...home.parentElement!.children].filter((el) => el !== home).forEach((el, i) => {
      el.animate({ opacity: [0, 1], translate: ['-2rem 0', '0 0'] }, { duration: 420, delay: 260 + i * 70, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'backwards' });
    });
  }

  private end(): void {
    this.phase = 'gone';
    Cover.up = null;
    removeEventListener('keydown', this.onKey, true);
    removeEventListener('keyup', this.onKeyUp, true);
    removeEventListener('resize', this.pose);
    this.life?.hide(this.root);
    this.root.remove();
    this.done();
  }
}
