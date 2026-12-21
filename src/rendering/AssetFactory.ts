/** Creatures are drawn from shapes, so sharp screens simply get them built with more pixels. */
export const SHEET_DENSITY = devicePixelRatio > 1 || innerHeight > 950 ? 1.5 : 1;

/** `fw` and `fh` are in drawing units. Multiply by SHEET_DENSITY for pixels in `canvas`. */
export interface SpriteSheet {
  canvas: HTMLCanvasElement;
  fw: number;
  fh: number;
  cols: number;
  rows: number;
}

export function rrect(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  r = Math.min(r, w / 2, h / 2);
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

export class WorldAssetFactory {
  public sheets: Record<string, SpriteSheet> = {};

  constructor() {
    this.buildAll();
  }

  private mk(w: number, h: number): HTMLCanvasElement {
    const c = document.createElement('canvas');
    c.width = w * SHEET_DENSITY;
    c.height = h * SHEET_DENSITY;
    c.getContext('2d')!.scale(SHEET_DENSITY, SHEET_DENSITY);
    return c;
  }

  buildAll(): void {
    this.sheets.spider = this.buildSpiderAtlas();
    this.sheets.bat = this.buildBatAtlas();
    this.sheets.beetle = this.buildBeetleAtlas();
    this.sheets.crawler = this.buildCrawlerAtlas();
    this.sheets.drone = this.buildDroneAtlas();
    this.sheets.turret = this.buildTurretAtlas();
    this.sheets.spore = this.buildSporeAtlas();
    this.sheets.mech = this.buildMechAtlas();
    this.sheets.leech = this.buildLeechAtlas();
    this.sheets.prism = this.buildPrismAtlas();
    this.sheets.mimic = this.buildMimicAtlas();
    this.sheets.boss = this.buildBossAtlas();
    this.sheets.saw = this.buildBuzzsawAtlas();
  }

  /** 16-Frame Spinning Industrial Sawblade Sprite Sheet for the Ceiling Crusher! */
  private buildBuzzsawAtlas(): SpriteSheet {
    const FW = 64;
    const FH = 64;
    const COLS = 16;
    const c = this.mk(FW * COLS, FH);
    const g = c.getContext('2d')!;
    for (let col = 0; col < COLS; col++) {
      const ang = (col / COLS) * Math.PI * 2;
      const cx = col * FW + FW / 2;
      const cy = FH / 2;
      g.save();
      g.translate(cx, cy);
      g.rotate(ang);

      // 12 wicked carbide saw teeth
      g.fillStyle = '#cbd5e1';
      g.strokeStyle = '#0f172a';
      g.lineWidth = 1.5;
      g.beginPath();
      for (let i = 0; i < 12; i++) {
        const a0 = (i / 12) * Math.PI * 2;
        const a1 = a0 + 0.22;
        const a2 = a0 + 0.48;
        if (i === 0) g.moveTo(Math.cos(a0) * 20, Math.sin(a0) * 20);
        else g.lineTo(Math.cos(a0) * 20, Math.sin(a0) * 20);
        g.lineTo(Math.cos(a1) * 29, Math.sin(a1) * 29);
        g.lineTo(Math.cos(a2) * 19, Math.sin(a2) * 19);
      }
      g.closePath();
      g.fill();
      g.stroke();

      // Blood-red heated inner disc + rivets
      const dg = g.createRadialGradient(0, 0, 4, 0, 0, 20);
      dg.addColorStop(0, '#1e293b');
      dg.addColorStop(0.7, '#475569');
      dg.addColorStop(1, '#dc2626');
      g.fillStyle = dg;
      g.beginPath();
      g.arc(0, 0, 19, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = '#94a3b8';
      g.lineWidth = 1.8;
      g.stroke();

      g.fillStyle = '#ff3358';
      g.beginPath();
      g.arc(0, 0, 5.5, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }
    return { canvas: c, fw: FW, fh: FH, cols: COLS, rows: 1 };
  }

  private buildBossAtlas(): SpriteSheet {
    // 6 Rows = 6 Unique Biome Boss Visual Chassis! (Drill, Cryo-Queen, Acid-Colossus, Vulcan-Forge, Prism-Seraph, Overseer-9 Omega)
    const FW = 172;
    const FH = 172;
    const COLS = 16;
    const ROWS = 6;
    const c = this.mk(FW * COLS, FH * ROWS);
    const g = c.getContext('2d')!;
    const themes = [
      { hull: '#334155', rim: '#f97316', core: '#2ef79f', eye: '#ff2a55' }, // 0: Drill Guardian MK-IV
      { hull: '#0c4a6e', rim: '#67e8f9', core: '#a5f3fc', eye: '#fde047' }, // 1: Cryo-Matriarch
      { hull: '#1a2e05', rim: '#84cc16', core: '#bef264', eye: '#ff3358' }, // 2: Alchemist Colossus
      { hull: '#450a0a', rim: '#fb923c', core: '#fde047', eye: '#ffffff' }, // 3: Vulcan Forge-Lord
      { hull: '#1e1b4b', rim: '#e879f9', core: '#38e8ff', eye: '#f472b6' }, // 4: Prism Seraph
      { hull: '#090d16', rim: '#ff3358', core: '#c074ff', eye: '#fde047' }, // 5: OVERSEER-9 OMEGA
    ];
    for (let row = 0; row < ROWS; row++) {
      const th = themes[row];
      for (let col = 0; col < COLS; col++) {
        const tau = (col / COLS) * Math.PI * 2;
        const cx = col * FW + FW / 2;
        const cy = row * FH + FH / 2;
        g.save();
        g.translate(cx, cy);

        // Thruster / Wing pods
        for (const s of [-1, 1]) {
          g.fillStyle = th.rim;
          g.beginPath();
          g.moveTo(s * 44, -10);
          g.lineTo(s * (58 + (row === 5 ? 12 : 0)), 20 + Math.sin(tau * 4) * 8);
          g.lineTo(s * 30, 12);
          g.closePath();
          g.fill();
        }

        // Bottom Drill / Claw / Prism Array
        if (row === 4) {
          // Prism Seraph floating crystals
          for (const s of [-28, 0, 28]) {
            g.fillStyle = '#e879f9';
            g.beginPath();
            g.moveTo(s - 8, 28);
            g.lineTo(s, 62 + Math.sin(tau * 2 + s) * 6);
            g.lineTo(s + 8, 28);
            g.closePath();
            g.fill();
          }
        } else {
          g.fillStyle = '#94a3b8';
          g.beginPath();
          g.moveTo(-26, 24);
          g.lineTo(0, 68);
          g.lineTo(26, 24);
          g.closePath();
          g.fill();
          g.strokeStyle = '#0f172a';
          g.lineWidth = 3;
          for (let i = 0; i < 4; i++) {
            const dy = 28 + ((i * 9 + col * 2) % 34);
            const hw = Math.max(3, (68 - dy) * 0.6);
            g.beginPath();
            g.moveTo(-hw, dy);
            g.lineTo(hw, dy + 4);
            g.stroke();
          }
        }

        // Main Armored Chassis
        const hg = g.createRadialGradient(-10, -14, 6, 0, 0, 56);
        hg.addColorStop(0, '#94a3b8');
        hg.addColorStop(0.5, th.hull);
        hg.addColorStop(1, '#020617');
        g.fillStyle = hg;
        g.beginPath();
        g.ellipse(0, 0, row === 5 ? 56 : 50, row === 5 ? 40 : 35, 0, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = th.rim;
        g.lineWidth = 3.2;
        g.stroke();

        // Top Weakpoint Bio-Reactor Core
        const cg = g.createRadialGradient(0, -34, 3, 0, -34, 24);
        cg.addColorStop(0, '#fff');
        cg.addColorStop(0.45, th.core);
        cg.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = cg;
        g.beginPath();
        g.arc(0, -34, 24, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = th.core;
        g.beginPath();
        g.arc(0, -32, 14 + Math.sin(tau * 2) * 1.8, Math.PI, Math.PI * 2);
        g.fill();
        g.strokeStyle = '#fff';
        g.lineWidth = 2;
        g.stroke();

        // Scanning Cyber-Eye
        g.fillStyle = th.eye;
        g.beginPath();
        g.ellipse(Math.sin(tau) * 12, 3, 13, 8, 0, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = '#fff';
        g.beginPath();
        g.arc(Math.sin(tau) * 12 - 3, 1, 3.2, 0, Math.PI * 2);
        g.fill();
        g.restore();
      }
    }
    return { canvas: c, fw: FW, fh: FH, cols: COLS, rows: ROWS };
  }

  private buildSpiderAtlas(): SpriteSheet {
    const FW = 96, FH = 96, COLS = 16, ROWS = 4;
    const c = this.mk(FW * COLS, FH * ROWS), g = c.getContext('2d')!;
    for (let row = 0; row < ROWS; row++) for (let col = 0; col < COLS; col++) {
      const t = col / COLS, tau = t * Math.PI * 2, cx = col * FW + FW / 2, cy = row * FH + FH / 2;
      g.save(); g.translate(cx, cy);
      if (row === 2) g.scale(1.22, 0.78);
      if (row === 3) { g.rotate(t * 3.4); g.globalAlpha = Math.max(0.15, 1 - t * 0.85); g.scale(1 + t * 0.45, 1 - t * 0.55); }
      g.lineCap = 'round';
      for (const side of [-1, 1]) for (let l = 0; l < 4; l++) {
        const p = tau + l * 1.15 + (side > 0 ? Math.PI : 0), lift = Math.sin(p) * (row === 1 ? 10 : 6.5);
        const bx = side * 12, by = -7 + l * 5, mx = side * (26 + Math.cos(p) * 5), my = by - 12 + lift, ex = side * (38 + Math.sin(p) * 4), ey = by + 14 + lift * 0.4;
        g.strokeStyle = '#0f172a'; g.lineWidth = 5.5; g.beginPath(); g.moveTo(bx, by); g.lineTo(mx, my); g.lineTo(ex, ey); g.stroke();
        g.strokeStyle = row === 2 ? '#fca5a5' : '#64748b'; g.lineWidth = 2; g.beginPath(); g.moveTo(bx, by); g.lineTo(mx, my); g.stroke();
      }
      const bob = Math.sin(tau * 2) * 2.5, bg = g.createRadialGradient(-5, -8 + bob, 2, 0, bob, 22);
      bg.addColorStop(0, row >= 2 ? '#fecdd3' : '#7e22ce'); bg.addColorStop(0.55, row >= 2 ? '#dc2626' : '#1e1b2e'); bg.addColorStop(1, '#09090b');
      g.fillStyle = bg; g.beginPath(); g.ellipse(0, -4 + bob, 18, 15, 0, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#c084fc'; g.lineWidth = 1.5; g.stroke();
      g.fillStyle = row === 1 ? '#fde047' : '#ff2a55';
      [-8, -4, -1.5, 1.5, 4, 8].forEach((ex, i) => { g.beginPath(); g.arc(ex, 4 + bob + (i === 2 || i === 3 ? 2 : 0), i === 2 || i === 3 ? 2.7 : 1.5, 0, Math.PI * 2); g.fill(); });
      g.restore();
    }
    return { canvas: c, fw: FW, fh: FH, cols: COLS, rows: ROWS };
  }

  private buildBatAtlas(): SpriteSheet {
    const FW = 96, FH = 96, COLS = 16, ROWS = 4;
    const c = this.mk(FW * COLS, FH * ROWS), g = c.getContext('2d')!;
    for (let row = 0; row < ROWS; row++) for (let col = 0; col < COLS; col++) {
      const t = col / COLS, tau = t * Math.PI * 2, cx = col * FW + FW / 2, cy = row * FH + FH / 2;
      g.save(); g.translate(cx, cy);
      if (row === 3) { g.rotate(-t * 4.2); g.globalAlpha = Math.max(0.15, 1 - t * 0.85); }
      const flap = Math.sin(tau) * 20, by = -Math.sin(tau) * 5;
      for (const s of [-1, 1]) {
        const wg = g.createLinearGradient(0, by, s * 42, by + flap);
        wg.addColorStop(0, row >= 2 ? '#ef4444' : '#6d28d9'); wg.addColorStop(1, '#1e1b4b');
        g.fillStyle = wg; g.beginPath(); g.moveTo(s * 6, by - 5); g.quadraticCurveTo(s * 24, by - 19 + flap, s * 43, by + flap);
        g.quadraticCurveTo(s * 30, by + 10 + flap * 0.5, s * 17, by + 11); g.quadraticCurveTo(s * 10, by + 13, s * 5, by + 6); g.closePath();
        g.fill(); g.strokeStyle = '#c4b5fd'; g.lineWidth = 1.3; g.stroke();
      }
      g.fillStyle = row >= 2 ? '#dc2626' : '#312e81'; g.beginPath(); g.ellipse(0, by, 12, 14, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = row === 1 ? '#38e8ff' : '#fb7185';
      g.beginPath(); g.arc(-4.5, by - 2, 2.7, 0, Math.PI * 2); g.arc(4.5, by - 2, 2.7, 0, Math.PI * 2); g.fill();
      g.restore();
    }
    return { canvas: c, fw: FW, fh: FH, cols: COLS, rows: ROWS };
  }

  private buildBeetleAtlas(): SpriteSheet {
    const FW = 96, FH = 96, COLS = 16, ROWS = 4;
    const c = this.mk(FW * COLS, FH * ROWS), g = c.getContext('2d')!;
    for (let row = 0; row < ROWS; row++) for (let col = 0; col < COLS; col++) {
      const t = col / COLS, tau = t * Math.PI * 2, cx = col * FW + FW / 2, cy = row * FH + FH / 2;
      g.save(); g.translate(cx, cy);
      if (row === 1) g.scale(1, -1); // Row 1 = Flipped upside-down vulnerable belly!
      if (row === 3) { g.scale(1.25, 0.45); g.globalAlpha = Math.max(0.15, 1 - t * 0.85); }
      for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
        const p = tau + i * 1.45; g.strokeStyle = '#94a3b8'; g.lineWidth = 3.2;
        g.beginPath(); g.moveTo(s * 14, -2 + i * 6); g.lineTo(s * 28, 4 + i * 6 + Math.sin(p) * 5); g.stroke();
      }
      const sh = g.createLinearGradient(-22, -20, 22, 16);
      sh.addColorStop(0, row >= 2 ? '#fca5a5' : (row === 1 ? '#2ef79f' : '#38e8ff'));
      sh.addColorStop(0.5, row >= 2 ? '#b91c1c' : '#0369a1'); sh.addColorStop(1, '#090d18');
      g.fillStyle = sh; g.beginPath(); g.ellipse(0, 3, 23, 17, 0, Math.PI, Math.PI * 2); g.lineTo(23, 13); g.lineTo(-23, 13); g.closePath();
      g.fill(); g.strokeStyle = '#e0f2fe'; g.lineWidth = 1.8; g.stroke();
      // Sharp armored crystal spikes on top!
      g.fillStyle = row === 1 ? '#fde047' : '#ff3358';
      [-11, 0, 11].forEach((sx, i) => { const h = i === 1 ? 16 : 11; g.beginPath(); g.moveTo(sx - 5, -10); g.lineTo(sx, -10 - h); g.lineTo(sx + 5, -10); g.closePath(); g.fill(); });
      g.restore();
    }
    return { canvas: c, fw: FW, fh: FH, cols: COLS, rows: ROWS };
  }

  private buildCrawlerAtlas(): SpriteSheet {
    const FW = 96, FH = 96, COLS = 16, ROWS = 4;
    const c = this.mk(FW * COLS, FH * ROWS), g = c.getContext('2d')!;
    for (let row = 0; row < ROWS; row++) for (let col = 0; col < COLS; col++) {
      const t = col / COLS, tau = t * Math.PI * 2, cx = col * FW + FW / 2, cy = row * FH + FH / 2;
      g.save(); g.translate(cx, cy);
      if (row === 3) { g.rotate(t * 2.5); g.scale(1.25, 0.45); g.globalAlpha = Math.max(0.15, 1 - t * 0.85); }
      const st = Math.sin(tau) * 4.5, gr = g.createRadialGradient(0, -4, 3, 0, 4, 26);
      gr.addColorStop(0, row >= 2 ? '#fecdd3' : '#d9f99d'); gr.addColorStop(0.55, row >= 2 ? '#dc2626' : '#65a30d'); gr.addColorStop(1, '#1a2e05');
      g.fillStyle = gr; g.beginPath(); g.ellipse(-10, 7, 14 + st * 0.4, 11 - st * 0.2, 0, 0, Math.PI * 2);
      g.ellipse(8, 2, 16 - st * 0.3, 15 + st * 0.3, 0, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#ecfccb'; g.lineWidth = 1.6; g.stroke();
      g.fillStyle = '#fde047'; g.beginPath(); g.arc(-8, -3, 3.8, 0, Math.PI * 2); g.arc(2, -10, 4.2, 0, Math.PI * 2); g.fill();
      g.restore();
    }
    return { canvas: c, fw: FW, fh: FH, cols: COLS, rows: ROWS };
  }

  private buildDroneAtlas(): SpriteSheet {
    const FW = 96, FH = 96, COLS = 16, ROWS = 4;
    const c = this.mk(FW * COLS, FH * ROWS), g = c.getContext('2d')!;
    for (let row = 0; row < ROWS; row++) for (let col = 0; col < COLS; col++) {
      const t = col / COLS, tau = t * Math.PI * 2, cx = col * FW + FW / 2, cy = row * FH + FH / 2;
      g.save(); g.translate(cx, cy);
      if (row === 3) { g.rotate(t * 5); g.globalAlpha = Math.max(0.15, 1 - t * 0.85); }
      g.save(); g.rotate(tau * (row === 1 ? 4 : 2)); g.fillStyle = row === 1 ? '#fb923c' : '#94a3b8';
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        g.beginPath(); g.moveTo(Math.cos(a) * 20, Math.sin(a) * 20); g.lineTo(Math.cos(a + 0.25) * 33, Math.sin(a + 0.25) * 33); g.lineTo(Math.cos(a + 0.5) * 20, Math.sin(a + 0.5) * 20); g.closePath(); g.fill();
      }
      g.restore();
      g.fillStyle = '#1e293b'; g.beginPath(); g.arc(0, 0, 19, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#f97316'; g.lineWidth = 2.2; g.stroke();
      g.fillStyle = row === 1 ? '#fde047' : '#ff2a55'; g.beginPath(); g.arc(Math.sin(tau) * 5, 0, 6.5, 0, Math.PI * 2); g.fill();
      g.restore();
    }
    return { canvas: c, fw: FW, fh: FH, cols: COLS, rows: ROWS };
  }

  // NEW ENEMY 6: Cryo-Turret
  private buildTurretAtlas(): SpriteSheet {
    const FW = 96, FH = 96, COLS = 16, ROWS = 4, c = this.mk(FW * COLS, FH * ROWS), g = c.getContext('2d')!;
    for (let row = 0; row < ROWS; row++) for (let col = 0; col < COLS; col++) {
      const tau = (col / COLS) * Math.PI * 2, cx = col * FW + FW / 2, cy = row * FH + FH / 2;
      g.save(); g.translate(cx, cy);
      g.fillStyle = '#0f172a'; rrect(g, -20, -14, 40, 32, 7); g.fill();
      g.strokeStyle = '#67e8f9'; g.lineWidth = 2.5; g.stroke();
      g.fillStyle = row === 1 ? '#fde047' : '#38bdf8';
      g.fillRect(8, -6 + Math.sin(tau) * 2, 22, 12);
      g.beginPath(); g.arc(-3, 2, 9, 0, Math.PI * 2); g.fill();
      g.restore();
    }
    return { canvas: c, fw: FW, fh: FH, cols: COLS, rows: ROWS };
  }

  // NEW ENEMY 7: Spore-Balloon
  private buildSporeAtlas(): SpriteSheet {
    const FW = 96, FH = 96, COLS = 16, ROWS = 4, c = this.mk(FW * COLS, FH * ROWS), g = c.getContext('2d')!;
    for (let row = 0; row < ROWS; row++) for (let col = 0; col < COLS; col++) {
      const tau = (col / COLS) * Math.PI * 2, cx = col * FW + FW / 2, cy = row * FH + FH / 2;
      g.save(); g.translate(cx, cy);
      const s = 1 + Math.sin(tau) * 0.08;
      g.scale(s, 2 - s);
      const gr = g.createRadialGradient(-6, -8, 2, 0, 0, 26);
      gr.addColorStop(0, '#ecfccb'); gr.addColorStop(0.6, '#84cc16'); gr.addColorStop(1, '#14532d');
      g.fillStyle = gr; g.beginPath(); g.arc(0, -2, 24, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#bef264'; g.lineWidth = 2; g.stroke();
      g.restore();
    }
    return { canvas: c, fw: FW, fh: FH, cols: COLS, rows: ROWS };
  }

  // NEW ENEMY 8: Shield-Guard Mech (Hijackable!)
  private buildMechAtlas(): SpriteSheet {
    const FW = 96, FH = 96, COLS = 16, ROWS = 4, c = this.mk(FW * COLS, FH * ROWS), g = c.getContext('2d')!;
    for (let row = 0; row < ROWS; row++) for (let col = 0; col < COLS; col++) {
      const tau = (col / COLS) * Math.PI * 2, cx = col * FW + FW / 2, cy = row * FH + FH / 2;
      g.save(); g.translate(cx, cy);
      g.fillStyle = '#334155'; rrect(g, -18, -22, 36, 42, 8); g.fill();
      g.strokeStyle = '#f97316'; g.lineWidth = 2.4; g.stroke();
      g.fillStyle = '#ff2a55'; g.fillRect(-10, -12, 20, 6);
      // Energy directional riot shield on front (+X)
      g.strokeStyle = '#38e8ff'; g.lineWidth = 4.5;
      g.beginPath(); g.arc(6, 0, 26, -0.95, 0.95); g.stroke();
      void tau;
      g.restore();
    }
    return { canvas: c, fw: FW, fh: FH, cols: COLS, rows: ROWS };
  }

  // NEW ENEMY 9: Void-Leech
  private buildLeechAtlas(): SpriteSheet {
    const FW = 96, FH = 96, COLS = 16, ROWS = 4, c = this.mk(FW * COLS, FH * ROWS), g = c.getContext('2d')!;
    for (let row = 0; row < ROWS; row++) for (let col = 0; col < COLS; col++) {
      const tau = (col / COLS) * Math.PI * 2, cx = col * FW + FW / 2, cy = row * FH + FH / 2;
      g.save(); g.translate(cx, cy);
      g.fillStyle = '#581c87';
      g.beginPath(); g.ellipse(0, Math.sin(tau) * 3, 18, 11, 0, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#e879f9'; g.lineWidth = 2; g.stroke();
      g.fillStyle = '#fde047'; g.beginPath(); g.arc(9, 0, 4, 0, Math.PI * 2); g.fill();
      g.restore();
    }
    return { canvas: c, fw: FW, fh: FH, cols: COLS, rows: ROWS };
  }

  // NEW ENEMY 10: Prism-Sniper
  private buildPrismAtlas(): SpriteSheet {
    const FW = 96, FH = 96, COLS = 16, ROWS = 4, c = this.mk(FW * COLS, FH * ROWS), g = c.getContext('2d')!;
    for (let row = 0; row < ROWS; row++) for (let col = 0; col < COLS; col++) {
      const tau = (col / COLS) * Math.PI * 2, cx = col * FW + FW / 2, cy = row * FH + FH / 2;
      g.save(); g.translate(cx, cy); g.rotate(tau * 0.25);
      g.fillStyle = '#c084fc';
      g.beginPath(); g.moveTo(0, -26); g.lineTo(24, 0); g.lineTo(0, 26); g.lineTo(-24, 0); g.closePath(); g.fill();
      g.strokeStyle = '#fff'; g.lineWidth = 2; g.stroke();
      g.fillStyle = row === 1 ? '#ff3358' : '#38e8ff'; g.beginPath(); g.arc(0, 0, 7, 0, Math.PI * 2); g.fill();
      g.restore();
    }
    return { canvas: c, fw: FW, fh: FH, cols: COLS, rows: ROWS };
  }

  // NEW ENEMY 11: Crystal-Mimic
  private buildMimicAtlas(): SpriteSheet {
    const FW = 96, FH = 96, COLS = 16, ROWS = 4, c = this.mk(FW * COLS, FH * ROWS), g = c.getContext('2d')!;
    for (let row = 0; row < ROWS; row++) for (let col = 0; col < COLS; col++) {
      const tau = (col / COLS) * Math.PI * 2, cx = col * FW + FW / 2, cy = row * FH + FH / 2;
      g.save(); g.translate(cx, cy);
      g.fillStyle = '#0284c7';
      g.beginPath(); g.moveTo(-18, 18); g.lineTo(-8, -22); g.lineTo(6, -26); g.lineTo(20, 18); g.closePath(); g.fill();
      g.strokeStyle = '#7dd3fc'; g.lineWidth = 2; g.stroke();
      if (row >= 1) {
        // Revealed jaws!
        g.fillStyle = '#ff2a55'; g.beginPath(); g.arc(0, 4, 9 + Math.sin(tau * 2) * 2, 0, Math.PI * 2); g.fill();
      }
      g.restore();
    }
    return { canvas: c, fw: FW, fh: FH, cols: COLS, rows: ROWS };
  }

  drawFrame(
    targetCtx: CanvasRenderingContext2D,
    sheetName: string,
    row: number,
    frameFloat: number,
    x: number,
    y: number,
    drawW: number,
    drawH: number,
    flipX = false,
    angle = 0
  ): void {
    const s = this.sheets[sheetName];
    if (!s) return;
    const col = ((Math.floor(frameFloat) % s.cols) + s.cols) % s.cols;
    targetCtx.save();
    targetCtx.translate(x, y);
    if (angle !== 0) targetCtx.rotate(angle);
    if (flipX) targetCtx.scale(-1, 1);
    targetCtx.drawImage(
      s.canvas,
      col * s.fw * SHEET_DENSITY,
      (row % s.rows) * s.fh * SHEET_DENSITY,
      s.fw * SHEET_DENSITY,
      s.fh * SHEET_DENSITY,
      -drawW / 2,
      -drawH / 2,
      drawW,
      drawH
    );
    targetCtx.restore();
  }
}

export const sprites = new WorldAssetFactory();
