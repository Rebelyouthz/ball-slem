import { artUrl } from '../../assets/artFiles';
import { sfx } from '../../audio/AudioEngine';
import { tr } from '../../i18n';
import { input } from '../../input/InputManager';
import { PEOPLE } from '../../rpg/catalog/Story';
import { ACT, type ActLine, actTime } from '../../story/Act';
import { icon } from '../Icons';
import type { Tone } from '../Mood';
import { Screen, type UiHost } from '../Screen';
import { TalkingFace } from '../TalkingFace';

/** One finger or the mouse, in the measures of the board. */
export interface Finger {
  id: number;
  kind: string;
  x: number;
  y: number;
  down: boolean;
}

/**
 * Whatever the story turns into for a while: one painted board, hands on it, somebody who talks meanwhile, and
 * Vex's own face in the corner. Every one of them can be left to somebody else after a few misses.
 */
export abstract class DetourScreen extends Screen {
  readonly opaque = true;
  /** The sticks belong to the hands, not to the menu. */
  busy = false;
  protected again = false;
  protected offer = false;
  protected readonly canvas = document.createElement('canvas');
  protected readonly ctx = this.canvas.getContext('2d')!;
  protected readonly face = new TalkingFace();
  protected readonly calm = matchMedia('(prefers-reduced-motion: reduce)');
  protected readonly fingers = new Map<number, Finger>();
  /** Where the board lies on the canvas, and its scale. */
  protected view = { x: 0, y: 0, k: 1 };
  protected line: ActLine | null = null;
  private lines: ActLine[] = [];
  private left = -9;
  private said = new Set<string>();
  private moodFor = 0;
  private goal = '';

