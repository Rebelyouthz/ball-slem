import { artUrl } from '../assets/artFiles';
import { emblemById, inSet } from '../rpg/catalog/Emblems';

/** A painted emblem out of its sheet, three by three. The size comes from the outside. */
export function emblemArt(id: string, cls = ''): string {
  const e = emblemById(id);
  if (!e) return '';
  const i = inSet(e.set).indexOf(e);
  return `<i class="emblem ${cls}" style="background-image:url(${artUrl(`emblems_${e.set}`)});background-position:${(i % 3) * 50}% ${Math.floor(i / 3) * 50}%"></i>`;
}
