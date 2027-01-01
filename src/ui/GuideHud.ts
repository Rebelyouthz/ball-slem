import { sfx } from '../audio/AudioEngine';
import { assisted } from '../game/Assistance';
import { KNEES } from '../game/dive/Limbs';
import type { GameSimulation } from '../game/GameSimulation';
import { sendTo } from '../game/home/Guide';
import { PIT } from '../game/home/Layout';
import { doorHere } from '../game/rooms/Door';
import { wayOut } from '../game/side/Run';
import { PLACE } from '../game/side/Slide';
import { lang, tr } from '../i18n';
import { input } from '../input/InputManager';
import { knows } from '../rpg/Mastery';
import { saveStore } from '../rpg/SaveStore';
import { storyHouse } from '../rpg/Story';
import { storyRewards } from '../rpg/StoryAndRewards';
import { art } from './Art';
import { buildingOffer } from './LabEconomy';
import { emblemsToTap } from './screens/EmblemsView';

type Action = 'jump' | 'daily' | 'album' | 'house' | 'board' | 'knees' | '';

/** Single prompt shared by the prologue, village and dive. Never queue speech behind a story line. */
export class GuideHud {
  private el = document.createElement('button');
  private action: Action = '';
  private line = '';
  private next = 0;
  private lastSpoken = '';
  private voice?: SpeechSynthesisUtterance;
  private quietUntil = 0;
  private nextReward = 0;
  private reward: Action = '';

  constructor(private sim: GameSimulation, private album: () => void) {
    this.el.className = 'guide-note';
    this.el.type = 'button';
    this.el.hidden = true;
    this.el.setAttribute('aria-live', 'polite');
    this.el.addEventListener('click', e => {
      e.stopPropagation();
      this.accept();
    });
    document.getElementById('game-shell')!.append(this.el);
  }

  private accept(): void {
    const h = this.sim.home;
    if (this.el.hidden || !this.action || this.sim.mode !== 'playing') return;
    if (this.action === 'jump') {
      if (this.sim.assistance.offer) input.queue('jump');
    } else if (h) {
      this.nextReward = 0;
      if (this.action === 'album') this.album();
      else if (this.action === 'knees' && this.sim.limb) sendTo(h, {kind: 'board', x: KNEES});
      else {
        const spot = h.spots.find(s => s.kind === this.action && (s.kind !== 'house' || s.id === storyHouse()));
        if (spot) sendTo(h, spot);
      }
    }
    this.hide();
  }

  private stop(): void {
    if (this.voice) window.speechSynthesis?.cancel();
    this.voice = undefined;
  }

  private hide(): void {
    this.stop();
    this.el.hidden = true;
    this.action = '';
    this.line = '';
  }

  private say(text: string): void {
    if (this.lastSpoken === text || performance.now() < this.quietUntil || !sfx.canSpeak || !window.speechSynthesis) return;
    const voice = speechSynthesis.getVoices().find(v => v.localService && v.lang.toLowerCase().startsWith(lang));
    if (!voice) return;
    const u = new SpeechSynthesisUtterance(text);
    u.lang = voice.lang;
    u.voice = voice;
    u.volume = saveStore.data.settings.voiceVolume;
    u.rate = .94;
    u.onend = u.onerror = () => { if (this.voice === u) this.voice = undefined; };
    this.voice = u;
    this.lastSpoken = text;
    this.quietUntil = performance.now() + 3700;
    speechSynthesis.speak(u);
  }

  private show(key: string, text: string, picture = 'joy_base', action: Action = ''): void {
    const name = key + text;
    if (this.line !== name) {
      this.stop();
      this.line = name;
      this.el.hidden = false;
      this.el.disabled = !action;
      this.action = action;
      this.el.classList.toggle('is-action', !!action);
      this.el.innerHTML = `${art(picture)}<span><b>${key}</b>${text}</span>`;
      this.next = performance.now() + 300;
    }
    if (this.silent || !sfx.canSpeak) this.stop();
    else if (performance.now() > this.next) this.say(text);
  }

  private silent = true;

