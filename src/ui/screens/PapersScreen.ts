import { artUrl } from '../../assets/artFiles';
import { sfx } from '../../audio/AudioEngine';
import { type Form, Papers, type PaperEvent, PENS, type Stamp, STEPS, ZONE } from '../../game/detours/Papers';
import { tr } from '../../i18n';
import { input } from '../../input/InputManager';
import { ENDS, endCount } from '../../rpg/Ends';
import { inkOf, recolour } from '../face/VexInk';
import { vexCell } from '../Faces';
import { DetourScreen, type Finger } from './DetourScreen';

const { sin, cos, PI, min, max, random, abs, exp } = Math;
/** Green, red and violet, as the stamps are painted. */
const INK = ['#5fae2c', '#e0392f', '#9b4ad0'] as const;
/** Cells on the painted sheet, four by four. */
const CELL = { form: 0, stamp: 4, pad: 7, mark: 8, bell: 11, pile: 12, tickets: 13, hatch: 14, plant: 15 } as const;
const PAPER = { w: 196, h: 226 } as const;

interface Speck { x: number; y: number; vx: number; vy: number; r: number; life: number; color: string }

export interface PapersPlan {
  again: boolean;
  done(): void;
}

/** The archive is only open to the dead. Vex has all the papers for it, and a stamp in each hand. */
export class PapersScreen extends DetourScreen {
  private papers = new Papers(1);
  private plan: PapersPlan | null = null;
  private readonly sheet = new Image();
  private readonly office = new Image();
  private readonly deaths = new Map<number, HTMLImageElement>();
  /** What the forms are about: his own deaths, if there are any. */
  private about: number[] = [];
  private specks: Speck[] = Array.from({ length: 90 }, () => ({ x: 0, y: 0, vx: 0, vy: 0, r: 0, life: 0, color: '' }));
  private nextSpeck = 0;
  private wall: HTMLCanvasElement | null = null;
  /** All his faces, in the colour he wears. */
  private self: HTMLCanvasElement | null = null;
  private selfInk = '';
  private shake = 0;
  private t = 0;
  private ended = 0;
  /** Seconds since each stamp came down, and where it came down. */
  private hit = [9, 9, 9];
  private aimAt: [number, number][] = [[0, 0], [0, 0], [0, 0]];
  private held = 0;
  private size = { w: 560, h: 1000 };

  prepare(plan: PapersPlan): void {
    this.plan = plan;
    const own = ENDS.map((e, i) => [i, endCount(e.id)] as const).filter(([, n]) => n > 0);
    this.about = own.length > 2 ? own.flatMap(([i, n]) => Array<number>(min(3, n)).fill(i)) : ENDS.map((_, i) => i);
    this.papers = new Papers(this.about.length);
    this.papers.on = (e, f, s) => this.happened(e, f, s);
    this.sheet.src = artUrl('dt-papers');
    this.office.onload = () => (this.wall = null);
    this.office.src = artUrl('dt-office');
    for (const i of new Set(this.about)) if (!this.deaths.has(i)) {
      const img = new Image();
      img.src = artUrl(`die_${ENDS[i].id}`);
      this.deaths.set(i, img);
    }
    if (!this.self || this.selfInk !== inkOf()) {
      this.selfInk = inkOf();
      void facesOf().then((c) => (this.self = c)).catch(() => undefined);
    }
    for (const d of this.specks) d.life = 0;
    this.shake = this.t = this.ended = this.held = 0;
    this.hit = [9, 9, 9];
    this.begin(plan.again, 'k17-01', 'k17-02', 'k17-03');
    this.feel('sly', 3);
    sfx.sound('bell', undefined, 0.6, 1.5);
  }

  protected helper(): string {
    return tr`Låt krukväxten göra det`;
  }

  paint(): void {
    this.el.innerHTML = this.frame(STEPS, this.papers.over ? STEPS : this.papers.round, '');
    this.settle();
    this.aim();
  }

  private aim(): void {
    const p = this.papers;
    this.tell(
      p.over || p.last?.split ? tr`Godkänt!`
      : p.last ? tr`I två exemplar! Slå två olika stämplar samtidigt`
      : p.round === 0 ? tr`Samma färg som kanten: ${p.done}/${p.plan.need}`
      : p.round === 1 ? tr`Nya regler. Gå på märket, färgen ljuger: ${p.done}/${p.plan.need}`
      : tr`Från båda håll. Rör inte maten: ${p.done}/${p.plan.need}`
    );
  }

