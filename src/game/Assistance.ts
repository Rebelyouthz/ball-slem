import { SHAFT_L, SHAFT_R } from '../core/Constants';
import { input } from '../input/InputManager';
import { knows } from '../rpg/Mastery';
import { saveStore } from '../rpg/SaveStore';
import type { GameSimulation } from './GameSimulation';
import type { Tunnel } from './side/Tunnel';

export function assisted(sim: GameSimulation): boolean {
  return saveStore.data.settings.beginner === true && !sim.school && !sim.isDailyRun && !sim.race && !sim.fall;
}

/** Per run, never stored in a save. Only a fresh Jump accepts an offer. */
export class Assistance {
  private tunnel: Tunnel | null = null;
  private mark = 0;
  private limit = 0;
  idle = 0;
  offer = 0;
  steering = 0;
  hop = false;
  boost = false;

  /** A paused switch must never restore a previous offer or a held jump. */
  reset(): void {
    this.tunnel = null;
    this.mark = this.limit = this.idle = this.offer = this.steering = 0;
    this.hop = this.boost = false;
  }

  step(sim: GameSimulation, dt: number, jump: boolean): boolean {
    const { side, player: p } = sim;
    const slide = side?.slide;
    const x = p.x + (side?.gone ?? 0);
    const help = assisted(sim);
    const take = jump && help && this.offer !== 0 && input.moveX * this.offer >= -.2;
    this.hop = this.boost = false;
    if (sim.home || sim.passage || sim.cart || slide?.ride || (side && !slide) || sim.arena ||
        sim.activeBoss || sim.checkpointPhase === 'active_bridge' || sim.checkpointPhase === 'lab_intro' ||
        (!slide && (!help || !p.onGround || !p.groundPlat || p.grappleActive || p.stun > 0))) {
      this.steering = this.offer = this.idle = 0;
      return jump;
    }
    if (this.tunnel !== side || !help || this.steering * input.moveX < -0.2 || (this.limit -= dt) <= 0) {
      this.steering = 0;
    }
    if (this.tunnel !== side || Math.abs(x - this.mark) > 24 || jump || this.steering) {
      this.mark = x;
      this.tunnel = side;
      this.idle = 0;
    }
    this.idle += dt;
    if (take) {
      this.steering = this.offer;
      this.limit = slide ? 5 : 2;
    }
    this.offer = 0;
    if (help && !this.steering && this.idle >= (slide ? 4 : 7)) {
      if (slide) this.offer = 1;
      else {
        const pl = p.groundPlat!;
        const left = pl.x > SHAFT_L + p.r * 2;
        const right = pl.x + pl.w < SHAFT_R - p.r * 2;
        if (left || right) this.offer = !left || (right && p.x > pl.x + pl.w / 2) ? 1 : -1;
      }
    }
    if (help && slide && side && knows('hop') && p.onGround && (this.steering || input.moveX > .15)) {
      // Read the actual scrolling obstacles. A long jump clears the high wall even if the beetle is gone.
      const bug = slide.crawler;
      if (bug && !bug.dead && bug.x > p.x && bug.x - p.x < 94) this.hop = true;
      for (const d of sim.rooms.dividers) {
        const gap = d.x - d.half - p.x;
        if (gap < 0 || gap > 72 || d === slide.gate || p.y + p.r <= d.y + 2) continue;
        this.hop = true;
        this.boost = true;
      }
      if (this.hop) {
        p.vx = Math.max(300, p.vx);
        p.flung = .48;
      }
      for (const pit of side.pits) {
        if (pit.x - p.x > 36 || pit.x + pit.w < p.x) continue;
        this.hop = this.boost = true;
        p.vx = Math.max(365, p.vx);
        p.flung = .65;
      }
    }
    return this.hop || (jump && !take);
  }
}
