import { ceilingSaw, tunnelSaw } from './VisibleSaws';
import { H, SHAFT_L, SHAFT_R, W } from '../core/Constants';
import type { GameSimulation } from '../game/GameSimulation';
import { doorX } from '../game/rooms/Door';
import { HOUSES, PIT } from '../game/home/Layout';
import { rpg } from '../rpg/Progression';
import { BUILDINGS, BuildingId } from '../rpg/Settlement';
import { power } from '../game/home/Construction';
import { cam } from './Camera2D';
import { rgbOf } from './GlowSprites';
import { BOSS_LIGHT } from './world/BossArt';
import { GpuPointLight, MAX_GPU_LIGHTS } from './WebGLPostFX';

type Rgb = readonly [number, number, number];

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
const FUSE: Rgb = [1, 0.38, 0.12];
const CLINIC: Rgb = [0.18, 0.97, 0.62];
const LAVA: Rgb = [1, 0.42, 0.1];
const PINK: Rgb = [0.92, 0.45, 0.98];
const EMBER: Rgb = [1, 0.3, 0.14];
const ACID: Rgb = [0.55, 0.9, 0.15];

const HOUSE_LIGHT = Object.fromEntries(BUILDINGS.map((b) => [b.id, rgbOf(b.color).map((v) => v / 255)])) as unknown as Record<BuildingId, Rgb>;

const STONES: readonly Rgb[] = [CYAN, GOLD, PINK];
/** Attacks that shine. */
const HOT = new Set(['column', 'bomb', 'glob', 'pool', 'blast']);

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
  readonly lights: GpuPointLight[] = Array.from({ length: MAX_GPU_LIGHTS }, () => ({
    x: 0, y: 0, z: 0, radius: 0, r: 0, g: 0, b: 0, intensity: 0, isPlayerLight: false,
  }));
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
  update(sim: GameSimulation, rx: number, ry: number, lag: number): void {
    this.lag = lag;
    this.shadows(sim, rx, ry);
    this.collect(sim, rx, ry);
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
    if (this.count >= MAX_GPU_LIGHTS || y < -radius || y > H + radius || x < -radius || x > W + radius) return;
    const l = this.lights[this.count++];
    l.x = x + cam.offX + cam.shakeX;
    l.y = y + this.lag + cam.offY + cam.shakeY;
    l.z = z;
    l.radius = radius;
    l.r = c[0];
    l.g = c[1];
    l.b = c[2];
    l.intensity = intensity;
    l.isPlayerLight = player;
  }

  private collect(sim: GameSimulation, rx: number, ry: number): void {
    this.count = 0;
    // Vex glows a little, and more the better the player is doing.
    const glow = sim.skillGlow();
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
      if (tunnelSaw(side)) this.push(side.saw + 20, (side.floor + side.roof) / 2, 65, 260, RED, 0.9);
      for (const pit of side.pits) {
        if (pit.kind !== 'spikes') for (let x = 90; x < pit.w; x += 180) this.push(pit.x + x, side.floor + 26, 56, 200, pit.kind === 'lava' ? LAVA : ACID, 0.85);
      }
      this.push(side.exitX, side.floor - 80, 70, 230, LANTERN_WARM, 0.8);
      if (side.prize.id && !side.prize.taken) this.push(side.prize.x, side.floor - 80, 70, 260, GOLD, 1.1);
    } else if (ceilingSaw(sim)) {
      const pulse = 0.5 + 0.5 * Math.sin(sim.time * 5);
      this.push(SHAFT_L + 160, 34 - this.lag, 65, 230, RED, 0.5 + pulse * 0.5);
      this.push(SHAFT_R - 160, 34 - this.lag, 65, 230, RED, 1 - pulse * 0.5);
    }

    const boss = sim.activeBoss ?? sim.wreck;
    if (boss) this.push(boss.x, boss.y - 26, 95, boss.dying > 0 ? 420 : 300, BOSS[boss.tier % 6], 1.05);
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
    for (const b of sim.beams) this.push((b.x1 + b.x2) / 2, (b.y1 + b.y2) / 2, 65, 240, BEAM, 1.15);

    if (sim.gripen.foe) this.push(sim.gripen.foe.x, sim.gripen.foe.y + 18, 66, 230, MYTHIC, 1.05);
    for (const e of sim.enemies) if (e.type === 'jelly' && !e.dead) this.push(e.x, e.y, 56, e.stateTimer > 0 ? 250 : 165, LANTERN_BLUE, e.stateTimer > 0 ? 1.3 : 0.7);
    for (const f of sim.rooms.falls) for (let y = f.y + 80; y < f.y + f.h; y += 170) this.push(f.x, y, 60, 190, LANTERN_BLUE, 0.6);

    for (const lt of sim.lanterns) {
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
