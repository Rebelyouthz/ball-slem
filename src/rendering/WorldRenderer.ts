import { leftBehind } from './world/LeftBehind';
import { lens } from './LensGoo';
import { ACTS } from '../game/dive/Demise';
import { drawAftermath, fetchAftermath } from './world/AftermathArt';
import { drawAct } from './world/DemiseArt';
import { drawSail } from './vex/SailArt';
import { drawMedal } from './world/Medals';
import { flares } from '../core/Flares';
import { SAFER, Watchman } from './Watchman';
import { Spare } from './Spare';
import { quality } from '../platform/Quality';
import { drawMuzzle } from './light/MuzzleFlame';
import { lookNow, placed } from './light/Looks';
import { LAMP_COLORS } from './light/MineLamps';
import { SchoolArt } from './world/SchoolArt';
import { coronation } from './Coronation';
import { paintQuilt } from './world/EchoArt';
import { drawUrn } from './Urn';
import { drawBill } from './Bill';
import { exitCue } from './Delivery';
import { drawSnap } from './PairFx';
import { drawLooseEye } from './vex/LooseEyeArt';
import { mutationFx } from './MutationFx';
import { drawSprint } from './Sprint';
import { comboArt } from './Combinations';
import { DEPTH_LINE, H, SHAFT_L, SHAFT_R, SHAFT_W, W, ZONES } from '../core/Constants';
import { fx } from '../core/ParticlePool';
import { slime } from '../core/SlimeDrops';
import { HITS } from '../game/dive/Gripen';
import { pulseOf } from '../game/dive/Heartbeat';
import { BRIDGE_DECK } from '../game/dive/Deck';
import { doorHere } from '../game/rooms/Door';
import type { GameSimulation } from '../game/GameSimulation';
import { tr } from '../i18n';
import { input } from '../input/InputManager';
import { softSlime } from '../physics/SoftBodySlime';
import { rpg } from '../rpg/Progression';
import type { BossEntity, Enemy, Moves } from '../world/Entities';
import { cam } from './Camera2D';
import { drawGlow, rgba } from './GlowSprites';
import { LightRig } from './LightRig';
import { WebGLPostFX } from './WebGLPostFX';
import { GooField } from './goo/GooField';
import { carveVex, clearChunks, drawChunks } from './world/ChunkArt';
import { drawBackSplats } from './goo/SplatArt';
import { drawEyes } from './vex/Eyes';
import { drawSheet } from './goo/Stains';
import { gelOf } from './vex/gel';
import { vexGel } from '../rpg/Looks';
import { TIER_COLORS } from './vex/shared';
import { VexTrail } from './vex/Trail';
import { followArt } from './world/ArtPlan';
import { Widescreen } from './world/Widescreen';
import { Backdrop, blurredZone } from './world/Backdrop';
import { ArenaArt } from './world/ArenaArt';
import { BossArt } from './world/BossArt';
import { CartArt } from './world/CartArt';
import { RoomArt } from './world/RoomArt';
import { CreatureArt } from './world/CreatureArt';
import { GearArt } from './world/GearArt';
import { HazardArt } from './world/HazardArt';
import { HomeArt } from './world/HomeArt';
import { HintArt } from './world/HintArt';
import { PlatformArt, layStrip } from './world/PlatformArt';
import { PropArt } from './world/PropArt';
import { ShaftArt } from './world/ShaftArt';
import { ShotArt } from './world/ShotArt';
import { TunnelArt } from './world/TunnelArt';
import { BAKE, drawSign, drawStanding, makeCanvas, WORLD_FONT, worldArt } from './world/WorldArt';

const TWO_PI = Math.PI * 2;
const GREEN = '#2ef79f';
const CYAN = '#38e8ff';
const YELLOW = '#fde047';
const RED = '#ff3358';

/** Steps the picture can be rendered at, in pixels per world unit. */
const RESOLUTIONS = [1, 1.25, 1.5, 1.75, 2] as const;
/** More pixels than this are not worth their time: the eye cannot tell on a screen that small. */
const MOST_PIXELS = 3.9e6;

const GHOST_RAINBOW = ['#ff3358', '#ffbe3b', '#2ef79f', '#38e8ff', '#c074ff'];

