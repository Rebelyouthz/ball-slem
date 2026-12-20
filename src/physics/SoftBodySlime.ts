import { SHAFT_L, SHAFT_R, CEIL_SPIKE_H } from '../core/Constants';
import { ComputedSlimewareStats, slimeware } from '../slimeware/SlimewareSystem';

/**
 * ★ 16-NODE XPBD SOFT-BODY SLIME + SUPER MARIO FLIP-SPIN & 5-STAGE VISUAL EVOLUTION ★
 * - Zero whiteout glow: crisp selective dark outline, rich translucent depth gradient, wet specular highlight!
 * - True full-body Super Mario Bros Somersault & Corkscrew Flip-Spin ("Flipsnurr"): eyes, mouth, core, fins,
 *   and cyber-barrel rotate head-over-heels 360°–1080° with helical spin-ribbons & star-sparks!
 * - Visibly starts humble & weak (Stage 0) and physically grows thruster wing-pods, internal bio-circuits,
 *   subdermal armor plates, and multi-coil weapon shrouds as you upgrade Vex (Stages 1..4)!
 */
const NODES = 16;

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
}

export class SoftBodySlimeRenderer {
  private radOffset = new Float32Array(NODES);
  private radVel = new Float32Array(NODES);

  updateMembrane(dt: number, s: SlimeRenderState): void {
    const speed = Math.hypot(s.vx, s.vy);
    const moveAng = Math.atan2(s.vy, s.vx);
    for (let i = 0; i < NODES; i++) {
      const a = (i / NODES) * Math.PI * 2;
      let target = Math.cos(a - moveAng) * Math.min(5.2, speed * 0.0062);
      if (s.onGround && Math.sin(a) > 0.55) target -= 4.0;
      if (s.wallStick === -1 && Math.cos(a) < -0.55) target -= 5.2;
      if (s.wallStick === 1 && Math.cos(a) > 0.55) target -= 5.2;
      target += Math.sin(a * 3 + performance.now() * 0.008) * 1.5;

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
        const bx = s.x + Math.cos(a) * (s.r + 20);
        const by = s.y + Math.sin(a) * (s.r + 20);
        ctx.save();
        ctx.translate(bx, by);
        ctx.rotate(time * 18);
        ctx.fillStyle = '#cbd5e1';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.2;
        for (let t = 0; t < 6; t++) {
          const ta = (t / 6) * Math.PI * 2;
          ctx.beginPath();
          ctx.moveTo(Math.cos(ta) * 5, Math.sin(ta) * 5);
          ctx.lineTo(Math.cos(ta + 0.3) * 11, Math.sin(ta + 0.3) * 11);
          ctx.lineTo(Math.cos(ta + 0.6) * 5, Math.sin(ta + 0.6) * 5);
          ctx.fill();
          ctx.stroke();
        }
        ctx.fillStyle = '#10b981';
        ctx.beginPath();
        ctx.arc(0, 0, 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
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

    // 5. Mirror-Chrome Hex Barrier (crisp geometric line, no whiteout blur)
    if (!isClone && sw.hasMirrorShield && s.mirrorShieldReady) {
      ctx.save();
      ctx.strokeStyle = 'rgba(232, 121, 249, 0.58)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let k = 0; k < 6; k++) {
        const a = time * 1.4 + (k / 6) * Math.PI * 2;
        const px = s.x + Math.cos(a) * (s.r + 13);
        const py = s.y + Math.sin(a) * (s.r + 13);
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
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
    let cHi = '#34d399';
    let cMid = '#059669';
    let cDeep = '#064e3b';
    let cOutline = '#021c15';
    let cRimIn = '#6ee7b7';

    if (s.hurtAnim > 0) {
      cHi = '#fb7185'; cMid = '#be123c'; cDeep = '#4c0519'; cOutline = '#1f020a'; cRimIn = '#fda4af';
    } else if (s.meteorSlamActive) {
      cHi = '#818cf8'; cMid = '#4338ca'; cDeep = '#1e1b4b'; cOutline = '#0f0d26'; cRimIn = '#c7d2fe';
    } else if (s.feverActive) {
      cHi = '#fbbf24'; cMid = '#059669'; cDeep = '#064e3b'; cOutline = '#1c1302'; cRimIn = '#fde047';
    } else if (sw.overclockPct > 0) {
      cHi = '#e879f9'; cMid = '#059669'; cDeep = '#2e1065'; cOutline = '#14052b'; cRimIn = '#f0abfc';
    }

    // ★ STAGE 2+ EVOLUTION: EXTERNAL TWIN VECTOR-THRUSTER WING PODS & DORSAL FIN! ★
    if (evo >= 2) {
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.translate(side * (s.r - 1), 3);
        ctx.fillStyle = '#0f172a';
        ctx.strokeStyle = evo >= 4 ? '#fde047' : '#38bdf8';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(0, -7);
        ctx.lineTo(side * (6 + evo * 1.6), -2);
        ctx.lineTo(side * (5 + evo * 1.4), 8);
        ctx.lineTo(0, 6);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Tiny thruster pilot flame on Stage 3-4!
        if (evo >= 3 && !s.onGround) {
          ctx.fillStyle = '#38e8ff';
          ctx.beginPath();
          ctx.moveTo(side * 2, 8);
          ctx.lineTo(side * 4.5, 13 + Math.sin(time * 40 + side) * 2.5);
          ctx.lineTo(side * 7, 8);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }
    }
    if (evo >= 3) {
      // Dorsal cyber-crest fin on top of Vex!
      ctx.fillStyle = '#0f172a';
      ctx.strokeStyle = coreImp.color;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-4, -s.r + 2);
      ctx.lineTo(0, -s.r - (5 + evo * 1.5));
      ctx.lineTo(5, -s.r + 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Build 16-Point Smooth Quadratic XPBD Jelly Contour
    const pts: [number, number][] = [];
    for (let i = 0; i < NODES; i++) {
      const a = (i / NODES) * Math.PI * 2;
      const rad = s.r + 1.5 + this.radOffset[i];
      pts.push([Math.cos(a) * rad, Math.sin(a) * rad]);
    }

    const traceMembranePath = () => {
      ctx.beginPath();
      for (let i = 0; i < NODES; i++) {
        const p0 = pts[i];
        const p1 = pts[(i + 1) % NODES];
        const mx = (p0[0] + p1[0]) * 0.5;
        const my = (p0[1] + p1[1]) * 0.5;
        if (i === 0) ctx.moveTo(mx, my);
        else ctx.quadraticCurveTo(p0[0], p0[1], mx, my);
      }
      ctx.closePath();
    };

    // Translucent Rich Subsurface Jelly Body (zero milky wash!)
    traceMembranePath();
    const bg = ctx.createRadialGradient(-s.r * 0.34, -s.r * 0.38, 2, 0, 3, s.r + 5);
    bg.addColorStop(0, cHi);
    bg.addColorStop(0.42, cMid);
    bg.addColorStop(0.86, cDeep);
    bg.addColorStop(1, cOutline);
    ctx.save();
    ctx.globalAlpha *= 0.88;
    ctx.fillStyle = bg;
    ctx.fill();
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

    // ★ NUCLEUS: PURE ORGANIC DROPLET WHEN NAKED (Stage 0) -> CYBERPUNK GYRO REACTOR AS YOU UPGRADE! ★
    ctx.save();
    ctx.translate(s.nucleusX * 0.5, s.nucleusY * 0.5);
    if (evo === 0 && coreImp.id === 'core_naked') {
      // 100% Naked biological slime nucleus — soft translucent organic bubble, zero cybernetic metal!
      ctx.fillStyle = 'rgba(16, 185, 129, 0.35)';
      ctx.beginPath();
      ctx.arc(0, 2, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(167, 243, 208, 0.45)';
      ctx.beginPath();
      ctx.arc(-1.2, 0.8, 1.6, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const coreRad = 5.5 + evo * 1.25;
      ctx.fillStyle = '#090d16';
      ctx.beginPath();
      ctx.arc(0, 2, coreRad, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = coreImp.color;
      ctx.lineWidth = 2.0;
      ctx.stroke();

      ctx.fillStyle = coreImp.color;
      ctx.beginPath();
      ctx.arc(0, 2, 2.2 + evo * 0.45, 0, Math.PI * 2);
      ctx.fill();

      if (evo >= 2) {
        ctx.strokeStyle = 'rgba(255,255,255,0.6)';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.ellipse(0, 2, coreRad + 3.5, 4, time * 4, 0, Math.PI * 2);
        ctx.stroke();
      }
      if (evo >= 4) {
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.ellipse(0, 2, coreRad + 4.5, 4, -time * 4.5, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    ctx.restore();

    // ★ 360° SIDEARM / CYBER-WEAPON SILHOUETTE (Starts with humble Enkel Gruvpistol -> Heavy Cyber-Cannons!) ★
    ctx.save();
    const localAim = s.aimAngle - (s.flipTimer > 0 ? s.spinAngle * s.facing : 0);
    ctx.rotate(localAim);
    const flipGrip = Math.cos(s.aimAngle) < 0 ? -1 : 1;
    const recoilBack = -s.weaponRecoil * (4.2 + evo * 0.85);

    if (sw.weaponKind === 'pistol') {
      const pMk = s.pistolMk || 1;
      const slideLen = 13 + (pMk - 1) * 1.6;
      const slideCol = pMk >= 5 ? '#fde047' : pMk >= 3 ? '#38bdf8' : '#94a3b8';
      // Compact pistol grip tucked at Vex's edge
      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = '#020617';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(7 + recoilBack, 0);
      ctx.lineTo(5 + recoilBack, flipGrip * 6.5);
      ctx.lineTo(9.5 + recoilBack, flipGrip * 6.5);
      ctx.lineTo(11 + recoilBack, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Handgun slide & front sight
      ctx.fillStyle = '#334155';
      ctx.fillRect(6 + recoilBack, -2.3, slideLen, 4.6);
      ctx.strokeStyle = slideCol;
      ctx.lineWidth = 1.3;
      ctx.strokeRect(6 + recoilBack, -2.3, slideLen, 4.6);
      // Tiny iron sight & muzzle tip
      ctx.fillStyle = slideCol;
      ctx.fillRect(6 + slideLen - 2.5 + recoilBack, -3.4 * flipGrip, 2, 1.5);
      if (pMk >= 3) {
        // Under-barrel tactical laser/compensator on upgraded pistol!
        ctx.fillStyle = pMk >= 5 ? '#f59e0b' : '#0284c7';
        ctx.fillRect(10 + recoilBack, flipGrip * 2.2, slideLen * 0.65, 1.8);
      }
    } else if (sw.weaponKind === 'shotgun') {
      // Double-barreled heavy pulse shotgun!
      const bLen = 18 + evo * 1.8;
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(3 + recoilBack, -4.4, bLen, 8.8);
      ctx.strokeStyle = '#fb923c';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(3 + recoilBack, -4.4, bLen, 8.8);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(bLen - 1 + recoilBack, -3.6, 3.5, 2.6);
      ctx.fillRect(bLen - 1 + recoilBack, 1.0, 3.5, 2.6);
    } else if (sw.weaponKind === 'railgun') {
      // Open twin-prong electromagnetic railgun!
      const bLen = 21 + evo * 2.2;
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(3 + recoilBack, -5, bLen, 3.2);
      ctx.fillRect(3 + recoilBack, 1.8, bLen, 3.2);
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 1.3;
      ctx.strokeRect(3 + recoilBack, -5, bLen, 3.2);
      ctx.strokeRect(3 + recoilBack, 1.8, bLen, 3.2);
      ctx.fillStyle = '#38e8ff';
      ctx.fillRect(8 + recoilBack, -1.4, bLen - 6, 2.8);
    } else {
      const bLen = 16 + evo * 2.2;
      const bHalfH = 3.0 + evo * 0.5;
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(3 + recoilBack, -bHalfH, bLen, bHalfH * 2);
      ctx.strokeStyle = wpnImp.color;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(3 + recoilBack, -bHalfH, bLen, bHalfH * 2);
      if (evo >= 2) {
        ctx.fillStyle = wpnImp.color;
        ctx.fillRect(6 + recoilBack, -bHalfH - 1.5, bLen * 0.62, 1.4);
        ctx.fillRect(6 + recoilBack, bHalfH + 0.1, bLen * 0.62, 1.4);
      }
      ctx.fillStyle = wpnImp.color;
      ctx.fillRect(bLen - 1 + recoilBack, -bHalfH * 0.65, 4.5, bHalfH * 1.3);
    }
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

    // Crisp Pixel-Art-Inspired Dark Selective Outline + Thin Inner Fresnel Rim (ZERO fuzzy glow!)
    traceMembranePath();
    ctx.lineWidth = 3.2;
    ctx.strokeStyle = cOutline;
    ctx.stroke();

    ctx.lineWidth = 1.4;
    ctx.strokeStyle = cRimIn;
    ctx.stroke();

    // Crisp Wet Specular Droplet Highlight (top-left)
    ctx.fillStyle = 'rgba(255,255,255,0.72)';
    ctx.beginPath();
    ctx.ellipse(-s.r * 0.36, -s.r * 0.46, s.r * 0.28, s.r * 0.13, -0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(-s.r * 0.14, -s.r * 0.58, 1.8, 0, Math.PI * 2);
    ctx.fill();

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
    const eyeSpan = s.r * 0.33;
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
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#021c15';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.ellipse(ex, -5.2, 4.5, 5.4, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle =
          s.feverActive || s.combo >= 5 || s.flipType === 'hurricane'
            ? '#d97706'
            : (sw.hasLaserSight || evo >= 2) && idx === 1
            ? '#0284c7'
            : '#022c22';
        ctx.beginPath();
        ctx.arc(ex + Math.sign(lookX) * 1.1, -4.6 + lookY * 0.16, 2.4, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(ex + 1.1, -6.6, 1.15, 0, Math.PI * 2);
        ctx.fill();
      }
    });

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
