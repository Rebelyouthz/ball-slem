import { grades } from '../rpg/Grade';
import { anyChest, CHEST_KINDS } from '../rpg/catalog/ChestKinds';
import { sfx } from '../audio/AudioEngine';
import type { RewardShowcasePayload } from '../core/EventBus';
import { tr } from '../i18n';
import { drawGlow, glowSprite, rgba } from '../rendering/GlowSprites';
import { ChestShow } from './ceremony/ChestShow';
import { picture } from './ceremony/Pictures';
import { Ground, Treasure } from './ceremony/Treasure';
import { lootRow, num, statList } from './html';

const SPARKS = 64;
const F = 7; // x, y, vx, vy, life, size, white
/** Seconds after opening before a press may end it, so a shot from the game does not. */
const READY_AFTER = 0.42;
/** Seconds the treasure is left on the floor to be looked at. */
const LIE = 1.4;
/** What is money is thrown out in coins. Everything else is a find and gets the light to itself. */
const isMoney = (id: string): boolean => id.startsWith('cur_') && id !== 'cur_key' && id !== 'cur_xp';

/**
 * The full-screen moment for every chest, relic and new weapon. The chest falls in, rattles, and is
 * thrown open: the money bounces across the floor and flies into the counters, and a find rises into
 * the light above it. A press opens it at once, and the next one picks everything up and moves on.
 */
export class RewardCeremony {
  readonly el = document.getElementById('reward-showcase')!;
  private queue: RewardShowcasePayload[] = [];
  private payload: RewardShowcasePayload | null = null;
  private t = 0;
  private opened = false;
  private openT = 0;
  private leaving = false;
  private gathering = false;
  private chest = new ChestShow();
  private treasure = new Treasure();
  /** Per line of loot: how many pieces there are, how many have come home, and the text that counts. */
  private lines: { amount: number; of: number; in: number; el: HTMLElement; icon: HTMLElement }[] = [];
  private spots: { x: number; y: number }[] = [];
  private ground: Ground = { mouthX: 0, mouthY: 0, floor: 0, left: 0, right: 0, unit: 1 };
  private box = { x: 0, y: 0, w: 0, h: 0 };
  private sparks = new Float32Array(SPARKS * F);
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private w = 0;
  private h = 0;
  private dpr = 1;
  private calm = matchMedia('(prefers-reduced-motion: reduce)');

  constructor(private onClosed: () => void) {
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'reward__fx';
    this.ctx = this.canvas.getContext('2d')!;
    this.el.addEventListener('click', () => this.press());
    this.chest.onLand = () => this.shake(0.5 + this.chest.look.heavy);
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
    this.treasure.clear();
    this.el.classList.remove('show');
  }

  private present(p: RewardShowcasePayload): void {
    this.payload = p;
    this.t = 0;
    this.openT = 0;
    this.opened = false;
    this.leaving = false;
    this.gathering = false;
    this.sparks.fill(0);
    this.treasure.clear();
    const kind = p.chest && (p.kind ?? anyChest(p.chest));
    const box = kind ? CHEST_KINDS[kind] : null;
    const find = !isMoney(p.art) || !p.chest;
    if (find) picture(p.art);
    if (p.melt) picture(p.melt);
    this.met = false;
    this.el.style.setProperty('--accent', p.accentColor);
    this.el.className = `screen screen--over reward reward--${p.tier ?? 'standard'}${p.chest ? ' has-chest' : ''}`;
    this.el.innerHTML = `
      <div class="reward__rays"></div>
      <div class="reward__stage">
        <p class="reward__category">${p.category}</p>
        ${box ? `<p class="reward__kind">${p.category === box.name ? '' : `${box.name} `}<span class="grade-label" style="color:${grades[box.grade].color}">${grades[box.grade].label}</span></p>` : ''}
        <div class="reward__art"></div>
        <h2 class="reward__title">${p.title}</h2>
        ${p.subtitle ? `<p class="reward__sub">${p.subtitle}</p>` : ''}
        ${p.loot?.length ? lootRow(p.loot) : ''}
        ${p.stats.length ? `<div class="reward__stats plate">${statList(p.stats)}</div>` : ''}
        <button type="button" class="btn btn--go" id="btn-reward-ok"><span></span></button>
      </div>`;
    this.el.append(this.canvas);
    this.label();
    this.el.classList.add('show');
    this.resize();
    const rows = [...this.el.querySelectorAll<HTMLElement>('.lootrow li')];
    this.lines = rows.map((li, i) => ({ amount: p.loot![i].amount, of: 0, in: 0, el: li.querySelector('b')!, icon: li.querySelector('.art')! }));
    if (p.chest && !this.calm.matches) this.chest.start(p.chest, kind);
    else {
      if (p.chest) this.chest.start(p.chest, kind);
      this.open();
    }
  }