  update(blocked: boolean, speaking: boolean): void {
    const sim = this.sim;
    const {home, side, player: p, assistance: aid} = sim;
    const guide = assisted(sim);
    const root = document.documentElement;
    root.classList.toggle('is-guided', guide);
    root.classList.toggle('is-watching', !!sim.school?.back && !!saveStore.data.settings.beginner);
    this.silent = !guide || speaking || sim.script.busy || !!home?.say;
    if (blocked || sim.mode !== 'playing' || sim.passage || sim.school || sim.cart || sim.activeBoss || sim.arena ||
      (!guide && (!side?.slide || !saveStore.data.settings.tutorialEnabled))) return this.hide();
    const jump = input.glyph('jump');
    const move = input.glyph('move');
    if (guide && aid.offer && !home && (!side || side.slide)) {
      return this.show(jump + (aid.offer > 0 ? ' →' : ' ←'), side
        ? tr`Ska jag visa vägen? Tryck på Hopp. Styr åt vänster för att avbryta.`
        : tr`Vill du ner? Tryck på Hopp så går jag till kanten.`, 'btn_jump', 'jump');
    }
    if (side?.slide) {
      const s = side.slide;
      if (s.ride || (sim.limb && sim.limb.t < 0)) return this.hide();
      const at = p.x + side.gone;
      if (aid.steering) return this.show(move + ' ←', tr`Jag visar! Styr åt vänster för att ta över.`);
      if (s.jar) return this.show(move + ' →', tr`Burk i vägen? Rulla åt höger tills den spricker!`);
      if (!knows('hop')) return this.show(move + ' →', tr`Hitta foten till höger. En räcker!`, 'btn_jump');
      if (!knows('shoot') && at > PLACE.mid + 35) return this.show(move + ' →', tr`Rulla till handen så får du skjuta.`, 'wpn_pistol');
      if (s.lock && knows('shoot')) return this.show(guide ? 'Vex' : input.glyph('fire'), guide
        ? tr`Gå mot låset. Jag skjuter tre gånger.`
        : tr`Sikta på låset och skjut tre gånger.`, 'wpn_pistol');
      if (knows('shoot') && !knows('stomp')) return this.show(move + ' →', tr`Hämta pannan till höger.`, 'btn_stomp');
      if (guide) return this.show(move + ' →', s.chase
        ? tr`Fortsätt åt höger till hissen. Jag hoppar över hålen!`
        : tr`Håll åt höger. Jag hjälper dig över muren!`);
      if (knows('stomp') && at < PLACE.high + 32) return this.show(jump, tr`Hoppa på krypet. Tryck Hopp igen när du träffar huvudet!`, 'btn_stomp');
      return this.show(jump + ' + →', s.chase
        ? tr`Spring mot hissen. Hoppa precis före varje hål!`
        : tr`Håll åt höger och håll in Hopp före muren.`, 'btn_jump');
    }
    if (home) {
      if (home.goal || home.ride || home.caller || home.built || home.awake < 2 || (sim.limb && sim.limb.t < 0)) return this.hide();
      if (this.action && input.consumePress('interact')) return this.accept();
      const x = p.x - home.left;
      const go = input.device === 'touch' ? tr`Tryck` : input.glyph('interact');
      if (sim.limb) return this.show(go + (x > KNEES ? ' ←' : ' →'), tr`Knäna först! Tryck så går vi dit.`, 'btn_jump', 'knees');
      if (home.say || saveStore.data.story.stage?.job || saveStore.data.story.stage?.parcel !== undefined) return this.hide();
      if (performance.now() >= this.nextReward) {
        this.nextReward = performance.now() + 850;
        const house = storyHouse();
        this.reward = house && buildingOffer(house).affordable ? 'house' : home.daily && home.daily.opened < 0 ? 'daily'
          : emblemsToTap() ? 'album' : storyRewards.countTotalUnclaimedRewards() ? 'board' : '';
      }
      if (this.reward === 'house') return this.show(go, tr`Nästa hus är redo. Tryck så går vi till tomten.`, 'tab_archive', 'house');
      if (this.reward === 'daily') return this.show(go, tr`En kista! Tryck så går vi dit och öppnar den.`, 'chest_wood', 'daily');
      if (this.reward === 'album') return this.show(go, tr`Tryck för att se dina emblem. Välj den gyllene knappen för att hämta belöningen.`, 'medal_gold', 'album');
      if (this.reward === 'board') return this.show(go, tr`Belöning på tavlan! Tryck så går vi dit.`, 'tab_daily', 'board');
      return this.show(move + (x > PIT.x + PIT.w / 2 ? ' ←' : ' →'), tr`Gå ner i schaktet. Håll ner när du faller.`);
    }
    if (speaking) return this.hide();
    if (wayOut(sim) || doorHere(sim)) {
      if (input.device === 'kb') return this.show('E', tr`Tryck E när du vill gå genom dörren.`);
      return this.show(move + ' ↑', tr`Vill du genom dörren? Styr uppåt.`);
    }
    if (sim.checkpointPhase === 'active_bridge') return this.hide();
    if (!side && !p.onGround && (p.drop > 130 || sim.ahead.height > 1)) return this.show('↓ ' + (input.device === 'kb' ? 'S' : move), tr`Håll ner tills du landar!`);
    if (!side && aid.idle > 2) return knows('rope')
      ? this.show(input.glyph('grapple'), tr`Håll in repet för att svinga. Släpp för att flyga!`, 'btn_jump')
      : this.show(move + ' ↓', tr`Rulla av kanten och håll ner. Jag sköter skotten.`);
    this.hide();
  }
}
