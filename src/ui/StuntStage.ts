import { CeilingContact } from '../physics/CeilingContact';
import { KNOCK_RANGE } from '../game/CeilingRules';
import { BEAM, CENTER, FLOOR_Y, type KnockDrill } from '../game/KnockDrill';
import { SlimeDrops } from '../core/SlimeDrops';
import { vexGel } from '../rpg/Looks';
import { spirit } from '../rendering/Spirits';
import { spiritColors } from '../game/dive/GhostTrain';
import { BANK_BAT, WALL, BAT, PAD, StuntDrill, trainStops } from '../game/StuntDrill';
import { SlimeActor } from '../rendering/SlimeActor';
import { drawGlow } from '../rendering/GlowSprites';
import { CreatureArt } from '../rendering/world/CreatureArt';
import { drawStamp } from '../rendering/world/WorldArt';
import { ShotArt } from '../rendering/world/ShotArt';
import { slimeware } from '../slimeware/SlimewareSystem';
import type { Enemy } from '../world/Entities';

const TAU=Math.PI*2;

/** Private actors and paint only. The real dive can be paused behind the school. */
export class StuntStage {
  private readonly actor=new SlimeActor();
  private readonly gear=slimeware.computeStats();
  private readonly enemies=new CreatureArt();
  private readonly shots=new ShotArt();
  private readonly bat:Enemy={...BAT,type:'bat',baseY:BAT.y,vx:0,vy:0,r:18,hp:1,maxHp:1,plat:null,elite:'none',
    attackTimer:1,stateTimer:0,telegraphTimer:0,flippedTimer:0,hurtTimer:0,deadTimer:0,
    latched:false,hijacked:false,dead:false,finish:{kind:'letter',dir:1,speed:.8}};
  private readonly gel = new SlimeDrops(16);
  private lastDrill?: StuntDrill;
  private gelTime = 0;
  private readonly bankPath = new Path2D();
  private readonly targets=trainStops.map(p=>({...this.bat,...p,baseY:p.y,finish:undefined}));
  private readonly calm=matchMedia('(prefers-reduced-motion: reduce)');
  private clock=0;
  private path=new Path2D();
  private star={x:PAD.x,y:PAD.y};

  constructor(private ctx:CanvasRenderingContext2D) {
    this.actor.sync();
    ctx.scale(2,2);
    const bank = new StuntDrill(true, false, false, true);
    bank.start();
    this.bankPath.moveTo(WALL.x, WALL.y);
    for (let i=0; i<70 && bank.p.y<229; i++) {
      bank.advance(1/120);
      this.bankPath.lineTo(bank.p.x, bank.p.y);
    }
    // Trace the real arc once. Place the star inside the release window.
    const demo=new StuntDrill(false,false);
    demo.start();
    this.path.moveTo(demo.p.x,demo.p.y);
    for(let i=0;i<60;i++){
      demo.advance(1/120);
      this.path.lineTo(demo.p.x,demo.p.y);
      if(demo.gold)this.star={x:demo.p.x,y:demo.p.y};
    }
  }

