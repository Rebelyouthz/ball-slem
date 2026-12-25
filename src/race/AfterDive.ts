import { MAX_STEPS, TOP, type Race } from './Rules';

/** Describe the terminal frame without changing the race or its replay. */
export function ending(r:Race){
  if(!r.end)return 'paused';
  if(r.hp<=0)return 'saw';
  if(r.y-r.cam<=TOP)return r.passed<0?'start':'ceiling';
  if(r.step>=MAX_STEPS)return 'time';
  return 'finished';
}

export function lastLedge(r:Race){
  if(!r.ground)return;
  const ledge=r.rows.find(row=>Math.abs(row.y-r.y-22)<.01 && row.half<900);
  if(!ledge)return;
  return ledge.glass?'glass':ledge.centre<r.x?'left':'right';
}
