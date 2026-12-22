import { DEPTH_LINE, H, SHAFT_L, SHAFT_R, SHAFT_W, W, ZONES } from '../core/Constants';
import { fx } from '../core/ParticlePool';
import type { GameSimulation } from '../game/GameSimulation';
import { input } from '../input/InputManager';
import { softSlime } from '../physics/SoftBodySlime';
import { rpg } from '../rpg/Progression';
import { coach } from '../ui/TutorialCoach';
import type { BossEntity, Enemy, Moves } from '../world/ChunkGenerator';
import { rrect, sprites } from './AssetFactory';
import { cam } from './Camera2D';
import { drawGlow, rgba } from './GlowSprites';
import { LightRig } from './LightRig';
import { WebGLPostFX } from './WebGLPostFX';
import { TIER_COLORS } from './vex/shared';
import { VexTrail } from './vex/Trail';
import { Backdrop, blurredZone, ZONE_PICTURES } from './world/Backdrop';
import { PlatformArt, layStrip } from './world/PlatformArt';
import { PropArt } from './world/PropArt';
import { ShaftArt } from './world/ShaftArt';
import { BAKE, drawStanding, makeCanvas, WORLD_FONT, worldArt } from './world/WorldArt';

const TWO_PI = Math.PI * 2;
const GREEN = '#2ef79f';
const CYAN = '#38e8ff';
const YELLOW = '#fde047';
const RED = '#ff3358';
const VIOLET = '#c074ff';

/** Steps the picture can be rendered at, in pixels per world unit. */
const RESOLUTIONS = [1, 1.25, 1.5, 2] as const;

/**
 * Draws a dive: painted world, creatures, Vex and effects on a 2D canvas, then light and lens on
 * the GPU. Reads the simulation and never changes it.
 */
const GHOST_RAINBOW = ['#ff3358', '#ffbe3b', '#2ef79f', '#38e8ff', '#c074ff'];

export class WorldRenderer {
  private canvas = document.createElement('canvas');
  private ctx = this.canvas.getContext('2d')!;
  private rig = new LightRig();
  private postFx = new WebGLPostFX();
  private fallback: CanvasRenderingContext2D | null = null;
  private backdrop = new Backdrop();
  private platforms = new PlatformArt();
  private shaft = new ShaftArt();
  private props = new PropArt();

  private resolution = 1;
  private ceiling: number = RESOLUTIONS[RESOLUTIONS.length - 1];
  private slow = 0;
  private surround = document.getElementById('backfill');
  private surroundZone = -1;
  private hurtEdge: HTMLCanvasElement | null = null;
  private bridgeSprite: HTMLCanvasElement | null = null;
  private bridgeRevision = -1;

  constructor(private sim: GameSimulation, private display: HTMLCanvasElement) {
    worldArt.load(ZONE_PICTURES);
    this.canvas.width = W;
    this.canvas.height = H;
    const gl = typeof WebGL2RenderingContext !== 'undefined';
    if (!gl || !this.postFx.init(display, this.canvas, this.rig.canvas)) this.fallback = display.getContext('2d');
    addEventListener('resize', this.fit);
    this.fit();
  }

  // ---------------------------------------------------------------- Resolution

  /** Matches the pixels of the screen, up to what the machine has shown it can handle. */
  private fit = (): void => {
    const css = this.display.clientHeight || innerHeight;
    const wanted = (css * devicePixelRatio) / H;
    const pick = RESOLUTIONS.find((r) => r >= wanted - 0.08) ?? 2;
    this.setResolution(Math.min(pick, this.ceiling));
  };

  private setResolution(r: number): void {
    if (r === this.resolution) return;
    this.resolution = r;
    this.canvas.width = Math.round(W * r);
    this.canvas.height = Math.round(H * r);
    this.postFx.resize(r);
    worldArt.setScale(r);
    if (this.fallback) {
      this.display.width = this.canvas.width;
      this.display.height = this.canvas.height;
    }
  }

