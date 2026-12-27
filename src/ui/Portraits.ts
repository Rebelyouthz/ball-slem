import { coronation } from '../rendering/Coronation';
import { artUrl } from '../assets/artFiles';
import type { Stunt } from '../game/dive/Stunts';
import type { Reel } from '../rpg/Nova';
import type { Mood } from '../rendering/vex/Face';
import { SlimeActor } from '../rendering/SlimeActor';
import { drawWeapon } from '../rendering/SlimeGear';
import { skinById } from '../rpg/catalog/Looks';
import { fitOf } from '../rpg/Mods';
import { drawPortrait } from '../rendering/world/CreatureArt';
import { storyRewards } from '../rpg/StoryAndRewards';
import { saveStore } from '../rpg/SaveStore';
import type { SlimeClassId } from '../rpg/catalog/Species';
import { slimeware } from '../slimeware/SlimewareSystem';
import type { EnemyType } from '../world/Entities';

/** Pictures of creatures and of Vex for the menus, drawn by the same code as in the shaft. */
const cache = new Map<string, string>();
const SIZE = 192;
/** For the one that is held up in the light of a chest. */
const LARGE = 640;

/** Trimmed to what is drawn, so a small bat and a wide boss fill their frame equally. */
function creature(key: string, who: EnemyType | number): string {
  return trimmed(key, typeof who === 'number' ? 1.9 : 3.6, (s) => drawPortrait(s, who));
}

/** `draw` answers false while something it needs is still on its way. Then nothing is kept. */
function trimmed(key: string, k: number, draw: (s: CanvasRenderingContext2D) => boolean, size = SIZE): string {
  const known = cache.get(key);
  if (known !== undefined) return known;
  const room = size * 2.5;
  const src = document.createElement('canvas');
  src.width = src.height = room;
  const s = src.getContext('2d', { willReadFrequently: true })!;
  s.imageSmoothingQuality = 'high';
  s.translate(room / 2, room / 2);
  s.scale((k * size) / SIZE, (k * size) / SIZE);
  if (!draw(s)) return '';
  const px = s.getImageData(0, 0, room, room).data;
  let x0 = room, y0 = room, x1 = 0, y1 = 0;
  for (let y = 0; y < room; y++) {
    for (let x = 0; x < room; x++) {
      if (px[(y * room + x) * 4 + 3] < 24) continue;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
  }
  const w = Math.max(1, x1 - x0 + 1);
  const h = Math.max(1, y1 - y0 + 1);
  const fit = Math.min(size / w, size / h) * 0.94;
  const out = document.createElement('canvas');
  out.width = out.height = size;
  const g = out.getContext('2d')!;
  g.imageSmoothingQuality = 'high';
  g.drawImage(src, x0, y0, w, h, (size - w * fit) / 2, (size - h * fit) / 2, w * fit, h * fit);
  const url = out.toDataURL();
  cache.set(key, url);
  return url;
}

export function enemyPortrait(type: EnemyType): string {
  return creature(type, type);
}

export function bossPortrait(tier: number): string {
  return creature(`boss${tier}`, tier % 6);
}

function drawVex(key: string, species?: SlimeClassId, skin?: string, size = SIZE, pose?: Mood, helmet:boolean | 'crown'=false): string {
  const known = cache.get(key);
  if (known) return known;
  const actor = new SlimeActor();
  actor.sync();
  if (species) {
    actor.state.species = species;
    actor.state.skin = skin;
  }
  if (pose) {
    actor.state.portrait = true;
    actor.feel(pose);
  }
  for (let i=0; i<(pose ? 14 : 1); i++) actor.update(1 / 60);
  const c = document.createElement('canvas');
  c.width = c.height = size;
  actor.draw(c.getContext('2d')!, size / 2, size * 0.84, size / 64);
  if (helmet==='crown') {
    coronation(c.getContext('2d')!,size*.52,size*.46,size*.21,.65);
  } else if (helmet) {
    const g=c.getContext('2d')!;
    g.scale(size/100,size/100);
    g.translate(45,23);
    g.rotate(-0.2);
    g.lineWidth=2;
    g.strokeStyle='#502608';
    const gold=g.createLinearGradient(-10,-8,8,2);
    gold.addColorStop(0,'#fffa94');
    gold.addColorStop(.42,'#ffbd13');
    gold.addColorStop(1,'#e87200');
    g.fillStyle=gold;
    g.beginPath(); g.arc(0,0,12,Math.PI,0); g.closePath(); g.fill(); g.stroke();
    g.beginPath(); g.roundRect(-3,-14,6,12,2); g.fill(); g.stroke();
    g.beginPath(); g.roundRect(-14,-3,31,5,2); g.fill(); g.stroke();
    g.fillStyle='#fffdbe'; g.fillRect(-10,-2,19,1);
  }
  const url = c.toDataURL();
  cache.set(key, url);
  return url;
}

export function filmPortrait(reel:Reel, i:number) {
  return drawVex(`nova:${reel.species}:${reel.skin}:${reel.poses[i]}`,reel.species,reel.skin,SIZE,reel.poses[i]);
}

// Expressions share just the current outfit. Changing chrome must neither reuse
// an old face nor keep a complete set of portraits for every previous loadout.
let profileLook = '';
export function profilePortrait(mood: Mood, helmet: boolean | 'crown') {
  const d = saveStore.data;
  const look = `${d.selectedClass}:${d.skin}:${storyRewards.computeVisualEvolutionTier()}:${Object.values(slimeware.equipped).join()}`;
  if (look !== profileLook) {
    for (const key of cache.keys()) if (key.startsWith('profile:')) cache.delete(key);
    profileLook = look;
  }
  return drawVex(`profile:${mood}:${helmet}`, undefined, undefined, SIZE, mood, helmet);
}

/** Vex as they look right now, for the radio and the report. */
export function vexPortrait(): string {
  return drawVex(`vex:${saveStore.data.selectedClass}:${saveStore.data.skin}:${JSON.stringify(fitOf(slimeware.equipped.weapon))}:${Object.values(slimeware.equipped).join()}`);
}

/** Vex in another colour, as the species they are now. */
export function skinPortrait(id: string, size = SIZE): string {
  const species = saveStore.data.selectedClass;
  return drawVex(`skin:${species}:${id}:${size}`, species, id === 'skin_none' ? '' : id, size);
}

/** Whatever a chest can hold of colours and paint. */
export const lookPortrait = (id: string, large = false): string => (skinById(id) ? skinPortrait : weaponPortrait)(id, large ? LARGE : SIZE);

/** The weapon in the hand, painted. */
export function weaponPortrait(paint: string, size = SIZE): string {
  const def = slimeware.getEquipped('weapon');
  return trimmed(`gun:${def.id}:${paint}:${slimeware.getLevel(def.id)}:${size}`, 7, (s) => {
    s.rotate(-0.35);
    s.translate(-17, 0);
    drawWeapon(s, def.weaponKind ?? 'pistol', def.color, slimeware.getLevel(def.id), 1, 0, 0.4, { paint });
    return true;
  }, size);
}

export function speciesPortrait(id: SlimeClassId): string {
  return drawVex(`species:${id}`, id);
}

export function stuntPortrait(def: {id: Stunt; mood: Mood}): string {
  if(def.id==='crown')return profilePortrait(def.mood,'crown');
  return artUrl('medal_' + def.id) || profilePortrait(def.mood, false);
}
