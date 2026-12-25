import { saveStore } from '../../rpg/SaveStore';
import { grade } from '../../rpg/Grade';
import { sfx } from '../../audio/AudioEngine';
import { tr } from '../../i18n';
import { grow, growthOffer, rankOf, RANKS, traitChange, TraitId, traitOf } from '../../rpg/Growth';
import { art } from '../Art';
import { hints, key, pips } from '../html';
import { input } from '../../input/InputManager';
import type { UiHost } from '../Screen';
import { DialogScreen } from './DialogScreen';

/** Seconds the chosen one shines before the tank opens. */
const LEAVE = 0.62;

/** Back in the tank after a death: three small things that could be better this time, and one to keep. */
export class GrowthScreen extends DialogScreen {
  private words = '';
  private done: () => void = () => {};
  private leaving = 0;

  constructor(host: UiHost) {
    super(host, 'growth-dialog');
  }

  prepare(words: string, done: () => void): void {
    this.words = words;
    this.done = done;
    this.leaving = 0;
  }

  leave(): void {
    sfx.stopLine();
  }

  startFocus(): string {
    return growthOffer()?.length===1 ? 'trait-0' : 'trait-1';
  }

  paint(): void {
    const offer = growthOffer() ?? [];
    this.el.innerHTML = `
      <div class="growth plate plate--riveted">
        <header class="growth__head">
          ${art('npc_kaelen', 'growth__face')}
          <div>
            <h1 id="growth-title">${tr`Du växer igen`}</h1>
            <p>${this.words}</p>
          </div>
        </header>
        <p class="growth__ask">${tr`Något blev bättre den här gången. Välj vad du behåller,`} <b>${tr`för alltid`}</b>.</p>
        <ul class="growth__cards">${offer.map((id, i) => this.card(id, i)).join('')}</ul>
      </div>
      ${input.device === 'kb' ? `<footer class="hints"><span>${offer.map((_, i) => `<kbd>${i + 1}</kbd>`).join('')}${tr`Välj direkt`}</span><span>${key('menuConfirm')}${tr`Välj`}</span></footer>` : hints(['nav', tr`Bläddra`], ['confirm', tr`Välj`])}`;
  }

  private card(id: TraitId, i: number): string {
    const t = traitOf(id);
    const rank = rankOf(id);
    const pinned=saveStore.data.growth.favorite===id;
    const color=grade(id).color;
    return `<li style="--i:${i};--accent:${color}"><button type="button" class="trait" data-act="pick" data-arg="${id}" data-nav="trait-${i}"${this.startFocus()==='trait-'+i ? ' autofocus' : ''}>
      <span class="trait__mount">${art(t.art ?? `gw_${id}`, 'trait__art')}
        ${pinned ? `<span class="trait__star" aria-label="${tr`Favorit i tanken`}">★</span>` : ''}
      </span>
      <span class="trait__text"><span class="grade-label" style="color:${color}">${grade(id).label} · ${rank + 1}/${RANKS}</span><b>${t.name}</b><strong>${traitChange(t, rank)}</strong><small>${t.note}</small></span>
      ${pips(rank + 1, RANKS)}
    </button></li>`;
  }

  act(act: string, arg: string, el?: HTMLElement): void {
    if (act !== 'pick' || this.leaving || !grow(arg as TraitId)) return;
    this.leaving = LEAVE;
    this.el.querySelector('.growth')!.classList.add('is-done');
    el?.classList.add('is-picked');
    sfx.playDopamineReward(rankOf(arg as TraitId)===RANKS?'iconic':'epic');
    sfx.playSquish(1.2, 0.4);
  }

  keys(): void {
    const offer = growthOffer();
    if (!offer) return;
    for (const [i, id] of offer.entries()) {
      if (input.consumePress(`pick${i + 1}` as 'pick1')) this.act('pick', id, this.el.querySelectorAll<HTMLElement>('.trait')[i]);
    }
  }

  /** There is no way past it: something always grows. */
  back(): void {}

  update(dt: number): void {
    if (!this.leaving) return;
    this.leaving -= dt;
    if (this.leaving > 0) return;
    this.leaving = 0;
    this.done();
  }
}
