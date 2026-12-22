import artUrl from '../assets/art/base-key.webp';
import { BUILDINGS, BuildingId } from '../rpg/Settlement';
import { drawGlow, flicker } from './GlowSprites';
import { SlimeActor } from './SlimeActor';

/**
 * The mine mouth: a painted scene brought to life. It is both the title screen's backdrop and
 * the place where the base is built.
 *
 * The painting shows every building lit. Each one is cut out by a polygon at load time into a
 * dark version (not built yet) and a glow-only version (added on top as it grows), so the
 * scene always shows what the player has actually built.
 */

/** The painting's size, and the scale of the coordinates below, which were measured at 1920 px. */
const ART_W = 2188;
const K = ART_W / 1920;

type Point = readonly [number, number];

interface Site {
  outline: readonly Point[];
  /** Where the sign hangs. */
  anchor: Point;
}

const SITES: Record<BuildingId, Site> = {
  clinic: {
    outline: [[990, 293], [1030, 287], [1110, 285], [1195, 287], [1221, 297], [1221, 373], [1200, 379], [1060, 395], [993, 386]],
    anchor: [1105, 285],
  },
  forge: {
    outline: [[1545, 290], [1550, 282], [1640, 284], [1665, 289], [1691, 293], [1692, 375], [1560, 386], [1545, 380]],
    anchor: [1618, 283],
  },
  genelab: {
    outline: [[1688, 385], [1696, 345], [1735, 325], [1772, 300], [1860, 298], [1882, 328], [1914, 358], [1920, 410], [1916, 462], [1890, 487], [1860, 492], [1700, 472], [1689, 430]],
    anchor: [1812, 302],
  },
  pods: {
    outline: [[1595, 184], [1600, 179], [1750, 182], [1754, 246], [1680, 252], [1596, 250]],
    anchor: [1676, 180],
  },
  mast: {
    outline: [[1432, 38], [1562, 36], [1570, 130], [1556, 150], [1556, 560], [1420, 560], [1432, 220], [1360, 118], [1370, 78], [1432, 70]],
    anchor: [1500, 48],
  },
  refinery: {
    outline: [[1722, 508], [1760, 503], [1920, 556], [1920, 606], [1850, 594], [1730, 537]],
    anchor: [1846, 540],
  },
  vault: {
    outline: [[1593, 497], [1640, 486], [1722, 500], [1734, 530], [1732, 582], [1700, 592], [1600, 556], [1590, 522]],
    anchor: [1655, 488],
  },
};

/** Lamps painted on the ring and the ledges, brought to life with a flickering glow. */
const LAMPS: readonly Point[] = [
  [845, 1008], [1448, 1100], [648, 865], [612, 735], [720, 640], [893, 586], [1105, 570], [1365, 592], [1547, 630],
  [1747, 710], [1880, 868], [1390, 380], [1175, 195], [925, 212], [830, 148], [1450, 43], [1512, 36], [1556, 47],
];

/** Where the gas rises, as centre and spread. */
const PIT = { x: 1190, y: 830, rx: 480, ry: 190 };
/** The spot on the ring where Vex waits. */
const PERCH: Point = [1036, 1106];

export type SceneView = 'title' | 'base';

interface View {
  x: number;
  y: number;
  /** Width of the painting that should fit across the window. */
  span: number;
}

const VIEWS: Record<SceneView, View> = {
  title: { x: 960, y: 612, span: 1920 },
  base: { x: 1200, y: 420, span: 1490 },
};

interface Patch {
  x: number;
  y: number;
  dark: HTMLCanvasElement;
  light: HTMLCanvasElement;
  path: Path2D;
}

const PUFFS = 34;
const MOTES = 60;

/** Upright the painting is far wider than the window, so the camera goes close and picks a part. */
const UPRIGHT_VIEWS: Record<SceneView, View> = {
  title: { x: 1082, y: PERCH[1] + 6, span: 640 },
  base: { x: 1455, y: 300, span: 800 },
};
/** How far the camera follows to the house that is looked at. */
const LEAN = 0.6;
/** A little more than the window, so the picture can sway without showing its edge. */
const OVERSCAN = 1.025;
const INK = '#05080b';

export class SurfaceScene {
  private ctx: CanvasRenderingContext2D;
  private art = new Image();
  private ready = false;
  private patches = new Map<BuildingId, Patch>();
  private levels: Partial<Record<BuildingId, number>> = {};
  private built: { id: BuildingId; t: number } | null = null;
  private highlighted: BuildingId | null = null;

