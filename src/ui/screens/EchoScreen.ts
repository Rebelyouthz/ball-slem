import { artUrl } from '../../assets/artFiles';
import { sfx } from '../../audio/AudioEngine';
import { type Body, COLS, Echo, type EchoEvent, HALF, height, type Road, ROOMS } from '../../game/detours/Echo';
import { tr } from '../../i18n';
import { input } from '../../input/InputManager';
import { SlimeActor } from '../../rendering/SlimeActor';
import { DetourScreen, type Finger } from './DetourScreen';

const { sin, cos, PI, min, max, random, abs } = Math;
const VIOLET = '#b77bff';
const GREEN = '#2fd985';

interface Drop { x: number; y: number; vx: number; vy: number; r: number; life: number; color: string }

export interface EchoPlan {
  again: boolean;
  done(): void;
}

/** Vex on the upper road, Nova on the lower one, and whatever he does comes back a second later in violet. */
export class EchoScreen extends DetourScreen {
  private echo = new Echo();
  private plan: EchoPlan | null = null;
  private readonly back1 = new Image();
  private readonly pics = new Map<string, HTMLImageElement>();
  private readonly vex = new SlimeActor();
  private readonly nova = new SlimeActor();
  private drops: Drop[] = Array.from({ length: 110 }, () => ({ x: 0, y: 0, vx: 0, vy: 0, r: 0, life: 0, color: '' }));
  private nextDrop = 0;
  private t = 0;
  private shake = 0;
  private ended = 0;
  /** Tiles to the picture: size of a tile, the left edge, and the two floors. */
  private at = { u: 40, x: 0, up: 0, down: 0, w: 1, h: 1 };
  private hop = 0;

  prepare(plan: EchoPlan): void {
    this.plan = plan;
    this.echo = new Echo();
    this.echo.on = (e, who) => this.happened(e, who);
    this.back1.src = artUrl('dt-echo') || artUrl('zone-cart-station');
    for (const id of ['pl_mine', 'pl_moss', 'pr_lantern', 'btn_jump']) {
      const img = this.pics.get(id) ?? new Image();
      if (!img.src) img.src = artUrl(id);
      this.pics.set(id, img);
    }
    this.vex.sync();
    this.nova.sync();
    this.vex.state.portrait = this.nova.state.portrait = true;
    this.nova.state.species = 'nova';
    this.nova.state.skin = '';
    for (const d of this.drops) d.life = 0;
    this.t = this.shake = this.ended = 0;
    this.begin(plan.again, 'k13-01', 'k13-02', 'k13-03');
    this.feel('glad', 3);
  }

  /** Whether the last room was reached and he has seen how it is done. */
  get learned(): boolean {
    return this.echo.vexCan;
  }

  protected helper(): string {
    return tr`Bär över dem`;
  }

  paint(): void {
    this.el.innerHTML = this.frame(ROOMS.length, this.echo.over ? ROOMS.length : this.echo.room, '');
    this.settle();
    this.aim();
  }

  private aim(): void {
    const e = this.echo;
    this.tell(
      e.over || e.won ? tr`Hemma båda två!`
      : e.room === 0 ? tr`Hon härmar dig, en sekund senare. Tänd båda lyktorna`
      : e.room === 1 ? tr`Hoppa när du är vid hålet, och när hon är det`
      : e.room === 2 ? tr`Stå på plattan och tryck mot väggen. Då går hennes grind upp`
      : e.room === 3 ? tr`Nu står hon åt andra hållet. Din höger är hennes vänster`
      : e.vexCan ? tr`Hoppa, och hoppa en gång till i luften`
      : tr`Hålet är för brett. Hoppa ändå`
    );
  }

  // ---------------------------------------------------------------- Hands

  protected touched(f: Finger): void {
    if (f.x > this.at.w * 0.5) this.jump();
  }
  private jump(): void {
    this.echo.hop();
    this.hop = 0.2;
  }
  /** Two arrows under the left thumb. It may slide from one to the other. */
  private get push(): number {
    if (abs(input.moveX) > 0.25) return input.moveX;
    for (const f of this.fingers.values()) if (f.down && f.x < this.at.w * 0.5) return f.x < this.at.w * 0.22 ? -1 : 1;
    return 0;
  }

