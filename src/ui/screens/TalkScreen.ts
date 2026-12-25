import { recording } from '../../audio/StoryVoices';
import { sfx } from '../../audio/AudioEngine';
import { tr } from '../../i18n';
import { input } from '../../input/InputManager';
import { Line, PEOPLE, Speaker } from '../../rpg/catalog/Story';
import { artUrl } from '../../assets/artFiles';
import { escapeHtml, icon } from '../Icons';
import { vexPortrait } from '../Portraits';
import type { UiHost } from '../Screen';
import { DialogScreen } from './DialogScreen';

export interface TalkPlan {
  lines: readonly Line[];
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
  private calm = matchMedia('(prefers-reduced-motion: reduce)');
  private said: HTMLElement | null = null;
  private rest: HTMLElement | null = null;

  constructor(host: UiHost) {
    super(host, 'talk-dialog');
    // The whole panel is the button: nobody has to aim at a small arrow.
    this.el.addEventListener('click', (e) => {
      if (!(e.target as Element).closest('[data-act]')) this.next();
    });
  }

  prepare(plan: TalkPlan): void {
    this.plan = plan;
    this.at = 0;
    this.shown = this.read = 0;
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
    this.voice=recording(line);
    this.activeWord=-1;
    const voiced=this.voice && sfx.canSpeak;
    if (this.calm.matches || this.voice) this.shown = this.text.length;
    this.el.style.setProperty('--accent', who.color);
    this.el.dataset.side = line[0] === 'vex' ? 'right' : 'left';
    this.el.innerHTML = `
      <img class="talk__face" src="${line[0] === 'vex' ? vexPortrait() : artUrl(who.face)}" alt="">
      <div class="talk__box">
        <div class="talk__head"><h1 class="talk__who" id="talk-who">${who.name}${who.role ? `<small>${who.role}</small>` : ''}</h1>
          ${voiced?`<button type="button" class="talk__listen" aria-label="${tr`Lyssna igen`}" data-act="listen" data-nav="listen">${icon('sound')}<i></i></button>`:''}
        </div>
        <p class="talk__text"><span class="sr-only">${escapeHtml(line[1])}</span><span aria-hidden="true"><span data-ref="said"></span><span class="talk__rest" data-ref="rest"></span></span></p>
        <footer class="talk__foot">
          <span class="talk__dots" aria-hidden="true">${this.plan!.lines.map((_, i) => `<i${i === this.at ? ' class="on"' : i < this.at ? ' class="past"' : ''}></i>`).join('')}</span>
          ${
            answers
              ? answers.map((a, i) => `<button type="button" class="btn${i ? '' : ' btn--go'}" data-act="answer" data-arg="${i}" data-nav="answer-${i}"${i ? '' : ' autofocus'}>${a.label}</button>`).join('')
              : `${this.last ? '' : `<button type="button" class="btn btn--ghost" data-act="skip" data-nav="skip">${tr`Hoppa över`}</button>`}
                 <button type="button" class="btn btn--go" data-act="next" data-nav="next" autofocus><span>${this.last ? tr`Klart` : tr`Vidare`}</span>${icon(this.last ? 'check' : 'next')}</button>`
          }
        </footer>
      </div>`;
    this.said = this.el.querySelector('[data-ref="said"]');
    this.rest = this.el.querySelector('[data-ref="rest"]');
    this.words=[];
    if(this.voice) {
      this.said!.innerHTML=this.text.split(/(\s+)/).map(w=>w.trim()?`<span>${escapeHtml(w)}</span>`:w).join('');
      this.words=Array.from(this.said!.querySelectorAll('span'));
      if(voiced) {
        void sfx.speak(this.voice.name);
        const next=this.plan?.lines[this.at+1];
        const upcoming=next && recording(next);
        if(upcoming)sfx.warmLine(upcoming.name);
      }
    } else {
      this.write();
      if(this.shown===0)sfx.playVoiceComms(voiceOf(line[0]));
    }
  }

  /** The rest of the line is there all along, only unseen, so words never jump to the next row. */
  private write(): void {
    const n = Math.floor(this.shown);
    this.said!.textContent = this.text.slice(0, n);
    this.rest!.textContent = this.text.slice(n);
  }

  leave(): void {
    this.voice=null;
    this.words=[];
    sfx.stopLine();
  }

  update(dt: number): void {
    if(this.voice) {
      const t=sfx.lineProgress(this.voice.name);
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
    if (act==='listen' && this.voice) {
      sfx.init();
      void sfx.speak(this.voice.name);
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
    this.next();
  }
}
