import { play } from './sound';
import { keep, saved } from './store';

/** The rope through the first 45 minutes. Vex hangs in the middle of the screen while the evening goes by. */
class Rope {
  private steps: HTMLElement[];
  private vex: HTMLElement;
  private seen = false;
  private at = -1;

  constructor(private root: HTMLElement) {
    this.steps = [...root.querySelectorAll('li')];
    this.vex = root.querySelector('.rope__vex')!;
    new IntersectionObserver(([e]) => {
      this.seen = e.isIntersecting;
      this.follow();
    }).observe(root);
  }

  follow(): void {
    if (!this.seen) return;
    const top = this.root.getBoundingClientRect().top;
    const y = this.vex.getBoundingClientRect().top - top + 20;
    this.root.style.setProperty('--at', `${Math.max(0, y)}px`);
    const at = this.steps.filter((li) => li.offsetTop <= y).length - 1;
    if (at === this.at) return;
    this.at = at;
    this.steps.forEach((li, i) => li.classList.toggle('is-past', i <= at));
    const { c, r } = this.steps[Math.max(0, at)].dataset;
    const face = this.vex.querySelector<HTMLElement>('.face')!;
    face.style.setProperty('--c', c!);
    face.style.setProperty('--r', r!);
  }
}

/** The houses from inside, one at a time, with their doors below. */
function rooms(root: HTMLElement): void {
  const row = root.querySelector<HTMLElement>('.rooms__row')!;
  const all = [...row.children] as HTMLElement[];
  const doors = [...root.querySelectorAll<HTMLElement>('.rooms__doors button')];
  doors.forEach((door, i) => door.addEventListener('click', () => row.scrollTo({ left: all[i].offsetLeft - row.offsetLeft, behavior: 'smooth' })));
  const eye = new IntersectionObserver((seen) => {
    for (const e of seen) {
      if (e.isIntersecting) doors.forEach((d, i) => (i === all.indexOf(e.target as HTMLElement) ? d.setAttribute('aria-current', 'true') : d.removeAttribute('aria-current')));
    }
  }, { root: row, threshold: 0.6 });
  all.forEach((pic) => eye.observe(pic));
}

/** Buttons that choose what a part shows. The choice lands on the part, and the style does the rest. */
function choices(name: 'show' | 'talk', chosen: string, then: (value: string) => void = () => {}): void {
  const buttons = document.querySelectorAll<HTMLButtonElement>(`button[data-${name}]`);
  const pick = (value: string) => {
    for (const b of buttons) {
      b.setAttribute('aria-pressed', String(b.dataset[name] === value));
      const part = b.closest<HTMLElement>('.part')!;
      if (value) part.dataset[name] = value;
      else delete part.dataset[name];
    }
  };
  pick(chosen);
  for (const b of buttons) {
    b.addEventListener('click', () => {
      // What one is reading stays where it is, even if things above it come or go.
      const before = b.getBoundingClientRect().top;
      pick(b.dataset[name]!);
      scrollBy({ top: b.getBoundingClientRect().top - before, behavior: 'instant' });
      then(b.dataset[name]!);
    });
  }
}

/** A drop says which package it is when one points at it. */
function tips(box: HTMLElement): void {
  const tip = document.createElement('p');
  tip.className = 'drops__tip';
  tip.hidden = true;
  box.append(tip);
  const over = (e: Event) => {
    const drop = (e.target as Element).closest?.<HTMLElement>('.drop[data-tip]');
    tip.hidden = !drop;
    if (!drop) return;
    tip.textContent = drop.dataset.tip!;
    const [d, b] = [drop.getBoundingClientRect(), box.getBoundingClientRect()];
    tip.style.top = `${d.bottom - b.top + 10}px`;
    tip.style.left = `${Math.min(Math.max(8, d.left - b.left - 40), b.width - tip.offsetWidth - 8)}px`;
  };
  box.addEventListener('pointerover', (e) => e.pointerType !== 'touch' && over(e));
  box.addEventListener('pointerleave', () => (tip.hidden = true));
  box.addEventListener('focusin', over);
  box.addEventListener('focusout', () => (tip.hidden = true));
}

/** Returns what has to be told when the page moves. */
export function toys(): () => void {
  const ropes = [...document.querySelectorAll<HTMLElement>('.rope')].map((r) => new Rope(r));
  document.querySelectorAll<HTMLElement>('.rooms').forEach(rooms);
  document.querySelectorAll<HTMLElement>('.drops').forEach(tips);
  choices('show', '');
  choices('talk', saved.talk, (value) => {
    saved.talk = value;
    keep();
  });
  // Something drawn that one presses should give.
  for (const b of document.querySelectorAll<HTMLElement>('.boss, .week li')) b.addEventListener('click', () => play(b.matches('.boss') ? 'boss' : 'chest', { gain: 0.35 }));
  return () => ropes.forEach((r) => r.follow());
}
