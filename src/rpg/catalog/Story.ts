import type { Beat } from '../../game/side/Beats';
import type { BuildingId } from '../Settlement';

/**
 * The story: Overseer-9 tore half of Randen down into the shaft. Vex brings the people home one by one,
 * from behind doors further and further down, and each of them gets a house going again.
 */
export type Speaker = 'kaelen' | 'ripper' | 'smith' | 'radio' | 'engineer' | 'nova' | 'overseer' | 'vex';

export interface Person {
  name: string;
  role: string;
  /** Portrait in `assets/art/cards`. Vex is painted live. */
  face: string;
  color: string;
}

export const PEOPLE: Record<Speaker, Person> = {
  kaelen: { name: 'Dr Kaelen', role: 'Odlar fram dig', face: 'npc_kaelen', color: '#3df2a0' },
  ripper: { name: 'Skarv', role: 'Ripperdoc', face: 'npc_ripper', color: '#5fd9f5' },
  smith: { name: 'Rost', role: 'Smed', face: 'npc_smith', color: '#ff9a4a' },
  radio: { name: 'Sprak', role: 'Radist', face: 'npc_radio', color: '#ffcb52' },
  engineer: { name: 'Lut', role: 'Ingenjör', face: 'npc_engineer', color: '#b6e04a' },
  nova: { name: 'Nova', role: 'Din syster', face: 'npc_nova', color: '#c79bff' },
  overseer: { name: 'Overseer-9', role: 'Gruvans maskin', face: 'npc_overseer', color: '#ff5a5a' },
  vex: { name: 'Vex', role: '', face: '', color: '#3df2a0' },
};

export type Line = readonly [Speaker, string];

export interface StoryStep {
  id: string;
  title: string;
  /** What to do, short enough for the HUD. */
  goal: string;
  /** Metres where the door turns up for the first time. */
  depth: number;
  /** The sign over the door. Without one the step is a boss. */
  door?: { name: string; item: string; beats: readonly Beat[] };
  /** Who waits at the end of the tunnel. */
  who?: Speaker;
  /** The house that can be built when it is done. */
  house?: BuildingId;
  gold: number;
  shards: number;
  /** Said on the spot. */
  found: readonly Line[];
  /** Said at home, the next time Vex is there: who is back, and what has to be built. */
  home: readonly Line[];
  /** Said once the house stands: what is new in the crate, and where the next one is. */
  built?: readonly Line[];
}

export const INTRO: readonly Line[] = [
  ['kaelen', 'Där är du ju. Hel också, nästan. Välkommen till Randen, Vex.'],
  ['kaelen', 'Eller det som är kvar. När Overseer-9 väckte sågarna drog han ner halva byn i schaktet. Mina vänner är kvar där nere.'],
  ['vex', 'Då hämtar vi dem.'],
  ['kaelen', 'Spricker du odlar jag fram dig i tanken igen. Varje gång kan vi bygga något nytt och göra dig lite starkare.'],
  ['kaelen', 'Hinnan håller för ett misstag. Nästa tar dig. Hitta ett hjärta, så läker den.'],
  ['kaelen', 'Börja med Skarv där borta. Nyckeln till kliniken ligger bakom en dörr i schaktets vägg, kring 130 meter.'],
];

