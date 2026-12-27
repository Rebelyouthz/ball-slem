import { artUrl } from '../../assets/artFiles';
import { sfx, type Song } from '../../audio/AudioEngine';
import type { SoundName } from '../../audio/SoundBank';
import { tr } from '../../i18n';
import { lay, LivingPicture, type Camera } from '../../rendering/living/LivingPicture';
import { saveStore } from '../../rpg/SaveStore';
import { Glass } from './Glass';
import { LENGTH, SHOTS, SPOKEN, type Limb, type Shot, type Stage } from './shots';

const WIDE: Camera = { x: 0.5, y: 0.5, zoom: 1 };
const LEAVE = 0.7;

const soft = (k: number): number => k * k * (3 - 2 * k);
const PACE = [(k: number) => k, soft, (k: number) => k * k * k] as const;

/**
 * The night shaft 9 broke. A film without a film: living paintings, a camera that goes into them, slime on the glass
 * and the same voices as in the rest of the game, all of it made on the spot in whichever language is on.
 */
export class Film implements Stage {
  /** Only one at a time. True from the first knock until the last of it has faded. */
  static on = false;

  private root = document.createElement('div');
  private frameBox!: HTMLElement;
  private still = new Image();
  private dark!: HTMLElement;
  private light!: HTMLElement;
  private sub!: HTMLElement;
  private card!: HTMLElement;
  private bill!: HTMLElement;
  private life = LivingPicture.get();
  private glass = new Glass();
  private calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  private behind: HTMLElement[] = [];
  private before = document.activeElement as HTMLElement | null;
  private shot = -1;
  private t = 0;
  private done = 0;
  private shown: Shot['pic'] = null;
  private jolt = 0;
  private bright = 0;
  private said = -1;
  private leaving = -1;
  private last = 0;
  private held = true;

  constructor(private finished: () => void) {
    Film.on = true;
    const { root } = this;
    root.id = 'film';
    root.setAttribute('role', 'region');
    root.setAttribute('aria-label', tr`Film: Natten då Schakt 9 brast`);
    root.innerHTML = `
      <div class="film__frame"><div class="film__dark"></div><div class="film__light"></div><ul class="film__bill" aria-hidden="true"></ul></div>
      <p class="film__card"></p>
      <p class="film__sub" aria-live="polite"></p>
      <button type="button" class="film__skip">${tr`Hoppa över`}</button>`;
    const find = (c: string) => root.querySelector<HTMLElement>(`.film__${c}`)!;
    this.frameBox = find('frame');
    this.dark = find('dark');
    this.light = find('light');
    this.sub = find('sub');
    this.card = find('card');
    this.bill = find('bill');
    this.still.className = 'film__still';
    this.still.alt = '';
    this.frameBox.prepend(this.still);
    this.glass.canvas.className = 'film__glass';
    this.dark.before(this.glass.canvas);
    document.body.append(root);
    for (const el of document.body.children) {
      if (el instanceof HTMLElement && el !== root && !el.inert) {
        el.inert = true;
        this.behind.push(el);
      }
    }
    const skip = find('skip');
    skip.onclick = () => this.leave();
    skip.focus({ preventScroll: true });
    addEventListener('keydown', this.onKey, true);
    addEventListener('keyup', this.onKey, true);
    document.addEventListener('visibilitychange', this.onHide);

    sfx.init();
    sfx.taken = true;
    sfx.setMusic([], true);
    sfx.ambience(undefined);
    sfx.want('work', 'world', 'gore', 'death', 'vex', 'school', 'boss', 'cart', 'move', 'prize');
    sfx.warmFilm(SPOKEN.slice(0, 4));
    this.glass.warm();
    if (this.life) this.life.keep = 4;
    const first = SHOTS.find((s) => s.pic)?.pic;
    if (first) this.life?.warm(first);

    if (import.meta.env.DEV && location.search.includes('film=still')) {
      Object.assign(window, { __film: { to: (t: number) => this.to(t), length: LENGTH } });
      return;
    }
    if (import.meta.env.DEV) {
      let from = Number(new URLSearchParams(location.search).get('film')) || 0;
      while (from > 0 && this.shot + 2 < SHOTS.length) from -= SHOTS[++this.shot].secs;
    }
    // The very first thing is a sound in the dark.
    void sfx.ready('work', 1.6).then(() => {
      this.last = performance.now();
      requestAnimationFrame(this.frame);
    });
  }

  /** Everybody gets to see it once. After that it is in the archive. */
  static get wanted(): boolean {
    return !saveStore.data.filmSeen && !(import.meta.env.DEV && navigator.webdriver && !location.search.includes('film'));
  }

