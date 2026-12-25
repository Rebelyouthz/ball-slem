import { directorGoal, scenesPlayed } from './Scenes';
import { stuntMerit } from './StuntMastery';
import { bus } from '../core/EventBus';
import { chosen } from './Letters';
import { lastLooks } from './LastLooks';
import { reunionMerits } from './Remains';
import { wildBuilds } from './WildBuilds';
import { nightOpen } from './NightShift';
import { pairs } from './CardPairs';
import { completeBranches } from './CardAlbum';
import { albumFull } from './EyeAlbum';
import { foundFaces, outtakes } from './Outtakes';
import { tr } from '../i18n';
import { achievements } from '../platform/Achievements';
import { saveStore } from './SaveStore';
import { stepsDone } from './Story';
import { getLocalCalendarDateKey } from './StoryAndRewards';

// Include today's last chest before the next login rolls over the week.
export function fullWeeks() {
  const d=saveStore.data;
  return (d.weeks??0)+Number([1,2,3,4,5,6,7].every(day=>d.claimedLoginDays.includes(day)));
}

const ranks = [tr`Provrör`, tr`Gravgrävare`, tr`Sågtämjare`, tr`Odödlig`, tr`Randens väktare`];
export const title = (points:number) => ranks[Math.min(ranks.length-1,Math.floor(points/32))];
export const depthPrizes = [
  {at:4500, name:tr`Hissvärdens namnbricka`},
  {at:5000, name:tr`För liten skyddshjälm`},
  {at:6000, name:tr`Simmande tand`},
  {at:7500, name:tr`Randens fyr`},
] as const;
const poses = ['joy','cheeky','cool','stars','dizzy','triumph','evil','crosseyed','love','rich','whee','scared','goofy'] as const;

export function portraitOptions(level:number) {
  const d=saveStore.data;
  const count=Math.min(poses.length,1+Math.floor(level/4));
  const index=d.profilePose && d.profilePose<count && d.profilePose>0 && Number.isInteger(d.profilePose) ? d.profilePose : 0;
  const prizes=depthPrizes.filter(p=>d.bestDepth>=p.at).length;
  return {count,index,mood:poses[index],next:count<poses.length ? count*4 : 0,
    prizes,helmet:prizes>=2 && !d.hideHelmet};
}

export function meritSources() {
  const d=saveStore.data;
  const unique=(items:string[])=>new Set(items).size;
  return {
    chapters: stepsDone()*4,
    contracts: unique(d.completedContracts),
    quests: unique(d.claimedQuests),
    trophies: achievements.unlocked.size,
    tricks: Object.values(d.tricks).filter(v=>v>0).length,
    memories: unique(d.memories),
    stunts: Object.values(d.stunts ?? {}).reduce((sum, count) => sum + stuntMerit(count), 0),
    branches: completeBranches(d.cardAlbum),
    reunions: reunionMerits(),
    scenes: scenesPlayed(),
    wild: wildBuilds.filter(w => (d.wild?.[w.id] ?? 0) > 0).length,
    pairs: pairs.filter(p => d.pairs?.[p.id] === true).length,
    eyes: albumFull(d.eyePhotos) ? 4 : 0,
    faces: foundFaces() === outtakes.length ? 4 : 0,
  };
}

export type Merits = ReturnType<typeof meritSources>;
export function profile(sources = meritSources()) {
  const d=saveStore.data;
  const merit = Object.values(sources).reduce((a,b)=>a+b,0);
  const tier=Math.min(ranks.length-1,Math.floor(merit/32));
  const shown=d.displayRank!==undefined && d.displayRank>=0 && d.displayRank<=tier ? d.displayRank : tier;
  return {merit,tier,shown,name:ranks[shown],level:1+Math.floor(merit/4),next:ranks[tier+1]};
}
// The same subtraction reconstructs the baseline on resume from saved per-source gains.
// Profile changes made back in the village while the dive is parked stay out of its tally.
function difference(start:Partial<Merits> | undefined, now:Merits, resume:boolean):Merits {
  const result={...now};
  for (const key of Object.keys(now) as (keyof Merits)[]) {
    const n=start?.[key];
    result[key]=typeof n === 'number' && Number.isSafeInteger(n) && n>=0 ? Math.max(0,now[key]-n) : resume ? now[key] : 0;
  }
  return result;
}

