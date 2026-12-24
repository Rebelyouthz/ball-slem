import { paceOf, TRICKS } from '../game/Tricks';
import type { Mood } from './vex/Face';
import { vexRadius } from './vex/gel';
import { SoftBodySlimeRenderer, SlimeRenderState } from '../physics/SoftBodySlime';
import { ComputedSlimewareStats, slimeware } from '../slimeware/SlimewareSystem';
import { rpg } from '../rpg/Progression';
import { saveStore } from '../rpg/SaveStore';
import { storyRewards } from '../rpg/StoryAndRewards';

const DELIGHTS: readonly Mood[] = ['joy', 'whee', 'stars', 'triumph', 'happy', 'cool'];

/** Far from both shaft walls, so the renderer never draws its wall-grip tendrils. */
const HOME_X = 600;
const HOME_Y = 400;

/**
 * Vex outside a run: the same body the game draws, driven by a small idle animation instead of
 * the simulation. Used on the title screen and by the paper doll.
 */
export class SlimeActor {
  readonly body = new SoftBodySlimeRenderer();
  private stretch = 0;
  private stretchV = 0;
  private feeling = 0;
  private hopY = 0;
  private hopV = 0;
  private time = Math.random() * 10;
  private stats: ComputedSlimewareStats | null = null;

  readonly state: SlimeRenderState = {
    x: HOME_X,
    y: HOME_Y,
    vx: 0,
    vy: 0,
    r: vexRadius(0),
    facing: 1,
    squishX: 1,
    squishY: 1,
    trick: null,
    trickT: 0,
    trickDir: 1,
    flow: 0,
    evolutionTier: 0,
    pistolMk: 1,
    skillGlow: 0,
    wallStick: 0,
    onGround: true,
    hurtAnim: 0,
    invulnTimer: 0,
    aimAngle: 0,
    weaponRecoil: 0,
    dashTimer: 0,
    meteorSlamActive: false,
    chronoFieldTimer: 0,
    feverActive: false,
    combo: 0,
    mood: null,
    hp: 1,
    firing: false,
    sick: false,
    nucleusX: 0,
    nucleusY: 0,
    grappleActive: false,
    grappleX: 0,
    grappleY: 0,
    katamariStacks: 0,
    mirrorShieldReady: true,
    nearestEnemyX: null,
    nearestEnemyY: null,
  };

  /** Read the save again after equipment, species or upgrades changed. */
  sync(): void {
    this.stats = slimeware.computeStats();
    this.state.evolutionTier = storyRewards.computeVisualEvolutionTier();
    this.state.pistolMk = rpg.getStats().pistolMk;
    this.state.species = saveStore.data.selectedClass;
    this.state.skin = saveStore.data.skin;
    this.state.r = vexRadius(0);
  }

  get height(): number {
    return this.hopY;
  }

  get airborne(): boolean {
    return this.hopY > 0;
  }

  /** Direction to look in, as an offset from the body. Pass null to look ahead. */
  lookAt(dx: number | null, dy = 0): void {
    this.state.nearestEnemyX = dx === null ? null : HOME_X + dx;
    this.state.nearestEnemyY = dx === null ? null : HOME_Y + dy;
  }

  /** Positive squashes it flat, negative stretches it tall. */
  poke(power: number): void {
    this.stretchV -= power;
  }

  hop(speed: number): void {
    if (this.airborne) return;
    this.hopY = 0.01;
    this.hopV = speed;
    this.stretchV += 3;
  }

  /** Shows a feeling for a while. Null goes back to normal. */
  feel(mood: Mood | null, seconds = 1): void {
    this.state.mood = mood;
    this.feeling = seconds;
  }

  /** Poked by a visitor: hops, does a trick and likes it. */
  play(): void {
    if (this.airborne) return;
    this.hop(235);
    this.perform();
    this.feel(DELIGHTS[Math.floor(Math.random() * DELIGHTS.length)], 1.5);
  }

  /** Does a trick by id, or one it did not just do. */
  perform(id?: string, dir = 1): void {
    const s = this.state;
    const pick = TRICKS.find((t) => t.id === id) ?? TRICKS[Math.floor(Math.random() * TRICKS.length)];
    s.trick = pick === s.trick ? TRICKS[0] : pick;
    s.trickT = 0;
    s.trickDir = dir;
  }

  /** Back on the floor at once, with whatever was going on called off. */
  settle(): void {
    const s = this.state;
    this.hopY = 0;
    this.hopV = 0;
    s.trick = null;
    s.grappleActive = false;
    s.dashTimer = 0;
    s.vx = 0;
  }

  /** Puts Vex at a height above the floor, optionally moving up at `speed`. */
  liftTo(height: number, speed = 0): void {
    this.hopY = Math.max(0.01, height);
    this.hopV = speed;
  }

  update(dt: number): void {
    const s = this.state;
    this.time += dt;

    // Damped spring around rest, plus breathing. Standing, the gel sinks a little under its weight.
    this.stretchV += (-this.stretch * 150 - this.stretchV * 8) * dt;
    this.stretch += this.stretchV * dt;
    this.stretch = Math.max(-0.46, Math.min(0.42, this.stretch));
    const breathe = this.airborne ? 0 : Math.sin(this.time * 2.3) * 0.022 - 0.06;
    s.squishY = 1 + this.stretch + breathe;
    s.squishX = 1 / s.squishY;

    if (this.airborne) {
      this.hopV -= 620 * dt;
      this.hopY += this.hopV * dt;
      if (this.hopY <= 0) {
        this.poke(Math.min(5.5, -this.hopV * 0.026));
        this.hopY = 0;
        this.hopV = 0;
      }
    }
    s.onGround = !this.airborne;
    s.vy = -this.hopV * 0.6;

    if (s.mood && (this.feeling -= dt) <= 0) s.mood = null;
    s.nucleusX = Math.cos(this.time * 1.1) * 1.6;
    s.nucleusY = Math.sin(this.time * 1.7) * 1.3 - this.stretch * 10;
    s.weaponRecoil = Math.max(0, s.weaponRecoil - dt * 5);
    if (s.trick) {
      s.trickT += dt / paceOf(s.trick).calm;
      if (s.trick.gun === 'whirl') s.aimAngle = s.trickDir * Math.min(1, s.trickT) * s.trick.roll * Math.PI * 2;
      if (s.trickT >= 1) s.trick = null;
    }
    this.body.updateMembrane(Math.min(dt, 1 / 60), s);
  }

  /** Draws with the feet at (x, y). `scale` 1 is the size used in the shaft. */
  draw(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number): void {
    if (!this.stats) this.sync();
    const s = this.state;
    const centre = s.r + this.hopY;
    ctx.save();
    ctx.translate(x, y - centre * scale);
    ctx.scale(scale, scale);
    ctx.translate(-HOME_X, -HOME_Y);
    this.body.drawSlimeBody(ctx, s, this.stats!, this.time);
    ctx.restore();
  }
}
