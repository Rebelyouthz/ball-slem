import type { TouchKey } from '../input/TouchLayout';
import type { Tip, VoiceLine } from './Lines';
import { lang } from '../i18n';
const lineRoot='lines/'+lang+'/';
import { W } from '../core/Constants';

import type { Mood } from '../rendering/vex/Face';

export const effects = ['button','jump','land','drip','wall','tear','coin','pistol','danger','dash','splash','ouch','flip','burst','death','saw','card','metal','glass','shotgun','rail','wood','radio','warn','chest','giggle','strain','lick','wow',
  'pulse','prick','skewer','charge','arc','plunge','cascade','gib',
  'smooch','belch','snore','snicker','whimper','dazed'] as const;
// Two 250 ms slots per cue in keycaps.mp3. Separate mixer names keep the pop
// from stealing the cooldown of the actual jump, dash or other world sound.
export const keyCues = ['keyJump','keyDash','keyRope','keyParry','keyDud','keyPeel'] as const;
type KeyCue = typeof keyCues[number];
const byKey:Record<TouchKey,KeyCue> = {jump:'keyJump',dash:'keyDash',grapple:'keyRope',chrono:'keyParry'};
type Sound = typeof effects[number] | KeyCue;
const reactions: Record<Mood, Sound | null> = {
  calm:null, menace:'strain', content:'lick', happy:'giggle', joy:'flip', whee:'flip', stars:'wow',
  triumph:'flip', cocky:'giggle', cool:'lick', fierce:'strain', aim:null, focus:null, grit:'strain',
  strain:'strain', wow:'wow', falling:'wow', scared:'whimper', hurt:'ouch', dizzy:'dazed', weary:'strain',
  sick:'belch', curious:'wow', yawn:'strain', sleepy:'snore', doze:'snore', whistle:'flip', proud:'giggle',
  cheeky:'giggle', evil:'snicker', crosseyed:'dazed', love:'smooch', rich:'giggle', rush:'flip', puffed:'strain',
  shiver:'strain', angry:'strain', shock:'ouch', sob:'ouch', dazed:'dazed', wince:'ouch', phew:'strain',
  smug:'snicker', starry:'wow', goofy:'giggle', bliss:'lick', yum:'lick',
};
const names = Object.keys(reactions);

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private limiter: DynamicsCompressorNode | null = null;
  private master: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private impactBus: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private voiceBus: GainNode | null = null;
  public muted = false;
  /** 0 to 1, as the sliders in the settings show it. Kept here because the buses do not exist until the first click. */
  private musicVolume = 1;
  private effectsVolume = 1;

  public intensity = 0;
  public zone = 0;
  public safeMode = false;
  public isPlaying = false;
  public isFever = false;
  public hasBoss = false;

  private voiceVolume = 1;
  private narration = true;
  private speech?: { started:number; source:AudioBufferSourceNode; fade:GainNode; name:VoiceLine };
  private request = 0;
  private readonly loading = new Map<string,Promise<AudioBuffer|undefined>>();
  private backing?: GainNode;

  get canSpeak() {
    return !this.muted && this.narration && this.voiceVolume>.01;
  }

  lineProgress(name:VoiceLine) {
    const active=this.speech;
    if(!this.ctx || active?.name!==name || !active.source.buffer)return null;
    return Math.min(1,(this.ctx.currentTime-active.started)/active.source.buffer.duration);
  }

  setNarration(on:boolean) {
    this.narration=on;
    if (!on) this.stopLine();
  }

  /** No speech queue. Leaving a screen, skipping a line or muting invalidates an in-flight decode. */
  stopLine() {
    this.request++;
    const active=this.speech;
    this.speech=undefined;
    if(!active || !this.ctx)return;
    const now=this.ctx.currentTime;
    active.fade.gain.setTargetAtTime(0,now,.008);
    active.source.stop(now+.04);
    this.backing?.gain.setTargetAtTime(1,now,.14);
  }

  private lineClip(name:VoiceLine) {
    return this.fetchClip(lineRoot + name);
  }

  private fetchClip(key: string) {
    const ready=this.clips.get(key);
    if(ready)return Promise.resolve(ready);
    const pending=this.loading.get(key);
    if(pending)return pending;
    const task=fetch('./audio/'+key+'.mp3').then(async response=>{
      if(!response.ok || !this.ctx)return;
      const buffer=await this.ctx.decodeAudioData(await response.arrayBuffer());
      // A long archive session on a phone shouldn't retain the whole cast in decoded PCM.
      // Evict old dialogue only. Timing-critical landing cues and effects stay resident.
      if (key.startsWith(lineRoot + 'talk')) {
        const spoken = [...this.clips.keys()].filter(k => k.startsWith(lineRoot + 'talk'));
        if (spoken.length >= 12) this.clips.delete(spoken[0]);
      }
      this.clips.set(key,buffer);
      return buffer;
    }).catch(()=>undefined).finally(()=>this.loading.delete(key));
    this.loading.set(key,task);
    return task;
  }

  /** Decodes a sound before anybody has touched the page, so that the very first touch can be heard. */
  async prepare(key: string): Promise<void> {
    try {
      const answer = await fetch(`./audio/${key}.mp3`);
      if (answer.ok) this.clips.set(key, await new OfflineAudioContext(1, 1, 44100).decodeAudioData(await answer.arrayBuffer()));
    } catch {
      // Then it stays quiet.
    }
  }

  warmLine(name:VoiceLine) {
    if(this.ctx && this.narration && !this.muted)void this.lineClip(name);
  }

  /** Even at full speed, let the last syllable of the direction finish before the verdict. */
  landingFeedback(tip: Tip) {
    const active = this.speech;
    if (active?.name !== 'down' && active?.name !== 'up') {
      void this.speak(tip);
      return;
    }
    const token = this.request;
    this.warmLine(tip);
    active.source.addEventListener('ended', () => {
      if (token === this.request) void this.speak(tip);
    }, { once: true });
  }

  async speak(name:VoiceLine):Promise<boolean> {
    const ctx=this.ctx;
    if(!ctx || !this.voiceBus || this.muted || !this.narration || this.voiceVolume<=.01)return false;
    const timely=name==='up'||name==='down';
    // A direction arriving after contact teaches the wrong timing. Never wait for the network.
    if(timely && !this.clips.has(lineRoot+name))return false;
    this.stopLine();
    const token=this.request;
    const started=performance.now();
    const clip=this.clips.get(lineRoot+name) ?? await this.lineClip(name);
    if(!clip || token!==this.request || ctx.state!=='running' || document.hidden ||
      performance.now()-started>(name.startsWith('talk')?3500:650))return false;
    const source=ctx.createBufferSource();
    source.buffer=clip;
    const fade=ctx.createGain();
    fade.gain.value=1.38;
    source.connect(fade).connect(this.voiceBus);
    this.speech={source,fade,name,started:ctx.currentTime};
    this.backing?.gain.setTargetAtTime(.32,ctx.currentTime,.028);
    source.onended=()=>{
      source.disconnect();fade.disconnect();
      if(this.speech?.source!==source)return;
      this.speech=undefined;
      this.backing?.gain.setTargetAtTime(1,ctx.currentTime,.14);
    };
    source.start();
    return true;
  }

  private readonly clips = new Map<string,AudioBuffer>();
  private readonly played = new Map<string,number>();
  private readonly takes = new Map<Sound,number>();
  private track?: { name:string; player:AudioBufferSourceNode; fade:GainNode };
  private active = 0;
  private lastVoice = -5;

  /** Ears hear volume in decibels, so halfway on the slider sounds like half and not like almost full. */
  private static loudness(slider: number): number {
    return slider <= 0.01 ? 0 : 10 ** ((slider - 1) * 1.6);
  }

  init(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || (window as any).webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();

    // Brickwall safety limiter on Master (-1 dBFS threshold)
    this.limiter = this.ctx.createDynamicsCompressor();
    this.limiter.threshold.value = -2.5;
    this.limiter.knee.value = 4;
    this.limiter.ratio.value = 18;
    this.limiter.attack.value = 0.002;
    this.limiter.release.value = 0.14;
    this.limiter.connect(this.ctx.destination);

    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.48;
    this.master.connect(this.limiter);

    this.musicBus = this.ctx.createGain();
    this.musicBus.gain.value = 0.72;
    this.backing=this.ctx.createGain();
    this.musicBus.connect(this.backing).connect(this.master);

    this.impactBus = this.ctx.createGain();
    this.impactBus.gain.value = 0.95;
    this.impactBus.connect(this.master);

    this.sfxBus = this.ctx.createGain();
    this.sfxBus.gain.value = 0.85;
    this.sfxBus.connect(this.master);

    this.voiceBus = this.ctx.createGain();
    this.voiceBus.gain.value = 0.82;
    this.voiceBus.connect(this.master);

    this.setVolumes(this.musicVolume, this.effectsVolume, this.voiceVolume);
    this.warmLine('up');
    this.warmLine('down');
    document.addEventListener('visibilitychange',()=>{ if(document.hidden)this.stopLine(); });
    void this.load();
    window.setInterval(() => this.score(), 280);
  }

  setMuted(m: boolean): void {
    this.muted = m;
    if(m)this.stopLine();
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(m ? 0 : 0.48, this.ctx.currentTime, 0.035);
    }
  }

  setVolumes(music: number, effects: number, voice = effects): void {
    this.musicVolume = music;
    this.effectsVolume = effects;
    this.voiceVolume = voice;
    if(voice<=.01)this.stopLine();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const m = AudioEngine.loudness(music);
    const e = AudioEngine.loudness(effects);
    this.musicBus?.gain.cancelScheduledValues(now);
    this.musicBus?.gain.setTargetAtTime(m * 0.72, now, 0.04);
    this.sfxBus?.gain.setTargetAtTime(e * 0.85, now, 0.04);
    this.impactBus?.gain.setTargetAtTime(e * 0.95, now, 0.04);
    this.voiceBus?.gain.setTargetAtTime(AudioEngine.loudness(voice) * 0.82, now, 0.04);
  }

  /** Sidechain ducking: dips music smoothly under heavy explosions or voice comms */
  duckMusic(amountLinear = 0.32, releaseSec = 0.38): void {
    if (!this.ctx || !this.musicBus) return;
    const t = this.ctx.currentTime;
    this.musicBus.gain.cancelScheduledValues(t);
    const m = AudioEngine.loudness(this.musicVolume);
    this.musicBus.gain.setTargetAtTime(m * amountLinear, t, 0.014);
    this.musicBus.gain.setTargetAtTime(m * 0.72, t + 0.08, releaseSec * 0.4);
  }

  private panNode(wx: number, targetBus: AudioNode): AudioNode {
    if (!this.ctx || !this.ctx.createStereoPanner) return targetBus;
    const p = this.ctx.createStereoPanner();
    p.pan.value = Math.max(-0.85, Math.min(0.85, ((wx ?? W / 2) / W) * 2 - 1));
    p.connect(targetBus);
    return p;
  }

  /** Keep concurrent decodes bounded on mobile. Music is independent of the physics clock. */
  private async load(): Promise<void> {
    const queue = [...effects.map(n => n+'0'), 'home','dive',
      ...effects.filter(n => n !== 'dash' && n !== 'shotgun').map(n => n+'1'), 'boss'];
    if (navigator.maxTouchPoints > 0) queue.unshift('keycaps');
    const worker = async () => {
      while (queue.length) {
        const name = queue.shift()!;
        await this.fetchClip(name);
      }
    };
    await Promise.all([worker(),worker(),worker(),worker()]);
  }

  private score(): void {
    const ctx = this.ctx;
    if (!ctx || !this.musicBus || ctx.state !== 'running') return;
    const name = !this.isPlaying || document.hidden ? '' : this.hasBoss ? 'boss' : this.safeMode ? 'home' : 'dive';
    if (this.track?.name === name) return;
    const clip = this.clips.get(name);
    if (name && !clip) return;
    const t = ctx.currentTime;
    if (this.track) {
      this.track.fade.gain.setTargetAtTime(0,t,.17);
      this.track.player.stop(t+1);
      this.track = undefined;
    }
    if (!clip) return;
    const player = ctx.createBufferSource();
    player.buffer = clip;
    player.loop = true;
    const fade = ctx.createGain();
    fade.gain.value = 0;
    fade.gain.setTargetAtTime(.62,t,.23);
    player.connect(fade).connect(this.musicBus);
    player.start();
    this.track = {name, player, fade};
  }

  warmKeycaps(): void {
    if (this.ctx) void this.fetchClip('keycaps');
  }

  playKey(key:TouchKey, kind:'press'|'blocked'|'release'):void {
    // Drop late feedback instead of queuing it behind decoding or dialogue.
    if (!this.ctx || this.muted || this.effectsVolume <= .01 || this.speech || this.active >= 10) return;
    const cue = kind==='release' ? 'keyPeel' : kind==='blocked' ? 'keyDud' : byKey[key];
    const slot = keyCues.indexOf(cue);
    const volume = kind==='press' ? .38 : kind==='blocked' ? .29 : .22;
    this.hit(cue,W/2,volume,1,kind==='press' ? .075 : .14,this.sfxBus,slot);
  }

  private hit(name: Sound, x = W/2, level = .65, rate = 1, gap = .065, bus = this.sfxBus, keySlot?:number): void {
    const ctx = this.ctx;
    if (!ctx || !bus || this.muted || ctx.state !== 'running' || this.active >= 22) return;
    if (this.active >= 16 && bus === this.sfxBus) return;
    const t = ctx.currentTime;
    if (t - (this.played.get(name) ?? -5) < gap) return;
    const take = this.takes.get(name) ?? 0;
    const clip = keySlot === undefined
      ? this.clips.get(name + (take % 2)) ?? this.clips.get(name+'0')
      : this.clips.get('keycaps');
    if (!clip) return;
    this.takes.set(name,take + 1);
    this.played.set(name,t);
    const src = ctx.createBufferSource();
    src.buffer = clip;
    src.playbackRate.value = Math.max(.52, Math.min(2.4, rate * (1 + ((take*7)%11-5)*.009)));
    const gain = ctx.createGain();
    gain.gain.value = Math.min(1.5,level);
    const pan = this.panNode(x,bus);
    src.connect(gain).connect(pan);
    this.active++;
    src.onended = () => {
      this.active--;
      src.disconnect();
      gain.disconnect();
      if (pan !== bus) pan.disconnect();
    };
    if (keySlot === undefined) src.start();
    else src.start(0,(keySlot*2 + take%2)*.25,.21);
  }

  react(mood: Mood, x=W/2): void {
    const voice = reactions[mood];
    if (this.speech || !this.ctx || !voice || this.ctx.currentTime - this.lastVoice < 1.65) return;
    this.lastVoice = this.ctx.currentTime;
    this.hit(voice,x,.59,.9 + (names.indexOf(mood) % 9) * .058,.5,this.voiceBus);
  }

  /** A direct request in the album may be the first gesture that enables audio. */
  private preview = 0;
  async audition(mood: Mood) {
    this.init();
    const voice = reactions[mood];
    if (!voice || !this.ctx || this.speech || this.muted) return;
    const token = ++this.preview;
    const at = performance.now();
    const request = this.request;
    await this.fetchClip(voice + '0');
    if (token !== this.preview || request !== this.request || performance.now() - at > 950 || document.hidden) return;
    this.hit(voice, W/2, .74, 1, .45, this.voiceBus);
  }

  playDeath(x:number):void {
    this.hit('death',x,1,.95,.6,this.voiceBus);
    this.hit('burst',x,.72);
    this.hit('gib',x,.58,.97,.2,this.impactBus);
    this.duckMusic(.15,.7);
  }
  /** Quiet, spatial props. Dialogue keeps the foreground even on a phone speaker. */
  playFoley(sound:typeof effects[number],x:number,level:number,rate:number):void {
    const vocal=sound==='snore'||sound==='wow'||sound==='strain';
    this.hit(sound,x,level*(this.speech ? .58 : 1),rate,.065,vocal?this.voiceBus:this.sfxBus);
  }

  /** The glass of the front page: it creaks as long as it holds, and then it does not. `x` is -1 to 1. */
  private creak?: AudioBufferSourceNode;
  playGlass(what: 'creak' | 'break', x: number): void {
    const { ctx } = this;
    const clip = this.clips.get(`more/glass-${what}-1`);
    if (!ctx || !clip || !this.impactBus || this.muted) return;
    this.creak?.stop();
    const src = ctx.createBufferSource();
    src.buffer = clip;
    src.connect(this.panNode((x * 0.5 + 0.5) * W, this.impactBus));
    src.start();
    this.creak = what === 'creak' ? src : undefined;
  }

  playStick(x:number):void { this.hit('wall',x,.8); }
  playTear(x:number):void { this.hit('tear',x,.77); }
  // Keep the reserved impact channels for timing cues when the ordinary effects pool is busy.
  playPulse(): void {
    this.hit('pulse', W/2, .75, 1, .32, this.impactBus);
  }
  playSpikes(x: number, armed: boolean): void {
    this.hit(armed ? 'prick' : 'skewer', x, armed ? .53 : .42, 1, .09, this.impactBus);
  }
  playJelly(x: number, charging: boolean, distance: number): void {
    if (distance >= 420) return;
    const gain = .55 - .34 * (distance / 420);
    this.hit(charging ? 'charge' : 'arc', x, gain, 1, .11, this.impactBus);
  }
  playWater(x: number, speed: number): void {
    const hard = Math.min(1, Math.abs(speed) / 700);
    this.hit('plunge', x, .26 + hard * .5, 1.28 - hard * .42, .16);
  }
  playCascade(x: number): void {
    this.hit('cascade', x, .45, .94, .22);
  }
  playSquish(pitch=1,vol=.2,x=W/2):void {
    this.hit(vol<.08?'drip':pitch<.82?'splash':'land',x,vol*2.35,.67+pitch*.33,vol<.08?.19:.075);
  }
  playJump(power=1,x=W/2):void { this.hit('jump',x,.74,power,.07); }
  playDash(x=W/2,isBlink=false):void { this.hit('dash',x,.74,isBlink?1.46:1); }
  playTrick(tier:number,perfect:boolean,x=W/2):void { this.hit('card',x,perfect?.63:.36,.92+tier*.12); }
  playStompDiveWhistle(x=W/2):void { this.hit('dash',x,.72,.69); }
  playFall(x=W/2):void { this.hit('dash',x,.51,.85); }
  playSwoosh(fast:number,x=W/2):void { this.hit('dash',x,.29,1+fast*.32,.24); }
  playLanding(level:number,x=W/2):void {
    this.hit('land',x,.95,.74+level*.1,.08,this.impactBus);
    if (level>1) this.hit('card',x,.5,1.15+level*.1);
  }
  playGearBite(x=W/2):void { this.hit('saw',x,.91,1,.2,this.impactBus); this.duckMusic(); }
  playWarning(x=W/2):void { this.hit('danger',x,1.03,1,.36,this.impactBus); }
  playCyberWeapon(kind:'pistol'|'shotgun'|'smart'|'railgun'|'monowire'|'graviton'|'saw',x=W/2):void {
    const [name,rate] = ({pistol:['pistol',1],shotgun:['shotgun',1],smart:['pistol',1.45],
      railgun:['rail',1.1],monowire:['tear',1.35],graviton:['rail',.57],saw:['saw',1.36]} as const)[kind];
    this.hit(name,x,.53,rate,.055);
  }
  playRipperSurgery():void { this.hit('metal'); this.hit('splash',W/2,.83,.75); }
  playStomp(combo=1,timed=false,x=W/2):void { this.hit('splash',x,.87,.82+Math.min(8,combo)*.058); if(timed)this.hit('coin',x,.42); }
  playRune(note:number,x=W/2,strength=1):void { this.hit('glass',x,.65*strength,.78*2**(note/9)); }
  playGem(x=W/2):void { this.hit('coin',x,.51,1.42,.045); }
  playCoin(hard:number,pitch=1):void { this.hit('coin',W/2,.25+.3*hard,pitch); }
  playCount(share:number):void { this.hit('button',W/2,.35,1+share); }
  playChest(what:'land'|'rattle'|'open',heavy=.5):void {
    this.hit(what==='land'?'wood':what==='rattle'?'metal':'chest',W/2,.72,1.13-.26*heavy);
  }
  playFeverFanfare():void { this.hit('glass'); this.react('triumph'); }
  playExplosion(x=W/2,big=false):void { this.hit('burst',x,big?1:.72,big?.73:1,.09,this.impactBus); this.duckMusic(); }
  playCrystalBreak(x=W/2):void { this.hit('glass',x); }
  playWoodBreak(x=W/2):void { this.hit('wood',x); }
  playChomp(x:number):void {
    this.hit('metal',x,.46,1.66,.08,this.impactBus);
    this.hit('splash',x,.54,1.27,.08,this.impactBus);
  }
  playArmorClang(x=W/2):void { this.hit('metal',x); }
  playHurt():void { this.hit('splash',W/2,.82,.79); this.react('hurt'); }
  playBridgeRetract():void { this.hit('warn',W/2,.62,.68); }
  playVoiceComms(tone:'kaelen'|'overseer'|'vex'|'ripper'='kaelen'):void {
    this.hit(tone==='vex'?'wow':'radio',W/2,.83,{kaelen:1.04,overseer:.65,vex:1.34,ripper:.88}[tone],.25,this.voiceBus);
    this.duckMusic();
  }
  playUiMove():void { this.hit('button',W/2,.49); }
  playSkillTick(pct:number):void { this.hit('button',W/2,.45,.9+pct); }
  playSkillUnlock():void { this.hit('card'); }
  playUiHover():void { this.hit('button',W/2,.24,1.27,.09); }
  playDopamineReward(tier:'standard'|'epic'|'iconic'='epic'):void {
    this.hit('card',W/2,.8,{standard:.92,epic:1.13,iconic:1.38}[tier]);
    if (tier==='iconic') this.hit('chest');
  }
  playComboMilestone(tier:number):void { this.hit('coin',W/2,.63,1+tier*.12); this.react('joy'); }
}
export const sfx = new AudioEngine();
