import { SHAFT_L, SHAFT_R, CEIL_SPIKE_H } from '../core/Constants';
import { ComputedSlimewareStats, slimeware } from '../slimeware/SlimewareSystem';

/**
 * ★ 16-NODE XPBD SOFT-BODY SLIME + VISIBLE EMBEDDED CYBERWARE & WEAPON RIG ★
 * Wraps the razor-sharp inner Celeste core collider in a real 16-point spring-damper jelly membrane!
 * Because Vex is translucent, your installed Cyberpunk Core Reactor, Thruster Nozzles, and
 * 360°-Aiming Recoil Weapon Barrel visibly float, glow, and recoil right inside the slime!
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
      // Velocity aerodynamic stretch + ground/wall flattening!
      let target = Math.cos(a - moveAng) * Math.min(5.5, speed * 0.0065);
      if (s.onGround && Math.sin(a) > 0.55) target -= 4.2;
      if (s.wallStick === -1 && Math.cos(a) < -0.55) target -= 5.5;
      if (s.wallStick === 1 && Math.cos(a) > 0.55) target -= 5.5;
      target += Math.sin(a * 3 + performance.now() * 0.008) * 1.8;

      const force = (target - this.radOffset[i]) * 195 - this.radVel[i] * 13;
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
    // 1. Sticky Grapple-Whip Cyber-Tendril [LB]!
    if (!isClone && s.grappleActive) {
      ctx.save();
      ctx.strokeStyle = '#2ef79f';
      ctx.lineWidth = 5;
      ctx.shadowColor = '#2ef79f';
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.moveTo(s.x, s.y);
      const mx = (s.x + s.grappleX) * 0.5 + Math.sin(time * 24) * 8;
      const my = (s.y + s.grappleY) * 0.5 + 10;
      ctx.quadraticCurveTo(mx, my, s.grappleX, s.grappleY);
      ctx.stroke();
      ctx.fillStyle = '#ecfeff';
      ctx.beginPath();
      ctx.arc(s.grappleX, s.grappleY, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 2. Kiroshi Ballistic Laser Sight!
    if (!isClone && sw.hasLaserSight && s.hurtAnim <= 0) {
      ctx.save();
      ctx.strokeStyle = 'rgba(56, 232, 255, 0.34)';
      ctx.lineWidth = 1.8;
      ctx.setLineDash([6, 6]);
      ctx.lineDashOffset = -time * 65;
      ctx.beginPath();
      ctx.moveTo(s.x, s.y);
      ctx.lineTo(s.x + Math.cos(s.aimAngle) * 320, s.y + Math.sin(s.aimAngle) * 320);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // 3. Smart-Grip IK Wall Tendrils when close to walls
    if (sw.hasIceGrip && (s.x - SHAFT_L < 64 || SHAFT_R - s.x < 64)) {
      ctx.save();
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 3.2;
      for (let i = -1; i <= 1; i++) {
        const wy = s.y + i * 16 + Math.sin(time * 8 + i) * 4;
        const wx = s.x - SHAFT_L < 64 ? SHAFT_L : SHAFT_R;
        ctx.beginPath();
        ctx.moveTo(s.x, s.y + i * 6);
        ctx.quadraticCurveTo((s.x + wx) * 0.5, wy + 6, wx, wy);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 4. Orbital Saw-Drones & Scrap-Katamari Orbiting Armor!
    if (sw.weaponKind === 'saw') {
      const bladeCount = isClone ? 2 : 3;
      for (let i = 0; i < bladeCount; i++) {
        const a = time * 6.5 + (i / bladeCount) * Math.PI * 2;
        const bx = s.x + Math.cos(a) * 44;
        const by = s.y + Math.sin(a) * 44;
        ctx.save();
        ctx.translate(bx, by);
        ctx.rotate(time * 18);
        ctx.fillStyle = '#2ef79f';
        for (let t = 0; t < 6; t++) {
          const ta = (t / 6) * Math.PI * 2;
          ctx.beginPath();
          ctx.moveTo(Math.cos(ta) * 5, Math.sin(ta) * 5);
          ctx.lineTo(Math.cos(ta + 0.3) * 11, Math.sin(ta + 0.3) * 11);
          ctx.lineTo(Math.cos(ta + 0.6) * 5, Math.sin(ta + 0.6) * 5);
          ctx.fill();
        }
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    if (!isClone && s.katamariStacks > 0) {
      for (let i = 0; i < s.katamariStacks; i++) {
        const a = -time * 4.2 + (i / s.katamariStacks) * Math.PI * 2;
        const rx = s.x + Math.cos(a) * 36;
        const ry = s.y + Math.sin(a) * 36;
        ctx.save();
        ctx.translate(rx, ry);
        ctx.rotate(a * 2);
        ctx.fillStyle = i % 2 === 0 ? '#fbbf24' : '#94a3b8';
        ctx.fillRect(-5, -4, 10, 8);
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 1;
        ctx.strokeRect(-5, -4, 10, 8);
        ctx.restore();
      }
    }

    // 5. Mirror-Chrome Hex Barrier
    if (!isClone && sw.hasMirrorShield && s.mirrorShieldReady) {
      ctx.save();
      ctx.strokeStyle = 'rgba(232, 121, 249, 0.55)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      for (let k = 0; k < 6; k++) {
        const a = time * 1.4 + (k / 6) * Math.PI * 2;
        const px = s.x + Math.cos(a) * 37;
        const py = s.y + Math.sin(a) * 37;
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
      ctx.restore();
    }

    // 5.5 ★ DOPAMINE COMBO BIO-LIGHTNING & THRUSTER MACH-CONE AURA ★
    if (!isClone && (s.dashTimer > 0 || s.meteorSlamActive)) {
      const ang = s.meteorSlamActive ? Math.PI * 0.5 : Math.atan2(s.vy, s.vx);
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(ang);
      const coneCol = s.meteorSlamActive ? 'rgba(129,140,248,0.52)' : 'rgba(56,232,255,0.48)';
      ctx.strokeStyle = coneCol;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(s.r + 7, 0);
      ctx.lineTo(-s.r - 22, -24);
      ctx.moveTo(s.r + 7, 0);
      ctx.lineTo(-s.r - 22, 24);
      ctx.stroke();
      ctx.fillStyle = s.meteorSlamActive ? 'rgba(199,210,254,0.34)' : 'rgba(46,247,159,0.34)';
      ctx.beginPath();
      ctx.moveTo(-s.r * 0.5, -11);
      ctx.lineTo(-s.r - 28 - Math.sin(time * 45) * 9, 0);
      ctx.lineTo(-s.r * 0.5, 11);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    if (!isClone && (s.combo >= 5 || s.feverActive)) {
      const arcColor = s.combo >= 15 ? '#f0abfc' : s.combo >= 10 || s.feverActive ? '#fde047' : '#38e8ff';
      const arcCount = s.combo >= 15 ? 4 : 3;
      ctx.save();
      ctx.strokeStyle = arcColor;
      ctx.lineWidth = 2;
      ctx.shadowColor = arcColor;
      ctx.shadowBlur = 10;
      for (let a = 0; a < arcCount; a++) {
        const baseA = time * 5.5 + (a / arcCount) * Math.PI * 2;
        ctx.beginPath();
        for (let seg = 0; seg <= 4; seg++) {
          const sa = baseA + seg * 0.24;
          const jit = (Math.sin(time * 38 + a * 7 + seg * 13) * 4.5);
          const rr = s.r + 9 + jit;
          const px = s.x + Math.cos(sa) * rr;
          const py = s.y + Math.sin(sa) * rr;
          if (seg === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
      }
      ctx.restore();
    }

    // ================= MAIN TRANSLUCENT SOFT-BODY JELLY & EMBEDDED CYBERWARE =================
    ctx.save();
    if (isClone) ctx.globalAlpha = 0.78;
    else if (s.invulnTimer > 0 && Math.floor(time * 22) % 2 === 0 && s.hurtAnim <= 0) ctx.globalAlpha = 0.6;

    ctx.translate(s.x, s.y);
    if (isClone) ctx.scale(0.78, 0.78);

    // Vector-Thruster Exhaust Plume when dashing!
    if (s.dashTimer > 0 || s.meteorSlamActive) {
      const plumeAng = s.meteorSlamActive ? -Math.PI / 2 : Math.atan2(-s.vy, -s.vx);
      ctx.save();
      ctx.rotate(plumeAng);
      const pg = ctx.createLinearGradient(12, 0, 56, 0);
      pg.addColorStop(0, s.meteorSlamActive ? '#c084fc' : '#38e8ff');
      pg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = pg;
      ctx.beginPath();
      ctx.moveTo(12, -12);
      ctx.lineTo(58 + Math.sin(time * 50) * 8, 0);
      ctx.lineTo(12, 12);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    ctx.save();
    ctx.scale(s.squishX, s.squishY);
    if (s.flipTimer > 0) ctx.rotate(s.spinAngle * s.facing);

    // Determine gel palette based on active form/overclock/implant (Rich, crisp contrast — zero whiteout!)
    const coreImp = slimeware.getEquipped('core');
    let cHi = '#6ee7b7';
    let cMid = '#10b981';
    let cDeep = '#064e3b';
    let cRim = '#34d399';

    if (s.hurtAnim > 0) {
      cHi = '#fda4af'; cMid = '#e11d48'; cDeep = '#881337'; cRim = '#fb7185';
    } else if (s.meteorSlamActive) {
      cHi = '#c7d2fe'; cMid = '#6366f1'; cDeep = '#312e81'; cRim = '#818cf8';
    } else if (s.feverActive) {
      cHi = '#fde68a'; cMid = '#10b981'; cDeep = '#065f46'; cRim = '#fbbf24';
    } else if (sw.overclockPct > 0) {
      cHi = '#f5d0fe'; cMid = '#10b981'; cDeep = '#3b0764'; cRim = '#e879f9';
    }

    // Subtle Outer Rim Aura (toned down 70% so Vex's silhouette, eyes & internal cyberware stay razor-sharp!)
    const halo = ctx.createRadialGradient(0, 0, s.r * 0.55, 0, 0, s.r * 1.38);
    halo.addColorStop(0, s.feverActive ? 'rgba(253,224,71,0.18)' : 'rgba(16,185,129,0.11)');
    halo.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, s.r * 1.38, 0, Math.PI * 2);
    ctx.fill();

    // Hurricane Spin Slash Arcs
    if (s.flipTimer > 0) {
      ctx.strokeStyle = s.flipType === 'hurricane' ? 'rgba(255,190,59,0.72)' : 'rgba(56,232,255,0.52)';
      ctx.lineWidth = s.flipType === 'hurricane' ? 6.5 : 4;
      ctx.beginPath();
      ctx.arc(0, 0, s.r + 11, -1.6, 0.6);
      ctx.stroke();
    }

    // Build 16-Point Smooth Quadratic XPBD Jelly Contour
    const pts: [number, number][] = [];
    for (let i = 0; i < NODES; i++) {
      const a = (i / NODES) * Math.PI * 2;
      const rad = s.r + 2.5 + this.radOffset[i];
      pts.push([Math.cos(a) * rad, Math.sin(a) * rad]);
    }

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

    // Semi-Transparent Jelly Fill (Alpha 0.80 so internal Cyberware shines right through!)
    const bg = ctx.createRadialGradient(-9, -11, 2, 0, 4, s.r + 8);
    bg.addColorStop(0, cHi);
    bg.addColorStop(0.36, cMid);
    bg.addColorStop(0.82, cDeep);
    bg.addColorStop(1, '#021c15');
    ctx.save();
    ctx.globalAlpha *= 0.82;
    ctx.fillStyle = bg;
    ctx.fill();
    ctx.restore();

    // ★ EMBEDDED CYBERPUNK NUCLEUS REACTOR (Suspended inside the slime!) ★
    ctx.save();
    ctx.translate(s.nucleusX * 0.55, s.nucleusY * 0.55);
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(0, 2, 9.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = coreImp.color;
    ctx.lineWidth = 2.2;
    ctx.stroke();
    // Pulsing cyber-core LED + rotating gyro ring
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(0, 2, 13, 5, time * 4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // ★ EMBEDDED 360° RECOILING CYBER-WEAPON BARREL (Visible inside translucent gel!) ★
    ctx.save();
    ctx.rotate(s.aimAngle - (s.flipTimer > 0 ? s.spinAngle * s.facing : 0));
    const recoilBack = -s.weaponRecoil * 8;
    const wpnImp = slimeware.getEquipped('weapon');
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(2 + recoilBack, -4.2, 22, 8.4);
    ctx.strokeStyle = wpnImp.color;
    ctx.lineWidth = 1.8;
    ctx.strokeRect(2 + recoilBack, -4.2, 22, 8.4);
    // Glowing muzzle tip poking just through the membrane!
    ctx.fillStyle = wpnImp.color;
    ctx.fillRect(19 + recoilBack, -2.6, 6, 5.2);
    ctx.restore();

    // Razor-Gel / Meteor Obsidian Spikes on Membrane Rim
    if (sw.hasRazorGel || s.meteorSlamActive) {
      ctx.fillStyle = s.meteorSlamActive ? '#c7d2fe' : '#fda4af';
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + time * 6;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a - 0.16) * (s.r + 1), Math.sin(a - 0.16) * (s.r + 1));
        ctx.lineTo(Math.cos(a) * (s.r + 9), Math.sin(a) * (s.r + 9));
        ctx.lineTo(Math.cos(a + 0.16) * (s.r + 1), Math.sin(a + 0.16) * (s.r + 1));
        ctx.closePath();
        ctx.fill();
      }
    }

    // Crisp Fresnel Membrane Rim & Wet Specular Highlight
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
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = cRim;
    ctx.stroke();

    ctx.fillStyle = 'rgba(255,255,255,0.68)';
    ctx.beginPath();
    ctx.ellipse(-9, -12, 7.5, 3.4, -0.5, 0, Math.PI * 2);
    ctx.fill();

    // Overclock Cyberpunk Electric Arcs!
    if (sw.overclockPct > 0 && Math.floor(time * 16) % 2 === 0) {
      ctx.strokeStyle = '#f0abfc';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-14, -8);
      ctx.lineTo(-2, 0);
      ctx.lineTo(8, -11);
      ctx.lineTo(16, 5);
      ctx.stroke();
    }

    ctx.restore(); // end squish/spin transform

    // ================= EXPRESSIVE KIROSHI CYBER-EYES & FACE =================
    let lookX = s.facing * 4.5 + s.vx * 0.008;
    let lookY = Math.max(-5, Math.min(5, s.vy * 0.006));
    const nearSpikes = s.y < CEIL_SPIKE_H + 115;
    if (nearSpikes) lookY = -5.5;
    else if (s.nearestEnemyX !== null && s.nearestEnemyY !== null) {
      lookX = Math.max(-6, Math.min(6, (s.nearestEnemyX - s.x) * 0.04));
      lookY = Math.max(-5, Math.min(5, (s.nearestEnemyY - s.y) * 0.04));
    }

    ctx.translate(lookX + s.nucleusX * 0.35, lookY + s.nucleusY * 0.35);
    if (nearSpikes) {
      ctx.fillStyle = '#7dd3fc';
      ctx.beginPath();
      ctx.arc(14, -12 + Math.sin(time * 18) * 2, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }

    const blink = s.eyeBlink < 0;
    [-7.5, 7.5].forEach((ex, idx) => {
      if (blink || s.mouthState === 'hurt') {
        ctx.strokeStyle = '#022c22';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        if (s.mouthState === 'hurt') {
          ctx.moveTo(ex - 3.5, -7);
          ctx.lineTo(ex + 3.5, -2);
          ctx.moveTo(ex + 3.5, -7);
          ctx.lineTo(ex - 3.5, -2);
        } else {
          ctx.moveTo(ex - 4, -5);
          ctx.lineTo(ex + 4, -5);
        }
        ctx.stroke();
      } else {
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.ellipse(ex, -5.5, 4.8, 5.8, 0, 0, Math.PI * 2);
        ctx.fill();
        // Kiroshi Cyber-Optic Pupil (glows cyan when laser-optics equipped, gold in Fever/Combo!)
        ctx.fillStyle =
          s.feverActive || s.combo >= 5 || s.flipType === 'hurricane'
            ? '#f59e0b'
            : sw.hasLaserSight && idx === 1
            ? '#0284c7'
            : '#022c22';
        ctx.beginPath();
        ctx.arc(ex + Math.sign(lookX) * 1.2, -4.8 + lookY * 0.18, 2.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = sw.hasLaserSight && idx === 1 ? '#38e8ff' : '#fff';
        ctx.beginPath();
        ctx.arc(ex + 1.2, -7, 1.2, 0, Math.PI * 2);
        ctx.fill();
        if (s.mouthState === 'grit' || s.mouthState === 'grin') {
          ctx.strokeStyle = '#022c22';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(ex - 4, -12 + (idx === 0 ? -1 : 2));
          ctx.lineTo(ex + 4, -12 + (idx === 0 ? 2 : -1));
          ctx.stroke();
        }
      }
    });

    ctx.strokeStyle = '#022c22';
    ctx.fillStyle = '#450a0a';
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    if (s.mouthState === 'o') {
      ctx.ellipse(0, 7.5, 3.8, 4.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (s.mouthState === 'grin') {
      ctx.arc(0, 4.5, 7.2, 0.08, Math.PI - 0.08);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fb7185';
      ctx.beginPath();
      ctx.ellipse(0, 9.4, 3.5, 1.7, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (s.mouthState === 'grit') {
      ctx.fillStyle = '#f1f5f9';
      ctx.fillRect(-6.5, 5.5, 13, 4.2);
      ctx.strokeRect(-6.5, 5.5, 13, 4.2);
    } else if (s.mouthState === 'hurt') {
      ctx.arc(0, 10, 4.8, Math.PI + 0.2, -0.2);
      ctx.stroke();
    } else {
      ctx.arc(0, 4.8, 5.4, 0.18, Math.PI - 0.18);
      ctx.stroke();
    }

    ctx.restore();
  }
}

export const softSlime = new SoftBodySlimeRenderer();
