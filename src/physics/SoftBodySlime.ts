import { SHAFT_L, SHAFT_R, CEIL_SPIKE_H } from '../core/Constants';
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

/**
 * Vex: a soft body of sprung contour nodes, painted as translucent gel with whatever cyberware
 * is equipped. The same painter draws the shaft, the title screen and the paper doll.
 */
const NODES = 16;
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
  spinAngle: number;
  flipTimer: number;
  flipType: 'normal' | 'hurricane';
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
  eyeBlink: number;
  mouthState: 'happy' | 'grin' | 'o' | 'grit' | 'hurt';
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

  updateMembrane(dt: number, s: SlimeRenderState): void {
    const speed = Math.hypot(s.vx, s.vy);
    const moveAng = Math.atan2(s.vy, s.vx);
    const wobble = 0.6 + Math.min(1, speed / 400) * 0.9;
    const phase = performance.now() * 0.006;
    for (let i = 0; i < NODES; i++) {
      const a = (i / NODES) * Math.PI * 2;
      const cos = COS[i];
      const sin = SIN[i];
      let target = Math.cos(a - moveAng) * Math.min(5.2, speed * 0.0062);
      if (s.onGround) {
        // Resting gel: flat underneath, bulging just above the floor, narrower on top.
        if (sin > 0.8) target += (0.87 / sin - 1) * s.r;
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
    // 1. Sticky Grapple-Whip Cyber-Tendril [LB]
    if (!isClone && s.grappleActive) {
      ctx.save();
      ctx.strokeStyle = '#10b981';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(s.x, s.y);
      const mx = (s.x + s.grappleX) * 0.5 + Math.sin(time * 24) * 8;
      const my = (s.y + s.grappleY) * 0.5 + 10;
      ctx.quadraticCurveTo(mx, my, s.grappleX, s.grappleY);
      ctx.stroke();
      ctx.strokeStyle = '#a7f3d0';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.fillStyle = '#ecfeff';
      ctx.beginPath();
      ctx.arc(s.grappleX, s.grappleY, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 2. Kiroshi Ballistic Laser Sight (crisp tactical line, zero blurry glow)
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

    // ================= MAIN SOFT-BODY JELLY, EVOLUTION CHASSIS & SUPER MARIO FLIPSNURR =================
    ctx.save();
    if (isClone) ctx.globalAlpha = 0.78;
    else if (s.invulnTimer > 0 && Math.floor(time * 22) % 2 === 0 && s.hurtAnim <= 0) ctx.globalAlpha = 0.58;

    ctx.translate(s.x, s.y);
    if (isClone) ctx.scale(0.78, 0.78);

    // Thruster Exhaust Flame when dashing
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

    // ★ SUPER MARIO FLIP-SPIN ("FLIPSNURR") HELICAL VORTEX RIBBONS ★
    if (s.flipTimer > 0) {
      ctx.save();
      const isHurr = s.flipType === 'hurricane';
      const rings = isHurr ? 3 : 2;
      for (let k = 0; k < rings; k++) {
        const phase = s.spinAngle * 1.15 + (k / rings) * Math.PI * 2;
        ctx.save();
        ctx.rotate(phase * s.facing);
        // 3D corkscrew foreshortening squeeze!
        const tilt = 0.42 + 0.25 * Math.sin(time * 22 + k);
        ctx.scale(1.0, tilt);
        ctx.strokeStyle = isHurr
          ? k === 0
            ? '#fde047'
            : k === 1
            ? '#2ef79f'
            : '#38e8ff'
          : 'rgba(56, 232, 255, 0.75)';
        ctx.lineWidth = isHurr ? 4.2 : 2.8;
        ctx.beginPath();
        ctx.arc(0, 0, s.r + 10 + k * 3, -0.3, Math.PI * 1.25);
        ctx.stroke();
        ctx.restore();
      }
      // Orbiting Mario-style acrobat star-sparks during Hurricane Flipsnurr!
      if (isHurr) {
        for (let st = 0; st < 4; st++) {
          const sa = time * 18 + (st / 4) * Math.PI * 2;
          const sx = Math.cos(sa) * (s.r + 14);
          const sy = Math.sin(sa) * (s.r + 8);
          ctx.fillStyle = st % 2 === 0 ? '#fde047' : '#ffffff';
          ctx.beginPath();
          ctx.moveTo(sx, sy - 4);
          ctx.lineTo(sx + 1.5, sy - 1.5);
          ctx.lineTo(sx + 4, sy);
          ctx.lineTo(sx + 1.5, sy + 1.5);
          ctx.lineTo(sx, sy + 4);
          ctx.lineTo(sx - 1.5, sy + 1.5);
          ctx.lineTo(sx - 4, sy);
          ctx.lineTo(sx - 1.5, sy - 1.5);
          ctx.closePath();
          ctx.fill();
        }
      }
      ctx.restore();
    }

    // ★ FULL-BODY SQUISH + SUPER MARIO SOMERSAULT ROTATION (Rotates body, cyberware AND face!) ★
    ctx.save();
    // Subtle 3D corkscrew width pulse during fast Hurricane Flipsnurr!
    const corkscrewX =
      s.flipTimer > 0 && s.flipType === 'hurricane'
        ? 0.86 + 0.14 * Math.abs(Math.cos(s.spinAngle * 0.85))
        : 1.0;
    ctx.scale(s.squishX * corkscrewX, s.squishY);
    if (s.flipTimer > 0) {
      ctx.rotate(s.spinAngle * s.facing);
    }

    const evo = Math.max(0, Math.min(4, s.evolutionTier || 0));
    const coreImp = slimeware.getEquipped('core');
    const wpnImp = slimeware.getEquipped('weapon');

    // Deep, high-contrast non-glowing translucent gel palette
    const gel = SPECIES_GEL[s.species ?? 'vex01'] ?? SPECIES_GEL.vex01;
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
    if (evo >= 2 || thrImp.id !== 'thr_naked') {
      const burn = s.dashTimer > 0 || s.meteorSlamActive ? 1 : s.onGround ? 0 : 0.6;
      drawThrusters(ctx, thrImp, s.r, evo, burn, time);
    }
    if (evo >= 3) drawCrest(ctx, s.r, evo, coreImp.color);

    // Build 16-Point Smooth Quadratic XPBD Jelly Contour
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
    ctx.translate(-s.facing * r * 0.42 + s.nucleusX * 0.5, r * 0.44 + s.nucleusY * 0.5);
    drawCore(ctx, coreImp, evo, time);
    ctx.restore();

    // The weapon turns around a point just below the eyes, and is never upside down.
    ctx.save();
    ctx.translate(0, 3);
    ctx.rotate(s.aimAngle - (s.flipTimer > 0 ? s.spinAngle * s.facing : 0));
    if (Math.cos(s.aimAngle) < 0) ctx.scale(1, -1);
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
    ctx.lineCap = 'butt';

    // ================= EXPRESSIVE KIROSHI CYBER-EYES & FACE (NOW FLIPS WITH VEX!) =================
    let lookX = s.facing * 3.8 + s.vx * 0.006;
    let lookY = Math.max(-4.5, Math.min(4.5, s.vy * 0.005));
    const nearSpikes = s.y < CEIL_SPIKE_H + 115;
    if (nearSpikes && s.flipTimer <= 0) lookY = -5.0;
    else if (s.nearestEnemyX !== null && s.nearestEnemyY !== null && s.flipTimer <= 0) {
      lookX = Math.max(-5.5, Math.min(5.5, (s.nearestEnemyX - s.x) * 0.038));
      lookY = Math.max(-4.5, Math.min(4.5, (s.nearestEnemyY - s.y) * 0.038));
    }

    ctx.save();
    ctx.translate(lookX + s.nucleusX * 0.3, lookY + s.nucleusY * 0.3);

    // Stage 3+ armored cyber-visor brow ridge!
    if (evo >= 3) {
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-12, -10.5);
      ctx.lineTo(0, -8.5);
      ctx.lineTo(12, -10.5);
      ctx.stroke();
      ctx.strokeStyle = coreImp.color;
      ctx.lineWidth = 1.1;
      ctx.stroke();
    }

    const blink = s.eyeBlink < 0;
    const eyeSpan = s.r * 0.35;
    [-eyeSpan, eyeSpan].forEach((ex, idx) => {
      if (blink || s.mouthState === 'hurt') {
        ctx.strokeStyle = '#021c15';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        if (s.mouthState === 'hurt') {
          ctx.moveTo(ex - 3.2, -6.5);
          ctx.lineTo(ex + 3.2, -2);
          ctx.moveTo(ex + 3.2, -6.5);
          ctx.lineTo(ex - 3.2, -2);
        } else {
          ctx.moveTo(ex - 3.8, -4.8);
          ctx.lineTo(ex + 3.8, -4.8);
        }
        ctx.stroke();
      } else {
        const gx = ex + Math.max(-1.7, Math.min(1.7, lookX * 0.36));
        const gy = -5 + lookY * 0.24;
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = cOutline;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.ellipse(ex, -5.2, 4.7, 5.7, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Shade from the brow, then iris, pupil and two catch lights.
        ctx.fillStyle = 'rgba(40, 74, 82, 0.28)';
        ctx.beginPath();
        ctx.ellipse(ex, -5.2, 4.1, 5.1, 0, Math.PI * 1.08, Math.PI * 1.92);
        ctx.fill();
        ctx.fillStyle =
          s.feverActive || s.combo >= 5 || s.flipType === 'hurricane'
            ? '#d97706'
            : optImp.id !== 'opt_naked' && idx === 1
            ? optImp.color
            : cMid;
        ctx.beginPath();
        ctx.arc(gx, gy, 3.05, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#04120e';
        ctx.beginPath();
        ctx.arc(gx, gy, 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(gx + 1, gy - 1.4, 1.05, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(gx - 1, gy + 1.3, 0.5, 0, Math.PI * 2);
        ctx.fill();
      }
    });

    if (optImp.id !== 'opt_naked' && s.mouthState !== 'hurt') drawOptic(ctx, optImp, eyeSpan, -5.2, time);

    ctx.strokeStyle = '#021c15';
    ctx.fillStyle = '#450a0a';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    if (s.mouthState === 'o') {
      ctx.ellipse(0, 7.0, 3.5, 4.4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (s.mouthState === 'grin') {
      ctx.arc(0, 4.2, 6.6, 0.08, Math.PI - 0.08);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fb7185';
      ctx.beginPath();
      ctx.ellipse(0, 8.6, 3.2, 1.5, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (s.mouthState === 'grit') {
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(-5.8, 5.0, 11.6, 3.8);
      ctx.strokeRect(-5.8, 5.0, 11.6, 3.8);
    } else if (s.mouthState === 'hurt') {
      ctx.arc(0, 9.5, 4.4, Math.PI + 0.2, -0.2);
      ctx.stroke();
    } else {
      ctx.arc(0, 4.5, 5.0, 0.18, Math.PI - 0.18);
      ctx.stroke();
    }
    ctx.restore(); // end face offset

    ctx.restore(); // end squish + full-body Super Mario spin transform
    ctx.restore(); // end translate(s.x, s.y)
  }
}

export const softSlime = new SoftBodySlimeRenderer();
