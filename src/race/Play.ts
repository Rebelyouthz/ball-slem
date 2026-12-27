import { chunks } from '../game/dive/Chunks';
import { projectLedges } from './Ledges';
import { backSplats } from '../core/BackSplats';
import { slime } from '../core/SlimeDrops';
import { jumpStrands, landSplash, loseSlime, sprayAround, sprayDown } from '../game/dive/Slime';
import { ending } from './AfterDive';
import { overtake } from './Rivals';
import { settleSquash } from '../game/dive/Body';
import { sfx } from '../audio/AudioEngine';
import { fx } from '../core/ParticlePool';
import { input } from '../input/InputManager';
import { tr } from '../i18n';
import { cam } from '../rendering/Camera2D';
import { rpg } from '../rpg/Progression';
import type { GameSimulation } from '../game/GameSimulation';
import { burstApart } from '../game/dive/Burst';
import { impulseSquish, feel } from '../game/dive/Moves';
import { advance, BOUNCE, BURST, CLEAN, HEAL, HIT, LEAP, metres, SMASH } from './Rules';
import { finish } from './Online';

export function stepSprint(sim:GameSimulation,dt:number):void {
  const race=sim.race!, r=race.state, p=sim.player;
  const axis=Math.round(Math.max(-1,Math.min(1,input.moveX))*15)+15;
  const cmd=axis | (input.consumePress('jump')?32:0) | (input.consumePress('dash')?64:0)
    | ((input.consumePress('slam') || input.moveY>.65)?128:0);
  if(cmd!==race.previous){
    race.commands.push(r.step+1,cmd);race.previous=cmd;
  }
  const takeOff=p.groundPlat;
  const fallSpeed=r.vy;
  const before=metres(r);
  const old=r.cam;
  const event=advance(r,cmd);
  sim.depth=metres(r);
  sim.scrolled=r.cam-old;
  sim.scrollSpeed=sim.scrolled/dt;
  slime.scroll(sim.scrolled);
  chunks.scroll(sim.scrolled);
  backSplats.scroll(sim.scrolled);
  fx.scrollAll(sim.scrolled);
  for(const stain of sim.wallDecals)stain.y-=sim.scrolled;
  p.groundPlat=projectLedges(r,sim.platforms);
  sim.travel=r.cam;
  sim.stepTime=dt;
  sim.zoneIdx=Math.floor(sim.depth/100)%10;
  sim.combo=r.chain;
  sim.maxCombo=r.maxChain;
  Object.assign(p,{x:r.x,y:r.y-r.cam,vx:r.vx,vy:r.vy,onGround:r.ground,facing:r.dir,
    dashTimer:r.dash/120,dashCdTimer:r.cool/120,meteorSlamActive:r.smash,invulnTimer:r.hurt/120});
  p.moodTimer=Math.max(0,p.moodTimer-dt);
  if(!p.moodTimer)p.mood=null;
  rpg.hp=r.hp;
  rpg.plasma=100*(1-r.cool/85);
  if(event&LEAP)jumpStrands(sim,takeOff);
  if((event&BOUNCE) && p.groundPlat){
    const force=Math.min(1.25,Math.max(.25,fallSpeed/850));
    landSplash(sim,p.groundPlat,p.groundPlat.y,force);
  }
  if(event&SMASH)sprayDown(sim,10,350);
  if(event&HIT)sprayAround(sim,12,230,3);
  loseSlime(sim,dt);
  if(event&LEAP) {sfx.playJump(1,p.x);impulseSquish(sim,.72,1.35)}
  if(event&BURST) {sfx.playDash(p.x);feel(sim,'fierce',.23)}
  if(event&BOUNCE) {sfx.playSquish(.95,.26,p.x);impulseSquish(sim,1.42,.65)}
  if(event&HIT) {sfx.playGearBite(p.x);cam.addTrauma(.37);feel(sim,'dizzy',.6)}
  if(event&SMASH) {sfx.playCrystalBreak(p.x);fx.spawnGibs(p.x,p.y,8,'#75e4ff','#edfeff')}
  if(event&HEAL) {sfx.playGem(p.x);fx.spawnShockwave(p.x,p.y,'#61ffc8',65);feel(sim,'yum',.5)}
  if(event&CLEAN) {
    sfx.playTrick(1,r.chain%3===0,p.x);
    fx.spawnText(p.x,p.y-48,r.chain%3===0?tr`Dash redo`:'×'+r.chain,'#66ffca',18);
    feel(sim,'cocky',.46);
  }
  const marker=race.target?.metres??race.best;
  const passed=overtake(race,sim.depth);
  const ahead=marker && before<=marker && sim.depth>marker;
  if (ahead) {
    sim.passedBestRecordThisRun=true;
    if (!(event&HIT)) feel(sim,'cheeky',.8);
    sfx.playComboMilestone(2);
    fx.spawnText(p.x,p.y-58,passed ? tr`Förbi ${passed.alias}` : tr`Förbi med 1 m`,'#ffde72',19);
  }
  settleSquash(p,dt);
  if(r.end){
    sim.mode='gameover';sfx.isPlaying=false;
    void finish(race);
    const cause=ending(r);
    burstApart(sim,cause==='saw'?'saw':cause==='time'?'pop':'pancake');
  }
}