  private frame = (now: number): void => {
    const ms = now - this.last;
    this.last = now;
    const dt = Math.min(0.1, ms / 1000);
    if (this.held !== this.padDown()) {
      this.held = !this.held;
      if (this.held) this.leave();
    }
    if (!document.hidden) this.step(dt);
    this.life?.keepUp(ms);
    if (Film.on) requestAnimationFrame(this.frame);
  };

  private padDown(): boolean {
    for (const g of navigator.getGamepads?.() ?? []) if (g?.buttons.some((b) => b.pressed)) return true;
    return false;
  }

  /** For looking at a single moment. */
  private async to(at: number): Promise<void> {
    let left = at;
    for (let i = 0; i < SHOTS.length && left > 0; i++) {
      const s = SHOTS[i];
      if (left > s.secs) {
        left -= s.secs;
        continue;
      }
      this.glass.clear();
      this.shot = i - 1;
      this.enter();
      if (s.pic) await this.life?.show(s.pic, this.frameBox);
      this.t = Math.max(0, left - 0.5);
      while (this.t < left - 1e-6) this.step(Math.min(0.1, left - this.t));
      return;
    }
  }

  private step(dt: number): void {
    if (this.leaving >= 0) {
      this.leaving += dt;
      this.root.style.opacity = String(Math.max(0, 1 - this.leaving / LEAVE));
      if (this.leaving >= LEAVE) return this.end();
    }
    this.t += dt;
    if (this.shot < 0 || this.t >= SHOTS[this.shot].secs) {
      const over = this.shot < 0 ? 0 : this.t - SHOTS[this.shot].secs;
      if (this.shot + 1 >= SHOTS.length) {
        // It stays on the last picture while everything fades.
        if (this.leaving < 0) this.leave();
        this.t = SHOTS[this.shot].secs;
      } else {
        this.enter();
        this.t = over;
      }
    }
    const shot = SHOTS[this.shot];
    const on = shot.on ?? [];
    while (this.done < on.length && on[this.done][0] <= this.t) on[this.done++][1](this);
    this.talk(shot);
    this.look(shot, dt);
  }

  /** The cues of a shot are written down in any order. They are played in the right one. */
  private enter(): void {
    const shot = SHOTS[++this.shot];
    (shot.on as [number, unknown][] | undefined)?.sort((a, b) => a[0] - b[0]);
    this.t = 0;
    this.done = 0;
    this.said = -2;
    this.card.textContent = shot.card ?? '';
    this.card.classList.toggle('is-on', !!shot.card);
    if (shot.pic !== this.shown) {
      this.shown = shot.pic;
      if (this.life) {
        this.life.asleep = 0;
        this.life.camera = shot.from ?? WIDE;
      }
      this.still.hidden = !shot.pic;
      if (shot.pic) {
        this.still.src = artUrl(shot.pic.id);
        void this.life?.show(shot.pic, this.frameBox);
      } else this.life?.hide(this.frameBox);
      this.bill.replaceChildren();
    }
    // The next two paintings and what is said over them.
    const next = SHOTS.slice(this.shot + 1).filter((s) => s.pic && s.pic !== shot.pic);
    if (next[0]?.pic) this.life?.warm(next[0].pic);
    sfx.warmFilm(SHOTS.slice(this.shot, this.shot + 4).flatMap((s) => s.lines ?? []).map((l) => l.n));
  }

  private talk(shot: Shot): void {
    const lines = shot.lines ?? [];
    let now = -1;
    lines.forEach((l, i) => {
      if (this.t >= l.at) now = i;
    });
    if (now === this.said) return;
    this.said = now;
    const l = lines[now];
    this.sub.innerHTML = l ? `<b>${l.who}</b> <span>${l.text}</span>` : '';
    this.sub.classList.toggle('is-on', !!l);
    if (l) void sfx.film(l.n, l.far);
  }

