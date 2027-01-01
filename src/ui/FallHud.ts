import { FALL, type FreeFall } from '../game/FreeFall';
import { tr } from '../i18n';
import { num } from './html';

/** The points of a free fall, how hot it is, and how long the second gun lasts. Only written when it has changed. */
export class FallHud {
  private readonly el = document.createElement('div');
  private shown = -1;
  private mult = 0;
  private gun = false;

  constructor() {
    this.el.id = 'fall-hud';
    this.el.hidden = true;
    this.el.setAttribute('role', 'status');
    this.el.setAttribute('aria-live', 'off');
    this.el.innerHTML = `<b class="num"></b><em class="num"></em><i></i><small>${tr`Dubbla pistoler`}</small>`;
    document.getElementById('game-shell')!.append(this.el);
  }

  update(f: FreeFall | null): void {
    if (this.el.hidden === !!f) this.el.hidden = !f;
    if (!f) return;
    const points = Math.round(f.points / 5) * 5;
    const [b, em, i] = this.el.children as unknown as HTMLElement[];
    if (points !== this.shown) b.textContent = num((this.shown = points));
    if (f.mult !== this.mult) {
      this.mult = f.mult;
      em.textContent = `x${f.mult}`;
      this.el.dataset.mult = String(f.mult);
    }
    i.style.setProperty('--heat', f.heat.toFixed(2));
    if (f.dual > 0 !== this.gun) this.el.classList.toggle('is-dual', (this.gun = f.dual > 0));
    void FALL;
  }
}
