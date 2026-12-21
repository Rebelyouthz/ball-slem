import {
  ImplantDef,
  SlimewareSlot,
  slimeware,
  RARITY_COLORS,
} from '../slimeware/SlimewareSystem';
import {
  SkillNodeDef,
  RelicDef,
  ShopItemDef,
  SlimeClassDef,
  SynergyTag,
  rpg,
} from '../rpg/Progression';
import { sprites } from './AssetFactory';
import { EnemyType } from '../world/ChunkGenerator';

export type StatTone = 'up' | 'down' | 'neutral';

export interface StatLine {
  text: string;
  tone: StatTone;
}

/** Renders structured Green (upgrade) / Red (downgrade or load cost) / Neutral (passive mechanic) stat lines */
export function renderStatLinesHtml(lines: readonly StatLine[], compact = false): string {
  return `<div class="stat-diff-list ${compact ? 'compact' : ''}">${lines
    .map((l) => {
      const prefix = l.tone === 'up' ? '▲ ' : l.tone === 'down' ? '▼ ' : '• ';
      return `<div class="stat-line is-${l.tone}">${prefix}${l.text}</div>`;
    })
    .join('')}</div>`;
}

// ============================================================================
// 1. REAL-TIME GREEN / RED / NEUTRAL STAT COMPARISON ENGINE
// ============================================================================

const PASSIVE_IMPLANT_NOTES: Record<string, string> = {
  core_naked: 'Helt naken biologisk kärna (0 MW) — operera in en reaktor för bio-energi',
  core_biosync: 'Stabil bio-synkroniserad gelékärna utan överhettningsrisk',
  core_sandevistan: 'Perfekta Hurricane Flips & Parries aktiverar 25% Sandevistan Witch-Time',
  core_berserk: 'Kokar slemmet vid Overdrive och bränner närliggande fiender automatiskt',
  core_airgyro: 'Optimerad för långa luftkombos utan markkontakt',
  thr_naked: 'Naturlig gelékropp med kort sid-ryck — operera in Bio-Senor för full Vector-Dash',
  thr_tendons: '360° fritt riktbar Vector-Dash med analog spak eller WASD',
  thr_microjets: 'Styr och kurva dash-banan mitt i luften runt lasrar',
  thr_blinkwarp: 'Fas-teleporterar genom lasrar, plattformar och fiender med EMP-puls',
  thr_piston: 'Dasha snett ner i plattform + Hopp för 190% Celeste Wave-Dash!',
  thr_hovergyro: 'Håll inne Hopp under fall för kontrollerad Zero-G svävning',
  wpn_pistol: 'Startpistol: MK.3 låser upp Dubbelpistol-salva & MK.5 låser upp Guld-Magnum!',
  wpn_shotgun: 'Avfyrar 5 glödande plasmahagel — rekylen lyfter dig som raketstövlar!',
  wpn_smartswarm: 'Låser automatiskt på mål och kurvar mikronålar runt hörn',
  wpn_railgun: 'Genomträngande hyperstråle genom 6 fiender, TNT och hemliga väggar',
  wpn_monowire: '2 400°C nanotråd klyver grupper och raderar fiendeskott i en båge',
  wpn_graviton: 'Skjuter ett svart hål som klumpar ihop fiender & TNT för Mega-Stomp',
  wpn_orbitalsaw: '3 autonoma sågklingor kretsar runt Vex + studsande sågskott',
  mem_naked: 'Naket oskyddat cellmembran (0 MW)',
  mem_gel: 'Härdat lättviktsmembran med 12% skadedämpning och spänst',
  mem_smartgrip: '100% fäste på is, permanent väggklister & -50% skada från fällor',
  mem_razor: 'Klyver fiender på kontakt under hög fart, dash eller pisk-sving',
  mem_mirror: 'Uppladdningsbar krom-sköld som reflekterar 1 träff var 12:e sekund',
  opt_naked: 'Naturliga slem-ögon utan cyber-optik (0 MW)',
  opt_basic: 'Förbättrad Kiroshi Smart-Aim med +12% kritisk chans',
  opt_kiroshi: 'Projicerar live holografisk lasersiktlinje för vapen & 360°-Dash',
  opt_aircombo: 'Combo-timern fryser helt i luften & +50% Hurricane Flip-fönster',
  wet_none: 'Ren biologi — noll Chrome-belastning på nervsystemet',
  wet_mitosis: 'Klyver Vex i TVÅ skjutande cyber-kloner i 5s vid Flip/Dash!',
  wet_parasite: 'Kapa fiende-mechs inifrån med [LB]/Dash och spräng dig ut i slow-mo!',
  wet_katamari: 'Suger upp skrot till roterande pansar — tryck [RB] för 360° splitterbomb!',
};

export function compareImplantStats(def: ImplantDef, previewNextMk = false): StatLine[] {
  const lines: StatLine[] = [];
  const equipped = slimeware.getEquipped(def.slot);
  const isSame = equipped.id === def.id;
  const curLvl = slimeware.getLevel(def.id);
  const eqLvl = slimeware.getLevel(equipped.id);

  const scaleAt = (imp: ImplantDef, key: keyof ImplantDef, lvl: number): number => {
    const raw = (imp[key] as number | undefined) || 0;
    if (!raw) return 0;
    if (key === 'recoilLiftBonus') return raw * (1 + (lvl - 1) * 0.1);
    return raw * (1 + (lvl - 1) * 0.14);
  };

  const fields: { key: keyof ImplantDef; label: string; unit?: string }[] = [
    { key: 'jumpHeightBonus', label: 'Hopphöjd' },
    { key: 'dashLengthBonus', label: 'Dash-längd' },
    { key: 'airControlBonus', label: 'Luftkontroll' },
    { key: 'moveSpeedBonus', label: 'Rullhastighet' },
    { key: 'weaponDpsBonus', label: 'Vapen- & Stomp-DPS' },
    { key: 'recoilLiftBonus', label: 'Rekyl-lyftkraft' },
    { key: 'critBonus', label: 'Kritisk Chans' },
    { key: 'armorBonus', label: 'Skadereducering' },
    { key: 'plasmaRegenBonus', label: 'Bio-Plasmaregen' },
  ];

  if (isSame) {
    // Currently equipped: show upgrade preview MK.lvl -> MK.(lvl+1) in GREEN, or active maxed stats!
    const nextLvl = previewNextMk ? curLvl : Math.min(5, curLvl + 1);
    const canUpgrade = curLvl < 5 && !previewNextMk;
    for (const f of fields) {
      const nowVal = scaleAt(def, f.key, curLvl);
      if (nowVal <= 0) continue;
      if (canUpgrade) {
        const nxtVal = scaleAt(def, f.key, nextLvl);
        const gainPct = Math.max(1, Math.round((nxtVal - nowVal) * 100));
        lines.push({
          tone: 'up',
          text: `${f.label}: +${Math.round(nowVal * 100)}% → +${Math.round(nxtVal * 100)}% (+${gainPct}% vid MK.${nextLvl})`,
        });
      } else {
        lines.push({
          tone: 'up',
          text: `+${Math.round(nowVal * 100)}% ${f.label} (Aktiv MK.${curLvl})`,
        });
      }
    }
    if (def.dashCurveRate) {
      const cNow = def.dashCurveRate * (1 + (curLvl - 1) * 0.14);
      if (canUpgrade) {
        const cNxt = def.dashCurveRate * (1 + curLvl * 0.14);
        lines.push({ tone: 'up', text: `Dash-kurvstyrning: ${cNow.toFixed(1)} → ${cNxt.toFixed(1)} rad/s` });
      } else {
        lines.push({ tone: 'up', text: `Dash-kurvstyrning: ${cNow.toFixed(1)} rad/s` });
      }
    }
    if (def.id === 'wpn_pistol') {
      if (canUpgrade) {
        lines.unshift({
          tone: 'up',
          text:
            nextLvl === 3
              ? `MK.3 MILSTOLPE: Låser upp DUBBELPISTOL (2 skott/salva) +16% Skada & +9% Eldhastighet!`
              : nextLvl === 5
              ? `MK.5 MILSTOLPE: Låser upp GULD-MAGNUM (3-skotts tri-burst) +16% Skada!`
              : `Pistol-trim MK.${curLvl} → MK.${nextLvl}: +16% Skada, +9% Eldhastighet & Snabbare Kulor`,
        });
      } else {
        lines.unshift({ tone: 'up', text: 'GULD-MAGNUM MK.5 AKTIV (3-skotts tri-burst & maximal eldhastighet!)' });
      }
    }
    lines.push({ tone: 'neutral', text: `Chrome-belastning: ${def.chromeLoad} MW (ingen ökning vid MK-trim)` });
  } else {
    // Compare candidate against currently equipped implant in this slot!
    const candLvl = slimeware.unlocked.has(def.id) ? curLvl : 1;
    for (const f of fields) {
      const candVal = scaleAt(def, f.key, candLvl);
      const eqVal = scaleAt(equipped, f.key, eqLvl);
      const diff = candVal - eqVal;
      if (Math.abs(diff) < 0.005) {
        if (candVal > 0) {
          lines.push({ tone: 'neutral', text: `Oförändrad ${f.label} (+${Math.round(candVal * 100)}%)` });
        }
        continue;
      }
      const sign = diff > 0 ? '+' : '';
      lines.push({
        tone: diff > 0 ? 'up' : 'down',
        text: `${sign}${Math.round(diff * 100)}% ${f.label} (nu +${Math.round(eqVal * 100)}% → +${Math.round(candVal * 100)}%)`,
      });
    }

    const loadDiff = def.chromeLoad - equipped.chromeLoad;
    if (loadDiff < 0) {
      lines.push({ tone: 'up', text: `${loadDiff} MW lägre Chrome-belastning (${equipped.chromeLoad} → ${def.chromeLoad} MW)` });
    } else if (loadDiff > 0) {
      lines.push({ tone: 'down', text: `+${loadDiff} MW högre Chrome-belastning (${equipped.chromeLoad} → ${def.chromeLoad} MW)` });
    } else {
      lines.push({ tone: 'neutral', text: `Oförändrad Chrome-belastning (${def.chromeLoad} MW)` });
    }
  }

  if (PASSIVE_IMPLANT_NOTES[def.id]) {
    lines.push({ tone: 'neutral', text: PASSIVE_IMPLANT_NOTES[def.id] });
  }
  return lines;
}

