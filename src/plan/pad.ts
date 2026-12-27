import { navScore, type NavDirection } from '../ui/FocusNav';
import { ceiling, go, openPart, parts } from './lift';

/** What the buttons are for here, whatever they are called on the controller. */
interface Pressed {
  ok: boolean;
  back: boolean;
  build: boolean;
  menu: boolean;
  before: boolean;
  after: boolean;
  up: boolean;
  down: boolean;
  x: number;
  y: number;
  /** Sticks, for scrolling. */
  slide: number;
  pan: number;
}

export interface Deeds {
  menu: () => void;
  build: () => boolean;
}

const HOLD = 380;
const REPEAT = 115;

function read(pad: Gamepad): Pressed {
  const b = (i: number) => !!pad.buttons[i] && (pad.buttons[i].pressed || pad.buttons[i].value > 0.4);
  const stick = (i: number) => (Math.abs(pad.axes[i] ?? 0) < 0.18 ? 0 : pad.axes[i]);
  const plain = pad.mapping === 'standard';
  const sony = !plain && /054c|dualshock|dualsense|wireless controller/i.test(pad.id);
  // iPega and others that call themselves an ordinary HID leave gaps in the row of buttons.
  const gaps = !plain && !sony && pad.buttons.length >= 12;
  const at = plain ? [0, 1, 2, 3, 4, 5, 6, 7] : sony ? [1, 2, 0, 3, 4, 5, 6, 7] : gaps ? [0, 1, 3, 4, 6, 7, 8, 9] : [0, 1, 2, 3, 4, 5, 6, 7];
  let x = (b(15) ? 1 : 0) - (b(14) ? 1 : 0);
  let y = (b(13) ? 1 : 0) - (b(12) ? 1 : 0);
  // The cross may also be one axis that points at a hour on the clock, 0 straight up, in eighths.
  const hat = pad.axes[9];
  if (!plain && hat !== undefined && Math.abs(hat) <= 1.01 && hat !== 0) {
    const eighth = Math.round(((hat + 1) / 2) * 7);
    [x, y] = ([[0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]] as const)[eighth] ?? [0, 0];
  }
  const other = plain ? stick(3) : Math.abs(pad.axes[5] ?? 0) < 1 ? stick(5) : 0;
  return { ok: b(at[0]), back: b(at[1]), build: b(at[2]), menu: b(at[3]), before: b(at[4]), after: b(at[5]), up: b(at[6]), down: b(at[7]), x, y, slide: Math.abs(stick(1)) > Math.abs(other) ? stick(1) : other, pan: stick(0) };
}

/** Reads the whole page with a controller, or with the arrow keys. */
export class Pad {
  private focus: HTMLElement | null = null;
  private was: Pressed | null = null;
  private since = 0;
  private steps = 0;
  private last = 0;
  private running = false;