  /** Steps down after about a second of frames under 50 a second. Never back up in the same visit. */
  private watchSpeed(frame: number): void {
    this.slow = Math.max(0, this.slow + (frame > 1 / 50 ? Math.min(frame, 0.1) : -frame * 1.5));
    if (this.slow < 1.1) return;
    this.slow = 0;
    if (this.resolution > 1) {
      this.ceiling = RESOLUTIONS[RESOLUTIONS.indexOf(this.resolution as 1) - 1] ?? 1;
      this.fit();
    } else this.postFx.bloom = 0;
  }

  // ---------------------------------------------------------------- Frame

  render(alpha: number, frame: number): void {
    const { ctx, sim } = this;
    const p = sim.player;
    const playing = sim.mode === 'playing';
    if (playing) this.watchSpeed(frame);
    this.postFx.resize(this.resolution);

    // The screen refreshes between two steps of the simulation, so everything is drawn part of a
    // step back. Without this the shaft would jerk by whole steps while Vex glides.
    const back = (this.back = playing && sim.stepTime > 0 ? 1 - alpha : 0);
    const lag = sim.scrolled * back;
    const rx = (playing ? p.x + (p.prevX - p.x) * back : p.x) + p.slipX;
    const ry = (playing ? p.y + (p.prevY - p.y) * back : p.y) + p.slipY;
    /** Vex's height among the things that scroll, which are drawn `lag` lower than they are. */
    const wy = ry - lag;
    const seen = (sim.travel - lag) / 26;
    const t = sim.time;
    const fever = rpg.feverTimer > 0;

    if (this.surroundZone !== sim.zoneIdx && this.surround) {
      const url = blurredZone(sim.zoneIdx);
      if (url) {
        this.surround.style.backgroundImage = url;
        this.surroundZone = sim.zoneIdx;
      }
    }

    ctx.setTransform(this.resolution, 0, 0, this.resolution, 0, 0);
    ctx.save();
    ctx.translate(W / 2 + cam.shakeX, H / 2 + cam.shakeY);
    ctx.scale(cam.zoom, cam.zoom);
    ctx.rotate(cam.rot);
    ctx.translate(-W / 2 + cam.offX, -H / 2 + cam.offY);

    this.backdrop.render(ctx, sim.zoneIdx, seen, t, sim.scrollSpeed, fever);
    ctx.save();
    ctx.translate(0, lag);
    this.backdrop.renderDepthMarks(ctx, sim.depth);
    this.props.lanterns(ctx, sim.lanterns, t);

    for (const pl of sim.platforms) {
      if (pl.y < -70 || pl.y > H + 70 || pl.broken) continue;
      const dx = this.behindX(pl);
      if (dx) ctx.translate(dx, 0);
      this.platforms.draw(ctx, pl, sim.zoneIdx, t);
      if (dx) ctx.translate(-dx, 0);
    }
    this.breakableHints(rx, wy);
    this.icicles();

    for (const pr of sim.worldProps) {
      if (pr.y < -80 || pr.y > H + 80) continue;
      const dx = pr.plat ? this.behindX(pr.plat) : 0;
      if (dx) ctx.translate(dx, 0);
      this.props.shadow(ctx, sim.platforms, pr.x, pr.y, 30);
      this.props.prop(ctx, pr, t, rpg.keys);
      if (dx) ctx.translate(-dx, 0);
    }
    this.recordLine();
    this.props.pickups(ctx, sim.pickups, t, back);
    if (sim.checkpointPhase !== 'none') this.bridge();

    for (const e of sim.enemies) {
      const dx = this.behindX(e);
      const dy = this.behindY(e);
      ctx.translate(dx, dy);
      this.enemy(e, rx - dx, wy - dy);
      ctx.translate(-dx, -dy);
    }
    if (sim.activeBoss) {
      const dx = this.behindX(sim.activeBoss);
      const dy = this.behindY(sim.activeBoss);
      ctx.translate(dx, dy);
      this.boss(sim.activeBoss);
      ctx.translate(-dx, -dy);
    }
    this.beams();
    this.projectiles();
    this.trails(rx, wy, frame);
    this.vex(rx, wy);

    fx.renderWorld(ctx, sim.stepTime * back);
    ctx.restore();
    this.shaft.renderWalls(ctx, sim.zoneIdx, seen);
    ctx.save();
    ctx.translate(0, lag);
    this.shaft.renderSecrets(ctx, sim.secrets, t);
    this.shaft.renderDecals(ctx, sim.wallDecals);
    ctx.restore();
    if (sim.checkpointPhase !== 'lab_intro') this.shaft.renderCrusher(ctx, ry, t);
    ctx.save();
    ctx.translate(0, lag);
    fx.renderTexts(ctx);
    this.coachMarks();
    ctx.restore();
    ctx.restore();

    this.reticle(rx, ry);
    this.screenEffects();

    this.rig.update(sim, rx, wy, lag);
    if (this.postFx.enabled) {
      this.postFx.present(
        this.rig.lights,
        this.rig.count,
        rx + cam.offX + cam.shakeX,
        ry + cam.offY + cam.shakeY,
        p.r,
        t,
        cam.chroma,
        cam.glitch,
        sim.zoneIdx,
        fever,
        p.chronoFieldTimer > 0,
        cam.waveUvX,
        cam.waveUvY,
        cam.waveProg
      );
    } else if (!this.postFx.initializing) {
      this.fallback ??= this.display.getContext('2d');
      this.fallback?.drawImage(this.canvas, 0, 0, this.display.width, this.display.height);
    }
  }

