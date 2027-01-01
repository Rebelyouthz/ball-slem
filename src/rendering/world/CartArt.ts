import { H, UPRIGHT, W } from '../../core/Constants';
import { type Cart, CHANCES, DROP, gripOf, lead, leanOf, PIT, pitX, pitY, railY, screenX, screenY, wreckOf } from '../../game/cart/Cart';
import { heightAt, LEGS, LOW, needOf, ROOF, type Thing, type ThingKind, POINTS } from '../../game/cart/Line';
import { roofLamps } from '../../game/cart/Lamps';
import { tr } from '../../i18n';
import { input } from '../../input/InputManager';
import { drawGlow } from '../GlowSprites';
import type { GelPalette } from '../vex/gel';
import { RideLight } from './RideLight';
import { drawSign, drawStamp, drawStanding, rrect, worldArt, type WorldPicture } from './WorldArt';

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
const WIDE = 138;
/** The upper edge of the side that is towards us, as shares of the width: what is over it is inside the cart, behind Vex. */
const EDGE: readonly (readonly number[])[] = [
  [0, 0.078, 1, 0.078],
  [0, 0.075, 0.2, 0.072, 0.47, 0.1, 0.62, 0.075, 0.66, 0.1, 0.69, 0.068, 1, 0.066],
  [0, 0.075, 0.17, 0.078, 0.3, 0.075, 0.45, 0.1, 0.55, 0.085, 0.575, 0.16, 0.52, 0.23, 0.51, 0.3, 0.57, 0.36, 0.7, 0.37, 0.73, 0.3, 0.69, 0.22, 0.72, 0.17, 0.675, 0.13, 0.69, 0.068, 1, 0.066],
  [0, 0.08, 0.2, 0.08, 0.4, 0.1, 0.55, 0.08, 0.55, 0.12, 0.5, 0.16, 0.56, 0.23, 0.5, 0.3, 0.54, 0.37, 0.62, 0.31, 0.66, 0.38, 0.78, 0.4, 0.85, 0.32, 1, 0.3],
  [0, 0.085, 0.38, 0.085, 0.42, 0.13, 0.46, 0.2, 0.4, 0.28, 0.5, 0.36, 0.56, 0.42, 0.62, 0.47, 0.8, 0.43, 0.87, 0.3, 1, 0.3],
  [0, 0.27, 1, 0.27],
];

/** The ride, drawn from the side and from the front. The Vex from the side is the living one. */
export class CartArt {
  private readonly light = new RideLight();

  back(ctx: Ctx, c: Cart, t: number): void {
    if (c.leg.id === 'pit') return this.pit(ctx, t);
    if (c.leg.view === 'front') return this.tunnel(ctx, c, t);
    this.far(ctx, c, t);
    if (c.leg.id === 'drop' && c.grade < 0) return this.cart(ctx, c, t, false);
    this.track(ctx, c);
    for (const o of c.leg.things) if (o.s - c.s < W && o.s + o.w - c.s > -lead() - 260) this.thing(ctx, c, o, t);
    if (c.foes) this.company(ctx, c, t);
    if (c.leg.id === 'station') this.station(ctx, c, t);
    this.cart(ctx, c, t, false);
  }

