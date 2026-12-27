import { another } from '../../rpg/Emblems';
import { artUrl } from '../../assets/artFiles';
import { sfx } from '../../audio/AudioEngine';
import { STATIONS, type Station, Tuning } from '../../game/detours/Tuning';
import { tr } from '../../i18n';
import { input } from '../../input/InputManager';
import { DetourScreen, type Finger } from './DetourScreen';

const W = 1600;
const H = 900;
/** Where things are in the painting. */
const GLASS = { x: 448, y: 456, w: 714, h: 168 } as const;
const KNOBS = [{ x: 276, y: 708 }, { x: 1322, y: 708 }] as const;
/** An upright phone has room for real ones under the radio. */
const BIG = [{ x: 420, y: 1640 }, { x: 1180, y: 1640 }] as const;
const LAMPS = [526, 663, 797, 936, 1072] as const;
const PHOTO = { x: 1006, y: 262, turn: 0.12 } as const;
/** From one end of a knob to the other. */
const TURN = 2.5;
const { sin, cos, min, max, PI, random, abs } = Math;

/** Three knocks and then two, as a tune. That is what is hummed. */
const TUNE = [0, 2, 4, 1, 3] as const;

export interface RadioPlan {
  again: boolean;
  done(): void;
}

/** Two knobs, five lamps and a week of loneliness. */
export class RadioScreen extends DetourScreen {
  private radio = new Tuning();
  private plan: RadioPlan | null = null;
  /** Which finger holds which knob, and the angle it had. */
  private grips = new Map<number, { knob: 0 | 1; angle: number }>();
  private turns: [number, number] = [0, 0];
  private board = new Image();
  private faces = new Map<string, HTMLImageElement>();
  private t = 0;
  private ended = 0;
  private tick = 0;
  private hum = 0;
  private noteAt = 0;
  private photo: Station | null = null;
  private flash = 0;

  prepare(plan: RadioPlan): void {
    this.plan = plan;
    this.radio = new Tuning();
    this.radio.on = (s) => this.found(s);
    this.board.src = artUrl('dt-radio');
    for (const id of ['npc_radio', 'rb_pipe', 'npc_overseer', 'scene-lamps-small', 'story-h24']) {
      const img = new Image();
      img.src = artUrl(id);
      this.faces.set(id, img);
    }
    this.grips.clear();
    this.turns = [0, 0];
    this.t = this.ended = this.hum = this.flash = 0;
    this.photo = null;
    this.begin(plan.again);
    this.feel('ask', 3);
  }

  protected helper(): string {
    return tr`Låt Kaelen vrida`;
  }

  private get upright(): boolean {
    return this.canvas.height > this.canvas.width;
  }
  private get knobs(): typeof KNOBS | typeof BIG {
    return this.upright ? BIG : KNOBS;
  }

  private get step(): number {
    return STATIONS.filter((s) => s.must && this.radio.found.includes(s.id)).length;
  }

  paint(): void {
    this.el.innerHTML = this.frame(3, this.step, '');
    this.settle();
    this.aim();
  }

  leave(): void {
    super.leave();
    sfx.hiss(0);
  }

  private aim(): void {
    const { radio } = this;
    const keys = input.device === 'touch' ? tr`Vrid på båda rattarna.` : input.device === 'kb' ? tr`Vänster och höger: var. Upp och ner: brus.` : tr`Vänster spak: var. Höger spak: brus.`;
    this.tell(radio.done ? tr`Där är han!` : radio.strength > 0.3 ? tr`Håll still … Någon är där.` : radio.found.length ? tr`Fortsätt leta. ${keys}` : tr`Leta efter Sprak i bruset. ${keys}`);
  }

  protected touched(f: Finger): void {
    const knob = f.x < W / 2 ? 0 : 1;
    this.grips.set(f.id, { knob, angle: Math.atan2(f.y - this.knobs[knob].y, f.x - this.knobs[knob].x) });
    sfx.ui('tick');
  }
  protected moved(f: Finger): void {
    const g = this.grips.get(f.id);
    if (!g || !f.down) return;
    const { x, y } = this.knobs[g.knob];
    const angle = Math.atan2(f.y - y, f.x - x);
    let d = angle - g.angle;
    d = Math.atan2(sin(d), cos(d));
    // Close to the middle a finger jumps from side to side without meaning anything by it.
    const far = Math.hypot(f.x - x, f.y - y);
    g.angle = angle;
    if (far > 26) this.turns[g.knob] += max(-0.4, min(0.4, d)) / (TURN * 2);
  }
  protected let(f: Finger): void {
    this.grips.delete(f.id);
  }

