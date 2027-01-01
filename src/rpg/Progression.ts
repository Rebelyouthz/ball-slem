import { bodyShare, LOWEST, SLOWEST } from './Body';
import { graft, graftShare } from './BossParts';
import { another } from './Emblems';
import { ceiling, under } from './Ceiling';
import { recordCard } from './CardAlbum';
import { cardFloor, hazardPct, magnetBonus, canRefine, freshCards, refinable, rollGrade } from './Variants';
export const heartHp = (grade: number) => grade >= 4 ? 16 : grade ? 14 : 12;
import { deal, SeededRNG } from '../core/SeededRNG';
import { bus } from '../core/EventBus';
import { HOP_SPEED } from '../game/Gravity';
import { ComputedSlimewareStats, slimeware } from '../slimeware/SlimewareSystem';
import { grown, grownShare } from './Growth';
import { type Fit, fitOf, modNumbers } from './Mods';
import { PACK, packedNow } from './Pack';
import { readPerks, type Perks } from './Perks';
import { saveStore } from './SaveStore';
import type { BuildingId } from './Settlement';
import type { ContractDef } from './catalog/Contracts';
import { RELIC_CATALOG, RelicDef, SynergyTag } from './catalog/Relics';
import { CARDS_FROM, SKILL_NODES, SkillNodeDef } from './catalog/Skills';
import { SLIME_CLASSES } from './catalog/Species';
import { HP, MAX_LIVES, startingHp } from './Vitality';

export interface FullPlayerStats {
  moveSpeed: number;
  accel: number;
  airControl: number;
  jumpVel: number;
  dashSpeed: number;
  dashDuration: number;
  dashCd: number;
  stompDmg: number;
  weaponDmg: number;
  fireInterval: number;
  magnetRange: number;
  comboDur: number;
  hazardRes: number;
  timedWindow: number;
  /** The same for a landing after a long fall. */
  landWindow: number;
  gemMult: number;
  recoilBoost: number;
  stompDashTier: number; // 0 = only a shockwave, 1..3 = goes through floors
  pistolMk: number;      // 1..5 pistol evolution tier
  /** Jumps left once Vex is in the air, and how high they are next to one from the ground. */
  airJumps: number;
  airJump: number;
  hasShockwave: boolean;
  hasSupernova: boolean;
  hasPhantomDash: boolean;
  hasBloodthirst: boolean;
  // 4x Synergy Set Flags.
  setStormAvatar: boolean;
  setSupernovaLava: boolean;
  setPlagueArmorMelt: boolean;
  setTimeLord: boolean;
  setMach3Kinetic: boolean;
  setPrismOverlord: boolean;
  perks: Perks;
  /** What sits on the weapon, and what that adds up to. */
  fit: Fit;
  mods: ReturnType<typeof modNumbers>;
  sw: ComputedSlimewareStats;
}

/** As many relics as the bag holds, how many come by themselves, and how much dearer each bought one makes the next. */
export const RELIC_ROOM = 20;
export const RELIC_EASY = 4;
export const RELIC_DEARER = 1.7;
/** The chance that there is a relic in something, for whoever has this many. */
export const relicLuck = (have: number): number => (have < RELIC_EASY ? 1 : Math.max(0.2, 0.75 - (have - RELIC_EASY) * 0.1));

export class RPGState {
  private dailyCards: SeededRNG | null = null;
  public level = 1;
  public xp = 0;
  public xpNext = 135;
  public sp = 0;
  public gems = 0;
  public keys = 0;
  public lives = 1;
  public hp: number = HP.base;
  public maxHp: number = HP.base;
  public plasma = 100;
  public maxPlasma = 100;
  public fever = 0;
  public feverTimer = 0;

  // Run Expedition Tracking
  public runGoldEarned = 0;
  public runChestsOpened = 0;
  public runLockedChestsOpened = 0;
  public runBlueprintsFound: string[] = [];
  public runContractsDone: ContractDef[] = [];

  public unlockedSkills = new Set<string>();
  public relics: string[] = [];
  /** Chosen for crystals at the outposts of this dive. */
  public relicsBought = 0;
  public lastDraftDepth = -1;
  public toothPaid = false;
  public beacon: 'idle' | 'ready' | 'spent' = 'idle';
  public pendingRelicChoices: RelicDef[] = [];
  public pendingSkillChoices: SkillNodeDef[] = [];
  public bonusSafeLoad = 0;
  public lastRegenDepth = 0;
  /** What came along from the crate at home. */
  heart = { grade: 0, used: 0, zone: -1, shield: 0 };
  offerDepth = 0;
  cards=freshCards();
  variant(id:string) {
    return id==='v6' ? this.heart.grade : canRefine(id)?this.cards.grades[id]??0:0;
  }
  private packed = new Set<BuildingId>();