/** Share of the glow that is left in Randen, where the clinic alone is a white wall. */
const HOME_AIR = 0.26;

/**
 * Draws a dive: painted world, creatures, Vex and effects on a 2D canvas, then light and lens on
 * the GPU. Reads the simulation and never changes it. What things look like lives in `world/`.
 */
export class WorldRenderer {
  /** QA only. Simulation centres, without interpolating the painted outlines. */
  private readonly contacts = import.meta.env.DEV && typeof location !== 'undefined' && new URLSearchParams(location.search).has('contacts');
  private canvas = document.createElement('canvas');
  private watch = new Watchman();
  /** On a machine where not even this can be trusted to the graphics card, it is painted without it. */
  private ctx = this.canvas.getContext('2d', { willReadFrequently: this.watch.level >= SAFER.slow })!;
  private rig = new LightRig();
  private postFx = new WebGLPostFX();
  private goo = new GooField();
  private carved: unknown = null;
  private fallback: CanvasRenderingContext2D | null = null;
  private spare: Spare;
  /** The graphics card works, and has not let go of the picture. */
  private get lit(): boolean {
    return this.postFx.enabled && !this.spare.lost && this.watch.level < SAFER.plain;
  }
  private backdrop = new Backdrop();
  private platforms = new PlatformArt();
  private shaft = new ShaftArt();
  private props = new PropArt();
  private creatures = new CreatureArt();
  private bosses = new BossArt();
  private arena = new ArenaArt();
  private rooms = new RoomArt();
  private cart = new CartArt();
  private hazards = new HazardArt();
  private gears = new GearArt();
  private shots = new ShotArt();
  private hints = new HintArt();
  private tunnel = new TunnelArt();
  private home = new HomeArt(this.tunnel);
  private school = new SchoolArt();

  private resolution = 1;
  private ceiling = 0;
  private looked = 0;
  private rested = true;
  private spareLight = false;
  private surround = document.getElementById('backfill');
  private wide = new Widescreen(this.surround, this.backdrop, this.home, this.tunnel, this.cart, this.platforms);
  private surroundZone = -1;
  private hurtEdge: HTMLCanvasElement | null = null;
  private bridgeSprite: HTMLCanvasElement | null = null;
  private bridgeRevision = -1;

  constructor(private sim: GameSimulation, private display: HTMLCanvasElement) {
    this.tunnel.guest = this.home.person.bind(this.home);
    this.spare = new Spare(display, () => (this.spareLight = true));
    const gl = typeof WebGL2RenderingContext !== 'undefined';
    if (!gl || !this.postFx.init(display, this.canvas, this.rig.canvas, this.goo.canvas, this.rig.map.data)) this.fallback = display.getContext('2d');
    addEventListener('resize', this.fit);
    this.tune();
  }

  // ---------------------------------------------------------------- Resolution

  /** Matches the pixels of the screen, up to what the machine has shown it can handle. */
  private fit = (): void => {
    const css = this.display.clientHeight || innerHeight;
    const wanted = (css * devicePixelRatio) / H;
    let pick: number = RESOLUTIONS[0];
    for (const r of RESOLUTIONS) {
      if (r > this.ceiling || W * H * r * r > MOST_PIXELS) break;
      pick = r;
      if (r >= wanted - 0.08) break;
    }
    this.setResolution(pick);
  };

  /** From here on the processor paints the picture, not the graphics card. */
  private byHand(): void {
    const { width, height } = this.canvas;
    this.canvas = document.createElement('canvas');
    this.canvas.width = width;
    this.canvas.height = height;
    this.ctx = this.canvas.getContext('2d', { willReadFrequently: true })!;
  }

  /** The stage has a new shape: every canvas and everything baked to its width follows. */
  reshape(): void {
    this.rig.resize();
    this.goo.resize();
    worldArt.rebake();
    this.fit();
  }

  private setResolution(r: number): void {
    const width = Math.round(W * r);
    const height = Math.round(H * r);
    if (this.canvas.width === width && this.canvas.height === height) return;
    this.resolution = r;
    this.canvas.width = width;
    this.canvas.height = height;
    this.postFx.resize(r);
    worldArt.setScale(r);
    if (this.fallback) {
      this.display.width = this.canvas.width;
      this.display.height = this.canvas.height;
    }
  }

