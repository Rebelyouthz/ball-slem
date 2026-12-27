import { baseGrades } from './Grade';
/** One roll per offer, after selecting distinct card IDs. */
export const refinable = ['k1','e1','b1','v6','v1','k2','e6','b2','v2','k10','e10','b10','v10','k11','e11','b11','v11','k12','e12','b12','v12'] as const;
export type Refined = (typeof refinable)[number];
export const canRefine = (id:string):id is Refined => refinable.some(k=>k===id);
export function rollGrade(depth:number,boss:boolean,dry:number,dice:()=>number, floor=0, top=5):number {
  // What rolls through the ceiling stays right under it.
  if (top<5) return Math.max(floor,Math.min(top,rollGrade(depth,boss,dry,dice,floor)));
  const weights=boss ? [0,0,52,32,13,3] : depth<350 ? [56,30,11,3,0,0] :
    depth<1350 ? [38,32,20,8,2,0] : [24,29,27,14,5,1];
  const start=Math.max(floor, dry>=4 ? 2 : 0);
  if (!weights.slice(start).some(Boolean)) return floor;
  let left=dice()*weights.slice(start).reduce((a,b)=>a+b,0);
  for(let i=start;i<weights.length;i++){
    left-=weights[i];
    if(left<0)return i;
  }
  return start;
}
export interface CardState {
  grades:Partial<Record<Refined,number>>;
  dry:number;
  boss:boolean;
}
export function freshCards():CardState { return {grades:{},dry:0,boss:false}; }

/** All Uncommon cards keep their original numbers until at least Rare. */
export const cardFloor = (id: Refined) => baseGrades.get(id) ?? 0;
const extra = (id: Refined, grade: number) => Math.max(0, grade - cardFloor(id));
export const edgeMs = (g: number) => 200 + 15 * extra('k2', g);
export const bouncePlasma = (g: number) => 10 + 2 * extra('e6', g);
export const hazardPct = (g: number) => 68 + 3 * extra('b2', g);
export const magnetBonus = (g: number) => 25 * extra('v2', g);
export const kickMs = (g: number) => 350 + 100 * extra('k10', g);
export const skullPct = (g: number) => 60 + 20 * extra('e10', g);
export const slugPct = (g: number) => 90 + 20 * extra('b10', g);
export const refundHP = (g: number) => 3 + 2 * extra('v10', g);
export const lootRange = (g: number) => 120 + 35 * extra('k11', g);
export const toothPct = (g: number) => 45 + 15 * extra('e11', g);
export const mailPct = (g: number) => 30 + 10 * extra('b11', g);
export const freeSeconds = (g: number) => 3 + 2 * extra('v11', g);
export const tentacleRange = (g: number) => 32 + 8 * extra('k12', g);
export const quakePct = (g: number) => 45 + 15 * extra('e12', g);
export const pressurePct = (g: number) => 65 + 25 * extra('b12', g);
export const rindHP = (g: number) => 8 + 6 * extra('v12', g);
export const quakeRadius = 120;
