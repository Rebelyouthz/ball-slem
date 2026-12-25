import { toothFairy } from '../Fairy';
import { specimen } from './Specimen';
import { lastLooks } from '../../rpg/LastLooks';
import { tr } from '../../i18n';
import type { Lantern, Pickup, PickupKind, Platform, WorldProp } from '../../world/Entities';
import { coinGlint, drawCoin } from '../Coin';
import { drawGlow, flicker, glowSprite } from '../GlowSprites';
import { BAKE, drawSign, drawStamp, drawStanding, worldArt, WorldPicture } from './WorldArt';

const PICKUPS: Record<PickupKind, { art: WorldPicture; size: number; glow: string }> = {
  gem: { art: 'cur_gems', size: 38, glow: '#ff5fd2' },
  heal: { art: 'shop_heal', size: 42, glow: '#5dff8f' },
  plasma: { art: 'cur_plasma', size: 40, glow: '#38e8ff' },
  chrono: { art: 'pk_chrono', size: 42, glow: '#c074ff' },
  shield: { art: 'pk_shield', size: 44, glow: '#38e8ff' },
  shard: { art: 'cur_shards', size: 42, glow: '#2ef79f' },
  gold: { art: 'cur_gold', size: 27, glow: '#ffcb52' },
  key: { art: 'cur_key', size: 46, glow: '#ffcb52' },
};

