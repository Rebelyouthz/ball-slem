import { Alive } from './alive';
import { answers } from './answers';
import { Finder } from './finder';
import { onArrival, openPart, start } from './lift';
import { Pad } from './pad';
import { Shaft } from './shaft';
import { keep, saved } from './store';
import { toys } from './toys';
import { Vex } from './vex';

/**
 * The plan reads well without any of this. What is added here: one part at a time with a lift between them, pictures
 * that live, a search, notes that stay on the device, and a controller that can do it all.
 */
const page = document.scrollingElement as HTMLElement;
const metres = new Intl.NumberFormat('sv-SE');
const deep = document.getElementById('deep')!;
const bar = document.querySelector<HTMLElement>('.bar')!;
const walls = [...document.querySelectorAll<HTMLElement>('.rock i')];
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const timeline = CSS.supports('animation-timeline: scroll()') && !calm;

const shaft = new Shaft();
const alive = new Alive();
const vex = new Vex();
const follow = toys();
answers();
new Finder();
new Pad({ menu: () => void shaft.openDrawer(), build: () => alive.buildOn() });

let y = 0;
let then = performance.now();
let queued = false;
let written = 0;

function moved(now: number): void {
  queued = false;
  const part = openPart();
  const way = page.scrollHeight - innerHeight;
  const share = way > 0 ? Math.min(1, Math.max(0, scrollY / way)) : 1;
  const [from, to] = [Number(part.dataset.from), Number(part.dataset.to)];
  deep.textContent = metres.format(Math.round(from + (to - from) * share));
  if (!timeline) bar.style.setProperty('--read', share.toFixed(4));
  if (!calm) walls.find((w) => w.classList.contains('is-on'))!.style.translate = `0 ${(-share * 5).toFixed(2)}%`;
  vex.moved(scrollY - y, now - then, share);
  [y, then] = [scrollY, now];
  follow();
  if (share > (saved.read[part.id] ?? 0) && scrollY > 200) saved.read[part.id] = share;
  clearTimeout(written);
  written = window.setTimeout(() => {
    keep();
    shaft.mark();
  }, 500);
}

const soon = (): void => {
  if (!queued) requestAnimationFrame(moved);
  queued = true;
};
addEventListener('scroll', soon, { passive: true });
addEventListener('resize', soon);
addEventListener('pagehide', keep);

onArrival((part) => {
  // The walls of the next zone fade in over the last.
  const [now, next] = walls[0].classList.contains('is-on') ? walls : [walls[1], walls[0]];
  if (now.dataset.zone !== part.dataset.zone) {
    next.dataset.zone = part.dataset.zone;
    next.classList.add('is-on');
    now.classList.remove('is-on');
  }
  alive.watch(part);
  // From another place, so that the ride itself does not count as falling.
  [y, then] = [0, performance.now()];
  soon();
});

/** Goes on where the reading stopped. */
function resume(): void {
  const at = document.getElementById(saved.at);
  const part = at?.closest<HTMLElement>('.part');
  if (at && part && part.id !== 'start') {
    const go = document.getElementById('go') as HTMLAnchorElement;
    const head = at === part ? '' : (at.querySelector('h2, h3')?.textContent?.trim() ?? '');
    go.href = `#${at.id}`;
    go.textContent = 'Fortsätt läsa';
    const where = document.createElement('p');
    where.className = 'top__was';
    where.textContent = [part.dataset.short, head].filter(Boolean).join(' · ');
    go.after(where);
  }
  for (const door of document.querySelectorAll<HTMLElement>('.door')) {
    const read = saved.read[door.dataset.part!] ?? 0;
    const sign = door.querySelector<HTMLElement>('.door__read')!;
    sign.hidden = read < 0.03;
    sign.textContent = read > 0.97 ? 'Läst' : `${Math.round(read * 100)} %`;
  }
}

start();
resume();
