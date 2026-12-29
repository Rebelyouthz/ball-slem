import { worldArt } from './world/WorldArt';
import { heartOf } from '../rpg/Fusion';
import { dentures } from './Chatterbox';
import type { CyberWeaponKind, ImplantDef } from '../slimeware/Implants';
import type { ComputedSlimewareStats } from '../slimeware/SlimewareSystem';
import type { Fit } from '../rpg/Mods';
import { paintById } from '../rpg/catalog/Looks';
import { modById } from '../rpg/catalog/WeaponMods';
import { drawGlow, rgba } from './GlowSprites';

/**
 * Cyberware as it looks on Vex. Everything is drawn around the body's centre for a body radius
 * of 20, and is detailed enough to hold up when the paper doll shows it six times larger.
 */
type Metal = readonly [line: string, dark: string, mid: string, light: string];

const STEEL: Metal = ['#080d12', '#26343f', '#526874', '#b4c7cf'];
const GUNMETAL: Metal = ['#080c11', '#1a242d', '#34454f', '#8299a5'];
const BLUED: Metal = ['#04121c', '#123549', '#2b6c8c', '#9fdcf4'];
const GOLD: Metal = ['#1f1002', '#8a5410', '#dc9a28', '#ffeaa6'];

/** A machined block: dark edge, shaded body and a lit top. */
function block(ctx: CanvasRenderingContext2D, metal: Metal, x: number, y: number, w: number, h: number, r = 0.8): void {
  ctx.fillStyle = metal[0];
  ctx.beginPath();
  ctx.roundRect(x - 0.9, y - 0.9, w + 1.8, h + 1.8, r + 0.7);
  ctx.fill();
  ctx.fillStyle = metal[1];
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
  ctx.fillStyle = metal[2];
  ctx.fillRect(x + 0.2, y + 0.2, w - 0.4, h * 0.52);
  ctx.fillStyle = metal[3];
  ctx.fillRect(x + 0.5, y + 0.35, w - 1, Math.max(0.35, h * 0.13));
}

function lamp(ctx: CanvasRenderingContext2D, color: string, x: number, y: number, r: number, power = 1): void {
  ctx.globalCompositeOperation = 'lighter';
  drawGlow(ctx, color, x, y, r * 4.2, 0.55 * power);
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = `rgba(255,255,255,${0.75 * power})`;
  ctx.beginPath();
  ctx.arc(x - r * 0.2, y - r * 0.25, r * 0.45, 0, Math.PI * 2);
  ctx.fill();
}

export function drawSawBlade(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, angle: number, color: string): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.beginPath();
  for (let k = 0; k < 9; k++) {
    const a = (k / 9) * Math.PI * 2;
    ctx.lineTo(Math.cos(a) * r * 0.74, Math.sin(a) * r * 0.74);
    ctx.lineTo(Math.cos(a + 0.42) * r, Math.sin(a + 0.42) * r);
  }
  ctx.closePath();
  ctx.fillStyle = '#c3d3da';
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.strokeStyle = '#0a1016';
  ctx.stroke();
  ctx.fillStyle = '#6d848f';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.52, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r * 0.26, 0, Math.PI * 2);
  ctx.fill();
}

