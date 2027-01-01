import { tr } from '../../i18n';
import { StreetArt } from './StreetArt';
import { SlideArt } from './SlideArt';
import { paintScene } from './StageArt';
import { scenes } from '../../rpg/Scenes';
import { balloon, ledges, pendulum, stop } from '../../game/side/Nova';
import { H, SHAFT_L, SHAFT_R, UPRIGHT, W, ZONES } from '../../core/Constants';
import type { GameSimulation } from '../../game/GameSimulation';
import { type Door, doorX } from '../../game/rooms/Door';
import { BLINK, rewardReady } from '../../game/side/Run';
import { END_WALL, type Pit, type Prize, SPAN, type Tunnel } from '../../game/side/Tunnel';
import type { Speaker } from '../../rpg/catalog/Story';
import type { Platform } from '../../world/Entities';
import type { GelPalette } from '../vex/gel';
import { drawGlow, flicker, rgba } from '../GlowSprites';
import type { HomeArt } from './HomeArt';
import { PatchArt } from './PatchArt';
import { WALL_ART } from './ShaftArt';
import { BAKE, drawSign, drawStamp, drawStanding, makeCanvas, WORLD_FONT, worldArt, type WorldPicture } from './WorldArt';

type Ctx = CanvasRenderingContext2D;
const { abs, sin, cos, min, max, PI, floor, round } = Math;
const TAU = PI * 2;

/** One row of the painted rock, and how many of them there is room for under the tunnel. */
const ROW = 210;
const deep = (): number => (UPRIGHT ? ROW * 2.6 : ROW);
const JOIN = 70;
/** px between two frames that hold the roof up. */
const FRAME = 470;
/** What the painting of the tunnel moves for every px the ground does. */
const FAR = 0.34;
const DOOR = 168;
/** Seconds after the find that whoever was rescued goes home. The talk is held in between. */
const LEAVES = 1.3;
/** From the ground down to where a pit is full. */
const POOL = 46;

const slabKey = (zone: number): number => zone * 2 + (UPRIGHT ? 1 : 0);

const SHEEN: Record<Pit['kind'], string> = { lava: '#ff7a1c', poison: '#b8ff2e', spikes: '#64748b' };
const DEPTHS: Record<Pit['kind'], [string, string]> = { lava: ['#c2410c', '#3b0d05'], poison: ['#4d7c0f', '#122206'], spikes: ['#111a20', '#05080a'] };

/** A tunnel through the rock: painting, frames, ground, pits, the saws behind Vex and what waits at the end. */
/** The crystal cathedral has a hall of its own. */
const CRYPT = 6;

export class TunnelArt {
  private slabs = new Map<number, [HTMLCanvasElement, HTMLCanvasElement]>();
  private far = new Map<number, HTMLCanvasElement>();
  private frame: HTMLCanvasElement | null = null;
  private revision = -1;
  readonly slide = new SlideArt();
  readonly street = new StreetArt();
  private patches = new PatchArt();
  private pools = new WeakMap<Pit, Platform>();
  /** Draws somebody from Randen, for the ones who wait at the end of a tunnel. */
  guest: HomeArt['person'] | null = null;

  private sync(): void {
    if (this.revision === worldArt.revision) return;
    this.revision = worldArt.revision;
    this.slabs.clear();
    this.far.clear();
    this.frame = null;
  }

  /** One big picture per frame while a door is in sight, so walking in never makes the game wait. */
  prepare(sim: GameSimulation): void {
    if (sim.side || !sim.rooms.doors.some((d) => !d.used)) return;
    this.sync();
    const zone = sim.zoneIdx;
    if (!worldArt.image('zone-tunnel') || !worldArt.image(WALL_ART[zone])) return;
    if (!this.far.has(zone)) this.farTile(zone);
    else if (!this.frame) this.frame = this.bakeFrame(SPAN);
    else if (!this.slabs.has(slabKey(zone))) this.slab(zone);
  }

  /** Everything behind what moves. */
  back(ctx: Ctx, sim: GameSimulation, t: Tunnel, time: number, lagX: number): void {
    this.sync();
    const zone = sim.zoneIdx;
    if (t.slide) {
      this.slide.far(ctx, t, time, lagX * 0.66);
      for (const pit of t.pits) if (pit.x < W + 60) this.pit(ctx, t, pit, time);
      this.ground(ctx, t, zone);
      this.slide.props(ctx, sim, t, time);
      return;
    }
    if (t.street) return this.street.back(ctx, sim, t, time);
    this.painting(ctx, t, zone, lagX * (1 - FAR));
    this.frames(ctx, t, zone, time);
    for (const pit of t.pits) if (pit.x < W + 60) this.pit(ctx, t, pit, time);
    this.roof(ctx, t, zone);
    this.ground(ctx, t, zone);
    if (t.scene) paintScene(ctx,t,sim);
    if (t.take) this.film(ctx,t,sim.time);
    this.ending(ctx, t, zone, sim.player.x, time);
  }

