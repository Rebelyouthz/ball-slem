import { H, SHAFT_L, SHAFT_R, W } from '../core/Constants';
import type { GameSimulation } from '../game/GameSimulation';
import { doorX } from '../game/rooms/Door';
import { type Cart, leanOf, pitX, pitY, screenX, screenY } from '../game/cart/Cart';
import { heightAt } from '../game/cart/Line';
import { roofLamps } from '../game/cart/Lamps';
import { HOUSES, PIT } from '../game/home/Layout';
import { rpg } from '../rpg/Progression';
import { saveStore } from '../rpg/SaveStore';
import { BUILDINGS, BuildingId } from '../rpg/Settlement';
import { power } from '../game/home/Construction';
import { flares } from '../core/Flares';
import { softSlime } from '../physics/SoftBodySlime';
import { cam } from './Camera2D';
import { LAMP_COLORS, MineLamps } from './light/MineLamps';
import type { Look } from './light/Looks';
import { ShadowMap } from './light/ShadowMap';
import { rgbOf } from './GlowSprites';
import { BOSS_LIGHT } from './world/BossArt';
import { GpuPointLight, MAX_GPU_LIGHTS } from './WebGLPostFX';

type Rgb = readonly [number, number, number];

const ASKING = 72;
const blank = (): GpuPointLight => ({ x: 0, y: 0, z: 0, radius: 0, r: 0, g: 0, b: 0, intensity: 0, isPlayerLight: false, dx: 0, dy: 0, focus: 0 });
const colors = new Map<string, Rgb>();
const rgb1 = (hex: string): Rgb => {
  let c = colors.get(hex);
  if (!c) colors.set(hex, (c = rgbOf(hex).map((v) => v / 255) as unknown as Rgb));
  return c;
};

const LANTERN_BLUE: Rgb = [0.25, 0.9, 1];
const LANTERN_GREEN: Rgb = [0.2, 0.98, 0.62];
const LANTERN_WARM: Rgb = [1, 0.68, 0.22];
const RED: Rgb = [1, 0.14, 0.28];
const FEVER: Rgb = [1, 0.85, 0.25];
const SLAM: Rgb = [0.55, 0.58, 1];
const CALM: Rgb = [0.16, 0.9, 0.62];
const BOSS: readonly Rgb[] = BOSS_LIGHT.map((hex) => rgbOf(hex).map((v) => v / 255) as unknown as Rgb);
const BEAM: Rgb = [1, 0.92, 0.35];
const MYTHIC: Rgb = [0.92, 0.45, 1];
const CYAN: Rgb = [0.22, 0.9, 1];
const GOLD: Rgb = [1, 0.85, 0.22];
/** A plain bullet is steel, but what burns behind it is not. */
const TRACER: Rgb = [1, 0.8, 0.5];
const FUSE: Rgb = [1, 0.38, 0.12];
const CLINIC: Rgb = [0.18, 0.97, 0.62];
const LAVA: Rgb = [1, 0.42, 0.1];
const WARM_LAMP: Rgb = [1, 0.7, 0.34];
const PINK: Rgb = [0.92, 0.45, 0.98];
const EMBER: Rgb = [1, 0.3, 0.14];
const ACID: Rgb = [0.55, 0.9, 0.15];

const HOUSE_LIGHT = Object.fromEntries(BUILDINGS.map((b) => [b.id, rgbOf(b.color).map((v) => v / 255)])) as unknown as Record<BuildingId, Rgb>;

const STONES: readonly Rgb[] = [CYAN, GOLD, PINK];
/** Attacks that shine. */
const HOT = new Set(['column', 'bomb', 'glob', 'pool', 'blast']);

/** How many there were room for before the lamps got shadows of their own. */
const OLD_LIGHTS = 16;

function set(l: GpuPointLight, x: number, y: number, z: number, radius: number, c: Rgb, intensity: number, player: boolean, dx: number, dy: number, focus: number): void {
  l.x = x;
  l.y = y;
  l.z = z;
  l.radius = radius;
  l.r = c[0];
  l.g = c[1];
  l.b = c[2];
  l.intensity = intensity;
  l.isPlayerLight = player;
  l.dx = dx;
  l.dy = dy;
  l.focus = focus;
}

