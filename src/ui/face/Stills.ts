import { artUrl } from '../../assets/artFiles';
import type { Speaker } from '../../rpg/catalog/Story';
import { LOOKS, toneOf } from '../Mood';
import { PORTRAITS, VEX, VEX_LOOKS } from './Mouths';
import { inkOf, recolour } from './VexInk';

const SIZE = 168;
const sheets = new Map<string, Promise<HTMLCanvasElement | null>>();
const stills = new Map<string, string>();

/** One face out of the big sheets, for the small picture on the radio: the one that fits what is said. Null for those who only have one. */
export async function stillOf(who: Speaker, line: string): Promise<string | null> {
  const portrait = who === 'vex' ? VEX : PORTRAITS[who];
  if (!portrait) return null;
  const tone = toneOf(line);
  const cell = (who === 'vex' ? VEX_LOOKS[tone] : LOOKS[tone])[1];
  const id = `faces_${who}${who === 'vex' ? inkOf() : ''}`;
  const key = `${id}:${cell}`;
  const known = stills.get(key);
  if (known) return known;
  let sheet = sheets.get(id);
  if (!sheet) sheets.set(id, (sheet = small(who, portrait.grid ?? [4, 4])));
  const from = await sheet;
  if (!from) return null;
  const [cols] = portrait.grid ?? [4, 4];
  const c = document.createElement('canvas');
  c.width = c.height = SIZE;
  // Vex is wide and low, the others are cut off at the shoulders.
  const zoom = who === 'vex' ? 1.14 : 1.1;
  const w = SIZE * zoom;
  c.getContext('2d')!.drawImage(from, (cell % cols) * SIZE, Math.floor(cell / cols) * SIZE, SIZE, SIZE, (SIZE - w) / 2, SIZE - w, w, w);
  const url = c.toDataURL();
  stills.set(key, url);
  return url;
}

/** The whole sheet, small enough to keep. */
async function small(who: Speaker, [cols, rows]: readonly [number, number]): Promise<HTMLCanvasElement | null> {
  try {
    const whole = await createImageBitmap(await (await fetch(artUrl(`faces_${who}`))).blob());
    const c = document.createElement('canvas');
    c.width = cols * SIZE;
    c.height = rows * SIZE;
    const g = c.getContext('2d')!;
    g.imageSmoothingQuality = 'high';
    const inked = who === 'vex' ? recolour(whole) : whole;
    if (inked instanceof ImageData) {
      const t = document.createElement('canvas');
      t.width = inked.width;
      t.height = inked.height;
      t.getContext('2d')!.putImageData(inked, 0, 0);
      g.drawImage(t, 0, 0, c.width, c.height);
    } else g.drawImage(inked, 0, 0, c.width, c.height);
    return c;
  } catch {
    return null;
  }
}
