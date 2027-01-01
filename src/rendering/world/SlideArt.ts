import { H, W } from '../../core/Constants';
import { limbAt } from '../../game/dive/Limbs';
import type { GameSimulation } from '../../game/GameSimulation';
import type { Divider } from '../../game/rooms/Divider';
import { liftUp, PLACE, type Slide } from '../../game/side/Slide';
import type { Tunnel } from '../../game/side/Tunnel';
import { tr } from '../../i18n';
import { limbs, moveById, type PieceId } from '../../rpg/Mastery';
import { drawGlow } from '../GlowSprites';
import { LessonBubble } from './LessonBubble';
import { drawSign, drawStamp, drawStanding, worldArt, type WorldPicture } from './WorldArt';

type Ctx = CanvasRenderingContext2D;
/** Where in the painting the ground of the cave is. */
const STAND = 0.63;
/** How fast the painting goes compared to the ground. */
const FAR = 0.34;

const PIECE: Record<PieceId, readonly [WorldPicture, number]> = {
  hop: ['film_foot', 58], shoot: ['sl_fist', 40], stomp: ['rb_brow', 62], land: ['film_foot2', 60], dash: ['film_foot2', 56], rope: ['film_arm', 66], flip: ['sl_blob_tail', 46], pound: ['sl_blob', 52], wall: ['film_foot', 54], parry: ['sl_eye_string', 46], puddle: ['sl_spl_pool', 40], whirl: ['sl_heart', 48], quiet: ['film_foot2', 52], rope2: ['film_arm', 58], rope3: ['film_arm', 72], palms: ['sl_hand', 54], bones: ['mf_bones', 56], mouth: ['sl_teeth_open', 50], sail: ['sl_blob', 58],
};

/** What lies about: picture, place, how high its foot is, size. */
const LITTER: readonly [WorldPicture, number, number, number][] = [
  ['rb_shelf', PLACE.shelf + 95, 0, 128], ['rb_cart', 610, 0, 112], ['rb_photo', 760, 150, 74], ['rb_lamp', 1240, 168, 96], ['rb_boots', 1330, 0, 46],
['rb_door', 2020, 0, 132], ['rb_chair', 2400, 0, 76], ['rb_lamp', 2660, 176, 96], ['rb_saw', 3060, 0, 92], ['rb_cart', 3900, 0, 112],
];

/** The landslide Vex wakes up in, and every piece of One wherever it lies. */
export class SlideArt {
  private readonly bubble = new LessonBubble();

