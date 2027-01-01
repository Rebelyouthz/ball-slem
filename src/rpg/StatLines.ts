import { bitePercent, catchPlasma } from '../slimeware/Implants';
import { tentacleRange, quakePct, pressurePct, rindHP, quakeRadius, lootRange, toothPct, mailPct, freeSeconds, kickMs, skullPct, slugPct, refundHP, edgeMs, bouncePlasma, hazardPct, magnetBonus } from './Variants';
import { readSheet, sheetWithImplant } from './VexSheet';
import { plasmaPerShot } from './Salvo';
import { tr, word, decimals } from '../i18n';
import type { ImplantDef } from '../slimeware/Implants';
import { slimeware } from '../slimeware/SlimewareSystem';
import { rpg, heartHp } from './Progression';
import type { RelicDef } from './catalog/Relics';
import type { ShopItemDef } from './catalog/Shop';
import type { SkillNodeDef } from './catalog/Skills';
import type { SlimeClassDef } from './catalog/Species';
import { HP, membraneHeal } from './Vitality';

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
  core_naked: tr`Ingen reaktor inopererad`,
  core_biosync: tr`Stabil kärna som aldrig överhettas`,
  core_sandevistan: tr`Perfekta flippar och pareringar saktar ner tiden`,
  core_berserk: tr`Bränner fiender nära dig under Overdrive`,
  core_airgyro: tr`Byggd för långa combos utan markkontakt`,
  thr_naked: tr`Kort ryck i sidled`,
  thr_tendons: tr`Dasha fritt åt alla håll`,
  thr_microjets: tr`Sväng mitt i dashen, runt lasrar och hörn`,
  thr_blinkwarp: tr`Teleporterar genom lasrar, plattformar och fiender`,
  thr_piston: tr`Dasha snett ner i golvet och hoppa för en wave-dash`,
  thr_hovergyro: tr`Håll in hopp för att sväva`,
  wpn_pistol: tr`Blir dubbelpistol på MK 3 och guldmagnum på MK 5`,
  wpn_shotgun: tr`Fem hagel vars rekyl lyfter dig`,
  wpn_smartswarm: tr`Nålarna svänger runt hörn mot målet`,
  wpn_railgun: tr`Går igenom sex fiender, dynamit och hemliga väggar`,
  wpn_monowire: tr`Klyver grupper och raderar skott i en båge`,
  wpn_graviton: tr`Drar ihop fiender och dynamit till en punkt`,
  wpn_harpoon: tr`Den som fastnar dras hem till dig och blir yr`,
  wpn_snot: tr`Två klumpar i taget. Målet ser inget och tar mer skada`,
  wpn_orbitalsaw: tr`Tre klingor kretsar runt dig och studsar mot väggar`,
  mem_naked: tr`Inget skydd`,
  mem_gel: tr`Lätt skydd med lite extra spänst`,
  mem_smartgrip: tr`Fäste på is och väggar, halva skadan från fällor`,
  mem_razor: tr`Skär fiender när du rör dig snabbt`,
  mem_mirror: tr`Kastar tillbaka en träff var 12:e sekund`,
  opt_naked: tr`Inga linser`,
  opt_basic: tr`Siktet låser snabbare`,
  opt_kiroshi: tr`Visar en siktlinje för vapen och dash`,
  opt_aircombo: tr`Combon pausar i luften, 50 % längre flippfönster`,
  wet_none: tr`Ingen belastning på nerverna`,
  wet_mitosis: tr`Två skjutande kloner i fem sekunder efter flip eller dash`,
  wet_parasite: tr`Kapa en fiende inifrån och spräng dig ut`,
  wet_katamari: tr`Samlar skrot till ett pansar som går att spränga`,
};

const IMPLANT_FIELDS: readonly { key: keyof ImplantDef; label: string }[] = [
  { key: 'weaponDpsBonus', label: tr`Skada` },
  { key: 'critBonus', label: tr`Kritisk chans` },
  { key: 'jumpHeightBonus', label: tr`Hopphöjd` },
  { key: 'dashLengthBonus', label: tr`Dashlängd` },
  { key: 'airControlBonus', label: tr`Luftkontroll` },
  { key: 'moveSpeedBonus', label: tr`Rullfart` },
  { key: 'recoilLiftBonus', label: tr`Rekyllyft` },
  { key: 'armorBonus', label: tr`Skydd` },
  { key: 'plasmaRegenBonus', label: tr`Plasmaregen` },
];

