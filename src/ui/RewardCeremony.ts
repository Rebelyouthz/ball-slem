import { sfx } from '../audio/AudioEngine';
import type { RewardShowcasePayload } from '../core/EventBus';
import { glowSprite, rgba } from '../rendering/GlowSprites';
import { art, chestArt } from './Art';
import { lootRow, statList } from './html';

const SPARKS = 90;
const F = 7; // x, y, vx, vy, life, size, white
const OPEN_AT = 0.62;
const READY_AFTER = 0.42;

/**
 * The full-screen moment for every chest, relic and new weapon. A closed chest shakes, bursts
 * open and lets the find rise out of it. Pressing a button skips ahead, pressing again closes.
 */
export class RewardCeremony {
  readonly el = document.getElementById('reward-showcase')!;
  private queue: RewardShowcasePayload[] = [];
  private payload: RewardShowcasePayload | null = null;
  private t = 0;
  private opened = false;
  private openT = 0;
  private sparks = new Float32Array(SPARKS * F);
  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private w = 0;
  private h = 0;
  private dpr = 1;
  private calm = matchMedia('(prefers-reduced-motion: reduce)');

  constructor(private onClosed: () => void) {
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'reward__fx';
    this.ctx = this.canvas.getContext('2d')!;
    this.el.addEventListener('click', () => this.press());
  }

  get isOpen(): boolean {
    return this.payload !== null;
  }

  show(p: RewardShowcasePayload): void {
    if (this.payload) {
      this.queue.push(p);
      this.label();
      return;
    }
    this.present(p);
  }

  /** Forget everything, for a new run. */
  clear(): void {
    this.queue.length = 0;
    this.payload = null;
    this.el.classList.remove('show');
  }

  private present(p: RewardShowcasePayload): void {
    this.payload = p;
    this.t = 0;
    this.openT = 0;
    this.opened = !p.chest;
    this.sparks.fill(0);
    this.el.style.setProperty('--accent', p.accentColor);
    this.el.className = `screen screen--over reward reward--${p.tier ?? 'standard'}${p.chest ? ' has-chest' : ''}`;
    this.el.innerHTML = `
      <div class="reward__stage">
        <p class="reward__category">${p.category}</p>
        <div class="reward__art">
          ${p.chest ? `<span class="reward__chest reward__chest--shut">${chestArt(p.chest)}</span><span class="reward__chest reward__chest--open">${chestArt(p.chest, true)}</span>` : ''}
          <span class="reward__item">${art(p.art)}</span>
        </div>
        <h2 class="reward__title">${p.title}</h2>
        ${p.subtitle ? `<p class="reward__sub">${p.subtitle}</p>` : ''}
        ${p.loot?.length ? lootRow(p.loot) : ''}
        ${p.stats.length ? `<div class="reward__stats plate">${statList(p.stats)}</div>` : ''}
        <button type="button" class="btn btn--go" id="btn-reward-ok"><span></span></button>
      </div>`;
    this.el.prepend(this.canvas!);
    this.label();
    this.el.classList.add('show');
    this.resize();
    if (this.opened) this.open();
    else sfx.playUiMove();
  }

  private label(): void {
    const span = this.el.querySelector('#btn-reward-ok span');
    if (span) span.textContent = this.queue.length ? `Nästa (${this.queue.length} till)` : 'Fortsätt';
  }

