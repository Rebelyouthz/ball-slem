import { tr } from '../../i18n';
import { GOLD } from '../Economy';
import { HP } from '../Vitality';

/** The tree in the lab: six branches, and gold makes them grow. */
export type BranchId = 'fall' | 'jump' | 'rope' | 'body' | 'shot' | 'pocket';

export interface BranchDef {
  id: BranchId;
  name: string;
  art: string;
  color: string;
  about: string;
}

export const BRANCHES: readonly BranchDef[] = [
  { id: 'fall', name: 'Fall', art: 'fall_soft', color: '#5fd9f5', about: tr`Fall längre och landa hel.` },
  { id: 'jump', name: tr`Hopp`, art: 'meta_jump', color: '#2ef79f', about: tr`Högre hopp och bättre styrning i luften.` },
  { id: 'rope', name: tr`Lina`, art: 'rope_long', color: '#c8f04f', about: tr`Nå längre och sväng dig snabbare.` },
  { id: 'body', name: tr`Kropp`, art: 'meta_hp', color: '#ff7a86', about: tr`Tål mer och bär tyngre implantat.` },
  { id: 'shot', name: tr`Slag`, art: 'meta_weapon', color: '#ffa24d', about: tr`Skjut och stampa hårdare.` },
  { id: 'pocket', name: tr`Fickor`, art: 'meta_gold', color: '#ffd257', about: tr`Få med dig mer hem.` },
];

/** What Vex does in the tank to show what an upgrade is for. */
export type Demo = 'hp' | 'life' | 'gold' | 'air' | 'jump' | 'stomp' | 'weapon' | 'chrome' | 'fall' | 'bounce';

export interface MetaUpgradeDef {
  id: string;
  branch: BranchId;
  name: string;
  maxLevel: number;
  baseCostGold: number;
  /** Times more for each level. */
  costGrowth: number;
  /** Steps out from the root, and how far to the side: -1 to 1. */
  at: readonly [step: number, side: number];
  /** What has to have grown first, and how far. */
  needs: readonly (readonly [id: string, level: number])[];
  /** The tip of a branch: a way to play. Bought once, and one of them at a time is on. */
  mode?: true;
  /** A great branch: changes everything, and only one in the whole tree is on. */
  great?: true;
  iconType: Demo;
  shortEffect: (lvl: number) => string;
  desc: string;
}

const tip = (branch: BranchId, step: number, needs: MetaUpgradeDef['needs'], price: number) =>
  (id: string, side: number, name: string, effect: string, desc: string, iconType: Demo): MetaUpgradeDef => ({
    id, branch, name, desc, iconType, needs, mode: true, maxLevel: 1, baseCostGold: price, costGrowth: 1, at: [step, side], shortEffect: () => effect,
  });

const fallTip = tip('fall', 3, [['fall_bag', 1]], 560);
const jumpTip = tip('jump', 3, [['jump_wall', 1]], 620);
const ropeTip = tip('rope', 3, [['rope_reel', 1]], 540);
const bodyTip = tip('body', 3, [['meta_lives', 1]], 760);
const shotTip = tip('shot', 3, [['shot_pierce', 1]], 680);
const pocketTip = tip('pocket', 3, [['pocket_luck', 2]], 520);

