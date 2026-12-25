import { tr } from '../i18n';
import { spirit } from '../rendering/Spirits';
import { spiritColors } from '../game/dive/GhostTrain';
import { greeted,nightOpen,nightShift,shadowIndex,welcomed } from '../rpg/NightShift';
import { icon } from './Icons';

const pictures:string[]=[];
export function workerPicture(index:number) {
  if(!pictures[index]) {
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=148;
    const c=canvas.getContext('2d')!;
    c.translate(74,92);c.scale(4.4,4.4);
    spirit(c,index,.54);
    pictures[index]=canvas.toDataURL();
  }
  return pictures[index];
}

export function workerIcon(index:number) {
  return `<img class="art" alt="" src="${workerPicture(index)}">`;
}

export function nightBook() {
  const count=welcomed();
  const ready=count===nightShift.length;
  const tip=!nightOpen() ? tr`Träffa en fiende med Spöktåget för att få hem de tre spökena.` :
    ready ? tr`Välj vem som följer dig i byn. Välj igen för att gå ensam.` :
    tr`Hoppa under varje spöklykta i byn eller fäst linan i den. Hälsa på alla tre för att få sällskap.`;
  return `<details class="pins night-book">
    <summary data-nav="night">${tr`Nattskiftet`} · ${count}/3</summary>
    <p>${tip}</p><div>
    ${nightShift.map((r,i)=>{
      const met=greeted(r.id);
      const content=`<img alt="" src="${workerPicture(i)}"><span><b>${r.name}${shadowIndex()===i?' ★':''}</b>
        <small>${met?'✓':icon('lock')} ${r.place}</small>
        ${met?`<q>${r.lines[0]}</q>`:''}</span>`;
      return ready ? `<button type="button" class="night-card" style="--ink:${spiritColors[i]}" data-act="shadow" data-nav="shadow-${r.id}" data-arg="${r.id}" aria-pressed="${shadowIndex()===i}">${content}</button>` :
        `<div class="night-card" style="--ink:${spiritColors[i]}">${content}</div>`;
    }).join('')}</div>
  </details>`;
}