  // ---------------------------------------------------------------- Hands

  protected touched(f: Finger): void {
    const { w, h } = this.size;
    if (f.y < h * 0.3) return;
    this.strike(this.nearest(f.x, w));
  }
  private nearest(x: number, w: number): Stamp {
    const step = this.step;
    return max(0, min(2, Math.round((x - w / 2) / step) + 1)) as Stamp;
  }
  private get step(): number {
    return min(190, this.size.w / 3.05);
  }

  private strike(s: Stamp): void {
    const p = this.papers;
    if (p.over || this.hit[s] < 0.12) return;
    const f = p.target;
    this.hit[s] = 0;
    this.aimAt[s] = p.last ? [this.size.w / 2 + (s - 1) * 74, this.beltY(0) + 26] : f ? this.place(f) : [this.size.w / 2 + (s - 1) * this.step, this.beltY(0)];
    p.stamp(s);
    if (!f && !p.last) sfx.sound('hit-armour', undefined, 0.3);
  }

  private happened(e: PaperEvent, f: Form | null, s: Stamp | null): void {
    const [x, y] = f ? this.place(f) : [this.size.w / 2, this.beltY(0)];
    if (e === 'right') {
      sfx.sound('stamp', undefined, 0.95, 0.95 + min(8, this.papers.streak) * 0.02, 0.02, 'impact');
      sfx.prize(min(6, 1 + this.papers.streak / 3), 0.12);
      this.spray(x, y, 9, INK[s!], 190);
      this.shake = 0.35;
      input.rumble(0.35, 0.4, 70);
      if (this.papers.round === 1 && this.papers.done === 3) this.once('k17-05', 'k17-06');
      if (this.papers.streak === 6) this.feel('laugh', 1.6);
    } else if (e === 'wrong' || e === 'lunch' || e === 'late') {
      sfx.sound('wrong', undefined, 0.7);
      this.shake = 0.9;
      input.rumble(0.7, 0.4, 200);
      this.feel(e === 'late' ? 'scared' : 'angry', 1.4);
      this.spray(x, y, 16, '#e0392f', 260);
      if (e === 'lunch') this.once('k17-04');
    } else if (e === 'again') {
      sfx.sound('gasp', undefined, 0.8);
      if (this.papers.bad >= 2) this.offer = true;
      queueMicrotask(() => this.repaint());
    } else if (e === 'round') {
      sfx.jingle('quest-step');
      this.offer = false;
      this.feel('glad', 1.8);
      if (this.papers.last) {
        this.hush();
        this.say('k17-07', 'k17-08');
      }
      queueMicrotask(() => this.repaint());
    } else if (e === 'half') {
      sfx.sound('stamp', undefined, 0.8, 0.8);
      this.shake = 0.4;
    } else if (e === 'both') {
      sfx.sound('squelch', undefined, 1, 0.8);
      sfx.jingle('gold-rain', 0.4);
      this.shake = 1.5;
      this.spray(x, y, 46, '#2fd985', 420);
      this.feel('wow', 3);
      input.rumble(0.9, 0.9, 380);
      this.hush();
      this.say('k17-09');
    } else if (e === 'done') {
      this.ended = 0.001;
      sfx.jingle('quest-done');
      queueMicrotask(() => this.repaint());
    }
  }

  private spray(x: number, y: number, n: number, color: string, power: number): void {
    for (let i = 0; i < n; i++) {
      const d = this.specks[(this.nextSpeck = (this.nextSpeck + 1) % this.specks.length)];
      const a = random() * PI * 2, v = power * (0.3 + random() * 0.7);
      Object.assign(d, { x, y, vx: cos(a) * v, vy: sin(a) * v - power * 0.4, r: 2 + random() * 5, life: 0.5 + random() * 0.5, color });
    }
  }

