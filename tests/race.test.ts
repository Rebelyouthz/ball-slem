import { projectLedges } from '../src/race/Ledges';
import type { Platform } from '../src/world/Entities';
import { keepPin, pinBest, pinTier, forgetPin } from '../src/race/Pin';
import { ending, lastLedge } from '../src/race/AfterDive';
import { rivalLine, overtake, inSight } from '../src/race/Rivals';
import { localSprint, type Board } from '../src/race/Online';
import { wipeDisk } from '../tools/balance/browser';
import { expect, it } from 'vitest';
import { advance, createRace, encodeReplay, metres, opens, replay, week } from '../src/race/Rules';
import { newSave, saveStore } from '../src/rpg/SaveStore';

it('changes shafts on Monday at UTC midnight', () => {
  const t = Date.parse('2026-03-16T00:00:00Z');
  expect(opens(week(t))).toBe(t);
  expect(week(t-1)).toBe(week(t)-1);
});

it('reconstructs the same depth and rejects invalid timelines', () => {
  const r = createRace(12);
  while (!r.end) advance(r, r.step < 36 ? 30 : 15);
  expect(metres(r)).toBeGreaterThan(0);
  expect(replay(12,r.step,[1,30,37,15])).toBe(metres(r));
  expect(replay(12,r.step+1,[1,30,37,15])).toBeNull();
  expect(replay(12,40,[1,30,1,15])).toBeNull();
  expect(replay(12,40,[1,31])).toBeNull();
});

it('keeps the original campaign when a sprint ends', () => {
  wipeDisk();
  const old = saveStore.data = newSave();
  old.gold=175;
  saveStore.borrow();
  expect(saveStore.data.gold).toBe(0);
  saveStore.data.gold=5;
  saveStore.save();
  saveStore.returnCampaign();
  expect(saveStore.data).toBe(old);
  expect(saveStore.data.gold).toBe(175);
});

it('uses distinct verified depths, includes the server rival below the top 100 and keeps ties',()=>{
  const board:Board={season:4, ends:0,version:'sprint-1',me:{alias:'me',metres:250,place:103},
    rival:{alias:'near',metres:251},top:[{alias:'top',metres:800,place:1},{alias:'twin',metres:800,place:1},
    {alias:'last',metres:445,place:100}]};
  const line=rivalLine(board);
  expect(line.map(t=>t.metres)).toEqual([251,445,800]);
  expect(board.top[0].place).toBe(1);
  expect(rivalLine({...board,me:board.top[0],rival:null})).toEqual([]);
  const s=localSprint(4);
  [s.target,...s.upcoming]=line;
  const before=JSON.stringify(s.state);
  expect(overtake(s,251)).toBeUndefined();
  expect(overtake(s,252)?.alias).toBe('near');
  expect(overtake(s,252)).toBeUndefined();
  expect(overtake(s,800)?.alias).toBe('last');
  expect(overtake(s,801)?.metres).toBe(800);
  expect(s.target).toBeUndefined();
  expect(s.passed).toBe(3);
  expect(s.commands).toEqual([]);
  expect(JSON.stringify(s.state)).toBe(before);
});

it('shows a rival from 25 m away through the tied metre',()=>{
  expect([26,25,1,0,-1].map(inSight)).toEqual([false,true,true,true,false]);
});

it('includes the second higher neighbouring score without repeating the nearest or lower rows',()=>{
  const me={alias:'me',metres:250,place:120};
  const board:Board={season:4,ends:0,version:'sprint-1',me,rival:{alias:'next',metres:251},
    near:[{alias:'second',metres:260,place:118},{alias:'next',metres:251,place:119},me,
      {alias:'behind',metres:239,place:121}], top:[{alias:'first',metres:510,place:1}]};
  expect(rivalLine(board).map(row=>row.metres)).toEqual([251,260,510]);
});

it('separates a missed first gap, later crush, fatal blade and completed shift',()=>{
  const r=createRace(4);
  expect(ending(r)).toBe('paused');
  while(!r.end)advance(r,15);
  expect(ending(r)).toBe('start');
  expect(ending({...r,passed:0})).toBe('ceiling');
  expect(ending({...r,hp:0})).toBe('saw');
  expect(ending({...r,cam:0,step:20*60*120})).toBe('time');
});

