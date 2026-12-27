import { go, onArrival, openPart, parts } from './lift';
import { saved } from './store';
import { wear } from './vex';

const nav = document.getElementById('contents')!;
const side = document.querySelector<HTMLElement>('.side')!;
const drawer = document.getElementById('drawer') as HTMLDialogElement;
const scroller = drawer.querySelector<HTMLElement>('.drawer__scroller')!;
const sheet = drawer.querySelector<HTMLElement>('.drawer__sheet')!;
const opener = document.getElementById('open-drawer')!;
const wide = matchMedia('(min-width: 70rem)');

/** The contents: a shaft with one stop per part. It stands beside the text on a wide screen and lies in a drawer on a narrow one. */
export class Shaft {
  private stops = [...nav.querySelectorAll<HTMLElement>('li[data-part]')];
  private climber = document.createElement('span');
  private now = '';
  private spy = new IntersectionObserver((all) => {
    for (const e of all) if (e.isIntersecting) this.at(e.target.id);
  }, { rootMargin: '-50% 0px -50% 0px' });

  constructor() {
    this.climber.className = 'climber face face--vex';
    this.climber.setAttribute('aria-hidden', 'true');
    nav.append(this.climber);
    const place = () => {
      (wide.matches ? side : sheet).append(nav);
      if (wide.matches && drawer.open) drawer.close();
      this.climb();
    };
    wide.addEventListener('change', place);
    place();
    onArrival((part) => {
      this.spy.disconnect();
      for (const s of part.querySelectorAll('.top, .sec')) this.spy.observe(s);
      for (const li of this.stops) {
        const on = li.dataset.part === part.id;
        li.classList.toggle('is-now', on);
        li.querySelector('.stop')!.toggleAttribute('aria-current', on);
      }
      document.getElementById('where')!.textContent = part.dataset.short!;
      this.at('');
    });
    document.querySelector('.bar__where')!.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      go(openPart());
    });
    this.drawer();
    this.mark();
  }

  /** The section in the middle of the screen. */
  private at(id: string): void {
    this.now = id;
    nav.querySelectorAll('.target-current').forEach((a) => {
      a.classList.remove('target-current');
      a.removeAttribute('aria-current');
    });
    const link = id && nav.querySelector<HTMLElement>(`a[href="#${id}"]`);
    if (link) {
      link.classList.add('target-current');
      link.setAttribute('aria-current', 'true');
    }
    document.getElementById('where-now')!.textContent = link ? link.textContent : '';
    // The overview is where one chooses, not something one reads on in.
    if (id && openPart() !== parts[0]) saved.at = id;
    this.climb();
  }

  /** Hangs Vex beside the line that is being read, and keeps that line in sight. */
  private climb(): void {
    const line = nav.querySelector<HTMLElement>('.target-current') ?? nav.querySelector<HTMLElement>('.is-now .stop');
    if (!line) return;
    const box = line.getBoundingClientRect();
    const top = box.top - nav.getBoundingClientRect().top;
    this.climber.style.top = `${top + box.height / 2 - 24}px`;
    wear(this.climber, this.now ? 'happy' : 'calm');
    const frame = wide.matches ? side : sheet;
    const seen = box.top - frame.getBoundingClientRect().top;
    if (seen < 60 || seen > frame.clientHeight - 100) frame.scrollBy({ top: seen - frame.clientHeight / 2, behavior: 'smooth' });
  }

  /** How far each part has been read. */
  mark(): void {
    for (const li of this.stops) {
      const read = saved.read[li.dataset.part!] ?? 0;
      li.style.setProperty('--read', read.toFixed(3));
      li.classList.toggle('is-read', read > 0.97);
    }
  }

  openDrawer = async (): Promise<void> => {
    if (drawer.open || wide.matches) return;
    drawer.showModal();
    if (!CSS.supports('scroll-initial-target', 'nearest')) {
      // Starts outside the screen. It takes two frames before that jump counts, and the way in would cancel it before then.
      scroller.scrollTo({ left: scroller.offsetWidth, behavior: 'instant' });
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    }
    scroller.scrollTo({ left: 0, behavior: 'auto' });
    this.climb();
  };

  /** Slides it out. The observer closes it once it is out of sight, so that the way out can be seen. */
  closeDrawer = (): void => scroller.scrollTo({ left: scroller.offsetWidth, behavior: 'auto' });

  private drawer(): void {
    const sliver = 1 / innerWidth;
    new IntersectionObserver((all) => {
      const { intersectionRatio } = all.at(-1)!;
      if (intersectionRatio < sliver && drawer.open) drawer.close();
      opener.setAttribute('aria-expanded', String(intersectionRatio === 1));
    }, { root: drawer, threshold: [sliver, 1] }).observe(sheet);
    if (!CSS.supports('animation-timeline: scroll()')) {
      scroller.addEventListener('scroll', () => drawer.style.setProperty('--drawer-backdrop', String(1 - scroller.scrollLeft / sheet.offsetWidth)), { passive: true });
    }
    opener.addEventListener('click', () => void this.openDrawer());
    document.getElementById('close-drawer')!.addEventListener('click', this.closeDrawer);
    drawer.addEventListener('cancel', (e) => {
      if (!e.cancelable) return;
      e.preventDefault();
      this.closeDrawer();
    });
    drawer.addEventListener('click', (e) => {
      const link = (e.target as Element).closest<HTMLAnchorElement>('a[href^="#"]');
      if (link) {
        // The page changes underneath while the drawer slides away. The place gets the focus when it is gone.
        e.preventDefault();
        const id = decodeURIComponent(link.hash.slice(1));
        go(id, { quiet: true });
        drawer.addEventListener('close', () => document.getElementById(id)?.focus({ preventScroll: true }), { once: true });
        this.closeDrawer();
      } else if (!sheet.contains(e.target as Node)) this.closeDrawer();
    });
  }
}
