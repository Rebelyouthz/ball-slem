import { CENTER, KnockDrill } from '../../game/KnockDrill';
import { vexRadius } from '../../rendering/vex/gel';
import { artUrl } from '../../assets/artFiles';
import { sfx } from '../../audio/AudioEngine';
import { StuntDrill } from '../../game/StuntDrill';
import { tr } from '../../i18n';
import { input } from '../../input/InputManager';
import { buttonArt, keyNames } from '../GelKey';
import { icon } from '../Icons';
import { KeyFeedback } from '../KeyFeedback';
import { StuntStage } from '../StuntStage';

const practiceLabels = {
  bank: tr`Vallskott`, knock: tr`Störningsjouren`, train: tr`Spöktåget`, double: tr`Lina + parering`,
};
export function practiceFor(target?:string) {
  const id = target === 'bank' || target === 'knock' || target === 'train' ? target : 'double';
  return { id, label: practiceLabels[id] };
}

const keys = ['grapple','chrono','jump'] as const;
type Key = typeof keys[number];
const lesson={
  knock:[tr`Invänta skalbaggen`,tr`Håll in Hopp när markeringen blir gul.`],
  knockNow:[tr`Håll in Hopp nu!`,tr`Sikta på undersidan av plankan.`],
  reach:[tr`Upp med händerna!`,tr`Håll kvar tills du får grepp.`],
  shortHop:[tr`För kort hopp`,tr`Håll in Hopp längre för att nå plankan.`],
  wide:[tr`Fel granne`,tr`Nästa gång ska skalbaggen stå mellan strecken.`],
  flipped:[tr`Störningsjouren`,tr`Grannen har vänt på dygnet. Släpp för att falla.`],
  bank:[tr`Sparka ifrån!`,tr`Tryck på Hopp. Parera när de turkosa pilarna syns.`],
  approach:[tr`Vänta på pilarna`,tr`Parera innan du landar.`],
  returnShot:[tr`Parera nu!`,tr`Skicka tillbaka skottet till fladdermusen.`],
  bankEarly:[tr`För tidigt`,tr`Hoppa igen. Vänta tills skottet har pilar.`],
  bankMiss:[tr`För sent`,tr`Hoppa igen och parera så fort pilarna syns.`],
  banked:[tr`Vallskott`,tr`Fladdermusen fick sitt skott tillbaka. Utan kvitto.`],
  rope:[tr`Håll in Lina`,tr`Släpp när linan blir gyllene.`],
  train:[tr`Håll in Lina · 2/3`,tr`Hämta sista spöket. Släpp på guld nära en fiende.`],
  full:[tr`Alla ombord · 3/3`,tr`Håll kvar tills linan blir gyllene.`],
  express:[tr`Spöktåget!`,tr`I schaktet behöver du tre olika lyktor. Lik ingår inte.`],
  combo:[tr`Håll in Lina`,tr`Parera när skottet får guldmärken. Släpp när linan blir gyllene.`],
  hold:[tr`Håll kvar!`,tr`Vänta på den gyllene linan.`],
  aim:[tr`Vänta på skottet`,tr`Håll kvar linan medan du parerar.`],
  parry:[tr`Parera nu!`,tr`Håll kvar linan.`],
  gold:[tr`Släpp nu!`,tr`Lyft fingret från Lina.`],
  early:[tr`För tidigt`,tr`Vänta på stjärnan innan du släpper.`],
  late:[tr`För sent`,tr`Släpp så fort linan blir gyllene.`],
  missed:[tr`Fin sving!`,tr`Parera skottet innan det når Vex.`],
  rushed:[tr`Fin sving!`,tr`Vänta på guldmärkena innan du parerar.`],
  solo:[tr`Perfekt sving!`,tr`Prova en dubbel med en parering mitt i svingen.`],
  double:[tr`Perfekt dubbel!`,tr`Fri frakt. Ögonen skickas separat.`],
};

export class StuntSchool {
  private d=new StuntDrill(false,true);
  private streak=0;
  private knock?:KnockDrill;
  private stage:StuntStage;
  private buttons={} as Record<Key,HTMLButtonElement>;
  private feedback={} as Record<Key,KeyFeedback>;
  private pointers=new Map<Key,number>();
  private held={grapple:false,chrono:false,jump:false};
  private last?:keyof typeof lesson;
  private device='';
  private tally:HTMLElement;
  private info:HTMLElement;
  private abort=new AbortController();