  private film(ctx:Ctx,t:Tunnel,time:number) {
    const take=t.take!;
    ctx.save();
    ctx.translate(-t.gone,t.floor);
    const purple='#ec9fff';
    const orb=(x:number,y:number,r:number,c:string)=>{
      drawGlow(ctx,c,x,y,r*1.65,.45);
      const gel=ctx.createRadialGradient(x-r*.36,y-r*.41,0,x,y,r);
      gel.addColorStop(0,'#ffffff'); gel.addColorStop(.26,c); gel.addColorStop(1,'#441353');
      ctx.fillStyle=gel;
      ctx.strokeStyle=c; ctx.lineWidth=2;
      ctx.beginPath(); ctx.arc(x,y,r,0,Math.PI*2); ctx.fill(); ctx.stroke();
    };
    if (t.door.film===0) {
      ctx.lineWidth=4; ctx.strokeStyle='#8cdad9';
      ctx.beginPath();
      for (let x=380;x<1150;x+=32) {
        ctx.moveTo(x,0);ctx.lineTo(x+16,-13);ctx.lineTo(x+32,0);
      }
      ctx.stroke();
      ctx.strokeStyle=purple; ctx.lineWidth=3.5; ctx.setLineDash([6,10]);ctx.lineDashOffset=-time*47;
      ctx.beginPath(); ctx.moveTo(282,-30);
      for(const [x,h] of ledges) ctx.quadraticCurveTo(x-38,-h-144,x+68,-h-26);
      ctx.quadraticCurveTo(1000,-301,balloon,-154); ctx.stroke(); ctx.setLineDash([]);
      if(!take.done){
        ctx.beginPath();ctx.moveTo(balloon,-75);ctx.quadraticCurveTo(balloon+20,-35,balloon,0);ctx.stroke();
        orb(balloon,-106,42,purple);
      }
    } else {
      const bob=pendulum(time);
      ctx.strokeStyle='#ddc0ff';ctx.lineWidth=6;
      ctx.beginPath();ctx.moveTo(820,-330);ctx.lineTo(bob.x,bob.y-330);ctx.stroke();
      orb(bob.x,bob.y-330,39,'#ff577d');
      ctx.fillStyle='#280c32';ctx.font='bold 34px sans-serif';ctx.textAlign='center';
      ctx.fillText('× ×',bob.x,bob.y-320);
      ctx.fillStyle='#3a2640';ctx.fillRect(stop-66,-9,132,9);
      const color=take.done?'#88ffd2':'#ff436c';
      drawGlow(ctx,color,stop,-22,97,.6);
      ctx.fillStyle=color;
      ctx.beginPath();ctx.roundRect(stop-52,take.done?-11:-28,104,24,9);ctx.fill();
      if(!take.done){
        ctx.fillStyle='#ffffff';ctx.font='bold 23px sans-serif';ctx.textAlign='center';
        ctx.fillText('STOP',stop,-8);
      }
    }
    this.guest?.(ctx,'nova',1540,0,false,time,true);
    ctx.translate(1440,-68);
    ctx.strokeStyle='#8495b5';ctx.lineWidth=5;
    ctx.beginPath();ctx.moveTo(-29,68);ctx.lineTo(0,0);ctx.lineTo(29,68);ctx.stroke();
    ctx.fillStyle='#2c1a42';ctx.strokeStyle=purple;ctx.lineWidth=2;
    ctx.beginPath();ctx.roundRect(-26,-21,52,36,6);ctx.fill();ctx.stroke();
    orb(-25,-4,11,'#51eef8');orb(13,-11,5,take.done?'#65ffa6':'#ff5470');
    if(take.miss) {
      const y=-24+Math.sin(time*4)*6;
      orb(52,y,11,'#fef9dd');
      ctx.fillStyle='#153535'; ctx.beginPath(); ctx.arc(48,y,5,0,Math.PI*2); ctx.fill();
    }
    ctx.restore();
  }

  // ---------------------------------------------------------------- Behind

  scenery(ctx: Ctx, sim: GameSimulation, t: Tunnel, lag: number, bleed: number): void {
    this.sync();
    if (t.street) return this.street.back(ctx, sim, t, sim.time, bleed);
    if (t.slide) this.slide.far(ctx, t, sim.time, lag * .66, bleed);
    else {
      this.painting(ctx, t, sim.zoneIdx, lag * (1 - FAR), bleed);
      this.roof(ctx, t, sim.zoneIdx, bleed);
    }
    this.ground(ctx, t, sim.zoneIdx, bleed);
  }

