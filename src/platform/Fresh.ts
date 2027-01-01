import { EDITION } from '../edition';
import { saveStore } from '../rpg/SaveStore';

/** How long a page may lie open before it looks for a newer one. */
const EVERY = 10 * 60_000;
/** The first look waits until the game itself has been fetched. */
const FIRST = 3000;
const TRIED = 'abyssal_fresh';

/** The program a page starts: its name has a new ending in every version. */
export const programOf = (html: string): string => html.match(/<script[^>]+type="module"[^>]+src="([^"]+)"/)?.[1].split('/').pop() ?? '';

/**
 * A phone keeps an old page for a long time, and a tab that is never closed keeps it forever. So the web page asks now
 * and then whether there is a newer one, and changes to it as soon as Vex is not in the middle of something.
 */
export function stayFresh(atRest: () => boolean): void {
  if (EDITION !== 'web' || import.meta.env.DEV) return;
  const mine = programOf(document.documentElement.outerHTML);
  if (!mine) return;
  let newer = '', last = 0;
  const change = (): void => {
    if (!newer || !atRest()) return;
    // Once for every version. If the old one comes back all the same, it is better than going round and round.
    sessionStorage.setItem(TRIED, newer);
    sessionStorage.setItem('abyssal_no_ident', '1');
    saveStore.flush();
    location.reload();
  };
  const look = async (): Promise<void> => {
    if (Date.now() - last < 4000) return;
    last = Date.now();
    try {
      // "reload" also puts the new page where the old one was kept.
      const there = programOf(await (await fetch(location.href.split('#')[0], { cache: 'reload' })).text());
      if (there && there !== mine && sessionStorage.getItem(TRIED) !== there) newer = there;
    } catch {
      // No net, no news.
    }
    change();
  };
  setTimeout(look, FIRST);
  setInterval(look, EVERY);
  setInterval(change, 1500);
  addEventListener('pageshow', () => void look());
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void look();
  });
}