/** Share of the listed bonus at a given MK level. */
function implantBonus(def: ImplantDef, key: keyof ImplantDef, mk: number): number {
  const raw = (def[key] as number | undefined) ?? 0;
  return raw * (1 + (mk - 1) * (key === 'recoilLiftBonus' ? 0.1 : 0.14));
}

const pct = (v: number) => tr`${v >= 0 ? '+' : '−'}${Math.abs(Math.round(v * 100))} %`;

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
    for (const f of IMPLANT_FIELDS) {
      const now = implantBonus(def, f.key, mk);
      if (now <= 0) continue;
      const text = upgrade ? `${f.label} ${pct(now)} → ${pct(implantBonus(def, f.key, mk + 1))}` : `${f.label} ${pct(now)}`;
      lines.push({ tone: 'up', text });
    }
    if (!forNextMk && def.chromeLoad > 0) lines.push({ tone: 'neutral', text: tr`Belastning ${def.chromeLoad} MW, ändras inte av trim` });
  } else {
    const eqMk = slimeware.getLevel(equipped.id);
    const ownMk = slimeware.unlocked.has(def.id) ? mk : 1;
    for (const f of IMPLANT_FIELDS) {
      const diff = implantBonus(def, f.key, ownMk) - implantBonus(equipped, f.key, eqMk);
      if (Math.abs(diff) >= 0.005) lines.push({ tone: diff > 0 ? 'up' : 'down', text: `${f.label} ${pct(diff)}` });
    }
    lines.sort((a, b) => (a.tone === b.tone ? 0 : a.tone === 'up' ? -1 : 1));
    const load = def.chromeLoad - equipped.chromeLoad;
    if (load !== 0) lines.push({ tone: load > 0 ? 'down' : 'up', text: tr`Belastning ${load > 0 ? '+' : '−'}${Math.abs(load)} MW` });
  }

  if (def.slot === 'weapon' || def.armorBonus || equipped.armorBonus) {
    const now = readSheet();
    const next = sheetWithImplant(def);
    if (def.slot === 'weapon') {
      const rate = (s: typeof next) => decimals(s.shotsPerSecond, 2);
      const cost = (s: typeof next) => decimals(plasmaPerShot(s.stats, rpg.hasSkill('b8')) * s.shotsPerSecond, 1);
      lines.unshift(
        { tone: next.damage < now.damage ? 'down' : next.damage > now.damage ? 'up' : 'neutral',
          text: tr`Skada per salva ${decimals(now.damage, 1)} → ${decimals(next.damage, 1)}` },
        { tone: 'neutral', text: tr`Salvor/s ${rate(now)} → ${rate(next)}` },
        { tone: 'neutral', text: tr`Plasma/s ${cost(now)} → ${cost(next)}` });
      if (def.id === 'wpn_pistol' && next.stats.pistolMk > now.stats.pistolMk) {
        if (next.stats.pistolMk === 3) lines.push(up(tr`Blir dubbelpistol: två skott per salva`));
        if (next.stats.pistolMk === 5) lines.push(up(tr`Blir guldmagnum: tre skott per salva`));
      }
    }
    if (next.stats.sw.damageTakenMult === 0.6) lines.unshift(fact(tr`Skyddstaket nått · 40 %`));
  }
  if (def.id==='wet_chatter') {
    const value=(fn:(level:number)=>number)=>equipped.id===def.id && mk<5 ? `${fn(mk)} → ${fn(mk+1)}` : String(fn(mk));
    lines.unshift(up(tr`Bett · ${value(bitePercent)} % av stampskadan`),up(tr`Fångst · +${value(catchPlasma)} plasma`));
  }
  if (def.id==='wet_mitosis') lines.push(fact(tr`Vårdnadstvist · Huvudjägare ger en klonstuds. Klonen skjuter inte på 1 s.`));
  if (def.id==='wet_parasite') lines.push(fact(tr`Organ på avbetalning · Myco med Dödsrossel kan hoppa ur de sista 0,45 s och skicka vidare 18 syra.`));
  if (def.id==='wpn_orbitalsaw') lines.push(fact(tr`Tandläkarskräck · Volt-9 och Krokben kastar en klinga i 0,8 s vid perfekt linsläpp.`));
  if (def.id==='wet_katamari') lines.push(fact(tr`Likbil · Gravsten och stamp med 8 skrot träffar upp till 3 fiender.`));
  const note = IMPLANT_NOTES[def.id] ?? def.tagline;
  if (note) lines.push({ tone: 'neutral', text: note });
  return lines;
}

