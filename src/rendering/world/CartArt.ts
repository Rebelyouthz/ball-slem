import { H, UPRIGHT, W } from '../../core/Constants';
import { type Cart, DROP, lead, railY, screenX, screenY } from '../../game/cart/Cart';
import { heightAt, LEGS, LOW, needOf, ROOF, type Thing, type ThingKind } from '../../game/cart/Line';
import { tr } from '../../i18n';
import { input } from '../../input/InputManager';
import { drawGlow } from '../GlowSprites';
import { drawSign, drawStamp, drawStanding, makeCanvas, rrect, worldArt, type WorldPicture } from './WorldArt';

type Ctx = CanvasRenderingContext2D;
const { PI, sin, cos, max, min, floor, abs } = Math;

/** The pictures of the ride. They are fetched when somebody is about to take it. */
export const CART_ART = [
  'mc_whole', 'mc_dent', 'mc_hole', 'mc_torn', 'mc_half', 'mc_plank', 'mc_wheel', 'mc_hot', 'mb_sit', 'mb_left', 'mb_right', 'mb_duck', 'mb_hop', 'mb_fire', 'mb_look', 'mb_empty',
  'mo_beam', 'mo_log', 'mo_crates', 'mo_tnt', 'mo_lamps', 'mo_door', 'mo_boulder', 'mo_gear', 'mo_foes', 'mo_foesfall', 'mo_bat', 'mo_horn',
  'mf_gear', 'mf_bats', 'mf_beam', 'mf_rock', 'mf_barrel', 'mf_hook', 'mf_green', 'mf_red', 'mf_steam', 'mf_coins', 'mf_bones', 'mf_goat',
  'zone-cart-station', 'zone-cart-hill', 'zone-cart-bridge', 'zone-cart-coaster', 'zone-cart-drop', 'zone-cart-doors', 'zone-cart-tunnel', 'zone-cart-ice',
] as const;

const FAR = { station: 'station', hill: 'hill', bridge: 'bridge', coaster: 'coaster', drop: 'drop', wheel: 'ice' } as const;
const CARTS: readonly WorldPicture[] = ['mc_whole', 'mc_dent', 'mc_hole', 'mc_torn', 'mc_half', 'mc_plank'];
const COIN = 'cur_gold';

/** The ride, drawn from the side and from the front. The Vex from the side is the living one. */
export class CartArt {
  back(ctx: Ctx, c: Cart, t: number): void {
    if (c.leg.view === 'front') return this.tunnel(ctx, c, t);
    this.far(ctx, c, t);
    if (c.leg.id === 'drop' && c.grade < 0) return;
    this.track(ctx, c);
    for (const o of c.leg.things) if (o.s - c.s < W && o.s + o.w - c.s > -lead() - 260) this.thing(ctx, c, o, t);
    if (c.foes) this.company(ctx, c, t);
    if (c.leg.id === 'station') this.station(ctx, c, t);
  }

  /** Over Vex: the front side of the cart, and everything that is said about it. */
  front(ctx: Ctx, c: Cart, t: number): void {
    if (c.leg.view === 'side') {
      this.cart(ctx, c, t);
      this.shots(ctx, c);
      if (c.leg.speed > 300) this.wind(ctx, c, t);
    }
    if (c.leg.id === 'danger' && c.t < 2.4 && !c.save) this.doors(ctx, c);
    this.prompt(ctx, c, t);
    this.score(ctx, c);
    if (c.leg.id === 'wheel' && c.t < 1.6) {
      ctx.fillStyle = `rgba(240,252,255,${1 - c.t / 1.6})`;
      ctx.fillRect(-80, -80, W + 160, H + 160);
    }
    if (c.veil > 0) {
      const k = c.veil < 0.36 ? c.veil / 0.34 : 1 - (c.veil - 0.36) / 0.42;
      ctx.fillStyle = c.leg.id === 'ice' || c.leg.id === 'wheel' ? `rgba(240,252,255,${max(0, min(1, k))})` : `rgba(2,4,6,${max(0, min(1, k))})`;
      ctx.fillRect(-80, -80, W + 160, H + 160);
    }
  }

  // ---------------------------------------------------------------- From the side

