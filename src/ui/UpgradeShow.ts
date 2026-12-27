import { sfx } from '../audio/AudioEngine';
import { escapeHtml, icon } from './Icons';
import type { StatLine } from '../rpg/StatLines';

/** Something that has just become better. */
export interface Better {
  /** Markup of the picture. */
  art: string;
  title: string;
  level: number;
  of: number;
  lines: readonly StatLine[];
  color: string;
}

const LASTS = 1.9;
const { random, PI, cos, sin } = Math;

/**
 * What an upgrade looks like, wherever it is bought: the thing itself jumps out, the new star is stamped on,
 * arrows run upwards and slime flies. It never stands in the way: a second later everything can be pressed again,
 * and it can be pressed through all the time.
 */
export class UpgradeShow {
  private el: HTMLElement | null = null;
  private left = 0;

  show(b: Better): void {
    this.hide();
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const el = (this.el = document.createElement('div'));
    el.className = 'better';
    el.setAttribute('role', 'status');
    el.style.setProperty('--accent', b.color);
    const stars = Array.from({ length: b.of }, (_, i) => `<i class="${i < b.level ? 'on' : ''}${i === b.level - 1 ? ' new' : ''}">${icon('star')}</i>`).join('');
    const bits = calm ? '' : Array.from({ length: 26 }, (_, i) => {
      const a = (i / 26) * PI * 2 + random() * 0.3;
      const far = 7 + random() * 9;
      return `<b style="--x:${(cos(a) * far).toFixed(1)}rem;--y:${(sin(a) * far * 0.8).toFixed(1)}rem;--s:${(0.35 + random() * 0.9).toFixed(2)}rem;--d:${(random() * 0.08).toFixed(2)}s"></b>`;
    }).join('');
    const arrows = calm ? '' : Array.from({ length: 9 }, (_, i) => `<u style="--x:${((i - 4) * 1.7 + random()).toFixed(1)}rem;--d:${(0.1 + random() * 0.5).toFixed(2)}s;--s:${(0.8 + random() * 0.7).toFixed(2)}"></u>`).join('');
    el.innerHTML = `
      <div class="better__rays"></div><div class="better__ring"></div>${bits}<div class="better__arrows">${arrows}</div>
      <div class="better__art">${b.art}</div>
      <div class="better__stars">${stars}</div>
      <h2>${escapeHtml(b.title)}</h2>
      <ul>${b.lines.slice(0, 3).map((l) => `<li class="is-${l.tone}">${escapeHtml(l.text)}</li>`).join('')}</ul>`;
    document.body.append(el);
    this.left = LASTS;
    sfx.playSkillUnlock();
    sfx.prize(Math.min(6, Math.max(1, Math.round((b.level / b.of) * 5))), 0.24);
    sfx.sound('splat-big', undefined, 0.35, 1.3);
    if (navigator.vibrate && !calm) navigator.vibrate([14, 40, 26]);
  }

  update(dt: number): void {
    if (!this.el) return;
    this.left -= dt;
    if (this.left < 0.3) this.el.classList.add('is-leaving');
    if (this.left <= 0) this.hide();
  }

  private hide(): void {
    this.el?.remove();
    this.el = null;
  }
}
