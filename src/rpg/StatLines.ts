import type { ImplantDef } from '../slimeware/Implants';
import { slimeware } from '../slimeware/SlimewareSystem';
import { rpg } from './Progression';
import type { RelicDef } from './catalog/Relics';
import type { ShopItemDef } from './catalog/Shop';
import type { SkillNodeDef } from './catalog/Skills';
import type { SlimeClassDef } from './catalog/Species';
import { HP } from './Vitality';

/** Short lines that say what something does: green for gains, red for costs, grey for facts. */
export type StatTone = 'up' | 'down' | 'neutral';

export interface StatLine {
  text: string;
  tone: StatTone;
}

const up = (text: string): StatLine => ({ tone: 'up', text });
const down = (text: string): StatLine => ({ tone: 'down', text });
const fact = (text: string): StatLine => ({ tone: 'neutral', text });

/** What each implant does beyond its numbers. */
const IMPLANT_NOTES: Record<string, string> = {
  core_naked: 'Ingen reaktor inopererad',
  core_biosync: 'Stabil kärna som aldrig överhettas',
  core_sandevistan: 'Perfekta flippar och pareringar saktar ner tiden',
  core_berserk: 'Bränner fiender nära dig under Overdrive',
  core_airgyro: 'Byggd för långa combos utan markkontakt',
  thr_naked: 'Kort ryck i sidled',
  thr_tendons: 'Dasha fritt åt alla håll',
  thr_microjets: 'Sväng mitt i dashen, runt lasrar och hörn',
  thr_blinkwarp: 'Teleporterar genom lasrar, plattformar och fiender',
  thr_piston: 'Dasha snett ner i golvet och hoppa för en wave-dash',
  thr_hovergyro: 'Håll in hopp för att sväva',
  wpn_pistol: 'Blir dubbelpistol på MK 3 och guldmagnum på MK 5',
  wpn_shotgun: 'Fem hagel vars rekyl lyfter dig',
  wpn_smartswarm: 'Nålarna svänger runt hörn mot målet',
  wpn_railgun: 'Går igenom sex fiender, dynamit och hemliga väggar',
  wpn_monowire: 'Klyver grupper och raderar skott i en båge',
  wpn_graviton: 'Drar ihop fiender och dynamit till en punkt',
  wpn_orbitalsaw: 'Tre klingor kretsar runt dig och studsar mot väggar',
  mem_naked: 'Inget skydd',
  mem_gel: 'Lätt skydd med lite extra spänst',
  mem_smartgrip: 'Fäste på is och väggar, halva skadan från fällor',
  mem_razor: 'Skär fiender när du rör dig snabbt',
  mem_mirror: 'Kastar tillbaka en träff var 12:e sekund',
  opt_naked: 'Inga linser',
  opt_basic: 'Siktet låser snabbare',
  opt_kiroshi: 'Visar en siktlinje för vapen och dash',
  opt_aircombo: 'Combon pausar i luften, 50 % längre flippfönster',
  wet_none: 'Ingen belastning på nerverna',
  wet_mitosis: 'Två skjutande kloner i fem sekunder efter flip eller dash',
  wet_parasite: 'Kapa en fiende inifrån och spräng dig ut',
  wet_katamari: 'Samlar skrot till ett pansar som går att spränga',
};

const IMPLANT_FIELDS: readonly { key: keyof ImplantDef; label: string }[] = [
  { key: 'weaponDpsBonus', label: 'Skada' },
  { key: 'critBonus', label: 'Kritisk chans' },
  { key: 'jumpHeightBonus', label: 'Hopphöjd' },
  { key: 'dashLengthBonus', label: 'Dashlängd' },
  { key: 'airControlBonus', label: 'Luftkontroll' },
  { key: 'moveSpeedBonus', label: 'Rullfart' },
  { key: 'recoilLiftBonus', label: 'Rekyllyft' },
  { key: 'armorBonus', label: 'Skydd' },
  { key: 'plasmaRegenBonus', label: 'Plasmaregen' },
];

/** Share of the listed bonus at a given MK level. */
function implantBonus(def: ImplantDef, key: keyof ImplantDef, mk: number): number {
  const raw = (def[key] as number | undefined) ?? 0;
  return raw * (1 + (mk - 1) * (key === 'recoilLiftBonus' ? 0.1 : 0.14));
}

const pct = (v: number) => `${v >= 0 ? '+' : '−'}${Math.abs(Math.round(v * 100))} %`;