  /** Behind everything: the caved-in street, slower than the ground. */
  far(ctx: Ctx, t: Tunnel, time: number, lag: number, bleed = 60): void {
    ctx.fillStyle = '#0b0906';
    ctx.fillRect(-bleed, -60, W + bleed * 2, H + 120);
    const img = worldArt.image('zone-slide');
    if (img) {
      const h = Math.max((t.floor + 26) / STAND, H * 0.72);
      const w = (img.naturalWidth / img.naturalHeight) * h;
      const top = t.floor + 26 - h * STAND;
      const off = t.gone * FAR + 40 + lag;
      for (let i = Math.floor((off - bleed) / w); i * w - off < W + bleed; i++) {
        const x = i * w - off;
        if (i % 2) {
          ctx.save();
          ctx.translate(x + w, top);
          ctx.scale(-1, 1);
          ctx.drawImage(img, 0, 0, w + 1, h);
          ctx.restore();
        } else ctx.drawImage(img, x, top, w + 1, h);
      }
    }
    // Everything Vex can touch is lighter than what is far away.
    const v = ctx.createLinearGradient(0, t.floor - 420, 0, t.floor + 60);
    v.addColorStop(0, 'rgba(8,7,10,0.18)');
    v.addColorStop(0.62, 'rgba(8,7,10,0.34)');
    v.addColorStop(1, 'rgba(6,5,8,0.72)');
    ctx.fillStyle = v;
    ctx.fillRect(-bleed, -60, W + bleed * 2, H + 120);
    if (bleed > 60) return;
    // Dust that has not come down yet.
    ctx.fillStyle = '#ffe6b8';
    for (let i = 0; i < 26; i++) {
      const drift = i * 137.5 + time * (5 + (i % 5) * 3) - t.gone * (0.5 + (i % 4) * 0.12);
      const x = (((drift % (W + 80)) + W + 80) % (W + 80)) - 40;
      const y = t.floor - 30 - ((i * 71 + time * (3 + (i % 3) * 2)) % 420);
      ctx.globalAlpha = 0.1 + 0.16 * (0.5 + 0.5 * Math.sin(time * 1.3 + i * 2.1));
      ctx.beginPath();
      ctx.arc(x, y, 1 + (i % 3) * 0.7, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  /** Everything that stands about, in front of the painting and behind Vex. */
  props(ctx: Ctx, sim: GameSimulation, t: Tunnel, time: number): void {
    const s = t.slide!;
    const at = (x: number): number => x - t.gone;
    const seen = (x: number, r = 160): boolean => at(x) > -r && at(x) < W + r;
    for (const [art, x, up, size] of LITTER) {
      if (!seen(x)) continue;
      if (art === 'rb_lamp') {
        const f = 0.8 + 0.2 * Math.sin(time * 7 + x) * Math.sin(time * 4.3);
        drawGlow(ctx, '#ffb45a', at(x) - 8, t.floor - up - 34, 150, 0.4 * f);
      }
      drawStanding(ctx, art, size, at(x), t.floor - up + 4);
    }
    if (seen(PLACE.radio)) this.radio(ctx, at(PLACE.radio), t.floor, sim.script.busy, time);
    if (seen(PLACE.pipe)) this.pipe(ctx, at(PLACE.pipe), t.floor, s);
    if (seen(PLACE.lift, 260)) this.lift(ctx, at(PLACE.lift), t.floor - liftUp(s), time);
    if (s.cracked && seen(s.cracked.x)) drawStanding(ctx, 'rb_jar', 62, at(s.cracked.x), t.floor + 5);
    for (const d of sim.rooms.dividers) if (d !== s.gate && d.x > -60 && d.x < W + 60) this.crates(ctx, d);
    this.gate(ctx, at(PLACE.gate), t.floor, s);
    this.signs(ctx, sim, t, s, time);
  }

  /** Somebody has stacked crates here, exactly as high as what has just been learnt. */
  private crates(ctx: Ctx, d: Divider): void {
    const h = d.h - 40;
    const n = Math.max(1, Math.round(h / 58));
    const img = worldArt.image('pr_crate');
    if (!img) return;
    for (let i = 0; i < n; i++) {
      const tall = h / n + 5;
      const wide = d.half * 2 + 16;
      ctx.save();
      ctx.translate(d.x + (i % 2 ? 3 : -1), d.y + h - (i * h) / n - tall / 2 + 3);
      ctx.rotate(i % 2 ? 0.035 : -0.012);
      ctx.drawImage(img, -wide / 2, -tall / 2, wide, tall);
      ctx.restore();
    }
  }

  private radio(ctx: Ctx, x: number, floor: number, talks: boolean, time: number): void {
    const k = talks ? 0.6 + 0.4 * Math.sin(time * 19) * Math.sin(time * 7) : 0.25;
    drawGlow(ctx, '#ffc24a', x, floor - 34, 90, 0.5 * k);
    ctx.save();
    ctx.translate(x, floor + 3);
    if (talks) ctx.rotate(Math.sin(time * 37) * 0.016);
    drawStanding(ctx, 'rb_radio', 74, 0, 0);
    ctx.restore();
    if (!talks) return;
    ctx.strokeStyle = '#ffd98a';
    for (let i = 0; i < 3; i++) {
      const r = (time * 0.9 + i / 3) % 1;
      ctx.globalAlpha = (1 - r) * 0.5;
      ctx.lineWidth = 3 * (1 - r) + 0.6;
      ctx.beginPath();
      ctx.arc(x + 4, floor - 72, 12 + r * 52, -Math.PI * 0.86, -Math.PI * 0.14);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  /** The mail comes down a pipe. This one lands on the floor, like all the others. */
  private pipe(ctx: Ctx, x: number, floor: number, s: Slide): void {
    const kick = s.post > 0 && s.post < 0.4 ? Math.sin(s.post * 40) * 0.04 * (1 - s.post / 0.4) : 0;
    ctx.save();
    ctx.translate(x, floor + 3);
    ctx.rotate(kick);
    drawStanding(ctx, 'rb_pipe', 104, 0, 0);
    ctx.restore();
    if (s.post <= 0) return;
    const k = Math.min(1, s.post / 1.7);
    ctx.save();
    ctx.translate(x + 26 + Math.sin(k * 9) * 26 * (1 - k * 0.4) + k * 30, floor - 74 + k * 68);
    ctx.rotate(Math.sin(k * 9 + 1) * 0.5 * (1 - k) - 0.08);
    ctx.fillStyle = '#f4ead0';
    ctx.strokeStyle = '#2a2018';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-17, -11, 34, 22, 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-17, -10);
    ctx.lineTo(0, 3);
    ctx.lineTo(17, -10);
    ctx.stroke();
    ctx.fillStyle = '#b3202c';
    ctx.beginPath();
    ctx.arc(0, 3, 4.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private lift(ctx: Ctx, x: number, y: number, time: number): void {
    ctx.strokeStyle = '#151a1e';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(x, -60);
    ctx.lineTo(x, y - 178);
    ctx.stroke();
    ctx.strokeStyle = '#7c8a92';
    ctx.lineWidth = 2;
    ctx.stroke();
    drawGlow(ctx, '#ffd27a', x, y - 92, 170, 0.5 + 0.08 * Math.sin(time * 5));
    drawStanding(ctx, 'rb_lift', 196, x, y + 6);
  }

  /** Boards from the floor to the roof, until the lock gives way and every one of them comes down. */
  private gate(ctx: Ctx, x: number, floor: number, s: Slide): void {
    if ((!s.lock && s.open === 0) || s.open > 1.6 || x < -200 || x > W + 200) return;
    for (let i = 0; i < 6; i++) {
      const late = Math.max(0, s.open - i * 0.05);
      ctx.save();
      ctx.translate(x + late * (i % 2 ? 190 : 120), Math.min(floor - 20, floor - 62 - i * 116 + late * late * 900));
      ctx.rotate((i % 2 ? 0.05 : -0.04) + late * (i % 2 ? 2.6 : -1.8));
      ctx.globalAlpha = Math.max(0, 1 - Math.max(0, s.open - 1) / 0.6);
      drawStamp(ctx, 'rb_frame', 146, 0, 0);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    if (s.lock) {
      // The chain that holds it all.
      ctx.strokeStyle = '#20262a';
      ctx.lineWidth = 6;
      ctx.setLineDash([9, 5]);
      ctx.beginPath();
      ctx.moveTo(x - 16, floor - 190);
      ctx.quadraticCurveTo(s.lock.x + 40, floor - 160, s.lock.x, s.lock.y - 22);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  /** What has to be done here, once Vex knows how. */
  private signs(ctx: Ctx, sim: GameSimulation, t: Tunnel, s: Slide, time: number): void {
    const p = sim.player;
    const known = limbs().length;
    const show = (when: boolean, x: number, up: number, text: string, color: string): void => {
      const from = x - t.gone - p.x;
      if (!when || from > 420 || from < -40) return;
      drawSign(ctx, text, color, x - t.gone, t.floor - up + Math.sin(time * 4) * 4, 24);
    };
    show(s.jar, PLACE.shelf + 190, PLACE.shelfUp + 92, tr`Rulla av hyllan`, '#eafff4');
    // One thought at a time, and only until it has been done.
    const here = p.x + t.gone;
    const id = known >= 3 && here > PLACE.forehead - 20 && here < PLACE.high + 30 ? 'stomp' : known >= 2 && s.lock && here > PLACE.hand - 20 ? 'shoot' : known === 1 && here > PLACE.foot - 20 && here < PLACE.low + 40 ? 'hop' : null;
    if (!id) return;
    const x = { hop: PLACE.low, shoot: PLACE.lock - 60, stomp: (PLACE.crawler + PLACE.high) / 2 }[id];
    this.bubble.draw(ctx, id, x - t.gone, t.floor - 330, p.x, p.y, time, moveById(id).color);
  }

  /** A jar with somebody in it, drawn on top of that somebody. */
  jar(ctx: Ctx, s: Slide, x: number, y: number): void {
    if (!s.jar) return;
    ctx.save();
    ctx.translate(x, y - 5);
    ctx.rotate(s.roll);
    const glass = ctx.createLinearGradient(-30, -30, 30, 30);
    glass.addColorStop(0, 'rgba(225,255,250,0.42)');
    glass.addColorStop(0.3, 'rgba(160,235,225,0.1)');
    glass.addColorStop(0.75, 'rgba(120,210,205,0.12)');
    glass.addColorStop(1, 'rgba(215,255,248,0.34)');
    ctx.fillStyle = glass;
    ctx.strokeStyle = '#0d1f20';
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.roundRect(-27, -25, 54, 53, 13);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(214,255,248,0.85)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(-25, -23, 50, 49, 11);
    ctx.stroke();
    ctx.lineCap = 'round';
    ctx.lineWidth = 4.4;
    ctx.beginPath();
    ctx.moveTo(-18, -12);
    ctx.quadraticCurveTo(-21, 4, -17, 16);
    ctx.stroke();
    // The cloth on the lid, red and white, tied with string.
    ctx.beginPath();
    ctx.moveTo(-31, -20);
    ctx.quadraticCurveTo(-24, -42, 0, -41);
    ctx.quadraticCurveTo(24, -42, 31, -20);
    for (let i = 0; i < 5; i++) ctx.quadraticCurveTo(25 - i * 12.4, -14, 18.6 - i * 12.4, -20);
    ctx.closePath();
    ctx.fillStyle = '#efe4d2';
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = 'rgba(190,34,44,0.62)';
    for (let i = -3; i < 4; i++) {
      ctx.fillRect(i * 11, -46, 5.5, 34);
      ctx.fillRect(-36, -44 + (i + 3) * 8, 72, 4);
    }
    ctx.restore();
    ctx.strokeStyle = '#1c0d0c';
    ctx.lineWidth = 2.6;
    ctx.stroke();
    ctx.strokeStyle = '#b8874e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-28, -25);
    ctx.quadraticCurveTo(0, -20, 28, -25);
    ctx.stroke();
    ctx.restore();
  }

  /** A piece of One: it glows, it breathes and it would rather not lie here. */
  piece(ctx: Ctx, sim: GameSimulation, time: number): void {
    const l = sim.limb;
    if (!l || sim.school || (sim.side && !sim.side.slide)) return;
    const [x, y] = limbAt(sim, l);
    if (x < -80 || x > W + 80 || y < -80 || y > H + 80) return;
    const { color, limb } = moveById(l.id);
    const bob = Math.sin(time * 2.6) * 4;
    drawGlow(ctx, color, x, y, 104, 0.5 + 0.14 * Math.sin(time * 3.1));
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      ctx.globalAlpha = 0.6 - i * 0.15;
      ctx.beginPath();
      ctx.ellipse(0, 24, 34 + i * 9 + Math.sin(time * 3 + i) * 3, 7 + i * 2, 0, time * (i % 2 ? -1 : 1) + i, time * (i % 2 ? -1 : 1) + i + 3.9);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    // Now and then it twitches.
    const twitch = Math.max(0, Math.sin(time * 1.7)) ** 24;
    ctx.translate(0, bob - 4 - twitch * 9);
    ctx.rotate(Math.sin(time * 1.4) * 0.08 + twitch * Math.sin(time * 60) * 0.14);
    const [art, size] = PIECE[l.id];
    drawStamp(ctx, art, size, 0, 0);
    if (l.id === 'shoot') drawStamp(ctx, 'wpn_pistol', 50, 20, -12);
    ctx.restore();
    const near = Math.max(0, 1 - Math.abs(sim.player.x - x) / 340);
    if (near > 0) {
      ctx.globalAlpha = Math.min(1, near * 2);
      drawSign(ctx, limb, color, x, y - 58 + bob * 0.5, 22);
      ctx.globalAlpha = 1;
    }
  }
}
