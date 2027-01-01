import type { UiHost } from '../../Screen';

/** One tab inside the lab. The lab owns the frame around it, the tab owns its content. */
export abstract class LabView {
  protected root!: HTMLElement;

  constructor(
    protected host: UiHost,
    /** Rebuilds the tab and the wallet after something changed. */
    protected refresh: () => void
  ) {}

  /** Focus (including an automatic default) is never consent. Keep the confirmation on
   * the visible offer itself so changing item, room or price cannot carry it along. */
  protected confirmOffer(action: 'buy' | 'use', id: string): boolean {
    const button = this.root.querySelector<HTMLButtonElement>(`[data-act="${action}"][data-arg="${CSS.escape(id)}"]`);
    if (!button || button.getAttribute('aria-disabled') === 'true') return false;
    if (button.dataset.reviewed === 'yes') {
      delete button.dataset.reviewed;
      return true;
    }
    button.dataset.reviewed = 'yes';
    button.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    return false;
  }

  abstract html(): string;
  /** The markup is in the page. Attach canvases here. */
  mounted(root: HTMLElement): void {
    this.root = root;
  }
  enter(): void {}
  startFocus(): string | undefined {
    return undefined;
  }
  act(_act: string, _arg: string, _el: HTMLElement): void {}
  focus(_el: HTMLElement, _viaPointer: boolean): void {}
  update(_dt: number): void {}
  leave(): void {}
}

/** Puts the shared doll canvas into the frame a tab reserved for it. */
export function mountDoll(root: HTMLElement): void {
  const canvas = document.getElementById('doll') ?? dollCanvas;
  if (canvas) root.querySelector('.stage__canvas')!.append(canvas);
}

let dollCanvas: HTMLCanvasElement | null = null;
export function setDollCanvas(c: HTMLCanvasElement): void {
  dollCanvas = c;
}