const SKILL_STAT_MAP: Record<string, StatLine[]> = {
  k1: [
    { tone: 'up', text: '+22% Rullhastighet & Toppfart' },
    { tone: 'up', text: '+30% Snabbare start- & bromsacceleration' },
  ],
  k2: [
    { tone: 'up', text: '+35% Luftkontroll i 120Hz' },
    { tone: 'up', text: '+40% Längre Apex Hang-Time & Coyote-fönster' },
  ],
  k3: [
    { tone: 'up', text: '-35% Kortare Dash-cooldown' },
    { tone: 'up', text: '+20% Längre Vector-Dash räckvidd' },
    { tone: 'neutral', text: 'Dash krossar trälådor och tänder TNT direkt' },
  ],
  k4: [
    { tone: 'up', text: '+22% Högre Toppfart' },
    { tone: 'up', text: '+25% Snabbare Bio-Plasmaregen' },
    { tone: 'neutral', text: 'Noll tröghet vid 180° riktningsändring' },
  ],
  k5: [
    { tone: 'up', text: '+100% Kontakt-immunitet mot vanliga fiender under Dash' },
    { tone: 'neutral', text: 'Dash genom monster ger direkt +1 Combo & Overdrive Fever' },
  ],
  e1: [
    { tone: 'up', text: '+16% Högre Hopphöjd' },
    { tone: 'up', text: '+20% Kraftigare studs på fiender & Spore-ballonger' },
  ],
  e2: [
    { tone: 'up', text: '+1 Extra Akrobatiskt Dubbelhopp i luften' },
    { tone: 'neutral', text: 'Stackar fritt med Gunboots-vapenrekyl!' },
  ],
  e3: [
    { tone: 'up', text: '+65% Längre Combo-varaktighet' },
    { tone: 'up', text: '+100% Större tidsfönster för perfekt Hurricane Flip' },
  ],
  e4: [
    { tone: 'up', text: '+140 px Kinetisk Stomp-Chockvåg vid varje luftträff' },
    { tone: 'neutral', text: 'Välter pansrade Kristallskalbaggar och spränger lådor runt dig' },
  ],
  e5: [
    { tone: 'up', text: '+80% Kritisk skada på Timed Hurricane Flips' },
    { tone: 'up', text: '+100% Snabbare uppladdning av 2X Overdrive Fever' },
  ],
  b1: [
    { tone: 'up', text: '+25% Eldhastighet på inbäddat Cyber-Vapen' },
    { tone: 'up', text: '+30 Max Bio-Plasma kapacitet' },
  ],
  b2: [
    { tone: 'up', text: '-65% Skada från Lava, Syra och Lasergaller' },
    { tone: 'neutral', text: 'Skyddar membranet i Syrasumpen och Magmasmedjan' },
  ],
  b3: [
    { tone: 'up', text: '+100% Dubbel skada med Heavy Meteor Slam [B]' },
    { tone: 'neutral', text: 'Krossade plattformar släpper bonuskristaller' },
  ],
  b4: [
    { tone: 'up', text: '+20 MW Högre säker Bio-Tolerans hos Ripperdoc' },
    { tone: 'up', text: '+45% Snabbare kylning av Edgerunner Overheat' },
  ],
  b5: [
    { tone: 'up', text: '+40% Kritisk skada med alla Cyber-Vapen' },
    { tone: 'up', text: '+100% Gratis full HP-läkning vid varje Utpost-bro' },
  ],
  v1: [
    { tone: 'up', text: '+45 Max HP direkt' },
    { tone: 'up', text: '+18 HP automatisk regenerering var 100:e meter' },
  ],
  v2: [
    { tone: 'up', text: '+110% Större magneträckvidd för loot & livsklot' },
    { tone: 'neutral', text: 'Suger in kristaller genom plattformar i närheten' },
  ],
  v3: [
    { tone: 'up', text: '+5 HP Läkning vid varje kill' },
    { tone: 'up', text: '+11 HP Läkning vid Timed Hurricane Flip-kills' },
  ],
  v4: [
    { tone: 'up', text: '+50% Fler Kristaller (💎) från alla källor' },
    { tone: 'up', text: '+50% Mer XP för snabbare Skill Points' },
  ],
  v5: [
    { tone: 'up', text: '+1 Extra Reserv-Liv (❤) direkt' },
    { tone: 'up', text: '+55% Skada mot alla 6 Flerfas-Bossar' },
  ],
};

export function getSkillStatLines(node: SkillNodeDef): StatLine[] {
  return SKILL_STAT_MAP[node.id] || [{ tone: 'neutral', text: node.desc }];
}

export function getRelicStatLines(r: RelicDef): StatLine[] {
  const lines: StatLine[] = [];
  const m = r.statMod;
  if (m?.dmg) lines.push({ tone: 'up', text: `+${Math.round(m.dmg * 100)}% Vapen- & Stompskada` });
  if (m?.fireRate) lines.push({ tone: 'up', text: `+${Math.round(m.fireRate * 100)}% Eldhastighet` });
  if (m?.jump) lines.push({ tone: 'up', text: `+${Math.round(m.jump * 100)}% Hopphöjd` });
  if (m?.dash) lines.push({ tone: 'up', text: `+${Math.round(m.dash * 100)}% Dash-längd` });
  if (m?.speed) lines.push({ tone: 'up', text: `+${Math.round(m.speed * 100)}% Rullhastighet` });
  if (m?.crit) lines.push({ tone: 'up', text: `+${Math.round(m.crit * 100)}% Kritisk Chans` });
  if (m?.maxHp) lines.push({ tone: 'up', text: `+${m.maxHp} Max HP & Direktläkning` });
  if (m?.plasmaRegen) lines.push({ tone: 'up', text: `+${Math.round(m.plasmaRegen * 100)}% Bio-Plasmaregen` });
  if (m?.gemMult) lines.push({ tone: 'up', text: `+${Math.round(m.gemMult * 100)}% Kristallvärde` });
  if (m?.recoil) lines.push({ tone: 'up', text: `+${Math.round(m.recoil * 100)}% Gunboots Rekyl-lyft` });
  if (r.id === 'rel_cryocool') lines.push({ tone: 'up', text: '+25 MW Säker Bio-Tolerans hos Ripperdoc' });

  // Preview tag set milestone!
  const t0 = r.tags[0];
  const t1 = r.tags[1];
  if (t0 === t1) {
    const nextCnt = rpg.countTag(t0) + 2;
    lines.push({
      tone: nextCnt >= 2 ? 'up' : 'neutral',
      text: `Dubbel [${t0}]-synergi (${rpg.countTag(t0)} → ${nextCnt}/4)`,
    });
  } else {
    for (const tg of [t0, t1]) {
      const c = rpg.countTag(tg);
      if (c + 1 === 2 || c + 1 === 4) {
        lines.push({ tone: 'up', text: `LÅSER UPP ${c + 1}x [${tg.toUpperCase()}]-SETBONUS!` });
      }
    }
  }
  lines.push({ tone: 'neutral', text: r.desc });
  return lines;
}