export const META_UPGRADES: readonly MetaUpgradeDef[] = [
  // ---------------------------------------------------------------- Fall
  {
    id: 'fall_soft', branch: 'fall', name: tr`Mjuk landning`, maxLevel: 5, baseCostGold: 45, costGrowth: 1.9, at: [0, 0], needs: [], iconType: 'fall',
    shortEffect: (lvl) => tr`−${lvl * 10} % skada av att falla`,
    desc: tr`En missad landning kostar mindre hälsa.`,
  },
  {
    id: 'fall_far', branch: 'fall', name: tr`Tjockare sula`, maxLevel: 5, baseCostGold: 85, costGrowth: 1.9, at: [1, -0.62], needs: [['fall_soft', 1]], iconType: 'fall',
    shortEffect: (lvl) => tr`Fall ${lvl * 8} % längre utan skada`,
    desc: tr`Flytta gränsen för hur högt du kan falla ifrån utan att trycka i tid.`,
  },
  {
    id: 'fall_time', branch: 'fall', name: tr`Marknära känsla`, maxLevel: 3, baseCostGold: 130, costGrowth: 2.2, at: [1, 0.62], needs: [['fall_soft', 1]], iconType: 'fall',
    shortEffect: (lvl) => tr`+${lvl * 12} % längre tid att trycka för en ren landning`,
    desc: tr`Mer tid på dig när marken kommer.`,
  },
  {
    id: 'fall_bag', branch: 'fall', name: tr`Krockkudde`, maxLevel: 2, baseCostGold: 240, costGrowth: 2.6, at: [2, 0], needs: [['fall_far', 1], ['fall_time', 1]], iconType: 'bounce',
    shortEffect: (lvl) => (lvl === 1 ? tr`Dykets första kraschlandning gör ingen skada` : tr`Kudden fylls på vid varje utpost`),
    desc: tr`En blåsa av gelé som smäller i stället för dig.`,
  },
  fallTip('fm_feather', -1, tr`Fjädern`, tr`Håll hoppknappen i luften för att sväva. Drar plasma`, tr`Sväva ner när schaktet är för djupt.`, 'air'),
  fallTip('fm_anchor', 0, tr`Ankaret`, tr`Markslag slår upp till dubbelt så hårt och brett ju högre upp du faller ifrån`, tr`Gör fallet till ett vapen.`, 'stomp'),
  fallTip('fm_ball', 1, tr`Studsbollen`, tr`Missar du landningen med lite studsar du vidare och tar halv skada`, tr`Fel tryck blir ett nytt hopp.`, 'bounce'),

  // ---------------------------------------------------------------- Jump
  {
    id: 'meta_jump', branch: 'jump', name: tr`Fjädersenor`, maxLevel: 6, baseCostGold: 80, costGrowth: 2.2, at: [0, 0], needs: [], iconType: 'jump',
    shortEffect: (lvl) => tr`+${lvl * 7} % hopphöjd och högre studs`,
    desc: tr`Från litet skutt till riktiga plattformshopp.`,
  },
  {
    id: 'meta_air', branch: 'jump', name: tr`Aerogel-reflexer`, maxLevel: 6, baseCostGold: 85, costGrowth: 2.2, at: [1, -0.62], needs: [['meta_jump', 1]], iconType: 'air',
    shortEffect: (lvl) => tr`+${lvl * 12} % luftstyrning, +${lvl * 6} % fart, längre dash`,
    desc: tr`Skarpare styrning i luften, högre fart och längre dash.`,
  },
  {
    id: 'jump_spring', branch: 'jump', name: tr`Spänd fjäder`, maxLevel: 4, baseCostGold: 95, costGrowth: 2, at: [1, 0.62], needs: [['meta_jump', 1]], iconType: 'bounce',
    shortEffect: (lvl) => tr`Tryck i tid kastar dig ${lvl * 6} % högre`,
    desc: tr`Rena landningar och huvudstudsar ger mer höjd.`,
  },
  {
    id: 'jump_wall', branch: 'jump', name: tr`Väggspark`, maxLevel: 2, baseCostGold: 230, costGrowth: 2.4, at: [2, 0], needs: [['meta_air', 1], ['jump_spring', 1]], iconType: 'air',
    shortEffect: (lvl) => (lvl === 1 ? tr`Hoppa från väggen en gång i luften, även utan flow` : tr`Två väggsparkar i samma hopp`),
    desc: tr`Väggen blir ett steg till uppåt.`,
  },
  jumpTip('jm_double', -1, tr`Dubbelhoppet`, tr`Ett extra, lite lägre hopp i luften`, tr`En andra chans i varje hopp.`, 'jump'),
  jumpTip('jm_long', 0, tr`Längdhoppet`, tr`Hopp med fart bär 35 % längre åt sidan`, tr`Ta dig över hela schaktet i ett kliv.`, 'air'),
  jumpTip('jm_bounce', 1, tr`Studsfoten`, tr`Hoppa direkt när du landar: varje hopp i rad blir 5 % högre, upp till fyra`, tr`Hitta takten och håll den.`, 'bounce'),

  // ---------------------------------------------------------------- Rope
  {
    id: 'rope_long', branch: 'rope', name: tr`Längre lina`, maxLevel: 5, baseCostGold: 60, costGrowth: 1.8, at: [0, 0], needs: [], iconType: 'air',
    shortEffect: (lvl) => tr`+${lvl * 8} % räckvidd för linan`,
    desc: tr`Nå fästen som annars är för långt bort.`,
  },
  {
    id: 'rope_swing', branch: 'rope', name: tr`Känsla i släppet`, maxLevel: 4, baseCostGold: 105, costGrowth: 2, at: [1, -0.62], needs: [['rope_long', 1]], iconType: 'air',
    shortEffect: (lvl) => tr`${lvl * 10} % lättare att släppa linan perfekt`,
    desc: tr`Ett perfekt släpp ger mest fart och högst höjd.`,
  },
  {
    id: 'rope_fly', branch: 'rope', name: tr`Vingar av gelé`, maxLevel: 4, baseCostGold: 100, costGrowth: 2, at: [1, 0.62], needs: [['rope_long', 1]], iconType: 'air',
    shortEffect: (lvl) => tr`+${lvl * 15} % längre flykt efter ett släpp`,
    desc: tr`Lätt och snabb, en liten stund till.`,
  },
  {
    id: 'rope_reel', branch: 'rope', name: tr`Laddad vinsch`, maxLevel: 2, baseCostGold: 220, costGrowth: 2.4, at: [2, 0], needs: [['rope_swing', 1], ['rope_fly', 1]], iconType: 'air',
    shortEffect: (lvl) => tr`Ett perfekt släpp ger ${lvl * 12} plasma`,
    desc: tr`Svingen laddar vapnet.`,
  },
  ropeTip('rm_sling', -1, tr`Slungan`, tr`Varje släpp kastar dig 14 % snabbare`, tr`För den som vill flyga längst.`, 'air'),
  ropeTip('rm_hook', 0, tr`Kroken`, tr`Sikta på en fiende och kasta: linan drar dig till huvudet`, tr`Ingen är för långt bort för en stamp.`, 'stomp'),
  ropeTip('rm_twin', 1, tr`Dubbellinan`, tr`Kasta igen direkt efter ett släpp för 16 % mer fart. Linan håller längre`, tr`Sväng från fäste till fäste utan att röra marken.`, 'air'),

  // ---------------------------------------------------------------- Body
  {
    id: 'meta_hp', branch: 'body', name: tr`Cellvitalitet`, maxLevel: 8, baseCostGold: 50, costGrowth: 2, at: [0, 0], needs: [], iconType: 'hp',
    shortEffect: (lvl) => `+${lvl * HP.gene} max HP`,
    desc: tr`Tjockare membran som tål fler smällar.`,
  },
  {
    id: 'body_hard', branch: 'body', name: tr`Värmesköld`, maxLevel: 4, baseCostGold: 90, costGrowth: 2, at: [1, -0.62], needs: [['meta_hp', 1]], iconType: 'hp',
    shortEffect: (lvl) => tr`−${lvl * 12} % skada av lava, syra, spikar och laser`,
    desc: tr`Schaktet självt biter sämre.`,
  },
  {
    id: 'meta_chrome', branch: 'body', name: tr`Nervisolering`, maxLevel: 5, baseCostGold: 170, costGrowth: 2.2, at: [1, 0.62], needs: [['meta_hp', 1]], iconType: 'chrome',
    shortEffect: (lvl) => tr`+${lvl * 10} MW bio-tolerans hos ripperdoc`,
    desc: tr`Rum för tyngre implantat utan överhettning.`,
  },
  {
    id: 'meta_lives', branch: 'body', name: tr`Reservkärna`, maxLevel: 2, baseCostGold: 450, costGrowth: 3.8, at: [2, 0], needs: [['body_hard', 1], ['meta_chrome', 1]], iconType: 'life',
    shortEffect: (lvl) => (lvl === 1 ? tr`Starta varje dyk med en reservkärna som väcker dig med halv hälsa` : tr`Reservkärnan väcker dig med full hälsa`),
    desc: tr`Väcker dig på plats när HP tar slut. Du kan bara bära en.`,
  },
  bodyTip('bm_tough', -1, tr`Pansaret`, tr`−18 % skada från allt utom sågarna, men 5 % långsammare`, tr`Trögare, tyngre, segare.`, 'hp'),
  bodyTip('bm_heal', 0, tr`Läkeköttet`, tr`Fem sekunder utan smäll läker dig sakta, upp till 60 % hälsa`, tr`Göm dig, vänta, gå vidare.`, 'life'),
  bodyTip('bm_reflex', 1, tr`Reflexerna`, tr`Tiden saktar när ett skott är nära. Längre skydd efter en smäll`, tr`Se det komma innan det träffar.`, 'air'),

  // ---------------------------------------------------------------- Shots and stomps
  {
    id: 'meta_weapon', branch: 'shot', name: tr`Vapentrim`, maxLevel: 6, baseCostGold: 100, costGrowth: 2.25, at: [0, 0], needs: [], iconType: 'weapon',
    shortEffect: (lvl) => tr`+${lvl * 15} % skada, +${lvl * 8} % eldhastighet, +${lvl * 10} % plasma`,
    desc: tr`Alla vapen slår hårdare och skjuter snabbare.`,
  },
  {
    id: 'shot_crit', branch: 'shot', name: tr`Kritiskt öga`, maxLevel: 5, baseCostGold: 110, costGrowth: 2, at: [1, 0.62], needs: [['meta_weapon', 1]], iconType: 'weapon',
    shortEffect: (lvl) => tr`+${lvl * 4} % chans till kritisk träff`,
    desc: tr`En kritisk träff gör 65 % mer skada.`,
  },
  {
    id: 'meta_stompdash', branch: 'shot', name: tr`Tungt markslag`, maxLevel: 3, baseCostGold: 115, costGrowth: 3.2, at: [1, -0.62], needs: [['meta_weapon', 1]], iconType: 'stomp',
    shortEffect: (lvl) =>
      lvl === 1
        ? tr`Markslaget krossar spruckna golv och is`
        : lvl === 2
        ? tr`Krossar även tippgolv, +35 % skada och chockvåg`
        : tr`+65 % chockvåg, ingen plasmakostnad och bonuskristaller`,
    desc: tr`Slå ner så hårt att golven ger vika.`,
  },
  {
    id: 'shot_pierce', branch: 'shot', name: tr`Genomslag`, maxLevel: 2, baseCostGold: 270, costGrowth: 2.5, at: [2, 0], needs: [['meta_stompdash', 1], ['shot_crit', 1]], iconType: 'weapon',
    shortEffect: (lvl) => (lvl === 1 ? tr`Skotten går igenom en fiende` : tr`Skotten går igenom två fiender`),
    desc: tr`Varje fiende på vägen tar en femtedel av kraften.`,
  },
  shotTip('sm_heavy', -1, tr`Tunga skott`, tr`+45 % skada och mer rekyl, men 25 % långsammare eld`, tr`Få skott, stora hål.`, 'weapon'),
  shotTip('sm_fast', 0, tr`Snabbeld`, tr`45 % snabbare eld som drar mindre plasma, men 20 % mindre skada`, tr`Håll in och sluta aldrig.`, 'weapon'),
  shotTip('sm_bounce', 1, tr`Studsskott`, tr`Skotten studsar två gånger mellan väggar och fiender`, tr`Vinkeln gör jobbet.`, 'weapon'),

  // ---------------------------------------------------------------- Pockets
  {
    id: 'meta_gold', branch: 'pocket', name: tr`Guldnäsa`, maxLevel: 6, baseCostGold: 115, costGrowth: 2.25, at: [0, 0], needs: [], iconType: 'gold',
    shortEffect: (lvl) => tr`+${Math.round(lvl * GOLD.gene * 100)} % guld från allt i schaktet`,
    desc: tr`Mer guld ur allt du öppnar och besegrar.`,
  },
  {
    id: 'meta_magnet', branch: 'pocket', name: tr`Magnetmembran`, maxLevel: 5, baseCostGold: 70, costGrowth: 2.1, at: [1, -0.62], needs: [['meta_gold', 1]], iconType: 'gold',
    shortEffect: (lvl) => tr`+${lvl * 28} % magnetradie för allt byte`,
    desc: tr`Byte dras till dig från längre håll.`,
  },
  {
    id: 'meta_startkey', branch: 'pocket', name: tr`Mästardyrk`, maxLevel: 2, baseCostGold: 260, costGrowth: 3.2, at: [1, 0.62], needs: [['meta_gold', 1]], iconType: 'gold',
    shortEffect: (lvl) => tr`Starta varje dyk med ${lvl} ${lvl === 1 ? tr`gruvnyckel` : tr`gruvnycklar`}`,
    desc: tr`Börja dyket redo för första låsta kistan.`,
  },
  {
    id: 'pocket_luck', branch: 'pocket', name: tr`Turnisse`, maxLevel: 5, baseCostGold: 95, costGrowth: 1.9, at: [2, 0], needs: [['meta_magnet', 1], ['meta_startkey', 1]], iconType: 'gold',
    shortEffect: (lvl) => tr`${lvl * 6} % chans att en kista ger dubbelt guld`,
    desc: tr`Vissa slemklumpar har bara flyt.`,
  },
  pocketTip('pm_gems', -1, tr`Kristallögat`, tr`+40 % kristaller i dyket`, tr`Mer att handla för hos köpmannen.`, 'gold'),
  pocketTip('pm_chest', 0, tr`Nyckelnosen`, tr`Varannan träkista har en nyckel i sig`, tr`Fler låsta kistor går att öppna.`, 'gold'),
  pocketTip('pm_safe', 1, tr`Kassaskåpet`, tr`När du dör blir bara 10 % av guldet kvar i schaktet, inte 30 %`, tr`Fickor med dragkedja.`, 'gold'),

  // ---------------------------------------------------------------- The outer rings: two more in each branch, and one great branch
  { id: 'fall_head', branch: 'fall', name: tr`Fallskalle`, maxLevel: 1, baseCostGold: 300, costGrowth: 1, at: [4, -0.62], needs: [['fall_bag', 1], ['fall_soft', 3]], iconType: 'stomp', shortEffect: () => tr`Efter 20 meters fall slår du dubbelt så hårt tills du landar`, desc: tr`Fallande föremål har företräde.` },
  { id: 'fall_pillow', branch: 'fall', name: tr`Eget underlag`, maxLevel: 1, baseCostGold: 300, costGrowth: 1, at: [4, 0.62], needs: [['fall_bag', 1], ['fall_soft', 3]], iconType: 'fall', shortEffect: () => tr`Slem du har spillt dämpar nästa landning med 40 %`, desc: tr`Äntligen nytta av att droppa.` },
  { id: 'gr_fall', branch: 'fall', name: tr`Ingen botten`, great: true, maxLevel: 1, baseCostGold: 1400, costGrowth: 1, at: [5, 0], needs: [['fall_head', 1], ['fall_pillow', 1]], iconType: 'fall', shortEffect: () => tr`Fall skadar dig aldrig, men du har hälften så mycket hälsa`, desc: tr`Marken är bara en åsikt.` },
  { id: 'jump_dash', branch: 'jump', name: tr`Språngbräda`, maxLevel: 1, baseCostGold: 320, costGrowth: 1, at: [4, -0.62], needs: [['jump_wall', 1], ['meta_jump', 3]], iconType: 'bounce', shortEffect: () => tr`En studs på ett huvud laddar dashen direkt`, desc: tr`Tack för hjälpen, huvudet.` },
  { id: 'jump_hang', branch: 'jump', name: tr`Hängtid`, maxLevel: 1, baseCostGold: 320, costGrowth: 1, at: [4, 0.62], needs: [['jump_wall', 1], ['meta_jump', 3]], iconType: 'air', shortEffect: () => tr`På toppen av hoppet träffar du kritiskt dubbelt så ofta`, desc: tr`Där uppe är det tyst.` },
  { id: 'gr_jump', branch: 'jump', name: tr`Barfota`, great: true, maxLevel: 1, baseCostGold: 1400, costGrowth: 1, at: [5, 0], needs: [['jump_dash', 1], ['jump_hang', 1]], iconType: 'jump', shortEffect: () => tr`Alla hopp 12 % starkare och ett extra i luften, men du tar 10 % mer skada`, desc: tr`Inga skor, inga regler.` },
  { id: 'rope_wet', branch: 'rope', name: tr`Våt lina`, maxLevel: 1, baseCostGold: 290, costGrowth: 1, at: [4, -0.62], needs: [['rope_reel', 1], ['rope_long', 3]], iconType: 'stomp', shortEffect: () => tr`Fiender du svingar igenom tar skada`, desc: tr`Handduk ingår inte.` },
  { id: 'rope_free', branch: 'rope', name: tr`Ledig hand`, maxLevel: 1, baseCostGold: 290, costGrowth: 1, at: [4, 0.62], needs: [['rope_reel', 1], ['rope_long', 3]], iconType: 'weapon', shortEffect: () => tr`Skotten kostar ingen plasma de två första sekunderna i linan`, desc: tr`En hand räcker långt.` },
  { id: 'gr_rope', branch: 'rope', name: tr`Apan`, great: true, maxLevel: 1, baseCostGold: 1400, costGrowth: 1, at: [5, 0], needs: [['rope_wet', 1], ['rope_free', 1]], iconType: 'air', shortEffect: () => tr`Linan når 30 % längre och håller dubbelt så länge, men du är 12 % långsammare`, desc: tr`Golv är för andra.` },
  { id: 'body_soup', branch: 'body', name: tr`Tjock soppa`, maxLevel: 1, baseCostGold: 360, costGrowth: 1, at: [4, -0.62], needs: [['meta_lives', 1], ['meta_hp', 3]], iconType: 'life', shortEffect: () => tr`Hjärtan läker 50 % mer`, desc: tr`Skeden står rakt upp.` },
  { id: 'body_stub', branch: 'body', name: tr`Envis`, maxLevel: 1, baseCostGold: 360, costGrowth: 1, at: [4, 0.62], needs: [['meta_lives', 1], ['meta_hp', 3]], iconType: 'hp', shortEffect: () => tr`Under 20 HP tar du 15 % mindre skada`, desc: tr`Vägrar läsa brevet om att han är död.` },
  { id: 'gr_body', branch: 'body', name: tr`Skarvs mästerverk`, great: true, maxLevel: 1, baseCostGold: 1400, costGrowth: 1, at: [5, 0], needs: [['body_soup', 1], ['body_stub', 1]], iconType: 'chrome', shortEffect: () => tr`+60 MW bio-tolerans, men du tar 12 % mer skada`, desc: tr`Han har signerat det på insidan.` },
  { id: 'shot_echo', branch: 'shot', name: tr`Efterklang`, maxLevel: 1, baseCostGold: 340, costGrowth: 1, at: [4, -0.62], needs: [['shot_pierce', 1], ['meta_weapon', 3]], iconType: 'weapon', shortEffect: () => tr`Var femte träff kommer en gång till`, desc: tr`Den gillade det så mycket.` },
  { id: 'shot_refill', branch: 'shot', name: tr`Påfyllning`, maxLevel: 1, baseCostGold: 340, costGrowth: 1, at: [4, 0.62], needs: [['shot_pierce', 1], ['meta_weapon', 3]], iconType: 'weapon', shortEffect: () => tr`Varje död ger 5 plasma`, desc: tr`Panta gärna.` },
  { id: 'gr_shot', branch: 'shot', name: tr`En kula`, great: true, maxLevel: 1, baseCostGold: 1400, costGrowth: 1, at: [5, 0], needs: [['shot_echo', 1], ['shot_refill', 1]], iconType: 'weapon', shortEffect: () => tr`Skotten slår fyra gånger så hårt, men du skjuter tre gånger så långsamt`, desc: tr`Missa inte.` },
  { id: 'pocket_shop', branch: 'pocket', name: tr`Stammis`, maxLevel: 1, baseCostGold: 280, costGrowth: 1, at: [4, -0.62], needs: [['pocket_luck', 1], ['meta_gold', 3]], iconType: 'gold', shortEffect: () => tr`Butikerna i schaktet tar 15 % mindre`, desc: tr`Han kan ditt namn. Det är lite läskigt.` },
  { id: 'pocket_crate', branch: 'pocket', name: tr`Panta mera`, maxLevel: 1, baseCostGold: 280, costGrowth: 1, at: [4, 0.62], needs: [['pocket_luck', 1], ['meta_gold', 3]], iconType: 'gold', shortEffect: () => tr`Var tionde låda ger en skärva`, desc: tr`Skräp är bara guld med dåligt självförtroende.` },
  { id: 'gr_pocket', branch: 'pocket', name: tr`Girigbuk`, great: true, maxLevel: 1, baseCostGold: 1400, costGrowth: 1, at: [5, 0], needs: [['pocket_shop', 1], ['pocket_crate', 1]], iconType: 'gold', shortEffect: () => tr`Dubbelt guld, men dör du ligger allt kvar där nere tills du hämtar det`, desc: tr`Mitt. Mitt. Mitt.` },
];

export const upgradeById = (id: string): MetaUpgradeDef | undefined => META_UPGRADES.find((m) => m.id === id);
export const branchOf = (id: BranchId): BranchDef => BRANCHES.find((b) => b.id === id)!;