/** Flat in the middle and soft at the edge. */
function spotOf(color: string): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, `rgba(${color},1)`);
  grad.addColorStop(0.62, `rgba(${color},.96)`);
  grad.addColorStop(0.8, `rgba(${color},.4)`);
  grad.addColorStop(1, `rgba(${color},0)`);
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return c;
}
const SPOT = { red: spotOf('255,0,0'), green: spotOf('0,255,0') };

/** Shadow layers: how far each spreads sideways and how much light it takes away. */
const PENUMBRA = [
  { spread: 0.58, dark: 0.2 },
  { spread: 0.72, dark: 0.2 },
  { spread: 0.9, dark: 0.17 },
] as const;

/**
 * Collects the lights of a frame and draws the shadows platforms throw in Vex's light. Lights are
 * a fixed set of objects that get overwritten, so a frame creates no garbage.
 */
export class LightRig {
  readonly canvas = document.createElement('canvas');
  private ctx: CanvasRenderingContext2D;
  readonly lights: GpuPointLight[] = Array.from({ length: MAX_GPU_LIGHTS }, blank);
  /** Everything that would like to shine, before the best of them are picked. */
  private asking: GpuPointLight[] = Array.from({ length: ASKING }, blank);
  private asked = 0;
  readonly map = new ShadowMap(MAX_GPU_LIGHTS);
  readonly lamps = new MineLamps();
  private look: Look | null = null;
  /** A slow machine gets the lamps without their shadows. */
  plain = false;
  private then = 0;
  count = 0;
  private comboLight: [number, number, number] = [0, 0.95, 0];

  constructor() {
    this.resize();
    this.ctx = this.canvas.getContext('2d')!;
  }

  /** One shadow pixel covers two by two units of the stage. */
  resize(): void {
    this.canvas.width = W / 2;
    this.canvas.height = H / 2;
  }

  private lag = 0;

  /** `lag`: how much lower than their place in the world things are drawn this frame. */
  update(sim: GameSimulation, rx: number, ry: number, lag: number, look: Look | null): void {
    this.lag = lag;
    this.look = look;
    if (look) return this.shine(sim, rx, ry);
    this.shadows(sim, rx, ry);
    this.collect(sim, rx, ry);
  }

  /** Swings what hangs and lets burn out what burns. Before anything is drawn, so lamp and light agree. */
  step(sim: GameSimulation): void {
    const dt = Math.max(0, Math.min(0.05, sim.time - this.then));
    this.then = sim.time;
    flares.update(dt, 0);
    this.lamps.update(sim, dt, cam.trauma);
  }

  private shine(sim: GameSimulation, rx: number, ry: number): void {
    this.asked = 0;
    // Whoever has asked for no flashes gets a gun that glows.
    const calm = saveStore.data.settings.flashEnabled === false ? 0.22 : 1;
    this.gun(sim, rx, ry, calm);
    this.collect(sim, rx, ry);
    if (sim.cart) this.rail(sim.cart, sim.time);
    const color = rgb1(LAMP_COLORS[sim.zoneIdx] ?? LAMP_COLORS[0]);
    for (const { pl, lamp } of this.lamps.seen) {
      // Down and a little to the side it leans, like a shade on a cord does.
      this.ask(MineLamps.x(pl, lamp), MineLamps.y(pl, lamp) + 4, 64, 390, color, 1.75 * MineLamps.burns(lamp, sim.time), false, Math.sin(lamp.angle * 0.9), Math.cos(lamp.angle * 0.9), 0.85);
    }
    for (const q of sim.projectiles) {
      if (q.life <= 0) continue;
      this.ask(q.x, q.y, 30, q.r > 9 ? 200 : 150, q.color === '#e2e8f0' ? TRACER : rgb1(q.color), q.fromPlayer ? 0.95 : 1);
    }
    for (const f of flares.all) {
      if (f.left <= 0) continue;
      const k = f.left / f.lasts;
      this.ask(f.x, f.y, 52, f.radius * (1.15 - 0.15 * k), rgb1(f.color), calm * f.power * k * k);
    }
    this.pick();
    if (this.plain) this.map.clear();
    else this.block(sim, rx, ry);
    this.map.build(this.lights, this.count);
    this.front(sim, rx, ry);
  }

