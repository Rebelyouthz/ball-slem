import { artUrl } from '../../assets/artFiles';
import type { EndId } from '../../rpg/Ends';
import { inkOf, recolour } from './VexInk';

/** The twelve faces on `ouch_vex`, four by three. */
const FACES = ['wince', 'bitten', 'crying', 'dizzy', 'plaster', 'bandage', 'hole', 'sawn', 'eye', 'melted', 'flag', 'mended'] as const;
export type Ouch = (typeof FACES)[number];

/** What it looks like right after a hit from each of them. */
const AFTER: Partial<Record<EndId, Ouch>> = {
  saw: 'sawn', headless: 'sawn', gear: 'sawn', shot: 'hole', laser: 'hole', boss_drill: 'hole', floor: 'dizzy', pressure: 'dizzy', press: 'dizzy', rocks: 'dizzy', bomb: 'dizzy', boss_smith: 'dizzy',
  short: 'dizzy', volt: 'dizzy', spikes: 'bitten', snip: 'bitten', eaten: 'bitten', acid: 'melted', lava: 'melted', boss_soup: 'melted', void: 'eye', boss_overseer: 'eye',
};
export const ouchFor = (end: EndId | undefined, share: number): Ouch => (share < 0.14 ? 'flag' : share < 0.3 ? 'crying' : (end && AFTER[end]) || 'wince');
/** Between two hits, on the pause plate. Null while there is nothing to complain about. */
export const stateOf = (share: number): Ouch | null => (share < 0.2 ? 'flag' : share < 0.45 ? 'bandage' : share < 0.7 ? 'plaster' : null);

const W = 160;
const H = 142;
let ready: { ink: string; urls: Map<Ouch, string> } | null = null;
let asked = '';

/** Cuts the faces loose in the colour that is worn. Called when a dive begins, so that they are there at the first hit. */
export function warmOuch(): void {
  const ink = inkOf() || 'green';
  if (asked === ink || typeof createImageBitmap === 'undefined') return;
  asked = ink;
  void (async () => {
    const whole = await createImageBitmap(await (await fetch(artUrl('ouch_vex'))).blob());
    const inked = recolour(whole);
    const sheet = document.createElement('canvas');
    sheet.width = W * 4;
    sheet.height = H * 3;
    const g = sheet.getContext('2d')!;
    g.imageSmoothingQuality = 'high';
    if (inked instanceof ImageData) {
      const t = document.createElement('canvas');
      t.width = inked.width;
      t.height = inked.height;
      t.getContext('2d')!.putImageData(inked, 0, 0);
      g.drawImage(t, 0, 0, sheet.width, sheet.height);
    } else g.drawImage(inked, 0, 0, sheet.width, sheet.height);
    const urls = new Map<Ouch, string>();
    FACES.forEach((name, i) => {
      const c = document.createElement('canvas');
      c.width = W;
      c.height = H;
      c.getContext('2d')!.drawImage(sheet, -(i % 4) * W, -Math.floor(i / 4) * H);
      urls.set(name, c.toDataURL());
    });
    if (asked === ink) ready = { ink, urls };
  })().catch(() => {
    asked = '';
  });
}

export const ouchUrl = (face: Ouch): string => (ready && ready.ink === (inkOf() || 'green') ? ready.urls.get(face) ?? '' : '');
