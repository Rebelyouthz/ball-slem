import { CEIL_SPIKE_H, SHAFT_L, SHAFT_R, SHAFT_W } from '../../core/Constants';
import type { GameSimulation } from '../../game/GameSimulation';
import type { Arena } from '../../game/boss/Arena';
import { ArenaDevice, firstMirror, LANCE_RANGE, inReach } from '../../game/boss/Devices';
import type { Strike } from '../../game/boss/Strikes';
import type { BossEntity } from '../../world/Entities';
import { drawGlow, flicker, rgba } from '../GlowSprites';
import { BOSS_LIGHT } from './BossArt';
import { Ctx, part } from './Parts';
import { between } from './Backdrop';
import { BAKE, makeCanvas, worldArt, type WorldPicture } from './WorldArt';

const { sin, cos, abs, min, PI, hypot } = Math;
const RED = '#ff3358';
const YELLOW = '#fde047';

/** Broken rock, painted once and then turned and copied. */
let rocks: HTMLCanvasElement[] = [];
let rocksAt = 0;
function rock(i: number): HTMLCanvasElement {
  if (rocksAt !== BAKE) {
    rocksAt = BAKE;
    rocks = [0, 1, 2].map((seed) => {
      const [c, g] = makeCanvas(56 * BAKE, 56 * BAKE);
      g.scale(BAKE, BAKE);
      g.translate(28, 28);
      const edge = Array.from({ length: 9 }, (_, k) => {
        const a = (k / 9) * PI * 2;
        const r = 19 + 6 * flicker(k * 1.7 + seed * 9, seed);
        return [cos(a) * r, sin(a) * r] as const;
      });
      const outline = () => {
        g.beginPath();
        edge.forEach(([x, y], k) => (k ? g.lineTo(x, y) : g.moveTo(x, y)));
        g.closePath();
      };
      outline();
      g.lineJoin = 'round';
      g.lineWidth = 4;
      g.strokeStyle = '#14110f';
      g.stroke();
      g.save();
      g.clip();
      // Facets from the middle out: light where they turn up, dark where they turn down.
      const mid = [-4 + seed * 3, -5] as const;
      edge.forEach(([x, y], k) => {
        const [nx, ny] = edge[(k + 1) % edge.length];
        const up = -(y + ny) / 44;
        const v = Math.round(92 + up * 62);
        g.beginPath();
        g.moveTo(mid[0], mid[1]);
        g.lineTo(x, y);
        g.lineTo(nx, ny);
        g.fillStyle = `rgb(${v + 10},${v + 3},${v - 4})`;
        g.fill();
        g.strokeStyle = `rgba(20,16,14,0.4)`;
        g.lineWidth = 0.8;
        g.stroke();
      });
      g.restore();
      return c;
    });
  }
  return rocks[i % 3];
}

/** The room a boss is fought in: its machinery, what the boss throws, and what it is about to do. */
export class ArenaArt {
  /** Behind the boss. */
  back(ctx: Ctx, sim: GameSimulation): void {
    const a = sim.arena!;
    const t = sim.time;
    this.hall(ctx, a);
    this.ground(ctx, a, t);
    for (const d of a.devices) this.device(ctx, sim, d, a.floor.y, t);
    for (const s of a.strikes) if (s.alive && (s.kind === 'pool' || s.kind === 'column' || s.kind === 'spike')) this.strike(ctx, sim, s, t);
  }

  /** In front of it. */
  front(ctx: Ctx, sim: GameSimulation): void {
    const a = sim.arena!;
    const t = sim.time;
    if (sim.activeBoss) {
      this.intent(ctx, a, sim.activeBoss, t);
      this.named(ctx, sim.activeBoss, t);
    }
    for (const s of a.strikes) if (s.alive && s.kind !== 'pool' && s.kind !== 'column' && s.kind !== 'spike') this.strike(ctx, sim, s, t);
  }

  private room: { of: string; canvas: HTMLCanvasElement } | null = null;

