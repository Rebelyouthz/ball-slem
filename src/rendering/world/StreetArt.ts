import { H, UPRIGHT, W } from '../../core/Constants';
import type { GameSimulation } from '../../game/GameSimulation';
import { limitOf, MARKS, ringing, STREET, type Street } from '../../game/side/Street';
import type { Tunnel } from '../../game/side/Tunnel';
import { tr } from '../../i18n';
import { drawGlow } from '../GlowSprites';
import { drawStanding, WORLD_FONT, worldArt } from './WorldArt';

type Ctx = CanvasRenderingContext2D;
const { sin, cos, PI, min, max, floor, abs } = Math;
/** Where in the painting one walks, along the boards and the ridge. */
const STAND = 0.828;
/** The loudspeakers in the painting, as shares of it. */
const HORNS = [[0.302, 0.2], [0.45, 0.215], [0.9, 0.14]] as const;

/** The street that sank on a Tuesday. */
export class StreetArt {
  private size(t: Tunnel): { w: number; h: number; top: number } {
    const h = max((t.floor + 8) / STAND, H * (UPRIGHT ? 0.86 : 1.12));
    return { w: h * (2333 / 1000), h, top: t.floor + 8 - h * STAND };
  }

  /** The painting is the ground itself, so it moves exactly as fast as Vex rolls. Every other piece is mirrored. */
  back(ctx: Ctx, sim: GameSimulation, t: Tunnel, time: number, bleed = 60): void {
    const s = t.street!;
    ctx.fillStyle = '#06161a';
    ctx.fillRect(-bleed, -60, W + 2 * bleed, H + 120);
    const img = worldArt.image('zone-street');
    const { w, h, top } = this.size(t);
    const off = t.gone + 200;
    for (let i = floor((off - bleed) / w); i * w - off < W + bleed; i++) {
      const x = i * w - off, flip = i % 2 !== 0;
      if (img) {
        ctx.save();
        if (flip) {
          ctx.translate(x + w, top);
          ctx.scale(-1, 1);
          ctx.drawImage(img, 0, 0, w + 1, h);
        } else ctx.drawImage(img, x, top, w + 1, h);
        ctx.restore();
      }
      if (bleed === 60) for (const [hx, hy] of HORNS) this.horn(ctx, x + (flip ? 1 - hx : hx) * w, top + hy * h, s, time);
    }
    // Night over all of it, so what one stands on is what is seen.
    const v = ctx.createLinearGradient(0, 0, 0, t.floor);
    v.addColorStop(0, 'rgba(3,14,18,.62)');
    v.addColorStop(0.7, 'rgba(3,14,18,.3)');
    v.addColorStop(1, 'rgba(3,14,18,.06)');
    ctx.fillStyle = v;
    ctx.fillRect(-bleed, -60, W + 2 * bleed, t.floor + 60);
    const low = top + h, deep = ctx.createLinearGradient(0, low - 110, 0, low);
    deep.addColorStop(0, 'rgba(4,16,19,0)');
    deep.addColorStop(1, '#04100f');
    ctx.fillStyle = deep;
    ctx.fillRect(-bleed, low - 110, W + 2 * bleed, 111);
    ctx.fillStyle = '#04100f';
    ctx.fillRect(-bleed, low, W + 2 * bleed, H);
    if (bleed > 60) return;
    this.eye(ctx, s, sim.player.x, sim.player.y, time);
    this.tower(ctx, t, s, time);
    this.water(ctx, sim, t, time);
    this.glass(ctx, t, s);
    this.lamps(ctx, t, s, time);
    this.door(ctx, t, s, time);
  }

