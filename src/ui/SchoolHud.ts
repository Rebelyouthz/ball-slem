import { saveStore } from '../rpg/SaveStore';
import { sfx } from '../audio/AudioEngine';
import { ONE } from '../audio/One';
import type { GameSimulation } from '../game/GameSimulation';
import { tr } from '../i18n';
import { input } from '../input/InputManager';
import { moveById, nextMove, stageOf } from '../rpg/Mastery';
import { key } from './html';
import { icon } from './Icons';
import { PEOPLE } from '../rpg/catalog/Story';
import { ACT } from '../story/Act';

/** On a phone the things to press are right there on the glass, so they light up themselves. */
const ON_GLASS: Record<string, string> = { jump: '.touch-btn--jump', dash: '.touch-btn--dash', grapple: '.touch-btn--grapple', chrono: '.touch-btn--chrono' };

/** What stands around the gym: which move, how fast, the three things to do, and what One says. */
export class SchoolHud {
  private root = document.getElementById('school-hud')!;
  private serial = -1;
  private spoke = -1;
  private lit: Element | null = null;
  private quiet = 0;
  private asked = false;

  constructor(private sim: GameSimulation) {
    input.onDeviceChange(() => (this.serial = -1));
  }

  show(on: boolean): void {
    document.documentElement.classList.toggle('at-school', on);
    this.serial = this.spoke = -1;
    this.light(null);
    if (!on) {
      sfx.stopLine();
      this.root.innerHTML = '';
    }
  }

  update(dt: number): void {
    const s = this.sim.school;
    if (!s) return;
    if (s.said.at !== this.spoke) {
      this.spoke = s.said.at;
      this.quiet = 5.5;
      void sfx.recorded(`one-${s.said.n}`, { near: true });
      this.serial = -1;
    }
    // Whoever has stood there for a while is told that it is all right.
    if (s.waiting && s.waited > 4 && !this.asked && s.said.n !== 907) {
      this.asked = true;
      s.said = { n: 907, at: this.sim.time };
    }
    if (this.quiet > 0 && (this.quiet -= dt) <= 0) this.root.querySelector('.school__one')?.classList.remove('is-on');
    const cue = s.phase === 'try' ? s.lesson.cues[s.step] : undefined;
    this.light(input.device === 'touch' && cue && (s.waiting || s.pace === 0) ? document.querySelector(ON_GLASS[cue.key] ?? 'nothing') : null);
    if (s.serial === this.serial) return;
    const before = this.root.dataset.phase;
    this.serial = s.serial;
    this.root.dataset.phase = s.phase;
    if (s.back && saveStore.data.settings.beginner && s.phase !== 'talk') {
      const title = s.phase === 'done' ? tr`Klart! Nu fortsätter vi.` : tr`Titta på Vex. Du behöver inte trycka.`;
      this.root.innerHTML = `<div class="guide-lesson"><b>${moveById(s.lesson.id).name}</b> ${title}</div>`;
      return;
    }
    if (s.phase === 'done') return before === 'done' ? undefined : this.done();
    if (s.phase === 'talk') return this.talk();
    if (s.phase === 'why') return this.why();
    const move = moveById(s.lesson.id);
    const steps = [s.phase === 'show' ? tr`Titta först` : tr`Slowmotion`, s.help ? tr`Tiden väntar på dig` : tr`Full fart`, tr`På riktigt`];
    this.root.style.setProperty('--move', move.color);
    this.root.innerHTML = `
      <header class="school__head">
        <button type="button" class="btn btn--icon" data-act="school-leave" aria-label="${tr`Tillbaka till skolan`}">${icon('back')}</button>
        <p><b>${move.name}</b></p>
        <ol class="school__rail">${steps.map((t, i) => `<li class="${i < s.pace || (i === s.pace && s.phase === 'good') ? 'is-done' : i === s.pace ? 'is-now' : ''}"${i === s.pace ? ' aria-current="step"' : ''}><b>${i + 1}</b><span>${t}</span></li>`).join('')}</ol>
      </header>
      <button type="button" class="btn school__skip" data-act="school-skip">${input.device === 'touch' ? '' : key('interact')}<span>${tr`Hoppa över steget`}<small>${tr`Rekommenderas inte`}</small></span></button>
      <ol class="school__steps">${s.lesson.cues
        .map((c, i) => `<li class="${i < s.step ? 'is-done' : i === s.step ? 'is-now' : ''}"><b>${i + 1}</b><span>${c.text}</span>${c.key === 'move' ? '' : key(c.key)}</li>`)
        .join('')}</ol>
      <p class="school__only">${tr`Bara övning. Här inne kan du inte dö. Där nere kan du.`}</p>
      ${this.says()}`;
  }

