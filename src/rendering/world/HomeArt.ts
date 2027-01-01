import { drawPuppet } from './Puppet';
import { nightOpen, nightShift, greeted, shadowIndex } from '../../rpg/NightShift';
import { spirit } from '../Spirits';
import { spiritColors } from '../../game/dive/GhostTrain';
import { waitingRoom } from './WaitingRoom';
import { hasVisitor } from '../../rpg/Profile';
import { keepsakes } from './Keepsakes';
import { assemble, reflection } from './ConstructionArt';
import { hasRoof, installed, power, signHeight } from '../../game/home/Construction';
import { H, UPRIGHT, W } from '../../core/Constants';
import type { GameSimulation } from '../../game/GameSimulation';
import type { Home } from '../../game/home/Home';
import { BOARD_X, CAGE, CRATE_X, DAILY_X, House, HOUSES, LAMPS, LEDGES, LENGTH, LIFT_W, LIFT_X, PEOPLE_AT, PIT, TALL } from '../../game/home/Layout';
import { tr } from '../../i18n';
import { packable, packedNow, packRoom, PACKS } from '../../rpg/Pack';
import { saveStore } from '../../rpg/SaveStore';
import { BUILDING_MAX_LEVEL, buildingDef, BuildingId } from '../../rpg/Settlement';
import { PEOPLE, Speaker } from '../../rpg/catalog/Story';
import { houseOpen, isHome } from '../../rpg/Story';
import type { Platform } from '../../world/Entities';
import { drawGlow, flicker, rgba } from '../GlowSprites';
import { SlimeActor } from '../SlimeActor';
import { CHESTS } from './PropArt';
import { WALL_ART } from './ShaftArt';
import type { TunnelArt } from './TunnelArt';
import { BAKE, drawSign, drawStamp, drawStanding, makeCanvas, rrect, worldArt, type WorldPicture } from './WorldArt';

type Ctx = CanvasRenderingContext2D;
const { sin, min, max, PI, abs } = Math;
const TAU = PI * 2;

export const HOUSE_ART: Record<BuildingId, WorldPicture> = {
  clinic: 'hs_clinic', forge: 'hs_forge', genelab: 'hs_genelab', pods: 'hs_pods', mast: 'hs_radio', refinery: 'hs_refinery', vault: 'hs_vault',
};
const BODY: Partial<Record<Speaker, WorldPicture>> = { kaelen: 'nb_kaelen', ripper: 'nb_ripper', smith: 'nb_smith', radio: 'nb_radio', engineer: 'nb_engineer' };

/** Share of the ground's speed the far cavern moves at. */
const FAR = 0.2;
const TOWER = 460;
/** Lines of a remark, measured once. */
interface Bubble {
  text: string;
  size: number;
  lines: string[];
  w: number;
}

/** Randen: the cavern behind it, the houses in their different states, and the people who live there. */
export class HomeArt {
  private sky: HTMLCanvasElement | null = null;
  private skyFor = '';
  private bubble: Bubble | null = null;
  private nova: SlimeActor | null = null;

  constructor(private tunnel: TunnelArt) {}

  /** Everything behind what moves. */
  back(ctx: Ctx, sim: GameSimulation, h: Home, time: number, lagX: number): void {
    this.cavern(ctx, h, time, lagX * (1 - FAR));
    this.cliffs(ctx, h);
    this.cables(ctx, h, 0);
    this.tower(ctx, h, time);
    for (const o of HOUSES) if (abs(h.left + o.x - W / 2) < W / 2 + o.size * 0.6) this.house(ctx, h, o, time);
    this.board(ctx, h, time);
    this.crate(ctx, h, time);
    this.daily(ctx, h, time);
    this.hole(ctx, h, time);
    if (h.lift) this.lift(ctx, h, h.lift, time);
    this.tunnel.ground(ctx, { floor: h.floor, gone: -h.left, pits: [{ x: h.left + PIT.x, w: PIT.w }] }, 0);
    for (const o of HOUSES) {
      const x = h.left + o.x;
      if (abs(x - W / 2) > W / 2 + o.size * .6 || (!hasRoof(o.id, h.built) && h.built?.id !== o.id)) continue;
      const art = worldArt.stamp(HOUSE_ART[o.id], o.size);
      if (art) reflection(ctx, art, x, h.floor, time, buildingDef(o.id).color, o.id, h.built);
    }
    keepsakes(ctx, sim, h, time);
    this.people(ctx, sim, h, time);
  }

  // ---------------------------------------------------------------- Far away

