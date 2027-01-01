import { heartOf } from '../rpg/Fusion';
import { BitePreview } from './BitePreview';
import wallUrl from '../assets/art/zone-mine.webp';
import { drawGlow, flicker, rgba } from '../rendering/GlowSprites';
import { SlimeActor } from '../rendering/SlimeActor';
import type { ImplantDef, SlimewareSlot } from '../slimeware/Implants';
import { slimeware } from '../slimeware/SlimewareSystem';
import { type Fit, fitOf, modNumbers, withFit } from '../rpg/Mods';
import { saveStore } from '../rpg/SaveStore';
import type { SlimeClassId } from '../rpg/catalog/Species';
import { modById } from '../rpg/catalog/WeaponMods';

export type DollMode = 'genetics' | 'armory' | 'ripper' | 'species';

/** Where each slot sits on the body, in body radii from its centre. */
const SLOT_POINT: Record<SlimewareSlot, readonly [number, number]> = {
  core: [-0.42, 0.44],
  thrusters: [-1.1, 0.25],
  weapon: [1.02, 0.15],
  membrane: [-0.7, -0.68],
  optics: [0.72, -0.3],
  wetware: [0.4, 0.62],
};

/** How much of the frame the figure fills. The tank needs room around it. */
const SIZE_OF: Record<DollMode, number> = { genetics: 0.4, armory: 0.25, ripper: 0.24, species: 0.27 };
/** The tank in body units: half its width and its height. */
const TANK_R = 37;
const TANK_H = 84;

const SHOTS = 40;
const BITS = 90;

interface Link {
  slot: SlimewareSlot;
  el: HTMLElement;
  x: number;
  y: number;
}

/**
 * A live figure of Vex wearing exactly what is equipped. Hovering an implant tries it on, the
 * armory fires the selected weapon at a target, and the ripperdoc view ties every slot to its
 * place on the body.
 */
export class Paperdoll {
  private ctx: CanvasRenderingContext2D;
  private w = 1;
  private h = 1;
  private dpr = 1;
  /** There is a room behind it, so there is no need to paint one. */
  glass = false;
  private backdrop = document.createElement('canvas');
  private backdropKey = '';
  private wall = new Image();
  private time = 0;

  private bite = new BitePreview();
  private mode: DollMode = 'genetics';
  private accent = '#3df2a0';
  private tryOn: ImplantDef | null = null;
  private locked = false;
  /** Parts and paint that are only tried on. */
  private tryFit: Fit | null = null;
  private links: Link[] = [];
  private activeSlot: SlimewareSlot | null = null;
  readonly vex = new SlimeActor();

  // Pools: position, velocity, life, max life, size, kind
  private shots = new Float32Array(SHOTS * 6); // x, y, vx, vy, life, bend
  private shotKind = '';
  private shotColor = '#ffffff';
  private bits = new Float32Array(BITS * 6); // x, y, vx, vy, life, max
  private bitColor: string[] = new Array(BITS).fill('#ffffff');
  private nextBit = 0;
  private fireIn = 0.6;
  private burst = 0;
  private targetHit = 0;
  private targetSwing = 0;
  private targetSwingV = 0;
  private beam = 0;
  private slam = false;
  /** Seconds the target still burns or drips. */
  private ail = 0;
  private ring = 0;
  private dash = 0;
  /** Landings left that throw Vex up again, and whether the next one is soft. */
  private bounces = 0;
  private soft = false;

  constructor(private canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext('2d')!;
    this.wall.src = wallUrl;
    this.wall.onload = () => (this.backdropKey = '');
    new ResizeObserver(() => this.resize()).observe(canvas);
    canvas.addEventListener('click', () => { if (!this.bite.replay()) this.vex.play(); });
  }

  private resize(): void {
    const r = this.canvas.getBoundingClientRect();
    if (r.width < 2) return;
    this.dpr = Math.min(devicePixelRatio || 1, 2);
    this.w = r.width;
    this.h = r.height;
    this.canvas.width = Math.round(r.width * this.dpr);
    this.canvas.height = Math.round(r.height * this.dpr);
    this.measureLinks();
  }

  // ---------------------------------------------------------------- What to show
  setMode(mode: DollMode, accent: string): void {
    this.mode = mode;
    this.bite.select(false);
    this.accent = accent;
    this.tryOn = null;
    this.tryFit = null;
    this.locked = false;
    this.links = [];
    this.activeSlot = null;
    this.shots.fill(0);
    this.vex.feel(null);
    this.sync();
    this.resize();
  }

  /** Read equipment and upgrades again. */
  sync(): void {
    this.wear(() => this.vex.sync());
  }

  linkSlots(els: { slot: SlimewareSlot; el: HTMLElement }[], active: SlimewareSlot): void {
    this.links = els.map((l) => ({ ...l, x: 0, y: 0 }));
    this.activeSlot = active;
    this.measureLinks();
  }

