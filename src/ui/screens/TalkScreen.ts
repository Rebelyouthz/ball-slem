import { recording } from '../../audio/StoryVoices';
import { sfx } from '../../audio/AudioEngine';
import { lang, tr } from '../../i18n';
import { input } from '../../input/InputManager';
import { Line, PEOPLE, Speaker } from '../../rpg/catalog/Story';
import { artUrl } from '../../assets/artFiles';
import { escapeHtml, icon } from '../Icons';
import { LivingPicture } from '../../rendering/living/LivingPicture';
import { STORY_PICTURES } from '../../rendering/living/story';
import { saveStore } from '../../rpg/SaveStore';
import { replayStage, type StoryStage } from '../StoryStage';
import { LivingRoom } from '../LivingRoom';
import { toneOf } from '../Mood';
import { vexLine } from '../VexLines';
import { TalkingFace } from '../TalkingFace';
import type { UiHost } from '../Screen';
import { DialogScreen } from './DialogScreen';

export interface TalkPlan {
  /** Only the Archive and read-only quest replays opt in. A replay has no rewards or active choices. */
  continuous?: boolean;
  lines: readonly Line[];
  /** The painting behind them: a moment out of the story, or the inside of a house. */
  scene?: StoryStage;
  replay?: boolean;
  /** Asked together with the last line. Without them the talk just ends. */
  answers?: readonly { label: string; pick(): void }[];
  done(): void;
}

/** Letters per second. */
const PACE = 52;
/** Seconds before a question can be answered. */
const THINK = 0.45;
const voiceOf = (who: Speaker) => (who === 'overseer' || who === 'gripen' ? 'overseer' : who === 'vex' ? 'vex' : who === 'ripper' ? 'ripper' : 'kaelen');

/** Two people talking, one line at a time. */
export class TalkScreen extends DialogScreen {
  private plan: TalkPlan | null = null;
  private at = 0;
  private shown = 0;
  /** Seconds the whole line has been there. */
  private read = 0;
  private voice:ReturnType<typeof recording>=null;
  private words:HTMLElement[]=[];
  private activeWord=-1;
  private auto = false;
  private playToken = 0;
  private audioState: 'loading' | 'silent' | 'playing' = 'silent';
  private silence = 0;

  private playLine() {
    if (!this.voice) return;
    this.silence = 0;
    this.audioState = 'loading';
    const token = ++this.playToken;
    void sfx.speak(this.voice.name).then(started => {
      if (token === this.playToken) this.audioState = started ? 'playing' : 'silent';
    });
  }

  private autoButton() {
    return `<button type="button" class="talk__auto" aria-label="${tr`Automatiska repliker`}" aria-pressed="${this.auto}" data-act="auto" data-nav="auto">
      ${icon(this.auto ? 'pause' : 'play')} <span>Auto</span>
    </button>`;
  }
  private calm = matchMedia('(prefers-reduced-motion: reduce)');
  private face = new TalkingFace();
  private acting?: ReturnType<typeof vexLine>;
  private room = new LivingRoom();
  /** The painting stays while the lines change. */
  private stage = document.createElement('div');
  private scene?: StoryStage;
  private staged = '';
  private life = matchMedia('(prefers-reduced-motion: reduce)').matches ? null : LivingPicture.get();
  private said: HTMLElement | null = null;
  private rest: HTMLElement | null = null;

  constructor(host: UiHost) {
    super(host, 'talk-dialog');
    this.stage.className = 'talk__stage';
    // The whole panel is the button: nobody has to aim at a small arrow.
    this.el.addEventListener('click', (e) => {
      if (!(e.target as Element).closest('[data-act]')) this.next();
    });
  }

  prepare(plan: TalkPlan): void {
    this.plan = plan;
    this.auto = !!plan.continuous && !plan.answers;
    this.at = 0;
    this.shown = this.read = 0;
  }

  /** Keep the last game frame for the crossfade. Plain conversations still show the world. */
  get hasStage(): boolean {
    return !!this.scene;
  }

