import { sound } from './Packs';
import { Ear, type Lips } from '../ui/face/Lips';
import type { TouchKey } from '../input/TouchLayout';
import type { Tip, VoiceLine } from './Lines';
import { lang } from '../i18n';
const lineRoot='lines/'+lang+'/';
import { W } from '../core/Constants';

import type { Mood } from '../rendering/vex/Face';
import type { EnemyType } from '../world/Entities';
import { LOOPS } from './Bank.generated';
import { TRACKS } from './Tracks.generated';
import { SoundBank, groupOf, type Group, type SoundName, type Take } from './SoundBank';

export const effects = ['button','jump','land','drip','wall','tear','coin','pistol','danger','dash','splash','ouch','flip','burst','death','saw','card','metal','glass','shotgun','rail','wood','radio','warn','chest','giggle','strain','lick','wow',
  'pulse','prick','skewer','charge','arc','plunge','cascade','gib',
  'smooch','belch','snore','snicker','whimper','dazed'] as const;
// Two 250 ms slots per cue in keycaps.mp3. Separate mixer names keep the pop
// from stealing the cooldown of the actual jump, dash or other world sound.
export const keyCues = ['keyJump','keyDash','keyRope','keyParry','keyDud','keyPeel'] as const;
type KeyCue = typeof keyCues[number];
const byKey:Record<TouchKey,KeyCue> = {jump:'keyJump',dash:'keyDash',grapple:'keyRope',chrono:'keyParry'};
type Sound = typeof effects[number] | KeyCue;
type Bus = 'sfx' | 'impact' | 'voice';
export type LoopName = (typeof LOOPS)[number];

/** What the old names are called in the banks, where the old takes lie among many new ones. */
const NOW: Partial<Record<Sound, SoundName>> = {
  button: 'ui-tap', jump: 'hop', land: 'land-firm', drip: 'drip', wall: 'cling', tear: 'rip', coin: 'coin',
  pistol: 'pistol', dash: 'dash', splash: 'splat-big', ouch: 'yelp', burst: 'burst-goo', card: 'ui-card',
  metal: 'hit-armour', glass: 'burst-crystal', shotgun: 'shotgun', rail: 'rail', wood: 'beam', giggle: 'vex-ha',
  strain: 'vex-effort', lick: 'vex-lick', wow: 'gasp', skewer: 'spikes', plunge: 'land-water', gib: 'guts',
  smooch: 'vex-kiss', belch: 'vex-burp', snore: 'vex-snore', snicker: 'vex-evil', whimper: 'sob', dazed: 'vex-dizzy',
};
/** These have no newer version. */
const ALONE = effects.filter(n => !NOW[n]);

/** What each face sounds like. One of them is picked, so the same face is not the same sound. */
const reactions: Record<Mood, readonly SoundName[]> = {
  calm: [], aim: [], focus: [],
  menace: ['vex-evil', 'grumble'], content: ['vex-phew', 'vex-smack', 'vex-hum'], happy: ['vex-ha', 'laugh', 'whoop'],
  joy: ['whoop', 'vex-tada', 'laugh'], whee: ['whoop', 'vex-hup'], stars: ['gasp', 'vex-tada'],
  triumph: ['vex-tada', 'whoop'], cocky: ['vex-ha', 'vex-whistle'], cool: ['vex-whistle', 'vex-smack'],
  fierce: ['grumble', 'vex-effort'], grit: ['vex-effort', 'grumble'], strain: ['vex-effort'], wow: ['gasp'],
  falling: ['gasp', 'vex-ohno'], scared: ['vex-ohno', 'vex-chatter', 'gasp'], hurt: ['yelp', 'vex-oof'],
  dizzy: ['vex-dizzy'], weary: ['vex-phew', 'vex-yawn'], sick: ['vex-burp', 'vex-eww', 'vex-gulp'],
  curious: ['gasp', 'vex-blink'], yawn: ['vex-yawn'], sleepy: ['vex-yawn', 'vex-smack'], doze: ['vex-snore'],
  whistle: ['vex-whistle', 'vex-hum'], proud: ['vex-tada', 'vex-ha'], cheeky: ['vex-raspberry', 'vex-ha'],
  evil: ['vex-evil'], crosseyed: ['vex-dizzy', 'vex-hic'], love: ['vex-kiss'], rich: ['vex-ha', 'laugh'],
  rush: ['whoop', 'vex-hup'], puffed: ['vex-effort', 'vex-phew'], shiver: ['vex-chatter'], angry: ['grumble', 'vex-raspberry'],
  shock: ['gasp', 'yelp'], sob: ['sob', 'vex-sorry'], dazed: ['vex-dizzy', 'vex-hic'], wince: ['vex-oof', 'yelp'],
  phew: ['vex-phew'], smug: ['vex-evil', 'vex-ha'], starry: ['gasp', 'vex-tada'], goofy: ['vex-raspberry', 'laugh', 'vex-hic'],
  bliss: ['vex-hum', 'vex-lick'], rage: ['grumble', 'vex-effort', 'vex-evil'], brave: ['sob', 'vex-ha', 'vex-phew'], panic: ['vex-ohno', 'yelp', 'vex-chatter'], yuck: ['vex-eww', 'vex-raspberry'], sly: ['vex-evil', 'laugh', 'vex-smack'],
  yum: ['vex-smack', 'vex-chew', 'vex-lick'],
};
const pickOf = <T>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)];

