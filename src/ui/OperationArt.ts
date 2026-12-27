import { artUrl } from '../assets/artFiles';
import { BED, CUT, NODES, OP_H, OP_W, type Operation, type OpStep, SEAM, STITCHES } from '../game/detours/Operation';

type Ctx = CanvasRenderingContext2D;
const { sin, cos, min, max, PI, random, abs, hypot } = Math;

/** The painting behind each step. */
const LAYER: Record<OpStep, number> = { cut: 1, bubbles: 2, nerves: 3, scrap: 4, eye: 4, heart: 5, sew: 1, done: 6 };

const pictures = new Map<string, HTMLImageElement>();
function picture(id: string): HTMLImageElement {
  let img = pictures.get(id);
  if (!img) {
    pictures.set(id, (img = new Image()));
    img.src = artUrl(id);
  }
  return img;
}
const ready = (img: HTMLImageElement): boolean => img.complete && img.naturalWidth > 0;

interface Drop {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  life: number;
  color: string;
}

/** Paints the operation: the clinic, the green cloth with a hole in it, and Vex from the inside. */
export class OperationArt {
  /** Where the picture lies on the canvas, for whoever turns fingers into places. */
  view = { x: 0, y: 0, k: 1 };
  shake = 0;
  private drops: Drop[] = Array.from({ length: 110 }, () => ({ x: 0, y: 0, vx: 0, vy: 0, r: 0, life: 0, color: '' }));
  private nextDrop = 0;
  private flying: { id: string; x: number; y: number; vx: number; vy: number; turn: number; life: number }[] = [];
  private back: HTMLCanvasElement | null = null;
  private backSize = '';
  private shown = 1;
  private was = 1;
  /** 0..1 on the way from one layer to the next. */
  private turn = 1;
  private flash = 0;
  private seam: HTMLCanvasElement | null = null;
  private seamAt = -1;
  private ring = 0;

  warm(): void {
    for (let i = 1; i <= 6; i++) picture(`op-${i}`);
    for (const id of ['coin', 'button', 'tooth', 'fish', 'key', 'spring', 'screw', 'bolt', 'fork']) picture(`op-${id}`);
    picture('room-clinic');
  }

  get loaded(): boolean {
    return ready(picture('op-1')) && ready(picture('op-2')) && ready(picture('op-3'));
  }

  burst(x: number, y: number, n: number, color = '#3df28f', power = 460): void {
    for (let i = 0; i < n; i++) {
      const d = this.drops[(this.nextDrop = (this.nextDrop + 1) % this.drops.length)];
      const a = random() * PI * 2, v = power * (0.25 + random() * 0.75);
      Object.assign(d, { x, y, vx: cos(a) * v, vy: sin(a) * v - power * 0.35, r: 4 + random() * 11, life: 0.7 + random() * 0.6, color });
    }
  }

  fling(id: string, x: number, y: number): void {
    const l = hypot(x - 500, y - 416) || 1;
    this.flying.push({ id, x, y, vx: ((x - 500) / l) * 620, vy: ((y - 416) / l) * 420 - 420, turn: 0, life: 1.4 });
  }

  pulse(): void {
    this.ring = 1;
    this.flash = 0.5;
  }

  resize(canvas: HTMLCanvasElement): void {
    const box = canvas.getBoundingClientRect(), k = min(2, devicePixelRatio || 1);
    const w = max(1, Math.round(box.width * k)), h = max(1, Math.round(box.height * k));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const upright = h > w;
    const scale = min((w * (upright ? 0.96 : 0.62)) / OP_W, (h * (upright ? 0.5 : 0.8)) / OP_H);
    this.view = { x: w / 2 - (OP_W * scale) / 2, y: h * (upright ? 0.47 : 0.45) - (OP_H * scale) / 2, k: scale };
  }

