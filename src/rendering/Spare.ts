/**
 * A graphics card can drop the picture at any time: a driver that starts over, too many tabs, a machine that goes to
 * sleep. Until it comes back the game is shown on a plain canvas on top, so nobody is left in the dark. Dropped a
 * second time, the plain one stays.
 */
export class Spare {
  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private falls = 0;
  /** The graphics card has let go of the picture. */
  lost = false;

  constructor(private display: HTMLCanvasElement, back: () => void) {
    display.addEventListener('webglcontextlost', (e) => {
      // Without this it is never given back.
      e.preventDefault();
      this.lost = true;
      this.falls++;
    });
    display.addEventListener('webglcontextrestored', () => {
      if (this.falls > 1) return;
      // The renderer listens too, and everything it owns has to be sent over again first.
      setTimeout(() => {
        this.lost = false;
        this.canvas?.remove();
        this.canvas = this.ctx = null;
        back();
      }, 300);
    });
  }

  show(scene: HTMLCanvasElement): void {
    const { display } = this;
    if (!this.canvas) {
      this.canvas = document.createElement('canvas');
      this.canvas.setAttribute('aria-hidden', 'true');
      this.canvas.style.cssText = 'position:absolute;pointer-events:none';
      this.ctx = this.canvas.getContext('2d', { alpha: false });
      display.after(this.canvas);
      this.place();
    }
    const { canvas } = this;
    if (canvas.width !== scene.width || canvas.height !== scene.height) {
      canvas.width = scene.width;
      canvas.height = scene.height;
      this.place();
    }
    this.ctx?.drawImage(scene, 0, 0);
  }

  /** Exactly over the one that went dark. */
  place(): void {
    if (!this.canvas) return;
    const { display, canvas } = this, own = display.getBoundingClientRect(), box = (canvas.offsetParent ?? document.body).getBoundingClientRect();
    Object.assign(canvas.style, { left: `${own.left - box.left}px`, top: `${own.top - box.top}px`, width: `${own.width}px`, height: `${own.height}px` });
  }
}
