import type { Line } from './Story';
import { tr } from '../../i18n';
import type { RewardChestTier } from './Chests';

export type QuestMetric =
  | 'field_tunnels'
  | 'field_signal'
  | 'clean_falls'
  | 'moves'
  | 'memory_count'
  | 'best_depth'
  | 'total_kills'
  | 'total_flips'
  | 'total_chests'
  | 'total_locked_chests'
  | 'total_tnt'
  | 'meta_upgrades_bought'
  | 'implants_installed'
  | 'boss_tier_cleared'
  | 'best_combo'
  | 'secrets_cracked'
  | 'hard_depth';

export interface QuestDef {
  id: string;
  isMain: boolean;
  chapter?: number;
  reply?: readonly Line[];
  title: string;
  storyQuote: string;
  objectiveText: string;
  metric: QuestMetric;
  target: number;
  chestTier: RewardChestTier;
  rewardGold: number;
  rewardShards: number;
  grantsBlueprint?: boolean;
}

/** Milestones along the way, one at a time. The story itself is in `Story.ts`. */
export const MAIN_STORY_QUESTS: readonly QuestDef[] = [
  {
    id: 'mq_01_escape',
    isMain: true,
    title: tr`Första fallet`,
    storyQuote: tr`Du har slem, en rostig pistol och mig i örat. Det räcker. Hoppa.`,
    objectiveText: tr`Nå 75 meters djup`,
    metric: 'best_depth',
    target: 75,
    chestTier: 'wood',
    rewardGold: 6,
    rewardShards: 2,
  },
  {
    id: 'mq_02_dna',
    isMain: true,
    title: tr`Starkare ben`,
    storyQuote: tr`Guldet du hittar kan jag göra till muskler. Kom till genlabbet.`,
    objectiveText: tr`Köp en uppgradering i genlabbet`,
    metric: 'meta_upgrades_bought',
    target: 1,
    chestTier: 'wood',
    rewardGold: 9,
    rewardShards: 2,
  },
  {
    id: 'mq_03_flips',
    isMain: true,
    title: tr`Landa på huvudet`,
    storyQuote: tr`På deras huvud, alltså. Tryck hopp när du träffar så snurrar du vidare.`,
    objectiveText: tr`Studsa på 8 fiender`,
    metric: 'total_flips',
    target: 8,
    chestTier: 'gold',
    rewardGold: 13,
    rewardShards: 3,
  },
  {
    id: 'mq_04_outpost',
    isMain: true,
    title: tr`Första utposten`,
    storyQuote: tr`Jag har en bro kring 240 meter. Där är det lugnt en stund.`,
    objectiveText: tr`Nå 240 meters djup`,
    metric: 'best_depth',
    target: 240,
    chestTier: 'gold',
    rewardGold: 16,
    rewardShards: 4,
  },
  {
    id: 'mq_05_boss1',
    isMain: true,
    title: tr`Sigillet på 350 meter`,
    storyQuote: tr`Borrväktaren har aldrig släppt förbi någon. Du blir inte den första.`,
    objectiveText: tr`Besegra Borrväktaren`,
    metric: 'boss_tier_cleared',
    target: 1,
    chestTier: 'cyber',
    rewardGold: 23,
    rewardShards: 7,
    grantsBlueprint: true,
  },
  {
    id: 'mq_06_chrome',
    isMain: true,
    title: tr`Första operationen`,
    storyQuote: tr`Skarv har en vass kniv och du har skärvor. Det blir fint.`,
    objectiveText: tr`Operera in eller trimma ett implantat`,
    metric: 'implants_installed',
    target: 1,
    chestTier: 'gold',
    rewardGold: 25,
    rewardShards: 7,
  },
  {
    id: 'mq_07_boss2',
    isMain: true,
    title: tr`Drottningen i isen`,
    storyQuote: tr`Hon spinner nät över hela valvet. Studsa på dem, det hatar hon.`,
    objectiveText: tr`Besegra Kryomatriarken på 800 m`,
    metric: 'boss_tier_cleared',
    target: 2,
    chestTier: 'cyber',
    rewardGold: 49,
    rewardShards: 15,
    grantsBlueprint: true,
  },
  {
    id: 'mq_08_boss3',
    isMain: true,
    title: tr`Syrakokaren`,
    storyQuote: tr`När syran stiger ska du redan vara ovanför den.`,
    objectiveText: tr`Besegra Alkemistkolossen på 1 350 m`,
    metric: 'boss_tier_cleared',
    target: 3,
    chestTier: 'cyber',
    rewardGold: 72,
    rewardShards: 21,
    grantsBlueprint: true,
  },
  {
    id: 'mq_09_boss4',
    isMain: true,
    title: tr`Smedjans herre`,
    storyQuote: tr`Fyra strålar som snurrar. Dasha genom glipan, inte bredvid den.`,
    objectiveText: tr`Besegra Vulkansmeden på 1 950 m`,
    metric: 'boss_tier_cleared',
    target: 4,
    chestTier: 'cyber',
    rewardGold: 105,
    rewardShards: 30,
    grantsBlueprint: true,
  },
  {
    id: 'mq_10_boss5',
    isMain: true,
    title: tr`Kristallens eko`,
    storyQuote: tr`Tre spegelbilder och en äkta. Jag känner vilken det är.`,
    objectiveText: tr`Besegra Prismaserafen på 2 550 m`,
    metric: 'boss_tier_cleared',
    target: 5,
    chestTier: 'mythic',
    rewardGold: 145,
    rewardShards: 40,
    grantsBlueprint: true,
  },
  {
    id: 'mq_11_omega',
    isMain: true,
    title: tr`Projekt Omega`,
    storyQuote: tr`Jag är hela gruvan, Vex-01. Kom ner och träffa mig.`,
    objectiveText: tr`Besegra Overseer-9 på 3 000 m`,
    metric: 'boss_tier_cleared',
    target: 6,
    chestTier: 'mythic',
    rewardGold: 274,
    rewardShards: 74,
    grantsBlueprint: true,
  },
];