  constructor(host: UiHost, id: string) {
    super(host, id);
    this.el.classList.add('detour');
    this.canvas.className = 'detour__table';
    this.canvas.setAttribute('aria-hidden', 'true');
    const put = (e: PointerEvent, down: boolean): Finger => {
      const box = this.canvas.getBoundingClientRect(), k = this.canvas.width / (box.width || 1), { x, y, k: s } = this.view;
      const f: Finger = { id: e.pointerId, kind: e.pointerType, x: ((e.clientX - box.left) * k - x) / s, y: ((e.clientY - box.top) * k - y) / s, down };
      this.fingers.set(e.pointerId, f);
      return f;
    };
    this.canvas.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.canvas.setPointerCapture(e.pointerId);
      this.touched(put(e, true));
    });
    this.canvas.addEventListener('pointermove', (e) => {
      const was = this.fingers.get(e.pointerId);
      if (e.pointerType === 'mouse' || was) this.moved(put(e, was?.down ?? false));
    });
    for (const end of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) this.canvas.addEventListener(end, (e) => {
      const f = this.fingers.get(e.pointerId);
      if (!f) return;
      if (f.down) this.let(f);
      if (e.pointerType === 'mouse') f.down = false;
      else this.fingers.delete(e.pointerId);
    });
  }

  protected touched(_f: Finger): void {}
  protected moved(_f: Finger): void {}
  protected let(_f: Finger): void {}

  /** From the beginning: whatever is left of the last time goes. */
  protected begin(again: boolean, ...lines: ActLine[]): void {
    this.again = again;
    this.offer = false;
    this.lines = lines;
    this.left = -0.8;
    this.line = null;
    this.said.clear();
    this.fingers.clear();
    this.goal = '';
    this.busy = true;
  }

  leave(): void {
    this.busy = false;
    this.lines = [];
    this.line = null;
    this.fingers.clear();
    sfx.stopLine();
  }

  /** What all of them have around the board. */
  protected frame(steps: number, at: number, inside: string): string {
    return `
      <div class="detour__top">
        <ol class="detour__steps" aria-label="${tr`Steg ${Math.min(at + 1, steps)} av ${steps}`}">${Array.from({ length: steps }, (_, i) => `<li${i < at ? ' class="is-done"' : i === at ? ' class="is-on"' : ''}>${i < at ? icon('check') : i + 1}</li>`).join('')}</ol>
        <p class="detour__goal" role="status" data-ref="goal"></p>
      </div>
      <div class="detour__say" data-ref="say" hidden></div>
      ${this.offer && at < steps ? `<button type="button" class="btn detour__help" data-act="help" data-nav="help">${this.helper()}</button>` : ''}
      ${this.again && at < steps ? `<button type="button" class="btn btn--icon detour__out" data-act="out" data-nav="out" aria-label="${tr`Tillbaka`}">${icon('back')}</button>` : ''}
      ${inside}`;
  }

  /** Who takes over, when it will not go. */
  protected abstract helper(): string;

  /** Puts the living things back after the markup has been written. */
  protected settle(): void {
    this.el.prepend(this.canvas);
    this.el.append(this.face.canvas);
    this.showGoal();
    this.speak();
  }

  protected tell(text: string): void {
    if (text === this.goal) return;
    this.goal = text;
    this.showGoal();
  }

  private showGoal(): void {
    const el = this.el.querySelector('[data-ref="goal"]');
    if (el) el.textContent = this.goal;
  }

  protected feel(tone: Tone, seconds: number): void {
    this.moodFor = seconds;
    this.face.set('vex', tone);
  }

  protected say(...lines: ActLine[]): void {
    this.lines.push(...lines);
  }

  /** Once each. Somebody who misses a lot does not have to hear it every time. */
  protected once(...lines: ActLine[]): boolean {
    if (this.said.has(lines[0])) return false;
    this.said.add(lines[0]);
    this.lines.push(...lines);
    return true;
  }

  protected hush(): void {
    this.lines.length = 0;
  }

  get talking(): boolean {
    return this.line !== null || this.lines.length > 0;
  }

  private speak(): void {
    const el = this.el.querySelector<HTMLElement>('[data-ref="say"]');
    if (!el || !this.line) return;
    const [who, text] = ACT[this.line];
    el.hidden = false;
    el.style.setProperty('--accent', PEOPLE[who].color);
    el.innerHTML = `${who === 'vex' ? '' : `<img alt="" src="${artUrl(PEOPLE[who].face)}">`}<p><b>${PEOPLE[who].name}</b>${text}</p>`;
  }

  /** The voices and the face. `rest` is what Vex looks like when nothing has happened. */
  protected live(dt: number, rest: Tone): void {
    this.moodFor -= dt;
    if (this.moodFor < 0) this.feel(rest, 3);
    this.face.update(dt, this.line !== null && ACT[this.line][0] === 'vex');
    this.left -= dt;
    if (this.left <= 0 && this.left > -1.6) {
      const next = this.lines.shift();
      this.line = next ?? null;
      if (next) {
        this.left = actTime(next);
        this.speak();
        void sfx.recorded(next);
      } else {
        this.left = -9;
        const el = this.el.querySelector<HTMLElement>('[data-ref="say"]');
        if (el) el.hidden = true;
      }
    } else if (this.left <= -1.6 && this.lines.length) this.left = 0;
  }

  /** Fits a board of this size into the window: most of a lying one, the width of an upright one. */
  protected fit(w: number, h: number, wide = 0.94, high = 0.8): void {
    const { canvas } = this;
    const box = canvas.getBoundingClientRect(), k = Math.min(2, devicePixelRatio || 1);
    const cw = Math.max(1, Math.round(box.width * k)), ch = Math.max(1, Math.round(box.height * k));
    if (canvas.width !== cw || canvas.height !== ch) {
      canvas.width = cw;
      canvas.height = ch;
    }
    const upright = ch > cw;
    const s = Math.min((cw * (upright ? 1 : wide)) / w, (ch * (upright ? 0.55 : high)) / h);
    this.view = { x: (cw - w * s) / 2, y: ch * (upright ? 0.46 : 0.5) - (h * s) / 2, k: s };
  }

  back(): void {
    if (this.again) return this.quit();
    // One does not walk away from this. But somebody else can do it.
    this.offer = true;
    this.repaint();
  }

  protected abstract quit(): void;

  /** What the sticks or the keys say. */
  protected get pad(): boolean {
    return input.device !== 'kb' && input.device !== 'touch';
  }
}
