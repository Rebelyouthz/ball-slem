import { artUrl } from '../../assets/artFiles';
import { FALL, FALL_MEDALS, fallMedals, falls, MEDAL_PAY, type FallMedal, type FallRecord } from '../../game/FreeFall';
import { tr } from '../../i18n';
import { art } from '../Art';
import { num } from '../html';
import { icon } from '../Icons';
import { Screen } from '../Screen';

const clock = (s: number): string => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

/** Before a free fall and after it: what it is about, and everybody's list of one's own. */
export class FallScreen extends Screen {
  readonly opaque = true;
  private just: FallRecord | null = null;
  private place = 0;
  private won: readonly FallMedal[] = [];

  prepare(just: FallRecord | null, place = 0, won: readonly FallMedal[] = []): void {
    this.won = won;
    this.just = just;
    this.place = place;
  }

  startFocus(): string {
    return 'fall-go';
  }

  paint(): void {
    const { just, place } = this, list = falls();
    const pic = artUrl('fall-back') || artUrl('film-hero');
    this.el.style.setProperty('--fall', `url("${pic}")`);
    const row = (f: FallRecord, i: number): string => `<li class="${just && f.at === just.at ? 'is-new' : ''}"><b>${i + 1}</b><strong class="num">${num(f.points)}</strong><span class="num">${num(f.metres)} m</span><span class="num">${clock(f.seconds)}</span><span class="num">${f.dodges} ${icon('eye')}</span></li>`;
    this.el.innerHTML = `
      <div class="fall plate plate--riveted">
        <header><h1>${just ? (place === 1 ? tr`Nytt rekord!` : tr`Där tog det stopp`) : tr`Fritt fall`}</h1>
          <p>${just ? (place ? tr`Plats ${place} på din lista.` : tr`Inte på listan den här gången.`) : tr`Rakt ner. Så djupt, så fort och så snyggt du kan. Alla rörelser är med.`}</p></header>
        ${just ? `<div class="fall__sum"><strong class="num">${num(just.points)}</strong><span>${tr`${num(just.metres)} m på ${clock(just.seconds)}`}</span></div>` : `
        <ul class="fall__rules">
          <li>${art('jm_double')}<span><b>${tr`Var snygg`}</b>${tr`Trick och huvuden höjer till x${FALL.top}. Metrarna blir värda mer.`}</span></li>
          <li>${art('btn_parry')}<span><b>${tr`En hårsmån`}</b>${tr`Låt skotten gå precis förbi, så böjer sig tiden.`}</span></li>
          <li>${art('wpn_pistol')}<span><b>${tr`Dubbla pistoler`}</b>${tr`Fyll mätaren, så får du en till.`}</span></li>
        </ul>`}
        ${this.won.map((m) => `<p class="fall__won">${art(m.id)}<span><b>${m.name}</b>${tr`+${MEDAL_PAY} skärvor`}</span></p>`).join('')}
        <ul class="fall__medals">${FALL_MEDALS.map((m) => `<li class="${fallMedals().includes(m.id) ? 'is-won' : ''}${this.won.includes(m) ? ' is-fresh' : ''}" title="${m.name}: ${m.how}">${art(m.id)}<span>${m.how}</span></li>`).join('')}</ul>
        ${list.length ? `<ol class="fall__list">${list.map(row).join('')}</ol>` : `<p class="fall__none">${tr`Ingen har fallit än. Någon måste vara först.`}</p>`}
        <footer>
          <button type="button" class="btn" data-act="home" data-nav="fall-home">${tr`Tillbaka`}</button>
          <button type="button" class="btn btn--go" data-act="go" data-nav="fall-go">${icon('play')}<span>${just ? tr`En gång till` : tr`Släpp taget`}</span></button>
        </footer>
      </div>`;
  }

  act(act: string): void {
    if (act === 'go') this.host.startFall();
    else if (act === 'home') this.host.openTitle();
  }

  back(): void {
    this.host.openTitle();
  }
}