// The board sets a challenge. The person who asked for it answers in Randen.
export const TALES: readonly QuestDef[] = [
  {
    id: 'tale_light', isMain: false, chapter: 1, title: tr`Fönstret`,
    metric: 'total_chests', target: 5, objectiveText: tr`Öppna 5 kistor`,
    storyQuote: tr`I en av kistorna ligger glödlampan till Kaelens fönster. Leta efter en som skramlar.`,
    reply: [['vex', tr`Lampan lyser! Varför sitter min dödsattest på insidan av rutan?`], ['ripper', tr`Det drog kallt. Och vi har ju så många.`]],
    chestTier: 'gold', rewardGold: 12, rewardShards: 3,
  },
  {
    id: 'tale_echo', isMain: false, chapter: 3, title: tr`Spraks eko`,
    metric: 'clean_falls', target: 6, objectiveText: tr`Landa 6 långa fall oskadd`,
    storyQuote: tr`Varje duns hörs två gånger i isen. Prova landa tyst.`,
    reply: [['vex', tr`Jag stod helt stilla. Ändå hörde jag ett hjärta.`], ['radio', tr`Jag bad det sluta slå. Då svarade det att jag kunde börja.`]],
    chestTier: 'gold', rewardGold: 17, rewardShards: 5,
  },
  {
    id: 'tale_twins', isMain: false, chapter: 5, title: tr`Två kapslar`,
    metric: 'moves', target: 12, objectiveText: tr`Gör 12 olika trick`,
    storyQuote: tr`Jag hittade en film där någon gör volter i min burk. Kan du visa hur man gör?`,
    reply: [['vex', tr`Så där! Vänta. Är det JAG på filmen?`], ['nova', tr`Nej, det är jag. Du var den som höll i kameran. Minns du nu?`]],
    chestTier: 'gold', rewardGold: 22, rewardShards: 7,
  },
  {
    id: 'tale_receipt', isMain: false, chapter: 6, title: tr`Gripens kvitto`,
    metric: 'memory_count', target: 4, objectiveText: tr`Hitta 4 av Gripens minnen`,
    storyQuote: tr`Gripen har lämnat tillbaka allt den hittat. Utom fyra sekunder av mitt liv.`,
    reply: [['vex', tr`Här är kvittot. Det står ”En pappa, lätt begagnad”.`], ['kaelen', tr`Fyra sekunder. Precis så lång tid tog det för dig att lära dig ordet.`]],
    chestTier: 'cyber', rewardGold: 27, rewardShards: 9,
  },
  {
    id: 'tale_weight', isMain: false, chapter: 8, title: tr`Byns tyngd`,
    metric: 'best_depth', target: 3350, objectiveText: tr`Nå 3 350 meter`,
    storyQuote: tr`Varje gång jag slår med hammaren rycker det i golvet. Gå ner och kolla.`,
    reply: [['vex', tr`Golvet har en blåsa. Du står på den.`], ['smith', tr`Jag stänger smedjan i kväll. Vi får viska med hammaren i morgon.`]],
    chestTier: 'cyber', rewardGold: 32, rewardShards: 11,
  },
  {
    id: 'tale_answer', isMain: false, chapter: 10, title: tr`Två svar`,
    metric: 'best_depth', target: 4100, objectiveText: tr`Följ pulsen till 4 100 m`,
    storyQuote: tr`Hon räknar oss varje gång vi hoppar. Jag hoppar här. Hoppa du där.`,
    reply: [['vex', tr`Jag hörde dig där nere. Ett litet plopp.`], ['nova', tr`Och jag hörde dig. Det lät som en gris i en tvättmaskin.`]],
    chestTier: 'cyber', rewardGold: 37, rewardShards: 13,
  },
  {
    id: 'tale_lift', isMain: false, chapter: 11, title: tr`Sista skiftet`,
    metric: 'best_depth', target: 4500, objectiveText: tr`Nå 4 500 m`,
    storyQuote: tr`Någon tryckte på hissknappen under Hjärtat. Kolla vem som väntar.`,
    reply: [['vex', tr`Det låg en bit av mig där. Den ville hem.`], ['engineer', tr`Den har åkt gratis i en vecka. Jag tänker dra det från din lön.`]],
    chestTier: 'mythic', rewardGold: 42, rewardShards: 15,
  },
  {
    id: 'tale_parcel', isMain: false, chapter: 11, title: tr`Returfrakt`,
    metric: 'memory_count', target: 8, objectiveText: tr`Hitta 8 av Gripens minnen`,
    storyQuote: tr`Gripen skickar en låda märkt ÖMTÅLIGT. Den gråter.`,
    reply: [['vex', tr`Det är alla gånger vi sa hejdå.`], ['radio', tr`Vi spelar in något nytt ovanpå. Säg ”välkommen hem”.`]],
    chestTier: 'mythic', rewardGold: 47, rewardShards: 17,
  },
  {
    id: 'tale_party', isMain: false, chapter: 11, title: tr`Ljusfesten`,
    metric: 'moves', target: 24, objectiveText: tr`Gör 24 olika trick`,
    storyQuote: tr`Rost hänger upp lampor i hela byn. Du står för underhållningen.`,
    reply: [['vex', tr`Jag har övat på att dö. Det brukar gå hem.`], ['nova', tr`I kväll får du leva. Jag har bakat en tårta som darrar när den ser dig.`]],
    chestTier: 'mythic', rewardGold: 52, rewardShards: 19,
  },
];

