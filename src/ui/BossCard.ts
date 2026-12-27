import { sfx } from '../audio/AudioEngine';
import type { SoundName } from '../audio/SoundBank';
import { tr } from '../i18n';
import { input } from '../input/InputManager';
import { BOSS_LIGHT, drawBossLive } from '../rendering/world/BossArt';
import { rgba } from '../rendering/GlowSprites';

/** What nobody says about them out loud. */
const GOSSIP: readonly string[] = [
  tr`Har inte fått borra på nio år. Det märks.`,
  tr`Tål inte drag. Tål inte någon annan heller.`,
  tr`Har soppa i magen. Den är från i tisdags.`,
  tr`Löser allt med hammare. Hade vänner förut.`,
  tr`Sjunger falskt, men med full övertygelse.`,
  tr`Sjukanmälde sig en gång. Avslog det själv.`,
];

/** Seconds: the lamps go out, it comes, the sign falls, somebody says something stupid, and then it is over. */
const DARK = 0;
const COMES = 1.2;
const SIGN = 2.0;
const JOKE = 2.62;
const END = 4.5;
/** The second time there is no need for the lamps. */
const AGAIN = COMES - 0.35;
/** How long into its own sound the bang is. */
const BANG = 0.95;
const LAMPS = 5;
const LINES = 54;
const DUST = 60;

const { sin, cos, PI, min, max, exp, random } = Math;
const clamp = (v: number) => max(0, min(1, v));
const out = (v: number) => 1 - (1 - clamp(v)) ** 3;

/**
 * The entrance of a boss. The dive stands still behind it, so nobody is hit while they look.
 * One canvas for light, dust and the boss itself, which is the living one from the game, and text on top.
 */
export class BossCard {
  private readonly el = document.createElement('div');
  private readonly canvas = document.createElement('canvas');
  private readonly ctx = this.canvas.getContext('2d')!;
  private readonly sign = document.createElement('div');
  private readonly calm = matchMedia('(prefers-reduced-motion: reduce)');
  private readonly dust = Array.from({ length: DUST }, () => ({ x: 0, y: 0, vx: 0, vy: 0, life: 0, size: 0 }));
  private readonly rays = Array.from({ length: LINES }, (_, i) => ({ a: ((i + random() * 0.7) / LINES) * PI * 2, w: 0.004 + random() * 0.014, r: 0.42 + random() * 0.4 }));
  private readonly met = new Set<number>();
  private tier = 0;
  private t = -1;
  private shake = 0;
  onDone: () => void = () => {};

  constructor() {
    this.el.id = 'boss-card';
    this.el.setAttribute('role', 'status');
    this.sign.className = 'boss-card__sign';
    this.el.append(this.canvas, this.sign);
    document.body.append(this.el);
    this.el.addEventListener('pointerdown', () => this.skip());
  }

  get open(): boolean {
    return this.t >= 0;
  }

  /** The game behind cannot be seen, so it does not have to be drawn. */
  get covers(): boolean {
    return this.t > 0.6 && this.t < END - 0.2;
  }

  show(tier: number, name: string): void {
    this.tier = min(5, tier);
    const known = this.met.has(tier);
    this.met.add(tier);
    this.t = known ? AGAIN : DARK;
    this.shake = 0;
    for (const d of this.dust) d.life = 0;
    this.el.style.setProperty('--boss', BOSS_LIGHT[this.tier]);
    this.sign.innerHTML = `<i></i><i></i><div class="boss-card__board"><b>${name}</b></div><p>${GOSSIP[this.tier]}</p>`;
    this.sign.className = 'boss-card__sign';
    this.el.classList.add('show');
    sfx.hush(END);
    sfx.wantBoss(this.tier);
    if (!known) sfx.sound('boss-dark', undefined, 0.8, 1, 1, 'impact');
    sfx.sound('boss-boom', undefined, 1.2, 1, 1, 'impact', max(0, COMES - BANG - this.t));
  }