const SKILL_LINES: Record<string, StatLine[]> = {
  k6: [up(tr`Perfekt släpp laddar dash`)],
  b6: [up(tr`+30 % vapenskada under halva HP`)],
  v6: [up(tr`+12 max HP direkt`)],
  k7: [up(tr`En träff laddar dash`)],
k13: [up(tr`Fart i ditt eget slem`)],
  k14: [up(tr`+8 % skada per volt tills du landar`)],
  k15: [up(tr`+10 plasma var tjugonde meter i sidled`)],
  k16: [up(tr`Fall 30 meter så slår nästa skott tre gånger så hårt`)],
  k17: [up(tr`Väggsparken tar 24 % högre`)],
  k18: [up(tr`Dash i vatten och syra kostar ingen väntan`)],
  k19: [up(tr`Den du dashar in i flyger på nästa`)],
  k20: [up(tr`Släpp repet på guld så går tiden långsammare`)],
  k21: [up(tr`Efter en perfekt landning ser ingen dig på två sekunder`)],
  e13: [up(tr`Den som blir pannkaka välter grannen`)],
  e14: [up(tr`Varje studs slår 10 % hårdare, upp till fem gånger`)],
  e15: [up(tr`Locket på en kista flyger på närmaste fiende`)],
  e16: [up(tr`Ju längre fall, desto hårdare stamp, upp till +80 %`)],
  e17: [up(tr`Stampen kommer en gång till en sekund senare`)],
  e18: [up(tr`Samma huvud ger högre studs varje gång`)],
  e19: [up(tr`Var tredje studs ringer, och alla stannar en halv sekund`)],
  e20: [up(tr`Fäll en elit med en stamp så får du 6 sköld`)],
  e21: [up(tr`Fiender som står nära varandra börjar bråka`)],
  b13: [up(tr`Skjut i tre sekunder så brinner skotten`)],
  b14: [up(tr`Vartannat skott +70 % skada, vartannat 40 % mindre`)],
  b15: [up(tr`Fäll någon med högst två skott för 3 guld`)],
  b16: [up(tr`Skott som dödar åker vidare till närmaste`)],
  b17: [up(tr`Tunga skott välter och mjukar upp`)],
  b18: [up(tr`Slut på plasma? Då hostar du upp fem skott`)],
  b19: [up(tr`Skott som missar ligger kvar och smäller när någon går förbi`)],
  b20: [up(tr`+30 % skada i fem sekunder efter en smäll`)],
  b21: [up(tr`Den som är närmast får ett skott när du får stryk`)],
  v13: [up(tr`Hälsa du inte får plats med sparas, upp till 20`)],
  v14: [up(tr`Varje hjärta ger också +10 % skada, upp till fem gånger`)],
  v15: [up(tr`En dum liten klump hämtar mynt åt dig`)],
  v16: [up(tr`Varje smäll du överlever ger +2 max HP, upp till 20`)],
  v17: [up(tr`Under 15 HP tar du 15 % mindre skada`)],
  v18: [up(tr`Under halv hälsa läker en perfekt landning 2 HP`)],
  v19: [up(tr`Under 10 HP kostar skotten hälften`)],
  v20: [up(tr`Dör du får du 30 % av dykets guld till`)],
  k22: [up(tr`I luften laddas din dash 18 % snabbare`)],
  b22: [up(tr`Över halv plasma ger +8 procentenheter kritisk chans`)],
  v22: [up(tr`Under en tredjedel hälsa återbildas plasma 35 % snabbare`)],
  v21: [up(tr`Dör du får nästa dyk ett av dina kort`)],
  e7: [up(tr`+35 % stampskada`)],
  b7: [up(tr`18 syraskada runt varje offer`)],
  v7: [up(tr`Läk 4 HP vid rena långfall`)],
  k8: [up(tr`+1,2 s combotid`)],
  e8: [up(tr`+25 % skada vid huvudstuds i följd`)],
  b8: [up(tr`Skott kostar 25 % mindre plasma`)],
  k9: [up(tr`+20 % sidofart vid vägghopp inom 0,6 s efter en nära miss av en såg`)],
  e9: [up(tr`Följ ögat inom 0,9 s för +12 % studs · två led`)],
  b9: [up(tr`Perfekt flip ger nästa salva ett bakåtskott med 35 % skada`)],
  v9: [up(tr`Under 20 % HP blir huden lockbete i 2 s · en gång per zon`)],
  v8: [up(tr`+2 guld per besegrad fiende`)],
  k1: [up('+18 % rullfart'), up(tr`+30 % snabbare start och stopp`)],
  k2: [up(tr`Full styrning mitt i luften`), up(tr`+45 % hängtid i toppen av hoppet`)],
  k3: [up(tr`32 % kortare väntan på dash`), up(tr`+15 % dashlängd`), fact(tr`Krossar lådor och tänder dynamit`)],
  k4: [up('+18 % rullfart'), up(tr`18 % kortare väntan på dash`), up('+25 % plasmaregen')],
  k5: [up(tr`Dasha oskadd genom fiender`), fact(tr`Varje fiende du dashar igenom ger +1 combo`)],
  e1: [up(tr`+25 % hopphöjd`)],
  e2: [up(tr`Ett extra hopp i luften`), fact(tr`Fungerar ihop med vapnets rekyl`)],
  e3: [up(tr`+65 % längre combotid`), up(tr`+45 % längre tid att pricka flippen`)],
  e4: [up(tr`Chockvåg varje gång du stampar`), fact(tr`Välter skalbaggar och spränger lådor`)],
  e5: [up(tr`+28 % skada på perfekta flippar`), up(tr`Overdrive laddar 65 % snabbare`)],
  b1: [up(tr`+28 % eldhastighet`), up('+30 max plasma')],
  b3: [up(tr`+50 % skada med markslag`), fact(tr`Krossade plattformar släpper kristaller`)],
  b4: [up(tr`+20 MW bio-tolerans`)],
  b5: [up(tr`+10 % kritisk chans`), up(tr`Full läkning vid varje utpost`)],
  v3: [up(tr`Läker ${HP.kill} HP per besegrad fiende`), up(tr`Läker ${HP.flipKill} HP vid perfekt flip`)],
  v4: [up(tr`+50 % kristaller`), up(tr`+35 % XP`)],
  v5: [up('+1 extraliv'), up(tr`+45 % stompskada, dubbelt mot bossar`)],
};