  /** The room and the cloth do not move, so they are painted once per size. */
  private cloth(w: number, h: number): HTMLCanvasElement {
    const size = `${w}x${h}${ready(picture('room-clinic'))}`;
    if (this.back && this.backSize === size) return this.back;
    this.backSize = size;
    const c = (this.back = document.createElement('canvas'));
    c.width = w;
    c.height = h;
    const g = c.getContext('2d')!;
    g.fillStyle = '#0a1a1c';
    g.fillRect(0, 0, w, h);
    const room = picture('room-clinic');
    if (ready(room)) {
      const s = max(w / room.naturalWidth, h / room.naturalHeight) * 1.05;
      g.filter = `blur(${Math.round(h / 130)}px) brightness(.5)`;
      g.drawImage(room, (w - room.naturalWidth * s) / 2, (h - room.naturalHeight * s) / 2, room.naturalWidth * s, room.naturalHeight * s);
      g.filter = 'none';
    }
    // The sheet over Vex: heavy surgical cotton with folds that run out from the opening.
    const { x, y, k } = this.view;
    const cx = x + (OP_W * k) / 2, cy = y + (OP_H * k) / 2, rx = OP_W * k * 0.68, ry = OP_H * k * 0.74;
    g.save();
    g.shadowColor = 'rgba(0,0,0,.7)';
    g.shadowBlur = h * 0.05;
    g.shadowOffsetY = h * 0.02;
    const sheet = g.createRadialGradient(cx - rx * 0.3, cy - ry * 0.5, ry * 0.2, cx, cy, rx * 1.15);
    sheet.addColorStop(0, '#3f9a94');
    sheet.addColorStop(0.55, '#22665f');
    sheet.addColorStop(1, '#0c2f2f');
    g.fillStyle = sheet;
    g.beginPath();
    for (let i = 0; i <= 90; i++) {
      const a = (i / 90) * PI * 2;
      const wave = 1 + 0.028 * sin(a * 9 + 1) + 0.018 * sin(a * 17);
      g.lineTo(cx + squircle(cos(a)) * rx * wave, cy + squircle(sin(a)) * ry * wave);
    }
    g.fill();
    g.restore();
    g.save();
    g.clip();
    for (let i = 0; i < 46; i++) {
      const a = (i / 46) * PI * 2 + sin(i * 7.3) * 0.05, light = i % 2 === 0;
      g.strokeStyle = light ? 'rgba(170,240,226,.10)' : 'rgba(2,20,22,.26)';
      g.lineWidth = h * (0.006 + 0.008 * abs(sin(i * 3.1)));
      g.beginPath();
      g.moveTo(cx + squircle(cos(a)) * rx * 0.78, cy + squircle(sin(a)) * ry * 0.74);
      g.quadraticCurveTo(cx + squircle(cos(a + 0.05)) * rx * 0.94, cy + squircle(sin(a + 0.05)) * ry * 0.92, cx + squircle(cos(a - 0.02)) * rx * 1.08, cy + squircle(sin(a - 0.02)) * ry * 1.08);
      g.stroke();
    }
    g.restore();
    return c;
  }

  draw(ctx: Ctx, op: Operation, dt: number, calm: boolean): void {
    const { width: w, height: h } = ctx.canvas;
    const { x, y, k } = this.view;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(this.cloth(w, h), 0, 0);
    const layer = LAYER[op.step];
    if (layer !== this.shown) {
      this.was = this.shown;
      this.shown = layer;
      this.turn = 0;
    }
    this.turn = min(1, this.turn + dt * (calm ? 6 : 1.7));
    this.shake = max(0, this.shake - dt * 2.6);
    this.flash = max(0, this.flash - dt * 1.8);
    this.ring = max(0, this.ring - dt * 1.6);
    const sx = calm ? 0 : (random() - 0.5) * this.shake * 34, sy = calm ? 0 : (random() - 0.5) * this.shake * 26;
    ctx.setTransform(k, 0, 0, k, x + sx * k, y + sy * k);

    // The opening. It closes like an eyelid when nobody holds it.
    const gape = op.needsHold ? 0.16 + 0.84 * op.open : 1;
    ctx.save();
    this.hole(ctx, gape, op.time, 0);
    ctx.clip();
    this.gel(ctx, op, calm);
    this.inside(ctx, op);
    ctx.restore();
    this.rim(ctx, gape, op.time);
    if (op.needsHold) this.hooks(ctx, op, gape);
    this.above(ctx, op);
    this.loose(ctx, dt);
    this.tool(ctx, op);

    // The lamp over the table, and the dark around it.
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'screen';
    const lamp = ctx.createRadialGradient(w / 2, y, 0, w / 2, y + OP_H * k * 0.4, OP_W * k * 0.75);
    lamp.addColorStop(0, `rgba(214,255,246,${0.2 + this.flash * 0.3})`);
    lamp.addColorStop(1, 'rgba(120,220,210,0)');
    ctx.fillStyle = lamp;
    ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'source-over';
    const dark = ctx.createRadialGradient(w / 2, h * 0.46, min(w, h) * 0.42, w / 2, h * 0.5, max(w, h) * 0.72);
    dark.addColorStop(0, 'rgba(0,0,0,0)');
    dark.addColorStop(1, 'rgba(1,7,9,.82)');
    ctx.fillStyle = dark;
    ctx.fillRect(0, 0, w, h);
  }