  update(dt: number): void {
    const p = this.papers;
    this.t += dt;
    this.shake = max(0, this.shake - dt * 2.6);
    for (let i = 0; i < 3; i++) this.hit[i] += dt;
    // Left, down or up, and right. One push is one stamp.
    const mx = input.moveX, my = input.moveY;
    const way = abs(mx) < 0.5 && abs(my) < 0.5 ? 0 : abs(mx) > abs(my) ? (mx < 0 ? 1 : 3) : 2;
    if (way && way !== this.held && input.device !== 'touch') this.strike((way - 1) as Stamp);
    this.held = way;
    if (input.consumePress('jump')) this.strike(1);
    if (this.busy && !(p.round === 0 && p.done === 0 && this.line === 'k17-01')) p.update(dt);
    this.aim();
    this.live(dt, p.last ? 'think' : p.streak > 5 ? 'glad' : 'plain');
    if (this.ended > 0 && !this.talking && (this.ended += dt) > 0.7) return this.finish();
    this.draw(dt);
  }

  // ---------------------------------------------------------------- The picture

  private beltY(lane: 0 | 1): number {
    const { h } = this.size;
    const two = this.papers.plan.lanes === 2 && !this.papers.last;
    return two ? h * 0.4 + (lane - 0.5) * min(230, h * 0.31) : h * 0.41;
  }

  private place(f: Form): [number, number] {
    const { w } = this.size;
    // What can be stamped is always on the screen, however narrow it is.
    const k = (f.at - (ZONE.from + ZONE.to) / 2) / (ZONE.to - ZONE.from);
    const x = w / 2 + (f.lane ? -1 : 1) * k * min(w * 0.86, 760);
    return [x, this.beltY(f.lane) + sin(this.t * 9 + f.about) * 1.5];
  }

  /** One thing off the sheet, `size` wide, with its middle on x, y. */
  private thing(cell: number, x: number, y: number, size: number, turn = 0, wide = 1): void {
    if (!this.sheet.naturalWidth) return;
    const { ctx } = this;
    ctx.save();
    ctx.translate(x, y);
    if (turn) ctx.rotate(turn);
    ctx.scale(wide, 1);
    ctx.drawImage(this.sheet, (cell % 4) * 256, Math.floor(cell / 4) * 256, 256, 256, -size / 2, -size / 2, size, size);
    ctx.restore();
  }

  private draw(dt: number): void {
    const { canvas, ctx, t } = this;
    const box = canvas.getBoundingClientRect(), d = min(2, devicePixelRatio || 1);
    const cw = max(1, Math.round(box.width * d)), ch = max(1, Math.round(box.height * d));
    if (canvas.width !== cw || canvas.height !== ch) {
      canvas.width = cw;
      canvas.height = ch;
      this.wall = null;
    }
    const k = min(cw / 560, ch / 700);
    const w = cw / k, h = ch / k;
    this.size = { w, h };
    const jolt = this.calm.matches ? 0 : this.shake;
    this.view = { x: (random() - 0.5) * jolt * 14 * k, y: (random() - 0.5) * jolt * 12 * k, k };
    this.wall ??= painted(this.office, cw, ch) ?? cabinets(cw, ch, k);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(this.wall, 0, 0);
    ctx.setTransform(k, 0, 0, k, this.view.x, this.view.y);
    this.view.x = this.view.y = 0;

    const p = this.papers;
    const desk = h - 210;
    // What has always stood here.
    if (w > 900) {
      this.thing(CELL.plant, w * 0.5 - 520, desk - 74, 190, sin(t * 0.8) * 0.02);
      this.thing(CELL.tickets, w * 0.5 + 545, desk - 74, 210);
    }
    this.thing(CELL.hatch, w / 2, this.beltY(0) - (p.plan.lanes === 2 && !p.last ? 150 : 205), 190);
    if (!p.last) for (let lane = 0 as 0 | 1; lane < p.plan.lanes; lane++) this.belt(lane);
    if (!p.last) for (const f of p.forms) this.form(f, f === p.target);
    else this.duplicate();
    this.desk(desk);
    this.pens(this.beltY(0) - (p.plan.lanes === 2 && !p.last ? 150 : 205));
    for (const s of [0, 1, 2] as const) this.stamp(s);
    this.fly(dt);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }

