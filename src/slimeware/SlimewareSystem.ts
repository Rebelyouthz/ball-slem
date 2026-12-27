import { under } from '../rpg/Ceiling';
import { bus } from '../core/EventBus';
import { tr } from '../i18n';
import {
  CyberWeaponKind,
  IMPLANT_CATALOG,
  ImplantDef,
  NAKED_STARTER_EQUIP,
  NAKED_STARTER_UNLOCKED,
  SlimewareSlot,
  STARTER_KNOWN_BLUEPRINTS,
  ThrusterMode,
  WetwareKind,
} from './Implants';

/**
 * What Vex has built in: one implant in each of six slots. They change how Vex moves, shoots and
 * survives. More load than the tolerance gives extra power, at a price.
 */

export interface ComputedSlimewareStats {
  chromeLoad: number;
  maxSafeLoad: number;
  overclockPct: number; // 0 if <= 100%, up to 0.50 at 150%
  jumpHeightMult: number;
  dashLengthMult: number;
  dashCurveRate: number;
  airControlMult: number;
  moveSpeedMult: number;
  plasmaRegenMult: number;
  weaponDpsMult: number;
  recoilLiftMult: number;
  critChance: number;
  damageTakenMult: number;
  shardRewardMult: number;
  thrusterMode: ThrusterMode;
  weaponKind: CyberWeaponKind;
  wetwareKind: WetwareKind;
  hasIceGrip: boolean;
  hasRazorGel: boolean;
  hasMirrorShield: boolean;
  hasLaserSight: boolean;
  hasAirComboFreeze: boolean;
  hasSandevistan: boolean;
  hasBerserkBurn: boolean;
}

export class SlimewareManager {
  public equipped: Record<SlimewareSlot, string> = { ...NAKED_STARTER_EQUIP };

  public unlocked = new Set<string>(NAKED_STARTER_UNLOCKED);

  // Upgrade levels MK.I (1) -> MK.V (5)
  public levels: Record<string, number> = {};
  public maxSafeLoad = 100;
  public maxHardCapLoad = 150; // Up to 150% Edgerunner Overclock

  // Runtime Overheat meter when overclocked > 100 MW (0 .. 100)
  public overheat = 0;
  // Blueprints discovered from Cyber-Chests & Bosses (persistent across runs!)
  public blueprints = new Set<string>(STARTER_KNOWN_BLUEPRINTS);

  loadPersistentState(data: {
    stunts?: { hook?:number };
    foundBlueprints?: string[];
    unlockedImplants?: string[];
    equippedImplants?: Record<string, string>;
    implantLevels?: Record<string, number>;
  }): void {
    this.blueprints = new Set([...STARTER_KNOWN_BLUEPRINTS, ...(data.foundBlueprints || [])]);
    if ((data.stunts?.hook ?? 0)>0) this.blueprints.add('wet_chatter');
    this.unlocked = new Set([...NAKED_STARTER_UNLOCKED, ...(data.unlockedImplants || [])]);
    for (const id of this.unlocked) this.blueprints.add(id);
    this.equipped = { ...NAKED_STARTER_EQUIP };
    if (data.equippedImplants) {
      for (const slot of Object.keys(this.equipped) as SlimewareSlot[]) {
        const cand = data.equippedImplants[slot];
        if (cand && this.unlocked.has(cand)) {
          this.equipped[slot] = cand;
        }
      }
    }
    this.levels = { ...(data.implantLevels || {}) };
  }

  exportPersistentState(): {
    foundBlueprints: string[];
    unlockedImplants: string[];
    equippedImplants: Record<SlimewareSlot, string>;
    implantLevels: Record<string, number>;
  } {
    return {
      foundBlueprints: Array.from(this.blueprints),
      unlockedImplants: Array.from(this.unlocked),
      equippedImplants: { ...this.equipped },
      implantLevels: { ...this.levels },
    };
  }

  hasBlueprint(id: string): boolean {
    return this.blueprints.has(id);
  }

  private blueprintPool() {
    return IMPLANT_CATALOG.filter(imp => imp.id !== 'wet_eulogy' && !this.blueprints.has(imp.id));
  }

  canDiscoverBlueprint(): boolean {
    return this.blueprintPool().length > 0;
  }

  discoverRandomBlueprint(): ImplantDef | null {
    const pool = under(this.blueprintPool());
    if (pool.length === 0) return null;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    this.blueprints.add(pick.id);
    bus.emit('slimeware:updated', undefined);
    return pick;
  }

  resetForNewRun(keepMetaBlueprints = true): void {
    this.overheat = 0;
    if (!keepMetaBlueprints) {
      this.equipped = { ...NAKED_STARTER_EQUIP };
      this.levels = {};
    }
  }

  getImplant(id: string): ImplantDef {
    return IMPLANT_CATALOG.find((x) => x.id === id) || IMPLANT_CATALOG[0];
  }

  getEquipped(slot: SlimewareSlot): ImplantDef {
    return this.getImplant(this.equipped[slot]);
  }

  getLevel(id: string): number {
    return this.levels[id] || 1;
  }

  getUpgradeCost(id: string): number {
    const lvl = this.getLevel(id);
    return Math.round(14 + lvl * 12);
  }

  canEquip(def: ImplantDef): boolean {
    const currentInSlot = this.getEquipped(def.slot);
    const projectedLoad = this.getTotalChromeLoad() - currentInSlot.chromeLoad + def.chromeLoad;
    return projectedLoad <= this.maxHardCapLoad;
  }

