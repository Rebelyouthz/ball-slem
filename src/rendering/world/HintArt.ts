import { moveById, schooled } from '../../rpg/Mastery';
import { EXAM } from '../../game/boss/Exam';
import { CEIL_SPIKE_H, H, SHAFT_L, SHAFT_R, W } from '../../core/Constants';
import { guidedFall, LEARNED } from '../../game/dive/Falls';
import { saveStore } from '../../rpg/SaveStore';
import type { GameSimulation } from '../../game/GameSimulation';
import { tr } from '../../i18n';
import { input } from '../../input/InputManager';
import { rpg } from '../../rpg/Progression';
import { coach } from '../../ui/TutorialCoach';
import { aimPoint, findAnchor } from '../../game/dive/Rope';
import { arcX, arcY, DOTS, foresee } from '../../game/dive/Pump';
import { GRAVITY } from '../../game/Gravity';
import { GRADES, SPOT_ON, timeToHit } from '../../game/Timing';
import { dropDanger, leadTime, tightness } from '../../game/Landing';
import type { BossEntity } from '../../world/Entities';
import { drawGlow } from '../GlowSprites';
import { type Act, actWidth, drawAct } from './KeySign';
import { drawSign, WORLD_FONT, rrect } from './WorldArt';

const TWO_PI = Math.PI * 2;
const GREEN = '#2ef79f';
const CYAN = '#38e8ff';
const YELLOW = '#fde047';
const RED = '#ff3358';

/** Marks on top of the world that help the player: what to hit, what breaks, where to aim. */
export class HintArt {
  /** Dashed frame around floors a stomp-dash would go straight through. */
  breakable(ctx: CanvasRenderingContext2D, sim: GameSimulation, rx: number, ry: number): void {
    const tier = sim.stats.stompDashTier;
    if (sim.player.onGround || tier < 1) return;
    const pulse = 0.55 + 0.45 * Math.sin(sim.time * 14);
    for (const pl of sim.platforms) {
      if (pl.broken || !(pl.type === 'crumble' || pl.type === 'ice' || (pl.type === 'tipping' && tier >= 2))) continue;
      if (pl.y <= ry + 12 || pl.y - ry >= 225 || rx <= pl.x - 24 || rx >= pl.x + pl.w + 24) continue;
      ctx.globalAlpha = 0.8 * pulse;
      ctx.strokeStyle = '#c7d2fe';
      ctx.lineWidth = 2.2;
      ctx.setLineDash([7, 5]);
      ctx.strokeRect(pl.x - 3, pl.y - 4, pl.w + 6, pl.h + 8);
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
      drawSign(ctx, tr`Krossbar`, '#dbe3ff', pl.x + pl.w / 2, pl.y - 10, 16);
    }
  }

