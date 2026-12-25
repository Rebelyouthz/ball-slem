import { rushPin } from '../RushPin';
import { saveStore } from '../../rpg/SaveStore';
import { escapeHtml } from '../Icons';
import { lang, tr } from '../../i18n';
import { localRecord, localSprint, ranked, forget, leaderboard, pending, retry, type Board, type Score, type Sprint } from '../../race/Online';
import { week, opens } from '../../race/Rules';
import { num } from '../html';
import { art } from '../Art';
import { Screen } from '../Screen';
import { sfx } from '../../audio/AudioEngine';

const btn=(key:string,name:string,go=false)=>`<button class="btn ${go?'btn--go':''}" data-nav="${key}" data-act="${key}">${name}</button>`;
function remaining(end:number){
  const m=Math.max(0,Math.ceil((end-Date.now())/60000));
  return m>=1440 ? tr`${Math.floor(m/1440)} d ${Math.floor(m/60)%24} h kvar`
    : tr`${Math.floor(m/60)} h ${m%60} min kvar`;
}
function standing(t:Score){
  return t.tied ? tr`Delad #${t.place}` : '#'+t.place;
}
function rows(list:Score[],me?:Score|null){
  return list.map(t=>{
    const mine=t.mine??(me?.alias===t.alias && me.metres===t.metres);
    return `<li class="${mine?'mine':''}" data-place="${t.place}" ${mine?'aria-current="true"':''}><span>${standing(t)}</span><b>${escapeHtml(t.alias)}</b><strong>${num(t.metres)} m</strong></li>`;
  }).join('');
}
export class Hunt extends Screen {
  readonly opaque = true;
  private board?:Board;
  private notice='';
  private busy=false;
  private confirm=false;
  private visit=0;
  private near=false;
  private moved=false;

  focus(){this.moved=true}
  tab(dir:1|-1){
    const list=this.el.querySelector('ol');
    if(!list || list.scrollHeight<=list.clientHeight)return;
    list.scrollIntoView({block:'nearest'});
    list.scrollTop+=dir*Math.round(list.clientHeight*.85);
  }
  private lastMinute=0;
  private refreshed?:number;

  update(){
    if(!this.board || this.busy)return;
    const {ends,season}=this.board;
    if(Date.now()>=ends && this.refreshed!==season){
      this.refreshed=season;
      void this.load();
      return;
    }
    const now=Math.floor(Date.now()/60000);
    if(now===this.lastMinute)return;
    this.lastMinute=now;
    const timer=this.el.querySelector('[data-time]');
    if(timer)timer.textContent=remaining(ends);
    const warning=this.el.querySelector<HTMLElement>('[data-cutoff]');
    if(warning)warning.hidden=ends-Date.now()>1200000;
  }

  async load(){
    const visit=++this.visit;
    this.notice=tr`Hämtar veckans rekord…`;
    this.near=this.confirm=this.busy=false;
    this.board=undefined;
    this.repaint();
    this.moved=false;
    try {
      const b=await leaderboard();
      if(this.visit!==visit)return;
      this.board=b;this.notice='';
    }catch{if(this.visit===visit)this.notice=tr`Listan är offline. Prova träning eller hämta igen.`}
    if(this.visit!==visit)return;
    const nav=this.host.nav;
    const initial=nav.focused?.dataset.nav==='train' && !this.moved;
    this.repaint();
    if(initial && this.board)nav.focusKey(pending()?'retry':'race');
  }