  private happened(e: EchoEvent, who: 'vex' | 'nova' | null): void {
    const { echo } = this;
    const b = who === 'nova' ? echo.nova : echo.vex, color = who === 'nova' ? VIOLET : GREEN;
    const actor = who === 'nova' ? this.nova : this.vex;
    const [x, y] = this.spot(b, who === 'nova' ? 'down' : 'up');
    const pitch = who === 'nova' ? 1.35 : 1;
    if (e === 'hop') {
      sfx.sound('hop', undefined, 0.8, pitch);
      actor.poke(-2.6);
      this.burst(x, y, 6, color, 130);
    } else if (e === 'again') {
      sfx.sound('hop-air', undefined, 0.9, pitch);
      actor.poke(-3);
      actor.perform('front', b.face);
      actor.feel('joy', 1);
      this.burst(x, y, 16, color, 220);
      if (who === 'nova' && !echo.vexCan) {
        this.hush();
        this.once('k13-08');
        this.feel('wow', 2);
        sfx.prize(4, 0.2);
      }
    } else if (e === 'land') {
      sfx.sound('land-soft', undefined, 0.7, pitch);
      actor.poke(3.6);
      this.burst(x, y, 7, color, 150);
    } else if (e === 'bump') {
      sfx.sound('hit-soft', undefined, 0.7, pitch);
      actor.poke(2);
      actor.feel(who === 'nova' ? 'shock' : 'wince', 0.7);
      this.burst(x + b.face * 14, y - 20, 5, color, 120);
    } else if (e === 'lamp') {
      sfx.sound('wake-lamp', undefined, 0.9);
      sfx.prize(2, 0.1);
      actor.feel('happy', 1.4);
    } else if (e === 'gate') sfx.sound('latch', undefined, 0.8, echo.plated ? 1 : 0.8);
    else if (e === 'fall') {
      sfx.sound('gasp', undefined, 0.7, pitch);
      this.shake = 0.7;
      this.feel(who === 'vex' ? 'scared' : 'wow', 1.4);
      input.rumble(0.5, 0.4, 180);
      if (echo.falls >= 4 && !this.offer) {
        this.offer = true;
        queueMicrotask(() => this.repaint());
      }
    } else if (e === 'learned') {
      sfx.sound('new-move', undefined, 1);
      this.say('k13-09', 'k13-10');
    } else if (e === 'room') {
      sfx.jingle('quest-step');
      this.vex.feel('joy', 2);
      this.nova.feel('starry', 2);
      this.vex.poke(-3);
      this.nova.poke(-3);
      this.offer = false;
      this.feel('laugh', 1.6);
      queueMicrotask(() => {
        this.repaint();
        if (echo.room === 0) this.once('k13-04', 'k13-05', 'k13-06', 'k13-07');
      });
    } else if (e === 'done') {
      this.ended = 0.001;
      this.hush();
      this.say('k13-11');
      sfx.jingle('quest-done');
      queueMicrotask(() => this.repaint());
    }
  }

  private burst(x: number, y: number, n: number, color: string, power: number): void {
    for (let i = 0; i < n; i++) {
      const d = this.drops[(this.nextDrop = (this.nextDrop + 1) % this.drops.length)];
      const a = random() * PI * 2, v = power * (0.3 + random() * 0.7);
      Object.assign(d, { x, y, vx: cos(a) * v, vy: -abs(sin(a)) * v, r: 1.5 + random() * 4, life: 0.4 + random() * 0.4, color });
    }
  }

  update(dt: number): void {
    const { echo } = this;
    this.t += dt;
    this.shake = max(0, this.shake - dt * 2);
    this.hop = max(0, this.hop - dt);
    if (input.consumePress('jump') || input.consumePress('fire') || (this.pad && input.consumePress('menuConfirm'))) this.jump();
    const room = echo.room;
    if (this.busy) echo.update(dt, this.push);
    if (room !== echo.room) this.repaint();
    this.live2(this.vex, echo.vex, dt);
    this.live2(this.nova, echo.nova, dt);
    this.aim();
    this.live(dt, echo.fell ? 'scared' : 'plain');
    if (this.ended > 0 && !this.talking && (this.ended += dt) > 0.7) return this.finish();
    this.draw(dt);
  }

