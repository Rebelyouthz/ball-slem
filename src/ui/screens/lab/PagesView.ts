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
  private at = 0;

  private get view(): CatalogView<{ id: string }> {
    return this.pages[this.at].view;
  }

  private switcher(): string {
    return `<div class="shelves" role="tablist" aria-label="${tr`Hyllor`}">${this.pages
      .map((p, i) => `<button type="button" class="shelf${i === this.at ? ' is-on' : ''}" role="tab" aria-selected="${i === this.at}" data-act="page" data-arg="${p.id}" data-nav="page-${p.id}">${p.label}${i !== this.at && p.buy() ? '<i class="shelf__dot"></i>' : ''}</button>`)
      .join('')}</div>`;
  }

  html(): string {
    this.view.switcher = this.switcher();
    return this.view.html();
  }

  mounted(root: HTMLElement): void {
    super.mounted(root);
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
