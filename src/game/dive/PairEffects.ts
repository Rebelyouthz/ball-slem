import type { Projectile } from './Types';
import { bus } from '../../core/EventBus';
import { tr } from '../../i18n';
import { sfx } from '../../audio/AudioEngine';
import { H, SHAFT_L, SHAFT_R } from '../../core/Constants';
import { fx } from '../../core/ParticlePool';
import { pairs, type PairId } from '../../rpg/CardPairs';
import { rpg } from '../../rpg/Progression';
import { saveStore } from '../../rpg/SaveStore';
import type { Enemy, Pickup, Platform } from '../../world/Entities';
import { tilts } from '../../world/Ground';
import type { GameSimulation } from '../GameSimulation';
import { softness } from './Ammo';
import { finishEnemy, killEnemy } from './Enemies';
import { eligible } from './Stunts';

function credit(sim: GameSimulation, id: PairId, x: number, y: number) {
  const count = sim.mutations.pairHits;
  count[id] = (count[id] ?? 0) + 1;
  if (count[id] === 1) {
    const pair = pairs.find(p => p.id === id)!;
    fx.spawnText(x, y - 42, pair.name, pair.color, 19);
    const found = saveStore.data.pairs ??= {};
    if (!found[id]) {
      found[id] = true;
      saveStore.saveSoon();
      bus.emit('pair:found',{name:pair.name,color:pair.color,art:pair.cards[1]});
      sfx.playTrick(2, true, x);
    }
  }
}

export interface Pearl {
  x: number; y: number; vx: number; vy: number; age: number;
  floor?: Platform; offset: number; angle: number;
  wave: { room:GameSimulation['side']; hit:Set<Enemy>; power:number };
}

export function rain(sim: GameSimulation, x:number, y:number) {
  if (!eligible(sim) || !rpg.hasSkill('b2') || !rpg.hasSkill('e12')) return;
  const drops = sim.mutations.pearls;
  const wave = { room:sim.side, hit:new Set<Enemy>(), power:sim.stats.stompDmg * .3 };
  for (const dir of [-1,0,1]) {
    drops.push({x,y,vx:dir*210,vy:dir ? -278 : -367,age:0,offset:0,angle:0,wave});
  }
  if (drops.length > 18) drops.splice(0, drops.length - 18);
  sfx.playSquish(.7,.19,x);
}

function surface(pl:Platform, offset:number) {
  return pl.y + (tilts(pl) ? Math.tan(pl.angle)*(offset-pl.w/2) : 0);
}

/** Airborne pearls use shaft coordinates. A puddle is anchored in the ledge's frame. */
export function updatePearls(sim: GameSimulation, dt:number) {
  const drops = sim.mutations.pearls;
  const scrollX = sim.side?.gone ?? 0;
  for (let i=drops.length-1;i>=0;i--) {
    const p = drops[i];
    p.age += dt;
    if (sim.side !== p.wave.room || p.age >= (p.floor ? 2 : 1.65) ||
        (p.floor && (p.floor.broken || !sim.platforms.includes(p.floor)))) {
      drops.splice(i,1);
      continue;
    }
    if (!p.floor) {
      const prev = p.y;
      p.x += p.vx * dt;
      if (p.x-scrollX < SHAFT_L+8 || p.x-scrollX > SHAFT_R-8) {
        p.x = scrollX + Math.max(SHAFT_L+8, Math.min(SHAFT_R-8,p.x-scrollX));
        p.vx *= -.54;
      }
      p.y += (p.vy += 940*dt)*dt;
      // Find the first crossed ledge even when the map stores them bottom first.
      if (p.vy > 0) for (const pl of sim.platforms) {
        const offset = p.x-scrollX-pl.x;
        if (pl.broken || offset<0 || offset>pl.w) continue;
        const top = surface(pl,offset)+sim.travel;
        if (prev+7>top || p.y+7<top) continue;
        p.y = top-7;
        p.floor = pl;
        p.offset = offset;
      }
      if (p.floor) {
        p.age = 0;
        fx.spawnParticles(p.x-scrollX,p.y-sim.travel,7,'#cdff55',105,3,420,false,-Math.PI/2,2.7);
        sfx.playSquish(1.35,.067,p.x-scrollX);
      }
    }
    if (p.floor) {
      p.x = p.floor.x+p.offset+scrollX;
      p.y = surface(p.floor,p.offset)+sim.travel;
      p.angle = tilts(p.floor) ? p.floor.angle : 0;
    }
    const x = p.x-scrollX, y = p.y-sim.travel;
    if (y>H+55) { drops.splice(i,1); continue; }
    for (const e of sim.enemies) {
      if (e.dead || e.isHoloDummy || e.type==='gripen' || p.wave.hit.has(e)) continue;
      const dx = e.x-x, dy = e.y-y;
      if (p.floor) {
        const along = dx*Math.cos(p.angle)+dy*Math.sin(p.angle);
        const above = dx*Math.sin(p.angle)-dy*Math.cos(p.angle);
        if (above < 0 || above>e.r+8 || Math.abs(along)>e.r+26) continue;
      } else {
        if (p.age<.09 || dx*dx+dy*dy>(e.r+8)**2) continue;
        if (dy > 0 && sim.platforms.some(pl => {
          if (pl.broken || x<pl.x || x>pl.x+pl.w) return false;
          const top = surface(pl,x-pl.x);
          return y<=top && top<e.y;
        })) continue;
      }
      p.wave.hit.add(e);
      e.hp -= p.wave.power * softness(e);
      e.hurtTimer = .18;
      credit(sim,'rain',e.x,e.y);
      fx.spawnParticles(e.x,e.y,9,'#b3ff4a',145,3.8,380,true);
      if (e.hp<=0) killEnemy(sim,e,false);
    }
  }
}

