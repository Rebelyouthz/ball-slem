import { SHAFT_L, SHAFT_R } from '../core/Constants';
import type { TrickDef } from '../game/Tricks';
import { ComputedSlimewareStats, slimeware } from '../slimeware/SlimewareSystem';
import { rgba } from '../rendering/GlowSprites';
import {
  drawCore,
  drawCrest,
  drawMembrane,
  drawMirrorShield,
  drawOptic,
  drawSawBlade,
  drawThrusters,
  drawWeapon,
  drawWetware,
} from '../rendering/SlimeGear';
import { FaceColors, Mood, VexFace } from '../rendering/vex/Face';
import { IdleLife } from '../rendering/vex/Idle';
import { VexPose } from '../rendering/vex/Pose';
import { FEAR_LINE, pickMood } from '../rendering/vex/pickMood';
import { TAU } from '../rendering/vex/shared';

/**
 * Vex: a soft body of sprung contour nodes, painted as translucent gel with whatever cyberware
 * is equipped. The same painter draws the shaft, the title screen and the paper doll.
 */
const NODES = 20;
const COS = Float32Array.from({ length: NODES }, (_, i) => Math.cos((i / NODES) * Math.PI * 2));
const SIN = Float32Array.from({ length: NODES }, (_, i) => Math.sin((i / NODES) * Math.PI * 2));

interface GelPalette {
  hi: string;
  mid: string;
  deep: string;
  outline: string;
  rim: string;
}

/** Every playable species has its own gel. Missing species fall back to the original green. */
const SPECIES_GEL: Record<string, GelPalette> = {
  vex01: { hi: '#34d399', mid: '#059669', deep: '#064e3b', outline: '#021c15', rim: '#6ee7b7' },
  obsidian: { hi: '#8d93f5', mid: '#454aa8', deep: '#1c1d4c', outline: '#0a0a20', rim: '#c3c8ff' },
  volt9: { hi: '#5ce6f7', mid: '#0b8fae', deep: '#0b3f55', outline: '#03161f', rim: '#b2f5ff' },
  myco: { hi: '#b6e34a', mid: '#5c8f10', deep: '#2b470a', outline: '#0f1a03', rim: '#dcf79a' },
  chronozero: { hi: '#ffd166', mid: '#c27a12', deep: '#5c3208', outline: '#1f0f02', rim: '#ffe9ad' },
};

export interface SlimeRenderState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  facing: number;
  squishX: number;
  squishY: number;
  trick: TrickDef | null;
  /** 0..1 through the trick. */
  trickT: number;
  /** 1 or -1, the way the trick turns. */
  trickDir: number;
  /** 0..1, how well the dive is flowing. */
  flow: number;
  evolutionTier: number; // 0 (naked starter) .. 4 (apex cyber-slime!)
  pistolMk?: number;     // 1..5 starter pistol upgrade visual!
  skillGlow?: number;    // 0 (no glow) .. 1 (blazing combo / fever skill aura!)
  wallStick: number;
  onGround: boolean;
  hurtAnim: number;
  invulnTimer: number;
  aimAngle: number;
  weaponRecoil: number;
  dashTimer: number;
  meteorSlamActive: boolean;
  chronoFieldTimer: number;
  feverActive: boolean;
  combo: number;
  /** A feeling that something just caused. Null when nothing did. */
  mood: Mood | null;
  /** 0..1 */
  hp: number;
  firing: boolean;
  /** Standing in something nasty. */
  sick: boolean;
  nucleusX: number;
  nucleusY: number;
  grappleActive: boolean;
  grappleX: number;
  grappleY: number;
  katamariStacks: number;
  mirrorShieldReady: boolean;
  nearestEnemyX: number | null;
  nearestEnemyY: number | null;
  species?: string;
}

export class SoftBodySlimeRenderer {
  private radOffset = new Float32Array(NODES);
  private radVel = new Float32Array(NODES);
  private px = new Float32Array(NODES);
  private py = new Float32Array(NODES);
  readonly face = new VexFace();
  readonly pose = new VexPose();
  readonly idle = new IdleLife();