  private far(ctx: Ctx, c: Cart, t: number): void {
    ctx.fillStyle = '#05090b';
    ctx.fillRect(-80, -80, W + 160, H + 160);
    const img = worldArt.image(`zone-cart-${FAR[c.leg.id as keyof typeof FAR] ?? 'hill'}`);
    const falls = c.leg.id === 'drop' && c.grade < 0;
    if (img) {
      const h = H * (UPRIGHT ? 0.82 : 1.16);
      const w = (img.naturalWidth / img.naturalHeight) * h;
      const y = (UPRIGHT ? -20 : -H * 0.08) + c.eye * 0.24;
      if (falls) {
        // The world goes up past them, twice as fast as anybody would like.
        const off = c.t * 760;
        ctx.save();
        ctx.globalAlpha = max(0, 1 - c.t / 0.9);
        ctx.drawImage(img, -w * 0.1 - c.t * 60, y - off * 0.7, w, h);
        ctx.restore();
        const g = ctx.createLinearGradient(0, 0, 0, H);
        g.addColorStop(0, 'rgba(6,24,24,0.9)');
        g.addColorStop(1, 'rgba(30,140,90,0.6)');
        ctx.globalAlpha = min(1, c.t / 0.9);
        ctx.fillStyle = g;
        ctx.fillRect(-80, -80, W + 160, H + 160);
        ctx.globalAlpha = 1;
        ctx.strokeStyle = 'rgba(180,255,220,0.35)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        for (let i = 0; i < 26; i++) {
          const x = (i * 173.3) % W;
          const len = 60 + ((i * 37) % 120);
          const at = H + 160 - ((t * (900 + ((i * 53) % 500)) + i * 211) % (H + 340));
          ctx.moveTo(x, at);
          ctx.lineTo(x, at + len);
        }
        ctx.stroke();
      } else {
        const off = c.s * 0.26 + c.at * 90;
        for (let i = floor((off - 80) / w); i * w - off < W + 80; i++) {
          const x = i * w - off;
          if (abs(i) % 2) {
            ctx.save();
            ctx.translate(x + w, y);
            ctx.scale(-1, 1);
            ctx.drawImage(img, 0, 0, w + 1, h);
            ctx.restore();
          } else ctx.drawImage(img, x, y, w + 1, h);
        }
      }
    }
    if (falls) return;
    // What can be hit is lighter than what cannot.
    const calm = c.leg.id === 'bridge';
    const v = ctx.createLinearGradient(0, 0, 0, H);
    v.addColorStop(0, calm ? 'rgba(4,10,12,0.1)' : 'rgba(5,7,9,0.34)');
    v.addColorStop(0.6, calm ? 'rgba(4,10,12,0.16)' : 'rgba(5,7,9,0.44)');
    v.addColorStop(1, 'rgba(3,6,8,0.92)');
    ctx.fillStyle = v;
    ctx.fillRect(-80, -80, W + 160, H + 160);
    if (calm) drawGlow(ctx, '#3dffa0', W * 0.5, H * 1.02, W * 0.7, 0.32 + 0.06 * sin(t * 0.8), H * 0.4);
  }

  /** A tie seen end-on and a whole row in perspective. Paint the bevels and dogs once. */
  private readonly ties = new Map<string, HTMLCanvasElement>();
  private timber(view: 'end' | 'wood' | 'ice'): HTMLCanvasElement {
    const known = this.ties.get(view);
    if (known) return known;
    const end = view === 'end';
    const ice = view === 'ice';
    const width = end ? 24 : 200;
    const [image, g] = makeCanvas(end ? width : 700, 18);
    const wood = g.createLinearGradient(0, 0, 0, 18);
    wood.addColorStop(0, ice ? '#a2d9e8' : '#ba8759');
    wood.addColorStop(0.13, ice ? '#527e94' : '#745034');
    wood.addColorStop(0.65, ice ? '#405d71' : '#563720');
    wood.addColorStop(0.69, ice ? '#213c4a' : '#291b13');
    wood.addColorStop(1, '#100f0e');
    for (let x = 0; x < image.width; x += 250) {
      g.fillStyle = '#100d0b';
      g.fillRect(x, 0, width, 18);
      g.fillStyle = wood;
      g.fillRect(x + 2, 1, width - 4, 16);
      for (const offset of end ? [10] : [11, width - 16]) {
        g.fillStyle = '#251f1c';
        g.fillRect(x + offset, 5, 5, 5);
        g.fillStyle = ice ? '#b9f4ff' : '#c29767';
        g.fillRect(x + offset, 5, 4, 2);
      }
    }
    this.ties.set(view, image);
    return image;
  }

  /** Rail on sleepers on timber. Where it is gone there is only the timber's opinion. */
  private track(ctx: Ctx, c: Cart): void {
    const { leg } = c;
    const from = c.s - lead() - 80;
    const to = from + W + 160;
    const gaps = leg.things.filter((o) => o.kind === 'gap' && o.s < to && o.s + o.w > from);
    const solid = (s: number): boolean => !gaps.some((o) => s > o.s && s < o.s + o.w);
    const y = (s: number): number => screenY(c, heightAt(leg, s));
    const posts = new Path2D();
    const braces = new Path2D();
    for (let s = floor(from / 150) * 150; s < to; s += 150) {
      if (!solid(s)) continue;
      const x = screenX(c, s);
      const top = y(s) + 10;
      posts.moveTo(x, top);
      posts.lineTo(x, max(top + 40, H + 60));
      if (gaps.some(o => o.s < s + 150 && o.s + o.w > s)) continue;
      const nt = y(s + 150) + 10;
      braces.moveTo(x, top + 34);
      braces.lineTo(x + 150, nt + 170);
      braces.moveTo(x + 150, nt + 34);
      braces.lineTo(x, top + 170);
    }
    const stroke = (path: Path2D, width: number, color: string | CanvasGradient): void => {
      ctx.lineWidth = width;
      ctx.strokeStyle = color;
      ctx.stroke(path);
    };
    ctx.save();
    stroke(braces, 15, '#0c0805');
    stroke(braces, 9, '#39281b');
    stroke(posts, 24, '#0c0805');
    stroke(posts, 17, '#493120');
    ctx.translate(-5, 0);
    stroke(posts, 4, '#795336');
    ctx.restore();

    const tie = this.timber('end');
    for (let s = floor(from / 34) * 34; s < to; s += 34) {
      if (!solid(s - 12) || !solid(s + 12)) continue;
      const x = screenX(c, s);
      const left = y(s - 10);
      const right = y(s + 10);
      const top = (left + right) * 0.5 + 2;
      if (left === right) {
        ctx.drawImage(tie, x - 12, top);
      } else {
        ctx.save();
        ctx.translate(x, top);
        ctx.rotate(Math.atan2(right - left, 20));
        ctx.drawImage(tie, -12, 0);
        ctx.restore();
      }
    }

    // Sample once in world space. End each span at the exact lip of its gap.
    const rail = new Path2D();
    const span = (start: number, end: number): void => {
      if (start >= end) return;
      rail.moveTo(screenX(c, start), y(start));
      for (let s = (floor(start / 14) + 1) * 14; s < end; s += 14) {
        rail.lineTo(screenX(c, s), y(s));
      }
      rail.lineTo(screenX(c, end), y(end));
    };
    let start = from;
    for (const gap of gaps) {
      span(start, gap.s);
      start = gap.s + gap.w;
    }
    span(start, to);
    ctx.save();
    ctx.lineJoin = 'round';
    stroke(rail, 12, '#0a0d10');
    stroke(rail, 7.5, '#627484');
    // Shade the rolling surface under the wheels, then catch the cart lamp.
    ctx.translate(0, -2.6);
    if (!c.air && !c.lost && leg.id !== 'wheel') {
      const light = ctx.createLinearGradient(lead() - 90, 0, lead() + 150, 0);
      light.addColorStop(0, '#dff3ff');
      light.addColorStop(0.24, '#3c4248');
      light.addColorStop(0.48, '#3c4248');
      light.addColorStop(0.66, '#ffd28b');
      light.addColorStop(1, '#dff3ff');
      stroke(rail, 2.4, light);
    } else stroke(rail, 2.4, '#dff3ff');
    ctx.restore();
    // Torn ends, bent up and down.
    for (const o of gaps) {
      for (const [s, dir] of [[o.s, 1], [o.s + o.w, -1]] as const) {
        const x = screenX(c, s);
        const at = y(s);
        for (const [w, color] of [[11, '#0a0d10'], [6.5, '#6d7f8a']] as const) {
          ctx.strokeStyle = color;
          ctx.lineWidth = w;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(x - dir * 8, at);
          ctx.quadraticCurveTo(x + dir * 14, at + 2, x + dir * 24, at + 26);
          ctx.stroke();
        }
        ctx.lineCap = 'butt';
        drawGlow(ctx, '#ff5a3a', x, at - 4, 46, 0.5);
      }
    }
  }

  private thing(ctx: Ctx, c: Cart, o: Thing, t: number): void {
    const x = screenX(c, o.s);
    const y = screenY(c, heightAt(c.leg, o.s));
    if (o.gone > 0) return;
    const kick = o.hurt > 0 ? sin(o.hurt * 60) * 4 : 0;
    switch (o.kind) {
      case 'coin':
        ctx.save();
        ctx.translate(x, y - o.up + sin(t * 4 + o.s * 0.01) * 3);
        ctx.scale(max(0.12, abs(cos(t * 3.4 + o.s * 0.006))), 1);
        drawStamp(ctx, COIN, 30, 0, 0);
        ctx.restore();
        return;
      case 'lamps':
        drawGlow(ctx, '#ffb45a', x, y - 236, 210, 0.42 + 0.05 * sin(t * 6 + o.s));
        drawStamp(ctx, 'mo_lamps', 250, x, y - 262);
        return;
      case 'beam': {
        // The timber it is nailed to, and then the beam with whoever came before.
        for (const s of [-1, 1]) {
          ctx.fillStyle = '#0c0805';
          ctx.fillRect(x + s * 62 - 13, y - 330, 26, 340);
          ctx.fillStyle = '#4f3724';
          ctx.fillRect(x + s * 62 - 10, y - 330, 20, 338);
          ctx.fillStyle = 'rgba(255,214,160,0.2)';
          ctx.fillRect(x + s * 62 - 10, y - 330, 4, 338);
        }
        drawStamp(ctx, 'mo_beam', 170, x, y - LOW - 41);
        return;
      }
      case 'log':
        ctx.save();
        ctx.translate(x, y - 330);
        ctx.rotate(sin(t * 2.2 + o.s) * 0.1);
        ctx.strokeStyle = '#1a1512';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(-28, 0);
        ctx.lineTo(-28, 100);
        ctx.moveTo(28, 0);
        ctx.lineTo(28, 80);
        ctx.stroke();
        drawStamp(ctx, 'mo_log', 156, 0, 330 - LOW - 78);
        ctx.restore();
        return;
      case 'bat':
        drawStamp(ctx, 'mo_bat', 96, x + kick, y - LOW - 44 + sin(t * 2 + o.s) * 3);
        return;
      case 'crates':
        drawStanding(ctx, 'pr_crate', 52, x + kick, y + 1);
        return;
      case 'tnt':
        drawGlow(ctx, '#ff5a2a', x + 8, y - 48, 52, 0.4 + 0.4 * abs(sin(t * 9)));
        drawStanding(ctx, 'mo_tnt', 66, x + kick, y + 4);
        return;
      case 'gear':
        drawStanding(ctx, 'mo_gear', 96, x, y + 12);
        return;
      case 'boulder':
        drawStanding(ctx, 'mo_boulder', 72, x, y + 5);
        return;
      case 'horn':
        drawStanding(ctx, 'mo_horn', 120, x, y + 6);
        return;
      case 'roof':
        return this.roof(ctx, c, o, t);
    }
  }

  /** A long low roof with gears under it. On top there is a path, for those who like the view. */
  private roof(ctx: Ctx, c: Cart, o: Thing, t: number): void {
    const img = worldArt.image('mf_gear');
    const n = floor(o.w / 78);
    for (let i = 0; i <= n; i++) {
      const s = o.s + (i / n) * o.w;
      const x = screenX(c, s);
      if (x < -120 || x > W + 120) continue;
      const y = screenY(c, heightAt(c.leg, s));
      if (img) {
        ctx.save();
        ctx.translate(x, y - ROOF + 30);
        ctx.rotate(t * (i % 2 ? 7 : -7) + i);
        ctx.drawImage(img, -36, -36, 72, 72);
        ctx.restore();
      }
      if (i % 3 === 0) {
        ctx.fillStyle = '#0c0805';
        ctx.fillRect(x - 10, y - ROOF, 20, ROOF + 4);
        ctx.fillStyle = '#4f3724';
        ctx.fillRect(x - 7, y - ROOF, 14, ROOF + 2);
      }
    }
    for (const [dy, w, color] of [[9, 28, '#0c0805'], [9, 21, '#7a5638'], [1.5, 4, '#d9a873']] as const) {
      ctx.strokeStyle = color;
      ctx.lineWidth = w;
      ctx.beginPath();
      for (let s = o.s - 10; s <= o.s + o.w + 10; s += 26) {
        const x = screenX(c, s);
        const y = screenY(c, heightAt(c.leg, s)) - ROOF + dy;
        if (s === o.s - 10) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    const x = screenX(c, o.s - 26);
    const y = screenY(c, heightAt(c.leg, o.s)) - ROOF - 26;
    if (x > -200 && x < W + 100) drawSign(ctx, tr`HOPPA UR`, '#ff8a5a', x, y, 26);
  }

  private company(ctx: Ctx, c: Cart, t: number): void {
    const f = c.foes!;
    const x = lead() - f.gap;
    if (x < -160) {
      if (f.hp > 0) drawSign(ctx, '!', '#ff8a5a', 34, railY() - 90 + sin(t * 9) * 6, 44);
      return;
    }
    const y = screenY(c, heightAt(c.leg, c.s - f.gap));
    ctx.save();
    ctx.translate(x, y + 6 + (f.hp > 0 ? 0 : f.gone * f.gone * 700));
    ctx.rotate((f.hp > 0 ? sin(t * 19) * 0.02 : f.gone * 2.4) + (f.hurt > 0 ? -0.08 : 0));
    drawStanding(ctx, f.hp > 0 ? 'mo_foes' : 'mo_foesfall', 150, 0, 0);
    ctx.restore();
  }

  private station(ctx: Ctx, c: Cart, t: number): void {
    const x = max(screenX(c, -150), 205 - c.s);
    const y = railY();
    // The board says it as clearly as it can be said.
    ctx.save();
    ctx.translate(x - 20, y - 214);
    ctx.rotate(-0.02);
    ctx.fillStyle = '#0c0805';
    rrect(ctx, -168, -46, 336, 112, 8);
    ctx.fill();
    ctx.fillStyle = '#6b4a30';
    rrect(ctx, -163, -41, 326, 102, 6);
    ctx.fill();
    ctx.fillStyle = 'rgba(12,8,5,0.4)';
    ctx.fillRect(-163, -8, 326, 2);
    ctx.fillRect(-163, 26, 326, 2);
    drawSign(ctx, tr`VAGNEN FÅR EJ ANVÄNDAS`, '#ffd9a0', 0, -16, 23);
    drawSign(ctx, tr`Senaste passagerare: se väggen.`, '#f1e2c6', 0, 17, 17);
    drawSign(ctx, tr`Och taket.`, '#f1e2c6', 0, 49, 17);
    ctx.restore();
    for (const dx of [-130, 90]) {
      ctx.fillStyle = '#0c0805';
      ctx.fillRect(x + dx - 9, y - 150, 18, 152);
      ctx.fillStyle = '#4f3724';
      ctx.fillRect(x + dx - 6, y - 150, 12, 151);
    }
    if (!c.aboard) drawSign(ctx, tr`Hoppa i vagnen!`, '#7dff9a', screenX(c, 0), y - 128 + sin(t * 4) * 5, 26);
  }

  private cart(ctx: Ctx, c: Cart, t: number): void {
    const { id } = c.leg;
    if (id === 'wheel') return this.wheel(ctx, c, t);
    const falls = id === 'drop' && c.grade < 0;
    const x = falls ? lead() : screenX(c, c.s);
    const y = falls ? railY() - 90 + sin(c.t * 2.2) * 14 : screenY(c, c.alt);
    const slope = id === 'drop' || c.air ? 0 : Math.atan2(heightAt(c.leg, c.s - 28) - heightAt(c.leg, c.s + 28), 56);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(falls ? c.tilt : c.lost ? c.lost * 5 : slope + (c.air ? max(-0.24, min(0.24, c.vy / 3600)) : sin(c.s * PI * 2 / 34) * 0.006 * (c.v / 400)));
    if (falls) ctx.translate(0, 40);
    drawGlow(ctx, '#ffc46a', 62, -46, 130, 0.5);
    const hot = c.v > 470 && c.leg.id === 'coaster' && c.parts < 1;
    drawStanding(ctx, hot ? 'mc_hot' : CARTS[min(5, c.parts)], 138, 0, falls ? 7 : -2);
    ctx.restore();
    if (falls) {
      const off = Math.atan2(sin(c.tilt), cos(c.tilt));
      drawSign(ctx, abs(off) < 0.22 ? tr`Håll den där!` : off > 0 ? tr`Vrid den åt vänster` : tr`Vrid den åt höger`, abs(off) < 0.22 ? '#ffd76a' : '#eafff4', W / 2, UPRIGHT ? H * 0.16 : 120, 28);
      const left = max(0, DROP - c.t) / DROP;
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(W / 2 - 110, (UPRIGHT ? H * 0.16 : 120) + 18, 220, 7);
      ctx.fillStyle = '#7dff9a';
      ctx.fillRect(W / 2 - 110, (UPRIGHT ? H * 0.16 : 120) + 18, 220 * left, 7);
    }
  }

  /** It rolls on and on. Nobody has told it. */
  private wheel(ctx: Ctx, c: Cart, t: number): void {
    const y = railY();
    const travel = min(c.t, 9) * W * 0.075;
    ctx.save();
    ctx.translate(W * 0.12 + travel, y - 29);
    ctx.rotate(travel / 26);
    const img = worldArt.image('mc_wheel');
    // Only the wheel out of the picture, not the scrap beside it.
    if (img) ctx.drawImage(img, 0, 0, img.naturalWidth * 0.42, img.naturalHeight, -26, -26, 52, 52);
    ctx.restore();
    for (let i = 0; i < 16; i++) {
      const k = (t * 0.1 + i * 0.37) % 1;
      ctx.fillStyle = `rgba(230,248,255,${0.5 * (1 - k)})`;
      ctx.beginPath();
      ctx.arc((i * 97 + sin(t + i) * 20) % W, k * y, 2 + (i % 3), 0, PI * 2);
      ctx.fill();
    }
    if (c.t < 4.2) return;
    const a = min(1, (c.t - 4.2) / 0.6);
    ctx.globalAlpha = a;
    drawSign(ctx, tr`Du är framme`, '#eafff4', W / 2, H * 0.2, 44);
    drawStamp(ctx, COIN, 34, W / 2 - 92, H * 0.2 + 46);
    drawSign(ctx, `${c.coins}`, '#ffd76a', W / 2 - 54, H * 0.2 + 55, 28);
    drawStamp(ctx, CARTS[min(5, c.parts)], 58, W / 2 + 26, H * 0.2 + 46);
    drawSign(ctx, c.crashes ? tr`${c.crashes} smällar` : tr`Inte en repa`, c.crashes ? '#ff9a8a' : '#7dff9a', W / 2 + 116, H * 0.2 + 55, 22);
    ctx.globalAlpha = 1;
  }

  private shots(ctx: Ctx, c: Cart): void {
    if (c.leg.view === 'front') return;
    ctx.lineCap = 'round';
    for (const q of c.shots) {
      ctx.strokeStyle = '#7dff9a';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(q.x, q.y);
      ctx.lineTo(q.x - q.vx * 0.018, q.y - q.vy * 0.018);
      ctx.stroke();
      ctx.strokeStyle = '#eafff0';
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    ctx.lineCap = 'butt';
  }

  private wind(ctx: Ctx, c: Cart, t: number): void {
    const k = max(0, (c.v - 380) / 260);
    if (k <= 0) return;
    ctx.strokeStyle = `rgba(214,244,255,${0.24 * min(1, k)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 14; i++) {
      const x = W + 100 - ((t * (1500 + ((i * 131) % 700)) + i * 277) % (W + 400));
      const y = (i * 83.7) % (railY() + 60);
      ctx.moveTo(x, y);
      ctx.lineTo(x + 90 + ((i * 41) % 110), y);
    }
    ctx.stroke();
  }

  // ---------------------------------------------------------------- From the front

  /** Where the dark is, and how big things are `d` px away. */
  private readonly hole = (): number => (UPRIGHT ? H * 0.33 : H * 0.42);
  private readonly foot = (): number => (UPRIGHT ? H * 0.62 : H * 0.94);
  private at(d: number): number {
    return 1 / (1 + max(-0.6, d / 270));
  }
  private laneX(lane: number, k: number): number {
    return W / 2 + lane * k * (UPRIGHT ? W * 0.3 : W * 0.24);
  }
  private groundY(k: number): number {
    return this.hole() + (this.foot() - this.hole()) * k;
  }

  private tunnel(ctx: Ctx, c: Cart, t: number): void {
    const ice = c.leg.id === 'ice';
    const hole = this.hole();
    ctx.fillStyle = '#04070a';
    ctx.fillRect(-80, -80, W + 160, H + 160);
    const sway = -c.laneX * W * 0.035;
    ctx.save();
    ctx.translate(sway, 0);
    // Keep a single sharp vanishing point. The moving sleepers supply the rush.
    const img = worldArt.image('zone-cart-tunnel');
    if (img) {
      const cover = max((W * 1.14) / img.naturalWidth, (UPRIGHT ? H * 0.88 : H * 1.2) / img.naturalHeight);
      const zoom = cover * (1.03 - 0.03 * cos(c.s * PI / 1500));
      const w = img.naturalWidth * zoom;
      const h = img.naturalHeight * zoom;
      ctx.drawImage(img, W / 2 - w * 0.497, hole - h * 0.49, w, h);
    }
    this.floor(ctx, c, ice);
    if (ice) this.iceWall(ctx, c);
    // From the far end to the near one.
    for (let i = c.leg.things.length - 1; i >= 0; i--) {
      const o = c.leg.things[i];
      const d = o.s - c.s;
      if (d < -150 || d > 3600 || o.gone > 0) continue;
      this.ahead(ctx, o, d, t);
    }
    ctx.restore();
    for (const q of c.shots) {
      const k = this.at(q.y);
      const x = this.laneX(q.x, k) + sway;
      const y = this.groundY(k) - 90 * k;
      drawGlow(ctx, '#7dff9a', x, y, 40 * k + 8, 0.9);
      ctx.fillStyle = '#eafff0';
      ctx.beginPath();
      ctx.arc(x, y, 7 * k + 1.5, 0, PI * 2);
      ctx.fill();
    }
    this.behind(ctx, c, t);
  }

  /** Sleepers that come at you, and three pairs of rails that hold still. */
  private floor(ctx: Ctx, c: Cart, ice: boolean): void {
    // In portrait the ground plane extends well past the cart and under the controls.
    const near = (H + 80 - this.hole()) / (this.foot() - this.hole());
    const g = ctx.createLinearGradient(0, this.hole(), 0, this.groundY(near));
    g.addColorStop(0, 'rgba(6,8,8,0)');
    g.addColorStop(0.25, ice ? 'rgba(18,34,42,0.8)' : 'rgba(16,13,10,0.8)');
    g.addColorStop(0.58, ice ? '#1c333e' : '#17110c');
    g.addColorStop(1, '#080d12');
    ctx.fillStyle = g;
    const wide = 1.75;
    ctx.beginPath();
    ctx.moveTo(this.laneX(-wide, 0.03), this.groundY(0.03));
    ctx.lineTo(this.laneX(wide, 0.03), this.groundY(0.03));
    ctx.lineTo(this.laneX(wide, near), this.groundY(near));
    ctx.lineTo(this.laneX(-wide, near), this.groundY(near));
    ctx.fill();
    const gap = 92;
    const row = this.timber(ice ? 'ice' : 'wood');
    const pitch = this.laneX(1, 1) - W / 2;
    for (let i = 34; i >= 0; i--) {
      const d = i * gap - (c.s % gap) - 110;
      const k = this.at(d);
      const y = this.groundY(k);
      if (y > H + 60) break;
      const w = 2.8 * pitch * k;
      ctx.globalAlpha = min(1, k * 2.4);
      ctx.drawImage(row, (W - w) / 2, y, w, max(1, 18 * k));
    }
    ctx.globalAlpha = 1;

    // Match the axle of the rear-view cart where the wheels meet the tracks.
    const gauge = this.cartSize() * 0.29 / pitch;
    const rail = (w: number, color: string | CanvasGradient): void => {
      ctx.fillStyle = color;
      ctx.beginPath();
      for (let lane = -1; lane <= 1; lane++) {
        for (let side = -1; side <= 1; side += 2) {
          const at = lane + side * gauge;
          ctx.moveTo(this.laneX(at - w, 0.03), this.groundY(0.03));
          ctx.lineTo(this.laneX(at + w, 0.03), this.groundY(0.03));
          ctx.lineTo(this.laneX(at + w, near), this.groundY(near));
          ctx.lineTo(this.laneX(at - w, near), this.groundY(near));
          ctx.closePath();
        }
      }
      ctx.fill();
    };
    const glint = ctx.createLinearGradient(0, this.hole(), 0, this.foot());
    glint.addColorStop(0, '#4e6169');
    glint.addColorStop(0.35, ice ? '#bceaff' : '#ffda97');
    glint.addColorStop(0.62, '#d7f0ff');
    glint.addColorStop(1, '#8eafbe');
    rail(0.052, '#0a0d10');
    rail(0.032, '#536977');
    rail(0.011, glint);
  }

  private iceWall(ctx: Ctx, c: Cart): void {
    const img = worldArt.image('zone-cart-ice');
    if (!img) return;
    const d = c.leg.length - c.s;
    const k = this.at(d * 0.55);
    const w = W * 2.3 * k;
    const h = (img.naturalHeight / img.naturalWidth) * w;
    ctx.globalAlpha = min(1, k * 5);
    ctx.drawImage(img, W / 2 - w / 2, this.hole() - h * 0.5, w, h);
    ctx.globalAlpha = 1;
    drawGlow(ctx, '#bdf0ff', W / 2, this.hole(), w * 0.5, 0.4 * k);
  }

  private ahead(ctx: Ctx, o: Thing, d: number, t: number): void {
    const k = this.at(d);
    const x = this.laneX(o.lane, k);
    const y = this.groundY(k);
    const u = (UPRIGHT ? 0.72 : 1) * k;
    // Out of the dark, and gone past the ear.
    ctx.globalAlpha = min(1, k * 4.5) * (d < 0 ? max(0, 1 + d / 150) : 1);
    const img = (id: WorldPicture, size: number, dy: number, turn = 0): void => {
      const pic = worldArt.image(id);
      if (!pic) return;
      const z = (size * u) / max(pic.naturalWidth, pic.naturalHeight);
      ctx.save();
      ctx.translate(x + (o.hurt > 0 ? sin(o.hurt * 70) * 8 * u : 0), y - dy * u);
      if (turn) ctx.rotate(turn);
      ctx.drawImage(pic, (-pic.naturalWidth * z) / 2, (-pic.naturalHeight * z) / 2, pic.naturalWidth * z, pic.naturalHeight * z);
      ctx.restore();
    };
    const wall = (id: WorldPicture, dy: number): void => {
      // Right across, from wall to wall.
      const pic = worldArt.image(id);
      if (!pic) return;
      const w = this.laneX(1.75, k) - this.laneX(-1.75, k);
      const h = (pic.naturalHeight / pic.naturalWidth) * w * (id === 'mf_beam' ? 0.62 : 0.8);
      ctx.drawImage(pic, W / 2 - w / 2, y - dy * u - h, w, h);
    };
    switch (o.kind as ThingKind) {
      case 'coin': {
        drawGlow(ctx, '#ffd76a', x, y - 60 * u, 46 * u + 4, 0.4);
        const pic = worldArt.image(COIN);
        const s = 62 * u;
        if (pic) ctx.drawImage(pic, x - (s / 2) * abs(cos(t * 4 + o.s * 0.01)), y - 60 * u - s / 2, s * abs(cos(t * 4 + o.s * 0.01)), s);
        break;
      }
      case 'gear':
        img('mf_gear', 250, 96, t * 5);
        break;
      case 'barrel':
        drawGlow(ctx, '#ff7a2a', x, y - 190 * u, 90 * u, 0.4 + 0.3 * sin(t * 12));
        img('mf_barrel', 230, 104);
        break;
      case 'goat':
        img('mf_goat', 230, 108);
        break;
      case 'bones':
        img('mf_bones', 270, 128, sin(t * 7) * 0.05);
        break;
      case 'steam':
        img('mf_steam', 230 + sin(t * 9) * 26, 110, t * 0.6);
        break;
      case 'green':
      case 'red':
        drawGlow(ctx, o.kind === 'red' ? '#ff3a3a' : '#3dff7a', x, y - 210 * u, 130 * u, 0.7);
        img(o.kind === 'red' ? 'mf_red' : 'mf_green', 240, 150);
        break;
      case 'bats':
        img('mf_bats', 420 + sin(t * 17) * 24, 250);
        break;
      case 'smile':
        wall('mf_beam', 150);
        break;
      case 'rock':
        wall('mf_rock', 150);
        break;
    }
    ctx.globalAlpha = 1;
  }

  private cartSize(): number {
    return UPRIGHT ? 236 : 290;
  }

  /** Vex from behind, with the hands on the edge. */
  private behind(ctx: Ctx, c: Cart, t: number): void {
    const lean = c.lane - c.laneX;
    const id: WorldPicture = c.lost ? 'mb_empty' : c.hurt > 0.5 ? 'mb_look' : c.duck > 0.5 ? 'mb_duck' : c.air ? 'mb_hop' : lean < -0.25 ? 'mb_left' : lean > 0.25 ? 'mb_right' : c.fire > 0.02 ? 'mb_fire' : 'mb_sit';
    const size = this.cartSize();
    const x = this.laneX(c.laneX, 1) - c.laneX * W * 0.035;
    const bounce = c.air || c.lost ? 0 : sin(c.s * PI * 2 / 92) * 1.1;
    const y = this.foot() - c.alt * 1.5 + bounce;
    const contact = 1 / (1 + max(0, c.alt) / 140);
    drawGlow(ctx, '#030508', x, this.foot() - 3, size * 0.68, 0.95 * contact, size * 0.13);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(lean * 0.1 + (c.lost ? c.lost * 2 : 0));
    drawStanding(ctx, id, size, 0, 0);
    ctx.restore();
    if (c.air || c.lost || abs(lean) <= 0.08) return;
    ctx.strokeStyle = '#ffd37a';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    for (const s of [-1, 1]) {
      const n = floor(t * 40 + s) % 5;
      for (let i = 0; i < 4; i++) {
        const a = PI * (s < 0 ? 1.1 : -0.1) + s * ((i * 0.23 + n * 0.11) % 0.7);
        const r = 14 + ((i * 17 + n * 23) % 40);
        ctx.moveTo(x + s * size * 0.3, y);
        ctx.lineTo(x + s * size * 0.3 + cos(a) * r, y - abs(sin(a)) * r);
      }
    }
    ctx.stroke();
  }

  /** Eight of them. All of them say the same thing. */
  private doors(ctx: Ctx, c: Cart): void {
    const img = worldArt.image('zone-cart-doors');
    if (!img) return;
    const n = c.t < 0.95 ? 0 : floor((c.t - 0.95) / 0.2) + 1;
    if (n > 7) return;
    const k = n ? ((c.t - 0.95) % 0.2) / 0.2 : c.t / 0.95;
    const open = n ? k : max(0, (k - 0.72) / 0.28);
    const zoom = n ? 1.1 + k * 0.8 : 1 + k * k * 0.5;
    const cover = max(W / img.naturalWidth, H / img.naturalHeight) * 1.12 * zoom;
    const w = img.naturalWidth * cover;
    const h = img.naturalHeight * cover;
    const half = img.naturalWidth / 2;
    ctx.globalAlpha = n ? 0.9 * (1 - k) : 1 - open * 0.4;
    const x = W / 2;
    const y = H / 2 - h * 0.46;
    ctx.drawImage(img, 0, 0, half, img.naturalHeight, x - w / 2 - open * W * 0.62, y, w / 2 + 1, h);
    ctx.drawImage(img, half, 0, half, img.naturalHeight, x + open * W * 0.62, y, w / 2, h);
    ctx.globalAlpha = 1;
  }

  // ---------------------------------------------------------------- What to do, and how it goes

  private prompt(ctx: Ctx, c: Cart, t: number): void {
    if (!c.ask) return;
    const next = c.leg.things.find((o) => !o.gone && o.s > c.s - 40 && needOf(o, c.leg.view) === c.ask);
    const g = ctx.createRadialGradient(W * 0.42, railY() - 60, 160, W * 0.42, railY() - 60, max(W, H) * 0.7);
    g.addColorStop(0, 'rgba(3,8,14,0)');
    g.addColorStop(1, 'rgba(3,8,14,0.78)');
    ctx.fillStyle = g;
    ctx.fillRect(-80, -80, W + 160, H + 160);
    const glass = input.device === 'touch';
    const say = {
      jump: tr`Hoppa!`,
      duck: glass ? tr`Ducka! Dra gröna spaken neråt` : tr`Ducka! Håll neråt`,
      lane: glass ? tr`Byt spår! Dra gröna spaken åt sidan` : tr`Byt spår! Vänster eller höger`,
      out: c.air ? tr`En gång till! Ut ur vagnen!` : tr`1. Hoppa  2. Hoppa igen i luften`,
      shoot: tr`Skjut!`,
    }[c.ask];
    const y = c.leg.view === 'front' ? H * (UPRIGHT ? 0.2 : 0.24) : railY() - 250;
    drawSign(ctx, say, '#ffd76a', W / 2, y + sin(t * 6) * 4, UPRIGHT ? 27 : 36);
    if (next && c.leg.view === 'side') {
      const x = screenX(c, next.s);
      ctx.strokeStyle = '#ffd76a';
      ctx.lineWidth = 4;
      ctx.globalAlpha = 0.5 + 0.5 * sin(t * 9);
      ctx.beginPath();
      ctx.arc(x, screenY(c, heightAt(c.leg, next.s)) - (c.ask === 'jump' ? 20 : LOW + 20), 62, 0, PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }

  private score(ctx: Ctx, c: Cart): void {
    if (c.leg.id === 'station' || c.leg.id === 'wheel') return;
    const y = 46;
    const x = W - (UPRIGHT ? 158 : 250);
    drawStamp(ctx, COIN, 30, x, y);
    drawSign(ctx, `${c.coins}`, '#ffd76a', x + 34, y + 8, 24);
    drawStamp(ctx, CARTS[min(5, c.parts)], 52, x + 88, y);
    // How far it is, one lamp for every stretch.
    const n = LEGS.length - 2;
    const from = W / 2 - (n - 1) * 17;
    for (let i = 1; i <= n; i++) {
      const on = i < c.at;
      const now = i === c.at;
      const px = from + (i - 1) * 34;
      if (now) drawGlow(ctx, '#ffd76a', px, y, 24, 0.7);
      ctx.fillStyle = on ? '#7dff9a' : now ? '#ffd76a' : 'rgba(255,255,255,0.2)';
      ctx.beginPath();
      ctx.arc(px, y, now ? 7 : 5, 0, PI * 2);
      ctx.fill();
      if (i === n) continue;
      ctx.fillStyle = on ? 'rgba(125,255,154,0.5)' : 'rgba(255,255,255,0.12)';
      const part = now ? min(1, c.s / c.leg.length) : 1;
      ctx.fillRect(px + 9, y - 1, 16, 2);
      if (now) {
        ctx.fillStyle = '#ffd76a';
        ctx.fillRect(px + 9, y - 1, 16 * part, 2);
      }
    }
  }
}