  private setStage(line: Line): void {
    const scene = this.plan?.replay ? replayStage(line) : this.plan?.scene;
    this.scene = scene;
    this.el.classList.toggle('has-stage', !!scene);
    if (!scene) {
      if (this.staged) this.clearStage();
      return;
    }
    // Under the dialog, which has a layer of its own, and over everything else.
    if (!this.stage.isConnected) document.body.append(this.stage);
    const key = typeof scene === 'string' ? scene : scene.house;
    if (key === this.staged) return;
    this.staged = key;
    if (typeof scene !== 'string') {
      this.stage.replaceChildren(this.room.el);
      this.room.enter(scene.house, saveStore.getBuildingLevel(scene.house));
      return;
    }
    const picture = STORY_PICTURES[scene];
    this.stage.innerHTML = `<img src="${artUrl(picture.id)}" alt="">`;
    void this.life?.show(picture, this.stage);
  }

  private get text(): string {
    return this.plan?.lines[this.at]?.[1] ?? '';
  }

  private get last(): boolean {
    return !this.plan || this.at >= this.plan.lines.length - 1;
  }

  startFocus(): string {
    return this.last && this.plan?.answers ? 'answer-0' : 'next';
  }

  paint(): void {
    const line = this.plan?.lines[this.at];
    if (!line) return;
    const who = PEOPLE[line[0]];
    const answers = this.last ? this.plan!.answers : undefined;
    this.playToken++;
    this.silence = 0;
    this.audioState = 'silent';
    this.voice=recording(line);
    this.activeWord=-1;
    const voiced=this.voice && sfx.canSpeak;
    if (this.calm.matches || this.voice || this.text === '…') this.shown = this.text.length;
    this.el.style.setProperty('--accent', who.color);
    this.el.dataset.side = line[0] === 'vex' ? 'right' : 'left';
    this.el.innerHTML = `
      <div class="talk__box">
        <div class="talk__head"><h1 class="talk__who" id="talk-who">${who.name}${who.role ? `<small>${who.role}</small>` : ''}</h1>
          ${this.plan?.continuous ? this.autoButton() : ''}
          ${voiced?`<button type="button" class="talk__listen" aria-label="${tr`Lyssna igen`}" data-act="listen" data-nav="listen">${icon('sound')}<i></i></button>`:''}
        </div>
        <p class="talk__text"><span class="sr-only">${escapeHtml(line[1])}</span><span aria-hidden="true"><span data-ref="said"></span><span class="talk__rest" data-ref="rest"></span></span></p>
        <footer class="talk__foot">
          ${this.plan!.continuous ? `<b class="talk__count">${this.at+1} / ${this.plan!.lines.length}</b>` : `<span class="talk__dots" aria-hidden="true">${this.plan!.lines.map((_, i) => `<i${i === this.at ? ' class="on"' : i < this.at ? ' class="past"' : ''}></i>`).join('')}</span>`}
          ${
            answers
              ? answers.map((a, i) => `<button type="button" class="btn${i ? '' : ' btn--go'}" data-act="answer" data-arg="${i}" data-nav="answer-${i}"${i ? '' : ' autofocus'}>${a.label}</button>`).join('')
              : `${this.last ? '' : `<button type="button" class="btn btn--ghost" data-act="skip" data-nav="skip">${this.plan!.continuous ? tr`Stäng repris` : tr`Hoppa över`}</button>`}
                 <button type="button" class="btn btn--go" data-act="next" data-nav="next" autofocus><span>${this.last ? tr`Klart` : tr`Vidare`}</span>${icon(this.last ? 'check' : 'next')}</button>`
          }
        </footer>
      </div>`;
    this.el.prepend(this.face.canvas);
    this.acting = line[0] === 'vex' && this.voice ? vexLine(this.voice.name) : undefined;
    const lead = voiced && !this.calm.matches ? this.acting?.lead : undefined;
    this.face.set(line[0], toneOf(line[1]), lead ?? this.acting?.pose);
    this.face.update(0, false);
    this.setStage(line);
    this.said = this.el.querySelector('[data-ref="said"]');
    this.rest = this.el.querySelector('[data-ref="rest"]');
    this.words=[];
    if(this.voice) {
      this.said!.innerHTML=this.text.split(/(\s+)/).map(w=>w.trim()?`<span>${escapeHtml(w)}</span>`:w).join('');
      this.words=Array.from(this.said!.querySelectorAll('span'));
      if(voiced) {
        this.playLine();
        const next=this.plan?.lines[this.at+1];
        const upcoming=next && recording(next);
        if(upcoming)sfx.warmLine(upcoming.name);
      }
    } else {
      this.write();
      if(this.shown===0 && this.text !== '…')sfx.playVoiceComms(voiceOf(line[0]));
    }
  }