  /** The ore line: the lantern on the cart, the lamps over the rail, and everything that is about to go off. */
  private rail(c: Cart, time: number): void {
    if (c.leg.id === 'pit') return this.ask(pitX(), pitY() - 330, 70, 620, CLINIC, 1.5, false, 0, 1, 0.8);
    if (c.leg.view === 'front') return this.tunnel(c, time);
    const flick = 0.9 + 0.1 * Math.sin(time * 13) * Math.sin(time * 7.3);
    if (!c.lost && c.leg.id !== 'wheel') {
      const a = leanOf(c);
      const x = screenX(c, c.s) + 62 * Math.cos(a) + 46 * Math.sin(a);
      const y = screenY(c, c.alt) - 46 * Math.cos(a) + 62 * Math.sin(a);
      this.ask(x, y, 44, 520, WARM_LAMP, 1.7 * flick, false, Math.cos(a), Math.sin(a), 0.6);
      this.ask(x, y, 60, 230, WARM_LAMP, 0.7 * flick);
      if (!c.air && c.v > 380) this.ask(x - 60, screenY(c, c.alt) - 4, 26, 150, TRACER, 0.5 * Math.abs(Math.sin(time * 37)));
    }
    for (const o of c.leg.things) {
      const x = screenX(c, o.s);
      if (o.gone > 0 || x < -420 || x > W + 420) continue;
      const y = screenY(c, heightAt(c.leg, o.s));
      if (o.kind === 'lamps') this.ask(x, y - 232, 70, 470, WARM_LAMP, 1.55 * (0.94 + 0.06 * Math.sin(time * 9 + o.s)), false, 0, 1, 0.35);
      else if (o.kind === 'tnt') this.ask(x + 8, y - 48, 40, 190, FUSE, 0.5 + 0.7 * Math.abs(Math.sin(time * 9)));
      else if (o.kind === 'gap') for (const s of [0, o.w]) this.ask(screenX(c, o.s + s), y - 6, 36, 170, RED, 0.75);
    }
  }

  /** Lamps that come out of the dark, grow and pass over. How big things are there is up to CartArt. */
  private tunnel(c: Cart, time: number): void {
    if (c.leg.id === 'ice') return this.ask(W / 2, H * 0.42, 90, 620, CYAN, 1.1);
    for (const l of roofLamps(c, time)) {
      if (l.burns <= 0 || l.d < -180 || l.d > 1300) continue;
      const k = 1 / (1 + Math.max(-0.6, l.d / 270));
      this.ask(W / 2 + l.side * k * W * 0.26, H * 0.4 - H * 0.42 * k, 60 + 60 * k, 170 + 420 * k, WARM_LAMP, 1.5 * Math.min(1, k * 1.6) * l.burns, false, 0, 1, 0.45);
    }
  }

  /** The flame in front of the barrel: most of it goes the way the shot went, and a little everywhere. */
  private gun(sim: GameSimulation, rx: number, ry: number, calm: number): void {
    const m = flares.muzzle;
    if (m.level <= 0.02 || sim.burst) return;
    const a = sim.player.aimAngle, c = rgb1(m.color);
    const x = rx + softSlime.muzzleX, y = ry + softSlime.muzzleY;
    const shiver = 0.86 + 0.14 * Math.sin(m.seed);
    this.ask(x + Math.cos(a) * 9, y + Math.sin(a) * 9, 46, 470, c, 2.15 * calm * m.power * m.level * shiver, true, Math.cos(a), Math.sin(a), 0.9);
    this.ask(x, y, 64, 210, c, 0.55 * calm * m.power * m.level, true);
  }

  private ask(x: number, y: number, z: number, radius: number, c: Rgb, intensity: number, player = false, dx = 0, dy = 0, focus = 0): void {
    if (this.asked >= ASKING || !(intensity >= 0.015) || !Number.isFinite(x + y + dx + dy) || y < -radius || y > H + radius || x < -radius || x > W + radius) return;
    set(this.asking[this.asked++], x + cam.offX + cam.shakeX, y + this.lag + cam.offY + cam.shakeY, z, radius, c, intensity, player, dx, dy, focus);
  }

