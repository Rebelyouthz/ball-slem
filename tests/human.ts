import type { GameSimulation } from '../src/game/GameSimulation';
import type { Show } from '../src/game/school/Lessons';
import { SeededRNG } from '../src/core/SeededRNG';
import { input } from '../src/input/InputManager';

const DT = 1 / 120;

/** Two thumbs that are not a machine's: they see late, press late, and hold a stick all the way or not at all. */
export class Human {
  private rng: SeededRNG;
  private x: { at: number; v: number }[] = [];
  private y: { at: number; v: number }[] = [];
  private stick = { x: 0, y: 0 };
  private due: { at: number; key: string }[] = [];
  private down = new Map<string, number>();
  private wanted = new Set<string>();
  private letGo = -1;
  private t = 0;

  /** `push`: how far the stick goes, for whoever takes it easy. */
  constructor(seed: string, private late: number, private spread: number, private push = 1, private leaps = false) {
    this.rng = new SeededRNG(seed);
  }

  private bell(): number {
    return (this.rng.next() + this.rng.next() + this.rng.next() - 1.5) * 1.15;
  }

  /** One step of a lesson, by somebody who has understood what to do. */
  step(sim: GameSimulation, mid: number): void {
    const s = sim.school!;
    const ideal: Show = { x: 0, y: 0, aim: null, press: new Set(), hold: new Set() };
    this.t += DT;
    if (s.phase === 'try') s.lesson.show({ sim, s, floor: s.floor, mid } as never, ideal);
    const whole = (v: number): number => (v > 0.35 ? 1 : v < -0.35 ? -1 : 0);
    for (const [line, axis] of [[this.x, 'x'], [this.y, 'y']] as const) {
      const v = whole(ideal[axis]);
      if ((line.at(-1)?.v ?? this.stick[axis]) !== v) line.push({ at: this.t + Math.max(0.03, this.late + this.bell() * this.spread), v });
      while (line.length && line[0].at <= this.t) this.stick[axis] = line.shift()!.v;
    }
    if (s.waiting) this.obey(s.lesson.cues[s.step].key, s.lesson.id, s.step, s.waited);
    // Some jump out where the sign says that rolling will do.
    const p = sim.player;
    if (this.leaps && s.phase === 'try' && s.step === 0 && s.lesson.cues[0].key === 'move' && ['stomp', 'land', 'quiet'].includes(s.lesson.id) && p.onGround && p.x > mid - 130 && !this.down.has('jump')) ideal.press.add('jump');
    for (const k of ideal.press) if (!this.wanted.has(k)) this.due.push({ at: this.t + Math.max(0.01, this.late * 0.5 + this.bell() * this.spread), key: k });
    this.wanted = new Set(ideal.press);
    const h: Show = { x: this.stick.x * this.push, y: this.stick.y, aim: ideal.aim === null ? null : ideal.aim + this.bell() * 0.06, press: new Set(), hold: new Set() };
    this.due = this.due.filter((d) => {
      if (d.at > this.t) return true;
      h.press.add(d.key as never);
      this.down.set(d.key, this.t + (d.key === 'grapple' ? 9 : 0.22));
      return false;
    });
    // The rope is held until the one who shows it would let go.
    if (this.down.has('grapple') && !ideal.hold.has('grapple' as never) && !ideal.press.has('grapple' as never) && sim.player.grappleActive) {
      if (this.letGo < 0) this.letGo = this.t + Math.max(0.01, this.late * 0.5 + this.bell() * this.spread);
    }
    if (this.letGo > 0 && this.t >= this.letGo) {
      this.down.delete('grapple');
      this.letGo = -1;
    }
    for (const [k, until] of this.down) if (until > this.t) h.hold.add(k as never); else this.down.delete(k);
    for (const k of ['fire'] as const) if (ideal.hold.has(k)) h.hold.add(k);
    input.moveX = h.x;
    input.moveY = h.y;
    input.hasManualAim = h.aim !== null;
    if (h.aim !== null) {
      input.aimX = Math.cos(h.aim);
      input.aimY = Math.sin(h.aim);
    }
    input.puppet = h as never;
    sim.fixedUpdate(DT);
    input.puppet = null;
    if (sim.school?.phase !== 'try') {
      this.due = [];
      this.down.clear();
      this.letGo = -1;
      this.x = [];
      this.y = [];
      this.stick = { x: 0, y: 0 };
      this.wanted.clear();
    }
  }

  /** Time stands still and the sign says what to do: it is done, half a second later. */
  private obey(key: string, id: string, step: number, waited: number): void {
    if (waited < 0.5) return;
    if (key === 'land') this.stick.y = -1;
    else if (key === 'catch') this.stick.y = 1;
    else if ((id === 'rope' && step === 2) || (id === 'rope3' && step === 1)) this.down.delete('grapple');
    else if (!this.due.length && !this.down.has(key)) this.due.push({ at: this.t, key });
    if (id === 'puddle') this.stick.y = 1;
  }
}