  /** Hands what the machine manages to whatever costs something. */
  tune(): void {
    const q = quality.now;
    this.rig.plain = !q.shadows;
    this.postFx.bloom = q.bloom;
    fx.density = q.bits;
    if (this.ceiling !== q.res) {
      this.ceiling = q.res;
      this.fit();
    }
  }

  // ---------------------------------------------------------------- Frame

  /** `busy` is how much of the last frame was work, in seconds. */
  render(alpha: number, frame: number, busy = 0): void {
    const { ctx, sim } = this;
    const p = sim.player;
    const playing = sim.mode === 'playing';
    if (playing && !sim.home) {
      this.rested = false;
      if (quality.frame(frame, busy)) this.tune();
    } else if (!this.rested) {
      this.rested = true;
      if (quality.rest()) this.tune();
    }
    if ((this.looked -= frame) < 0) {
      this.looked = 0.5;
      this.spare.place();
      followArt(sim);
    }
    // A card that has given up once gets the simpler light from then on.
    const look = this.lit && !this.spareLight && this.watch.level < SAFER.simple ? lookNow() : null;
    this.postFx.look = look && placed(look, sim);
    if (look) this.postFx.dusk(ZONES[sim.zoneIdx].accent, sim.home || sim.school || sim.side || sim.cart ? 0 : 0.5);
    this.rig.step(sim);
    this.postFx.resize(this.resolution);

    // The screen refreshes between two steps of the simulation, so everything is drawn part of a
    // step back. Without this the shaft would jerk by whole steps while Vex glides.
    const back = (this.back = playing && sim.stepTime > 0 ? 1 - alpha : 0);
    const lag = sim.scrolled * back;
    const { side, home, school, cart } = sim;
    /** The same for a tunnel and at home, where things move to the left instead of up. */
    const lagX = ((side ?? home)?.slid ?? 0) * back;
    const rx = (playing ? p.x + (p.prevX - p.x) * back : p.x) + p.slipX;
    const ry = (playing ? p.y + (p.prevY - p.y) * back : p.y) + p.slipY;
    /** Vex's height among the things that scroll, which are drawn `lag` lower than they are. */
    const wy = ry - lag;
    const wx = rx - lagX;
    const seen = (sim.travel - lag) / 26;
    const t = sim.time;
    const fever = rpg.feverTimer > 0;
    this.gel = vexGel();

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

    /** With a graphics card the slime is a layer of its own, otherwise it is painted with the rest. */
    const goo = this.lit ? this.goo : null;
    goo?.begin(ctx.getTransform(), this.resolution);
    this.postFx.tint(this.gel);

    if (!side && !home && !school && !cart) this.backdrop.render(ctx, sim.zoneIdx, seen, t, sim.scrollSpeed, fever);
    this.wide.draw(sim, seen, lagX, this.resolution, rx, ry, this.gel);
    const beat = pulseOf(sim);
    if (beat > 0.02) drawGlow(ctx, '#ffe08a', W / 2, H * 0.96, W * (0.42 + beat * 0.22), beat * 0.34, H * (0.3 + beat * 0.2));
    ctx.save();
    ctx.translate(lagX, lag);
    goo?.ctx.translate(lagX, lag);
    if (!side && !home && !school && !cart) drawBackSplats(ctx, this.gel);
    if (home) this.home.back(ctx, sim, home, t, lagX);
    else if (side) this.tunnel.back(ctx, sim, side, t, lagX);
    else if (school) this.school.back(ctx, school, t, this.surround, p);
    else if (cart) this.cart.back(ctx, cart, t);
    else this.backdrop.renderDepthMarks(ctx, sim.depth);
    this.props.lanterns(ctx, sim.lanterns, t, wx, wy);
    this.gears.tracks(ctx, sim.gears);
    const wheel = (wall: boolean) => sim.gears.filter((g) => (g.kind === 'wall') === wall && g.y > -90 && g.y < H + 90);
    if (sim.gears.length) this.gears.wheels(ctx, wheel(true), t, back);
    // Paint the metal and glass first. The ordinary surface pass adds stains and flowing gel.
    if (sim.race) drawSprint(ctx,sim.race);

    for (const pl of sim.platforms) {
      if (pl.y < -70 || pl.y > H + 70 || pl.broken || pl.x > W + 60) continue;
      const dx = this.behindX(pl);
      if (dx) ctx.translate(dx, 0);
      // The sunken street is painted all of a piece, water and all.
      leftBehind(ctx, sim, pl, t);
      if (!(side?.street && pl.rock)) this.platforms.draw(ctx, pl, sim.zoneIdx, t, goo ? null : this.gel);
      if (goo && pl.sheet) goo.sheet(pl.sheet, pl.x + dx, pl.y, pl.h, pl.angle);
      if (dx) ctx.translate(-dx, 0);
    }
    if (look) for (const { pl, lamp } of this.rig.lamps.seen) {
      const dx = this.behindX(pl);
      if (dx) ctx.translate(dx, 0);
      this.rig.lamps.draw(ctx, pl, lamp, t, LAMP_COLORS[sim.zoneIdx] ?? LAMP_COLORS[0]);
      if (dx) ctx.translate(-dx, 0);
    }
    this.tunnel.prepare(sim);
    this.tunnel.doors(ctx, sim.rooms.doors, doorHere(sim), t);
    this.rooms.draw(ctx, sim, t);
    this.tunnel.slide.piece(ctx, sim, t);
    this.hints.breakable(ctx, sim, wx, wy);
    this.hazards.icicles(ctx, sim.icicles, t);

    for (const pr of sim.worldProps) {
      if (pr.y < -80 || pr.y > H + 80 || pr.x > W + 80) continue;
      const dx = pr.plat ? this.behindX(pr.plat) : 0;
      if (dx) ctx.translate(dx, 0);
      this.props.shadow(ctx, sim.platforms, pr.x, pr.y, 30);
      this.props.prop(ctx, pr, t, rpg.keys);
      if (dx) ctx.translate(-dx, 0);
    }
    if (!sim.race) this.recordLine();
    mutationFx(ctx, sim);
    this.props.pickups(ctx, sim.pickups, t, back);
    if (sim.checkpointPhase !== 'none') this.bridge();

    for (const e of sim.enemies) {
      const dx = this.behindX(e);
      const dy = this.behindY(e);
      ctx.translate(dx, dy);
      this.enemy(e, wx - dx, wy - dy);
      ctx.translate(-dx, -dy);
    }
    const boss = sim.activeBoss ?? sim.wreck;
    if (sim.arena) this.arena.back(ctx, sim);
    if (boss) {
      const dx = this.behindX(boss);
      const dy = this.behindY(boss);
      ctx.translate(dx, dy);
      this.boss(boss);
      ctx.translate(-dx, -dy);
    }
    if (sim.arena) this.arena.front(ctx, sim);
    comboArt(ctx, sim);
    this.shots.beams(ctx, sim.beams);
    this.shots.projectiles(ctx, sim.projectiles, t, back, sim.parryTarget, sim.bankReady, !!look, wx, wy);
    this.trails(wx, wy, frame);
    if (sim.burst && sim.burst !== this.carved) {
      this.carved = sim.burst;
      fetchAftermath();
      const { fate, cause, hot } = sim.burst, act = fate && ACTS[fate];
      carveVex(act ? act.cut : cause === 'saw' ? 'slices' : 'burst', this.gel.mid, fate === 'melt' ? (hot ? '#ff7a2c' : '#b8ff3a') : act?.tint, !!act, fate === 'ice', fate === 'glass' ? 5 : 2);
    }
    drawChunks(ctx, sim.stepTime * back, wx, wy);
    if (goo) {
      if (sim.wallDecals.length) goo.walls(sim.wallDecals, SHAFT_L - 3, SHAFT_R + 3, this.gel.hi);
      goo.drops(slime, sim.stepTime * back, wx, wy, softSlime.jelly);
      if (!sim.burst && cart?.leg.view !== 'front') goo.behind(wx, wy, softSlime.jelly);
      clearChunks(goo.ctx, sim.stepTime * back);
    } else slime.draw(ctx, this.gel, sim.stepTime * back, wx, wy, softSlime.jelly);
    if (sim.looseEye && !sim.burst && !home && !side) drawLooseEye(ctx,sim.looseEye,wx,wy,this.gel);
    // From the front Vex is seen from behind, and that is another picture.
    const turned = cart?.leg.view === 'front';
    if (sim.burst) {
      if (sim.burst.t < 0) drawAct(ctx, sim.burst);
      else {
        const { after } = sim.burst;
        // Whoever walks past him walks behind the eyes, but the brows lie on top.
        if (after && after.id !== 'brows') drawAftermath(ctx, sim.burst, after);
        drawEyes(ctx, sim.burst, this.gel);
        if (after?.id === 'brows') drawAftermath(ctx, sim.burst, after);
      }
    }
    else if (!turned) {
      if (look) drawMuzzle(ctx, wx + softSlime.muzzleX, wy + softSlime.muzzleY, p.aimAngle);
      this.vex(wx, wy);
    }
    if (!sim.burst && !home && sim.time-sim.tricks.crownAt<1.55)
      coronation(ctx,wx,wy,p.r,sim.time-sim.tricks.crownAt,p.vx);
    if (!sim.burst && !home && !cart && !school && (sim.gear.urn || sim.gear.priest)) drawUrn(ctx,sim,wx,wy);
    if (goo && !sim.burst && p.onGround && p.groundPlat && !p.wet) {
      const ground = p.groundPlat;
      const left = ground.x + this.behindX(ground);
      goo.footing({ x: wx, y: wy + p.r, r: p.r, vx: p.vx, left, right: left + ground.w,
        angle: ground.angle }, softSlime.jelly);
    }
    if (sim.gears.length) this.gears.wheels(ctx, wheel(false), t, back);
    for (const pl of sim.platforms) {
      if (pl.patch?.kind !== 'water' || pl.broken || side?.street || pl.y < -70 || pl.y > H + 70) continue;
      const dx = this.behindX(pl);
      if (dx) ctx.translate(dx, 0);
      this.platforms.front(ctx, pl, t);
      if (dx) ctx.translate(-dx, 0);
    }
    if (side?.scene?.echo && side.scene.pick) paintQuilt(ctx, side.scene, side.gone, side.floor);
    if (side?.slide) this.tunnel.slide.jar(ctx, side.slide, wx, wy);
    if (side?.street) this.tunnel.street.front(ctx, side.street, t);
    if (side && !side.street && (!side.slide || side.slide.chase)) this.tunnel.saws(ctx, side, p.x, t);
    if (home) this.home.front(ctx, home, t);
    if (cart) this.cart.front(ctx, cart, t, this.gel);
    this.hints.landing(ctx, sim, wx, wy);
    this.hints.anchor(ctx, sim);
    this.hints.flight(ctx, sim);
    this.hints.rails(ctx, sim);
    this.hints.exam(ctx, sim);

    fx.renderWorld(ctx, sim.stepTime * back);
    if(!home && !sim.race && !sim.burst && (sim.mutations.snaps.length || sim.mutations.snapUntil>sim.time))drawSnap(ctx,sim);
    ctx.restore();
    if (!side && !home && !school && !cart) this.shaft.renderWalls(ctx, sim.zoneIdx, seen);
    ctx.save();
    ctx.translate(0, lag);
    this.shaft.renderSecrets(ctx, sim.secrets, t);
    this.shaft.renderDecals(ctx, sim.wallDecals, goo ? this.gel.hi : '');
    ctx.restore();
    if (sim.checkpointPhase !== 'lab_intro' && !side && !home && !school && !cart) this.shaft.renderCrusher(ctx, sim.player.x, ry, t, !!boss);
    ctx.save();
    ctx.translate(0, lag);
    if (import.meta.env.DEV && this.contacts) {
      ctx.save();
      ctx.lineWidth = 1.5;
      const circle = (o: { x:number; y:number; r:number }, ink: string) => {
        ctx.beginPath();
        ctx.arc(o.x, o.y, o.r, 0, TWO_PI);
        ctx.strokeStyle = ink;
        ctx.stroke();
      };
      circle(sim.player, sim.player.invulnTimer > 0 ? '#ffee66' : '#6bffb4');
      for (const e of sim.enemies) if (!e.dead) circle(e, '#ff6699');
      if (sim.activeBoss) circle(sim.activeBoss, '#ff6699');
      for (const p of sim.projectiles) circle(p, p.fromPlayer ? '#69f8ff' : '#ffae43');
      ctx.restore();
    }
    drawMedal(ctx, sim, rx, ry);
    // During the demonstration, floating trick names compete with the instructions.
    if (school?.phase !== 'show') fx.renderTexts(ctx);
    this.hints.coachMarks(ctx, sim);
    if (school) this.school.front(ctx, school, t, wx, wy, goo?.ctx);
    ctx.restore();
    ctx.restore();

    this.hints.reticle(ctx, sim, rx, ry);
    this.screenEffects();
    if (sim.home || sim.school) lens.clear();
    else lens.draw(ctx, playing || sim.mode === 'gameover' ? Math.min(0.05, frame) : 0);
    this.tunnel.blink(ctx, sim, rx, ry, this.gel);

    this.rig.update(sim, wx, wy, lag, look);
    this.postFx.inked = this.goo.inked;
    if (this.spare.lost || this.watch.level >= SAFER.plain) {
      this.spare.show(this.canvas);
      if (this.watch.lookPlain(this.canvas, flares.muzzle.level > 0.05 && playing && !sim.passage && !sim.burst)) this.byHand();
    }
    else if (this.postFx.enabled) {
      this.postFx.air = sim.home || sim.school ? HOME_AIR : 1;
      this.postFx.present(
        this.rig.lights,
        this.rig.count,
        rx + cam.offX + cam.shakeX,
        ry + cam.offY + cam.shakeY,
        p.r,
        t,
        cam.chroma,
        cam.glitch,
        ZONES[sim.zoneIdx].shaderMode,
        fever,
        p.chronoFieldTimer > 0,
        cam.waveUvX,
        cam.waveUvY,
        cam.waveProg
      );
      this.watch.look(this.postFx.gl, rx + cam.offX + cam.shakeX, ry + cam.offY + cam.shakeY, this.resolution, flares.muzzle.level > 0.05, playing && !sim.passage && !sim.burst && cam.flashAlpha < 0.05);
    } else if (!this.postFx.initializing) {
      this.fallback ??= this.display.getContext('2d');
      this.fallback?.drawImage(this.canvas, 0, 0, this.display.width, this.display.height);
    }
  }

