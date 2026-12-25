import { saveStore } from '../../rpg/SaveStore';
import { tr } from '../../i18n';
import { localRecord, localSprint, ranked, forget, leaderboard, pending, retry, type Board, type Sprint } from '../../race/Online';
import { week, opens } from '../../race/Rules';
import { num } from '../html';
import { art } from '../Art';
import { Screen } from '../Screen';
import { sfx } from '../../audio/AudioEngine';

const btn=(key:string,name:string,go=false)=>`<button class="btn ${go?'btn--go':''}" data-nav="${key}" data-act="${key}">${name}</button>`;
export class Hunt extends Screen {
  readonly opaque = true;
  private board?:Board;
  private notice='';
  private busy=false;
  private confirm=false;
  private visit=0;

  async load(){
    const visit=++this.visit;
    this.notice=tr`Hämtar veckans rekord…`;
    this.confirm=this.busy=false;
    this.board=undefined;
    this.repaint();
    try {
      const b=await leaderboard();
      if(this.visit!==visit)return;
      this.board=b;this.notice='';
    }catch{if(this.visit===visit)this.notice=tr`Listan är offline. Prova träning eller hämta igen.`}
    if(this.visit===visit)this.repaint();
  }

  startFocus(){return 'train'}
  leave(){this.visit++}
  back(){if(!this.busy)this.host.openTitle()}
  paint(){
    const b=this.board, season=b?.season??week(), best=b?.me?.metres??0;
    const left=Math.max(0,Math.ceil((opens(season+1)-Date.now())/3600000));
    const rank=b?.me?'#'+b.me.place+' · '+b.me.alias:tr`Oplacerad`;
    this.el.innerHTML=`
    <div class="hunt plate plate--riveted scroll">
      <header>${art('medal_gold')}<div><small>${tr`VECKANS SCHAKT`} · ${left} h</small><h1>${tr`Djupjakten`}</h1></div>
        ${btn('back',tr`Tillbaka`)}</header>
      <div class="hunt-grid"><section>
        <div class="hunt-record"><b>${num(best)} m</b><strong>${rank}</strong></div>
        <p>${b?.rival?tr`${num(b.rival.metres-best+1)} m till att slå ${b.rival.alias}`:tr`Längst ner vinner. Lika djup ger delad plats.`}</p>
        <div class="hunt-actions">${this.busy?tr`Vänta…`:pending()?btn('retry',tr`Skicka igen`,true):b?btn('race',tr`Tävla`,true):btn('reload',tr`Hämta igen`)}
        ${this.busy?'':btn('train',tr`Träna · ${num(localRecord(season))} m`)}</div>
        <p>${tr`Styr genom luckorna. Ner krossar glas. Dasha genom röda sågar. Grönt läker och laddar dash.`}</p>
        <small>${tr`20 min per försök. Din utrustning och sparfil stannar hemma. Vid tävling skickas rörelser för kontroll. Ditt slumpnamn, djup och plats visas offentligt. Identiteten finns bara i denna webbläsare.`}</small>
        ${b?.me&&!this.busy?btn('forget',this.confirm?tr`Bekräfta borttagning`:tr`Radera mina resultat`):''}
      </section><section><h2>${tr`Topp 100`}</h2><p role="status">${this.notice}</p>
        ${b&&!b.top.length?`<p>${tr`Veckans första plats är ledig.`}</p>`:''}
        <ol class="scroll" tabindex="0">${(b?.top??[]).map(t=>`<li class="${b?.me?.alias===t.alias?'mine':''}"><span>#${t.place}</span><b>${t.alias}</b><strong>${num(t.metres)} m</strong></li>`).join('')}</ol>
      </section></div></div>`;
  }
  async act(action:string){
    if(this.busy)return;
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