// ---------------------------------------------------------------- Weapons
/** Drawn along +x with up being up. The caller has already turned the context to the aim. */
export function drawWeapon(
  ctx: CanvasRenderingContext2D,
  kind: CyberWeaponKind,
  color: string,
  pistolMk: number,
  evo: number,
  recoil: number,
  time: number,
  fit: Fit = {}
): void {
  // Paint covers the body and the parts, never the lamps.
  const paint = paintById(fit.paint);
  const steel = paint?.body ?? STEEL;
  const dark = paint?.parts ?? GUNMETAL;
  ctx.save();
  ctx.translate(-recoil * (4.2 + evo * 0.8), 0);
  const [end, axis, bore] = muzzleOf(kind, pistolMk, evo);
  const open = kind !== 'harpoon' && kind !== 'snot' && kind !== 'monowire' && kind !== 'graviton' && kind !== 'saw';
  drawBehind(ctx, fit, steel, dark, end, axis, bore, time, open);
  switch (kind) {
    case 'pistol': {
      const metal = paint?.body ?? (pistolMk >= 5 ? GOLD : pistolMk >= 3 ? BLUED : STEEL);
      const len = 12.5 + pistolMk * 1.2;
      ctx.save();
      ctx.translate(9.5, 1);
      ctx.rotate(0.2);
      block(ctx, dark, 0, 0, 3.8, 7.2, 1);
      ctx.fillStyle = metal[2];
      ctx.fillRect(0.9, 2.2, 2, 3.6);
      ctx.restore();
      if (pistolMk >= 3) block(ctx, metal, 14, 1.6, len * 0.56, 2.4);
      block(ctx, metal, 8.5, -3.1, len, 4.4, 1);
      ctx.fillStyle = '#070b0f';
      ctx.fillRect(8.5 + len * 0.36, -2.4, len * 0.2, 1.5);
      ctx.fillStyle = metal[0];
      ctx.fillRect(8.5 + len - 2.6, -4.6, 1.5, 1.5);
      ctx.fillRect(9.4, -4.4, 1.5, 1.3);
      ctx.fillRect(8.5 + len, -1.9, 1.6, 2.1);
      if (pistolMk >= 5) lamp(ctx, '#ffcb52', 11, -0.9, 0.9);
      break;
    }
    case 'shotgun': {
      const len = 15.5 + evo;
      block(ctx, dark, 11, -4.8, len, 3.7, 1);
      block(ctx, dark, 11, -0.6, len, 3.7, 1);
      block(ctx, steel, 6, -5, 8, 8.6, 1.4);
      block(ctx, ['#1c0c03', '#7a3a12', '#c86a26', '#ffbf7d'], 16.5, 2.4, 8, 3, 1.2);
      ctx.fillStyle = color;
      for (let i = 0; i < 3; i++) ctx.fillRect(7.6 + i * 1.9, -3.4, 1, 2.6);
      lamp(ctx, color, 11.4 + len, -2.9, 1.15);
      lamp(ctx, color, 11.4 + len, 1.3, 1.15);
      break;
    }
    case 'smart': {
      const len = 7.5 + evo * 0.8;
      for (let i = 0; i < 3; i++) block(ctx, dark, 16, -4.7 + i * 3, len, 2.1, 0.8);
      ctx.fillStyle = steel[0];
      ctx.beginPath();
      ctx.moveTo(5, -4.4);
      ctx.lineTo(17.4, -6);
      ctx.lineTo(18.6, 5);
      ctx.lineTo(7, 6);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = steel[2];
      ctx.beginPath();
      ctx.moveTo(6.4, -3.4);
      ctx.lineTo(16.6, -4.8);
      ctx.lineTo(17, -0.4);
      ctx.lineTo(6.8, 0.4);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = steel[1];
      ctx.fillRect(7.2, 0.6, 9.9, 3.8);
      for (let i = 0; i < 3; i++) {
        lamp(ctx, color, 16.4 + len, -3.6 + i * 3, 0.85, 0.5 + 0.5 * Math.sin(time * 5 - i * 1.6));
      }
      ctx.fillStyle = color;
      ctx.fillRect(8, 2.2, 7.5, 0.9);
      break;
    }
    case 'railgun': {
      const len = 21 + evo * 1.4;
      ctx.globalCompositeOperation = 'lighter';
      drawGlow(ctx, color, 9 + len * 0.5, 0, len * 0.62, 0.34 + 0.16 * Math.sin(time * 9), 5);
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = rgba(color, 0.9);
      ctx.fillRect(10, -0.55, len - 2, 1.1);
      ctx.fillStyle = '#fffbe2';
      const p = (time * 1.7) % 1;
      ctx.fillRect(10 + p * (len - 5), -0.75, 3, 1.5);
      block(ctx, dark, 9, -5.4, len, 3.1);
      block(ctx, dark, 9, 2.3, len, 3.1);
      block(ctx, steel, 5, -5.6, 6, 11.2, 1.6);
      for (let i = 0; i < 4; i++) {
        const cx = 14 + i * (len / 5);
        ctx.fillStyle = '#080d12';
        ctx.fillRect(cx - 0.4, -6.2, 2.5, 12.4);
        ctx.fillStyle = color;
        ctx.fillRect(cx, -5.8, 1.6, 3.8);
        ctx.fillRect(cx, 2, 1.6, 3.8);
      }
      break;
    }
    case 'monowire': {
      block(ctx, steel, 6, -2.8, 9, 5.6, 1.4);
      ctx.lineCap = 'round';
      for (const [width, col] of [[2.6, rgba(color, 0.35)], [0.9, '#ffd9de']] as const) {
        ctx.strokeStyle = col;
        ctx.lineWidth = width;
        ctx.beginPath();
        ctx.moveTo(19, 0);
        ctx.bezierCurveTo(25, -7 + Math.sin(time * 6) * 3, 27, 7 + Math.cos(time * 5) * 3, 34, Math.sin(time * 7) * 5);
        ctx.stroke();
      }
      ctx.lineCap = 'butt';
      ctx.fillStyle = '#080d12';
      ctx.beginPath();
      ctx.arc(18, 0, 5.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = steel[3];
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(18, 0, 3.4, time * 6, time * 6 + 4.9);
      ctx.stroke();
      lamp(ctx, color, 18, 0, 1);
      break;
    }
    case 'graviton': {
      block(ctx, dark, 5, -4.6, 9, 9.2, 1.6);
      ctx.fillStyle = steel[0];
      ctx.beginPath();
      ctx.moveTo(13, -4.6);
      ctx.lineTo(23, -7.4);
      ctx.lineTo(23, 7.4);
      ctx.lineTo(13, 4.6);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = steel[2];
      ctx.beginPath();
      ctx.moveTo(14, -3.6);
      ctx.lineTo(22, -5.9);
      ctx.lineTo(22, -0.6);
      ctx.lineTo(14, -0.4);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = steel[1];
      ctx.beginPath();
      ctx.moveTo(14, 0);
      ctx.lineTo(22, 0);
      ctx.lineTo(22, 5.9);
      ctx.lineTo(14, 3.6);
      ctx.closePath();
      ctx.fill();
      ctx.globalCompositeOperation = 'lighter';
      drawGlow(ctx, color, 23.6, 0, 12, 0.75 + 0.2 * Math.sin(time * 6));
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = '#05030a';
      ctx.beginPath();
      ctx.ellipse(23.4, 0, 2.8, 5.4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.1;
      ctx.stroke();
      for (let i = 0; i < 3; i++) {
        ctx.fillStyle = i === Math.floor(time * 5) % 3 ? '#ffffff' : color;
        ctx.fillRect(6.6 + i * 2.4, -3.2, 1.2, 1.8);
      }
      break;
    }
    case 'saw': {
      block(ctx, steel, 6, -3.4, 10, 6.8, 1.4);
      drawSawBlade(ctx, 21, 0, 7.2, time * 15, color);
      block(ctx, dark, 13, -1.3, 8.4, 2.6);
      lamp(ctx, color, 9.4, 0, 1.1);
      break;
    }
    case 'harpoon':
    case 'snot': {
      // These two are paintings, held like any other gun.
      const img = worldArt.image(kind === 'harpoon' ? 'wpn_harpoon' : 'wpn_snot'), w = 34;
      if (img) ctx.drawImage(img, -1, -(w * img.height) / img.width / 2 - 1, w, (w * img.height) / img.width);
      else block(ctx, steel, 6, -3.4, 20, 6.8, 1.4);
      break;
    }
  }
  drawFitted(ctx, fit, steel, dark, end, axis, bore, time, open);
  ctx.restore();
}

/** Where the barrel ends, how high it lies and how thick it is. */
function muzzleOf(kind: CyberWeaponKind, mk: number, evo: number): readonly [end: number, axis: number, bore: number] {
  switch (kind) {
    case 'pistol': return [21 + mk * 1.2, -0.9, 3.4];
    case 'shotgun': return [26.5 + evo, -0.8, 7.6];
    case 'smart': return [23.5 + evo * 0.8, -0.6, 8];
    case 'railgun': return [30 + evo * 1.4, 0, 10.4];
    // These have no barrel to put anything on: the parts go on the housing.
    case 'monowire': return [14.6, 0, 6];
    case 'graviton': return [13.8, 0, 9.4];
    case 'saw': return [15.6, 0, 7];
    case 'harpoon': return [30, -1, 5];
    case 'snot': return [27, -1, 9];
  }
}

/** Parts that sit behind the weapon: the stock, and a longer barrel. */
function drawBehind(ctx: CanvasRenderingContext2D, fit: Fit, steel: Metal, dark: Metal, end: number, axis: number, bore: number, time: number, open: boolean): void {
  if (fit.barrel === 'mod_long' && !open) {
    for (const side of [-1, 1]) block(ctx, dark, end - 7, axis + side * (bore * 0.5 + 1.4) - 1.1, 17, 2.2, 0.9);
  } else if (fit.barrel === 'mod_long') {
    block(ctx, dark, end - 3, axis - bore * 0.32, 11, bore * 0.64, 0.8);
    block(ctx, steel, end + 6, axis - bore * 0.44, 3, bore * 0.88, 0.8);
    ctx.fillStyle = '#9fdcf4';
    ctx.fillRect(end + 1.6, axis - 0.5, 3, 1);
  }
  if (fit.grip !== 'mod_third') painted(ctx, fit.grip, 0, 0);
  if (fit.grip === 'mod_kick') {
    // A spring that gives when the weapon kicks.
    block(ctx, dark, -5, -2.6, 3, 7.4, 1.2);
    ctx.strokeStyle = '#ff7a86';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let i = 0; i <= 8; i++) ctx.lineTo(-2 + i * 1.15, (i % 2 ? -1.6 : 1.6) + 0.6);
    ctx.stroke();
  } else if (fit.grip === 'mod_feed') {
    // A belt of rounds hanging in a bow.
    for (let i = 0; i < 6; i++) {
      const k = i / 5;
      const x = 13 - k * 10;
      const y = 5 + Math.sin(k * Math.PI) * 5 + Math.sin(time * 5 + i) * 0.35;
      block(ctx, ['#1f1002', '#8a5410', '#ffd257', '#fff2c4'], x, y, 1.5, 4, 0.7);
    }
  }
}

/** The parts that are paintings: where they sit from the mouth (barrels), under the barrel (ammunition) or behind the hand (stocks). */
const PAINTED: Readonly<Record<string, { x: number; y: number; w: number; turn?: number; flip?: boolean }>> = {
  mod_trombone: { x: 5, y: 0, w: 22, flip: true }, mod_fork: { x: 5, y: 0, w: 13, turn: Math.PI / 2 }, mod_both: { x: -3, y: 0, w: 17 }, mod_screw: { x: 6, y: 0, w: 18 },
  mod_frost: { x: 19, y: 4, w: 15 }, mod_spark: { x: 19, y: 4, w: 15 }, mod_egg: { x: 19, y: 4, w: 14 }, mod_cash: { x: 19, y: 4, w: 14 },
  mod_dot: { x: 15, y: -4.5, w: 10 }, mod_scope: { x: 15, y: -4.5, w: 10 }, mod_xray: { x: 15, y: -4.5, w: 10 }, mod_angle: { x: 15, y: -4.5, w: 10 }, mod_skull: { x: 15, y: -4.5, w: 10 }, mod_breath: { x: 15, y: -4.5, w: 10 }, mod_squint: { x: 15, y: -4.5, w: 10 }, mod_eye: { x: 15, y: -4.5, w: 10 }, mod_drum: { x: 11, y: 8.5, w: 12 }, mod_quick: { x: 11, y: 8.5, w: 12 }, mod_wing: { x: 11, y: 8.5, w: 12 }, mod_vine: { x: 11, y: 8.5, w: 12 }, mod_last: { x: 11, y: 8.5, w: 12 }, mod_heart: { x: 11, y: 8.5, w: 12 }, mod_spare: { x: 11, y: 8.5, w: 12 }, mod_bucket: { x: 11, y: 8.5, w: 12 }, mod_rabbit: { x: 24, y: 8, w: 11 }, mod_mini: { x: 24, y: 8, w: 11 }, mod_bell: { x: 24, y: 8, w: 11 }, mod_tag: { x: 24, y: 8, w: 11 }, mod_price: { x: 24, y: 8, w: 11 }, mod_globe: { x: 24, y: 8, w: 11 }, mod_milk: { x: 24, y: 8, w: 11 }, mod_urn: { x: 24, y: 8, w: 11 },
  mod_board: { x: 5, y: 8.5, w: 15 }, mod_chute: { x: 5, y: 8.5, w: 15 }, mod_club: { x: 5, y: 8.5, w: 16 }, mod_third: { x: 8, y: -7, w: 16 },
};
function painted(ctx: CanvasRenderingContext2D, id: string | undefined, x: number, y: number, sway = 0): boolean {
  const at = id ? PAINTED[id] : undefined, img = at && worldArt.image(id as Parameters<typeof worldArt.image>[0]);
  if (!at || !img) return false;
  const k = at.w / Math.max(img.width, img.height);
  ctx.save();
  ctx.translate(x + at.x, y + at.y);
  ctx.rotate((at.turn ?? 0) + sway);
  if (at.flip) ctx.scale(-1, 1);
  ctx.drawImage(img, (-img.width * k) / 2, (-img.height * k) / 2, img.width * k, img.height * k);
  ctx.restore();
  return true;
}

function funnel(ctx: CanvasRenderingContext2D, metal: Metal, x: number, y: number, narrow: number, wide: number): void {
  for (const [grow, col] of [[0.9, metal[0]], [0, metal[2]]] as const) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(x - grow, y - narrow - grow);
    ctx.lineTo(x + 7 + grow, y - wide - grow);
    ctx.lineTo(x + 7 + grow, y + wide + grow);
    ctx.lineTo(x - grow, y + narrow + grow);
    ctx.fill();
  }
  ctx.fillStyle = metal[3];
  ctx.globalAlpha *= 0.5;
  ctx.beginPath();
  ctx.moveTo(x + 0.6, y - narrow * 0.7);
  ctx.lineTo(x + 6.4, y - wide * 0.8);
  ctx.lineTo(x + 6.4, y - wide * 0.45);
  ctx.lineTo(x + 0.6, y - narrow * 0.3);
  ctx.fill();
  ctx.globalAlpha *= 2;
  ctx.fillStyle = '#0a0705';
  ctx.beginPath();
  ctx.ellipse(x + 7, y, 1.6, wide * 0.9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffb04a';
  ctx.lineWidth = 1;
  ctx.stroke();
}

/** Parts that sit on the weapon: the mouth, the cooler, the tank with ammunition and the grip. */
function drawFitted(ctx: CanvasRenderingContext2D, fit: Fit, steel: Metal, dark: Metal, end: number, axis: number, bore: number, time: number, open: boolean): void {
  painted(ctx, fit.barrel, open ? 15 : end, axis);
  painted(ctx, fit.sight, 0, axis - bore * 0.5);
  painted(ctx, fit.mag, 0, axis);
  painted(ctx, fit.charm, 0, axis + bore * 0.5, Math.sin(time * 4.3) * 0.32);
  if (fit.grip === 'mod_third') painted(ctx, fit.grip, 0, axis - bore * 0.5, Math.sin(time * 5) * 0.08);
  if (fit.barrel === 'mod_flare' && !open) {
    // Two small funnels, one to each side.
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(end - 5, axis + side * bore * 0.5);
      ctx.rotate(side * 0.5);
      funnel(ctx, steel, 0, 0, 1.6, 3.4);
      ctx.restore();
    }
  } else if (fit.barrel === 'mod_flare') {
    funnel(ctx, steel, end - 1, axis, bore * 0.42, bore * 0.5 + 3.6);
  } else if (fit.barrel === 'mod_cool') {
    for (let i = 0; i < 4; i++) {
      const x = end - 9.4 + i * 2.5;
      block(ctx, dark, x, axis - bore * 0.5 - 1.3, 1.1, bore + 2.6, 0.5);
      ctx.fillStyle = rgba('#5fd9f5', 0.45 + 0.4 * Math.sin(time * 4 - i));
      ctx.fillRect(x + 1.3, axis - bore * 0.5 - 0.4, 0.9, bore + 0.8);
    }
  }
  const ammo = modById(fit.ammo);
  if (ammo && !painted(ctx, fit.ammo, 0, axis + bore * 0.5, Math.sin(time * 3) * 0.05)) {
    // A glass tank under the barrel, with what is in it slopping about.
    const y = axis + bore * 0.5 + 0.6;
    block(ctx, dark, 14.4, y, 1.8, 5, 0.6);
    block(ctx, dark, 23, y, 1.8, 5, 0.6);
    ctx.fillStyle = '#05090c';
    ctx.fillRect(16.2, y + 0.3, 6.8, 4.5);
    ctx.fillStyle = ammo.color;
    ctx.beginPath();
    ctx.moveTo(16.5, y + 1.6 + Math.sin(time * 5) * 0.5);
    ctx.lineTo(22.7, y + 1.6 - Math.sin(time * 5) * 0.5);
    ctx.lineTo(22.7, y + 4.4);
    ctx.lineTo(16.5, y + 4.4);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.fillRect(16.9, y + 0.7, 5.4, 0.6);
    lamp(ctx, ammo.color, 19.6, y + 3, 0.7, 0.6 + 0.3 * Math.sin(time * 5));
  }
  const heart = heartOf(fit.heart);
  if (heart) {
    // Where the two were melted together: a lump of glowing slag that never quite sets, and drips.
    const y = axis - bore * 0.5, beat = 0.5 + 0.5 * Math.sin(time * 4.2);
    ctx.fillStyle = '#080b0e';
    ctx.beginPath();
    ctx.ellipse(11.6, y + bore * 0.4, 4.9, bore * 0.62 + 2.2, 0.12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = heart.color;
    ctx.beginPath();
    ctx.ellipse(11.6, y + bore * 0.4, 3.9 + beat * 0.3, bore * 0.52 + 1.4, 0.12, 0, Math.PI * 2);
    ctx.fill();
    const drop = (time * 0.7) % 1;
    ctx.globalAlpha *= 1 - drop;
    ctx.beginPath();
    ctx.ellipse(12.6, y + bore + 1.5 + drop * drop * 13, 1.1 - drop * 0.4, 1.7 + drop, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha /= Math.max(0.001, 1 - drop);
    ctx.fillStyle = 'rgba(255,255,255,0.62)';
    ctx.beginPath();
    ctx.ellipse(10.4, y + bore * 0.12, 1.5, 0.8, -0.5, 0, Math.PI * 2);
    ctx.fill();
    lamp(ctx, heart.color, 11.6, y + bore * 0.4, 0.9, 0.7 + beat * 0.5);
  }
  if (fit.grip === 'mod_steady') {
    block(ctx, dark, 9.4, axis - bore * 0.5 - 3.4, 6.4, 2.2, 0.9);
    lamp(ctx, '#7dffcf', 16.2, axis - bore * 0.5 - 2.3, 0.9, 0.8 + 0.2 * Math.sin(time * 3));
  }
}

// ---------------------------------------------------------------- Thrusters
/** Both pods. `lift` is how much they are burning, 0 to 1. */
export function drawThrusters(ctx: CanvasRenderingContext2D, imp: ImplantDef, r: number, evo: number, lift: number, time: number): void {
  const color = imp.id === 'thr_naked' ? '#7ad7ee' : imp.color;
  for (let side = -1; side <= 1; side += 2) {
    ctx.save();
    ctx.scale(side, 1);
    ctx.translate(r - 2.5, 3);
    if (lift > 0) {
      const len = (9 + 5 * Math.sin(time * 41 + side)) * lift;
      ctx.globalCompositeOperation = 'lighter';
      drawGlow(ctx, color, 6, 10 + len * 0.4, 7, 0.7 * lift, 8 + len * 0.6);
      drawGlow(ctx, '#ffffff', 6, 9.5, 2.4, 0.8 * lift, 3 + len * 0.3);
      ctx.globalCompositeOperation = 'source-over';
    }
    switch (imp.id) {
      case 'thr_naked':
        block(ctx, GUNMETAL, 1, -4, 4.4 + evo * 0.7, 9, 1.8);
        ctx.fillStyle = color;
        ctx.fillRect(2.4, -1.8, 1.4, 4.8);
        break;
      case 'thr_tendons':
        ctx.lineCap = 'round';
        for (const [w, c] of [[4.4, '#06121a'], [2.6, rgba(color, 0.95)], [0.8, '#eafcff']] as const) {
          ctx.strokeStyle = c;
          ctx.lineWidth = w;
          for (let k = 0; k < 2; k++) {
            ctx.beginPath();
            ctx.moveTo(-1, -7 + k * 6);
            ctx.quadraticCurveTo(8 - k * 1.5, -5 + k * 5, 4.5 - k, 10);
            ctx.stroke();
          }
        }
        ctx.lineCap = 'butt';
        block(ctx, STEEL, 1.4, 8.6, 5.4, 3.2, 1.2);
        break;
      case 'thr_microjets':
        for (let k = 0; k < 2; k++) {
          block(ctx, STEEL, 0.5 + k * 1.6, -8.4 + k * 8.4, 8.6, 6, 2.2);
          ctx.fillStyle = '#080d12';
          ctx.beginPath();
          ctx.ellipse(9.6 + k * 1.6, -5.4 + k * 8.4, 1.8, 3, 0, 0, Math.PI * 2);
          ctx.fill();
          lamp(ctx, color, 9.8 + k * 1.6, -5.4 + k * 8.4, 1.25, 0.7 + 0.3 * lift);
          ctx.fillStyle = color;
          ctx.fillRect(2.2 + k * 1.6, -3.6 + k * 8.4, 4, 0.8);
        }
        break;
      case 'thr_blinkwarp':
        block(ctx, GUNMETAL, 1.6, -9, 6.4, 18, 2.6);
        for (let k = 0; k < 4; k++) {
          const on = 0.35 + 0.65 * Math.max(0, Math.sin(time * 6 - k * 0.9));
          ctx.fillStyle = rgba(color, on);
          ctx.fillRect(0.9, -6.6 + k * 4, 7.8, 1.6);
        }
        lamp(ctx, color, 4.8, -10.4, 1.4, 0.6 + 0.4 * Math.sin(time * 6));
        break;
      case 'thr_piston': {
        const ext = 3 * lift;
        ctx.fillStyle = '#080d12';
        ctx.fillRect(2.6, 0, 4, 10 + ext);
        ctx.fillStyle = '#d7e4e9';
        ctx.fillRect(3.4, 0, 1.4, 9 + ext);
        block(ctx, STEEL, 1, -9.4, 7.2, 11, 1.8);
        ctx.fillStyle = color;
        ctx.fillRect(2, -4.4, 5.2, 1.7);
        block(ctx, GUNMETAL, 0, 9 + ext, 9.2, 3, 1.2);
        break;
      }
      case 'thr_hovergyro':
        ctx.save();
        ctx.translate(5.5, 1);
        for (const [w, c] of [[4, '#080d12'], [2.2, STEEL[3]], [0.9, color]] as const) {
          ctx.strokeStyle = c;
          ctx.lineWidth = w;
          ctx.beginPath();
          ctx.ellipse(0, 0, 4.2, 9, 0.16, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.strokeStyle = rgba(color, 0.7);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.ellipse(0, 0, 4 * Math.abs(Math.cos(time * 5)), 8, 0.16, 0, Math.PI * 2);
        ctx.stroke();
        lamp(ctx, color, 0, 0, 1.4, 0.8);
        ctx.restore();
        break;
    }
    ctx.restore();
  }
}

/** The fin that grows out of the back at high evolution. */
export function drawCrest(ctx: CanvasRenderingContext2D, r: number, evo: number, color: string): void {
  const h = 7 + evo * 1.4;
  ctx.fillStyle = '#080d12';
  ctx.beginPath();
  ctx.moveTo(-7, -r + 3.5);
  ctx.quadraticCurveTo(-4, -r - h * 0.7, 3.4, -r - h);
  ctx.quadraticCurveTo(2, -r - 2, 7, -r + 3.5);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = STEEL[2];
  ctx.beginPath();
  ctx.moveTo(-4.8, -r + 2.6);
  ctx.quadraticCurveTo(-2.6, -r - h * 0.6, 2, -r - h + 1.8);
  ctx.quadraticCurveTo(0, -r - 2, 0.8, -r + 2.6);
  ctx.closePath();
  ctx.fill();
  lamp(ctx, color, 1.4, -r - 1.2, 1.1);
}

// ---------------------------------------------------------------- Inside the gel
/** Reactor cores hang low at the back, so the face stays readable. */
/** `dark` and `light` are the gel's own, for a core that is nothing but a thicker spot in it. */
export function drawCore(ctx: CanvasRenderingContext2D, imp: ImplantDef, evo: number, time: number, dark: string, light: string): void {
  const beat = 0.5 + 0.5 * Math.sin(time * 3.4);
  if (imp.id === 'core_naked' && evo === 0) {
    ctx.fillStyle = rgba(dark, 0.4);
    ctx.beginPath();
    ctx.ellipse(0, 0, 4.9, 4.5, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = rgba(light, 0.55);
    ctx.beginPath();
    ctx.arc(-1.4, -1.4, 1.5, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  const color = imp.color;
  const r = 5 + evo * 0.35;
  ctx.globalCompositeOperation = 'lighter';
  drawGlow(ctx, color, 0, 0, r * 2.5, 0.42 + beat * 0.2);
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = '#070c11';
  ctx.beginPath();
  ctx.arc(0, 0, r + 1.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = STEEL[2];
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = STEEL[3];
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.arc(0, 0, r + 0.4, Math.PI * 1.05, Math.PI * 1.65);
  ctx.stroke();

  ctx.save();
  if (imp.id === 'core_sandevistan') {
    ctx.strokeStyle = color;
    ctx.lineWidth = 0.9;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.62);
      ctx.lineTo(Math.cos(a) * r * 0.8, Math.sin(a) * r * 0.8);
      ctx.stroke();
    }
    ctx.lineCap = 'round';
    ctx.lineWidth = 1.2;
    for (const [speed, len] of [[2.2, 0.62], [0.4, 0.42]] as const) {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(time * speed) * r * len, Math.sin(time * speed) * r * len);
      ctx.stroke();
    }
  } else if (imp.id === 'core_berserk') {
    ctx.rotate(time * 1.8);
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let i = 0; i < 12; i++) {
      const rr = r * (i % 2 ? 0.36 : 0.84);
      const a = (i / 12) * Math.PI * 2;
      ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath();
    ctx.fill();
  } else if (imp.id === 'core_airgyro') {
    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    for (let i = 0; i < 2; i++) {
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.78, r * (0.16 + 0.3 * Math.abs(Math.sin(time * 2 + i))), time * (i ? -1.4 : 1.1), 0, Math.PI * 2);
      ctx.stroke();
    }
  } else {
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.3;
    for (let i = 0; i < 3; i++) {
      const a = time * 1.5 + (i / 3) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.66, a, a + 1.3);
      ctx.stroke();
    }
  }
  ctx.restore();
  lamp(ctx, color, 0, 0, r * (0.24 + beat * 0.07));
}

/** Black-market splices are something living inside the gel. */
export function drawWetware(ctx: CanvasRenderingContext2D, kind: ComputedSlimewareStats['wetwareKind'], r: number, time: number): void {
  if (kind === 'chatter') {
    ctx.save(); ctx.translate(-r*.36,r*.58); ctx.rotate(.26); ctx.scale(r/52,r/52);
    dentures(ctx,.2+.18*Math.cos(time*7)); ctx.restore(); return;
  }
  if (kind === 'mitosis') {
    for (let k = 0; k < 2; k++) {
      const a = time * 1.1 + k * Math.PI;
      const x = r * 0.3 + Math.cos(a) * r * 0.22;
      const y = r * 0.56 + Math.sin(a) * r * 0.13;
      ctx.fillStyle = 'rgba(176, 255, 220, 0.42)';
      ctx.beginPath();
      ctx.arc(x, y, r * 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(226, 255, 242, 0.8)';
      ctx.lineWidth = 0.7;
      ctx.stroke();
      ctx.fillStyle = 'rgba(2, 44, 34, 0.8)';
      ctx.beginPath();
      ctx.arc(x, y, r * 0.07, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (kind === 'parasite') {
    const hx = r * 0.36;
    const hy = r * 0.52;
    ctx.lineCap = 'round';
    for (const [w, c] of [[2.6, 'rgba(44, 2, 12, 0.7)'], [1.3, '#ff5a6a']] as const) {
      ctx.strokeStyle = c;
      ctx.lineWidth = w;
      for (let i = 0; i < 5; i++) {
        const a = -2.6 + i * 0.95;
        const wob = Math.sin(time * 4 + i * 2) * 2;
        ctx.beginPath();
        ctx.moveTo(hx, hy);
        ctx.quadraticCurveTo(hx + Math.cos(a) * 5 + wob, hy + Math.sin(a) * 4, hx + Math.cos(a) * 8.4, hy + Math.sin(a) * 6 + wob * 0.6);
        ctx.stroke();
      }
    }
    ctx.lineCap = 'butt';
    ctx.fillStyle = '#5a0d1c';
    ctx.beginPath();
    ctx.ellipse(hx, hy, 3.6, 2.9, 0, 0, Math.PI * 2);
    ctx.fill();
    lamp(ctx, '#ff5a6a', hx, hy, 1.1, 0.7 + 0.3 * Math.sin(time * 5));
  } else if (kind === 'katamari') {
    for (let i = 0; i < 6; i++) {
      const a = -time * 0.8 + (i / 6) * Math.PI * 2;
      ctx.save();
      ctx.translate(Math.cos(a) * r * 0.74, Math.sin(a) * r * 0.66 + 1);
      ctx.rotate(a * 2.3);
      block(ctx, i % 2 ? GOLD : STEEL, -2, -1.4, 4, 2.8, 0.5);
      ctx.restore();
    }
  }
}

/** Subdermal armour just under the skin, different for each membrane. */
export function drawMembrane(ctx: CanvasRenderingContext2D, imp: ImplantDef, r: number, time: number): void {
  const color = imp.color;
  if (imp.id === 'mem_smartgrip') {
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      const x = Math.cos(a) * r * 0.88;
      const y = Math.sin(a) * r * 0.86;
      const s = 1.3 + 0.35 * Math.sin(time * 3 + i * 1.7);
      ctx.fillStyle = 'rgba(3, 22, 18, 0.7)';
      ctx.beginPath();
      ctx.arc(x, y, s + 0.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, y, s, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }
  const mirror = imp.id === 'mem_mirror';
  const plates = imp.id === 'mem_razor' ? 9 : mirror ? 8 : 6;
  const step = (Math.PI * 2) / plates;
  for (let i = 0; i < plates; i++) {
    const from = i * step + 0.07;
    const to = (i + 1) * step - 0.07;
    ctx.lineWidth = mirror ? 3.6 : 3;
    ctx.strokeStyle = mirror ? 'rgba(210, 226, 236, 0.62)' : rgba(color, 0.26);
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.86, from, to);
    ctx.stroke();
    // A highlight wanders over the plates as if the light moved.
    const shine = Math.pow(Math.max(0, Math.cos((from + to) / 2 - time * 0.9)), 6);
    ctx.lineWidth = 0.9;
    ctx.strokeStyle = rgba(mirror ? '#ffffff' : color, 0.5 + shine * 0.5);
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.86 + (mirror ? 1.6 : 1.3), from, to);
    ctx.stroke();
  }
}

/** The charged mirror shield floats around Vex as six panes. */
export function drawMirrorShield(ctx: CanvasRenderingContext2D, r: number, color: string, time: number): void {
  const R = r + 11;
  for (let k = 0; k < 6; k++) {
    const a = time * 0.7 + (k / 6) * Math.PI * 2;
    const shine = 0.5 + 0.5 * Math.cos(a - 2.4);
    const from = a - 0.4;
    const to = a + 0.4;
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = rgba(color, 0.14 + shine * 0.2);
    ctx.beginPath();
    ctx.arc(0, 0, R, from, to);
    ctx.stroke();
    ctx.lineWidth = 0.9;
    ctx.strokeStyle = `rgba(255, 238, 255, ${0.25 + shine * 0.6})`;
    ctx.beginPath();
    ctx.arc(0, 0, R + 1.3, from, to);
    ctx.stroke();
  }
}

/** Machined ring with a rotating status light around one eye. */
export function drawOptic(ctx: CanvasRenderingContext2D, imp: ImplantDef, x: number, y: number, time: number): void {
  ctx.strokeStyle = '#080d12';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(x, y, 6.4, 7.2, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = STEEL[2];
  ctx.lineWidth = 1.7;
  ctx.stroke();
  ctx.strokeStyle = imp.color;
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.ellipse(x, y, 6.4, 7.2, 0, time * 1.4, time * 1.4 + 2);
  ctx.stroke();
  block(ctx, STEEL, x + 5.6, y - 3.6, 4, 4.6, 0.8);
  lamp(ctx, imp.color, x + 7.6, y - 1.2, 0.9, 0.6 + 0.4 * Math.sin(time * 4));
}
