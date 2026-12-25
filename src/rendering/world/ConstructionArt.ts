import { installed, power, hoistPose, liftProgress, SEALED, CONNECTED, type Build } from '../../game/home/Construction';
import type { House } from '../../game/home/Layout';
import { saveStore } from '../../rpg/SaveStore';
import type { BuildingId } from '../../rpg/Settlement';
import { drawGlow, flicker } from '../GlowSprites';
import { BAKE, makeCanvas, rrect, worldArt, type WorldPicture } from './WorldArt';

type Ctx = CanvasRenderingContext2D;
const { sin, cos, exp, PI, min, max } = Math;
const clamp = (n: number) => min(1, max(0, n));
const ease = (n: number) => n * n * (3 - 2 * n);

// Cut at the sill, eaves, crown and door jambs of each painted building.
// The radio mast and the glass dome are lifted separately from the wall underneath.
type Plan = readonly [base: number, eaves: number, crown: number, left: number, right: number, width: number];
const plans: Record<BuildingId, Plan> = {
  clinic:   [.925, .165, .085, .322, .698, .94],
  forge:    [.941, .52, .194, .41, .61, .8],
  genelab:    [.94, .46, .396, .352, .662, .83],
  mast:     [.915, .594, .54, .512, .89, .91],
  refinery: [.935, .52, .41, .39, .648, .74],
  pods:     [.948, .172, .075, .346, .645, .96],
  vault:    [.916, .185, .052, .174, .826, .895],
};

function steel(c: Ctx, x: number, y: number, dx: number, dy: number, thickness: number): void {
  c.save();
  c.translate(x, y);
  c.rotate(Math.atan2(dy, dx));
  const len = Math.hypot(dx, dy);
  const a = -thickness / 2;
  c.fillStyle = '#090f15';
  c.fillRect(-1, a - 1, len + 2, thickness + 3);
  c.fillStyle = '#465760';
  c.fillRect(0, a, len, thickness);
  c.fillStyle = '#a4b8bb';
  c.fillRect(0, a, len, 1.3);
  c.fillStyle = '#21313b';
  c.fillRect(0, a + thickness * .32, len, thickness * .43);
  c.fillStyle = '#b1bec0';
  if (len > 16) {
    c.fillRect(4, -1.5, 3, 3);
    c.fillRect(len - 7, -1.5, 3, 3);
  }
  c.restore();
}

/** Low survey pegs and a slack cable leave the rest of the site clear. */
function plot(c: Ctx, w: number, color: string, t: number): void {
  const end = w * .41;
  c.beginPath();
  c.moveTo(-end, -37);
  c.quadraticCurveTo(0, -6, end, -37);
  c.lineWidth = 3;
  c.strokeStyle = '#080e12';
  c.stroke();
  c.lineWidth = 1;
  c.strokeStyle = '#75828a';
  c.stroke();
  for (let side = -1; side <= 1; side += 2) {
    const x = end * side;
    steel(c, x, 0, 0, -43, 9);
    c.fillStyle = '#e0aa5a';
    c.fillRect(x - 5, -31, 10, 5);
    c.fillRect(x - 5, -21, 10, 5);
    drawGlow(c, color, x, -45, 28, .56 + .18 * sin(t * 3 + side));
    c.fillStyle = color;
    c.fillRect(x - 4, -46, 8, 4);
  }
}

/** Seat uprights on the foundation, cross-brace, then lock the top rail. */
function frame(c: Ctx, w: number, height: number, y: number, p: number): void {
  const rise = ease(clamp((p - .087) / .102));
  if (!rise) return;
  const brace = ease(clamp((p - .19) / .073));
  const rail = ease(clamp((p - .24) / .04));
  for (let i = 0; i < 4; i++) {
    const x = w * (i / 3 - .5);
    steel(c, x, y, 0, -height * rise, 10);
    if (brace && i < 3) {
      steel(c, x, y, w / 3 * brace, -height * brace, 5);
      steel(c, x + w / 3, y, -w / 3 * brace, -height * brace, 5);
    }
  }
  if (rail) steel(c, -w / 2 - 7, y - height, (w + 14) * rail, 0, 12);
}