  private cam: View = { ...VIEWS.title };
  private view: SceneView = 'title';
  private pointer = { x: 0, y: 0, sx: 0, sy: 0 };
  private time = 0;
  private dive: { t: number; dur: number; done: () => void } | null = null;
  private calm = matchMedia('(prefers-reduced-motion: reduce)');

  /** One flat array per kind of particle: nothing is allocated while the scene runs. */
  private puffs = new Float32Array(PUFFS * 5); // x, y, age, life, size
  private motes = new Float32Array(MOTES * 4); // x, y, phase, speed

  readonly vex = new SlimeActor();
  private scale = 1;
  /** The part of the window the scene is seen in, in CSS px. The rest is behind panels. */
  private open = { top: 0, bottom: 0 };
  /** Width of the floor fade that was made last, one gradient per size. */
  private floor: CanvasGradient | null = null;
  private floorAt = -1;
  private originX = 0;
  private originY = 0;

  constructor(private canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext('2d', { alpha: false })!;
    this.art.decoding = 'async';
    this.art.onload = () => {
      this.cutPatches();
      this.ready = true;
      canvas.classList.add('ready');
    };
    this.art.src = artUrl;
    for (let i = 0; i < PUFFS; i++) this.spawnPuff(i, Math.random());
    for (let i = 0; i < MOTES; i++) {
      this.motes[i * 4] = Math.random() * 1920;
      this.motes[i * 4 + 1] = Math.random() * 1270;
      this.motes[i * 4 + 2] = Math.random() * 100;
      this.motes[i * 4 + 3] = 4 + Math.random() * 12;
    }
    window.addEventListener(
      'pointermove',
      (e) => {
        this.pointer.x = (e.clientX / innerWidth) * 2 - 1;
        this.pointer.y = (e.clientY / innerHeight) * 2 - 1;
      },
      { passive: true }
    );
    window.addEventListener('resize', () => this.resize());
    this.resize();
  }

  private resize(): void {
    // The painting has no detail beyond this, so sharper buffers would only cost fill rate.
    const dpr = Math.min(devicePixelRatio || 1, 1.5);
    this.canvas.width = Math.max(1, Math.round(innerWidth * dpr));
    this.canvas.height = Math.max(1, Math.round(innerHeight * dpr));
  }

  setView(view: SceneView, instant = false): void {
    this.view = view;
    this.dive = null;
    if (instant || this.calm.matches) this.cam = this.target();
  }

  /** Tells the scene which part of the window is free of panels. */
  setStage(top: number, bottom: number): void {
    this.open.top = top;
    this.open.bottom = bottom;
  }

  private get upright(): boolean {
    return innerWidth / innerHeight < 1 / 1.2;
  }

  private target(): View {
    if (!this.upright) {
      const v = { ...VIEWS[this.view] };
      // A phone on its side shows less of the height: look a little lower, so Vex is not cut off.
      const half = innerHeight / 2 / (Math.max(innerWidth / v.span, innerHeight / 1270) * OVERSCAN);
      if (this.view === 'title') v.y = Math.max(v.y, PERCH[1] + 26 - half);
      return v;
    }
    const v = { ...UPRIGHT_VIEWS[this.view] };
    if (this.view === 'base' && this.highlighted) {
      const [x, y] = SITES[this.highlighted].anchor;
      v.x += (x - v.x) * LEAN;
      v.y += (y + 60 - v.y) * LEAN;
    }
    return v;
  }

  setLevels(levels: Partial<Record<BuildingId, number>>): void {
    this.levels = { ...levels };
  }

  highlight(id: BuildingId | null): void {
    this.highlighted = id;
  }

  /** Plays the construction burst on a building that just went up a level. */
  celebrateBuild(id: BuildingId): void {
    this.built = { id, t: 0 };
  }

  /** Vex jumps into the shaft and the camera follows. Calls back when the screen is dark. */
  startDive(done: () => void): void {
    if (this.calm.matches || !this.ready) {
      done();
      return;
    }
    this.dive = { t: 0, dur: 0.72, done };
    this.vex.perform('double');
    this.vex.feel('whee', 2);
    this.vex.poke(-6);
  }