  private painting(ctx: Ctx, t: Tunnel, zone: number, lag: number, bleed = 60): void {
    ctx.fillStyle = '#04080b';
    ctx.fillRect(-bleed, -60, W + 2 * bleed, H + 120);
    const tile = this.farTile(zone);
    if (!tile) return;
    const w = tile.width / BAKE;
    const h = tile.height / BAKE;
    const offset = t.gone * FAR + 60 + lag;
    for (let x = Math.floor((offset - bleed) / w) * w - offset; x < W + bleed; x += w) ctx.drawImage(tile, x, t.roof - 40, w, h);
  }

  /** The painting and its mirror image, side by side, washed in the light of the zone. */
  private farTile(zone: number): HTMLCanvasElement | null {
    const known = this.far.get(zone);
    if (known) return known;
    const crypt = zone === CRYPT, img = worldArt.image(crypt ? 'zone-crypt' : 'zone-tunnel');
    if (!img) return null;
    const h = SPAN + 80;
    const w = (img.width / img.height) * h;
    const [c, g] = makeCanvas(w * 2 * BAKE, h * BAKE);
    g.scale(BAKE, BAKE);
    g.drawImage(img, 0, 0, w + 0.5, h);
    g.save();
    g.translate(w * 2, 0);
    g.scale(-1, 1);
    g.drawImage(img, 0, 0, w, h);
    g.restore();
    if (crypt) {
      g.fillStyle = 'rgba(8,6,18,.42)';
      g.fillRect(0, 0, w * 2, h);
    } else if (zone > 0) {
      g.globalCompositeOperation = 'color';
      g.globalAlpha = 0.72;
      g.fillStyle = ZONES[zone].accent;
      g.fillRect(0, 0, w * 2, h);
      g.globalAlpha = 1;
      g.globalCompositeOperation = 'source-over';
    }
    const v = g.createLinearGradient(0, 0, 0, h);
    v.addColorStop(0, 'rgba(2,5,8,0.86)');
    v.addColorStop(0.3, 'rgba(2,5,8,0.18)');
    v.addColorStop(0.72, 'rgba(2,5,8,0.12)');
    v.addColorStop(1, 'rgba(2,5,8,0.9)');
    g.fillStyle = v;
    g.fillRect(0, 0, w * 2, h);
    if (this.far.size > 1) this.far.clear();
    this.far.set(zone, c);
    return c;
  }

  /** Timber that holds the roof, with a lamp on it and the way that is left. */
  private frames(ctx: Ctx, t: Tunnel, zone: number, time: number): void {
    const f = (this.frame ??= this.bakeFrame(SPAN));
    const w = f.width / BAKE;
    const h = f.height / BAKE;
    const first = floor((t.gone - 200) / FRAME);
    for (let i = first; i * FRAME - t.gone < W + 200; i++) {
      const x = i * FRAME + 235 - t.gone;
      if (x < -160) continue;
      ctx.drawImage(f, x - w / 2, t.roof - 6, w, h);
      if (i % 2 === 0) {
        const glow = flicker(time, i * 7);
        drawGlow(ctx, ZONES[zone].accent, x, t.roof + 62, 120, 0.16 + 0.08 * glow);
        drawGlow(ctx, '#ffd59a', x, t.roof + 62, 44, 0.4 + 0.16 * glow);
        drawStamp(ctx, 'pr_lantern', 34, x, t.roof + 58);
      } else {
        const left = round((t.exitX - x) / 26);
        if (left <= 0) continue;
        ctx.fillStyle = 'rgba(255,220,150,0.62)';
        ctx.font = `800 25px ${WORLD_FONT}`;
        ctx.textAlign = 'center';
        ctx.fillText(`${left} m`, x - 8, t.roof + 24);
        ctx.beginPath();
        ctx.moveTo(x + 28, t.roof + 9);
        ctx.lineTo(x + 39, t.roof + 16);
        ctx.lineTo(x + 28, t.roof + 23);
        ctx.fill();
      }
    }
  }

