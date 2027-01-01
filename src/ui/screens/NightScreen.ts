import { artUrl } from '../../assets/artFiles';
import { sfx } from '../../audio/AudioEngine';
import { BAND, BEATS, BAR, LEAD, type Note, Polska, type PolskaEvent } from '../../game/detours/Polska';
import { tr } from '../../i18n';
import { input } from '../../input/InputManager';
import { DetourScreen } from './DetourScreen';

const { sin, cos, PI, min, max, random, abs } = Math;
/** Cells on the sheet, in the order they get up. Vex is always there. */
const ORDER = [0, 1, 6, 2, 7, 3, 4] as const;
const VEX = 5;
/** Where everybody stands: share of the width from the middle, how far back, and size. */
const PLACE: readonly (readonly [number, number, number])[] = [[-0.3, 0, 1], [0.3, 0, 1], [0.17, 0.05, 0.8], [-0.17, 0.15, 0.86], [0.42, 0.13, 0.86], [-0.42, 0.13, 0.86], [0.04, 0.19, 0.84]];
/** What each of them sounds like: a sound and how high. */
const PLAYS: readonly (readonly [Parameters<typeof sfx.sound>[0], number, number])[] = [['anvil', 1.2, 0.25], ['pipe-steam', 0.8, 0.25], ['boing', 1.1, 0.3], ['bell', 0.9, 0.25], ['land-wood', 1.3, 0.4], ['chest-organ', 1.2, 0.3], ['coin', 0.7, 0.2]];
/** The tune, one step for each beat, bar after bar. */
const TUNE = [[0, 4, 7, 5, 4], [2, 5, 9, 7, 5], [4, 7, 12, 11, 7], [2, 4, 5, 2, 0]] as const;

interface Bit { x: number; y: number; vx: number; vy: number; life: number; color: string }

export interface NightPlan {
  again: boolean;
  done(): void;
}

/** The night before. No fighting: a barrel, two spoons and everybody he has brought home. */
export class NightScreen extends DetourScreen {
  private dance = new Polska();
  private plan: NightPlan | null = null;
  private readonly back1 = new Image();
  private readonly band = new Image();
  private bits: Bit[] = Array.from({ length: 80 }, () => ({ x: 0, y: 0, vx: 0, vy: 0, life: 0, color: '' }));
  private nextBit = 0;
  private bounce = 0;
  private struck = 9;
  private came = new Float32Array(BAND);
  private ended = -1;
  private t = 0;

  prepare(plan: NightPlan): void {
    this.plan = plan;
    this.dance = new Polska();
    this.dance.on = (e, n) => this.happened(e, n);
    this.back1.src = artUrl('dt-night');
    this.band.src = artUrl('dt-band');
    this.came.fill(-1);
    for (const b of this.bits) b.life = 0;
    this.bounce = this.t = 0;
    this.struck = 9;
    this.ended = -1;
    this.begin(plan.again);
    this.feel('glad', 4);
  }

  get playing(): boolean {
    return this.ended < 0;
  }

  protected helper(): string {
    return tr`Låt Rost slå takten`;
  }

  paint(): void {
    this.el.innerHTML = this.frame(3, this.dance.over ? 3 : max(0, Math.floor((this.dance.bar - LEAD) / 3)), '');
    this.settle();
    this.aim();
  }

  private aim(): void {
    const d = this.dance;
    this.tell(d.over ? tr`Hela byn dansar` : d.bar < LEAD ? tr`Lyssna: tre slag, och sen två` : tr`Trumma när lyktan tänds: ${d.joined + 1} av ${BAND + 1} spelar`);
  }

  private happened(e: PolskaEvent, n: Note | null): void {
    const d = this.dance;
    if (e === 'beat' && n) {
      this.bounce = 1;
      const step = TUNE[n.bar % TUNE.length][n.beat], pitch = 2 ** (step / 12);
      // Those who have got up play. Before that there is only the heart.
      if (!d.joined) sfx.sound('beat', undefined, 0.5, 1, 0.02, 'impact');
      for (let i = 0; i < d.joined; i++) if (i < 2 || (n.beat + i) % 2 === 0) sfx.sound(PLAYS[i][0], undefined, PLAYS[i][2], PLAYS[i][1] * pitch, 0.02);
    } else if (e === 'good' || e === 'perfect') {
      if (d.auto) this.drum();
      this.burst(e === 'perfect' ? 9 : 4, e === 'perfect' ? '#ffd76a' : '#8dffb8');
      if (e === 'perfect') input.rumble(0.25, 0.4, 60);
      if (d.streak === 10) this.feel('laugh', 2);
    } else if (e === 'miss') {
      if (d.misses === 2) this.once('k18-01', 'k18-02');
      if (d.misses === 9 && !this.offer) {
        this.offer = true;
        this.repaint();
      }
    } else if (e === 'join') {
      this.came[d.joined - 1] = 0;
      sfx.sound('crowd-yay', undefined, 0.4);
      if (d.joined === 2) this.once('k18-03');
      if (d.joined === 5) this.once('k18-05', 'k18-06');
    } else if (e === 'over') {
      this.ended = 0;
      sfx.sound('crowd-yay', undefined, 0.8);
      sfx.jingle('quest-done', 0.6);
      this.feel('laugh', 5);
      this.repaint();
    }
    this.aim();
  }

