import { artUrl } from '../../assets/artFiles';
import { sfx } from '../../audio/AudioEngine';
import { feedback, landingName, landingTip } from '../../audio/Lines';
import { PracticeDrop } from '../../game/PracticeDrop';
import { tr } from '../../i18n';
import { input } from '../../input/InputManager';
import { icon } from '../Icons';
import { SlimeActor } from '../../rendering/SlimeActor';

const cues = {
  ready: tr`Vänta på signalen`,
  up: '↑ ' + tr`Upp`,
  hold: tr`Håll kvar!`,
  down: '↓ ' + tr`Ner`,
  caught: tr`Sikta på plattan`,
};

function timing(offset: number): string {
  if (!Number.isFinite(offset)) return tr`Markkontakt`;
  const ms = Math.round(Math.abs(offset) * 1000);
  return !ms ? tr`På millisekunden` : offset > 0 ? tr`${ms} ms före marken` : tr`${ms} ms efter marken`;
}

export class LandingPractice {
  private drop?: PracticeDrop;
  private slow = true;
  private streak = 0;
  private pointerY = 0;
  private pointer: number | null = null;
  private readonly stage: HTMLElement;
  private readonly startButton: HTMLButtonElement;
  private readonly pad: HTMLElement;
  private readonly face: CanvasRenderingContext2D;
  private readonly title: HTMLElement;
  private readonly note: HTMLElement;
  private readonly count: HTMLElement;
  private readonly actor = new SlimeActor();
  private readonly calm = matchMedia('(prefers-reduced-motion: reduce)');
  private spray: {x:number; y:number; vx:number; vy:number; r:number}[] = [];

  private impact() {
    this.actor.settle();
    if (this.calm.matches) return;
    this.actor.poke(6);
    this.spray = Array.from({length: 20}, (_, i) => ({
      x: 0, y: -4, vx: (i%2 ? 1 : -1) * (65 + Math.random()*132),
      vy: -45 - Math.random()*154, r: 1 + Math.random()*2.2,
    }));
  }

  private animate(dt: number) {
    const ctx = this.face;
    ctx.clearRect(0, 0, 256, 80);
    this.actor.update(dt);
    this.actor.draw(ctx, 128, 68, 1);
    if (!this.spray.length) return;
    for (const bead of this.spray) {
      bead.x += bead.vx * dt;
      bead.vy += 520 * dt;
      bead.y += bead.vy * dt;
      if (bead.y >= 0) {
        bead.y = 0;
        bead.vx *= 0.78;
        bead.vy *= -0.29;
        bead.r -= 9*dt;
      }
      if (bead.r < 0.2) continue;
      ctx.fillStyle = '#42edb9';
      ctx.beginPath();
      ctx.ellipse(128 + bead.x, 68 + bead.y, bead.r*1.35, bead.r, Math.atan2(bead.vy, bead.vx), 0, Math.PI*2);
      ctx.fill();
      ctx.fillStyle = '#edffff';
      ctx.fillRect(128 + bead.x, 68 + bead.y - bead.r/2, 0.6*bead.r, 0.45*bead.r);
    }
    this.spray = this.spray.filter(b => b.r > 0.2 && Math.abs(b.x) < 124);
  }

