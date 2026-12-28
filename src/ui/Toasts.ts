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
/** Upright there is one place for them during a dive, between the numbers and Vex. */
const MAX_UPRIGHT = 1;
const LEAVE_MS = 260;

/**
 * Short messages stacked in one corner. They wait while a menu covers the game, so nothing is
 * shown behind a card and missed. Everything a toast says can also be read in the archive or the
 * report after the dive.
 */
export class Toasts {
  private queue: ToastOptions[] = [];
  private live: LiveToast[] = [];
  private root!: HTMLElement;

  init(): void {
    this.root = document.getElementById('toasts')!;
  }

  push(t: ToastOptions): void {
    // The same news twice is one piece of news. It only stays a little longer.
    const up = this.live.find((o) => o.title === t.title && o.body === t.body);
    if (up) {
      up.left = Math.max(up.left, 1.6);
      up.el.animate?.([{ scale: '1' }, { scale: '1.04' }, { scale: '1' }], { duration: 180 });
      return;
    }
    if (this.queue.some((o) => o.title === t.title && o.body === t.body)) return;
    this.queue.push(t);
  }

  update(dt: number, hold: boolean): void {
    for (let i = this.live.length - 1; i >= 0; i--) {
      const t = this.live[i];
      t.left -= dt;
      if (t.left <= 0) {
        t.el.classList.remove('show');
        sfx.toast(true);
        this.live.splice(i, 1);
        window.setTimeout(() => t.el.remove(), LEAVE_MS);
      }
    }
    if (hold) return;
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
    this.root.append(el);
    // Force layout so the enter transition starts from the hidden state in every browser.
    void el.offsetWidth;
    el.classList.add('show');
    sfx.toast();
    if (t.rank !== undefined) sfx.prize(t.rank, .16);
    this.live.push({ el, left: t.seconds ?? 4.2, title: t.title, body: t.body });
  }
}
