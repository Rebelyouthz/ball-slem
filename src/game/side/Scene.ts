import { shipping, pullCargo } from './Freight';
import { sceneFoley } from '../../audio/SceneFoley';
import { sfx } from '../../audio/AudioEngine';
import { W } from '../../core/Constants';
import { fx } from '../../core/ParticlePool';
import { tr } from '../../i18n';
import { chosen, letters } from '../../rpg/Letters';
import { completeScene, scenesPlayed, directorGoal, sceneFinished, sceneIds, scenes, type Scene } from '../../rpg/Scenes';
import { radio } from '../../rpg/Story';
import type { GameSimulation } from '../GameSimulation';
import type { Tunnel } from './Tunnel';
export const BOOT_FLIGHT = .78;
export const ROOT_DROP = .32;
export const BEAT=1.25;
export const NEAR=.13;

export interface SceneRun {
  id: Scene; pick: number; pads:number[]; hits:number[]; struck:number[]; done:boolean;
  echo?: { x: number; dir: number; left?: number };
  haul?:{index:number; start:number; x:number; y:number};
  grounded:boolean; clock:number; still:number; last:number; finishedAt:number;
}

export function startScene(id:Scene):SceneRun {
  const pick=chosen(id)?.pick??0;
  const pads=id==='tale_weight'?[406,696,986]:id==='tale_echo'?(pick?[652]:[426,808]):[];
  radio(letters[id].who,scenes[id].tips[pick],6);
  return {id,pick,pads,hits:[],struck:[],done:false,grounded:true,clock:0,still:0,last:-1,finishedAt:0};
}

function solved(sim:GameSimulation,s:SceneRun) {
  const first=!sceneFinished(s.id);
  const reply=completeScene(s.id,s.pick);
  s.done=true;
  s.finishedAt=s.clock;
  const p=sim.player;
  sfx.playSkillUnlock();
  fx.spawnParticles(p.x,p.y,25,scenes[s.id].color,210,4,410);
  p.mood=s.id==='tale_echo' && s.pick?'doze':'triumph';
  p.moodTimer=1.6;
  if (reply) {
    radio(letters[s.id].who,reply,6);
    const completed=scenesPlayed();
    sim.mail=!first ? tr`Scenen är klar · Brev från Randen` :
      completed===sceneIds.length ? tr`Guldrulle · +1 profilpoäng` :
      completed===directorGoal ? tr`Ny ram · Regissören · +1 profilpoäng` : tr`Ny scen · +1 profilpoäng`;
  }
}

/** The first full beat belongs to the one who chose to start. */
export function myBeat(s:SceneRun,beat:number) {
  return beat>0 && beat%2!==s.pick;
}
export function answerBeat(sim:GameSimulation,s:SceneRun) {
  const beat=Math.round(s.clock/BEAT);
  if (s.done || !myBeat(s,beat) || beat===s.last || Math.abs(s.clock-beat*BEAT)>NEAR) return false;
  s.last=beat;
  s.hits.push(beat);
  sfx.playRune(7,sim.player.x);
  return true;
}

export function playScene(sim:GameSimulation,t:Tunnel,dt:number) {
  const s=t.scene!;
  const prev=s.clock;
  s.clock+=dt;
  const p=sim.player;
  if (s.id==='tale_weight') {
    // A landing starts the drop. The sound belongs to impact, even on the last pad.
    for (const i of s.hits) {
      const touch=s.struck[i]+ROOT_DROP;
      if (prev<touch && s.clock>=touch) {
        const x=s.pads[i]-t.gone;
        if(s.pick) sfx.playRune(i*3,x,.75);
        else sfx.playSquish(.7,.5,x);
      }
    }
    if(s.done && !s.pick && prev<s.finishedAt+1.1 && s.clock>=s.finishedAt+1.1) sfx.react('doze',p.x);
  }
  if (s.done) {
    // The shipping room only books the parcel. The hand-off happens back in the village.
    if(s.id!=='tale_parcel')sceneFoley(s.id,s.pick,s.finishedAt,prev,s.clock);
    // Props stay where the ice responded, even as the camera slides in either direction.
    if (s.echo && s.pick && s.echo.left === undefined) {
      if (!p.onGround || Math.abs(p.x + t.gone - s.echo.x) > p.r) {
        s.echo.left = s.clock;
        if (p.mood === 'doze') {
          p.mood = 'wow';
          p.moodTimer = .42;
        }
      } else {
        p.mood = 'doze';
        p.moodTimer = .25;
      }
    }
    if (s.echo && !s.pick && prev < s.finishedAt + BOOT_FLIGHT && s.clock >= s.finishedAt + BOOT_FLIGHT) {
      sfx.playSquish(1.13,.14,s.echo.x - t.gone + s.echo.dir * 72);
    }
    return;
  }
  if (shipping(s)) {
    if (pullCargo(sim,t)) solved(sim,s);
    return;
  }
  if (s.id==='tale_answer') {
    const beat=Math.floor(s.clock/BEAT);
    if (beat>Math.floor(prev/BEAT) && !myBeat(s,beat)) {
      sfx.playRune(3,p.x+90);
      if (s.hits.length>=2) solved(sim,s);
    }
    return;
  }
  const landed=p.onGround && !s.grounded;
  s.grounded=p.onGround;
  const x=p.x+t.gone;
  const nap=s.id==='tale_echo' && s.pick===1;
  const index=s.pads.findIndex(at=>Math.abs(x-at)<(nap?130:88));
  if (!p.onGround || index<0 || Math.abs(t.floor-p.y-p.r)>5) {
    s.still=0;
    return;
  }
  if (nap) {
    s.still=Math.abs(p.vx)<8?s.still+dt:0;
    if (s.still<1.6) return;
  } else if (!landed) return;
  if (s.hits.includes(index)) return;
  s.hits.push(index);
  s.struck[index]=s.clock;
  const color=scenes[s.id].color;
  fx.spawnShockwave(p.x,t.floor,color,92,.35);
  const pad=s.pads[index]-t.gone;
  const counter=s.id==='tale_weight'?pad+(pad<W/2?100:-100):p.x;
  fx.spawnText(counter,t.floor-70,`${s.hits.length}/${s.pads.length}`,color,21);
  if (s.id!=='tale_weight') sfx.playRune(index*3,p.x);
  if (s.hits.length===s.pads.length) {
    if (s.id === 'tale_echo') {
      s.echo = { x: nap ? x : s.pads[index], dir: x > s.pads[index] ? -1 : 1 };
      if (!nap) sfx.react('sick',p.x);
    }
    solved(sim,s);
  }
}
