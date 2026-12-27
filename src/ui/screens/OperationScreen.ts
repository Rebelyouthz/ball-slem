import { feat } from '../../rpg/Emblems';
import { artUrl } from '../../assets/artFiles';
import { sfx } from '../../audio/AudioEngine';
import { type Hands, Operation, OP_STEPS, type OpEvent } from '../../game/detours/Operation';
import { tr } from '../../i18n';
import { input } from '../../input/InputManager';
import { IMPLANT_CATALOG } from '../../slimeware/Implants';
import { icon } from '../Icons';
import { OperationArt } from '../OperationArt';
import type { UiHost } from '../Screen';
import { DetourScreen, type Finger } from './DetourScreen';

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
export class OperationScreen extends DetourScreen {
  private op = new Operation();
  private art = new OperationArt();
  private plan: OperationPlan | null = null;
  private main: Finger | null = null;
  private pressed = false;
  private holding = false;

  constructor(host: UiHost, id: string) {
    super(host, id);
    this.el.addEventListener('pointerdown', (e) => {
      if ((e.target as Element).closest('.operation__hold')) this.holding = true;
    });
    for (const end of ['pointerup', 'pointercancel'] as const) window.addEventListener(end, (e) => {
      if (this.busy && e.pointerId !== this.main?.id) this.holding = false;
    });
  }

  protected touched(f: Finger): void {
    // A second finger anywhere on the table is the other hand.
    if (this.main?.down && f.id !== this.main.id) this.holding = true;
    else {
      this.main = f;
      this.pressed = true;
    }
  }
  protected moved(f: Finger): void {
    if (f.kind === 'mouse' || f.id === this.main?.id) this.main = f;
  }
  protected let(f: Finger): void {
    if (f.id === this.main?.id) this.main = { ...f, down: false };
    else this.holding = false;
  }

  prepare(plan: OperationPlan): void {
    this.plan = plan;
    this.op = new Operation();
    this.op.on = (e, x, y) => this.happened(e, x, y);
    this.art = new OperationArt();
    this.art.warm();
    this.main = null;
    this.pressed = this.holding = false;
    this.begin(plan.again, 'k3-04');
    this.feel('scared', 2);
  }

  protected helper(): string {
    return tr`Låt Skarv göra det`;
  }

  paint(): void {
    const { op } = this;
    const at = op.step === 'done' ? OP_STEPS.length : OP_STEPS.indexOf(op.step);
    const picks = op.step === 'heart' && !op.chrome;
    this.el.innerHTML = this.frame(OP_STEPS.length, at, `
      ${op.needsHold ? `<button type="button" class="operation__hold" tabindex="-1"><b>${tr`Håll öppet`}</b><small>${this.holdHint()}</small></button>` : ''}
      ${picks ? `<div class="operation__picks" role="group" aria-label="${tr`Välj ditt första krom`}">${FIRST_CHROME.map((id, i) => {
        const def = IMPLANT_CATALOG.find((o) => o.id === id)!;
        return `<button type="button" class="operation__pick" style="--accent:${def.color}" data-act="choose" data-arg="${id}" data-nav="pick-${i}"><img alt="" src="${artUrl(id)}"><b>${def.name}</b><small>${def.tagline}</small></button>`;
      }).join('')}</div>` : ''}
      ${op.step === 'done' ? `<div class="operation__end"><img alt="" src="${artUrl(`medal_${op.medal}`)}"><h1>${op.misses ? tr`Du lever` : tr`Inte ett enda misstag`}</h1><p>${op.misses === 1 ? tr`Ett litet misstag. Skarv kallar det en signatur.` : op.misses ? tr`${op.misses} små misstag. Skarv har sett värre. Skarv har gjort värre.` : tr`Skarv är lite besviken.`}</p><button type="button" class="btn btn--go" data-act="finish" data-nav="finish" autofocus>${tr`Klart`}${icon('check')}</button></div>` : ''}`);
    this.busy = !picks && op.step !== 'done';
    this.settle();
    this.aim();
  }

