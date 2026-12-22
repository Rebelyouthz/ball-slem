import type { UiHost } from '../../Screen';

/** One tab inside the lab. The lab owns the frame around it, the tab owns its content. */
export abstract class LabView {
  /** True for the tab that shows the real base behind its panels. */
  readonly seeThrough: boolean = false;
  protected root!: HTMLElement;

  constructor(
    protected host: UiHost,
    /** Rebuilds the tab and the wallet after something changed. */
    protected refresh: () => void
  ) {}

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