export const SIDEQUEST_CATALOG: readonly QuestDef[] = [
  {
    id: 'relay_repair', isMain: false, chapter: 3, title: tr`Ett slag till`,
    storyQuote: tr`Kaelen hör bara brus från de djupa utposterna. Han behöver din puls för att ställa in mottagaren.`,
    objectiveText: tr`Koppla Kaelens nödsignal vid en utpost från 1 000 m.`,
    metric: 'field_signal', target: 1, chestTier: 'gold', rewardGold: 14, rewardShards: 4,
  },
  {
    id: 'gallery_return', isMain: false, chapter: 1, title: tr`Reservdelar till Randen`,
    storyQuote: tr`Rost har slut på skruvar igen. Smeden påstår att du åt upp dem. Jag har mina misstankar. / Kaelen`,
    objectiveText: tr`Öppna slutkistan och återvänd från tre sidogångar.`,
    metric: 'field_tunnels', target: 3, chestTier: 'gold', rewardGold: 10, rewardShards: 3,
  },
  {
    id: 'sq_chests_3',
    isMain: false,
    title: tr`Kistplundraren`,
    storyQuote: tr`Arbetarna lämnade allt när larmet gick. Deras kistor står kvar.`,
    objectiveText: tr`Öppna 3 kistor`,
    metric: 'total_chests',
    target: 3,
    chestTier: 'wood',
    rewardGold: 7,
    rewardShards: 2,
  },
  {
    id: 'sq_kills_15',
    isMain: false,
    title: tr`Städdag`,
    storyQuote: tr`Rensa undan patrullerna så kan jag rita en karta.`,
    objectiveText: tr`Besegra 15 fiender`,
    metric: 'total_kills',
    target: 15,
    chestTier: 'wood',
    rewardGold: 9,
    rewardShards: 2,
  },
  {
    id: 'sq_locked_1',
    isMain: false,
    title: tr`Guldlåset`,
    storyQuote: tr`Nycklarna lyser. Hitta en, så hittar du låset.`,
    objectiveText: tr`Öppna en låst kista`,
    metric: 'total_locked_chests',
    target: 1,
    chestTier: 'gold',
    rewardGold: 12,
    rewardShards: 3,
    grantsBlueprint: true,
  },
  {
    id: 'sq_combo_6',
    isMain: false,
    title: tr`Utan att landa`,
    storyQuote: tr`Flip, skott, flip. Rör inte marken.`,
    objectiveText: tr`Nå combo x6`,
    metric: 'best_combo',
    target: 6,
    chestTier: 'gold',
    rewardGold: 12,
    rewardShards: 3,
  },
  {
    id: 'sq_tnt_4',
    isMain: false,
    title: tr`Pyroteknikern`,
    storyQuote: tr`Dynamit är också ett verktyg. Stå bara inte bredvid.`,
    objectiveText: tr`Spräng 4 dynamittunnor`,
    metric: 'total_tnt',
    target: 4,
    chestTier: 'wood',
    rewardGold: 10,
    rewardShards: 2,
  },
  {
    id: 'sq_flips_25',
    isMain: false,
    title: tr`Snurrig`,
    storyQuote: tr`Varje volt laddar plasmat. Och det ser bra ut.`,
    objectiveText: tr`Studsa på 25 fiender`,
    metric: 'total_flips',
    target: 25,
    chestTier: 'gold',
    rewardGold: 21,
    rewardShards: 6,
  },
  {
    id: 'sq_secret_1',
    isMain: false,
    title: tr`Lönnrummet`,
    storyQuote: tr`Ser du en grön spricka i väggen? Dasha rakt in i den.`,
    objectiveText: tr`Spräng upp ett lönnrum`,
    metric: 'secrets_cracked',
    target: 1,
    chestTier: 'cyber',
    rewardGold: 23,
    rewardShards: 7,
    grantsBlueprint: true,
  },
  {
    id: 'sq_meta_5',
    isMain: false,
    title: tr`Ny kropp`,
    storyQuote: tr`För varje nivå minns cellerna lite mer.`,
    objectiveText: tr`Köp 5 nivåer i genlabbet`,
    metric: 'meta_upgrades_bought',
    target: 5,
    chestTier: 'gold',
    rewardGold: 23,
    rewardShards: 7,
  },
  {
    id: 'sq_locked_5',
    isMain: false,
    title: tr`Mästerdyrkaren`,
    storyQuote: tr`I cyberkistorna ligger det de helst ville glömma.`,
    objectiveText: tr`Öppna 5 låsta kistor`,
    metric: 'total_locked_chests',
    target: 5,
    chestTier: 'cyber',
    rewardGold: 31,
    rewardShards: 10,
    grantsBlueprint: true,
  },
  {
    id: 'sq_hard_250',
    isMain: false,
    title: tr`Elddopet`,
    storyQuote: tr`Vill du ha mer guld får du ta mer stryk. Så är det.`,
    objectiveText: tr`Nå 250 m på Svår eller Brutal`,
    metric: 'hard_depth',
    target: 250,
    chestTier: 'cyber',
    rewardGold: 42,
    rewardShards: 15,
    grantsBlueprint: true,
  },
  {
    id: 'sq_combo_12',
    isMain: false,
    title: tr`Orkanen`,
    storyQuote: tr`Vid tolv i rad slutar jag räkna och börjar titta.`,
    objectiveText: tr`Nå combo x12`,
    metric: 'best_combo',
    target: 12,
    chestTier: 'cyber',
    rewardGold: 37,
    rewardShards: 12,
  },
  {
    id: 'sq_kills_100',
    isMain: false,
    title: tr`Schaktets skräck`,
    storyQuote: tr`Hundra enheter förlorade till objekt Vex-01. Det noteras.`,
    objectiveText: tr`Besegra 100 fiender`,
    metric: 'total_kills',
    target: 100,
    chestTier: 'mythic',
    rewardGold: 51,
    rewardShards: 17,
    grantsBlueprint: true,
  },
];
