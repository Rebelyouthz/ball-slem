/**
 * Locked 120Hz fixed-timestep loop with render-alpha interpolation.
 * Jump heights, dash distances and particle rates are identical at 60Hz, 120Hz and 240Hz.
 */
export const FIXED_HZ = 120;
export const FIXED_DT = 1 / FIXED_HZ;
const MAX_SUBSTEPS = 10;
const MAX_FRAME_DT = MAX_SUBSTEPS / FIXED_HZ;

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
  private fpsAccum = 0;
  private fpsFrames = 0;
  private reported = new Set<string>();
  public fps = 120;
  /** How long the work of a frame takes, in seconds: the mean of the last ones. */
  public busy = 0;

  constructor(private cb: LoopCallbacks) {}

  start(): void {
    if (this.running) return;
    this.running = true;
    this.lastTime = performance.now();
    requestAnimationFrame(this.tick);
  }

  private tick = (now: number): void => {
    if (!this.running) return;
    // Schedule first: an exception anywhere below must never be able to stop the game.
    requestAnimationFrame(this.tick);

    // Clamp so a tab switch or suspend/resume cannot cause a spiral of catch-up steps.
    const rawDt = Math.min(MAX_FRAME_DT, Math.max(0, (now - this.lastTime) / 1000));
    this.lastTime = now;

    this.fpsAccum += rawDt;
    this.fpsFrames++;
    if (this.fpsAccum >= 0.5) {
      this.fps = Math.round(this.fpsFrames / this.fpsAccum);
      this.fpsAccum = 0;
      this.fpsFrames = 0;
    }

    const from = performance.now();
    try {
      this.cb.pollInput(rawDt);
    } catch (err) {
      this.report('input', err);
    }

    this.accumulator += rawDt;
    let subSteps = 0;
    while (this.accumulator >= FIXED_DT && subSteps < MAX_SUBSTEPS) {
      this.accumulator -= FIXED_DT;
      subSteps++;
      try {
        this.cb.fixedUpdate(FIXED_DT);
      } catch (err) {
        this.report('simulation', err);
        break;
      }
    }
    if (subSteps >= MAX_SUBSTEPS) this.accumulator = 0;

    // The UI runs even if the simulation threw, so menus always stay responsive.
    try {
      this.cb.uiUpdate(rawDt);
    } catch (err) {
      this.report('ui', err);
    }

    try {
      this.cb.render(this.accumulator / FIXED_DT, rawDt);
    } catch (err) {
      this.report('render', err);
    }
    this.busy += ((performance.now() - from) / 1000 - this.busy) * 0.05;
  };

  /** Log each distinct failure once instead of flooding the console 120 times a second. */
  private report(phase: string, err: unknown): void {
    const key = `${phase}:${err instanceof Error ? err.message : String(err)}`;
    if (this.reported.has(key)) return;
    this.reported.add(key);
    console.error(`[loop:${phase}]`, err);
  }
}
