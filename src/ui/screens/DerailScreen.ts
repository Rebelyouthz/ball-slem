import { sfx } from '../../audio/AudioEngine';
import type { Cart } from '../../game/cart/Cart';
import type { Need } from '../../game/cart/Line';
import { LEGS } from '../../game/cart/Line';
import { tr } from '../../i18n';
import { input } from '../../input/InputManager';
import { art } from '../Art';
import { num } from '../html';
import { icon } from '../Icons';
import { Screen, type UiHost } from '../Screen';

export interface Derailed {
  cart: Cart;
  /** Taken from the Archive: there is no dive to go home from. */
  again: boolean;
  retry(): void;
  leave(): void;
}

const ADVICE: Partial<Record<Need, readonly [glass: string, pad: string]>> = {
  duck: [tr`Hänger det något lågt? Dra gröna spaken neråt och håll.`, tr`Hänger det något lågt? Håll neråt.`],
  jump: [tr`Ligger något på rälsen, eller saknas den? Hoppa precis innan.`, tr`Ligger något på rälsen, eller saknas den? Hoppa precis innan.`],
  lane: [tr`Står något på ditt spår? Dra gröna spaken åt sidan i god tid.`, tr`Står något på ditt spår? Tryck åt sidan i god tid.`],
  out: [tr`Långt lågt tak? Hoppa, och hoppa en gång till i luften. Åk uppe på taket.`, tr`Långt lågt tak? Hoppa, och hoppa en gång till i luften. Åk uppe på taket.`],
};

/** Vex lies among the carts. Above him is a board, and beside him is a choice. */
export class DerailScreen extends Screen {
  readonly opaque = false;
  private plan: Derailed | null = null;
  private open = 0;

  constructor(host: UiHost) {
    super(host, 'derail-screen');
  }

  prepare(plan: Derailed): void {
    this.plan = plan;
    this.open = 0;
  }

  startFocus(): string {
    return 'retry';
  }

  paint(): void {
    const c = this.plan!.cart;
    const worst = (Object.keys(c.fails) as Need[]).sort((a, b) => (c.fails[b] ?? 0) - (c.fails[a] ?? 0))[0];
    const tip = worst && ADVICE[worst]?.[input.device === 'touch' ? 0 : 1];
    let far = 0;
    for (let i = 1; i < c.at; i++) far += LEGS[i]().length;
    const metres = Math.round((far + c.fell) / 26);
    this.el.innerHTML = `
      <div class="derail plate plate--riveted" role="dialog" aria-labelledby="derail-title">
        <span class="derail__end">${art('die_cart')}</span>
        <h2 id="derail-title">${tr`Slut på räls`}</h2>
        <p class="derail__cause">${tr`Dödsorsak: ${c.why}`}</p>
        <ul class="derail__facts">
          <li>${art('record', '', 'down')}<b class="num">${num(metres)} m</b><span>${tr`på räls`}</span></li>
          <li>${art('cur_gold')}<b class="num">${num(c.coins)}</b><span>${tr`mynt`}</span></li>
          <li>${art('mc_half')}<b class="num">${num(c.overs)}</b><span>${tr`vagnar`}</span></li>
        </ul>
        ${tip ? `<p class="derail__tip">${tip}</p>` : ''}
        <footer>
          <button type="button" class="btn btn--go" data-act="retry" data-nav="retry" autofocus>${icon('play')}<span>${tr`Ny vagn`}</span></button>
          <button type="button" class="btn btn--ghost" data-act="leave" data-nav="leave">${this.plan!.again ? tr`Till startskärmen` : tr`Ge upp dyket`}</button>
        </footer>
      </div>`;
  }

  update(dt: number): void {
    this.open += dt;
  }

  act(act: string): void {
    const { plan } = this;
    // Whoever is still hammering the jump button has not read anything yet.
    if (!plan || this.open < 0.35) return;
    this.plan = null;
    sfx.playUiMove();
    if (act === 'retry') plan.retry();
    else plan.leave();
  }

  back(): void {
    this.act('leave');
  }
}
