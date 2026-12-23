import { gelOf, type GelPalette } from '../rendering/vex/gel';
import { saveStore } from './SaveStore';
import { PaintDef, paintById, SkinDef, skinById } from './catalog/Looks';

/** The gel Vex is made of right now, whatever is worn. */
export const vexGel = (): GelPalette => gelOf(saveStore.data.selectedClass, saveStore.data.skin);

/** A colour or a paint, by the id they share one list of. */
export const lookById = (id: string): SkinDef | PaintDef | undefined => skinById(id) ?? paintById(id);

export function ownsLook(id: string): boolean {
  const d = saveStore.data;
  return d.skins.includes(id) || d.paints.includes(id);
}

/** What is left to win of the looks in a chest. */
export const lookIn = (looks: readonly string[] | undefined): string | undefined => looks?.find((id) => !ownsLook(id));

/** A prize goes straight on, so it is seen at once. Paint lands on the weapon in the hand. */
export function giveLook(id: string): boolean {
  const d = saveStore.data;
  if (ownsLook(id)) return false;
  if (skinById(id)) {
    d.skins.push(id);
    d.skin = id;
  } else if (paintById(id)) {
    d.paints.push(id);
    const gun = d.equippedImplants.weapon;
    d.fits[gun] = { ...d.fits[gun], paint: id };
  } else return false;
  return true;
}