/**
 * What changes for Vex. An equipped implant shows what the next MK level gives, any other
 * implant is compared with the one in the same slot.
 */
export function compareImplantStats(def: ImplantDef, forNextMk = false): StatLine[] {
  const lines: StatLine[] = [];
  const equipped = slimeware.getEquipped(def.slot);
  const mk = slimeware.getLevel(def.id);

  if (equipped.id === def.id) {
    const upgrade = mk < 5;
    if (def.id === 'wpn_pistol' && upgrade) {
      if (mk + 1 === 3) lines.push({ tone: 'up', text: 'Blir dubbelpistol: två skott per salva' });
      if (mk + 1 === 5) lines.push({ tone: 'up', text: 'Blir guldmagnum: tre skott per salva' });
      lines.push({ tone: 'up', text: '+16 % skada, +9 % eldhastighet' });
    }
    for (const f of IMPLANT_FIELDS) {
      const now = implantBonus(def, f.key, mk);
      if (now <= 0) continue;
      const text = upgrade ? `${f.label} ${pct(now)} → ${pct(implantBonus(def, f.key, mk + 1))}` : `${f.label} ${pct(now)}`;
      lines.push({ tone: 'up', text });
    }
    if (!forNextMk && def.chromeLoad > 0) lines.push({ tone: 'neutral', text: `Belastning ${def.chromeLoad} MW, ändras inte av trim` });
  } else {
    const eqMk = slimeware.getLevel(equipped.id);
    const ownMk = slimeware.unlocked.has(def.id) ? mk : 1;
    for (const f of IMPLANT_FIELDS) {
      const diff = implantBonus(def, f.key, ownMk) - implantBonus(equipped, f.key, eqMk);
      if (Math.abs(diff) >= 0.005) lines.push({ tone: diff > 0 ? 'up' : 'down', text: `${f.label} ${pct(diff)}` });
    }
    lines.sort((a, b) => (a.tone === b.tone ? 0 : a.tone === 'up' ? -1 : 1));
    const load = def.chromeLoad - equipped.chromeLoad;
    if (load !== 0) lines.push({ tone: load > 0 ? 'down' : 'up', text: `Belastning ${load > 0 ? '+' : '−'}${Math.abs(load)} MW` });
  }

  const note = IMPLANT_NOTES[def.id];
  if (note) lines.push({ tone: 'neutral', text: note });
  return lines;
}

const SKILL_LINES: Record<string, StatLine[]> = {
  k1: [up('+18 % rullfart'), up('+30 % snabbare start och stopp')],
  k2: [up('Full styrning mitt i luften'), up('+45 % hängtid i toppen av hoppet')],
  k3: [up('32 % kortare väntan på dash'), up('+15 % dashlängd'), fact('Krossar lådor och tänder dynamit')],
  k4: [up('+18 % rullfart'), up('18 % kortare väntan på dash'), up('+25 % plasmaregen')],
  k5: [up('Dasha oskadd genom fiender'), fact('Varje fiende du dashar igenom ger +1 combo')],
  e1: [up('+25 % hopphöjd')],
  e2: [up('Ett extra hopp i luften'), fact('Fungerar ihop med vapnets rekyl')],
  e3: [up('+65 % längre combotid'), up('+45 % längre tid att pricka flippen')],
  e4: [up('Chockvåg varje gång du stampar'), fact('Välter skalbaggar och spränger lådor')],
  e5: [up('+28 % skada på perfekta flippar'), up('Overdrive laddar 65 % snabbare')],
  b1: [up('+28 % eldhastighet'), up('+30 max plasma')],
  b2: [up('68 % mindre skada av lava, syra och laser')],
  b3: [up('+50 % skada med stomp-dash'), fact('Krossade plattformar släpper kristaller')],
  b4: [up('+20 MW bio-tolerans')],
  b5: [up('+10 % kritisk chans'), up('Full läkning vid varje utpost')],
  v1: [up(`+${HP.membrane} max HP`), up(`Läker ${HP.membraneHeal} HP var 100:e meter`)],
  v2: [up('Tre gånger längre magneträckvidd'), fact('Drar loot genom plattformar')],
  v3: [up(`Läker ${HP.kill} HP per besegrad fiende`), up(`Läker ${HP.flipKill} HP vid perfekt flip`)],
  v4: [up('+50 % kristaller'), up('+35 % XP')],
  v5: [up('+1 extraliv'), up('+45 % stompskada, dubbelt mot bossar')],
};

export function getSkillStatLines(node: SkillNodeDef): StatLine[] {
  return SKILL_LINES[node.id] ?? [];
}

