import { artUrl } from '../../assets/artFiles';
import { sfx } from '../../audio/AudioEngine';
import { BODIES, Upward, type UpEvent } from '../../game/detours/Upward';
import { tr } from '../../i18n';
import { input } from '../../input/InputManager';
import { num } from '../html';
import { DetourScreen, type Finger } from './DetourScreen';

const { sin, min, max, abs } = Math;
const TAKES: Record<(typeof BODIES)[number], string> = {
  slices: tr`Vi tar den! Alla tre!`, flat: tr`Kliv på mig. Jag är redan platt.`, hole: tr`Stenarna går rakt igenom!`, ice: tr`Håll dig fast, det är halt.`, melt: tr`Jag rinner uppåt i dag.`, fry: tr`Jag är van vid värme.`,
  headless: tr`Någon måste titta åt mig.`, stamp: tr`Hörn är bra att klättra med.`, hang: tr`Akta dig för min frisyr.`, eaten: tr`Jag har plats för en tugga till.`, shrink: tr`Liten men naggande god.`, patched: tr`Två gånger, då. Säg inget till någon.`,
};

export interface UpwardPlan {
  again: boolean;
  done(used: number, lamps: number): void;
}

/** Seen from behind the falling stones: three ways up, and everybody he has ever been waiting along them. */
export class UpwardScreen extends DetourScreen {
  private up = new Upward();
  private plan: UpwardPlan | null = null;
  private readonly bg = new Image();
  private readonly pics = new Map<string, HTMLImageElement>();
  private t = 0;
  private hop = 9;
  private shake = 0;
  private word = '';
  private wordFor = 0;
  private ended = -1;
  private stick = 0;

  private pic(id: string): HTMLImageElement {
    let i = this.pics.get(id);
    if (!i) {
      i = new Image();
      i.src = artUrl(id);
      this.pics.set(id, i);
    }
    return i;
  }

  prepare(plan: UpwardPlan): void {
    this.plan = plan;
    this.up = new Upward();
    this.up.on = (e) => this.happened(e);
    this.bg.src = artUrl('zone-up');
    for (const b of BODIES) this.pic(`body_${b}`);
    for (const id of ['mv_sail', 'saw_blade', 'pr_lantern', 'pr_crystal']) this.pic(id);
    this.t = this.shake = this.wordFor = 0;
    this.ended = -1;
    this.begin(plan.again);
    this.feel('glad', 3);
  }

  protected helper(): string {
    return tr`Låt Ettan springa`;
  }

  paint(): void {
    this.el.innerHTML = this.frame(3, min(3, Math.floor(this.up.share * 3)), '');
    this.settle();
    this.tell(this.up.over ? tr`Uppe` : tr`Vänster och höger. Väck henne inte.`);
  }

  private happened(e: UpEvent): void {
    if (e === 'hop') {
      this.hop = 0;
      sfx.playJump(1.1, 600);
    } else if (e === 'lamp') sfx.playGem();
    else if (e === 'swap') {
      this.shake = 1;
      this.word = TAKES[BODIES[this.up.body]];
      this.wordFor = 2.2;
      sfx.sound('splat-big', undefined, 0.8);
      sfx.sound('vex-hup', undefined, 0.7);
      input.rumble(0.7, 0.5, 160);
      this.feel('laugh', 1.6);
      if (this.up.used === 8 && !this.offer) {
        this.offer = true;
        this.repaint();
      }
    } else if (e === 'last') {
      this.word = tr`Sista hoppet är samma som det första.`;
      this.wordFor = 5;
      sfx.sound('beat', undefined, 0.8);
    } else {
      this.ended = 0;
      sfx.jingle('quest-done', 0.7);
      this.repaint();
    }
  }

  protected touched(f: Finger): void {
    const box = this.canvas.width || 1;
    this.up.goTo(f.x * this.view.k + this.view.x < box * 0.37 ? 0 : f.x * this.view.k + this.view.x > box * 0.63 ? 2 : 1);
  }

  update(dt: number): void {
    this.t += dt;
    const way = abs(input.moveX) > 0.5 ? Math.sign(input.moveX) : 0;
    if (way !== this.stick) {
      this.stick = way;
      this.up.go(way);
    }
    this.up.update(dt);
    this.hop += dt;
    this.shake = max(0, this.shake - dt * 2.6);
    this.wordFor -= dt;
    this.live(dt, 'glad');
    this.draw();
    if (this.ended < 0) return;
    this.ended += dt;
    if (this.ended > 1.8) this.finish();
  }

