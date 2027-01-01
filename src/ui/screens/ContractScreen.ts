import { sfx } from '../../audio/AudioEngine';
import { tr } from '../../i18n';
import { CLAUSES, contractPay, sign, signed, signedCount, type ClauseId } from '../../rpg/Contract';
import { hints } from '../html';
import { icon } from '../Icons';
import type { UiHost } from '../Screen';
import { DialogScreen } from './DialogScreen';

/** The contract of employment. A stamp for every clause that has been signed, and what it all pays. */
export class ContractScreen extends DialogScreen {
  private just = '';

  constructor(host: UiHost, private close: () => void) {
    super(host, 'contract-dialog');
    this.el.addEventListener('click', (e) => {
      if (e.target === this.el) this.back();
    });
  }

  startFocus(): string {
    return `clause-${CLAUSES[0].id}`;
  }

  paint(): void {
    const n = signedCount();
    this.el.innerHTML = `
      <div class="contract">
        <button type="button" class="btn btn--icon house__close" data-act="back" data-nav="back" aria-label="${tr`Stäng`}">${icon('close')}</button>
        <header>
          <small>${tr`Personalavdelningen`}</small>
          <h1 id="contract-title">${tr`Anställningsavtal`}</h1>
          <p>${tr`Skriv under det du vågar. Värre dyk, bättre betalt.`}</p>
        </header>
        <ol>${CLAUSES.map((c, i) => {
          const on = signed(c.id);
          return `<li><button type="button" class="clause${on ? ' is-signed' : ''}${this.just === c.id ? ' is-new' : ''}" data-act="sign" data-arg="${c.id}" data-nav="clause-${c.id}" aria-pressed="${on}">
            <i>§ ${i + 1}</i><span><b>${c.name}</b>${c.what}<small>${c.small}</small></span><em class="num">+${c.pay} %</em><s aria-hidden="true">${tr`Godkänd`}</s>
          </button></li>`;
        }).join('')}</ol>
        <footer>
          <p><b class="num">+${contractPay()} %</b> <span>${n === CLAUSES.length ? tr`Tillsvidareanställning. Grattis. Beklagar.` : tr`guld och skärvor i varje dyk`}</span></p>
          <button type="button" class="btn btn--go" data-act="back" data-nav="done"><span>${tr`Klart`}</span>${icon('check')}</button>
        </footer>
      </div>
      ${hints(['nav', tr`Välj`], ['confirm', tr`Skriv under`], ['back', tr`Klart`])}`;
    this.just = '';
  }

  act(act: string, arg: string): void {
    if (act === 'back') return this.back();
    if (act !== 'sign') return;
    const on = sign(arg as ClauseId);
    if (on) {
      this.just = arg;
      sfx.sound('stamp', undefined, 0.8);
      sfx.react(signedCount() === CLAUSES.length ? 'panic' : 'sly');
    } else sfx.playUiMove();
    this.repaint();
  }

  back(): void {
    this.close();
  }
}