const RELIC_FIELDS: readonly { key: keyof NonNullable<RelicDef['statMod']>; label: string; flat?: boolean }[] = [
  { key: 'dmg', label: 'skada' },
  { key: 'fireRate', label: 'eldhastighet' },
  { key: 'jump', label: 'hopphöjd' },
  { key: 'dash', label: 'dashlängd' },
  { key: 'speed', label: 'rullfart' },
  { key: 'crit', label: 'kritisk chans' },
  { key: 'maxHp', label: 'max HP', flat: true },
  { key: 'plasmaRegen', label: 'plasmaregen' },
  { key: 'gemMult', label: 'kristaller' },
  { key: 'recoil', label: 'rekyllyft' },
];

/** Relics that change how something works, not only a number. */
const RELIC_NOTES: Record<string, string> = {
  rel_static: 'Varje hopp skickar en blixt mot närmaste fiende',
  rel_nitro: 'Stomp-dash genom en plattform ger en explosion',
  rel_vamp: `Flippar som dödar läker ${HP.vamp} HP, ${HP.vampFever} under Overdrive`,
  rel_prism: 'Var tredje kristall skjuter en laser mot en fiende',
  rel_afterburn: 'Dashen lämnar ett brinnande spår',
  rel_chrono_re: 'Parerade skott gör 350 % skada och ger 25 plasma',
  rel_acid_nova: 'Fiender exploderar i ett giftmoln när de dör',
  rel_greed: '+75 % magneträckvidd',
  rel_quantum: 'Overdrive varar 25 % längre, smartnålar får ett extra skott',
  rel_cryocool: '+25 MW bio-tolerans',
  rel_venomtip: 'Dina skott bromsar fiender',
  rel_goldtooth: 'Ger 20 kristaller direkt',
  rel_napalm: 'Extra bra mot bossar och pansar',
};

export function getRelicStatLines(r: RelicDef): StatLine[] {
  const lines: StatLine[] = [];
  for (const f of RELIC_FIELDS) {
    const v = r.statMod?.[f.key];
    if (v) lines.push(up(f.flat ? `+${v} ${f.label}` : `+${Math.round(v * 100)} % ${f.label}`));
  }
  const noteText = RELIC_NOTES[r.id];
  if (noteText) lines.push(fact(noteText));

  // Tell the player when this relic completes a set.
  const [a, b] = r.tags;
  if (a === b) {
    const next = rpg.countTag(a) + 2;
    if (next === 2 || next === 3 || next === 4 || next === 5) lines.push(up(`${a} ${Math.min(next, 4)}/4, setbonus aktiv`));
  } else {
    for (const tag of [a, b]) {
      const next = rpg.countTag(tag) + 1;
      if (next === 2 || next === 4) lines.push(up(`${tag} ${next}/4, ny setbonus`));
    }
  }
  return lines;
}

export function getShopStatLines(item: ShopItemDef): StatLine[] {
  switch (item.id) {
    case 'heal':
      return [up(`Läker ${HP.biogel} HP`), up('Kyler ner all överhettning')];
    case 'key':
      return [up('+1 nyckel direkt'), fact('Öppnar guldkistor och cyberkistor')];
    case 'draft':
      return [up('Välj 1 av 3 reliker'), fact('Samla samma element för setbonus')];
    default:
      return [];
  }
}

export function getClassStatLines(cls: SlimeClassDef): StatLine[] {
  switch (cls.id) {
    case 'vex01':
      return [up('+15 % plasmaregen'), fact('Balanserad och lätt att styra')];
    case 'obsidian':
      return [
        up(`+${HP.obsidian - HP.base} max HP från start`),
        up('Börjar med berserkreaktorn, +45 % skada'),
        down('+16 MW belastning från start'),
        fact('Hårda landningar ger en chockvåg'),
      ];
    case 'volt9':
      return [
        up('Börjar med microjets, +36 % hopp och +48 % dash'),
        up('Fiender du fäller i luften ger 55 % av dashen tillbaka'),
        down('+18 MW belastning från start'),
      ];
    case 'myco':
      return [
        up('Giftplattformar läker istället för att skada'),
        up('Fullt fäste på is och väggar'),
        fact('Vägghopp lämnar frätande sporer'),
      ];
    case 'chronozero':
      return [
        up('Börjar med kronokärnan'),
        up('+30 % kritisk chans, +35 % plasmaregen'),
        down('+20 MW belastning från start'),
      ];
  }
}