  private open(): void {
    const p = this.payload!;
    this.opened = true;
    this.openT = 0;
    this.el.classList.add('is-open');
    sfx.playDopamineReward(p.tier ?? 'standard');
    if (this.calm.matches) return;
    const n = p.tier === 'iconic' ? SPARKS : p.tier === 'epic' ? 60 : 36;
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.7;
      const v = 160 + Math.random() * 460;
      const o = i * F;
      this.sparks[o] = 0;
      this.sparks[o + 1] = 0;
      this.sparks[o + 2] = Math.cos(a) * v;
      this.sparks[o + 3] = Math.sin(a) * v;
      this.sparks[o + 4] = 0.7 + Math.random() * 0.9;
      this.sparks[o + 5] = 5 + Math.random() * 12;
      this.sparks[o + 6] = i % 4 === 0 ? 1 : 0;
    }
  }

  /** A click, or confirm/back on keys and gamepad. */
  press(): void {
    if (!this.payload || this.t < 0.2) return;
    if (!this.opened) {
      this.open();
      return;
    }
    if (this.openT < READY_AFTER) return;
    const next = this.queue.shift();
    this.payload = null;
    if (next) {
      this.present(next);
      return;
    }
    this.el.classList.remove('show');
    this.onClosed();
  }

  private resize(): void {
    this.dpr = Math.min(devicePixelRatio || 1, 1.5);
    this.w = innerWidth;
    this.h = innerHeight;
    this.canvas!.width = Math.round(this.w * this.dpr);
    this.canvas!.height = Math.round(this.h * this.dpr);
  }

  update(dt: number): void {
    const p = this.payload;
    if (!p) return;
    this.t += dt;
    if (!this.opened && this.t >= OPEN_AT) this.open();
    if (this.opened) this.openT += dt;
    if (innerWidth !== this.w || innerHeight !== this.h) this.resize();
    this.draw(dt, p.accentColor);
  }

  private draw(dt: number, color: string): void {
    const ctx = this.ctx!;
    const artEl = this.el.querySelector('.reward__art');
    if (!artEl) return;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.w, this.h);
    if (!this.opened) return;
    const r = artEl.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    const grow = Math.min(1, this.openT / 0.5);
    const reach = Math.hypot(this.w, this.h) * 0.42 * (1 - (1 - grow) ** 3);
    ctx.globalCompositeOperation = 'lighter';

    // Slow rays of light behind the find.
    const spin = this.calm.matches ? 0 : this.openT * 0.16;
    const rays = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(1, reach));
    rays.addColorStop(0, rgba(color, 0.4));
    rays.addColorStop(1, rgba(color, 0));
    ctx.fillStyle = rays;
    ctx.beginPath();
    for (let i = 0; i < 12; i++) {
      const a = spin + (i / 12) * Math.PI * 2;
      const half = 0.07 + (i % 3) * 0.028;
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(a - half) * reach, cy + Math.sin(a - half) * reach);
      ctx.lineTo(cx + Math.cos(a + half) * reach, cy + Math.sin(a + half) * reach);
    }
    ctx.fill();
    const glow = glowSprite(color);
    const gs = r.width * (1.9 + Math.sin(this.openT * 2) * 0.06) * grow;
    ctx.globalAlpha = 0.75;
    ctx.drawImage(glow, cx - gs / 2, cy - gs / 2, gs, gs);

    // Shock ring at the moment it opens.
    if (this.openT < 0.55 && !this.calm.matches) {
      const k = this.openT / 0.55;
      ctx.globalAlpha = (1 - k) ** 2;
      ctx.strokeStyle = color;
      ctx.lineWidth = 10 * (1 - k) + 1;
      ctx.beginPath();
      ctx.arc(cx, cy, r.width * (0.3 + k * 1.5), 0, Math.PI * 2);
      ctx.stroke();
    }

    const white = glowSprite('#ffffff');
    for (let i = 0; i < SPARKS; i++) {
      const o = i * F;
      const s = this.sparks;
      if (s[o + 4] <= 0) continue;
      s[o + 4] -= dt;
      s[o + 3] += 620 * dt;
      s[o] += s[o + 2] * dt;
      s[o + 1] += s[o + 3] * dt;
      ctx.globalAlpha = Math.max(0, Math.min(1, s[o + 4] * 1.8));
      const size = s[o + 5];
      ctx.drawImage(s[o + 6] ? white : glow, cx + s[o] - size, cy + s[o + 1] - size, size * 2, size * 2);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }
}
