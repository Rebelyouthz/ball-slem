import { H, SHAFT_L, SHAFT_R } from '../../core/Constants';
import type { GameSimulation } from '../../game/GameSimulation';
import { input } from '../../input/InputManager';
import { rpg } from '../../rpg/Progression';
import { coach } from '../../ui/TutorialCoach';
import { GRADES, SPOT_ON, timeToHit } from '../../game/Timing';
import type { BossEntity } from '../../world/Entities';
import { drawGlow } from '../GlowSprites';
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
      drawSign(ctx, 'Krossbar', '#dbe3ff', pl.x + pl.w / 2, pl.y - 10, 16);
    }
  }

  /**
   * Brackets that close on the clock, not on the distance: when they meet it is time to press. Orange
   * while a press is perfect, pink in the last moment where it is spot on.
   */
  stomp(ctx: CanvasRenderingContext2D, sim: GameSimulation, e: { x: number; y: number; r: number }, rx: number, ry: number, shell: 'none' | 'hard' | 'open' = 'none'): void {
    const p = sim.player;
    if (p.vy <= 55 || ry >= e.y || Math.abs(rx - e.x) >= e.r + 48) return;
    const left = timeToHit(e.y - e.r * 0.4 - ry - p.r, p.vy);
    if (left > 0.42) return;
    const near = 1 - left / 0.42;
    const hard = shell === 'hard' && !p.meteorSlamActive;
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
    if (hard || shell === 'open') drawSign(ctx, hard ? 'Pansar' : 'Krossa', hard ? '#ffc2cb' : '#a9ffd8', e.x, e.y - 44, 17);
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
        if (step === 'tut_lab_move_jump') this.pointAt(ctx, sim.time, e.x, e.y, `Hoppa på mig: ${input.glyph('jump')}`, GREEN);
        else this.pointAt(ctx, sim.time, e.x, e.y, `Skjut: ${input.glyph('fire')}`, '#fb923c');
        return;
      }
      case 'tut_chest_wood': {
        const c = sim.worldProps.find((o) => !o.broken && !o.opened && o.type === 'chest_wood' && seen(o));
        if (c) this.pointAt(ctx, sim.time, c.x, c.y, 'Öppna kistan', YELLOW);
        return;
      }
      case 'tut_key_pickup': {
        const k = sim.pickups.find((o) => o.kind === 'key' && seen(o));
        if (k) this.pointAt(ctx, sim.time, k.x, k.y, 'Ta nyckeln', YELLOW);
        return;
      }
      case 'tut_chest_locked': {
        const c = sim.worldProps.find((o) => !o.broken && !o.opened && (o.type === 'chest_gold' || o.type === 'chest_cyber') && seen(o));
        if (c) this.pointAt(ctx, sim.time, c.x, c.y, rpg.keys > 0 ? 'Öppna kistan' : 'Kräver en nyckel', c.type === 'chest_cyber' ? CYAN : YELLOW);
        return;
      }
      case 'tut_shaft_beetle': {
        const e = sim.enemies.find((o) => !o.dead && o.type === 'beetle' && seen(o));
        if (e) this.pointAt(ctx, sim.time, e.x, e.y, `Vält den med ${input.glyph('slam')}`, '#ffbe3b');
        return;
      }
      case 'tut_shaft_secret': {
        const s = sim.secrets.find((o) => !o.crackedOpen && seen(o));
        if (s) this.pointAt(ctx, sim.time, s.side === 'L' ? SHAFT_L + 16 : SHAFT_R - 16, s.y + s.h / 2, `Lönnrum, dasha med ${input.glyph('dash')}`, GREEN);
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
