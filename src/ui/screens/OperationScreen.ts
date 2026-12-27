import { artUrl } from '../../assets/artFiles';
import { sfx } from '../../audio/AudioEngine';
import { type Hands, Operation, OP_STEPS, type OpEvent } from '../../game/detours/Operation';
import { tr } from '../../i18n';
import { input } from '../../input/InputManager';
import { PEOPLE } from '../../rpg/catalog/Story';
import { IMPLANT_CATALOG } from '../../slimeware/Implants';
import { ACT, type ActLine, actTime } from '../../story/Act';
import { icon } from '../Icons';
import { OperationArt } from '../OperationArt';
import { Screen, type UiHost } from '../Screen';
import { TalkingFace } from '../TalkingFace';
import type { Tone } from '../Mood';

export interface OperationPlan {
  /** Out of the Archive: nothing is won, and one may leave at any time. */
  again: boolean;
  done(op: Operation | null): void;
}

/** What Skarv has to offer the first time. One of them. */
export const FIRST_CHROME = ['core_biosync', 'thr_tendons', 'opt_basic'] as const;
/** Misses in one step before Skarv offers to take over. */
const PATIENCE = 3;

/** Vex operates on himself. A finger, a mouse or a stick is one hand, and the other holds the wound open. */
export class OperationScreen extends Screen {
  readonly opaque = true;
  /** The sticks belong to the hands, not to the menu. */
  busy = false;
  private op = new Operation();
  private art = new OperationArt();
  private plan: OperationPlan | null = null;
  private canvas = document.createElement('canvas');
  private ctx = this.canvas.getContext('2d')!;
  private face = new TalkingFace();
  private calm = matchMedia('(prefers-reduced-motion: reduce)');
  private finger: { x: number; y: number } | null = null;
  private down = false;
  private pressed = false;
  private holding = false;
  private lines: ActLine[] = [];
  private left = 0;
  private said = new Set<string>();
  private moodFor = 0;
  private offer = false;
  private goal = '';