  /** The rest of the line is there all along, only unseen, so words never jump to the next row. */
  private write(): void {
    const n = Math.floor(this.shown);
    this.said!.textContent = this.text.slice(0, n);
    this.rest!.textContent = this.text.slice(n);
  }

  private clearStage(): void {
    this.scene = undefined;
    this.staged = '';
    this.stage.remove();
    this.life?.hide(this.stage);
    this.room.leave();
  }

  leave(): void {
    this.clearStage();
    this.playToken++;
    this.voice=null;
    this.words=[];
    sfx.stopLine();
  }

  update(dt: number): void {
    const t = this.voice ? sfx.lineProgress(this.voice.name) : null;
    // Drive the existing expression springs from the same clock as the subtitles.
    // Replaying the line rewinds the cue. A missing take holds the final pose.
    if (this.acting?.lead && this.voice) {
      const mark = this.voice.marks[this.acting[lang]!];
      const before = t === null ? this.audioState === 'loading' : t * 1000 < mark;
      this.face.react(before && !this.calm.matches ? this.acting.lead : this.acting.pose);
    }
    this.face.update(dt, t !== null || this.shown < this.text.length);
    if (this.scene) {
      if (typeof this.scene === 'string') this.life?.draw(dt);
      else this.room.step(dt);
    }
    if(this.voice) {
      if (this.auto && !document.hidden && this.audioState !== 'loading') {
        // Use the actual audio clock. A muted or missing take gets a reading interval.
        this.silence = t === null ? this.silence + dt : 0;
        const wait = this.audioState === 'playing' ? 0.65 : Math.max(2.4, this.text.length / 14);
        if (this.silence >= wait) return this.next();
      }
      const button=this.el.querySelector<HTMLElement>('.talk__listen');
      if(button) {
        button.classList.toggle('speaking',t!==null);
        button.style.setProperty('--played',(t??0)*100+'%');
      }
      let word=-1;
      if(t!==null && !this.calm.matches)
        while(this.voice.marks[word+1]<=t*1000)word++;
      if(this.activeWord!==word){
        this.words[this.activeWord]?.classList.remove('said-now');
        this.words[word]?.classList.add('said-now');
        this.activeWord=word;
      }
    }
    // Kaelen's hesitation is a beat of silence, including in continuous playback.
    if (!this.voice && this.auto && !document.hidden && this.shown >= this.text.length) {
      this.silence += dt;
      if (this.silence >= (this.text === '…' ? 1.45 : Math.max(2.4, this.text.length / 14))) return this.next();
    }
    if (this.shown >= this.text.length) {
      this.read += dt;
      return;
    }
    this.shown = Math.min(this.text.length, this.shown + dt * PACE);
    this.write();
  }

  private next(): void {
    if (!this.plan) return;
    if (this.shown < this.text.length) {
      this.shown = this.text.length;
      this.write();
      return;
    }
    if (this.last) {
      if (!this.plan.answers) this.end();
      return;
    }
    sfx.stopLine();
    this.at++;
    this.shown = this.read = 0;
    this.paint();
    this.host.nav.enter(this.el, this.startFocus());
  }

  private end(): void {
    const { plan } = this;
    this.plan = null;
    plan?.done();
  }

  act(act: string, arg: string): void {
    if (act === 'auto' && this.plan?.continuous && !this.plan.answers) {
      this.auto = !this.auto;
      this.silence = 0;
      const button = this.el.querySelector<HTMLElement>('.talk__auto')!;
      button.setAttribute('aria-pressed', String(this.auto));
      button.querySelector('.ico')!.outerHTML = icon(this.auto ? 'pause' : 'play');
    } else if (act==='listen' && this.voice) {
      sfx.init();
      this.playLine();
    } else if (act === 'next') this.next();
    else if (act === 'skip') {
      sfx.stopLine();
      this.at = this.plan!.lines.length - 1;
      this.shown = this.read = 0;
      if (this.plan!.answers) this.repaint();
      else this.end();
    } else if (act === 'answer') {
      const answer = this.plan?.answers?.[Number(arg)];
      // Whoever taps their way through the talk does not answer a question they have not read.
      if (this.shown < this.text.length) return this.next();
      if (!answer || this.read < THINK) return;
      this.end();
      answer.pick();
    }
  }

  keys(): void {
    if (input.consumePress('interact')) this.next();
  }

  back(): void {
    if (this.plan?.continuous) this.end();
    else this.next();
  }
}