  /** The same soft bodies as in the shaft, with these legs. */
  private live2(a: SlimeActor, b: Body, dt: number): void {
    const s = a.state;
    s.vx = b.vx * 62;
    s.facing = b.face;
    a.update(dt);
    s.onGround = b.ground;
    s.vy = -b.vy * 45;
    if (b.y < -1.4) a.feel('scared', 0.3);
  }

  // ---------------------------------------------------------------- The picture

  private spot(b: Body, road: 'up' | 'down'): [number, number] {
    return [this.at.x + b.x * this.at.u, this.at[road] - b.y * this.at.u];
  }

  private draw(dt: number): void {
    const { canvas, ctx, echo } = this;
    const box = canvas.getBoundingClientRect(), k = min(2, devicePixelRatio || 1);
    const cw = max(1, Math.round(box.width * k)), ch = max(1, Math.round(box.height * k));
    if (canvas.width !== cw || canvas.height !== ch) {
      canvas.width = cw;
      canvas.height = ch;
    }
    const w = box.width || 1, h = box.height || 1;
    const upright = h > w;
    const u = min(w / (COLS + 0.4), h / (upright ? 17 : 10.8));
    this.at = { u, x: (w - COLS * u) / 2, up: h * (upright ? 0.4 : 0.38), down: h * (upright ? 0.66 : 0.7), w, h };
    this.view = { x: 0, y: 0, k };
    const jolt = this.calm.matches ? 0 : this.shake * 9;
    ctx.setTransform(k, 0, 0, k, (random() - 0.5) * jolt, (random() - 0.5) * jolt);

    ctx.fillStyle = '#071012';
    ctx.fillRect(-20, -20, w + 40, h + 40);
    const bg = this.back1;
    if (bg.naturalWidth) {
      const s = max(w / bg.naturalWidth, h / bg.naturalHeight) * 1.04;
      ctx.globalAlpha = 0.62;
      ctx.drawImage(bg, (w - bg.naturalWidth * s) / 2, (h - bg.naturalHeight * s) / 2, bg.naturalWidth * s, bg.naturalHeight * s);
      ctx.globalAlpha = 1;
    }
    const dark = ctx.createLinearGradient(0, 0, 0, h);
    dark.addColorStop(0, 'rgba(3,9,11,.82)');
    dark.addColorStop(0.35, 'rgba(3,9,11,.38)');
    dark.addColorStop(1, 'rgba(3,9,11,.8)');
    ctx.fillStyle = dark;
    ctx.fillRect(-20, -20, w + 40, h + 40);

    this.road(echo.plan.vex, 'up');
    this.road(echo.plan.nova, 'down');
    this.tie();
    this.lamp(echo.plan.vex, 'up', echo.vex.lit, '#ffd27a');
    this.lamp(echo.plan.nova, 'down', echo.nova.lit, '#d9a8ff');
    this.fixtures();
    this.somebody(this.nova, echo.nova, 'down');
    this.somebody(this.vex, echo.vex, 'up');
    for (const d of this.drops) {
      if (d.life <= 0) continue;
      d.life -= dt;
      d.vy += 620 * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      ctx.globalAlpha = min(1, d.life * 4);
      ctx.fillStyle = d.color;
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.r, 0, 7);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    if (input.device === 'touch') this.thumbs();
    if (echo.won > 0.9) {
      ctx.fillStyle = `rgba(4,9,11,${min(1, (echo.won - 0.9) * 2)})`;
      ctx.fillRect(-20, -20, w + 40, h + 40);
    }
  }

