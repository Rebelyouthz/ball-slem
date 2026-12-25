export const touchKeys = ['jump','dash','grapple','chrono'] as const;
export type TouchKey = typeof touchKeys[number];
export type TouchShape = 'portrait' | 'landscape';
export type Point = { x:number; y:number };
export type TouchMap = Partial<Record<TouchKey,Point>>;
export type Layouts = Partial<Record<TouchShape,TouchMap>>;
type Circle = Point & { r:number };

export interface PadSpace {
  width:number;
  height:number;
  em:number;
  keys:Record<TouchKey,Circle>;
}

/** Targets are stored as centres relative to the safe pad, independent of pixel density. */
export function resolveLayout(space:PadSpace, map:TouchMap): Record<TouchKey,Circle> | null {
  const {width,height,em,keys} = space;
  const result = {...keys};
  for (const id of touchKeys) {
    const point = map[id];
    if (!point) continue;
    const x = point.x * width, y = point.y * height, r = keys[id].r;
    if (!Number.isFinite(x+y) || x < r+3 || x > width-r-3 || y < r+height*.18 || y > height-r-3) return null;
    // Keep the stick faces free, including the first few pixels of a flick.
    for (const cx of [9.5*em, width-9.5*em]) {
      if (Math.hypot(x-cx, y-(height-9.5*em)) < r+8.5*em+2) return null;
    }
    result[id]={x,y,r};
  }
  for(const a of touchKeys) {
    if (!map[a]) continue;
    const p=result[a];
    for(const b of touchKeys) {
      const q=result[b];
      if (a!==b && Math.hypot(p.x-q.x,p.y-q.y)<p.r+q.r+3) return null;
    }
  }
  return result;
}

export function padShape(): TouchShape {
  return document.documentElement.classList.contains('is-upright') ? 'portrait' : 'landscape';
}

/** A saved button may occupy a new default slot. Only fall back to the old
 * spacing when it resolves a collision, without rewriting the saved positions. */
export function fitButtonArc(space: PadSpace, map: TouchMap, shape: TouchShape): PadSpace {
  if (resolveLayout(space, map)) return space;
  const { width, height, em, keys } = space;
  const r = keys.dash.r;
  const dash = shape === 'portrait'
    ? { x: 1.7 * em + r, y: height - 18.8 * em - r, r }
    : { x: width - 1.8 * em - r, y: height - 30.8 * em - r, r };
  const jump = { ...keys.jump, y: height - (shape === 'portrait' ? 18.9 : 20.4) * em - keys.jump.r };
  for (const fallback of [{ jump }, { dash }, { jump, dash }]) {
    const previous = { ...space, keys: { ...keys, ...fallback } };
    if (resolveLayout(previous, map)) return previous;
  }
  return space;
}

/** Read the authored CSS first. An unusable saved layout falls back to those defaults. */
export function arrange(root:HTMLElement, map:TouchMap | undefined) {
  const elements=touchKeys.map(id=>root.querySelector<HTMLElement>('.touch-btn--'+id)!);
  for (const el of elements) el.style.translate='';
  const keys={} as PadSpace['keys'];
  const space={width:root.clientWidth,height:root.clientHeight,em:parseFloat(getComputedStyle(root).fontSize),keys};
  elements.forEach((el,i)=>{
    const r=el.offsetWidth/2;
    keys[touchKeys[i]]={x:el.offsetLeft+r,y:el.offsetTop+r,r};
  });
  const fitted = map ? fitButtonArc(space, map, padShape()) : space;
  const result=map && resolveLayout(fitted,map);
  if (result) elements.forEach((el,i)=>{
    const id=touchKeys[i], a=keys[id], b=result[id];
    el.style.translate=`${b.x-a.x}px ${b.y-a.y}px`;
  });
  // Drag offsets must still refer to the unshifted CSS position.
  return {space: fitted, origin: keys, valid:!!result};
}