  /** The strongest ones first. What does not fit is what would be missed the least. */
  private pick(): void {
    const { asking } = this;
    this.count = Math.min(MAX_GPU_LIGHTS, this.asked);
    for (let i = 0; i < this.count; i++) {
      let best = i, most = -1;
      for (let k = i; k < this.asked; k++) {
        const l = asking[k], worth = l.intensity * l.radius * (l.isPlayerLight ? 9 : 1);
        if (worth > most) {
          most = worth;
          best = k;
        }
      }
      const l = asking[best];
      asking[best] = asking[i];
      asking[i] = l;
      const to = this.lights[i];
      to.x = l.x; to.y = l.y; to.z = l.z; to.radius = l.radius; to.r = l.r; to.g = l.g; to.b = l.b;
      to.intensity = l.intensity; to.isPlayerLight = l.isPlayerLight; to.dx = l.dx; to.dy = l.dy; to.focus = l.focus;
    }
  }

  /** Whatever light cannot go through. */
  private block(sim: GameSimulation, rx: number, ry: number): void {
    const { map } = this;
    const ox = cam.offX + cam.shakeX, oy = this.lag + cam.offY + cam.shakeY;
    map.clear();
    for (const pl of sim.platforms) {
      if (pl.broken || pl.type === 'lava' || pl.y > H + 90 || pl.y + pl.h < -90) continue;
      map.box(pl.x + ox + 3, pl.y + oy + 2, pl.w - 6, pl.h - 4);
    }
    for (const d of sim.rooms.dividers) map.box(d.x - d.half + ox, d.y + oy, d.half * 2, d.h);
    for (const e of sim.enemies) if (!e.dead && e.type !== 'jelly') map.disc(e.x + ox, e.y + oy, e.r * 0.8);
    for (const o of sim.worldProps) if (!o.broken) map.disc(o.x + ox, o.y + oy, 13);
    const boss = sim.activeBoss;
    if (boss) map.disc(boss.x + ox, boss.y + oy, boss.r * 0.85);
    if (!sim.burst) map.disc(rx + ox, ry + oy, sim.player.r * 0.82, true);
  }

  /**
   * What stands in front of the wall. Red keeps its own colours whatever the light is: that is Vex. Green
   * never gets quite as dark as the rock, so what bites can always be seen.
   */
  private front(sim: GameSimulation, rx: number, ry: number): void {
    const g = this.ctx;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = 'source-over';
    g.fillStyle = '#000';
    g.fillRect(0, 0, this.canvas.width, this.canvas.height);
    g.globalCompositeOperation = 'lighter';
    g.setTransform(0.5, 0, 0, 0.5, (cam.offX + cam.shakeX) / 2, (this.lag + cam.offY + cam.shakeY) / 2);
    const spot = (x: number, y: number, r: number, red: boolean, tall = 1): void => {
      g.drawImage(red ? SPOT.red : SPOT.green, x - r, y - r * tall, r * 2, r * 2 * tall);
    };
    for (const e of sim.enemies) if (!e.dead && e.y > -60 && e.y < H + 60) spot(e.x, e.y, e.r * 1.9, false);
    for (const o of sim.worldProps) if (!o.broken && o.y > -60 && o.y < H + 60) spot(o.x, o.y, 34, false);
    for (const o of sim.pickups) spot(o.x, o.y, 24, false);
    for (const o of sim.gears) spot(o.x, o.y, o.r * 1.3, false);
    const boss = sim.activeBoss ?? sim.wreck;
    if (boss) spot(boss.x, boss.y, boss.r * 2.1, false);
    if (!sim.burst) {
      const p = sim.player;
      spot(rx, ry, p.r * 1.62 * Math.max(0.85, p.squishX), true, Math.max(0.5, p.squishY) / Math.max(0.85, p.squishX));
      const a = p.aimAngle;
      spot(rx + Math.cos(a) * 24, ry + Math.sin(a) * 24, 19, true);
    }
    g.globalCompositeOperation = 'source-over';
  }

  /** Alpha is how much of Vex's light arrives: 1 in the open, less behind a platform. */
  private shadows(sim: GameSimulation, rx: number, ry: number): void {
    const g = this.ctx;
    g.globalCompositeOperation = 'source-over';
    g.fillStyle = '#fff';
    g.fillRect(0, 0, this.canvas.width, this.canvas.height);
    g.globalCompositeOperation = 'destination-out';
    g.setTransform(1, 0, 0, 1, 0, this.lag / 2);
    for (const layer of PENUMBRA) {
      g.fillStyle = `rgba(0,0,0,${layer.dark})`;
      g.beginPath();
      for (const pl of sim.platforms) {
        if (pl.broken || pl.y <= ry + 10 || pl.y - ry > 320 || pl.type === 'lava') continue;
        const x1 = pl.x * 0.5;
        const x2 = (pl.x + pl.w) * 0.5;
        const y = (pl.y + pl.h) * 0.5;
        g.moveTo(x1, y);
        g.lineTo(x2, y);
        g.lineTo(x2 + (x2 - rx * 0.5) * layer.spread, y + 90);
        g.lineTo(x1 + (x1 - rx * 0.5) * layer.spread, y + 90);
        g.closePath();
      }
      g.fill();
    }
    g.globalCompositeOperation = 'source-over';
    g.setTransform(1, 0, 0, 1, 0, 0);
  }