export function meritDifference(start:Merits | undefined, now=meritSources()) {
  return difference(start,now,false);
}

export function resumeMerits(gains?: Partial<Merits>) {
  return difference(gains,meritSources(),true);
}

export function diveProgress(start:Merits) {
  const now=meritSources();
  const info=profile(now);
  const gains=meritDifference(start, now);
  const earned=Object.values(gains).reduce((a,b)=>a+b,0);
  const before=info.merit-earned;
  const oldLevel=1+Math.floor(before/4);
  const portrait=portraitOptions(info.level);
  return { ...info, earned, gains, oldLevel, portrait,
    poseGained: portrait.count>portraitOptions(oldLevel).count,
    rankGained: title(before)!==title(info.merit),
    rank: title(info.merit),
    nextMood: poses[portrait.count],
  };
}

export function cycleRank() {
  const {tier,shown}=profile();
  const next=(shown+1)%(tier+1);
  saveStore.data.displayRank=next===tier?undefined:next;
  saveStore.save();
}

export type GoalEvent='hats'|'escape'|'visit'|'jump'|'head'|'trick'|'chest'|'land'|'rope'|'chat'|'homeJump'|'lantern'|'chatter'|'night'|'slam'|'parry'|'window';
interface Job {
  name:string; event:GoalEvent; target:number; art:string;
  hint?:string; available?:()=>boolean;
}

export function hasVisitor(): boolean {
  return saveStore.data.runsPlayed > 0 && saveStore.getBuildingLevel('clinic') > 0;
}
const pools:Job[][]=[
  [
    {event:'jump',target:8,name:tr`Hoppa 8 gånger i schaktet`,art:'jump_wall'},
    {event:'head',target:3,name:tr`Studsa på huvuden 3 gånger`,art:'e1'},
    {event:'trick',target:5,name:tr`Gör 5 trick i schaktet`,art:'tab_tricks'},
    {event:'hats', target:1, name:tr`Golvet är upptaget`, art:'tab_tricks',
      hint:tr`Studsa på tre olika huvuden utan markkontakt.`, available:()=>saveStore.data.bestDepth >= 150},
    {event:'lantern', target:2, name:tr`Siste man släcker`, art:'pr_lantern',
      hint:tr`Fäst linan i två olika lyktor under vanliga dyk.`, available:()=>saveStore.data.bestDepth >= 60},
    {event:'slam', target:2, name:tr`Golvinspektör`, art:'gw_skates',
      hint:tr`Stampa på två plattformar i vanliga dyk. Studsplattor räknas inte.`, available:()=>saveStore.data.bestDepth>=60},
  ],
  [
    {event:'chest',target:2,name:tr`Öppna 2 kistor i schaktet`,art:'chest_gold'},
    {event:'rope',target:1,name:tr`Släpp linan med perfekt tajming.`,art:'rope_swing'},
    {event:'land',target:1,name:tr`Landa ett långfall oskadd.`,art:'fall_soft'},
    {event:'escape', target:1, name:tr`Begagnad kropp`, art:'wet_parasite',
      hint:tr`Lämna en kapad kropp och fånga linan före marken.`, available:()=>saveStore.data.equippedImplants.wetware === 'wet_parasite'},
    {event:'chatter', target:1, name:tr`Returtänder`, art:'wet_chatter',
      hint:tr`Släpp på guld nära en fiende och fånga tänderna efter bettet.`, available:()=>saveStore.data.equippedImplants.wetware === 'wet_chatter'},
    {event:'parry', target:1, name:tr`Avvisad reklamation`, art:'btn_parry',
      hint:tr`Parera ett fiendeskott i ett vanligt dyk. Myntskölden räknas inte.`, available:()=>saveStore.data.bestDepth>=120},
  ],
  [
    {event:'chat',target:1,name:tr`Prata med någon i Randen`,art:'npc_kaelen'},
    {event:'homeJump',target:4,name:tr`Hoppa 4 gånger i byn`,art:'gw_spring'},
    {event:'visit', target:1, name:tr`Besökstider`, art:'npc_ripper',
      hint:tr`Hälsa på din gamla kropp genom att prata med Skarv.`, available:hasVisitor},
    {event:'night', target:1, name:tr`Dödspasset`, art:'tab_daily',
      hint:tr`Hoppa under en spöklykta i byn eller fäst linan i den.`, available:nightOpen},
    {event:'window', target:1, name:tr`Fönsterputs`, art:'gw_veil',
      hint:tr`Hoppa vid hissen i Randen för att väcka lampan eller klicken.`, available:()=>!!chosen('tale_light')?.complete},
  ],
];
// Save the original indices. Locked jobs never change the meaning of yesterday's slots.
function choices(pool: Job[]) {
  return pool.map((_, i) => i).filter(i => pool[i].available?.() !== false);
}
export const SHIFT_SHARDS=3;
export const shiftHint=(paid:boolean)=>paid ? tr`Helt skift · +${SHIFT_SHARDS} kärnskärvor` : tr`Klara alla tre för ${SHIFT_SHARDS} kärnskärvor.`;

