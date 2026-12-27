import { reshapeCart } from '../cart/Cart';
import { reshapeSchool } from '../school/School';
import { BRIDGE_LINE, CEIL_SPIKE_H, DEPTH_LINE, H, SHAFT_L, SHAFT_R, SHAFT_W, StageShape, openWalls, setStage } from '../../core/Constants';
import { fx } from '../../core/ParticlePool';
import type { BossEntity, Moves } from '../../world/Entities';
import { floorLine, layOut } from '../boss/Arena';
import { clearStrikes } from '../boss/Strikes';
import type { GameSimulation } from '../GameSimulation';
import { reshapeHome } from '../home/Home';
import { reshapeRooms } from '../rooms/Rooms';
import { reshapeTunnel } from '../side/Run';
import { fitDeck } from './Deck';
import { resetSlime } from './Slime';

/**
 * The phone was turned: the shaft gets a new width and height in the middle of a dive. Everything in
 * it keeps its place across the shaft and its distance to Vex, so the dive goes on where it was.
 */
export function reshapeStage(sim: GameSimulation, shape: StageShape): void {
  if (sim.home) return reshapeHome(sim, shape);
  if (sim.school) return reshapeSchool(sim, shape);
  if (sim.cart) return reshapeCart(shape);
  const t = sim.side;
  if (t) {
    // What waits on the shelf is turned the ordinary way, and then the tunnel by itself.
    const inside = { ...t.shelf };
    for (const k in inside) Object.assign(inside, { [k]: sim[k as keyof typeof inside] });
    Object.assign(sim, t.shelf);
    const at = { x: sim.player.x, y: sim.player.y };
    openWalls(false);
    sim.side = null;
    reshapeStage(sim, shape);
    for (const k in inside) Object.assign(t.shelf, { [k]: sim[k as keyof typeof inside] });
    Object.assign(sim, inside, { side: t });
    Object.assign(sim.player, at);
    reshapeTunnel(sim);
    return;
  }
  const left = SHAFT_L;
  const span = SHAFT_W;
  const docked = sim.checkpointPhase === 'active_bridge' || sim.checkpointPhase === 'lab_intro';
  const line = docked ? BRIDGE_LINE : DEPTH_LINE;
  setStage(shape);
  const k = SHAFT_W / span;
  const lower = (docked ? BRIDGE_LINE : DEPTH_LINE) - line;
  const across = (x: number) => SHAFT_L + (x - left) * k;
  sim.looseEye?.reshape(across, lower, k);
  const shift = (o: Moves) => {
    o.x = across(o.x);
    o.y += lower;
    o.fromX = o.fromY = undefined;
  };

  fitDeck();
  // Slime in the air and on the ledges belongs to the old measurements.
  resetSlime();
  fx.clearAll();

  for (const pl of sim.platforms) {
    shift(pl);
    pl.w *= k;
    pl.vx *= k;
    pl.railMin = across(pl.railMin);
    pl.railMax = across(pl.railMax);
    pl.sheet = undefined;
    for (const s of pl.spots) s.rx *= k;
    for (const i of pl.icicles) i.rx *= k;
  }
  if (sim.gear.priest) shift(sim.gear.priest);
  const blade = sim.chains.blade;
  if (blade) {
    shift(blade);
    blade.crestX = across(blade.crestX);
    blade.crestY += lower;
    blade.tail.length = 0;
  }
  if (sim.chains.bill) shift(sim.chains.bill);
  if (sim.chains.ghost) shift(sim.chains.ghost);
  if (sim.chains.runner) shift(sim.chains.runner);
  if (sim.wheel) {
    shift(sim.wheel);
    sim.wheel.shadow = undefined;
  }
  if (sim.farewell) shift(sim.farewell);
  for (const e of sim.enemies) {
    shift(e);
    e.baseY += lower;
  }
  for (const pr of sim.worldProps) shift(pr);
  for (const pk of sim.pickups) shift(pk);
  for (const ic of sim.icicles) shift(ic);
  for (const g of sim.gears) {
    shift(g);
    g.midX = across(g.midX);
    g.midY += lower;
    if (g.kind === 'rail') g.reach *= k;
  }
  for (const s of sim.train.crew) shift(s);
  for (const lt of sim.lanterns) {
    lt.ax = across(lt.ax);
    lt.ay += lower;
  }
  for (const sc of sim.secrets) sc.y += lower;
  reshapeRooms(sim, across, lower);
  sim.wallDecals = [];
  sim.mutations.snaps.length=0;
  sim.projectiles = [];
  sim.beams = [];

  const boss = (b: BossEntity | null) => {
    if (!b) return;
    shift(b);
    b.aimX = across(b.aimX);
    b.aimY += lower;
    for (const c of b.clonePositions) shift(c);
    for (const web of b.cryoWebs) {
      web.x1 = across(web.x1);
      web.x2 = across(web.x2);
      web.y += lower;
    }
  };
  boss(sim.activeBoss);
  boss(sim.wreck);
  if (sim.arena) {
    clearStrikes(sim.arena.strikes);
    layOut(sim.arena, sim.arena.stage === 'fall' ? sim.arena.floor.y : floorLine());
  }

  sim.bridge.y += lower;
  sim.bridge.targetY = BRIDGE_LINE;
  sim.lastSpawnY += lower;

  const p = sim.player;
  p.x = Math.max(SHAFT_L + p.r, Math.min(SHAFT_R - p.r, across(p.x)));
  p.y = Math.max(CEIL_SPIKE_H + p.r + 8, Math.min(H - p.r - 14, p.y + lower));
  p.prevX = p.x;
  p.prevY = p.y;
  p.cloneX = across(p.cloneX);
  p.cloneY += lower;
  p.grappleActive = false;
}