  private belt(lane: 0 | 1): void {
    const { ctx, t } = this;
    const { w } = this.size;
    const y = this.beltY(lane) + 78, way = lane ? -1 : 1;
    ctx.fillStyle = '#14100c';
    ctx.fillRect(-20, y - 26, w + 40, 58);
    const g = ctx.createLinearGradient(0, y - 24, 0, y + 24);
    g.addColorStop(0, '#5a4a38');
    g.addColorStop(0.25, '#33291e');
    g.addColorStop(1, '#17120c');
    ctx.fillStyle = g;
    ctx.fillRect(-20, y - 22, w + 40, 44);
    ctx.fillStyle = 'rgba(0,0,0,.42)';
    const run = ((t * 74 * way) % 46 + 46) % 46;
    for (let x = -46 + run; x < w + 46; x += 46) {
      ctx.beginPath();
      ctx.moveTo(x, y - 22);
      ctx.lineTo(x + 9 * way, y);
      ctx.lineTo(x, y + 22);
      ctx.lineTo(x + 7, y + 22);
      ctx.lineTo(x + 7 + 9 * way, y);
      ctx.lineTo(x + 7, y - 22);
      ctx.fill();
    }
    ctx.fillStyle = '#c9974a';
    ctx.fillRect(-20, y - 26, w + 40, 4);
    ctx.fillRect(-20, y + 22, w + 40, 4);
  }