  /** Where the boss lives. Each half of the painting stands against its own wall, and the calm middle is where the fight is. */
  private hall(ctx: Ctx, a: Arena): void {
    const img = worldArt.image(`arena-${Math.min(5, a.tier)}` as WorldPicture);
    if (!img) return;
    const of = `${a.tier} ${SHAFT_W}`;
    if (this.room?.of !== of) this.room = { of, canvas: between(img, SHAFT_W, 0, SHAFT_W, Math.max(SHAFT_W, 980)) };
    const { canvas } = this.room, h = canvas.height, y = a.floor.y - h * 0.86;
    ctx.save();
    ctx.beginPath();
    ctx.rect(SHAFT_L, y, SHAFT_W, h * 0.86 + 6);
    ctx.clip();
    ctx.drawImage(canvas, SHAFT_L, y);
    // Quiet enough for a boss to stand in front of it, and gone before the painting ends.
    ctx.fillStyle = 'rgba(3,6,9,0.24)';
    ctx.fillRect(SHAFT_L, y, SHAFT_W, h);
    const top = ctx.createLinearGradient(0, y, 0, y + h * 0.24);
    top.addColorStop(0, '#05080b');
    top.addColorStop(1, 'rgba(5,8,11,0)');
    ctx.fillStyle = top;
    ctx.fillRect(SHAFT_L, y - 2, SHAFT_W, h * 0.24 + 2);
    ctx.restore();
  }

  /** What is left in crystal of whoever is called, over her head. */
  private named(ctx: Ctx, b: BossEntity, t: number): void {
    const img = worldArt.image('zone-names');
    if (!img || b.move !== 'names' || b.actionState !== 'attack' || !b.step) return;
    const cell = Math.min(4, b.step - 1), s = 92, w = img.width / 4, h = img.height / 2;
    ctx.save();
    ctx.translate(b.x, b.y - 176 + sin(t * 3) * 5);
    ctx.rotate(sin(t * 2.3) * 0.08);
    drawGlow(ctx, '#f0abfc', 0, 0, 70, 0.55);
    ctx.drawImage(img, (cell % 4) * w, Math.floor(cell / 4) * h, w, h, -s / 2, -s / 2, s, s);
    ctx.restore();
  }

  /** Light along the floor in the colour of whoever owns it, and dark below it. */
  private ground(ctx: Ctx, a: Arena, t: number): void {
    const y = a.floor.y;
    const light = BOSS_LIGHT[a.tier];
    const deep = ctx.createLinearGradient(0, y + 50, 0, y + 260);
    deep.addColorStop(0, 'rgba(2,4,6,0.55)');
    deep.addColorStop(1, 'rgba(2,4,6,0.86)');
    ctx.fillStyle = deep;
    ctx.fillRect(SHAFT_L, y + 50, SHAFT_W, 700);
    drawGlow(ctx, light, (SHAFT_L + SHAFT_R) / 2, y, SHAFT_W * 0.62, 0.3 + 0.05 * sin(t * 2), 90);
    if (!a.floor.crumbling) return;
    // The cracks light up before it gives way.
    const k = min(1, (a.timer - 0.5) * 1.3);
    ctx.lineCap = 'round';
    for (const [width, color] of [[7, rgba(light, 0.4 * k)], [2.4, rgba('#fff7e0', 0.95 * k)]] as const) {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.beginPath();
      for (let x = SHAFT_L + 50, i = 0; x < SHAFT_R - 20; x += 92, i++) {
        ctx.moveTo(x, y + 2);
        for (let j = 1; j <= 4 * k; j++) ctx.lineTo(x + (flicker(i * 3.1 + j, i) - 0.5) * 60, y + 2 + j * 13);
      }
      ctx.stroke();
    }
    ctx.lineCap = 'butt';
  }

  // ---------------------------------------------------------------- Machinery