  /** Is this page position on Vex? If so Vex shows off. */
  pokeVex(clientX: number, clientY: number): boolean {
    if (this.dive || !this.canvas.classList.contains('on')) return false;
    const css = innerWidth / this.canvas.width;
    const x = (PERCH[0] * this.scale + this.originX) * css;
    const y = (PERCH[1] * this.scale + this.originY) * css;
    const reach = 76 * this.scale * css;
    if (Math.hypot(clientX - x, clientY - (y - reach * 0.8)) > reach) return false;
    this.vex.play();
    return true;
  }

  /** Page position (CSS px) of a building's sign. */
  anchorOf(id: BuildingId): { x: number; y: number } {
    const [x, y] = SITES[id].anchor;
    const css = innerWidth / this.canvas.width;
    return { x: (x * this.scale + this.originX) * css, y: (y * this.scale + this.originY) * css };
  }

  update(dt: number): void {
    this.time += dt;
    const target = this.target();
    const ease = 1 - Math.exp(-dt * 4.2);
    this.cam.x += (target.x - this.cam.x) * ease;
    this.cam.y += (target.y - this.cam.y) * ease;
    this.cam.span += (target.span - this.cam.span) * ease;
    this.pointer.sx += (this.pointer.x - this.pointer.sx) * (1 - Math.exp(-dt * 3));
    this.pointer.sy += (this.pointer.y - this.pointer.sy) * (1 - Math.exp(-dt * 3));

    if (this.built && (this.built.t += dt) > 1.6) this.built = null;

    for (let i = 0; i < PUFFS; i++) {
      const o = i * 5;
      this.puffs[o + 2] += dt;
      if (this.puffs[o + 2] >= this.puffs[o + 3]) this.spawnPuff(i, 0);
      this.puffs[o] += Math.sin(this.time * 0.4 + i) * 7 * dt;
      this.puffs[o + 1] -= (34 + (i % 5) * 8) * dt;
    }
    for (let i = 0; i < MOTES; i++) {
      const o = i * 4;
      this.motes[o + 1] -= this.motes[o + 3] * dt;
      this.motes[o] += Math.sin(this.time * 0.6 + this.motes[o + 2]) * 5 * dt;
      if (this.motes[o + 1] < -10) {
        this.motes[o + 1] = 1280;
        this.motes[o] = Math.random() * 1920;
      }
    }

    this.vex.lookAt(this.pointer.sx * 150, this.pointer.sy * 110);
    if (!this.calm.matches && !this.dive && Math.random() < dt * 0.12) this.vex.hop(120 + Math.random() * 60);
    this.vex.update(dt);

    if (this.dive) {
      this.dive.t += dt;
      if (this.dive.t >= this.dive.dur) {
        const done = this.dive.done;
        this.dive = null;
        done();
        this.cam = this.target();
      }
    }
  }

  private spawnPuff(i: number, startAt: number): void {
    const o = i * 5;
    const a = Math.random() * Math.PI * 2;
    const r = Math.sqrt(Math.random());
    this.puffs[o] = PIT.x + Math.cos(a) * PIT.rx * r;
    this.puffs[o + 1] = PIT.y + Math.sin(a) * PIT.ry * r;
    this.puffs[o + 3] = 5 + Math.random() * 6;
    this.puffs[o + 2] = startAt * this.puffs[o + 3];
    this.puffs[o + 4] = 70 + Math.random() * 130;
  }

  render(): void {
    const { ctx, canvas } = this;
    if (!this.ready) {
      ctx.fillStyle = '#05080b';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      return;
    }

    // Camera: fit the wanted span, but always cover the window.
    const w = canvas.width;
    const h = canvas.height;
    const drift = this.calm.matches ? 0 : 1;
    let { x, y, span } = this.cam;
    let diveP = 0;
    if (this.dive) {
      diveP = Math.min(1, this.dive.t / this.dive.dur);
      const e = diveP * diveP * diveP;
      x += (PIT.x - x) * Math.min(1, diveP * 1.4);
      y += (PIT.y - y) * Math.min(1, diveP * 1.4);
      span *= 1 - e * 0.8;
    }
    const upright = this.upright;
    const css = w / innerWidth;
    const scale = (upright ? w / span : Math.max(w / span, w / 1920, h / 1270)) * OVERSCAN;
    x += (this.pointer.sx * 10 + Math.sin(this.time * 0.17) * 6) * drift;
    y += (this.pointer.sy * 7 + Math.cos(this.time * 0.13) * 4) * drift;
    const halfW = w / 2 / scale;
    const halfH = h / 2 / scale;
    x = Math.max(halfW, Math.min(1920 - halfW, x));
    this.scale = scale;
    this.originX = w / 2 - x * scale;
    if (upright) {
      // Vex stands on the lower edge of the free part, the houses in the middle of it. During the
      // jump the pit moves to the middle of the window.
      const { top, bottom } = this.open;
      const at = (this.view === 'title' ? bottom - 10 : (top + bottom) / 2) * css;
      const lands = at + (h / 2 - at) * Math.min(1, diveP * 1.4);
      this.originY = Math.min(0, lands - y * scale);
    } else {
      y = Math.max(halfH, Math.min(1270 - halfH, y));
      this.originY = h / 2 - y * scale;
    }

    const end = this.originY + 1270 * scale;
    if (end < h) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = INK;
      ctx.fillRect(0, 0, w, h);
    }
    ctx.setTransform(scale / K, 0, 0, scale / K, this.originX, this.originY);
    ctx.drawImage(this.art, 0, 0);
    ctx.setTransform(scale, 0, 0, scale, this.originX, this.originY);