  private ghosts(d:StuntDrill,waiting:boolean){
    const c=this.ctx;
    for(let i=0;i<trainStops.length;i++) {
      const bat=this.targets[i];
      const age=waiting?-Infinity:d.flight-(d.arrivals[i]??Infinity);
      bat.dead=age>=0;
      bat.deadTimer=.55-Math.max(0,age);
      if(age<.55)this.enemies.enemy(c,bat,this.clock,d.p.x);
      if(age>=0 && age<.26 && !this.calm.matches) {
        c.save();c.translate(bat.x,bat.y);
        c.strokeStyle=c.fillStyle=spiritColors[i];
        c.globalAlpha=1-age/.26;c.lineWidth=3;
        c.beginPath();c.arc(0,0,14+age*134,0,TAU);c.stroke();
        for(let j=0;j<8;j++) {
          c.rotate(TAU/8);
          c.beginPath();c.ellipse(17+age*(170+42*(j%3)),0,5,2.4,0,0,TAU);c.fill();
        }
        c.restore();
      }
    }
    const p=waiting?PAD:d.p;
    const time=this.calm.matches?0:this.clock;
    for(let i=2;i>=0;i--){
      const color=spiritColors[i];
      const flight=d.flight-i*.049;
      const charge=!waiting && d.success && flight>=0;
      if(charge && flight>d.arrivals[2]+.1)continue;
      let x=p.x-30-i*16,y=p.y-22+i*12+Math.sin(time*5+i)*3;
      if(charge){
        const head=d.passenger(flight), tail=d.passenger(flight-.057);
        x=head.x;y=head.y;
        c.strokeStyle=color+'ad';c.lineWidth=4;
        c.beginPath();c.moveTo(tail.x,tail.y);c.lineTo(x,y);c.stroke();
      }else if(waiting){
        x=[30,66,235][i];y=[132,121,102][i]+Math.sin(time*4+i)*4;
      }else if(i===2){
        const t=Math.min(1,d.time/.17);
        x=235+(x-235)*t;y=102+(y-102)*t;
      }
      c.save();c.translate(x,y);
      drawGlow(c,color,0,0,30,.56);
      if(charge){
        const fade=Math.min(1,(d.arrivals[2]+.1-flight)*10);
        c.scale(1.05*fade,.9*fade);
      }
      spirit(c,i,time,charge);
      c.restore();
    }
  }

  private bankScene(d:StuntDrill, waiting:boolean) {
    const c = this.ctx;
    c.save();
    c.translate(23, 151);
    c.rotate(Math.PI / 2);
    drawStamp(c, 'pl_mine', 290, 0, 0);
    c.restore();
    drawStamp(c, 'pl_mine', 180, 236, 257);
    drawStamp(c, 'pl_mine', 164, 410, 10);
    drawStamp(c, 'pr_lantern', 42, 390, 52);
    drawGlow(c, '#fdae46', 390, 52, 60, .65);
    const gel = vexGel();
    // A wet seam at the actual launch point, with two differently weighted tips.
    const length = this.calm.matches ? 0 : 14 * (1 - Math.exp(-d.time * 3));
    for (const [x, y, down, width] of [[30, 190, 45, 4], [34, 202, 25, 2.8]]) {
      const foot = y + down + length * width / 4;
      c.beginPath();
      c.moveTo(x, y); c.quadraticCurveTo(x + 3, y + 9, x, foot);
      c.strokeStyle = gel.outline; c.lineWidth = 2 * width + 2; c.stroke();
      c.strokeStyle = gel.hi; c.lineWidth = 2 * width; c.stroke();
      c.beginPath(); c.arc(x, foot, width + .8, 0, TAU);
      c.fillStyle = gel.hi; c.fill();
      c.beginPath(); c.arc(x - 1, foot - 1.5, 1, 0, TAU);
      c.fillStyle = '#faffff'; c.fill();
    }
    if (waiting) {
      c.strokeStyle = '#7dffe3bb'; c.lineWidth = 2.5;
      c.setLineDash([3, 8]); c.stroke(this.bankPath); c.setLineDash([]);
    }
    if (this.lastDrill !== d) {
      this.lastDrill = d;
      this.gel.clear();
      this.gelTime = 0;
      for (let i=-1; i<=1; i++) this.gel.strand(34, WALL.y + 11*i, Math.PI - .5*i, 3.6, 62+14*i, null);
    }
    if (waiting || this.calm.matches) return;
    const p=d.p, j=this.actor.body.jelly;
    // Keep this small pool separate from the suspended dive.
    while(this.gelTime + 1/120 <= d.time + 1e-8) {
      this.gelTime+=1/120;
      this.gel.update(1/120, null, 290);
      this.gel.pull(1/120, p.x, p.y, j);
    }
    this.gel.draw(c, gel, 0, p.x, p.y, j);
  }

  private readonly ceiling = new CeilingContact();
  private readonly beetle:Enemy={...this.bat,type:'beetle',y:BEAM.y-21,baseY:BEAM.y-21,r:21,finish:undefined};
  private readonly peel=new SlimeDrops(16);
  private lastPeel=-Infinity;
  private previous?:KnockDrill;