  private device(ctx: Ctx, sim: GameSimulation, d: ArenaDevice, floor: number, t: number): void {
    const hot = inReach(sim, d);
    const beat = 0.5 + 0.5 * sin(t * 13);
    const x = d.x;
    const y = d.y;
    if (hot) drawGlow(ctx, YELLOW, x, d.kind === 'weight' || d.kind === 'icicle' ? y - 36 : y - 20, 92, 0.42 + beat * 0.35);
    ctx.save();
    switch (d.kind) {
      case 'weight': {
        // The chain runs up through the saws.
        const top = d.state === 'going' ? d.homeY - 84 : y - 84;
        ctx.lineWidth = 4;
        ctx.strokeStyle = '#1b1613';
        ctx.setLineDash([9, 5]);
        ctx.lineDashOffset = -y;
        ctx.beginPath();
        ctx.moveTo(d.homeX, CEIL_SPIKE_H - 6);
        ctx.lineTo(d.homeX, top + 8);
        ctx.stroke();
        ctx.lineWidth = 1.6;
        ctx.strokeStyle = '#b9a58c';
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.translate(x, y - 84);
        if (d.state === 'ready') ctx.rotate(sin(t * 1.7 + d.side) * 0.035);
        part(ctx, 'dv_weight', 88, 0.5, 0);
        break;
      }
      case 'icicle': {
        const grow = d.state === 'spent' ? 0.12 + d.charge * 0.88 : 1;
        drawGlow(ctx, '#9beeff', x, y - 40, 56, 0.4 * grow);
        // Grows down from its root. On its way it is held by the tip.
        ctx.translate(x, d.state === 'going' ? y : d.homeY - 118);
        ctx.scale(grow, grow);
        part(ctx, 'dv_icicle', 124, 0.5, d.state === 'going' ? 1 : 0);
        ctx.restore();
        ctx.save();
        if (d.state !== 'going') this.iceRoot(ctx, x, d.homeY - 118);
        break;
      }
      case 'barrel':
        if (d.state === 'spent' && d.charge < 0.75) break;
        drawGlow(ctx, '#c6ff3d', x, y, 48, 0.45);
        ctx.translate(x, y);
        ctx.rotate(d.spin);
        part(ctx, 'dv_barrel', 58);
        break;
      case 'vent': {
        const loads = d.state === 'going' ? min(1, d.t / 0.34) : 0;
        const ready = d.state === 'ready' ? 1 : d.charge * 0.5;
        drawGlow(ctx, '#ff7a1c', x, floor - 6, 74, 0.4 * ready + loads, 30 + loads * 60);
        ctx.translate(x, floor + 5 + loads * 6);
        part(ctx, 'dv_vent', 104, 0.5, 1);
        if (d.state === 'ready') this.arrow(ctx, 0, -66, t);
        break;
      }
      case 'mirror': {
        if (d.state === 'spent') ctx.globalAlpha = 0.25 + d.charge * 0.6;
        drawGlow(ctx, '#f5d0fe', x, y, 70, 0.4 + (hot ? beat * 0.5 : 0));
        ctx.translate(x, floor + 3);
        part(ctx, 'dv_mirror', 112, 0.5, 1);
        if (d.state === 'ready') {
          const k = (t * 0.45 + (d.side > 0 ? 0.5 : 0)) % 1;
          drawGlow(ctx, '#ffffff', -14 + k * 28, -92 + k * 60, 16, sin(k * PI));
        }
        break;
      }
      case 'coil': {
        const full = d.charge >= 1;
        drawGlow(ctx, '#c4b5fd', x, floor - 88, 30 + d.charge * 46, 0.25 + d.charge * 0.6);
        ctx.translate(x, floor + 3);
        part(ctx, 'dv_coil', 114, 0.5, 1);
        if (d.charge > 0.4) this.sparks(ctx, 0, -92, 22 + d.charge * 24, full ? 5 : 2, t);
        break;
      }
    }
    ctx.restore();
  }

