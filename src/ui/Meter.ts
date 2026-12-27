import { nameOf, quality } from '../platform/Quality';
import { saveStore } from '../rpg/SaveStore';
import { tr } from '../i18n';

export const QUALITY_NAMES = { low: tr`Låg`, mid: tr`Mellan`, high: tr`Hög`, max: 'Max' } as const;

let el: HTMLElement | null = null;
let left = 0;
let worst = 0;

/** Frames a second in the corner, for whoever wants to know. `worst` is the longest wait since the last time. */
export function meter(dt: number, fps: number, busy: number): void {
  if (!saveStore.data.settings.showFps) {
    if (el) el.hidden = true;
    return;
  }
  worst = Math.max(worst, dt);
  if ((left -= dt) > 0) return;
  left = 0.5;
  if (!el) {
    el = document.createElement('output');
    el.className = 'meter';
    document.body.append(el);
  }
  el.hidden = false;
  el.textContent = `${fps} fps · ${Math.round(worst * 1000)} ms · ${(busy * 1000).toFixed(1)} ms · ${QUALITY_NAMES[nameOf(quality.index)]}`;
  worst = 0;
}