  /** Try an implant on without buying it. Null goes back to what is equipped. */
  preview(def: ImplantDef | null, known = true): void {
    this.bite.select(this.mode === 'ripper' && def?.id === 'wet_chatter');
    const next = def && known && slimeware.equipped[def.slot] !== def.id ? def : null;
    if (next?.id === this.tryOn?.id) return;
    this.tryOn = next;
    this.shots.fill(0);
    this.fireIn = 0.25;
    this.sync();
    this.vex.poke(2.4);
  }

  /** Parts and paint on the weapon in the hand. Null goes back to what is fitted. */
  previewFit(fit: Fit | null): void {
    if (JSON.stringify(fit) === JSON.stringify(this.tryFit)) return;
    this.tryFit = fit;
    this.shots.fill(0);
    this.fireIn = 0.25;
    this.vex.poke(1.6);
  }

  /** Another colour. Null goes back to the one that is worn. */
  previewSkin(id: string | null): void {
    const next = id ?? saveStore.data.skin;
    if ((this.vex.state.skin ?? '') === next) return;
    this.vex.state.skin = next;
    this.vex.poke(3);
  }

  previewSpecies(id: SlimeClassId, locked: boolean): void {
    if (this.vex.state.species === id && this.locked === locked) return;
    this.vex.state.species = id;
    this.locked = locked;
    this.vex.poke(3);
  }

  /** Vex shows what an upgrade does. */
  demo(kind: string): void {
    const v = this.vex;
    if (v.airborne) return;
    if (kind === 'jump') v.hop(270);
    else if (kind === 'fall') {
      v.hop(300);
      this.soft = true;
    } else if (kind === 'bounce') {
      v.hop(215);
      this.bounces = 2;
    } else if (kind === 'gold') {
      const c = this.centre();
      for (let i = 0; i < 16; i++) this.addBit(c.x + (Math.random() - 0.5) * 120, c.y - 120 - Math.random() * 60, (Math.random() - 0.5) * 40, 30 + Math.random() * 60, 0.9, i % 3 ? '#ffcb52' : '#fff1c2');
      v.feel('rich', 1);
      v.poke(-2);
    } else if (kind === 'stomp') {
      v.hop(235);
      this.slam = true;
    } else if (kind === 'air') this.dash = 1;
    else if (kind === 'weapon') v.state.weaponRecoil = 1;
    else v.poke(2.6);
  }

  celebrate(color: string): void {
    this.burst = 1;
    this.accent = color;
    this.vex.hop(210);
    this.vex.perform();
    this.vex.feel('stars', 1.1);
    const c = this.centre();
    for (let i = 0; i < 46; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = 90 + Math.random() * 330;
      this.addBit(c.x, c.y, Math.cos(a) * s, Math.sin(a) * s - 90, 0.5 + Math.random() * 0.7, i % 3 ? color : '#ffffff');
    }
  }

  // ---------------------------------------------------------------- Frame
  update(dt: number): void {
    this.time += dt;
    this.burst = Math.max(0, this.burst - dt * 1.4);
    this.ring = Math.max(0, this.ring - dt * 1.9);
    this.dash = Math.max(0, this.dash - dt * 1.7);
    this.beam = Math.max(0, this.beam - dt * 4.5);
    this.targetHit = Math.max(0, this.targetHit - dt * 5);
    this.targetSwingV += (-this.targetSwing * 60 - this.targetSwingV * 5) * dt;
    this.targetSwing += this.targetSwingV * dt;

    const s = this.vex.state;
    if (this.mode === 'armory') {
      s.aimAngle = -0.04;
      this.vex.lookAt(140, -10);
    } else {
      s.aimAngle = -0.12 + Math.sin(this.time * 0.7) * 0.16;
      this.vex.lookAt(Math.sin(this.time * 0.5) * 90, -10 + Math.cos(this.time * 0.33) * 30);
    }
    this.bite.update(dt,this.vex);
    s.dashTimer = this.dash > 0.35 ? 0.1 : 0;
    s.vx = this.dash > 0.35 ? 460 : 0;
    const wasUp = this.vex.airborne;
    this.vex.update(dt);
    if (this.slam && this.vex.airborne && s.vy > 40) {
      s.meteorSlamActive = true;
      this.vex.update(dt * 2.2);
    }
    if (wasUp && !this.vex.airborne && this.slam) {
      this.slam = false;
      s.meteorSlamActive = false;
      this.ring = 1;
      const f = this.floor();
      for (let i = 0; i < 14; i++) {
        const side = i % 2 ? 1 : -1;
        this.addBit(this.vexX(), f, side * (90 + Math.random() * 190), -40 - Math.random() * 120, 0.5, '#aab6ff');
      }
    }

    if (wasUp && !this.vex.airborne && this.soft) {
      this.soft = false;
      this.ring = 0.8;
      this.vex.poke(3.4);
      const f = this.floor();
      for (let i = 0; i < 18; i++) this.addBit(this.vexX(), f, (i / 8.5 - 1) * 210, -30 - Math.random() * 60, 0.45, this.accent);
    }
    if (wasUp && !this.vex.airborne && this.bounces > 0) this.vex.hop(215 + (3 - this.bounces--) * 45);
    if (this.mode === 'armory') this.updateRange(dt);
    for (let i = 0; i < BITS; i++) {
      const o = i * 6;
      if (this.bits[o + 4] <= 0) continue;
      this.bits[o + 4] -= dt;
      this.bits[o + 3] += 420 * dt;
      this.bits[o] += this.bits[o + 2] * dt;
      this.bits[o + 1] += this.bits[o + 3] * dt;
    }
  }