  private gel = gelOf(undefined);
  /** How much of a step things are drawn behind where they are, 0..1. */
  private back = 0;

  private behindX = (o: Moves): number => (o.fromX === undefined ? 0 : (o.fromX - o.x) * this.back);
  private behindY = (o: Moves): number => (o.fromY === undefined ? 0 : (o.fromY - o.y) * this.back);

  // ---------------------------------------------------------------- World

  private recordLine(): void {
    const { ctx, sim } = this;
    if (sim.side || sim.home || sim.school || sim.prevBestDepthAtRunStart < 25 || sim.passedBestRecordThisRun) return;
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
    const text = tr`Ditt rekord ${sim.prevBestDepthAtRunStart} m`;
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
    if (BRIDGE_DECK.sheet && this.lit) this.goo.sheet(BRIDGE_DECK.sheet, SHAFT_L, y);
    else if (BRIDGE_DECK.sheet) {
      ctx.translate(SHAFT_L, y);
      drawSheet(ctx, BRIDGE_DECK.sheet, this.gel);
      ctx.translate(-SHAFT_L, -y);
    }
    const standing = (id: Parameters<typeof drawStanding>[1], size: number, x: number, glow: string) => {
      drawGlow(ctx, glow, x, y - size * 0.45, size * 0.9, 0.34);
      drawGlow(ctx, '#000000', x, y + 1, size * 0.5, 0.9, 8);
      drawStanding(ctx, id, size, x, y + 2);
    };
    const bob = Math.sin(sim.time * 3) * 2;
    const aside = Math.min(230, SHAFT_W * 0.33);
    if (sim.checkpointPhase === 'lab_intro') {
      standing('tab_genetics', 128, W / 2 - aside, CYAN);
      drawSign(ctx, 'Tank 09', '#bdefff', W / 2 - aside, y - 138 + bob, 20);
    }
    standing('pr_autodoc', 116, W / 2 + aside, GREEN);
    drawSign(ctx, `Ripperdoc  ${input.glyph('interact')}`, '#a9ffd8', W / 2 + aside, y - 126 + bob, 22);
    drawSign(ctx, tr`Öppna luckan  ${input.glyph('leave')}`, '#ffdc8a', W / 2, y + 74 + bob, 24);
  }

