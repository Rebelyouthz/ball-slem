import { artUrl } from '../../assets/artFiles';
import { sfx } from '../../audio/AudioEngine';
import { tr } from '../../i18n';
import { input } from '../../input/InputManager';
import { ENDS, endCount } from '../../rpg/Ends';
import { PEOPLE, type Speaker } from '../../rpg/catalog/Story';
import { saveStore } from '../../rpg/SaveStore';
import { ACT, actTime } from '../../story/Act';
import { num } from '../html';
import { vexPortrait } from '../Portraits';
import { Screen, type UiHost } from '../Screen';

/** Pixels a second for a window of a thousand, and how much faster with a finger on it. */
const PACE = 74;
const RUSH = 6;
/** Seconds after the paper has stopped when each knock comes: three, a wait, two. */
export const KNOCKS = [1.5, 1.92, 2.34, 3.5, 3.92] as const;
const ASKS = 5.1;

const CAST: readonly (readonly [Speaker, string])[] = [
  ['vex', tr`Sig själv. Flera gånger.`],
  ['one', tr`En fot, en hand, en panna, en rumpa och övriga delar`],
  ['kaelen', tr`Burköppnare`],
  ['ripper', tr`Stygn och dåliga nyheter`],
  ['smith', tr`Värme`],
  ['radio', tr`Brus`],
  ['engineer', tr`Rör, och det som rör sig i dem`],
  ['nova', tr`Den enda som städade efter sig`],
  ['gripen', tr`Nekar till allt`],
  ['overseer', tr`Taket`],
];

/** The film is over. Then somebody knocks, and it is not. */
export class CreditsScreen extends Screen {
  readonly opaque = true;
  private done: () => void = () => {};
  private again = false;
  private at = 0;
  private stop = Infinity;
  /** Seconds since the paper stopped. Below zero: it is still on its way. */
  private still = -1;
  private knocked = 0;
  private asked = false;
  private held = false;
  private readonly calm = matchMedia('(prefers-reduced-motion: reduce)');

  constructor(host: UiHost, id: string) {
    super(host, id);
    this.el.addEventListener('pointerdown', (e) => {
      if (!(e.target as HTMLElement).closest('button')) this.held = true;
    });
    for (const end of ['pointerup', 'pointercancel', 'pointerleave'] as const) this.el.addEventListener(end, () => (this.held = false));
  }

  prepare(again: boolean, done: () => void): void {
    this.again = again;
    this.done = done;
    this.at = 0;
    this.still = -1;
    this.knocked = 0;
    this.asked = this.held = false;
    this.stop = Infinity;
  }

  /** Nothing at all is heard but the knocking. */
  get silent(): boolean {
    return this.still >= 0;
  }

  /** Not even a menu sound while the paper rolls. */
  get rolling(): boolean {
    return this.still < ASKS;
  }

  paint(): void {
    const d = saveStore.data;
    const own = ENDS.map((e) => ({ e, n: endCount(e.id) })).filter((o) => o.n > 0).sort((a, b) => b.n - a.n);
    const deaths = own.reduce((n, o) => n + o.n, 0);
    const win = (i: number): string => (artUrl(`win-${i}`) ? `<img class="credits__still" alt="" loading="lazy" src="${artUrl(`win-${i}`)}">` : '');
    const row = (what: string, who: string): string => `<div><dt>${what}</dt><dd>${who}</dd></div>`;
    this.el.innerHTML = `
      <div class="credits__roll" data-ref="roll">
        <h1>Abyssal Slime</h1>
        <p class="credits__by">${tr`Ett spel från`} <b>TTGames</b></p>
        ${win(0)}
        <h2>${tr`I rollerna`}</h2>
        <ul class="credits__cast">${CAST.map(([who, as]) => {
          const src = who === 'vex' ? vexPortrait() : artUrl(PEOPLE[who].face);
          return `<li style="--accent:${PEOPLE[who].color}">${src ? `<img alt="" src="${src}">` : '<i></i>'}<b>${PEOPLE[who].name}</b><span>${as}</span></li>`;
        }).join('')}</ul>
        ${win(1)}
        <h2>${tr`Bakom sågarna`}</h2>
        <dl>
          ${row(tr`Alla fall`, 'Vex')}
          ${row(tr`Alla landningar`, tr`Vex, i mån av tid`)}
          ${row(tr`Mat under inspelningen`, tr`Alkemistkolossen. Vi ber om ursäkt.`)}
          ${row(tr`Krukväxten i Personalavdelningen`, tr`Sig själv`)}
          ${row(tr`Lunchkupongen`, tr`Gäller inte längre`)}
          ${row(tr`Sågarna`, tr`Sågade själva`)}
        </dl>
        ${win(2)}
        <h2>${tr`Din insats`}</h2>
        <dl>
          ${row(tr`Dyk`, num(d.runsPlayed))}
          ${row(tr`Djupast`, `${num(d.bestDepth)} m`)}
          ${deaths ? row(tr`Dödsfall`, num(deaths)) + row(tr`Olika sätt`, `${own.length} / ${ENDS.length}`) : ''}
          ${row(tr`Kom tillbaka`, tr`Varje gång`)}
        </dl>
        ${own.length ? `<h2>${tr`Bortklippta scener`}</h2>
        <ul class="credits__cuts">${own.slice(0, 6).map(({ e, n }) => `<li><img alt="" loading="lazy" src="${artUrl(`die_${e.id}`)}"><b>${e.title}</b>${n > 1 ? `<span>${tr`${n} tagningar`}</span>` : ''}</li>`).join('')}</ul>` : ''}
        <img class="credits__still" alt="" loading="lazy" src="${artUrl('dt-smith')}">
        <p class="credits__small">${tr`Samtliga slemklumpar kom till skada under inspelningen. De hade skrivit på.`}</p>
        ${win(5)}
        <h2>${tr`Tack till`}</h2>
        <p class="credits__thanks">${tr`Dig. På riktigt.`}</p>
        <p class="credits__end" data-ref="end"><span>${tr`Slut`}</span></p>
      </div>
      <p class="credits__ask" data-ref="ask" role="status" hidden></p>
      <button type="button" class="btn credits__go" data-act="go" data-nav="go">${this.still < 0 ? tr`Hoppa över` : tr`Hem`}</button>`;
    this.stop = Infinity;
    this.place();
  }