  private push(x: number, y: number, z: number, radius: number, c: Rgb, intensity: number, player = false): void {
    const { look } = this;
    if (look) return this.ask(x, y, z, player ? radius * look.own : radius * 1.12, c, player ? intensity * look.ownPower : intensity, player);
    if (this.count >= OLD_LIGHTS || y < -radius || y > H + radius || x < -radius || x > W + radius) return;
    set(this.lights[this.count++], x + cam.offX + cam.shakeX, y + this.lag + cam.offY + cam.shakeY, z, radius, c, intensity, player, 0, 0, 0);
  }

  private collect(sim: GameSimulation, rx: number, ry: number): void {
    this.count = 0;
    // Vex glows a little, and more the better the player is doing.
    const glow = sim.skillGlow();
    // Seen from behind Vex is a painting, and carries the light in it.
    if (sim.cart?.leg.view === 'front') return;
    if (rpg.feverTimer > 0) this.push(rx, ry, 80, 365, FEVER, 1.15, true);
    else if (sim.player.meteorSlamActive) this.push(rx, ry, 72, 270, SLAM, 0.92, true);
    else if (glow > 0.05) {
      const c = this.comboLight;
      c[0] = 0.18 + glow * 0.45;
      c[2] = 0.68 + glow * 0.25;
      this.push(rx, ry, 76, 240 + glow * 125, c, 0.72 + glow * 0.42, true);
    } else this.push(rx, ry, 70, 225, CALM, 0.65, true);

    const { side, home } = sim;
    if (home) {
      this.push(home.left + PIT.x + PIT.w / 2, home.floor + 30, 70, 340, CLINIC, 1.1);
      for (const o of HOUSES) {
        const level = power(o.id, home.built);
        if (level) this.push(home.left + o.x, home.floor - 96, 84, 280 + level * 34, HOUSE_LIGHT[o.id], Math.min(1, level) * (0.62 + level * 0.14));
      }
    } else if (side) {
      this.push(side.saw + 20, (side.floor + side.roof) / 2, 65, 260, RED, 0.9);
      for (const pit of side.pits) {
        if (pit.kind !== 'spikes') for (let x = 90; x < pit.w; x += 180) this.push(pit.x + x, side.floor + 26, 56, 200, pit.kind === 'lava' ? LAVA : ACID, 0.85);
      }
      this.push(side.exitX, side.floor - 80, 70, 230, LANTERN_WARM, 0.8);
      if (side.prize.id && !side.prize.taken) this.push(side.prize.x, side.floor - 80, 70, 260, GOLD, 1.1);
    } else if (sim.checkpointPhase !== 'lab_intro') {
      const pulse = 0.5 + 0.5 * Math.sin(sim.time * 5);
      this.push(SHAFT_L + 160, 34 - this.lag, 65, 230, RED, 0.5 + pulse * 0.5);
      this.push(SHAFT_R - 160, 34 - this.lag, 65, 230, RED, 1 - pulse * 0.5);
    }

    const boss = sim.activeBoss ?? sim.wreck;
    // It lights up the room around it, not itself: what it looks like is the whole point.
    if (boss) this.push(boss.x, boss.y - 26, 95, boss.dying > 0 ? 420 : 320, BOSS[boss.tier % 6], boss.dying > 0 ? 1 : 0.55);
    if (sim.arena) {
      for (const s of sim.arena.strikes) {
        if (s.alive && s.warn <= 0 && HOT.has(s.kind)) this.push(s.x, s.y - 20, 60, 190, s.kind === 'glob' || s.kind === 'pool' ? ACID : LAVA, 0.9);
      }
      for (const d of sim.arena.devices) if (d.state !== 'spent') this.push(d.x, d.y, 50, 120, CYAN, 0.45);
    }
    for (const d of sim.rooms.doors) if (!d.used) this.push(doorX(d), d.floor.y - 60, 66, 220, d.item ? GOLD : LANTERN_WARM, 0.95);
    for (const g of sim.gears) this.push(g.x, g.y, 60, 120 + g.r, EMBER, 0.62 + g.heat * 0.6);
    for (const s of sim.rooms.stalls) {
      this.push(s.floor.x + s.floor.w * 0.25, s.floor.y - 130, 70, 240, LANTERN_WARM, 0.3);
      this.push(s.floor.x + s.floor.w * 0.75, s.floor.y - 130, 70, 240, LANTERN_WARM, 0.3);
    }
    for (const v of sim.rooms.vaults) {
      v.stones.forEach((s, i) => s.glow > 0.05 && this.push(s.x, s.y - 40, 55, 190, STONES[i], s.glow));
      if (v.state === 'open') this.push(v.door.x + v.side * 60, v.floor.y - 40, 60, 200, GOLD, 0.9);
    }
    if (this.look) for (const b of sim.beams) for (const k of [0.12, 0.4, 0.75]) this.push(b.x1 + (b.x2 - b.x1) * k, b.y1 + (b.y2 - b.y1) * k, 60, 300, BEAM, 1.2 * (b.life / b.maxLife));
    else for (const b of sim.beams) this.push((b.x1 + b.x2) / 2, (b.y1 + b.y2) / 2, 65, 240, BEAM, 1.15);

    if (sim.gripen.foe) this.push(sim.gripen.foe.x, sim.gripen.foe.y + 18, 66, 230, MYTHIC, 1.05);
    for (const e of sim.enemies) if (e.type === 'jelly' && !e.dead) this.push(e.x, e.y, 56, e.stateTimer > 0 ? 250 : 165, LANTERN_BLUE, e.stateTimer > 0 ? 1.3 : 0.7);
    for (const f of sim.rooms.falls) for (let y = f.y + 80; y < f.y + f.h; y += 170) this.push(f.x, y, 60, 190, LANTERN_BLUE, 0.6);

    for (const lt of sim.lanterns) {
      if (lt.spent) continue;
      const c = lt.color === '#38e8ff' || lt.color === '#67e8f9' || lt.color === '#8fc2ff' ? LANTERN_BLUE : lt.color === '#2ef79f' || lt.color === '#5eead4' || lt.color === '#34f5a0' ? LANTERN_GREEN : LANTERN_WARM;
      this.push(lt.ax + Math.sin(lt.angle) * lt.len, lt.ay + Math.cos(lt.angle) * lt.len, 68, 235, c, 0.95);
    }

    for (const pr of sim.worldProps) {
      if (pr.broken) continue;
      switch (pr.type) {
        case 'chest_mythic': this.push(pr.x, pr.y - 10, 62, 190, MYTHIC, 0.95); break;
        case 'chest_cyber': this.push(pr.x, pr.y - 8, 60, 175, CYAN, 0.85); break;
        case 'chest_gold': this.push(pr.x, pr.y - 8, 60, 170, GOLD, 0.85); break;
        case 'tnt': if (pr.lit) this.push(pr.x, pr.y - 10, 64, 195, FUSE, 1.1); break;
        case 'remains': this.push(pr.x, pr.y - 8, 60, 185, GOLD, 0.8); break;
        case 'crystal': this.push(pr.x, pr.y, 55, 145, CYAN, 0.72); break;
        case 'autodoc': this.push(pr.x, pr.y, 60, 170, CLINIC, 0.82); break;
      }
    }

    for (const pl of sim.platforms) {
      if (pl.broken) continue;
      const x = pl.x + pl.w / 2;
      if (pl.type === 'lava') this.push(x, pl.y, 58, 205, LAVA, 0.95);
      else if (pl.type === 'bounce') this.push(x, pl.y, 55, 160, PINK, 0.72);
      else if (pl.type === 'poison') this.push(x, pl.y, 52, 155, ACID, 0.68);
      else if (pl.patch && pl.patch.kind !== 'spikes') {
        const at = pl.x + pl.patch.rx + pl.patch.w / 2;
        if (pl.patch.kind === 'water') this.push(at, pl.y - 14, 50, 130, LANTERN_BLUE, 0.42);
        else this.push(at, pl.y, 52, 140, pl.patch.kind === 'lava' ? LAVA : ACID, 0.8);
      }
    }
  }
}
