import { sfx } from '../audio/AudioEngine';
import type { TouchKey } from '../input/TouchLayout';
import { caps, chargeLength, showFace, type Expression } from './GelKey';

// Per-button times. A tap can finish between two renders, but the reaction stays visible.
const SURPRISE = .16;
const REST = .4;
const secondTap:Record<TouchKey,Expression>={jump:'gulp',dash:'yell',grapple:'squish',chrono:'yell'};
const after:Record<TouchKey,Expression>={jump:'cheeky',dash:'smug',grapple:'eager',chrono:'fierce'};

export function reaction(key:TouchKey,age:number,held:boolean,waiting:boolean,alternate:boolean):Expression{
  const c=caps[key];
  if(age<SURPRISE) return waiting ? 'tired' : alternate ? secondTap[key] : c.tap;
  if(held) return waiting ? 'tired' : c.hold;
  if(age<REST) return waiting ? 'tired' : alternate ? 'blink' : after[key];
  return c.rest;
}

// Small idle bobs use the same timing as the original expressions. Never interrupt a press.
const antics:Record<TouchKey,Expression>={jump:'bubble',dash:'peek',grapple:'squish',chrono:'cheeky'};
export function idleFace(key:TouchKey,elapsed:number,playful:boolean):Expression | undefined {
  if(elapsed<0 || elapsed>=.65)return;
  if(elapsed<.105)return 'blink';
  if(!playful)return;
  if(elapsed<.34)return key==='dash'?'smug':'peek';
  return antics[key];
}

// One reusable set of beads per button. The first stretch is fast, then gravity takes over.
function splash(beads:HTMLElement[],blocked:boolean){
  beads.forEach((bead,i)=>{
    const angle=(i+Math.random()*.54)*Math.PI*2/beads.length;
    const x=Math.cos(angle),y=Math.sin(angle);
    const v=(blocked?3:6)+Math.random()*3;
    const travel=(t:number)=>{
      const distance=4.5+v*t;
      return `translate(${100*x*distance}%,${100*(y*distance+5*t*t)}%) rotate(${angle}rad)`;
    };
    bead.getAnimations().forEach(a=>a.cancel());
    if(blocked && i%3!==0)return;
    const size=.63+Math.random()*.57;
    bead.animate([
      {transform:travel(0)+' scale(.25)',opacity:.5},
      {offset:.22,transform:travel(.22)+` scale(${2.1*size},${.85*size})`,opacity:1},
      {offset:.62,transform:travel(.62)+` scale(${size})`,opacity:.94},
      {transform:travel(1)+' scale(.2)',opacity:0}
    ],{duration:290+Math.random()*150});
  });
}

/** Only the painted cap moves. Button geometry and pointer ownership never change. */
export class KeyFeedback {
  private age=Infinity;
  private alternate=false;
  private blocked=false;
  private state:Expression;
  private blinkIn=1.6+Math.random()*5;
  private playful=false;
  private chargedFor=0;
  private fill=1;
  private beads:HTMLElement[];
  private charge:SVGCircleElement;
  private motion=window.matchMedia('(prefers-reduced-motion: reduce)');

  constructor(private key:TouchKey,private el:HTMLButtonElement){
    this.state=caps[key].rest;
    el.dataset.face=this.state;
    this.beads=Array.from(el.querySelectorAll('.gel-spray i'));
    this.charge=el.querySelector('.gel-charge')!;
  }

  private face(next:Expression){
    if(next===this.state)return;
    this.state=next;
    showFace(this.el,next);
  }

  press(){
    this.alternate=this.age!==Infinity && !this.alternate;
    this.age=0;
    this.chargedFor=0;
    this.blocked=this.fill<1;
    sfx.playKey(this.key,this.blocked?'blocked':'press');
    this.el.classList.add('is-poked');
    this.face(reaction(this.key,0,true,this.blocked,this.alternate));
    if(!this.motion.matches)splash(this.beads,this.blocked);
  }

  release(){
    if(!this.blocked && this.age>=.28 && this.age<Infinity)sfx.playKey(this.key,'release');
    // Let the cap spring back when the thumb is out of the way.
    this.age=Math.min(this.age,SURPRISE);
  }

  update(dt:number,held:boolean,ready=1,cue?:Expression){
    this.chargedFor=Math.max(0,this.chargedFor-dt);
    const fill=Math.min(1,Math.max(0,Math.floor(ready*60)/60));
    if(this.fill!==fill){
      if(this.key==='dash')this.chargedFor=fill===1 ? .42 : 0;
      this.fill=fill;
      this.el.classList.toggle('is-wait',fill<1);
      this.charge.style.strokeDashoffset=String(chargeLength * (1 - fill));
    }
    const before=this.age;
    this.age+=dt;
    if(before<SURPRISE && this.age>=SURPRISE)this.el.classList.remove('is-poked');
    this.blinkIn-=dt;
    if(this.blinkIn<-.65){
      this.blinkIn=3+Math.random()*5;
      this.playful=!this.playful;
    }
    const action=reaction(this.key,this.age,held,this.blocked,this.alternate);
    // Let a fast tap read first. Timing windows and confirmed successes take priority.
    if(cue==='stars' || cue==='alert' || cue==='panic' || cue==='smitten' || cue==='shades')return this.face(cue);
    if(this.age<SURPRISE || (this.blocked && (held || this.age<REST)))return this.face(action);
    if(cue)return this.face(cue);
    if(this.chargedFor>0)return this.face('wired');
    const idle=!held && this.age>=REST && !this.motion.matches;
    this.face((idle && idleFace(this.key,-this.blinkIn,this.playful)) || action);
  }

  reset(){
    this.age=Infinity;
    this.chargedFor=0;
    this.blocked=false;
    this.fill=1;
    this.charge.style.strokeDashoffset='';
    this.el.classList.remove('is-poked','is-wait','is-down');
    this.face(caps[this.key].rest);
    for(const bead of this.beads)bead.getAnimations().forEach(a=>a.cancel());
  }
}