  startFocus(): string | undefined {
    return this.op.step === 'done' ? 'finish' : this.op.step === 'heart' && !this.op.chrome ? 'pick-0' : undefined;
  }

  private holdHint(): string {
    return input.device === 'touch' ? tr`Andra tummen` : input.device === 'kb' ? tr`Mellanslag` : tr`Andra spaken`;
  }

  /** What to do now. */
  private aim(): void {
    const { op } = this;
    this.tell(
      op.step === 'cut' ? (op.cutting || op.done ? tr`Följ linjen. Långsamt.` : tr`Sätt kniven på ringen och följ linjen`)
      : op.step === 'bubbles' ? (op.open < 0.5 ? tr`Håll såret öppet med andra handen` : tr`Dra ut allt du har svalt`)
      : op.step === 'nerves' ? tr`Dra tråden från knut till knut. Akta det som lyser.`
      : op.step === 'scrap' ? (op.open < 0.5 ? tr`Håll såret öppet med andra handen` : tr`Mörkt här nere. Dra ut skrotet.`)
      : op.step === 'eye' ? tr`Fånga ögat!`
      : op.step === 'heart' ? (!op.chrome ? tr`Välj ditt första krom` : !op.chromeAt.set ? tr`Lägg det i bädden` : tr`Tryck när ringen möter kanten: ${op.beats} av 4`)
      : op.step === 'sew' ? tr`Sy igen. Följ ringen med nålen.` : ''
    );
  }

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
      this.aim();
    } else if (e === 'stitch') {
      sfx.sound('stitch', undefined, 0.9);
      art.burst(x, y, 5, '#3df28f', 220);
      this.feel(op.done % 2 ? 'scared' : 'plain', 0.5);
    } else if (e === 'step' || e === 'done') {
      sfx.jingle(e === 'done' ? 'quest-done' : 'quest-step');
      this.offer = false;
      this.holding = false;
      if (op.step === 'eye') {
        this.hush();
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
    if (Math.hypot(input.moveX, input.moveY) > 0.2) this.main = null;
    const { main, pad } = this;
    const presses = input.consumePress('jump') || input.consumePress('fire') || (pad && input.consumePress('menuConfirm'));
    // Nobody sees through a thumb: the point of the tool is a little above it.
    const up = main?.kind === 'touch';
    const hands: Hands = {
      at: main && { x: main.x - (up ? 26 : 0), y: main.y - (up ? 62 : 0) },
      dx: input.moveX,
      dy: input.moveY,
      grip: main ? main.down : true,
      press: this.pressed || (!main && presses),
      hold: this.holding || (pad ? input.activelyAiming || input.isHeld('grapple') || input.isHeld('dash') : input.isHeld('jump') || input.isHeld('dash')),
    };
    this.pressed = false;
    if (this.busy) for (let i = 0; i < 2; i++) {
      op.update(dt / 2, hands);
      hands.press = false;
    }
    this.aim();
    this.live(dt, op.hurt > 0 ? 'scared' : op.held ? 'ask' : 'plain');
    this.el.querySelector('.operation__hold')?.classList.toggle('is-down', hands.hold);
    this.art.resize(this.canvas);
    this.view = this.art.view;
    this.art.draw(this.ctx, op, dt, this.calm.matches);
  }

  act(act: string, arg: string): void {
    if (act === 'choose') {
      this.op.choose(arg);
      sfx.ui('equip');
      this.repaint();
    } else if (act === 'help') {
      this.op.help();
      this.helped = true;
    } else if (act === 'out') this.end(null);
    else if (act === 'finish') this.end(this.op);
  }

  back(): void {
    if (this.op.step === 'done') return this.end(this.op);
    super.back();
  }

  protected quit(): void {
    this.end(null);
  }

  private helped = false;
  private end(op: Operation | null): void {
    const { plan } = this;
    this.plan = null;
    this.busy = false;
    if (op && !this.helped) feat('mv-bipacksedel');
    this.helped = false;
    plan?.done(op);
  }
}

