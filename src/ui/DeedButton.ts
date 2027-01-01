import { H, W } from '../core/Constants';
import { tr } from '../i18n';
import { input } from '../input/InputManager';
import { key } from './html';
import { icon, IconName } from './Icons';

/** Something Vex can do right here, as the button says it. */
export interface Deed {
  verb: string;
  /** The same after "Tryck för att". */
  tap: string;
  name: string;
  icon: IconName;
  color: string;
  /** A price or a count at the end. */
  extra?: string;
  /** The other way to do it, under the name. */
  also?: string;
}

/**
 * One big button that hangs over whatever is closest, at home and in the shaft. It is always whole on
 * the screen, and always above the sticks, where nothing covers it.
 */
export class DeedButton {
  private root = document.getElementById('deeds')!;
  private el = document.createElement('button');
  /** The stage on the screen, measured from the corner of this layer, and the size of the button. */
  private stage = { x: 0, y: 0, w: 0, h: 0 };
  private half = 0;
  private tall = 0;
  private wide = 0;
  private html = '';
  private id = '';

  constructor() {
    this.el.type = 'button';
    this.el.className = 'deed';
    this.el.dataset.act = 'deed';
    this.el.hidden = true;
    this.root.append(this.el);
    input.onDeviceChange(() => (this.html = ''));
    const watch = new ResizeObserver(() => this.measure());
    for (const el of [this.root, this.el]) watch.observe(el);
  }

  private measure(): void {
    const canvas = document.getElementById('gameCanvas')!.getBoundingClientRect();
    const own = this.root.getBoundingClientRect();
    this.stage = { x: canvas.left - own.left, y: canvas.top - own.top, w: canvas.width, h: canvas.height };
    this.half = this.el.offsetWidth / 2;
    this.tall = this.el.offsetHeight;
    this.wide = own.width;
  }

  hide(): void {
    if (this.el.hidden) return;
    this.el.hidden = true;
    this.id = '';
  }

  /** `id` tells one thing from the next, `x` and `y` is the point on the stage it hangs over. */
  show(id: string, d: Deed, x: number, y: number): void {
    const { el } = this;
    const touch = input.device === 'touch';
    const html = `${touch ? icon(d.icon) : key('interact')}<span><small>${touch ? tr`Tryck för att ${d.tap}` : d.verb}</small><b>${d.name}</b>${d.also ? `<em>${d.also}</em>` : ''}</span>${d.extra ?? ''}${touch ? `<i class="deed__tap">${icon('touch')}</i>` : ''}`;
    const resized = el.hidden || this.html !== html;
    if (this.html !== html) {
      this.html = html;
      el.innerHTML = html;
      el.style.setProperty('--accent', d.color);
    }
    el.hidden = false;
    if (resized) this.measure();
    this.hang(x, y);
    if (this.id === id) return;
    this.id = id;
    el.classList.remove('is-new');
    void el.offsetWidth;
    el.classList.add('is-new');
  }

  private hang(sx: number, sy: number): void {
    const { stage, half } = this;
    const x = stage.x + (sx / W) * stage.w;
    const y = stage.y + (sy / H) * stage.h;
    const edge = half + 8;
    const at = Math.max(edge, Math.min(this.wide - edge, x));
    // Not up under the panels, and not down where the thumbs are.
    const top = Math.max(stage.y + this.tall + 12, Math.min(stage.y + stage.h * 0.66, y));
    const { style } = this.el;
    style.translate = `calc(${at.toFixed(1)}px - 50%) calc(${top.toFixed(1)}px - 100%)`;
    style.setProperty('--tip', `${Math.max(-half + 18, Math.min(half - 18, x - at)).toFixed(1)}px`);
  }
}