export function getSkillStatLines(node: SkillNodeDef, boost = rpg.variant(node.id)): StatLine[] {
  if (node.id === 'k12') return [up(tr`Linan drar in byte inom ${tentacleRange(boost)} px`)];
  if (node.id === 'e12') return [up(tr`Perfekt stamp ger en extra våg`), fact(tr`${quakePct(boost)} % stampskada inom ${quakeRadius} px`)];
  if (node.id === 'b12') return [up(tr`Tre olika trick laddar nästa skott`), fact(tr`+${pressurePct(boost)} % vapenskada`)];
  if (node.id === 'v12') return [up(tr`Överlev en dödlig träff per dyk med ${rindHP(boost)} HP`)];
  if (node.id === 'k11') return [up(tr`Dash ger +${lootRange(boost)} px magneträckvidd i 0,7 s`)];
  if (node.id === 'e11') return [up(tr`Markslag skjuter två tänder åt sidorna`), fact(tr`${toothPct(boost)} % stampskada per tand`)];
  if (node.id === 'b11') return [up(tr`Döda med parerat skott för sex splitter`), fact(tr`${mailPct(boost)} % vapenskada per splitter`)];
  if (node.id === 'v11') return [up(tr`Perfekt långlandning ger en gratis parering inom ${freeSeconds(boost)} s`)];
  if (node.id === 'k10') return [up(tr`Vägghopp kapar ${kickMs(boost)} ms från dashväntan`), fact(tr`En gång per lufttur`)];
  if (node.id === 'e10') return [up(tr`+${skullPct(boost)} % skada på tredje unika huvudet i luften`)];
  if (node.id === 'b10') return [up(tr`Perfekt repsläpp skjuter ett gratisskott`), fact(tr`${slugPct(boost)} % vapenskada · en studs`)];
  if (node.id === 'v10') return [up(tr`Läk ${refundHP(boost)} HP när du parerar skott`), fact(tr`En gång per parering`)];
  if (node.id === 'k2') return [...SKILL_LINES.k2, up(tr`Hoppa upp till ${edgeMs(boost)} ms efter kanten`)];
  if (node.id === 'e6') return [up(tr`+${bouncePlasma(boost)} plasma per huvudstuds`)];
  if (node.id === 'b2') return [up(tr`${hazardPct(boost)} % mindre skada av lava, syra och laser`)];
  if (node.id === 'v1') return [up(`+${HP.membrane} max HP`), up(tr`Läker ${membraneHeal(boost)} HP var 100:e meter`)];
  if (node.id === 'v2') return [up(tr`Minst ${250 + magnetBonus(boost)} px magneträckvidd`), fact(tr`Drar loot genom plattformar`)];
  if (boost && node.id==='k1') return [SKILL_LINES.k1[0],up(tr`+${30+4*boost} % snabbare start och stopp`)];
  if (boost && node.id==='e1') return [...SKILL_LINES.e1,up(tr`+${120*boost} ms combotid`)];
  if (boost && node.id==='b1') return [SKILL_LINES.b1[0],up('+'+(30+4*boost)+' max plasma')];
  if (node.id === 'v6' && boost) {
    const g = boost;
    const text = [up(tr`+${heartHp(g)} max HP direkt`)];
    if (g === 2) text.push(up(tr`+2 HP på första rena långfallet per zon`));
    if (g === 3) text.push(up(tr`+2 HP på två rena långfall per zon`));
    if (g === 4) text.push(up(tr`Första rena långfallet ger 5 sköld per zon`));
    if (g === 5) text.push(up(tr`Fånga hjärtat efter långfall för 8 sköld, annars 3`));
    return text;
  }
  if (node.id==='k8') return [...SKILL_LINES.k8, fact(tr`Lånad framtid · Chrono-Zero med Tidsspole får 45 % skotteko vid dash efter perfekt landning. Miss kostar 1 s combo.`)];
  if (node.id === 'e7' && slimeware.equipped.wetware === 'wet_katamari')
    return [...SKILL_LINES.e7, up(tr`Likbil · stampa med 8 skrot`)];
  return SKILL_LINES[node.id] ?? [];
}

