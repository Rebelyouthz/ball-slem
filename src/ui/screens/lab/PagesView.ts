import { sfx } from '../../../audio/AudioEngine';
import { tr } from '../../../i18n';
import type { CatalogView } from './CatalogView';
import { LabView } from './LabView';

export interface Page {
  id: string;
  label: string;
  view: CatalogView<{ id: string }>;
  /** Something here can be bought right now. */
  buy(): boolean;
}

/** One room with several shelves. The switch sits on top of the list, the rest is the shelf's own. */
export abstract class PagesView extends LabView {
  protected abstract pages: readonly Page[];
  /** The shelves that there is anything on. One alone needs no switch. */
  protected get open(): readonly Page[] {
    return this.pages;
  }
  private at = 0;

  private get view(): CatalogView<{ id: string }> {
    return this.pages[this.at].view;
  }

  private switcher(): string {
    if (this.open.length < 2) return '';
    return `<div class="shelves" role="tablist" aria-label="${tr`Hyllor`}">${this.open
      .map((p) => ({ p, on: p === this.pages[this.at] }))
      .map(({ p, on }) => `<button type="button" class="shelf${on ? ' is-on' : ''}" role="tab" aria-selected="${on}" data-act="page" data-arg="${p.id}" data-nav="page-${p.id}">${p.label}${!on && p.buy() ? '<i class="shelf__dot"></i>' : ''}</button>`)
      .join('')}</div>`;
  }

  html(): string {
    this.view.switcher = this.switcher();
    return this.view.html();
  }

  mounted(root: HTMLElement): void {
    super.mounted(root);
    const on = root.querySelector<HTMLElement>('.shelf.is-on'), bar = on?.parentElement;
    if (on && bar) bar.scrollLeft = on.offsetLeft + on.offsetWidth / 2 - bar.clientWidth / 2;
    this.view.mounted(root);
  }

  enter(): void {
    this.at = 0;
    this.view.enter();
  }

  startFocus(): string | undefined {
    return this.view.startFocus();
  }

  act(act: string, arg: string): void {
    if (act !== 'page') {
      this.view.act(act, arg);
      return;
    }
    const next = this.pages.findIndex((p) => p.id === arg);
    if (next < 0 || next === this.at) return;
    sfx.playUiMove();
    this.view.leave();
    this.at = next;
    this.view.enter();
    this.refresh();
    this.host.nav.focusKey(`page-${arg}`);
  }

  focus(el: HTMLElement, viaPointer: boolean): void {
    if (el.dataset.act !== 'page') this.view.focus(el, viaPointer);
  }

  update(dt: number): void {
    this.view.update(dt);
  }

  leave(): void {
    this.view.leave();
  }
}