it('only points to a gap or glass on the ledge Vex actually touched',()=>{
  const r=createRace(0);
  expect(lastLedge(r)).toBe('right');
  r.x=830;
  expect(lastLedge(r)).toBe('left');
  r.rows[0].glass=true;
  expect(lastLedge(r)).toBe('glass');
  r.ground=false;
  expect(lastLedge(r)).toBeUndefined();
});

it('keeps the highest personal verified depth across weeks, separately from training and the campaign',()=>{
  wipeDisk();
  const b:Board={season:1,version:'sprint-1',top:[{place:1,metres:1098,alias:'other'}],near:[],me:null,rival:null,ends:10};
  localStorage.setItem('abyssal.hunt.training.1','2024');
  keepPin(b);
  expect(pinBest()).toBe(0);
  keepPin({...b,me:{alias:'me',place:20,metres:209}});
  keepPin({...b,season:2,me:{alias:'me',place:1,metres:48}});
  keepPin({...b,version:'other',me:{alias:'me',place:1,metres:1303}});
  expect(pinBest()).toBe(209);
  forgetPin();
  expect(pinBest()).toBe(0);
  expect(localStorage.getItem('abyssal.hunt.training.1')).toBe('2024');
});

it('steps through all six depth pin grades at their exact thresholds',()=>{
  expect([0,1,49,50,149,150,299,300,599,600,999,1000,4600].map(pinTier))
    .toEqual([-1,0,0,1,1,2,2,3,3,4,4,5,5]);
});

it('preserves every active command across a compact replay including held inputs at the end',()=>{
  const changes:number[]=[];
  for(let n=1;n<26002;n++)changes.push(n, n%2?7:201);
  const bytes=atob(encodeReplay(26100,changes) as string);
  expect(bytes.length).toBe(26100);
  expect([...bytes.slice(0,26001)].every((v,i)=>v.charCodeAt(0)===(i%2?201:7))).toBe(true);
  expect(bytes.slice(26001)).toBe(String.fromCharCode(7).repeat(99));
  expect(encodeReplay(17,[1,30])).toEqual([1,30]);
});

it('checks lengths, illegal axes and post-death input for compact runs too',()=>{
  const raw=String.fromCharCode(15);
  expect(replay(8,3,btoa(raw.repeat(3)))).toBe(replay(8,3,[1,15]));
  expect(replay(8,3,btoa(raw))).toBeNull();
  expect(replay(8,1,'****')).toBeNull();
  expect(replay(8,1,btoa(String.fromCharCode(31)))).toBeNull();
  expect(replay(8,2000,btoa(raw.repeat(2000)))).toBeNull();
});

it('keeps slime on the same ledge while scrolling and releases a shattered sheet for exactly one tick',()=>{
  const r=createRace(4), surfaces:Platform[]=[];
  const floor=projectLedges(r,surfaces)!;
  const oldY=floor.y;
  r.cam+=9;
  expect(projectLedges(r,surfaces)).toBe(floor);
  expect(floor.y).toBe(oldY-9);
  r.rows[0].half=900;
  expect(projectLedges(r,surfaces)).toBeNull();
  expect(floor.broken).toBe(true);
  expect(surfaces).toContain(floor);
  projectLedges(r,surfaces);
  expect(surfaces).not.toContain(floor);
});

it('keeps a bounded number of surfaces and leaves the verified race untouched',()=>{
  const a=createRace(1), b=createRace(1), surfaces:Platform[]=[];
  let peak=0;
  while(!a.end && a.step<5000){
    const next=a.rows.find(p=>p.y>=a.y+21)!;
    const cmd=Math.abs(next.centre-a.x)<16?15:next.centre>a.x?30:0;
    advance(a,cmd);
    projectLedges(a,surfaces);
    peak=Math.max(peak,surfaces.length);
    advance(b,cmd);
  }
  expect(peak).toBeLessThanOrEqual(16);
  expect(a).toEqual(b);
});
