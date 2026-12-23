import { artUrl } from '../../assets/artFiles';

const known = new Map<string, HTMLImageElement>();

/** A painted picture for a canvas, or nothing until it has arrived. */
export function picture(id: string): HTMLImageElement | null {
  let img = known.get(id);
  if (!img) {
    img = new Image();
    const url = artUrl(id);
    if (url) img.src = url;
    known.set(id, img);
  }
  return img.complete && img.naturalWidth > 0 ? img : null;
}
