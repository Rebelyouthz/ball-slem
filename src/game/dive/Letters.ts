import { homeJump } from '../home/Festival';
import { countGoal } from '../../rpg/Profile';
import { bus } from '../../core/EventBus';
import { tr } from '../../i18n';
import { advanceLetters, letters } from '../../rpg/Letters';
import { PEOPLE } from '../../rpg/catalog/Story';
import type { GameSimulation } from '../GameSimulation';

export function post(sim:GameSimulation, event:Parameters<typeof advanceLetters>[0]) {
  if (sim.home && event==='jump') {
    countGoal('homeJump');
    homeJump(sim,sim.home);
  }
  if (sim.home || sim.isDailyRun || sim.race || sim.checkpointPhase==='lab_intro') return;
  if (countGoal(event)) {
    sim.mail=tr`Nytt dagsmärke i Arkivet`;
    bus.emit('comms:show',{speaker:'Vex', avatar:'VX', text:sim.mail, dur:4, tone:'vex'});
  }
  advanceLetters(event,(id,path)=>{
    const from = PEOPLE[letters[id].who];
    bus.emit('comms:show',{who:letters[id].who, speaker:from.name, avatar:from.name.slice(0,2), text:path.reply, dur:6});
    sim.mail = tr`Nytt brev i Uppdrag`;
  });
}