  /** How much of a step things are drawn behind where they are, 0..1. */
  private back = 0;

  private behindX = (o: Moves): number => (o.fromX === undefined ? 0 : (o.fromX - o.x) * this.back);
  private behindY = (o: Moves): number => (o.fromY === undefined ? 0 : (o.fromY - o.y) * this.back);

  // ---------------------------------------------------------------- World

  /** Dashed frame around floors a stomp-dash would go straight through. */
  private breakableHints(rx: number, ry: number): void {
    const { ctx, sim } = this;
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
      this.props.sign(ctx, 'Krossbar', '#dbe3ff', pl.x + pl.w / 2, pl.y - 10, 16);
    }
  }

  private icicles(): void {
    const { ctx } = this;
    for (const ic of this.sim.icicles) {
      const x = ic.x + (ic.state === 'shaking' ? (Math.random() - 0.5) * 5 : 0);
      ctx.fillStyle = '#7fdcf2';
      ctx.beginPath();
      ctx.moveTo(x - 9, ic.y - 14);
      ctx.lineTo(x + 9, ic.y - 14);
      ctx.lineTo(x, ic.y + 22);
      ctx.fill();
      ctx.fillStyle = '#e9fbff';
      ctx.beginPath();
      ctx.moveTo(x - 6, ic.y - 14);
      ctx.lineTo(x - 1, ic.y - 14);
      ctx.lineTo(x - 1, ic.y + 13);
      ctx.fill();
      if (ic.state !== 'hanging') drawGlow(ctx, '#a5f3fc', x, ic.y, 34, 0.5);
    }
  }

  private recordLine(): void {
    const { ctx, sim } = this;
    if (sim.prevBestDepthAtRunStart < 25 || sim.passedBestRecordThisRun) return;
    const y = DEPTH_LINE + (sim.prevBestDepthAtRunStart - sim.depth) * 26;
    if (y < 40 || y > H + 40) return;
    drawGlow(ctx, YELLOW, W / 2, y, SHAFT_W / 2, 0.28, 16);
    ctx.fillStyle = YELLOW;
    for (let x = SHAFT_L; x < SHAFT_R; x += 26) ctx.fillRect(x, y - 1.2, 16, 2.4);
    ctx.textAlign = 'left';
    ctx.font = `800 22px ${WORLD_FONT}`;
    ctx.lineWidth = 6;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(4,8,11,0.9)';
    const text = `Ditt rekord ${sim.prevBestDepthAtRunStart} m`;
    ctx.strokeText(text, SHAFT_L + 26, y - 9);
    ctx.fillText(text, SHAFT_L + 26, y - 9);
  }

  /** The bridge at an outpost: two hatch doors with Kaelen's equipment standing on them. */
  private bridge(): void {
    const { ctx, sim } = this;
    const y = sim.bridge.y;
    const gap = sim.bridge.openGap / 2;
    const leaf = SHAFT_W / 2;
    if (this.bridgeRevision !== worldArt.revision) {
      this.bridgeRevision = worldArt.revision;
      this.bridgeSprite = null;
    }
    if (!this.bridgeSprite) {
      const [c, g] = makeCanvas(leaf * BAKE, 52 * BAKE);
      g.scale(BAKE, BAKE);
      const img = worldArt.image('pl_bridge');
      if (img) layStrip(g, img, 0, 1, leaf, 46);
      else {
        g.fillStyle = '#0f766e';
        g.fillRect(0, 1, leaf, 28);
      }
      g.fillStyle = 'rgba(200,255,238,0.9)';
      g.fillRect(3, 0, leaf - 6, 2);
      this.bridgeSprite = c;
    }
    const s = this.bridgeSprite;
    ctx.save();
    ctx.beginPath();
    ctx.rect(SHAFT_L, y - 4, SHAFT_W, 70);
    ctx.clip();
    ctx.drawImage(s, SHAFT_L - gap, y - 1, leaf, 52);
    ctx.drawImage(s, W / 2 + gap, y - 1, leaf, 52);
    ctx.restore();

    if (sim.checkpointPhase === 'retracting') return;
    const standing = (id: Parameters<typeof drawStanding>[1], size: number, x: number, glow: string) => {
      drawGlow(ctx, glow, x, y - size * 0.45, size * 0.9, 0.34);
      drawGlow(ctx, '#000000', x, y + 1, size * 0.5, 0.9, 8);
      drawStanding(ctx, id, size, x, y + 2);
    };
    const bob = Math.sin(sim.time * 3) * 2;
    if (sim.checkpointPhase === 'lab_intro') {
      standing('tab_genetics', 128, W / 2 - 230, CYAN);
      this.props.sign(ctx, 'Tank 09', '#bdefff', W / 2 - 230, y - 138 + bob, 20);
    }
    standing('pr_autodoc', 116, W / 2 + 230, GREEN);
    this.props.sign(ctx, `Ripperdoc  ${input.glyph('interact')}`, '#a9ffd8', W / 2 + 230, y - 126 + bob, 22);
    this.props.sign(ctx, `Öppna luckan  ${input.glyph('leave')}`, '#ffdc8a', W / 2, y + 74 + bob, 24);
  }

  // ---------------------------------------------------------------- Creatures

  private enemy(e: Enemy, rx: number, ry: number): void {
    const { ctx, sim } = this;
    if (e.y < -90 || e.y > H + 90) return;
    const t = sim.time;
    if (!e.dead) this.props.shadow(ctx, sim.platforms, e.x, e.y, 34);

    if (e.type === 'drone' && e.telegraphTimer > 0 && !e.dead) {
      drawGlow(ctx, RED, W / 2, e.y, SHAFT_W / 2, 0.4, 14);
      ctx.fillStyle = 'rgba(255,120,140,0.85)';
      ctx.fillRect(SHAFT_L, e.y - 1, SHAFT_W, 2);
    }

    let row = e.dead ? 3 : e.hurtTimer > 0 ? 2 : e.attackTimer > 0 || e.telegraphTimer > 0 ? 1 : 0;
    if (e.type === 'beetle') row = e.dead ? 3 : e.hurtTimer > 0 ? 2 : e.flippedTimer > 0 ? 1 : 0;

    if (!e.dead && (e.elite !== 'none' || e.isHoloDummy)) {
      const col = e.isHoloDummy ? CYAN : e.elite === 'overclocked' ? YELLOW : e.elite === 'vampiric' ? RED : VIOLET;
      drawGlow(ctx, col, e.x, e.y, e.r + 34, 0.5 + 0.15 * Math.sin(t * 9));
      ctx.strokeStyle = col;
      ctx.lineWidth = 2.4;
      if (e.isHoloDummy) ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.r + 9 + Math.sin(t * 12) * 2, 0, TWO_PI);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Light from behind lifts dark creatures off the dark rock.
    if (!e.dead) drawGlow(ctx, ZONES[sim.zoneIdx].accent, e.x, e.y, e.r + 30, 0.34);
    sprites.drawFrame(ctx, e.type, row, e.anim, e.x, e.y, 72, 72, e.vx < 0, e.dead ? 0 : e.vx * 0.0009);
    if (e.dead) return;

    // Ring that tightens as Vex comes down on it: green or red tells if the stomp works.
    if (sim.player.vy > 55 && ry < e.y && Math.abs(rx - e.x) < 70 && e.y - ry < 142) {
      const near = 1 - (e.y - ry) / 142;
      const armored = (e.type === 'beetle' || e.elite === 'shielded') && e.flippedTimer <= 0 && !sim.player.meteorSlamActive;
      const open = e.type === 'beetle' && e.flippedTimer > 0;
      ctx.strokeStyle = armored ? RED : open ? GREEN : near > 0.62 ? '#ffbe3b' : 'rgba(56,232,255,0.72)';
      ctx.lineWidth = near > 0.62 || armored ? 3.4 : 2;
      ctx.beginPath();
      ctx.arc(e.x, e.y, 46 - near * 19, 0, TWO_PI);
      ctx.stroke();
      if (armored || open) this.props.sign(ctx, armored ? 'Pansar' : 'Krossa', armored ? '#ffc2cb' : '#a9ffd8', e.x, e.y - 40, 17);
    }
    if (e.hp < e.maxHp) this.bar(e.x, e.y - 36, 42, e.hp / e.maxHp);
  }

  private bar(x: number, y: number, w: number, v: number): void {
    const { ctx } = this;
    ctx.fillStyle = 'rgba(3,6,9,0.85)';
    ctx.fillRect(x - w / 2 - 1.5, y - 1.5, w + 3, 7);
    ctx.fillStyle = RED;
    ctx.fillRect(x - w / 2, y, w * Math.max(0, v), 4);
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fillRect(x - w / 2, y, w * Math.max(0, v), 1.3);
  }

  private boss(b: BossEntity): void {
    const { ctx, sim } = this;
    const t = sim.time;
    ctx.lineCap = 'round';

    for (const web of b.cryoWebs) {
      const sag = web.y + Math.sin(t * 12) * 6;
      ctx.beginPath();
      ctx.moveTo(web.x1, web.y);
      ctx.quadraticCurveTo(W / 2, sag, web.x2, web.y);
      ctx.strokeStyle = 'rgba(103,232,249,0.3)';
      ctx.lineWidth = 12;
      ctx.stroke();
      ctx.strokeStyle = '#c9f6ff';
      ctx.lineWidth = 3;
      ctx.stroke();
    }

    if ((b.tier === 3 && b.phase >= 2) || (b.tier === 5 && b.phase >= 3)) {
      const beams = b.tier === 5 ? 2 : 4;
      ctx.beginPath();
      for (let i = 0; i < beams; i++) {
        const a = b.laserAngle + (i / beams) * TWO_PI;
        ctx.moveTo(b.x, b.y);
        ctx.lineTo(b.x + Math.cos(a) * 540, b.y + Math.sin(a) * 540);
      }
      for (const [w, c] of [[24, 'rgba(255,51,88,0.24)'], [10, 'rgba(255,51,88,0.85)'], [3.5, '#fff0c2']] as const) {
        ctx.lineWidth = w;
        ctx.strokeStyle = c;
        ctx.stroke();
      }
    }
    ctx.lineCap = 'butt';

    if (b.tier === 4 && b.phase >= 2) {
      ctx.globalAlpha = 0.48;
      for (let i = 0; i < b.clonePositions.length; i++) {
        const cl = b.clonePositions[i];
        if (cl.alive && i !== b.trueCloneIdx) sprites.drawFrame(ctx, 'boss', b.tier, b.anim, cl.x, cl.y, 152, 152, b.vx < 0);
      }
      ctx.globalAlpha = 1;
    }

    const size = b.tier === 5 ? 176 : 156;
    this.props.shadow(ctx, sim.platforms, b.x, b.y, 84);
    drawGlow(ctx, ZONES[Math.min(ZONES.length - 1, b.tier)].accent, b.x, b.y, size * 0.95, 0.4 + 0.08 * Math.sin(t * 4));
    sprites.drawFrame(ctx, 'boss', b.tier, b.anim, b.x, b.y, size, size, b.vx < 0, b.vx * 0.0007);
    // The weak spot.
    const col = b.actionState === 'stunned' ? YELLOW : GREEN;
    drawGlow(ctx, col, b.x, b.y - 34, 34, 0.5);
    ctx.strokeStyle = col;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.arc(b.x, b.y - 34, 18 + Math.sin(t * 11) * 4, 0, TWO_PI);
    ctx.stroke();

    if (b.tier === 2 && b.acidLevel > 5) this.acidTide(b.acidLevel, t);
  }

  private acidTide(level: number, t: number): void {
    const { ctx } = this;
    const top = H - level;
    const wave = (x: number) => top + Math.sin(x * 0.022 + t * 2.6) * 5 + Math.sin(x * 0.051 - t * 3.7) * 3;
    ctx.beginPath();
    ctx.moveTo(SHAFT_L, H + 30);
    for (let x = SHAFT_L; x <= SHAFT_R; x += 24) ctx.lineTo(x, wave(x));
    ctx.lineTo(SHAFT_R, H + 30);
    ctx.fillStyle = 'rgba(58,110,14,0.86)';
    ctx.fill();
    ctx.beginPath();
    for (let x = SHAFT_L; x <= SHAFT_R; x += 24) x === SHAFT_L ? ctx.moveTo(x, wave(x)) : ctx.lineTo(x, wave(x));
    ctx.strokeStyle = '#d9ff72';
    ctx.lineWidth = 4;
    ctx.stroke();
    drawGlow(ctx, '#b8ff2e', W / 2, top, SHAFT_W * 0.6, 0.5, 70);
  }

  // ---------------------------------------------------------------- Shots, trails and Vex

  private beams(): void {
    const { ctx } = this;
    ctx.lineCap = 'round';
    for (const b of this.sim.beams) {
      const k = b.life / b.maxLife;
      ctx.beginPath();
      ctx.moveTo(b.x1, b.y1);
      ctx.lineTo(b.x2, b.y2);
      ctx.strokeStyle = b.color;
      ctx.globalAlpha = k * 0.28;
      ctx.lineWidth = 32 * k;
      ctx.stroke();
      ctx.globalAlpha = k;
      ctx.lineWidth = 13 * k;
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 5 * k;
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.lineCap = 'butt';
  }

  private projectiles(): void {
    const { ctx, sim } = this;
    for (const pj of sim.projectiles) {
      const x = pj.x + this.behindX(pj);
      const y = pj.y + this.behindY(pj);
      if (pj.kind === 'saw') {
        drawGlow(ctx, GREEN, x, y, 24, 0.4);
        sprites.drawFrame(ctx, 'saw', 0, sim.time * 42 + x * 0.1, x, y, 26, 26);
      } else if (pj.kind === 'graviton') {
        drawGlow(ctx, VIOLET, x, y, pj.r * 3, 0.8);
        ctx.fillStyle = '#090214';
        ctx.beginPath();
        ctx.arc(x, y, pj.r, 0, TWO_PI);
        ctx.fill();
        ctx.strokeStyle = '#e3c4ff';
        ctx.lineWidth = 2.6;
        ctx.stroke();
      } else if (pj.kind === 'smart' || (pj.kind === 'pellet' && pj.fromPlayer)) {
        // A streak along the direction of travel.
        const col = pj.kind === 'smart' ? CYAN : pj.color;
        const v = Math.hypot(pj.vx, pj.vy) || 1;
        const dx = pj.vx / v;
        const dy = pj.vy / v;
        drawGlow(ctx, col, x, y, 17, 0.6);
        ctx.strokeStyle = col;
        ctx.lineCap = 'round';
        ctx.lineWidth = 3.4;
        ctx.beginPath();
        ctx.moveTo(x - dx * 17, y - dy * 17);
        ctx.lineTo(x + dx * 3, y + dy * 3);
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x - dx * 6, y - dy * 6);
        ctx.lineTo(x + dx * 4, y + dy * 4);
        ctx.stroke();
        ctx.lineCap = 'butt';
      } else if (pj.kind === 'cryo') {
        drawGlow(ctx, '#67e8f9', x, y, pj.r * 2.6, 0.7);
        ctx.fillStyle = '#0c4a5e';
        ctx.strokeStyle = '#a8f2ff';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(x, y, pj.r, 0, TWO_PI);
        ctx.fill();
        ctx.stroke();
        drawGlow(ctx, '#ffffff', x - 3, y - 3, pj.r * 0.7, 0.95);
        // The small roof means it can be jumped on.
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(x - 5, y - pj.r - 4);
        ctx.lineTo(x, y - pj.r - 8);
        ctx.lineTo(x + 5, y - pj.r - 4);
        ctx.stroke();
      } else {
        drawGlow(ctx, pj.color, x, y, pj.r * 3, 0.75);
        ctx.fillStyle = pj.color;
        ctx.beginPath();
        ctx.arc(x, y, pj.r, 0, TWO_PI);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(x, y, pj.r * 0.45, 0, TWO_PI);
        ctx.fill();
      }
    }
  }

  private trail = new VexTrail();
  private trailTravel = 0;

  private trails(rx: number, ry: number, frame: number): void {
    const { ctx, sim, trail } = this;
    const p = this.sim.player;
    for (const st of p.gooStrands) {
      const k = st.life / st.maxLife;
      ctx.globalAlpha = k;
      ctx.strokeStyle = st.color;
      ctx.lineWidth = 5.5 * k;
      ctx.beginPath();
      ctx.moveTo(rx, ry + 8);
      ctx.quadraticCurveTo((rx + st.ax) / 2, (ry + st.ay) / 2 + 12, st.ax, st.ay);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    const move = sim.tricks.current;
    const fever = rpg.feverTimer > 0;
    const chrono = p.chronoFieldTimer > 0;
    const scrolled = sim.travel - this.trailTravel;
    this.trailTravel = sim.travel;
    if (Math.abs(scrolled) > 200) trail.clear();
    trail.update(sim.mode === 'playing' ? frame : 0, scrolled);
    if ((move && !p.onGround) || p.dashTimer > 0 || p.grappleActive || p.meteorSlamActive) trail.point(rx, ry);
    if (p.dashTimer > 0 || fever || chrono || (move && move.tier >= 1) || p.meteorSlamActive) {
      const color =
        chrono && sim.stats.sw.hasSandevistan
          ? GHOST_RAINBOW[Math.floor(sim.time * 28) % GHOST_RAINBOW.length]
          : fever
          ? '#fde047'
          : p.meteorSlamActive
          ? '#818cf8'
          : TIER_COLORS[move ? move.tier : 1];
      trail.ghost(rx, ry, softSlime.pose.angle, p.squishX * 0.94, p.squishY * 0.94, color);
    }
    trail.draw(ctx, rx, ry, p.r, p.meteorSlamActive ? '#818cf8' : TIER_COLORS[move ? move.tier : sim.tricks.tier]);
  }

  private vex(rx: number, ry: number): void {
    const { ctx, sim } = this;
    const p = sim.player;
    const t = sim.time;
    if (sim.mode === 'playing') this.props.shadow(ctx, sim.platforms, rx, ry, 36);
    const state = sim.slimeStateAt(rx, ry);
    if (p.mitosisTimer > 0) {
      state.x = p.cloneX;
      state.y = p.cloneY;
      softSlime.drawSlimeBody(ctx, state, sim.stats.sw, t, true);
      state.x = rx;
      state.y = ry;
    }
    if (p.hijackTimer > 0) {
      drawGlow(ctx, RED, rx, ry, 64, 0.5);
      sprites.drawFrame(ctx, 'mech', 1, t * 24, rx, ry, 92, 92, p.facing < 0);
      ctx.strokeStyle = RED;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(rx, ry, 36 + Math.sin(t * 25) * 4, 0, TWO_PI);
      ctx.stroke();
    } else softSlime.drawSlimeBody(ctx, state, sim.stats.sw, t, false);
  }

  // ---------------------------------------------------------------- Help and screen effects

  /** Points out the thing the coach is talking about. */
  private coachMarks(): void {
    const { sim } = this;
    const step = coach.activeStep;
    if (sim.mode !== 'playing' || !step) return;
    const seen = (o: { y: number }) => o.y > 50 && o.y < H - 40;
    switch (step) {
      case 'tut_lab_move_jump':
      case 'tut_lab_fire_recoil': {
        const e = sim.enemies.find((o) => !o.dead && seen(o));
        if (!e) return;
        if (step === 'tut_lab_move_jump') this.pointAt(e.x, e.y, `Hoppa på mig: ${input.glyph('jump')}`, GREEN);
        else this.pointAt(e.x, e.y, `Skjut: ${input.glyph('fire')}`, '#fb923c');
        return;
      }
      case 'tut_chest_wood': {
        const c = sim.worldProps.find((o) => !o.broken && !o.opened && o.type === 'chest_wood' && seen(o));
        if (c) this.pointAt(c.x, c.y, 'Öppna kistan', YELLOW);
        return;
      }
      case 'tut_key_pickup': {
        const k = sim.pickups.find((o) => o.kind === 'key' && seen(o));
        if (k) this.pointAt(k.x, k.y, 'Ta nyckeln', YELLOW);
        return;
      }
      case 'tut_chest_locked': {
        const c = sim.worldProps.find((o) => !o.broken && !o.opened && (o.type === 'chest_gold' || o.type === 'chest_cyber') && seen(o));
        if (c) this.pointAt(c.x, c.y, rpg.keys > 0 ? 'Öppna kistan' : 'Kräver en nyckel', c.type === 'chest_cyber' ? CYAN : YELLOW);
        return;
      }
      case 'tut_shaft_beetle': {
        const e = sim.enemies.find((o) => !o.dead && o.type === 'beetle' && seen(o));
        if (e) this.pointAt(e.x, e.y, `Vält den med ${input.glyph('slam')}`, '#ffbe3b');
        return;
      }
      case 'tut_shaft_secret': {
        const s = sim.secrets.find((o) => !o.crackedOpen && seen(o));
        if (s) this.pointAt(s.side === 'L' ? SHAFT_L + 16 : SHAFT_R - 16, s.y + s.h / 2, `Lönnrum, dasha med ${input.glyph('dash')}`, GREEN);
      }
    }
  }

  private pointAt(x: number, y: number, label: string, color: string): void {
    const { ctx, sim } = this;
    const t = sim.time;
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

  private reticle(rx: number, ry: number): void {
    const { ctx, sim } = this;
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

  private screenEffects(): void {
    const { ctx, sim } = this;
    const p = sim.player;
    if (p.vy > 560 || p.dashTimer > 0 || rpg.feverTimer > 0) {
      // Soft streaks rushing past. Stretched glows, so they have no hard ends.
      const run = (sim.time * 1150) % (H + 160);
      const col = rpg.feverTimer > 0 ? YELLOW : '#c8f5ff';
      for (let i = 0; i < 18; i++) {
        const x = SHAFT_L + 20 + ((i * 197) % (SHAFT_W - 40));
        const y = ((i * 173 + run) % (H + 160)) - 80;
        drawGlow(ctx, col, x, H - y, 2.2, 0.32, 34 + (i % 4) * 16);
      }
    }
    if (cam.flashAlpha > 0) {
      ctx.globalAlpha = cam.flashAlpha;
      ctx.fillStyle = cam.flashColor;
      ctx.fillRect(0, 0, W, H);
      ctx.globalAlpha = 1;
    }
    // Low health: the edges beat, the middle stays clear.
    if (sim.mode === 'playing' && rpg.hp > 0 && rpg.hp / rpg.maxHp < 0.3) {
      ctx.globalAlpha = 0.5 + 0.5 * (0.5 + 0.5 * Math.sin(sim.time * 9.5));
      ctx.drawImage(this.lowHealthEdge(), 0, 0, W, H);
      ctx.globalAlpha = 1;
    }
  }

  private lowHealthEdge(): HTMLCanvasElement {
    if (this.hurtEdge) return this.hurtEdge;
    const [c, g] = makeCanvas(300, 200);
    g.scale(300 / W, 200 / H);
    const v = g.createRadialGradient(W / 2, H / 2, H * 0.36, W / 2, H / 2, W * 0.62);
    v.addColorStop(0, rgba('#e11d48', 0));
    v.addColorStop(1, rgba('#e11d48', 0.36));
    g.fillStyle = v;
    g.fillRect(0, 0, W, H);
    this.hurtEdge = c;
    return c;
  }
}