    this.drawBuildings(ctx);

    // Light sits on top of the painting and only ever adds.
    ctx.globalCompositeOperation = 'lighter';
    drawGlow(ctx, '#19e07f', PIT.x, PIT.y - 60, 560, 0.1 + 0.05 * flicker(this.time * 0.5, 3), 300);
    for (let i = 0; i < PUFFS; i++) {
      const o = i * 5;
      const p = this.puffs[o + 2] / this.puffs[o + 3];
      const a = Math.sin(Math.min(1, p) * Math.PI) * 0.12;
      const size = this.puffs[o + 4] * (0.7 + p * 0.9);
      drawGlow(ctx, '#1fd985', this.puffs[o], this.puffs[o + 1], size, a, size * 0.8);
    }
    for (let i = 0; i < LAMPS.length; i++) {
      const [lx, ly] = LAMPS[i];
      const f = flicker(this.time, i);
      drawGlow(ctx, '#ff9d3c', lx, ly, 56, 0.24 + f * 0.24);
      drawGlow(ctx, '#ffe2a8', lx, ly, 13, 0.32 + f * 0.4);
    }
    for (let i = 0; i < MOTES; i++) {
      const o = i * 4;
      const tw = 0.5 + 0.5 * Math.sin(this.time * 1.8 + this.motes[o + 2]);
      drawGlow(ctx, i % 3 ? '#4df0ae' : '#ffc070', this.motes[o], this.motes[o + 1], 3.4, 0.24 + tw * 0.44);
    }
    // Slow mist over the cavern to the left.
    for (let i = 0; i < 5; i++) {
      const mx = ((this.time * (7 + i * 2) + i * 260) % 1100) - 220;
      drawGlow(ctx, '#3d6f86', mx, 620 + i * 130, 330, 0.09, 120);
    }
    ctx.globalCompositeOperation = 'source-over';