  private hole(ctx: Ctx, gape: number, t: number, grow: number): void {
    ctx.beginPath();
    for (let i = 0; i <= 72; i++) {
      const a = (i / 72) * PI * 2, c = cos(a), s = sin(a);
      const wave = 1 + 0.012 * sin(a * 5 + t * 1.7) + 0.008 * sin(a * 11 - t * 2.3);
      ctx.lineTo(500 + squircle(c) * (498 + grow) * wave, 416 + squircle(s) * (414 * gape + grow) * wave);
    }
    ctx.closePath();
  }

  /** The painting, moving like jelly: thin strips that sway a little out of step. */
  private gel(ctx: Ctx, op: Operation, calm: boolean): void {
    const paint = (n: number, zoom: number, alpha: number): void => {
      const img = picture(`op-${n}`);
      ctx.fillStyle = '#0b4a2f';
      if (!ready(img)) return ctx.fillRect(0, 0, OP_W, OP_H);
      ctx.globalAlpha = alpha;
      const strips = calm ? 1 : 26, iw = img.naturalWidth, ih = img.naturalHeight;
      const breath = 1.05 + 0.012 * sin(op.time * 1.9);
      const z = zoom * breath;
      for (let i = 0; i < strips; i++) {
        const dx = calm ? 0 : 5 * sin(op.time * 2.1 + i * 0.42) + this.shake * 16 * sin(op.time * 34 + i * 0.9);
        const y0 = (i / strips) * OP_H;
        ctx.drawImage(img, 0, (i / strips) * ih, iw, ih / strips, 500 - 500 * z + dx, 416 + (y0 - 416) * z, OP_W * z, (OP_H / strips) * z + 1);
      }
      ctx.globalAlpha = 1;
    };
    if (this.turn < 1) {
      // Deeper: the old layer comes towards the eye and lets go.
      const e = this.turn * this.turn * (3 - 2 * this.turn);
      paint(this.shown, 0.82 + 0.18 * e, 1);
      paint(this.was, 1 + e * 0.9, 1 - e);
    } else paint(this.shown, 1, 1);
  }