export interface Day {
  paid?:boolean;
  date:string; slots:number[]; counts:number[]; changed:boolean; earned:boolean;
}
export function day(now=new Date()):Day {
  const d=saveStore.data, date=getLocalCalendarDateKey(now);
  if (!d.goals || d.goals.date<date) {
    const n=Math.floor(Date.UTC(now.getFullYear(),now.getMonth(),now.getDate())/86400000);
    d.goals={date,slots:pools.map((pool, i) => {
      const valid = choices(pool);
      return valid[(n+i)%valid.length];
    }),counts:[0,0,0],changed:false,earned:false};
  }
  const board = d.goals;
  // Removing wetware between dives must not burn the daily swap or erase a win.
  pools.forEach((pool, i) => {
    const job = pool[board.slots[i]];
    if (!job || (board.counts[i] < job.target && job.available?.() === false)) {
      board.slots[i] = choices(pool)[0];
      board.counts[i] = 0;
    }
  });
  // Earlier versions stored a completed board without a payout flag.
  if(board.earned && !board.paid && pools.every((pool,i)=>board.counts[i]>=pool[board.slots[i]].target))payShift(board);
  return board;
}

function payShift(board:Day) {
  if(board.paid)return;
  board.paid=true;
  const data=saveStore.data;
  data.fullShifts=(data.fullShifts??0)+1;
  saveStore.addCoreShards(SHIFT_SHARDS);
  saveStore.save();
  bus.emit('shift:done',undefined);
}
export function goals(d=day()) {
  return pools.map((pool,i)=>{
    const job=pool[d.slots[i]];
    return {...job,count:d.counts[i],done:d.counts[i]>=job.target};
  });
}
export function swapGoal(i:number) {
  const d=day(),job=goals(d)[i];
  if (!job || !Number.isInteger(i) || d.changed || job.done) return false;
  const valid = choices(pools[i]);
  d.slots[i] = valid[(valid.indexOf(d.slots[i]) + 1) % valid.length];
  d.counts[i]=0; d.changed=true;
  saveStore.save();
  return true;
}
export function countGoal(event:string) {
  const d=day();
  const i=pools.findIndex((p,j)=>p[d.slots[j]].event===event);
  if (i<0 || d.counts[i]>=pools[i][d.slots[i]].target) return;
  d.counts[i]++;
  const complete=goals(d).filter(g=>g.done).length;
  if(complete===3)payShift(d);
  if (!d.earned && complete>=2) {
    d.earned=true;
    saveStore.data.badges=(saveStore.data.badges??0)+1;
    saveStore.save();
    return true;
  }
  saveStore.saveSoon();
}

export type Frame = 'classic' | 'director' | 'wake' | typeof pairs[number]['id'];
export function frameOf(id:string|undefined=saveStore.data.profileFrame):Frame {
  if(id==='director' && scenesPlayed()>=directorGoal)return 'director';
  if(id==='wake' && reunionMerits()===lastLooks.length)return 'wake';
  return pairs.find(p=>p.id===id && saveStore.data.pairs?.[p.id]===true)?.id ?? 'classic';
}
export function equipFrame(id:string) {
  const frame=frameOf(id);
  if (frame!==id || frame===frameOf()) return false;
  saveStore.data.profileFrame=frame;
  saveStore.save();
  return true;
}