  private label(): void {
    const span = this.el.querySelector('#btn-reward-ok span');
    if (span) span.textContent = this.queue.length ? tr`Nästa (${this.queue.length} till)` : tr`Fortsätt`;
  }

  private open(): void {
    const p = this.payload!;
    this.opened = true;
    this.openT = 0;
    this.el.classList.add('is-open');
    sfx.playDopamineReward(p.tier ?? 'standard');
    if (p.loot?.length && p.chest) sfx.jingle('gold-rain', .4, .3);
    if (p.chest) this.chest.open();
    this.measure();
    if (this.calm.matches) return;
    if (p.chest && p.loot) {
      const per = this.treasure.throwOut(p.loot, p.tier === 'standard' ? 2 : p.tier === 'epic' ? 4 : 7);
      this.lines.forEach((l, i) => {
        l.of = per[i];
        if (l.of) l.el.textContent = '+0';
      });
      this.shake(1);
    }
    const n = p.tier === 'iconic' ? SPARKS : p.tier === 'epic' ? 46 : 26;
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * (p.chest ? 1.7 : 6);
      const v = 160 + Math.random() * 520;
      const o = i * F;
      this.sparks[o] = 0;
      this.sparks[o + 1] = 0;
      this.sparks[o + 2] = Math.cos(a) * v;
      this.sparks[o + 3] = Math.sin(a) * v;
      this.sparks[o + 4] = 0.6 + Math.random() * 0.9;
      this.sparks[o + 5] = 3 + Math.random() * 8;
      this.sparks[o + 6] = i % 3 === 0 ? 1 : 0;
    }
  }

  private shake(force: number): void {
    if (this.calm.matches) return;
    const y = 7 * force;
    this.el.querySelector('.reward__stage')?.animate(
      [{ translate: '0 0' }, { translate: `0 ${y}px` }, { translate: `0 ${-y * 0.45}px` }, { translate: `0 ${y * 0.2}px` }, { translate: '0 0' }],
      { duration: 260, easing: 'ease-out' }
    );
  }

  /** One more piece came home to its counter. */
  private arrived(i: number): void {
    const l = this.lines[i];
    if (!l) return;
    l.in++;
    const share = l.in / l.of;
    l.el.textContent = `+${num(Math.round(l.amount * share))}`;
    sfx.playCount(share);
    l.icon.animate([{ scale: 1.34 }, { scale: 1 }], { duration: 170, easing: 'ease-out' });
    if (l.in < l.of) return;
    l.el.parentElement!.classList.add('is-full');
    sfx.playGem();
  }

  /** A click, or confirm/back on keys and gamepad. */
  press(): void {
    if (!this.payload || this.t < 0.2 || this.leaving) return;
    if (!this.opened) {
      this.open();
      return;
    }
    if (this.openT < READY_AFTER) return;
    if (!this.treasure.busy) return this.next();
    // Nobody has to wait for the last coin.
    this.leaving = true;
    this.gathering = true;
    this.treasure.gather(true);
  }

  private next(): void {
    const next = this.queue.shift();
    this.payload = null;
    this.leaving = false;
    this.treasure.clear();
    if (next) {
      this.present(next);
      return;
    }
    this.el.classList.remove('show');
    this.onClosed();
  }

  private resize(): void {
    this.dpr = Math.min(devicePixelRatio || 1, 2);
    this.w = innerWidth;
    this.h = innerHeight;
    this.canvas.width = Math.round(this.w * this.dpr);
    this.canvas.height = Math.round(this.h * this.dpr);
    this.measure();
  }

  /** Where the picture box and the counters are. Asked once and not every frame, because it makes the page lay itself out. */
  private measure(): void {
    const r = this.el.querySelector('.reward__art')?.getBoundingClientRect();
    if (!r) return;
    this.box = { x: r.left + r.width / 2, y: r.top, w: r.width, h: r.height };
    this.spots = [...this.el.querySelectorAll('.lootrow .art')].map((a) => {
      const b = a.getBoundingClientRect();
      return { x: b.left + b.width / 2, y: b.top + b.height / 2 };
    });
    const size = this.chestSize;
    const mouth = this.chest.mouthAt(this.box.x, this.floor, size);
    this.ground = { mouthX: mouth.x, mouthY: mouth.y, floor: this.floor, left: Math.max(16, r.left - 40), right: Math.min(this.w - 16, r.right + (this.beside ? 0 : 40)), unit: size / 300 };
  }

  /** With a find above it the chest has to leave some room. */
  private get chestSize(): number {
    return Math.min(this.box.w * 0.92, this.box.h * (this.hasFind ? 0.8 : this.beside ? 0.92 : 1.12));
  }

  /** On a phone held sideways the text stands beside the chest instead of below it. Same rule as in the stylesheet. */
  private get beside(): boolean {
    return this.h <= 520 && this.w > this.h;
  }

  private get floor(): number {
    return this.box.y + this.box.h * (this.beside ? 0.91 : 0.97);
  }

  private get hasFind(): boolean {
    const p = this.payload;
    return !!p && (!isMoney(p.art) || !p.chest);
  }

  update(dt: number): void {
    const p = this.payload;
    if (!p) return;
    this.t += dt;
    const step = Math.min(dt, 0.034);
    if (p.chest) this.chest.update(step, this.chestSize);
    if (!this.opened && this.t >= this.chest.opensAt) this.open();
    if (this.opened) this.openT += dt;
    if (innerWidth !== this.w || innerHeight !== this.h) this.resize();
    if (this.opened) {
      if (!this.gathering && this.openT > LIE) {
        this.gathering = true;
        this.measure();
        this.treasure.gather(false);
      }
      this.treasure.update(step, this.ground, (i) => this.spots[i] ?? { x: this.w / 2, y: this.h }, (i) => this.arrived(i));
      if (this.leaving && !this.treasure.busy) {
        this.next();
        if (!this.payload) return;
      }
    }
    this.draw(dt, this.payload!);
  }

  private draw(dt: number, p: RewardShowcasePayload): void {
    const { ctx, box } = this;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.w, this.h);
    if (p.chest) this.chest.draw(ctx, box.x, this.floor, this.chestSize, p.accentColor);
    if (!this.opened) return;
    if (this.hasFind) this.drawFind(ctx, p);
    this.drawSparks(ctx, dt, p.accentColor);
    this.treasure.draw(ctx, this.ground, false);
    this.treasure.draw(ctx, this.ground, true);
  }

  private met = false;

  /** Two weapons rush at each other, crash, and stay stuck in a lump that glows and drips. */
  private drawMelt(ctx: CanvasRenderingContext2D, p: RewardShowcasePayload): void {
    const { box } = this, calm = this.calm.matches;
    const MEET = 0.62, t = calm ? 9 : this.openT, run = Math.min(1, t / MEET), after = Math.max(0, t - MEET);
    const size = Math.min(box.w * 0.72, box.h * 0.8), y = box.y + box.h * 0.5 + (calm ? 0 : Math.sin(t * 1.9) * size * 0.02);
    const gone = 1 - run ** 3, kick = calm ? 0 : Math.exp(-after * 7) * Math.sin(after * 38) * size * 0.05;
    if (run >= 1 && !this.met) {
      this.met = true;
      if (!calm) {
        sfx.sound('anvil', 400, 1);
        sfx.sound('weld', 400, 0.8);
        this.shake(2.4);
      }
    }
    const heat = run < 1 ? 0 : 0.55 + 0.45 * Math.exp(-after * 1.6) + (calm ? 0 : Math.sin(t * 4) * 0.06);
    ctx.globalCompositeOperation = 'lighter';
    drawGlow(ctx, p.accentColor, box.x, y, size * (0.5 + heat * 0.6), 0.25 + heat * 0.55);
    if (after > 0 && after < 0.7 && !calm) {
      const k = after / 0.7;
      ctx.strokeStyle = rgba('#ffffff', (1 - k) ** 2);
      ctx.lineWidth = 12 * (1 - k) + 1;
      ctx.beginPath();
      ctx.arc(box.x, y, size * (0.1 + k * 1.5), 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.imageSmoothingQuality = 'high';
    for (const side of [1, -1]) {
      const pic = picture(side < 0 ? p.art : p.melt!);
      if (!pic) continue;
      const k = (size * 0.74) / Math.max(pic.width, pic.height);
      ctx.save();
      ctx.translate(box.x + side * (size * 0.19 + gone * box.w * 0.9) + kick * side, y - side * size * 0.03);
      ctx.rotate(side * (0.2 + gone * 1.5));
      ctx.scale(-side, 1);
      ctx.drawImage(pic, (-pic.width * k) / 2, (-pic.height * k) / 2, pic.width * k, pic.height * k);
      ctx.restore();
    }
    if (run < 1) return;
    // The weld between them, white hot at first.
    ctx.globalCompositeOperation = 'lighter';
    drawGlow(ctx, p.accentColor, box.x, y, size * 0.3 * (0.8 + heat * 0.4), 0.9);
    drawGlow(ctx, '#ffffff', box.x, y, size * (0.08 + Math.exp(-after * 3) * 0.5), 0.9);
    if (!calm) {
      for (let i = 0; i < 3; i++) {
        const k = (t * 0.55 + i * 0.37) % 1;
        drawGlow(ctx, p.accentColor, box.x + (i - 1) * size * 0.07, y + size * (0.08 + k * k * 0.5), size * 0.055 * (1 - k * 0.5), 1 - k);
      }
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  /** The find comes up out of the light, and hangs there. */
  private drawFind(ctx: CanvasRenderingContext2D, p: RewardShowcasePayload): void {
    if (p.melt) return this.drawMelt(ctx, p);
    const { box, ground } = this;
    const size = Math.min(box.w * 0.8, box.h * (p.chest ? 0.54 : 0.86));
    const t = this.calm.matches ? 1 : Math.min(1, Math.max(0, (this.openT - (p.chest ? 0.08 : 0)) / 0.62));
    if (t <= 0) return;
    const out = 1 - t;
    const rise = 1 + 2.1 * (t - 1) ** 3 + 1.1 * (t - 1) ** 2;
    const hang = box.y + (p.chest ? size * 0.46 : box.h * 0.5) + (this.calm.matches ? 0 : Math.sin(this.openT * 1.9) * size * 0.025);
    const from = p.chest ? ground.mouthY : hang;
    const y = from + (hang - from) * rise;
    const s = size * (0.25 + 0.75 * rise);
    ctx.globalCompositeOperation = 'lighter';
    drawGlow(ctx, p.accentColor, box.x, y, s * (0.95 + 0.04 * Math.sin(this.openT * 2.3)), 0.75);
    // A ring runs out from it as it appears.
    if (this.openT < 0.7 && !this.calm.matches) {
      const k = this.openT / 0.7;
      ctx.strokeStyle = rgba(p.accentColor, (1 - k) ** 2);
      ctx.lineWidth = 9 * (1 - k) + 1;
      ctx.beginPath();
      ctx.arc(box.x, y, size * (0.25 + k * 1.4), 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalCompositeOperation = 'source-over';
    const pic = picture(p.art);
    if (!pic) return;
    const k = s / Math.max(pic.width, pic.height);
    drawGlow(ctx, '#000000', box.x, y + s * 0.1, s * 0.5, 0.5);
    ctx.save();
    ctx.translate(box.x, y);
    ctx.rotate(out * out * -1.4 + (this.calm.matches ? 0 : Math.sin(this.openT * 1.3) * 0.035));
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(pic, (-pic.width * k) / 2, (-pic.height * k) / 2, pic.width * k, pic.height * k);
    ctx.restore();
  }

  private drawSparks(ctx: CanvasRenderingContext2D, dt: number, color: string): void {
    const x = this.payload!.chest ? this.ground.mouthX : this.box.x;
    const y = this.payload!.chest ? this.ground.mouthY : this.box.y + this.box.h / 2;
    const glow = glowSprite(color);
    const white = glowSprite('#ffffff');
    const s = this.sparks;
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < SPARKS; i++) {
      const o = i * F;
      if (s[o + 4] <= 0) continue;
      s[o + 4] -= dt;
      s[o + 3] += 620 * dt;
      s[o] += s[o + 2] * dt;
      s[o + 1] += s[o + 3] * dt;
      ctx.globalAlpha = Math.max(0, Math.min(1, s[o + 4] * 1.8));
      const size = s[o + 5];
      ctx.drawImage(s[o + 6] ? white : glow, x + s[o] - size, y + s[o + 1] - size, size * 2, size * 2);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }
}