  clear(): void {
    this.t = -1;
    this.el.classList.remove('show');
  }

  private skip(): void {
    if (this.t > 0.35 && this.t < END - 0.3) this.t = END - 0.3;
  }

  update(dt: number): void {
    if (!this.open) return;
    if (input.consumePress('menuConfirm') || input.consumePress('jump') || input.consumePress('pause') || input.consumePress('menuBack')) this.skip();
    const before = this.t;
    this.t += min(dt, 0.05);
    const at = (s: number) => before < s && this.t >= s && this.t < END - 0.29;
    if (at(COMES)) {
      this.shake = 1;
      this.throwDust(0.5, 0.62, 1);
      sfx.boss(this.tier, 'roar', 600);
      input.rumble(1, 1, 420);
    }
    if (at(SIGN)) {
      this.shake = 0.8;
      this.sign.classList.add('is-down');
      this.throwDust(0.5, 0.8, 0.8);
      sfx.sound('boss-name', undefined, 1.1, 1, 1, 'impact');
      input.rumble(0.8, 0.5, 200);
    }
    if (at(JOKE)) {
      this.sign.classList.add('is-told');
      sfx.sound(`boss-silly-${this.tier}` as SoundName, undefined, 0.95, 1, 1, 'impact');
    }
    this.shake *= exp(-dt * 4.2);
    for (const d of this.dust) {
      if (d.life <= 0) continue;
      d.life -= dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.vx *= 1 - min(1, dt * 1.6);
      d.vy += dt * 0.5;
    }
    this.draw();
    if (this.t < END) return;
    this.t = -1;
    this.el.classList.remove('show');
    sfx.hush(0);
    sfx.sound('boss-bar', undefined, 0.5, 1.5, 1, 'sfx');
    this.onDone();
  }

  private throwDust(x: number, y: number, force: number): void {
    for (const d of this.dust) {
      const a = random() * PI * 2;
      const v = (0.15 + random() * 0.75) * force;
      d.x = x + (random() - 0.5) * 0.3;
      d.y = y;
      d.vx = cos(a) * v;
      d.vy = -Math.abs(sin(a)) * v * 0.7;
      d.life = 0.6 + random() * 1.1;
      d.size = 0.003 + random() * 0.011;
    }
  }

  private draw(): void {
    const { canvas, ctx, t, tier } = this;
    const dpr = min(devicePixelRatio || 1, 1.5);
    const w = Math.round(innerWidth * dpr);
    const h = Math.round(innerHeight * dpr);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const color = BOSS_LIGHT[tier];
    const calm = this.calm.matches;
    const here = t >= COMES;
    const age = t - COMES;
    const leave = clamp((t - (END - 0.3)) / 0.3);
    const jolt = calm ? 0 : this.shake;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, w, h);
    ctx.globalAlpha = 1 - leave;
    this.el.style.setProperty('--gone', `${leave}`);

    // Every lamp in the hall goes out, from the edges in.
    if (!here) {
      for (let i = 0; i < LAMPS; i++) {
        const off = clamp((t - i * 0.15) / 0.07);
        ctx.fillStyle = `rgba(2,3,6,${0.985 * off})`;
        const x = (i % 2 ? LAMPS - 1 - (i >> 1) : i >> 1) * (w / LAMPS);
        ctx.fillRect(Math.floor(x), 0, Math.ceil(w / LAMPS) + 1, h);
        if (off <= 0 || off >= 1) continue;
        ctx.fillStyle = `rgba(255,244,214,${0.7 * (1 - off)})`;
        ctx.fillRect(Math.floor(x), 0, Math.ceil(w / LAMPS), h);
      }
      // Something in there is breathing.
      const near = clamp((t - 0.78) / 0.42);
      const g = ctx.createRadialGradient(w / 2, h * 0.44, 0, w / 2, h * 0.44, w * 0.12 * (0.4 + near));
      g.addColorStop(0, rgba(color, 0.5 * near * near));
      g.addColorStop(1, rgba(color, 0));
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      return;
    }