  private bakeFrame(span: number): HTMLCanvasElement {
    const w = 250;
    const [c, g] = makeCanvas(w * BAKE, (span + 14) * BAKE);
    g.scale(BAKE, BAKE);
    const beam = (x: number, y: number, bw: number, bh: number, up: boolean) => {
      const wood = up ? g.createLinearGradient(x, 0, x + bw, 0) : g.createLinearGradient(0, y, 0, y + bh);
      wood.addColorStop(0, '#5a4330');
      wood.addColorStop(0.35, '#3b2b1f');
      wood.addColorStop(1, '#17100b');
      g.fillStyle = wood;
      g.fillRect(x, y, bw, bh);
      g.strokeStyle = 'rgba(12,8,5,0.6)';
      g.lineWidth = 1;
      for (let i = 1; i < 4; i++) {
        g.beginPath();
        for (let k = 0; k <= 12; k++) {
          const along = k / 12;
          const off = (i / 4) * (up ? bw : bh) + sin(k * 1.7 + i * 2) * 1.6;
          if (up) g.lineTo(x + off, y + along * bh);
          else g.lineTo(x + along * bw, y + off);
        }
        g.stroke();
      }
      g.fillStyle = 'rgba(255,214,160,0.2)';
      if (up) g.fillRect(x, y, 1.4, bh);
      else g.fillRect(x, y, bw, 1.4);
    };
    g.globalAlpha = 0.94;
    // Slanting braces first, so the post and the beam lie on top of them.
    for (const s of [-1, 1]) {
      g.save();
      g.translate(w / 2 + s * 14, 96);
      g.rotate(s * 0.86);
      beam(-7, -92, 14, 96, true);
      g.restore();
    }
    beam(w / 2 - 13, 30, 26, span - 16, true);
    beam(6, 4, w - 12, 30, false);
    for (const [x, y] of [[w / 2 - 7, 18], [w / 2 + 7, 18], [26, 18], [w - 26, 18], [w / 2, 78], [w / 2, span - 40]]) {
      g.fillStyle = '#070b0e';
      g.beginPath();
      g.arc(x, y + 1, 3.6, 0, TAU);
      g.fill();
      g.fillStyle = '#8ea6b3';
      g.beginPath();
      g.arc(x, y, 2.6, 0, TAU);
      g.fill();
    }
    return c;
  }

  // ---------------------------------------------------------------- Rock

  /** A piece of rock from `from` to `to`, picked so that it moves with the ground. */
  private strip(ctx: Ctx, img: HTMLCanvasElement, gone: number, from: number, to: number, y: number): void {
    const w = img.width / BAKE;
    for (let x = from; x < to; ) {
      const at = (((x + gone) % w) + w) % w;
      const part = min(w - at, to - x);
      ctx.drawImage(img, at * BAKE, 0, part * BAKE, img.height, x, y, part + 0.4, img.height / BAKE);
      x += part;
    }
  }

  private roof(ctx: Ctx, t: Tunnel, zone: number, bleed = 60): void {
    const roof = this.slab(zone)[1];
    const h = roof.height / BAKE;
    this.strip(ctx, roof, t.gone, -bleed, W + bleed, t.roof - h);
    ctx.fillStyle = '#020406';
    ctx.fillRect(-bleed, -60, W + 2 * bleed, max(0, t.roof - h + 61));
  }

  /** What Vex runs on, with a gap wherever there is a hole. */
  ground(ctx: Ctx, t: { floor: number; gone: number; pits: readonly { x: number; w: number }[] }, zone: number, bleed = 60): void {
    this.sync();
    const [ground] = this.slab(zone);
    const h = ground.height / BAKE;
    const parts: [number, number][] = [];
    let from = -bleed;
    for (const pit of t.pits) {
      if (pit.x > W + bleed) break;
      if (pit.x > from) parts.push([from, pit.x]);
      from = max(from, pit.x + pit.w);
    }
    if (from < W + bleed) parts.push([from, W + bleed]);
    for (const [a, b] of parts) {
      this.strip(ctx, ground, t.gone, a, b, t.floor);
      ctx.fillStyle = '#020406';
      ctx.fillRect(a, t.floor + h - 1, b - a, max(0, H + 60 - t.floor - h));
      // The broken edge: light on top, dark down the side.
      for (const [x, s] of [[a, 1], [b, -1]] as const) {
        if (x < -40 || x > W + 40) continue;
        const side = ctx.createLinearGradient(x, 0, x + s * 26, 0);
        side.addColorStop(0, 'rgba(0,0,0,0.78)');
        side.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = side;
        ctx.fillRect(min(x, x + s * 26), t.floor + 5, 26, h);
        ctx.fillStyle = rgba(ZONES[zone].accent, 0.55);
        ctx.fillRect(x - (s > 0 ? 0 : 1.6), t.floor + 2, 1.6, 44);
      }
    }
  }