export interface Shark {
  room: GameSimulation['side'];
  x:number; y:number; angle:number; age:number; power:number;
  target?: Enemy;
}

export function reelBait(sim: GameSimulation) {
  if (sim.mutations.bait || !eligible(sim) || !rpg.hasSkill('k12') || !rpg.hasSkill('b12')) return;
  sim.mutations.bait = true;
  fx.spawnText(sim.player.x,sim.player.y-40,tr`Betet är klart`,'#62efff',15);
  sfx.playSquish(1.46,.13,sim.player.x);
}

export function launchShark(sim: GameSimulation, power: number) {
  const m = sim.mutations;
  if (!m.bait || !eligible(sim) || !rpg.hasSkill('b12') || !rpg.hasSkill('k12')) return;
  m.bait = false;
  const {x,y,aimAngle} = sim.player;
  m.sharks.push({room:sim.side,x:x+(sim.side?.gone ?? 0),y:y+sim.travel,angle:aimAngle,age:0,power:power*.75});
  fx.spawnText(x,y-48,tr`Inkasso!`,'#ffec8c',17);
  sfx.playTear(x);
}

const prey = (e:Enemy) => !e.dead && !e.isHoloDummy && e.type!=='gripen';

/** Prefer prey in the firing direction. A disappearing target releases the lock. */
function hunt(sim:GameSimulation, x:number, y:number, angle:number) {
  let best:Enemy|undefined;
  let least = Infinity;
  for (const e of sim.enemies) {
    if (!prey(e) || e.y<0 || e.y>H) continue;
    const dx=e.x-x, dy=e.y-y;
    const d = Math.hypot(dx,dy);
    if (d>490) continue;
    const score = d*1.65-.65*(dx*Math.cos(angle)+dy*Math.sin(angle));
    if (score<least) { best=e; least=score; }
  }
  return best;
}

export function updateSharks(sim:GameSimulation, dt:number) {
  const list = sim.mutations.sharks;
  const offset = sim.side?.gone ?? 0;
  for (let i=list.length-1;i>=0;i--) {
    const s = list[i];
    s.age += dt;
    if (s.room!==sim.side || s.age>1.25) {
      list.splice(i,1);
      if (s.room===sim.side) fx.spawnParticles(s.x-offset,s.y-sim.travel,7,'#66efed',120,3,200);
      continue;
    }
    let x = s.x-offset, y = s.y-sim.travel;
    if (!s.target || !prey(s.target) || !sim.enemies.includes(s.target)) {
      s.target = hunt(sim,x,y,s.angle);
    }
    const e = s.target;
    let speed = Math.min(650,280+940*s.age);
    if (e) {
      const dx=e.x-x, dy=e.y-y;
      const diff = Math.atan2(dy,dx)-s.angle;
      const turn = Math.atan2(Math.sin(diff),Math.cos(diff));
      const limit = 14*dt;
      s.angle += Math.max(-limit,Math.min(limit,turn));
      // Slow through tight turns so a close target cannot get stuck in the turning circle.
      speed *= Math.max(.19,Math.cos(turn));
    }
    x += Math.cos(s.angle)*speed*dt;
    y += Math.sin(s.angle)*speed*dt;
    if (x<SHAFT_L+12 || x>SHAFT_R-12) {
      x = Math.max(SHAFT_L+12,Math.min(SHAFT_R-12,x));
      s.angle = Math.PI-s.angle;
    }
    s.x = x+offset;
    s.y = y+sim.travel;
    for (const victim of sim.enemies) {
      if (!prey(victim) || (x-victim.x)**2+(y-victim.y)**2 > (victim.r+17)**2) continue;
      victim.hp -= s.power*softness(victim);
      victim.hurtTimer = .2;
      credit(sim,'shark',victim.x,victim.y);
      fx.spawnShockwave(x,y,'#85fff0',54,.18);
      fx.spawnParticles(x,y,13,'#5ee6ff',188,4,375,true);
      sfx.playSquish(.61,.26,x);
      if (victim.hp<=0) {
        finishEnemy(sim,victim,false,'bite',speed);
        fx.spawnText(x,y+36,tr`Skuldfri!`,'#ffcf65',16);
        sim.player.mood='rich';
        sim.player.moodTimer=.76;
      }
      list.splice(i,1);
      break;
    }
  }
}

