import { H, SHAFT_L, SHAFT_R, SHAFT_W, UPRIGHT, ZONES } from '../../core/Constants';
import type { GameSimulation } from '../../game/GameSimulation';
import type { Divider } from '../../game/rooms/Divider';
import type { Waterfall } from '../../game/rooms/Waterfall';
import type { Fork } from '../../game/rooms/Fork';
import type { Stall, WareKind } from '../../game/rooms/Stall';
import { STONE_COLORS, STONE_H, Vault } from '../../game/rooms/Vault';
import { WARE_NAME } from '../../game/rooms/Stall';
import { tr } from '../../i18n';
import { rpg } from '../../rpg/Progression';
import { drawGlow, flicker, rgba } from '../GlowSprites';
import { WALL_ART } from './ShaftArt';
import { BAKE, drawStamp, drawStanding, makeCanvas, rrect, WORLD_FONT, worldArt, WorldPicture } from './WorldArt';

type Ctx = CanvasRenderingContext2D;
const { sin, min, max, PI, abs } = Math;

const WARE_ART: Record<WareKind, WorldPicture> = {
  heal: 'shop_heal', key: 'cur_key', shield: 'pk_shield', chrono: 'pk_chrono', shard: 'cur_shards', relic: 'pr_altar', life: 'tab_genetics',
};
/** Room beside a wall for its shadow. */
const CAST = 30;
/** Height of the piece of water that repeats. */
const FALL_TILE = 300;

/** Forks, vaults and merchants: what stands between the ledges. */
export class RoomArt {
  private walls = new Map<string, HTMLCanvasElement>();
  private board: [HTMLCanvasElement, HTMLCanvasElement] | null = null;
  private awning: HTMLCanvasElement | null = null;
  private water: HTMLCanvasElement | null = null;
  private revision = -1;

  private sync(): void {
    if (this.revision === worldArt.revision) return;
    this.revision = worldArt.revision;
    this.walls.clear();
    this.board = this.awning = this.water = null;
  }

  /** Behind everything that moves. */
  draw(ctx: Ctx, sim: GameSimulation, time: number): void {
    const { rooms } = sim;
    this.sync();
    for (const f of rooms.falls) if (f.y < H + 60) this.fall(ctx, f, time);
    for (const s of rooms.stalls) if (s.floor.y < H + 260) this.stall(ctx, s, time);
    for (const v of rooms.vaults) if (v.floor.y < H + 180) this.vault(ctx, v, time);
    for (const d of rooms.dividers) if (d.kind === 'rock' && d.y < H + 60) this.rock(ctx, d, sim.zoneIdx);
    for (const f of rooms.forks) if (f.y < H + 60) this.signs(ctx, f, time);
  }

  // ---------------------------------------------------------------- Water

  /** Streaks that repeat downwards. Two of them at different speeds make water. */
  private streaks(): HTMLCanvasElement {
    if (this.water) return this.water;
    const w = 104;
    const h = FALL_TILE;
    const [c, g] = makeCanvas(w * BAKE, h * BAKE);
    g.scale(BAKE, BAKE);
    g.lineCap = 'round';
    for (let i = 0; i < 74; i++) {
      const x = 5 + flicker(i, 1.7) * (w - 10);
      const y = flicker(i, 5.3) * h;
      const len = 26 + flicker(i, 9.1) * 96;
      const edge = 1 - abs(x / w - 0.5) * 1.5;
      g.lineWidth = 0.8 + flicker(i, 3.3) * 2.6;
      g.strokeStyle = `rgba(${i % 3 ? '190,225,255' : '255,255,255'},${(0.1 + flicker(i, 7.7) * 0.4 * edge).toFixed(3)})`;
      // Whatever runs out at the bottom comes in again at the top.
      for (const at of [y, y - h]) {
        g.beginPath();
        g.moveTo(x, at);
        g.lineTo(x + sin(i) * 2, at + len);
        g.stroke();
      }
    }
    return (this.water = c);
  }

