import { artUrl } from '../../assets/artFiles';
import { sfx } from '../../audio/AudioEngine';
import { lang, tr } from '../../i18n';
import { PEOPLE, type Speaker } from '../../rpg/catalog/Story';
import { saveStore } from '../../rpg/SaveStore';
import { ACT_SECONDS } from '../../story/ActSeconds';
import { TALES_OF, type TaleId, type TaleLine } from '../../story/Tales';
import { icon } from '../Icons';
import { Screen } from '../Screen';

const SOUND = { knock: 'knock', beat: 'beat', hush: 'gust', cheer: 'crowd-yay', rumble: 'rocks' } as const;

/** One painting at a time that breathes slowly, and what is said in front of it, line by line. */
export class TaleScreen extends Screen {
  readonly opaque = true;
  private lines: readonly TaleLine[] = [];
  private id: TaleId = 'signed';
  private pace = 46;
  private at = 0;
  private done: (() => void) | null = null;
  private typed = 0;
  private knocks: number[] = [];

  prepare(id: TaleId, done: () => void): void {
    this.id = id;
    this.lines = TALES_OF(saveStore.data.runsPlayed)[id];
    this.done = done;
    this.at = 0;
  }

  startFocus(): string {
    return 'tale-next';
  }

  paint(): void {
    this.el.innerHTML = `
      <figure class="tale__art" data-ref="art"></figure>
      <div class="tale__say" data-ref="say" role="status"></div>
      <button type="button" class="btn btn--go tale__next" data-act="next" data-nav="tale-next">${icon('next')}<span>${tr`Vidare`}</span></button>
      <button type="button" class="btn tale__skip" data-act="skip" data-nav="tale-skip">${tr`Hoppa över`}</button>`;
    this.tell();
  }

  private tell(): void {
    const line = this.lines[this.at];
    if (!line) return;
    const art = this.el.querySelector<HTMLElement>('[data-ref="art"]')!, say = this.el.querySelector<HTMLElement>('[data-ref="say"]')!;
    // The painting that is up is the last one anybody asked for.
    const url = artUrl([...this.lines.slice(0, this.at + 1)].reverse().find((l) => l.art)?.art ?? 'dt-edge');
    if (art.dataset.url !== url) {
      art.dataset.url = url;
      art.innerHTML = `<img alt="" src="${url}">`;
    }
    const person = line.who && line.who !== 'elva' ? PEOPLE[line.who as Speaker] : null, name = line.who === 'elva' ? 'Elva' : person?.name ?? '';
    const face = line.who === 'elva' ? artUrl(`elva_${line.face ?? 0}`) : person ? artUrl(person.face) : '';
    say.className = `tale__say${name ? '' : ' is-told'}`;
    say.style.setProperty('--accent', line.who === 'elva' ? '#ff8a7a' : person?.color ?? '#c9d8dc');
    say.innerHTML = `${face ? `<img alt="" src="${face}">` : ''}<p>${name ? `<b>${name}</b>` : ''}<span></span></p>`;
    this.typed = 0;
    // The words come out as fast as they are said.
    const voice = `tale-${this.id}-${this.at}`, seconds = ACT_SECONDS[lang][voice];
    this.pace = seconds ? Math.max(14, (line.text.length / seconds) * 1.12) : 46;
    sfx.stopLine();
    if (seconds) void sfx.recorded(voice, { near: this.id === 'cradle' });
    else sfx.playUiMove();
    if (!line.sound) return;
    if (line.sound !== 'knock') return void sfx.sound(SOUND[line.sound], undefined, 0.6);
    // Three, and then two.
    this.knocks.forEach(clearTimeout);
    this.knocks = [0, 260, 520, 1150, 1410].map((ms) => window.setTimeout(() => sfx.sound('knock', undefined, 0.8, 0.8), ms));
  }

  update(dt: number): void {
    const line = this.lines[this.at], span = this.el.querySelector<HTMLElement>('.tale__say span');
    if (!line || !span || this.typed >= line.text.length) return;
    this.typed = Math.min(line.text.length, this.typed + dt * this.pace);
    span.textContent = line.text.slice(0, Math.ceil(this.typed));
  }

  act(act: string): void {
    const line = this.lines[this.at];
    if (act === 'skip') return this.finish();
    if (act !== 'next' || !line) return;
    // The first press lets it all come out, the next goes on.
    if (this.typed < line.text.length) {
      this.typed = line.text.length;
      this.el.querySelector<HTMLElement>('.tale__say span')!.textContent = line.text;
    } else if (++this.at < this.lines.length) this.tell();
    else this.finish();
  }

  back(): void {
    this.act('next');
  }

  leave(): void {
    sfx.stopLine();
    this.knocks.forEach(clearTimeout);
  }

  private finish(): void {
    const { done } = this;
    this.done = null;
    done?.();
  }
}