  /** Painted ground, one plank for each stretch without a hole. */
  private road(r: Road, which: 'up' | 'down'): void {
    const { ctx } = this;
    const { u, x: x0 } = this.at;
    const y = this.at[which];
    const img = this.pics.get(which === 'up' ? 'pl_mine' : 'pl_moss')!;
    for (let i = 0; i < COLS; ) {
      const hole = r.ground[i] === '.';
      let n = i;
      while (n < COLS && (r.ground[n] === '.') === hole) n++;
      if (!hole) {
        if (img.naturalWidth) plank(ctx, img, x0 + i * u - u * 0.12, y - u * 0.1, (n - i) * u + u * 0.24, u * 0.78);
        // Something to walk into: crates, one on top of the other.
        for (let j = i; j < n; j++) for (let c = 0; c < Math.round(height(r, j + 0.5) + 0.2); c++) crate(ctx, x0 + j * u, y - (c + 1) * u, u, u);
      } else {
        // Something glows a long way down.
        const cx = x0 + ((i + n) / 2) * u, half = ((n - i) / 2) * u;
        ctx.save();
        ctx.translate(cx, y + u * 1.5);
        ctx.scale(half * 1.15, u * 1.7);
        const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
        g.addColorStop(0, 'rgba(70,255,180,.3)');
        g.addColorStop(1, 'rgba(70,255,180,0)');
        ctx.fillStyle = g;
        ctx.fillRect(-1, -1, 2, 2);
        ctx.restore();
      }
      i = n;
    }
  }

  /** What he has to think of on his own road: her holes, drawn over it in violet, and where she will be. */
  private tie(): void {
    const { ctx, t, echo } = this;
    const { u, x: x0, up, down } = this.at;
    const { plan } = echo;
    if (plan.wide) return;
    const flip = (x: number): number => (plan.mirror ? plan.nova.start + plan.vex.start - x : x);
    ctx.save();
    ctx.setLineDash([u * 0.18, u * 0.16]);
    ctx.lineDashOffset = -t * 14;
    ctx.lineWidth = max(2, u * 0.07);
    for (let i = 0; i < COLS; i++) {
      if (plan.nova.ground[i] !== '.' || plan.nova.ground[i - 1] === '.') continue;
      let n = i;
      while (plan.nova.ground[n] === '.') n++;
      const a = flip(i), b = flip(n), l = min(a, b), wide = abs(b - a);
      ctx.strokeStyle = VIOLET;
      ctx.globalAlpha = 0.6 + 0.3 * sin(t * 4);
      ctx.beginPath();
      ctx.roundRect(x0 + l * u, up - u * 0.06, wide * u, u * 0.5, u * 0.14);
      ctx.stroke();
      ctx.fillStyle = 'rgba(183,123,255,.2)';
      ctx.fill();
    }
    // A thread from him down to where she will be standing in a second.
    if (!echo.fell && !echo.won && !echo.nova.lit) {
      const x = x0 + echo.vex.x * u, to = x0 + flip(echo.vex.x) * u;
      const g = ctx.createLinearGradient(0, up, 0, down);
      g.addColorStop(0, 'rgba(47,217,133,.0)');
      g.addColorStop(0.3, 'rgba(47,217,133,.5)');
      g.addColorStop(1, 'rgba(183,123,255,.75)');
      ctx.strokeStyle = g;
      ctx.globalAlpha = 0.7;
      ctx.beginPath();
      ctx.moveTo(x, up + u * 0.8);
      ctx.bezierCurveTo(x, up + (down - up) * 0.5, to, up + (down - up) * 0.45, to, down - u * 0.1);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.ellipse(to, down, u * 0.5, u * 0.13, 0, 0, 7);
      ctx.stroke();
    }
    ctx.restore();
  }