  // ---------------------------------------------------------------- Creatures

  private enemy(e: Enemy, rx: number, ry: number): void {
    const { ctx, sim } = this;
    if (e.y < -90 || e.y > H + 90 || e.x > W + 90) return;
    if (!e.dead) {
      this.props.shadow(ctx, sim.platforms, e.x, e.y, 34);
      if (e.type === 'drone' && e.telegraphTimer > 0) this.hazards.chargeLine(ctx, e.y, sim.time);
      // Light from behind lifts dark creatures off the dark rock.
      drawGlow(ctx, ZONES[sim.zoneIdx].accent, e.x, e.y, e.r + 32, 0.36);
    }
    this.creatures.enemy(ctx, e, sim.time, rx, sim.player.y);
    if ((e.blind ?? 0) > 0 && !e.dead) this.goggles(e);
    if (e.dead) return;
    const shelled = e.type === 'beetle' || e.elite === 'shielded';
    this.hints.stomp(ctx, sim, e, rx, ry, e.type === 'jelly' && e.stateTimer > 0 ? 'live' : !shelled ? 'none' : e.flippedTimer > 0 ? 'open' : 'hard');
    if (e.type === 'gripen') this.creatures.pips(ctx, e.x, e.y - 58, sim.gripen.left, HITS);
    else if (e.hp < e.maxHp) this.creatures.health(ctx, e.x, e.y - 38, 42, e.hp / e.maxHp);
  }