  private iceRoot(ctx: Ctx, x: number, y: number): void {
    drawGlow(ctx, '#e6fbff', x, y, 34, 0.7, 14);
    ctx.fillStyle = '#bfeefa';
    ctx.beginPath();
    ctx.ellipse(x, y, 26, 7, 0, 0, PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#1b1613';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x, CEIL_SPIKE_H - 6);
    ctx.lineTo(x, y - 6);
    ctx.stroke();
  }

  private arrow(ctx: Ctx, x: number, y: number, t: number): void {
    ctx.strokeStyle = YELLOW;
    ctx.lineWidth = 3.4;
    ctx.lineCap = ctx.lineJoin = 'round';
    const k = (t * 1.3) % 1;
    ctx.globalAlpha = sin(k * PI);
    ctx.beginPath();
    ctx.moveTo(x - 11, y + k * 20 - 8);
    ctx.lineTo(x, y + k * 20 + 2);
    ctx.lineTo(x + 11, y + k * 20 - 8);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  private sparks(ctx: Ctx, x: number, y: number, r: number, n: number, t: number): void {
    const tick = Math.floor(t * 22);
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      let a = flicker(tick * 1.7, i * 5.1) * PI * 4 + i * 2.1;
      ctx.moveTo(x + cos(a) * 9, y + sin(a) * 9);
      for (let k = 1; k <= 3; k++) {
        a += (flicker(tick * 2.3 + k, i) - 0.5) * 1.2;
        ctx.lineTo(x + cos(a) * r * (0.35 + k * 0.24), y + sin(a) * r * (0.35 + k * 0.24));
      }
    }
    ctx.strokeStyle = 'rgba(196,181,253,0.9)';
    ctx.lineWidth = 3.4;
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.3;
    ctx.stroke();
  }

  // ---------------------------------------------------------------- What is about to happen

  /** Shows where the move will land, so that it can be dodged by looking and not by knowing. */
  private intent(ctx: Ctx, a: Arena, b: BossEntity, t: number): void {
    if (b.actionState !== 'telegraph') return;
    const floor = a.floor.y;
    const blink = 0.55 + 0.45 * sin(t * 26);
    switch (b.move) {
      case 'rush': {
        // Chevrons run along the floor the way it is going to go.
        const end = b.face > 0 ? SHAFT_R : SHAFT_L;
        const from = b.x + b.face * 80;
        const run = (t * 460) % 54;
        ctx.lineCap = ctx.lineJoin = 'round';
        ctx.lineWidth = 5;
        ctx.strokeStyle = rgba(RED, 0.75);
        ctx.beginPath();
        for (let d = run; d < abs(end - from); d += 54) {
          const x = from + b.face * d;
          ctx.moveTo(x - b.face * 9, floor - 40);
          ctx.lineTo(x + b.face * 5, floor - 26);
          ctx.lineTo(x - b.face * 9, floor - 12);
        }
        ctx.stroke();
        drawGlow(ctx, RED, (from + end) / 2, floor - 24, abs(end - from) / 2, 0.4, 34);
        break;
      }
      case 'slam':
        this.target(ctx, b.aimX, floor, 74, blink);
        break;
      case 'hammer':
        this.target(ctx, b.x + b.face * 108, floor, 78, blink);
        break;
      case 'lance':
      case 'sweep': {
        const dx = b.aimX - b.x;
        const dy = b.aimY - b.y;
        const d = hypot(dx, dy) || 1;
        const sure = b.stateTimer <= .3;
        const far = b.move === 'lance' ? LANCE_RANGE : d;
        const x2 = b.x + (dx/d)*far, y2 = b.y + (dy/d)*far;
        const mirror = b.move === 'lance' && firstMirror(a, b.x, b.y, x2, y2);
        if (mirror) {
          const mx = mirror.x - b.x, my = mirror.y - b.y;
          const distance = hypot(mx, my);
          ctx.save();
          ctx.translate(b.x,b.y);
          ctx.rotate(Math.atan2(my,mx));
          // The incoming beam ends at the glass. Chevrons point back at the Seraph.
          ctx.lineWidth = 4;
          ctx.strokeStyle = '#091821';
          ctx.beginPath();
          ctx.moveTo(40,0);
          ctx.lineTo(distance,0);
          ctx.stroke();
          ctx.lineWidth = 2;
          ctx.strokeStyle = sure ? '#ffffff' : '#f1a4ff';
          ctx.stroke();
          ctx.lineJoin = 'round';
          ctx.strokeStyle = '#6dffdf';
          ctx.lineWidth = 3;
          for (let x=distance-24-(t*120)%48; x>48; x-=48) {
            ctx.beginPath();
            ctx.moveTo(x+7,-7);
            ctx.lineTo(x,0);
            ctx.lineTo(x+7,7);
            ctx.stroke();
          }
          drawGlow(ctx,'#56fede', distance,0,57,.83);
          ctx.beginPath();
          ctx.arc(distance,0,sure?20:26,0,2*PI);
          ctx.stroke();
          ctx.restore();
          break;
        }
        ctx.strokeStyle = rgba(sure ? '#ffffff' : BOSS_LIGHT[b.tier], sure ? blink : 0.55);
        ctx.lineWidth = sure ? 4 : 1.8;
        ctx.setLineDash(sure ? [] : [14, 10]);
        ctx.lineDashOffset = -t * 160;
        ctx.beginPath();
        ctx.moveTo(b.x + (dx / d) * 40, b.y + (dy / d) * 40);
        ctx.lineTo(x2,y2);
        ctx.stroke();
        ctx.setLineDash([]);
        break;
      }
      case 'cross':
        drawGlow(ctx, RED, b.x, b.y, 150 * (0.7 + 0.3 * blink), 0.8);
        break;
    }
    ctx.lineCap = 'butt';
    ctx.lineJoin = 'miter';
  }

  private target(ctx: Ctx, x: number, floor: number, r: number, strength: number): void {
    drawGlow(ctx, RED, x, floor, r * 1.3, 0.7 * strength, 26);
    ctx.strokeStyle = rgba('#ff8c9c', 0.4 + 0.6 * strength);
    ctx.lineWidth = 3;
    for (const k of [1, 0.55]) {
      ctx.beginPath();
      ctx.ellipse(x, floor, r * k, 11 * k, 0, 0, PI * 2);
      ctx.stroke();
    }
  }

  // ---------------------------------------------------------------- What hurts

  /** A curtain of light with a white edge, taller than anybody can jump. */
  private wall(ctx: Ctx, s: Strike, floor: number, light: string, t: number): void {
    const lean = Math.sign(s.vx), top = floor - s.h;
    drawGlow(ctx, light, s.x, floor - s.h * 0.5, s.h * 0.62, 0.6, 70);
    const veil = ctx.createLinearGradient(s.x - lean * 78, 0, s.x + lean * 12, 0);
    veil.addColorStop(0, rgba(light, 0));
    veil.addColorStop(1, rgba(light, 0.75));
    ctx.fillStyle = veil;
    ctx.fillRect(Math.min(s.x - lean * 78, s.x + lean * 12), top, 90, s.h);
    ctx.lineCap = 'round';
    for (const [w, c] of [[13, rgba(light, 0.9)], [5, '#fff3f5']] as const) {
      ctx.strokeStyle = c;
      ctx.lineWidth = w;
      ctx.beginPath();
      for (let i = 0; i <= 8; i++) {
        const y = floor - (s.h * i) / 8, x = s.x + lean * 10 + (flicker(t * 11 + i, i) - 0.5) * 9;
        if (i) ctx.lineTo(x, y);
        else ctx.moveTo(x, y);
      }
      ctx.stroke();
    }
    ctx.lineCap = 'butt';
  }

  private strike(ctx: Ctx, sim: GameSimulation, s: Strike, t: number): void {
    const tier = sim.arena!.tier;
    const light = BOSS_LIGHT[tier];
    const floor = sim.arena!.floor.y;
    const warns = s.warn > 0;
    const near = warns ? 1 - s.warn / Math.max(0.01, s.warned) : 1;
    const on = warns ? 0 : min(1, (s.full - s.life) / 0.07) * min(1, s.life / 0.12);
    ctx.save();
    switch (s.kind) {
      case 'wave': {
        if (warns) {
          this.target(ctx, s.x + Math.sign(s.vx) * 22, floor, 26 + near * 14, near);
          break;
        }
        if (s.h > 120) {
          this.wall(ctx, s, floor, light, t);
          break;
        }
        // A crest of what the floor is made of, leaning the way it runs.
        const lean = Math.sign(s.vx);
        drawGlow(ctx, light, s.x, floor - 14, 58, 0.8, 40);
        ctx.translate(s.x, floor);
        for (let i = 0; i < 3; i++) {
          const h = s.h * (1.15 - i * 0.28) * (0.9 + 0.16 * sin(t * 30 + i * 2));
          const at = -lean * i * 17;
          ctx.fillStyle = i ? rgba(light, 0.75) : '#fff6e2';
          ctx.beginPath();
          ctx.moveTo(at - 15, 2);
          ctx.quadraticCurveTo(at - lean * 3, -h * 0.5, at + lean * 12, -h);
          ctx.quadraticCurveTo(at + lean * 9, -h * 0.4, at + 15, 2);
          ctx.fill();
        }
        break;
      }
      case 'spike':
        if (warns) {
          drawGlow(ctx, light, s.x, floor, 34, 0.35 + near * 0.6, 12);
          break;
        }
        drawGlow(ctx, light, s.x, floor - 26, 42, 0.6 * on);
        ctx.beginPath();
        ctx.rect(s.x - 40, floor - 120, 80, 121);
        ctx.clip();
        ctx.translate(s.x, floor + 8 + (1 - on) * 60);
        ctx.scale(1, -1);
        part(ctx, 'hz_icicle', 72, 0.5, 0);
        break;
      case 'column':
        this.column(ctx, s, floor, light, near, on, t, tier === 3);
        break;
      case 'rock':
      case 'bomb': {
        if (warns) {
          this.target(ctx, s.x, floor, 22 + near * 12, near);
          break;
        }
        const hot = s.kind === 'bomb';
        if (hot) drawGlow(ctx, '#ff7a1c', s.x, s.y, 50, 0.95);
        drawGlow(ctx, hot ? '#ffb347' : '#cbd5e1', s.x, s.y - 46, 15, 0.4, 60);
        ctx.translate(s.x, s.y);
        ctx.rotate(t * 4 + s.x);
        ctx.drawImage(rock(Math.floor(s.x) % 3), -28, -28, 56, 56);
        if (hot) drawGlow(ctx, '#ffd9a0', 0, 0, 22, 0.8);
        break;
      }
      case 'glob': {
        const a = Math.atan2(s.vy, s.vx);
        const v = min(1, hypot(s.vx, s.vy) / 700);
        drawGlow(ctx, light, s.x, s.y, 44, 0.8);
        ctx.translate(s.x, s.y);
        ctx.rotate(a);
        ctx.scale(1 + v * 0.35, 1 - v * 0.22);
        ctx.fillStyle = '#6f9a12';
        ctx.beginPath();
        ctx.arc(0, 0, 15, 0, PI * 2);
        ctx.fill();
        ctx.fillStyle = light;
        ctx.beginPath();
        ctx.arc(-1, -2, 12, 0, PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,240,0.9)';
        ctx.beginPath();
        ctx.ellipse(-4, -6, 4.4, 2.6, -0.5, 0, PI * 2);
        ctx.fill();
        break;
      }
      case 'pool': {
        const k = min(1, (s.full - s.life) / 0.2) * min(1, s.life / 0.5);
        drawGlow(ctx, light, s.x, floor, s.w * 0.9 * k, 0.75, 30);
        ctx.fillStyle = '#86b81c';
        ctx.beginPath();
        ctx.ellipse(s.x, floor + 1, (s.w / 2) * k, 7 * k, 0, 0, PI * 2);
        ctx.fill();
        ctx.fillStyle = '#e2ff8a';
        ctx.beginPath();
        ctx.ellipse(s.x - 4, floor - 1, (s.w / 2 - 8) * k, 3.4 * k, 0, 0, PI * 2);
        ctx.fill();
        for (let i = 0; i < 3; i++) {
          const u = (t * 1.3 + i / 3) % 1;
          drawGlow(ctx, '#f4ffc4', s.x + (i - 1) * 18, floor - u * 20, 6 * (1 - u) + 2, sin(u * PI));
        }
        break;
      }
      case 'claw':
        this.claw(ctx, s, floor, near, on, warns);
        break;
      case 'ray': {
        if (warns) {
          // Where it is going to be: a thin line that fills up from both ends.
          const mid = (s.x + s.x2) / 2, y = (s.y + s.y2) / 2;
          ctx.setLineDash([10, 9]);
          ctx.lineDashOffset = -t * 60;
          ctx.lineWidth = 2 + near * 2.5;
          ctx.strokeStyle = rgba(light, 0.35 + near * 0.5);
          ctx.beginPath();
          ctx.moveTo(s.x, s.y);
          ctx.lineTo(s.x + (mid - s.x) * (0.3 + near * 0.7), s.y + (y - s.y) * near);
          ctx.moveTo(s.x2, s.y2);
          ctx.lineTo(s.x2 + (mid - s.x2) * (0.3 + near * 0.7), s.y2 + (y - s.y2) * near);
          ctx.stroke();
          ctx.setLineDash([]);
          break;
        }
        const fade = min(1, s.life / 0.12);
        const throb = 0.85 + 0.3 * flicker(t * 7, 2);
        ctx.lineCap = 'round';
        for (const [w, c] of [[s.w * 1.7 * throb, rgba(light, 0.35 * fade)], [s.w * throb, rgba(light, 0.9 * fade)], [s.w * 0.45, rgba('#ffffff', fade)]] as const) {
          ctx.strokeStyle = c;
          ctx.lineWidth = w;
          ctx.beginPath();
          ctx.moveTo(s.x, s.y);
          ctx.lineTo(s.x2, s.y2);
          ctx.stroke();
        }
        drawGlow(ctx, light, s.x, s.y, 60, fade);
        drawGlow(ctx, '#ffffff', s.x2, s.y2, 46, fade);
        break;
      }
      case 'blast':
        drawGlow(ctx, light, s.x, s.y, s.w * 1.5, 0.9);
        break;
    }
    ctx.restore();
  }

  /** A pillar out of the floor. Cracks glow and embers rise before it comes. */
  private column(ctx: Ctx, s: Strike, floor: number, light: string, near: number, on: number, t: number, lava: boolean): void {
    if (s.warn > 0) {
      this.target(ctx, s.x, floor, s.w * 0.5 + 6, 0.4 + near * 0.6);
      drawGlow(ctx, light, s.x, floor - 40 * near, s.w * 0.5, 0.25 + near * 0.35, 30 + near * 90);
      for (let i = 0; i < 4; i++) {
        const u = (t * 1.6 + i / 4) % 1;
        drawGlow(ctx, '#ffe1a6', s.x + sin(i * 9 + t * 3) * s.w * 0.36, floor - u * 80, 5, (1 - u) * near);
      }
      return;
    }
    const h = s.h * on;
    const w = s.w * (0.85 + 0.15 * sin(t * 40));
    drawGlow(ctx, light, s.x, floor - h / 2, w * 1.7, 0.85 * on, h * 0.75);
    if (!lava) {
      for (let i = 0; i < 4; i++) ctx.drawImage(rock(i), s.x - 28 + (i - 1.5) * 20, floor - 30 - on * (18 + (i % 2) * 22), 56, 56);
      return;
    }
    // Three layers, hottest in the middle, with an edge that boils.
    for (const [share, color] of [[1, '#d63a08'], [0.72, '#ff8a1f'], [0.36, '#fff0b8']] as const) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(s.x - (w * share) / 2 - 8 * share, floor + 2);
      const n = 9;
      for (let i = 0; i <= n; i++) {
        const y = floor - (h * i) / n;
        ctx.lineTo(s.x - (w * share) / 2 + sin(t * 34 + i * 1.9) * 4, y);
      }
      ctx.quadraticCurveTo(s.x, floor - h - 34 * share, s.x + (w * share) / 2, floor - h);
      for (let i = n; i >= 0; i--) {
        const y = floor - (h * i) / n;
        ctx.lineTo(s.x + (w * share) / 2 + sin(t * 31 + i * 2.3) * 4, y);
      }
      ctx.lineTo(s.x + (w * share) / 2 + 8 * share, floor + 2);
      ctx.fill();
    }
    drawGlow(ctx, '#ffd27a', s.x, floor - h, w, on);
  }