  private found(s: Station): void {
    another('mb-stationer', s.id);
    this.flash = 1;
    this.photo = s;
    this.say(...s.lines);
    input.rumble(0.6, 0.6, 260);
    sfx.sound('unlock', undefined, 0.8);
    if (s.id === 'hum') {
      this.hum = 7;
      this.feel('think', 5);
    } else if (s.id === 'sprak') {
      this.ended = 0.001;
      this.hush();
      sfx.jingle('quest-done');
      this.feel('laugh', 4);
    } else this.feel(s.id === 'queue' ? 'sad' : s.id === 'count' ? 'scared' : 'glad', 4);
    queueMicrotask(() => this.repaint());
  }

  update(dt: number): void {
    const { radio } = this;
    this.t += dt;
    this.flash = max(0, this.flash - dt * 1.4);
    // Slower where something is, so a stick can stop there too.
    const fine = 1 - 0.72 * radio.strength;
    const dead = (v: number): number => (abs(v) < 0.18 ? 0 : v * abs(v));
    const second = this.pad ? (input.activelyAiming ? input.aimX : 0) : input.device === 'kb' ? -input.moveY : 0;
    const dw = this.turns[0] + dead(input.moveX) * 0.24 * fine * dt;
    const dc = this.turns[1] + dead(second) * 0.5 * dt;
    this.turns = [0, 0];
    if (this.busy) radio.update(dt, dw, dc, this.talking);
    this.tick += abs(dw) * 60 + abs(dc) * 40;
    if (this.tick > 1) {
      this.tick = 0;
      sfx.sound('ratchet', undefined, 0.16, 1.5 + random() * 0.3);
    }
    if (radio.strength > 0.25 && this.t % 0.22 < dt) input.rumble(0, radio.strength * 0.5, 50);
    sfx.hiss(this.busy && !radio.done ? (1 - radio.strength * 0.9) * (this.talking ? 0.35 : 1) : 0, 500 + radio.clear * 2600);

    // Somebody hums, far away, before anybody has said that somebody does.
    if (radio.station?.id === 'hum' && !radio.done) this.hum = max(this.hum, 0.3);
    if (this.hum > 0) {
      this.hum -= dt;
      this.noteAt -= dt;
      if (this.noteAt <= 0) {
        const n = Math.floor(this.t / 0.5) % 7;
        this.noteAt = n === 2 ? 0.85 : n >= 4 ? 1.1 : 0.42;
        sfx.playRune(TUNE[n % 5], undefined as never, 0.25 + 0.4 * max(radio.strength, this.radio.found.includes('hum') ? 0.4 : 0));
      }
    }
    if (radio.idle > 34 && !this.offer && !radio.done) {
      this.offer = true;
      this.repaint();
    }
    this.aim();
    this.live(dt, radio.strength > 0.4 ? 'wow' : 'ask');
    if (this.ended > 0 && !this.talking) {
      this.ended += dt;
      if (this.ended > 1.5) return this.finish();
    }
    this.draw();
  }

  private draw(): void {
    this.fit(W, H, 0.98, 0.94);
    const { ctx, radio, t } = this;
    const { width: w, height: h } = ctx.canvas;
    const { x, y, k } = this.view;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const wall = ctx.createLinearGradient(0, 0, 0, h);
    wall.addColorStop(0, '#0b2530');
    wall.addColorStop(1, '#030a0e');
    ctx.fillStyle = wall;
    ctx.fillRect(0, 0, w, h);
    ctx.setTransform(k, 0, 0, k, x, y);
    if (this.board.complete && this.board.naturalWidth) ctx.drawImage(this.board, 0, 0, W, H);

    this.glass();
    const hands = (i: number): boolean => [...this.grips.values()].some((g) => g.knob === i);
    KNOBS.forEach((o, i) => this.knob(o.x, o.y, i ? radio.clear : radio.where, !this.upright && hands(i), 1));
    if (this.upright) BIG.forEach((o, i) => {
      this.knob(o.x, o.y, i ? radio.clear : radio.where, hands(i), 2.35);
      ctx.fillStyle = '#ffe2a0';
      ctx.font = "700 74px 'Big Shoulders Variable', sans-serif";
      ctx.textAlign = 'center';
      ctx.fillText(i ? tr`BRUS` : tr`VAR`, o.x, o.y + 410);
    });
    LAMPS.forEach((lx, i) => {
      const s = STATIONS[i], lit = radio.found.includes(s.id), near = radio.station === s ? radio.strength : 0;
      const on = lit ? 1 : near * (0.5 + 0.5 * sin(t * (6 + near * 22)));
      if (on > 0.04) this.glow(lx, 750, 76, s.must ? `rgba(120,255,190,${0.85 * on})` : `rgba(255,205,110,${0.85 * on})`);
    });
    this.portrait();
    // The loudspeaker trembles with whatever comes out of it.
    const loud = this.talking ? 0.5 + 0.5 * sin(t * 31) * sin(t * 7) : 0;
    if (loud > 0) {
      ctx.lineWidth = 3;
      for (let i = 0; i < 3; i++) {
        const r = ((t * 1.1 + i / 3) % 1) * 150;
        ctx.strokeStyle = `rgba(255,226,160,${0.4 * (1 - r / 150)})`;
        ctx.beginPath();
        ctx.ellipse(552, 226, 90 + r, 34 + r * 0.55, 0, 0, 7);
        ctx.stroke();
      }
    }
    this.snow(w, h);
  }

