import { sfx } from '../audio/AudioEngine';
import { tr } from '../i18n';
import { emblemById, inSet, setById } from '../rpg/catalog/Emblems';
import { isWaiting, setProgress } from '../rpg/Emblems';
import { emblemArt } from './EmblemArt';

const LASTS = 3.9;
/** When the emblem hits the plate. */
const THUD = 0.62;

/** "New emblem": a black plate with a golden edge comes down on its chains, and the emblem falls into it with a thud. */
export class EmblemPlaque {
  private queue: string[] = [];
  private el: HTMLElement | null = null;
  private t = 0;
  private landed = false;

  push(id: string): void {
    if (this.el?.dataset.id !== id && !this.queue.includes(id)) this.queue.push(id);
  }

  get visible(): boolean {
    return !!this.el && !this.el.hidden;
  }

  update(dt: number, hold: boolean): void {
    // The player can collect a reward in the album before the queue reaches it.
    if (this.el && !isWaiting(this.el.dataset.id!)) {
      this.el.remove();
      this.el = null;
    }
    if (this.el) this.el.hidden = hold;
    if (hold) return;
    if (!this.el) {
      while (this.queue.length && !isWaiting(this.queue[0])) this.queue.shift();
      if (this.queue.length) this.show(this.queue.shift()!);
      return;
    }
    this.t += dt;
    if (!this.landed && this.t >= THUD) {
      this.landed = true;
      this.el.classList.add('is-in');
      sfx.sound('land-wood', undefined, 0.9, 0.7);
      sfx.playSquish(0.8, 0.5);
      sfx.prize(emblemById(this.el.dataset.id!)!.worth + 2, 0.08);
    }
    if (this.t > LASTS - 0.45) this.el.classList.add('is-leaving');
    if (this.t > LASTS) {
      this.el.remove();
      this.el = null;
    }
  }

  private show(id: string): void {
    const e = emblemById(id);
    if (!e) return;
    const s = setById(e.set);
    const el = (this.el = document.createElement('div'));
    el.className = 'plaque';
    el.dataset.id = id;
    el.setAttribute('role', 'status');
    el.style.setProperty('--accent', s.color);
    const drops = Array.from({ length: 12 }, (_, i) => `<u style="--a:${i * 30 + Math.random() * 18}deg;--r:${(3.6 + Math.random() * 2.6).toFixed(1)}em;--s:${(0.3 + Math.random() * 0.5).toFixed(2)}em"></u>`).join('');
    el.innerHTML = `<div class="plaque__body"><span class="plaque__new">${tr`Nytt`}</span>
      <div class="plaque__well">${drops}${emblemArt(id)}</div>
      <span class="plaque__word">${tr`Emblem`}</span><b>${e.name}</b><small>${s.name} ${setProgress(e.set)}/${inSet(e.set).length}</small><span class="plaque__where">${tr`Hämta i Arkivet`}</span></div>`;
    document.body.append(el);
    this.t = 0;
    this.landed = false;
    sfx.sound('cart-lever', undefined, 0.5, 1.25);
  }
}