  private inside(ctx: Ctx, op: Operation): void {
    const { time: t } = op;
    if (op.step === 'cut') {
      // What has been cut is open, with light from below in it.
      line(ctx, CUT, 0, op.done, 'rgba(2,28,16,.95)', 34, 1, t);
      line(ctx, CUT, 0, op.done, '#0f7d49', 24, 1, t);
      line(ctx, CUT, 0, op.done, '#ff7d9a', 13, 1, t);
      line(ctx, CUT, 0, op.done, '#ffe0e6', 4, 1, t);
      ctx.setLineDash([20, 18]);
      ctx.lineDashOffset = -t * 42;
      line(ctx, CUT, op.done, CUT.length - 1, 'rgba(3,22,14,.75)', 11);
      line(ctx, CUT, op.done, CUT.length - 1, '#f2fff7', 5);
      ctx.setLineDash([]);
      const at = CUT[min(CUT.length - 1, op.done)];
      if (!op.cutting) target(ctx, at[0], at[1], t, '#ffe27a');
    } else if (op.step === 'bubbles' || op.step === 'scrap') {
      for (const o of op.things) if (o.state === 'in') this.thing(ctx, o.id, o.x + 4 * sin(t * 1.7 + o.box[0]), o.y + 5 * sin(t * 1.3 + o.box[1]), o.box[2], o.box[3], 0.02 * sin(t * 2 + o.box[0]));
      if (op.step === 'scrap') this.gloom(ctx, op.x, op.y);
    } else if (op.step === 'nerves') {
      ctx.lineCap = 'round';
      for (let i = 1; i < op.joined; i++) thread(ctx, NODES[i - 1], NODES[i], t);
      if (op.wired && op.joined) thread(ctx, NODES[op.joined - 1], [op.x, op.y], t);
      NODES.forEach(([x, y], i) => {
        const lit = i < op.joined;
        glow(ctx, x, y, 80, lit ? 'rgba(90,235,255,.85)' : 'rgba(255,215,90,.4)');
        if (i === op.joined || (!op.wired && i === op.joined - 1)) target(ctx, x, y, t, '#ffffff');
      });
      for (const s of op.sparks) {
        const [x, y] = op.sparkAt(s);
        glow(ctx, x, y, 74, 'rgba(255,120,40,.95)');
        glow(ctx, x, y, 34, '#fff3c0');
      }
    } else if (op.step === 'eye') {
      const { eye } = op;
      this.gloom(ctx, eye.x, eye.y, 0.5);
      eyeball(ctx, eye.x, eye.y, 62, op.x, op.y, eye.vx);
    } else if (op.step === 'heart') {
      const c = op.chromeAt;
      if (!c.set) target(ctx, BED[0], BED[1], t, '#ffe27a', 90);
      else {
        // The ring closes in: push when it meets the edge.
        const left = max(0, op.beat / op.period);
        const on = abs(op.beat) < 0.17;
        glow(ctx, BED[0], BED[1], 250 + 60 * this.ring, `rgba(255,205,90,${0.45 + this.ring * 0.5})`);
        ctx.lineWidth = on ? 13 : 8;
        ctx.strokeStyle = on ? '#7dffc6' : 'rgba(255,255,255,.85)';
        ctx.beginPath();
        ctx.arc(BED[0], BED[1], 118 + min(1.4, left) * 210, 0, 7);
        ctx.stroke();
        ctx.lineWidth = 5;
        ctx.strokeStyle = 'rgba(4,32,20,.8)';
        ctx.beginPath();
        ctx.arc(BED[0], BED[1], 118, 0, 7);
        ctx.stroke();
      }
    } else if (op.step === 'sew') {
      // The painted stitches come out where the needle has been.
      if (op.done) {
        const sewn = this.stitched(op.done);
        if (sewn) ctx.drawImage(sewn, 0, 0, OP_W, OP_H);
      }
      line(ctx, SEAM, Math.round((op.done / STITCHES) * (SEAM.length - 1)), SEAM.length - 1, 'rgba(1,24,14,.96)', 46, 1, t);
      line(ctx, SEAM, Math.round((op.done / STITCHES) * (SEAM.length - 1)), SEAM.length - 1, '#ff7d9a', 22, 1, t);
      ctx.lineCap = 'round';
      const pts = Array.from({ length: op.done }, (_, i) => op.stitchAt(i));
      if (op.done) pts.push([op.x, op.y]);
      for (const [color, wide] of [['#04110b', 13], ['#d9e6e2', 5]] as const) {
        ctx.strokeStyle = color;
        ctx.lineWidth = wide;
        ctx.beginPath();
        pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
        ctx.stroke();
      }
      const [x, y] = op.stitchAt(op.done);
      target(ctx, x, y, t, '#ffe27a');
    }
  }

  /** The finished painting, but only as far as he has come, and with soft edges. */
  private stitched(done: number): HTMLCanvasElement | null {
    const all = picture('op-6');
    if (!ready(all)) return null;
    const c = (this.seam ??= document.createElement('canvas'));
    if (this.seamAt === done) return c;
    this.seamAt = done;
    c.width = OP_W;
    c.height = OP_H;
    const g = c.getContext('2d')!;
    g.filter = 'blur(16px)';
    line(g, SEAM, 0, Math.round((done / STITCHES) * (SEAM.length - 1)), '#fff', 104);
    g.filter = 'none';
    g.globalCompositeOperation = 'source-in';
    g.drawImage(all, -25, -20, OP_W * 1.05, OP_H * 1.05);
    return c;
  }

  /** Dark down there: a lamp follows the hand. */
  private gloom(ctx: Ctx, x: number, y: number, deep = 0.74): void {
    const g = ctx.createRadialGradient(x, y, 70, x, y, 430);
    g.addColorStop(0, 'rgba(0,9,6,0)');
    g.addColorStop(1, `rgba(0,9,6,${deep})`);
    ctx.fillStyle = g;
    ctx.fillRect(-60, -60, OP_W + 120, OP_H + 120);
  }

  private thing(ctx: Ctx, id: string, x: number, y: number, w: number, h: number, turn: number): void {
    const img = picture(`op-${id}`);
    if (!ready(img)) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(turn);
    ctx.drawImage(img, -w / 2, -h / 2, w, h);
    ctx.restore();
  }

