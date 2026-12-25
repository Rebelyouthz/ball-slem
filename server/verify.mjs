import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { strict as assert } from 'node:assert';
import worker from './worker.mjs';
import { VERSION, MAX_STEPS, encodeReplay, opens, advance, createRace, metres, replay, week } from '../src/race/Rules.ts';
const d=new DatabaseSync(':memory:');
d.exec(readFileSync(new URL('./drizzle/0000_sprint.sql',import.meta.url),'utf8'));
const DB={prepare(sql){const stmt=d.prepare(sql);return {bind(...v){return {first:()=>stmt.get(...v),run:()=>({meta:stmt.run(...v)}),all:()=>({results:stmt.all(...v)})}}}},batch(q){q.forEach(s=>s.run())}};
const token='a'.repeat(48);
let now=Date.parse('2026-03-12T10:00:00Z');
Date.now=()=>now;
async function api(path,body,code=200){
 const raw=JSON.stringify({version:VERSION,token,...body});
 const res=await worker.fetch(new Request('https://local/'+path,{method:'POST',headers:{Origin:'https://rebelyouthz.github.io','Content-Length':String(raw.length)},body:raw}),{DB});
 assert.equal(res.status,code,path);
 return res.json();
}
for(const token of ['a','b'].map(n=>n.repeat(48))){
 const {attempt}=await api('start',{token});
 await api('start',{token},429);
 const steps=220,changes=[1,30];
 await api('finish',{token,steps,changes,attempt},422);
 now+=3000;
 await api('finish',{token,steps,changes:[1,31],attempt},422);
 const b=await api('finish',{token,steps,changes,attempt,metres:9999999});
 assert.equal(b.me.metres,replay(week(now),steps,changes));
 assert.ok(b.me.metres>0);
 assert.equal(b.me.place,1);
 assert.equal((await api('finish',{token,steps,changes,attempt})).me.metres,b.me.metres);
}
const shared=await api('board',{});
assert.equal(shared.top.length,2);
assert.ok(shared.me.tied);
assert.equal(shared.near.filter(s=>s.mine).length,1);
const insert=d.prepare('INSERT INTO runs (season,player,alias,metres) VALUES (?,?,?,?)');
for(let i=1;i<=110;i++)insert.run(week(now),'local'+i,'Racer'+i,shared.me.metres+i);
for(let i=1;i<=3;i++)insert.run(week(now),'low'+i,'Slow'+i,shared.me.metres-1);
const deep=await api('board',{});
assert.equal(deep.top.length,100);
assert.equal(deep.me.place,111);
assert.equal(deep.near.length,5);
assert.deepEqual(deep.near[2],deep.me);
assert.equal(deep.rival.metres,deep.me.metres+1);
assert.ok(deep.near.some(row=>row.place===113));
assert.ok(!JSON.stringify(deep).includes('"player"'));
assert.deepEqual((await api('board',{token:'c'.repeat(48)})).near,[]);
d.exec("DELETE FROM runs WHERE player LIKE 'local%' OR player LIKE 'low%'");
await api('forget',{});
assert.equal((await api('board',{})).top.length,1);
for(let seed=0;seed<100;seed++){
 const r=createRace(seed),log=[];let cmd=-1;
 while(!r.end && r.step<5000){
   const next=r.rows.find(p=>p.y>=r.y+21);
   const v=Math.abs(next.centre-r.x)<16?15:next.centre>r.x?30:0;
   if(cmd!==v){cmd=v;log.push(r.step+1,cmd)}
   advance(r,v);
 }
 assert.equal(metres(r),replay(seed,r.step,log));
}
console.log('100 replays, ties, limits, forged score, retries and deletion OK');

// A continuously moving stick, one change per tick through the full 20 minutes.
now=opens(1)+10000;
const ticket=await api('start',{});
const long=createRace(ticket.season), history=[];
while(!long.end){
 const p=long.rows.find(p=>p.y>=long.y+21);
 let v=Math.abs(p.centre-long.x)<16?15:p.centre>long.x?30:0;
 if(long.step%2)v+=v===30?-1:1;
 if(p.hazard && Math.abs(long.x-p.hazard)<48 && Math.abs(long.y-p.y+24)<49 && !long.cool)v|=64;
 history.push(long.step+1,v);
 advance(long,v);
}
assert.equal(long.step,MAX_STEPS);
const changes=encodeReplay(long.step,history);
assert.equal(typeof changes,'string');
assert.equal(changes.length,192000);
now+=1200000;
const result=await api('finish',{attempt:ticket.attempt,steps:long.step,changes});
assert.equal(result.me.metres,metres(long));
console.log('Full shift verified',long.step,'ticks,',result.me.metres,'m');