  /** What the gym is for, before the very first lesson. Nobody should have to guess why there is a school. */
  private why(): void {
    const rows = [
      [tr`Slowmotion`, tr`En gång. Tiden stannar och väntar på dig.`],
      [tr`Full fart`, tr`En gång till, i vanlig fart.`],
      [tr`På riktigt`, tr`Nere i schaktet. Där gör det ont att missa.`],
    ];
    this.root.innerHTML = `
      <section class="school__done school__plan plate">
        <h2>${tr`Öva här. Överlev där nere.`}</h2>
        <p>${tr`Det här är bara övning. Men rörelserna är svåra på riktigt. Förstå dem och lär dig hoppa, fånga och landa här inne, annars dör du längre ner.`}</p>
        <ol>${rows.map(([name, what], i) => `<li><b>${i + 1}</b><span><strong>${name}</strong>${what}</span></li>`).join('')}</ol>
        <div><button type="button" class="btn btn--go" data-act="school-start">${icon('play')}<span>${tr`Jag fattar`}</span></button></div>
        <small>${tr`Du kan hoppa över ett steg i taget. Det rekommenderas inte.`}</small>
      </section>`;
    this.root.querySelector<HTMLElement>('.btn--go')?.focus({ preventScroll: true });
  }

  /** One and Vex, before the first lesson. */
  private talk(): void {
    const id = this.sim.school!.talk[0];
    const [who, text] = ACT[id];
    void sfx.recorded(id, { near: true });
    this.root.innerHTML = `<p class="school__one is-on${who === 'vex' ? ' is-vex' : ''}"><span><b>${PEOPLE[who].name}</b>${text}</span></p>`;
  }

  private says(): string {
    const s = this.sim.school!;
    return `<p class="school__one${this.quiet > 0 ? ' is-on' : ''}"><span><b>${tr`Ettan`}</b>${ONE[s.said.n] ?? ''}</span></p>`;
  }

  /** It sits. What is left is to do it where it hurts. */
  private done(): void {
    const s = this.sim.school!;
    const move = moveById(s.lesson.id);
    const real = stageOf(s.lesson.id) >= 3;
    const next = nextMove();
    if (s.back) {
      this.root.innerHTML = `
        <section class="school__done plate">
          <h2>${s.skipped ? tr`Överhoppat` : tr`Nu minns du`}</h2>
          <p>${s.skipped ? tr`${move.name} ligger kvar i skolan om du ångrar dig.` : tr`Du kan: ${move.name}. Nu på riktigt.`}</p>
          <div><button type="button" class="btn btn--go" data-act="school-leave">${icon('play')}<span>${tr`Tillbaka och gör det`}</span></button></div>
        </section>
        ${this.says()}`;
      this.root.querySelector<HTMLElement>('.btn--go')?.focus({ preventScroll: true });
      return;
    }
    this.root.innerHTML = `
      <section class="school__done plate">
        <h2>${s.skipped ? tr`Överhoppat` : real ? tr`${move.name} sitter` : tr`${move.name}, klart i skolan`}</h2>
        <p>${s.skipped ? tr`${move.name} ligger kvar i skolan om du ångrar dig.` : real ? tr`Du kan den redan på riktigt. Det här var bara för att det är skönt.` : tr`Gör den en gång på riktigt i schaktet, så är den din.`}</p>
        <div>
          ${real ? '' : `<button type="button" class="btn btn--go" data-act="school-dive">${icon('play')}<span>${tr`Dyk och gör den`}</span></button>`}
          ${next && next.id !== move.id ? `<button type="button" class="btn ${real ? 'btn--go' : ''}" data-act="school-lesson" data-arg="${next.id}"><span>${tr`Nästa: ${next.name}`}</span></button>` : ''}
          <button type="button" class="btn" data-act="school-leave"><span>${tr`Till skolan`}</span></button>
        </div>
      </section>
      ${this.says()}`;
    this.root.querySelector<HTMLElement>('.btn--go')?.focus({ preventScroll: true });
  }

  /** Anything that is pressed without a pointer when the lesson is over. */
  confirm(): void {
    (document.activeElement as HTMLElement | null)?.closest?.('#school-hud')
      ? (document.activeElement as HTMLElement).click()
      : this.root.querySelector<HTMLElement>('.btn--go, .btn')?.click();
  }

  private light(el: Element | null): void {
    if (el === this.lit) return;
    this.lit?.classList.remove('is-called');
    el?.classList.add('is-called');
    this.lit = el;
    if (el) this.asked = false;
  }
}