  constructor(private root:HTMLElement){
    const control=(key:Key)=>`<div class="school-key"><button type="button" class="touch-btn touch-btn--${key}" data-control="${key}" aria-label="${keyNames[key]}">${buttonArt(key,true)}</button><b></b></div>`;
    root.innerHTML=`<header class="lab-bar">
      <button type="button" class="btn btn--icon" data-act="back" data-nav="back" aria-label="${tr`Tillbaka`}">${icon('back')}</button>
      <h1 class="lab-bar__title">${tr`Stuntskola`}</h1><small class="drop-streak"></small>
    </header>
    <main class="drop-room school">
      <div class="drop-field" style="--mine:url('${artUrl('zone-mine')}')"><canvas width="928" height="580"></canvas></div>
      <div class="drop-console">
        <div class="choice">
          <button data-nav="rope" data-act="drill" data-arg="rope">${tr`Lina`}</button>
          <button data-nav="double" data-act="drill" data-arg="double">${practiceLabels.double}</button>
          <button data-nav="bank" data-act="drill" data-arg="bank">${practiceLabels.bank}</button>
          <button data-nav="train" data-act="drill" data-arg="train">${practiceLabels.train}</button>
          <button data-nav="knock" data-act="drill" data-arg="knock">${practiceLabels.knock}</button>
        </div>
        <div class="choice">
          <button data-nav="easySwing" data-act="speed" data-arg="slow">${tr`Lugn takt`}</button>
          <button data-nav="fastSwing" data-act="speed" data-arg="fast">${tr`Spelfart`}</button>
        </div>
        <div class="drop-info" role="status"><b></b><p></p></div>
        <div class="school-keys">${control('chrono')}${control('grapple')}${control('jump')}</div>
        <small>${tr`Övning utan liv, kostnader eller profilpoäng.`}</small>
      </div>
    </main>`;
    this.tally=root.querySelector('.drop-streak')!;
    this.info=root.querySelector('.drop-info')!;
    this.stage=new StuntStage(root.querySelector('canvas')!.getContext('2d')!);
    for(const key of keys){
      const el=root.querySelector<HTMLButtonElement>(`[data-control=${key}]`)!;
      this.buttons[key]=el;
      this.feedback[key]=new KeyFeedback(key,el);
      el.addEventListener('pointerdown',e=>{
        if(e.button!==0 || this.pointers.has(key))return;
        e.preventDefault();
        el.setPointerCapture(e.pointerId);
        this.pointers.set(key,e.pointerId);
        this.change(key,true);
      });
      const up=(e:PointerEvent)=>{
        if(this.pointers.get(key)!==e.pointerId)return;
        this.pointers.delete(key);
        if(e.type==='pointerup')this.change(key,false);
        else this.reset();
      };
      for(const event of ['pointerup','pointercancel','lostpointercapture'] as const)el.addEventListener(event,up);
    }
    window.addEventListener('blur',()=>this.reset(),{signal:this.abort.signal});
    sfx.init();sfx.warmKeycaps();
    this.reset();
  }

  get active(){return this.knock?.active ?? this.d.active;}

  leave(){
    this.abort.abort();
    input.clearPresses();
  }

  choose(arg:string){
    if(this.active)return;
    const speed=arg==='slow' || arg==='fast';
    const knock=speed ? !!this.knock : arg==='knock';
    const bank=speed ? this.d.bank : arg==='bank';
    const combo=speed ? this.d.combo : arg==='double' || bank;
    const train=speed ? this.d.train : arg==='train';
    const slow=arg==='slow' || (arg!=='fast' && this.d.slow);
    if(knock===!!this.knock && combo===this.d.combo && slow===this.d.slow && train===this.d.train && bank===this.d.bank)return;
    this.streak=0;
    this.reset(combo,slow,train,bank,knock);
  }

  private reset(combo=this.d.combo,slow=this.d.slow,train=this.d.train,bank=this.d.bank,knock=!!this.knock){
    this.knock=knock ? new KnockDrill(slow,vexRadius(0)) : undefined;
    this.d=new StuntDrill(combo,slow,train,bank);
    this.pointers.clear();
    for (const key of keys) {
      this.held[key]=false;
      this.feedback[key].reset();
      this.buttons[key].classList.remove('is-down');
    }
    this.buttons.jump.parentElement!.hidden=!bank && !knock;
    this.buttons.grapple.parentElement!.hidden=bank || knock;
    this.buttons.chrono.parentElement!.hidden=!combo;
    this.root.querySelectorAll<HTMLButtonElement>('.school .choice button').forEach(el=>{
      const active=el.dataset.arg===(knock?'knock':bank?'bank':train?'train':combo?'double':'rope') || el.dataset.arg===(slow?'slow':'fast');
      el.classList.toggle('is-on',active);
      el.setAttribute('aria-pressed',String(active));
    });
    this.showCount();
    this.describe();
  }

