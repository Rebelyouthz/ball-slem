import { WALL_W } from '../core/Constants';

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
  public wallTiles: HTMLCanvasElement[] = [];
  public props: Record<string, HTMLCanvasElement> = {};

  constructor() {
    this.buildAll();
  }

  private mk(w: number, h: number): HTMLCanvasElement {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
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
    this.sheets.pickups = this.buildPickupAtlas();
    this.sheets.chests = this.buildChestAtlas();
    this.sheets.saw = this.buildBuzzsawAtlas();
    this.sheets.propsAnim = this.buildAnimatedPropsAtlas();
    this.sheets.envFx = this.buildEnvStrips();
    this.buildBiomeWalls();
    this.buildWorldProps();
  }

  private buildBiomeWalls(): void {
    const palettes = [
      { base: '#1e293b', hi: '#475569', lo: '#090d14', vein: '#38e8ff' }, // 0: Shaft 9
      { base: '#13314a', hi: '#38bdf8', lo: '#061320', vein: '#a5f3fc' }, // 1: Frost
      { base: '#1a2e1a', hi: '#4d7c0f', lo: '#091208', vein: '#bef264' }, // 2: Acid
      { base: '#2c1512', hi: '#7c2d12', lo: '#120504', vein: '#fb923c' }, // 3: Magma
      { base: '#1c1642', hi: '#818cf8', lo: '#09071c', vein: '#f0abfc' }, // 4: Crystal Cathedral
      { base: '#221036', hi: '#6b21a8', lo: '#0b0414', vein: '#c074ff' }, // 5: Abyssal Core
    ];
    this.wallTiles = palettes.map((pal, idx) => {
      const c = this.mk(WALL_W + 42, 256);
      const g = c.getContext('2d')!;
      const gr = g.createLinearGradient(0, 0, WALL_W + 20, 0);
      gr.addColorStop(0, pal.lo);
      gr.addColorStop(0.65, pal.base);
      gr.addColorStop(1, pal.hi);
      g.fillStyle = gr;
      g.fillRect(0, 0, WALL_W + 20, 256);
      for (let y = 0; y < 256; y += 32) {
        const jut = Math.sin(y * 0.14) * 6 + (y % 64 === 0 ? 5 : -2);
        g.fillStyle = pal.base;
        g.beginPath();
        g.moveTo(0, y);
        g.lineTo(WALL_W + jut, y + 3);
        g.lineTo(WALL_W + jut + 4, y + 18);
        g.lineTo(WALL_W + jut - 2, y + 31);
        g.lineTo(0, y + 32);
        g.closePath();
        g.fill();
        g.strokeStyle = pal.hi;
        g.lineWidth = 1.6;
        g.beginPath();
        g.moveTo(8, y + 2);
        g.lineTo(WALL_W + jut, y + 3);
        g.stroke();
        g.strokeStyle = 'rgba(0,0,0,0.68)';
        g.lineWidth = 2.2;
        g.beginPath();
        g.moveTo(0, y + 31);
        g.lineTo(WALL_W + jut, y + 31);
        g.stroke();
        if (y % 64 === 0) {
          g.strokeStyle = pal.vein;
          g.lineWidth = 2.5;
          g.shadowColor = pal.vein;
          g.shadowBlur = 10;
          g.beginPath();
          g.moveTo(WALL_W - 26, y + 8);
          g.lineTo(WALL_W - 8, y + 17);
          g.lineTo(WALL_W - 15, y + 27);
          g.stroke();
          g.shadowBlur = 0;
        }
        if (idx === 4 && y % 64 === 32) {
          // Prism shards on Crystal Cathedral walls
          g.fillStyle = '#e879f9';
          g.beginPath();
          g.moveTo(WALL_W - 4, y + 6);
          g.lineTo(WALL_W + 12, y + 14);
          g.lineTo(WALL_W - 4, y + 22);
          g.closePath();
          g.fill();
        } else if (y % 128 === 32) {
          g.fillStyle = '#334155';
          g.fillRect(WALL_W - 14, y, 16, 26);
          g.fillStyle = pal.vein;
          g.beginPath();
          g.arc(WALL_W - 6, y + 6, 2.5, 0, Math.PI * 2);
          g.arc(WALL_W - 6, y + 20, 2.5, 0, Math.PI * 2);
          g.fill();
        }
      }
      return c;
    });
  }

  private buildWorldProps(): void {
    // Crate
    const cr = this.mk(44, 44);
    const cg = cr.getContext('2d')!;
    const wg = cg.createLinearGradient(0, 0, 44, 44);
    wg.addColorStop(0, '#b45309');
    wg.addColorStop(0.5, '#78350f');
    wg.addColorStop(1, '#451a03');
    cg.fillStyle = wg;
    rrect(cg, 3, 3, 38, 38, 4);
    cg.fill();
    cg.strokeStyle = '#d97706';
    cg.lineWidth = 2.5;
    rrect(cg, 4, 4, 36, 36, 4);
    cg.stroke();
    cg.strokeStyle = '#92400e';
    cg.lineWidth = 5;
    cg.beginPath();
    cg.moveTo(7, 7);
    cg.lineTo(37, 37);
    cg.moveTo(37, 7);
    cg.lineTo(7, 37);
    cg.stroke();
    cg.fillStyle = '#38e8ff';
    [[8, 8], [36, 8], [8, 36], [36, 36]].forEach(([x, y]) => {
      cg.beginPath();
      cg.arc(x, y, 2.2, 0, Math.PI * 2);
      cg.fill();
    });
    this.props.crate = cr;

    // TNT
    const tnt = this.mk(44, 48);
    const tg = tnt.getContext('2d')!;
    const rg = tg.createLinearGradient(4, 0, 40, 0);
    rg.addColorStop(0, '#991b1b');
    rg.addColorStop(0.4, '#ef4444');
    rg.addColorStop(0.75, '#dc2626');
    rg.addColorStop(1, '#450a0a');
    tg.fillStyle = rg;
    rrect(tg, 6, 8, 32, 38, 6);
    tg.fill();
    tg.fillStyle = '#1e293b';
    tg.fillRect(5, 14, 34, 5);
    tg.fillRect(5, 34, 34, 5);
    tg.fillStyle = '#fef08a';
    tg.fillRect(8, 21, 28, 11);
    tg.fillStyle = '#7f1d1d';
    tg.font = '950 10px sans-serif';
    tg.textAlign = 'center';
    tg.fillText('TNT', 22, 30);
    tg.strokeStyle = '#fbbf24';
    tg.lineWidth = 2.5;
    tg.beginPath();
    tg.moveTo(22, 8);
    tg.quadraticCurveTo(28, 2, 33, 5);
    tg.stroke();
    this.props.tnt = tnt;

    // Crystal Vein
    const cry = this.mk(52, 44);
    const yg = cry.getContext('2d')!;
    [[-12, 26, -0.35, 12], [0, 34, 0, 14], [12, 24, 0.35, 11]].forEach(([ox, h, rot, w]) => {
      yg.save();
      yg.translate(26 + ox, 40);
      yg.rotate(rot);
      const cg2 = yg.createLinearGradient(0, -h, 0, 0);
      cg2.addColorStop(0, '#ecfeff');
      cg2.addColorStop(0.45, '#38e8ff');
      cg2.addColorStop(1, '#0369a1');
      yg.fillStyle = cg2;
      yg.beginPath();
      yg.moveTo(-w / 2, 0);
      yg.lineTo(-w / 3, -h * 0.7);
      yg.lineTo(0, -h);
      yg.lineTo(w / 3, -h * 0.7);
      yg.lineTo(w / 2, 0);
      yg.closePath();
      yg.fill();
      yg.strokeStyle = '#fff';
      yg.lineWidth = 1.2;
      yg.stroke();
      yg.restore();
    });
    this.props.crystal = cry;

    // Bio-Relic Pod
    const rel = this.mk(44, 48);
    const eg = rel.getContext('2d')!;
    const gg = eg.createRadialGradient(22, 24, 3, 22, 24, 20);
    gg.addColorStop(0, '#fef9c3');
    gg.addColorStop(0.5, '#f59e0b');
    gg.addColorStop(1, 'rgba(0,0,0,0)');
    eg.fillStyle = gg;
    eg.beginPath();
    eg.arc(22, 24, 20, 0, Math.PI * 2);
    eg.fill();
    eg.fillStyle = '#334155';
    rrect(eg, 12, 6, 20, 36, 5);
    eg.fill();
    eg.fillStyle = '#fde047';
    rrect(eg, 15, 12, 14, 24, 3);
    eg.fill();
    eg.strokeStyle = '#fff';
    eg.lineWidth = 1.6;
    rrect(eg, 12, 6, 20, 36, 5);
    eg.stroke();
    this.props.relic = rel;

    // Steam Updraft Vent
    const vnt = this.mk(56, 24);
    const vg = vnt.getContext('2d')!;
    vg.fillStyle = '#334155';
    rrect(vg, 4, 8, 48, 14, 4);
    vg.fill();
    vg.fillStyle = '#38e8ff';
    vg.fillRect(10, 4, 36, 6);
    vg.strokeStyle = '#94a3b8';
    vg.lineWidth = 2;
    rrect(vg, 4, 8, 48, 14, 4);
    vg.stroke();
    this.props.vent = vnt;

    // Cyberpunk Street-Autodoc Pod (In-Shaft Ripperdoc Terminal!)
    const doc = this.mk(56, 64);
    const dg = doc.getContext('2d')!;
    dg.fillStyle = '#0f172a';
    rrect(dg, 6, 8, 44, 52, 8);
    dg.fill();
    dg.strokeStyle = '#2ef79f';
    dg.lineWidth = 2.4;
    dg.stroke();
    dg.fillStyle = 'rgba(46,247,159,0.24)';
    rrect(dg, 11, 14, 34, 28, 4);
    dg.fill();
    // Laser surgical cross
    dg.fillStyle = '#ff3358';
    dg.fillRect(25, 20, 6, 16);
    dg.fillRect(20, 25, 16, 6);
    dg.fillStyle = '#38e8ff';
    dg.font = '950 8px sans-serif';
    dg.textAlign = 'center';
    dg.fillText('RIPPER', 28, 53);
    this.props.autodoc = doc;

    // Cursed Bio-Altar
    const alt = this.mk(50, 56);
    const ag = alt.getContext('2d')!;
    ag.fillStyle = '#1e1028';
    rrect(ag, 8, 18, 34, 36, 5);
    ag.fill();
    ag.strokeStyle = '#c074ff';
    ag.lineWidth = 2;
    ag.stroke();
    ag.fillStyle = '#ff3358';
    ag.beginPath();
    ag.arc(25, 14, 9, 0, Math.PI * 2);
    ag.fill();
    this.props.altar = alt;

    // 1. Unlocked Wooden Treasure Chest (chest_wood)
    const cw = this.mk(52, 42);
    const cwg = cw.getContext('2d')!;
    rrect(cwg, 4, 10, 44, 29, 6);
    cwg.fillStyle = '#78350f';
    cwg.fill();
    cwg.strokeStyle = '#d97706';
    cwg.lineWidth = 2.4;
    cwg.stroke();
    cwg.fillStyle = '#92400e';
    rrect(cwg, 3, 6, 46, 13, 6);
    cwg.fill();
    cwg.stroke();
    // Iron bands & brass latch
    cwg.fillStyle = '#475569';
    cwg.fillRect(11, 6, 5, 33);
    cwg.fillRect(36, 6, 5, 33);
    cwg.fillStyle = '#fbbf24';
    rrect(cwg, 22, 15, 8, 9, 2);
    cwg.fill();
    this.props.chest_wood = cw;

    // 2. Locked Golden Treasure Chest (chest_gold — requires 1 Key!)
    const cgold = this.mk(56, 46);
    const cgg = cgold.getContext('2d')!;
    const gGrad = cgg.createLinearGradient(0, 4, 56, 44);
    gGrad.addColorStop(0, '#fef08a');
    gGrad.addColorStop(0.5, '#f59e0b');
    gGrad.addColorStop(1, '#92400e');
    rrect(cgg, 4, 12, 48, 30, 7);
    cgg.fillStyle = gGrad;
    cgg.fill();
    cgg.strokeStyle = '#ffffff';
    cgg.lineWidth = 2;
    cgg.stroke();
    rrect(cgg, 3, 6, 50, 15, 7);
    cgg.fill();
    cgg.stroke();
    // Ruby trim & glowing keyhole padlock
    cgg.fillStyle = '#dc2626';
    cgg.fillRect(12, 7, 5, 34);
    cgg.fillRect(39, 7, 5, 34);
    cgg.fillStyle = '#0f172a';
    rrect(cgg, 21, 15, 14, 15, 4);
    cgg.fill();
    cgg.strokeStyle = '#fde047';
    cgg.lineWidth = 1.8;
    cgg.stroke();
    cgg.fillStyle = '#fde047';
    cgg.beginPath();
    cgg.arc(28, 21, 2.4, 0, Math.PI * 2);
    cgg.fill();
    cgg.fillRect(27, 22, 2, 5);
    this.props.chest_gold = cgold;

    // 3. Locked Cyber-Vault Blueprint Chest (chest_cyber — unlocks Ripperdoc Blueprints!)
    const ccyb = this.mk(58, 48);
    const cyg = ccyb.getContext('2d')!;
    rrect(cyg, 4, 11, 50, 33, 8);
    cyg.fillStyle = '#0f172a';
    cyg.fill();
    cyg.strokeStyle = '#38e8ff';
    cyg.lineWidth = 2.5;
    cyg.stroke();
    rrect(cyg, 3, 6, 52, 14, 7);
    cyg.fillStyle = '#1e293b';
    cyg.fill();
    cyg.stroke();
    cyg.fillStyle = '#c074ff';
    cyg.fillRect(12, 7, 4, 36);
    cyg.fillRect(42, 7, 4, 36);
    cyg.fillStyle = '#020617';
    rrect(cyg, 20, 15, 18, 16, 4);
    cyg.fill();
    cyg.strokeStyle = '#2ef79f';
    cyg.lineWidth = 1.8;
    cyg.stroke();
    cyg.fillStyle = '#2ef79f';
    cyg.font = '950 9px sans-serif';
    cyg.textAlign = 'center';
    cyg.fillText('BP', 29, 26);
    this.props.chest_cyber = ccyb;

    // 4. Mythic Omega Treasure Chest (chest_mythic — supreme gold/violet vault!)
    const cmyt = this.mk(62, 52);
    const cmg = cmyt.getContext('2d')!;
    const mGrad = cmg.createLinearGradient(0, 4, 62, 50);
    mGrad.addColorStop(0, '#3b0764');
    mGrad.addColorStop(0.5, '#1e1b4b');
    mGrad.addColorStop(1, '#090414');
    rrect(cmg, 4, 12, 54, 35, 8);
    cmg.fillStyle = mGrad;
    cmg.fill();
    cmg.strokeStyle = '#fde047';
    cmg.lineWidth = 2.6;
    cmg.stroke();
    rrect(cmg, 3, 6, 56, 15, 8);
    cmg.fill();
    cmg.stroke();
    cmg.fillStyle = '#e879f9';
    cmg.fillRect(13, 7, 5, 39);
    cmg.fillRect(44, 7, 5, 39);
    cmg.fillStyle = '#fde047';
    cmg.beginPath();
    cmg.moveTo(31, 14);
    cmg.lineTo(38, 24);
    cmg.lineTo(31, 34);
    cmg.lineTo(24, 24);
    cmg.closePath();
    cmg.fill();
    this.props.chest_mythic = cmyt;
  }

  /**
   * ★ 16-FRAME ANIMATED TREASURE CHEST SPRITE SHEET (8 ROWS!) ★
   * Even rows (0,2,4,6): Idle breathing & metallic specular sweep (wood, gold, cyber, mythic)
   * Odd rows  (1,3,5,7): Hinged lid popping open with glowing treasure beam & coins!
   */
  private buildChestAtlas(): SpriteSheet {
    const FW = 72;
    const FH = 68;
    const COLS = 16;
    const ROWS = 8;
    const c = this.mk(FW * COLS, FH * ROWS);
    const g = c.getContext('2d')!;
    const styles = [
      { body: '#78350f', lid: '#92400e', rim: '#f59e0b', band: '#475569', core: '#fde047', beam: 'rgba(253,224,71,0.45)' },
      { body: '#b45309', lid: '#f59e0b', rim: '#fef08a', band: '#dc2626', core: '#ffffff', beam: 'rgba(253,224,71,0.72)' },
      { body: '#0f172a', lid: '#1e293b', rim: '#38e8ff', band: '#c074ff', core: '#2ef79f', beam: 'rgba(56,232,255,0.72)' },
      { body: '#1e1038', lid: '#3b0764', rim: '#fde047', band: '#e879f9', core: '#f0abfc', beam: 'rgba(232,121,249,0.78)' },
    ];

    for (let tier = 0; tier < 4; tier++) {
      const st = styles[tier];
      for (let state = 0; state < 2; state++) {
        const row = tier * 2 + state;
        for (let col = 0; col < COLS; col++) {
          const t = col / (COLS - 1);
          const tau = (col / COLS) * Math.PI * 2;
          const cx = col * FW + FW / 2;
          const cy = row * FH + FH / 2 + 8;
          g.save();
          g.translate(cx, cy);

          if (state === 0) {
            const bob = Math.sin(tau) * 1.4;
            g.scale(1 + Math.sin(tau) * 0.02, 1 - Math.sin(tau) * 0.02);
            g.translate(0, bob);
          } else if (col < 4) {
            // Anticipation squash before lid bursts open!
            const sq = Math.sin((col / 4) * Math.PI) * 0.14;
            g.scale(1 + sq, 1 - sq);
          }

          // Base chest box with 3D bevel
          g.fillStyle = 'rgba(0,0,0,0.45)';
          rrect(g, -25, 13, 50, 7, 3);
          g.fill();

          rrect(g, -24, -8, 48, 25, 5);
          g.fillStyle = st.body;
          g.fill();
          g.strokeStyle = st.rim;
          g.lineWidth = 2.2;
          g.stroke();

          // Vertical reinforcement bands
          g.fillStyle = st.band;
          g.fillRect(-16, -7, 5, 23);
          g.fillRect(11, -7, 5, 23);

          const openProg = state === 1 ? Math.min(1, Math.max(0, (t - 0.12) / 0.55)) : 0;

          // Glowing treasure interior & vertical light beam when opening!
          if (openProg > 0.05) {
            const bg = g.createLinearGradient(0, -8, 0, -42);
            bg.addColorStop(0, st.beam);
            bg.addColorStop(1, 'rgba(0,0,0,0)');
            g.fillStyle = bg;
            g.beginPath();
            g.moveTo(-18, -7);
            g.lineTo(-26 * openProg, -40 * openProg);
            g.lineTo(26 * openProg, -40 * openProg);
            g.lineTo(18, -7);
            g.closePath();
            g.fill();

            // Heap of gold coins & gems visible inside opened chest!
            g.fillStyle = '#fde047';
            for (const ox of [-11, -4, 4, 11]) {
              g.beginPath();
              g.arc(ox, -8, 4.2, Math.PI, Math.PI * 2);
              g.fill();
            }
          }

          // Hinged Lid (tilts upward & backward as openProg -> 1)
          const lidLift = openProg * 14;
          const lidH = Math.max(5, 13 * (1 - openProg * 0.45));
          g.save();
          g.translate(0, -8 - lidLift);
          rrect(g, -25, -lidH, 50, lidH, 6);
          g.fillStyle = st.lid;
          g.fill();
          g.strokeStyle = st.rim;
          g.lineWidth = 2.2;
          g.stroke();

          // Specular metallic sweep across closed chest lid
          if (state === 0) {
            const sweepX = -26 + t * 52;
            g.fillStyle = 'rgba(255,255,255,0.26)';
            g.beginPath();
            g.ellipse(sweepX, -lidH * 0.5, 5, lidH * 0.42, 0.35, 0, Math.PI * 2);
            g.fill();
          }
          g.restore();

          // Front Lock / Core Emblem when closed
          if (openProg < 0.35) {
            g.fillStyle = '#090d16';
            rrect(g, -7, -12, 14, 13, 3);
            g.fill();
            g.strokeStyle = st.rim;
            g.lineWidth = 1.8;
            g.stroke();
            g.fillStyle = st.core;
            g.beginPath();
            g.arc(0, -6, 2.8, 0, Math.PI * 2);
            g.fill();
          }

          g.restore();
        }
      }
    }
    return { canvas: c, fw: FW, fh: FH, cols: COLS, rows: ROWS };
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

  /**
   * FIXES BUG #3: 8 distinct 16-frame animated pickup rows!
   * 0: Gem, 1: Heal, 2: Heavy, 3: Speedy, 4: Sticky, 5: Chrono Gear, 6: Bio-Shield Hex, 7: Core Shard
   */
  private buildPickupAtlas(): SpriteSheet {
    const FW = 56;
    const FH = 56;
    const COLS = 16;
    const ROWS = 10;
    const c = this.mk(FW * COLS, FH * ROWS);
    const g = c.getContext('2d')!;
    const cols = ['#38e8ff', '#fb7185', '#818cf8', '#22d3ee', '#34d399', '#fbbf24', '#e879f9', '#c074ff', '#facc15', '#fde047'];
    const lbls = ['', '+', 'H', 'S', 'K', 'T', '🛡', 'Ω', 'G', '🗝'];
    for (let row = 0; row < ROWS; row++) {
      for (let col = 0; col < COLS; col++) {
        const t = col / COLS;
        const tau = t * Math.PI * 2;
        const cx = col * FW + FW / 2;
        const cy = row * FH + FH / 2;
        g.save();
        g.translate(cx, cy);
        if (row === 0) {
          const w = Math.max(0.26, Math.abs(Math.cos(tau))) * 14;
          const gr = g.createLinearGradient(-w, -17, w, 17);
          gr.addColorStop(0, '#ecfeff');
          gr.addColorStop(0.5, '#38e8ff');
          gr.addColorStop(1, '#0284c7');
          g.fillStyle = gr;
          g.beginPath();
          g.moveTo(0, -18);
          g.lineTo(w, 0);
          g.lineTo(0, 18);
          g.lineTo(-w, 0);
          g.closePath();
          g.fill();
          g.strokeStyle = '#fff';
          g.lineWidth = 1.5;
          g.stroke();
        } else if (row === 8) {
          // Row 8: Spinning Solid Gold Coin (Permanent Meta-Currency!)
          const w = Math.max(0.24, Math.abs(Math.cos(tau))) * 15;
          const cg = g.createLinearGradient(-w, -15, w, 15);
          cg.addColorStop(0, '#fef9c3');
          cg.addColorStop(0.45, '#facc15');
          cg.addColorStop(1, '#b45309');
          g.fillStyle = cg;
          g.beginPath();
          g.ellipse(0, 0, w, 15, 0, 0, Math.PI * 2);
          g.fill();
          g.strokeStyle = '#ffffff';
          g.lineWidth = 1.6;
          g.stroke();
          if (w > 6) {
            g.fillStyle = '#78350f';
            g.font = '950 13px sans-serif';
            g.textAlign = 'center';
            g.textBaseline = 'middle';
            g.fillText('G', 0, 1);
          }
        } else if (row === 9) {
          // Row 9: Glowing Golden Mine Key!
          g.rotate(Math.sin(tau) * 0.22 - 0.45);
          const hl = g.createRadialGradient(0, 0, 2, 0, 0, 22);
          hl.addColorStop(0, 'rgba(253,224,71,0.55)');
          hl.addColorStop(1, 'rgba(0,0,0,0)');
          g.fillStyle = hl;
          g.beginPath();
          g.arc(0, 0, 22, 0, Math.PI * 2);
          g.fill();

          g.strokeStyle = '#fde047';
          g.fillStyle = '#f59e0b';
          g.lineWidth = 3.2;
          g.beginPath();
          g.arc(-9, 0, 7, 0, Math.PI * 2);
          g.stroke();
          g.beginPath();
          g.moveTo(-2, 0);
          g.lineTo(16, 0);
          g.moveTo(9, 0);
          g.lineTo(9, 6);
          g.moveTo(15, 0);
          g.lineTo(15, 8);
          g.stroke();
        } else if (row === 7) {
          // Abyssal Core Chrome Shard (Hexagonal cyber-crystal)
          g.rotate(tau * 0.5);
          const hl = g.createRadialGradient(0, 0, 2, 0, 0, 23);
          hl.addColorStop(0, '#f0abfc');
          hl.addColorStop(1, 'rgba(0,0,0,0)');
          g.fillStyle = hl;
          g.beginPath();
          g.arc(0, 0, 23, 0, Math.PI * 2);
          g.fill();
          g.fillStyle = '#c074ff';
          g.beginPath();
          for (let k = 0; k < 6; k++) {
            const a = (k / 6) * Math.PI * 2;
            const rad = k % 2 === 0 ? 15 : 11;
            if (k === 0) g.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
            else g.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
          }
          g.closePath();
          g.fill();
          g.strokeStyle = '#fff';
          g.lineWidth = 1.8;
          g.stroke();
        } else {
          const pulse = 1 + Math.sin(tau) * 0.09;
          g.scale(pulse, pulse);
          const colH = cols[row];
          const hl = g.createRadialGradient(0, 0, 4, 0, 0, 23);
          hl.addColorStop(0, colH);
          hl.addColorStop(1, 'rgba(0,0,0,0)');
          g.fillStyle = hl;
          g.beginPath();
          g.arc(0, 0, 23, 0, Math.PI * 2);
          g.fill();

          if (row === 5) {
            // Chrono rotating gear teeth
            g.save();
            g.rotate(tau);
            g.strokeStyle = '#fef08a';
            g.lineWidth = 2.4;
            for (let k = 0; k < 8; k++) {
              const a = (k / 8) * Math.PI * 2;
              g.beginPath();
              g.moveTo(Math.cos(a) * 13, Math.sin(a) * 13);
              g.lineTo(Math.cos(a) * 18, Math.sin(a) * 18);
              g.stroke();
            }
            g.restore();
          } else if (row === 6) {
            // Bio-Shield rotating outer hex
            g.save();
            g.rotate(-tau);
            g.strokeStyle = '#f5d0fe';
            g.lineWidth = 2;
            g.beginPath();
            for (let k = 0; k < 6; k++) {
              const a = (k / 6) * Math.PI * 2;
              if (k === 0) g.moveTo(Math.cos(a) * 18, Math.sin(a) * 18);
              else g.lineTo(Math.cos(a) * 18, Math.sin(a) * 18);
            }
            g.closePath();
            g.stroke();
            g.restore();
          }

          g.fillStyle = colH;
          g.beginPath();
          g.arc(0, 0, 13, 0, Math.PI * 2);
          g.fill();
          g.strokeStyle = '#fff';
          g.lineWidth = 2;
          g.stroke();
          g.strokeStyle = 'rgba(255,255,255,0.65)';
          g.lineWidth = 1.4;
          g.beginPath();
          g.ellipse(0, 0, 18, 6, tau, 0, Math.PI * 2);
          g.stroke();
          g.fillStyle = '#030712';
          g.font = '950 12px sans-serif';
          g.textAlign = 'center';
          g.textBaseline = 'middle';
          g.fillText(lbls[row], 0, 1);
        }
        g.restore();
      }
    }
    return { canvas: c, fw: FW, fh: FH, cols: COLS, rows: ROWS };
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

  private buildAnimatedPropsAtlas(): SpriteSheet {
    // 5 rows x 16 frames: 0=TNT (sizzling fuse), 1=Crystal (prism glint), 2=Relic (spinning helix), 3=Vent (turbine+steam), 4=Autodoc (laser scan)
    const FW = 64, FH = 64, COLS = 16, ROWS = 5;
    const c = this.mk(FW * COLS, FH * ROWS), g = c.getContext('2d')!;
    for (let row = 0; row < ROWS; row++) {
      for (let col = 0; col < COLS; col++) {
        const t = col / COLS, tau = t * Math.PI * 2;
        const cx = col * FW + FW / 2, cy = row * FH + FH / 2;
        g.save();
        g.translate(cx, cy);
        if (row === 0) {
          // Row 0: TNT Barrel + animated sizzling spark fuse!
          rrect(g, -16, -15, 32, 36, 5);
          g.fillStyle = '#b91c1c';
          g.fill();
          g.strokeStyle = '#450a0a';
          g.lineWidth = 2;
          g.stroke();
          g.fillStyle = '#1e293b';
          g.fillRect(-16, -7, 32, 4);
          g.fillRect(-16, 8, 32, 4);
          g.fillStyle = '#fef08a';
          g.font = '950 9px sans-serif';
          g.textAlign = 'center';
          g.fillText('TNT', 0, 5);
          // Fuse cord + animated spark burst
          g.strokeStyle = '#d6d3d1';
          g.lineWidth = 2;
          g.beginPath();
          g.moveTo(0, -15);
          g.quadraticCurveTo(5, -23, 8, -21);
          g.stroke();
          const spR = 3.2 + Math.sin(tau * 2) * 1.6;
          g.fillStyle = col % 2 === 0 ? '#fde047' : '#fb923c';
          g.beginPath();
          g.arc(8, -21, spR, 0, Math.PI * 2);
          g.fill();
        } else if (row === 1) {
          // Row 1: Crystal Cluster + travelling prism shimmer!
          const spikes: [number, number, number, string][] = [
            [-9, -0.25, 22, '#0284c7'],
            [9, 0.25, 24, '#0ea5e9'],
            [0, 0, 31, '#38e8ff'],
          ];
          for (const [ox, rot, h, colFill] of spikes) {
            g.save();
            g.translate(ox, 16);
            g.rotate(rot);
            g.fillStyle = colFill;
            g.beginPath();
            g.moveTo(-6, 0);
            g.lineTo(-4, -h * 0.72);
            g.lineTo(0, -h);
            g.lineTo(4, -h * 0.72);
            g.lineTo(6, 0);
            g.closePath();
            g.fill();
            g.strokeStyle = '#e0f2fe';
            g.lineWidth = 1.2;
            g.stroke();
            g.restore();
          }
          const glintY = 10 - t * 26;
          g.fillStyle = '#ffffff';
          g.beginPath();
          g.arc(Math.sin(tau) * 5, glintY, 2.4, 0, Math.PI * 2);
          g.fill();
        } else if (row === 2) {
          // Row 2: Relic Capsule + rotating golden DNA core!
          rrect(g, -11, -19, 22, 38, 6);
          g.fillStyle = '#1e293b';
          g.fill();
          g.strokeStyle = '#fde047';
          g.lineWidth = 2;
          g.stroke();
          rrect(g, -8, -12, 16, 24, 3);
          g.fillStyle = 'rgba(245, 158, 11, 0.28)';
          g.fill();
          for (let k = -2; k <= 2; k++) {
            const sx = Math.sin(tau + k * 0.9) * 5;
            g.fillStyle = k % 2 === 0 ? '#fde047' : '#e879f9';
            g.beginPath();
            g.arc(sx, k * 4, 2.3, 0, Math.PI * 2);
            g.fill();
          }
        } else if (row === 3) {
          // Row 3: Steam Updraft Vent + rising cyan puffs!
          rrect(g, -22, 4, 44, 13, 4);
          g.fillStyle = '#334155';
          g.fill();
          g.strokeStyle = '#94a3b8';
          g.lineWidth = 1.8;
          g.stroke();
          g.fillStyle = '#38e8ff';
          g.fillRect(-16, 1, 32, 4);
          for (let p = 0; p < 3; p++) {
            const prog = (t + p / 3) % 1;
            g.globalAlpha = 1 - prog;
            g.strokeStyle = '#67e8f9';
            g.lineWidth = 2;
            const py = -prog * 22;
            g.beginPath();
            g.arc((p - 1) * 9, py, 3 + prog * 4, Math.PI, Math.PI * 2);
            g.stroke();
          }
          g.globalAlpha = 1;
        } else {
          // Row 4: Street-Autodoc Pod + scanning laser!
          rrect(g, -18, -24, 36, 48, 7);
          g.fillStyle = '#0f172a';
          g.fill();
          g.strokeStyle = '#2ef79f';
          g.lineWidth = 2.2;
          g.stroke();
          rrect(g, -13, -19, 26, 26, 4);
          g.fillStyle = 'rgba(46,247,159,0.22)';
          g.fill();
          g.fillStyle = '#ff3358';
          g.fillRect(-2.5, -13, 5, 14);
          g.fillRect(-7, -8.5, 14, 5);
          const scanY = -17 + ((Math.sin(tau) + 1) * 0.5) * 22;
          g.strokeStyle = '#a7f3d0';
          g.lineWidth = 1.6;
          g.beginPath();
          g.moveTo(-12, scanY);
          g.lineTo(12, scanY);
          g.stroke();
        }
        g.restore();
      }
    }
    return { canvas: c, fw: FW, fh: FH, cols: COLS, rows: ROWS };
  }

  private buildEnvStrips(): SpriteSheet {
    const W2 = 256, H2 = 24;
    const c = this.mk(W2, H2 * 3), g = c.getContext('2d')!;
    const lg = g.createLinearGradient(0, 0, 0, H2);
    lg.addColorStop(0, '#fef08a'); lg.addColorStop(0.32, '#f97316'); lg.addColorStop(0.76, '#7f1d1d'); lg.addColorStop(1, '#290707');
    g.fillStyle = lg; g.fillRect(0, 0, W2, H2);
    for (let i = 0; i < 18; i++) { g.fillStyle = '#1c1917'; g.fillRect(i * 15, 8, 10, 14); }

    const pg = g.createLinearGradient(0, H2, 0, H2 * 2);
    pg.addColorStop(0, '#ecfccb'); pg.addColorStop(0.35, '#84cc16'); pg.addColorStop(0.78, '#365314'); pg.addColorStop(1, '#1a2e05');
    g.fillStyle = pg; g.fillRect(0, H2, W2, H2);
    for (let i = 0; i < 16; i++) { g.fillStyle = 'rgba(236,252,203,0.6)'; g.beginPath(); g.arc(i * 16 + 8, H2 + 6 + (i % 3) * 3, 2.5 + (i % 2), 0, Math.PI * 2); g.fill(); }

    const tg = g.createLinearGradient(0, H2 * 2, 0, H2 * 3);
    tg.addColorStop(0, '#92400e'); tg.addColorStop(0.28, '#57534e'); tg.addColorStop(0.8, '#292524'); tg.addColorStop(1, '#0c0a09');
    g.fillStyle = tg; g.fillRect(0, H2 * 2, W2, H2);
    g.strokeStyle = 'rgba(0,0,0,0.4)'; g.lineWidth = 1.5;
    for (let x = 0; x < W2; x += 32) { g.beginPath(); g.moveTo(x, H2 * 2); g.lineTo(x, H2 * 3); g.stroke(); }
    g.fillStyle = '#38e8ff'; g.fillRect(0, H2 * 2, W2, 3);
    return { canvas: c, fw: W2, fh: H2, cols: 1, rows: 3 };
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
      col * s.fw,
      (row % s.rows) * s.fh,
      s.fw,
      s.fh,
      -drawW / 2,
      -drawH / 2,
      drawW,
      drawH
    );
    targetCtx.restore();
  }
}

export const sprites = new WorldAssetFactory();