  constructor() {
    if (typeof matchMedia === 'function') this.idle.enabled = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  private faceColors: FaceColors = { skin: '', outline: '', iris: '', irisRight: '', rim: '' };

  updateMembrane(dt: number, s: SlimeRenderState): void {
    this.live(dt, s);
    const speed = Math.hypot(s.vx, s.vy);
    const moveAng = Math.atan2(s.vy, s.vx);
    const wobble = 0.6 + Math.min(1, speed / 400) * 0.9;
    const phase = performance.now() * 0.006;
    const turned = this.pose.angle;
    for (let i = 0; i < NODES; i++) {
      const a = (i / NODES) * Math.PI * 2;
      const cos = COS[i];
      const sin = SIN[i];
      let target = Math.cos(a + turned - moveAng) * Math.min(5.2, speed * 0.0062) * (1 - this.pose.strength);
      target += this.pose.outline(a, s.vx, s.vy);
      if (s.onGround && !s.trick) {
        // Resting gel: flat underneath, bulging just above the floor, narrower on top.
        if (sin > 0.85) target += (0.87 / sin - 1) * s.r;
        else if (sin > 0.7) target -= 0.2;
        else if (sin > 0.2) target += 2.1;
        else if (sin < -0.5) target -= 0.9;
      }
      if (s.wallStick === -1 && cos < -0.55) target -= 5.2;
      if (s.wallStick === 1 && cos > 0.55) target -= 5.2;
      target += Math.sin(a * 3 + phase) * wobble;

      const force = (target - this.radOffset[i]) * 205 - this.radVel[i] * 14;
      this.radVel[i] += force * dt;
      this.radOffset[i] += this.radVel[i] * dt;
    }
  }

  /** Feelings, idle habits and the way the body is held. */
  private live(dt: number, s: SlimeRenderState): void {
    const { idle, face, pose } = this;
    const threat = s.nearestEnemyX !== null && s.nearestEnemyY !== null;
    const resting =
      s.onGround &&
      Math.abs(s.vx) < 22 &&
      s.hurtAnim <= 0 &&
      !s.mood &&
      !s.trick &&
      !s.firing &&
      !s.sick &&
      s.y > FEAR_LINE &&
      (!threat || Math.hypot(s.nearestEnemyX! - s.x, s.nearestEnemyY! - s.y) > 175);
    idle.update(dt, resting);
    pose.update(dt, s, idle.sway);

    let gx = s.facing * 0.72 + s.vx * 0.0011;
    let gy = s.vy * 0.0011;
    if (s.y < FEAR_LINE) gy = -1;
    else if (s.grappleActive) {
      gx = (s.grappleX - s.x) * 0.012;
      gy = (s.grappleY - s.y) * 0.012;
    } else if (idle.looks) {
      gx = idle.gazeX;
      gy = idle.gazeY;
    } else if (threat) {
      gx = (s.nearestEnemyX! - s.x) * 0.0075;
      gy = (s.nearestEnemyY! - s.y) * 0.0085;
    }
    face.update(dt, pickMood(s, idle.mood), gx, gy, s.hurtAnim > 0 || s.trick ? 2.4 : 1);
  }

  impulseAll(amount: number): void {
    for (let i = 0; i < NODES; i++) {
      this.radVel[i] += (i % 2 === 0 ? 1 : -0.7) * amount;
    }
  }

  drawSlimeBody(
    ctx: CanvasRenderingContext2D,
    s: SlimeRenderState,
    sw: ComputedSlimewareStats,
    time: number,
    isClone = false
  ): void {
    const gel = SPECIES_GEL[s.species ?? 'vex01'] ?? SPECIES_GEL.vex01;
    if (!isClone && s.grappleActive) this.drawLine(ctx, s, gel, time);

    // 2. Laser sight of the smart optics
    if (!isClone && sw.hasLaserSight && s.hurtAnim <= 0) {
      ctx.save();
      ctx.strokeStyle = 'rgba(56, 232, 255, 0.36)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([6, 6]);
      ctx.lineDashOffset = -time * 65;
      ctx.beginPath();
      ctx.moveTo(s.x, s.y);
      ctx.lineTo(s.x + Math.cos(s.aimAngle) * 310, s.y + Math.sin(s.aimAngle) * 310);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // 3. Smart-Grip IK Wall Tendrils when close to walls
    if (sw.hasIceGrip && (s.x - SHAFT_L < 60 || SHAFT_R - s.x < 60)) {
      ctx.save();
      ctx.strokeStyle = '#059669';
      ctx.lineWidth = 3;
      for (let i = -1; i <= 1; i++) {
        const wy = s.y + i * 15 + Math.sin(time * 8 + i) * 3.5;
        const wx = s.x - SHAFT_L < 60 ? SHAFT_L : SHAFT_R;
        ctx.beginPath();
        ctx.moveTo(s.x, s.y + i * 5);
        ctx.quadraticCurveTo((s.x + wx) * 0.5, wy + 5, wx, wy);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 4. Orbital Saw-Drones & Katamari Scrap Ring
    if (sw.weaponKind === 'saw') {
      const bladeCount = isClone ? 2 : 3;
      for (let i = 0; i < bladeCount; i++) {
        const a = time * 6.5 + (i / bladeCount) * Math.PI * 2;
        drawSawBlade(ctx, s.x + Math.cos(a) * (s.r + 20), s.y + Math.sin(a) * (s.r + 20), 9, time * 18, '#2ef79f');
      }
    }

    if (!isClone && s.katamariStacks > 0) {
      for (let i = 0; i < s.katamariStacks; i++) {
        const a = -time * 4.2 + (i / s.katamariStacks) * Math.PI * 2;
        const rx = s.x + Math.cos(a) * (s.r + 13);
        const ry = s.y + Math.sin(a) * (s.r + 13);
        ctx.save();
        ctx.translate(rx, ry);
        ctx.rotate(a * 2);
        ctx.fillStyle = i % 2 === 0 ? '#fbbf24' : '#94a3b8';
        ctx.fillRect(-5, -4, 10, 8);
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(-5, -4, 10, 8);
        ctx.restore();
      }
    }

    // 5. Charged mirror shield
    if (!isClone && sw.hasMirrorShield && s.mirrorShieldReady) {
      ctx.save();
      ctx.translate(s.x, s.y);
      drawMirrorShield(ctx, s.r, '#e879f9', time);
      ctx.restore();
    }

    // 6. Crisp Aerodynamic Mach-Cone during Dash or Meteor Dive
    if (!isClone && (s.dashTimer > 0 || s.meteorSlamActive)) {
      const ang = s.meteorSlamActive ? Math.PI * 0.5 : Math.atan2(s.vy, s.vx);
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(ang);
      ctx.strokeStyle = s.meteorSlamActive ? 'rgba(129,140,248,0.65)' : 'rgba(56,232,255,0.62)';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(s.r + 6, 0);
      ctx.lineTo(-s.r - 18, -20);
      ctx.moveTo(s.r + 6, 0);
      ctx.lineTo(-s.r - 18, 20);
      ctx.stroke();
      ctx.restore();
    }

    // 7. Dynamic Performance Skill-Glow & Combo Bio-Lightning ("om man kör bra som fan"!)
    //    0% glow during normal play; gradually ignites an outer power-aura behind Vex's dark outline at high Combos / Fever!
    const skillGlow = Math.max(0, Math.min(1, s.skillGlow ?? (s.feverActive ? 1 : s.combo >= 4 ? (s.combo - 3) / 12 : 0)));
    if (!isClone && skillGlow > 0.02) {
      const auraCol =
        s.combo >= 14 || s.feverActive
          ? '251, 191, 36'
          : s.combo >= 9
          ? '56, 232, 255'
          : '46, 247, 159';
      const pulse = 0.88 + 0.12 * Math.sin(time * 14);
      const outerR = s.r + 10 + skillGlow * 18 * pulse;
      ctx.save();
      const ag = ctx.createRadialGradient(s.x, s.y, s.r * 0.82, s.x, s.y, outerR);
      ag.addColorStop(0, `rgba(${auraCol}, ${(0.34 * skillGlow).toFixed(3)})`);
      ag.addColorStop(0.55, `rgba(${auraCol}, ${(0.16 * skillGlow).toFixed(3)})`);
      ag.addColorStop(1, `rgba(${auraCol}, 0)`);
      ctx.fillStyle = ag;
      ctx.beginPath();
      ctx.arc(s.x, s.y, outerR, 0, Math.PI * 2);
      ctx.fill();

      // Rising plasma sparks outside Vex when popping off!
      const sparkCount = Math.floor(2 + skillGlow * 4);
      for (let m = 0; m < sparkCount; m++) {
        const ma = time * 4.2 + (m / sparkCount) * Math.PI * 2;
        const mr = s.r + 7 + ((time * 28 + m * 11) % (6 + skillGlow * 11));
        ctx.fillStyle = s.combo >= 14 || s.feverActive ? '#fde047' : '#6ee7b7';
        ctx.globalAlpha = 0.55 * skillGlow;
        ctx.beginPath();
        ctx.arc(s.x + Math.cos(ma) * mr, s.y + Math.sin(ma) * mr - 2, 1.8 + skillGlow * 1.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    if (!isClone && (s.combo >= 6 || s.feverActive)) {
      const arcColor = s.combo >= 15 ? '#e879f9' : s.combo >= 10 || s.feverActive ? '#f59e0b' : '#38bdf8';
      const arcCount = s.combo >= 15 ? 4 : 2;
      ctx.save();
      ctx.strokeStyle = arcColor;
      ctx.lineWidth = 1.8;
      for (let a = 0; a < arcCount; a++) {
        const baseA = time * 5.5 + (a / arcCount) * Math.PI * 2;
        ctx.beginPath();
        for (let seg = 0; seg <= 4; seg++) {
          const sa = baseA + seg * 0.22;
          const jit = Math.sin(time * 36 + a * 7 + seg * 13) * 3.5;
          const rr = s.r + 6 + jit;
          const px = s.x + Math.cos(sa) * rr;
          const py = s.y + Math.sin(sa) * rr;
          if (seg === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
      }
      ctx.restore();
    }

    // ---------------------------------------------------------------- Body
    const { pose, idle, face } = this;
    ctx.save();
    if (isClone) ctx.globalAlpha = 0.78;
    else if (s.invulnTimer > 0 && Math.floor(time * 22) % 2 === 0 && s.hurtAnim <= 0) ctx.globalAlpha = 0.58;

    ctx.translate(s.x, s.y);
    if (isClone) ctx.scale(0.78, 0.78);

    // Thruster exhaust when dashing
    if (s.dashTimer > 0 || s.meteorSlamActive) {
      const plumeAng = s.meteorSlamActive ? -Math.PI / 2 : Math.atan2(-s.vy, -s.vx);
      ctx.save();
      ctx.rotate(plumeAng);
      const pg = ctx.createLinearGradient(s.r * 0.5, 0, s.r + 34, 0);
      pg.addColorStop(0, s.meteorSlamActive ? '#818cf8' : '#38bdf8');
      pg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = pg;
      ctx.beginPath();
      ctx.moveTo(s.r * 0.5, -10);
      ctx.lineTo(s.r + 36 + Math.sin(time * 48) * 7, 0);
      ctx.lineTo(s.r * 0.5, 10);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    if (!isClone) pose.bands(ctx, s.r, false);

    ctx.save();
    // The floor stays put while the top leans, and an idle stretch grows upwards from the floor.
    const tall = 1 + idle.stretch;
    if (pose.shear !== 0) ctx.transform(1, 0, -pose.shear, 1, pose.shear * s.r, 0);
    if (tall !== 1) ctx.translate(0, s.r * (1 - tall) * 0.9);
    ctx.scale(s.squishX / Math.sqrt(tall), s.squishY * tall);
    ctx.rotate(pose.angle);

    const evo = Math.max(0, Math.min(4, s.evolutionTier || 0));
    const coreImp = slimeware.getEquipped('core');
    const wpnImp = slimeware.getEquipped('weapon');

    let cHi = gel.hi;
    let cMid = gel.mid;
    let cDeep = gel.deep;
    let cOutline = gel.outline;
    let cRimIn = gel.rim;

    if (s.hurtAnim > 0) {
      cHi = '#fb7185'; cMid = '#be123c'; cDeep = '#4c0519'; cOutline = '#1f020a'; cRimIn = '#fda4af';
    } else if (s.meteorSlamActive) {
      cHi = '#818cf8'; cMid = '#4338ca'; cDeep = '#1e1b4b'; cOutline = '#0f0d26'; cRimIn = '#c7d2fe';
    } else if (s.feverActive) {
      cHi = '#fbbf24'; cOutline = '#1c1302'; cRimIn = '#fde047';
    } else if (sw.overclockPct > 0) {
      cHi = '#e879f9'; cDeep = '#2e1065'; cOutline = '#14052b'; cRimIn = '#f0abfc';
    }

    const thrImp = slimeware.getEquipped('thrusters');
    const memImp = slimeware.getEquipped('membrane');
    const optImp = slimeware.getEquipped('optics');
    const sideways = Math.cos(pose.twist);
    const upright = Math.cos(pose.tumble);
    ctx.save();
    if (pose.twist !== 0 || pose.tumble !== 0) ctx.scale(keepWide(sideways), keepWide(upright));
    if (evo >= 2 || thrImp.id !== 'thr_naked') {
      const burn = s.dashTimer > 0 || s.meteorSlamActive ? 1 : s.onGround ? 0 : 0.6;
      drawThrusters(ctx, thrImp, s.r, evo, burn, time);
    }
    if (evo >= 3) drawCrest(ctx, s.r, evo, coreImp.color);
    ctx.restore();

    // The outline turns with the body, but it is lit in place: the light does not spin along.
    const px = this.px;
    const py = this.py;
    for (let i = 0; i < NODES; i++) {
      const rad = s.r + 1.5 + this.radOffset[i];
      px[i] = COS[i] * rad;
      py[i] = SIN[i] * rad;
    }

    const traceMembranePath = () => {
      ctx.beginPath();
      for (let i = 0; i < NODES; i++) {
        const n = (i + 1) % NODES;
        const mx = (px[i] + px[n]) * 0.5;
        const my = (py[i] + py[n]) * 0.5;
        if (i === 0) ctx.moveTo(mx, my);
        else ctx.quadraticCurveTo(px[i], py[i], mx, my);
      }
      // Close through the first corner too, otherwise the right side of the body is cut flat.
      ctx.quadraticCurveTo(px[0], py[0], (px[0] + px[1]) * 0.5, (py[0] + py[1]) * 0.5);
      ctx.closePath();
    };

    // Gel, lit from the top left: dark towards the skin, with light gathering at the far side.
    const r = s.r;
    traceMembranePath();
    ctx.save();
    ctx.rotate(-pose.angle);
    const base = ctx.createRadialGradient(0, r * 0.1, r * 0.1, 0, 0, r + 4);
    base.addColorStop(0, cMid);
    base.addColorStop(0.62, cMid);
    base.addColorStop(1, cDeep);
    ctx.save();
    ctx.globalAlpha *= 0.94;
    ctx.fillStyle = base;
    ctx.fill();
    ctx.restore();
    const through = ctx.createRadialGradient(r * 0.28, r * 0.72, 0, r * 0.2, r * 0.5, r * 0.95);
    through.addColorStop(0, rgba(cHi, 0.95));
    through.addColorStop(0.5, rgba(cHi, 0.34));
    through.addColorStop(1, rgba(cHi, 0));
    ctx.fillStyle = through;
    ctx.fill();
    const top = ctx.createRadialGradient(-r * 0.4, -r * 0.62, 0, -r * 0.3, -r * 0.45, r * 0.9);
    top.addColorStop(0, rgba(cRimIn, 0.6));
    top.addColorStop(1, rgba(cRimIn, 0));
    ctx.fillStyle = top;
    ctx.fill();

    // Air bubbles drifting up through the gel.
    for (let b = 0; b < 4; b++) {
      const p = (time * (0.11 + b * 0.022) + b * 0.29) % 1;
      const bx = Math.sin(b * 2.6 + p * 4) * r * 0.58;
      const by = r * (0.66 - p * 1.3);
      ctx.fillStyle = rgba(cRimIn, 0.42 * Math.sin(p * Math.PI));
      ctx.beginPath();
      ctx.arc(bx, by, 0.8 + (b % 3) * 0.45, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // ★ STAGE 2+ EVOLUTION: INTERNAL BIOLUMINESCENT NEURAL VEINS ★
    if (evo >= 2) {
      ctx.save();
      ctx.strokeStyle = evo >= 4 ? 'rgba(253,224,71,0.34)' : 'rgba(56,232,255,0.28)';
      ctx.lineWidth = 1.2;
      for (let v = 0; v < evo + 1; v++) {
        const va = (v / (evo + 1)) * Math.PI * 2 + time * 0.8;
        ctx.beginPath();
        ctx.moveTo(0, 2);
        ctx.quadraticCurveTo(
          Math.cos(va + 0.4) * s.r * 0.48,
          Math.sin(va + 0.4) * s.r * 0.48,
          Math.cos(va) * s.r * 0.78,
          Math.sin(va) * s.r * 0.78
        );
        ctx.stroke();
      }
      ctx.restore();
    }

    if (memImp.id !== 'mem_naked') drawMembrane(ctx, memImp, r, time);
    if (sw.wetwareKind !== 'none') drawWetware(ctx, sw.wetwareKind, r, time);

    ctx.save();
    // It floats inside the gel, so it circles the middle when the body turns.
    ctx.translate(
      Math.sin(pose.twist - s.facing * 0.78) * r * 0.6 + s.nucleusX * 0.5,
      Math.sin(pose.tumble + 0.82) * r * 0.6 + s.nucleusY * 0.5
    );
    drawCore(ctx, coreImp, evo, time);
    ctx.restore();

    // The weapon turns around a point just below the eyes, and is never upside down.
    ctx.save();
    ctx.translate(0, 3);
    ctx.rotate(s.aimAngle - pose.angle);
    if (Math.cos(s.aimAngle) < 0) ctx.scale(1, -1);
    if (idle.twirl !== 0) ctx.rotate(-idle.twirl * TAU);
    drawWeapon(ctx, sw.weaponKind, wpnImp.color, s.pistolMk || 1, evo, s.weaponRecoil, time);
    ctx.restore();

    // Razor-Gel / Meteor Spikes on Membrane Rim
    if (sw.hasRazorGel || s.meteorSlamActive) {
      ctx.fillStyle = s.meteorSlamActive ? '#a5b4fc' : '#fb7185';
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + time * 6;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a - 0.15) * s.r, Math.sin(a - 0.15) * s.r);
        ctx.lineTo(Math.cos(a) * (s.r + 7.5), Math.sin(a) * (s.r + 7.5));
        ctx.lineTo(Math.cos(a + 0.15) * s.r, Math.sin(a + 0.15) * s.r);
        ctx.closePath();
        ctx.fill();
      }
    }

    // Skin: a dark selective outline, then a wet rim that is bright towards the light and
    // where light leaves the body on the other side.
    traceMembranePath();
    ctx.save();
    ctx.rotate(-pose.angle);
    ctx.lineWidth = 3.4;
    ctx.strokeStyle = cOutline;
    ctx.stroke();
    const rim = ctx.createLinearGradient(-r * 0.8, -r * 0.9, r * 0.8, r * 0.9);
    rim.addColorStop(0, cRimIn);
    rim.addColorStop(0.42, rgba(cHi, 0.5));
    rim.addColorStop(0.62, rgba(cHi, 0.4));
    rim.addColorStop(1, cRimIn);
    ctx.lineWidth = 1.3;
    ctx.strokeStyle = rim;
    ctx.stroke();

    // Wet highlights: a curved window reflection, a droplet and a soft bounce below.
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(255,255,255,0.82)';
    ctx.lineWidth = r * 0.17;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.7, Math.PI * 1.13, Math.PI * 1.38);
    ctx.stroke();
    ctx.lineWidth = r * 0.12;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.7, Math.PI * 1.47, Math.PI * 1.49);
    ctx.stroke();
    ctx.strokeStyle = rgba(cRimIn, 0.5);
    ctx.lineWidth = r * 0.07;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.76, Math.PI * 0.1, Math.PI * 0.3);
    ctx.stroke();
    ctx.restore();

    // The face travels around the body in a twist or a tumble and is gone while it is behind.
    if (sideways * upright > 0.06) {
      const c = this.faceColors;
      const wild = s.feverActive || s.combo >= 5 || (s.trick !== null && s.trick.tier >= 2);
      c.skin = cMid;
      c.outline = cOutline;
      c.iris = wild ? '#d97706' : cMid;
      c.irisRight = !wild && optImp.id !== 'opt_naked' ? optImp.color : c.iris;
      c.rim = cRimIn;
      ctx.save();
      ctx.translate(
        Math.sin(pose.twist) * r * 0.74 + s.nucleusX * 0.3,
        Math.sin(pose.tumble) * r * 0.74 + s.nucleusY * 0.3
      );
      if (pose.twist !== 0 || pose.tumble !== 0) ctx.scale(sideways, upright);
      face.draw(ctx, r, s.facing, c, evo >= 3 ? coreImp.color : null);
      if (optImp.id !== 'opt_naked' && face.value('pinch') < 0.45) drawOptic(ctx, optImp, r * 0.35, -5.2, time);
      ctx.restore();
    }
    ctx.restore(); // lean, squash and turn

    if (!isClone) {
      pose.bands(ctx, s.r, true);
      this.drawIdleThings(ctx, s, gel, tall, time);
    }
    ctx.restore(); // place in the world
  }

  /** The gel line: thin where it is stretched, thick where it holds on. */
  private drawLine(ctx: CanvasRenderingContext2D, s: SlimeRenderState, gel: GelPalette, time: number): void {
    const dx = s.grappleX - s.x;
    const dy = s.grappleY - s.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    const age = this.pose.lineAge;
    // It shoots out, whips, and then snaps tight.
    const reach = Math.min(1, age / 0.07);
    const whip = Math.exp(-age * 11) * 20;
    const thin = 1.2 + Math.max(0, 2.2 - len * 0.008);
    const steps = 12;
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.beginPath();
    for (let side = 1; side >= -1; side -= 2) {
      for (let k = 0; k <= steps; k++) {
        const t = ((side > 0 ? k : steps - k) / steps) * reach;
        const ends = (2 * t - 1) * (2 * t - 1);
        const w = (thin + ends * ends * 4.4) * side;
        const off = Math.sin(t * 13 - time * 40) * whip * Math.sin(t * Math.PI) + w;
        const px = s.x + dx * t + nx * off;
        const py = s.y + dy * t + ny * off;
        if (side > 0 && k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
    }
    ctx.closePath();
    ctx.strokeStyle = gel.outline;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = gel.hi;
    ctx.fill();
    ctx.strokeStyle = rgba(gel.rim, 0.9);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(s.x + nx * 0.6, s.y + ny * 0.6);
    ctx.lineTo(s.x + dx * reach + nx * 0.6, s.y + dy * reach + ny * 0.6);
    if (whip < 1) ctx.stroke();

    if (reach >= 1) {
      // Drops run down the line, and a splat holds it to the anchor.
      ctx.fillStyle = gel.rim;
      for (let i = 0; i < 2; i++) {
        const t = 1 - ((time * 1.5 + i * 0.5) % 1) * 0.86;
        ctx.beginPath();
        ctx.arc(s.x + dx * t, s.y + dy * t, 2.6, 0, TAU);
        ctx.fill();
      }
      ctx.fillStyle = gel.outline;
      for (let pass = 0; pass < 2; pass++) {
        const grow = pass === 0 ? 1.4 : 0;
        ctx.beginPath();
        ctx.arc(s.grappleX, s.grappleY, 5.6 + grow, 0, TAU);
        for (let i = 0; i < 5; i++) {
          const a = i * 1.26 + 0.4;
          const d = 6.4 + (i % 2) * 2.4;
          ctx.moveTo(s.grappleX + Math.cos(a) * d, s.grappleY + Math.sin(a) * d);
          ctx.arc(s.grappleX + Math.cos(a) * d, s.grappleY + Math.sin(a) * d, 2.7 - (i % 3) * 0.5 + grow, 0, TAU);
        }
        ctx.fill();
        ctx.fillStyle = gel.hi;
      }
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath();
      ctx.arc(s.grappleX - 1.8, s.grappleY - 2, 1.5, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  /** Notes, sleepy z:s and the gel bubble. */
  private drawIdleThings(
    ctx: CanvasRenderingContext2D,
    s: SlimeRenderState,
    gel: GelPalette,
    tall: number,
    time: number
  ): void {
    const { idle } = this;
    if (!idle.act) return;
    const top = -s.r * (2 * tall - 1);
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (idle.act === 'hum' || (idle.act === 'doze' && idle.t > 0.1)) {
      const note = idle.act === 'hum';
      for (let i = 0; i < 3; i++) {
        const t = (time * (note ? 0.62 : 0.4) + i / 3) % 1;
        const size = note ? 1 : 0.55 + t * 0.75;
        ctx.save();
        ctx.globalAlpha *= Math.sin(t * Math.PI);
        ctx.translate(s.facing * (s.r * 0.6 + t * 17 + Math.sin(t * 7 + i) * 4), top + 8 - t * 30);
        ctx.rotate(Math.sin(t * 6 + i * 2) * 0.25);
        ctx.scale(size, size);
        ctx.beginPath();
        if (note) {
          ctx.moveTo(2.4, 4);
          ctx.lineTo(2.4, -6);
          ctx.quadraticCurveTo(3, -3, 6.6, -2.6);
        } else {
          ctx.moveTo(-4, -4.4);
          ctx.lineTo(4, -4.4);
          ctx.lineTo(-4, 4.4);
          ctx.lineTo(4, 4.4);
        }
        ctx.strokeStyle = gel.outline;
        ctx.lineWidth = 4.6;
        ctx.stroke();
        ctx.strokeStyle = gel.rim;
        ctx.lineWidth = 2.1;
        ctx.stroke();
        if (note) {
          ctx.fillStyle = gel.rim;
          ctx.beginPath();
          ctx.ellipse(0, 4.4, 3.1, 2.3, -0.35, 0, TAU);
          ctx.fill();
        }
        ctx.restore();
      }
    } else if (idle.bubble > 0) {
      const b = idle.bubble;
      const x = s.facing * 3;
      const y = 9.5;
      if (b <= 1) {
        const br = 1 + b * 14;
        const cx = x + s.facing * br * 0.86;
        const cy = y - br * 0.2;
        ctx.fillStyle = rgba(gel.hi, 0.34);
        ctx.strokeStyle = gel.rim;
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.arc(cx, cy, br, 0, TAU);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,0.9)';
        ctx.lineWidth = Math.max(0.8, br * 0.14);
        ctx.beginPath();
        ctx.arc(cx, cy, br * 0.68, Math.PI * 1.1, Math.PI * 1.42);
        ctx.stroke();
      } else {
        const t = b - 1;
        ctx.globalAlpha *= 1 - t;
        ctx.strokeStyle = gel.rim;
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * TAU;
          const d = 12 + t * 13;
          ctx.moveTo(x + s.facing * 12 + Math.cos(a) * d, y - 4 + Math.sin(a) * d);
          ctx.lineTo(x + s.facing * 12 + Math.cos(a) * (d + 5 * (1 - t)), y - 4 + Math.sin(a) * (d + 5 * (1 - t)));
        }
        ctx.stroke();
      }
    }
    ctx.restore();
  }
}

/** Gear turned edge-on keeps a little width, so it never flickers out of sight. */
const keepWide = (c: number) => (c < 0 ? Math.min(-0.16, c) : Math.max(0.16, c));

export const softSlime = new SoftBodySlimeRenderer();