  brings(id: BuildingId): boolean {
    return this.packed.has(id);
  }

  /** Everything as it is when a dive begins. Nothing may be packed for the shaft of the day: it is the same for everybody. */
  reset(bare = false): void {
    this.dailyCards = bare ? new SeededRNG(SeededRNG.dailySeedCode() + '-cards') : null;
    const cls = saveStore.data.selectedClass;
    slimeware.loadPersistentState(saveStore.data);

    const startKeys = saveStore.getMetaLevel('meta_startkey');
    this.packed = new Set(bare ? [] : packedNow());

    this.heart = { grade: 0, used: 0, zone: -1, shield: 0 };
    this.cards=freshCards();
    this.offerDepth = 0;
    this.level = 1;
    this.xp = 0;
    this.xpNext = 135;
    this.sp = 0;
    this.gems = saveStore.getBuildingBonus('vault') + (this.brings('vault') ? PACK.gems : 0);
    this.keys = startKeys;
    this.lives = saveStore.getMetaLevel('meta_lives') > 0 ? MAX_LIVES : 1;
    this.maxHp = startingHp() + (this.brings('clinic') ? PACK.hp : 0);
    this.hp = this.maxHp;
    this.maxPlasma = 100 + grown('core') + graft(1);
    this.plasma = this.maxPlasma;
    this.fever = 0;
    this.feverTimer = 0;

    this.runGoldEarned = 0;
    this.runChestsOpened = 0;
    this.runLockedChestsOpened = 0;
    this.runBlueprintsFound = [];
    this.runContractsDone = [];

    this.unlockedSkills.clear();
    this.relics = [];
    this.relicsBought = 0;
    this.lastDraftDepth = -1;
    this.toothPaid = false;
    this.beacon = 'idle';
    this.pendingRelicChoices = [];
    this.pendingSkillChoices = [];
    this.bonusSafeLoad = 0;
    this.lastRegenDepth = 0;

    slimeware.maxSafeLoad = saveStore.baseSafeLoad();
    slimeware.resetForNewRun(true);

    const classDef = SLIME_CLASSES.find((c) => c.id === cls);
    if (classDef?.startImplant && saveStore.data.unlockedClasses.includes(cls)) {
      const imp = slimeware.getImplant(classDef.startImplant);
      slimeware.blueprints.add(imp.id);
      slimeware.unlocked.add(imp.id);
      slimeware.equipped[imp.slot] = imp.id;
    }
    bus.emit('hud:dirty', undefined);
  }

  private availableSkills(): SkillNodeDef[] {
    const { step } = saveStore.data.story;
    return SKILL_NODES.filter(n => !this.hasSkill(n.id) && (!n.act || (!this.dailyCards && step >= CARDS_FROM[n.act])) && n.req.every(id => this.hasSkill(id)));
  }

  canRedraw(): boolean {
    return this.availableSkills().some(n => !this.pendingSkillChoices.includes(n));
  }

  rollLevelUpSkillChoices(count = 3, redraw = false): SkillNodeDef[] {
    const pool = this.availableSkills();
    const dice = () => this.dailyCards?.next() ?? Math.random();
    const hand: SkillNodeDef[] = [];
    const draw = (options: SkillNodeDef[]) => {
      const card = options[Math.floor(dice() * options.length)];
      hand.push(card);
      pool.splice(pool.indexOf(card), 1);
    };
    if (redraw) {
      const fresh = pool.filter(n => !this.pendingSkillChoices.includes(n));
      if (!fresh.length) return [];
      draw(fresh);
    }
    if (count >= 3) {
      const upgrades = pool.filter(n => n.req.length);
      if (upgrades.length && !hand.some(n => n.req.length)) draw(upgrades);
      // The first choice always has an immediate change to movement, weapon or HP.
      if (!this.unlockedSkills.size && !hand.some(n => canRefine(n.id))) {
        const starters = pool.filter(n => canRefine(n.id));
        if (starters.length) draw(starters);
      }
      const other = pool.filter(n => !hand.some(c => c.branch === n.branch));
      if (other.length && hand.length < count) draw(other);
    }
    while (pool.length && hand.length < count) draw(pool);
    if (!redraw) {
      // Only a purchased grade outlives its offer. A redraw cannot improve a seen card.
      for (const id of refinable) if (!this.hasSkill(id)) {
        delete this.cards.grades[id];
        if (id==='v6') this.heart.grade=0;
      }
    }
    const ids=hand.map(n=>n.id).filter(canRefine);
    if (!redraw && ids.length) {
      const id = ids[Math.floor(dice() * ids.length)];
      const { dry, boss } = this.cards;
      const g = rollGrade(this.offerDepth, boss, this.dailyCards ? 0 : dry, dice, cardFloor(id), this.dailyCards ? 5 : ceiling());
      this.cards.grades[id] = g;
      if (id === 'v6') this.heart.grade = g;
      this.cards.boss = false;
      if (!this.dailyCards) this.cards.dry = g >= 2 ? 0 : dry + 1;
    }
    return this.pendingSkillChoices = hand;
  }