  private rim(ctx: Ctx, gape: number, t: number): void {
    ctx.lineJoin = 'round';
    this.hole(ctx, gape, t, 14);
    ctx.lineWidth = 46;
    ctx.strokeStyle = 'rgba(0,14,12,.55)';
    ctx.stroke();
    this.hole(ctx, gape, t, 4);
    ctx.lineWidth = 28;
    ctx.strokeStyle = '#0c6b41';
    ctx.stroke();
    this.hole(ctx, gape, t, 0);
    ctx.lineWidth = 15;
    ctx.strokeStyle = '#2fd985';
    ctx.stroke();
    // A wet light along the upper left.
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineWidth = 6;
    ctx.strokeStyle = 'rgba(235,255,246,.85)';
    ctx.beginPath();
    for (let i = 0; i <= 16; i++) {
      const a = PI * (1.12 + (i / 16) * 0.3);
      ctx.lineTo(500 + squircle(cos(a)) * 500, 416 + squircle(sin(a)) * 414 * gape - 3);
    }
    ctx.stroke();
    ctx.restore();
  }

  /** Vex's own hands, holding himself open. */
  private hooks(ctx: Ctx, op: Operation, gape: number): void {
    const tense = 2.5 * sin(op.time * 21) * op.open;
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(180 + tense, 416 + side * 414 * gape * squircle(0.72));
      ctx.scale(1, side);
      hand(ctx, '#38e08c');
      ctx.restore();
    }
  }

  /** What is on its way out lies over the rim. */
  private above(ctx: Ctx, op: Operation): void {
    const o = op.held;
    if (o) {
      const wriggle = o.id === 'fish' ? 0.3 * sin(op.time * 32) : 0.05 * sin(op.time * 6);
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,.55)';
      ctx.shadowBlur = 26;
      ctx.shadowOffsetY = 18;
      this.thing(ctx, o.id, o.x, o.y, o.box[2] * 1.06, o.box[3] * 1.06, wriggle);
      ctx.restore();
    }
    if (op.step === 'heart' && op.chrome) {
      const c = op.chromeAt, img = picture(op.chrome);
      const s = 200 * (1 + 0.12 * this.ring + (c.held ? 0.08 : 0));
      glow(ctx, c.x, c.y, 150, 'rgba(120,255,220,.4)');
      if (ready(img)) ctx.drawImage(img, c.x - s / 2, c.y - s / 2, s, s);
      if (!c.set && !c.held) target(ctx, c.x, c.y, op.time, '#ffffff', 96);
    }
  }

  private loose(ctx: Ctx, dt: number): void {
    for (const f of this.flying) {
      f.life -= dt;
      f.vy += 1500 * dt;
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.turn += dt * 7;
      const img = picture(`op-${f.id}`);
      if (ready(img)) this.thing(ctx, f.id, f.x, f.y, img.naturalWidth * 0.8, img.naturalHeight * 0.8, f.turn);
    }
    this.flying = this.flying.filter((f) => f.life > 0);
    for (const d of this.drops) {
      if (d.life <= 0) continue;
      d.life -= dt;
      d.vy += 1300 * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      const v = hypot(d.vx, d.vy), long = 1 + min(1.6, v / 520);
      ctx.save();
      ctx.translate(d.x, d.y);
      ctx.rotate(Math.atan2(d.vy, d.vx));
      ctx.globalAlpha = min(1, d.life * 3);
      ctx.fillStyle = '#04271a';
      ctx.beginPath();
      ctx.ellipse(0, 0, d.r * long + 2.5, d.r / long + 2.5, 0, 0, 7);
      ctx.fill();
      ctx.fillStyle = d.color;
      ctx.beginPath();
      ctx.ellipse(0, 0, d.r * long, d.r / long, 0, 0, 7);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.75)';
      ctx.beginPath();
      ctx.ellipse(d.r * 0.2, -d.r * 0.28, d.r * 0.36, d.r * 0.16, 0, 0, 7);
      ctx.fill();
      ctx.restore();
    }
  }

  private tool(ctx: Ctx, op: Operation): void {
    if (op.step === 'done') return;
    const j = op.hurt > 0 ? 9 * sin(op.time * 70) : 0;
    ctx.save();
    ctx.translate(op.x + j, op.y);
    ctx.shadowColor = 'rgba(0,0,0,.5)';
    ctx.shadowBlur = 18;
    ctx.shadowOffsetX = 12;
    ctx.shadowOffsetY = 16;
    ctx.rotate(op.cutting ? 0.06 * sin(op.time * 16) : 0);
    if (op.step === 'cut') scalpel(ctx);
    else if (op.step === 'sew' || op.step === 'nerves') needle(ctx);
    else if (op.step === 'heart' && op.chromeAt.set) ctx.translate(120, 120);
    else tweezers(ctx, !!op.held);
    ctx.shadowColor = 'transparent';
    ctx.translate(152, 156);
    ctx.rotate(-PI / 4);
    hand(ctx, '#38e08c');
    ctx.restore();
  }
}

