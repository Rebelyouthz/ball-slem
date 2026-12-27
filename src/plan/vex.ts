import { VEX_FACES, vexCell } from '../ui/Faces';
import { play } from './sound';
import { saved } from './store';

const SOUNDS: Record<string, string> = {
  happy: 'giggle', laugh: 'giggle', silly: 'giggle', stars: 'wow', hero: 'wow', love: 'smooch', wink: 'snicker', smug: 'snicker', sly: 'snicker', evil: 'snicker',
  scream: 'whimper', scared: 'whimper', nervous: 'whimper', bawl: 'whimper', heartbroken: 'whimper', angry: 'ouch', stalks: 'ouch', asleep: 'snore', yawn: 'snore', disgust: 'belch',
};

export function wear(face: HTMLElement, mood: string): void {
  const [c, r] = vexCell(mood);
  face.style.setProperty('--c', String(c));
  face.style.setProperty('--r', String(r));
}

/**
 * Vex at the end of the trail of slime, as far along as the reading is. He notices how fast one goes and falls
 * asleep when nothing happens. A poke makes him say something out of the script.
 */
export class Vex {
  private button = document.getElementById('vex')!;
  private face = this.button.querySelector<HTMLElement>('.face')!;
  private says = document.getElementById('says')!;
  private speed = 0;
  private mood = 'calm';
  /** Until when the face he has now stays on, in milliseconds. */
  private keeps = 0;
  private idle = 0;
  private hush = 0;
  private lines: { sv: string; en: string; mood: string }[] = [];

  constructor() {
    this.button.addEventListener('click', () => this.poke());
    this.rest();
  }

  /** The page moved `dy` pixels in `ms` milliseconds and is now `share` of the way through the part. */
  moved(dy: number, ms: number, share: number): void {
    this.speed += (Math.abs(dy) / Math.max(ms, 8) - this.speed) * 0.25;
    const { speed } = this;
    if (share > 0.985) this.look('hero', 900);
    else if (speed > 9) this.look(dy > 0 ? 'scream' : 'stars', 500);
    else if (speed > 4) this.look('wide', 350);
    else if (speed > 1.6) this.look('happy', 500);
    else this.look('calm', 0);
    this.rest();
  }

  private look(mood: string, ms: number): void {
    const now = performance.now();
    if (now < this.keeps && mood !== 'scream') return;
    if (mood !== this.mood) wear(this.face, (this.mood = mood));
    this.keeps = now + ms;
  }

  /** What he does while nobody scrolls. */
  private rest(step = 0): void {
    clearTimeout(this.idle);
    const [wait, mood, ms] = ([[900, 'calm', 0], [3200, 'blink', 140], [2600, 'calm', 0], [6500, 'yawn', 1500], [1600, 'asleep', 0]] as const)[step] ?? [0, '', 0];
    if (!mood) return;
    this.idle = window.setTimeout(() => {
      this.speed = 0;
      this.look(mood, 0);
      if (ms) this.keeps = performance.now() + ms;
      if (mood === 'blink') window.setTimeout(() => this.look('calm', 0), ms + 10);
      this.rest(step + 1);
    }, wait);
  }

  private poke(): void {
    this.lines = this.lines.length ? this.lines : this.script();
    const [line] = this.lines.splice(Math.floor(Math.random() * this.lines.length), 1);
    this.keeps = 0;
    this.look(line.mood, 2600);
    this.button.classList.remove('is-poked');
    void this.button.offsetWidth;
    this.button.classList.add('is-poked');
    this.says.style.setProperty('--at', `${this.button.getBoundingClientRect().left - this.button.parentElement!.getBoundingClientRect().left - 20}px`);
    this.says.textContent = saved.talk === 'en' ? line.en : line.sv;
    this.says.lang = saved.talk === 'en' ? 'en' : 'sv';
    this.says.classList.add('is-on');
    clearTimeout(this.hush);
    this.hush = window.setTimeout(() => this.says.classList.remove('is-on'), 2600);
    play(SOUNDS[line.mood] ?? 'lick', { gain: 0.45 });
    this.rest();
  }

  /** Everything short he says in the story. */
  private script(): { sv: string; en: string; mood: string }[] {
    return [...document.querySelectorAll<HTMLElement>('.say--vex')]
      .map((say) => {
        const cell = say.querySelector<HTMLElement>('.face')!.style;
        const [c, r] = [Number(cell.getPropertyValue('--c')), Number(cell.getPropertyValue('--r'))];
        return {
          sv: say.querySelector('[lang="sv"]')?.textContent ?? '',
          en: say.querySelector('[lang="en"]')?.textContent ?? '',
          mood: VEX_FACES.find((m) => vexCell(m)[0] === c && vexCell(m)[1] === r) ?? 'talk',
        };
      })
      .filter((l) => l.sv.length > 3 && l.sv.length < 44 && !l.sv.includes('{'));
  }
}
