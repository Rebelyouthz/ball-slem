import { VERSION, TICKS, MAX_STEPS, week, opens, replay } from '../src/race/Rules.ts';

const origin = 'https://rebelyouthz.github.io';
const reply = (data,status=200) => Response.json(data,{status,headers:{
  'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Methods':'GET,POST,OPTIONS',
  'Access-Control-Allow-Headers':'Content-Type','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'
}});
const alias = id => ['Klet','Burk','Slem','Gegga','Skrot','Gelé','Klump','Slurp'][parseInt(id[0],16)%8]+'-'+id.slice(2,7).toUpperCase();
async function playerId(token){
  const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token));
  return [...new Uint8Array(hash)].map(n=>n.toString(16).padStart(2,'0')).join('');
}
async function board(db,season,player=''){
  // Rank by depth alone. Break ties only for stable display and choosing the two rows on each side.
  const {results}=await db.prepare(`
    WITH ranks AS (
      SELECT alias,metres,player=? AS mine,
        RANK() OVER(ORDER BY metres DESC) AS place,
        ROW_NUMBER() OVER(ORDER BY metres DESC,alias,player) AS pos,
        COUNT(*) OVER(PARTITION BY metres) AS peers
      FROM runs WHERE season=?
    ), positioned AS (
      SELECT *, MAX(CASE WHEN mine THEN pos END) OVER() AS centre FROM ranks
    )
    SELECT * FROM positioned WHERE pos<=100 OR ABS(pos-centre)<=2 ORDER BY pos
  `).bind(player,season).all();
  const score=({alias,metres,place,mine,peers})=>({alias,metres,place,mine:!!mine,tied:peers>1});
  const top=results.filter(row=>row.pos<=100).map(score);
  const near=results.filter(row=>row.centre!=null && Math.abs(row.pos-row.centre)<=2).map(score);
  const me=near.find(row=>row.mine)??null;
  const rival=await db.prepare('SELECT alias,metres FROM runs WHERE season=? AND metres>? ORDER BY metres,alias LIMIT 1').bind(season,me?.metres??0).first();
  return {version:VERSION,season,ends:opens(season+1),top,near,me,rival};
}
async function run(req,db){
  const path=new URL(req.url).pathname;
  const now=Date.now(), season=week(now);
  if(req.method==='OPTIONS')return reply({});
  if(req.method==='GET'){
    if(path==='/')return Response.redirect(origin+'/ball-slem/?hunt=1',302);
    if(path==='/board')return reply(await board(db,season));
    return reply({},404);
  }
  if(req.method!=='POST'||req.headers.get('Origin')!==origin)return reply({},403);
  if(!['/start','/finish','/forget','/board'].includes(path))return reply({},404);
  const size=Number(req.headers.get('Content-Length'));
  if(!size||size>350000)return reply({},413);
  const body=await req.json().catch(()=>null);
  if(!body || typeof body.token!=='string'|| !/^[0-9a-f]{48}$/.test(body.token))return reply({},400);
  const id=await playerId(body.token);
  if(path==='/forget'){
    await db.batch(['runs','racers'].map(t=>db.prepare('DELETE FROM '+t+' WHERE player=?').bind(id)));
    return reply({deleted:true});
  }
  if(path==='/board')return reply(await board(db,season,id));
  if(body.version!==VERSION)return reply({error:'version'},409);
  if(path==='/start'){
    const attempt=crypto.randomUUID();
    const res=await db.prepare('INSERT INTO racers(player,attempt,started) VALUES(?,?,?) ON CONFLICT(player) DO UPDATE SET attempt=excluded.attempt,started=excluded.started,submitted=0 WHERE racers.started<?').bind(id,attempt,now,now-2000).run();
    if(!res.meta.changes)return reply({},429);
    return reply({attempt,season,alias:alias(id),version:VERSION});
  }
  const {attempt,steps,changes}=body;
  if(typeof attempt!=='string'||!Number.isInteger(steps)||steps<1||steps>MAX_STEPS)return reply({},400);
  const job=await db.prepare('SELECT started,submitted FROM racers WHERE player=? AND attempt=?').bind(id,attempt).first();
  if(!job)return reply({error:'attempt'},409);
  const key=week(job.started);
  if(now>opens(key+1)+900000||job.started+steps*1000/TICKS>=opens(key+1))return reply({error:'week'},409);
  if(job.submitted)return reply(await board(db,key,id));
  if(now-job.started+150<steps*1000/TICKS)return reply({error:'time'},422);
  const score=replay(key,steps,changes);
  if(score===null)return reply({error:'replay'},422);
  await db.batch([
    db.prepare('INSERT INTO runs(season,player,alias,metres) SELECT ?,?,?,? WHERE EXISTS(SELECT 1 FROM racers WHERE player=? AND attempt=? AND submitted=0) ON CONFLICT(season,player) DO UPDATE SET metres=excluded.metres WHERE excluded.metres>runs.metres').bind(key,id,alias(id),score,id,attempt),
    db.prepare('UPDATE racers SET submitted=1 WHERE player=? AND attempt=?').bind(id,attempt)
  ]);
  return reply(await board(db,key,id));
}
export default { async fetch(req,env){try{return await run(req,env.DB)}catch{return reply({error:'unavailable'},503)}} };
