import { bus } from '../core/EventBus';
import { power, powerReady, POWER } from '../game/dive/Powers';
import type { GameSimulation } from '../game/GameSimulation';
import { input } from '../input/InputManager';
import { POWERS, powerWorn } from '../rpg/catalog/Powers';
import { artUrl } from '../assets/artFiles';
import { tr } from '../i18n';
import { key } from './html';

/** The heart he wears. It fills with style, glows when it is full, and is a button all the time. */
export class PowerButton {
  private el = document.createElement('button');
  private splash = document.createElement('div');
  private last = '';

  constructor(private sim: GameSimulation) {
    this.el.type = 'button';
    this.el.className = 'power-btn';
    this.el.dataset.act = 'power';
    this.el.ariaLabel = tr`Superkraft`;
    this.el.hidden = true;
    this.splash.className = 'power-splash';
    this.splash.ariaHidden = 'true';
    document.getElementById('deeds')!.append(this.el, this.splash);
    bus.on('power:go', ({ id }) => this.go(id));
  }

  update(): void {
    const { sim } = this, d = sim.home || sim.school || sim.race || sim.side || sim.mode !== 'playing' ? undefined : powerWorn();
    const full = powerReady(), at = d ? Math.round(power.left > 0 ? 0 : (power.charge / POWER.full) * 40) : -1;
    const now = `${d?.id} ${at} ${full} ${power.left > 0} ${input.device}`;
    if (now === this.last) return;
    this.last = now;
    this.el.hidden = !d || (at === 0 && power.left <= 0);
    if (!d) return;
    this.el.style.setProperty('--c', d.color);
    this.el.style.setProperty('--v', String(at / 40));
    this.el.classList.toggle('is-full', full);
    this.el.innerHTML = `<img alt="" src="${artUrl(d.id)}">${full && input.device !== 'touch' ? key('interact') : ''}`;
  }

  /** For a second the whole picture is his. */
  private go(id: string): void {
    const d = POWERS.find((o) => o.id === id)!;
    this.splash.style.setProperty('--c', d.color);
    this.splash.innerHTML = `<img alt="" src="${artUrl(d.id)}"><b>${d.name}</b>`;
    this.splash.getAnimations().forEach((a) => a.cancel());
    this.splash.animate([
      { opacity: 0, transform: 'translate(-50%,-50%) scale(.3) rotate(-14deg)', easing: 'cubic-bezier(.2,1.6,.4,1)' },
      { opacity: 1, transform: 'translate(-50%,-50%) scale(1) rotate(0)', offset: 0.24 },
      { opacity: 1, transform: 'translate(-50%,-50%) scale(1.06) rotate(2deg)', offset: 0.7, easing: 'ease-in' },
      { opacity: 0, transform: 'translate(-50%,-50%) scale(1.9) rotate(4deg)' },
    ], { duration: 1000 });
  }
}
