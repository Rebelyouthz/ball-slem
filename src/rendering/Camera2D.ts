import { W, H, UPRIGHT } from '../core/Constants';
import { fbm1D } from '../core/Noise1D';

export class Camera2D {
  public zoom = 1.0;
  public targetZoom = 1.0;
  public offX = 0;
  public offY = 0;
  public kickX = 0;
  public kickY = 0;
  public trauma = 0;
  public shakeX = 0;
  public shakeY = 0;
  public rot = 0;
  /** How much the picture leans with a swing. Set every step it lasts, and straightens up by itself. */
  public lean = 0;
  private leaning = 0;
  public flashAlpha = 0;
  public flashColor = '#fff';
  public chroma = 0;
  public glitch = 0;

  // GPU Radial Shockwave Distortion Uniforms (uvX, uvY, progress 0..1)
  public waveUvX = 0.5;
  public waveUvY = 0.5;
  public waveProg = 0;

  private noiseTime = 0;

  // Accessibility user settings (0.0 .. 1.5)
  public shakeScale = 1.0;
  public flashEnabled = true;

  private focusX = 0;
  private focusY = 0;
  private focus = 0;

  /** Goes in on something for as long as it is called, and back out again by itself. */
  lookAt(x: number, y: number, zoom: number): void {
    this.focusX = x;
    this.focusY = y;
    this.focus = zoom;
  }

  kickZoom(z: number): void {
    this.zoom = Math.max(this.zoom, z);
  }

  kickDir(dx: number, dy: number): void {
    this.kickX += dx;
    this.kickY += dy;
  }

  /** Keeps the picture trembling at least this much for as long as it is called. */
  tremble(t: number): void {
    this.trauma = Math.max(this.trauma, t);
  }

  addTrauma(t: number): void {
    this.trauma = Math.min(1, this.trauma + t);
  }

  flash(col: string, alpha = 0.25): void {
    if (!this.flashEnabled) return;
    this.flashColor = col;
    this.flashAlpha = Math.max(this.flashAlpha, alpha);
  }

  /** Triggers a real-time WebGL2 radial refraction shockwave across the screen. */
  triggerShockwave(worldX: number, worldY: number): void {
    this.waveUvX = Math.max(0.05, Math.min(0.95, worldX / W));
    this.waveUvY = Math.max(0.05, Math.min(0.95, worldY / H));
    this.waveProg = 0.01;
  }

  update(dt: number, playerX: number, playerVy: number, onBridge: boolean, overclockRatio = 0): void {
    this.noiseTime += dt * 34;

    if (this.waveProg > 0) {
      this.waveProg += dt * 2.45;
      if (this.waveProg >= 1.0) this.waveProg = 0;
    }

    // An upright stage already shows a long way down, and there the saws have to stay in sight.
    const fallZoom = playerVy > 510 ? (UPRIGHT ? 0.975 : 0.945) : 1.0;
    const desired = onBridge ? 1.04 : fallZoom;
    this.targetZoom += ((this.focus || desired) - this.targetZoom) * Math.min(1, dt * (this.focus ? 11 : 4.5));
    this.zoom += (this.targetZoom - this.zoom) * Math.min(1, dt * 7.5);

    // Dynamic Horizontal Framing + Downward Velocity Look-Ahead so hazards below are always readable.
    const tx = -(playerX - W / 2) * 0.052;
    const lookAheadDown = playerVy > 180 && !UPRIGHT ? -Math.min(72, (playerVy - 180) * 0.095) : 0;
    if (this.focus) {
      // Never past the edge of the picture.
      const seen = 1 - 1 / Math.max(1, this.zoom), roomX = (W / 2) * seen, roomY = (H / 2) * seen;
      const fx = Math.max(-roomX, Math.min(roomX, W / 2 - this.focusX)), fy = Math.max(-roomY, Math.min(roomY, H / 2 - this.focusY));
      this.offX += (fx - this.offX) * Math.min(1, dt * 12);
      this.offY += (fy - this.offY) * Math.min(1, dt * 12);
      this.focus = 0;
    } else {
      this.offX += (tx - this.offX) * Math.min(1, dt * 6);
      this.offY += (lookAheadDown - this.offY) * Math.min(1, dt * 5.5);
    }

    this.kickX *= Math.pow(0.8, dt * 60);
    this.kickY *= Math.pow(0.8, dt * 60);

    this.trauma = Math.max(0, this.trauma - dt * 2.35);
    const sh = this.trauma * this.trauma * this.shakeScale;

    // Coherent Perlin/fbm 1D shake — weighty & physical at 120Hz, zero high-frequency static buzz.
    this.shakeX = fbm1D(this.noiseTime, 11) * sh * 22 + this.kickX;
    this.shakeY = fbm1D(this.noiseTime, 97) * sh * 22 + this.kickY;
    this.leaning += (this.lean - this.leaning) * Math.min(1, dt * 7);
    this.lean = 0;
    this.rot = fbm1D(this.noiseTime * 0.8, 173) * sh * 0.026 + this.leaning * Math.min(1, this.shakeScale);

    if (this.flashAlpha > 0) this.flashAlpha = Math.max(0, this.flashAlpha - dt * 2.1);
    if (this.chroma > 0) this.chroma = Math.max(0, this.chroma - dt * 4.2);

    const targetGlitch = overclockRatio > 0 ? overclockRatio * 0.45 : 0;
    this.glitch += (targetGlitch - this.glitch) * Math.min(1, dt * 6);
  }
}

export const cam = new Camera2D();