  private cables(ctx: Ctx, h: Home, bleed: number): void {
    // The walkways are independent of future buildings. Hang them from the cavern.
    for (const [mid, up, wide] of LEDGES) {
      const px = h.left + mid;
      if (px < -wide - bleed || px > W + wide + bleed) continue;
      for (let side = -1; side <= 1; side += 2) {
        const x = px + side * (wide / 2 - 12);
        const y = h.floor - up;
        ctx.fillStyle = '#0c141bc4';
        ctx.fillRect(x - 1.8, -60, 3.6, y + 60);
        ctx.fillStyle = '#83919466';
        ctx.fillRect(x - 1.8, -60, 1, y + 60);
        ctx.fillStyle = '#6f5135';
        ctx.fillRect(x - 4, y - 10, 8, 11);
        ctx.fillStyle = '#c99c62';
        ctx.fillRect(x - 4, y - 9, 8, 2);
      }
    }
    this.wires(ctx, h, bleed);
  }

  scenery(ctx: Ctx, h: Home, time: number, lag: number, bleed: number, side: number): void {
    this.cavern(ctx, h, time, lag * (1 - FAR), bleed);
    this.cliffs(ctx, h, bleed);
    this.cables(ctx, h, bleed);
    for (const o of HOUSES) {
      const x = h.left + o.x - (side ? W : 0);
      if (abs(x) < bleed + o.size * .6) this.house(ctx, h, o, time, false);
    }
    this.tunnel.ground(ctx, { floor: h.floor, gone: -h.left, pits: [{ x: h.left + PIT.x, w: PIT.w }] }, 0, bleed);
  }

  private cavern(ctx: Ctx, h: Home, time: number, lag: number, bleed = 60): void {
    ctx.fillStyle = '#04080d';
    ctx.fillRect(-bleed, -60, W + 2 * bleed, H + 120);
    const tile = this.skyTile(h.floor);
    if (tile) {
      const w = tile.width;
      const at = h.left * FAR - lag - 80;
      // Every other copy is turned around, so the edges always meet.
      for (let i = Math.floor((-bleed - at) / w); at + i * w < W + bleed; i++) {
        const x = at + i * w;
        if (x + w < -bleed) continue;
        ctx.save();
        ctx.translate(i % 2 ? x + w : x, -60);
        if (i % 2) ctx.scale(-1, 1);
        ctx.drawImage(tile, 0, 0, w + 0.5, tile.height);
        ctx.restore();
      }
    }
    // Mist that rises out of the shaft and drifts between the houses.
    for (let i = 0; i < 6; i++) {
      const x = ((i * 337 + time * (9 + i * 2) + h.left * 0.6) % (W + 700)) - 350;
      drawGlow(ctx, i % 2 ? '#1c5c57' : '#1a4a66', x < -350 ? x + W + 700 : x, h.floor - 40 - (i % 3) * 46, 330, 0.3, 84);
    }
  }

  private skyTile(floor: number): HTMLCanvasElement | null {
    const key = `${floor}|${worldArt.revision}`;
    if (this.sky && this.skyFor === key) return this.sky;
    const img = worldArt.image('zone-surface');
    if (!img) return null;
    this.skyFor = key;
    const h = floor + 150;
    const w = Math.round((img.width / img.height) * h * (UPRIGHT ? 0.8 : 1));
    const [c, g] = makeCanvas(w, h);
    g.drawImage(img, 0, 0, w, h);
    const v = g.createLinearGradient(0, 0, 0, h);
    v.addColorStop(0, 'rgba(3,6,10,0.72)');
    v.addColorStop(0.3, 'rgba(3,6,10,0.1)');
    v.addColorStop(0.7, 'rgba(3,6,10,0.16)');
    v.addColorStop(1, 'rgba(3,6,10,0.9)');
    g.fillStyle = v;
    g.fillRect(0, 0, w, h);
    return (this.sky = c);
  }

  /** Bare rock where the ledge ends. */
  private cliffs(ctx: Ctx, h: Home, bleed = 60): void {
    const img = worldArt.image(WALL_ART[0]);
    for (const [x, s] of [[h.left + 34, -1], [h.left + LENGTH - 34, 1]] as const) {
      if (s < 0 ? x < -bleed : x > W + bleed) continue;
      const out = s < 0 ? x + bleed : W + bleed - x;
      ctx.save();
      ctx.beginPath();
      ctx.rect(s < 0 ? -bleed : x, -60, out, h.floor + 70);
      ctx.clip();
      if (img) {
        const w = 420;
        const tall = (img.height / img.width) * w;
        for (let y = -60; y < h.floor; y += tall - 1) ctx.drawImage(img, s < 0 ? x - w : x, y, w, tall);
      }
      const dark = ctx.createLinearGradient(x, 0, x + s * 220, 0);
      dark.addColorStop(0, 'rgba(2,4,7,0.3)');
      dark.addColorStop(1, 'rgba(2,4,7,0.96)');
      ctx.fillStyle = dark;
      ctx.fillRect(s < 0 ? -bleed : x, -60, out, h.floor + 70);
      ctx.restore();
      ctx.fillStyle = 'rgba(170,200,214,0.3)';
      ctx.fillRect(s < 0 ? x - 1.6 : x, -60, 1.6, h.floor + 60);
    }
  }