/** One mend per Last Rind, even if the parry reflects an entire volley. */
export function mendHeart(sim:GameSimulation) {
  const m = sim.mutations;
  if (!eligible(sim) || !m.rindUsed || sim.time>m.comebackUntil || m.pairHits.stitch ||
      !rpg.hasSkill('v10') || !rpg.hasSkill('v12')) return;
  m.stitched = true;
  m.mendAt = sim.time;
  m.shards = undefined;
  const {x,y} = sim.player;
  credit(sim,'stitch',x,y-45);
  sfx.playPulse();
  fx.spawnParticles(x,y,16,'#ff86be',134,3,-95,false,null,Math.PI*2,true);
}

export interface Snap {
  room:GameSimulation['side'];
  x:number; y:number; angle:number; age:number; power:number; hit:Set<Enemy>;
}
const snapColor='#e695ff';
export const stretchTime=.115;
export const snapRange=360;
export function snapDistance(age:number) {
  return Math.min(snapRange, Math.max(0,age-stretchTime)*1120);
}

export function primeSnap(sim:GameSimulation) {
  if(!eligible(sim) || !rpg.hasSkill('k6') || !rpg.hasSkill('b10'))return;
  sim.mutations.snapUntil=sim.time+2;
}

export function fireSnap(sim:GameSimulation) {
  const m=sim.mutations;
  if(sim.time>=m.snapUntil || !eligible(sim) || !rpg.hasSkill('k6') || !rpg.hasSkill('b10'))return;
  m.snapUntil=-1;
  const p=sim.player;
  m.snaps.push({room:sim.side,x:p.x+(sim.side?.gone??0),y:p.y+sim.travel,angle:p.dashAngle,
    age:0,power:sim.stats.stompDmg*.75,hit:new Set()});
}

/** Sweep the whole path since the previous step. The nearest targets take the three hits. */
export function updateSnaps(sim:GameSimulation,dt:number) {
  const list=sim.mutations.snaps;
  for(let i=list.length-1;i>=0;i--){
    const s=list[i];
    if(s.room!==sim.side || !eligible(sim)){list.splice(i,1);continue;}
    const start=snapDistance(s.age);
    s.age+=dt;
    const end=snapDistance(s.age);
    if(!end)continue;
    const x=s.x-(sim.side?.gone??0),y=s.y-sim.travel;
    if(!start)sfx.playTear(x);
    const dx=Math.cos(s.angle),dy=Math.sin(s.angle);
    const contacts:{e:Enemy;at:number}[]=[];
    for(const e of sim.enemies){
      if(!prey(e) || e.y<0 || e.y>H || s.hit.has(e))continue;
      const a=e.x-x,b=e.y-y,along=a*dx+b*dy;
      const chord=(e.r+15)**2-(a*dy-b*dx)**2;
      if(chord<0)continue;
      const half=Math.sqrt(chord);
      if(along-half<=end && along+half>=start)contacts.push({e,at:Math.max(start,along-half)});
    }
    let at=end;
    for(const contact of contacts.sort((a,b)=>a.at-b.at)){
      const e=contact.e;
      if(e.dead)continue;
      s.hit.add(e);
      e.hp-=s.power*softness(e);
      e.hurtTimer=.2;
      credit(sim,'snap',e.x,e.y);
      fx.spawnShockwave(e.x,e.y,snapColor,52,.16);
      fx.spawnParticles(e.x,e.y,9,snapColor,178,3,430,true,s.angle,2.4);
      sfx.playSquish(.79+s.hit.size*.2,.2,e.x);
      if(e.hp<=0)killEnemy(sim,e,false);
      if(s.hit.size===3){at=contact.at;break;}
    }
    const px=x+dx*at,py=y+dy*at;
    if(s.hit.size===3 || end>=snapRange || px<SHAFT_L || px>SHAFT_R || py<0 || py>H){
      fx.spawnParticles(px,py,14,snapColor,154,4,340,true);
      list.splice(i,1);
    }
  }
}

const hasToll=()=>rpg.hasSkill('k11') && rpg.hasSkill('v8');
export function bankCoin(sim:GameSimulation) {
  const m=sim.mutations;
  if(m.toll>=3 || !eligible(sim) || !hasToll())return;
  m.toll++;
  if(m.toll===3){
    const p=sim.player;
    fx.spawnText(p.x,p.y-55,tr`Myntsköld klar`,'#ffde74',16);
    fx.spawnShockwave(p.x,p.y,'#ffcb42',64,.24);
    sfx.playRune(8,p.x,.71);
  }
}

