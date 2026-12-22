import { CEIL_SPIKE_H, SHAFT_L, SHAFT_R } from '../../src/core/Constants';
import type { GameSimulation } from '../../src/game/GameSimulation';
import { ActionName, input } from '../../src/input/InputManager';
import type { Platform } from '../../src/world/Entities';
import { Habits, Pilot } from './Pilot';

const hands = input as unknown as {
  held: Record<ActionName, boolean>;
  justPressedFrame: Record<ActionName, boolean>;
};

/**
 * The laziest way to play: hold down, roll off every ledge and never care where Vex lands. If this gets
 * far, jumps do not matter. It fights bosses like any other player.
 */
export class Diver extends Pilot {
  private goal = 0;
  private wait = 0;

  constructor(private readonly dive_: GameSimulation, private readonly h: Habits, private readonly luck: () => number) {
    super(dive_, h, luck);
  }

  play(dt: number): void {
    const sim = this.dive_;
    if (sim.arena || sim.checkpointPhase === 'active_bridge') return super.play(dt);
    const p = sim.player;
    this.wait -= dt;
    if (this.wait <= 0) {
      this.wait = this.h.react * (0.75 + this.luck() * 0.5);
      this.goal = this.choose();
    }
    const dx = this.goal - p.x;
    input.moveX = Math.abs(dx) < 6 ? 0 : Math.max(-1, Math.min(1, dx / 30));
    input.moveY = 1;
    input.hasManualAim = false;
    hands.held.jump = false;
    hands.held.fire = false;
    if (p.y - p.r - CEIL_SPIKE_H < 70 && p.dashCdTimer <= 0 && !p.onGround) hands.justPressedFrame.dash = true;
  }

  /** The nearest way past whatever is underneath, rather not through somebody. */
  private choose(): number {
    const sim = this.dive_;
    const p = sim.player;
    const below = sim.platforms.filter((o) => !o.broken && !o.slack && o.y > p.y + p.r - 8 && o.y < p.y + 230);
    const blocked = (x: number, o: Platform) => x > o.x - p.r - 6 && x < o.x + o.w + p.r + 6;
    const spots = [p.x];
    for (const o of below) spots.push(o.x - p.r - 12, o.x + o.w + p.r + 12);
    let best = p.x;
    let score = Infinity;
    for (const x of spots) {
      if (x < SHAFT_L + p.r + 2 || x > SHAFT_R - p.r - 2) continue;
      let s = Math.abs(x - p.x);
      for (const o of below) if (blocked(x, o)) s += 420 - (o.y - p.y);
      for (const g of sim.gears) if (g.y > p.y - 40 && g.y < p.y + 240 && Math.abs(g.x - x) < g.r + p.r + 26) s += 340;
      for (const e of sim.enemies) if (!e.dead && e.y > p.y - 40 && e.y < p.y + 260 && Math.abs(e.x - x) < e.r + p.r + 26) s += 300;
      if (s < score) {
        score = s;
        best = x;
      }
    }
    return best;
  }
}