  private drum(): void {
    this.struck = 0;
    sfx.sound('knock', undefined, 0.85, 1.05, 0.04, 'impact');
  }

  protected touched(): void {
    this.hitDrum();
  }

  private hitDrum(): void {
    if (this.dance.over || this.dance.auto) return;
    this.drum();
    this.dance.tap();
  }

  private burst(n: number, color: string): void {
    for (let i = 0; i < n; i++) {
      const b = this.bits[this.nextBit++ % this.bits.length], a = -PI / 2 + (random() - 0.5) * 2;
      Object.assign(b, { x: 0, y: 0, vx: cos(a) * (120 + random() * 160), vy: sin(a) * (160 + random() * 200), life: 0.6 + random() * 0.5, color });
    }
  }

  update(dt: number): void {
    this.t += dt;
    const d = this.dance;
    if (this.playing) d.update(dt);
    if (['jump', 'fire', 'menuConfirm', 'interact'].some((k) => input.consumePress(k as 'jump'))) this.hitDrum();
    this.bounce = max(0, this.bounce - dt * 4.2);
    this.struck += dt;
    for (let i = 0; i < BAND; i++) if (this.came[i] >= 0) this.came[i] += dt;
    for (const b of this.bits) if (b.life > 0) {
      b.life -= dt;
      b.vy += 620 * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
    }
    this.live(dt, 'glad');
    this.draw();
    if (this.ended < 0) return;
    this.ended += dt;
    if (this.ended > 3.2 && !this.talking) this.finish();
  }

  private who(cell: number, x: number, foot: number, size: number, up: number, turn: number, alpha = 1): void {
    const img = this.band;
    if (!img.naturalWidth) return;
    const { ctx } = this, cw = img.naturalWidth / 4, ch = img.naturalHeight / 2, h = size, w = (h * cw) / ch;
    ctx.save();
    ctx.globalAlpha = alpha * 0.4;
    ctx.fillStyle = '#05080a';
    ctx.beginPath();
    ctx.ellipse(x, foot, w * 0.3 * (1 - up / size), h * 0.035, 0, 0, PI * 2);
    ctx.fill();
    ctx.globalAlpha = alpha;
    ctx.translate(x, foot - up);
    ctx.rotate(turn);
    ctx.scale(1 + up / size * 0.3, 1 - this.bounce * 0.035);
    ctx.drawImage(img, (cell % 4) * cw, Math.floor(cell / 4) * ch, cw, ch, -w / 2, -h * 0.965, w, h);
    ctx.restore();
  }

  private draw(): void {
    const { canvas, ctx, back1: bg, dance: d } = this;
    const box = canvas.getBoundingClientRect(), k = min(2, devicePixelRatio || 1);
    const w = max(1, Math.round(box.width * k)), h = max(1, Math.round(box.height * k));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#0a1013';
    ctx.fillRect(0, 0, w, h);
    const tall = h > w;
    if (bg.naturalWidth) {
      const s = max(w / bg.naturalWidth, h / bg.naturalHeight);
      ctx.drawImage(bg, (w - bg.naturalWidth * s) / 2, (h - bg.naturalHeight * s) / 2, bg.naturalWidth * s, bg.naturalHeight * s);
    }
    // The fire and the lamps burn a little higher with every beat.
    const warm = ctx.createRadialGradient(w / 2, h * 0.55, 0, w / 2, h * 0.55, max(w, h) * 0.6);
    warm.addColorStop(0, `rgba(255,180,90,${(0.1 + this.bounce * 0.09 + d.joined * 0.012).toFixed(3)})`);
    warm.addColorStop(1, 'rgba(6,10,14,.45)');
    ctx.fillStyle = warm;
    ctx.fillRect(0, 0, w, h);
    const size = tall ? min(w * 0.44, h * 0.27) : h * 0.45, floor = h * (tall ? 0.63 : 0.77), wide = tall ? w * 1.02 : min(w * 0.8, h * 1.75);
    const hop = this.calm.matches ? 0 : this.bounce;
    // Back to front.
    const seen = ORDER.map((_, i) => i).filter((i) => this.came[i] >= 0).sort((a, b) => PLACE[b][1] - PLACE[a][1]);
    for (const i of seen) {
      const [px, back, scale] = PLACE[i], walk = min(1, this.came[i] / 0.7), ease = 1 - (1 - walk) ** 3;
      const from = px < 0 ? -0.75 : 0.75;
      this.who(ORDER[i], w / 2 + (from + (px - from) * ease) * wide, floor - back * h * (tall ? 0.55 : 0.6), size * scale, (hop * (0.05 + (i % 3) * 0.02) + (walk < 1 ? abs(sin(this.came[i] * 14)) * 0.06 : 0)) * size, sin(this.t * 2.4 + i * 1.7) * 0.03, min(1, walk * 2));
    }
    const beat = max(0, 1 - this.struck * 6);
    this.who(VEX, w / 2, floor + h * (tall ? 0.05 : 0.07), size * 0.98, beat * size * 0.05, sin(this.t * 2) * 0.02 + beat * 0.05);
    ctx.save();
    ctx.translate(w / 2, floor - size * 0.12);
    for (const b of this.bits) if (b.life > 0) {
      ctx.globalAlpha = min(1, b.life * 2);
      ctx.fillStyle = b.color;
      ctx.beginPath();
      ctx.arc(b.x * k, b.y * k, (2 + b.life * 3) * k, 0, PI * 2);
      ctx.fill();
    }
    ctx.restore();
    this.string(w, h, k, tall);
  }