/** The sheave stays upright. Only the two pickup points rotate with the load.
 * When the weight transfers to the seat the slings bow, unclip and reel up. */
function rig(c: Ctx, w: number, h: number, pose: ReturnType<typeof hoistPose>): void {
  const { lift, roll, slack, blockDrop, release } = pose;
  const block = -46 + blockDrop - release * 38;
  // A removable beam carries even the off-centre chimney and narrow aerial.
  // Their source rectangles include wide transparent margins.
  const half = w * .35;
  const depth = max(0, h - 2);
  const ca = cos(roll), sa = sin(roll);
  c.save();
  c.globalAlpha *= 1 - release;
  c.beginPath();
  c.moveTo(-3, -650);
  c.lineTo(-3, block);
  c.moveTo(3, -650);
  c.lineTo(3, block);
  for (const dir of [-1, 1]) {
    const x = (dir * half * ca - depth * sa) * (1 - release * .75);
    const y = dir * half * sa + depth * ca - release * 54;
    c.moveTo(0, block);
    c.quadraticCurveTo(x / 2 - dir * slack * .35, (block + y) / 2 + slack * 1.65, x, y);
  }
  c.strokeStyle = '#080e16';
  c.lineWidth = 4;
  c.stroke();
  c.strokeStyle = '#d4c098';
  c.lineWidth = 1.3;
  c.stroke();
  if (!release) {
    c.save();
    c.rotate(roll);
    steel(c, -half, depth, half * 2, 0, 5);
    c.restore();
  }
  c.translate(0, block);
  c.fillStyle = '#141b20';
  rrect(c, -10, -11, 20, 23, 5);
  c.fill();
  c.fillStyle = '#e29b31';
  rrect(c, -8, -9, 16, 18, 4);
  c.fill();
  c.rotate((lift - blockDrop) / 12);
  c.beginPath();
  c.arc(0, 0, 6, 0, PI * 2);
  c.fillStyle = '#302731';
  c.fill();
  c.fillStyle = '#ffdf88';
  c.fillRect(-5, -1, 10, 2);
  c.fillRect(-1, -5, 2, 10);
  c.fillStyle = '#fff6db';
  c.fillRect(-1.5, -1.5, 3, 3);
  c.restore();
}

/** A slab swings on a bridle, drops into its seat and settles under gravity. */
function place(c: Ctx, art: HTMLCanvasElement, p: number, work: Build | null, start: number, stop: number,
  l: number, top: number, r: number, bottom: number, side: number): void {
  const k = liftProgress(p, work, start, stop);
  if (k <= 0) return;
  const sx = Math.round(art.width * l), sy = Math.round(art.height * top);
  const sw = Math.round(art.width * r) - sx, sh = Math.round(art.height * bottom) - sy;
  const w = sw / BAKE, h = sh / BAKE;
  const x = (sx + sw / 2 - art.width / 2) / BAKE;
  const y = (sy - art.height) / BAKE;
  c.save();
  if (k < 1) {
    const pose = hoistPose(k, side, w, h);
    const { lift, drift, roll, contact, recoil } = pose;
    const shade = min(1, k * 6, (1 - k) * 10);
    drawGlow(c, '#010409', x + drift * .55, y + h + lift * .13,
      w * (.7 - .13 * contact), shade * (.18 + .78 * contact), 6 + lift * .14);
    c.translate(x + drift, y - lift);
    c.globalAlpha *= min(1, k * 6);
    rig(c, w, h, pose);
    c.rotate(roll);
    // Compression is anchored at the sill, so the top rail gives under the load.
    const give = min(recoil, h * .06);
    c.translate(0, give);
    c.scale(1, 1 - give / h);
  } else c.translate(x, y);
  c.drawImage(art, sx, sy, sw, sh, -w / 2, 0, w + .42, h + .42);
  c.restore();
}