/** A paid return is not a manual parry. It never advances parry quests or procs. */
export function payToll(sim:GameSimulation,shot:Projectile) {
  const p=sim.player;
  if(!eligible(sim) || !hasToll() || sim.mutations.toll!==3 || sim.mode!=='playing' ||
    p.invulnTimer>0 || shot.fromPlayer || shot.dmg<=0)return false;
  sim.mutations.toll=0;
  shot.fromPlayer=true;
  shot.dmg=sim.stats.weaponDmg;
  shot.color='#ffdf62';
  shot.life=Math.max(.85,shot.life);
  const speed=Math.hypot(shot.vx,shot.vy);
  const angle=speed>0 ? Math.atan2(-shot.vy,-shot.vx) : Math.atan2(shot.y-p.y,shot.x-p.x);
  const launch=Math.max(510,speed*1.35);
  shot.vx=launch*Math.cos(angle);shot.vy=launch*Math.sin(angle);
  credit(sim,'toll',p.x,p.y);
  fx.spawnParticles(p.x,p.y,18,'#ffca4c',235,3.8,490);
  fx.spawnShockwave(p.x,p.y,'#fff0ab',81,.21);
  sfx.playArmorClang(p.x);
  p.mood='rich';p.moodTimer=.68;
  return true;
}

/** One extra molar per slam. No spawned copy, no credit until it brings something home. */
export function sendFairy(sim:GameSimulation) {
  if(!eligible(sim) || !rpg.hasSkill('e11') || !rpg.hasSkill('v2'))return;
  const p=sim.player;
  let best:Pickup|undefined,far=p.r+22;
  for(const pk of sim.pickups) {
    if(pk.fairy || pk.reeled || pk.dashCoin || pk.y<0 || pk.y>H ||
        (pk.kind!=='gold' && pk.kind!=='gem' && pk.kind!=='shard'))continue;
    const d=Math.hypot(pk.x-p.x,pk.y-p.y);
    if(d>far && d<=500){far=d;best=pk;}
  }
  if(!best)return;
  best.fairy={dx:p.x-best.x,dy:p.y-best.y,elapsed:0,duration:.11+far/2000};
  sfx.playRune(6,p.x);
}

export function carryLoot(pk:Pickup,dt:number) {
  const f=pk.fairy!;
  const before=f.elapsed;
  f.elapsed+=dt;
  if(f.elapsed<f.duration)return false;
  if(before<f.duration) {
    pk.vx=pk.vy=undefined;
    pk.pull=Math.max(.54,pk.pull??0);
    fx.spawnParticles(pk.x,pk.y,6,'#a5fff0',85,3,200);
    sfx.playSquish(1.38,.13,pk.x);
  }
  return true;
}

export function fairyDelivery(sim:GameSimulation,pk:Pickup) {
  if(!pk.fairy || pk.fairy.elapsed<pk.fairy.duration || !eligible(sim))return;
  delete pk.fairy;
  const p=sim.player;
  credit(sim,'fairy',p.x,p.y);
  rpg.addPlasma(5);
  fx.spawnParticles(p.x,p.y,11,'#8fffee',180,3,420);
  fx.spawnShockwave(p.x,p.y,'#8fffee',59,.19);
  sfx.playRune(8,p.x);
}

/** One payout per manual Bank Shot. No ammo, pierce, currency or further reflections. */
export function payInterest(sim: GameSimulation, lead: Projectile, weaponDmg: number) {
  if (!eligible(sim) || !lead.reflected || !rpg.hasSkill('k10') || !rpg.hasSkill('v10')) return;
  const p = sim.player;
  const direction = lead.vx || lead.vy ? Math.atan2(lead.vy, lead.vx)
    : Math.atan2(lead.y - p.y, lead.x - p.x);
  const speed = Math.max(510, Math.min(780, Math.hypot(lead.vx, lead.vy)));
  const color = '#ffce77';
  for (const sign of [-1, 1]) {
    const angle = direction + sign * .27;
    sim.projectiles.push({
      x: lead.x, y: lead.y, vx: speed * Math.cos(angle), vy: speed * Math.sin(angle),
      r: 7, dmg: weaponDmg * .5, life: .8, bounces: 0, fromPlayer: true,
      kind: 'pellet', signature: 'interest', color,
    });
  }
  credit(sim, 'interest', p.x, p.y + 84);
  fx.spawnParticles(lead.x, lead.y, 7, color, 150, 2.8, 220, false, direction, 1.4);
  sfx.playGem(lead.x);
}