  /** The painting of the wall laid on its side, with a worn edge on it: once as ground, once as roof. */
  private slab(zone: number): [HTMLCanvasElement, HTMLCanvasElement] {
    const key = slabKey(zone);
    const known = this.slabs.get(key);
    if (known) return known;
    const img = worldArt.image(WALL_ART[zone]);
    const k = img ? ROW / img.width : 1;
    const full = img ? img.height * k * 1.35 : 640;
    const w = round(full - JOIN);
    const h = deep();
    const row = img ? this.row(img, w, full) : null;
    const [c, g] = makeCanvas(w * BAKE, h * BAKE);
    g.scale(BAKE, BAKE);
    g.fillStyle = '#1b2730';
    g.fillRect(0, 0, w, h);
    // Every row is moved sideways and every other one is turned, so the eye finds no pattern.
    for (let i = 0; row && i * (ROW - 1) < h; i++) {
      const off = (i * 0.37 * w) % w;
      g.save();
      g.translate(0, i * (ROW - 1) + (i % 2 ? ROW : 0));
      if (i % 2) g.scale(1, -1);
      g.drawImage(row, -off, 0, w, ROW);
      g.drawImage(row, w - off, 0, w, ROW);
      g.restore();
    }

    const [roof, r] = makeCanvas(w * BAKE, h * BAKE);
    r.translate(0, roof.height);
    r.scale(1, -1);
    r.drawImage(c, 0, 0);
    r.setTransform(BAKE, 0, 0, BAKE, 0, 0);
    const up = r.createLinearGradient(0, h, 0, max(0, h - ROW * 1.4));
    up.addColorStop(0, 'rgba(2,4,7,0.72)');
    up.addColorStop(0.18, 'rgba(2,4,7,0.12)');
    up.addColorStop(0.45, 'rgba(2,4,7,0.55)');
    up.addColorStop(1, '#020406');
    r.fillStyle = up;
    r.fillRect(0, 0, w, h);
    r.fillStyle = 'rgba(160,190,205,0.35)';
    r.fillRect(0, h - 1.6, w, 1.6);

    const down = g.createLinearGradient(0, 0, 0, h);
    down.addColorStop(0, 'rgba(2,4,7,0.04)');
    down.addColorStop(0.35, 'rgba(2,4,7,0.5)');
    down.addColorStop(1, '#020406');
    g.fillStyle = down;
    g.fillRect(0, 0, w, h);
    // The edge Vex runs on is worn bright, and small stones lie on it.
    const lip = g.createLinearGradient(0, 0, 0, 13);
    lip.addColorStop(0, 'rgba(226,240,246,0.62)');
    lip.addColorStop(0.24, 'rgba(150,176,190,0.36)');
    lip.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = lip;
    g.fillRect(0, 0, w, 13);
    g.fillStyle = rgba(ZONES[zone].accent, 0.6);
    g.fillRect(0, 0, w, 1.6);
    for (let i = 0; i < w / 15; i++) {
      const x = (i * 97.3) % w;
      const s = 1.6 + ((i * 53) % 10) * 0.32;
      g.fillStyle = i % 3 ? 'rgba(20,28,34,0.85)' : 'rgba(170,190,200,0.55)';
      g.beginPath();
      g.ellipse(x, 5 + ((i * 31) % 9), s * 1.5, s, 0, 0, TAU);
      g.fill();
    }
    const pair: [HTMLCanvasElement, HTMLCanvasElement] = [c, roof];
    if (this.slabs.size > 1) this.slabs.clear();
    this.slabs.set(key, pair);
    return pair;
  }

  /** One row of rock whose right end goes over into its left end. */
  private row(img: CanvasImageSource, w: number, full: number): HTMLCanvasElement {
    const [c, g] = makeCanvas(w * BAKE, ROW * BAKE);
    g.scale(BAKE, BAKE);
    const lay = (into: Ctx, x: number) => {
      into.save();
      into.translate(x, 0);
      into.rotate(-PI / 2);
      into.scale(-1, 1);
      into.drawImage(img, 0, 0, ROW, full);
      into.restore();
    };
    lay(g, 0);
    const [tail, q] = makeCanvas(JOIN * BAKE, ROW * BAKE);
    q.scale(BAKE, BAKE);
    lay(q, -w);
    q.globalCompositeOperation = 'destination-in';
    const fade = q.createLinearGradient(0, 0, JOIN, 0);
    fade.addColorStop(0, '#000');
    fade.addColorStop(1, 'transparent');
    q.fillStyle = fade;
    q.fillRect(0, 0, JOIN, ROW);
    g.drawImage(tail, 0, 0, JOIN, ROW);
    return c;
  }

  private pit(ctx: Ctx, t: Tunnel, pit: Pit, time: number): void {
    const top = t.floor + POOL;
    const [a, b] = DEPTHS[pit.kind];
    const back = ctx.createLinearGradient(0, t.floor - 4, 0, top + 30);
    back.addColorStop(0, 'rgba(2,5,8,0)');
    back.addColorStop(1, 'rgba(2,5,8,0.92)');
    ctx.fillStyle = back;
    ctx.fillRect(pit.x, t.floor - 4, pit.w, POOL + 20);
    if (pit.kind !== 'spikes') {
      for (let i = 0; i < pit.w / 190; i++) {
        drawGlow(ctx, SHEEN[pit.kind], pit.x + 95 + i * 190, top - 10, 170, 0.34 + 0.08 * sin(time * 2 + i), 96);
      }
    }
    const fill = ctx.createLinearGradient(0, top, 0, top + (UPRIGHT ? 420 : 170));
    fill.addColorStop(0, a);
    fill.addColorStop(1, b);
    ctx.fillStyle = fill;
    ctx.fillRect(pit.x, top + 5, pit.w, H + 60 - top);
    // The surface is the same as on a ledge, only longer.
    let pool = this.pools.get(pit);
    if (!pool) {
      pool = { w: pit.w, h: 0, patch: { kind: pit.kind, rx: 0, w: pit.w, rest: 0, out: 1, t: pit.w } } as Platform;
      this.pools.set(pit, pool);
    }
    ctx.save();
    ctx.translate(pit.x + pit.w / 2, top);
    this.patches.draw(ctx, pool, pit.w / 2, 0, time);
    ctx.restore();
  }

