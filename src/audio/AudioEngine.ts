import { W } from '../core/Constants';

/**
 * AAA Hybrid Procedural Audio Engine
 * - True dB Mixer Bus Tree: Master (Brickwall Limiter -1 dBFS) <- MusicBus, ImpactBus, SfxBus, VoiceBus, UiBus
 * - Sidechain Ducking on MusicBus during big impacts, TNT explosions, and Radio Comms
 * - Sample-Accurate WebAudio Lookahead Sequencer (zero setInterval drift during hitstops!)
 * - 6 Biome Scales x 5 Vertical Stems + Pentatonic Gem Ladder + Cyber-Weapon & Ripperdoc Surgery SFX
 */
/** A minor pentatonic, so any run of them sounds right over the music. */
const TRICK_NOTES = [440, 523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66];

/** Areas whose lead sings instead of plucks: glow, frost, town, crystal and heart. */
const SOFT_ZONES = new Set([1, 2, 4, 6, 9]);

/** Notes of a landing, from good to the best there is. */
const LANDED = [[440, 659], [494, 740, 988], [523, 784, 1047, 1568], [587, 880, 1175, 1760, 2349]] as const;

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private limiter: DynamicsCompressorNode | null = null;
  private master: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private impactBus: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private voiceBus: GainNode | null = null;
  private delay: DelayNode | null = null;
  private delayGain: GainNode | null = null;

  public muted = false;
  /** 0 to 1, as the sliders in the settings show it. Kept here because the buses do not exist until the first click. */
  private musicVolume = 1;
  private effectsVolume = 1;

  // Sequencer state
  private nextStepTime = 0;
  private step = 0;
  private schedulerId: number | null = null;
  public intensity = 0;
  public zone = 0;
  public safeMode = false;
  public isPlaying = false;
  public isFever = false;
  public hasBoss = false;

  // Pentatonic gem streak
  private gemStreak = 0;
  private lastGemTime = 0;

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
    this.musicBus.connect(this.master);

    this.impactBus = this.ctx.createGain();
    this.impactBus.gain.value = 0.95;
    this.impactBus.connect(this.master);

    this.sfxBus = this.ctx.createGain();
    this.sfxBus.gain.value = 0.85;
    this.sfxBus.connect(this.master);

    this.voiceBus = this.ctx.createGain();
    this.voiceBus.gain.value = 0.82;
    this.voiceBus.connect(this.master);

    this.delay = this.ctx.createDelay();
    this.delay.delayTime.value = 0.175;
    this.delayGain = this.ctx.createGain();
    this.delayGain.gain.value = 0.22;
    this.delay.connect(this.delayGain);
    this.delayGain.connect(this.sfxBus);

    this.setVolumes(this.musicVolume, this.effectsVolume);
    this.nextStepTime = this.ctx.currentTime + 0.05;
    this.startLookaheadScheduler();
  }

  setMuted(m: boolean): void {
    this.muted = m;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(m ? 0 : 0.48, this.ctx.currentTime, 0.035);
    }
  }

  setVolumes(music: number, effects: number): void {
    this.musicVolume = music;
    this.effectsVolume = effects;
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const m = AudioEngine.loudness(music);
    const e = AudioEngine.loudness(effects);
    this.musicBus?.gain.cancelScheduledValues(now);
    this.musicBus?.gain.setTargetAtTime(m * 0.72, now, 0.04);
    this.sfxBus?.gain.setTargetAtTime(e * 0.85, now, 0.04);
    this.impactBus?.gain.setTargetAtTime(e * 0.95, now, 0.04);
    this.voiceBus?.gain.setTargetAtTime(e * 0.82, now, 0.04);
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

  private startLookaheadScheduler(): void {
    if (this.schedulerId !== null) clearInterval(this.schedulerId);
    const SCALES = [
      [55, 65.41, 73.42, 82.41, 98, 110],         // 0: Shaft 9 (Cyber-Industrial A minor pent)
      [65.41, 73.42, 82.41, 98, 110, 130.81],     // Glowing forest (warm C major pent)
      [73.42, 87.31, 98, 110, 130.81, 146.83],    // 1: Frost Vaults (Crystalline D Dorian)
      [61.74, 65.41, 77.78, 92.5, 98, 123.47],    // 2: Acid Mire (Bio-Phrygian B)
      [58.27, 69.3, 77.78, 87.31, 103.83, 116.54], // Sunken town (Bb minor, slow water)
      [41.2, 49.0, 55, 61.74, 65.41, 82.41],      // 3: Magma Forge (Heavy Industrial E)
      [65.41, 77.78, 98, 116.54, 130.81, 155.56], // 4: Crystal Cathedral (Harmonic C minor9)
      [55, 58.27, 73.42, 77.78, 92.5, 110],       // 5: Abyssal Core (Omega Locrian/Dark Synth)
      [48.99, 58.27, 65.41, 73.42, 87.31, 97.99],  // Roots (G minor, low wood)
      [51.91, 65.41, 77.78, 87.31, 103.83, 116.54], // The heart (Ab major, a lullaby)
    ];

    this.schedulerId = window.setInterval(() => {
      if (!this.ctx || this.muted || !this.isPlaying || !this.musicBus) {
        if (this.ctx) this.nextStepTime = this.ctx.currentTime + 0.05;
        return;
      }
      const stepDur = this.isFever ? 0.118 : 0.132;
      while (this.nextStepTime < this.ctx.currentTime + 0.11) {
        this.scheduleMusicStep(this.nextStepTime, this.step++, SCALES[this.zone % SCALES.length]);
        this.nextStepTime += stepDur;
      }
    }, 30);
  }

  private scheduleMusicStep(t: number, s: number, scale: number[]): void {
    if (!this.ctx || !this.musicBus || !this.delay) return;
    if (this.safeMode) {
      // Outpost / Ripperdoc Lounge Ambient Chord
      if (s % 8 === 0) {
        [scale[0] * 2, scale[2] * 2, scale[4] * 2].forEach((f) => {
          const o = this.ctx!.createOscillator();
          const g = this.ctx!.createGain();
          o.type = 'sine';
          o.frequency.setValueAtTime(f, t);
          g.gain.setValueAtTime(0.001, t);
          g.gain.linearRampToValueAtTime(0.045, t + 0.28);
          g.gain.exponentialRampToValueAtTime(0.001, t + 1.15);
          o.connect(g);
          g.connect(this.musicBus!);
          o.start(t);
          o.stop(t + 1.2);
        });
      }
      return;
    }

    const fever = this.isFever;
    const inten = Math.min(1, this.intensity + (this.hasBoss ? 0.35 : 0) + (fever ? 0.45 : 0));

    // Stem 1: Cyberpunk Sub/Saw Bassline
    if (s % 2 === 0 || fever) {
      const o = this.ctx.createOscillator();
      const flt = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      o.type = 'sawtooth';
      const note = scale[(Math.floor(s / (fever ? 4 : 8)) * 2 + (s % 4 === 0 ? 0 : 1)) % scale.length] * (fever ? 2 : 1);
      o.frequency.setValueAtTime(note, t);
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(180 + inten * 680, t);
      flt.frequency.exponentialRampToValueAtTime(75, t + 0.19);
      g.gain.setValueAtTime(fever ? 0.13 : 0.145, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.21);
      o.connect(flt);
      flt.connect(g);
      g.connect(this.musicBus);
      o.start(t);
      o.stop(t + 0.22);
    }

    // Stem 2: Arpeggio / Crystal Lead
    if (s % 2 === 1 || inten > 0.32) {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = fever ? 'square' : SOFT_ZONES.has(this.zone) ? 'sine' : 'triangle';
      const note = scale[(s * 2 + Math.floor(s / 12)) % scale.length] * (fever ? 6 : inten > 0.65 ? 4 : 3);
      o.frequency.setValueAtTime(note, t);
      g.gain.setValueAtTime(fever ? 0.055 : 0.036 + inten * 0.042, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      o.connect(g);
      g.connect(this.musicBus);
      o.start(t);
      o.stop(t + 0.15);
    }

    // Stem 3: Kick Drum
    if (s % 4 === 0 || (inten > 0.56 && s % 8 === 6)) {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(150, t);
      o.frequency.exponentialRampToValueAtTime(32, t + 0.11);
      g.gain.setValueAtTime(0.26, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
      o.connect(g);
      g.connect(this.musicBus);
      o.start(t);
      o.stop(t + 0.14);
    }

    // Stem 4 & 5: Hats & Snare at high intensity
    if (inten > 0.28 && s % 2 === 1) this.scheduleNoiseAt(t, 0.034, 4200, 0.04 + inten * 0.04, 'highpass', this.musicBus);
    if (inten > 0.44 && s % 8 === 4) this.scheduleNoiseAt(t, 0.088, 1550, 0.12, 'bandpass', this.musicBus);
  }

  private scheduleNoiseAt(t: number, dur: number, freq: number, vol: number, ftype: BiquadFilterType, dest: AudioNode): void {
    if (!this.ctx || this.muted) return;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.35));
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const flt = this.ctx.createBiquadFilter();
    flt.type = ftype;
    flt.frequency.setValueAtTime(freq, t);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(flt);
    flt.connect(g);
    g.connect(dest);
    src.start(t);
  }

  playNoise(dur: number, freq: number, vol: number, ftype: BiquadFilterType = 'lowpass', x = W / 2, impact = false): void {
    if (!this.ctx || this.muted) return;
    const bus = impact ? this.impactBus! : this.sfxBus!;
    this.scheduleNoiseAt(this.ctx.currentTime, dur, freq, vol, ftype, this.panNode(x, bus));
  }

  playSquish(pitch = 1, vol = 0.2, x = W / 2): void {
    if (!this.ctx || this.muted || !this.sfxBus) return;
    const p = pitch * (0.95 + Math.random() * 0.1);
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(175 * p, t);
    o.frequency.exponentialRampToValueAtTime(395 * p, t + 0.052);
    o.frequency.exponentialRampToValueAtTime(118 * p, t + 0.125);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.135);
    o.connect(g);
    g.connect(this.panNode(x, this.sfxBus));
    o.start(t);
    o.stop(t + 0.14);
    this.playNoise(0.05, 940 * p, vol * 0.32, 'bandpass', x);
  }

  playJump(power = 1, x = W / 2): void {
    if (!this.ctx || this.muted || !this.sfxBus) return;
    const p = power * (0.96 + Math.random() * 0.08);
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(185 * p, t);
    o.frequency.exponentialRampToValueAtTime(590 * p, t + 0.135);
    g.gain.setValueAtTime(0.24, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.145);
    o.connect(g);
    g.connect(this.panNode(x, this.sfxBus));
    o.start(t);
    o.stop(t + 0.15);
  }

  playDash(x = W / 2, isBlink = false): void {
    if (!this.ctx || this.muted || !this.sfxBus) return;
    const t = this.ctx.currentTime;
    const dest = this.panNode(x, this.sfxBus);
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = isBlink ? 'sawtooth' : 'sine';
    o.frequency.setValueAtTime(isBlink ? 920 : 320, t);
    o.frequency.exponentialRampToValueAtTime(isBlink ? 180 : 880, t + 0.12);
    g.gain.setValueAtTime(0.26, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
    o.connect(g);
    g.connect(dest);
    o.start(t);
    o.stop(t + 0.14);
    this.playNoise(0.09, 2600, 0.18, 'bandpass', x);
  }

  /** A whoosh with a small rising run of notes, longer and higher the harder the move. */
  playTrick(tier: number, perfect: boolean, x = W / 2): void {
    if (!this.ctx || this.muted || !this.sfxBus) return;
    this.playNoise(0.16 + tier * 0.05, 900 + tier * 420, 0.1 + tier * 0.02, 'bandpass', x);
    if (tier === 0 && !perfect) return;
    const t = this.ctx.currentTime;
    const dest = this.panNode(x, this.sfxBus);
    const notes = 1 + tier + (perfect ? 1 : 0);
    for (let i = 0; i < notes; i++) {
      const at = t + i * 0.052;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(TRICK_NOTES[Math.min(TRICK_NOTES.length - 1, i + tier)], at);
      g.gain.setValueAtTime(0.0001, at);
      g.gain.exponentialRampToValueAtTime(0.085, at + 0.008);
      g.gain.exponentialRampToValueAtTime(0.001, at + 0.17);
      o.connect(g);
      g.connect(dest);
      o.start(at);
      o.stop(at + 0.18);
    }
  }

  playStompDiveWhistle(x = W / 2): void {
    if (!this.ctx || this.muted || !this.sfxBus) return;
    const t = this.ctx.currentTime;
    const dest = this.panNode(x, this.sfxBus);
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(680, t);
    o.frequency.exponentialRampToValueAtTime(115, t + 0.19);
    g.gain.setValueAtTime(0.24, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.21);
    o.connect(g);
    g.connect(dest);
    o.start(t);
    o.stop(t + 0.22);
    this.playNoise(0.12, 1400, 0.2, 'bandpass', x);
  }

  /** Air rushes past, higher and higher: this fall is getting too long. */
  playFall(x = W / 2): void {
    if (!this.ctx || this.muted || !this.sfxBus) return;
    const t = this.ctx.currentTime;
    const dest = this.panNode(x, this.sfxBus);
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(1180, t);
    o.frequency.exponentialRampToValueAtTime(420, t + 0.42);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.11, t + 0.09);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.44);
    o.connect(g);
    g.connect(dest);
    o.start(t);
    o.stop(t + 0.46);
    this.playNoise(0.4, 1900, 0.13, 'bandpass', x);
  }

  /** Air past the ears at the bottom of a swing, 0..1 fast. */
  playSwoosh(fast: number, x = W / 2): void {
    if (!this.ctx || this.muted || !this.sfxBus) return;
    this.playNoise(0.22 + fast * 0.12, 620 + fast * 900, 0.08 + fast * 0.15, 'bandpass', x, true);
  }

  /** The end of a long fall: 0 is flat against the rock, 1 to 4 a chord that gets longer and brighter. */
  playLanding(level: number, x = W / 2): void {
    if (!this.ctx || this.muted || !this.sfxBus) return;
    const t = this.ctx.currentTime;
    if (level <= 0) {
      this.playNoise(0.26, 260, 0.62, 'lowpass', x, true);
      this.playNoise(0.12, 1500, 0.26, 'bandpass', x);
      this.playSquish(0.5, 0.34, x);
      return;
    }
    const dest = this.panNode(x, this.sfxBus);
    this.playNoise(0.14, 520, 0.24, 'bandpass', x);
    // The weight of the body under the notes.
    if (level >= 3) this.playNoise(0.3, 150, 0.5, 'lowpass', x, true);
    LANDED[Math.min(3, level - 1)].forEach((hz, i) => {
      const at = t + i * 0.055;
      const o = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(hz, at);
      g.gain.setValueAtTime(0.0001, at);
      g.gain.exponentialRampToValueAtTime(0.13, at + 0.008);
      g.gain.exponentialRampToValueAtTime(0.001, at + 0.22);
      o.connect(g);
      g.connect(dest);
      o.start(at);
      o.stop(at + 0.24);
    });
  }

  /** Teeth against slime. */
  playGearBite(x = W / 2): void {
    if (!this.ctx || this.muted || !this.sfxBus) return;
    this.playNoise(0.3, 3400, 0.3, 'bandpass', x, true);
    this.playArmorClang(x);
    this.playSquish(0.7, 0.24, x);
  }

  /** A boss gathers its strength: two rising tones over a growl. */
  playWarning(x = W / 2): void {
    if (!this.ctx || this.muted || !this.sfxBus) return;
    const t = this.ctx.currentTime;
    const dest = this.panNode(x, this.sfxBus);
    for (const [from, to, vol, type] of [[190, 420, 0.07, 'square'], [62, 128, 0.16, 'sawtooth']] as const) {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(from, t);
      o.frequency.exponentialRampToValueAtTime(to, t + 0.34);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + 0.05);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.42);
      o.connect(g);
      g.connect(dest);
      o.start(t);
      o.stop(t + 0.44);
    }
  }

  playCyberWeapon(kind: 'pistol' | 'shotgun' | 'smart' | 'railgun' | 'monowire' | 'graviton' | 'saw', x = W / 2): void {
    if (!this.ctx || this.muted || !this.impactBus) return;
    const t = this.ctx.currentTime;
    const dest = this.panNode(x, this.impactBus);
    if (kind === 'pistol') {
      this.playNoise(0.085, 1650, 0.28, 'bandpass', x, true);
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(340, t);
      o.frequency.exponentialRampToValueAtTime(78, t + 0.08);
      g.gain.setValueAtTime(0.28, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
      o.connect(g);
      g.connect(dest);
      o.start(t);
      o.stop(t + 0.095);
    } else if (kind === 'shotgun') {
      this.playNoise(0.18, 950, 0.44, 'lowpass', x, true);
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(190, t);
      o.frequency.exponentialRampToValueAtTime(42, t + 0.15);
      g.gain.setValueAtTime(0.38, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      o.connect(g);
      g.connect(dest);
      o.start(t);
      o.stop(t + 0.17);
    } else if (kind === 'railgun') {
      this.duckMusic(0.28, 0.32);
      this.playNoise(0.25, 2800, 0.38, 'bandpass', x, true);
      [880, 1760].forEach((f, idx) => {
        const o = this.ctx!.createOscillator();
        const g = this.ctx!.createGain();
        o.type = idx === 0 ? 'sawtooth' : 'square';
        o.frequency.setValueAtTime(f, t);
        o.frequency.exponentialRampToValueAtTime(65, t + 0.28);
        g.gain.setValueAtTime(0.28, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
        o.connect(g);
        g.connect(dest);
        if (this.delay) g.connect(this.delay);
        o.start(t);
        o.stop(t + 0.31);
      });
    } else if (kind === 'smart') {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'triangle';
      const pitch = 720 + Math.random() * 240;
      o.frequency.setValueAtTime(pitch, t);
      o.frequency.exponentialRampToValueAtTime(pitch * 1.9, t + 0.065);
      g.gain.setValueAtTime(0.18, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.075);
      o.connect(g);
      g.connect(dest);
      o.start(t);
      o.stop(t + 0.08);
    } else if (kind === 'monowire') {
      this.playNoise(0.11, 3600, 0.25, 'highpass', x, true);
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(640, t);
      o.frequency.exponentialRampToValueAtTime(1480, t + 0.09);
      g.gain.setValueAtTime(0.2, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
      o.connect(g);
      g.connect(dest);
      o.start(t);
      o.stop(t + 0.12);
    } else if (kind === 'graviton') {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(280, t);
      o.frequency.exponentialRampToValueAtTime(48, t + 0.34);
      g.gain.setValueAtTime(0.34, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.36);
      o.connect(g);
      g.connect(dest);
      o.start(t);
      o.stop(t + 0.37);
    }
  }

  playRipperSurgery(): void {
    if (!this.ctx || this.muted || !this.sfxBus) return;
    this.duckMusic(0.35, 0.45);
    const t = this.ctx.currentTime;
    this.playNoise(0.14, 3200, 0.22, 'bandpass');
    [420, 630, 940, 1260].forEach((f, i) => {
      const o = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(f, t + i * 0.045);
      g.gain.setValueAtTime(0.14, t + i * 0.045);
      g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.045 + 0.16);
      o.connect(g);
      g.connect(this.sfxBus!);
      if (this.delay) g.connect(this.delay);
      o.start(t + i * 0.045);
      o.stop(t + i * 0.045 + 0.18);
    });
  }

  playStomp(combo = 1, timed = false, x = W / 2): void {
    if (!this.ctx || this.muted || !this.impactBus) return;
    if (timed) this.duckMusic(0.45, 0.24);
    const t = this.ctx.currentTime;
    const dest = this.panNode(x, this.impactBus);
    const o1 = this.ctx.createOscillator();
    const g1 = this.ctx.createGain();
    o1.type = 'sawtooth';
    o1.frequency.setValueAtTime(195, t);
    o1.frequency.exponentialRampToValueAtTime(34, t + 0.15);
    g1.gain.setValueAtTime(0.38, t);
    g1.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    o1.connect(g1);
    g1.connect(dest);
    o1.start(t);
    o1.stop(t + 0.17);
    this.playNoise(0.11, 1200, 0.26, 'bandpass', x, true);

    const base = 330 * Math.pow(1.078, Math.min(combo, 16));
    (timed ? [base, base * 1.25, base * 1.5, base * 2] : [base, base * 1.25]).forEach((f, idx) => {
      const o = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      o.type = timed ? 'triangle' : 'sine';
      o.frequency.setValueAtTime(f, t + idx * 0.028);
      g.gain.setValueAtTime(timed ? 0.21 : 0.14, t + idx * 0.028);
      g.gain.exponentialRampToValueAtTime(0.001, t + idx * 0.028 + 0.26);
      o.connect(g);
      g.connect(dest);
      if (this.delay) g.connect(this.delay);
      o.start(t + idx * 0.028);
      o.stop(t + idx * 0.028 + 0.27);
    });
  }

  /** One of the three notes of a vault. Soft when the vault plays it, clear when Vex does. */
  playRune(note: number, x = W / 2, strength = 1): void {
    if (!this.ctx || this.muted || !this.sfxBus) return;
    const t = this.ctx.currentTime;
    const dest = this.panNode(x, this.sfxBus);
    const f = [392, 523.25, 659.25][note] ?? 392;
    for (const [mul, vol, len] of [[1, 0.2, 0.62], [2.01, 0.09, 0.4], [3.98, 0.04, 0.2]] as const) {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(f * mul, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol * strength, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0008, t + len);
      o.connect(g);
      g.connect(dest);
      if (this.delay) g.connect(this.delay);
      o.start(t);
      o.stop(t + len + 0.02);
    }
  }

  playGem(x = W / 2): void {
    if (!this.ctx || this.muted || !this.sfxBus) return;
    const now = performance.now();
    if (now - this.lastGemTime < 1450) this.gemStreak = Math.min(11, this.gemStreak + 1);
    else this.gemStreak = 0;
    this.lastGemTime = now;
    const pent = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.5, 1567.98, 1760, 2093, 2349.32];
    const f = pent[this.gemStreak];
    const t = this.ctx.currentTime;
    const dest = this.panNode(x, this.sfxBus);
    [f, f * 1.5].forEach((freq, i) => {
      const o = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(freq, t + i * 0.026);
      g.gain.setValueAtTime(0.13, t + i * 0.026);
      g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.026 + 0.16);
      o.connect(g);
      g.connect(dest);
      if (this.delay) g.connect(this.delay);
      o.start(t + i * 0.026);
      o.stop(t + i * 0.026 + 0.17);
    });
  }

  /** Metal on stone, or on other metal. `hard` is how fast it came down, 0..1. */
  playCoin(hard: number, pitch = 1): void {
    if (!this.ctx || this.muted || !this.sfxBus) return;
    const t = this.ctx.currentTime;
    const base = 2350 * pitch * (0.92 + Math.random() * 0.2);
    const vol = 0.016 + hard * 0.05;
    // The overtones of a disc are not in tune with each other. That is what makes it sound like a coin.
    for (const [k, v, d] of [[1, 1, 0.16], [1.58, 0.7, 0.1], [2.83, 0.45, 0.05]] as const) {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(base * k, t);
      g.gain.setValueAtTime(vol * v, t);
      g.gain.exponentialRampToValueAtTime(0.0004, t + d);
      o.connect(g);
      g.connect(this.sfxBus);
      o.start(t);
      o.stop(t + d + 0.01);
    }
  }

  /** One more in the purse: every one a little higher than the last. */
  playCount(share: number): void {
    if (!this.ctx || this.muted || !this.sfxBus) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(660 * 2 ** (Math.round(share * 14) / 12), t);
    g.gain.setValueAtTime(0.06, t);
    g.gain.exponentialRampToValueAtTime(0.0005, t + 0.09);
    o.connect(g);
    g.connect(this.sfxBus);
    o.start(t);
    o.stop(t + 0.1);
  }

  /** A chest that lands, jumps with whatever is inside, or flies open. */
  playChest(what: 'land' | 'rattle' | 'open', heavy = 0.5): void {
    if (!this.ctx || this.muted || !this.impactBus) return;
    if (what === 'rattle') {
      this.playNoise(0.05, 900 + Math.random() * 500, 0.12 + heavy * 0.08, 'bandpass');
      for (let i = 0; i < 3; i++) this.playCoin(0.25 + Math.random() * 0.3, 0.8);
      return;
    }
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'sine';
    const from = what === 'land' ? 130 - heavy * 45 : 190;
    o.frequency.setValueAtTime(from, t);
    o.frequency.exponentialRampToValueAtTime(from * 0.3, t + 0.22);
    g.gain.setValueAtTime(what === 'land' ? 0.4 + heavy * 0.2 : 0.3, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
    o.connect(g);
    g.connect(this.impactBus);
    o.start(t);
    o.stop(t + 0.3);
    this.playNoise(what === 'land' ? 0.12 : 0.3, what === 'land' ? 420 : 2600, what === 'land' ? 0.3 : 0.16, what === 'land' ? 'lowpass' : 'highpass');
  }

  playFeverFanfare(): void {
    if (!this.ctx || this.muted || !this.impactBus) return;
    this.duckMusic(0.3, 0.5);
    const t = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98].forEach((f, i) => {
      const o = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(f, t + i * 0.042);
      const flt = this.ctx!.createBiquadFilter();
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(2800, t + i * 0.042);
      g.gain.setValueAtTime(0.16, t + i * 0.042);
      g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.042 + 0.42);
      o.connect(flt);
      flt.connect(g);
      g.connect(this.impactBus!);
      if (this.delay) g.connect(this.delay);
      o.start(t + i * 0.042);
      o.stop(t + i * 0.042 + 0.44);
    });
  }

  playExplosion(x = W / 2, big = false): void {
    if (!this.ctx || this.muted || !this.impactBus) return;
    if (big) this.duckMusic(0.24, 0.48);
    const t = this.ctx.currentTime;
    const dest = this.panNode(x, this.impactBus);
    this.playNoise(big ? 0.56 : 0.34, big ? 420 : 540, big ? 0.58 : 0.45, 'lowpass', x, true);
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(big ? 140 : 118, t);
    o.frequency.exponentialRampToValueAtTime(22, t + (big ? 0.44 : 0.26));
    g.gain.setValueAtTime(big ? 0.54 : 0.42, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + (big ? 0.46 : 0.28));
    o.connect(g);
    g.connect(dest);
    if (this.delay) g.connect(this.delay);
    o.start(t);
    o.stop(t + (big ? 0.47 : 0.29));
  }

  playCrystalBreak(x = W / 2): void {
    if (!this.ctx || this.muted || !this.sfxBus) return;
    const t = this.ctx.currentTime;
    const dest = this.panNode(x, this.sfxBus);
    [1318, 1760, 2093, 2637].forEach((f, i) => {
      const o = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(f, t + i * 0.024);
      g.gain.setValueAtTime(0.11, t + i * 0.024);
      g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.024 + 0.18);
      o.connect(g);
      g.connect(dest);
      if (this.delay) g.connect(this.delay);
      o.start(t + i * 0.024);
      o.stop(t + i * 0.024 + 0.19);
    });
  }

  playWoodBreak(x = W / 2): void {
    this.playNoise(0.16, 1200, 0.32, 'bandpass', x);
    this.playNoise(0.1, 480, 0.28, 'lowpass', x);
  }

  playArmorClang(x = W / 2): void {
    if (!this.ctx || this.muted || !this.sfxBus) return;
    const t = this.ctx.currentTime;
    const dest = this.panNode(x, this.sfxBus);
    [1180, 1790].forEach((f) => {
      const o = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      o.type = 'square';
      o.frequency.setValueAtTime(f, t);
      o.frequency.exponentialRampToValueAtTime(f * 0.72, t + 0.11);
      g.gain.setValueAtTime(0.14, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
      o.connect(g);
      g.connect(dest);
      o.start(t);
      o.stop(t + 0.13);
    });
  }

  playHurt(): void {
    if (!this.ctx || this.muted || !this.impactBus) return;
    this.duckMusic(0.32, 0.35);
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(215, t);
    o.frequency.linearRampToValueAtTime(46, t + 0.28);
    g.gain.setValueAtTime(0.38, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.29);
    o.connect(g);
    g.connect(this.impactBus);
    o.start(t);
    o.stop(t + 0.3);
    this.playNoise(0.22, 820, 0.32, 'lowpass', W / 2, true);
  }

  playBridgeRetract(): void {
    if (!this.ctx || this.muted || !this.sfxBus) return;
    const t = this.ctx.currentTime;
    this.playNoise(0.48, 720, 0.26, 'bandpass');
    for (let i = 0; i < 9; i++) {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'square';
      o.frequency.setValueAtTime(145 - i * 11, t + i * 0.062);
      g.gain.setValueAtTime(0.14, t + i * 0.062);
      g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.062 + 0.06);
      o.connect(g);
      g.connect(this.sfxBus);
      o.start(t + i * 0.062);
      o.stop(t + i * 0.062 + 0.065);
    }
  }

  playVoiceComms(tone: 'kaelen' | 'overseer' | 'vex' | 'ripper' = 'kaelen'): void {
    if (!this.ctx || this.muted || !this.voiceBus) return;
    this.duckMusic(0.42, 0.55);
    const t = this.ctx.currentTime;
    const baseFreq = tone === 'overseer' ? 190 : tone === 'vex' ? 360 : 520;
    const wave: OscillatorType = tone === 'overseer' ? 'sawtooth' : tone === 'vex' ? 'sine' : 'triangle';
    for (let i = 0; i < 6; i++) {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = wave;
      const f = baseFreq * (0.88 + Math.random() * 0.32);
      o.frequency.setValueAtTime(f, t + i * 0.055);
      o.frequency.linearRampToValueAtTime(f * 1.08, t + i * 0.055 + 0.04);
      g.gain.setValueAtTime(0.09, t + i * 0.055);
      g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.055 + 0.05);
      o.connect(g);
      g.connect(this.voiceBus);
      o.start(t + i * 0.055);
      o.stop(t + i * 0.055 + 0.055);
    }
  }

  playUiMove(): void {
    if (!this.ctx || this.muted || !this.sfxBus) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(660, t);
    g.gain.setValueAtTime(0.06, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.035);
    o.connect(g);
    g.connect(this.sfxBus);
    o.start(t);
    o.stop(t + 0.04);
  }

  playSkillTick(pct: number): void {
    if (!this.ctx || this.muted || !this.sfxBus) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(240 + pct * 780, t);
    g.gain.setValueAtTime(0.09, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
    o.connect(g);
    g.connect(this.sfxBus);
    o.start(t);
    o.stop(t + 0.07);
  }

  playSkillUnlock(): void {
    if (!this.ctx || this.muted || !this.sfxBus) return;
    const t = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, idx) => {
      const o = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(f, t + idx * 0.048);
      g.gain.setValueAtTime(0.2, t + idx * 0.048);
      g.gain.exponentialRampToValueAtTime(0.001, t + idx * 0.048 + 0.3);
      o.connect(g);
      g.connect(this.sfxBus!);
      if (this.delay) g.connect(this.delay);
      o.start(t + idx * 0.048);
      o.stop(t + idx * 0.048 + 0.31);
    });
  }

  /** Subtle tactile holographic hover tick for AAA menu feel */
  playUiHover(): void {
    if (!this.ctx || this.muted || !this.sfxBus) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(1180, t);
    o.frequency.exponentialRampToValueAtTime(1520, t + 0.018);
    g.gain.setValueAtTime(0.028, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.02);
    o.connect(g);
    g.connect(this.sfxBus);
    o.start(t);
    o.stop(t + 0.022);
  }

  /** Full Cyberpunk Dopamine Reward Fanfare: Sub-Bass Drop + Lydian Synth Arpeggio + Shimmer Bell. */
  playDopamineReward(tier: 'standard' | 'epic' | 'iconic' = 'epic'): void {
    if (!this.ctx || this.muted || !this.sfxBus || !this.impactBus) return;
    this.duckMusic(0.26, 0.75);
    const t = this.ctx.currentTime;

    // 1. Sub-Bass Impact Thump
    const sub = this.ctx.createOscillator();
    const subG = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(115, t);
    sub.frequency.exponentialRampToValueAtTime(34, t + 0.32);
    subG.gain.setValueAtTime(0.42, t);
    subG.gain.exponentialRampToValueAtTime(0.001, t + 0.36);
    sub.connect(subG);
    subG.connect(this.impactBus);
    sub.start(t);
    sub.stop(t + 0.38);

    // 2. Shimmering Lydian / Major-9th Stereo Detuned Synth Fanfare
    const notes =
      tier === 'iconic'
        ? [523.25, 659.25, 783.99, 987.77, 1174.66, 1479.98, 1567.98, 2093.0]
        : tier === 'epic'
        ? [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98]
        : [440, 554.37, 659.25, 880, 1108.73];

    notes.forEach((freq, i) => {
      const start = t + i * 0.044;
      const dur = i === notes.length - 1 ? 0.62 : 0.28;
      for (const det of [-6, 6]) {
        const o = this.ctx!.createOscillator();
        const g = this.ctx!.createGain();
        o.type = i === notes.length - 1 ? 'sawtooth' : 'triangle';
        o.frequency.setValueAtTime(freq, start);
        o.detune.setValueAtTime(det, start);

        const flt = this.ctx!.createBiquadFilter();
        flt.type = 'lowpass';
        flt.frequency.setValueAtTime(3600, start);
        flt.frequency.exponentialRampToValueAtTime(1400, start + dur);

        g.gain.setValueAtTime(0.11, start);
        g.gain.exponentialRampToValueAtTime(0.001, start + dur);
        o.connect(flt);
        flt.connect(g);
        g.connect(this.sfxBus!);
        if (this.delay) g.connect(this.delay);
        o.start(start);
        o.stop(start + dur + 0.02);
      }
    });
  }

  /** Escalating Dopamine Chord Stab when hitting x5, x10, x18, x25 Combo Milestones. */
  playComboMilestone(tier: number): void {
    if (!this.ctx || this.muted || !this.sfxBus) return;
    const t = this.ctx.currentTime;
    const root = 330 * Math.pow(1.18, Math.min(5, tier));
    [1, 1.25, 1.5, 2].forEach((mult, idx) => {
      const o = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(root * mult, t + idx * 0.02);
      const flt = this.ctx!.createBiquadFilter();
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(2800, t);
      g.gain.setValueAtTime(0.1, t + idx * 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
      o.connect(flt);
      flt.connect(g);
      g.connect(this.sfxBus!);
      if (this.delay) g.connect(this.delay);
      o.start(t + idx * 0.02);
      o.stop(t + 0.36);
    });
  }
}

export const sfx = new AudioEngine();
