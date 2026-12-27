import { ZONES } from '../core/Constants';
import { another, best, daily, feat } from '../rpg/Emblems';
import { rpg } from '../rpg/Progression';
import { saveStore } from '../rpg/SaveStore';
import type { HitKind } from './dive/Damage';
import { eligible } from './dive/Stunts';
import type { LandingGrade as Grade } from './Landing';
import type { GameSimulation } from './GameSimulation';
import { ceiling } from '../rpg/Ceiling';
import { CHEST_KINDS, type ChestKind } from '../rpg/catalog/ChestKinds';
import { tr } from '../i18n';

const EVERY = 0.1;
const ACID = ZONES.findIndex((z) => z.id === 'acid');

/** Looks on during a dive, ten times a second, and notices what nobody else would call an achievement. */
export class EmblemWatch {
  /** Seconds since the dive began. */
  seconds = 0;
  fevers = 0;
  private wait = 0;
  private hp = 0;
  private hurt = false;
  private from = 0;
  private streak = 0;
  private grades = new Set<Grade>();
  private combo = 0;
  private near = 0;
  private still = 0;
  private dry = false;
  private zone = -1;
  private larvae = new Map<object, boolean>();
  private spared = 0;
  private chests: number[] = [];
  readonly visits = new Set<string>();

  begin(sim: GameSimulation): void {
    Object.assign(this, { seconds: 0, fevers: 0, wait: 0, hp: rpg.hp, hurt: false, from: sim.depth, streak: 0, combo: 0, near: 0, dry: false, zone: sim.zoneIdx, spared: 0 });
    this.grades.clear();
    this.larvae.clear();
    this.chests.length = 0;
    if (eligible(sim)) daily('mb-tackhalet');
  }

  home(sim: GameSimulation, dt: number): void {
    const p = sim.player;
    this.still = Math.abs(p.vx) < 4 && p.onGround ? this.still + dt : 0;
    if (this.still > 60) best('mu-talamod', 60);
  }

  update(sim: GameSimulation, dt: number): void {
    this.seconds += dt;
    this.wait += dt;
    if (this.wait < EVERY || !eligible(sim)) return;
    const step = this.wait;
    this.wait = 0;
    const p = sim.player;
    if (rpg.hp < this.hp - 0.01) this.hurt = true;
    this.hp = rpg.hp;
    if (!this.hurt && this.from < 60 && sim.depth >= 500) feat('mj-hel');
    if (sim.depth >= 3000) feat('mj-utanfor');
    if (sim.depth >= 3900) feat('mj-botten');
    if (sim.depth >= 5000) feat('mj-vilkenbotten');
    if (sim.depth >= 1000 && saveStore.data.activeHeatLevel > 0) feat('mj-tillsvidare');

    this.combo = sim.combo > 0 ? this.combo + step : 0;
    if (this.combo >= 5) best('ms-sekundvisaren', this.combo);
    if (p.cling > 0) feat('ms-takpanna', step);
    if (p.katamariStacks > 0) best('mu-felhatt', p.katamariStacks);

    // Through the swamp with dry feet.
    if (sim.zoneIdx !== this.zone) {
      if (this.zone === ACID && this.dry) feat('mb-strumpor');
      this.zone = sim.zoneIdx;
      this.dry = sim.zoneIdx === ACID && sim.depth < ZONES[ACID].min + 30;
    }
    if (p.wet || (p.onGround && (p.groundPlat?.type === 'poison' || p.groundPlat?.patch?.kind === 'poison'))) this.dry = false;

    let beside = false;
    for (const e of sim.enemies) {
      if (e.type === 'crawler') this.larvae.set(e, e.dead);
      if (!e.dead && !e.isHoloDummy && Math.hypot(e.x - p.x, e.y - p.y) < e.r + p.r + 62) beside = true;
    }
    this.near = beside && p.weaponRecoil <= 0 && p.hurtAnim <= 0 ? this.near + step : 0;
    if (this.near >= 8) best('mu-grannen', 8);
    for (const [e, dead] of this.larvae) {
      if (sim.enemies.includes(e as (typeof sim.enemies)[number])) continue;
      this.larvae.delete(e);
      if (!dead) best('mb-goran', ++this.spared);
    }
  }

  landed(sim: GameSimulation, grade: Grade, metres: number, top: boolean): void {
    if (!eligible(sim)) return;
    const p = sim.player;
    if (grade !== 'dead') {
      this.grades.add(grade);
      best('ml-helaskalan', this.grades.size);
      if (metres >= 40) feat('ml-langdag');
    }
    this.streak = top ? this.streak + 1 : 0;
    if (!top) return;
    feat('ml-nioliv');
    best('ml-kattunge', this.streak);
    if (metres >= 25) feat('ml-ingensagdet');
    if (p.groundPlat?.type === 'crumble') feat('ml-aggskal');
    if (p.mood === 'dizzy') feat('mu-blunda');
  }

  fever(sim: GameSimulation): void {
    if (eligible(sim)) best('ms-ingenpaus', ++this.fevers);
  }

  chest(sim: GameSimulation, kind: ChestKind): void {
    if (!eligible(sim)) return;
    const { grade } = CHEST_KINDS[kind];
    another('mk-sjutton', kind);
    if (kind === 'pig') feat('mk-densprang');
    if (kind === 'hand') feat('mk-handihand');
    if (grade >= 5) feat('mk-dentittade');
    if (grade > ceiling()) feat('mk-overtaket');
    this.grey = grade === 0 ? this.grey + 1 : 0;
    best('mk-oturen', this.grey);
    this.chests.push(this.seconds);
    if (this.chests.length > 3) this.chests.shift();
    if (this.chests.length === 3 && this.seconds - this.chests[0] <= 15) feat('mk-flyt');
  }
  private grey = 0;

  /** The end of a dive, whoever did it. */
  died(sim: GameSimulation, kind: HitKind, took: number): void {
    if (!eligible(sim)) return;
    const d = Math.floor(sim.depth);
    const { by } = kind;
    feat('md-jubilar');
    if (kind.fall) {
      feat('md-gravitationen');
      another('md-tvadimensionell', 'floor');
    }
    if (by === tr`Klämman`) another('md-tvadimensionell', 'press');
    if (took <= 5) feat('md-pappersskada');
    if (sim.activeBoss?.tier === 2) another('md-treratters', 'soup');
    else if (by === tr`Lavan`) another('md-treratters', 'lava');
    else if (by === tr`Syran`) another('md-treratters', 'acid');
    if (sim.nextCheckpointDepth - sim.depth <= 15 && sim.nextCheckpointDepth > sim.depth) feat('md-sanara');
    if (d >= 100 && d % 100 === 0) feat('md-enavhundra');
    const last = saveStore.data.emblems?.n['last-death'];
    if (last !== undefined && Math.abs(last - sim.depth) <= 5) feat('md-sammastalle');
    if (saveStore.data.emblems) saveStore.data.emblems.n['last-death'] = sim.depth;
    best('md-albumet', Object.keys(saveStore.data.looks ?? {}).length);
  }

  /** Every dive ends here, also those that are given up. */
  over(sim: GameSimulation, gaveUp: boolean): void {
    if (!eligible(sim)) return;
    feat('mj-tiotusen', Math.floor(Math.max(0, sim.depth - this.from)));
    if (gaveUp && this.seconds < 15) feat('mu-raktpasak');
  }
}