  takeSkill(card: SkillNodeDef): void {
    if (!this.pendingSkillChoices.includes(card) || this.hasSkill(card.id)) return;
    this.unlockedSkills.add(card.id);
    if (!this.dailyCards && recordCard(saveStore.data.cardAlbum ??= {}, card.id, this.variant(card.id))) {
      saveStore.saveSoon();
    }
    if (!this.dailyCards) another('mv-paletten', String(this.variant(card.id)));
    this.pendingSkillChoices = [];
    if (card.id === 'v1') {
      this.maxHp += HP.membrane;
      this.hp += HP.membrane;
      this.lastRegenDepth = Math.floor(this.offerDepth / 100);
    }
    if (card.id === 'v6') {
      const bonus = heartHp(this.heart.grade);
      this.maxHp += bonus;
      this.heal(bonus);
    }
    if (card.id === 'v5') this.gainLife();
  }

  hasSkill(id: string): boolean {
    return this.unlockedSkills.has(id);
  }

  hasRelic(id: string): boolean {
    return this.relics.includes(id);
  }

  countTag(tag: SynergyTag): number {
    let c = 0;
    for (const rid of this.relics) {
      const r = RELIC_CATALOG.find((x) => x.id === rid);
      if (!r) continue;
      if (r.tags[0] === tag) c++;
      if (r.tags[1] === tag) c++;
    }
    return c;
  }

  /** Crystals for a relic of one's own choice. Every one that has been bought makes the next one dearer. */
  relicPrice(base: number): number {
    return Math.round(base * RELIC_DEARER ** this.relicsBought);
  }

  rollRelicDraftChoices(count = 3, allowSwap = false): RelicDef[] {
    if (!allowSwap && this.relics.length >= RELIC_ROOM) return (this.pendingRelicChoices = []);
    const dice = () => this.dailyCards?.next() ?? Math.random();
    const left = RELIC_CATALOG.filter((r) => !this.relics.includes(r.id));
    // The dive of the day has the same relics for everybody, however far they have come.
    this.pendingRelicChoices = deal(this.dailyCards ? left : under(left), count, dice);
    return this.pendingRelicChoices;
  }

  heal(amount: number): void {
    this.hp = Math.min(this.maxHp, this.hp + amount);
  }

  /** One more spare life, or full health when Vex cannot carry more. False in the second case. */
  gainLife(): boolean {
    if (this.lives < MAX_LIVES) {
      this.lives++;
      return true;
    }
    this.hp = this.maxHp;
    return false;
  }

  pickRelicFromDraft(id: string, outgoing?: string): RelicDef | null {
    const def = RELIC_CATALOG.find((r) => r.id === id);
    if (!def || this.relics.includes(id)) return null;
    if (this.relics.length >= RELIC_ROOM) {
      if (!outgoing || !this.pendingRelicChoices.some(r => r.id === id)) return null;
      const slot = this.relics.indexOf(outgoing);
      const old = RELIC_CATALOG.find(r => r.id === outgoing);
      if (slot < 0 || !old) return null;
      this.maxHp -= old.statMod?.maxHp ?? 0;
      this.hp = Math.min(this.hp, this.maxHp);
      if (old.id === 'rel_cryocool') this.bonusSafeLoad -= 25;
      this.relics[slot] = id;
    } else {
      if (outgoing) return null;
      this.relics.push(id);
    }
    this.pendingRelicChoices = [];
    if (def.statMod?.maxHp) {
      this.maxHp += def.statMod.maxHp;
      this.hp += def.statMod.maxHp;
    }
    if (def.id === 'rel_cryocool') this.bonusSafeLoad += 25;
    if (def.id === 'rel_goldtooth' && !this.toothPaid) {
      this.gems += 20;
      this.toothPaid = true;
    }
    bus.emit('hud:dirty', undefined);
    return def;
  }