/** What comes out of something that is hit, and what falls down afterwards. */
const STUFF: Record<'wet' | 'metal' | 'glass' | 'bone', { splash: SoundName; rain: SoundName }> = {
  wet: { splash: 'splat-big', rain: 'bits' }, metal: { splash: 'burst-robot', rain: 'bolts' },
  glass: { splash: 'burst-crystal', rain: 'glassbits' }, bone: { splash: 'bones', rain: 'bits' },
};
const INSIDE: Partial<Record<EnemyType, keyof typeof STUFF>> = {
  spider: 'metal', drone: 'metal', turret: 'metal', mech: 'metal', gripen: 'metal', prism: 'glass', mimic: 'glass', thorn: 'bone', scissor: 'metal', worm: 'metal', frog: 'glass', floor: 'bone', stamp: 'bone',
};
const BOSSES = ['borr', 'kryo', 'kolos', 'smed', 'seraf', 'eye'] as const;
/** These three were here before the others and are one loop from end to end. */
const FIRST_SONGS = { home: [130.2, 0, 0, 0], dive: [130.2, 0, 0, 0], boss: [130.2, 0, 0, 0] } as const;
const SONGS: Readonly<Record<string, readonly number[]>> = { ...TRACKS, ...FIRST_SONGS };
export type Song = keyof typeof TRACKS | keyof typeof FIRST_SONGS;
/** Decoded music is big, so only the latest few are kept. */
const SONGS_KEPT = 3;
export type BossSound = 'roar' | 'attack' | 'hurt' | 'die';
export type Ground = 'stone' | 'wood' | 'ice' | 'metal' | 'water' | 'soft';
export type DeathSound = 'saw' | 'pancake' | 'spikes' | 'pop';