  /** Five lanterns on a string, three and two, and a spark that runs along it. When it reaches one, that is the beat. */
  private string(w: number, h: number, k: number, tall: boolean): void {
    const { ctx, dance: d } = this;
    if (d.over) return;
    const span = min(w * 0.86, 620 * k), x0 = (w - span) / 2, y0 = h * (tall ? 0.22 : 0.24), r = 19 * k;
    const X = (at: number): number => x0 + (0.06 + (at / BAR) * 0.94) * span, Y = (x: number): number => y0 + sin(((x - x0) / span) * PI) * 26 * k;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#1a120c';
    ctx.lineWidth = 5 * k;
    ctx.beginPath();
    for (let i = 0; i <= 24; i++) {
      const x = x0 + (span * i) / 24;
      if (i) ctx.lineTo(x, Y(x));
      else ctx.moveTo(x, Y(x));
    }
    ctx.stroke();
    ctx.strokeStyle = '#7a5a38';
    ctx.lineWidth = 2 * k;
    ctx.stroke();
    const bar = d.bar, now = d.share * BAR;
    BEATS.forEach((b, i) => {
      const n = d.notes[bar * BEATS.length + i], x = X(b), y = Y(x) + r * 1.5, near = max(0, 1 - abs(now - b) * 3.4);
      const color = n.hit > 1 ? '#ffd76a' : n.hit === 1 ? '#8dffb8' : n.hit < 0 ? '#5a3f3f' : '#ffb35c', lit = n.hit > 0 ? 1 : near;
      const glow = ctx.createRadialGradient(x, y, 0, x, y, r * (2.2 + near));
      glow.addColorStop(0, color);
      glow.addColorStop(1, 'transparent');
      ctx.globalAlpha = 0.12 + lit * 0.6;
      ctx.fillStyle = glow;
      ctx.fillRect(x - r * 4, y - r * 4, r * 8, r * 8);
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#120d0a';
      ctx.beginPath();
      ctx.ellipse(x, y, r * 1.08, r * 1.24, 0, 0, PI * 2);
      ctx.fill();
      ctx.fillStyle = color;
      ctx.globalAlpha = 0.35 + lit * 0.65;
      ctx.beginPath();
      ctx.ellipse(x, y, r * 0.88, r * 1.04, 0, 0, PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = 'rgba(18,13,10,.55)';
      ctx.lineWidth = 2 * k;
      for (const s of [0.34, 0.7]) {
        ctx.beginPath();
        ctx.ellipse(x, y, r * 0.88 * s, r * 1.04, 0, 0, PI * 2);
        ctx.stroke();
      }
      // The ring closes on the lantern: that is when.
      if (n.hit || now > b + 0.2) return;
      ctx.strokeStyle = '#fff4d8';
      ctx.lineWidth = 3 * k;
      ctx.globalAlpha = near;
      ctx.beginPath();
      ctx.arc(x, y, r * (1.3 + max(0, b - now) * 5), 0, PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    });
    const sx = X(now), sy = Y(sx);
    const spark = ctx.createRadialGradient(sx, sy, 0, sx, sy, 16 * k);
    spark.addColorStop(0, '#ffffff');
    spark.addColorStop(0.3, '#ffe9a8');
    spark.addColorStop(1, 'transparent');
    ctx.fillStyle = spark;
    ctx.fillRect(sx - 16 * k, sy - 16 * k, 32 * k, 32 * k);
  }

  act(act: string): void {
    if (act === 'help') {
      this.offer = false;
      this.dance.auto = true;
      this.repaint();
    } else if (act === 'out') this.finish();
  }

  protected quit(): void {
    this.finish();
  }

  private finish(): void {
    const { plan } = this;
    this.plan = null;
    plan?.done();
  }
}