  getTotalChromeLoad(): number {
    let sum = 0;
    for (const s of Object.keys(this.equipped) as SlimewareSlot[]) {
      sum += this.getEquipped(s).chromeLoad;
    }
    return sum;
  }

  equipOrBuy(def: ImplantDef, gemsAvailable: number): { ok: boolean; spent: number; reason?: string } {
    if (!this.canEquip(def)) {
      return { ok: false, spent: 0, reason: tr`Går över 150 MW belastning` };
    }
    let spent = 0;
    if (!this.unlocked.has(def.id)) {
      if (gemsAvailable < def.costGems) {
        return { ok: false, spent: 0, reason: tr`Kräver ${def.costGems} kristaller` };
      }
      spent = def.costGems;
      this.unlocked.add(def.id);
      this.levels[def.id] = 1;
    }
    this.equipped[def.slot] = def.id;
    bus.emit('slimeware:updated', undefined);
    bus.emit('hud:dirty', undefined);
    return { ok: true, spent };
  }

  upgradeImplant(def: ImplantDef, gemsAvailable: number): { ok: boolean; spent: number } {
    const lvl = this.getLevel(def.id);
    if (!this.unlocked.has(def.id) || lvl >= 5) return { ok: false, spent: 0 };
    const cost = this.getUpgradeCost(def.id);
    if (gemsAvailable < cost) return { ok: false, spent: 0 };
    this.levels[def.id] = lvl + 1;
    bus.emit('slimeware:updated', undefined);
    bus.emit('hud:dirty', undefined);
    return { ok: true, spent: cost };
  }

  coolOverheat(amount: number): void {
    if (this.overheat > 0) {
      this.overheat = Math.max(0, this.overheat - amount);
    }
  }

  computeStats(): ComputedSlimewareStats {
    const load = this.getTotalChromeLoad();
    const overclockPct = load > this.maxSafeLoad ? Math.min(0.5, (load - this.maxSafeLoad) / 100) : 0;
    // Edgerunner Overclock boosts power up to +65% damage and +30% dash reach.
    const ocDamageBoost = overclockPct * 1.3;
    const ocDashBoost = overclockPct * 0.6;

    let jumpH = 1.0;
    let dashL = 1.0 + ocDashBoost;
    let dashCurve = 1.4;
    let airCtrl = 1.0;
    let moveSpd = 1.0;
    let plasmaReg = 1.0;
    let wpnDps = 1.0 + ocDamageBoost;
    let recoil = 1.0;
    let crit = 0.08 + overclockPct * 0.25;
    let armor = 0;

    for (const slot of Object.keys(this.equipped) as SlimewareSlot[]) {
      const imp = this.getEquipped(slot);
      const lvlScale = 1 + (this.getLevel(imp.id) - 1) * 0.14; // +14% stronger per MK upgrade
      if (imp.jumpHeightBonus) jumpH += imp.jumpHeightBonus * lvlScale;
      if (imp.dashLengthBonus) dashL += imp.dashLengthBonus * lvlScale;
      if (imp.dashCurveRate) dashCurve = Math.max(dashCurve, imp.dashCurveRate * lvlScale);
      if (imp.airControlBonus) airCtrl += imp.airControlBonus * lvlScale;
      if (imp.moveSpeedBonus) moveSpd += imp.moveSpeedBonus * lvlScale;
      if (imp.plasmaRegenBonus) plasmaReg += imp.plasmaRegenBonus * lvlScale;
      if (imp.weaponDpsBonus) wpnDps += imp.weaponDpsBonus * lvlScale;
      if (imp.recoilLiftBonus) recoil = imp.recoilLiftBonus * (1 + (this.getLevel(imp.id) - 1) * 0.1);
      if (imp.critBonus) crit += imp.critBonus * lvlScale;
      if (imp.armorBonus) armor += imp.armorBonus * lvlScale;
    }

    const thr = this.getEquipped('thrusters');
    const wpn = this.getEquipped('weapon');
    const mem = this.getEquipped('membrane');
    const opt = this.getEquipped('optics');
    const wet = this.getEquipped('wetware');
    const cor = this.getEquipped('core');

    return {
      chromeLoad: load,
      maxSafeLoad: this.maxSafeLoad,
      overclockPct,
      jumpHeightMult: jumpH,
      dashLengthMult: dashL,
      dashCurveRate: dashCurve,
      airControlMult: airCtrl,
      moveSpeedMult: moveSpd,
      plasmaRegenMult: plasmaReg,
      weaponDpsMult: wpnDps,
      recoilLiftMult: recoil,
      critChance: Math.min(0.85, crit),
      damageTakenMult: Math.max(0.6, 1 - armor),
      shardRewardMult: 1 + overclockPct * 2.0,
      thrusterMode: thr.thrusterMode || 'naked',
      weaponKind: wpn.weaponKind || 'pistol',
      wetwareKind: wet.wetwareKind || 'none',
      hasIceGrip: mem.id === 'mem_smartgrip',
      hasRazorGel: mem.id === 'mem_razor',
      hasMirrorShield: mem.id === 'mem_mirror',
      hasLaserSight: opt.id === 'opt_kiroshi',
      hasAirComboFreeze: opt.id === 'opt_aircombo',
      hasSandevistan: cor.id === 'core_sandevistan',
      hasBerserkBurn: cor.id === 'core_berserk',
    };
  }
}

export const slimeware = new SlimewareManager();