export function getShopStatLines(item: ShopItemDef): StatLine[] {
  switch (item.id) {
    case 'heal':
      return [
        { tone: 'up', text: '+50 HP Direktläkning vid utposten' },
        { tone: 'up', text: '-100% Edgerunner Overheat-värme' },
      ];
    case 'key':
      return [
        { tone: 'up', text: '+1 Gruvnyckel 🗝 i fickan direkt' },
        { tone: 'neutral', text: 'Öppnar Låsta Guldkistor eller Cyber-Valvkistor med Ritningar 📜!' },
      ];
    case 'draft':
      return [
        { tone: 'up', text: '+1 Valbar Synergi-Relik (Välj 1 av 3)' },
        { tone: 'neutral', text: 'Bygger mot 2x och 4x Element-Setbonusar detta dyk' },
      ];
    case 'life':
      return [
        { tone: 'up', text: '+1 Extra Reserv-Liv (❤)' },
        { tone: 'neutral', text: 'Återupplivar dig direkt i schaktet vid dödlig krasch' },
      ];
    case 'sp':
      return [
        { tone: 'up', text: '+1 DNA Skill Point direkt' },
        { tone: 'neutral', text: 'Kan investeras i alla 4 grenar i DNA-trädet' },
      ];
    case 'cap':
      return [
        { tone: 'up', text: '+15 MW Högre säker Chrome Bio-Tolerans' },
        { tone: 'neutral', text: 'Låter dig bära tyngre Iconic-implantat utan Overheat' },
      ];
    case 'plasma':
      return [
        { tone: 'up', text: '+100% Max Bio-Plasma direkt' },
        { tone: 'up', text: '+7.4 sek Omedelbar 2X ABYSSAL OVERDRIVE FEVER!' },
      ];
    default:
      return [{ tone: 'neutral', text: item.desc }];
  }
}

export function getClassStatLines(cls: SlimeClassDef): StatLine[] {
  switch (cls.id) {
    case 'vex01':
      return [
        { tone: 'up', text: '+15% Bio-Plasmaregen' },
        { tone: 'neutral', text: 'Balanserad luftstyrning & Hurricane Flip-kontroll' },
      ];
    case 'obsidian':
      return [
        { tone: 'up', text: '+35 Max HP från start (135 HP)' },
        { tone: 'up', text: '+45% Vapen-DPS (Startar med Berserk-Reaktor)' },
        { tone: 'down', text: '+16 MW Högre start-Chrome Load' },
        { tone: 'neutral', text: 'Hårda landningar skapar automatisk skalbaggs-vältande chockvåg' },
      ];
    case 'volt9':
      return [
        { tone: 'up', text: '+36% Hopphöjd & +48% Kurvbar Dash (Twin-Vector Microjets)' },
        { tone: 'up', text: '+55% Dash-cooldown återställning vid luft-kills' },
        { tone: 'down', text: '+18 MW Högre start-Chrome Load' },
      ];
    case 'myco':
      return [
        { tone: 'up', text: '+100% Gift-immunitet (Giftplattformar läker dig istället!)' },
        { tone: 'up', text: '+100% Is-fäste & Väggklister (Smart-Grip Nanohud)' },
        { tone: 'neutral', text: 'Lämnar frätande giftsporer vid vägghopp' },
      ];
    case 'chronozero':
      return [
        { tone: 'up', text: '+30% Kritisk Chans & +35% Bio-Plasmaregen' },
        { tone: 'up', text: 'Startar med Iconic Sandevistan Krono-Kärna' },
        { tone: 'down', text: '+20 MW Högre start-Chrome Load' },
      ];
  }
}

// ============================================================================
// 2. BESPOKE PROCEDURAL CYBERPUNK SVG ILLUSTRATIONS, LOGOS & CANVAS EMBLEMS
// ============================================================================

export function getGameLogoSvg(): string {
  return `<svg viewBox="0 0 88 88" width="66" height="66" class="cyber-logo-svg" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <radialGradient id="slimeGlow" cx="38%" cy="32%" r="65%">
        <stop offset="0%" stop-color="#a7f3d0"/>
        <stop offset="45%" stop-color="#2ef79f"/>
        <stop offset="100%" stop-color="#0284c7"/>
      </radialGradient>
      <linearGradient id="chromeRim" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#38e8ff"/>
        <stop offset="50%" stop-color="#2ef79f"/>
        <stop offset="100%" stop-color="#c074ff"/>
      </linearGradient>
    </defs>
    <polygon points="44,3 81,24 81,64 44,85 7,64 7,24" fill="rgba(7,15,28,0.9)" stroke="url(#chromeRim)" stroke-width="2.8"/>
    <polygon points="44,10 74,27 74,61 44,78 14,61 14,27" fill="none" stroke="rgba(56,232,255,0.28)" stroke-width="1.2" stroke-dasharray="4 3"/>
    <path d="M20,48 C20,30 30,20 44,20 C58,20 68,30 68,48 C68,60 59,66 44,66 C29,66 20,60 20,48 Z" fill="url(#slimeGlow)" stroke="#ecfeff" stroke-width="2"/>
    <ellipse cx="34" cy="30" rx="8" ry="4" transform="rotate(-24 34 30)" fill="#fff" opacity="0.72"/>
    <circle cx="44" cy="46" r="10" fill="#09111f" stroke="#38e8ff" stroke-width="2"/>
    <circle cx="44" cy="46" r="4.5" fill="#ffbe3b"/>
    <circle cx="34" cy="42" r="4.8" fill="#fff"/><circle cx="35" cy="42" r="2.3" fill="#022c22"/>
    <circle cx="54" cy="42" r="4.8" fill="#09111f" stroke="#ff3358" stroke-width="1.8"/><circle cx="54" cy="42" r="2.1" fill="#ff3358"/>
  </svg>`;
}

export function getSlotSvg(slot: SlimewareSlot, color = '#38e8ff'): string {
  const inner: Record<SlimewareSlot, string> = {
    core: `<circle cx="24" cy="24" r="13" fill="none" stroke="${color}" stroke-width="2.5" stroke-dasharray="5 3"/>
           <circle cx="24" cy="24" r="6.5" fill="${color}"/><path d="M24,5 v6 M24,37 v6 M5,24 h6 M37,24 h6" stroke="#fff" stroke-width="2"/>`,
    thrusters: `<path d="M14,12 L24,7 L34,12 L31,28 L17,28 Z" fill="none" stroke="${color}" stroke-width="2.4"/>
                <path d="M18,30 L14,41 L24,35 L34,41 L30,30" fill="${color}"/>`,
    weapon: `<rect x="9" y="18" width="24" height="9" rx="2" fill="${color}"/>
             <rect x="31" y="20" width="9" height="5" fill="#fff"/><path d="M13,27 L10,37 L18,37 L20,27" fill="none" stroke="${color}" stroke-width="2.2"/>`,
    membrane: `<polygon points="24,7 39,15 39,33 24,41 9,33 9,15" fill="none" stroke="${color}" stroke-width="2.5"/>
               <polygon points="24,13 33,18 33,30 24,35 15,30 15,18" fill="${color}" opacity="0.45"/>`,
    optics: `<path d="M6,24 Q24,10 42,24 Q24,38 6,24 Z" fill="none" stroke="${color}" stroke-width="2.4"/>
             <circle cx="24" cy="24" r="6.5" fill="${color}"/><circle cx="24" cy="24" r="2.5" fill="#050811"/>`,
    wetware: `<path d="M16,9 C32,15 16,33 32,39 M32,9 C16,15 32,33 16,39" fill="none" stroke="${color}" stroke-width="2.6"/>
              <line x1="18" y1="16" x2="30" y2="16" stroke="#fff" stroke-width="1.8"/><line x1="18" y1="24" x2="30" y2="24" stroke="#fff" stroke-width="1.8"/><line x1="18" y1="32" x2="30" y2="32" stroke="#fff" stroke-width="1.8"/>`,
  };
  return `<svg viewBox="0 0 48 48" width="28" height="28" class="slot-svg">${inner[slot]}</svg>`;
}