export const STORY: readonly StoryStep[] = [
  {
    id: 'key',
    title: 'Nyckeln till kliniken',
    goal: 'Hitta Skarvs nyckel i Gamla transporten',
    depth: 130,
    door: { name: 'Gamla transporten', item: 'st_key', beats: ['stones', 'saws', 'swing', 'nest'] },
    house: 'clinic',
    gold: 20,
    shards: 14,
    found: [
      ['vex', 'En nyckel med ett öga i. Den stirrar på mig.'],
      ['kaelen', 'Skarvs nyckel! Lägg den i rörposten, så är den uppe före dig.'],
    ],
    home: [
      ['ripper', 'Du hittade den. Och tappade en arm på vägen, ser jag. Har du haft armar?'],
      ['ripper', 'Kliniken har stått mörk länge. Bygg upp den, så får du veta vad jag hörde genom väggen.'],
    ],
    built: [
      ['ripper', 'Ljus! Nu opererar jag in saker som inget slem har burit förut. Hitta en ritning i en cyberkista, så syr jag.'],
      ['ripper', 'Mina stygn ligger i lådan vid schaktet. Ta med dem, så håller du ihop lite längre.'],
      ['ripper', 'Smeden Rost borde stå här bredvid. Sist jag hörde hammaren kom ljudet från Hammarorten, kring 300 meter.'],
    ],
  },
  {
    id: 'smith',
    title: 'Hammaren som slår',
    goal: 'Hitta smeden Rost i Hammarorten',
    depth: 300,
    door: { name: 'Hammarorten', item: 'st_hammer', beats: ['saws', 'pillars', 'spikes', 'stones', 'swing'] },
    who: 'smith',
    house: 'forge',
    gold: 30,
    shards: 14,
    found: [
      ['smith', 'Stå still! … Jaha. En klump. Jag väntade mig en räddningspatrull.'],
      ['vex', 'Jag är patrullen.'],
      ['smith', 'Ha! Jag har slagit på den här väggen i elva dagar. Ta hammaren, så tar jag rörposten efter.'],
    ],
    home: [
      ['smith', 'Luft! Och ässjan står kvar, kall som en tumme.'],
      ['smith', 'Bygg upp smedjan, så får du vapen som känns i golvet. Och så ska jag berätta om radion.'],
    ],
    built: [
      ['smith', 'Hör du? Så låter en by som lever.'],
      ['smith', 'Slipstenen i lådan är till dig. Ta med den ner, så biter skotten bättre.'],
      ['smith', 'Radion är död, hörde jag. Sprak satt i masten när den föll. Leta i isen vid Frostantennen, 620 meter.'],
    ],
  },
  {
    id: 'radio',
    title: 'Rösten i isen',
    goal: 'Hitta radisten Sprak vid Frostantennen',
    depth: 620,
    door: { name: 'Frostantennen', item: 'st_crystal', beats: ['stones', 'pendulums', 'pool', 'balloons', 'chasm'] },
    who: 'radio',
    house: 'mast',
    gold: 45,
    shards: 18,
    found: [
      ['radio', 'Hallå, hallå, hör någon … åh. Du är på riktigt. Jag har pratat med mig själv i en vecka. Jag är inte ens rolig.'],
      ['vex', 'Du var rolig nu.'],
      ['radio', 'Ta kristallen! Med den i masten hör jag hela schaktet. Även honom.'],
    ],
    home: [
      ['radio', 'Riktig luft. Den smakar grus. Jag älskar det.'],
      ['radio', 'Masten ligger på sidan. Res den, så sätter jag i kristallen och lyssnar efter de andra.'],
      ['smith', 'Du slipper börja från toppen. Hissen vid schaktet går igen, ner till där du sist hittade någon. Den eldar med guld.'],
    ],
    built: [
      ['radio', 'Masten lever! Lyssna … Overseer-9 räknar ner, Vex. Sågarna når Randen om tolv dagar.'],
      ['radio', 'Och jag fick in en röst till. Någon nynnar i Syraverket, vid 1 000 meter. Det är Lut. Lut nynnar jämt.'],
      ['radio', 'Min gamla hörlur ligger i lådan. Med den hör du vad fienden tänker göra. Nästan.'],
    ],
  },
  {
    id: 'engineer',
    title: 'Ventilen',
    goal: 'Hitta ingenjören Lut i Syraverket',
    depth: 1000,
    door: { name: 'Syraverket', item: 'st_valve', beats: ['pillars', 'chasm', 'lift', 'pendulums', 'seesaw', 'spikes'] },
    who: 'engineer',
    house: 'refinery',
    gold: 70,
    shards: 24,
    found: [
      ['engineer', 'Akta golvet, det äter skor. Du har inga skor. Bra.'],
      ['engineer', 'Jag har hållit emot ventilen i tre dygn, så att syran inte skulle nå byn. Nu tar du ratten. Jag behöver sitta ner.'],
    ],
    home: [
      ['engineer', 'Randen. Jag trodde att jag hade drömt den.'],
      ['engineer', 'Bygg upp raffinaderiet, så håller jag syran nere. Sen måste jag berätta vad jag såg.'],
      ['vex', 'Vad såg du?'],
      ['engineer', 'Bygg först. Man ska sitta ner när man hör det.'],
    ],
    built: [
      ['engineer', 'Det går igen. Varje gram du tar med dig upp blir mer värt, och vaskpannan i lådan är din.'],
      ['engineer', 'Jag såg en kapsel där nere. Lila. Något litet sov i den. De förde den till Klonkammaren, 1 500 meter.'],
      ['engineer', 'Den såg ut som du.'],
      ['vex', '… Som jag?'],
    ],
  },
  {
    id: 'nova',
    title: 'Den andra kapseln',
    goal: 'Hitta kapseln i Klonkammaren',
    depth: 1500,
    door: { name: 'Klonkammaren', item: 'st_pod', beats: ['saws', 'chasm', 'pendulums', 'balloons', 'lift', 'pillars', 'swing'] },
    who: 'nova',
    house: 'pods',
    gold: 110,
    shards: 32,
    found: [
      ['nova', 'Är du jag?'],
      ['vex', 'Nej. Jag är Vex.'],
      ['nova', 'Då vill jag vara Nova. Jag har väntat på att någon skulle heta något.'],
      ['kaelen', 'De sa att det bara fanns en kapsel. Vex … det är din syster. Ta med henne hem.'],
    ],
    home: [
      ['nova', 'Det är så ljust här uppe! Får jag bo här?'],
      ['kaelen', 'Hon behöver en kapsel att växa i, och Klonkapslarna är krossade. Bygg upp dem, Vex.'],
    ],
    built: [
      ['nova', 'Jag fick den största! Och jag kan följa med dig ner nu. En liten bit. Säg ja.'],
      ['vex', 'Ja.'],
      ['nova', 'Jag minns saker om honom. Overseer. Han är rädd för sigillet i Kristallkryptan, 2 050 meter. Han låste in det själv.'],
    ],
  },
  {
    id: 'seal',
    title: 'Det han är rädd för',
    goal: 'Hämta sigillet i Kristallkryptan',
    depth: 2050,
    door: { name: 'Kristallkryptan', item: 'st_seal', beats: ['stones', 'pendulums', 'chasm', 'seesaw', 'lift', 'spikes', 'balloons'] },
    house: 'vault',
    gold: 160,
    shards: 40,
    found: [
      ['overseer', 'Objekt Vex-01. Lägg tillbaka det där.'],
      ['vex', 'Nej.'],
      ['overseer', 'Ni bygger hus på kanten av ett hål. Jag sparar er besväret att falla.'],
    ],
    home: [
      ['kaelen', 'Sigillet! Det passar i valvets dörr. Men dörren är allt som står kvar av valvet.'],
      ['kaelen', 'Bygg upp det runt dörren. Det han låste in ligger under tre meter sten.'],
    ],
    built: [
      ['kaelen', 'En karta. Till Kärnarkivet, 2 650 meter ner, där han gömmer sin egen kod.'],
      ['kaelen', 'Kristallerna som låg bredvid är dina. Jag har fyllt en pung i lådan.'],
      ['kaelen', 'Med koden kan du stänga av honom. Utan den bygger han bara en ny kropp.'],
    ],
  },
  {
    id: 'code',
    title: 'Kärnkoden',
    goal: 'Hämta koden i Kärnarkivet',
    depth: 2650,
    door: { name: 'Kärnarkivet', item: 'st_code', beats: ['saws', 'chasm', 'pillars', 'pendulums', 'lift', 'balloons', 'seesaw', 'spikes'] },
    gold: 220,
    shards: 50,
    found: [
      ['overseer', 'Den koden är jag. Förstår du det? Du håller i mig.'],
      ['vex', 'Du är lättare än jag trodde.'],
      ['overseer', 'Kom då. 3 000 meter. Ta med dig allt du har. Det räcker inte.'],
    ],
    home: [
      ['radio', 'Han har slutat räkna ner. Han väntar på dig.'],
      ['smith', 'Då slår du först. Jag har hållit ässjan varm hela natten.'],
      ['nova', 'Kom hem sen. Lova det.'],
      ['vex', 'Jag lovar.'],
    ],
  },
  {
    id: 'overseer',
    title: 'Maskinens hjärta',
    goal: 'Besegra Overseer-9 på 3 000 meter',
    depth: 3000,
    gold: 500,
    shards: 80,
    found: [
      ['overseer', 'Fel. Fel. Jag skulle hålla ihop gruvan. Jag höll … bara … uppe … taket.'],
      ['vex', 'Du kan släppa nu.'],
      ['kaelen', 'Sågarna står still. Vex, hör du? Det är alldeles tyst.'],
      ['nova', 'Jag hör det. Det är fint.'],
    ],
    home: [
      ['kaelen', 'Randen står kvar, och alla är hemma. Jag har inget mer att be dig om.'],
      ['radio', 'Eh. Jag har. Sågarna gick igång igen i morse. Signalen kommer från en plats under Overseer-9. Långt under.'],
      ['kaelen', 'Hur långt?'],
      ['radio', 'Kartan tar slut före.'],
    ],
  },
];