  // ---------------------------------------------------------------- The village

  /** Wires with bulbs from lamp to lamp, all the way across. */
  private wires(ctx: Ctx, h: Home, bleed: number): void {
    const at = (i: number): [number, number] => {
      if (i < 0) return [h.left + 20, h.floor - 420];
      if (i >= LAMPS.length) return [h.left + LENGTH - 20, h.floor - 420];
      return [h.left + LAMPS[i].x, h.floor - LAMPS[i].up];
    };
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = '#0a1218';
    for (let i = -1; i < LAMPS.length; i++) {
      const [ax, ay] = at(i);
      const [bx, by] = at(i + 1);
      if (bx < -40 - bleed || ax > W + 40 + bleed) continue;
      const mx = (ax + bx) / 2;
      const my = max(ay, by) + 46;
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.quadraticCurveTo(mx, my, bx, by);
      ctx.stroke();
      const n = Math.round((bx - ax) / 44);
      for (let k = 1; k < n; k++) {
        const t = k / n;
        const x = (1 - t) ** 2 * ax + 2 * t * (1 - t) * mx + t * t * bx;
        const y = (1 - t) ** 2 * ay + 2 * t * (1 - t) * my + t * t * by + 5;
        const col = (k + i) % 3 === 0 ? '#7dffc6' : (k + i) % 3 === 1 ? '#ffd59a' : '#8fe3ff';
        drawGlow(ctx, col, x, y, 13, 0.62);
        ctx.fillStyle = '#fff6e4';
        ctx.fillRect(x - 1.6, y - 2, 3.2, 4.6);
      }
    }
  }

  private tower(ctx: Ctx, h: Home, time: number): void {
    const x = h.left + PIT.x + PIT.w / 2;
    if (x < -320 || x > W + 320) return;
    drawGlow(ctx, '#2ef79f', x, h.floor - 60, 260, 0.34 + 0.05 * sin(time * 1.3), 220);
    this.standing(ctx, 'hs_tower', TOWER, x, h.floor + 7);
    if (saveStore.data.bestDepth >= 7500) {
      ctx.save();
      ctx.translate(x, h.floor - TOWER * 0.86);
      const turn = sin(time * 0.74);
      ctx.scale(turn, 1);
      const beam = ctx.createLinearGradient(0,0,500,0);
      beam.addColorStop(0,'rgba(255,244,183,.55)');
      beam.addColorStop(.38,'rgba(139,255,219,.19)');
      beam.addColorStop(1,'rgba(121,247,233,0)');
      ctx.fillStyle=beam;
      ctx.beginPath();
      ctx.moveTo(0,-6); ctx.lineTo(500,-60); ctx.lineTo(500,162); ctx.lineTo(0,6);
      ctx.fill();
      ctx.restore();
      const y=h.floor - TOWER * 0.86;
      drawGlow(ctx,'#72ffde',x,y,115,0.64-0.25*turn*turn);
      drawGlow(ctx,'#fffebe',x,y,32,1);
      ctx.fillStyle='#feffdd';
      ctx.beginPath();
      ctx.arc(x,y,6,0,Math.PI*2); ctx.fill();
    }
    drawGlow(ctx, '#ffb35c', x, h.floor - TOWER * 0.86, 90, 0.2 + 0.12 * flicker(time, 3));
  }

  /** The cage Vex rides in, on a rope from the wheel at the top of the tower. */
  private lift(ctx: Ctx, h: Home, deck: Platform, time: number): void {
    const x = h.left + LIFT_X;
    if (abs(x - W / 2) > W / 2 + LIFT_W) return;
    const y = deck.y;
    const sway = h.ride ? sin(time * 31) * min(1.6, h.ride.v * 0.01) : 0;
    ctx.strokeStyle = '#0b1115';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(h.left + PIT.x + PIT.w / 2 + 34, h.floor - TOWER * 0.86);
    ctx.lineTo(x + sway, y - CAGE + 18);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(190,170,130,0.5)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    const near = h.near?.kind === 'lift';
    drawGlow(ctx, '#ffc875', x, y - CAGE * 0.62, 92, 0.34 + 0.1 * flicker(time, 11) + (near ? 0.16 : 0));
    this.standing(ctx, 'hs_lift', CAGE, x + sway, y + 13);
    // Close to something its sign turns into a button, see `HomeHud`.
    if (!h.ride && !near) drawSign(ctx, tr`Hissen`, '#ffd59a', x, y - CAGE - 6, UPRIGHT ? 27 : 20);
  }