  private form(f: Form, next: boolean): void {
    const { ctx, t } = this;
    let [x, y] = this.place(f);
    ctx.save();
    const wide = this.papers.plan.lanes === 2 ? 0.82 : 1;
    if (f.gone > 0) {
      const g = f.gone;
      if (f.right && f.got !== null) {
        // It is let go in through the hatch.
        const go = max(0, g - 0.16) / 0.5;
        y -= go * go * 260;
        ctx.globalAlpha = max(0, 1 - go * 0.9);
        ctx.translate(x, y);
        ctx.scale(1 - go * 0.62, 1 - go * 0.62);
      } else {
        // Crumpled up and thrown over the shoulder.
        ctx.globalAlpha = max(0, 1 - g * 1.2);
        ctx.translate(x + (f.lane ? -1 : 1) * g * 160, y + g * g * 900 - g * 300);
        ctx.rotate((f.lane ? -1 : 1) * g * 6);
        ctx.scale(1 - g * 0.5, 1 - g * 0.5);
      }
    } else ctx.translate(x, y);
    ctx.scale(wide, wide);
    ctx.rotate(sin(f.about * 3.7) * 0.05);
    if (next) {
      ctx.shadowColor = '#fff1b0';
      ctx.shadowBlur = 26 + sin(t * 9) * 8;
    }
    if (f.wants === null) {
      sandwich(ctx);
      ctx.restore();
      return;
    }
    this.thing(CELL.form + f.edge, 0, 0, 236, 0, PAPER.w / 200);
    ctx.shadowBlur = 0;
    const death = this.about[f.about % this.about.length];
    // A photograph from the scene, over the first lines.
    const img = this.deaths.get(death);
    ctx.fillStyle = '#efe0b6';
    ctx.beginPath();
    ctx.roundRect(-62, -78, 142, 92, 6);
    ctx.fill();
    ctx.strokeStyle = 'rgba(70,45,18,.45)';
    ctx.lineWidth = 2;
    ctx.stroke();
    if (img?.naturalWidth) {
      const s = min(130 / img.naturalWidth, 82 / img.naturalHeight), iw = img.naturalWidth * s, ih = img.naturalHeight * s;
      ctx.drawImage(img, 9 - iw / 2, -32 - ih / 2, iw, ih);
    }
    // The box where it is to be stamped, with the mark it wants in pencil.
    ctx.fillStyle = 'rgba(239,224,182,.96)';
    ctx.beginPath();
    ctx.roundRect(-40, 20, 98, 76, 6);
    ctx.fill();
    ctx.setLineDash([7, 5]);
    ctx.strokeStyle = '#6a4a22';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.setLineDash([]);
    if (f.got === null || f.gone < 0.07) {
      ctx.save();
      ctx.globalAlpha *= 0.62;
      ctx.filter = 'grayscale(1) brightness(.42)';
      this.thing(CELL.mark + f.wants, 9, 58, 78);
      ctx.restore();
    } else {
      const land = 1 + exp(-(f.gone - 0.07) * 26) * 0.5;
      this.thing(CELL.mark + f.got, 9, 54, 112 * land, -0.16 + f.about * 0.05);
      if (!f.right) {
        ctx.strokeStyle = '#e0392f';
        ctx.lineWidth = 11;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-70, -80);
        ctx.lineTo(76, 88);
        ctx.moveTo(76, -80);
        ctx.lineTo(-70, 88);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  /** The last form. It is big, there are two boxes, and he is in the middle. */
  private duplicate(): void {
    const { ctx } = this;
    const l = this.papers.last!;
    const x = this.size.w / 2, y = this.beltY(0) + 24;
    const drop = max(0, 1 - l.t * 1.8);
    const apart = l.split > 0 ? min(1, l.split * 1.5) : 0;
    const pull = apart * apart * (3 - 2 * apart);
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(x + side * pull * 118, y - drop * 420);
      ctx.rotate(side * pull * 0.14);
      ctx.beginPath();
      // Torn down the middle, right through him.
      ctx.moveTo(0, -260);
      for (let i = 0; i <= 12; i++) ctx.lineTo(sin(i * 2.4) * 9, -220 + i * 38);
      ctx.lineTo(side * 330, 260);
      ctx.lineTo(side * 330, -260);
      ctx.clip();
      this.thing(CELL.form + 2, 0, 0, 390, 0, 1.12);
      for (const s of [0, 2] as const) {
        const bx = (s - 1) * 82;
        ctx.fillStyle = 'rgba(239,224,182,.96)';
        ctx.strokeStyle = '#6a4a22';
        ctx.lineWidth = 3;
        ctx.setLineDash([9, 6]);
        ctx.beginPath();
        ctx.roundRect(bx - 62, 44, 124, 104, 8);
        ctx.fill();
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#6a4a22';
        ctx.font = '900 46px sans-serif';
        ctx.textAlign = 'center';
        if (!l.split) ctx.fillText(s ? '2' : '1', bx, 113);
        else this.thing(CELL.mark + s, bx, 96, 132, side * -0.1);
      }
      this.himself(l.split > 0 ? 'scream' : l.first !== null && l.since < 0.5 ? 'nervous' : 'smug', -52);
      ctx.restore();
    }
    if (l.split > 0 && pull > 0.2) {
      // Strands that will not let go at first.
      ctx.strokeStyle = '#2fd985';
      ctx.lineCap = 'round';
      for (let i = 0; i < 4; i++) {
        const gone = min(1, max(0, l.split - 0.5 - i * 0.12) * 3);
        if (gone >= 1) continue;
        ctx.lineWidth = 9 * (1 - pull * 0.6) * (1 - gone);
        const sy = y - 74 + i * 22;
        ctx.beginPath();
        ctx.moveTo(x - pull * 112, sy);
        ctx.quadraticCurveTo(x, sy + 26 + pull * 22, x + pull * 112, sy);
        ctx.stroke();
      }
    }
  }

  /** His own painted face, on his own form. */
  private himself(mood: string, y: number): void {
    const { ctx, t } = this;
    if (!this.self) return;
    const [col, row] = vexCell(mood), cell = this.self.height / 4;
    const size = 250, beat = sin(t * 4) * 0.02;
    ctx.save();
    ctx.translate(0, y + size / 2);
    ctx.scale(1 + beat, 1 - beat);
    ctx.drawImage(this.self, col * cell, row * cell, cell, cell, -size / 2, -size, size, size);
    ctx.restore();
  }

  private desk(y: number): void {
    const { ctx } = this;
    const { w, h } = this.size;
    const g = ctx.createLinearGradient(0, y, 0, h);
    g.addColorStop(0, '#7a4c26');
    g.addColorStop(0.09, '#5a3518');
    g.addColorStop(1, '#23130a');
    ctx.fillStyle = g;
    ctx.fillRect(-20, y, w + 40, h - y + 20);
    ctx.fillStyle = 'rgba(255,214,140,.35)';
    ctx.fillRect(-20, y, w + 40, 3);
    ctx.strokeStyle = 'rgba(20,9,3,.4)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.moveTo(-20, y + 26 + i * 40);
      ctx.bezierCurveTo(w * 0.3, y + 18 + i * 42, w * 0.6, y + 36 + i * 38, w + 20, y + 24 + i * 40);
      ctx.stroke();
    }
    if (w > 900) {
      this.thing(CELL.pile, w / 2 - 380, y + 30, 180);
      this.thing(CELL.bell, w / 2 + 380, y + 50, 130);
    }
  }