  /** Comes down out of the ceiling on a cable, slams the floor and is pulled up again. */
  private claw(ctx: Ctx, s: Strike, floor: number, near: number, on: number, warns: boolean): void {
    if (warns) {
      this.target(ctx, s.x, floor, 44 - near * 10, 0.5 + near * 0.5);
      ctx.strokeStyle = rgba(RED, 0.35 + near * 0.5);
      ctx.lineWidth = 2;
      ctx.setLineDash([10, 9]);
      ctx.beginPath();
      ctx.moveTo(s.x, CEIL_SPIKE_H);
      ctx.lineTo(s.x, floor);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    // It peeks out while it takes aim.
    const y = warns ? CEIL_SPIKE_H + 26 + near * 30 : CEIL_SPIKE_H + 56 + (floor - CEIL_SPIKE_H - 52) * on;
    ctx.strokeStyle = '#17131a';
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(s.x, 0);
    ctx.lineTo(s.x, y - 140);
    ctx.stroke();
    ctx.strokeStyle = '#7d7686';
    ctx.lineWidth = 3;
    ctx.stroke();
    if (!warns) drawGlow(ctx, RED, s.x, y - 60, 40, 0.6 * on, 120);
    ctx.translate(s.x, y);
    part(ctx, 'bx_5_arm', 168, 0.5, 1);
  }
}