  render(): void {
    const { ctx } = this;
    if (this.w < 2) return;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.drawBackdrop();

    const x = this.vexX();
    const floor = this.floor();
    const scale = this.scale();
    const lift = Math.min(1, this.vex.height / 90);

    // Light from the pedestal, contact shadow, then the figure.
    ctx.globalCompositeOperation = 'lighter';
    drawGlow(ctx, this.accent, x, floor, scale * 34, 0.3 + this.burst * 0.6, scale * 11);
    drawGlow(ctx, this.accent, x, floor - scale * 22, scale * 44, 0.1 + this.burst * 0.3);
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = `rgba(2,5,8,${0.62 - lift * 0.35})`;
    ctx.beginPath();
    ctx.ellipse(x, floor, scale * 19 * (1 - lift * 0.35), scale * 3.6 * (1 - lift * 0.35), 0, 0, Math.PI * 2);
    ctx.fill();

    if (this.ring > 0) {
      const p = 1 - this.ring;
      ctx.strokeStyle = rgba('#aab6ff', this.ring);
      ctx.lineWidth = 3 * this.ring + 1;
      ctx.beginPath();
      ctx.ellipse(x, floor, scale * (16 + p * 44), scale * (3 + p * 9), 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    const slide = Math.sin(this.dash * Math.PI) * scale * 26;
    if (this.mode === 'species') this.drawTank(x, floor, scale, false);
    ctx.save();
    if (this.locked) ctx.globalAlpha = 0.34;
    this.wear(() => withFit(this.gun().id, this.fit(), () => this.vex.draw(ctx, x + slide, floor, scale)));
    ctx.restore();
    if (this.mode === 'species') this.drawTank(x, floor, scale, true);

    if (this.mode === 'armory') this.drawRange();
    if (this.mode === 'ripper') this.drawXray(x, floor, scale);
    this.bite.draw(ctx,x,this.h);
    this.drawBits();
  }

  private gun(): ImplantDef {
    return this.tryOn?.slot === 'weapon' ? this.tryOn : slimeware.getEquipped('weapon');
  }

  private fit(): Fit {
    return this.tryFit ?? fitOf(this.gun().id);
  }

  /** Runs `fn` with the previewed implant in place of the equipped one. */
  private wear(fn: () => void): void {
    const def = this.tryOn;
    if (!def) {
      fn();
      return;
    }
    const before = slimeware.equipped[def.slot];
    slimeware.equipped[def.slot] = def.id;
    try {
      fn();
    } finally {
      slimeware.equipped[def.slot] = before;
    }
  }

  private scale(): number {
    const fit = Math.min(this.h, this.w * 1.2);
    return (fit * SIZE_OF[this.mode]) / 40;
  }

  private floor(): number {
    return this.h * (this.mode === 'ripper' ? 0.68 : this.mode === 'genetics' ? 0.82 : this.mode === 'species' ? 0.77 : 0.72);
  }

  private vexX(): number {
    return this.w * (this.mode === 'armory' ? 0.24 : 0.5);
  }

  private centre(): { x: number; y: number } {
    return { x: this.vexX(), y: this.floor() - 20 * this.scale() };
  }

  // ---------------------------------------------------------------- Stage
  private drawBackdrop(): void {
    const key = `${this.canvas.width}x${this.canvas.height}|${this.mode}|${this.wall.complete}|${this.glass}`;
    if (key !== this.backdropKey) {
      this.backdropKey = key;
      this.paintBackdrop();
    }
    this.ctx.clearRect(0, 0, this.w, this.h);
    this.ctx.drawImage(this.backdrop, 0, 0, this.w, this.h);
  }

  private paintBackdrop(): void {
    const c = this.backdrop;
    c.width = this.canvas.width;
    c.height = this.canvas.height;
    const g = c.getContext('2d')!;
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    const { w, h } = this;
    g.fillStyle = this.glass ? 'rgba(5,9,12,0.2)' : '#070c10';
    g.fillRect(0, 0, w, h);
    if (!this.glass && this.wall.complete && this.wall.naturalWidth) {
      const k = Math.max(w / this.wall.naturalWidth, h / this.wall.naturalHeight);
      const iw = this.wall.naturalWidth * k;
      const ih = this.wall.naturalHeight * k;
      g.globalAlpha = 0.5;
      g.drawImage(this.wall, (w - iw) / 2, (h - ih) / 2, iw, ih);
      g.globalAlpha = 1;
    }
    const x = this.vexX();
    const floor = this.floor();
    const scale = this.scale();

    // Spotlight from above.
    const cone = g.createLinearGradient(0, 0, 0, floor);
    cone.addColorStop(0, 'rgba(190,226,238,0.2)');
    cone.addColorStop(1, 'rgba(190,226,238,0.03)');
    g.fillStyle = cone;
    g.beginPath();
    g.moveTo(x - scale * 7, 0);
    g.lineTo(x + scale * 7, 0);
    g.lineTo(x + scale * 34, floor);
    g.lineTo(x - scale * 34, floor);
    g.closePath();
    g.fill();

    // Floor plate.
    const fg = g.createLinearGradient(0, floor - scale * 2, 0, h);
    fg.addColorStop(0, 'rgba(30,43,52,0.95)');
    fg.addColorStop(0.14, 'rgba(15,22,28,0.97)');
    fg.addColorStop(1, 'rgba(6,10,13,1)');
    g.fillStyle = fg;
    g.fillRect(0, floor + (this.mode === 'armory' ? scale * 3 : scale * 9), w, h);
    if (this.mode === 'armory') {
      g.fillStyle = 'rgba(150,184,200,0.4)';
      g.fillRect(0, floor + scale * 3, w, 1.5);
      g.fillStyle = 'rgba(255,176,74,0.5)';
      for (let i = 0; i < 9; i++) g.fillRect(w * (0.36 + i * 0.07), floor + scale * 5.4, w * 0.03, 2.5);
    }

    // Pedestal: a machined drum seen slightly from above.
    const rx = scale * (this.mode === 'species' ? TANK_R * 1.24 : 30);
    const ry = rx * 0.247;
    const top = floor + scale * 0.4;
    const drum = scale * (this.mode === 'armory' ? 4 : 11);
    const side = g.createLinearGradient(x - rx, 0, x + rx, 0);
    side.addColorStop(0, '#0a1116');
    side.addColorStop(0.28, '#3a4e5b');
    side.addColorStop(0.5, '#1d2a33');
    side.addColorStop(0.8, '#2c3d48');
    side.addColorStop(1, '#070c10');
    g.fillStyle = side;
    g.beginPath();
    g.ellipse(x, top, rx, ry, 0, 0, Math.PI);
    g.lineTo(x - rx * 1.06, top + drum);
    g.ellipse(x, top + drum, rx * 1.06, ry * 1.06, 0, Math.PI, 0, true);
    g.closePath();
    g.fill();
    const face = g.createRadialGradient(x, top - ry * 0.2, 0, x, top, rx);
    face.addColorStop(0, '#45596a');
    face.addColorStop(0.62, '#22313b');
    face.addColorStop(1, '#131d24');
    g.fillStyle = face;
    g.beginPath();
    g.ellipse(x, top, rx, ry, 0, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = 'rgba(170,200,214,0.6)';
    g.lineWidth = 1.4;
    g.stroke();
    g.strokeStyle = 'rgba(5,9,12,0.9)';
    g.lineWidth = 1.2;
    for (const k of [0.78, 0.54]) {
      g.beginPath();
      g.ellipse(x, top, rx * k, ry * k, 0, 0, Math.PI * 2);
      g.stroke();
    }

    const vig = g.createRadialGradient(w / 2, h * 0.5, h * 0.2, w / 2, h * 0.5, Math.max(w, h) * 0.72);
    vig.addColorStop(0, 'rgba(5,8,11,0)');
    vig.addColorStop(1, 'rgba(5,8,11,0.86)');
    g.fillStyle = vig;
    g.fillRect(0, 0, w, h);
  }

  /** A sleeping sibling floats in a lit glass cylinder. Drawn in two halves with the figure between. */
  private drawTank(x: number, floor: number, scale: number, front: boolean): void {
    const { ctx } = this;
    const rx = scale * TANK_R;
    const ry = rx * 0.2;
    const top = floor - scale * TANK_H;
    const base = floor + scale * 2.4;
    const cylinder = (r: number, y0: number, y1: number) => {
      ctx.beginPath();
      ctx.ellipse(x, y0, r, r * 0.2, 0, Math.PI, 0);
      ctx.lineTo(x + r, y1);
      ctx.ellipse(x, y1, r, r * 0.2, 0, 0, Math.PI);
      ctx.closePath();
    };

    if (!front) {
      const g = ctx.createLinearGradient(x - rx, 0, x + rx, 0);
      g.addColorStop(0, rgba(this.accent, 0.42));
      g.addColorStop(0.22, rgba(this.accent, 0.14));
      g.addColorStop(0.5, rgba(this.accent, 0.08));
      g.addColorStop(0.78, rgba(this.accent, 0.13));
      g.addColorStop(1, rgba(this.accent, 0.4));
      ctx.fillStyle = g;
      cylinder(rx, top, base);
      ctx.fill();
      // Light falls in from the lid and fades on the way down.
      const beam = ctx.createLinearGradient(0, top, 0, base);
      beam.addColorStop(0, rgba(this.accent, 0.42));
      beam.addColorStop(0.55, rgba(this.accent, 0.07));
      beam.addColorStop(1, rgba(this.accent, 0.2));
      ctx.fillStyle = beam;
      cylinder(rx * 0.98, top, base);
      ctx.fill();

      const level = top + scale * 9 + Math.sin(this.time * 1.3) * scale * 0.5;
      ctx.fillStyle = rgba(this.accent, 0.3);
      ctx.beginPath();
      ctx.ellipse(x, level, rx * 0.985, ry * 0.9, Math.sin(this.time * 0.9) * 0.012, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(240,255,250,0.5)';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 18; i++) {
        const p = (this.time * (0.09 + (i % 5) * 0.028) + i * 0.137) % 1;
        const bx = x + Math.sin(i * 2.4 + p * 5 + this.time * 0.2) * rx * 0.8;
        const by = base - p * (base - level);
        const r = scale * (0.7 + (i % 4) * 0.36) * (0.7 + p * 0.5);
        const a = Math.min(1, p * 6) * Math.min(1, (1 - p) * 9);
        ctx.strokeStyle = `rgba(226,255,244,${0.5 * a})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(bx, by, r, 0, Math.PI * 2);
        ctx.stroke();
        drawGlow(ctx, '#dffcf0', bx - r * 0.35, by - r * 0.35, r * 0.9, 0.7 * a);
      }
      ctx.globalCompositeOperation = 'source-over';
      return;
    }

    // Glass: bright where it curves away, one tall and one thin reflection.
    const glass = ctx.createLinearGradient(x - rx, 0, x + rx, 0);
    glass.addColorStop(0, 'rgba(226,246,250,0.5)');
    glass.addColorStop(0.05, 'rgba(226,246,250,0.1)');
    glass.addColorStop(0.1, 'rgba(255,255,255,0.03)');
    glass.addColorStop(0.13, 'rgba(255,255,255,0.24)');
    glass.addColorStop(0.22, 'rgba(255,255,255,0.12)');
    glass.addColorStop(0.24, 'rgba(255,255,255,0)');
    glass.addColorStop(0.84, 'rgba(255,255,255,0)');
    glass.addColorStop(0.87, 'rgba(255,255,255,0.13)');
    glass.addColorStop(0.9, 'rgba(255,255,255,0.02)');
    glass.addColorStop(1, 'rgba(226,246,250,0.44)');
    ctx.fillStyle = glass;
    cylinder(rx, top, base);
    ctx.fill();

    this.collar(x, base + scale * 1.6, rx * 1.09, scale * 6);
    this.collar(x, top - scale * 6, rx * 1.09, scale * 8);
    // Lid
    const lid = ctx.createRadialGradient(x - rx * 0.3, top - scale * 7.4, 0, x, top - scale * 6, rx * 1.1);
    lid.addColorStop(0, '#6f8796');
    lid.addColorStop(1, '#1b2831');
    ctx.fillStyle = lid;
    ctx.beginPath();
    ctx.ellipse(x, top - scale * 6, rx * 1.09, rx * 0.218, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(196,222,234,0.55)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }

  /** A steel ring with bolts and a strip of light, seen slightly from above. */
  private collar(x: number, y: number, r: number, h: number): void {
    const { ctx } = this;
    const steel = ctx.createLinearGradient(x - r, 0, x + r, 0);
    steel.addColorStop(0, '#0c1418');
    steel.addColorStop(0.24, '#6c8595');
    steel.addColorStop(0.42, '#31424d');
    steel.addColorStop(0.74, '#3d515d');
    steel.addColorStop(1, '#090f13');
    ctx.fillStyle = steel;
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 0.2, 0, Math.PI, 0, true);
    ctx.lineTo(x + r, y + h);
    ctx.ellipse(x, y + h, r, r * 0.2, 0, 0, Math.PI);
    ctx.closePath();
    ctx.fill();
    ctx.lineWidth = Math.max(1.4, h * 0.13);
    ctx.strokeStyle = rgba(this.accent, 0.9);
    ctx.beginPath();
    ctx.ellipse(x, y + h * 0.78, r, r * 0.2, 0, Math.PI * 0.03, Math.PI * 0.97);
    ctx.stroke();
    ctx.fillStyle = '#0a1116';
    for (let i = 1; i < 8; i++) {
      const a = (i / 8) * Math.PI;
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * r, y + h * 0.36 + Math.sin(a) * r * 0.2, Math.max(1, h * 0.09), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // ---------------------------------------------------------------- Ripperdoc
  private measureLinks(): void {
    const r = this.canvas.getBoundingClientRect();
    for (const l of this.links) {
      const b = l.el.getBoundingClientRect();
      const left = b.left + b.width / 2 < r.left + r.width / 2;
      l.x = (left ? b.right : b.left) - r.left;
      l.y = b.top + b.height / 2 - r.top;
    }
  }

  private drawXray(x: number, floor: number, scale: number): void {
    const { ctx } = this;
    const r = 20 * scale;
    const cy = floor - r - this.vex.height * scale;

    // Scanner bar sweeping the body.
    const sweep = (this.time * 0.34) % 1;
    const sy = floor - r * 2.3 + sweep * r * 2.4;
    const a = Math.sin(sweep * Math.PI);
    const g = ctx.createLinearGradient(0, sy - r * 0.5, 0, sy);
    g.addColorStop(0, 'rgba(95,217,245,0)');
    g.addColorStop(1, `rgba(95,217,245,${0.2 * a})`);
    ctx.fillStyle = g;
    ctx.fillRect(x - r * 1.35, sy - r * 0.5, r * 2.7, r * 0.5);
    ctx.fillStyle = `rgba(190,244,255,${0.75 * a})`;
    ctx.fillRect(x - r * 1.35, sy, r * 2.7, 1.5);

    for (const l of this.links) {
      const [px, py] = SLOT_POINT[l.slot];
      const flip = l.slot === 'thrusters' && l.x > x ? -1 : 1;
      const tx = x + px * r * flip;
      const ty = cy + py * r;
      const imp = this.tryOn?.slot === l.slot ? this.tryOn : slimeware.getEquipped(l.slot);
      const active = l.slot === this.activeSlot;
      const elbow = l.x + (tx - l.x) * 0.42;
      const color = active ? this.accent : imp.chromeLoad > 0 ? imp.color : '#6c828d';

      ctx.strokeStyle = rgba(color, active ? 0.95 : 0.42);
      ctx.lineWidth = active ? 2 : 1.2;
      ctx.beginPath();
      ctx.moveTo(l.x, l.y);
      ctx.lineTo(elbow, l.y);
      ctx.lineTo(tx, ty);
      ctx.stroke();

      const pulse = active ? 0.5 + 0.5 * Math.sin(this.time * 5) : 0;
      ctx.globalCompositeOperation = 'lighter';
      drawGlow(ctx, color, tx, ty, active ? 22 + pulse * 10 : 12, active ? 0.9 : 0.45);
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = '#0a1116';
      ctx.beginPath();
      ctx.arc(tx, ty, active ? 5.5 : 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = color;
      ctx.stroke();
      if (active) {
        ctx.globalAlpha = 1 - pulse;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(tx, ty, 9 + pulse * 10, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
    }
  }

  // ---------------------------------------------------------------- Firing range
  private target(): { x: number; y: number; r: number } {
    return { x: this.w * 0.79 + this.targetSwing * 20, y: this.floor() - 20 * this.scale() - 4, r: this.scale() * 17 };
  }

  private muzzle(): { x: number; y: number } {
    const c = this.centre();
    return { x: c.x + this.scale() * 27, y: c.y + this.scale() * 2 };
  }

  private updateRange(dt: number): void {
    const def = this.gun();
    const kind = def.weaponKind || 'pistol';
    const fit = this.fit();
    const loaded = modById(fit.ammo);
    this.shotKind = kind;
    const heart = heartOf(fit.heart);
    this.shotColor = loaded && kind !== 'graviton' ? loaded.color : heart && kind !== 'graviton' ? heart.color : kind === 'pistol' ? (this.vex.state.pistolMk! >= 5 ? '#ffcb52' : '#d9f4ff') : def.color;
    this.fireIn -= dt;
    if (this.fireIn <= 0) {
      this.fireIn = { pistol: 0.62, shotgun: 1.05, smart: 0.42, railgun: 1.5, monowire: 0.85, graviton: 1.5, saw: 0.8, harpoon: 1.1, snot: 0.4 }[kind] * modNumbers(fit).interval;
      this.fire(kind);
    }

    const t = this.target();
    this.afflict(fit, dt, t);
    for (let i = 0; i < SHOTS; i++) {
      const o = i * 6;
      if (this.shots[o + 4] <= 0) continue;
      this.shots[o + 4] -= dt;
      this.shots[o + 3] += this.shots[o + 5] * dt;
      this.shots[o] += this.shots[o + 2] * dt;
      this.shots[o + 1] += this.shots[o + 3] * dt;
      if (this.shots[o] >= t.x - t.r * 0.5) {
        this.shots[o + 4] = 0;
        this.impact(this.shots[o], this.shots[o + 1], kind === 'graviton' ? 3 : 1);
      }
    }
  }

  private fire(kind: string): void {
    const m = this.muzzle();
    const t = this.target();
    const dist = t.x - m.x;
    this.vex.state.weaponRecoil = 1;
    this.vex.poke(kind === 'shotgun' || kind === 'railgun' ? 3.4 : 1.4);
    if (kind === 'railgun') {
      this.beam = 1;
      this.impact(t.x - t.r * 0.4, m.y, 4);
      return;
    }
    if (kind === 'monowire') {
      this.beam = 1;
      window.setTimeout(() => this.impact(t.x - t.r * 0.6, t.y, 2), 90);
      return;
    }
    const n = kind === 'pistol' ? (this.vex.state.pistolMk! >= 5 ? 3 : this.vex.state.pistolMk! >= 3 ? 2 : 1) : kind === 'shotgun' ? 5 : kind === 'smart' ? 3 : 1;
    const speed = (kind === 'graviton' ? dist / 0.85 : dist / 0.24) * modNumbers(this.fit()).reach;
    for (let i = 0; i < n; i++) {
      const off = i - (n - 1) / 2;
      const time = dist / speed;
      if (kind === 'smart') {
        const vy = off * dist * 1.7;
        this.addShot(m.x, m.y, speed, vy, (-2 * vy) / time);
      } else if (kind === 'shotgun') this.addShot(m.x, m.y, speed * (0.9 + (i % 2) * 0.12), off * dist * 0.42, 0);
      else this.addShot(m.x, m.y + off * this.scale() * 4, speed * (1 - Math.abs(off) * 0.05), 0, 0);
    }
    if (this.fit().barrel === 'mod_flare') for (const side of [-1, 1]) this.addShot(m.x, m.y, speed * 0.9, side * speed * 0.35, 0);
  }

  private addShot(x: number, y: number, vx: number, vy: number, bend: number): void {
    for (let i = 0; i < SHOTS; i++) {
      const o = i * 6;
      if (this.shots[o + 4] > 0) continue;
      this.shots[o] = x;
      this.shots[o + 1] = y;
      this.shots[o + 2] = vx;
      this.shots[o + 3] = vy;
      this.shots[o + 4] = 1.6;
      this.shots[o + 5] = bend;
      return;
    }
  }

  /** Fire and acid on the target, for as long as the weapon is loaded with it. */
  private afflict(fit: Fit, dt: number, t: { x: number; y: number; r: number }): void {
    this.ail = Math.max(0, this.ail - dt);
    if (this.ail <= 0 || (fit.ammo !== 'mod_fire' && fit.ammo !== 'mod_acid')) return;
    if (Math.random() > dt * 46) return;
    const fire = fit.ammo === 'mod_fire';
    const x = t.x + (Math.random() - 0.5) * t.r * 1.1;
    const y = t.y + (Math.random() - 0.5) * t.r * 1.3;
    this.addBit(x, y, (Math.random() - 0.5) * 30, fire ? -190 - Math.random() * 120 : 20, fire ? 0.42 : 0.6, fire && Math.random() < 0.4 ? '#ffe08a' : this.shotColor);
  }

  private impact(x: number, y: number, power: number): void {
    this.ail = 1.4;
    if (this.fit().ammo === 'mod_shard') for (let i = 0; i < 9; i++) this.addBit(x, y, 90 + Math.random() * 330, (Math.random() - 0.5) * 460, 0.34, '#e3c4ff');
    const heart = heartOf(this.fit().heart);
    if (heart) {
      // What the other weapon does in the hit, small enough for a firing range.
      const round = heart.id === 'graviton' || heart.id === 'monowire' || heart.id === 'saw';
      for (let i = 0; i < 14; i++) {
        const a = round ? (i / 14) * Math.PI * 2 : (i % 3 - 1) * 0.5, v = 150 + Math.random() * 330;
        if (heart.id === 'graviton') this.addBit(x + Math.cos(a) * 70, y + Math.sin(a) * 70, -Math.cos(a) * 230, -Math.sin(a) * 230, 0.3, heart.color);
        else this.addBit(x, y, Math.cos(a) * v, Math.sin(a) * v, 0.36, i % 4 ? heart.color : '#ffffff');
      }
    }
    this.targetHit = 1;
    this.targetSwingV += 2.2 * power;
    for (let i = 0; i < 5 + power * 4; i++) {
      this.addBit(x, y, -40 - Math.random() * 200, (Math.random() - 0.5) * 300, 0.25 + Math.random() * 0.3, i % 2 ? this.shotColor : '#fff2cf');
    }
  }

  private drawRange(): void {
    const { ctx } = this;
    const t = this.target();
    const floor = this.floor() + this.scale() * 3;
    const s = this.scale();

    // Stand and plate.
    ctx.strokeStyle = '#0a1014';
    ctx.lineWidth = s * 2.2;
    ctx.beginPath();
    ctx.moveTo(this.w * 0.79, floor);
    ctx.lineTo(t.x, t.y + t.r * 0.7);
    ctx.stroke();
    ctx.strokeStyle = '#4c6270';
    ctx.lineWidth = s * 1.1;
    ctx.stroke();
    ctx.fillStyle = '#22313b';
    ctx.fillRect(this.w * 0.79 - s * 9, floor - s * 1.6, s * 18, s * 2);

    ctx.save();
    ctx.translate(t.x, t.y);
    ctx.rotate(this.targetSwing * 0.5);
    ctx.scale(0.72, 1);
    const rings = ['#5b707d', '#d64a4f', '#e9eef0', '#d64a4f'];
    rings.forEach((col, i) => {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(0, 0, t.r * (1 - i * 0.25), 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(6,10,13,0.7)';
      ctx.lineWidth = 1.4;
      ctx.stroke();
    });
    ctx.fillStyle = 'rgba(8,12,16,0.75)';
    for (const [bx, by] of [[-0.35, -0.42], [0.22, 0.38], [0.44, -0.2], [-0.1, 0.62], [0.08, -0.08]] as const) {
      ctx.beginPath();
      ctx.arc(bx * t.r, by * t.r, s * 0.9, 0, Math.PI * 2);
      ctx.fill();
    }
    if (this.targetHit > 0) {
      ctx.fillStyle = `rgba(255,255,255,${this.targetHit * 0.6})`;
      ctx.beginPath();
      ctx.arc(0, 0, t.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    const m = this.muzzle();
    ctx.globalCompositeOperation = 'lighter';
    const flash = this.vex.state.weaponRecoil;
    if (flash > 0.55) drawGlow(ctx, this.shotColor, m.x, m.y, s * 15 * flash, flash);

    if (this.shotKind === 'railgun' && this.beam > 0) {
      ctx.strokeStyle = rgba(this.shotColor, this.beam * 0.5);
      ctx.lineWidth = s * 6 * this.beam;
      ctx.beginPath();
      ctx.moveTo(m.x, m.y);
      ctx.lineTo(this.w, m.y);
      ctx.stroke();
      ctx.strokeStyle = `rgba(255,255,255,${this.beam})`;
      ctx.lineWidth = s * 1.6 * this.beam;
      ctx.stroke();
    } else if (this.shotKind === 'monowire' && this.beam > 0) {
      const p = 1 - this.beam;
      const reach = t.x - m.x;
      ctx.lineCap = 'round';
      for (const [width, col] of [[s * 3.4, rgba(this.shotColor, this.beam * 0.45)], [s, `rgba(255,236,238,${this.beam})`]] as const) {
        ctx.strokeStyle = col;
        ctx.lineWidth = width;
        ctx.beginPath();
        ctx.moveTo(m.x, m.y);
        ctx.quadraticCurveTo(m.x + reach * 0.5, m.y - s * 40 * (1 - p * 1.7), m.x + reach, m.y + (p - 0.4) * s * 26);
        ctx.stroke();
      }
      ctx.lineCap = 'butt';
    }

    for (let i = 0; i < SHOTS; i++) {
      const o = i * 6;
      if (this.shots[o + 4] <= 0) continue;
      const x = this.shots[o];
      const y = this.shots[o + 1];
      if (this.shotKind === 'graviton') {
        ctx.globalCompositeOperation = 'source-over';
        drawGlow(ctx, this.shotColor, x, y, s * 15, 0.85);
        ctx.fillStyle = '#05030a';
        ctx.beginPath();
        ctx.arc(x, y, s * 4.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#eddcff';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.ellipse(x, y, s * 8, s * 2.4, this.time * 5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalCompositeOperation = 'lighter';
        continue;
      }
      if (this.shotKind === 'saw') {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(this.time * 26);
        ctx.fillStyle = '#d5e2e8';
        ctx.beginPath();
        for (let k = 0; k < 16; k++) {
          const rr = s * (k % 2 ? 4.2 : 6.4);
          const a = (k / 16) * Math.PI * 2;
          if (k) ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
          else ctx.moveTo(rr, 0);
        }
        ctx.fill();
        ctx.restore();
      }
      const len = 0.022;
      ctx.strokeStyle = rgba(this.shotColor, 0.55);
      ctx.lineWidth = s * 2.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x - this.shots[o + 2] * len, y - this.shots[o + 3] * len);
      ctx.lineTo(x, y);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = s;
      ctx.stroke();
      ctx.lineCap = 'butt';
      drawGlow(ctx, this.shotColor, x, y, s * 7, 0.7);
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  // ---------------------------------------------------------------- Sparks
  private addBit(x: number, y: number, vx: number, vy: number, life: number, color: string): void {
    const i = this.nextBit;
    this.nextBit = (i + 1) % BITS;
    const o = i * 6;
    this.bits[o] = x;
    this.bits[o + 1] = y;
    this.bits[o + 2] = vx;
    this.bits[o + 3] = vy;
    this.bits[o + 4] = this.bits[o + 5] = life;
    this.bitColor[i] = color;
  }

  private drawBits(): void {
    const { ctx } = this;
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < BITS; i++) {
      const o = i * 6;
      const life = this.bits[o + 4];
      if (life <= 0) continue;
      ctx.globalAlpha = Math.min(1, (life / this.bits[o + 5]) * 1.4);
      ctx.strokeStyle = this.bitColor[i];
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(this.bits[o], this.bits[o + 1]);
      ctx.lineTo(this.bits[o] - this.bits[o + 2] * 0.035, this.bits[o + 1] - this.bits[o + 3] * 0.035);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    if (this.burst > 0.7) {
      const c = this.centre();
      drawGlow(ctx, '#ffffff', c.x, c.y, this.scale() * 60, (this.burst - 0.7) * 2.4 * (0.9 + 0.1 * flicker(this.time, 1)));
    }
  }
}