  constructor(private root: HTMLElement) {
    root.innerHTML = `
      <header class="lab-bar">
        <button type="button" class="btn btn--icon" data-act="back" data-nav="back" aria-label="${tr`Tillbaka`}">${icon('back')}</button>
        <h1 class="lab-bar__title">${tr`Landningsträning`}</h1>
        <small class="drop-streak"></small>
      </header>
      <main class="drop-room">
        <div class="drop-field" style="--mine:url('${artUrl('zone-mine')}');--ledge:url('${artUrl('pl_mine')}')">
          <div class="drop-lane">
            <div class="drop-line"></div>
            <canvas class="drop-face" width="512" height="160" aria-hidden="true"></canvas>
            <div class="drop-shadow"></div><div class="drop-ripple"></div>
          </div>
          <div class="drop-floor"></div>
        </div>
        <div class="drop-console">
          <div class="choice">
            <button type="button" data-act="pace" data-nav="slow" data-arg="slow">${tr`Lugn takt`}</button>
            <button type="button" data-act="pace" data-nav="fast" data-arg="fast">${tr`Spelfart`}</button>
          </div>
          <div class="drop-info" aria-live="polite">
            <b>${cues.ready}</b>
            <p>${feedback.guide}</p>
          </div>
          <div class="drop-pad" data-act="thumb" aria-hidden="true">
            <span>↑</span><i></i><span>↓</span>
          </div>
          <small>${tr`Dra på spaken eller använd W och S.`}</small>
          <button type="button" class="btn btn--go" data-act="drop" data-nav="drop">${tr`Börja fallet`}</button>
        </div>
      </main>`;
    this.stage = root.querySelector('.drop-room')!;
    this.startButton = root.querySelector('[data-act=drop]')!;
    this.pad = root.querySelector('.drop-pad')!;
    this.face = root.querySelector('canvas')!.getContext('2d')!;
    this.face.scale(2, 2);
    this.actor.sync();
    this.actor.feel('focus');
    this.title = root.querySelector('.drop-info b')!;
    this.note = root.querySelector('.drop-info p')!;
    this.count = root.querySelector('.drop-streak')!;
    this.setPace(true);
    this.showStreak();
    const drag = (e: PointerEvent) => {
      if (e.pointerId !== this.pointer) return;
      const rect = this.pad.getBoundingClientRect();
      this.pointerY = Math.max(-1, Math.min(1, ((e.clientY - rect.top) / rect.height - 0.5) * 3));
    };
    this.pad.onpointerdown = e => {
      if (this.pointer !== null) return;
      this.pointer = e.pointerId;
      this.pad.setPointerCapture(e.pointerId);
      drag(e);
    };
    this.pad.onpointermove = drag;
    this.pad.onlostpointercapture = () => {
      this.pointer = null;
      this.pointerY = 0;
    };
    sfx.init();
    sfx.warmLine('up');
    sfx.warmLine('down');
    void sfx.speak('guide');
  }

  get falling() { return !!this.drop && !this.drop.result; }

  private showStreak() {
    this.count.textContent = tr`Rena i rad · ${this.streak}`;
  }

  setPace(slow: boolean) {
    if (this.falling) return;
    if (slow !== this.slow) this.streak = 0;
    this.slow = slow;
    this.showStreak();
    this.root.querySelectorAll<HTMLElement>('[data-act=pace]').forEach(button => {
      const active = slow === (button.dataset.arg === 'slow');
      button.classList.toggle('is-on', active);
      button.setAttribute('aria-pressed', String(active));
    });
  }

  start() {
    if (this.falling) return;
    sfx.stopLine();
    sfx.playFall();
    input.consumePress('jump');
    this.drop = new PracticeDrop(this.slow);
    this.startButton.disabled = true;
    this.stage.dataset.phase = 'ready';
    this.stage.classList.add('in-flight');
    this.spray = [];
    this.actor.feel('focus');
    this.title.textContent = cues.ready;
    this.note.textContent = feedback.guide;
    this.startButton.textContent = tr`Nytt fall`;
  }

  private lastY = 0;
  update(dt: number) {
    this.animate(dt);
    const y = this.pointerY || input.moveY;
    if (this.lastY !== y) {
      this.pad.style.setProperty('--tilt', String(y));
      this.lastY = y;
    }
    const drop = this.drop;
    if (!drop || drop.result) return;
    const before = drop.hands.serial;
    drop.advance(dt, y, input.activelyAiming && input.aimY < -0.6, input.consumePress('jump'));
    if (drop.hands.serial !== before) {
      sfx.playSquish(drop.hands.done ? 1.15 : 1.9);
      input.rumble(0.1, 0.3, 30);
    }
    this.stage.style.setProperty('--fall', String(Math.min(1, drop.fraction)));
    if (drop.left <= 0 && this.stage.classList.contains('in-flight')) {
      this.stage.classList.remove('in-flight');
      this.impact();
    }
    const cue = drop.cue;
    if (cue === 'result') {
      const verdict = drop.result!;
      const hit = verdict.pain === 0;
      const tip = landingTip(verdict.slip);
      this.streak = hit ? this.streak + 1 : 0;
      this.showStreak();
      const phase = hit ? 'success' : 'miss';
      this.stage.dataset.phase = phase;
      this.actor.feel(hit ? 'happy' : 'dizzy', 2.4);
      this.title.textContent = landingName(verdict.grade);
      this.note.textContent = feedback[tip];
      this.startButton.disabled = false;
      this.startButton.textContent = tr`Nytt fall`;
      this.stage.querySelector('.drop-line')!.textContent = timing(drop.offset);
      sfx.playLanding(hit ? 3 : 1);
      sfx.landingFeedback(tip);
    } else if (cue !== this.stage.dataset.phase) {
      this.stage.dataset.phase = cue;
      this.actor.feel(cue === 'up' ? 'scared' : 'grit', 1.6);
      if (cue === 'hold' && !this.calm.matches) this.actor.poke(-3);
      this.title.textContent = cues[cue];
      if (cue === 'up' || cue === 'down') void sfx.speak(cue);
    }
  }
}