  private house(ctx: Ctx, h: Home, o: House, time: number, signs = true): void {
    const def = buildingDef(o.id);
    const level = saveStore.getBuildingLevel(o.id);
    const open = houseOpen(o.id);
    const lit = power(o.id, h.built);
    const x = h.left + o.x;
    const y = h.floor + 5;
    const id = HOUSE_ART[o.id];
    drawGlow(ctx, '#000000', x, y, o.size * 0.56, 0.85, 14);

    const work = h.built?.id === o.id ? h.built : null;
    const stamp = worldArt.stamp(id, o.size);
    if (stamp) {
      const w = stamp.width / BAKE;
      const tall = stamp.height / BAKE;
      if (lit) {
        drawGlow(ctx, def.color, x, y - tall * .36, o.size * .72, (.2 + lit * .05 + .05 * flicker(time, o.x)) * min(lit, 1), tall * .5);
        // Raking light from the shaft casts the outline towards the outside of town.
        ctx.save();
        ctx.translate(x, y);
        ctx.transform(1, 0, o.x < PIT.x ? .16 : -.16, .86, 0, 0);
        ctx.globalAlpha *= .52 * min(lit, 1);
        ctx.drawImage(worldArt.stamp(id, o.size, '#02070c')!, -w / 2, -tall, w, tall);
        ctx.restore();
      }
      ctx.save();
      ctx.translate(x, y);
      assemble(ctx, o, stamp, id, work, open ? def.color : '#86969d', time);
      ctx.restore();
      if (lit) this.extras(ctx, o, level, x, y, w, tall, def.color, time, installed(o.id, 2, work), installed(o.id, 3, work));
    }
    if (!signs || (work && work.t < work.duration)) return;

    // Name and level over the roof, so nobody has to guess what it is.
    const near = h.near?.kind === 'house' && h.near.id === o.id;
    const sy = y - signHeight(o, h.built);
    const size = UPRIGHT ? 27 : 20;
    if (!near) drawSign(ctx, def.name, open ? def.color : '#8da2ab', x, sy, size);
    if (!open) this.lock(ctx, x, sy + size * 0.95, size * 0.42);
    else for (let i = 0; i < BUILDING_MAX_LEVEL; i++) {
      const px = x + (i - 1) * size * 0.72;
      ctx.fillStyle = 'rgba(4,8,11,0.88)';
      rrect(ctx, px - size * 0.29, sy + size * 0.42, size * 0.58, size * 0.38, 3);
      ctx.fill();
      ctx.fillStyle = i < level ? def.color : 'rgba(150,175,185,0.3)';
      rrect(ctx, px - size * 0.22, sy + size * 0.49, size * 0.44, size * 0.24, 2);
      ctx.fill();
      const part = i === level ? saveStore.getBuildingDone(o.id) : 0;
      if (!part) continue;
      ctx.fillStyle = '#ffcb52';
      ctx.fillRect(px - size * 0.22, sy + size * 0.49, size * 0.44 * part, size * 0.24);
    }
  }

  private lock(ctx: Ctx, x: number, y: number, s: number): void {
    ctx.lineWidth = s * 0.34;
    ctx.strokeStyle = '#8da2ab';
    ctx.beginPath();
    ctx.arc(x, y - s * 0.2, s * 0.5, PI, 0);
    ctx.stroke();
    ctx.fillStyle = '#8da2ab';
    rrect(ctx, x - s * 0.8, y - s * 0.2, s * 1.6, s * 1.2, s * 0.25);
    ctx.fill();
    ctx.fillStyle = '#0a1218';
    ctx.fillRect(x - s * 0.13, y + s * 0.15, s * 0.26, s * 0.5);
  }