  private lamp(r: Road, which: 'up' | 'down', lit: boolean, color: string): void {
    const { ctx, t } = this;
    const { u, x: x0 } = this.at;
    const x = x0 + r.lamp * u, y = this.at[which] - u * 2.35;
    const img = this.pics.get('pr_lantern')!;
    ctx.strokeStyle = '#1b130b';
    ctx.lineWidth = max(2, u * 0.07);
    ctx.beginPath();
    ctx.moveTo(x, y - u * 1.5);
    ctx.lineTo(x, y - u * 0.5);
    ctx.stroke();
    if (lit) {
      const g = ctx.createRadialGradient(x, y, 0, x, y, u * 3.2);
      g.addColorStop(0, color);
      g.addColorStop(0.2, `${color}77`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.62 + 0.06 * sin(t * 11);
      ctx.fillStyle = g;
      ctx.fillRect(x - u * 3.2, y - u * 3.2, u * 6.4, u * 6.4);
      ctx.restore();
    } else {
      // Where to stand.
      ctx.strokeStyle = color;
      ctx.globalAlpha = 0.5 + 0.35 * sin(t * 5);
      ctx.lineWidth = max(2, u * 0.08);
      ctx.beginPath();
      ctx.ellipse(x, this.at[which] - u * 0.02, u * (0.62 + 0.06 * sin(t * 5)), u * 0.15, 0, 0, 7);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    if (!img.naturalWidth) return;
    const hgt = u * 1.35, wdt = (hgt * img.naturalWidth) / img.naturalHeight;
    ctx.save();
    ctx.translate(x, y - u * 0.5);
    ctx.rotate(sin(t * 1.7 + r.lamp) * 0.05);
    if (!lit) ctx.filter = 'brightness(.36) saturate(.4)';
    ctx.drawImage(img, -wdt / 2, 0, wdt, hgt);
    ctx.restore();
  }

  private fixtures(): void {
    const { ctx, t, echo } = this;
    const { u, x: x0, up, down } = this.at;
    const { plan } = echo;
    if (plan.plate !== undefined) {
      const x = x0 + (plan.plate + 0.5) * u, on = echo.plated;
      ctx.fillStyle = '#0b0f10';
      ctx.fillRect(x - u * 0.62, up - u * 0.1, u * 1.24, u * 0.16);
      ctx.fillStyle = on ? '#8dffc4' : '#e0a030';
      ctx.fillRect(x - u * 0.52, up - u * (on ? 0.1 : 0.2), u * 1.04, u * 0.13);
      if (plan.nova.gate !== undefined) {
        ctx.strokeStyle = on ? '#8dffc4' : 'rgba(224,160,48,.5)';
        ctx.lineWidth = max(2, u * 0.08);
        ctx.setLineDash(on ? [u * 0.2, u * 0.14] : []);
        ctx.lineDashOffset = -t * 40;
        const gx = x0 + plan.nova.gate * u;
        ctx.beginPath();
        ctx.moveTo(x, up + u * 0.66);
        ctx.lineTo(x, up + u * 1.05);
        ctx.lineTo(gx, up + u * 1.05);
        ctx.lineTo(gx, down - u * 2.5);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }
    if (plan.nova.gate !== undefined) {
      const x = x0 + plan.nova.gate * u, tall = u * 2.3, off = echo.gate * tall * 0.94;
      ctx.save();
      ctx.beginPath();
      ctx.rect(x - u * 0.5, down - tall - u * 0.1, u, tall + u * 0.1);
      ctx.clip();
      for (let i = -1; i <= 1; i++) {
        const bar = ctx.createLinearGradient(x + i * u * 0.24 - u * 0.07, 0, x + i * u * 0.24 + u * 0.07, 0);
        bar.addColorStop(0, '#2a2f33');
        bar.addColorStop(0.4, '#aab6bd');
        bar.addColorStop(1, '#23282c');
        ctx.fillStyle = bar;
        ctx.fillRect(x + i * u * 0.24 - u * 0.07, down - tall - off, u * 0.14, tall);
      }
      ctx.fillStyle = '#5b6970';
      ctx.fillRect(x - u * 0.4, down - tall * 0.55 - off, u * 0.8, u * 0.12);
      ctx.restore();
      ctx.fillStyle = '#3a2a1a';
      ctx.fillRect(x - u * 0.6, down - tall - u * 0.24, u * 1.2, u * 0.26);
      ctx.fillStyle = '#c9974a';
      ctx.fillRect(x - u * 0.6, down - tall - u * 0.24, u * 1.2, u * 0.05);
    }
  }

  private somebody(a: SlimeActor, b: Body, which: 'up' | 'down'): void {
    const [x, y] = this.spot(b, which);
    const { u } = this.at;
    const { ctx } = this;
    if (b.y < -4.2) return;
    if (b.y >= 0) {
      ctx.fillStyle = 'rgba(0,0,0,.42)';
      const s = max(0.3, 1 - b.y * 0.2);
      ctx.beginPath();
      ctx.ellipse(x, this.at[which] + u * 0.02, u * HALF * 1.5 * s, u * 0.12 * s, 0, 0, 7);
      ctx.fill();
    }
    a.draw(ctx, x, y + u * 0.03, (u * 0.56) / a.state.r);
  }

  /** Two arrows and a jump, where the thumbs already are. */
  private thumbs(): void {
    const { ctx } = this;
    const { w, h } = this.at;
    const upright = h > w;
    const y = h - (upright ? 78 : 58), r = upright ? 44 : 38;
    const push = this.push;
    for (const way of [-1, 1]) {
      const x = w * (way < 0 ? (upright ? 0.13 : 0.08) : upright ? 0.36 : 0.21), on = Math.sign(push) === way;
      ctx.globalAlpha = on ? 1 : 0.72;
      ctx.fillStyle = on ? '#1f9a61' : 'rgba(9,32,26,.9)';
      ctx.strokeStyle = '#2fd985';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x, y, on ? r * 0.94 : r, 0, 7);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#d6ffe9';
      ctx.beginPath();
      ctx.moveTo(x + way * r * 0.46, y);
      ctx.lineTo(x - way * r * 0.26, y - r * 0.44);
      ctx.lineTo(x - way * r * 0.26, y + r * 0.44);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    const img = this.pics.get('btn_jump')!;
    const s = (upright ? 118 : 98) * (this.hop > 0 ? 0.88 : 1);
    if (img.naturalWidth) ctx.drawImage(img, w * (upright ? 0.8 : 0.9) - s / 2, y - s / 2, s, s);
  }

  // ---------------------------------------------------------------- Ways out

  act(act: string): void {
    if (act === 'help') {
      this.offer = false;
      this.echo.help();
      this.repaint();
    } else if (act === 'out') this.finish();
  }

  protected quit(): void {
    this.finish();
  }

  private finish(): void {
    const { plan } = this;
    if (!plan) return;
    this.plan = null;
    this.busy = false;
    plan.done();
  }
}

/** A painted plank with its two ends whole and the middle as long as it has to be. */
function plank(ctx: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, w: number, h: number): void {
  const iw = img.naturalWidth, ih = img.naturalHeight;
  const end = min(iw * 0.16, iw / 3), k = h / ih, e = min(end * k, w / 2);
  ctx.drawImage(img, 0, 0, end, ih, x, y, e, h);
  ctx.drawImage(img, iw - end, 0, end, ih, x + w - e, y, e, h);
  const long = (iw - end * 2) * k;
  for (let at = x + e; at < x + w - e - 0.5; at += long) {
    const part = min(long, x + w - e - at);
    ctx.drawImage(img, end, 0, part / k, ih, at - 0.5, y, part + 1, h);
  }
}

function crate(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  const g = ctx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, '#8d5f33');
  g.addColorStop(1, '#4c2f17');
  ctx.fillStyle = '#150c05';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = g;
  ctx.fillRect(x + w * 0.05, y + h * 0.05, w * 0.9, h * 0.9);
  ctx.strokeStyle = '#2b190b';
  ctx.lineWidth = max(2, h * 0.07);
  ctx.beginPath();
  ctx.moveTo(x + w * 0.12, y + h * 0.12);
  ctx.lineTo(x + w * 0.88, y + h * 0.88);
  ctx.stroke();
  ctx.strokeStyle = '#b98348';
  ctx.lineWidth = max(1.5, h * 0.05);
  ctx.strokeRect(x + w * 0.09, y + h * 0.09, w * 0.82, h * 0.82);
}