  /** Slime over the eyes, sliding down until it falls off. */
  private goggles(e: Enemy): void {
    const { ctx } = this, k = Math.min(1, e.blind! / 0.6), size = e.r * 2.3;
    const img = worldArt.image('sl_spl_1');
    if (!img) return;
    ctx.save();
    ctx.translate(e.x, e.y - e.r * 0.25 + (4.5 - e.blind!) * 2.4);
    ctx.rotate(Math.sin(this.sim.time * 5 + e.x) * 0.07);
    ctx.globalAlpha = k;
    ctx.scale(1, 1 + (4.5 - e.blind!) * 0.06);
    ctx.drawImage(img, -size / 2, -size / 2, size, (size * img.height) / img.width);
    ctx.restore();
  }

  private boss(b: BossEntity): void {
    const { ctx, sim } = this;
    const t = sim.time;
    const floor = sim.arena?.floor.y ?? H;
    const alive = b.dying <= 0;
    if (alive) {
      this.hazards.webs(ctx, b.cryoWebs, t);
      if (b.beams > 0) this.hazards.laserCross(ctx, b, t);
      b.clonePositions.forEach((c, i) => {
        if (c.alive && i !== b.trueCloneIdx) this.bosses.mirage(ctx, b, c.x, c.y, t);
      });
    }
    if (b.sunk < 0.5) this.props.shadow(ctx, sim.platforms, b.x, b.y, 96);
    this.bosses.draw(ctx, b, floor, t);
    if (alive && b.actionState === 'stunned') this.hints.core(ctx, b, t);
    if (alive) this.hints.stomp(ctx, sim, b, sim.player.x, sim.player.y, 'none');
    if (b.acidLevel > 5) this.hazards.acidTide(ctx, floor, b.acidLevel, t);
  }