  /** What the second and the third level add: a garland along the front, then pennants in the wind. */
  private extras(ctx: Ctx, o: House, level: number, x: number, y: number, w: number, tall: number, color: string, time: number, wiring: number, flags: number): void {
    if (o.id === 'forge' || o.id === 'refinery') {
      const from = o.id === 'forge' ? w * 0.26 : -w * 0.1;
      for (let i = 0; i < 4 + level; i++) {
        const k = (time * 0.16 + i / (4 + level)) % 1;
        drawGlow(ctx, '#5b6872', x + from + sin(k * 5 + i) * 10 + k * 26, y - tall - 6 - k * 130, 16 + k * 40, (1 - k) * 0.34);
      }
    }
    const mount = o.id === 'mast' ? .43 : o.id === 'forge' ? .59 : o.id === 'refinery' ? .52 : o.id === 'genelab' ? .65 : .94;
    const cable = tall * (o.id === 'mast' ? .36 : o.id === 'forge' || o.id === 'refinery' ? .45 : .56);
    if (wiring > 0) {
      const n = 9;
      ctx.strokeStyle = '#0c141b';
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let i = 0; i <= 20; i++) {
        const k = wiring * i / 20;
        ctx.lineTo(x + (k - .5) * w * .82, y - cable + sin(k * PI) * 12);
      }
      ctx.stroke();
      for (let i = 0; i < n; i++) {
        const t = i / (n - 1);
        if (t > wiring) break;
        const px = x + (t - 0.5) * w * 0.82;
        const py = y - cable + sin(t * PI) * 12;
        const on = 0.45 + 0.55 * max(0, sin(time * 2.6 - i * 0.7));
        drawGlow(ctx, color, px, py, 14, 0.75 * on);
        ctx.fillStyle = rgba('#ffffff', 0.5 + on * 0.5);
        ctx.beginPath();
        ctx.arc(px, py, 2.4, 0, TAU);
        ctx.fill();
      }
    }
    if (!flags) return;
    for (const s of [-1, 1]) {
      const px = x + s * w * (o.id === 'refinery' ? .25 : .34);
      const rise = min(1, max(0, flags * 2 - (s > 0 ? 1 : 0)));
      if (!rise) continue;
      const base = y - tall * mount + 10;
      const top = base + 22 - rise * 68;
      ctx.strokeStyle = '#6e8591';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(px, base);
      ctx.lineTo(px, top - 22);
      ctx.stroke();
      ctx.fillStyle = '#28333a';
      ctx.fillRect(px - 6, base - 4, 12, 9);
      ctx.fillStyle = '#d5b277';
      ctx.fillRect(px - 4, base - 3, 8, 2);
      if (rise < .68) continue;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(px, top - 22);
      for (let i = 1; i <= 6; i++) ctx.lineTo(px + i * 8, top - 22 + i * 1.7 + sin(time * 5 - i * 0.8 + s) * i * 0.7);
      for (let i = 6; i >= 0; i--) ctx.lineTo(px + i * 8, top + 4 - i * 1.7 + sin(time * 5 - i * 0.8 + s) * i * 0.7);
      ctx.fill();
    }
  }

  /** Notes about work to do, on two posts. */
  private board(ctx: Ctx, h: Home, time: number): void {
    const x = h.left + BOARD_X;
    if (x < -90 || x > W + 90) return;
    const y = h.floor + 3;
    const near = h.near?.kind === 'board';
    drawGlow(ctx, '#ffd59a', x, y - 74, 92, near ? 0.4 : 0.2);
    const wood = ctx.createLinearGradient(0, y - 118, 0, y);
    wood.addColorStop(0, '#6a4e36');
    wood.addColorStop(1, '#2a1c12');
    ctx.fillStyle = wood;
    ctx.fillRect(x - 40, y - 112, 8, 112);
    ctx.fillRect(x + 32, y - 112, 8, 112);
    ctx.fillStyle = '#1b120b';
    rrect(ctx, x - 52, y - 108, 104, 66, 5);
    ctx.fill();
    ctx.fillStyle = '#7b5a3d';
    rrect(ctx, x - 48, y - 104, 96, 58, 3);
    ctx.fill();
    ctx.fillStyle = '#4a3423';
    ctx.beginPath();
    ctx.moveTo(x - 62, y - 106);
    ctx.lineTo(x, y - 128);
    ctx.lineTo(x + 62, y - 106);
    ctx.closePath();
    ctx.fill();
    for (const [dx, dy, a, c] of [[-28, -78, -0.09, '#efe3c6'], [2, -74, 0.07, '#dfe9d8'], [29, -80, -0.04, '#f3d9b4']] as const) {
      ctx.save();
      ctx.translate(x + dx, y + dy);
      ctx.rotate(a + (dx === 2 ? sin(time * 1.9) * 0.03 : 0));
      ctx.fillStyle = c;
      ctx.fillRect(-11, -16, 22, 29);
      ctx.fillStyle = 'rgba(60,45,30,0.5)';
      for (let i = 0; i < 4; i++) ctx.fillRect(-7, -9 + i * 5, i === 3 ? 8 : 14, 1.6);
      ctx.fillStyle = '#d9483b';
      ctx.beginPath();
      ctx.arc(0, -14, 2.4, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
    if (!near) drawSign(ctx, tr`Anslag`, '#ffd59a', x, y - 138, UPRIGHT ? 22 : 16);
  }

  /** The chest of the day hops to be noticed, and stands there empty once it has been opened. */
  private daily(ctx: Ctx, h: Home, time: number): void {
    const d = h.daily;
    const x = h.left + DAILY_X;
    if (!d || x < -90 || x > W + 90) return;
    const y = h.floor + 3;
    const open = d.opened >= 0;
    const near = h.near?.kind === 'daily';
    const glow = CHESTS[`chest_${d.tier}`].glow;
    const t = open ? min(1, d.opened / 0.32) : 0;
    const burst = open ? sin(min(1, d.opened / 0.55) * PI) : 0;
    drawGlow(ctx, '#000000', x, y, 50, 0.75, 9);
    drawGlow(ctx, glow, x, y - 30, 82 + burst * 80, open ? 0.24 + burst * 0.7 : (near ? 0.62 : 0.46) + sin(time * 3) * 0.08);
    const hop = open ? 0 : max(0, sin(time * 2.1) - 0.86) * 7;
    ctx.save();
    ctx.translate(x, y - hop * 9);
    if (open) ctx.scale(1 + burst * 0.14, 1 - burst * 0.08 + sin(t * 9) * 0.05 * (1 - t));
    else ctx.rotate(sin(time * 40) * 0.05 * hop);
    drawStanding(ctx, t > 0.3 ? CHESTS[`chest_${d.tier}`].open : `chest_${d.tier}`, t > 0.3 ? 72 : 65, 0, 0);
    ctx.restore();
    if (!open && !near) drawSign(ctx, tr`Dagens kista`, '#ffdc8a', x, y - 80 - hop * 9, UPRIGHT ? 22 : 16);
  }

  /** What goes along on the next dive sticks up out of the crate. */
  private crate(ctx: Ctx, h: Home, time: number): void {
    const x = h.left + CRATE_X;
    if (x < -90 || x > W + 90 || !h.spots.some((s) => s.kind === 'crate')) return;
    const y = h.floor + 3;
    const near = h.near?.kind === 'crate';
    const packed = packedNow();
    drawGlow(ctx, '#000000', x, y, 46, 0.7, 8);
    drawGlow(ctx, '#7dffc6', x, y - 40, 74, near ? 0.42 : 0.2);
    packed.forEach((id, i) => {
      const at = (i - (packed.length - 1) / 2) * 25;
      ctx.save();
      ctx.translate(x + at, y - 58 + sin(time * 2.2 + i * 1.7) * 2.5);
      ctx.rotate(at * 0.012);
      drawStamp(ctx, PACKS[id].art as WorldPicture, 40, 0, 0);
      ctx.restore();
    });
    drawStanding(ctx, 'pr_crate', 62, x, y);
    if (near) return;
    const room = packed.length < Math.min(packRoom(), packable().length);
    drawSign(ctx, room ? tr`Packa` : tr`Packat`, room ? '#b9ffe2' : '#8fb3a6', x, y - (packed.length ? 92 : 74), UPRIGHT ? 22 : 16);
  }

  /** The mouth of the shaft: green light from far below, and saws that can be heard. */
  private hole(ctx: Ctx, h: Home, time: number): void {
    const x = h.left + PIT.x;
    if (x > W + 60 || x + PIT.w < -60) return;
    const y = h.floor;
    const mid = x + PIT.w / 2;
    const deep = ctx.createLinearGradient(0, y - 8, 0, H + 40);
    deep.addColorStop(0, 'rgba(4,14,14,0)');
    deep.addColorStop(0.12, '#06201c');
    deep.addColorStop(0.5, '#0a3b2c');
    deep.addColorStop(1, '#010405');
    ctx.fillStyle = deep;
    ctx.fillRect(x, y - 8, PIT.w, H + 70 - y);
    const beat = 0.5 + 0.5 * sin(time * 1.6);
    drawGlow(ctx, '#2ef79f', mid, y + 170, PIT.w * 0.7, 0.5 + 0.12 * beat, 190);
    for (let i = 0; i < 16; i++) {
      const k = (time * (0.1 + (i % 5) * 0.022) + i * 0.377) % 1;
      const px = mid + sin(i * 2.4 + time * 0.5) * PIT.w * 0.4;
      drawGlow(ctx, i % 4 ? '#7dffc6' : '#d8ffee', px, y + 190 - k * 330, 5 + (i % 3) * 2.4, 0.75 * sin(k * PI));
    }
    // This way down.
    const way = h.lift ? mid - LIFT_W / 2 : mid;
    const bob = sin(time * 3.4) * 5;
    ctx.strokeStyle = rgba('#b9ffe2', 0.75);
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let i = 0; i < 2; i++) {
      ctx.globalAlpha = 1 - i * 0.5;
      ctx.beginPath();
      ctx.moveTo(way - 20, y + 26 + i * 24 + bob);
      ctx.lineTo(way, y + 42 + i * 24 + bob);
      ctx.lineTo(way + 20, y + 26 + i * 24 + bob);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.lineCap = 'butt';
    drawSign(ctx, tr`Schakt 9`, '#b9ffe2', way, y - 34, UPRIGHT ? 30 : 23);
  }

  // ---------------------------------------------------------------- People

  /** Where somebody is right now. They walk about. */
  private where(h: Home, who: Speaker): { x: number } | undefined {
    const at = PEOPLE_AT.find((o) => o.who === who);
    return at && { x: at.x + (h.folk.find((f) => f.who === who)?.off ?? 0) };
  }

  private people(ctx: Ctx, sim: GameSimulation, h: Home, time: number): void {
    for (const o of PEOPLE_AT) {
      const v = h.folk.find((f) => f.who === o.who);
      const x = h.left + o.x + (v?.off ?? 0);
      if (!isHome(o.who) || x < -90 || x > W + 90) continue;
      if (o.who === 'ripper' && hasVisitor() && power('clinic', h.built) > .8) {
        const seat = x + 70;
        waitingRoom(ctx, seat, h.floor, time, h.awake - (h.visitAt ?? -10), Math.tanh((sim.player.x - seat) / 42));
      }
      const id = BODY[o.who];
      const attention = max(0, 1 - abs(sim.player.x - x) / 180) * min(1, max(0, (h.floor - sim.player.y - 90) / 140));
      if (!v || !id || !drawPuppet(ctx, v, id, TALL[o.who] ?? 130, x, h.floor + 4, time, h.say?.who === o.who, attention))
        this.person(ctx, o.who, x, h.floor + 4, v ? v.dir > 0 : sim.player.x > x, time, h.say?.who === o.who);
      const tall = TALL[o.who] ?? 130;
      if (h.caller === o.who) this.mark(ctx, x, h.floor - tall - 30, time);
    }
  }

  /** Somebody who breathes, looks towards Vex, and nods while talking. */
  person(ctx: Ctx, who: Speaker, x: number, y: number, right: boolean, time: number, talks = false): void {
    if (who === 'nova') return this.sister(ctx, x, y, right, talks);
    const id = BODY[who];
    const s = id && worldArt.stamp(id, TALL[who] ?? 130);
    drawGlow(ctx, '#000000', x, y - 1, 40, 0.8, 8);
    if (!s) return;
    const seed = who.length;
    const breath = 1 + sin(time * 1.9 + seed) * 0.011 + (talks ? abs(sin(time * 9)) * 0.022 : 0);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(sin(time * 0.8 + seed) * 0.011 + (talks ? sin(time * 6) * 0.018 : 0));
    ctx.scale(right ? -(2 - breath) : 2 - breath, breath);
    ctx.drawImage(s, -s.width / BAKE / 2, -s.height / BAKE, s.width / BAKE, s.height / BAKE);
    ctx.restore();
  }

  private novaAt = 0;

  private sister(ctx: Ctx, x: number, y: number, right: boolean, talks: boolean): void {
    if (!this.nova) {
      this.nova = new SlimeActor();
      this.nova.sync();
    }
    const n = this.nova;
    n.state.species = 'nova';
    n.state.facing = right ? 1 : -1;
    n.state.aimAngle = right ? 0 : PI;
    n.state.evolutionTier = 0;
    const now = performance.now() / 1000;
    const dt = min(0.05, max(0, now - this.novaAt));
    this.novaAt = now;
    if (Math.random() < (talks ? 1.6 : 0.24) * dt) n.play();
    n.update(dt);
    drawGlow(ctx, '#c79bff', x, y - 22, 60, 0.4);
    n.draw(ctx, x, y - 3, 0.84);
  }

  private mark(ctx: Ctx, x: number, y: number, time: number): void {
    const s = (UPRIGHT ? 1.3 : 1) * (1 + 0.06 * sin(time * 6));
    ctx.save();
    ctx.translate(x, y + sin(time * 3) * 4);
    ctx.scale(s, s);
    drawGlow(ctx, '#ffcb52', 0, -2, 46, 0.6);
    ctx.fillStyle = '#ffcb52';
    ctx.strokeStyle = 'rgba(20,10,0,0.9)';
    ctx.lineWidth = 5;
    rrect(ctx, -15, -20, 30, 34, 9);
    ctx.stroke();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-7, 13);
    ctx.lineTo(7, 13);
    ctx.lineTo(0, 22);
    ctx.fill();
    ctx.fillStyle = '#2a1700';
    rrect(ctx, -2.7, -14, 5.4, 14, 2.4);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, 6.4, 3.1, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  // ---------------------------------------------------------------- In front

  private night(ctx:Ctx,h:Home) {
    if(!nightOpen()) return;
    const t=h.awake;
    const active=shadowIndex();
    for(let i=0;i<nightShift.length;i++) {
      const r=nightShift[i];
      const lamp=LAMPS.find(l=>l.x===r.lamp)!;
      const follow=active===i && h.companion;
      const x=follow ? h.left+follow.x : h.left+lamp.x+Math.sin(t*2+i)*10;
      const y=follow ? h.floor+follow.y : h.floor-lamp.up+lamp.len+53+Math.cos(t*3+i)*8;
      if(x<-45 || x>W+45) continue;
      ctx.save();
      ctx.translate(x,y);
      const met=greeted(r.id);
      const size=follow ? 1.33 : met ? 1.14 : 1.7;
      ctx.scale(size,size);
      drawGlow(ctx,spiritColors[i],0,0,38,met ? .26 : .48);
      if(follow) ctx.rotate(Math.max(-.46,Math.min(.46,follow.vx/790)));
      spirit(ctx,i,t);
      ctx.restore();
    }
  }

  front(ctx: Ctx, h: Home, time: number): void {
    this.night(ctx,h);
    const { say } = h;
    if (say) {
      const at = this.where(h, say.who);
      if (at) {
        const height=say.overhead ? (UPRIGHT ? 428 : 292) : (TALL[say.who] ?? 130)+26;
        this.speech(ctx,h.left+at.x,h.floor-height,say.text,PEOPLE[say.who].color,min(1,say.t/.16,(say.dur-say.t)/.25));
      }
    }
    const at = h.caller && this.where(h, h.caller);
    if (!at) return;
    // Out of sight, an arrow at the edge says which way to go.
    const x = h.left + at.x;
    if (x > 30 && x < W - 30) return;
    const s = x < W / 2 ? -1 : 1;
    const ex = s < 0 ? 58 : W - 58;
    const y = h.floor - 190;
    this.mark(ctx, ex, y, time);
    ctx.fillStyle = '#ffcb52';
    ctx.beginPath();
    const px = ex + s * (32 + sin(time * 5) * 4);
    ctx.moveTo(px, y - 12);
    ctx.lineTo(px + s * 14, y - 2);
    ctx.lineTo(px, y + 8);
    ctx.fill();
  }

  private speech(ctx: Ctx, x: number, y: number, text: string, color: string, shown: number): void {
    const size = UPRIGHT ? 27 : 20;
    ctx.font = `600 ${size}px Barlow, sans-serif`;
    if (this.bubble?.text !== text || this.bubble.size !== size) {
      const most = UPRIGHT ? 440 : 380;
      const lines: string[] = [];
      let line = '';
      for (const word of text.split(' ')) {
        const next = line ? `${line} ${word}` : word;
        if (line && ctx.measureText(next).width > most) {
          lines.push(line);
          line = word;
        } else line = next;
      }
      lines.push(line);
      this.bubble = { text, size, lines, w: max(...lines.map((l) => ctx.measureText(l).width)) };
    }
    const b = this.bubble;
    const w = b.w + size * 1.6;
    const tall = b.lines.length * size * 1.22 + size * 1.05;
    const left = max(14, min(W - w - 14, x - w / 2));
    const tip = max(left + 26, min(left + w - 26, x));
    ctx.save();
    ctx.globalAlpha = max(0, shown);
    ctx.translate(tip, y);
    ctx.scale(0.86 + 0.14 * shown, 0.86 + 0.14 * shown);
    ctx.translate(-tip, -y);
    ctx.fillStyle = 'rgba(8,14,19,0.94)';
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.roundRect(left, y - tall, w, tall, 12);
    ctx.stroke();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(tip - 11, y - 1.5);
    ctx.lineTo(tip, y + 13);
    ctx.lineTo(tip + 11, y - 1.5);
    ctx.fill();
    ctx.stroke();
    ctx.fillRect(tip - 11, y - 5, 22, 5);
    ctx.fillStyle = '#eaf2ef';
    ctx.textAlign = 'left';
    b.lines.forEach((l, i) => ctx.fillText(l, left + size * 0.8, y - tall + size * 1.45 + i * size * 1.22));
    ctx.restore();
  }

  private standing(ctx: Ctx, id: WorldPicture, size: number, x: number, y: number, tint = ''): void {
    const s = worldArt.stamp(id, size, tint);
    if (s) ctx.drawImage(s, x - s.width / BAKE / 2, y - s.height / BAKE, s.width / BAKE, s.height / BAKE);
    else drawStamp(ctx, id, size, x, y - size / 2);
  }
}