  startFocus(){return 'train'}
  leave(){this.visit++;this.board=undefined;this.near=false}
  back(){if(!this.busy)this.host.openTitle()}
  paint(){
    const b=this.board, season=b?.season??week(), best=b?.me?.metres??0;
    const end=b?.ends??opens(season+1);
    const reset=new Intl.DateTimeFormat(lang==='en'?'en-US':'sv-SE',{weekday:'short',hour:'numeric',minute:'2-digit',timeZoneName:'short'}).format(end);
    const rank=b?.me?standing(b.me)+' · '+escapeHtml(b.me.alias):tr`Oplacerad`;
    const goal=b?.rival?tr`${num(b.rival.metres-best+1)} m till att slå ${escapeHtml(b.rival.alias)}`
      :b?.me?.place===1 ? (b.me.tied?tr`En meter till ger dig ensam ledning.`:tr`Du leder veckans jakt.`)
      :tr`Längst ner vinner. Lika djup ger delad plats.`;
    this.el.innerHTML=`
    <div class="hunt plate plate--riveted scroll">
      <header>${art('medal_gold')}<div><small>${tr`VECKANS SCHAKT`} · <span data-time>${remaining(end)}</span></small><h1>${tr`Djupjakten`}</h1><time datetime="${new Date(end).toISOString()}">${tr`Ny vecka ${reset}`}</time></div>
        ${btn('back',tr`Tillbaka`)}</header>
      <div class="hunt-grid"><section>
        <div class="hunt-record"><b>${num(best)} m</b><strong>${rank}</strong></div>
        <p class="hunt-goal">${goal}</p>
        ${b?`<p data-cutoff ${end-Date.now()>1200000?'hidden':''}>${tr`Avsluta före veckoskiftet för att rankas. Redan avslutade dyk kan skickas i 15 minuter till.`}</p>`:''}
        <div class="hunt-actions">${this.busy?tr`Vänta…`:pending()?btn('retry',tr`Skicka igen`,true):b?btn('race',tr`Tävla`,true):btn('reload',tr`Hämta igen`)}
        ${this.busy?'':btn('train',tr`Träna · ${num(localRecord(season))} m`)}</div>
        <p>${tr`Styr genom luckorna. Ner krossar glas. Dasha genom röda sågar. Grönt läker och laddar dash.`}</p>
        <small>${tr`20 min per försök. Din utrustning och sparfil stannar hemma. Vid tävling skickas rörelser för kontroll. Ditt slumpnamn, djup och plats visas offentligt. Identiteten finns bara i denna webbläsare.`}</small>
        ${b?.me&&!this.busy?rushPin():''}
        ${b?.me&&!this.busy?btn('forget',this.confirm?tr`Bekräfta borttagning`:tr`Radera mina resultat`):''}
      </section><section class="hunt-board">
        ${b?.near?.length?`<div class="hunt-tabs">
          <button data-nav="top" data-act="top" aria-pressed="${!this.near}">${tr`Topp 100`}</button>
          <button data-nav="near" data-act="near" aria-pressed="${this.near}">${tr`Nära mig`}</button>
        </div>`:`<h2>${tr`Topp 100`}</h2>`}
        <p role="status">${this.notice}</p>
        ${b&&!b.top.length?`<div class="hunt-empty">${art('record')}<p>${tr`Veckans första plats är ledig.`}</p></div>`:''}
        <ol class="scroll" tabindex="0">${rows((this.near?b?.near:b?.top)??[],b?.me)}</ol>
      </section></div></div>`;
  }
  async act(action:string){
    if(this.busy)return;
    if((action==='near' || action==='top') && this.board?.near?.length){
      this.near=action==='near';
      for(const button of this.el.querySelectorAll<HTMLElement>('.hunt-tabs button')){
        button.setAttribute('aria-pressed',String(button.dataset.act===action));
      }
      const list=this.el.querySelector('ol')!;
      list.innerHTML=rows(this.near?this.board.near:this.board.top,this.board.me);
      list.scrollTop=0;
      return;
    }
    if(action==='back')return this.back();
    if(action==='reload')return this.load();
    if(action==='train')return this.host.startSprint(localSprint(this.board?.season));
    if(action==='forget'&&!this.confirm){this.confirm=true;this.repaint();return}
    const visit=this.visit;
    this.busy=true;this.repaint();sfx.init();
    try {
      if(action==='race'&&this.board){
        const s=await ranked(this.board,saveStore.data.settings.showRivals!==false);
        if(visit===this.visit)this.host.startSprint(s);
        return;
      }
      if(action==='forget')await forget();
      if(action==='retry')await retry();
      if(visit===this.visit)void this.load();
    } catch {
      this.busy=false;
      this.notice=tr`Kunde inte ansluta eller försöket har gått ut. Försök igen.`;
      if(visit===this.visit)this.repaint();
    }
  }
}

export function raceMessage(s:Sprint):string {
  switch(s.status){
    case 'training':return tr`Träning · personbästa ${num(localRecord(s.state.seed))} m`;
    case 'verified':return tr`Verifierat`;
    case 'retry':return tr`Väntar på nät. Välj Skicka igen i Djupjakten.`;
    case 'invalid':return tr`Ej verifierat. Kontrollera veckoskiftet och spelversionen.`;
    case 'waiting':return tr`Kontrollerar dyket…`;
    default:return s.ticket?.alias??'';
  }
}