// A welding unit with a folding two-link arm. Bake the enamel and visor once.
let shell: HTMLCanvasElement | undefined;
function welder(): HTMLCanvasElement {
  if (shell) return shell;
  const [tile, c] = makeCanvas(168, 126);
  c.scale(3, 3);
  c.translate(28, 21);
  const gold = c.createLinearGradient(0, -17, 0, 15);
  gold.addColorStop(0, '#fff3b1');
  gold.addColorStop(.24, '#ffb539');
  gold.addColorStop(.66, '#db6721');
  gold.addColorStop(1, '#633226');
  c.fillStyle = '#101b26';
  rrect(c, -14, 6, 28, 12, 4);
  c.fill();
  c.fillStyle = '#67eaff';
  c.fillRect(-8, 15, 16, 2);
  c.lineWidth = 2.4;
  c.strokeStyle = '#0c1822';
  c.fillStyle = gold;
  rrect(c, -21, -16, 42, 30, 12);
  c.fill();
  c.stroke();
  c.fillStyle = '#ffe5a0';
  c.fillRect(-12, -14, 24, 1.4);
  c.fillStyle = '#44221a';
  c.fillRect(-23, -8, 5, 15);
  c.fillStyle = '#fb7831';
  c.fillRect(-24, -6, 4, 10);
  c.fillStyle = '#122431';
  rrect(c, -12, -9, 32, 18, 8);
  c.fill();
  c.fillStyle = '#396072';
  rrect(c, -10, -8, 28, 6, 3);
  c.fill();
  c.fillStyle = '#fff5c3';
  c.fillRect(-17, -11, 3, 2);
  c.fillRect(-17, 8, 3, 2);
  shell = tile;
  return tile;
}

function torchReach(work: Build): number {
  return min(ease(clamp(work.t / .32)), ease(clamp((work.duration - work.t) / .32)));
}

function bot(c: Ctx, x: number, y: number, t: number, work: Build): void {
  const reach = torchReach(work);
  const lift = sin(t * 7) * 4;
  c.save();
  c.translate(x - 24, y - 36 + lift - (1 - reach) * 80);
  c.globalAlpha *= reach;
  const elbow = -5 - lift;
  steel(c, 9, 10, elbow - 9, 15, 7);
  steel(c, elbow, 25, (24 - elbow) * reach, (11 - lift) * reach, 5);
  c.fillStyle = '#ffb44c';
  c.beginPath();
  c.arc(elbow, 25, 4.5, 0, PI * 2);
  c.fill();
  c.rotate(sin(t * 6) * .09 + .12);
  drawGlow(c, '#5bedff', 0, 20, 12, .87, 16 + sin(t * 34) * 4);
  c.drawImage(welder(), -28, -21, 56, 42);
  c.fillStyle = '#8affff';
  const blink = (t % 2.1) < .1 ? 1 : 7;
  c.fillRect(-3, 4 - blink, 4, blink);
  c.fillRect(9, 4 - blink, 4, blink);
  c.restore();
  if (reach > .8) weld(c, x, y, t);
}

/** The torch follows the seam. Sparks follow ballistic arcs and cool as they fall. */
function weld(c: Ctx, x: number, y: number, t: number): void {
  const flash = saveStore.data.settings.flashEnabled;
  drawGlow(c, '#63cbfe', x, y, 62, flash ? .65 + .35 * flicker(t * 2, 4) : .36);
  drawGlow(c, '#ffffff', x, y, 11, .96);
  if (!flash) return;
  c.lineWidth = 1.7;
  for (let i = 0; i < 16; i++) {
    const a = (t + i * .178) % .39;
    const vx = sin(i * 43) * 117;
    const vy = -64 - 92 * cos(i * 9);
    const px = x + vx * a, py = y + vy * a + 424 * a * a;
    if (py > -5) continue;
    c.strokeStyle = a < .1 ? '#fffad6' : a < .26 ? '#ffc968' : '#c46923';
    c.beginPath();
    c.moveTo(px, py);
    c.lineTo(px + vx * .038, py + (vy + 848 * a) * .038);
    c.stroke();
  }
}

// Positions of powered windows, furnaces and instruments in the finished paintings.
const ports: Record<BuildingId, readonly number[]> = {
  clinic: [.50,.25,.18,.52], forge: [.25,.773,.495,.423], genelab: [.5,.31,.215,.64,.749,.64],
  pods: [.207,.547,.5,.547], mast: [.34,.703,.69,.703], refinery: [.512,.78,.712,.675], vault: [.11,.475,.89,.475],
};

