import { keepPin, forgetPin } from './Pin';
import { rivalLine, type Rival } from './Rivals';
import { VERSION, week, createRace, encodeReplay, metres, type Race } from './Rules';

const API='https://ball-slem-djupjakten.aquaticmulberry32.chatgpt.site';
const KEY='abyssal.hunt.player', PENDING='abyssal.hunt.pending';
export interface Score { alias:string; place:number; metres:number; mine?:boolean; tied?:boolean }
export interface Board {
  version:string; season:number; ends:number; top:Score[]; near?:Score[]; me:Score|null; rival:Rival|null;
}
interface Ticket { attempt:string; season:number; alias:string; version:string }
export interface Sprint {
  state: Race; commands:number[]; previous:number; ticket?: Ticket; target?: Rival;
  upcoming?: Rival[]; passed?: number;
  best:number; result?:Promise<Board|null>; status:'training'|'running'|'waiting'|'verified'|'retry'|'invalid';
}
const localKey=(season:number)=>'abyssal.hunt.training.'+season;
export function localRecord(season=week()):number {
  try {return Math.max(0,Number(localStorage.getItem(localKey(season)))||0)} catch {return 0}
}
function key(create=false):string|null {
  let k=localStorage.getItem(KEY);
  if (!k && create) {
    k=Array.from(crypto.getRandomValues(new Uint8Array(24)), n=>n.toString(16).padStart(2,'0')).join('');
    localStorage.setItem(KEY,k);
  }
  return k;
}
async function request<T>(path:string,body?:object):Promise<T>{
  const abort = new AbortController();
  const timer = setTimeout(()=>abort.abort(),9000);
  try {
    const res=await fetch(API+'/'+path, { signal:abort.signal, credentials:'omit', cache:'no-store',
      ...(body ? {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)} : {}) });
    if(!res.ok) throw new Error(String(res.status));
    return await res.json();
  } finally {clearTimeout(timer)}
}
export async function leaderboard():Promise<Board>{
  const token=key();
  const result=await request<Board>('board',token?{token}:undefined);
  if(result.version!==VERSION) throw new Error('version');
  keepPin(result);
  return result;
}
export async function forget():Promise<void>{
  const token=key();
  if(token) await request('forget',{token});
  forgetPin();
  localStorage.removeItem(KEY); localStorage.removeItem(PENDING);
}
export function localSprint(season=week()):Sprint{
  return {state:createRace(season),previous:-1,commands:[],best:localRecord(season),status:'training'};
}
export async function ranked(b:Board, showRivals=true):Promise<Sprint>{
  const ticket=await request<Ticket>('start',{token:key(true),version:VERSION});
  if(ticket.version!==VERSION) throw new Error('version');
  const same=ticket.season===b.season;
  const [target,...upcoming] = same && showRivals ? rivalLine(b) : [];
  return {...localSprint(ticket.season),ticket,best:same?b.me?.metres??0:0,
    target,upcoming:showRivals?upcoming:undefined,status:'running'};
}
export function pending():boolean {
  try {return !!localStorage.getItem(PENDING)}catch{return false}
}
export async function retry():Promise<Board>{
  const payload=localStorage.getItem(PENDING);
  if(!payload) throw new Error('missing');
  try {
    const b=await request<Board>('finish',{...JSON.parse(payload),token:key()});
    keepPin(b);
    localStorage.removeItem(PENDING);
    return b;
  } catch(e) {
    if(e instanceof Error && ['400','409','413','422'].includes(e.message))localStorage.removeItem(PENDING);
    throw e;
  }
}
export function finish(s:Sprint):Promise<Board|null>{
  return s.result??=(async()=>{
    if(!s.ticket){
      try {localStorage.setItem(localKey(s.state.seed),String(Math.max(localRecord(s.state.seed),metres(s.state))))}catch{}
      return null;
    }
    s.status='waiting';
    try{
      localStorage.setItem(PENDING,JSON.stringify({version:VERSION,attempt:s.ticket.attempt,steps:s.state.step,changes:encodeReplay(s.state.step,s.commands)}));
      const b=await retry();
      s.status=b.me && b.me.metres>=metres(s.state)?'verified':'invalid';
      return b;
    } catch {s.status=pending()?'retry':'invalid';return null}
  })();
}