/** Overseer-9 has fallen, but the code that would switch it off is still down there. */
export const NOT_YET: readonly Line[] = [
  ['overseer', 'Du slog sönder kroppen. Koden finns kvar, och jag bygger redan en ny.'],
  ['kaelen', 'Kom hem, Vex. Vi behöver kärnkoden. Annars gör vi om det här för alltid.'],
];

/** Something to say when there is nothing new. `from` and `to` are steps done. */
export interface Chat {
  who: Speaker;
  from: number;
  to?: number;
  text: string;
}

export const CHATS: readonly Chat[] = [
  { who: 'kaelen', from: 0, text: 'Guldet du hittar kan jag göra till muskler. Kom in i genlabbet.' },
  { who: 'kaelen', from: 0, to: 3, text: 'En dörr i väggen med en gyllene skylt är alltid värd en omväg.' },
  { who: 'kaelen', from: 0, text: 'Tryck hopp precis när du tar mark, så rullar du ut fallet. Annars blir du en fläck.' },
  { who: 'kaelen', from: 1, text: 'Jag sparar alltid en klick av dig. Den bor i ett sylttburk. Säg inget till Skarv.' },
  { who: 'kaelen', from: 4, text: 'Jag räknade fel på dig. Du skulle bli ett vapen. Du blev en granne.' },
  { who: 'kaelen', from: 5, text: 'Två av er. Jag borde ha letat bättre.' },
  { who: 'kaelen', from: 8, text: 'Under kartan, Vex. Ingen har någonsin varit där. Packa lätt.' },

  { who: 'ripper', from: 0, to: 0, text: 'Min klinik. Min stol. Mina knivar. Allt på fel sida om dörren. Nyckeln ligger på 130 meter, och titta inte på mig så.' },
  { who: 'ripper', from: 0, to: 0, text: 'Jag har opererat i mörker, i vatten och en gång i en hiss. Men jag kan inte operera utan nyckel.' },
  { who: 'ripper', from: 1, text: 'Tyngre krom drar mer ström. Går du över gränsen kortsluter du, och jag tar inte tillbaka delarna.' },
  { who: 'ripper', from: 1, text: 'Cyberkistorna har ritningarna. Ta med en, så bygger jag resten.' },
  { who: 'ripper', from: 3, text: 'Du läker medan jag syr. Det är oförskämt, faktiskt.' },

  { who: 'smith', from: 2, text: 'Ett bra vapen är tungt, högt och ditt. Pistolen är ditt i alla fall.' },
  { who: 'smith', from: 2, text: 'Skjut neråt så lyfter rekylen dig. Det är inte fusk, det är smide.' },
  { who: 'smith', from: 4, text: 'Lut nynnar i takt med hammaren nu. Säg inte att jag gillar det.' },

  { who: 'radio', from: 3, text: 'Overseer-9 pratar i sömnen. Mest siffror. Ibland ditt namn.' },
  { who: 'radio', from: 3, text: 'När du svingar hör jag det i hela masten. Släpp på väg uppåt, så flyger du längre.' },
  { who: 'radio', from: 5, text: 'Nova sjunger med i bruset. Det låter bättre än bruset.' },

  { who: 'engineer', from: 4, text: 'Syra, lava, spikar. Allt i gruvan vill samma sak. Titta efter vad som glöder, och var någon annanstans.' },
  { who: 'engineer', from: 4, text: 'Guld är bara tålamod som har stelnat.' },

  { who: 'nova', from: 5, text: 'Kaelen säger att jag är fem dagar gammal. Du är nio. Du är jättegammal.' },
  { who: 'nova', from: 5, text: 'Jag provade att dyka. En meter. Det var högt!' },
  { who: 'nova', from: 8, text: 'Du lovade att komma hem, och du kom hem.' },
];