export function getImplantSvg(def: ImplantDef, size = 54): string {
  const c = def.color;
  const rc = RARITY_COLORS[def.rarity];
  let art = '';

  switch (def.id) {
    case 'core_biosync':
      art = `<circle cx="32" cy="32" r="16" fill="none" stroke="${c}" stroke-width="3"/>
             <circle cx="32" cy="32" r="8" fill="${c}"/><path d="M32,10 v8 M32,46 v8 M10,32 h8 M46,32 h8" stroke="#ecfeff" stroke-width="2.4" stroke-linecap="round"/>`;
      break;
    case 'core_naked':
      art = `<circle cx="32" cy="32" r="15" fill="rgba(46,247,159,0.2)" stroke="${c}" stroke-width="2" stroke-dasharray="4 3"/>
             <circle cx="32" cy="32" r="6" fill="${c}" opacity="0.7"/>`;
      break;
    case 'thr_naked':
      art = `<ellipse cx="32" cy="35" rx="16" ry="11" fill="none" stroke="${c}" stroke-width="2" stroke-dasharray="4 3"/>
             <circle cx="32" cy="35" r="4" fill="${c}"/>`;
      break;
    case 'mem_naked':
      art = `<circle cx="32" cy="33" r="17" fill="none" stroke="${c}" stroke-width="2" stroke-dasharray="4 3"/>`;
      break;
    case 'opt_naked':
      art = `<circle cx="25" cy="32" r="5" fill="#fff"/><circle cx="26" cy="32" r="2.2" fill="#041318"/>
             <circle cx="39" cy="32" r="5" fill="#fff"/><circle cx="40" cy="32" r="2.2" fill="#041318"/>`;
      break;
    case 'wpn_pistol':
      art = `<path d="M16,24 H44 V32 H28 L24,45 H15 L18,32 H16 Z" fill="#475569" stroke="#fff" stroke-width="1.8" stroke-linejoin="round"/>
             <rect x="40" y="21" width="3" height="3" fill="#fde047"/>
             <circle cx="50" cy="28" r="3" fill="#fde047"/>`;
      break;
    case 'core_sandevistan':
      art = `<polygon points="32,9 46,24 38,24 45,39 29,39 35,55 19,34 28,34 20,21" fill="${c}" stroke="#fff" stroke-width="1.6"/>
             <circle cx="32" cy="32" r="21" fill="none" stroke="#38e8ff" stroke-width="2" stroke-dasharray="6 4"/>`;
      break;
    case 'core_berserk':
      art = `<polygon points="32,10 40,23 54,20 45,33 53,47 38,44 32,56 26,44 11,47 19,33 10,20 24,23" fill="${c}" opacity="0.88" stroke="#fde047" stroke-width="1.8"/>
             <circle cx="32" cy="33" r="7" fill="#fff"/>`;
      break;
    case 'core_airgyro':
      art = `<ellipse cx="32" cy="32" rx="20" ry="9" transform="rotate(-30 32 32)" fill="none" stroke="${c}" stroke-width="2.6"/>
             <ellipse cx="32" cy="32" rx="20" ry="9" transform="rotate(30 32 32)" fill="none" stroke="#ecfeff" stroke-width="2.2"/>
             <circle cx="32" cy="32" r="6.5" fill="${c}"/>`;
      break;
    case 'thr_tendons':
      art = `<path d="M16,46 Q24,22 46,16 M20,52 Q32,32 50,24" fill="none" stroke="${c}" stroke-width="3.4" stroke-linecap="round"/>
             <circle cx="46" cy="16" r="4.5" fill="#fff"/><circle cx="17" cy="47" r="4.5" fill="${c}"/>`;
      break;
    case 'thr_microjets':
      art = `<path d="M16,18 L27,13 L25,35 L14,35 Z M48,18 L37,13 L39,35 L50,35 Z" fill="${c}" stroke="#fff" stroke-width="1.5"/>
             <path d="M16,37 L20,54 L25,37 M39,37 L44,54 L48,37" fill="#fde047"/>
             <path d="M24,26 Q32,12 40,26" fill="none" stroke="#fff" stroke-width="2"/>`;
      break;
    case 'thr_blinkwarp':
      art = `<circle cx="22" cy="38" r="8" fill="none" stroke="${c}" stroke-width="2.2" stroke-dasharray="3 3"/>
             <path d="M24,36 L42,20" stroke="#fff" stroke-width="3" stroke-dasharray="4 3"/>
             <polygon points="45,12 52,25 39,23" fill="${c}"/><circle cx="44" cy="20" r="9" fill="${c}" opacity="0.45"/>`;
      break;
    case 'thr_piston':
      art = `<rect x="23" y="11" width="18" height="14" rx="3" fill="${c}" stroke="#fff" stroke-width="1.6"/>
             <path d="M26,25 L38,30 L26,35 L38,40 L26,45" fill="none" stroke="#fde047" stroke-width="3.2"/>
             <rect x="18" y="46" width="28" height="7" rx="2" fill="#94a3b8"/>`;
      break;
    case 'thr_hovergyro':
      art = `<ellipse cx="32" cy="26" rx="18" ry="7" fill="${c}" stroke="#fff" stroke-width="1.8"/>
             <path d="M18,36 Q32,43 46,36 M22,44 Q32,50 42,44" fill="none" stroke="${c}" stroke-width="2.6" stroke-linecap="round"/>
             <circle cx="32" cy="26" r="4.5" fill="#041019"/>`;
      break;
    case 'wpn_shotgun':
      art = `<rect x="12" y="22" width="28" height="7" rx="2" fill="${c}"/><rect x="12" y="31" width="28" height="7" rx="2" fill="${c}"/>
             <polygon points="43,21 55,15 51,26 56,32 51,37 55,46 43,39" fill="#fde047"/>`;
      break;
    case 'wpn_smartswarm':
      art = `<circle cx="32" cy="32" r="16" fill="none" stroke="${c}" stroke-width="2" stroke-dasharray="4 4"/>
             <path d="M14,42 Q26,18 47,20 M16,48 Q34,42 49,31" fill="none" stroke="#fff" stroke-width="2.4"/>
             <polygon points="51,19 43,16 45,24" fill="${c}"/><polygon points="52,30 44,28 46,36" fill="${c}"/>`;
      break;
    case 'wpn_railgun':
      art = `<rect x="10" y="27" width="26" height="10" rx="2" fill="#1e293b" stroke="${c}" stroke-width="2"/>
             <line x1="36" y1="32" x2="56" y2="32" stroke="#fff" stroke-width="5"/>
             <ellipse cx="40" cy="32" rx="4" ry="13" fill="none" stroke="${c}" stroke-width="2.4"/>
             <ellipse cx="48" cy="32" rx="4" ry="17" fill="none" stroke="${c}" stroke-width="2.2"/>`;
      break;
    case 'wpn_monowire':
      art = `<path d="M14,46 C12,18 50,12 50,34 C50,48 26,52 28,32" fill="none" stroke="${c}" stroke-width="3.5" stroke-linecap="round"/>
             <path d="M14,46 C12,18 50,12 50,34" fill="none" stroke="#fff" stroke-width="1.3"/>`;
      break;
    case 'wpn_graviton':
      art = `<circle cx="32" cy="32" r="19" fill="none" stroke="${c}" stroke-width="2.4" stroke-dasharray="8 4"/>
             <ellipse cx="32" cy="32" rx="18" ry="6" transform="rotate(-22 32 32)" fill="none" stroke="#f0abfc" stroke-width="2.2"/>
             <circle cx="32" cy="32" r="8.5" fill="#03050a" stroke="#fff" stroke-width="2"/>`;
      break;
    case 'wpn_orbitalsaw':
      art = `<circle cx="32" cy="32" r="14" fill="${c}" opacity="0.25"/>
             <polygon points="32,10 37,19 48,15 44,26 54,32 44,38 48,49 37,45 32,54 27,45 16,49 20,38 10,32 20,26 16,15 27,19" fill="${c}" stroke="#fff" stroke-width="1.4"/>
             <circle cx="32" cy="32" r="7" fill="#09121e" stroke="#fff" stroke-width="2"/>`;
      break;
    case 'mem_gel':
      art = `<circle cx="32" cy="33" r="18" fill="${c}" opacity="0.38" stroke="${c}" stroke-width="3"/>
             <ellipse cx="25" cy="24" rx="6" ry="3.2" transform="rotate(-25 25 24)" fill="#fff"/>`;
      break;
    case 'mem_smartgrip':
      art = `<polygon points="32,12 49,22 49,42 32,52 15,42 15,22" fill="none" stroke="${c}" stroke-width="2.8"/>
             <path d="M15,26 L8,22 M15,38 L8,42 M49,26 L56,22 M49,38 L56,42" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/>
             <circle cx="32" cy="32" r="7" fill="${c}"/>`;
      break;
    case 'mem_razor':
      art = `<polygon points="32,9 41,23 55,25 44,35 48,50 32,42 16,50 20,35 9,25 23,23" fill="none" stroke="${c}" stroke-width="2.8"/>
             <circle cx="32" cy="32" r="8" fill="${c}"/>`;
      break;
    case 'mem_mirror':
      art = `<polygon points="32,10 50,20 50,44 32,54 14,44 14,20" fill="${c}" opacity="0.3" stroke="#fff" stroke-width="2.5"/>
             <line x1="18" y1="42" x2="46" y2="22" stroke="#fff" stroke-width="3"/>
             <path d="M40,14 L52,14 L52,26" fill="none" stroke="${c}" stroke-width="2.4"/>`;
      break;
    case 'opt_basic':
      art = `<circle cx="32" cy="32" r="15" fill="none" stroke="${c}" stroke-width="2.5"/>
             <circle cx="32" cy="32" r="5" fill="${c}"/><path d="M32,11 v6 M32,47 v6 M11,32 h6 M47,32 h6" stroke="#fff" stroke-width="2"/>`;
      break;
    case 'opt_kiroshi':
      art = `<path d="M10,32 Q32,13 54,32 Q32,51 10,32 Z" fill="none" stroke="${c}" stroke-width="2.8"/>
             <circle cx="32" cy="32" r="8" fill="#ff3358"/><circle cx="32" cy="32" r="3" fill="#fff"/>
             <line x1="32" y1="32" x2="56" y2="16" stroke="#ff3358" stroke-width="2.2" stroke-dasharray="3 2"/>`;
      break;
    case 'opt_aircombo':
      art = `<polygon points="32,11 51,32 32,53 13,32" fill="none" stroke="${c}" stroke-width="2.6"/>
             <text x="32" y="37" text-anchor="middle" fill="#fff" font-size="15" font-weight="900" font-family="sans-serif">SSS</text>`;
      break;
    case 'wet_none':
      art = `<circle cx="32" cy="32" r="15" fill="none" stroke="${c}" stroke-width="2.4" stroke-dasharray="4 4"/>
             <circle cx="32" cy="32" r="6" fill="${c}" opacity="0.6"/>`;
      break;
    case 'wet_mitosis':
      art = `<circle cx="23" cy="32" r="12" fill="${c}" opacity="0.78" stroke="#fff" stroke-width="2"/>
             <circle cx="41" cy="32" r="12" fill="#38e8ff" opacity="0.78" stroke="#fff" stroke-width="2"/>
             <circle cx="22" cy="32" r="3.5" fill="#041318"/><circle cx="42" cy="32" r="3.5" fill="#041318"/>`;
      break;
    case 'wet_parasite':
      art = `<rect x="20" y="18" width="24" height="22" rx="5" fill="#1e293b" stroke="${c}" stroke-width="2.5"/>
             <circle cx="27" cy="28" r="3" fill="${c}"/><circle cx="37" cy="28" r="3" fill="${c}"/>
             <path d="M32,40 v12 M22,40 l-6,10 M42,40 l6,10" stroke="#2ef79f" stroke-width="2.6" stroke-linecap="round"/>`;
      break;
    default:
      art = `<circle cx="32" cy="32" r="11" fill="${c}"/>
             <rect x="14" y="16" width="8" height="8" transform="rotate(20 18 20)" fill="#94a3b8" stroke="#fff" stroke-width="1.2"/>
             <rect x="43" y="20" width="8" height="7" transform="rotate(-25 47 23)" fill="${c}" stroke="#fff" stroke-width="1.2"/>
             <rect x="26" y="45" width="10" height="7" fill="#cbd5e1" stroke="#fff" stroke-width="1.2"/>`;
      break;
  }

  return `<svg viewBox="0 0 64 64" width="${size}" height="${size}" class="item-emblem-svg" xmlns="http://www.w3.org/2000/svg">
    <rect x="3" y="3" width="58" height="58" rx="13" fill="rgba(7,13,25,0.92)" stroke="${rc}" stroke-width="2.2"/>
    <rect x="7" y="7" width="50" height="50" rx="9" fill="none" stroke="${c}" stroke-opacity="0.25" stroke-width="1"/>
    ${art}
  </svg>`;
}

