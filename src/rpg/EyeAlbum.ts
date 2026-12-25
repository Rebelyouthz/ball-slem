import type { Snapshot } from '../game/dive/LooseEye';
import { tr } from '../i18n';
import type { PersistentSaveData } from './SaveStore';

export const photos = [
  { id: 'catch', mood: 'smug', hint: tr`Hoppa efter ögat`, caption: tr`Blinka först, fråga sen.` },
  { id: 'swallow', mood: 'sick', hint: tr`Rulla genom kransen`, caption: tr`Smakar som jag ser ut.` },
  { id: 'return', mood: 'phew', hint: tr`Vänta två studsar`, caption: tr`Hittade hem på lukten.` },
] as const;

export const albumFull = (shots: readonly Snapshot[] = []) => photos.every(p => shots.includes(p.id));

type Album = Pick<PersistentSaveData, 'eyePhotos' | 'replayEye' | 'eyeTarget'>;

/** A selected photo keeps the first-shelf scene active until the pose is caught or cancelled. */
export function setPhotoTarget(d: Album, id?: Snapshot) {
  d.eyeTarget = id;
  d.replayEye = !!id;
}

export function recordPhoto(d: Album, shot: Snapshot) {
  const found = d.eyePhotos ??= [];
  const fresh = !found.includes(shot);
  if (fresh) found.push(shot);
  if (!d.eyeTarget || d.eyeTarget === shot) setPhotoTarget(d);
  return { shot, fresh, complete: fresh && albumFull(found) };
}