const RELIC_FIELDS: readonly { key: keyof NonNullable<RelicDef['statMod']>; label: string; flat?: boolean }[] = [
  { key: 'dmg', label: tr`skada` },
  { key: 'fireRate', label: tr`eldhastighet` },
  { key: 'jump', label: tr`hopphöjd` },
  { key: 'dash', label: tr`dashlängd` },
  { key: 'speed', label: tr`rullfart` },
  { key: 'crit', label: tr`kritisk chans` },
  { key: 'maxHp', label: 'max HP', flat: true },
  { key: 'plasmaRegen', label: tr`plasmaregen` },
  { key: 'gemMult', label: tr`kristaller` },
  { key: 'recoil', label: tr`rekyllyft` },
];

/** Relics that change how something works, not only a number. */
const RELIC_NOTES: Record<string, string> = {
  rel_onetooth: tr`Första smällen på ett tag gör halv skada`,
  rel_jamlid: tr`Fångar ett skott då och då och kastar tillbaka det`,
  rel_button: tr`En gång per dyk, när du nästan är död, smäller allt`,
  rel_thermos: tr`Läker 8 HP var 250:e meter`,
  rel_handless: tr`Slowmotion varar 25 % längre`,
  rel_adder: tr`Var elfte fiende ger guld`,
  rel_manual: tr`Fällor och sågar gör 20 % mindre skada`,
  rel_bauble: tr`En landad volt skickar iväg fem skott`,
  rel_upper: tr`Gör ingenting`,
  rel_lower: tr`Gör ingenting. Men har du båda biter de.`,
  rel_jamjar: tr`Elva fiender fyller burken, och burken läker dig helt`,
  rel_handle: tr`Blir en nyckel var 300:e meter`,
  rel_flower: tr`Stå still i tre sekunder så läker den dig. Kan du det?`,
  rel_static: tr`Varje hopp skickar en blixt mot närmaste fiende`,
  rel_nitro: tr`Markslag genom en plattform ger en explosion`,
  rel_vamp: tr`Flippar som dödar läker ${HP.vamp} HP, ${HP.vampFever} under Overdrive`,
  rel_prism: tr`Var tredje kristall skjuter en laser mot en fiende`,
  rel_afterburn: tr`Dashen lämnar ett brinnande spår`,
  rel_chrono_re: tr`Parerade skott gör 350 % skada och ger 25 plasma`,
  rel_acid_nova: tr`Fiender exploderar i ett giftmoln när de dör`,
  rel_greed: tr`+75 % magneträckvidd`,
  rel_quantum: tr`Overdrive varar 25 % längre, smartnålar får ett extra skott`,
  rel_cryocool: tr`+25 MW bio-tolerans`,
  rel_venomtip: tr`Dina skott bromsar fiender`,
  rel_goldtooth: tr`Ger 20 kristaller direkt`,
  rel_napalm: tr`Extra bra mot bossar och pansar`,
};