  constructor(host: UiHost, id: string) {
    super(host, id);
    this.canvas.className = 'operation__table';
    this.canvas.setAttribute('aria-hidden', 'true');
    const at = (e: PointerEvent): { x: number; y: number } => {
      const box = this.canvas.getBoundingClientRect(), k = this.canvas.width / box.width, { x, y, k: s } = this.art.view;
      return { x: ((e.clientX - box.left) * k - x) / s, y: ((e.clientY - box.top) * k - y) / s };
    };
    this.canvas.addEventListener('pointerdown', (e) => {
      if (this.down && e.pointerType === 'touch') {
        // A second finger anywhere on the table is the other hand.
        this.holding = true;
        return;
      }
      e.preventDefault();
      this.canvas.setPointerCapture(e.pointerId);
      this.main = e.pointerId;
      this.finger = this.lift(at(e), e.pointerType);
      this.down = this.pressed = true;
    });
    this.canvas.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'mouse' || e.pointerId === this.main) this.finger = this.lift(at(e), e.pointerType);
    });
    for (const end of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) this.canvas.addEventListener(end, (e) => {
      if (e.pointerId === this.main) {
        this.down = false;
        this.main = -1;
      } else if (e.pointerType === 'touch') this.holding = false;
    });
    this.el.addEventListener('pointerdown', (e) => {
      if ((e.target as Element).closest('.operation__hold')) this.holding = true;
    });
    for (const end of ['pointerup', 'pointercancel'] as const) window.addEventListener(end, (e) => {
      if (this.busy && e.pointerId !== this.main) this.holding = false;
    });
  }
  private main = -1;

  /** Nobody sees through a thumb: the point of the tool is a little above it. */
  private lift(p: { x: number; y: number }, kind: string): { x: number; y: number } {
    return kind === 'touch' ? { x: p.x - 26, y: p.y - 62 } : p;
  }

  prepare(plan: OperationPlan): void {
    this.plan = plan;
    this.op = new Operation();
    this.op.on = (e, x, y) => this.happened(e, x, y);
    this.art = new OperationArt();
    this.art.warm();
    this.lines = ['k3-04'];
    this.left = -0.8;
    this.said.clear();
    this.finger = null;
    this.down = this.pressed = this.holding = this.offer = false;
    this.goal = '';
    this.busy = true;
    this.feel('scared', 2);
  }

  paint(): void {
    const { op } = this;
    const at = op.step === 'done' ? OP_STEPS.length : OP_STEPS.indexOf(op.step);
    const picks = op.step === 'heart' && !op.chrome;
    this.el.innerHTML = `
      <div class="operation__top">
        <ol class="operation__steps" aria-label="${tr`Steg ${Math.min(at + 1, OP_STEPS.length)} av ${OP_STEPS.length}`}">${OP_STEPS.map((_, i) => `<li${i < at ? ' class="is-done"' : i === at ? ' class="is-on"' : ''}>${i < at ? icon('check') : i + 1}</li>`).join('')}</ol>
        <p class="operation__goal" role="status" data-ref="goal"></p>
      </div>
      <div class="operation__say" data-ref="say" hidden></div>
      ${op.needsHold ? `<button type="button" class="operation__hold" tabindex="-1"><b>${tr`Håll öppet`}</b><small>${this.holdHint()}</small></button>` : ''}
      ${this.offer && op.step !== 'done' ? `<button type="button" class="btn operation__help" data-act="help" data-nav="help">${tr`Låt Skarv göra det`}</button>` : ''}
      ${this.plan?.again && op.step !== 'done' ? `<button type="button" class="btn btn--icon operation__out" data-act="out" data-nav="out" aria-label="${tr`Tillbaka`}">${icon('back')}</button>` : ''}
      ${picks ? `<div class="operation__picks" role="group" aria-label="${tr`Välj ditt första krom`}">${FIRST_CHROME.map((id, i) => {
        const def = IMPLANT_CATALOG.find((o) => o.id === id)!;
        return `<button type="button" class="operation__pick" style="--accent:${def.color}" data-act="choose" data-arg="${id}" data-nav="pick-${i}"><img alt="" src="${artUrl(id)}"><b>${def.name}</b><small>${def.tagline}</small></button>`;
      }).join('')}</div>` : ''}
      ${op.step === 'done' ? `<div class="operation__end"><img alt="" src="${artUrl(`medal_${op.medal}`)}"><h1>${op.misses ? tr`Du lever` : tr`Inte ett enda misstag`}</h1><p>${op.misses === 1 ? tr`Ett litet misstag. Skarv kallar det en signatur.` : op.misses ? tr`${op.misses} små misstag. Skarv har sett värre. Skarv har gjort värre.` : tr`Skarv är lite besviken.`}</p><button type="button" class="btn btn--go" data-act="finish" data-nav="finish" autofocus>${tr`Klart`}${icon('check')}</button></div>` : ''}`;
    this.el.prepend(this.canvas);
    this.el.append(this.face.canvas);
    this.busy = !picks && op.step !== 'done';
    this.tell(true);
    this.speak();
  }

  startFocus(): string | undefined {
    return this.op.step === 'done' ? 'finish' : this.op.step === 'heart' && !this.op.chrome ? 'pick-0' : undefined;
  }

  leave(): void {
    this.busy = false;
    this.lines = [];
    sfx.stopLine();
  }

  private holdHint(): string {
    return input.device === 'touch' ? tr`Andra tummen` : input.device === 'kb' ? tr`Mellanslag` : tr`Andra spaken`;
  }

  private tell(force = false): void {
    const { op } = this;
    const text =
      op.step === 'cut' ? (op.cutting || op.done ? tr`Följ linjen. Långsamt.` : tr`Sätt kniven på ringen och följ linjen`)
      : op.step === 'bubbles' ? (op.open < 0.5 ? tr`Håll såret öppet med andra handen` : tr`Dra ut allt du har svalt`)
      : op.step === 'nerves' ? tr`Dra tråden från knut till knut. Akta det som lyser.`
      : op.step === 'scrap' ? (op.open < 0.5 ? tr`Håll såret öppet med andra handen` : tr`Mörkt här nere. Dra ut skrotet.`)
      : op.step === 'eye' ? tr`Fånga ögat!`
      : op.step === 'heart' ? (!op.chrome ? tr`Välj ditt första krom` : !op.chromeAt.set ? tr`Lägg det i bädden` : tr`Tryck när ringen möter kanten: ${op.beats} av 4`)
      : op.step === 'sew' ? tr`Sy igen. Följ ringen med nålen.` : '';
    if (text === this.goal && !force) return;
    this.goal = text;
    const el = this.el.querySelector('[data-ref="goal"]');
    if (el) el.textContent = text;
  }

  private feel(tone: Tone, seconds: number): void {
    this.moodFor = seconds;
    this.face.set('vex', tone);
  }

  /** Once each. Somebody who misses a lot does not have to hear it every time. */
  private once(id: ActLine): void {
    if (this.said.has(id)) return;
    this.said.add(id);
    this.lines.push(id);
  }

  private speak(): void {
    const el = this.el.querySelector<HTMLElement>('[data-ref="say"]');
    if (!el || !this.line) return;
    const [who, text] = ACT[this.line];
    el.hidden = false;
    el.style.setProperty('--accent', PEOPLE[who].color);
    el.innerHTML = `${who === 'vex' ? '' : `<img alt="" src="${artUrl(PEOPLE[who].face)}">`}<p><b>${PEOPLE[who].name}</b>${text}</p>`;
  }
  private line: ActLine | null = null;

  private happened(e: OpEvent, x: number, y: number): void {
    const { op, art } = this;
    if (e === 'miss' || e === 'tickle') {
      art.shake = e === 'tickle' ? 1.3 : 1;
      art.burst(x, y, 16, e === 'tickle' ? '#ffd36a' : '#ff5d7c');
      input.rumble(0.7, 0.5, 200);
      sfx.sound('squelch', undefined, 0.8);
      if (e === 'tickle') {
        this.once('k3-07');
        this.once('k3-08');
        sfx.sound('laugh', undefined, 0.7);
        this.feel('laugh', 1.6);
      } else {
        this.once('k3-05');
        sfx.sound('gasp', undefined, 0.7);
        this.feel('scared', 1.4);
      }
      if (op.bad >= PATIENCE && !this.offer) {
        this.offer = true;
        queueMicrotask(() => this.repaint());
      }
      return;
    }
    if (e === 'grab') {
      sfx.sound('suck', undefined, 0.8);
      art.burst(x, y, 9);
      this.feel(op.held?.id === 'fish' ? 'wow' : 'ask', 1.2);
    } else if (e === 'slip') {
      sfx.sound('boing', undefined, 0.8);
      art.burst(x, y, 12);
      this.feel('wow', 1.2);
    } else if (e === 'out') {
      const o = op.things.find((k) => k.state === 'out' && k.x === x && k.y === y);
      if (o) art.fling(o.id, x, y);
      sfx.sound(op.step === 'scrap' ? 'bolts' : 'splat-small', undefined, 0.9);
      this.feel('glad', 1);
    } else if (e === 'node') {
      sfx.playRune(Math.min(4, op.joined), undefined as never, 0.6);
      art.burst(x, y, 7, '#7ff0ff', 260);
    } else if (e === 'caught') {
      sfx.sound('eye-pop', undefined, 1);
      art.burst(x, y, 22);
      this.feel('laugh', 1.6);
    } else if (e === 'set') {
      sfx.sound('implant', undefined, 1);
      art.pulse();
      art.burst(x, y, 20, '#ffe27a');
    } else if (e === 'beat') {
      sfx.sound('beat', undefined, 1);
      input.rumble(0.9, 0.3, 90);
      art.pulse();
      this.tell();
    } else if (e === 'stitch') {
      sfx.sound('stitch', undefined, 0.9);
      art.burst(x, y, 5, '#3df28f', 220);
      this.feel(op.done % 2 ? 'scared' : 'plain', 0.5);
    } else if (e === 'step' || e === 'done') {
      sfx.jingle(e === 'done' ? 'quest-done' : 'quest-step');
      this.offer = false;
      this.holding = false;
      if (op.step === 'eye') {
        this.lines.length = 0;
        this.once('k3-06');
        sfx.sound('eye-roll', undefined, 1);
      }
      if (e === 'done') this.feel('glad', 9);
      queueMicrotask(() => {
        this.repaint();
        this.host.nav.enter(this.el, this.startFocus());
      });
    }
  }

  update(dt: number): void {
    const { op } = this;
    const stick = Math.hypot(input.moveX, input.moveY) > 0.2;
    if (stick) this.finger = null;
    const pad = input.device !== 'kb' && input.device !== 'touch';
    const presses = input.consumePress('jump') || input.consumePress('fire') || (pad && input.consumePress('menuConfirm'));
    const hands: Hands = {
      at: this.finger,
      dx: input.moveX,
      dy: input.moveY,
      grip: this.finger ? this.down : true,
      press: this.pressed || (!this.finger && presses),
      hold: this.holding || (pad ? input.activelyAiming || input.isHeld('grapple') || input.isHeld('dash') : input.isHeld('jump') || input.isHeld('dash')),
    };
    this.pressed = false;
    if (this.busy) for (let i = 0; i < 2; i++) {
      op.update(dt / 2, hands);
      hands.press = false;
    }
    this.tell();
    this.moodFor -= dt;
    if (this.moodFor < 0) this.feel(op.hurt > 0 ? 'scared' : op.held ? 'ask' : 'plain', 3);
    this.face.update(dt, this.line !== null && ACT[this.line][0] === 'vex');
    this.el.querySelector('.operation__hold')?.classList.toggle('is-down', hands.hold);

    this.left -= dt;
    if (this.left <= 0 && this.left > -1.6) {
      const next = this.lines.shift();
      const el = this.el.querySelector<HTMLElement>('[data-ref="say"]');
      this.line = next ?? null;
      if (next) {
        this.left = actTime(next);
        this.speak();
        void sfx.recorded(next);
      } else {
        this.left = -9;
        if (el) el.hidden = true;
      }
    } else if (this.left <= -1.6 && this.lines.length) this.left = 0;

    this.art.resize(this.canvas);
    this.art.draw(this.ctx, op, dt, this.calm.matches);
  }

  act(act: string, arg: string): void {
    if (act === 'choose') {
      this.op.choose(arg);
      sfx.ui('equip');
      this.repaint();
    } else if (act === 'help') {
      this.op.help();
    } else if (act === 'out') this.end(null);
    else if (act === 'finish') this.end(this.op);
  }

  back(): void {
    if (this.plan?.again) return this.end(null);
    if (this.op.step === 'done') return this.end(this.op);
    // One does not leave an open belly. But somebody else can hold the knife.
    this.offer = true;
    this.repaint();
  }

  private end(op: Operation | null): void {
    const { plan } = this;
    this.plan = null;
    this.busy = false;
    plan?.done(op);
  }
}

