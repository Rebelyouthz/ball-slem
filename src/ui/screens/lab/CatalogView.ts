import { sfx } from '../../../audio/AudioEngine';
import type { Outcome } from '../../LabEconomy';
import { LabView, mountDoll } from './LabView';

/**
 * A list, Vex in the middle and the details to the right. Weapons, implants and species work the
 * same way: focus previews it, the first press selects it and the next press confirms it.
 */
export abstract class CatalogView<T extends { id: string }> extends LabView {
  protected selected = '';
  /** The switch between shelves, when the room has more than one. See PagesView. */
  switcher = '';
  /** The name of the list is needed under the switch as well. */
  protected readonly titled: boolean = false;

  protected abstract items(): readonly T[];
  /** What Vex uses today. Selected first. */
  protected abstract currentId(): string;
  protected abstract listTitle(): string;
  protected abstract row(item: T): string;
  protected abstract detail(item: T): string;
  protected abstract stage(): string;
  protected abstract show(item: T | null): void;
  protected abstract use(item: T): Outcome;
  /** Is this one of the things in use? Several can be, when they go in different places. */
  protected isWorn(item: T): boolean {
    return item.id === this.currentId();
  }
  /** A heading before the first item of each group. */
  protected groupOf(_item: T): string {
    return '';
  }
  protected bang(): void {
    sfx.playRipperSurgery();
  }
  protected listId = '';
  protected listFoot(): string {
    return '';
  }

  protected get item(): T {
    return this.items().find((i) => i.id === this.selected) ?? this.items()[0];
  }

  html(): string {
    if (!this.items().some((i) => i.id === this.selected)) this.selected = this.currentId();
    return `
      <div class="lab-catalog">
        <section class="catalog plate">
          ${this.switcher}${!this.switcher || this.titled ? this.listTitle() : ''}
          <div class="catalog__list scroll" data-keep="list"${this.listId ? ` id="${this.listId}"` : ''}>
            ${this.items().map((i, n, all) => (this.groupOf(i) && (!n || all[n - 1] && this.groupOf(all[n - 1]) !== this.groupOf(i)) ? `<h4 class="catalog__group">${this.groupOf(i)}</h4>` : '') + this.rowButton(i)).join('')}
          </div>
          ${this.listFoot()}
        </section>
        <section class="stage plate"><div class="stage__canvas"></div>${this.stage()}</section>
        <section class="detail plate" data-ref="detail">${this.detail(this.item)}</section>
      </div>`;
  }

  private rowButton(i: T): string {
    const on = i.id === this.selected;
    return `<button type="button" class="row${on ? ' is-on' : ''}${this.isWorn(i) ? ' is-worn' : ''}" aria-pressed="${on}" data-act="select" data-arg="${i.id}" data-nav="item-${i.id}">${this.row(i)}</button>`;
  }

  mounted(root: HTMLElement): void {
    super.mounted(root);
    mountDoll(root);
    this.show(this.item);
  }

  startFocus(): string {
    return `item-${this.selected || this.currentId()}`;
  }

  protected select(id: string): void {
    if (id === this.selected) return;
    this.selected = id;
    this.root.querySelectorAll<HTMLElement>('.row').forEach((r) => {
      const on = r.dataset.arg === id;
      r.classList.toggle('is-on', on);
      r.setAttribute('aria-pressed', String(on));
    });
    const panel = this.root.querySelector<HTMLElement>('[data-ref="detail"]')!;
    panel.innerHTML = this.detail(this.item);
    panel.scrollTop = 0;
    this.show(this.item);
  }

  focus(el: HTMLElement, viaPointer: boolean): void {
    if (el.dataset.act !== 'select') {
      if (viaPointer) this.show(this.item);
      return;
    }
    // Keys move the selection. The mouse only tries things on until something is clicked.
    if (!viaPointer) this.select(el.dataset.arg!);
    else this.show(this.items().find((i) => i.id === el.dataset.arg) ?? null);
  }

  act(act: string, arg: string): void {
    if (act === 'select') {
      sfx.playUiMove();
      this.select(arg);
      if (!this.confirmOffer('use', arg)) return;
    }
    if (act !== 'select' && act !== 'use') return;
    const item = this.item;
    if (arg !== item.id) return;
    const res = this.use(item);
    if (!res.ok) {
      if (res.reason) this.host.refuse(res.reason);
      return;
    }
    this.bang();
    this.host.doll.sync();
    this.refresh();
    this.host.doll.celebrate(this.colorOf(item));
    if (res.ceremony) this.host.celebrate(res.ceremony);
    else if (res.better) this.host.better(res.better);
  }

  protected colorOf(_item: T): string {
    return '#3df2a0';
  }

  update(dt: number): void {
    this.host.doll.update(dt);
    this.host.doll.render();
  }

  leave(): void {
    this.host.doll.preview(null);
  }
}