/** The late arrivals have two sounds each. When it hurts they say the same thing, only higher. */
const MUTE = new Set<EnemyType>(['stamp', 'scissor', 'floor', 'frog', 'clerk', 'worm', 'fake', 'hush']);
export const voiceOf = (type: EnemyType, what: 'call' | 'hurt' | 'die'): SoundName => `${type}-${what === 'hurt' && MUTE.has(type) ? 'call' : what}` as SoundName;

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
  private ear?: Ear;

  get guidePlaying(): boolean { return this.speech?.name.startsWith('rec-help-') ?? false; }
  stopGuide(): void { if (this.guidePlaying) this.stopLine(); }
  get linePlaying(): boolean { return !!this.speech; }

  get canSpeak() {
    return !this.muted && this.narration && this.voiceVolume>.01;
  }

  lineProgress(name:VoiceLine) {
    const active=this.speech;
    if(!this.ctx || active?.name!==name || !active.source.buffer)return null;
    return Math.min(1,(this.ctx.currentTime-active.started)/active.source.buffer.duration);
  }

  /** What the mouth of whoever speaks looks like right now, heard from the voice itself. Null when nobody does. */
  lips(): Lips | null {
    return this.speech && this.ear ? this.ear.hear() : null;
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
    const task=sound(key).then(async bytes=>{
      if(!this.ctx)return;
      const buffer=await this.ctx.decodeAudioData(bytes);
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
      this.clips.set(key, await new OfflineAudioContext(1, 1, 44100).decodeAudioData(await sound(key)));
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
      performance.now()-started>(/^(talk|[kp]\d)/.test(name)?3500:650))return false;
    const source=ctx.createBufferSource();
    source.buffer=clip;
    const fade=ctx.createGain();
    fade.gain.value=1.38;
    source.connect(fade).connect(this.voiceBus);
    this.listen(fade);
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

  private listen(voice: AudioNode): void {
    this.ear ??= new Ear(this.ctx!.createAnalyser());
    this.ear.reset();
    voice.connect(this.ear.node);
  }

  /** Somebody else decides what is played: the director stays away while a film is on. */
  taken = false;

  /** A line out of the film. With `far` it echoes up out of the hole. */
  film(n: number, far = false): Promise<void> {
    return this.recorded(`film-${n}`, { far, only: () => this.taken });
  }

  /** Any other recorded line. `far` echoes for a long time, `near` like somebody in an empty hall. */
  async recorded(name: string, how: { far?: boolean; near?: boolean; only?: () => boolean } = {}): Promise<void> {
    const key = lineRoot + name;
    this.stopLine();
    const token = this.request;
    const clip = this.clips.get(key) ?? (await this.fetchClip(key));
    const { ctx, voiceBus } = this;
    if (!ctx || !clip || !voiceBus || token !== this.request || this.muted || !this.narration || document.hidden || how.only?.() === false) return;
    const source = ctx.createBufferSource();
    source.buffer = clip;
    const fade = ctx.createGain();
    fade.gain.value = how.far ? 1 : 1.38;
    source.connect(fade).connect(voiceBus);
    this.listen(fade);
    if (how.far || how.near) {
      const back = ctx.createDelay(1), less = ctx.createGain(), dull = ctx.createBiquadFilter();
      back.delayTime.value = how.far ? 0.34 : 0.11;
      less.gain.value = how.far ? 0.46 : 0.24;
      dull.frequency.value = how.far ? 1500 : 2600;
      fade.connect(back).connect(dull).connect(less).connect(voiceBus);
      less.connect(back);
      setTimeout(() => [fade, back, less, dull].forEach((x) => x.disconnect()), clip.duration * 1000 + 4000);
    }
    const spoken = { source, fade, name: `rec-${name}` as VoiceLine, started: ctx.currentTime };
    this.speech = spoken;
    this.backing?.gain.setTargetAtTime(0.34, ctx.currentTime, 0.03);
    source.onended = () => {
      if (this.speech !== spoken) return;
      this.speech = undefined;
      this.backing?.gain.setTargetAtTime(1, ctx.currentTime, 0.2);
    };
    source.start();
  }

  private static?: { source: AudioBufferSourceNode; band: BiquadFilterNode; gain: GainNode };

  /** Radio noise, for as long as somebody asks for it. `tone` is where in the air it lies, in hertz. */
  hiss(level: number, tone = 1400): void {
    const { ctx, sfxBus } = this;
    if (!ctx || !sfxBus) return;
    if (level <= 0 || this.muted) {
      const s = this.static;
      if (!s) return;
      this.static = undefined;
      s.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.08);
      s.source.stop(ctx.currentTime + 0.5);
      s.source.onended = () => [s.source, s.band, s.gain].forEach((n) => n.disconnect());
      return;
    }
    if (!this.static) {
      const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), data = buffer.getChannelData(0);
      let slow = 0;
      for (let i = 0; i < data.length; i++) {
        slow = slow * 0.9994 + (Math.random() - 0.5) * 0.02;
        data[i] = (Math.random() * 2 - 1) * (0.55 + slow * 3) + (Math.random() < 0.0006 ? 0.9 : 0);
      }
      const source = ctx.createBufferSource(), band = ctx.createBiquadFilter(), gain = ctx.createGain();
      source.buffer = buffer;
      source.loop = true;
      band.type = 'bandpass';
      band.Q.value = 0.7;
      gain.gain.value = 0;
      source.connect(band).connect(gain).connect(sfxBus);
      source.start();
      this.static = { source, band, gain };
    }
    this.static.gain.gain.setTargetAtTime(level * 0.17, ctx.currentTime, 0.06);
    this.static.band.frequency.setTargetAtTime(tone, ctx.currentTime, 0.05);
  }

  warmFilm(numbers: readonly number[]): void {
    if (this.ctx && this.narration && !this.muted) for (const n of numbers) void this.fetchClip(`${lineRoot}film-${n}`);
  }

  private readonly clips = new Map<string,AudioBuffer>();
  private readonly played = new Map<string,number>();
  private readonly bank = new SoundBank();
  private readonly drawn: Take = { buffer: null!, start: 0, length: 0 };
  private readonly takes = new Map<Sound,number>();
  private track?: { name:Song; player:AudioBufferSourceNode; fade:GainNode; started:number; until:number };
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
    this.tone=this.ctx.createBiquadFilter();
    this.tone.type='lowpass';
    this.tone.frequency.value=20000;
    this.tone.Q.value=.4;
    this.musicBus.connect(this.tone).connect(this.backing).connect(this.master);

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
    const core: Group[] = ['move', 'ui', 'gore', 'vex'];
    const queue: string[] = [];
    if (navigator.maxTouchPoints > 0) queue.push('keycaps');
    queue.push(...ALONE.flatMap(n => [n + '0', n + '1']));
    const banks = async () => {
      for (const g of core) await this.bank.want(g);
      // An old copy of the page without the banks still has its old sounds.
      if (!core.every(g => this.bank.has(g))) queue.push(...effects.flatMap(n => n === 'dash' || n === 'shotgun' ? [n + '0'] : [n + '0', n + '1']));
      await this.bank.want('guns');
      await this.bank.want('prize');
      await this.bank.want('death');
    };
    const worker = async () => {
      while (queue.length) await this.fetchClip(queue.shift()!);
    };
    await Promise.all([banks(), worker(), worker()]);
    await worker();
  }

  /** Fetches a bank a little before it is needed. */
  want(...groups: Group[]): void {
    if (this.ctx && !this.muted) for (const g of groups) void this.bank.want(g);
  }

  /** For something that has to be heard on the dot. Waits no longer than that many seconds. */
  async ready(group: Group, most: number): Promise<void> {
    if (!this.ctx || this.muted) return;
    await Promise.race([this.bank.want(group), new Promise((r) => setTimeout(r, most * 1000))]);
  }

  // ---------------------------------------------------------------- Music
  private pool: readonly Song[] = [];
  private rush = false;
  private readonly songs = new Map<Song, AudioBuffer>();
  private readonly tuning = new Set<Song>();
  private quietUntil = 0;
  private tone?: BiquadFilterNode;

  /** What may be played here. The song goes on if it is one of them; else the next one takes over on the beat, or at once. */
  setMusic(pool: readonly Song[], atOnce = false): void {
    this.pool = pool;
    this.rush = atOnce;
  }

  /** Music as from behind a closed door, 0 to 1. */
  muffle(amount: number): void {
    if (!this.tone || !this.ctx) return;
    const hz = 20000 * (420 / 20000) ** Math.max(0, Math.min(1, amount));
    if (Math.abs(this.tone.frequency.value - hz) > 40) this.tone.frequency.setTargetAtTime(hz, this.ctx.currentTime, .16);
  }

  /** The music stops dead and stays away for a while. */
  hush(seconds: number): void {
    if (!this.ctx) return;
    this.quietUntil = this.ctx.currentTime + seconds;
    this.fadeSong(this.ctx.currentTime, .05);
  }

  wantSong(name: Song): void {
    if (!this.ctx || this.songs.has(name) || this.tuning.has(name) || this.musicVolume <= .01) return;
    this.tuning.add(name);
    const own = name in FIRST_SONGS ? name : 'music/' + name;
    void fetch(`./audio/${own}.mp3`)
      .then(async answer => {
        if (!answer.ok) throw new Error(name);
        const buffer = await new OfflineAudioContext(2, 1, navigator.maxTouchPoints > 0 ? 32000 : 44100).decodeAudioData(await answer.arrayBuffer());
        for (const old of this.songs.keys()) {
          if (this.songs.size < SONGS_KEPT) break;
          if (old !== this.track?.name && !this.pool.includes(old)) this.songs.delete(old);
        }
        this.songs.set(name, buffer);
        this.tuning.delete(name);
      })
      // Later, not at once: there may be no network.
      .catch(() => void window.setTimeout(() => this.tuning.delete(name), 9000));
  }

  private fadeSong(at: number, soft: number): void {
    const { track } = this;
    if (!track) return;
    track.fade.gain.cancelScheduledValues(at);
    track.fade.gain.setTargetAtTime(0, at, soft);
    track.player.stop(at + soft * 6);
    this.track = undefined;
  }

  private score(): void {
    const { ctx, pool, track } = this;
    if (!ctx || !this.musicBus || ctx.state !== 'running') return;
    const t = ctx.currentTime;
    if (document.hidden || !pool.length || t < this.quietUntil) {
      this.fadeSong(t, .17);
      return;
    }
    const stays = track && pool.includes(track.name);
    if (stays && (t < track.until || pool.length < 1)) return;
    const name = pool[(pool.indexOf(track?.name ?? this.lastSong!) + 1) % pool.length];
    const clip = this.songs.get(name);
    if (!clip) {
      this.wantSong(name);
      // What belongs to another place does not go on for ever because the next one is slow.
      if (track && !stays && this.rush) this.fadeSong(t, .1);
      return;
    }
    const [bpm, first, from, to] = SONGS[name];
    // The change comes on the first beat of the next bar of what is playing.
    let at = t + .03;
    if (track && !this.rush) {
      const bar = 240 / SONGS[track.name][0];
      const played = t + .06 - track.started;
      at = track.started + Math.ceil(played / bar) * bar;
    }
    const near = track && Math.abs(SONGS[track.name][0] - bpm) < 1;
    this.fadeSong(at, near ? .1 : this.rush ? .06 : .4);
    const player = ctx.createBufferSource();
    player.buffer = clip;
    player.loop = true;
    if (to) {
      player.loopStart = from;
      player.loopEnd = Math.min(to, clip.duration);
    }
    const fade = ctx.createGain();
    fade.gain.value = 0;
    fade.gain.setTargetAtTime(.62, at, near || this.rush ? .06 : .3);
    player.connect(fade).connect(this.musicBus);
    player.onended = () => { player.disconnect(); fade.disconnect(); };
    player.start(at, first);
    const round = to ? to - from : clip.duration;
    this.track = { name, player, fade, started: at, until: at + (to ? to - first : 0) + round * Math.max(1, Math.round(70 / round)) };
    this.lastSong = name;
  }
  private lastSong?: Song;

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
    if (!ctx || !bus || this.muted || ctx.state !== 'running' || this.active >= 28) return;
    if (this.active >= 20 && bus === this.sfxBus) return;
    const newer = keySlot === undefined && NOW[name];
    if (newer && this.sound(newer, x, level, rate, gap, bus === this.impactBus ? 'impact' : bus === this.voiceBus ? 'voice' : 'sfx')) return;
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

  /**
   * One sound out of the banks, another take every time and never quite the same pitch.
   * `after` waits that many seconds. False when it could not be heard, so the caller may try something else.
   */
  sound(name: SoundName, x = W / 2, level = .65, rate = 1, gap = .05, to: Bus = 'sfx', after = 0): boolean {
    const ctx = this.ctx;
    const bus = to === 'impact' ? this.impactBus : to === 'voice' ? this.voiceBus : this.sfxBus;
    if (!ctx || !bus || this.muted || ctx.state !== 'running' || this.active >= 28) return false;
    if (this.active >= 20 && to === 'sfx') return false;
    const t = ctx.currentTime;
    // Too soon after the last one: that one is what is heard.
    if (t + after - (this.played.get(name) ?? -5) < gap) return true;
    const take = this.drawn;
    if (!this.bank.take(name, take)) return false;
    this.played.set(name, t + after);
    const src = ctx.createBufferSource();
    src.buffer = take.buffer;
    const speed = Math.max(.45, Math.min(2.5, rate * (.965 + Math.random() * .07)));
    src.playbackRate.value = speed;
    const gain = ctx.createGain();
    gain.gain.value = Math.min(1.5, level * (.92 + Math.random() * .12));
    const pan = this.panNode(x, bus);
    src.connect(gain).connect(pan);
    this.active++;
    src.onended = () => {
      this.active--;
      src.disconnect();
      gain.disconnect();
      if (pan !== bus) pan.disconnect();
    };
    src.start(t + after, take.start, take.length + .02);
    return true;
  }

  /** What a face sounds like. Vex says one thing at a time. */
  react(mood: Mood, x=W/2): void {
    const list = reactions[mood];
    if (list.length) this.say(pickOf(list), x, .62, 1.65);
  }

  /** Vex's own mouth. `rest` is how long it has to have been quiet. */
  say(name: SoundName, x = W / 2, level = .62, rest = .7, after = 0): boolean {
    if (this.speech || !this.ctx || this.ctx.currentTime + after - this.lastVoice < rest) return false;
    if (!this.sound(name, x, level, 1, .1, 'voice', after)) return false;
    this.lastVoice = this.ctx.currentTime + after;
    return true;
  }

  /** A direct request in the album may be the first gesture that enables audio. */
  private preview = 0;
  async audition(mood: Mood) {
    this.init();
    const list = reactions[mood];
    if (!list.length || !this.ctx || this.speech || this.muted) return;
    const token = ++this.preview;
    const at = performance.now();
    const request = this.request;
    const name = pickOf(list);
    await this.bank.want(groupOf(name));
    if (token !== this.preview || request !== this.request || performance.now() - at > 950 || document.hidden) return;
    this.sound(name, W / 2, .74, 1, .3, 'voice');
  }

  // ---------------------------------------------------------------- Things that sound the whole time
  private readonly running = new Map<LoopName, { src: AudioBufferSourceNode; gain: GainNode; level: number }>();
  /** Turns a loop up or down. Call it as often as you like; at zero it fades away and stops. */
  loop(name: LoopName, level: number, rate = 1): void {
    const { ctx } = this;
    const on = this.running.get(name);
    if (!ctx || !this.sfxBus || (!on && (level < .01 || this.muted))) return;
    const t = ctx.currentTime;
    if (on) {
      if (Math.abs(on.level - level) > .015 || (level < .01 && on.level > 0)) {
        on.level = level < .01 ? 0 : level;
        on.gain.gain.setTargetAtTime(on.level, t, level < .01 ? .3 : .12);
      }
      on.src.playbackRate.setTargetAtTime(rate, t, .1);
      if (level < .01) {
        on.src.stop(t + 1.6);
        this.running.delete(name);
      }
      return;
    }
    const key = `bank/${name}`;
    const buffer = this.clips.get(key);
    if (!buffer) return void this.fetchClip(key);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    // The first and last hundredths are padding from the file format.
    src.loopStart = .06;
    src.loopEnd = buffer.duration - .06;
    src.playbackRate.value = rate;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    gain.gain.setTargetAtTime(level, t, .25);
    src.connect(gain).connect(this.sfxBus);
    src.onended = () => { src.disconnect(); gain.disconnect(); };
    src.start(t, .06 + Math.random() * (buffer.duration - .2));
    this.running.set(name, { src, gain, level });
  }

  private room?: LoopName;
  /** The air of the place Vex is in. */
  ambience(name: LoopName | undefined, level = .3): void {
    if (this.room && this.room !== name) this.loop(this.room, 0);
    this.room = name;
    if (name) this.loop(name, level);
  }

  // ---------------------------------------------------------------- Monsters, bosses, Vex
  /** Something that lives down there opens its mouth, is hit or comes apart. */
  foe(type: EnemyType, what: 'call' | 'hurt' | 'die', x: number, level = 1): void {
    const bus: Bus = what === 'call' ? 'sfx' : 'impact';
    this.sound(voiceOf(type, what), x, (what === 'call' ? .3 : what === 'hurt' ? .5 : .74) * level, what === 'hurt' && MUTE.has(type) ? 1.45 : 1, what === 'call' ? .6 : .07, bus);
    const { splash, rain } = STUFF[INSIDE[type] ?? 'wet'];
    if (what === 'die') {
      this.sound(splash, x, .62, 1, .06, 'impact');
      this.sound(rain, x, .4, 1, .2, 'sfx', .24 + Math.random() * .1);
      this.duckMusic(.42, .3);
    } else if (what === 'hurt') this.sound(splash === 'splat-big' ? 'splat-small' : 'hit-armour', x, .34, 1, .06);
  }

  boss(tier: number, what: BossSound, x: number): void {
    const name = `${BOSSES[Math.min(5, tier)]}-${what}` as SoundName;
    this.sound(name, x, what === 'hurt' ? .62 : 1, 1, { roar: 1.4, attack: .8, hurt: .3, die: 2 }[what], 'impact');
  }

  wantBoss(tier: number): void {
    this.want('boss', `boss-${BOSSES[Math.min(5, tier)]}`);
  }

  playDeath(x: number, how: DeathSound = 'pop'): void {
    const own = ({ saw: 'death-saw', pancake: 'death-press', spikes: 'death-spikes', pop: 'death-pop' } as const)[how];
    this.lastVoice = -5;
    this.say('vex-last', x, .8, 0);
    if (!this.sound(own, x, 1, 1, .4, 'impact', .05)) this.hit('death',x,1,.95,.6,this.voiceBus);
    this.sound(how === 'saw' ? 'slice' : how === 'pancake' ? 'flatten' : how === 'spikes' ? 'hole' : 'splat-huge', x, .9, 1, .2, 'impact', .07);
    this.sound('splat-huge', x, .8, .9, .2, 'impact', .16);
    this.sound('eye-pop', x, .8, 1, .2, 'impact', .3);
    this.sound('guts', x, .6, 1, .2, 'sfx', .42);
    this.sound('bits', x, .5, 1, .2, 'sfx', .62);
    this.sound('eye-roll', x, .6, 1, .2, 'sfx', .95);
    this.duckMusic(.12,1.1);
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

  playStick(x:number):void { this.hit('wall',x,.8); this.sound('squelch',x,.3,1,.12); }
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
  /** `kind` when it is not simply a hop: in the air, off a wall, out of the rope. The strength picks the rest. */
  playJump(power=1,x=W/2,kind?:'hop-air'|'wall-kick'|'rope-release'):void {
    const name: SoundName = kind ?? (power < .9 ? 'hop-low' : power < 1.24 ? 'hop' : 'hop-high');
    const pitch = kind ? 1 : power < .9 ? .9 + power * .12 : 1 + (power - 1) * .22;
    if (!this.sound(name, x, .8, pitch, .07)) this.hit('jump',x,.74,power,.07);
    if (kind === 'rope-release') this.sound('hop-high', x, .5, 1.04);
    if (Math.random() < (power > 1.24 ? .3 : .07)) this.say('vex-hup', x, .46, 2.6, .02);
  }
  playDash(x=W/2,isBlink=false):void { this.hit('dash',x,.74,isBlink?1.46:1); }
  playTrick(tier:number,perfect:boolean,x=W/2):void { this.hit('card',x,perfect?.63:.36,.92+tier*.12); }
  playStompDiveWhistle(x=W/2):void { this.hit('dash',x,.72,.69); }
  playFall(x=W/2):void { this.hit('dash',x,.51,.85); }
  playSwoosh(fast:number,x=W/2):void { this.hit('dash',x,.29,1+fast*.32,.24); }
  private streak = 0;
  /**
   * 0 is a landing that hurt, 1 a good one and 4 a magic one. Every good one after another rings a little higher,
   * and a miss after a long row is heard to fall down again.
   */
  playLanding(level:number,x=W/2,ground:Ground='stone'):void {
    const on = ground === 'stone' ? undefined : `land-${ground}` as SoundName;
    if (level <= 0) {
      if (!this.sound('land-hard',x,1,1,.08,'impact')) this.hit('land',x,.95,.74,.08,this.impactBus);
      this.sound('flatten',x,.5,1,.1,'impact',.02);
      this.sound('splat-big',x,.5,.9);
      if (this.streak > 3) this.sound('streak-lost',W/2,.42,1,1,'sfx',.2);
      this.streak = 0;
      return;
    }
    if (!this.sound(on ?? (level > 1 ? 'land-firm' : 'land-soft'),x,.92,.96+level*.03,.08,'impact')) this.hit('land',x,.95,.74+level*.1,.08,this.impactBus);
    this.sound('splat-small',x,.4,1.02+level*.05);
    if (level < 2) return;
    const step = Math.min(7,this.streak++);
    this.hit('card',x,.32,1.02+step*.05);
    if (level >= 3) this.sound('perfect',x,level > 3 ? .85 : .6,2**(Math.min(5,step)/12),.2);
    if (level > 3) this.say(pickOf(['vex-tada','whoop','laugh'] as const),x,.6,1.2,.16);
  }
  /** Light feet: the small drop off a ledge or out of a hop. */
  playTouch(ground:Ground,x:number,hard:number):void {
    const name = ground === 'stone' ? 'land-soft' : `land-${ground}` as SoundName;
    this.sound(name,x,.16+hard*.4,1.12-hard*.16,.1);
  }
  playGearBite(x=W/2):void { this.hit('saw',x,.91,1,.2,this.impactBus); this.sound('slice',x,.7,1,.2,'impact'); this.sound('spurt',x,.6,1,.2,'sfx',.08); this.duckMusic(); }
  playWarning(x=W/2):void { this.hit('danger',x,1.03,1,.36,this.impactBus); }
  playCyberWeapon(kind:'pistol'|'shotgun'|'smart'|'railgun'|'monowire'|'graviton'|'saw'|'harpoon'|'snot',x=W/2):void {
    const [name,rate] = ({pistol:['pistol',1],shotgun:['shotgun',1],smart:['pistol',1.45],
      railgun:['rail',1.1],monowire:['tear',1.35],graviton:['rail',.57],saw:['saw',1.36],harpoon:['shotgun',1.3],snot:['splash',1.2]} as const)[kind];
    const own=({smart:'swarm',monowire:'wire',graviton:'graviton',saw:'disc',harpoon:'harpoon',snot:'snot'} as const)[kind as 'smart'];
    if(!own || !this.sound(own,x,.5,1,.055))this.hit(name,x,.53,rate,.055);
  }
  playRipperSurgery():void { this.hit('metal'); this.hit('splash',W/2,.83,.75); }
  playStomp(combo=1,timed=false,x=W/2):void {
    const up = 2 ** (Math.min(12,combo)/16);
    this.hit('splash',x,.6,.9+Math.min(8,combo)*.03);
    this.sound('head',x,.86,up,.05,'impact');
    this.sound('boing',x,.3,up);
    if(timed)this.sound('crit',x,.62,up,.05,'impact');
  }
  playRune(note:number,x=W/2,strength=1):void { this.hit('glass',x,.65*strength,.78*2**(note/9)); }
  playGem(x=W/2):void { if(!this.sound('shard',x,.5,1.05,.045))this.hit('coin',x,.51,1.42,.045); }
  playCoin(hard:number,pitch=1):void { this.hit('coin',W/2,.25+.3*hard,pitch); }
  playCount(share:number):void { this.hit('button',W/2,.35,1+share); }
  playChest(what:'land'|'rattle'|'open',heavy=.5):void {
    if(what!=='open' && this.sound(what==='rattle'?'chest-shake':'land-wood',W/2,.72,1.13-.26*heavy,.1,'impact'))return;
    this.hit(what==='land'?'wood':what==='rattle'?'metal':'chest',W/2,.72,1.13-.26*heavy);
  }
  playFeverFanfare():void { if(!this.jingle('evolve',.5))this.hit('glass'); this.react('triumph'); }
  playExplosion(x=W/2,big=false):void { this.hit('burst',x,big?1:.72,big?.73:1,.09,this.impactBus); this.duckMusic(); }
  playCrystalBreak(x=W/2):void { this.hit('glass',x); }
  playWoodBreak(x=W/2):void { this.hit('wood',x); }
  playChomp(x:number):void {
    this.hit('metal',x,.46,1.66,.08,this.impactBus);
    this.hit('splash',x,.54,1.27,.08,this.impactBus);
  }
  playArmorClang(x=W/2):void { this.hit('metal',x); }
  playHurt(x=W/2,share=.2):void {
    this.hit('splash',x,.66,1.02-share*.3);
    this.sound(share>.35?'gush':'spurt',x,.4+share*.4,1,.1,'sfx',.05);
    this.lastVoice=-5;
    this.react('hurt',x);
  }
  playBridgeRetract():void { this.hit('warn',W/2,.62,.68); }
  playVoiceComms(tone:'kaelen'|'overseer'|'vex'|'ripper'='kaelen'):void {
    this.hit(tone==='vex'?'wow':'radio',W/2,.83,{kaelen:1.04,overseer:.65,vex:1.34,ripper:.88}[tone],.25,this.voiceBus);
    this.duckMusic();
  }
  /** What the button just pressed is for. Set by whoever saw the press, used once. */
  touched?:'back'|'tab'|'no'|'buy'|'equip'|'letter';
  playUiMove():void {
    const what=this.touched;
    this.touched=undefined;
    if(what)return this.ui(what,.5);
    if(!this.sound('ui-tap',W/2,.5))this.hit('button',W/2,.49);
  }
  /** The small sounds of the menus. */
  ui(what:'back'|'tab'|'open'|'close'|'tick'|'no'|'buy'|'letter'|'type'|'equip',level=.5):void { this.sound(`ui-${what}`,W/2,level); }
  /** Something won, 0 for grey up to 6 for the rarest there is. The higher, the bigger. */
  prize(rank:number,after=0):void {
    const r=Math.max(0,Math.min(6,Math.round(rank)));
    if(!this.sound(`medal-${r+1}` as SoundName,W/2,.62+r*.05,1,.5,'impact',after))this.hit('card',W/2,.8,.92+r*.08);
    this.duckMusic(.4-r*.05,.5+r*.2);
  }
  /** A little sign comes down, or is pulled up again. */
  toast(up=false):void { this.sound(up?'toast-out':'toast-in',W/2,up?.22:.4,1,.12); }
  jingle(name:'level-up'|'new-move'|'record'|'quest-new'|'quest-step'|'quest-done'|'chapter'|'secret'|'season-up'|'season-gift'|'star'|'almost'|'revive'|'evolve'|'unlock'|'gold-rain'|'drumroll'|'stamp-day'|'tally',level=.72,after=0):boolean {
    const heard=this.sound(name,W/2,level,1,.4,'impact',after);
    if(heard && level>.5)this.duckMusic(.3,.8);
    return heard;
  }
  playSkillTick(pct:number):void { if(!this.sound('ui-tick',W/2,.4,.9+pct*.5,.03))this.hit('button',W/2,.45,.9+pct); }
  playSkillUnlock():void { if(!this.sound('star',W/2,.42,1,.12))this.hit('card'); }
  playUiHover():void { if(!this.sound('ui-tick',W/2,.26,1,.09))this.hit('button',W/2,.24,1.27,.09); }
  playDopamineReward(tier:'standard'|'epic'|'iconic'='epic'):void {
    this.prize({standard:1,epic:3,iconic:4}[tier]);
  }
  playComboMilestone(tier:number):void { if(!this.sound('streak',W/2,.6,1+tier*.07,.2))this.hit('coin',W/2,.63,1+tier*.12); this.react('joy'); }
}
export const sfx = new AudioEngine();