  drawKnock(d:KnockDrill,dt:number) {
    const c=this.ctx, s=this.actor.state, bug=this.beetle;
    this.clock+=dt;
    c.clearRect(0,0,464,290);
    c.save();
    const top=BEAM.y+BEAM.h;
    const glow=d.ready || d.success && d.active;
    const tint=glow?'#ffe173':'#80a6ae';
    for (const x of [76,388]) {
      c.strokeStyle='#141820';c.lineWidth=5;
      c.beginPath();c.moveTo(x,0);c.lineTo(x,BEAM.y+8);c.stroke();
      c.strokeStyle='#bb9d71';c.lineWidth=1.5;c.stroke();
      drawStamp(c,'pr_lantern',44,x,47);
      drawGlow(c,'#fda843',x,48,53,.58);
    }
    drawStamp(c,'pl_tipping',BEAM.w,CENTER,top-12);
    drawStamp(c,'pl_mine',196,CENTER,FLOOR_Y+s.r+14);
    bug.x=d.bugX;
    drawGlow(c,'#000000',bug.x,BEAM.y,35,.76,8);
    bug.vx=d.direction*60;
    const recovery=d.grip > 0 ? 1 : Math.max(0, .19 - (d.time - d.peeled));
    bug.flippedTimer=d.active && d.success ? recovery : 0;
    if (bug.flippedTimer && bug.knock?.at!==d.impact) bug.knock={at:d.impact,dir:d.side};
    if (!bug.flippedTimer) bug.knock=undefined;
    this.enemies.enemy(c,bug,d.time,CENTER);
    c.lineCap='round';
    c.strokeStyle=tint;c.lineWidth=3;
    const reach=KNOCK_RANGE+bug.r;
    for(const dir of [-1,1]){
      const x=CENTER+dir*reach;
      c.beginPath();c.moveTo(x,BEAM.y-10);c.lineTo(x,BEAM.y+10);
      c.lineTo(x-dir*15,BEAM.y+10);c.stroke();
    }
    drawGlow(c,tint,CENTER,BEAM.y+12,reach,glow?.78:.17,11);
    if(!d.active){
      c.beginPath();c.moveTo(CENTER,190);c.lineTo(CENTER,157);
      c.moveTo(CENTER-10,167);c.lineTo(CENTER,157);c.lineTo(CENTER+10,167);c.stroke();
    } else if (d.grip>0 && d.age<.25 && !this.calm.matches) {
      c.save();c.globalAlpha=1-d.age*4;
      c.beginPath();c.arc(CENTER,top,10+d.age*254,0,TAU);c.stroke();
      c.restore();
    }
    s.x=CENTER;s.y=d.y;s.vx=0;s.vy=d.vy;
    s.wallStick=0;s.grappleActive=false;s.perfectWindow=false;
    s.onGround=!d.active;
    s.ceiling=d.grip>0 ? this.ceiling.sample(BEAM,CENTER,d.y,0,d.grip) : undefined;
    s.mood=d.active && d.success?'smug':d.grip?'dazed':d.active?'whee':d.ready?'grit':'focus';
    this.actor.body.updateMembrane(Math.min(dt,1/60),s);
    if(!this.calm.matches) {
      if (this.previous!==d || d.peeled<this.lastPeel) {
        this.peel.clear();this.previous=d;this.lastPeel=-Infinity;
      }
      if(d.peeled>this.lastPeel) {
        this.lastPeel=d.peeled;
        for(let i=-1;i<=1;i++)this.peel.strand(CENTER+15*i,top,-Math.PI/2+i*.73,i?2.7:4,i?32+5*i:44,null);
      }
      const j=this.actor.body.jelly;
      this.peel.update(dt,null);
      this.peel.pull(dt,s.x,s.y,j);
      this.peel.draw(c,vexGel(),0,s.x,s.y,j);
    }
    this.actor.body.drawSlimeBody(c,s,this.gear,this.clock);
    c.restore();
  }

