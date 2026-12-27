/**
 * The lift between the floors. One part is open at a time. The others stay in the page, hidden so that the
 * browser's own search still finds them and opens the right one.
 */
export const parts = [...document.querySelectorAll<HTMLElement>('.part')];
const root = document.documentElement;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const arrived: ((part: HTMLElement) => void)[] = [];

let open = parts[0];

export const openPart = (): HTMLElement => open;
/** Called every time another part has been opened, before it is seen. */
export const onArrival = (f: (part: HTMLElement) => void): void => void arrived.push(f);

function show(part: HTMLElement): void {
  open = part;
  for (const p of parts) {
    if (p === part) p.removeAttribute('hidden');
    else p.setAttribute('hidden', 'until-found');
  }
  root.dataset.zone = part.dataset.zone;
  const first = part === parts[0];
  document.title = first ? 'Abyssal Slime: planen' : `${part.dataset.short} · Abyssal Slime: planen`;
  for (const f of arrived) f(part);
}

/** Where on the screen things begin, under the bar. */
export const ceiling = (): number => document.querySelector('.bar')!.getBoundingClientRect().bottom;

function aim(target: HTMLElement, dy = 0, smooth = false): void {
  const jump = () => {
    if (target.matches('.part')) scrollTo({ top: dy, behavior: smooth ? 'smooth' : 'instant' });
    else {
      target.scrollIntoView({ block: 'start', behavior: smooth ? 'smooth' : 'instant' });
      if (dy) scrollBy({ top: dy, behavior: 'instant' });
    }
  };
  jump();
  // Sections above get their real height when they are drawn, so it takes a second look to land right.
  if (!smooth) requestAnimationFrame(() => requestAnimationFrame(jump));
}

const settle = (target: HTMLElement): void => {
  if (target.tabIndex < 0 && !target.hasAttribute('tabindex')) target.tabIndex = -1;
  target.focus({ preventScroll: true });
};

/** The section that is being read, and how far into it: enough to find the way back even if heights change. */
function here(): { id: string; dy: number } {
  const top = ceiling() + 8;
  let at = open;
  for (const s of open.querySelectorAll<HTMLElement>('.sec')) {
    if (s.getBoundingClientRect().top > top) break;
    at = s;
  }
  return at === open ? { id: at.id, dy: scrollY } : { id: at.id, dy: Math.round(ceiling() - at.getBoundingClientRect().top) };
}

interface Trip {
  /** What was pressed. A picture in it grows into the picture of the part. */
  from?: Element;
  /** Leaves the address alone, because the browser has changed it already. */
  back?: boolean;
  dy?: number;
  /** No ride, for when something else is moving on top. */
  quiet?: boolean;
}

export function go(to: string | HTMLElement, { from, back, dy = 0, quiet }: Trip = {}): void {
  const target = typeof to === 'string' ? document.getElementById(to || parts[0].id) : to;
  const part = target?.closest<HTMLElement>('.part');
  if (!target || !part) return;
  if (!back) {
    history.replaceState(here(), '');
    history.pushState(null, '', `#${target.id || target.closest('.sec')?.id || part.id}`);
  }
  if (part === open) {
    const far = Math.abs(target.getBoundingClientRect().top) > innerHeight * 2.5;
    aim(target, dy, !far && !calm.matches && !back && !quiet);
    settle(target);
    return;
  }
  const arrive = () => {
    show(part);
    aim(target, dy);
  };
  if (!document.startViewTransition || calm.matches || quiet) {
    arrive();
    settle(target);
    return;
  }
  root.dataset.way = parts.indexOf(part) > parts.indexOf(open) ? 'down' : 'up';
  const picture = from?.querySelector<HTMLElement>('.door__pic') ?? from?.querySelector<HTMLElement>('img:not(.thumb)');
  const hero = picture && target === part ? part.querySelector<HTMLElement>('.top .pic__box') : null;
  if (picture && hero) picture.style.viewTransitionName = 'door';
  const ride = document.startViewTransition(() => {
    if (picture) picture.style.viewTransitionName = '';
    if (hero) hero.style.viewTransitionName = 'door';
    arrive();
  });
  // A second press before the first ride is over skips it, which is not an error.
  ride.ready.catch(() => {});
  ride.finished.finally(() => {
    if (hero) hero.style.viewTransitionName = '';
    if (open === part) settle(target);
  });
}

export function start(): void {
  history.scrollRestoration = 'manual';
  const id = decodeURIComponent(location.hash.slice(1));
  const target = document.getElementById(id);
  const part = target?.closest<HTMLElement>('.part') ?? parts[0];
  show(part);
  document.getElementById('only')?.remove();
  const place = history.state as { id?: string; dy?: number } | null;
  if (place?.dy) aim(document.getElementById(place.id ?? '') ?? part, place.dy);
  else if (target && target !== part) aim(target);

  addEventListener('popstate', (e) => {
    const was = e.state as { id: string; dy: number } | null;
    go(was?.id ?? decodeURIComponent(location.hash.slice(1)), { back: true, dy: was?.dy });
  });
  // So that a reload, or a step back later, ends up on the same line.
  let rest = 0;
  addEventListener('scroll', () => {
    clearTimeout(rest);
    rest = window.setTimeout(() => history.replaceState(here(), ''), 300);
  }, { passive: true });

  document.addEventListener('click', (e) => {
    const link = (e.target as Element).closest<HTMLAnchorElement>('a[href^="#"]');
    if (!link || e.defaultPrevented || e.ctrlKey || e.metaKey || e.shiftKey || e.button) return;
    e.preventDefault();
    go(decodeURIComponent(link.hash.slice(1)), { from: link });
  });
  document.addEventListener('beforematch', (e) => {
    const found = (e.target as Element).closest<HTMLElement>('.part');
    if (found) show(found);
  });
}