  /**
   * Brackets that close on the clock, not on the distance: when they meet it is time to press. Orange
   * while a press is perfect, pink in the last moment where it is spot on.
   */
  stomp(ctx: CanvasRenderingContext2D, sim: GameSimulation, e: { x: number; y: number; r: number }, rx: number, ry: number, shell: 'none' | 'hard' | 'live' | 'open' = 'none'): void {
    const p = sim.player;
    if (p.vy <= 55 || ry >= e.y || Math.abs(rx - e.x) >= e.r + 48) return;
    const left = timeToHit(e.y - e.r * 0.4 - ry - p.r, p.vy);
    if (left > 0.42) return;
    const near = 1 - left / 0.42;
    const hard = shell === 'live' || (shell === 'hard' && !p.meteorSlamActive);
    const spot = left <= SPOT_ON;
    const now = left <= sim.stats.timedWindow;
    const r = e.r + 6 + (1 - near) * 30;
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TWO_PI + near * 1.6 + 0.4;
      const reach = 0.5 + near * 0.75;
      ctx.moveTo(e.x + Math.cos(a) * r, e.y + Math.sin(a) * r);
      ctx.arc(e.x, e.y, r, a, a + reach);
    }
    const color = hard ? RED : shell === 'open' ? GREEN : spot ? GRADES[3].color : now ? GRADES[2].color : CYAN;
    if (now && !hard) drawGlow(ctx, color, e.x, e.y, r + (spot ? 26 : 14), spot ? 0.75 : 0.4);
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(3,6,9,0.55)';
    ctx.lineWidth = now || hard ? 6.5 : 4;
    ctx.stroke();
    ctx.strokeStyle = color;
    ctx.lineWidth = spot ? 4.6 : now || hard ? 3.6 : 2;
    ctx.stroke();
    ctx.lineCap = 'butt';
    if (hard || shell === 'open') drawSign(ctx, shell === 'live' ? tr`Ström` : hard ? tr`Pansar` : tr`Krossa`, hard ? '#ffc2cb' : '#a9ffd8', e.x, e.y - 44, 17);
  }

  /**
   * The end of a long fall: streaks past Vex while it gets dangerous, and two brackets on the ledge below
   * that close on the clock. Green: the stick goes up. When they meet, it goes down. The first times a
   * bubble shows how.
   */
  landing(ctx: CanvasRenderingContext2D, sim: GameSimulation, rx: number, ry: number): void {
    const p = sim.player;
    const danger = dropDanger(p.drop, sim.stats.perks.fallReach);
    if (sim.mode !== 'playing' || p.vy <= 0) return;
    if (danger<=0) {
      const {height,left}=sim.ahead;
      if(!sim.school && guidedFall(sim) && height>1 && left<1.15 && !p.meteorSlamActive)
        this.landingBubble(ctx,sim,rx,ry,left,leadTime(height),sim.stats.landWindow*tightness(height));
      return;
    }
    const hot = danger >= 1;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    ctx.strokeStyle = hot ? 'rgba(255,80,110,0.8)' : 'rgba(255,196,96,0.55)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const run = (sim.time * 5.5 + i * 0.37) % 1;
      const x = rx + (i - 2.5) * p.r * 0.62;
      const y = ry - p.r - 12 - run * 46;
      ctx.moveTo(x, y);
      ctx.lineTo(x, y - 16 - danger * 16);
    }
    ctx.globalAlpha = Math.min(1, danger * 0.8);
    ctx.stroke();
    ctx.restore();

    const { ahead } = sim;
    const { floor, left, height } = ahead;
    if (!floor || height <= 1) return;
    const window = sim.stats.landWindow * tightness(height);
    const lead = leadTime(height);
    const learns = !sim.school && saveStore.data.settings.tutorialEnabled && (guidedFall(sim) || (saveStore.data.landed < LEARNED && !schooled('land')) || sim.botched > 1);
    if (learns && left < 1.15) this.landingBubble(ctx, sim, rx, ry, left, lead, window);
    if (left > 0.8) return;

    // Brackets on the ledge that close on the clock and meet when Vex touches it.
    const { hands } = sim;
    const raised = hands.up < 1 && !hands.done;
    const near = 1 - left / 0.8;
    const color = left <= window * 0.42 ? '#ff7ad9' : left <= window ? '#ffbe3b' : left <= lead ? '#2ef79f' : '#ff5a78';
    const y = floor.y - 2;
    const gap = p.r * 0.8 + (1 - near) * 96;
    const open = left <= lead;
    drawGlow(ctx, color, rx, y, gap + 34, open ? 0.85 : 0.5, open ? 20 : 13);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    for (const s of [-1, 1]) {
      ctx.moveTo(rx + s * (gap + 20), y - 15);
      ctx.lineTo(rx + s * gap, y - 2);
      ctx.lineTo(rx + s * (gap + 26), y - 2);
    }
    ctx.strokeStyle = 'rgba(3,6,9,0.6)';
    ctx.lineWidth = open ? 9 : 6.5;
    ctx.stroke();
    ctx.strokeStyle = color;
    ctx.lineWidth = open ? 5.4 : 3.4;
    ctx.stroke();
    ctx.lineCap = 'butt';
    // What is next: up first, and then down on the ground.
    if (open && !hands.done) this.chevron(ctx, rx, y - 40, raised ? 1 : -1, raised ? '#ffbe3b' : '#d9fff0', 11 + near * 4);
  }

  private chevron(ctx: CanvasRenderingContext2D, x: number, y: number, way: number, color: string, size: number): void {
    ctx.lineCap = ctx.lineJoin = 'round';
    ctx.beginPath();
    for (const o of [0, size * 0.85]) {
      ctx.moveTo(x - size, y + way * (o - size * 0.8));
      ctx.lineTo(x, y + way * o);
      ctx.lineTo(x + size, y + way * (o - size * 0.8));
    }
    ctx.strokeStyle = 'rgba(3,6,9,0.7)';
    ctx.lineWidth = 9;
    ctx.stroke();
    ctx.strokeStyle = color;
    ctx.lineWidth = 4.6;
    ctx.stroke();
    ctx.lineCap = 'butt';
  }

  /**
   * The bubble next to Vex that shows the whole landing: which way the stick goes first, which way
   * after that, and a clock that runs towards the ground through the place for each of them.
   */
  private landingBubble(ctx: CanvasRenderingContext2D, sim: GameSimulation, rx: number, ry: number, left: number, lead: number, window: number): void {
    const { hands, player: p } = sim;
    // Bigger on an upright phone, where the whole shaft is drawn small.
    const big = W < H ? 1.42 : 1.26;
    const w = 184;
    const h = 122;
    const side = rx < (SHAFT_L + SHAFT_R) / 2 ? 1 : -1;
    const cx = Math.max(SHAFT_L + (w * big) / 2 + 6, Math.min(SHAFT_R - (w * big) / 2 - 6, rx + side * (p.r + (w / 2 + 24) * big)));
    const cy = Math.max((W < H ? CEIL_SPIKE_H+116 : 224) + (h * big) / 2, ry - 40 * big);
    const up = hands.up < lead + 0.3 && hands.up < Infinity;
    const down = up && hands.done;
    const appear = Math.min(1, (1.15 - left) / 0.12);
    ctx.save();
    ctx.translate(cx, cy);
    const pop = big * (0.8 + 0.2 * appear * (2 - appear));
    ctx.scale(pop, pop);
    ctx.globalAlpha = appear;

    // Keep a dark surface under bright text, even in the bloom pass.
    ctx.beginPath();
    rrect(ctx, -w / 2, -h / 2, w, h, 20);
    ctx.moveTo(-side * (w / 2 - 2), 8);
    ctx.lineTo(-side * (w / 2 + 17), 34);
    ctx.lineTo(-side * (w / 2 - 2), 33);
    ctx.closePath();
    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 5;
    ctx.fillStyle = '#09172a';
    ctx.fill();
    ctx.shadowColor = 'transparent';

    ctx.lineWidth=2;
    ctx.strokeStyle=up?'#c16fbc':'#4db194';
    ctx.stroke();
    this.step(ctx, -44, -19, -1, tr`Upp`, up ? 2 : left <= lead ? 1 : 0, sim.time);
    this.step(ctx, 44, -19, 1, tr`Ner`, down ? 2 : up && left<=.105 ? 1 : 0, sim.time);
    ctx.strokeStyle = '#a9bdb6';
    ctx.lineWidth = 3;
    ctx.lineCap = ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(-5, -30);
    ctx.lineTo(4, -21);
    ctx.lineTo(-5, -12);
    ctx.stroke();

    // The clock: the marker runs to the ground, which is the right end.
    const from = -w / 2 + 16;
    const long = w - 32;
    const at = (seconds: number) => from + long * (1 - Math.min(1, Math.max(0, seconds) / 1));
    const by = h / 2 - 18;
    const bar = (a: number, b: number, color: string) => {
      ctx.beginPath();
      rrect(ctx, a, by - 5, Math.max(4, b - a), 10, 5);
      ctx.fillStyle = color;
      ctx.fill();
    };
    bar(from, from + long, '#2a4057');
    bar(at(lead), at(window), up ? '#a6e8cb' : '#2ecf8d');
    bar(at(window * 0.72), from + long, down ? '#f3c4e2' : '#ff5fc4');
    ctx.fillStyle = '#fff6db';
    ctx.beginPath();
    const mx = at(left);
    ctx.moveTo(mx, by + 2);
    ctx.lineTo(mx - 7, by - 11);
    ctx.lineTo(mx + 7, by - 11);
    ctx.fill();
    ctx.restore();
  }

  /** One half of the move: a stick, or a key, that goes the way it should. `state` 0 waits, 1 now, 2 done. */
  private step(ctx: CanvasRenderingContext2D, x: number, y: number, way: number, label: string, state: 0 | 1 | 2, time: number): void {
    const color = state === 2 ? '#2ecf8d' : state === 1 ? (way < 0 ? '#63f4b0' : '#ff86d0') : '#93a8a0';
    const push = state === 1 ? 0.5 + 0.5 * Math.sin(time * 16) : state === 2 ? 1 : 0.25;
    ctx.save();
    ctx.translate(x, y);
    if (state === 1) {
      const s = 1.06 + push * 0.05;
      ctx.scale(s, s);
    }
    ctx.lineWidth = 3;
    ctx.strokeStyle = color;
    ctx.fillStyle = '#122943';
    ctx.textAlign = 'center';
    if (input.device === 'kb') {
      const dy = state === 1 ? push * 4 : 0;
      ctx.beginPath();
      rrect(ctx, -17, -22 + dy, 34, 32, 7);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = color;
      ctx.font = `900 21px ${WORLD_FONT}`;
      ctx.fillText(input.glyph(way < 0 ? 'land' : 'catch'), 0, 1 + dy);
    } else {
      ctx.beginPath();
      ctx.arc(0, -6, 21, 0, TWO_PI);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, -6 + way * push * 15, 12, 0, TWO_PI);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.beginPath();
      ctx.arc(-3.5, -10 + way * push * 15, 3, 0, TWO_PI);
      ctx.fill();
    }
    ctx.fillStyle = state === 0 ? '#9aafc9' : color;
    ctx.font = `900 ${state === 1 ? 24 : 21}px ${WORLD_FONT}`;
    ctx.fillText(label, 0, 35);
    ctx.restore();
  }

  /** On the line: the way he would fly if he let go now. It turns to gold when now is the time. */
  flight(ctx: CanvasRenderingContext2D, sim: GameSimulation): void {
    const p = sim.player;
    if (sim.mode !== 'playing' || !p.grappleActive || p.hooked || sim.race || Math.hypot(p.vx, p.vy) < 190) return;
    const good = foresee(sim, GRAVITY * 0.7), n = p.pumps;
    for (let i = 0; i < DOTS; i++) {
      const y = arcY[i], x = arcX[i];
      if (x < SHAFT_L + 8 || x > SHAFT_R - 8) break;
      // They run along it, so that it is a direction and not a fence.
      const run = (i + sim.time * 7) % 3 < 1 ? 1.35 : 1;
      const r = (good ? 6 : 4) * run * (1 - i * 0.035);
      ctx.globalAlpha = (good ? 1 : 0.55) * (1 - i / (DOTS + 1));
      if (good && run > 1) drawGlow(ctx, '#ffb52e', x, y, r * 4, 0.8);
      ctx.fillStyle = 'rgba(4,12,14,.8)';
      ctx.beginPath();
      ctx.arc(x, y, r + 1.8, 0, TWO_PI);
      ctx.fill();
      ctx.fillStyle = good ? '#ffe28a' : '#c9ffe6';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TWO_PI);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    if (!n) return;
    // The pushes so far, as beads at the hook.
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (i - (n - 1) / 2) * 0.5;
      drawGlow(ctx, good ? '#ffd76a' : GREEN, p.grappleX + Math.cos(a) * 24, p.grappleY + Math.sin(a) * 24, 11, 0.9);
    }
  }

  /** Where the line would hold if it was thrown now. */
  anchor(ctx: CanvasRenderingContext2D, sim: GameSimulation): void {
    const p = sim.player;
    if (sim.mode !== 'playing' || p.onGround || p.grappleActive || p.cling > 0 || !findAnchor(sim)) return;
    const { x, y } = aimPoint;
    const pulse = 0.5 + 0.5 * Math.sin(sim.time * 7);
    drawGlow(ctx, GREEN, x, y, 20 + pulse * 5, 0.42);
    ctx.lineCap = 'round';
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = 'rgba(169,255,216,0.85)';
    ctx.beginPath();
    for (let i = 0; i < 3; i++) {
      const a = sim.time * 1.8 + (i / 3) * TWO_PI;
      ctx.moveTo(x + Math.cos(a) * 9, y + Math.sin(a) * 9);
      ctx.arc(x, y, 9, a, a + 1.25);
    }
    ctx.stroke();
    ctx.lineCap = 'butt';
  }

  /** The question that is being asked, over his head: the key for it and its name. */
  exam(ctx: CanvasRenderingContext2D, sim: GameSimulation): void {
    const b = sim.activeBoss, p = sim.player;
    if (sim.mode !== 'playing' || b?.move !== 'exam' || b.actionState !== 'attack' || !b.step) return;
    const q = EXAM[b.step - 1];
    if (b.age - q.at < 2.4) this.sign(ctx, q.act, moveById(q.move).name, Math.max(SHAFT_L + 96, Math.min(SHAFT_R - 96, p.x)), Math.max(CEIL_SPIKE_H + 44, p.y - 74), sim.time, '#ff8ea0');
  }

  private sign(ctx: CanvasRenderingContext2D, act: Act, text: string, x: number, y: number, t: number, color: string): void {
    const size = 44;
    ctx.font = `900 24px ${WORLD_FONT}`;
    const wide = actWidth(ctx, act, size) + 12 + ctx.measureText(text).width, x0 = x - wide / 2;
    ctx.fillStyle = 'rgba(6,14,18,.86)';
    ctx.beginPath();
    ctx.roundRect(x0 - 14, y - 30, wide + 28, 60, 14);
    ctx.fill();
    drawAct(ctx, act, x0, y, size, t, true, color);
    ctx.fillStyle = '#eaf2ff';
    ctx.font = `900 24px ${WORLD_FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x0 + actWidth(ctx, act, size) + 12, y + 1);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
  }

  /** Handholds along the underside, and what to do with them for whoever stands under the first one. */
  rails(ctx: CanvasRenderingContext2D, sim: GameSimulation): void {
    if (!sim.side) return;
    const p = sim.player;
    for (const pl of sim.platforms) {
      if (!pl.rail || pl.x > W + 60 || pl.x + pl.w < -60) continue;
      const y = pl.y + pl.h;
      for (let x = pl.x + 26; x < pl.x + pl.w - 14; x += 46) {
        // Old climbing irons, worn bright in the middle.
        ctx.lineCap = 'round';
        ctx.strokeStyle = '#0c1116';
        ctx.lineWidth = 9;
        ctx.beginPath();
        ctx.moveTo(x - 11, y - 3);
        ctx.quadraticCurveTo(x - 11, y + 10, x, y + 10);
        ctx.quadraticCurveTo(x + 11, y + 10, x + 11, y - 3);
        ctx.stroke();
        ctx.strokeStyle = Math.abs(x - p.x) < 30 && p.cling > 0 ? '#c9dcff' : '#7f93a8';
        ctx.lineWidth = 5;
        ctx.stroke();
      }
      ctx.lineCap = 'butt';
      const away = p.x - pl.x;
      if (sim.mode !== 'playing' || p.cling > 0 || away < -190 || away > 90) continue;
      this.sign(ctx, { key: 'jump', how: 'hold', way: null }, tr`Håll i dig`, pl.x + 44, pl.y - 40, sim.time, '#8fb4ff');
    }
  }

  /** Marks the head of a boss that is worn out: now is the time to land on it. */
  core(ctx: CanvasRenderingContext2D, b: BossEntity, time: number): void {
    const col = YELLOW;
    const y = b.y - b.r - 4;
    const pulse = 0.5 + 0.5 * Math.sin(time * 14);
    drawGlow(ctx, col, b.x, y, 34 + pulse * 10, 0.55 + pulse * 0.25);
    ctx.strokeStyle = col;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 4;
    // Arrows falling towards the dome say what to do with it.
    for (let i = 0; i < 2; i++) {
      const k = (time * 2.2 + i * 0.5) % 1;
      const ay = y - 50 + k * 22;
      ctx.globalAlpha = Math.sin(k * Math.PI);
      ctx.beginPath();
      ctx.moveTo(b.x - 11, ay - 6);
      ctx.lineTo(b.x, ay + 3);
      ctx.lineTo(b.x + 11, ay - 6);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.lineCap = 'butt';
  }

  /** Points out the thing the coach is talking about. */
  coachMarks(ctx: CanvasRenderingContext2D, sim: GameSimulation): void {
    const step = coach.activeStep;
    if (sim.mode !== 'playing' || !step) return;
    const seen = (o: { y: number }) => o.y > 50 && o.y < H - 40;
    switch (step) {
      case 'tut_lab_move_jump':
      case 'tut_lab_fire_recoil': {
        const e = sim.enemies.find((o) => !o.dead && seen(o));
        if (!e) return;
        if (step === 'tut_lab_move_jump') this.pointAt(ctx, sim.time, e.x, e.y, tr`Hoppa på mig: ${input.glyph('jump')}`, GREEN);
        else this.pointAt(ctx, sim.time, e.x, e.y, tr`Skjut: ${input.glyph('fire')}`, '#fb923c');
        return;
      }
      case 'tut_chest_wood': {
        const c = sim.worldProps.find((o) => !o.broken && !o.opened && o.type === 'chest_wood' && seen(o));
        if (c) this.pointAt(ctx, sim.time, c.x, c.y, tr`Öppna kistan`, YELLOW);
        return;
      }
      case 'tut_key_pickup': {
        const k = sim.pickups.find((o) => o.kind === 'key' && seen(o));
        if (k) this.pointAt(ctx, sim.time, k.x, k.y, tr`Ta nyckeln`, YELLOW);
        return;
      }
      case 'tut_chest_locked': {
        const c = sim.worldProps.find((o) => !o.broken && !o.opened && (o.type === 'chest_gold' || o.type === 'chest_cyber') && seen(o));
        if (c) this.pointAt(ctx, sim.time, c.x, c.y, rpg.keys > 0 ? tr`Öppna kistan` : tr`Kräver en nyckel`, c.type === 'chest_cyber' ? CYAN : YELLOW);
        return;
      }
      case 'tut_shaft_beetle': {
        const e = sim.enemies.find((o) => !o.dead && o.type === 'beetle' && seen(o));
        if (e) this.pointAt(ctx, sim.time, e.x, e.y, tr`Vält den med ett markslag`, '#ffbe3b');
        return;
      }
      case 'tut_shaft_secret': {
        const s = sim.secrets.find((o) => !o.crackedOpen && seen(o));
        if (s) this.pointAt(ctx, sim.time, s.side === 'L' ? SHAFT_L + 16 : SHAFT_R - 16, s.y + s.h / 2, tr`Lönnrum, dasha med ${input.glyph('dash')}`, GREEN);
      }
    }
  }

  private pointAt(ctx: CanvasRenderingContext2D, t: number, x: number, y: number, label: string, color: string): void {
    drawGlow(ctx, color, x, y, 62, 0.42);
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(x, y, 36 + Math.sin(t * 5) * 3, 0, TWO_PI);
    ctx.stroke();

    const ay = y - 46 + Math.sin(t * 6) * 5;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x, ay + 10);
    ctx.lineTo(x - 10, ay - 3);
    ctx.lineTo(x + 10, ay - 3);
    ctx.fill();

    ctx.font = `800 21px ${WORLD_FONT}`;
    ctx.textAlign = 'center';
    const w = ctx.measureText(label).width + 28;
    const lx = Math.max(SHAFT_L + w / 2 + 8, Math.min(SHAFT_R - w / 2 - 8, x));
    ctx.fillStyle = 'rgba(6,11,15,0.94)';
    rrect(ctx, lx - w / 2, ay - 37, w, 32, 5);
    ctx.fill();
    ctx.fillStyle = color;
    ctx.fillRect(lx - w / 2 + 4, ay - 6.5, w - 8, 2);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(label, lx, ay - 14);
  }

  /** The sight, with the plasma that is left as an arc around it. */
  reticle(ctx: CanvasRenderingContext2D, sim: GameSimulation, rx: number, ry: number): void {
    if (sim.mode !== 'playing') return;
    const mouse = input.device === 'kb' && input.mouseActive;
    if (!mouse && !(input.device !== 'kb' && input.hasManualAim)) return;
    const p = sim.player;
    const cx = mouse ? input.mouseCanvasX : rx + Math.cos(p.aimAngle) * 125;
    const cy = mouse ? input.mouseCanvasY : ry + Math.sin(p.aimAngle) * 125;
    const r = 13 + p.weaponRecoil * 9;
    const plasma = Math.max(0, Math.min(1, rpg.plasma / rpg.maxPlasma));

    // Dark under-stroke keeps it visible on bright ground.
    for (const [w, dark] of [[4.6, true], [2.2, false]] as const) {
      ctx.lineWidth = w;
      ctx.strokeStyle = dark ? 'rgba(3,6,9,0.6)' : rpg.feverTimer > 0 ? YELLOW : GREEN;
      ctx.beginPath();
      ctx.arc(cx, cy, r + 5, -Math.PI / 2, -Math.PI / 2 + plasma * TWO_PI);
      ctx.stroke();
      if (!dark) ctx.strokeStyle = '#ffffff';
      ctx.beginPath();
      for (let i = 0; i < 4; i++) {
        const c = i % 2 ? 0 : i === 0 ? 1 : -1;
        const s = i % 2 ? (i === 1 ? 1 : -1) : 0;
        ctx.moveTo(cx + c * (r - 7), cy + s * (r - 7));
        ctx.lineTo(cx + c * (r + 1), cy + s * (r + 1));
      }
      ctx.stroke();
    }
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(cx, cy, 2, 0, TWO_PI);
    ctx.fill();
  }
}