  draw(d:StuntDrill,dt:number){
    const c=this.ctx, p=d.p;
    this.clock+=dt;
    c.clearRect(0,0,464,290);
    c.save();
    c.lineCap='round';
    const waiting=d.flight>.82 || (!d.active && !d.release);
    if (d.bank) this.bankScene(d, waiting);
    else {
      c.strokeStyle='#090c15';
      c.lineWidth=5;
      c.beginPath();c.moveTo(p.grappleX,13);c.lineTo(p.grappleX,103);c.stroke();
      c.lineWidth=2;c.strokeStyle='#899ca4';c.setLineDash([5,4]);c.stroke();c.setLineDash([]);
      drawGlow(c,d.gold?'#ffcd42':'#ffaa36',204,105,58,.65);
      drawStamp(c,'pl_mine',196,204,13);
      drawStamp(c,'pr_lantern',44,204,101);
      drawStamp(c,'pl_mine',160,26,214);
      drawStamp(c,'pl_mine',154,442,254);
    }
    if(!this.calm.matches){
      for(let i=0;i<22;i++){
        c.fillStyle=i%3?'#99ffee73':'#fbd47696';
        c.beginPath();c.arc((i*71)%464,290-((i*43+this.clock*(7+i%8))%290),.85+i%3*.38,0,TAU);c.fill();
      }
    }
    if(waiting && !d.bank){
      c.strokeStyle='#b8f5e995';c.lineWidth=2;c.setLineDash([3,8]);
      c.stroke(this.path);c.setLineDash([]);
      c.save();
      c.translate(this.star.x,this.star.y);
      drawGlow(c,'#ffe765',0,0,24,.75);
      c.fillStyle='#ffe765';c.beginPath();c.moveTo(0,-13);c.lineTo(4,-3);c.lineTo(12,0);
      c.lineTo(4,3);c.lineTo(0,13);c.lineTo(-4,3);c.lineTo(-12,0);c.lineTo(-4,-3);c.fill();
      c.restore();
    }
    if(d.train)this.ghosts(d,waiting);
    if(d.combo){
      this.bat.y=this.bat.baseY=d.bank?BANK_BAT.y:BAT.y;
      this.bat.dead=d.stamp>=0 && !waiting;
      this.bat.deadTimer=.55-Math.max(0,d.stamp);
      if(!this.bat.dead || d.stamp<.55)this.enemies.enemy(c,this.bat,this.clock,p.x);
      this.shots.projectiles(c,d.shots,this.clock,0,d.incoming,d.bank);
      const age=d.time-d.sentAt;
      if(age>=0 && age<.23 && !this.calm.matches){
        c.globalAlpha=1-age/.23;c.lineWidth=3;c.strokeStyle='#ffe76c';
        c.beginPath();c.arc(p.x,p.y,25+age*250,0,TAU);c.stroke();c.globalAlpha=1;
      }
    }
    const s=this.actor.state;
    s.ceiling=undefined;
    const start=d.bank?WALL:PAD;
    s.x=waiting?start.x:p.x;s.y=waiting?start.y:p.y;
    s.vx=waiting?0:p.vx;s.vy=waiting?0:p.vy;
    s.grappleActive=d.active && !d.bank;s.perfectWindow=d.gold;
    s.grappleX=p.grappleX;s.grappleY=p.grappleY;
    s.onGround=d.bank ? !waiting && p.y>=229 : waiting;
    s.wallStick=d.bank && waiting ? -1 : 0;
    s.mood=waiting?(d.release?(d.success?'smug':'dazed'):'focus'):d.gold?'stars':d.active?'whee':d.success?'triumph':'scared';
    if (d.bank && !waiting) s.mood=d.active && d.success?'smug':d.incoming?'grit':d.active?'whee':'dazed';
    this.actor.body.updateMembrane(Math.min(dt,1/60),s);
    this.actor.body.drawSlimeBody(c,s,this.gear,this.clock);
    c.restore();
  }
}