/** Bolted-on equipment. The pump turns over only after its supply is connected. */
function serviceUnit(c: Ctx, o: House, w: number, k: number, color: string, t: number, live: boolean): void {
  if (k < .18) return;
  const x = w * (o.id === 'vault' || o.id === 'pods' ? -.42 : .39);
  const height = o.id === 'mast' ? 50 : 72;
  c.save();
  c.translate(x, -6);
  steel(c, -31, -4, 62, 0, 9);
  if (k >= .35) {
    steel(c, -18, -9, 0, 9 - height, 8);
    steel(c, 18, -9, 0, 9 - height, 8);
    c.fillStyle = '#16232b';
    c.fillRect(-18, -height, 36, height - 11);
    for (let i = 0; i < 3; i++) {
      c.fillStyle = '#64717a';
      c.fillRect(-13, -16 - i * 5, 26, 2);
    }
  }
  if (k >= .56) {
    steel(c, -25, -height, 50, 0, 8);
    c.translate(0, -height + 23);
    c.lineWidth = 3;
    c.strokeStyle = '#8b9899';
    c.fillStyle = '#061117';
    c.beginPath();
    c.arc(0, 0, 17, 0, 2 * PI);
    c.fill();
    c.stroke();
    if (live) drawGlow(c, color, 0, 0, 31, .55);
    c.rotate(live ? t * 5 : 0);
    c.fillStyle = live ? color : '#54707e';
    for (let i = 0; i < 5; i++) {
      c.rotate(PI * .4);
      c.beginPath();
      c.moveTo(0, 0);
      c.quadraticCurveTo(-3, -18, 8, -12);
      c.lineTo(3, 0);
      c.fill();
    }
    c.fillStyle = '#172535';
    c.beginPath();
    c.arc(0, 0, 4, 0, 2 * PI);
    c.fill();
  }
  c.restore();
}

function seamX(id: BuildingId, width: number, phase: number): number {
  const edge = phase < .19 ? -.5 : -.5 * cos((phase - .19) * 4 * PI);
  return width * plans[id][5] * edge;
}

/** Route a temporary supply lead to the first service port. Tuck it behind the panel once live. */
function connect(c: Ctx, id: BuildingId, w: number, h: number, phase: number, volts: number): void {
  const k = ease(clamp((phase - SEALED) / (CONNECTED - SEALED)));
  const [u,v] = ports[id];
  const x = w * (u - .5), y = h * (v - 1);
  const pin = x - (1 - k) * w * .17;
  const high = -5 + k * (y + 5);
  c.save();
  c.globalAlpha *= 1 - volts;
  c.beginPath();
  c.moveTo(x - w * .17, -4);
  c.bezierCurveTo(x + 24, 0, pin - 19, high + 32, pin, high);
  c.lineCap = 'round';
  c.strokeStyle = '#09121a'; c.lineWidth = 6; c.stroke();
  c.strokeStyle = '#dd8f32'; c.lineWidth = 2; c.stroke();
  c.fillStyle = '#101b26'; c.fillRect(x-8, y-8, 16, 16);
  c.fillStyle = '#9daab2'; c.fillRect(x-4, y-4, 8, 8);
  c.fillStyle = '#ffc561'; c.fillRect(pin-5, high-6, 10, 13);
  c.fillStyle = '#41311c'; c.fillRect(pin-5, high, 10, 3);
  c.restore();
}

