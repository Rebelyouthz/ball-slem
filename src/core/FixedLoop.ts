/**
 * Locked 120Hz Fixed-Timestep Engine Loop with Render Alpha Interpolation.
 * Guarantees identical jump heights, dash distances, and particle rates across 60Hz, 120Hz (ROG Ally X), and 240Hz.
 */
export const FIXED_HZ = 120;
export const FIXED_DT = 1 / FIXED_HZ;

export interface LoopCallbacks {
  pollInput: (rawDt: number) => void;
  fixedUpdate: (dt: number) => void;
  uiUpdate: (rawDt: number) => void;
  render: (alpha: number, rawDt: number) => void;
}

export class FixedLoop {
  private accumulator = 0;
  private lastTime = 0;
  private running = false;
  public fps = 120;
  private fpsAccum = 0;
  private fpsFrames = 0;

  constructor(private cb: LoopCallbacks) {}

  start(): void {
    if (this.running) return;
    this.running = true;
    this.lastTime = performance.now();
    requestAnimationFrame(this.tick);
  }

  private tick = (now: number): void => {
    if (!this.running) return;
    let rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;

    // Prevent spiral of death on tab switch / suspend-resume on ROG Ally X
    if (rawDt > 0.08) rawDt = 0.08;
    if (rawDt < 0) rawDt = 0;

    this.fpsAccum += rawDt;
    this.fpsFrames++;
    if (this.fpsAccum >= 0.5) {
      this.fps = Math.round(this.fpsFrames / this.fpsAccum);
      this.fpsAccum = 0;
      this.fpsFrames = 0;
    }

    this.cb.pollInput(rawDt);

    this.accumulator += rawDt;
    let subSteps = 0;
    while (this.accumulator >= FIXED_DT && subSteps < 10) {
      this.cb.fixedUpdate(FIXED_DT);
      this.accumulator -= FIXED_DT;
      subSteps++;
    }
    if (subSteps >= 10) this.accumulator = 0;

    this.cb.uiUpdate(rawDt);

    const alpha = this.accumulator / FIXED_DT;
    this.cb.render(alpha, rawDt);

    requestAnimationFrame(this.tick);
  };
}