  constructor(private deeds: Deeds) {
    addEventListener('gamepadconnected', () => this.run());
    if ([...(navigator.getGamepads?.() ?? [])].some(Boolean)) this.run();
    document.addEventListener('pointerdown', () => this.leave());
    document.addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || (e.target as Element).closest('input, textarea, dialog, .rooms__row, .table--wide')) return;
      if (e.key === 'ArrowRight') this.part(1);
      else if (e.key === 'ArrowLeft') this.part(-1);
      else if (e.key === '/') document.getElementById('open-finder')!.click();
      else return;
      e.preventDefault();
    });
  }

  private run(): void {
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    const help = document.getElementById('padhelp')!;
    help.hidden = false;
    window.setTimeout(() => (help.hidden = true), 7000);
    requestAnimationFrame(this.frame);
  }

  private frame = (now: number): void => {
    const pad = [...navigator.getGamepads()].filter((g) => g?.connected).sort((a, b) => Number(b!.mapping === 'standard') - Number(a!.mapping === 'standard') || b!.buttons.length - a!.buttons.length)[0];
    if (!pad) {
      this.running = false;
      return;
    }
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    const is = read(pad);
    const was = this.was ?? is;
    this.was = is;
    const box = this.scope();
    if (is.slide) (box instanceof HTMLDialogElement ? (box.querySelector('.drawer__sheet, .finder__list') ?? box) : document.scrollingElement!).scrollBy({ top: is.slide * Math.abs(is.slide) * 2400 * dt, behavior: 'instant' });
    if (is.pan && !is.slide) this.pan(is.pan * dt * 1200);
    if (is.x || is.y) {
      const fresh = is.x !== was.x || is.y !== was.y;
      if (fresh) [this.since, this.steps] = [now, 0];
      const due = Math.floor((now - this.since - HOLD) / REPEAT) + 1;
      if (fresh || due > this.steps) {
        this.steps = Math.max(0, due);
        this.move(is.y > 0 ? 'down' : is.y < 0 ? 'up' : is.x > 0 ? 'right' : 'left');
      }
    }
    const hit = (key: 'ok' | 'back' | 'build' | 'menu' | 'before' | 'after' | 'up' | 'down') => is[key] && !was[key];
    if (hit('ok')) this.press();
    if (hit('back')) this.back();
    if (hit('menu')) this.deeds.menu();
    if (hit('build')) this.deeds.build();
    if (hit('before')) this.part(-1);
    if (hit('after')) this.part(1);
    if (hit('up')) this.section(-1);
    if (hit('down')) this.section(1);
    requestAnimationFrame(this.frame);
  };

  /** What can be reached right now: an open dialog, or the page. */
  private scope(): ParentNode {
    return document.querySelector<HTMLDialogElement>('dialog[open]') ?? document;
  }

  private move(dir: NavDirection): void {
    const scope = this.scope();
    const top = scope === document ? ceiling() : 0;
    const near = [...scope.querySelectorAll<HTMLElement>('[data-nav]')].filter((el) => {
      if (scope === document && (el.closest('dialog, .part[hidden]') || !el.checkVisibility())) return false;
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.bottom > top && r.top < innerHeight && r.right > 0 && r.left < innerWidth;
    });
    const from = this.focus && near.includes(this.focus) ? this.focus : null;
    if (!from && near.length) {
      // Nothing chosen yet: whatever lies nearest the middle.
      const middle = innerHeight / 2;
      const off = (el: HTMLElement) => Math.abs(el.getBoundingClientRect().top - middle);
      return this.choose(near.reduce((a, b) => (off(b) < off(a) ? b : a)));
    }
    let best: HTMLElement | null = null;
    let least = Infinity;
    if (from) {
      const box = from.getBoundingClientRect();
      for (const el of near) {
        const score = el === from ? Infinity : navScore(box, el.getBoundingClientRect(), dir);
        if (score < least) [best, least] = [el, score];
      }
    }
    if (best && (least < 10_000 || dir === 'up' || dir === 'down')) return this.choose(best);
    if (dir === 'up' || dir === 'down') {
      const page = scope === document ? document.scrollingElement! : scope.querySelector('.drawer__sheet, .finder__list')!;
      page.scrollBy({ top: innerHeight * (dir === 'down' ? 0.6 : -0.6), behavior: 'smooth' });
    } else this.pan(dir === 'right' ? 260 : -260, true);
  }

  private choose(el: HTMLElement): void {
    this.leave();
    this.focus = el;
    el.classList.add('is-focus');
    el.focus({ preventScroll: true });
    const r = el.getBoundingClientRect();
    if (r.top < ceiling() + 20 || r.bottom > innerHeight - 20) el.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }

  private leave(): void {
    this.focus?.classList.remove('is-focus');
    this.focus = null;
  }

  private press(): void {
    const el = this.focus?.isConnected ? this.focus : (document.activeElement as HTMLElement | null);
    if (!el || el === document.body || el.matches('.part, .sec')) return;
    if (el.matches('textarea')) el.focus();
    else el.click();
  }

  private back(): void {
    const dialog = document.querySelector<HTMLDialogElement>('dialog[open]');
    if (dialog) dialog.querySelector<HTMLElement>('#close-drawer, #close-finder')!.click();
    else if (openPart() !== parts[0]) history.length > 1 ? history.back() : go('start');
  }

  /** Sideways in whatever can go sideways: a wide table or the houses. */
  private pan(px: number, smooth = false): void {
    const row = [...openPart().querySelectorAll<HTMLElement>('.table--wide, .rooms__row')].find((el) => {
      const r = el.getBoundingClientRect();
      return r.top < innerHeight * 0.75 && r.bottom > innerHeight * 0.25;
    });
    row?.scrollBy({ left: row.matches('.rooms__row') && smooth ? Math.sign(px) * row.clientWidth : px, behavior: smooth ? 'smooth' : 'instant' });
  }

  private part(step: number): void {
    if (document.querySelector('dialog[open]')) return;
    const next = parts[parts.indexOf(openPart()) + step];
    if (next) go(next);
  }

  private section(step: number): void {
    const line = ceiling() + 40;
    const all = [openPart(), ...openPart().querySelectorAll<HTMLElement>('.sec--2')];
    const at = all.filter((s, i) => !i || s.getBoundingClientRect().top <= line).length - 1;
    // Up goes to the beginning of this one first, if one has come a bit into it.
    const deep = all[at].getBoundingClientRect().top < line - 120;
    const next = all[step < 0 && deep ? at : at + step];
    if (next) go(next, { quiet: true });
  }
}