    const upright = h > w;
    const cx = w / 2 + (random() - 0.5) * jolt * w * 0.05;
    const cy = h * (upright ? 0.4 : 0.42) + (random() - 0.5) * jolt * h * 0.06;
    const hall = ctx.createRadialGradient(cx, cy, 0, cx, cy, max(w, h) * 0.72);
    hall.addColorStop(0, rgba(color, 0.62));
    hall.addColorStop(0.3, rgba(color, 0.2));
    hall.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = '#04060a';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = hall;
    ctx.fillRect(0, 0, w, h);

    // Light thrown out from behind it, slowly turning.
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(calm ? 0 : age * 0.09);
    ctx.fillStyle = rgba(color, 0.17 + 0.3 * exp(-age * 3));
    const far = Math.hypot(w, h);
    for (const r of this.rays) {
      const from = far * r.r * (0.36 + 0.5 * exp(-age * 5));
      ctx.beginPath();
      ctx.moveTo(cos(r.a) * from, sin(r.a) * from);
      ctx.lineTo(cos(r.a - r.w) * far, sin(r.a - r.w) * far);
      ctx.lineTo(cos(r.a + r.w) * far, sin(r.a + r.w) * far);
      ctx.fill();
    }
    ctx.restore();

    // The boss: in from far too close, then it stands there and is itself.
    const come = out(age / 0.42);
    const size = (min(w / 250, h / (upright ? 420 : 300)) * (2.3 - 1.3 * come)) * (1 + 0.02 * sin(t * 2.2)) * (1 + clamp((t - SIGN) / 2.4) * 0.07);
    const stupid = clamp((t - JOKE) / 0.2) * exp(-max(0, t - JOKE - 0.5) * 2.4);
    ctx.save();
    ctx.translate(cx, cy + leave * -h * 0.1);
    ctx.scale(size, size);
    // Its own shadow on the wall.
    ctx.save();
    ctx.globalAlpha *= 0.34;
    ctx.fillStyle = '#000';
    ctx.beginPath();
    ctx.ellipse(0, 86, 104, 13, 0, 0, PI * 2);
    ctx.fill();
    ctx.restore();
    drawBossLive(ctx, tier, t, {
      shake: calm ? 0 : jolt * 12, loads: age < 0.9, arm: 0.25 + 0.6 * exp(-age * 2) * Math.abs(sin(age * 9)),
      tilt: stupid * 0.16 * (calm ? 0 : 1) + sin(t * 1.7) * 0.02, squash: 0.5 * exp(-age * 5) + stupid * 0.12,
    });
    ctx.restore();

    ctx.fillStyle = '#e8d9bd';
    for (const d of this.dust) {
      if (d.life <= 0) continue;
      ctx.globalAlpha = min(1, d.life) * 0.6 * (1 - leave);
      ctx.beginPath();
      ctx.arc(d.x * w, d.y * h, d.size * min(w, h), 0, PI * 2);
      ctx.fill();
    }
    // Dark at the edges, and the white of the bang.
    ctx.globalAlpha = 1 - leave;
    const edge = ctx.createRadialGradient(w / 2, h / 2, min(w, h) * 0.34, w / 2, h / 2, max(w, h) * 0.66);
    edge.addColorStop(0, 'rgba(0,0,0,0)');
    edge.addColorStop(1, 'rgba(0,0,0,0.86)');
    ctx.fillStyle = edge;
    ctx.fillRect(0, 0, w, h);
    const flash = calm ? 0 : exp(-age * 9);
    if (flash > 0.02) {
      ctx.fillStyle = `rgba(255,250,238,${flash})`;
      ctx.fillRect(0, 0, w, h);
    }
  }
}