export function getSkillSvg(node: SkillNodeDef, size = 56): string {
  const c = node.color;
  const idx = parseInt(node.id.slice(1), 10) || 1;
  const branch = node.id[0];
  let glyph = '';

  if (branch === 'k') {
    // Kinetics: wing / chevrons / sonic dash bolt
    glyph =
      idx <= 2
        ? `<path d="M15,38 L30,20 L30,30 L47,16 L37,42 L31,33 Z" fill="${c}" stroke="#fff" stroke-width="1.5"/>`
        : `<path d="M14,24 L30,32 L14,40 M28,20 L48,32 L28,44" fill="none" stroke="${c}" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>
           <circle cx="48" cy="32" r="4" fill="#fff"/>`;
  } else if (branch === 'e') {
    // Elasticity & Combo: spring / twin-jump / supernova star
    glyph =
      idx <= 2
        ? `<path d="M20,46 C20,26 44,26 44,16 M20,36 C20,18 44,18 44,34" fill="none" stroke="${c}" stroke-width="3.2" stroke-linecap="round"/>
           <polygon points="44,11 38,19 50,19" fill="#fff"/>`
        : `<polygon points="32,10 38,24 53,25 41,35 45,50 32,41 19,50 23,35 11,25 26,24" fill="${c}" stroke="#fff" stroke-width="1.6"/>`;
  } else if (branch === 'b') {
    // Cyber-Weapons & Plasma: barrel / shield / meteor / heatsink
    glyph =
      idx === 3
        ? `<circle cx="28" cy="36" r="11" fill="${c}" stroke="#fff" stroke-width="1.8"/>
           <path d="M36,27 L50,13 M31,23 L44,10 M40,32 L53,19" stroke="#fde047" stroke-width="2.8" stroke-linecap="round"/>`
        : `<circle cx="32" cy="32" r="14" fill="none" stroke="${c}" stroke-width="3"/>
           <circle cx="32" cy="32" r="6" fill="#fff"/>
           <path d="M32,11 v7 M32,46 v7 M11,32 h7 M46,32 h7" stroke="${c}" stroke-width="2.8" stroke-linecap="round"/>`;
  } else {
    // Vitality & Greed: bio-heart / crystal magnet / crown core
    glyph =
      idx === 2 || idx === 4
        ? `<polygon points="32,11 49,26 42,50 22,50 15,26" fill="${c}" opacity="0.82" stroke="#fff" stroke-width="1.8"/>
           <polygon points="32,17 42,27 32,44 22,27" fill="#fff" opacity="0.45"/>`
        : `<path d="M32,49 C32,49 14,37 14,24 C14,17 20,13 26,16 C29,17 32,21 32,21 C32,21 35,17 38,16 C44,13 50,17 50,24 C50,37 32,49 32,49 Z" fill="${c}" stroke="#fff" stroke-width="1.8"/>`;
  }

  return `<svg viewBox="0 0 64 64" width="${size}" height="${size}" class="item-emblem-svg" xmlns="http://www.w3.org/2000/svg">
    <polygon points="32,3 58,18 58,46 32,61 6,46 6,18" fill="rgba(8,14,28,0.94)" stroke="${c}" stroke-width="2.4"/>
    ${glyph}
  </svg>`;
}