  /** Three red pens. When they are gone the round begins again. */
  private pens(y: number): void {
    const { ctx } = this;
    if (this.papers.last) return;
    for (let i = 0; i < PENS; i++) {
      const on = i < this.papers.pens;
      const x = this.size.w / 2 - 190 + i * 32;
      ctx.save();
      ctx.translate(x, y + 10);
      ctx.rotate(0.22);
      ctx.globalAlpha = on ? 1 : 0.28;
      ctx.fillStyle = '#12090a';
      ctx.fillRect(-7, -29, 14, 44);
      ctx.fillStyle = on ? '#e0392f' : '#5b5552';
      ctx.fillRect(-5, -27, 10, 30);
      ctx.fillStyle = '#f2d9a6';
      ctx.beginPath();
      ctx.moveTo(-5, 3);
      ctx.lineTo(5, 3);
      ctx.lineTo(0, 14);
      ctx.fill();
      ctx.restore();
    }
  }

  private stamp(s: Stamp): void {
    const { t } = this;
    const { w, h } = this.size;
    const x0 = w / 2 + (s - 1) * this.step, y0 = h - 108;
    const at = this.hit[s];
    // Up over the form and down on it in seven hundredths of a second, and then back home.
    const there = at < 0.07 ? at / 0.07 : at < 0.15 ? 1 : max(0, 1 - (at - 0.15) / 0.2);
    const k = there * there * (3 - 2 * there);
    const [ax, ay] = this.aimAt[s];
    const x = x0 + (ax - x0) * k, y = y0 + (ay - 60 - y0) * k - sin(k * PI) * 40;
    const size = min(178, this.step * 0.98);
    const { ctx } = this;
    if (k < 0.5) {
      ctx.fillStyle = 'rgba(0,0,0,.4)';
      ctx.beginPath();
      ctx.ellipse(x0, y0 + size * 0.42, size * 0.46, size * 0.1, 0, 0, 7);
      ctx.fill();
    }
    this.thing(CELL.stamp + s, x, y + sin(t * 2 + s) * 2, size * (1 + 0.06 * k), k * (s - 1) * -0.12);
    // What it says when it lands.
    ctx.save();
    ctx.globalAlpha = 1 - k;
    this.thing(CELL.mark + s, x0, y0 + size * 0.23, size * 0.36);
    ctx.restore();
  }

