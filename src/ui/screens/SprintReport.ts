import { rushPin } from '../RushPin';
import { ending, lastLedge } from '../../race/AfterDive';
import { type Board, type Sprint } from '../../race/Online';
import { metres } from '../../race/Rules';
import { tr } from '../../i18n';
import { profilePortrait } from '../Portraits';
import { num } from '../html';
import { escapeHtml } from '../Icons';
import { raceMessage } from './Hunt';

function debrief(s:Sprint){
  switch(ending(s.state)){
    case 'saw':return {face:'crosseyed',line:tr`Sågen fick vårdnaden om båda halvorna. Dasha genom de röda bladen.`} as const;
    case 'start':return {face:'dazed',line:tr`Taket kom ner för att hälsa. Styr höger mot första luckan.`} as const;
    case 'ceiling':{
      const ledge=lastLedge(s.state);
      if(ledge==='left')return {face:'wince',line:tr`Nu ryms du i ett kuvert. Luckan på sista avsatsen var till vänster.`} as const;
      if(ledge==='right')return {face:'wince',line:tr`Nu ryms du i ett kuvert. Luckan på sista avsatsen var till höger.`} as const;
      if(!ledge)return {face:'shock',line:tr`Taket hälsar. Spara hoppen till när du har mer plats.`} as const;
      return {face:'wince',line:tr`Nu ryms du i ett kuvert. Håll ner för att krossa glas och hinna undan taket.`} as const;
    }
    case 'time':return {face:'triumph',line:tr`20 minuter. Du överlevde hela skiftet.`} as const;
    default:return {face:'curious',line:''} as const;
  }
}

export function sprintReport(race:Sprint,paused:boolean){
  const depth=metres(race.state);
  const best=race.ticket || paused ? race.best : Math.max(race.best,depth);
  const next=race.target;
  const gap=next ? next.metres-depth : 0;
  const {face,line}=debrief(race);
  return `<section class="hunt sprint-end plate plate--riveted scroll">
    <header><img class="art" src="${profilePortrait(face,false)}" alt="">
      <div><small>${race.ticket?tr`Djupjakten`:tr`Träning`}</small><h1>${num(depth)} m</h1></div>
      <div class="sprint-stats">
        <span>${tr`Rekord`} <b data-record>${num(best)} m</b></span>
        <span>${tr`Bästa kedja`} <b>×${race.state.maxChain}</b></span>
        ${race.passed ? `<span>${tr`Passerade djup`} <b>${race.passed}</b></span>` : ''}
      </div>
    </header>
    ${line?`<p class="sprint-cause">${line}</p>`:''}
    <p data-target ${next?'':'hidden'}>${next ? escapeHtml(next.alias)+' · '+(gap===0?tr`Lika · 1 m förbi`:tr`${gap} m till lika`):''}</p>
    <div data-pin hidden></div>
    <p role="status">${raceMessage(race)}</p>
    <footer class="hunt-actions">
      ${paused?`<button class="btn btn--go" data-act="resume" data-nav="resume">${tr`Fortsätt`}</button>`:
        `<button class="btn btn--go" data-act="rematch" data-nav="rematch">${tr`Dyk igen`}</button>`}
      <button class="btn" data-act="hunt" data-nav="home">${paused?tr`Avsluta och spara`:tr`Topplista`}</button>
      ${paused?'':`<button class="btn" data-act="exit-hunt" data-nav="exit-hunt">${tr`Startmeny`}</button>`}
    </footer>
  </section>`;
}

export function verifiedReport(root:HTMLElement,race:Sprint,b:Board|null){
  const status=root.querySelector('[role=status]');
  if(!status)return;
  status.textContent=raceMessage(race);
  if(!b?.me || race.status!=='verified')return;
  const me=b.me;
  if(me.metres>race.best){
    const pin=root.querySelector<HTMLElement>('[data-pin]')!;
    pin.innerHTML=rushPin();
    pin.hidden=false;
  }
  status.textContent+=' · '+(me.tied?tr`Delad #${me.place}`:'#'+me.place)+' · '+me.alias;
  root.querySelector('[data-record]')!.textContent=num(me.metres)+' m';
  const next=root.querySelector<HTMLElement>('[data-target]')!;
  if(b.rival && race.upcoming){
    next.hidden=false;
    next.textContent=tr`${num(b.rival.metres-me.metres+1)} m till att slå ${b.rival.alias}`;
  }else next.hidden=true;
}