  private look(shot: Shot, dt: number): void {
    const { life, frameBox, t } = this;
    const k = Math.min(1, t / shot.secs);
    const e = PACE[shot.pace ?? 1](k);
    const a = shot.from ?? WIDE;
    const b = shot.to ?? a;
    const zoom = a.zoom * (b.zoom / a.zoom) ** e;
    const cam = { x: a.x + (b.x - a.x) * e, y: a.y + (b.y - a.y) * e, zoom };
    this.jolt *= Math.exp(-dt * 5.5);
    if (!this.calm && this.jolt > 0.01) {
      const s = performance.now() / 1000;
      cam.x += (Math.sin(s * 71) + Math.sin(s * 43)) * 0.011 * this.jolt;
      cam.y += (Math.cos(s * 67) + Math.sin(s * 37)) * 0.016 * this.jolt;
      cam.zoom *= 1 + 0.05 * this.jolt;
    }
    const w = frameBox.clientWidth;
    const h = frameBox.clientHeight;
    if (life && shot.pic) {
      life.camera = cam;
      life.draw(dt);
    }
    // Until the living one is there, and where the graphics chip cannot do it, the painting itself moves the same way.
    if (shot.pic && !life?.shown) {
      const [fx, fy] = lay(16 / 9, w / Math.max(1, h), [0.5, 0.5]);
      const [sx, sy] = [fx / cam.zoom, fy / cam.zoom];
      const place = (f: number, s: number) => Math.max(0, Math.min(1 - s, f - s / 2));
      const [x, y] = [place(cam.x, sx), place(cam.y, sy)];
      Object.assign(this.still.style, { width: `${100 / sx}%`, height: `${100 / sy}%`, left: `${(-x / sx) * 100}%`, top: `${(-y / sy) * 100}%` });
    }
    this.glass.draw(dt, w, h);
    const [up, down] = shot.fade ?? [0, 0];
    const gloom = shot.pic ? Math.max(up ? 1 - t / up : 0, down ? 1 - (shot.secs - t) / down : 0) : 1;
    this.dark.style.opacity = String(soft(Math.max(0, Math.min(1, gloom))));
    this.bright *= Math.exp(-dt * 7);
    this.light.style.opacity = this.bright < 0.01 ? '0' : String(this.bright * (this.calm ? 0.25 : 1));
  }

  // ------------------------------------------------------------- What a shot asks for
  sound(name: SoundName, level = 0.6, rate = 1): void {
    sfx.sound(name, undefined, level, rate, 0.02, 'impact');
  }

  music(song: Song | null, atOnce = false): void {
    if (song) sfx.setMusic([song], atOnce);
    else {
      sfx.setMusic([]);
      sfx.hush(0.5);
    }
  }

  shake(power: number): void {
    this.jolt = Math.max(this.jolt, power);
    this.life?.shake(power);
    if (power > 0.6 && saveStore.data.settings.hapticsEnabled) navigator.vibrate?.(Math.round(power * 40));
  }

  flash(color: string, power = 1): void {
    this.light.style.background = color;
    this.bright = power;
  }

  splat(n: number, x?: number, y?: number): void {
    this.glass.splat(n, x, y);
  }

  limb(id: Limb, x: number, y: number): void {
    this.glass.limb(id, x, y);
  }

  blade(): void {
    this.glass.cut();
    this.sound('surgery-saw', 0.9, 1.3);
  }

  lost(what: string): void {
    if (!this.bill.childElementCount) this.bill.innerHTML = `<li><b>${tr`Borttappat`}</b></li>`;
    const li = document.createElement('li');
    li.textContent = what;
    this.bill.append(li);
  }

  crack(): void {
    if (!this.calm) this.life?.crack(-0.12, 0.1);
  }

  burst(): void {
    if (!this.calm) this.life?.burst();
    this.still.hidden = true;
  }

  eyes(shut: number): void {
    if (this.life) this.life.asleep = shut;
  }

  // ------------------------------------------------------------- Out of it
  private onKey = (e: KeyboardEvent): void => {
    e.stopImmediatePropagation();
    if (e.key === 'Tab' || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault();
    if (e.type === 'keydown' && !e.repeat && ['Escape', 'Enter', ' '].includes(e.key)) this.leave();
  };

  private onHide = (): void => {
    if (document.hidden) sfx.stopLine();
    this.last = performance.now();
  };

  private leave(): void {
    if (this.leaving >= 0) return;
    this.leaving = 0;
    sfx.stopLine();
    if (!saveStore.data.filmSeen) {
      saveStore.data.filmSeen = true;
      saveStore.saveSoon();
    }
    for (const el of this.behind) el.inert = false;
    this.root.style.pointerEvents = 'none';
    sfx.taken = false;
    this.finished();
  }

  private end(): void {
    Film.on = false;
    removeEventListener('keydown', this.onKey, true);
    removeEventListener('keyup', this.onKey, true);
    document.removeEventListener('visibilitychange', this.onHide);
    if (this.life) {
      this.life.camera = null;
      this.life.asleep = 0;
      this.life.keep = 2;
      this.life.hide(this.frameBox);
    }
    this.root.remove();
    if (this.before?.isConnected) this.before.focus({ preventScroll: true });
  }
}