    // Below the painting there is only the dark of the shaft.
    if (end < h) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      const fade = 150 * scale;
      if (!this.floor || Math.abs(this.floorAt - end) > 0.5) {
        this.floor = ctx.createLinearGradient(0, end - fade, 0, end);
        this.floor.addColorStop(0, 'rgba(5,8,11,0)');
        this.floor.addColorStop(1, INK);
        this.floorAt = end;
      }
      ctx.fillStyle = this.floor;
      ctx.fillRect(0, end - fade, w, h - end + fade);
      ctx.setTransform(scale, 0, 0, scale, this.originX, this.originY);
    }

    if (this.view === 'title' || this.dive) this.drawVex(ctx, diveP);
    if (this.built) this.drawBuildBurst(ctx, this.built.id, this.built.t);

    if (diveP > 0.35) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = `rgba(3,14,10,${Math.min(1, (diveP - 0.35) / 0.6).toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
    }
  }

  private drawVex(ctx: CanvasRenderingContext2D, diveP: number): void {
    let [x, y] = PERCH;
    let scale = 3.2;
    if (diveP > 0) {
      const p = Math.min(1, diveP * 1.25);
      x += (PIT.x - x) * p;
      y += (PIT.y - y) * p - Math.sin(p * Math.PI) * 190;
      scale *= 1 - p * 0.72;
    } else {
      const lift = Math.min(1, this.vex.height / 60);
      ctx.save();
      ctx.globalAlpha = 0.6 * (1 - lift * 0.6);
      ctx.fillStyle = '#020605';
      ctx.beginPath();
      ctx.ellipse(x + 4, y - 1, 56 * (1 - lift * 0.3), 13 * (1 - lift * 0.3), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      ctx.globalCompositeOperation = 'lighter';
      drawGlow(ctx, '#2fe394', x, y - 4, 118, 0.3, 40);
      ctx.globalCompositeOperation = 'source-over';
    }
    this.vex.draw(ctx, x, y, scale);
  }

  // ---------------------------------------------------------------- Buildings
  private cutPatches(): void {
    const pad = 16;
    const work = document.createElement('canvas');
    const wctx = work.getContext('2d', { willReadFrequently: true })!;
    for (const def of BUILDINGS) {
      const pts = SITES[def.id].outline;
      const xs = pts.map((p) => p[0]);
      const ys = pts.map((p) => p[1]);
      const x = Math.floor(Math.min(...xs)) - pad;
      const y = Math.floor(Math.min(...ys)) - pad;
      const w = Math.ceil(Math.max(...xs)) + pad - x;
      const h = Math.ceil(Math.max(...ys)) + pad - y;

      const path = new Path2D();
      pts.forEach(([px, py], i) => (i ? path.lineTo(px, py) : path.moveTo(px, py)));
      path.closePath();

      // Soft mask: draw it small and let the upscale feather the edge.
      const small = document.createElement('canvas');
      small.width = Math.ceil(w / 4);
      small.height = Math.ceil(h / 4);
      const sctx = small.getContext('2d')!;
      sctx.setTransform(0.25, 0, 0, 0.25, -x / 4, -y / 4);
      sctx.fill(path);

      work.width = w;
      work.height = h;
      wctx.imageSmoothingQuality = 'high';
      wctx.clearRect(0, 0, w, h);
      wctx.drawImage(small, 0, 0, w, h);
      const mask = wctx.getImageData(0, 0, w, h).data;
      wctx.clearRect(0, 0, w, h);
      wctx.drawImage(this.art, x * K, y * K, w * K, h * K, 0, 0, w, h);
      const src = wctx.getImageData(0, 0, w, h);

      const dark = new ImageData(w, h);
      const light = new ImageData(w, h);
      for (let i = 0; i < src.data.length; i += 4) {
        const r = src.data[i];
        const g = src.data[i + 1];
        const b = src.data[i + 2];
        // Unpowered: keep the form, drop the lamp light, cool moonlit tone.
        const lum = Math.min(120, (r * 0.22 + g * 0.6 + b * 0.18) * 0.62);
        dark.data[i] = lum * 0.5;
        dark.data[i + 1] = lum * 0.72;
        dark.data[i + 2] = lum * 0.86;
        dark.data[i + 3] = mask[i + 3];
        // Only what the lamps light up: warm pixels, stronger the warmer they are.
        const warm = Math.max(0, Math.min(1, (r - b - 34) / 110));
        light.data[i] = r;
        light.data[i + 1] = g;
        light.data[i + 2] = b;
        light.data[i + 3] = warm * 255;
      }
      this.patches.set(def.id, { x, y, dark: bake(dark), light: bake(light), path });
    }
  }

  private drawBuildings(ctx: CanvasRenderingContext2D): void {
    for (const def of BUILDINGS) {
      const patch = this.patches.get(def.id);
      if (!patch) continue;
      const level = this.levels[def.id] ?? 0;
      const seed = patch.x * 0.013;

      if (level === 0) {
        ctx.drawImage(patch.dark, patch.x, patch.y);
      } else {
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = (0.08 + level * 0.17) * (0.75 + 0.35 * flicker(this.time * 0.8, seed));
        ctx.drawImage(patch.light, patch.x, patch.y);
        ctx.globalAlpha = 1;
        const [ax, ay] = SITES[def.id].anchor;
        drawGlow(ctx, '#ffae52', ax, ay + 46, 80 + level * 26, 0.05 + level * 0.055);
        ctx.globalCompositeOperation = 'source-over';
        this.drawUpgrades(ctx, def.id, level, def.color);
      }

      const focus = this.highlighted === def.id;
      if (this.view === 'base' && (level === 0 || focus)) {
        ctx.save();
        ctx.lineJoin = 'round';
        ctx.lineWidth = focus ? 2.4 : 1.3;
        ctx.strokeStyle = focus ? def.color : 'rgba(95,217,245,0.6)';
        if (level === 0) {
          ctx.setLineDash([9, 6]);
          ctx.lineDashOffset = -this.time * 14;
          ctx.save();
          ctx.clip(patch.path);
          // Blueprint scan rolling over a building that is not built yet.
          const span = patch.dark.height + 60;
          const sy = patch.y + ((this.time * 46 + seed * 90) % span) - 30;
          const g = ctx.createLinearGradient(0, sy - 34, 0, sy);
          g.addColorStop(0, 'rgba(95,217,245,0)');
          g.addColorStop(1, `rgba(95,217,245,${focus ? 0.42 : 0.2})`);
          ctx.fillStyle = g;
          ctx.fillRect(patch.x, sy - 34, patch.dark.width, 34);
          ctx.restore();
        }
        ctx.globalAlpha = focus ? 0.95 : 0.6 + 0.2 * Math.sin(this.time * 2 + seed);
        ctx.stroke(patch.path);
        if (focus) {
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = 0.09;
          ctx.fillStyle = def.color;
          ctx.fill(patch.path);
        }
        ctx.restore();
      }
    }
  }

  /** What each level adds on top of the painting. */
  private drawUpgrades(ctx: CanvasRenderingContext2D, id: BuildingId, level: number, color: string): void {
    const t = this.time;
    switch (id) {
      case 'clinic':
        if (level >= 2) this.vent(ctx, 1046, 286, 1);
        if (level >= 3) {
          this.neonCross(ctx, 1158, 262, color);
          this.stringLights(ctx, [985, 300], [1224, 302], 7);
        }
        break;
      case 'forge':
        this.vent(ctx, 1652, 284, 2, '#8d6b58');
        if (level >= 2) this.sparks(ctx, 1622, 340, 0);
        if (level >= 3) this.sparks(ctx, 1572, 344, 1.3);
        break;
      case 'genelab':
        ctx.globalCompositeOperation = 'lighter';
        for (const [wx, wy, r] of [[1733, 408, 30], [1781, 415, 30], [1880, 415, 44]] as const) {
          drawGlow(ctx, '#2ff09a', wx, wy, r * (1 + level * 0.12), 0.2 + level * 0.14 + 0.1 * Math.sin(t * 2 + wx));
        }
        ctx.globalCompositeOperation = 'source-over';
        if (level >= 3) this.vent(ctx, 1800, 300, 3, '#2bbf80');
        break;
      case 'pods':
        ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < level; i++) {
          drawGlow(ctx, color, 1622 + i * 48, 216, 22, 0.34 + 0.24 * Math.sin(t * 1.6 + i * 1.9));
        }
        ctx.globalCompositeOperation = 'source-over';
        break;
      case 'mast': {
        const beat = Math.pow(Math.max(0, Math.sin(t * 2.4)), 8);
        ctx.globalCompositeOperation = 'lighter';
        drawGlow(ctx, '#ff4a52', 1500, 14, 40, 0.2 + beat * 0.8);
        drawGlow(ctx, '#ffd0c8', 1500, 14, 9, 0.4 + beat * 0.6);
        ctx.strokeStyle = color;
        ctx.lineWidth = 2;
        for (let i = 0; i < level; i++) {
          const p = (t * 0.45 + i / level) % 1;
          ctx.globalAlpha = (1 - p) * 0.5;
          ctx.beginPath();
          ctx.arc(1500, 14, 12 + p * 120, Math.PI * 0.08, Math.PI * 0.92);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = '#1a2026';
        ctx.fillRect(1498.5, 14, 3, 26);
        break;
      }
      case 'refinery':
        ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < 3 + level * 2; i++) {
          const p = (t * (0.18 + level * 0.05) + i / (3 + level * 2)) % 1;
          drawGlow(ctx, '#ffc23d', 1738 + p * 176, 520 + p * 54, 8 + level * 2, Math.sin(p * Math.PI) * 0.75);
        }
        ctx.globalCompositeOperation = 'source-over';
        if (level >= 2) this.vent(ctx, 1772, 508, 4, '#9a7a4c');
        break;
      case 'vault':
        ctx.globalCompositeOperation = 'lighter';
        drawGlow(ctx, '#5fd9f5', 1712, 545, 20 + level * 9, 0.2 + level * 0.13 + 0.1 * Math.sin(t * 2.2));
        ctx.globalCompositeOperation = 'source-over';
        if (level >= 3) this.stringLights(ctx, [1596, 500], [1732, 516], 5);
        break;
    }
  }

  private vent(ctx: CanvasRenderingContext2D, x: number, y: number, seed: number, color = '#8fa9b5'): void {
    for (let i = 0; i < 6; i++) {
      const p = (this.time * 0.22 + i / 6 + seed * 0.37) % 1;
      const size = 9 + p * 30;
      drawGlow(ctx, color, x + Math.sin(p * 4 + seed + i) * 7 + p * 16, y - p * 92, size, Math.sin(p * Math.PI) * 0.3);
    }
  }

  private sparks(ctx: CanvasRenderingContext2D, x: number, y: number, offset: number): void {
    const cycle = (this.time * 0.62 + offset) % 1;
    if (cycle > 0.34) return;
    const p = cycle / 0.34;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    drawGlow(ctx, '#bfe6ff', x, y, 34, (1 - p) * (0.5 + 0.5 * flicker(this.time * 7, 2)));
    ctx.strokeStyle = '#ffd08a';
    ctx.lineWidth = 1.5;
    ctx.globalAlpha = 1 - p;
    for (let i = 0; i < 8; i++) {
      const a = -Math.PI * (0.1 + (i / 8) * 0.8);
      const d = p * (22 + ((i * 37) % 19));
      const sx = x + Math.cos(a) * d;
      const sy = y + Math.sin(a) * d + p * p * 34;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + Math.cos(a) * 5, sy + Math.sin(a) * 5 + p * 5);
      ctx.stroke();
    }
    ctx.restore();
  }

  private stringLights(ctx: CanvasRenderingContext2D, from: Point, to: Point, n: number): void {
    ctx.strokeStyle = 'rgba(10,14,18,0.9)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(from[0], from[1]);
    ctx.quadraticCurveTo((from[0] + to[0]) / 2, Math.max(from[1], to[1]) + 22, to[0], to[1]);
    ctx.stroke();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 1; i < n; i++) {
      const p = i / n;
      const x = from[0] + (to[0] - from[0]) * p;
      const mid = Math.max(from[1], to[1]) + 22;
      const y = (1 - p) * (1 - p) * from[1] + 2 * (1 - p) * p * mid + p * p * to[1];
      drawGlow(ctx, '#ffb65c', x, y + 3, 13, 0.55 + 0.3 * flicker(this.time, i * 3));
      drawGlow(ctx, '#fff1cf', x, y + 3, 4, 0.9);
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  private neonCross(ctx: CanvasRenderingContext2D, x: number, y: number, color: string): void {
    const on = flicker(this.time * 1.4, 8) > 0.12 ? 1 : 0.35;
    ctx.fillStyle = '#10181e';
    ctx.fillRect(x - 2, y + 11, 4, 16);
    ctx.globalCompositeOperation = 'lighter';
    drawGlow(ctx, color, x, y, 48, 0.5 * on);
    ctx.globalCompositeOperation = 'source-over';
    ctx.save();
    ctx.globalAlpha = on;
    ctx.fillStyle = '#e9fcff';
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x - 4, y - 12, 8, 24, 1.5);
    ctx.roundRect(x - 12, y - 4, 24, 8, 1.5);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  private drawBuildBurst(ctx: CanvasRenderingContext2D, id: BuildingId, t: number): void {
    const patch = this.patches.get(id);
    if (!patch) return;
    const cx = patch.x + patch.dark.width / 2;
    const cy = patch.y + patch.dark.height / 2;
    const p = Math.min(1, t / 1.1);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = Math.pow(1 - p, 2);
    ctx.fillStyle = '#fff3d0';
    ctx.fill(patch.path);
    ctx.globalAlpha = 1;
    drawGlow(ctx, '#ffc86b', cx, cy, 120 + p * 160, (1 - p) * 0.9);
    ctx.fillStyle = '#ffd890';
    for (let i = 0; i < 26; i++) {
      const a = i * 2.399;
      const d = Math.pow(p, 0.55) * (70 + ((i * 53) % 90));
      ctx.globalAlpha = 1 - p;
      ctx.fillRect(cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.7 + p * p * 60, 4, 4);
    }
    ctx.restore();
  }
}

function bake(data: ImageData): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = data.width;
  c.height = data.height;
  c.getContext('2d')!.putImageData(data, 0, 0);
  return c;
}