const squircle = (v: number): number => Math.sign(v) * abs(v) ** 0.72;

function glow(ctx: Ctx, x: number, y: number, r: number, color: string): void {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.restore();
}

function line(ctx: Ctx, pts: readonly (readonly [number, number])[], from: number, to: number, color: string, wide: number, wobble = 0, t = 0): void {
  if (to - from < 1) return;
  ctx.strokeStyle = color;
  ctx.lineWidth = wide;
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.beginPath();
  for (let i = from; i <= to; i++) ctx.lineTo(pts[i][0], pts[i][1] + wobble * 2.4 * sin(t * 3 + i * 0.3));
  ctx.stroke();
}

function thread(ctx: Ctx, a: readonly [number, number], b: readonly [number, number], t: number): void {
  const mx = (a[0] + b[0]) / 2 + 10 * sin(t * 4), my = (a[1] + b[1]) / 2 + 22;
  for (const [color, wide] of [['rgba(0,20,30,.8)', 17], ['#27c9f2', 9], ['#e8fdff', 3]] as const) {
    ctx.strokeStyle = color;
    ctx.lineWidth = wide;
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]);
    ctx.quadraticCurveTo(mx, my, b[0], b[1]);
    ctx.stroke();
  }
}

/** Here. A ring that breathes. */
function target(ctx: Ctx, x: number, y: number, t: number, color: string, r = 40): void {
  const k = 1 + 0.16 * sin(t * 6);
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(2,20,14,.75)';
  ctx.beginPath();
  ctx.arc(x, y, r * k, 0, 7);
  ctx.stroke();
  ctx.lineWidth = 5;
  ctx.strokeStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r * k, 0, 7);
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, 7, 0, 7);
  ctx.fill();
}

function eyeball(ctx: Ctx, x: number, y: number, r: number, lx: number, ly: number, vx: number): void {
  ctx.save();
  ctx.translate(x, y);
  // The string it hung in trails behind.
  ctx.lineCap = 'round';
  for (const [color, wide] of [['#04271a', 17], ['#2fd985', 10]] as const) {
    ctx.strokeStyle = color;
    ctx.lineWidth = wide;
    ctx.beginPath();
    ctx.moveTo(0, r * 0.7);
    ctx.bezierCurveTo(-vx * 0.1, r * 1.5, -vx * 0.26 + 24, r * 1.3, -vx * 0.36, r * 1.9);
    ctx.stroke();
  }
  const ball = ctx.createRadialGradient(-r * 0.34, -r * 0.4, r * 0.1, 0, 0, r);
  ball.addColorStop(0, '#ffffff');
  ball.addColorStop(0.7, '#e2ede8');
  ball.addColorStop(1, '#8fb0a4');
  ctx.fillStyle = '#03130c';
  ctx.beginPath();
  ctx.arc(0, 0, r + 6, 0, 7);
  ctx.fill();
  ctx.fillStyle = ball;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, 7);
  ctx.fill();
  ctx.strokeStyle = 'rgba(214,52,70,.7)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 7; i++) {
    const a = i * 0.9 + 0.3;
    ctx.beginPath();
    ctx.moveTo(cos(a) * r * 0.96, sin(a) * r * 0.96);
    ctx.quadraticCurveTo(cos(a + 0.2) * r * 0.74, sin(a + 0.2) * r * 0.74, cos(a - 0.05) * r * 0.58, sin(a - 0.05) * r * 0.58);
    ctx.stroke();
  }
  const d = hypot(lx - x, ly - y) || 1, px = ((lx - x) / d) * r * 0.36, py = ((ly - y) / d) * r * 0.36;
  const iris = ctx.createRadialGradient(px, py, r * 0.1, px, py, r * 0.46);
  iris.addColorStop(0, '#0f7d49');
  iris.addColorStop(0.8, '#2fd985');
  iris.addColorStop(1, '#063d26');
  ctx.fillStyle = iris;
  ctx.beginPath();
  ctx.arc(px, py, r * 0.46, 0, 7);
  ctx.fill();
  ctx.fillStyle = '#020806';
  ctx.beginPath();
  ctx.arc(px, py, r * 0.21, 0, 7);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(px - r * 0.14, py - r * 0.17, r * 0.11, 0, 7);
  ctx.fill();
  ctx.restore();
}

