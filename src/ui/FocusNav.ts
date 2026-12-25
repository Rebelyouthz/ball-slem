/**
 * Focus for keyboard and gamepad, worked out from where things are on screen.
 *
 * Screens mark what can be reached with `data-nav="key"`. Nothing else has to be kept in sync:
 * the next element is picked from live positions, so any layout works in every window size. The
 * key lets focus survive when a screen re-renders its markup.
 */
export type NavDirection = 'up' | 'down' | 'left' | 'right';

const SELECTOR = '[data-nav]';

interface Box {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/**
 * Lower is better, Infinity means "not in that direction". An element straight ahead always
 * beats a closer one off to the side.
 */
export function navScore(from: Box, to: Box, dir: NavDirection): number {
  const horizontal = dir === 'left' || dir === 'right';
  const gap =
    dir === 'right' ? to.left - from.right
    : dir === 'left' ? from.left - to.right
    : dir === 'down' ? to.top - from.bottom
    : from.top - to.bottom;
  // Neighbours may overlap a little because of borders and focus rings.
  if (gap < -6) return Infinity;

  const [a0, a1, b0, b1] = horizontal
    ? [from.top, from.bottom, to.top, to.bottom]
    : [from.left, from.right, to.left, to.right];
  const overlap = Math.min(a1, b1) - Math.max(a0, b0);
  const centreOffset = Math.abs((a0 + a1) / 2 - (b0 + b1) / 2);
  const main = Math.max(0, gap);
  if (overlap > 0) return main + centreOffset * 0.25;
  return 10_000 + main + -overlap * 2;
}

export class FocusNav {
  private root: HTMLElement | null = null;
  private current: HTMLElement | null = null;
  private key = '';
  private waitForPointer = false;
  /** Called when focus lands on another element, from keys, gamepad or mouse. */
  onChange: (el: HTMLElement, viaPointer: boolean) => void = () => {};

  init(): void {
    const mode = document.documentElement.classList;
    const hover = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      const el = (e.target as Element).closest?.<HTMLElement>(SELECTOR);
      if (el && el !== this.current && this.root?.contains(el)) this.set(el, true);
    };
    // A programmatic scroll can put unrelated controls under a stationary mouse.
    // Wait for a real move or press before allowing hover to replace that destination.
    const takeOver = (e: PointerEvent) => {
      if ((!this.waitForPointer && !mode.contains('nav-active')) || (e.type === 'pointermove' && e.movementX === 0 && e.movementY === 0)) return;
      this.waitForPointer=false;
      mode.remove('nav-active');
      hover(e);
    };
    window.addEventListener('pointermove', takeOver, { passive: true });
    window.addEventListener('pointerdown', takeOver, { passive: true });
    document.addEventListener('pointerover', (e) => {
      if (!this.waitForPointer && !mode.contains('nav-active')) hover(e);
    });
    // Space confirms through the input manager. Without this the browser clicks the button again.
    window.addEventListener('keyup', (e) => {
      if (e.code === 'Space') e.preventDefault();
    });
  }

  get focused(): HTMLElement | null {
    return this.current;
  }

  /** Point navigation at a screen. `preferred` is the key that starts focused. */
  enter(root: HTMLElement | null, preferred?: string, afterScroll = false): void {
    this.waitForPointer=afterScroll;
    this.root = root;
    this.clear();
    if (!root) return;
    const items = this.items();
    const start = (preferred && items.find((el) => el.dataset.nav === preferred)) || items[0];
    if (start) this.set(start, true, false);
  }

  /** Call after a screen replaced its markup. */
  refresh(): void {
    if (!this.root || (this.current && this.current.isConnected && this.isVisible(this.current))) return;
    const items = this.items();
    const again = items.find((el) => el.dataset.nav === this.key) ?? items[0];
    this.current = null;
    if (again) this.set(again, true, false);
  }

  focusKey(key: string): void {
    const el = this.items().find((x) => x.dataset.nav === key);
    if (el) this.set(el, true, false);
  }

  /** Returns true when focus moved. */
  move(dir: NavDirection): boolean {
    document.documentElement.classList.add('nav-active');
    const items = this.items();
    if (!this.current?.isConnected || !this.isVisible(this.current)) {
      this.refresh();
      return false;
    }
    const from = this.current.getBoundingClientRect();
    let best: HTMLElement | null = null;
    let bestScore = Infinity;
    for (const el of items) {
      if (el === this.current) continue;
      const score = navScore(from, el.getBoundingClientRect(), dir);
      if (score < bestScore) {
        bestScore = score;
        best = el;
      }
    }
    if (!best) return false;
    this.set(best, false);
    return true;
  }

  /** Presses the focused element, exactly as a mouse click would. */
  confirm(): boolean {
    document.documentElement.classList.add('nav-active');
    if (!this.current?.isConnected || !this.isVisible(this.current)) this.refresh();
    if (!this.current) return false;
    this.current.click();
    return true;
  }

  private set(el: HTMLElement, viaPointer: boolean, notify = true): void {
    this.current?.classList.remove('is-focus');
    this.current = el;
    this.key = el.dataset.nav ?? '';
    el.classList.add('is-focus');
    if (!viaPointer) {
      el.focus({ preventScroll: true });
      el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
    if (notify) this.onChange(el, viaPointer);
  }

  private clear(): void {
    this.current?.classList.remove('is-focus');
    this.current = null;
    this.key = '';
  }

  private items(): HTMLElement[] {
    if (!this.root) return [];
    return [...this.root.querySelectorAll<HTMLElement>(SELECTOR)].filter((el) => this.isVisible(el));
  }

  private isVisible(el: HTMLElement): boolean {
    // Chromium can report rectangles for children of a collapsed disclosure.
    // Only its own summary remains reachable, including inside nested disclosures.
    const parent = el.tagName === 'SUMMARY' ? el.parentElement?.parentElement : el.parentElement;
    return !parent?.closest('details:not([open])') && el.getClientRects().length > 0;
  }
}