  /** The window: a scale, a needle, and the wave that gets rounder the closer one comes. */
  private glass(): void {
    const { ctx, radio, t } = this;
    const { x, y, w, h } = GLASS;
    const mid = y + h * 0.42, s = radio.strength;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 18);
    ctx.clip();
    this.glow(x + w / 2, mid, w * 0.55, `rgba(70,255,190,${0.1 + s * 0.28 + this.flash * 0.4})`);
    for (const [wide, alpha] of [[13, 0.16], [5, 0.5], [2, 1]] as const) {
      ctx.lineWidth = wide;
      ctx.strokeStyle = s > 0.66 ? `rgba(150,255,210,${alpha})` : `rgba(255,200,110,${alpha})`;
      ctx.beginPath();
      for (let i = 0; i <= 150; i++) {
        const u = i / 150, env = sin(u * PI);
        const clean = sin(u * 24 + t * 9) * 34 * s;
        const dirt = (sin(i * 2.17 + t * 61) + sin(i * 5.3 - t * 83) + sin(i * 0.9 + t * 37)) * 13 * (1 - s * 0.94);
        ctx.lineTo(x + u * w, mid + (clean + dirt) * env);
      }
      ctx.stroke();
    }
    // The scale, with the needle on it.
    const low = y + h - 34;
    ctx.fillStyle = 'rgba(3,10,10,.55)';
    ctx.fillRect(x, low - 12, w, 60);
    ctx.fillStyle = 'rgba(255,214,140,.75)';
    for (let i = 0; i <= 50; i++) ctx.fillRect(x + 24 + ((w - 48) * i) / 50 - 1, low, 2, i % 5 ? 9 : 18);
    const nx = x + 24 + (w - 48) * radio.where;
    this.glow(nx, low + 4, 44, 'rgba(255,90,60,.8)');
    ctx.fillStyle = '#ff6a4a';
    ctx.fillRect(nx - 2.5, y + 8, 5, h - 14);
    const hint = radio.hint;
    if (hint) {
      ctx.globalAlpha = 0.5 + 0.5 * sin(t * 6);
      ctx.fillStyle = '#7dffc6';
      const at = nx + hint * 44;
      ctx.beginPath();
      ctx.moveTo(at + hint * 22, low + 4);
      ctx.lineTo(at, low - 10);
      ctx.lineTo(at, low + 18);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    // Old glass.
    const shine = ctx.createLinearGradient(x, y, x + w * 0.5, y + h);
    shine.addColorStop(0, 'rgba(255,255,255,.16)');
    shine.addColorStop(0.35, 'rgba(255,255,255,.03)');
    shine.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = shine;
    ctx.fillRect(x, y, w, h);
    ctx.restore();
  }

