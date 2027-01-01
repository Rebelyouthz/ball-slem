import { skinById } from '../../rpg/catalog/Looks';
import { saveStore } from '../../rpg/SaveStore';
import { gelOf } from '../../rendering/vex/gel';

const rgb = (hex: string): [number, number, number] => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number];

/** What Vex wears, as part of the name of his sheet. Nothing for the green that he is painted in. */
export function inkOf(): string {
  const { selectedClass, skin } = saveStore.data;
  return (skin && skinById(skin)) || selectedClass !== 'vex01' ? `@${selectedClass}.${skin ?? ''}` : '';
}

/** Turns everything green in the paintings into the colour that is worn. Eyes, tongue, tears and hearts stay as they are. */
export function recolour(sheet: ImageBitmap): ImageBitmap | HTMLImageElement | ImageData {
  if (!inkOf()) return sheet;
  const c = document.createElement('canvas');
  c.width = sheet.width;
  c.height = sheet.height;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(sheet, 0, 0);
  sheet.close();
  const img = g.getImageData(0, 0, c.width, c.height);
  const { data } = img;
  const gel = gelOf(saveStore.data.selectedClass, saveStore.data.skin);
  // Dark to light, the way the green goes.
  const steps = [rgb(gel.outline), rgb(gel.deep), rgb(gel.mid), rgb(gel.hi), [255, 255, 255] as const];
  const at = [0, 0.2, 0.46, 0.76, 1];
  const ramp = new Uint8ClampedArray(256 * 3);
  for (let i = 0; i < 256; i++) {
    const v = i / 255;
    let n = 0;
    while (n < 3 && v > at[n + 1]) n++;
    const k = (v - at[n]) / (at[n + 1] - at[n]);
    for (let j = 0; j < 3; j++) ramp[i * 3 + j] = steps[n][j] + (steps[n + 1][j] - steps[n][j]) * k;
  }
  for (let i = 0; i < data.length; i += 4) {
    if (!data[i + 3]) continue;
    const r = data[i], gr = data[i + 1], b = data[i + 2];
    // How green it is, so that the edge towards white and black stays soft.
    const much = Math.max(0, Math.min(1, (gr - Math.max(r, b)) / 34));
    if (!much) continue;
    const l = Math.min(255, Math.round(gr * 0.86 + r * 0.14)) * 3;
    data[i] = r + (ramp[l] - r) * much;
    data[i + 1] = gr + (ramp[l + 1] - gr) * much;
    data[i + 2] = b + (ramp[l + 2] - b) * much;
  }
  return img;
}

/** The puddle he sits in is made of the same stuff. */
export function puddle(el: HTMLElement): void {
  const gel = gelOf(saveStore.data.selectedClass, saveStore.data.skin);
  el.style.setProperty('--gel-hi', gel.hi);
  el.style.setProperty('--gel-deep', gel.deep);
}
