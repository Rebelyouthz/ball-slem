import type { Lantern, Pickup, PickupKind, Platform, WorldProp } from '../../world/ChunkGenerator';
import { sprites } from '../AssetFactory';
import { drawGlow, flicker, glowSprite } from '../GlowSprites';
import { BAKE, drawStamp, drawStanding, WORLD_FONT, worldArt, WorldPicture } from './WorldArt';

const PICKUPS: Record<PickupKind, { art: WorldPicture; size: number; glow: string; row: number }> = {
  gem: { art: 'cur_gems', size: 38, glow: '#ff5fd2', row: 0 },
  heal: { art: 'shop_heal', size: 42, glow: '#5dff8f', row: 1 },
  plasma: { art: 'cur_plasma', size: 40, glow: '#38e8ff', row: 3 },
  chrono: { art: 'pk_chrono', size: 42, glow: '#c074ff', row: 5 },
  shield: { art: 'pk_shield', size: 44, glow: '#38e8ff', row: 6 },
  shard: { art: 'cur_shards', size: 42, glow: '#2ef79f', row: 7 },
  gold: { art: 'cur_gold', size: 32, glow: '#ffcb52', row: 8 },
  key: { art: 'cur_key', size: 46, glow: '#ffcb52', row: 9 },
};

const CHESTS = {
  chest_wood: { open: 'chest_wood_open', glow: '#ffb04a', row: 0, idle: 0.12 },
  chest_gold: { open: 'chest_gold_open', glow: '#ffcb52', row: 1, idle: 0.42 },
  chest_cyber: { open: 'chest_cyber_open', glow: '#38e8ff', row: 2, idle: 0.42 },
  chest_mythic: { open: 'chest_mythic_open', glow: '#c074ff', row: 3, idle: 0.6 },
} as const;
type ChestType = keyof typeof CHESTS;

const CHEST_SIZE = 62;
/** Props are positioned by their middle; this is how far below it the floor lies. */
const FOOT = 22;

/** Things standing, hanging and floating in the shaft. */
export class PropArt {
  /** Dark patch on the floor under something. Ties sprites to the ground they stand on. */
  shadow(ctx: CanvasRenderingContext2D, platforms: readonly Platform[], x: number, y: number, width: number): void {
    let best: Platform | null = null;
    for (const pl of platforms) {
      if (pl.broken || pl.y < y || x < pl.x - 4 || x > pl.x + pl.w + 4) continue;
      if (!best || pl.y < best.y) best = pl;
    }
    if (!best) return;
    const dist = best.y - y;
    if (dist > 230) return;
    const near = 1 - dist / 230;
    const rx = Math.min(width * (1.25 - near * 0.35), Math.max(6, x - best.x + 8), Math.max(6, best.x + best.w - x + 8));
    drawGlow(ctx, '#000000', x, best.y + 2, rx, 0.95 * near * near, 7);
  }

  lanterns(ctx: CanvasRenderingContext2D, list: readonly Lantern[], time: number): void {
    for (const lt of list) {
      const lx = lt.ax + Math.sin(lt.angle) * lt.len;
      const ly = lt.ay + Math.cos(lt.angle) * lt.len;
      ctx.strokeStyle = '#0a1117';
      ctx.lineWidth = 3.6;
      ctx.beginPath();
      ctx.moveTo(lt.ax, lt.ay);
      ctx.lineTo(lx, ly);
      ctx.stroke();
      ctx.strokeStyle = '#8ea6b3';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([5, 3]);
      ctx.stroke();
      ctx.setLineDash([]);
      const f = flicker(time, lt.ax);
      drawGlow(ctx, lt.color, lx, ly + 4, 92, 0.34 + 0.12 * f);
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(-lt.angle * 0.8);
      if (!drawStamp(ctx, 'pr_lantern', 40, 0, 6)) {
        ctx.fillStyle = lt.color;
        ctx.fillRect(-6, -6, 12, 16);
      }
      ctx.restore();
      drawGlow(ctx, lt.color, lx, ly + 7, 17, 0.75);
    }
  }

  pickups(ctx: CanvasRenderingContext2D, list: readonly Pickup[], time: number): void {
    for (const pk of list) {
      const def = PICKUPS[pk.kind];
      const y = pk.y + Math.sin(time * 4.5 + pk.x) * 4;
      drawGlow(ctx, def.glow, pk.x, y, def.size * 0.95, 0.34 + 0.12 * Math.sin(time * 5 + pk.x));
      const s = worldArt.stamp(def.art, def.size);
      if (!s) {
        sprites.drawFrame(ctx, 'pickups', def.row, pk.anim, pk.x, y, 42, 42);
        continue;
      }
      const w = s.width / BAKE;
      const h = s.height / BAKE;
      if (pk.kind === 'gold') {
        // A coin turning on its edge: narrow it, and let a glint pass when it faces us.
        const turn = Math.cos(time * 5.2 + pk.x * 0.21);
        const cw = Math.max(0.16, Math.abs(turn)) * w;
        ctx.drawImage(s, pk.x - cw / 2, y - h / 2, cw, h);
        if (Math.abs(turn) > 0.94) drawGlow(ctx, '#ffffff', pk.x - 5, y - 6, 11, (Math.abs(turn) - 0.94) * 14);
      } else {
        ctx.drawImage(s, pk.x - w / 2, y - h / 2, w, h);
        const wink = Math.sin(time * 2.3 + pk.x * 0.7);
        if (wink > 0.9) drawGlow(ctx, '#ffffff', pk.x - w * 0.18, y - h * 0.24, 13, (wink - 0.9) * 9);
      }
    }
  }