export function getRelicStatLines(r: RelicDef, preview = true): StatLine[] {
  const lines: StatLine[] = [];
  for (const f of RELIC_FIELDS) {
    const v = r.statMod?.[f.key];
    if (v) lines.push(up(f.flat ? `+${v} ${f.label}` : tr`+${Math.round(v * 100)} % ${f.label}`));
  }
  const noteText = RELIC_NOTES[r.id];
  if (noteText) lines.push(fact(noteText));

  // An owned item or a possible trade is not a new addition to the set.
  if (!preview) return lines;
  // Tell the player when this relic completes a set.
  const [a, b] = r.tags;
  if (a === b) {
    const next = rpg.countTag(a) + 2;
    if (next === 2 || next === 3 || next === 4 || next === 5) lines.push(up(tr`${word(a)} ${Math.min(next, 4)}/4, setbonus aktiv`));
  } else {
    for (const tag of [a, b]) {
      const next = rpg.countTag(tag) + 1;
      if (next === 2 || next === 4) lines.push(up(tr`${word(tag)} ${next}/4, ny setbonus`));
    }
  }
  return lines;
}

export function getShopStatLines(item: ShopItemDef): StatLine[] {
  switch (item.id) {
    case 'heal':
      return [up(tr`Läker ${HP.biogel} HP`), up(tr`Kyler ner all överhettning`)];
    case 'key':
      return [up(tr`+1 nyckel direkt`), fact(tr`Öppnar guldkistor och cyberkistor`)];
    case 'draft':
      return [up(tr`Välj 1 av 3 reliker`), fact(tr`Samla samma element för setbonus`)];
    default:
      return [];
  }
}

export function getClassStatLines(cls: SlimeClassDef): StatLine[] {
  switch (cls.id) {
    case 'vex01':
      return [up('+15 % plasmaregen'), fact(tr`Balanserad och lätt att styra`)];
    case 'obsidian':
      return [
        up(tr`+${HP.obsidian - HP.base} max HP från start`),
        up(tr`Börjar med berserkreaktorn, +45 % skada`),
        down(tr`+16 MW belastning från start`),
        fact(tr`Hårda landningar ger en chockvåg`),
      ];
    case 'volt9':
      return [
        up(tr`Börjar med microjets, +36 % hopp och +48 % dash`),
        up(tr`Fiender du fäller i luften ger 55 % av dashen tillbaka`),
        down(tr`+18 MW belastning från start`),
      ];
    case 'myco':
      return [
        up(tr`Giftplattformar läker istället för att skada`),
        up(tr`Fullt fäste på is och väggar`),
        fact(tr`Vägghopp lämnar frätande sporer`),
      ];
    case 'chronozero':
      return [
        up(tr`Börjar med kronokärnan`),
        up(tr`+30 % kritisk chans, +35 % plasmaregen`),
        down(tr`+20 MW belastning från start`),
      ];
  }
}
