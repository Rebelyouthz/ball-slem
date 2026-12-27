import { artUrl } from '../assets/artFiles';
import { sfx } from '../audio/AudioEngine';
import { Growth, TOP_LEVEL } from '../rendering/living/growth';
import { LivingPicture } from '../rendering/living/LivingPicture';
import { ROOMS } from '../rendering/living/rooms';
import type { BuildingId } from '../rpg/Settlement';

/** Two and a half seconds of furnishing is over before anybody has looked up. Twice that is a show. */
const PACE = 0.52;
/** What is heard while a thing is made in each house. */
const WORK: Record<BuildingId, readonly Parameters<typeof sfx.sound>[0][]> = {
  genelab: ['tank', 'pour', 'drill'], clinic: ['drill', 'plate', 'syringe'], forge: ['hammers', 'anvil', 'weld'], pods: ['glass-creak', 'weld', 'latch'],
  mast: ['ratchet', 'nail', 'hammers'], refinery: ['smelt', 'chain', 'plate'], vault: ['ratchet', 'plate', 'engrave'],
};

/**
 * The inside of a house, alive: fire, steam, jelly and depth. What the next level brings is built in front of
 * whoever paid for it, one thing after the other. There is a still picture underneath for phones that cannot.
 */
export class LivingRoom {
  /** Stays the same element through every repaint of the screen around it. */
  readonly el = document.createElement('div');
  private life = matchMedia('(prefers-reduced-motion: reduce)').matches ? null : LivingPicture.get();
  private growth: Growth | null = null;
  private id: BuildingId | null = null;
  private done: (() => void) | null = null;
  private heard = 0;

  constructor(private how: { blur?: number; dim?: number } = {}) {
    this.el.className = 'living-room';
    this.el.addEventListener('pointermove', (e) => {
      const r = this.el.getBoundingClientRect();
      this.life?.point(((e.clientX - r.left) / r.width) * 2 - 1, ((e.clientY - r.top) / r.height) * 2 - 1);
    });
  }

  get building(): boolean {
    return !!this.growth?.busy;
  }

  /** Opens the door to a house as it is at a level. */
  enter(id: BuildingId, level: number): void {
    const stands = Math.max(1, Math.min(TOP_LEVEL, level));
    if (this.id === id && this.growth && this.life?.shown === ROOMS[id]) {
      if (!this.growth.busy && this.growth.level !== stands) this.growth.stand(stands);
      return;
    }
    this.id = id;
    this.el.innerHTML = `<img src="${artUrl(ROOMS[id].id)}" alt="">`;
    this.growth = null;
    const { life } = this;
    if (!life) return;
    this.growth = new Growth(life, ROOMS[id].boxes!, stands, (part) => this.landed(part));
    void life.show(ROOMS[id], this.el, this.how);
  }

  /** Furnishes it up to a level while everybody watches. */
  build(level: number, done: () => void): void {
    if (!this.growth || !this.life?.shown) return done();
    this.done = done;
    this.heard = 0;
    this.growth.build(Math.min(TOP_LEVEL, level));
    if (!this.growth.busy) this.landed(0);
  }

  private landed(part: number): void {
    if (part) {
      sfx.sound('part', undefined, 0.9, 0.9 + (part % 3) * 0.08);
      sfx.sound('latch', undefined, 0.6);
      return;
    }
    sfx.sound('built', undefined, 1);
    const { done } = this;
    this.done = null;
    done?.();
  }

  step(dt: number): void {
    const { life, growth, id } = this;
    if (!life || !id || life.shown !== ROOMS[id]) return;
    if (growth?.busy) {
      growth.step(dt * PACE);
      if ((this.heard -= dt) <= 0) {
        const set = WORK[id];
        sfx.sound(set[Math.floor(Math.random() * set.length)], undefined, 0.6, 0.92 + Math.random() * 0.16);
        this.heard = 0.42 + Math.random() * 0.3;
      }
    }
    life.draw(dt);
  }

  leave(): void {
    this.life?.hide(this.el);
    this.growth = null;
    this.id = null;
    this.done = null;
  }
}
