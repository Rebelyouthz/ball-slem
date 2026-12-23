import dropSound from '../assets/brand/drop-1.mp3';
import splatSound from '../assets/brand/drop-2.mp3';
import identSound from '../assets/brand/ident.mp3';
import { saveStore } from '../rpg/SaveStore';

/** Where paint gathers under the letters, in shares of the logo, and whether it is gold or blood. */
const DRIPS = [
  [0.13, 0.794, 1], [0.24, 0.821, 0], [0.35, 0.823, 1], [0.68, 0.811, 0], [0.79, 0.957, 1], [0.9, 0.769, 0],
] as const;
const PAINT = [
  { deep: '#7d0f0b', body: '#c5231c', shine: '#ff8f7c' },
  { deep: '#8a5a12', body: '#dba538', shine: '#fff0b8' },
] as const;

/** Seconds from the start. The logo lands with the first hit of the music. */
const LAND = 1.1;
const DROP_SOUNDS = [2.1, 2.83, 3.56] as const;
const WIPE = 4.5;
const WIPE_TIME = 1.15;
const GRAVITY = 2300;

interface Drop {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  paint: number;
  /** Splashes do not splash again. */
  small: boolean;
}

/**
 * TTGames before the game. The logo falls in and drips gold and blood, and then green slime runs down
 * over it and takes it along, so the start screen is what is left.
 */
export class Ident {
  private root = document.getElementById('ident')!;
  private logo = this.root.querySelector<HTMLElement>('.ident__logo')!;
  private canvas = this.root.querySelector('canvas')!;
  private ctx = this.canvas.getContext('2d')!;
  private sounds = [identSound, dropSound, splatSound].map((url) => new Audio(url));
  private drops: Drop[] = [];
  /** Seconds each drip has gathered since the last one let go. */
  private hang = DRIPS.map((_, i) => -0.5 * ((i * 5) % 6) * 0.45);
  private box = { x: 0, y: 0, w: 0, h: 0 };
  private w = 0;
  private h = 0;
  private t = 0;
  private wipe = -1;
  private landed = false;
  private heard = 0;
  private covered = false;
  private calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  private held = true;