export const CHESTS = {
  chest_wood: { open: 'chest_wood_open', glow: '#ffb04a', idle: 0.12 },
  chest_gold: { open: 'chest_gold_open', glow: '#ffcb52', idle: 0.42 },
  chest_cyber: { open: 'chest_cyber_open', glow: '#38e8ff', idle: 0.42 },
  chest_mythic: { open: 'chest_mythic_open', glow: '#c074ff', idle: 0.6 },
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
      if (lt.hook) {
        drawGlow(ctx, '#7dffb0', lx, ly, 46, 0.3 + 0.1 * Math.sin(time * 3 + lt.len));
        ctx.save();
        ctx.translate(lx, ly);
        ctx.rotate(-lt.angle * 0.8);
        drawStamp(ctx, 'sd_hook', 62, 0, -10);
        ctx.restore();
        continue;
      }
      const f = flicker(time, lt.ax);
      if (!lt.spent) drawGlow(ctx, lt.color, lx, ly + 4, 92, 0.34 + 0.12 * f);
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(-lt.angle * 0.8);
      if (!drawStamp(ctx, 'pr_lantern', 40, 0, 6)) {
        ctx.fillStyle = lt.color;
        ctx.fillRect(-6, -6, 12, 16);
      }
      ctx.restore();
      if (!lt.spent) drawGlow(ctx, lt.color, lx, ly + 7, 17, 0.75);
      else {
        ctx.fillStyle = "#182841cd";
        ctx.beginPath(); ctx.ellipse(lx, ly + 6, 8, 10, -lt.angle * .8, 0, Math.PI * 2); ctx.fill();
      }
    }
  }

  pickups(ctx: CanvasRenderingContext2D, list: readonly Pickup[], time: number, back: number): void {
    for (const pk of list) {
      const x = pk.x + (pk.fromX === undefined ? 0 : (pk.fromX - pk.x) * back);
      const def = PICKUPS[pk.kind];
      const y = pk.y + (pk.fromY === undefined ? 0 : (pk.fromY - pk.y) * back) + Math.sin(time * 4.5 + pk.x) * 4;
      if(pk.fairy) {
        const {elapsed, duration, dx, dy}=pk.fairy;
        const u=Math.min(1,elapsed/duration);
        toothFairy(ctx,x+dx*(1-u),y-23+dy*(1-u)-67*Math.sin(u*Math.PI),time,u<1?-Math.sign(dx):Math.sign(dx),u===1);
      }
      if (pk.reeled && pk.fromX !== undefined && pk.fromY !== undefined) {
        const angle = Math.atan2(pk.fromY - pk.y, pk.fromX - pk.x);
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(angle);
        for (let i = 0; i < 3; i++) {
          const wiggle = Math.sin(time * 23 + i * 1.6) * (2 + i);
          ctx.beginPath();
          ctx.ellipse(14 + i * 12, wiggle, 9 - i * 2, 4 - i, 0, 0, Math.PI * 2);
          ctx.fillStyle = i === 0 ? '#3dffdb' : '#52ffdab0';
          ctx.fill();
          ctx.fillStyle = '#e6fff6';
          ctx.fillRect(12 + i * 12, wiggle - 2, 4 - i, 1.6);
        }
        ctx.restore();
      }
      drawGlow(ctx, def.glow, x, y, def.size * 0.95, 0.34 + 0.12 * Math.sin(time * 5 + pk.x));
      if (pk.kind === 'gold') {
        // Thrown out of something it tumbles, and hanging in the air it turns slowly.
        const fast = Math.min(1, Math.hypot(pk.vx ?? 0, pk.vy ?? 0) / 260);
        const turn = time * (3.4 + fast * 9) + pk.x * 0.02 + (pk.anim ?? 0);
        drawCoin(ctx, x, y, def.size, turn, fast * Math.sin(time * 7 + (pk.anim ?? 0)) * 0.8);
        const glint = coinGlint(turn);
        if (glint > 0.1) drawGlow(ctx, '#fffbe0', x - 5, y - 6, 15, glint);
        continue;
      }
      const s = worldArt.stamp(def.art, def.size);
      if (!s) continue;
      const w = s.width / BAKE;
      const h = s.height / BAKE;
      ctx.drawImage(s, x - w / 2, y - h / 2, w, h);
      const wink = Math.sin(time * 2.3 + pk.x * 0.7);
      if (wink > 0.9) drawGlow(ctx, '#ffffff', x - w * 0.18, y - h * 0.24, 13, (wink - 0.9) * 9);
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
          drawStanding(ctx, 'pr_tnt', 52, 0, FOOT);
          drawGlow(ctx, '#ffc247', 1, -FOOT - 8, pr.lit ? 20 : 11, 0.5 + 0.5 * flicker(time * 3, pr.x));
          break;
        }
        case 'remains': {
          const look=pr.face && lastLooks.find(l=>l.id===pr.face);
          if(look) {
            ctx.save();
            ctx.translate(0,-54+Math.sin(time*3)*4);
            drawGlow(ctx,look.tint,0,0,54,.68);
            ctx.globalAlpha*=.87;
            specimen(ctx,look.id,time,time%2.6);
            ctx.restore();
          }
          // It still breathes, a little.
          const b = 1 + 0.045 * Math.sin(time * 2.4);
          drawGlow(ctx, '#2ef79f', 0, 0, 76, 0.4 + 0.12 * Math.sin(time * 2.4));
          drawGlow(ctx, '#ffcb52', 0, -14, 34, 0.35 + 0.15 * Math.sin(time * 5));
          ctx.save();
          ctx.translate(0, FOOT);
          ctx.scale(2 - b, b);
          drawStanding(ctx, 'st_remains', 74, 0, 0);
          ctx.restore();
          for (let i = 0; i < 3; i++) {
            const wink = Math.sin(time * 3.1 + i * 2.1);
            if (wink > 0.8) drawGlow(ctx, '#fff3c4', (i - 1) * 15, -8 - (i % 2) * 7, 12, (wink - 0.8) * 4.5);
          }
          break;
        }
        case 'crystal':
          drawGlow(ctx, '#38e8ff', 0, 0, 52, 0.42 + 0.14 * Math.sin(time * 3 + pr.x));
          drawStanding(ctx, 'pr_crystal', 54, 0, FOOT);
          break;
        case 'vent':
          drawStanding(ctx, 'pr_vent', 56, 0, FOOT);
          for (let i = 0; i < 4; i++) {
            const t = (time * 0.8 + i / 4) % 1;
            drawGlow(ctx, '#dff4fb', Math.sin(i * 2 + time) * 7, -t * 70, 13 + t * 20, 0.34 * (1 - t));
          }
          break;
        case 'autodoc':
          drawGlow(ctx, '#2ef79f', 0, -8, 56, pr.used ? 0.1 : 0.4 + 0.1 * flicker(time, 3));
          if (pr.used) ctx.globalAlpha = 0.6;
          drawStanding(ctx, 'pr_autodoc', 66, 0, FOOT);
          break;
        case 'altar':
        case 'relic':
          drawGlow(ctx, '#c074ff', 0, -12, 54, 0.46 + 0.16 * flicker(time * 1.3, pr.x));
          drawStanding(ctx, 'pr_altar', 60, 0, FOOT);
          break;
        case 'crate':
          drawStanding(ctx, 'pr_crate', 50, 0, FOOT);
          break;
      }
    }
    ctx.restore();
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
    drawStanding(ctx, t > 0.3 ? def.open : type, CHEST_SIZE * (t > 0.3 ? 1.1 : 1), 0, 3);
    ctx.restore();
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
      if (!pr.free) drawSign(ctx, ok ? tr`Öppna` : need > 1 ? tr`${need} nycklar` : tr`Nyckel`, ok ? '#7dffc6' : '#ffdc8a', 0, -46 + Math.sin(time * 6) * 2.5);
    }
  }
}
