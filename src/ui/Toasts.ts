import type { Mood } from '../rendering/vex/Face';
import { profilePortrait } from './Portraits';
import { sfx } from '../audio/AudioEngine';
import { art } from './Art';

export interface ToastOptions {
  title: string;
  body?: string;
  /** Id of the painted picture to the left. */
  art: string;
  mood?: Mood;
  color?: string;
  /** Extra HTML on the right, for example what was earned. */
  aside?: string;
  seconds?: number;
  /** How fine the news is, 0 to 6: the medal it rings like. Without it only the sign is heard. */
  rank?: number;
}

interface LiveToast {
  el: HTMLElement;
  left: number;
  title: string;
  body?: string;
}

const MAX_VISIBLE = 3;
/** On a phone there is room for two of them during a dive, between the numbers and Vex. */
const MAX_UPRIGHT = 2;
const LEAVE_MS = 340;

/**
 * Short messages stacked in one corner. They wait while a menu covers the game, so nothing is
 * shown behind a card and missed. Everything a toast says can also be read in the archive or the
 * report after the dive.
 */
export class Toasts {
  private queue: ToastOptions[] = [];
  private live: LiveToast[] = [];
  private root!: HTMLElement;

  private held = false;
  private sides = 0;
  private readonly calm = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

  private toss(el: HTMLElement, frames: Keyframe[], duration: number, easing: string): void {
    if (!this.calm) el.animate?.(frames, { duration, easing, fill: 'forwards' });
  }

  init(): void {
    this.root = document.getElementById('toasts')!;
  }

  push(t: ToastOptions): void {
    // The same news twice is one piece of news. It only stays a little longer.
    const up = this.live.find((o) => o.title === t.title && o.body === t.body);
    if (up) {
      up.left = Math.max(up.left, 1.6);
      if (!this.calm) up.el.animate?.([{ scale: '1' }, { scale: '1.04' }, { scale: '1' }], { duration: 180 });
      return;
    }
    if (this.queue.some((o) => o.title === t.title && o.body === t.body)) return;
    // Higher ranks go first, without disturbing arrival order within a rank.
    const at = this.queue.findIndex(o => (o.rank ?? 0) < (t.rank ?? 0));
    if (at < 0) this.queue.push(t);
    else this.queue.splice(at, 0, t);
  }

  update(dt: number, hold: boolean): void {
    if (hold !== this.held) {
      this.held = hold;
      this.root.classList.toggle('is-held', hold);
    }
    if (hold) return;
    for (let i = this.live.length - 1; i >= 0; i--) {
      const t = this.live[i];
      t.left -= dt;
      if (t.left <= 0) {
        t.el.classList.remove('show');
        // Off it goes, like a pillow, to one side or the other.
        const side = this.sides++ % 2 ? 1 : -1;
        this.toss(t.el, [{ transform: 'none' }, { transform: `translateX(${side * -10}px) rotate(${side * -2}deg)`, offset: 0.25 }, { transform: `translateX(${side * 55}%) translateY(-14px) rotate(${side * 11}deg)` }], LEAVE_MS, 'cubic-bezier(.5,0,.9,.5)');
        sfx.toast(true);
        this.live.splice(i, 1);
        window.setTimeout(() => t.el.remove(), LEAVE_MS);
      }
    }
    if (this.queue.length === 0) return;
    const most = document.documentElement.matches('.is-upright.in-run:not(.menu-open), .is-touch.in-run:not(.menu-open), .in-side') ? MAX_UPRIGHT : MAX_VISIBLE;
    while (this.queue.length > 0 && this.live.length < most) this.show(this.queue.shift()!);
  }

  private show(t: ToastOptions): void {
    const el = document.createElement('div');
    el.className = `toast${(t.rank ?? 0) > 1 ? ' is-fine' : ''}`;
    if (t.color) el.style.setProperty('--accent', t.color);
    el.innerHTML = `
      <span class="toast__icon">${t.mood ? `<img class="art" alt="" src="${profilePortrait(t.mood, false)}">` : art(t.art)}</span>
      <span class="toast__text"><b>${t.title}</b>${t.body ? `<span>${t.body}</span>` : ''}</span>
      ${t.aside ? `<span class="toast__aside num">${t.aside}</span>` : ''}`;
    el.style.setProperty('--life', `${t.seconds ?? 4.2}s`);
    const before = this.live.map((o) => o.el.getBoundingClientRect().top);
    // Where the pile hangs from the top the new one falls in above, otherwise it comes from below. Either way somebody has to move.
    const above = document.documentElement.matches('.menu-open:not(.in-run)');
    this.root[above ? 'prepend' : 'append'](el);
    // Force layout so the enter transition starts from the hidden state in every browser.
    void el.offsetWidth;
    el.classList.add('show');
    this.live.forEach((o, i) => {
      const from = before[i] - o.el.getBoundingClientRect().top;
      if (Math.abs(from) < 1) return;
      const way = Math.sign(from), lean = i % 2 ? 1 : -1;
      this.toss(o.el, [
        { transform: `translateY(${from}px)` }, { transform: `translateY(${from}px) scale(1.05,.84)`, offset: 0.16 },
        { transform: `translateY(${-way * 9}px) rotate(${lean * 2.4}deg) scale(.97,1.06)`, offset: 0.55 }, { transform: `translateY(${way * 3}px) rotate(${lean * -0.8}deg)`, offset: 0.78 }, { transform: 'none' },
      ], 460, 'ease-out');
    });
    this.toss(el, [{ transform: `translateY(${above ? -46 : 46}px) scale(.8)` }, { transform: `translateY(${above ? 6 : -6}px) scale(1.05,.96)`, offset: 0.55 }, { transform: 'none' }], 420, 'cubic-bezier(.2,.9,.4,1)');
    sfx.toast();
    if (t.rank !== undefined) sfx.prize(t.rank, .16);
    this.live.push({ el, left: t.seconds ?? 4.2, title: t.title, body: t.body });
  }
}