  private ref(name: string): HTMLElement | null {
    return this.el.querySelector<HTMLElement>(`[data-ref="${name}"]`);
  }

  private place(): void {
    const roll = this.ref('roll');
    if (roll) roll.style.transform = `translate3d(0,${(this.el.clientHeight - this.at).toFixed(1)}px,0)`;
  }

  update(dt: number): void {
    const { el } = this;
    const high = el.clientHeight || 1;
    if (this.still < 0) {
      // Pictures arrive while it rolls, so where the last word stops is measured all the time.
      const end = this.ref('end');
      if (!end) return;
      this.stop = end.offsetTop + end.offsetHeight / 2 + high * 0.5;
      const fast = this.held || input.isHeld('jump') || input.isHeld('fire');
      this.at = Math.min(this.stop, this.at + (high / 1000) * PACE * (fast ? RUSH : 1) * dt);
      this.place();
      if (this.at < this.stop) return;
      this.halt();
      return;
    }
    const was = this.still;
    this.still += dt;
    this.at = (this.ref('end')?.offsetTop ?? 0) + (this.ref('end')?.offsetHeight ?? 0) / 2 + high * 0.5;
    this.place();
    if (this.knocked < KNOCKS.length && this.still >= KNOCKS[this.knocked]) this.knock();
    if (was < ASKS && this.still >= ASKS) this.ask();
  }

  /** The last word is in the middle, and there it stays. */
  private halt(): void {
    this.still = 0;
    this.el.classList.add('is-still');
  }

  private knock(): void {
    this.knocked++;
    sfx.sound('knock', undefined, 1, 0.55);
    sfx.sound('boulder', undefined, 0.35, 0.5);
    input.rumble(0.7, 0.3, 130);
    const end = this.ref('end');
    end?.style.setProperty('--crack', `${this.knocked / KNOCKS.length}`);
    if (this.calm.matches) return;
    this.el.animate([{ transform: 'none' }, { transform: `translate(${this.knocked % 2 ? 5 : -5}px, 11px)` }, { transform: 'translateY(-3px)' }, { transform: 'none' }], { duration: 260, easing: 'ease-out' });
  }

  private ask(): void {
    if (this.asked) return;
    this.asked = true;
    const [who, text] = ACT['k19-09'];
    void sfx.recorded('k19-09');
    const el = this.ref('ask');
    if (el) {
      el.hidden = false;
      el.style.setProperty('--accent', PEOPLE[who].color);
      el.innerHTML = `<img alt="" src="${artUrl(PEOPLE[who].face)}"><span><b>${PEOPLE[who].name}</b>${text}</span>`;
    }
    const go = this.el.querySelector('.credits__go');
    if (go) go.textContent = this.again ? tr`Tillbaka` : tr`Ner igen`;
    this.el.style.setProperty('--said', `${actTime('k19-09')}s`);
  }

  act(act: string): void {
    if (act === 'go') this.onward();
  }

  back(): void {
    this.onward();
  }

  /** The names can be skipped. What comes after them cannot, the first time. */
  private onward(): void {
    if (this.asked || this.again) return this.leaveNow();
    if (this.still >= 0) return;
    const high = this.el.clientHeight || 1, end = this.ref('end');
    if (!end) return this.leaveNow();
    this.at = end.offsetTop + end.offsetHeight / 2 + high * 0.5;
    this.place();
    this.halt();
  }

  private leaveNow(): void {
    this.held = false;
    this.done();
  }

  leave(): void {
    this.el.classList.remove('is-still');
    sfx.stopLine();
  }
}
