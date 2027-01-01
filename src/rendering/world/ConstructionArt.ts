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

/** Build from the back towards the street. Each joist has its own lifting
 * interval and the service lines have a wall to attach to before the front
 * is closed. A partly paid site retains the same depth on the next visit. */
function frame(c: Ctx, w: number, height: number, y: number, p: number, color: string): void {
  if (p <= .1 || p >= .65) return;
  const depth = min(25, w * .09);
  const a = -w / 2;
  const seat = ease(clamp((p - .1) / .04));
  c.save();
  c.translate(0, y);
  // Recessed rear sill and individual planks, laid left to right.
  c.globalAlpha *= 1 - ease(clamp((p - .595) / .055));
  steel(c, a, 0, depth * seat, -depth * .6 * seat, 7);
  steel(c, -a, 0, depth * seat, -depth * .6 * seat, 7);
  steel(c, a + depth, -depth * .6, w * seat, 0, 7);
  for (let i = 0; i < 12; i++) {
    const k = ease(clamp((p - .1 - i * .005) / .024));
    if (!k) continue;
    const x = a + i * w / 12;
    c.save();
    c.translate(x, -28 * (1 - k));
    c.transform(1, 0, -1.67, 1, 0, 0);
    c.fillStyle = i % 2 ? '#85553b' : '#a66f4b';
    c.fillRect(0, -depth * .6, w / 12 - 1, depth * .6);
    c.fillStyle = '#e5b478';
    c.fillRect(1, -depth * .6, 1, depth * .6);
    c.restore();
  }
  // Back wall, inset ribs and vertical copper conduits. Keep the rear
  // narrower than the front so it never protrudes beyond the roofline.
  c.save();
  c.translate(depth * .48, -depth * .6);
  const tall = height - depth * .6;
  for (let i = 0; i < 5; i++) {
    const k = ease(clamp((p - .133 - i * .012) / .05));
    if (!k) continue;
    const x = a + i * (w - depth) / 5;
    const h = k * tall;
    const panel = (w - depth) / 5;
    c.fillStyle = '#0a151d';
    c.fillRect(x, -h, panel + 1, h);
    c.fillStyle = '#21343e';
    c.fillRect(x + 2, -h, panel - 4, h);
    for (let n = 1; n < 6; n++) if (h > 14 * n) {
      c.fillStyle = '#0b1c28';
      c.fillRect(x + 5, -14 * n, panel - 10, 4);
      c.fillStyle = '#47606a';
      c.fillRect(x + 5, -14 * n + 4, panel - 10, 1);
    }
    const pipe = h * ease(clamp((p - .19 - i * .013) / .075));
    if (!pipe) continue;
    c.fillStyle = '#582e20';
    c.fillRect(x + 6, -pipe, 10, pipe);
    c.fillStyle = '#c47a3f';
    c.fillRect(x + 8, -pipe, 6, pipe);
    c.fillStyle = '#ffe0a0';
    c.fillRect(x + 9, -pipe, 1.5, pipe);
    for (let z = 18; z < pipe; z += 45) steel(c, x + 3, -z, 16, 0, 5);
  }
  c.restore();
  for (let i = 0; i < 4; i++) {
    const k = ease(clamp((p - .145 - .014 * i) / .056));
    if (!k) continue;
    const x = w * (i / 3 - .5);
    steel(c, x, 0, 0, -height * k, 11);
    steel(c, x - 10, 0, 20, 0, 8);
    if (i === 3) break;
    const brace = ease(clamp((p - .237 - i * .017) / .063));
    if (!brace) continue;
    steel(c, x, -6, w / 3 * brace, -(height - 12) * brace, 6);
    const pin = ease(clamp((p - .32 - .024 * i) / .036));
    if (!pin) continue;
    c.fillStyle = '#112029';
    c.fillRect(x + w / 6 - 9, -height / 2 - 9, 18, 18);
    drawGlow(c, color, x + w / 6, -height / 2, 27, pin * .6);
    c.fillStyle = color;
    c.fillRect(x + w / 6 - 5, -height / 2 - 2, 10 * pin, 4);
  }
  const rail = ease(clamp((p - .248) / .047));
  if (rail) steel(c, a - 7, -height, (w + 14) * rail, 0, 12);
  c.restore();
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

// Pick out the individual fittings in the original paintings. Each one
// belongs entirely to a single wall, so its socket moves with that wall.
type Fitting = readonly [x: number, y: number, width: number, height: number, radius: number];
const fittings: Record<BuildingId, readonly Fitting[]> = {
  clinic: [[.101,.414,.218,.314,.11], [.41,.196,.196,.18,.13]],
  forge: [[.793,.632,.173,.284,.06]],
  genelab: [[.147,.584,.15,.19,.15], [.69,.584,.15,.19,.15]],
  mast: [[.182,.6,.28,.103,.5]],
  pods: [[.133,.214,.188,.69,.42], [.396,.214,.185,.69,.41]],
  refinery: [[.395,.631,.162,.282,.31]],
  vault: [[.218,.218,.569,.688,.5]],
};

/** Seat the service module in a recessed socket. The round vault door
 * turns in its bearing. The other units come in on short sliding rails. */
function fit(c: Ctx, art: HTMLCanvasElement, part: Fitting, k: number, turn: boolean,
  originX: number, originY: number): void {
  if (k >= 1) return;
  const [u,v,r,b,radius] = part;
  const x = art.width * u / BAKE - originX, y = art.height * v / BAKE - originY;
  const w = r * art.width / BAKE, h = b * art.height / BAKE;
  const round = min(w,h) * radius;
  c.save();
  c.translate(x + w / 2, y + h / 2);
  rrect(c, -w / 2, -h / 2, w, h, round);
  c.fillStyle = '#091219';
  c.fill();
  c.lineWidth = 3;
  c.strokeStyle = '#916b47';
  c.stroke();
  for (let i = -1; i <= 1; i += 2) {
    steel(c, -w * .33, i * h * .22, w * .66, 0, 5);
  }
  if (k > 0) {
    const off = 1 - ease(k);
    const dir = u < .35 ? -1 : 1;
    c.translate(dir * off * min(w * .86, 62), -off * 19);
    c.rotate((turn ? .82 : .075 * dir) * off);
    c.globalAlpha *= min(1, k * 5);
    rrect(c, -w / 2 - 7 * off * dir, -h / 2 + off * 6, w, h, round);
    c.fillStyle = '#342923';
    c.fill();
    rrect(c, -w / 2, -h / 2, w, h, round);
    c.clip();
    c.drawImage(art, u * art.width, v * art.height, w * BAKE, h * BAKE, -w / 2, -h / 2, w, h);
  }
  c.restore();
}

/** A slab swings on a bridle, drops into its seat and settles under gravity. */
function place(c: Ctx, art: HTMLCanvasElement, rim: HTMLCanvasElement, building: BuildingId, p: number, work: Build | null, start: number, stop: number,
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
    // Seat dust falls away from either side. Use the actual transfer of
    // weight rather than a timer, so replay and resumed work agree.
    if (k > .82) {
      const dt = (k - .82) / .18;
      for (let i = 0; i < 10; i++) {
        const dir = i % 2 ? 1 : -1;
        drawGlow(c, '#eab675', dir * (w * .34 + dt * (10 + i * 2)),
          h - (8 + i) * 4 * dt * (1 - dt), 5 + dt * 13, .32 * sin(dt * PI), 5);
      }
    }
    rig(c, w, h, pose);
    c.rotate(roll);
    // Compression is anchored at the sill, so the top rail gives under the load.
    const give = min(recoil, h * .06);
    c.translate(0, give);
    c.scale(1, 1 - give / h);
  } else c.translate(x, y);
  // Offset copies of the actual silhouette form a return on the cut edge.
  // All of it slips inside the opening as the unit seats against the frame.
  const thickness = (1 - ease(clamp((k - .57) / .28))) * min(12, h * .38);
  if (thickness > .1) {
    for (let j = 4; j > 0; j--) {
      const d = thickness * j / 4;
      c.drawImage(rim, sx, sy, sw, sh, -w / 2 + d, -d * .63, w, h);
    }
  }
  c.drawImage(art, sx, sy, sw, sh, -w / 2, 0, w + .42, h + .42);
  const items = fittings[building];
  for (let i = 0; i < items.length; i++) {
    const part = items[i];
    if (part[0] < l || part[0] >= r || part[1] < top || part[1] >= bottom) continue;
    const progress = liftProgress(p, work, .62 + .09 * i, .79 + .09 * i);
    fit(c, art, part, progress, building === 'vault', (sx + sw / 2) / BAKE, sy / BAKE);
  }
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
    const rim = active ? worldArt.stamp(id, o.size, '#3b302b') ?? dim : dim;
    frame(c, w * span, h * (base - eaves), -h * (1 - base), phase, color);
    place(c, dim, rim, o.id, phase, work, 0, .1, 0, base, 1, 1, 0);
    place(c, dim, rim, o.id, phase, work, .28, .39, 0, eaves, left, base, -1);
    place(c, dim, rim, o.id, phase, work, .39, .505, right, eaves, 1, base, 1);
    place(c, dim, rim, o.id, phase, work, .505, .62, left, eaves, right, base, 0);
    place(c, dim, rim, o.id, phase, work, .62, .76, 0, crown, 1, eaves, -1);
    place(c, dim, rim, o.id, phase, work, .76, SEALED, 0, 0, 1, crown, 0);
    if (active && work) {
      const wall = ease(clamp((phase - .145) / .098));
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
