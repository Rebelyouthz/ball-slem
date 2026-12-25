import { sfx } from '../../audio/AudioEngine';
import { KeyFeedback } from '../KeyFeedback';
import { buttonArt } from '../GelKey';
import { StickPreview } from '../TouchPad';
import { tr } from '../../i18n';
import { arrange, padShape, resolveLayout, touchKeys, type Layouts, type PadSpace, type TouchKey } from '../../input/TouchLayout';
import { saveStore } from '../../rpg/SaveStore';

/** A non-playing copy of the real pad, measured inside the same safe area as the game. */
export class TouchEditor {
  private original = document.getElementById('touch-controls')!;
  private pad: HTMLElement;
  private sticks: StickPreview;
  private effects = new Map<HTMLButtonElement,KeyFeedback>();
  private help: HTMLElement;
  private observer: ResizeObserver;
  private draft: Layouts = {...saveStore.data.settings.touchLayouts};
  private space!: PadSpace;
  private origin!: PadSpace['keys'];
  private active?: number;
  private selected?: TouchKey;
  private shape=padShape();

  constructor(root:HTMLElement) {
    root.innerHTML=`<div class="pad-editor">
      <div class="pad-editor__stage"></div>
      <header class="pad-editor__tools plate">
        <button class="btn" data-act="back" data-nav="back">${tr`Avbryt`}</button>
        <button class="btn" data-act="defaultPad" data-nav="defaultPad">${tr`Återställ`}</button>
        <button class="btn btn--go" data-act="savePad" data-nav="savePad">${tr`Spara`}</button>
      </header>
      <div class="pad-editor__hint"><b></b><span role="status"></span></div>
    </div>`;
    this.pad=root.querySelector('.pad-editor__stage')!;
    sfx.warmKeycaps();
    this.sticks=new StickPreview(this.pad);
    this.help=root.querySelector('.pad-editor__hint span')!;
    for(const id of touchKeys) {
      const copy=this.original.querySelector<HTMLButtonElement>('.touch-btn--'+id)!.cloneNode(false) as HTMLButtonElement;
      copy.removeAttribute('id');
      copy.classList.remove('is-wait','is-down','is-poked');
      copy.innerHTML=buttonArt(id,true);
      this.effects.set(copy,new KeyFeedback(id,copy));
      this.pad.append(copy);
      this.listen(copy,id);
    }
    this.pad.addEventListener('pointerdown',e=>{
      if(this.active!==undefined || !this.selected || e.target!==this.pad) return;
      const rect=this.pad.getBoundingClientRect();
      const map={...this.current(),[this.selected]:{x:(e.clientX-rect.left)/rect.width,y:(e.clientY-rect.top)/rect.height}};
      if (!resolveLayout(this.space,map)) {
        this.help.textContent=tr`Lämna plats för de andra knapparna`;
        return;
      }
      this.draft[this.shape]=map;
      this.layout();
    });
    this.original.classList.add('measuring');
    this.observer=new ResizeObserver(()=>this.layout());
    this.observer.observe(this.original);
    this.layout();
  }

  update(dt: number) {
    this.sticks.update(dt);
    this.effects.forEach((effect,el)=>effect.update(dt,el.classList.contains('moving')));
  }

  private current() {
    const map=this.draft[this.shape]??{};
    return resolveLayout(this.space,map)?map:{};
  }

  private layout() {
    this.selected=undefined;
    this.active=undefined;
    this.shape=padShape();
    const box=this.original.getBoundingClientRect();
    Object.assign(this.pad.style,{top:box.top+'px',left:box.left+'px',width:box.width+'px',
      height:box.height+'px',fontSize:getComputedStyle(this.original).fontSize});
    this.pad.querySelectorAll('.touch-btn').forEach(el=>el.classList.remove('moving','blocked','chosen'));
    const {space,origin,valid}=arrange(this.pad,this.draft[this.shape]);
    this.sticks.place(space.em,box.width,box.height);
    this.space=space;
    this.origin=origin;
    this.help.previousElementSibling!.textContent=this.shape==='portrait'?tr`Stående`:tr`Liggande`;
    this.help.textContent=this.draft[this.shape] && !valid ? tr`Skärmen har ändrats. Standardläget visas.` : tr`Dra en knapp eller tryck på den och sedan på en ledig plats`;
  }

  private listen(el:HTMLButtonElement,id:TouchKey) {
    let dx=0,dy=0,startX=0,startY=0;
    const point=(e:PointerEvent)=>{
      const box=this.pad.getBoundingClientRect();
      return {x:(e.clientX-box.left-dx)/this.space.width,y:(e.clientY-box.top-dy)/this.space.height};
    };
    const proposal=(e:PointerEvent)=>({...this.current(),[id]:point(e)});
    el.addEventListener('pointerdown',e=>{
      if(this.active!==undefined || e.button!==0) return;
      e.preventDefault();
      this.active=e.pointerId;
      this.effects.get(el)!.press();
      startX=e.clientX;
      startY=e.clientY;
      el.setPointerCapture(e.pointerId);
      const rect=el.getBoundingClientRect();
      dx=e.clientX-rect.left-rect.width/2;
      dy=e.clientY-rect.top-rect.height/2;
      el.classList.add('moving');
      this.help.textContent=el.getAttribute('aria-label');
    });
    el.addEventListener('pointermove',e=>{
      if(e.pointerId!==this.active || !el.hasPointerCapture(e.pointerId)) return;
      const p=point(e), base=this.origin[id];
      const valid=!!resolveLayout(this.space,proposal(e));
      el.style.translate=`${p.x*this.space.width-base.x}px ${p.y*this.space.height-base.y}px`;
      el.classList.toggle('blocked',!valid);
      this.help.textContent=valid ? el.getAttribute('aria-label') : tr`Lämna plats för de andra knapparna`;
    });
    const finish=(e:PointerEvent)=>{
      if(e.pointerId!==this.active) return;
      if(e.type==='pointerup')this.effects.get(el)!.release();
      if(e.type==='pointerup' && Math.hypot(e.clientX-startX,e.clientY-startY)<6) {
        const choose=this.selected!==id;
        this.layout();
        if (choose) {
          this.selected=id;
          el.classList.add('chosen');
          this.help.textContent=el.getAttribute('aria-label')+' · '+tr`Tryck på en ledig plats`;
        }
        return;
      }
      const map=proposal(e);
      if(e.type==='pointerup' && resolveLayout(this.space,map)) this.draft[this.shape]=map;
      this.layout();
    };
    for(const name of ['pointerup','pointercancel','lostpointercapture'] as const) el.addEventListener(name,finish);
  }

  reset() {
    delete this.draft[this.shape];
    this.layout();
  }

  save() {
    saveStore.data.settings.touchLayouts=this.draft;
    saveStore.save();
  }

  leave() {
    this.observer.disconnect();
    this.original.classList.remove('measuring');
  }
}
