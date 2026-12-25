/** One roll per offer, after selecting distinct card IDs. */
export const refinable = ['k1','e1','b1','v6'] as const;
export type Refined = (typeof refinable)[number];
export const canRefine = (id:string):id is Refined => refinable.some(k=>k===id);
export function rollGrade(depth:number,boss:boolean,dry:number,dice:()=>number):number {
  const weights=boss ? [0,0,52,32,13,3] : depth<350 ? [56,30,11,3,0,0] :
    depth<1350 ? [38,32,20,8,2,0] : [24,29,27,14,5,1];
  const start=dry>=4 ? 2 : 0;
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