/** Three soft fingers and a thumb. The wrist points down. */
function hand(ctx: Ctx, color: string): void {
  const blob = (): void => {
    ctx.beginPath();
    ctx.moveTo(-40, 74);
    ctx.bezierCurveTo(-60, 30, -58, -6, -40, -20);
    ctx.bezierCurveTo(-46, -50, -20, -54, -16, -26);
    ctx.bezierCurveTo(-14, -62, 16, -62, 16, -26);
    ctx.bezierCurveTo(20, -52, 46, -48, 40, -14);
    ctx.bezierCurveTo(72, -8, 70, 24, 44, 24);
    ctx.bezierCurveTo(46, 44, 40, 62, 34, 74);
    ctx.closePath();
  };
  ctx.save();
  ctx.lineJoin = 'round';
  blob();
  ctx.strokeStyle = '#04271a';
  ctx.lineWidth = 13;
  ctx.stroke();
  const g = ctx.createLinearGradient(-50, -60, 50, 74);
  g.addColorStop(0, '#8dffc4');
  g.addColorStop(0.4, color);
  g.addColorStop(1, '#0d7a48');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(4,60,36,.55)';
  ctx.lineWidth = 5;
  for (const fx of [-17, 16]) {
    ctx.beginPath();
    ctx.moveTo(fx, -24);
    ctx.lineTo(fx * 0.9, 0);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,255,255,.8)';
  ctx.beginPath();
  ctx.ellipse(-33, -10, 6, 17, 0.25, 0, 7);
  ctx.fill();
  ctx.restore();
}

const STEEL = (ctx: Ctx, w: number): CanvasGradient => {
  const g = ctx.createLinearGradient(-w, 0, w, 0);
  g.addColorStop(0, '#5d707b');
  g.addColorStop(0.35, '#f3fbff');
  g.addColorStop(0.6, '#a9bcc6');
  g.addColorStop(1, '#3c4b54');
  return g;
};

/** The point is at 0,0 and the shaft goes down to the right, into the hand. */
function scalpel(ctx: Ctx): void {
  ctx.save();
  ctx.rotate(-PI / 4);
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#05100f';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(22, 26, 15, 84);
  ctx.lineTo(-11, 84);
  ctx.quadraticCurveTo(-9, 34, 0, 0);
  ctx.closePath();
  ctx.stroke();
  ctx.fillStyle = STEEL(ctx, 18);
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(-13, 80, 30, 190, 8);
  ctx.stroke();
  ctx.fillStyle = STEEL(ctx, 22);
  ctx.fill();
  ctx.fillStyle = 'rgba(10,24,28,.5)';
  for (let i = 0; i < 6; i++) ctx.fillRect(-9, 112 + i * 13, 22, 5);
  ctx.restore();
}

function needle(ctx: Ctx): void {
  ctx.save();
  ctx.lineCap = 'round';
  for (const [color, wide] of [['#05100f', 17], ['#b8cad3', 9], ['#ffffff', 3]] as const) {
    ctx.strokeStyle = color;
    ctx.lineWidth = wide;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(16, 74, 70, 118, 142, 138);
    ctx.stroke();
  }
  ctx.restore();
}

function tweezers(ctx: Ctx, shut: boolean): void {
  ctx.save();
  ctx.rotate(-PI / 4);
  const gap = shut ? 5 : 24;
  ctx.lineCap = 'round';
  for (const side of [-1, 1]) for (const [color, wide] of [['#05100f', 20], ['#9db0bb', 12], ['#f5fcff', 3.5]] as const) {
    ctx.strokeStyle = color;
    ctx.lineWidth = wide;
    ctx.beginPath();
    ctx.moveTo(side * gap, 0);
    ctx.quadraticCurveTo(side * (gap + 16), 120, side * 5, 246);
    ctx.stroke();
  }
  ctx.restore();
}