  private showCount(){this.tally.textContent=tr`Rena i rad · ${this.streak}`;}

  private change(key:Key,down:boolean){
    const jumpLesson=this.d.bank || !!this.knock;
    if((key==='grapple' && jumpLesson) || (key==='jump' && !jumpLesson))return;
    if(down===this.held[key] || (key==='chrono' && !this.d.combo))return;
    this.held[key]=down;
    this.buttons[key].classList.toggle('is-down',down);
    if(down)this.feedback[key].press();
    else this.feedback[key].release();
    if (this.knock) {
      this.knock.held=down;
      if(down && !this.active){
        this.knock.start();
        sfx.playJump();
      }
    }else if(key==='jump'){
      if(down && !this.active){
        this.d=new StuntDrill(true,this.d.slow,false,true);
        this.d.start();
        sfx.playJump(1.18);
      }
    }else if(key==='grapple'){
      if(down){
        this.d=new StuntDrill(this.d.combo,this.d.slow,this.d.train);
        this.d.start();
      }else if(this.active){
        this.d.letGo();
        this.finish();
      }
    }else if(down && this.active && this.d.block==='waiting'){
      this.d.parry();
      if(Number.isFinite(this.d.sentAt))sfx.playArmorClang();
    }
    this.describe();
  }

  private finish(){
    if(this.knock?.success ?? this.d.success){
      this.streak++;
      sfx.playTrick(2,true);
      input.rumble(.15,.26,70);
    }else{
      this.streak=0;
      sfx.playSquish(.78,.14);
    }
    this.showCount();
  }

  private describe(){
    const d=this.d;
    const cue=this.knock ? this.knock.cue : d.bank ? (d.release ? d.success?'banked':d.block==='early'?'bankEarly':'bankMiss'
      : !d.active?'bank':d.incoming?'returnShot':'approach') : d.release ? (d.release!=='perfect'?d.release:d.success?(d.train?'express':d.combo?'double':'solo'):d.block==='early'?'rushed':'missed')
      : !d.active ? (d.train?'train':d.combo?'combo':'rope') : d.gold?'gold':d.train?'full':d.incoming?'parry':d.combo&&d.block==='waiting'?'aim':'hold';
    if(cue===this.last)return;
    this.last=cue;
    this.info.dataset.cue=cue;
    this.info.querySelector('b')!.textContent=lesson[cue][0];
    this.info.querySelector('p')!.textContent=lesson[cue][1];
  }

  update(dt:number){
    for(const key of keys){
      const pressed=input.consumePress(key);
      const down=input.isHeld(key) || this.pointers.has(key);
      if(pressed && !down)this.change(key,true);
      this.change(key,down);
      if(input.device!==this.device)this.buttons[key].nextElementSibling!.textContent=input.device==='touch'?'':input.glyph(key);
    }
    this.device=input.device;
    const d=this.d;
    if(this.knock){
      const k=this.knock;
      const active=k.active, grip=k.grip;
      k.advance(dt);
      if(!grip && k.grip){
        sfx.playStick(CENTER);
        if(k.success)sfx.playArmorClang(k.bugX);
      }
      if(grip && !k.grip)sfx.playTear(CENTER);
      if(active && !k.active)this.finish();
      this.describe();
      this.feedback.jump.update(dt,this.held.jump,1,k.active && k.success?'smug':k.ready?'stars':undefined);
      this.stage.drawKnock(k,dt);
      return;
    }
    const active=d.active, stamp=d.stamp, hits=d.hits;
    d.advance(dt);
    if(active && !d.active)this.finish();
    if(d.hits>hits)sfx.playSquish(.96+d.hits*.24,.19);
    if(stamp<0 && d.stamp>=0)sfx.playSquish(1.15,.16);
    this.describe();
    if(d.bank)this.feedback.jump.update(dt,this.held.jump,1,d.success && d.flight<.72?'smug':undefined);
    else this.feedback.grapple.update(dt,this.held.grapple,1,d.gold?'stars':d.release==='perfect'&&d.flight<.72?'smitten':undefined);
    this.feedback.chrono.update(dt,this.held.chrono,1,d.incoming?'alert':d.time-d.sentAt<.56?'shades':undefined);
    this.stage.draw(d,dt);
  }
}