  prop(ctx: CanvasRenderingContext2D, pr: WorldProp, time: number, keys: number): void {
    ctx.save();
    ctx.translate(pr.x, pr.y);
    const chest = CHESTS[pr.type as ChestType];
    if (chest) this.chest(ctx, pr, pr.type as ChestType, time, keys);
    else {
      switch (pr.type) {
        case 'tnt': {
          if (pr.lit) {
            const k = 1 + 0.12 * Math.max(0, Math.sin(time * 34));
            drawGlow(ctx, '#ff5a1c', 0, -6, 62, 0.75 * k);
            ctx.translate(0, FOOT);
            ctx.scale(k, k);
            ctx.translate(0, -FOOT);
          }
          if (!drawStanding(ctx, 'pr_tnt', 52, 0, FOOT)) this.old(ctx, pr, 0, time);
          drawGlow(ctx, '#ffc247', 1, -FOOT - 8, pr.lit ? 20 : 11, 0.5 + 0.5 * flicker(time * 3, pr.x));
          break;
        }
        case 'crystal':
          drawGlow(ctx, '#38e8ff', 0, 0, 52, 0.42 + 0.14 * Math.sin(time * 3 + pr.x));
          if (!drawStanding(ctx, 'pr_crystal', 54, 0, FOOT)) this.old(ctx, pr, 1, time);
          break;
        case 'vent':
          if (!drawStanding(ctx, 'pr_vent', 56, 0, FOOT)) this.old(ctx, pr, 3, time);
          for (let i = 0; i < 4; i++) {
            const t = (time * 0.8 + i / 4) % 1;
            drawGlow(ctx, '#dff4fb', Math.sin(i * 2 + time) * 7, -t * 70, 13 + t * 20, 0.34 * (1 - t));
          }
          break;
        case 'autodoc':
          drawGlow(ctx, '#2ef79f', 0, -8, 56, pr.used ? 0.1 : 0.4 + 0.1 * flicker(time, 3));
          if (pr.used) ctx.globalAlpha = 0.6;
          if (!drawStanding(ctx, 'pr_autodoc', 66, 0, FOOT)) this.old(ctx, pr, 4, time);
          break;
        case 'altar':
        case 'relic':
          drawGlow(ctx, '#c074ff', 0, -12, 54, 0.46 + 0.16 * flicker(time * 1.3, pr.x));
          if (!drawStanding(ctx, 'pr_altar', 60, 0, FOOT)) this.old(ctx, pr, 2, time);
          break;
        default: {
          if (pr.type === 'crate' && drawStanding(ctx, 'pr_crate', 50, 0, FOOT)) break;
          const img = sprites.props[pr.type];
          if (img) ctx.drawImage(img, -img.width / 2, -img.height / 2);
        }
      }
    }
    ctx.restore();
  }

  private old(ctx: CanvasRenderingContext2D, pr: WorldProp, row: number, time: number): void {
    sprites.drawFrame(ctx, 'propsAnim', row, time * 14 + pr.x * 0.06, 0, -4, 58, 58);
  }

  private chest(ctx: CanvasRenderingContext2D, pr: WorldProp, type: ChestType, time: number, keys: number): void {
    const def = CHESTS[type];
    // 0..15 while the lid opens.
    const t = pr.opened ? Math.min(1, (pr.openAnim ?? 15) / 15) : 0;
    const burst = pr.opened ? Math.sin(Math.min(1, t * 1.15) * Math.PI) : 0;
    drawGlow(ctx, def.glow, 0, 0, 58 + burst * 60, pr.opened ? 0.35 + burst * 0.65 : def.idle + 0.1 * Math.sin(time * 3 + pr.x));

    ctx.save();
    ctx.translate(0, FOOT);
    if (pr.opened) ctx.scale(1 + burst * 0.16, 1 - burst * 0.1 + Math.sin(t * 9) * 0.05 * (1 - t));
    else if (type !== 'chest_wood') {
      // Better chests give a small hop now and then to catch the eye.
      const hop = Math.max(0, Math.sin(time * 2.1 + pr.x) - 0.92) * 12;
      ctx.rotate(Math.sin(time * 42) * 0.05 * hop);
    }
    const shown = drawStanding(ctx, t > 0.3 ? def.open : type, CHEST_SIZE * (t > 0.3 ? 1.1 : 1), 0, 3);
    ctx.restore();
    if (!shown) {
      sprites.drawFrame(ctx, 'chests', def.row * 2 + (pr.opened ? 1 : 0), pr.opened ? pr.openAnim || 15 : 0, 0, -5, 66, 62);
    }
    if (pr.opened) {
      if (burst > 0) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = burst;
        ctx.drawImage(glowSprite(def.glow), -20, -110, 40, 130);
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
      }
    } else if (type !== 'chest_wood') {
      const need = type === 'chest_mythic' ? 2 : 1;
      const ok = keys >= need;
      this.sign(ctx, ok ? 'Öppna' : need > 1 ? `${need} nycklar` : 'Nyckel', ok ? '#7dffc6' : '#ffdc8a', 0, -46 + Math.sin(time * 6) * 2.5);
    }
  }

  /** Small word plate floating over something. */
  sign(ctx: CanvasRenderingContext2D, text: string, color: string, x: number, y: number, size = 17): void {
    ctx.font = `800 ${size}px ${WORLD_FONT}`;
    ctx.textAlign = 'center';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(4,8,11,0.88)';
    ctx.strokeText(text, x, y);
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
  }
}

