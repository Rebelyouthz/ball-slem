import { sideRecording } from '../../audio/StoryVoices';
import { sfx } from '../../audio/AudioEngine';
import { fx } from '../../core/ParticlePool';
import { tr } from '../../i18n';
import { chosen, letters } from '../../rpg/Letters';
import { saveStore } from '../../rpg/SaveStore';
import { buildingDef } from '../../rpg/Settlement';
import type { GameSimulation } from '../GameSimulation';
import { TRICKS } from '../Tricks';
import type { Home } from './Home';
import { BOARD_X, CRATE_X, HOUSES, TANK_X } from './Layout';

export const jobs={
  tale_light:tr`Hoppa vid tanken för att fånga lampan. Hoppa igen vid lådan bredvid hissen för att skruva i den.`,
  tale_party:tr`Hoppa vid tre olika hus och sedan vid anslagstavlan. Du bestämmer ordningen.`,
};
export type VillageJob=keyof typeof jobs;
export const isJob=(id:string):id is VillageJob=>id==='tale_light'||id==='tale_party';

export function schedule(id:VillageJob) {
  if(!isJob(id)||!chosen(id))return;
  const s=saveStore.data.story.stage??={};
  if (s.job===id) delete s.job;
  else {
    s.job=id;
    if(id==='tale_light') s.bulb=false;
    else s.lit=[];
  }
  saveStore.save();
}

export function lights() {
  const built=HOUSES.filter(h=>saveStore.getBuildingLevel(h.id)>0);
  return built.length>=3 ? built : HOUSES;
}
export function targets():{x:number;name:string;house?:import('../../rpg/Settlement').BuildingId}[] {
  const s=saveStore.data.story.stage;
  if (!s?.job)return [];
  if (s.job==='tale_light') return [{x:s.bulb?CRATE_X:TANK_X,name:s.bulb?tr`Vid hissen`:tr`Vid tanken`}];
  if ((s.lit?.length??0)>=3) return [{x:BOARD_X,name:tr`Vid tavlan`}];
  return lights().filter(o=>!s.lit?.includes(o.id)).map(o=>({x:o.x,name:buildingDef(o.id).name,house:o.id}));
}

export function homeJump(sim:GameSimulation,h:Home) {
  const d=saveStore.data,s=d.story.stage;
  if(!s?.job || !chosen(s.job))return;
  const p=sim.player;
  const at=targets().find(o=>Math.abs(p.x-h.left-o.x)<86);
  if(!at)return;
  const id=s.job;
  let finish=false;
  if(id==='tale_light'){
    if(!s.bulb) {
      s.bulb=true;
      fx.spawnText(p.x,p.y-48,tr`En lampa i min dödsattest?!`,'#ffec92',19);
      sfx.playRune(2,p.x);
    } else {
      s.lamp=true;
      delete s.bulb;
      finish=true;
    }
  } else if(at.house) {
    (s.lit??=[]).push(at.house);
    sfx.playRune(s.lit.length*2,p.x);
    fx.spawnText(p.x,p.y-40,`${s.lit.length}/3`,'#ffcd94',24);
  } else {
    const best=TRICKS.filter(t=>d.tricks[t.id]>0).sort((a,b)=>d.tricks[b.id]-d.tricks[a.id])[0]??TRICKS[0];
    sim.tricks.encore(best,p.facing);
    s.encore=best.id;
    h.cakeAt=h.awake;
    finish=true;
    sfx.playTrick(best.tier,true,p.x);
    fx.spawnText(p.x,p.y-40,best.name,'#ff9da4',24);
  }
  fx.spawnParticles(p.x,p.y,18,'#ffca73',220,4,270);
  if (finish) {
    const path=chosen(id)!;
    d.story.decisions![id].progress=path.target;
    delete s.job;
    const pick=path.pick;
    const who = letters[id].who;
    const clip = sideRecording([who, path.reply]);
    h.say = { overhead: true, who, text: path.reply, t: 0, dur: Math.max(6, (clip?.seconds ?? 0) + 1) };
    if (clip) void sfx.speak(clip.name);
    p.mood=pick?'stars':'whee';p.moodTimer=1.6;
    sfx.playSkillUnlock();
    fx.spawnShockwave(p.x,p.y,'#ffda88',128,.36);
  }
  saveStore.save();
}