  private draw(): void {
    const { ctx, canvas, bg, up, t } = this;
    this.fit(100, 100);
    const w = canvas.width, h = canvas.height, k = min(2, devicePixelRatio || 1);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#04090a';
    ctx.fillRect(0, 0, w, h);
    ctx.save();
    if (!this.calm.matches) ctx.translate(sin(t * 71) * this.shake * 9 * k, sin(t * 59) * this.shake * 9 * k);
    if (bg.naturalWidth) {
      // The same walls again and again on the way up. The last bit stands still: that is the opening.
      const s = max(w / bg.naturalWidth, h / bg.naturalHeight) * 1.12, bw = bg.naturalWidth * s, bh = bg.naturalHeight * s, roll = up.over ? 0 : (up.t * h * 0.34) % (bh * 2);
      for (let i = -1; i < 3; i++) {
        const y = roll + (i - 1) * bh;
        if (y > h || y + bh < 0) continue;
        ctx.save();
        ctx.translate((w - bw) / 2, y + ((i & 1) ? bh : 0));
        ctx.scale(1, i & 1 ? -1 : 1);
        ctx.drawImage(bg, 0, 0, bw, bh);
        ctx.restore();
      }
    }
    const dusk = ctx.createLinearGradient(0, 0, 0, h);
    dusk.addColorStop(0, `rgba(120,170,255,${(0.05 + up.share * 0.32).toFixed(3)})`);
    dusk.addColorStop(1, 'rgba(3,8,8,.62)');
    ctx.fillStyle = dusk;
    ctx.fillRect(0, 0, w, h);
    const wide = min(w * 0.3, h * 0.34), X = (l: number): number => w / 2 + (l - 1) * wide, foot = h * 0.72, size = min(w * 0.2, h * 0.17), pace = h * 0.52;
    for (const r of up.rows) {
      const y = foot - (r.at - up.t) * pace;
      if (y < -size || y > h + size) continue;
      r.what.forEach((what, l) => {
        if (!what || (what === 'lamp' && r.got)) return;
        const img = this.pic(what === 'saw' ? 'saw_blade' : what === 'lamp' ? 'pr_lantern' : 'pr_crystal'), s = size * (what === 'lamp' ? 0.7 : 1);
        if (what === 'lamp') {
          const g = ctx.createRadialGradient(X(l), y, 0, X(l), y, size);
          g.addColorStop(0, 'rgba(255,205,110,.6)');
          g.addColorStop(1, 'transparent');
          ctx.fillStyle = g;
          ctx.fillRect(X(l) - size, y - size, size * 2, size * 2);
        }
        if (!img.naturalWidth) return;
        ctx.save();
        ctx.translate(X(l), y);
        ctx.rotate(what === 'saw' ? t * 9 : what === 'rock' ? r.at * 3 + t * 0.8 : sin(t * 2 + r.at) * 0.1);
        ctx.globalAlpha = r.hit ? 0.35 : 1;
        const q = s / max(img.naturalWidth, img.naturalHeight);
        ctx.drawImage(img, (-img.naturalWidth * q) / 2, (-img.naturalHeight * q) / 2, img.naturalWidth * q, img.naturalHeight * q);
        ctx.restore();
      });
    }
    // Her lamp shines through him: he is the light now.
    const x = X(up.x), leap = max(0, 1 - this.hop * 3.4), y = foot - abs(sin(t * 6.5)) * size * 0.12 - leap * size * 0.22, body = this.pic(up.body < 0 ? 'body_patched' : `body_${BODIES[up.body]}`);
    const glow = ctx.createRadialGradient(x, y, 0, x, y, size * 1.9);
    glow.addColorStop(0, `rgba(255,214,120,${(0.62 + sin(t * 5) * 0.06).toFixed(3)})`);
    glow.addColorStop(1, 'transparent');
    ctx.fillStyle = glow;
    ctx.fillRect(x - size * 2, y - size * 2, size * 4, size * 4);
    if (body.naturalWidth) {
      const q = (size * 1.12) / max(body.naturalWidth, body.naturalHeight), blink = up.safe > 0 && sin(t * 40) > 0.2;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate((up.lane - up.x) * 0.5);
      ctx.scale(1 - leap * 0.12, 1 + leap * 0.2);
      ctx.globalAlpha = blink ? 0.55 : 1;
      ctx.drawImage(body, (-body.naturalWidth * q) / 2, (-body.naturalHeight * q) / 2, body.naturalWidth * q, body.naturalHeight * q);
      ctx.restore();
    }
    ctx.restore();
    ctx.textAlign = 'center';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(3,8,9,.9)';
    const say = (text: string, px: number, py: number, fs: number, color: string): void => {
      ctx.font = `900 ${fs}px "Big Shoulders Variable", "Arial Narrow", sans-serif`;
      ctx.lineWidth = fs * 0.2;
      ctx.strokeText(text, px, py, w * 0.94);
      ctx.fillStyle = color;
      ctx.fillText(text, px, py, w * 0.94);
    };
    say(up.over ? tr`Uppe` : tr`${num(up.metresLeft)} m kvar`, w / 2, h * (h > w ? 0.235 : 0.23), h * (h > w ? 0.045 : 0.055), '#ffe6a8');
    if (this.wordFor > 0) say(this.word, w / 2, foot + size * 1.05, min(h * 0.045, w * 0.06), '#d9ffe9');
  }

  act(act: string): void {
    if (act === 'help') {
      this.offer = false;
      this.up.auto = true;
      this.repaint();
    } else if (act === 'out') this.finish();
  }

  protected quit(): void {
    this.finish();
  }

  private finish(): void {
    const { plan } = this;
    this.plan = null;
    plan?.done(this.up.used, this.up.lamps);
  }
}