  /**
   * A relic that is found. The first ones come easily and make the dive into something of its own. After that they are
   * rarer, and the bag has a bottom: whoever carried all of them had nothing left to be afraid of. `sure` is paid for or won.
   */
  grantRandomRelic(sure = false): RelicDef | null {
    const have = this.relics.length;
    if (have >= RELIC_ROOM) return null;
    if (!sure && have >= RELIC_EASY && (this.dailyCards?.next() ?? Math.random()) > relicLuck(have)) return null;
    const left = RELIC_CATALOG.filter((r) => !this.relics.includes(r.id));
    const pool = this.dailyCards ? left : under(left);
    if (pool.length === 0) return null;
    const pick = pool[Math.floor((this.dailyCards?.next() ?? Math.random()) * pool.length)];
    return this.pickRelicFromDraft(pick.id);
  }

  addPlasma(amt: number): void {
    this.plasma = Math.min(this.maxPlasma, this.plasma + amt);
  }

  usePlasma(cost: number): boolean {
    if (this.feverTimer > 0) return true;
    if (this.plasma < cost) return false;
    this.plasma -= cost;
    return true;
  }

  /** A race, the dive of the day and the gym: the same body for everybody. */
  allOut = false;

  getStats(): FullPlayerStats {
    const metaWpn = saveStore.getMetaLevel('meta_weapon');
    const metaAir = saveStore.getMetaLevel('meta_air');
    const metaJump = saveStore.getMetaLevel('meta_jump');
    const metaStomp = saveStore.getMetaLevel('meta_stompdash');
    const metaMagnet = saveStore.getMetaLevel('meta_magnet');
    const perks = readPerks();
    const { mode } = perks;

    slimeware.maxSafeLoad = saveStore.baseSafeLoad() + this.bonusSafeLoad + (this.hasSkill('b4') ? 20 : 0);
    const sw = slimeware.computeStats();
    const fit = fitOf(slimeware.equipped.weapon);
    const mods = modNumbers(fit);
    const fever = this.feverTimer > 0;

    const cBlixt = this.countTag('Blixt');
    const cMagma = this.countTag('Magma');
    const cSyra = this.countTag('Syra');
    const cKrono = this.countTag('Krono');
    const cKinetik = this.countTag('Kinetik');
    const cKristall = this.countTag('Kristall');

    // Sum all individual relic statMods.
    let rDmg = 0, rFire = 0, rJump = 0, rDash = 0, rSpd = 0, rCrit = 0, rPlasma = 0, rGem = 0, rRecoil = 0;
    for (const rid of this.relics) {
      const m = RELIC_CATALOG.find((x) => x.id === rid)?.statMod;
      if (!m) continue;
      if (m.dmg) rDmg += m.dmg;
      if (m.fireRate) rFire += m.fireRate;
      if (m.jump) rJump += m.jump;
      if (m.dash) rDash += m.dash;
      if (m.speed) rSpd += m.speed;
      if (m.crit) rCrit += m.crit;
      if (m.plasmaRegen) rPlasma += m.plasmaRegen;
      if (m.gemMult) rGem += m.gemMult;
      if (m.recoil) rRecoil += m.recoil;
    }

    if (this.hasSkill('b22') && this.plasma > this.maxPlasma / 2) rCrit += .08;
    if (this.hasSkill('v22') && this.hp * 3 < this.maxHp) sw.plasmaRegenMult *= 1.35;
    // Apply 2x Tag Set Milestones.
    if (cBlixt >= 2) { rFire += 0.18; rCrit += 0.08; }
    if (cMagma >= 2) { rDmg += 0.25; }
    if (cSyra >= 4)  { rDmg += 0.35; }
    if (cKinetik >= 2) { rJump += 0.14; rSpd += 0.14; rDash += 0.14; }
    if (cKristall >= 2) { rGem += 0.30; }

    sw.critChance = Math.min(0.92, sw.critChance + grownShare('tooth') + mods.crit + graftShare(5) + perks.crit + rCrit + (this.hasSkill('b5') ? 0.1 : 0));
    sw.damageTakenMult *= (1 - graftShare(2)) * (1 - grownShare('foil'));
    sw.plasmaRegenMult *= (1 + grownShare('cell')) * (1 + rPlasma) * (1 + metaWpn * 0.10) * (this.hasSkill('k4') ? 1.25 : 1);

    // Vex starts slow and low, with the hop that Gravity.ts sets.
    // Every upgrade on the way has to be felt.
    const isNakedThruster = sw.thrusterMode === 'naked';
    let moveSpeed = (288 + metaAir * 19) * sw.moveSpeedMult * (1 + rSpd) * (1 + saveStore.getBuildingBonus('pods') / 100) * (1 + grownShare('legs'));
    let accel = (2250 + metaAir * 210) * sw.airControlMult;
    let airControl = Math.min(1.85, 0.64 * sw.airControlMult * (1 + metaAir * 0.12));
    let jumpVel = HOP_SPEED * Math.pow(sw.jumpHeightMult * (1 + rJump) * (1 + metaJump * 0.07 + metaAir * 0.025), 0.56) * (1 + grownShare('spring'));
    // How much of the body he has the use of. What answers the stick, `accel`, is never touched.
    if (!this.allOut) {
      const body = bodyShare();
      moveSpeed *= SLOWEST + (1 - SLOWEST) * body;
      jumpVel *= Math.sqrt(LOWEST + (1 - LOWEST) * body);
    }
    let dashSpeed = (isNakedThruster ? 645 : 755) * Math.pow(sw.dashLengthMult * (1 + rDash + metaAir * 0.04), 0.58);
    let dashDuration = (isNakedThruster ? 0.13 : 0.155) * Math.pow(sw.dashLengthMult * (1 + rDash), 0.45);
    let dashCd = Math.max(0.55, (isNakedThruster ? 1.55 : 1.32) - metaAir * 0.055);

    const stompDashTier = Math.min(3, metaStomp + (this.hasSkill('b3') ? 1 : 0));
    const pistolMk = slimeware.equipped.weapon==='wpn_coffin' ? 1 : Math.min(5, Math.max(1, slimeware.getLevel('wpn_pistol') + Math.floor(metaWpn / 2)));

    let stompDmg = (26 + stompDashTier * 5) * sw.weaponDpsMult * (1 + rDmg + metaWpn * 0.15 + grownShare('heavy') + graftShare(0));
    let weaponDmg = 15 * sw.weaponDpsMult * (1 + rDmg + metaWpn * 0.15 + saveStore.getBuildingBonus('forge') / 100 + grownShare('bite') + graftShare(3) + (this.brings('forge') ? PACK.weapon : 0));
    let fireInterval = 0.34 / (1 + rFire + metaWpn * 0.08) / (1 + grownShare('pulse'));
    let magnetRange = (fever ? 310 : 78) * (1 + metaMagnet * 0.28 + grownShare('pull')) * (cKristall >= 2 ? 1.4 : 1);
    let comboDur = 3.8 * (cKrono >= 2 ? 1.3 : 1);
    let hazardRes = sw.hasIceGrip ? 0.5 : 0;
    let recoilBoost = 1 + rRecoil;

    if (this.hasSkill('k1')) { moveSpeed *= 1.18; accel *= 1.3 + .04*this.variant('k1'); }
    if (this.hasSkill('k2')) { airControl = Math.max(airControl, 1.05); }
    if (this.hasSkill('k3')) { dashCd *= 0.68; dashDuration *= 1.15; }
    if (this.hasSkill('k4')) { moveSpeed *= 1.18; dashCd *= 0.82; }
    if (this.hasSkill('e1')) { jumpVel *= 1.12; comboDur += .12*this.variant('e1'); }
    if (this.hasSkill('e3')) { comboDur *= 1.65; }
    if (this.hasSkill('b1')) { fireInterval *= 0.78; this.maxPlasma = 130 + grown('core') + graft(1) + 4*this.variant('b1'); }
    if (this.hasSkill('b2')) { hazardRes = Math.max(hazardRes, hazardPct(this.variant('b2')) / 100); }
    if (this.hasSkill('v2')) { magnetRange = Math.max(magnetRange, 250) + magnetBonus(this.variant('v2')); }
    if (this.hasRelic('rel_greed')) { magnetRange *= 1.75; }
    comboDur += grown('glue') / 1000;
    dashCd /= 1 + grownShare('brake') + graftShare(4);
    if (this.hasSkill('k8')) comboDur += 1.2;
    if (this.hasSkill('e7')) stompDmg *= 1.35;
    if (this.hasSkill('b6') && this.hp < this.maxHp / 2) weaponDmg *= 1.3;
    if (this.hasSkill('v5')) { stompDmg *= 1.45; }

    hazardRes = 1 - (1 - hazardRes) * perks.burnPain;
    if (mode.body === 'bm_tough') moveSpeed *= 0.95;
    // The great branches. One of them, or none.
    if (saveStore.great('gr_jump')) jumpVel *= 1.12;
    if (saveStore.great('gr_rope')) moveSpeed *= 0.88;
    if (saveStore.great('gr_shot')) { weaponDmg *= 4; fireInterval *= 3; }
    if (mode.shot === 'sm_heavy') { weaponDmg *= 1.45; fireInterval *= 1.33; recoilBoost *= 1.2; }
    if (mode.shot === 'sm_fast') { weaponDmg *= 0.8; fireInterval *= 0.69; recoilBoost *= 0.8; }

    weaponDmg *= mods.damage;
    fireInterval *= mods.interval;
    recoilBoost *= mods.recoil;

    if (sw.weaponKind === 'pistol') {
      // Humble single-shot starter pistol -> scales into snappy burst/magnum as Pistol MK rises.
      fireInterval *= Math.max(0.68, 1.08 - (pistolMk - 1) * 0.09);
      weaponDmg *= 0.92 + (pistolMk - 1) * 0.16;
    } else if (sw.weaponKind === 'shotgun') { fireInterval *= 1.55; weaponDmg *= 0.64; }
    else if (sw.weaponKind === 'smart') { fireInterval *= 0.75; weaponDmg *= 0.78; }
    else if (sw.weaponKind === 'railgun') { fireInterval *= 2.2; weaponDmg *= 2.85; }
    else if (sw.weaponKind === 'monowire') { fireInterval *= 1.15; weaponDmg *= 1.65; }
    else if (sw.weaponKind === 'graviton') { fireInterval *= 2.35; weaponDmg *= 1.9; }
    else if (sw.weaponKind === 'saw') { fireInterval *= 1.25; weaponDmg *= 1.15; }
    else if (sw.weaponKind === 'harpoon') { fireInterval *= 1.7; weaponDmg *= 2.3; }
    else if (sw.weaponKind === 'snot') { fireInterval *= 0.82; weaponDmg *= 0.62; }

    if (fever) {
      moveSpeed *= 1.18;
      stompDmg *= 1.45;
      weaponDmg *= 1.4;
      fireInterval *= 0.72;
    }

    const timedWindow = (this.hasSkill('e3') ? 0.28 : 0.19) * (sw.hasAirComboFreeze ? 1.4 : 1) * (cKrono >= 2 ? 1.25 : 1);
    const gemMult = (this.hasSkill('v4') ? 1.5 : 1.0) * (1 + rGem) * (fever ? 2.0 : 1.0) * (mode.pocket === 'pm_gems' ? 1.4 : 1);
    const strongJump = this.hasSkill('e2');
    const weakJump = mode.jump === 'jm_double';

    return {
      moveSpeed,
      accel,
      airControl,
      jumpVel,
      dashSpeed,
      dashDuration,
      dashCd,
      stompDmg,
      weaponDmg,
      fireInterval,
      magnetRange,
      comboDur,
      hazardRes,
      timedWindow,
      landWindow: timedWindow * perks.landing,
      gemMult,
      recoilBoost,
      stompDashTier,
      pistolMk,
      // Nova showed him one. What is learned is never forgotten, and comes on top of what is bought.
      airJumps: (strongJump ? 1 : 0) + (weakJump ? 1 : 0) + (saveStore.data.heard?.includes('echoed') ? 1 : 0) + (saveStore.great('gr_jump') ? 1 : 0),
      airJump: strongJump ? 0.95 : 0.78,
      hasShockwave: this.hasSkill('e4') || saveStore.data.selectedClass === 'obsidian',
      hasSupernova: this.hasSkill('e5'),
      hasPhantomDash: this.hasSkill('k5'),
      hasBloodthirst: this.hasSkill('v3') || cSyra >= 2,
      setStormAvatar: cBlixt >= 4,
      setSupernovaLava: cMagma >= 4,
      setPlagueArmorMelt: cSyra >= 4,
      setTimeLord: cKrono >= 4,
      setMach3Kinetic: cKinetik >= 4,
      setPrismOverlord: cKristall >= 4,
      perks,
      fit,
      mods,
      sw,
    };
  }
}

export const rpg = new RPGState();
