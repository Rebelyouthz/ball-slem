import { H, LYING, StageShape, W } from './Constants';

/** Below this share of width to height a screen counts as upright. */
const UPRIGHT_BELOW = 1 / 1.2;
/** Width of the upright shaft in world units on a phone and on a tablet. */
const NARROW = 700;
const WIDE = 920;
const TALLEST = 1700;
/** Share of an upright picture that the sticks and buttons leave free. */
const THUMBS_FREE = 0.62;

/** The shape that fills a box of `w` by `h` css pixels. */
export function uprightShape(w: number, h: number): StageShape {
  // A tablet is wider, not only larger: there the shaft may be wider too, or Vex would be a giant.
  const width = Math.round((NARROW + (WIDE - NARROW) * Math.max(0, Math.min(1, (w - 430) / 400))) / 10) * 10;
  const height = Math.max(width * 0.9, Math.min(TALLEST, (width * h) / Math.max(1, w)));
  return { w: width, h: Math.round(height / 10) * 10, wall: 42, clear: THUMBS_FREE, upright: true };
}

/**
 * Keeps the shape of the stage in step with the screen. The page decides how large the box is, this
 * only measures it. `apply` is called once at the start and then for every change that matters.
 */
export function watchStage(shell: HTMLElement, apply: (shape: StageShape, turned: boolean) => void): void {
  let upright: boolean | null = null;
  let waiting = 0;
  const fit = () => {
    waiting = 0;
    const now = innerWidth / innerHeight < UPRIGHT_BELOW;
    document.documentElement.classList.toggle('is-upright', now);
    const shape = document.documentElement.classList.contains('in-hunt') ? { w:900,h:900,wall:46,clear:1,upright:false } : now ? uprightShape(shell.clientWidth, shell.clientHeight) : LYING;
    const turned = upright !== null && upright !== now;
    if (!turned && upright !== null && shape.w === W && shape.h === H) return;
    upright = now;
    apply(shape, turned);
  };
  // A phone sends a burst of these while it turns.
  const soon = () => {
    if (waiting) clearTimeout(waiting);
    waiting = window.setTimeout(fit, 90);
  };
  addEventListener('hunt-stage', fit);
  addEventListener('resize', soon);
  screen.orientation?.addEventListener?.('change', soon);
  fit();
}