  private fly(dt: number): void {
    const { ctx } = this;
    for (const d of this.specks) {
      if (d.life <= 0) continue;
      d.life -= dt;
      d.vy += 900 * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      ctx.globalAlpha = min(1, d.life * 3);
      ctx.fillStyle = d.color;
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.r, 0, 7);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // ---------------------------------------------------------------- Ways out

  act(act: string): void {
    if (act === 'help') {
      this.offer = false;
      this.papers.help();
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

/** The whole sheet with his faces. */
async function facesOf(): Promise<HTMLCanvasElement> {
  const inked = recolour(await createImageBitmap(await (await fetch(artUrl('faces_vex'))).blob()));
  const c = document.createElement('canvas');
  c.width = inked.width;
  c.height = inked.height;
  const g = c.getContext('2d')!;
  if (inked instanceof ImageData) g.putImageData(inked, 0, 0);
  else g.drawImage(inked, 0, 0);
  return c;
}

/** Drawers from floor to ceiling, and one lamp. Painted once for each size of the window. */
/** The painted office, a little darker in the middle where the papers go by. Null until it has arrived. */
function painted(img: HTMLImageElement, w: number, h: number): HTMLCanvasElement | null {
  if (!img.naturalWidth) return null;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!, s = max(w / img.naturalWidth, h / img.naturalHeight);
  g.drawImage(img, (w - img.naturalWidth * s) / 2, (h - img.naturalHeight * s) / 2, img.naturalWidth * s, img.naturalHeight * s);
  g.fillStyle = 'rgba(6,10,10,.34)';
  g.fillRect(0, 0, w, h);
  return c;
}

function cabinets(w: number, h: number, k: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  g.fillStyle = '#0c1413';
  g.fillRect(0, 0, w, h);
  const dw = 148 * k, dh = 92 * k;
  const x0 = (w / 2) % dw - dw * 1.5;
  for (let y = -dh * 0.4, row = 0; y < h; y += dh, row++) for (let x = x0, col = 0; x < w + dw; x += dw, col++) {
    const odd = sin(row * 12.9 + col * 78.2) * 0.5 + 0.5;
    const open = odd > 0.93 ? 5 * k : 0;
    const wood = g.createLinearGradient(x, y, x, y + dh);
    wood.addColorStop(0, `hsl(${26 + odd * 8} 34% ${19 + odd * 5}%)`);
    wood.addColorStop(1, `hsl(${22 + odd * 8} 38% ${10 + odd * 3}%)`);
    g.fillStyle = '#060807';
    g.fillRect(x, y, dw, dh);
    g.fillStyle = wood;
    g.fillRect(x + 4 * k, y + 4 * k + open, dw - 8 * k, dh - 8 * k);
    g.fillStyle = 'rgba(255,220,160,.09)';
    g.fillRect(x + 4 * k, y + 4 * k + open, dw - 8 * k, 2 * k);
    // A brass frame with a label in it, and a handle.
    g.fillStyle = '#8c6a34';
    g.fillRect(x + dw / 2 - 27 * k, y + 22 * k + open, 54 * k, 21 * k);
    g.fillStyle = odd > 0.3 ? '#cdbb8c' : '#8f9f84';
    g.fillRect(x + dw / 2 - 23 * k, y + 25 * k + open, 46 * k, 15 * k);
    g.fillStyle = 'rgba(60,40,18,.6)';
    g.fillRect(x + dw / 2 - 17 * k, y + 31 * k + open, (18 + odd * 16) * k, 3 * k);
    g.strokeStyle = '#b48a45';
    g.lineWidth = 4 * k;
    g.beginPath();
    g.arc(x + dw / 2, y + 56 * k + open, 13 * k, 0.15 * PI, 0.85 * PI);
    g.stroke();
    if (odd > 0.93 || odd < 0.05) {
      g.fillStyle = '#d8c594';
      g.fillRect(x + (30 + odd * 60) * k, y - 9 * k + open, 34 * k, 14 * k);
    }
  }
  const light = g.createRadialGradient(w / 2, h * 0.3, 0, w / 2, h * 0.34, max(w, h) * 0.56);
  light.addColorStop(0, 'rgba(255,196,96,.34)');
  light.addColorStop(0.32, 'rgba(120,96,40,.12)');
  light.addColorStop(0.66, 'rgba(4,10,10,.66)');
  light.addColorStop(1, 'rgba(2,5,6,.94)');
  g.fillStyle = light;
  g.fillRect(0, 0, w, h);
  return c;
}

/** Somebody's lunch, in greaseproof paper. */
function sandwich(ctx: CanvasRenderingContext2D): void {
  const layer = (y: number, h: number, color: string, wave = 0): void => {
    ctx.fillStyle = color;
    ctx.strokeStyle = '#1a0f06';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-84, y);
    ctx.lineTo(84, y);
    for (let i = 6; i >= -6; i--) ctx.lineTo(i * 14.5, y + h + (i % 2 ? wave : 0));
    ctx.closePath();
    ctx.stroke();
    ctx.fill();
  };
  ctx.fillStyle = '#e9e2cf';
  ctx.strokeStyle = '#1a0f06';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-104, 72);
  ctx.lineTo(-78, 30);
  ctx.lineTo(88, 26);
  ctx.lineTo(108, 74);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 0;
  layer(30, 26, '#c98a3e');
  layer(14, 12, '#f2a4a0', 5);
  layer(2, 12, '#ffd23f', 9);
  layer(-10, 9, '#62b339', 11);
  ctx.fillStyle = '#d99a4a';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-86, -8);
  ctx.bezierCurveTo(-90, -62, 90, -62, 86, -8);
  ctx.closePath();
  ctx.stroke();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,240,200,.5)';
  ctx.beginPath();
  ctx.ellipse(-26, -38, 30, 7, -0.16, 0, 7);
  ctx.fill();
  // An olive on a stick. It looks back.
  ctx.fillStyle = '#6b4a22';
  ctx.fillRect(18, -86, 4, 46);
  ctx.fillStyle = '#fff';
  ctx.strokeStyle = '#1a0f06';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(20, -84, 14, 0, 7);
  ctx.stroke();
  ctx.fill();
  ctx.fillStyle = '#5d8f1f';
  ctx.beginPath();
  ctx.arc(17, -81, 7, 0, 7);
  ctx.fill();
  ctx.fillStyle = '#0a0f06';
  ctx.beginPath();
  ctx.arc(16, -80, 3.4, 0, 7);
  ctx.fill();
}