/** What Kaelen says when Vex wakes up in the tank again, by what ended the dive. The first that fits is used. */
export const WAKE: readonly { by: RegExp; texts: readonly string[] }[] = [
  { by: /såg/i, texts: ['Sågarna igen. Titta uppåt ibland, de är inte blyga.', 'Taket vann. Håll dig under det nästa gång, det är hela tricket.'] },
  { by: /kugg/i, texts: ['Kugghjul vänder alltid på samma ställe. Räkna till två och hoppa sen.', 'Du blev kuggad. Förlåt. Jag har väntat på att få säga det.'] },
  { by: /lava/i, texts: ['Lava. Jag hittade bara halva dig, och den halvan var kokt.'] },
  { by: /syra|gift/i, texts: ['Syran gillade dig. Jag fick sila fram dig.'] },
  { by: /spik|tagg/i, texts: ['Hål på nio ställen. Du såg ut som en ost.'] },
  { by: /fall|krasch/i, texts: ['Det var inte fallet. Det var att du glömde rulla.', 'Rep, studs eller ett hopp precis vid marken. Välj ett av dem nästa gång.'] },
  { by: /./, texts: ['Vakna, Vex. Du är hel igen, och lite klokare hoppas jag.', 'Tillbaka i tanken. Du kom en bit. Nästa gång kommer du längre.', 'God morgon. Ja, det gjorde ont. Nej, det syns inte.'] },
];