  // ---------------------------------------------------------------- The end

  private ending(ctx: Ctx, t: Tunnel, zone: number, vexX: number, time: number): void {
    if (t.exitX > W + 260) return;
    this.end(ctx, t, zone);
    const y = t.floor + 3;
    const open = rewardReady(t);
    drawGlow(ctx, open ? '#ffd59a' : '#ff5a5a', t.exitX, y - 70, 130, 0.36 + 0.08 * sin(time * 3));
    drawStanding(ctx, 'sd_door', DOOR, t.exitX, y);
    if (open) this.arrow(ctx, t.exitX, y - DOOR - 16, time);
    else if (!t.prize.taken && vexX > t.prize.x + 45) {
      drawSign(ctx, tr`← Hämta belöningen`, '#ffdb74', min(W - 130, t.exitX - 40), y - DOOR - 26, UPRIGHT ? 23 : 19);
      this.arrow(ctx, t.prize.x, y - 116, time);
    }

    const z = t.prize;
    if (!z.id) return;
    const tubeX = z.x + 112;
    const who = t.door.step?.who;
    if (who) this.waiting(ctx, who, z, tubeX, y, vexX, time);
    drawGlow(ctx, '#7dffb0', tubeX, y - 120, 70, 0.3 + (z.taken && z.t > 1 ? 0.5 * max(0, 1 - (z.t - 1) / 0.8) : 0));
    drawStanding(ctx, 'sd_tube', 150, tubeX, y);
    // A block of rock with a light on it.
    ctx.fillStyle = '#0c151b';
    ctx.beginPath();
    ctx.roundRect(z.x - 34, y - 20, 68, 20, 5);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,217,122,0.7)';
    ctx.fillRect(z.x - 30, y - 20, 60, 2);
    const art = z.id as WorldPicture;
    if (!z.taken) {
      const bob = sin(time * 2.6) * 5;
      const at = t.floor - 70 + bob;
      ctx.save();
      ctx.translate(z.x, at);
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 10; i++) {
        ctx.rotate(TAU / 10 + time * 0.012);
        const ray = ctx.createLinearGradient(0, 0, 0, -96);
        ray.addColorStop(0, 'rgba(255,217,122,0.34)');
        ray.addColorStop(1, 'rgba(255,217,122,0)');
        ctx.fillStyle = ray;
        ctx.beginPath();
        ctx.moveTo(-3, 0);
        ctx.lineTo(-13, -96);
        ctx.lineTo(13, -96);
        ctx.lineTo(3, 0);
        ctx.fill();
      }
      ctx.restore();
      drawGlow(ctx, '#ffd97a', z.x, at, 72, 0.6);
      drawStamp(ctx, art, 74, z.x, at);
      return;
    }
    if (z.t > 1.05) return;
    // Up in a circle, and away into the tube.
    const k = min(1, z.t / 1.05);
    const e = k * k * (3 - 2 * k);
    const x = z.x + (tubeX - z.x) * e;
    const up = t.floor - 110 - sin(e * PI) * 120 + e * 6;
    drawGlow(ctx, '#ffd97a', x, up, 60 * (1 - e * 0.5), 0.7);
    ctx.save();
    ctx.translate(x, up);
    ctx.rotate(e * TAU);
    ctx.scale(1 - e * 0.72, 1 - e * 0.72);
    drawStamp(ctx, art, 74, 0, 0);
    ctx.restore();
  }

  /** Whoever Vex came for: waves until found, then follows what was found up the tube. */
  private waiting(ctx: Ctx, who: Speaker, z: Prize, tubeX: number, y: number, vexX: number, time: number): void {
    const k = z.taken ? max(0, min(1, (z.t - LEAVES) / 0.55)) : 0;
    if (k >= 1 || !this.guest) return;
    const e = k * k;
    ctx.save();
    ctx.translate(tubeX + 74 * (1 - e), y - 128 * e);
    ctx.scale(1 - e * 0.8, 1 + sin(k * PI) * 0.5 - e * 0.8);
    if (!z.taken) ctx.translate(0, -abs(sin(time * 4.4)) * 7);
    this.guest(ctx, who, 0, 0, vexX > tubeX + 74, time, !z.taken);
    ctx.restore();
  }

  /** Rock from the roof to the ground, where nobody has dug any further. */
  private end(ctx: Ctx, t: Tunnel, zone: number): void {
    const x = t.exitX + END_WALL;
    if (x > W + 40) return;
    const h = t.floor - t.roof;
    const img = worldArt.image(WALL_ART[zone]);
    if (img) {
      const w = (img.width / img.height) * h * 1.7;
      for (let at = x; at < W + 60; at += w - 1) ctx.drawImage(img, 0, img.height * 0.2, img.width, img.height / 1.7, at, t.roof, w, h);
    } else {
      ctx.fillStyle = '#1b2730';
      ctx.fillRect(x, t.roof, W + 60 - x, h);
    }
    const dark = ctx.createLinearGradient(x, 0, x + 260, 0);
    dark.addColorStop(0, 'rgba(2,4,7,0.1)');
    dark.addColorStop(1, 'rgba(2,4,7,0.94)');
    ctx.fillStyle = dark;
    ctx.fillRect(x, t.roof, max(0, W + 60 - x), h);
    const edge = ctx.createLinearGradient(x - 16, 0, x, 0);
    edge.addColorStop(0, 'rgba(0,0,0,0)');
    edge.addColorStop(1, 'rgba(0,0,0,0.6)');
    ctx.fillStyle = edge;
    ctx.fillRect(x - 16, t.roof, 16, h);
    ctx.fillStyle = 'rgba(190,214,226,0.4)';
    ctx.fillRect(x, t.roof, 1.8, h);
  }

  private arrow(ctx: Ctx, x: number, y: number, time: number): void {
    const bob = sin(time * 4.4) * 4;
    ctx.fillStyle = '#ffd97a';
    ctx.strokeStyle = 'rgba(4,8,11,0.88)';
    ctx.lineWidth = 5;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(x - 15, y - 12 + bob);
    ctx.lineTo(x + 15, y - 12 + bob);
    ctx.lineTo(x, y + 5 + bob);
    ctx.closePath();
    ctx.stroke();
    ctx.fill();
  }

  // ---------------------------------------------------------------- The saws behind

  saws(ctx: Ctx, t: Tunnel, px: number, time: number): void {
    if (t.saw < -110) return;
    const x = t.saw;
    const danger = max(0, 1 - (px - x) / 190);
    const dark = ctx.createLinearGradient(x - 50, 0, x + 150, 0);
    dark.addColorStop(0, 'rgba(2,4,6,0.94)');
    dark.addColorStop(1, 'rgba(2,4,6,0)');
    ctx.fillStyle = dark;
    ctx.fillRect(-60, t.roof, x + 210, t.floor - t.roof);
    drawGlow(ctx, '#ff3358', x - 6, (t.floor + t.roof) / 2, 130, 0.36 + danger * 0.5, 230);
    ctx.fillStyle = '#0a0f13';
    ctx.fillRect(-60, t.roof, max(0, x + 26), t.floor - t.roof);
    ctx.fillStyle = '#4d6472';
    ctx.fillRect(x - 36, t.roof, 3, t.floor - t.roof);
    const pump = sin(time * 8.5) * 3.5;
    const n = 4;
    const step = (t.floor - t.roof) / n;
    for (let i = 0; i < n; i++) {
      const y = t.roof + (i + 0.5) * step;
      ctx.save();
      ctx.translate(x - 38 + (i % 2 ? pump : -pump), y);
      ctx.rotate(time * (i % 2 ? 9 : -9) + i);
      if (!drawStamp(ctx, 'saw_blade', 98, 0, 0)) {
        ctx.fillStyle = '#93a5b3';
        ctx.beginPath();
        ctx.arc(0, 0, 46, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
      if (Math.random() < 0.2) drawGlow(ctx, '#ffd27a', x + 4, y + cos(time * 20 + i) * 30, 12, 0.8);
    }
  }

  // ---------------------------------------------------------------- The door in the shaft

  doors(ctx: Ctx, list: readonly Door[], near: Door | null, time: number): void {
    for (const d of list) {
      const y = d.floor.y;
      if (y < -40 || y > H + 220) continue;
      const x = doorX(d);
      const gold = !!d.item && !d.used;
      const col = d.scene ? scenes[d.scene].color : d.film!==undefined ? '#d790ff' : gold ? '#ffd97a' : '#ffb35c';
      drawGlow(ctx, '#000000', x, y + 2, 80, 0.8, 10);
      drawGlow(ctx, col, x, y - 66, gold ? 150 : 110, d.used ? 0.12 : 0.34 + 0.1 * sin(time * 3));
      drawStanding(ctx, 'sd_door', DOOR * 0.86, x, y + 3);
      if (d.used) {
        // Boarded up: nothing left in there.
        ctx.save();
        ctx.translate(x, y - 48);
        for (const a of [-0.32, 0.28]) {
          ctx.save();
          ctx.rotate(a);
          ctx.fillStyle = '#17100b';
          ctx.fillRect(-46, -6, 92, 15);
          ctx.fillStyle = '#6b5039';
          ctx.fillRect(-46, -8, 92, 13);
          ctx.fillStyle = 'rgba(255,220,170,0.35)';
          ctx.fillRect(-46, -8, 92, 1.6);
          ctx.restore();
        }
        ctx.restore();
        continue;
      }
      // Light from inside pulses towards whoever stands in front of it.
      for (let i = 0; i < 3; i++) {
        const k = (time * 0.7 + i / 3) % 1;
        drawGlow(ctx, col, x, y - 44, 16 + k * 40, (1 - k) * 0.42, 24 + k * 46);
      }
      const bob = sin(time * 3) * 2;
      this.wayIn(ctx, d, x, col, time);
      if (d.scene) {
        ctx.save();ctx.translate(x,y-72+bob);
        ctx.beginPath();
        for (let k=0;k<10;k++){
          const a=k*PI/5-PI/2,r=k%2?11:25;
          ctx.lineTo(cos(a)*r,sin(a)*r);
        }
        ctx.closePath();ctx.fillStyle=col;ctx.fill();ctx.strokeStyle='#182038';ctx.lineWidth=3;ctx.stroke();
        ctx.restore();
      }
      if (gold) drawStamp(ctx, d.item as WorldPicture, 42, x, y - 60 + bob * 1.6);
      // The button on the screen says the same thing.
      if (d === near) continue;
      ctx.font = `800 21px ${WORLD_FONT}`;
      const half = ctx.measureText(d.name).width / 2 + 8;
      const tx = max(SHAFT_L + half + 6, min(SHAFT_R - half - 6, x));
      ctx.textAlign = 'center';
      ctx.lineJoin = 'round';
      ctx.lineWidth = 6;
      ctx.strokeStyle = 'rgba(4,8,11,0.9)';
      ctx.strokeText(d.name, tx, y - DOOR * 0.86 - 10 + bob);
      ctx.fillStyle = d.scene ? col : d.film!==undefined ? '#efc3ff' : gold ? '#ffe7ad' : '#ffd9a8';
      ctx.fillText(d.name, tx, y - DOOR * 0.86 - 10 + bob);
    }
  }

  /** Light runs along the ledge towards the opening. */
  private wayIn(ctx: Ctx, d: Door, x: number, col: string, time: number): void {
    const from = d.side < 0 ? d.floor.x + d.floor.w - 26 : d.floor.x + 26;
    const n = Math.floor((abs(x - from) - 60) / 34);
    ctx.save();
    ctx.lineWidth = 4.5;
    ctx.lineCap = ctx.lineJoin = 'round';
    ctx.strokeStyle = col;
    for (let i = 0; i < n; i++) {
      const on = max(0, sin(time * 5.4 - i * 0.75));
      ctx.globalAlpha = 0.16 + 0.84 * on ** 3;
      const cx = from + d.side * i * 34;
      const cy = d.floor.y - 13;
      ctx.beginPath();
      ctx.moveTo(cx - d.side * 5, cy - 8);
      ctx.lineTo(cx + d.side * 4, cy);
      ctx.lineTo(cx - d.side * 5, cy + 8);
      ctx.stroke();
    }
    ctx.restore();
  }

  // ---------------------------------------------------------------- From one place to the other

  /** Everything around Vex goes dark and opens again. */
  blink(ctx: Ctx, sim: GameSimulation, x: number, y: number, gel: GelPalette, edge = 0): void {
    const g = sim.passage;
    if (!g) return;
    const k = g.t < BLINK.shut ? g.t / BLINK.shut : 1 - (g.t - BLINK.shut) / BLINK.open;
    const e = min(1, max(0, k));
    const far = Math.hypot(W, H);
    const r = far * (1 - e) ** 2;
    ctx.fillStyle = '#03070a';
    ctx.beginPath();
    ctx.rect(-80 - edge, -80, W + 160 + edge * 2, H + 160);
    if (r > 1) {
      // A wobbling hole, like something soft closing.
      for (let i = 0; i <= 40; i++) {
        const a = -(i / 40) * TAU;
        const wob = r * (1 + sin(a * 5 + g.t * 14) * 0.05 * e);
        ctx.lineTo(x + cos(a) * wob, y + sin(a) * wob);
      }
    }
    ctx.fill('evenodd');
    if (r > 6 && r < far * 0.9) {
      ctx.strokeStyle = gel.hi;
      ctx.lineWidth = 7 * e + 1;
      ctx.beginPath();
      for (let i = 0; i <= 40; i++) {
        const a = -(i / 40) * TAU;
        const wob = r * (1 + sin(a * 5 + g.t * 14) * 0.05 * e);
        ctx.lineTo(x + cos(a) * wob, y + sin(a) * wob);
      }
      ctx.stroke();
    }
  }
}
