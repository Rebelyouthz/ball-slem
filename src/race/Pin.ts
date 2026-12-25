import { VERSION } from './Rules';
import type { Board } from './Online';

// The pin belongs to this browser's ranked identity. It never enters the borrowed campaign.
const key='abyssal.hunt.pin.'+VERSION;
export const pinDepths=[1,50,150,300,600,1000] as const;
export const pinTier=(best:number)=>pinDepths.filter(m=>m<=best).length-1;

export function pinBest(){
  try{
    const best=Number(localStorage.getItem(key));
    return Number.isSafeInteger(best) && best>0 ? best : 0;
  }catch{return 0}
}
export function keepPin(board:Board){
  const best=board.me?.metres;
  if(board.version!==VERSION || !best || !Number.isSafeInteger(best) || best<=pinBest())return;
  try{localStorage.setItem(key,String(best))}catch{/* A full disk need not block score verification. */}
}
export function forgetPin(){
  try{localStorage.removeItem(key)}catch{}
}