  // ---------------------------------------------------------------- Trails and Vex

  private trail = new VexTrail();
  private trailTravel = 0;
  private trailGone = 0;

  private trails(rx: number, ry: number, frame: number): void {
    const { ctx, sim, trail } = this;
    const p = this.sim.player;
    const move = sim.tricks.current;
    const fever = rpg.feverTimer > 0;
    const chrono = p.chronoFieldTimer > 0;
    const scrolled = sim.travel - this.trailTravel;
    this.trailTravel = sim.travel;
    const gone = (sim.side ?? sim.home)?.gone ?? 0;
    const slid = gone - this.trailGone;
    this.trailGone = gone;
    if (Math.abs(scrolled) > 200 || Math.abs(slid) > 200) trail.clear();
    trail.update(sim.mode === 'playing' ? frame : 0, scrolled, slid);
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
      const own = state.species;
      if (p.nova) state.species = 'nova';
      softSlime.drawSlimeBody(ctx, state, sim.stats.sw, t, true);
      state.species = own;
      state.x = rx;
      state.y = ry;
    }
    if (sim.fall && sim.fall.dual > 0) {
      // The second one, in the other hand.
      const gun = worldArt.image('wpn_pistol'), a = p.aimAngle, left = Math.cos(a) < 0;
      if (gun) {
        ctx.save();
        ctx.translate(rx + Math.sin(a) * 19 * (left ? -1 : 1) + Math.cos(a) * 20, ry - Math.cos(a) * 19 * (left ? -1 : 1) + Math.sin(a) * 20);
        ctx.rotate(a);
        ctx.scale(1, left ? -1 : 1);
        ctx.drawImage(gun, -19, (-19 * gun.height) / gun.width, 38, (38 * gun.height) / gun.width);
        ctx.restore();
      }
    }
    const half = sim.half;
    if (half) {
      // Smaller, and with a face of its own: it has no idea.
      const y = half.y - sim.travel, feels = state.mood;
      state.x = half.x;
      state.y = y;
      state.mood = 'goofy';
      ctx.save();
      ctx.translate(half.x, y);
      ctx.scale(0.82, 0.82);
      ctx.translate(-half.x, -y);
      softSlime.drawSlimeBody(ctx, state, sim.stats.sw, t, true);
      ctx.restore();
      state.mood = feels;
      state.x = rx;
      state.y = ry;
    }
    const goo = sim.goo, blob = goo && worldArt.image('sl_blob');
    if (goo && blob) {
      ctx.save();
      ctx.translate(goo.x, goo.y - sim.travel);
      ctx.rotate(goo.spin);
      ctx.drawImage(blob, -15, -15, 30, (30 * blob.height) / blob.width);
      ctx.restore();
    }
    if (sim.chains.bill) drawBill(ctx, sim);
    if (p.hijackTimer > 0) {
      drawGlow(ctx, RED, rx, ry, 64, 0.5);
      this.creatures.ride(ctx, rx, ry, p.facing, Math.abs(p.vx) > 30 ? rx * 0.13 : 0);
      if (sim.chains.acidHeld) exitCue(ctx, rx, ry, p.hijackTimer, p.facing);
      else {
        ctx.strokeStyle = RED;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(rx, ry, 36 + Math.sin(t * 25) * 4, 0, TWO_PI);
        ctx.stroke();
      }
    } else {
      if (p.sail > 0) drawSail(ctx, sim, rx, ry, this.gel);
      softSlime.drawSlimeBody(ctx, state, sim.stats.sw, t, false);
    }
    if (sim.belly) {
      // Still in there, and not happy about it.
      const e = sim.belly.who, [ex, ey] = [e.x, e.y], kick = Math.sin(t * 13) * 2.5;
      ctx.save();
      ctx.translate(rx + kick, ry + 3);
      ctx.scale(0.5, 0.5);
      ctx.globalAlpha = 0.62;
      e.x = e.y = 0;
      this.creatures.enemy(ctx, e, t, 0);
      e.x = ex;
      e.y = ey;
      ctx.restore();
    }
  }

  // ---------------------------------------------------------------- Screen effects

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
    // Stretched over the stage, so on an upright one the clear middle is upright too.
    const v = g.createRadialGradient(150, 100, 72, 150, 100, 186);
    v.addColorStop(0, rgba('#e11d48', 0));
    v.addColorStop(1, rgba('#e11d48', 0.36));
    g.fillStyle = v;
    g.fillRect(0, 0, 300, 200);
    this.hurtEdge = c;
    return c;
  }
}