  /** `ready` is called while the slime covers everything, `done` when the last of it is gone. */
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
    const picture = this.logo.querySelector('img')!;
    await Promise.race([picture.decode().catch(() => {}), new Promise((r) => setTimeout(r, 2500))]);
    if (this.wipe >= 0) return;
    this.root.classList.add('is-on');
    this.resize();
    addEventListener('resize', this.resize);
    this.sound(0, 0.49);
    let last = performance.now();
    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (this.step(dt)) requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }

  private sound(i: number, volume: number): void {
    const { musicVolume, effectsVolume } = saveStore.data.settings;
    const el = this.sounds[i];
    el.volume = volume * (i ? effectsVolume : Math.max(musicVolume, effectsVolume));
    el.currentTime = 0;
    // Browsers keep quiet until somebody has touched the page. The picture does not need the sound.
    el.play().catch(() => {});
  }

  private onKey = (e: KeyboardEvent): void => {
    e.stopImmediatePropagation();
    if (e.key === 'Tab' || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault();
    this.skip();
  };

  private skip = (): void => {
    if (this.wipe >= 0) return;
    this.t = Math.max(this.t, WIPE);
  };

  private resize = (): void => {
    const k = Math.min(2, devicePixelRatio || 1);
    this.w = innerWidth;
    this.h = innerHeight;
    this.canvas.width = Math.round(this.w * k);
    this.canvas.height = Math.round(this.h * k);
    this.ctx.setTransform(k, 0, 0, k, 0, 0);
    // Where it ends up, whatever the fall is doing right now.
    this.box = { x: this.logo.offsetLeft, y: this.logo.offsetTop, w: this.logo.offsetWidth, h: this.logo.offsetHeight };
  };

  private step(dt: number): boolean {
    this.t += dt;
    const { t, ctx } = this;
    this.pad();
    if (!this.landed && t >= LAND && this.wipe < 0) this.land();
    while (this.heard < DROP_SOUNDS.length && t >= DROP_SOUNDS[this.heard] && this.wipe < 0) {
      this.sound(1 + (this.heard % 2), this.heard % 2 ? 0.41 : 0.72);
      this.heard++;
    }
    ctx.clearRect(0, 0, this.w, this.h);
    if (!this.covered) {
      if (this.landed && !this.calm) this.gather(dt);
      this.fall(dt);
    }
    if (this.wipe < 0 && t >= (this.calm ? 1.6 : WIPE)) this.wipe = 0;
    if (this.wipe >= 0) {
      this.wipe += dt / WIPE_TIME;
      this.pour();
      if (this.wipe >= 1) {
        this.end();
        return false;
      }
    }
    return true;
  }

  /** Any button on a pad skips too, once the ones held from before have been let go. */
  private pad(): void {
    const down = navigator.getGamepads?.().some((g) => g?.buttons.some((b) => b.pressed)) ?? false;
    if (down && !this.held) this.skip();
    this.held = down;
  }

  private land(): void {
    this.landed = true;
    if (this.calm) return;
    const { box } = this;
    const size = box.w / 1000;
    for (let i = 0; i < 46; i++) {
      const x = Math.random();
      this.drops.push({
        x: box.x + box.w * (0.08 + x * 0.84), y: box.y + box.h * (0.7 + Math.random() * 0.2),
        vx: (x - 0.5) * 1500 * size + (Math.random() - 0.5) * 320, vy: -(260 + Math.random() * 760) * Math.sqrt(size),
        r: (4 + Math.random() ** 2 * 15) * size, paint: i % 2, small: true,
      });
    }
  }

  /** Paint swells under a letter until it is too heavy to hold on. */
  private gather(dt: number): void {
    const { box, ctx } = this;
    const size = box.w / 1000;
    DRIPS.forEach(([dx, dy, paint], i) => {
      const k = (this.hang[i] += dt / 1.15);
      if (k <= 0) return;
      const x = box.x + dx * box.w;
      const y = box.y + dy * box.h;
      const r = (5 + (i % 3) * 2.4) * size;
      const sag = r * (0.4 + 3.6 * Math.min(1, k) ** 3);
      const c = PAINT[paint];
      ctx.fillStyle = c.body;
      ctx.beginPath();
      ctx.moveTo(x - r * 0.9, y - r);
      ctx.bezierCurveTo(x - r * 0.5, y + sag * 0.4, x - r * k, y + sag - r, x - r * k * 0.92, y + sag);
      ctx.arc(x, y + sag, r * Math.min(1, k) * 0.92, Math.PI, 0, true);
      ctx.bezierCurveTo(x + r * k, y + sag - r, x + r * 0.5, y + sag * 0.4, x + r * 0.9, y - r);
      ctx.fill();
      this.gleam(x, y + sag, r * k, c.shine);
      if (k < 1) return;
      this.hang[i] = -0.25 - Math.random() * 0.9;
      this.drops.push({ x, y: y + sag, vx: 0, vy: 40, r, paint, small: false });
    });
  }

  private gleam(x: number, y: number, r: number, color: string): void {
    const { ctx } = this;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(x - r * 0.3, y - r * 0.32, r * 0.2, r * 0.34, 0.5, 0, Math.PI * 2);
    ctx.fill();
  }

  private fall(dt: number): void {
    const { ctx, drops } = this;
    for (let i = drops.length - 1; i >= 0; i--) {
      const d = drops[i];
      d.vy += GRAVITY * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      if (d.y > this.h - 3) {
        drops[i] = drops[drops.length - 1];
        drops.pop();
        if (d.small) continue;
        for (let n = 0; n < 7; n++) {
          drops.push({ x: d.x, y: this.h - 6, vx: (n - 3) * 62 + (Math.random() - 0.5) * 60, vy: -190 - Math.random() * 280, r: d.r * (0.2 + Math.random() * 0.28), paint: d.paint, small: true });
        }
        continue;
      }
      // Falling drops are drawn out along the way they go.
      const speed = Math.hypot(d.vx, d.vy);
      const long = 1 + Math.min(1.5, speed / 900);
      const c = PAINT[d.paint];
      ctx.save();
      ctx.translate(d.x, d.y);
      ctx.rotate(Math.atan2(d.vy, d.vx) - Math.PI / 2);
      ctx.fillStyle = c.deep;
      ctx.beginPath();
      ctx.moveTo(0, -d.r * (1 + long));
      ctx.quadraticCurveTo(d.r * 0.9, -d.r * 0.5, d.r, 0);
      ctx.arc(0, 0, d.r, 0, Math.PI);
      ctx.quadraticCurveTo(-d.r * 0.9, -d.r * 0.5, 0, -d.r * (1 + long));
      ctx.fill();
      ctx.fillStyle = c.body;
      ctx.beginPath();
      ctx.arc(0, 0, d.r * 0.82, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      if (d.r > 3) this.gleam(d.x, d.y, d.r, c.shine);
    }
  }

  /** An edge of slime: a slow swell with fingers that run ahead of it. */
  private edge(x: number, y: number, seed: number, long: number): number {
    const u = x / this.w;
    const n = Math.max(5, Math.round(this.w / 130));
    const finger = Math.sin(u * n * Math.PI + seed) ** 2 * (0.45 + 0.55 * Math.sin(u * 5.3 + seed * 3));
    return y + Math.sin(u * 4.1 + seed) * 26 + Math.max(0, finger) * long;
  }

  private pour(): void {
    const { ctx, w, h } = this;
    const k = this.wipe;
    const long = h * 0.24;
    // The front reaches the bottom halfway, and the back lets go right after.
    const front = -long + (h + long * 1.7) * Math.min(1, k / 0.52) ** 1.35;
    const back = -long * 1.4 + (h + long * 2.6) * Math.max(0, (k - 0.5) / 0.5) ** 1.5;
    if (!this.covered && k >= 0.52) {
      this.covered = true;
      this.root.classList.add('is-gone');
      this.ready();
    }
    const body = ctx.createLinearGradient(0, back, 0, Math.max(back + 1, front));
    body.addColorStop(0, '#0c6b45');
    body.addColorStop(0.5, '#1fcf82');
    body.addColorStop(1, '#7dffc6');
    ctx.beginPath();
    for (let x = 0; x <= w; x += 8) ctx.lineTo(x, this.edge(x, back, 1.3, long * 0.8));
    for (let x = w; x >= -8; x -= 8) ctx.lineTo(x, this.edge(x, front, 0.4, long));
    ctx.closePath();
    ctx.fillStyle = body;
    ctx.fill();
    // Light along the wet edge, and bubbles that come along.
    ctx.lineWidth = Math.max(3, w * 0.004);
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(232,255,244,0.85)';
    ctx.beginPath();
    for (let x = 0; x <= w + 8; x += 8) ctx.lineTo(x, this.edge(x, front, 0.4, long) - ctx.lineWidth * 1.6);
    ctx.stroke();
    for (let i = 0; i < 26; i++) {
      const x = ((i * 0.618) % 1) * w;
      const y = back + long + ((i * 0.377 + k * 0.5) % 1) * Math.max(0, front - back - long);
      const r = (4 + (i % 5) * 4) * Math.min(1.4, w / 900 + 0.4);
      ctx.fillStyle = 'rgba(224,255,240,0.16)';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      this.gleam(x, y, r, 'rgba(255,255,255,0.7)');
    }
  }

  private end(): void {
    removeEventListener('keydown', this.onKey, true);
    removeEventListener('resize', this.resize);
    for (const s of this.sounds) {
      s.pause();
      s.removeAttribute('src');
    }
    this.root.remove();
    this.done();
  }
}
