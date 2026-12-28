import { anyChest, CHEST_KINDS, isClassic, type ChestAct } from '../../rpg/catalog/ChestKinds';
import { grades } from '../../rpg/Grade';
import type { RewardChestTier } from '../../rpg/catalog/Chests';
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
  lamp: { art: 'pr_lantern', size: 62, glow: '#ffb347' },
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

/** Small life in the containers, so that one wonders what is in there. */
function idle(ctx: CanvasRenderingContext2D, act: ChestAct, t: number): void {
  const beat = Math.max(0, Math.sin(t * 4.6)) ** 10;
  if (act === 'breathe' || act === 'grab') ctx.scale(1 + beat * 0.05, 1 + beat * 0.07);
  else if (act === 'chomp') ctx.scale(1, 1 + Math.max(0, Math.sin(t * 1.7) - 0.8) * 0.9 * Math.abs(Math.sin(t * 22)));
  else if (act === 'panic') ctx.translate(Math.sin(t * 40) * Math.max(0, Math.sin(t * 1.3) - 0.6) * 2.4, 0);
  else if (act === 'tick') ctx.rotate(Math.sign(Math.sin(t * 6)) * 0.025);
  else if (act === 'float') ctx.translate(0, -2 - Math.sin(t * 2) * 1.6);
  else if (act === 'swing') ctx.rotate(Math.sin(t * 2.2) * 0.07);
}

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

  /** Three moths to a lamp. They have no plans, and they scatter when somebody comes swinging. */
  private moths(ctx: CanvasRenderingContext2D, x: number, y: number, t: number, scared: number): void {
    ctx.fillStyle = '#efe3c4';
    for (let i = 0; i < 3; i++) {
      const s = 1.5 + i * 0.63, a = t * s + i * 2.1, far = 20 + i * 8 + 7 * Math.sin(t * 2.3 + i * 4) + scared * 46;
      const mx = x + Math.cos(a) * far, my = y + 2 + Math.sin(a * 1.37) * far * 0.7, flap = Math.abs(Math.sin(t * (24 + i * 5)));
      ctx.globalAlpha = 0.85 - scared * 0.45;
      ctx.beginPath();
      ctx.ellipse(mx - 1.6, my, 2.4 * flap + 0.4, 1.7, 0.5, 0, Math.PI * 2);
      ctx.ellipse(mx + 1.6, my, 2.4 * flap + 0.4, 1.7, -0.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  lanterns(ctx: CanvasRenderingContext2D, list: readonly Lantern[], time: number, vexX = -999, vexY = -999): void {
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
      if (!lt.spent) {
        drawGlow(ctx, lt.color, lx, ly + 4, 92, 0.34 + 0.12 * f);
        // What it throws on the dust below it.
        drawGlow(ctx, lt.color, lx + Math.sin(lt.angle) * 40, ly + 96, 58, 0.13 + 0.03 * f, 120);
        this.moths(ctx, lx, ly, time + lt.ax, Math.max(0, 1 - Math.hypot(vexX - lx, vexY - ly) / 120));
      }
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
      if (pk.kind === 'lamp') {
        // The only warm light down there, and it blinks three and two.
        const beat = time % 3.2, knock = [0, 0.3, 0.6, 1.3, 1.6].some((k) => beat >= k && beat < k + 0.12) ? 1 : 0;
        drawGlow(ctx, '#ff9a2e', x, y, 150, 0.4 + knock * 0.25);
        drawGlow(ctx, '#ffe9a8', x, y + 4, 44, 0.8 + knock * 0.2);
      }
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
    const kind = (pr.kind ??= anyChest(type.slice(6) as RewardChestTier));
    const { act, light, grade } = CHEST_KINDS[kind];
    const glow = grades[grade].color;
    // 0..15 while the lid opens.
    const t = pr.opened ? Math.min(1, (pr.openAnim ?? 15) / 15) : 0;
    const burst = pr.opened ? Math.sin(Math.min(1, t * 1.15) * Math.PI) : 0;
    drawGlow(ctx, glow, 0, 0, 58 + burst * 60, pr.opened ? 0.3 + burst * 0.7 : def.idle * 0.8 + 0.1 * Math.sin(time * 3 + pr.x));
    // The floor under it says how fine it is, also when the light around is another.
    drawGlow(ctx, glow, 0, FOOT, 44 + grade * 3, 0.45 + grade * 0.09, 7);

    ctx.save();
    ctx.translate(0, FOOT);
    if (pr.opened) ctx.scale(1 + burst * 0.22 - (t < 0.2 ? 0.18 : 0), 1 - burst * 0.1 + (t < 0.2 ? 0.26 : Math.sin(t * 11) * 0.12 * (1 - t)));
    else if (type !== 'chest_wood') {
      // Better chests give a small hop now and then to catch the eye.
      const hop = Math.max(0, Math.sin(time * 2.1 + pr.x) - 0.92) * 12;
      ctx.rotate(Math.sin(time * 42) * 0.05 * hop);
    }
    if (!pr.opened && !isClassic(kind)) idle(ctx, act, time + pr.x);
    const open = t > 0.12;
    if (isClassic(kind)) drawStanding(ctx, open ? def.open : type, CHEST_SIZE * (open ? 1.1 : 1), 0, 3);
    else drawStanding(ctx, `chest_${kind}${open ? '_open' : ''}` as WorldPicture, 52 * (open ? 1.1 : 1), 0, 1);
    ctx.restore();
    if (pr.opened) {
      if (burst > 0) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = burst;
        ctx.drawImage(glowSprite(light), -24, -126, 48, 150);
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