  /** Over Vex: the front side of the cart, and everything that is said about it. */
  front(ctx: Ctx, c: Cart, t: number, gel: GelPalette): void {
    if (c.leg.id === 'pit') this.wheelie(ctx, c);
    else if (c.leg.view === 'side') {
      this.cart(ctx, c, t, true);
      this.fingers(ctx, c, gel);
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

  scenery(ctx: Ctx, c: Cart, t: number, bleed: number): void {
    if (c.leg.view !== 'front' && c.leg.id !== 'pit') return this.far(ctx, c, t, bleed);
    const img = worldArt.image(c.leg.id === 'pit' ? 'zone-cart-drop' : 'zone-cart-tunnel');
    if (!img) return;
    const k = Math.max((W + bleed * 2) / img.width, H / img.height);
    ctx.drawImage(img, (W - img.width * k) / 2, (H - img.height * k) / 2, img.width * k, img.height * k);
  }

  private far(ctx: Ctx, c: Cart, t: number, bleed = 80): void {
    ctx.fillStyle = '#05090b';
    ctx.fillRect(-bleed, -80, W + 2 * bleed, H + 160);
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
        ctx.fillRect(-bleed, -80, W + 2 * bleed, H + 160);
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
        for (let i = floor((off - bleed) / w); i * w - off < W + bleed; i++) {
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
    ctx.fillRect(-bleed, -80, W + 2 * bleed, H + 160);
    if (calm) drawGlow(ctx, '#3dffa0', W * 0.5, H * 1.02, W * 0.7, 0.32 + 0.06 * sin(t * 0.8), H * 0.4);
  }

  /** Rail on sleepers on timber. Where it is gone there is only the timber's opinion. */
  private track(ctx: Ctx, c: Cart): void {
    const { leg } = c;
    const from = c.s - lead() - 80;
    const to = from + W + 160;
    const gaps = leg.things.filter((o) => o.kind === 'gap' && o.s < to && o.s + o.w > from);
    const solid = (s: number): boolean => !gaps.some((o) => s > o.s && s < o.s + o.w);
    const y = (s: number): number => screenY(c, heightAt(leg, s));
    // Legs down into the dark, crossed, every so often.
    for (let s = floor(from / 150) * 150; s < to; s += 150) {
      if (!solid(s)) continue;
      const x = screenX(c, s);
      const top = y(s) + 16;
      for (const [w, color] of [[24, '#0c0805'], [17, '#4a3322'], [5, '#7a5638']] as const) {
        ctx.strokeStyle = color;
        ctx.lineWidth = w;
        ctx.beginPath();
        ctx.moveTo(x - (w === 5 ? 5 : 0), top);
        ctx.lineTo(x - (w === 5 ? 5 : 0), max(top + 40, H + 60));
        ctx.stroke();
      }
      if (!solid(s + 150)) continue;
      const nx = x + 150;
      const nt = y(s + 150) + 16;
      for (const [w, color] of [[15, '#0c0805'], [9, '#3a281b']] as const) {
        ctx.strokeStyle = color;
        ctx.lineWidth = w;
        ctx.beginPath();
        ctx.moveTo(x, top + 34);
        ctx.lineTo(nx, nt + 170);
        ctx.moveTo(nx, nt + 34);
        ctx.lineTo(x, top + 170);
        ctx.stroke();
      }
    }
    // Sleepers.
    for (let s = floor(from / 34) * 34; s < to; s += 34) {
      if (!solid(s - 8) || !solid(s + 8)) continue;
      const x = screenX(c, s);
      const at = y(s);
      const a = Math.atan2(y(s + 10) - y(s - 10), 20);
      ctx.save();
      ctx.translate(x, at + 7);
      ctx.rotate(a);
      ctx.fillStyle = '#0c0805';
      ctx.fillRect(-12, -5, 24, 17);
      ctx.fillStyle = s % 68 ? '#6b4a30' : '#5a3d28';
      ctx.fillRect(-10, -3, 20, 12);
      ctx.fillStyle = 'rgba(255,214,160,0.28)';
      ctx.fillRect(-10, -3, 20, 2);
      ctx.restore();
    }
    // The rail itself: dark, steel, and a line of light that runs along with the lamp.
    const line = (dy: number, w: number, color: string): void => {
      ctx.strokeStyle = color;
      ctx.lineWidth = w;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      let pen = false;
      for (let s = from; s <= to; s += 14) {
        if (!solid(s)) {
          pen = false;
          continue;
        }
        const x = screenX(c, s);
        if (pen) ctx.lineTo(x, y(s) + dy);
        else ctx.moveTo(x, y(s) + dy);
        pen = true;
      }
      ctx.stroke();
    };
    line(0, 12, '#0a0d10');
    line(-0.5, 7.5, '#6d7f8a');
    line(-2.6, 2.4, '#dff3ff');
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

  /** Twice: all of it behind Vex, and then only the side that is towards us, in front of him. */
  private cart(ctx: Ctx, c: Cart, t: number, near: boolean): void {
    const { id } = c.leg;
    if (id === 'wheel') return near ? this.wheel(ctx, c, t) : undefined;
    const falls = id === 'drop' && c.grade < 0;
    if (c.lost && c.left <= 0) return near ? this.scrap(ctx, c) : undefined;
    const x = falls ? lead() : screenX(c, c.s);
    const y = falls ? railY() - 90 + sin(c.t * 2.2) * 14 : screenY(c, c.alt);
    const k = wreckOf(c);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(falls ? c.tilt : c.lost ? c.lost * 5 : leanOf(c) + sin(t * 23) * 0.006 * (c.v / 400));
    if (falls) ctx.translate(0, 40);
    if (near) {
      const img = worldArt.image(CARTS[k]);
      const high = img ? (img.naturalHeight / img.naturalWidth) * WIDE : 96;
      const line = EDGE[k];
      ctx.beginPath();
      for (let i = 0; i < line.length; i += 2) ctx.lineTo((line[i] - 0.5) * WIDE, 7 - high + line[i + 1] * WIDE);
      ctx.lineTo(WIDE, 40);
      ctx.lineTo(-WIDE, 40);
      ctx.clip();
    } else drawGlow(ctx, '#ffc46a', 62, -46, 130, 0.5);
    const hot = c.v > 470 && id === 'coaster' && k < 1;
    drawStanding(ctx, hot ? 'mc_hot' : CARTS[k], WIDE, 0, 7);
    // Centres measured on the intact cart. Hub bolts follow travel, even when braking.
    if (near && !falls && k === 0 && !c.lost) {
      const angle = c.s / 15;
      for (let axle = 0; axle < 2; axle++) {
        const hub = axle ? 25.8 : -30.4;
        ctx.save();
        ctx.translate(hub, -9);
        ctx.rotate(angle);
        ctx.fillStyle = '#39231c';
        ctx.strokeStyle = hot ? '#ffc168' : '#cda07c';
        ctx.lineWidth = .85;
        ctx.beginPath();
        for (let bolt = 0; bolt < 3; bolt++) {
          const a = bolt * PI * 2 / 3;
          const bx = cos(a) * 8, by = sin(a) * 8;
          ctx.moveTo(bx + 1.15, by);
          ctx.arc(bx, by, 1.15, 0, 2 * PI);
        }
        ctx.fill();
        ctx.stroke();
        ctx.restore();
        if (hot && !c.air) {
          ctx.strokeStyle = '#ffcb68';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(hub, 6);
          ctx.lineTo(hub - 13 - sin(angle) * 7, 2 - cos(angle) * 4);
          ctx.stroke();
        }
      }
    }
    ctx.restore();
    if (!near) return;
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

  /** Three fingers over the edge, so it is clear who is holding on to whom. */
  private fingers(ctx: Ctx, c: Cart, gel: GelPalette): void {
    const grip = gripOf(c);
    if (!grip || grip.up) return;
    const a = leanOf(c);
    ctx.save();
    ctx.translate(lead() - 6 * cos(a), screenY(c, c.alt));
    ctx.rotate(a);
    for (const [pass, color] of [[1.5, gel.outline], [0, gel.mid]] as const) {
      ctx.fillStyle = color;
      ctx.beginPath();
      for (let i = -1; i <= 1; i++) {
        const x = -27 + i * 5.2;
        ctx.moveTo(x + 3, -76);
        ctx.ellipse(x, -76, 2.7 + pass, 5.4 + pass, i * -0.12, 0, PI * 2);
      }
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    for (let i = -1; i <= 1; i++) ctx.fillRect(-28 + i * 5.2, -79.4, 1.5, 2.6);
    ctx.restore();
  }

  /** The last crash: planks, wheels and a lantern, each on its own way. */
  private scrap(ctx: Ctx, c: Cart): void {
    const x = screenX(c, c.s);
    const y = screenY(c, c.alt) - 40;
    const k = c.lost;
    const bits: readonly (readonly [WorldPicture, number, number, number, number])[] = [
      ['mc_half', 120, -150, -420, -5], ['mc_plank', 104, 190, -560, 7], ['mc_wheel', 60, 330, -330, 15], ['mc_wheel', 50, -260, -640, -12],
    ];
    for (const [id, size, vx, vy, spin] of bits) {
      ctx.save();
      ctx.translate(x + vx * k, y + vy * k + 1150 * k * k);
      ctx.rotate(spin * k);
      drawStamp(ctx, id, size, 0, 0);
      ctx.restore();
    }
  }

  // ---------------------------------------------------------------- The bottom

  /** A hole with a little light from far up, and everybody who has ever used the cart. */
  private pit(ctx: Ctx, t: number): void {
    const x = pitX();
    const y = pitY();
    ctx.fillStyle = '#04080a';
    ctx.fillRect(-80, -80, W + 160, H + 160);
    const img = worldArt.image('zone-cart-drop');
    if (img) {
      const z = max((W * 1.3) / img.naturalWidth, (H * 1.1) / img.naturalHeight);
      ctx.globalAlpha = 0.5;
      const w = img.naturalWidth * z;
      // The picture always reaches from wall to wall, wherever the heap is.
      ctx.drawImage(img, max(W + 80 - w, min(-80, x - w * 0.5)), y - img.naturalHeight * z * 0.86, w, img.naturalHeight * z);
      ctx.globalAlpha = 1;
    }
    const dark = ctx.createLinearGradient(0, 0, 0, H);
    dark.addColorStop(0, 'rgba(3,7,9,0.35)');
    dark.addColorStop(min(0.9, y / H), 'rgba(3,7,9,0.72)');
    dark.addColorStop(1, 'rgba(2,5,6,0.97)');
    ctx.fillStyle = dark;
    ctx.fillRect(-80, -80, W + 160, H + 160);
    // One ray, right where it hurts.
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const ray = ctx.createLinearGradient(0, -80, 0, y + 20);
    ray.addColorStop(0, 'rgba(150,235,205,0.34)');
    ray.addColorStop(1, 'rgba(120,220,180,0.05)');
    ctx.fillStyle = ray;
    ctx.beginPath();
    ctx.moveTo(x - 44, -80);
    ctx.lineTo(x + 40, -80);
    ctx.lineTo(x + 176, y + 14);
    ctx.lineTo(x - 176, y + 14);
    ctx.fill();
    ctx.restore();
    // The heap. Nobody has ever tidied it.
    const heap: readonly (readonly [WorldPicture, number, number, number, number])[] = [
      ['mc_dent', 172, -196, 20, -0.5], ['mc_torn', 164, 190, 16, 0.62], ['mf_bones', 150, -112, 14, -0.12], ['mf_bones', 136, 118, 16, 0.2], ['mc_half', 150, 262, 30, 2.7], ['mc_plank', 138, -278, 30, 0.34], ['mc_wheel', 58, -58, 14, 0.4], ['mc_wheel', 50, 62, 16, 1.9],
    ];
    ctx.fillStyle = '#0a0f10';
    ctx.beginPath();
    ctx.moveTo(-80, H + 80);
    ctx.lineTo(-80, y + 26);
    for (let i = 0; i <= 24; i++) {
      const px = -80 + (i / 24) * (W + 160);
      ctx.lineTo(px, y + 15 - max(0, 1 - abs(px - x) / 330) * 13 + sin(i * 2.7) * 4);
    }
    ctx.lineTo(W + 80, H + 80);
    ctx.fill();
    for (const [id, size, dx, dy, a] of heap) {
      ctx.save();
      ctx.translate(x + dx, y + dy - size * 0.2);
      ctx.rotate(a);
      drawStamp(ctx, id, size, 0, 0);
      ctx.restore();
    }
    drawGlow(ctx, '#9affd0', x, y - 6, 190, 0.28);
    // The board has been here longer than the light.
    const bx = x - (UPRIGHT ? 0 : 8);
    const by = y - (UPRIGHT ? 232 : 196);
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(0.035);
    ctx.fillStyle = '#0c0805';
    ctx.fillRect(-7, 28, 14, 120);
    ctx.fillStyle = '#4f3724';
    ctx.fillRect(-4, 28, 8, 120);
    ctx.fillStyle = '#0c0805';
    rrect(ctx, -146, -34, 292, 74, 7);
    ctx.fill();
    ctx.fillStyle = '#6b4a30';
    rrect(ctx, -141, -29, 282, 64, 5);
    ctx.fill();
    ctx.fillStyle = 'rgba(12,8,5,0.4)';
    ctx.fillRect(-141, 4, 282, 2);
    drawSign(ctx, tr`Vagnkyrkogården`, '#ffd9a0', 0, -5, 24);
    drawSign(ctx, tr`Parkering på egen risk.`, '#f1e2c6', 0, 26, 17);
    ctx.restore();
    for (let i = 0; i < 22; i++) {
      const k = (t * (0.02 + (i % 5) * 0.006) + i * 0.37) % 1;
      ctx.fillStyle = `rgba(200,255,228,${0.4 * sin(k * PI)})`;
      ctx.beginPath();
      ctx.arc(x + sin(i * 9.1 + t * 0.3) * (40 + k * 120), k * y, 1 + (i % 3) * 0.6, 0, PI * 2);
      ctx.fill();
    }
  }

  /** The last wheel. It has been rolling since the rail, and it knows exactly where to go. */
  private wheelie(ctx: Ctx, c: Cart): void {
    const from = PIT.wheel - 0.42;
    if (c.t < from) return;
    const img = worldArt.image('mc_wheel');
    if (!img) return;
    const k = c.t - PIT.wheel;
    const x = pitX() + (k < 0 ? k * 60 : 14 + k * 150);
    const floor = pitY() - 22;
    const high = pitY() - 50;
    const y = k < 0 ? high - (k / 0.42) ** 2 * (high + 90) : min(floor, high - 330 * k + 900 * k * k);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(c.t * 6 + max(0, k) * 5);
    ctx.drawImage(img, 0, 0, img.naturalWidth * 0.42, img.naturalHeight, -24, -24, 48, 48);
    ctx.restore();
  }

  /** It rolls on and on. Nobody has told it. */
  private wheel(ctx: Ctx, c: Cart, t: number): void {
    const y = railY();
    const x = W * 0.12 + min(c.t, 9) * W * 0.075;
    ctx.save();
    ctx.translate(x, y - 24);
    ctx.rotate(c.t * 2.6 * max(0.15, 1 - c.t / 12));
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
    drawStamp(ctx, CARTS[wreckOf(c)], 58, W / 2 + 26, H * 0.2 + 46);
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
    // The painted tunnel, over and over, each a little bigger than the one inside it.
    const img = worldArt.image('zone-cart-tunnel');
    if (img) {
      const go = (c.s / 1500) % 1;
      const cover = max((W * 1.14) / img.naturalWidth, (UPRIGHT ? H * 0.74 : H * 1.12) / img.naturalHeight);
      for (const [z, a] of [[1 + go * 0.55, 1], [1 + (go - 1) * 0.36, go]] as const) {
        const w = img.naturalWidth * cover * z;
        const h = img.naturalHeight * cover * z;
        ctx.globalAlpha = a;
        ctx.drawImage(img, W / 2 - w * 0.497, hole - h * 0.49, w, h);
      }
      ctx.globalAlpha = 1;
    }
    this.light.update(c, t);
    this.floor(ctx, c, ice);
    if (ice) this.iceWall(ctx, c);
    else this.pools(ctx, c, t);
    // From the far end to the near one.
    for (let i = c.leg.things.length - 1; i >= 0; i--) {
      const o = c.leg.things[i];
      const d = o.s - c.s;
      if (d < -150 || d > 3600 || o.gone > 0) continue;
      if (o.from !== undefined) this.rails(ctx, o, d, t);
      this.ahead(ctx, o, d, t);
    }
    if (!ice) this.lamps(ctx, c, t);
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
    const near = 1.5;
    const g = ctx.createLinearGradient(0, this.hole(), 0, this.groundY(near));
    g.addColorStop(0, 'rgba(6,8,8,0)');
    g.addColorStop(0.25, ice ? 'rgba(18,34,42,0.8)' : 'rgba(16,13,10,0.8)');
    g.addColorStop(1, ice ? '#1c333e' : '#17110c');
    ctx.fillStyle = g;
    const wide = 1.75;
    ctx.beginPath();
    ctx.moveTo(this.laneX(-wide, 0.03), this.groundY(0.03));
    ctx.lineTo(this.laneX(wide, 0.03), this.groundY(0.03));
    ctx.lineTo(this.laneX(wide, near), this.groundY(near));
    ctx.lineTo(this.laneX(-wide, near), this.groundY(near));
    ctx.fill();
    const gap = 92;
    for (let i = 34; i >= 0; i--) {
      const d = i * gap - (c.s % gap) - 110;
      const k = this.at(d);
      const y = this.groundY(k);
      if (y > H + 60) continue;
      const h = max(1, 17 * k);
      for (const lane of [-1, 0, 1]) {
        ctx.fillStyle = ice ? `rgba(70,96,108,${min(1, k * 2.4)})` : `rgba(74,52,34,${min(1, k * 2.4)})`;
        ctx.fillRect(this.laneX(lane - 0.4, k), y, this.laneX(lane + 0.4, k) - this.laneX(lane - 0.4, k), h);
        ctx.fillStyle = `rgba(255,220,170,${0.18 * min(1, k * 2)})`;
        ctx.fillRect(this.laneX(lane - 0.4, k), y, this.laneX(lane + 0.4, k) - this.laneX(lane - 0.4, k), max(0.6, 2.4 * k));
      }
    }
    for (const lane of [-1, 0, 1]) {
      for (const side of [-0.24, 0.24]) {
        for (const [w, color] of [[0.052, '#0a0d10'], [0.032, '#7d909c'], [0.01, '#e6f7ff']] as const) {
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.moveTo(this.laneX(lane + side - w, 0.03), this.groundY(0.03));
          ctx.lineTo(this.laneX(lane + side + w, 0.03), this.groundY(0.03));
          ctx.lineTo(this.laneX(lane + side + w, near), this.groundY(near));
          ctx.lineTo(this.laneX(lane + side - w, near), this.groundY(near));
          ctx.fill();
        }
      }
    }
  }

  // ---------------------------------------------------------------- Lamps in the roof

  private roofY(k: number): number {
    return this.hole() - (this.foot() - this.hole()) * k * (UPRIGHT ? 0.98 : 0.92);
  }

  /** What each lamp does with the ground: a warm pool that comes closer, runs under the cart and is gone. */
  private pools(ctx: Ctx, c: Cart, t: number): void {
    for (const l of roofLamps(c, t)) {
      if (l.burns <= 0 || l.d < -150) continue;
      const k = this.at(l.d);
      const wide = (this.laneX(1.5, k) - W / 2) * 1.1;
      drawGlow(ctx, '#ffb35c', this.laneX(l.side, k), this.groundY(k), wide, min(0.62, k * 0.9) * l.burns, wide * 0.3);
    }
  }

  /** The lamps themselves, over everything else, since they pass right over the head. */
  private lamps(ctx: Ctx, c: Cart, t: number): void {
    for (const l of roofLamps(c, t)) {
      if (l.burns <= 0 || l.d < -110) continue;
      const k = this.at(l.d);
      const near = l.d < 0 ? 1 + l.d / 110 : 1;
      const x = this.laneX(l.side, k);
      const y = this.roofY(k) + 46 * k;
      const s = (UPRIGHT ? 0.8 : 1) * k;
      ctx.globalAlpha = min(1, k * 5) * near;
      // The light it lets down, wide at the bottom, with the dust that hangs in it.
      const floor = this.groundY(k);
      const half = (this.laneX(1.1, k) - W / 2) * 0.86;
      const cone = ctx.createLinearGradient(0, y, 0, floor);
      cone.addColorStop(0, `rgba(255,206,130,${0.34 * l.burns})`);
      cone.addColorStop(0.5, `rgba(255,190,110,${0.1 * l.burns})`);
      cone.addColorStop(1, 'rgba(255,190,110,0)');
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = cone;
      ctx.beginPath();
      ctx.moveTo(x - 20 * s, y + 14 * s);
      ctx.lineTo(x + 20 * s, y + 14 * s);
      ctx.lineTo(x + half, floor);
      ctx.lineTo(x - half, floor);
      ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
      // A cord, a shade of tin and a bulb.
      ctx.strokeStyle = '#0a0d10';
      ctx.lineWidth = max(1, 4 * s);
      ctx.beginPath();
      ctx.moveTo(x, y - 170 * s);
      ctx.lineTo(x, y - 20 * s);
      ctx.stroke();
      drawGlow(ctx, '#ffc46a', x, y + 12 * s, 96 * s + 5, 0.75 * l.burns);
      ctx.fillStyle = '#141b20';
      ctx.beginPath();
      ctx.moveTo(x - 10 * s, y - 26 * s);
      ctx.lineTo(x + 10 * s, y - 26 * s);
      ctx.quadraticCurveTo(x + 20 * s, y - 8 * s, x + 50 * s, y + 10 * s);
      ctx.lineTo(x - 50 * s, y + 10 * s);
      ctx.quadraticCurveTo(x - 20 * s, y - 8 * s, x - 10 * s, y - 26 * s);
      ctx.fill();
      ctx.strokeStyle = 'rgba(150,190,205,0.55)';
      ctx.lineWidth = max(0.6, 2 * s);
      ctx.beginPath();
      ctx.moveTo(x - 11 * s, y - 24 * s);
      ctx.quadraticCurveTo(x - 21 * s, y - 7 * s, x - 48 * s, y + 9 * s);
      ctx.stroke();
      ctx.fillStyle = '#7a4a1c';
      ctx.fillRect(x - 50 * s, y + 9 * s, 100 * s, max(1, 4 * s));
      ctx.fillStyle = '#fff3d0';
      ctx.beginPath();
      ctx.ellipse(x, y + 14 * s, 17 * s, 12 * s, 0, 0, PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  /** Rails that lead from one track to the next. Dull until the sign is green. */
  private rails(ctx: Ctx, o: Thing, d: number, t: number): void {
    const open = o.kind === 'green';
    const from = o.from!;
    const to = o.to ?? o.lane * 2 - from;
    const parts = 16;
    if (open) {
      // Light runs the way the cart will go.
      for (let i = 0; i < 5; i++) {
        const u = (i / 5 + t * 0.9) % 1;
        const k = this.at(d + u * POINTS);
        if (d + u * POINTS < -130) continue;
        drawGlow(ctx, '#3dff7a', this.laneX(from + (to - from) * u * u * (3 - 2 * u), k), this.groundY(k), 70 * k + 4, 0.55, 16 * k + 2);
      }
    }
    for (const [width, color] of [[0.052, '#0a0d10'], [0.032, open ? '#5fd68a' : '#6d6256'], [0.01, open ? '#eafff0' : '#b9a48a']] as const) {
      ctx.fillStyle = color;
      for (const side of [-0.24, 0.24]) {
        ctx.beginPath();
        for (const [edge, back] of [[-width, false], [width, true]] as const) {
          for (let n = 0; n <= parts; n++) {
            const u = (back ? parts - n : n) / parts;
            const far = max(-130, d + u * POINTS);
            const k = this.at(far);
            ctx.lineTo(this.laneX(from + (to - from) * u * u * (3 - 2 * u) + side + edge, k), this.groundY(k));
          }
        }
        ctx.fill();
      }
    }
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

  /** Vex from behind, with the hands on the edge. */
  private behind(ctx: Ctx, c: Cart, t: number): void {
    const lean = c.lane - c.laneX;
    const id: WorldPicture = c.lost ? 'mb_empty' : c.hurt > 0.5 || (c.turn > 0.08 && c.turn < 1.27) ? 'mb_look' : c.duck > 0.5 ? 'mb_duck' : c.air ? 'mb_hop' : lean < -0.25 ? 'mb_left' : lean > 0.25 ? 'mb_right' : c.fire > 0.02 ? 'mb_fire' : 'mb_sit';
    const k = this.at(16);
    const x = this.laneX(c.laneX, k) - c.laneX * W * 0.035;
    const y = this.groundY(k) - c.alt * 1.5 + 10;
    const size = UPRIGHT ? 236 : 290;
    // Jelly lets a little light through, and iron does not.
    drawGlow(ctx, '#2fe08a', x, y - size * 0.62, 190, 0.16);
    ctx.save();
    // The suspension follows the sleepers, settles when stationary and unloads in the air.
    const pace = min(1, abs(c.v) / 420);
    const ride = c.air ? 0 : pace * (sin(c.s * .082) * 1.55 + sin(c.s * .041) * .75);
    ctx.translate(x, y + ride);
    // Around the middle, thin as a coin for a moment, and there is a face.
    const round = c.turn > 1.27 ? (c.turn - 1.27) / 0.08 : c.turn > 1.19 ? 1 - (c.turn - 1.19) / 0.08 : c.turn > 0.08 ? 1 : c.turn > 0 ? abs(c.turn - 0.04) / 0.04 : 1;
    const shakes = c.turn > 0.08 && c.turn < 1.27;
    // Wound up against the wall it stands on two wheels.
    ctx.translate(c.swing * size * 0.3 + (shakes ? sin(t * 61) * 2.6 : 0), 0);
    ctx.rotate(lean * (c.air ? 0.22 : 0.1) + c.swing * 0.3 + (c.lost ? c.lost * 2 : 0));
    ctx.translate(-c.swing * size * 0.3, 0);
    ctx.scale(0.16 + 0.84 * round, 1);
    if (!this.light.draw(ctx, id, size, c.alt * 1.5 * cos(c.swing * 0.3))) drawStanding(ctx, id, size, 0, 16);
    ctx.restore();
    for (const s of [-1, 1]) {
      const n = floor(t * 40 + s) % 5;
      ctx.strokeStyle = '#ffd37a';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      for (let i = 0; i < 4; i++) {
        const a = PI * (s < 0 ? 1.1 : -0.1) + s * ((i * 0.23 + n * 0.11) % 0.7);
        const r = 14 + ((i * 17 + n * 23) % 40);
        ctx.moveTo(x + s * size * 0.3, y);
        ctx.lineTo(x + s * size * 0.3 + cos(a) * r, y - abs(sin(a)) * r);
      }
      if (!c.air && !c.lost && abs(lean) > 0.08) ctx.stroke();
    }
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
      shoot: tr`Skjut på skylten!`,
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
    if (c.leg.id === 'station' || c.leg.id === 'wheel' || c.leg.id === 'pit') return;
    const y = 46;
    const x = W - (UPRIGHT ? 172 : 264);
    drawStamp(ctx, COIN, 28, x, y);
    drawSign(ctx, `${c.coins}`, '#ffd76a', x + 32, y + 8, 22);
    // Three carts are three chances. The one that was just lost falls off the row, a mended one jumps back on.
    for (let i = 0; i < CHANCES; i++) {
      const px = x + 68 + i * 34;
      const here = i < c.left;
      const news = c.told > 0 && (i === c.left || (c.mended && i === c.left - 1)) ? c.told / 1.6 : 0;
      ctx.save();
      ctx.translate(px, y + (here ? -abs(sin(news * PI)) * 14 : 0));
      if (here) {
        if (c.left === 1) drawGlow(ctx, '#ff5a4a', 0, 0, 26, 0.45 + 0.35 * sin(c.t * 9));
        drawStamp(ctx, i === c.left - 1 && c.left < CHANCES ? CARTS[wreckOf(c)] : 'mc_whole', 33 + news * 8, 0, 0);
      } else {
        ctx.globalAlpha = 0.26;
        drawStamp(ctx, 'mc_plank', 30, 0, 3);
        if (news > 0.02) {
          const k = 1 - news;
          ctx.globalAlpha = news;
          ctx.translate(k * 26, k * k * 150);
          ctx.rotate(k * 3);
          drawStamp(ctx, 'mc_half', 38, 0, 0);
        }
      }
      ctx.restore();
    }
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