  private knob(x: number, y: number, v: number, held: boolean, size: number): void {
    const { ctx, t } = this;
    const a = -PI / 2 + (v - 0.5) * 2 * TURN;
    if (held || (this.radio.t < 9 && !this.radio.found.length)) this.glow(x, y, 190 * size, `rgba(255,214,130,${held ? 0.4 : 0.22 + 0.16 * sin(t * 5)})`);
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size, size);
    if (size > 1) {
      ctx.fillStyle = '#2a1a0f';
      ctx.beginPath();
      ctx.arc(0, 6, 106, 0, 7);
      ctx.fill();
      ctx.lineWidth = 12;
      ctx.strokeStyle = '#a07a3c';
      ctx.beginPath();
      ctx.arc(0, 0, 92, 0, 7);
      ctx.stroke();
    }
    // How far it has been turned lies around it as a line of light.
    ctx.lineCap = 'round';
    ctx.lineWidth = 9;
    ctx.strokeStyle = 'rgba(8,5,2,.55)';
    ctx.beginPath();
    ctx.arc(0, 0, 122, -PI / 2 - TURN, -PI / 2 + TURN);
    ctx.stroke();
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#ffcf6b';
    ctx.beginPath();
    ctx.arc(0, 0, 122, -PI / 2 - TURN, a);
    ctx.stroke();
    ctx.rotate(a + PI / 2);
    const cap = ctx.createRadialGradient(-20, -26, 6, 0, 0, 74);
    cap.addColorStop(0, '#a87a50');
    cap.addColorStop(0.4, '#5b3a22');
    cap.addColorStop(1, '#1e1109');
    ctx.fillStyle = cap;
    ctx.beginPath();
    ctx.arc(0, 0, 72, 0, 7);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,.4)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 18; i++) {
      ctx.rotate(PI / 9);
      ctx.beginPath();
      ctx.moveTo(0, -70);
      ctx.lineTo(0, -58);
      ctx.stroke();
    }
    ctx.fillStyle = '#ffe2a0';
    ctx.beginPath();
    ctx.roundRect(-5, -66, 10, 38, 5);
    ctx.fill();
    ctx.restore();
  }

  /** The empty photograph gets a face for every voice. The one who sings has none. */
  private portrait(): void {
    const s = this.photo;
    if (!s) return;
    const { ctx } = this;
    const img = this.faces.get(s.id === 'sprak' ? 'npc_radio' : s.id === 'count' ? 'npc_overseer' : s.id === 'hum' ? 'story-h24' : 'rb_pipe');
    ctx.save();
    ctx.translate(PHOTO.x, PHOTO.y);
    ctx.rotate(PHOTO.turn);
    ctx.beginPath();
    ctx.rect(-112, -52, 224, 158);
    ctx.clip();
    ctx.globalAlpha = 1 - this.flash;
    ctx.filter = s.id === 'sprak' ? 'none' : 'sepia(.8) contrast(1.1)';
    ctx.fillStyle = '#1b130c';
    ctx.fillRect(-112, -52, 224, 158);
    if (img?.complete && img.naturalWidth) {
      const z = max(224 / img.naturalWidth, 158 / img.naturalHeight) * (s.id === 'queue' || s.id === 'weather' ? 0.7 : 1);
      ctx.drawImage(img, (-img.naturalWidth * z) / 2, 24 - (img.naturalHeight * z) / 2, img.naturalWidth * z, img.naturalHeight * z);
    }
    ctx.restore();
    ctx.filter = 'none';
  }

  private snow(w: number, h: number): void {
    const { ctx, t } = this;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (!this.calm.matches) {
      ctx.fillStyle = '#e8fbff';
      for (let i = 0; i < 46; i++) {
        const u = (i * 0.618 + sin(t * 0.3 + i) * 0.02) % 1, v = (i * 0.37 + t * (0.03 + (i % 5) * 0.012)) % 1;
        ctx.globalAlpha = 0.2 + 0.4 * ((i % 7) / 7);
        ctx.beginPath();
        ctx.arc(u * w, v * h, (1 + (i % 4)) * (h / 700), 0, 7);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    const dark = ctx.createRadialGradient(w / 2, h / 2, min(w, h) * 0.45, w / 2, h / 2, max(w, h) * 0.7);
    dark.addColorStop(0, 'rgba(0,0,0,0)');
    dark.addColorStop(1, 'rgba(1,6,9,.8)');
    ctx.fillStyle = dark;
    ctx.fillRect(0, 0, w, h);
  }

  private glow(x: number, y: number, r: number, color: string): void {
    const { ctx } = this;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
    ctx.restore();
  }

  act(act: string): void {
    if (act === 'help') this.radio.help();
    else if (act === 'out') this.finish();
  }

  protected quit(): void {
    this.finish();
  }

  private finish(): void {
    const { plan } = this;
    this.plan = null;
    this.busy = false;
    sfx.hiss(0);
    plan?.done();
  }
}