  private fall(ctx: Ctx, f: Waterfall, time: number): void {
    const top = max(-30, f.y);
    const end = min(H + 40, f.y + f.h);
    if (end <= top) return;
    const x = f.x - f.half;
    const w = f.half * 2;
    const tile = this.streaks();
    drawGlow(ctx, '#5b9dff', f.x, (top + end) / 2, f.half + 58, 0.34, (end - top) / 2 + 40);
    ctx.save();
    ctx.beginPath();
    // It spreads a little on its way down.
    ctx.moveTo(x + 9, top);
    ctx.lineTo(x + w - 9, top);
    ctx.lineTo(x + w + 3, end);
    ctx.lineTo(x - 3, end);
    ctx.closePath();
    ctx.clip();
    ctx.fillStyle = 'rgba(58,118,196,0.42)';
    ctx.fillRect(x - 4, top, w + 8, end - top);
    for (const [pace, alpha, wide] of [[430, 0.75, 1.12], [690, 1, 1]] as const) {
      ctx.globalAlpha = alpha;
      const tw = w * wide + 6;
      for (let y = f.y - FALL_TILE + ((time * pace) % FALL_TILE); y < end; y += FALL_TILE) {
        if (y + FALL_TILE > top) ctx.drawImage(tile, f.x - tw / 2, y, tw, FALL_TILE);
      }
    }
    ctx.restore();
    // The lip it runs over, and the foam where it lands.
    if (f.y > -40) {
      ctx.fillStyle = 'rgba(226,241,255,0.85)';
      ctx.beginPath();
      ctx.ellipse(f.x, f.y + 2, f.half - 5, 6 + sin(time * 7) * 1.2, 0, 0, PI * 2);
      ctx.fill();
    }
    if (f.y + f.h > H + 40) return;
    for (let i = 0; i < 9; i++) {
      const k = (time * 1.5 + i * 0.37) % 1;
      const side = (flicker(i, 2.9) - 0.5) * 2;
      ctx.globalAlpha = (1 - k) * 0.6;
      ctx.fillStyle = '#eaf5ff';
      ctx.beginPath();
      ctx.arc(f.x + side * (f.half + k * 26), end - 3 - sin(k * PI) * 15, 4 + (1 - k) * 7, 0, PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    drawGlow(ctx, '#cfe6ff', f.x, end - 4, f.half + 34, 0.5, 22);
  }

  // ---------------------------------------------------------------- The wall between two ways

  private rock(ctx: Ctx, d: Divider, zone: number): void {
    const key = `${zone}|${Math.round(d.h)}`;
    let c = this.walls.get(key);
    if (!c) {
      if (this.walls.size > 3) this.walls.clear();
      this.walls.set(key, (c = this.bakeRock(zone, d.half, Math.round(d.h))));
    }
    ctx.drawImage(c, d.x - d.half - CAST, d.y - CAST, c.width / BAKE, c.height / BAKE);
  }

  private bakeRock(zone: number, half: number, h: number): HTMLCanvasElement {
    const w = half * 2;
    const [body, g] = makeCanvas(w * BAKE, h * BAKE);
    g.scale(BAKE, BAKE);
    rrect(g, 0, 0, w, h, half);
    g.clip();
    const img = worldArt.image(WALL_ART[zone]);
    g.fillStyle = '#26343d';
    g.fillRect(0, 0, w, h);
    if (img) {
      const srcW = min(img.width, w * 5);
      const tall = img.height * (w / srcW);
      // Every other copy upside down, so the ends of the painting meet.
      for (let y = 0, i = 0; y < h; y += tall, i++) {
        g.save();
        g.translate(0, y);
        if (i % 2) {
          g.translate(0, tall);
          g.scale(1, -1);
        }
        g.drawImage(img, (img.width - srcW) / 2, 0, srcW, img.height, 0, 0, w, tall + 0.5);
        g.restore();
      }
    }
    // Round: light down the middle, dark towards the sides.
    const round = g.createLinearGradient(0, 0, w, 0);
    round.addColorStop(0, 'rgba(2,5,8,0.85)');
    round.addColorStop(0.3, 'rgba(255,255,255,0.1)');
    round.addColorStop(0.55, 'rgba(2,5,8,0.12)');
    round.addColorStop(1, 'rgba(2,5,8,0.9)');
    g.fillStyle = round;
    g.fillRect(0, 0, w, h);
    // Steel bands hold it together.
    for (let y = 46; y < h - 20; y += 116) {
      const band = g.createLinearGradient(0, 0, w, 0);
      band.addColorStop(0, '#0b1217');
      band.addColorStop(0.35, '#7d95a3');
      band.addColorStop(0.6, '#3a4c58');
      band.addColorStop(1, '#0b1217');
      g.fillStyle = 'rgba(0,0,0,0.5)';
      g.fillRect(0, y + 12, w, 4);
      g.fillStyle = band;
      g.fillRect(0, y, w, 12);
      g.fillStyle = 'rgba(255,255,255,0.35)';
      g.fillRect(0, y, w, 1.2);
    }

    const [out, o] = makeCanvas((w + CAST * 2) * BAKE, (h + CAST * 2) * BAKE);
    o.shadowColor = 'rgba(0,0,0,0.8)';
    o.shadowBlur = 20 * BAKE;
    o.drawImage(body, CAST * BAKE, CAST * BAKE);
    o.shadowBlur = 0;
    o.scale(BAKE, BAKE);
    o.strokeStyle = rgba(ZONES[zone].accent, 0.55);
    o.lineWidth = 1.4;
    rrect(o, CAST + 0.7, CAST + 0.7, w - 1.4, h - 1.4, half);
    o.stroke();
    return out;
  }

  /** Two boards on chains: what waits on each side. */
  private signs(ctx: Ctx, f: Fork, time: number): void {
    this.board ??= [this.bakeBoard('#ff5a4a'), this.bakeBoard('#2ef79f')];
    for (const side of ['L', 'R'] as const) {
      const wild = f.danger === side;
      const x = SHAFT_L + SHAFT_W * (side === 'L' ? 0.25 : 0.75);
      const c = this.board[wild ? 0 : 1];
      const w = c.width / BAKE;
      const h = c.height / BAKE;
      ctx.save();
      ctx.translate(x, f.y - 66);
      ctx.rotate(sin(time * 1.3 + (side === 'L' ? 0 : 2)) * 0.022);
      ctx.strokeStyle = '#0a1015';
      ctx.lineWidth = 4;
      ctx.beginPath();
      for (const s of [-1, 1]) {
        ctx.moveTo(s * w * 0.36, -300);
        ctx.lineTo(s * w * 0.36, 14);
      }
      ctx.stroke();
      ctx.strokeStyle = '#6f8794';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([5, 4]);
      ctx.stroke();
      ctx.setLineDash([]);
      drawGlow(ctx, wild ? '#ff5a4a' : '#2ef79f', 0, 38, w * 0.72, 0.26 + 0.12 * flicker(time * 1.4, x), 62);
      ctx.drawImage(c, -w / 2, 0, w, h);
      if (wild) {
        drawStamp(ctx, 'chest_gold', 38, -w * 0.37, 31);
        drawStamp(ctx, 'en_spider', 36, w * 0.37, 32);
      } else {
        drawStamp(ctx, 'chest_wood', 36, -w * 0.37, 32);
        drawStamp(ctx, 'shop_heal', 38, w * 0.37, 31);
      }
      // Arrows run down towards the opening.
      for (let i = 0; i < 3; i++) {
        const a = max(0, sin(time * 5 - i * 0.9));
        ctx.globalAlpha = 0.2 + a * 0.8;
        ctx.fillStyle = wild ? '#ffb3a8' : '#a8ffd9';
        const y = h + 8 + i * 11;
        ctx.beginPath();
        ctx.moveTo(-10, y);
        ctx.lineTo(0, y + 8);
        ctx.lineTo(10, y);
        ctx.lineTo(0, y + 3.4);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  private bakeBoard(color: string): HTMLCanvasElement {
    const w = UPRIGHT ? 204 : 254;
    const h = 62;
    const [c, g] = makeCanvas(w * BAKE, h * BAKE);
    g.scale(BAKE, BAKE);
    const face = g.createLinearGradient(0, 0, 0, h);
    face.addColorStop(0, '#33454f');
    face.addColorStop(0.5, '#1b272f');
    face.addColorStop(1, '#10181d');
    g.fillStyle = '#05090c';
    rrect(g, 0, 0, w, h, 9);
    g.fill();
    g.fillStyle = face;
    rrect(g, 2, 2, w - 4, h - 4, 7);
    g.fill();
    g.strokeStyle = rgba(color, 0.9);
    g.lineWidth = 1.6;
    rrect(g, 5.5, 5.5, w - 11, h - 11, 5);
    g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.3)';
    g.fillRect(9, 2, w - 18, 1.2);
    for (const x of [11, w - 11]) {
      for (const y of [11, h - 11]) {
        g.fillStyle = '#05090c';
        g.beginPath();
        g.arc(x, y + 0.8, 2.8, 0, 7);
        g.fill();
        g.fillStyle = '#a5bac6';
        g.beginPath();
        g.arc(x, y, 2, 0, 7);
        g.fill();
      }
    }
    g.textAlign = 'center';
    g.font = `800 ${UPRIGHT ? 18 : 21}px ${WORLD_FONT}`;
    g.fillStyle = color;
    g.fillText(color === '#ff5a4a' ? tr`Guldådran` : tr`Lugna vägen`, w / 2, h / 2 + 7);
    return c;
  }

  // ---------------------------------------------------------------- Vault

  private vault(ctx: Ctx, v: Vault, time: number): void {
    const y = v.floor.y;
    const wall = v.side < 0 ? SHAFT_L : SHAFT_R;
    const x = min(wall, v.door.x);
    const w = abs(wall - v.door.x);
    // The chamber: dark, with gold light once it is open.
    ctx.fillStyle = 'rgba(4,7,10,0.86)';
    ctx.fillRect(x, y - 96, w, 96);
    const open = min(1, v.opened * 2);
    drawGlow(ctx, '#fde047', x + w / 2, y - 30, w * 0.8, 0.2 + open * 0.4 + 0.08 * flicker(time, 3), 66);

    this.door(ctx, v, y, open, time);

    v.stones.forEach((s, i) => {
      const col = STONE_COLORS[i];
      const press = s.glow * 4;
      const lit = v.state === 'open' ? 0.6 + 0.4 * sin(time * 3 + i) : s.glow;
      drawGlow(ctx, '#000000', s.x, y + 1, 36, 0.8, 7);
      drawGlow(ctx, s.wrong > 0 ? '#ff3358' : col, s.x, y - 30, 62, 0.2 + lit * 0.75 + s.wrong * 0.5, 56);
      ctx.save();
      ctx.translate(s.x + (s.wrong > 0 ? sin(time * 70) * s.wrong * 3 : 0), y);
      ctx.scale(1 + press * 0.012, 1 - press * 0.02);
      if (!drawStanding(ctx, 'sr_rune', STONE_H + 8, 0, 2)) {
        ctx.fillStyle = '#51616b';
        rrect(ctx, -28, -STONE_H, 56, STONE_H, 8);
        ctx.fill();
      }
      ctx.restore();
      // The glass in the stone has the colour of its note.
      const eye = y - STONE_H * 0.62 + press;
      ctx.globalAlpha = 0.86;
      ctx.fillStyle = s.wrong > 0 ? '#ff3358' : col;
      ctx.beginPath();
      ctx.arc(s.x, eye, 11, 0, 7);
      ctx.fill();
      ctx.globalAlpha = 1;
      drawGlow(ctx, s.wrong > 0 ? '#ff3358' : col, s.x, eye, 20 + lit * 18, 0.3 + lit * 0.7);
      if (lit > 0.3) drawGlow(ctx, '#ffffff', s.x, eye, 13, lit);
      if (lit > 0.05) {
        ctx.strokeStyle = rgba(col, lit * 0.8);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(s.x, y - STONE_H - 6 - (1 - lit) * 26, 24 + (1 - lit) * 16, 6 + (1 - lit) * 4, 0, 0, 7);
        ctx.stroke();
      }
    });
  }

  /** A round door with a socket for every note. Once they are lit it rolls in and stays by the wall. */
  private door(ctx: Ctx, v: Vault, y: number, open: number, time: number): void {
    const size = 100;
    const roll = open * open * (3 - 2 * open);
    const x = v.door.x + v.side * roll * 74 + (open > 0 && open < 0.3 ? sin(time * 90) * 2 : 0);
    ctx.save();
    ctx.translate(x, y - size / 2 + 2);
    ctx.rotate((v.side * roll * 74) / (size / 2));
    if (!drawStamp(ctx, 'sr_door', size, 0, 0)) {
      ctx.fillStyle = '#4b5a64';
      ctx.beginPath();
      ctx.arc(0, 0, size / 2, 0, 7);
      ctx.fill();
    }
    v.tune.forEach((note, i) => {
      const a = -PI / 2 + i * (PI / 2);
      const sx = Math.cos(a) * size * 0.225;
      const sy = sin(a) * size * 0.225;
      if (i < v.got || v.state === 'open') {
        ctx.fillStyle = STONE_COLORS[note];
        ctx.beginPath();
        ctx.arc(sx, sy, 6.4, 0, 7);
        ctx.fill();
        drawGlow(ctx, STONE_COLORS[note], sx, sy, 22, 0.95);
        drawGlow(ctx, '#ffffff', sx, sy, 7, 0.9);
      } else if (i === v.got) drawGlow(ctx, '#e2e8f0', sx, sy, 14, 0.35 + 0.3 * sin(time * 5));
    });
    if (roll > 0) {
      // Further in, so darker.
      ctx.globalAlpha = roll * 0.5;
      ctx.fillStyle = '#04080b';
      ctx.beginPath();
      ctx.arc(0, 0, size / 2, 0, 7);
      ctx.fill();
    }
    ctx.restore();
  }

  // ---------------------------------------------------------------- Merchant

  private stall(ctx: Ctx, s: Stall, time: number): void {
    const y = s.floor.y;
    const mid = s.floor.x + s.floor.w / 2;
    const w = s.floor.w - 36;
    const top = y - 196;
    // Two poles with a cloth between them, and a string of lamps.
    for (const x of [mid - w / 2, mid + w / 2]) {
      const pole = ctx.createLinearGradient(x - 5, 0, x + 5, 0);
      pole.addColorStop(0, '#1b0f08');
      pole.addColorStop(0.4, '#8a5a34');
      pole.addColorStop(1, '#1b0f08');
      ctx.fillStyle = pole;
      ctx.fillRect(x - 5, top + 12, 10, y - top - 12);
    }
    drawGlow(ctx, '#ffb84d', mid, y - 70, w * 0.62, 0.14, 150);
    this.awning ??= this.bakeAwning(w);
    ctx.drawImage(this.awning, mid - this.awning.width / BAKE / 2, top - 8, this.awning.width / BAKE, this.awning.height / BAKE);
    for (let i = 0; i < 7; i++) {
      const k = (i + 0.5) / 7;
      const x = mid - w / 2 + w * k;
      const ly = top + 46 + sin(k * PI) * 16 + sin(time * 1.7 + i) * 1.5;
      const on = 0.6 + 0.4 * flicker(time * 1.3, i * 5);
      drawGlow(ctx, '#ffcf6e', x, ly, 24, 0.7 * on);
      ctx.fillStyle = '#fff1c4';
      ctx.beginPath();
      ctx.arc(x, ly, 3.4, 0, 7);
      ctx.fill();
    }

    const breath = sin(time * 2.1) * 0.012;
    drawGlow(ctx, '#000000', s.keeperX, y + 1, 48, 0.85, 9);
    ctx.save();
    ctx.translate(s.keeperX, y + 2);
    ctx.scale(s.keeperX > mid ? -1 - breath : 1 + breath, 1 - breath);
    drawStanding(ctx, 'sh_keeper', 128, 0, 0);
    ctx.restore();

    for (const g of s.goods) {
      const shake = g.no > 0.9 ? sin(time * 60) * 4 : 0;
      drawGlow(ctx, '#000000', g.x, y + 1, 32, 0.8, 7);
      drawStanding(ctx, 'sh_stand', 60, g.x + shake, y + 2);
      if (g.sold) continue;
      const lift = sin(time * 2.4 + g.x) * 3 - g.hold * 10;
      const poor = rpg.gems < g.price;
      drawGlow(ctx, poor ? '#94a3b8' : '#fde047', g.x + shake, y - 84 + lift, 40 + g.hold * 22, 0.4 + g.hold * 0.5);
      ctx.globalAlpha = poor ? 0.72 : 1;
      drawStamp(ctx, WARE_ART[g.kind], 46, g.x + shake, y - 84 + lift);
      ctx.globalAlpha = 1;
      if (g.hold > 0) {
        ctx.lineCap = 'round';
        ctx.lineWidth = 7;
        ctx.strokeStyle = 'rgba(4,8,11,0.8)';
        ctx.beginPath();
        ctx.arc(g.x, y - 84, 34, 0, 7);
        ctx.stroke();
        ctx.lineWidth = 4;
        ctx.strokeStyle = '#fde047';
        ctx.beginPath();
        ctx.arc(g.x, y - 84, 34, -PI / 2, -PI / 2 + g.hold * PI * 2);
        ctx.stroke();
      }
      this.price(ctx, g.x + shake, y - 146 + lift * 0.4, WARE_NAME[g.kind], g.price, poor);
    }
  }

  private price(ctx: Ctx, x: number, y: number, name: string, cost: number, poor: boolean): void {
    ctx.textAlign = 'center';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(4,8,11,0.9)';
    ctx.font = `800 16px ${WORLD_FONT}`;
    ctx.fillStyle = '#ffe9c2';
    ctx.strokeText(name, x, y);
    ctx.fillText(name, x, y);
    ctx.font = `800 19px ${WORLD_FONT}`;
    ctx.fillStyle = poor ? '#ff8c9c' : '#ffffff';
    ctx.strokeText(`${cost}`, x + 9, y + 20);
    ctx.fillText(`${cost}`, x + 9, y + 20);
    drawStamp(ctx, 'cur_gems', 20, x - 11, y + 13);
  }

  private bakeAwning(w: number): HTMLCanvasElement {
    const full = w + 34;
    const [c, g] = makeCanvas(full * BAKE, 64 * BAKE);
    g.scale(BAKE, BAKE);
    const n = Math.round(full / 36);
    const step = (full - 8) / n;
    g.shadowColor = 'rgba(0,0,0,0.7)';
    g.shadowBlur = 8 * BAKE;
    g.shadowOffsetY = 4 * BAKE;
    for (let i = 0; i < n; i++) {
      const x = 4 + i * step;
      const cloth = g.createLinearGradient(0, 4, 0, 52);
      const red = i % 2 === 0;
      cloth.addColorStop(0, red ? '#d9553f' : '#fff0d0');
      cloth.addColorStop(0.55, red ? '#a93327' : '#dcc497');
      cloth.addColorStop(1, red ? '#641812' : '#8f7850');
      g.fillStyle = cloth;
      g.beginPath();
      g.moveTo(x, 6);
      g.lineTo(x + step + 0.6, 6);
      g.lineTo(x + step + 0.6, 34);
      g.arc(x + step / 2, 34, step / 2 + 0.3, 0, PI);
      g.closePath();
      g.fill();
      g.shadowColor = 'transparent';
    }
    const beam = g.createLinearGradient(0, 0, 0, 10);
    beam.addColorStop(0, '#b27a48');
    beam.addColorStop(1, '#4c2b15');
    g.fillStyle = beam;
    rrect(g, 0, 0, full, 10, 4);
    g.fill();
    g.fillStyle = 'rgba(255,240,210,0.5)';
    g.fillRect(4, 1, full - 8, 1.2);
    return c;
  }
}