  /** The rings that go out from a loudspeaker are red the louder it is. They listen the wrong way round. */
  private horn(ctx: Ctx, x: number, y: number, s: Street, time: number): void {
    if (x < -120 || x > W + 120) return;
    const near = min(1, s.noise / limitOf(s));
    drawGlow(ctx, s.alarm > 0.02 ? '#ff3b30' : '#7de8d2', x, y, 70 + s.alarm * 60, 0.25 + s.alarm * 0.7);
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 3; i++) {
      const r = 1 - ((time * (0.5 + near) + i / 3) % 1);
      ctx.strokeStyle = s.alarm > 0.02 ? `rgba(255,80,64,${(1 - r) * 0.8})` : `rgba(140,240,220,${(1 - r) * 0.4 * near})`;
      ctx.beginPath();
      ctx.arc(x, y, 16 + r * 64, 0, 7);
      ctx.stroke();
    }
  }

  /** Overseer-9 opens one eye. */
  private eye(ctx: Ctx, s: Street, px: number, py: number, time: number): void {
    const open = s.seen > 0 ? 1 : s.alarm;
    const x = W / 2, y = UPRIGHT ? H * 0.2 : 86, r = UPRIGHT ? 62 : 54;
    if (open < 0.02) {
      ctx.strokeStyle = 'rgba(160,60,50,.45)';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x - r, y);
      ctx.quadraticCurveTo(x, y + 13, x + r, y);
      ctx.stroke();
      return;
    }
    drawGlow(ctx, '#ff2a1a', x, y, r * 3.6, open * 0.85);
    if (s.seen > 0) {
      // Found: a beam straight at whoever could not be quiet.
      const a = Math.atan2(py - y, px - x);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(a);
      const beam = ctx.createLinearGradient(0, 0, 900, 0);
      beam.addColorStop(0, 'rgba(255,60,40,.55)');
      beam.addColorStop(1, 'rgba(255,60,40,0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(900, -130);
      ctx.lineTo(900, 130);
      ctx.fill();
      ctx.restore();
    }
    const lid = r * 0.74 * open;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x - r, y);
    ctx.quadraticCurveTo(x, y - lid * 2, x + r, y);
    ctx.quadraticCurveTo(x, y + lid * 2, x - r, y);
    ctx.fillStyle = '#1a0504';
    ctx.fill();
    ctx.lineWidth = 7;
    ctx.strokeStyle = '#3b1410';
    ctx.stroke();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#d9643e';
    ctx.stroke();
    ctx.clip();
    const d = max(1, Math.hypot(px - x, py - y));
    const ix = x + ((px - x) / d) * 16, iy = y + ((py - y) / d) * 9;
    const g = ctx.createRadialGradient(ix, iy, 2, ix, iy, r * 0.56);
    g.addColorStop(0, '#fff2c0');
    g.addColorStop(0.24, '#ff7a2a');
    g.addColorStop(0.7, '#c4170f');
    g.addColorStop(1, '#3a0503');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(ix, iy, r * 0.56, 0, 7);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,200,120,.5)';
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * PI * 2 + time * 0.6;
      ctx.beginPath();
      ctx.moveTo(ix + cos(a) * r * 0.2, iy + sin(a) * r * 0.2);
      ctx.lineTo(ix + cos(a) * r * 0.5, iy + sin(a) * r * 0.5);
      ctx.stroke();
    }
    ctx.fillStyle = '#080100';
    ctx.beginPath();
    ctx.arc(ix, iy, r * 0.17, 0, 7);
    ctx.fill();
    ctx.restore();
  }

  /** The bell nobody pulls. While it swings nobody is heard. */
  private tower(ctx: Ctx, t: Tunnel, s: Street, time: number): void {
    const x = STREET.tower + 306 - t.gone, foot = t.floor;
    const rings = ringing(s);
    if (x > -420 && x < W + 420) {
      // The stair is built into it: stone behind the steps.
      ctx.fillStyle = 'rgba(16,30,34,.94)';
      ctx.fillRect(x - 268, foot - 40, 540, 60);
      const rock = worldArt.image('wl_city');
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(x - 270, foot + 6);
      for (let i = 0; i < 6; i++) {
        ctx.lineTo(x - 266 + i * 88, foot - 62 * (i + 1) + 14);
        ctx.lineTo(x - 178 + i * 88, foot - 62 * (i + 1) + 14);
      }
      ctx.lineTo(x + 344, foot - 358);
      ctx.lineTo(x + 344, foot + 6);
      ctx.closePath();
      ctx.fillStyle = '#1b2c30';
      ctx.fill();
      ctx.save();
      ctx.clip();
      if (rock) {
        const rw = 220, rh = (rock.naturalHeight / rock.naturalWidth) * rw;
        for (let ry = foot + 10; ry > foot - 420; ry -= rh - 2) for (let rx = x - 280; rx < x + 350; rx += rw - 2) ctx.drawImage(rock, rx, ry - rh, rw, rh);
      }
      // Lit from the left, wet at the foot, and a window where somebody has left a light on.
      const lit = ctx.createLinearGradient(x - 270, 0, x + 344, 0);
      lit.addColorStop(0, 'rgba(70,120,116,.18)');
      lit.addColorStop(0.55, 'rgba(4,14,17,.42)');
      lit.addColorStop(1, 'rgba(2,8,10,.8)');
      ctx.fillStyle = lit;
      ctx.fillRect(x - 280, foot - 420, 640, 440);
      const damp = ctx.createLinearGradient(0, foot - 120, 0, foot + 6);
      damp.addColorStop(0, 'rgba(20,120,96,0)');
      damp.addColorStop(1, 'rgba(24,140,104,.4)');
      ctx.fillStyle = damp;
      ctx.fillRect(x - 280, foot - 120, 640, 130);
      ctx.restore();
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#04100f';
      ctx.stroke();
      ctx.restore();
      drawGlow(ctx, '#ffb45a', x + 226, foot - 214, 110, 0.55 + 0.07 * sin(time * 6));
      ctx.fillStyle = '#04100f';
      ctx.beginPath();
      ctx.roundRect(x + 200, foot - 256, 52, 84, [26, 26, 3, 3]);
      ctx.fill();
      ctx.fillStyle = '#ffc56b';
      ctx.beginPath();
      ctx.roundRect(x + 206, foot - 250, 40, 72, [20, 20, 2, 2]);
      ctx.fill();
      ctx.fillStyle = '#04100f';
      ctx.fillRect(x + 224, foot - 250, 4, 72);
      ctx.fillRect(x + 206, foot - 218, 40, 4);
    }
    // The bell itself hangs in the roof of the cave where it can always be seen.
    const bx = UPRIGHT ? W * 0.8 : W * 0.83, by = UPRIGHT ? H * 0.13 : 50;
    const swing = rings ? 0.5 * sin(time * 5.6) : 0.04 * sin(time);
    const soon = !rings && s.bell > 9.5 - 3.4 - 1.6;
    drawGlow(ctx, rings ? '#7dffc6' : '#ffd98a', bx, by + 34, rings ? 110 : 60, rings ? 0.75 : soon ? 0.3 + 0.3 * sin(time * 14) : 0.18);
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(swing);
    const brass = ctx.createLinearGradient(-26, 0, 26, 0);
    brass.addColorStop(0, '#fff0b8');
    brass.addColorStop(0.35, '#d9a13a');
    brass.addColorStop(1, '#6a4210');
    ctx.fillStyle = '#120a02';
    ctx.beginPath();
    ctx.moveTo(-9, 2);
    ctx.bezierCurveTo(-30, 14, -20, 40, -35, 54);
    ctx.lineTo(35, 54);
    ctx.bezierCurveTo(20, 40, 30, 14, 9, 2);
    ctx.closePath();
    ctx.lineWidth = 7;
    ctx.strokeStyle = '#120a02';
    ctx.stroke();
    ctx.fillStyle = brass;
    ctx.fill();
    ctx.fillStyle = '#3a2408';
    ctx.beginPath();
    ctx.arc(-swing * 34, 58, 8, 0, 7);
    ctx.fill();
    ctx.restore();
    if (rings) {
      ctx.lineWidth = 3;
      for (let i = 0; i < 3; i++) {
        const r = (time * 0.8 + i / 3) % 1;
        ctx.strokeStyle = `rgba(125,255,198,${(1 - r) * 0.6})`;
        ctx.beginPath();
        ctx.arc(bx, by + 30, 36 + r * 90, 0, 7);
        ctx.stroke();
      }
    }
  }

  private water(ctx: Ctx, sim: GameSimulation, t: Tunnel, time: number): void {
    for (const pl of sim.platforms) {
      if (pl.patch?.kind !== 'water' || pl.rock !== 'floor' || pl.x > W + 60 || pl.x + pl.w < -60) continue;
      const y = t.floor, x = pl.x + 6, w = pl.w - 12;
      const g = ctx.createLinearGradient(0, y - 14, 0, y + 40);
      g.addColorStop(0, 'rgba(70,214,190,.85)');
      g.addColorStop(0.3, 'rgba(20,110,108,.9)');
      g.addColorStop(1, 'rgba(4,28,32,.96)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(x, y + 40);
      for (let i = 0; i <= 24; i++) ctx.lineTo(x + (i / 24) * w, y - 12 + sin(time * 2.4 + i * 0.9 + t.gone * 0.01) * 2.6);
      ctx.lineTo(x + w, y + 40);
      ctx.fill();
      ctx.strokeStyle = 'rgba(210,255,246,.75)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i <= 24; i++) ctx.lineTo(x + (i / 24) * w, y - 12 + sin(time * 2.4 + i * 0.9 + t.gone * 0.01) * 2.6);
      ctx.stroke();
    }
  }

  /** Bottles, tiles and one very old piano key. */
  private glass(ctx: Ctx, t: Tunnel, s: Street): void {
    for (const l of s.loud) {
      const from = l.x - t.gone;
      if (from > W + 40 || from + l.w < -40) continue;
      for (let i = 0; i < l.w / 13; i++) {
        const k = (i * 7919) % 97, x = from + i * 13 + (k % 7), y = t.floor + 2 - (k % 5), r = 5 + (k % 9), a = k * 0.7;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(a);
        ctx.beginPath();
        // No two pieces broke the same way.
        const n = 4 + (k % 2);
        for (let c = 0; c < n; c++) {
          const ca = (c / n) * PI * 2, cr = r * (0.55 + 0.6 * abs(sin(k * 1.7 + c * 2.3)));
          ctx.lineTo(cos(ca) * cr * 1.25, sin(ca) * cr * 0.7);
        }
        ctx.closePath();
        ctx.fillStyle = k % 5 === 0 ? '#a4472c' : k % 5 === 1 ? 'rgba(96,176,120,.85)' : k % 5 === 2 ? 'rgba(226,190,110,.85)' : 'rgba(176,236,226,.8)';
        ctx.fill();
        ctx.lineWidth = 1.6;
        ctx.strokeStyle = '#061012';
        ctx.stroke();
        ctx.restore();
        if (k % 11 === 0) drawGlow(ctx, '#e8fffa', x, y - 4, 16, 0.5);
      }
    }
  }

  /** A lamp that has been lit is a place to come back to. */
  private lamps(ctx: Ctx, t: Tunnel, s: Street, time: number): void {
    MARKS.forEach((m, i) => {
      const x = m - t.gone - 34;
      if (x < -120 || x > W + 120 || !i) return;
      const lit = i <= s.mark;
      if (lit) drawGlow(ctx, '#ffc765', x, t.floor - 74, 120, 0.6 + 0.08 * sin(time * 9 + i));
      ctx.globalAlpha = lit ? 1 : 0.62;
      drawStanding(ctx, 'rb_lamp', 96, x, t.floor + 4);
      ctx.globalAlpha = 1;
    });
  }

  /** Number seven. Somebody has measured somebody on the doorpost, once a year. */
  private door(ctx: Ctx, t: Tunnel, s: Street, time: number): void {
    const x = s.door - t.gone + 116, y = t.floor + 4;
    if (x < -260 || x > W + 260) return;
    drawGlow(ctx, '#ffb45a', x, y - 130, 290, 0.42 + 0.05 * sin(time * 7));
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1.55, 1.55);
    ctx.translate(-x, -y);
    ctx.fillStyle = '#0b0705';
    ctx.beginPath();
    ctx.roundRect(x - 62, y - 186, 124, 188, [12, 12, 0, 0]);
    ctx.fill();
    const wood = (wx: number, wy: number, w: number, h: number): void => {
      const g = ctx.createLinearGradient(wx, 0, wx + w, 0);
      g.addColorStop(0, '#a77442');
      g.addColorStop(0.5, '#7a4f2a');
      g.addColorStop(1, '#4a2d15');
      ctx.fillStyle = g;
      ctx.fillRect(wx, wy, w, h);
      ctx.strokeStyle = '#150b04';
      ctx.lineWidth = 3;
      ctx.strokeRect(wx, wy, w, h);
    };
    const inside = ctx.createLinearGradient(0, y - 170, 0, y);
    inside.addColorStop(0, '#5a3214');
    inside.addColorStop(1, '#d98a35');
    ctx.fillStyle = inside;
    ctx.fillRect(x - 46, y - 172, 92, 172);
    wood(x - 82, y - 196, 40, 198);
    wood(x + 42, y - 196, 26, 198);
    wood(x - 88, y - 212, 162, 24);
    ctx.fillStyle = '#ffe2a0';
    ctx.font = `800 20px ${WORLD_FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('7', x - 6, y - 194);
    // Four, five, six. And nothing after that.
    ctx.textAlign = 'left';
    ctx.font = `700 13px ${WORLD_FONT}`;
    ctx.strokeStyle = ctx.fillStyle = '#fff3cf';
    ctx.lineWidth = 2;
    [[4, 74], [5, 92], [6, 112]].forEach(([age, up]) => {
      ctx.beginPath();
      ctx.moveTo(x - 80, y - up);
      ctx.lineTo(x - 64, y - up);
      ctx.stroke();
      ctx.fillText(String(age), x - 60, y - up + 5);
    });
    ctx.save();
    ctx.translate(x - 72, y - 126);
    ctx.rotate(-0.06);
    ctx.font = `800 15px ${WORLD_FONT}`;
    ctx.fillText('ELVA', -7, 0);
    ctx.restore();
    ctx.restore();
  }

  /** The meter, in front of everything: how loud, and how loud is too loud. */
  front(ctx: Ctx, s: Street, time: number): void {
    const x = W / 2, y = UPRIGHT ? H * 0.335 : 226, r = 74;
    const limit = limitOf(s), rings = ringing(s);
    const angle = (v: number): number => PI + min(1, max(0, v / 80)) * PI;
    ctx.save();
    ctx.globalAlpha = 0.94;
    ctx.fillStyle = 'rgba(4,14,16,.82)';
    ctx.beginPath();
    ctx.arc(x, y, r + 16, PI, 0);
    ctx.lineTo(x + r + 16, y + 26);
    ctx.lineTo(x - r - 16, y + 26);
    ctx.fill();
    ctx.lineCap = 'butt';
    ctx.lineWidth = 13;
    const arc = (a: number, b: number, color: string): void => {
      ctx.strokeStyle = color;
      ctx.beginPath();
      ctx.arc(x, y, r, angle(a), angle(b));
      ctx.stroke();
    };
    arc(0, limit, rings ? '#7dffc6' : '#2f9c79');
    arc(limit, 80, rings ? '#4f8f7c' : s.alarm > 0.05 && sin(time * 26) > 0 ? '#ffb0a0' : '#d8392c');
    ctx.strokeStyle = '#04100f';
    ctx.lineWidth = 2;
    for (let i = 1; i < 8; i++) {
      const a = angle(i * 10);
      ctx.beginPath();
      ctx.moveTo(x + cos(a) * (r - 7), y + sin(a) * (r - 7));
      ctx.lineTo(x + cos(a) * (r + 7), y + sin(a) * (r + 7));
      ctx.stroke();
    }
    const a = angle(s.noise) + (s.noise > limit ? sin(time * 60) * 0.03 : 0);
    ctx.lineCap = 'round';
    ctx.lineWidth = 7;
    ctx.strokeStyle = '#04100f';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + cos(a) * (r - 4), y + sin(a) * (r - 4));
    ctx.stroke();
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = '#fff6da';
    ctx.stroke();
    ctx.fillStyle = '#e8c06a';
    ctx.beginPath();
    ctx.arc(x, y, 8, 0, 7);
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.font = `800 22px ${WORLD_FONT}`;
    ctx.fillStyle = rings ? '#7dffc6' : abs(s.noise) > limit ? '#ff8a7a' : '#e6fff7';
    ctx.fillText(rings ? tr`Klockan slår: SPRING` : `${Math.round(s.noise)} dB`, x, y + 21);
    ctx.restore();
  }
}