/** Draws crisp vector icon directly inside each node on #skillTreeCanvas! */
export function drawSkillNodeCanvasIcon(
  ctx: CanvasRenderingContext2D,
  node: SkillNodeDef,
  owned: boolean,
  avail: boolean
): void {
  const stroke = owned ? '#020617' : avail ? '#eef6ff' : '#64748b';
  ctx.save();
  ctx.strokeStyle = stroke;
  ctx.fillStyle = stroke;
  ctx.lineWidth = 2.1;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const branch = node.id[0];
  const tier = parseInt(node.id.slice(1), 10) || 1;

  if (branch === 'k') {
    // Lightning / Sonic Chevrons
    ctx.beginPath();
    if (tier % 2 === 1) {
      ctx.moveTo(2, -10);
      ctx.lineTo(-6, 1);
      ctx.lineTo(1, 1);
      ctx.lineTo(-3, 10);
      ctx.lineTo(7, -1);
      ctx.lineTo(0, -1);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.moveTo(-7, -6);
      ctx.lineTo(0, 0);
      ctx.lineTo(-7, 6);
      ctx.moveTo(1, -6);
      ctx.lineTo(8, 0);
      ctx.lineTo(1, 6);
      ctx.stroke();
    }
  } else if (branch === 'e') {
    // Starburst / Upward Bounce Arrow
    if (tier >= 4) {
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const r = i % 2 === 0 ? 10 : 4.2;
        const a = (i / 8) * Math.PI * 2 - Math.PI / 2;
        if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.moveTo(0, -9);
      ctx.lineTo(-7, -1);
      ctx.moveTo(0, -9);
      ctx.lineTo(7, -1);
      ctx.moveTo(0, -9);
      ctx.lineTo(0, 5);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 8, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (branch === 'b') {
    // Crosshair / Plasma Core
    ctx.beginPath();
    ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, -10);
    ctx.lineTo(0, -6);
    ctx.moveTo(0, 6);
    ctx.lineTo(0, 10);
    ctx.moveTo(-10, 0);
    ctx.lineTo(-6, 0);
    ctx.moveTo(6, 0);
    ctx.lineTo(10, 0);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 2.4, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Vitality Heart / Diamond Gem
    if (tier === 2 || tier === 4) {
      ctx.beginPath();
      ctx.moveTo(0, -10);
      ctx.lineTo(8, -2);
      ctx.lineTo(0, 10);
      ctx.lineTo(-8, -2);
      ctx.closePath();
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(0, 8);
      ctx.bezierCurveTo(-11, 1, -10, -8, -4, -8);
      ctx.bezierCurveTo(-1, -8, 0, -5, 0, -5);
      ctx.bezierCurveTo(0, -5, 1, -8, 4, -8);
      ctx.bezierCurveTo(10, -8, 11, 1, 0, 8);
      ctx.fill();
    }
  }
  ctx.restore();
}

const TAG_COLORS: Record<SynergyTag, string> = {
  Blixt: '#38e8ff',
  Magma: '#f97316',
  Syra: '#84cc16',
  Krono: '#fde047',
  Kinetik: '#22d3ee',
  Kristall: '#e879f9',
};

export function getRelicSvg(r: RelicDef, size = 54): string {
  const c1 = TAG_COLORS[r.tags[0]] || r.color;
  const c2 = TAG_COLORS[r.tags[1]] || '#ffffff';
  const hash = r.id.split('').reduce((a, ch) => a + ch.charCodeAt(0), 0);
  const shapeVariant = hash % 4;

  let coreShape = '';
  if (shapeVariant === 0) {
    coreShape = `<polygon points="32,10 48,24 42,50 22,50 16,24" fill="${r.color}" fill-opacity="0.82" stroke="#fff" stroke-width="1.8"/>
                 <polygon points="32,15 41,25 32,45 23,25" fill="${c2}" fill-opacity="0.65"/>`;
  } else if (shapeVariant === 1) {
    coreShape = `<circle cx="32" cy="32" r="15" fill="none" stroke="${c1}" stroke-width="3"/>
                 <polygon points="32,14 45,32 32,50 19,32" fill="${r.color}" stroke="#fff" stroke-width="1.6"/>`;
  } else if (shapeVariant === 2) {
    coreShape = `<polygon points="32,9 39,24 54,26 42,37 46,52 32,43 18,52 22,37 10,26 25,24" fill="${r.color}" stroke="#fff" stroke-width="1.6"/>
                 <circle cx="32" cy="33" r="6" fill="${c2}"/>`;
  } else {
    coreShape = `<rect x="20" y="20" width="24" height="24" rx="5" transform="rotate(45 32 32)" fill="${r.color}" stroke="#fff" stroke-width="1.8"/>
                 <circle cx="32" cy="32" r="18" fill="none" stroke="${c2}" stroke-width="1.8" stroke-dasharray="5 3"/>`;
  }

  return `<svg viewBox="0 0 64 64" width="${size}" height="${size}" class="item-emblem-svg" xmlns="http://www.w3.org/2000/svg">
    <rect x="3" y="3" width="58" height="58" rx="14" fill="rgba(9,14,28,0.94)" stroke="${c1}" stroke-width="2.2"/>
    <circle cx="32" cy="32" r="22" fill="${r.color}" fill-opacity="0.14"/>
    ${coreShape}
  </svg>`;
}

export function getShopSvg(id: string, size = 48): string {
  const map: Record<string, { c: string; svg: string }> = {
    heal: {
      c: '#2ef79f',
      svg: `<rect x="27" y="14" width="10" height="36" rx="3" fill="#2ef79f"/><rect x="14" y="27" width="36" height="10" rx="3" fill="#2ef79f"/>`,
    },
    key: {
      c: '#fde047',
      svg: `<circle cx="22" cy="32" r="9" fill="none" stroke="#fde047" stroke-width="3.6"/>
            <path d="M31,32 H50 M42,32 V41 M48,32 V43" stroke="#fde047" stroke-width="3.6" stroke-linecap="round"/>`,
    },
    draft: {
      c: '#e879f9',
      svg: `<polygon points="32,10 49,26 42,51 22,51 15,26" fill="#c074ff" stroke="#fff" stroke-width="2"/>
            <circle cx="32" cy="31" r="6" fill="#fde047"/>`,
    },
    life: {
      c: '#ff3358',
      svg: `<path d="M32,50 C32,50 13,37 13,24 C13,16 20,12 26,16 C30,18 32,22 32,22 C32,22 34,18 38,16 C44,12 51,16 51,24 C51,37 32,50 32,50 Z" fill="#ff3358" stroke="#fff" stroke-width="1.8"/>`,
    },
    sp: {
      c: '#38e8ff',
      svg: `<path d="M20,13 C42,20 22,44 44,51 M44,13 C22,20 42,44 20,51" fill="none" stroke="#38e8ff" stroke-width="3.5" stroke-linecap="round"/>
            <line x1="23" y1="23" x2="41" y2="23" stroke="#fff" stroke-width="2.2"/><line x1="23" y1="41" x2="41" y2="41" stroke="#fff" stroke-width="2.2"/>`,
    },
    cap: {
      c: '#fbbf24',
      svg: `<rect x="17" y="17" width="30" height="30" rx="6" fill="none" stroke="#fbbf24" stroke-width="2.8"/>
            <polygon points="34,19 24,33 32,33 29,45 40,31 32,31" fill="#fff"/>`,
    },
    plasma: {
      c: '#fb923c',
      svg: `<path d="M33,10 C44,22 48,30 44,42 C41,50 23,50 20,42 C17,33 24,23 33,10 Z" fill="#fb923c" stroke="#fde047" stroke-width="2"/>
            <circle cx="32" cy="39" r="6" fill="#fde047"/>`,
    },
  };
  const item = map[id] || map.draft;
  return `<svg viewBox="0 0 64 64" width="${size}" height="${size}" class="item-emblem-svg" xmlns="http://www.w3.org/2000/svg">
    <rect x="3" y="3" width="58" height="58" rx="13" fill="rgba(8,14,26,0.94)" stroke="${item.c}" stroke-width="2.2"/>
    ${item.svg}
  </svg>`;
}

export function getClassSvg(cls: SlimeClassDef, size = 48): string {
  const c = cls.color;
  const badge =
    cls.id === 'obsidian'
      ? `<polygon points="22,20 32,13 42,20" fill="#fde047"/>`
      : cls.id === 'volt9'
      ? `<path d="M12,34 L4,28 M52,34 L60,28" stroke="#38e8ff" stroke-width="3" stroke-linecap="round"/>`
      : cls.id === 'myco'
      ? `<circle cx="20" cy="20" r="4" fill="#bef264"/><circle cx="45" cy="21" r="3.5" fill="#bef264"/>`
      : cls.id === 'chronozero'
      ? `<circle cx="32" cy="35" r="23" fill="none" stroke="#fde047" stroke-width="1.8" stroke-dasharray="4 3"/>`
      : '';

  return `<svg viewBox="0 0 64 64" width="${size}" height="${size}" class="class-emblem-svg" xmlns="http://www.w3.org/2000/svg">
    <rect x="3" y="3" width="58" height="58" rx="14" fill="rgba(6,11,22,0.92)" stroke="${c}" stroke-width="2.2"/>
    ${badge}
    <path d="M14,40 C14,24 22,17 32,17 C42,17 50,24 50,40 C50,49 43,53 32,53 C21,53 14,49 14,40 Z" fill="${c}" fill-opacity="0.86" stroke="#fff" stroke-width="1.8"/>
    <circle cx="32" cy="38" r="6.5" fill="#09111f" stroke="#fff" stroke-width="1.4"/>
    <circle cx="25" cy="33" r="3.8" fill="#fff"/><circle cx="25.8" cy="33" r="1.8" fill="#041318"/>
    <circle cx="39" cy="33" r="3.8" fill="#fff"/><circle cx="39.8" cy="33" r="1.8" fill="#041318"/>
  </svg>`;
}

const enemyPortraitCache: Partial<Record<EnemyType, string>> = {};

export function getEnemyPortraitDataUrl(type: EnemyType): string {
  if (enemyPortraitCache[type]) return enemyPortraitCache[type]!;
  const sheet = sprites.sheets[type];
  if (!sheet) return '';
  const c = document.createElement('canvas');
  c.width = 56;
  c.height = 56;
  const g = c.getContext('2d')!;
  g.fillStyle = '#081120';
  g.fillRect(0, 0, 56, 56);
  const pad = 4;
  g.drawImage(sheet.canvas, sheet.fw, 0, sheet.fw, sheet.fh, pad, pad, 56 - pad * 2, 56 - pad * 2);
  const url = c.toDataURL();
  enemyPortraitCache[type] = url;
  return url;
}

export function getMetaUpgradeSvg(iconType: string, color: string, size = 50): string {
  const icons: Record<string, string> = {
    hp: `<path d="M32,49 C32,49 14,37 14,24 C14,17 20,13 26,16 C29,17 32,21 32,21 C32,21 35,17 38,16 C44,13 50,17 50,24 C50,37 32,49 32,49 Z" fill="${color}" stroke="#fff" stroke-width="1.8"/>`,
    life: `<circle cx="32" cy="32" r="17" fill="none" stroke="${color}" stroke-width="2.6" stroke-dasharray="5 3"/>
           <path d="M32,44 C32,44 19,35 19,25 C19,20 24,17 28,19 C30,20 32,23 32,23 C32,23 34,20 36,19 C40,17 45,20 45,25 C45,35 32,44 32,44 Z" fill="${color}"/>`,
    gold: `<circle cx="27" cy="34" r="13" fill="#facc15" stroke="#fff" stroke-width="1.8"/>
           <circle cx="39" cy="26" r="11" fill="#fde047" stroke="#fff" stroke-width="1.6"/>
           <text x="27" y="38" text-anchor="middle" fill="#78350f" font-size="13" font-weight="950">G</text>`,
    key: `<circle cx="22" cy="32" r="9" fill="none" stroke="${color}" stroke-width="3.6"/>
          <path d="M31,32 H50 M41,32 V40 M48,32 V43" stroke="#fff" stroke-width="3.6" stroke-linecap="round"/>`,
    weapon: `<path d="M14,24 H42 V32 H27 L23,44 H15 L18,32 H14 Z" fill="${color}" stroke="#fff" stroke-width="1.6"/>
             <polygon points="45,23 54,19 50,28 54,36 45,32" fill="#fde047"/>`,
    jump: `<path d="M22,48 L42,43 L22,38 L42,33 L24,28" fill="none" stroke="${color}" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>
           <polygon points="32,11 22,23 28,23 28,29 36,29 36,23 42,23" fill="#fff"/>`,
    stomp: `<rect x="12" y="43" width="16" height="7" rx="2" transform="rotate(-14 20 46)" fill="#64748b" stroke="#fff" stroke-width="1.2"/>
            <rect x="36" y="43" width="16" height="7" rx="2" transform="rotate(14 44 46)" fill="#64748b" stroke="#fff" stroke-width="1.2"/>
            <polygon points="32,42 21,25 27,25 27,12 37,12 37,25 43,25" fill="${color}" stroke="#fff" stroke-width="1.6"/>`,
    air: `<path d="M14,38 Q32,14 50,26 M18,46 Q34,28 48,38" fill="none" stroke="${color}" stroke-width="3.4" stroke-linecap="round"/>
          <polygon points="32,11 26,20 38,20" fill="#fff"/>`,
    magnet: `<path d="M19,16 V33 C19,42 45,42 45,33 V16" fill="none" stroke="${color}" stroke-width="5" stroke-linecap="round"/>
             <rect x="15" y="13" width="8" height="7" fill="#fff"/><rect x="41" y="13" width="8" height="7" fill="#fff"/>`,
    chrome: `<polygon points="34,12 20,34 31,34 28,52 44,29 33,29" fill="${color}" stroke="#fff" stroke-width="1.6"/>`,
  };
  return `<svg viewBox="0 0 64 64" width="${size}" height="${size}" class="item-emblem-svg" xmlns="http://www.w3.org/2000/svg">
    <rect x="3" y="3" width="58" height="58" rx="13" fill="rgba(8,14,26,0.94)" stroke="${color}" stroke-width="2.2"/>
    ${icons[iconType] || icons.hp}
  </svg>`;
}

export function getBlueprintSvg(color = '#38e8ff', size = 64): string {
  return `<svg viewBox="0 0 64 64" width="${size}" height="${size}" class="item-emblem-svg" xmlns="http://www.w3.org/2000/svg">
    <rect x="6" y="8" width="52" height="48" rx="8" fill="#0b1d3a" stroke="${color}" stroke-width="2.4"/>
    <line x1="14" y1="18" x2="50" y2="18" stroke="rgba(56,232,255,0.3)" stroke-width="1.2"/>
    <line x1="14" y1="32" x2="50" y2="32" stroke="rgba(56,232,255,0.3)" stroke-width="1.2"/>
    <line x1="14" y1="46" x2="50" y2="46" stroke="rgba(56,232,255,0.3)" stroke-width="1.2"/>
    <circle cx="32" cy="32" r="11" fill="none" stroke="#fff" stroke-width="2.2" stroke-dasharray="4 3"/>
    <polygon points="32,23 39,32 32,41 25,32" fill="${color}"/>
  </svg>`;
}

export function getChestSvg(
  kind: 'wood' | 'gold' | 'cyber' | 'mythic',
  size = 64,
  isOpen = false
): string {
  const c =
    kind === 'mythic'
      ? '#e879f9'
      : kind === 'cyber'
      ? '#38e8ff'
      : kind === 'gold'
      ? '#fde047'
      : '#d97706';
  const rim = kind === 'mythic' ? '#fde047' : c;
  const fill =
    kind === 'mythic'
      ? '#2e1065'
      : kind === 'cyber'
      ? '#0f172a'
      : kind === 'gold'
      ? '#f59e0b'
      : '#78350f';
  const band =
    kind === 'mythic'
      ? '#fde047'
      : kind === 'cyber'
      ? '#c074ff'
      : kind === 'gold'
      ? '#dc2626'
      : '#475569';

  const wings =
    kind === 'mythic'
      ? `<path d="M10,30 L3,21 L12,23 M54,30 L61,21 L52,23" fill="none" stroke="#fde047" stroke-width="2.4" stroke-linecap="round"/>`
      : '';

  if (isOpen) {
    return `<svg viewBox="0 0 64 64" width="${size}" height="${size}" class="item-emblem-svg" xmlns="http://www.w3.org/2000/svg">
      <rect x="3" y="3" width="58" height="58" rx="14" fill="rgba(7,13,24,0.94)" stroke="${rim}" stroke-width="2.4"/>
      ${wings}
      <polygon points="16,28 8,8 56,8 48,28" fill="${c}" opacity="0.26"/>
      <rect x="12" y="10" width="40" height="10" rx="4" fill="${fill}" stroke="${rim}" stroke-width="1.8"/>
      <circle cx="24" cy="26" r="5" fill="#fde047" stroke="#fff" stroke-width="1.2"/>
      <circle cx="32" cy="24" r="5.8" fill="#facc15" stroke="#fff" stroke-width="1.2"/>
      <circle cx="40" cy="26" r="5" fill="#38e8ff" stroke="#fff" stroke-width="1.2"/>
      <rect x="12" y="27" width="40" height="23" rx="5" fill="${fill}" stroke="#fff" stroke-width="1.8"/>
      <rect x="19" y="27" width="4.5" height="23" fill="${band}"/>
      <rect x="40.5" y="27" width="4.5" height="23" fill="${band}"/>
    </svg>`;
  }

  return `<svg viewBox="0 0 64 64" width="${size}" height="${size}" class="item-emblem-svg" xmlns="http://www.w3.org/2000/svg">
    <rect x="3" y="3" width="58" height="58" rx="14" fill="rgba(7,13,24,0.94)" stroke="${rim}" stroke-width="2.4"/>
    ${wings}
    <rect x="12" y="25" width="40" height="23" rx="5" fill="${fill}" stroke="#fff" stroke-width="1.8"/>
    <rect x="10" y="16" width="44" height="12" rx="5" fill="${fill}" stroke="${rim}" stroke-width="2"/>
    <rect x="18" y="16" width="4.5" height="32" fill="${band}"/>
    <rect x="41.5" y="16" width="4.5" height="32" fill="${band}"/>
    <rect x="27" y="23" width="10" height="11" rx="3" fill="#09111f" stroke="${rim}" stroke-width="1.8"/>
    <circle cx="32" cy="28" r="2.4" fill="${rim}"/>
  </svg>`;
}

export function getDifficultySvg(id: 'standard' | 'hard' | 'very_hard', size = 34): string {
  if (id === 'standard') {
    return `<svg viewBox="0 0 48 48" width="${size}" height="${size}" class="item-emblem-svg" xmlns="http://www.w3.org/2000/svg">
      <circle cx="24" cy="24" r="20" fill="rgba(16,185,129,0.16)" stroke="#2ef79f" stroke-width="2.4"/>
      <polygon points="24,11 35,24 24,37 13,24" fill="#2ef79f" stroke="#fff" stroke-width="1.6"/>
    </svg>`;
  }
  if (id === 'hard') {
    return `<svg viewBox="0 0 48 48" width="${size}" height="${size}" class="item-emblem-svg" xmlns="http://www.w3.org/2000/svg">
      <circle cx="24" cy="24" r="20" fill="rgba(245,158,11,0.18)" stroke="#ffbe3b" stroke-width="2.4"/>
      <path d="M24,9 L33,21 L28,21 L35,36 L15,23 L21,23 Z" fill="#ffbe3b" stroke="#fff" stroke-width="1.5"/>
    </svg>`;
  }
  return `<svg viewBox="0 0 48 48" width="${size}" height="${size}" class="item-emblem-svg" xmlns="http://www.w3.org/2000/svg">
    <circle cx="24" cy="24" r="20" fill="rgba(255,51,88,0.22)" stroke="#ff3358" stroke-width="2.4"/>
    <circle cx="24" cy="22" r="10" fill="#ff3358" stroke="#fff" stroke-width="1.5"/>
    <circle cx="20" cy="21" r="2.3" fill="#090d16"/><circle cx="28" cy="21" r="2.3" fill="#090d16"/>
    <rect x="19" y="30" width="10" height="6" rx="1.5" fill="#fff"/>
  </svg>`;
}

export function getStoryCharacterSvg(avatar: 'DK' | 'AI' | 'VX', size = 58): string {
  if (avatar === 'DK') {
    // Dr. Kaelen — Ripperdoc with glowing cyber-goggles!
    return `<svg viewBox="0 0 64 64" width="${size}" height="${size}" class="item-emblem-svg" xmlns="http://www.w3.org/2000/svg">
      <rect x="3" y="3" width="58" height="58" rx="14" fill="#071324" stroke="#2ef79f" stroke-width="2.4"/>
      <path d="M14,56 C14,42 50,42 50,56" fill="#0f766e" stroke="#2ef79f" stroke-width="1.8"/>
      <circle cx="32" cy="27" r="13" fill="#cbd5e1"/>
      <rect x="18" y="22" width="28" height="8" rx="4" fill="#090d16" stroke="#38e8ff" stroke-width="1.8"/>
      <circle cx="25" cy="26" r="2.6" fill="#2ef79f"/><circle cx="39" cy="26" r="2.6" fill="#38e8ff"/>
    </svg>`;
  }
  if (avatar === 'AI') {
    // OVERSEER-9 — Menacing Crimson Corporate AI Core!
    return `<svg viewBox="0 0 64 64" width="${size}" height="${size}" class="item-emblem-svg" xmlns="http://www.w3.org/2000/svg">
      <rect x="3" y="3" width="58" height="58" rx="14" fill="#18050c" stroke="#ff3358" stroke-width="2.4"/>
      <polygon points="32,9 53,21 53,43 32,55 11,43 11,21" fill="#09040a" stroke="#ff3358" stroke-width="2"/>
      <circle cx="32" cy="32" r="10" fill="#ff3358"/><circle cx="32" cy="32" r="4" fill="#fde047"/>
    </svg>`;
  }
  return `<svg viewBox="0 0 64 64" width="${size}" height="${size}" class="item-emblem-svg" xmlns="http://www.w3.org/2000/svg">
    <rect x="3" y="3" width="58" height="58" rx="14" fill="#061814" stroke="#38e8ff" stroke-width="2.4"/>
    <path d="M15,40 C15,24 23,17 32,17 C41,17 49,24 49,40 C49,49 42,53 32,53 C22,53 15,49 15,40 Z" fill="#10b981" stroke="#a7f3d0" stroke-width="1.8"/>
    <circle cx="26" cy="33" r="3.6" fill="#fff"/><circle cx="38" cy="33" r="3.6" fill="#fff"/>
    <circle cx="26.8" cy="33" r="1.8" fill="#022c22"/><circle cx="38.8" cy="33" r="1.8" fill="#0284c7"/>
  </svg>`;
}

export function getQuestEmblemSvg(isMain: boolean, color: string, size = 46): string {
  return `<svg viewBox="0 0 64 64" width="${size}" height="${size}" class="item-emblem-svg" xmlns="http://www.w3.org/2000/svg">
    <rect x="3" y="3" width="58" height="58" rx="13" fill="rgba(8,14,26,0.94)" stroke="${color}" stroke-width="2.3"/>
    ${
      isMain
        ? `<polygon points="32,10 38,24 53,25 41,35 45,50 32,41 19,50 23,35 11,25 26,24" fill="${color}" stroke="#fff" stroke-width="1.6"/>`
        : `<circle cx="32" cy="32" r="16" fill="none" stroke="${color}" stroke-width="2.6"/>
           <circle cx="32" cy="32" r="7" fill="${color}"/><path d="M32,10 v7 M32,47 v7 M10,32 h7 M47,32 h7" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/>`
    }
  </svg>`;
}

/** Bespoke Level-Up Emblem SVG for Level-Up Reward Screen */
export function getLevelUpCrestSvg(level: number, color = '#2ef79f', size = 96): string {
  return `<svg viewBox="0 0 64 64" width="${size}" height="${size}" class="item-emblem-svg" xmlns="http://www.w3.org/2000/svg">
    <rect x="3" y="3" width="58" height="58" rx="15" fill="rgba(6,14,24,0.95)" stroke="${color}" stroke-width="2.5"/>
    <polygon points="32,8 52,20 52,44 32,56 12,44 12,20" fill="${color}" fill-opacity="0.16" stroke="#fde047" stroke-width="1.8"/>
    <polygon points="32,12 24,23 29,23 29,28 35,28 35,23 40,23" fill="#fde047"/>
    <text x="32" y="45" text-anchor="middle" fill="#ffffff" font-size="16" font-weight="950" font-family="sans-serif">LV.${level}</text>
  </svg>`;
}

/** Compact HUD Weapon & Stomp-Dash Icon SVG */
export function getHudWeaponBadgeSvg(kind: string, pistolMk = 1, size = 24): string {
  const c =
    kind === 'pistol'
      ? pistolMk >= 5
        ? '#fde047'
        : pistolMk >= 3
        ? '#38e8ff'
        : '#cbd5e1'
      : kind === 'shotgun'
      ? '#fb923c'
      : kind === 'railgun'
      ? '#fde047'
      : kind === 'smart'
      ? '#38e8ff'
      : kind === 'monowire'
      ? '#ff3358'
      : kind === 'graviton'
      ? '#c074ff'
      : '#2ef79f';
  const glyph =
    kind === 'pistol'
      ? `<path d="M9,14 H28 V20 H18 L15,29 H9 L11,20 H9 Z" fill="${c}" stroke="#fff" stroke-width="1.2"/>`
      : kind === 'shotgun'
      ? `<rect x="7" y="13" width="18" height="4.5" rx="1" fill="${c}"/><rect x="7" y="19.5" width="18" height="4.5" rx="1" fill="${c}"/><polygon points="26,13 33,10 31,18 33,26 26,23" fill="#fde047"/>`
      : kind === 'railgun'
      ? `<rect x="6" y="14" width="18" height="8" rx="1.5" fill="#1e293b" stroke="${c}" stroke-width="1.5"/><line x1="24" y1="18" x2="34" y2="18" stroke="#fff" stroke-width="3"/>`
      : `<circle cx="19" cy="18" r="8" fill="none" stroke="${c}" stroke-width="2.2"/><circle cx="19" cy="18" r="3.5" fill="#fff"/>`;
  return `<svg viewBox="0 0 38 36" width="${size}" height="${size}" xmlns="http://www.w3.org/2000/svg">
    <rect x="2" y="2" width="34" height="32" rx="8" fill="rgba(8,14,26,0.92)" stroke="${c}" stroke-width="1.8"/>
    ${glyph}
  </svg>`;
}

const bossPortraitCache: Record<number, string> = {};

export function getBossPortraitDataUrl(tier: number): string {
  if (bossPortraitCache[tier]) return bossPortraitCache[tier];
  const sheet = sprites.sheets.boss;
  if (!sheet) return '';
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const g = c.getContext('2d')!;
  g.fillStyle = '#070f1e';
  g.fillRect(0, 0, 64, 64);
  g.drawImage(sheet.canvas, sheet.fw * 2, (tier % sheet.rows) * sheet.fh, sheet.fw, sheet.fh, 3, 3, 58, 58);
  const url = c.toDataURL();
  bossPortraitCache[tier] = url;
  return url;
}

export function getSynergyTagSvg(tag: SynergyTag, size = 34): string {
  const col = TAG_COLORS[tag] || '#38e8ff';
  const glyphs: Record<SynergyTag, string> = {
    Blixt: `<polygon points="20,6 10,20 18,20 15,32 27,17 19,17" fill="${col}" stroke="#fff" stroke-width="1.2"/>`,
    Magma: `<path d="M19,6 C26,14 28,20 25,27 C23,32 15,32 13,27 C11,21 15,15 19,6 Z" fill="${col}" stroke="#fde047" stroke-width="1.2"/>`,
    Syra: `<circle cx="19" cy="21" r="9" fill="${col}" stroke="#fff" stroke-width="1.2"/><circle cx="16" cy="14" r="3" fill="#ecfccb"/>`,
    Krono: `<polygon points="12,9 26,9 20,19 26,29 12,29 18,19" fill="${col}" stroke="#fff" stroke-width="1.2"/>`,
    Kinetik: `<path d="M9,14 L19,19 L9,24 M18,11 L29,19 L18,27" fill="none" stroke="${col}" stroke-width="2.6" stroke-linecap="round"/>`,
    Kristall: `<polygon points="19,6 28,17 19,31 10,17" fill="${col}" stroke="#fff" stroke-width="1.3"/>`,
  };
  return `<svg viewBox="0 0 38 38" width="${size}" height="${size}" class="item-emblem-svg" xmlns="http://www.w3.org/2000/svg">
    <rect x="2" y="2" width="34" height="34" rx="9" fill="rgba(8,14,26,0.94)" stroke="${col}" stroke-width="1.8"/>
    ${glyphs[tag]}
  </svg>`;
}

/** Animated Glowing Cyber-Hand + Arrow SVG for Pointing Tutorial System */
export function getPointingHandSvg(accent = '#2ef79f'): string {
  return `<svg viewBox="0 0 56 56" width="44" height="44" class="cyber-hand-svg" xmlns="http://www.w3.org/2000/svg">
    <circle cx="26" cy="10" r="7" fill="none" stroke="${accent}" stroke-width="2" opacity="0.7"/>
    <path d="M23,12 C23,8.5 29,8.5 29,12 V26 L39,28 C42,29 43,32 42,36 L39,46 C38,49 35,50 30,50 H22 C17,50 14,47 13,42 L11,33 C10,30 13,28 16,30 L21,34 V12 Z" fill="${accent}" stroke="#ffffff" stroke-width="2" stroke-linejoin="round"/>
  </svg>`;
}