export function assemble(c: Ctx, o: House, art: HTMLCanvasElement, id: WorldPicture, work: Build | null, color: string, time: number): void {
  const w = art.width / BAKE, h = art.height / BAKE;
  const phase = installed(o.id, 1, work);
  const active = !!work && work.t < work.duration;
  const volts = power(o.id, work);
  const [base, eaves, crown, left, right, span] = plans[o.id];
  if (phase < .1) {
    plot(c, w, color, time);
    if (phase > 0 && !active) steel(c, -w * .4, -7, w * .8, 0, max(2, 100 * phase));
  }
  if (!phase) return;
  if (phase < SEALED) {
    const dim = worldArt.stamp(id, o.size, 'rgba(7,15,23,0.36)') ?? art;
    if (phase < .76) frame(c, w * span, h * (base - eaves), -h * (1 - base), phase);
    place(c, dim, phase, work, 0, .1, 0, base, 1, 1, 0);
    place(c, dim, phase, work, .28, .39, 0, eaves, left, base, -1);
    place(c, dim, phase, work, .39, .505, right, eaves, 1, base, 1);
    place(c, dim, phase, work, .505, .62, left, eaves, right, base, 0);
    place(c, dim, phase, work, .62, .76, 0, crown, 1, eaves, -1);
    place(c, dim, phase, work, .76, SEALED, 0, 0, 1, crown, 0);
    if (active && work) {
      const wall = ease(clamp((phase - .087) / .102));
      const up = max(wall * (base - eaves) + 1 - base, phase - .05);
      bot(c, seamX(o.id,w,phase), -h * up, time, work);
    }
    return;
  }
  c.drawImage(art, -w / 2, -h, w, h);
  if (volts < 1) {
    c.save();
    c.globalAlpha *= 1 - volts;
    c.drawImage(worldArt.stamp(id, o.size, 'rgba(7,15,23,0.36)') ?? art, -w / 2, -h, w, h);
    c.restore();
    connect(c, o.id, w, h, phase, volts);
  }
  const lights = ports[o.id];
  const pulse = .9 + .09 * sin(time * 2 + o.x) + .08 * flicker(time, o.x);
  c.save();
  c.globalCompositeOperation = 'lighter';
  for (let i = 0; i < lights.length; i += 2) {
    const x = w * (lights[i] - .5), y = h * (lights[i + 1] - 1);
    drawGlow(c, color, x, y, w * .195, min(1, volts) * pulse * .48);
    drawGlow(c, color, x, -6, w * .25, min(1, volts) * .22, 16);
  }
  c.restore();
  const wiring = work?.tier === 1 ? 0 : installed(o.id, 2, work);
  if (wiring) serviceUnit(c, o, w, wiring, color, time, volts >= 2);
  if (active && work.tier > 1) {
    const k = installed(o.id, work.tier, work);
    const band = work.tier === 2
      ? (o.id === 'mast' ? .36 : o.id === 'forge' || o.id === 'refinery' ? .45 : .56)
      : 1 - eaves;
    bot(c, w * .82 * (k - .5), -h * band + sin(k * PI) * 12, time, work);
  }
}

/** Short broken reflections on the wet lip, sampled from the actual building. */
export function reflection(c: Ctx, art: HTMLCanvasElement, x: number, floor: number, t: number, color: string, id: BuildingId, work: Build | null): void {
  const w = art.width / BAKE;
  const volts = power(id, work);
  if (work?.id === id && work.t < work.duration && torchReach(work) > .8) {
    const p = installed(id, work.tier, work);
    if (work.tier > 1 || p < SEALED) {
      const torch = x + (work.tier === 1 ? seamX(id,w,p) : w * .82 * (p - .5));
      const strength = saveStore.data.settings.flashEnabled ? .42 + .27 * flicker(t * 2, 4) : .24;
      drawGlow(c, '#63cbfe', torch, floor + 5, 42, strength, 9);
      for (let j = 0; j < 5; j++) {
        drawGlow(c, '#a3efff', torch + sin(t * 4 + j) * j, floor + 4 + j * 3, 15 + j, strength / (1 + .55 * j), 2);
      }
    }
  }
  if (!volts) return;
  c.save();
  c.translate(x, floor + 1);
  c.scale(1, -1);
  for (let i = 0; i < 8; i++) {
    const dx = sin(3 * t + i * 1.65 + x * .02) * (.28 + i * .33);
    c.globalAlpha = .29 * min(1, volts) * exp(-i * .29);
    c.drawImage(art, 0, art.height * (1 - (i + 1) * .09375), art.width, art.height * .09375, dx - w / 2, -4 * (i + 1), w, 4.1);
  }
  c.restore();
  const lights = ports[id];
  for (let i=0; i<lights.length; i+=2) {
    const lamp = x + w * (lights[i] - .5);
    const amount = min(1, volts) * lights[i+1];
    drawGlow(c, color, lamp, floor + 5, w * .24, amount * .45, 10);
    drawGlow(c, color, lamp + sin(t*3+i)*3, floor + 11, w * .11, amount * .28, 3);
  }
}
