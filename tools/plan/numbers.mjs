// Works out every ladder in docs/masterplan and checks that they hold together.
// Reads today's values straight from the game. Run: node tools/plan/numbers.mjs
import { readFileSync, writeFileSync } from 'node:fs';

const root = new URL('../../', import.meta.url);
const read = (f) => readFileSync(new URL(f, root), 'utf8');
const sv = (n, d = 0) => n.toLocaleString('sv-SE', { minimumFractionDigits: d, maximumFractionDigits: d }).replace(/\u00a0/g, ' ');
const table = (head, rows) => ['| ' + head.join(' | ') + ' |', '|' + head.map(() => '---').join('|') + '|', ...rows.map((r) => '| ' + r.join(' | ') + ' |')].join('\n');
const problems = [];
const must = (ok, text) => { if (!ok) problems.push(text); };

// ------------------------------------------------------------------ today, from the code
const gen = read('src/world/ChunkGenerator.ts');
const hpOf = (kind) => Number(gen.match(new RegExp(`${kind}: (\\d+),`))[1]);
const today = (d) => 1 + d * 0.00125 + (d / 1200) ** 1.4 * 0.28;
must(gen.includes('1 + depth * 0.00125 + Math.pow(depth / 1200, 1.4) * 0.28'), 'The enemy health formula has changed in the game.');
const bosses = [...read('src/world/Entities.ts').matchAll(/\{ depth: (\d+), +name: (?:tr`|')([^`']+)[`'], +hp: (\d+) \}/g)].map((m) => ({ depth: +m[1], name: m[2], hp: +m[3] }));
const houses = [...read('src/rpg/Settlement.ts').matchAll(/costs: \[(\d+), (\d+), (\d+)\]/g)].map((m) => m.slice(1).map(Number));
const genes = [...read('src/rpg/catalog/MetaUpgrades.ts').matchAll(/id: '(\w+)'.*?maxLevel: (\d+), baseCostGold: (\d+), costGrowth: ([\d.]+)/g)].map((m) => ({ id: m[1], max: +m[2], base: +m[3], growth: +m[4] }));
const tips = [...read('src/rpg/catalog/MetaUpgrades.ts').matchAll(/tip\('(\w+)', 3, \[\[.*?\]\], (\d+)\)/g)].map((m) => +m[2] * 3);
/** Genes that get fewer and bigger steps. */
const STEPS = { meta_jump: 4, meta_air: 4, jump_spring: 2, fall_far: 4, rope_long: 4, shot_crit: 3, pocket_luck: 3, meta_gold: 5 };
const geneSteps = [...genes.flatMap((g) => Array.from({ length: STEPS[g.id] ?? g.max }, (_, i) => Math.round((g.base * g.growth ** i) / 5) * 5)), ...tips.flatMap((t) => [t / 3, t / 3, t / 3])];
must(genes.length === 24 && tips.length === 6, `Found ${genes.length} genes and ${tips.length} tips.`);
const genePrice = geneSteps.reduce((a, b) => a + b, 0);
const level = (n) => houses.reduce((s, h) => s + h[n], 0);

// ------------------------------------------------------------------ the seven colours
const COLOURS = ['Vanlig, grå', 'Ovanlig, grön', 'Sällsynt, blå', 'Episk, lila', 'Legendarisk, gulorange', 'Mytisk, röd', 'Mytisk+'];
const STEP = 1.1;
const strength = (s) => STEP ** s;
const starGold = (s) => Math.round(10 * 1.28 ** s);
const starShards = (s) => Math.round(3 * 1.17 ** s);
const stepName = (s) => `${COLOURS[Math.floor(s / 3)].split(',')[0].toLowerCase()} ${'★'.repeat((s % 3) + 1)}`;
const colourRows = COLOURS.map((c, i) => [c, ...[0, 1, 2].map((k) => '× ' + sv(strength(i * 3 + k), 2)), sv([0, 1, 2].reduce((a, k) => a + (i * 3 + k ? starGold(i * 3 + k - 1) : 0), 0)) + ' guld']);

// ------------------------------------------------------------------ how strong the player is expected to be
// name, depth, star step of the weapon, genes, what a dive adds, dives, minutes per dive, minutes beside the dives
const CH = [
  ['K1', 'Klämman', 70, 0, 1, 1, 4, 1.5, 0],
  ['K2', 'Nyckeln till kliniken', 130, 1, 1.02, 1.05, 4, 1.5, 0],
  ['K3', 'Stygnen håller', 0, 1, 1.04, 1.05, 0, 0, 6],
  ['K4', 'Hammaren som slår', 300, 3, 1.08, 1.1, 5, 2, 0],
  ['K5', 'Borrväktaren', 350, 4, 1.1, 1.1, 5, 2.5, 0],
  ['K6', 'Malmbanan', 600, 5, 1.16, 1.15, 0, 0, 9],
  ['K7', 'Rösten i isen', 620, 5, 1.18, 1.18, 5, 3, 2],
  ['K8', 'Kryomatriarken', 800, 6, 1.22, 1.22, 6, 3.5, 0],
  ['K9', 'Ventilen', 1000, 7, 1.28, 1.26, 6, 4, 4],
  ['K10', 'Kvarnens gata', 1200, 8, 1.32, 1.3, 5, 4, 6],
  ['K11', 'Alkemistkolossen', 1350, 8, 1.36, 1.32, 7, 4.5, 0],
  ['K12', 'Den andra kapseln', 1500, 9, 1.42, 1.36, 4, 5, 0],
  ['K13', 'Nova lär sig gå', 200, 9, 1.44, 1.36, 0, 0, 14],
  ['K14', 'Vulkansmeden', 1950, 10, 1.52, 1.42, 8, 5.5, 0],
  ['K15', 'Det han är rädd för', 2050, 11, 1.56, 1.44, 5, 5.5, 0],
  ['K16', 'Prismaserafen', 2550, 11, 1.68, 1.5, 8, 6, 0],
  ['K17', 'Kärnkoden', 2650, 12, 1.72, 1.52, 4, 6, 4],
  ['K18', 'Sista natten', 0, 12, 1.74, 1.52, 0, 0, 10],
  ['K19', 'Maskinens hjärta', 3000, 13, 1.82, 1.56, 9, 7, 0],
  ['K20', 'Under kartan', 3350, 14, 1.92, 1.6, 6, 7, 0],
  ['K21', 'Någon nynnar', 3850, 15, 2.04, 1.64, 6, 7.5, 3],
  ['K22', 'Underskrifterna', 0, 15, 2.06, 1.64, 0, 0, 12],
  ['K23', 'Den elfte droppen', 4350, 16, 2.15, 1.7, 5, 8, 6],
  ['K24', 'Uppåt', 4350, 16, 2.15, 1.7, 0, 0, 14],
].map(([id, name, depth, step, gene, dive, dives, min, beside]) => ({ id, name, depth, step, gene, dive, dives, min, beside, power: strength(step) * gene * dive }));

const next = (d) => 1 + d * 0.0018 + (d / 1200) ** 1.9 * 0.72;
const BASE = 15 / 0.34;
const ttk = (hp, scale, power) => (hp * scale) / (BASE * power);
const fights = CH.filter((c) => c.depth >= 70 && !['K13', 'K24'].includes(c.id));
const hpRows = fights.map((c) => {
  const t = ttk(hpOf('crawler'), next(c.depth), c.power);
  must(t > 0.85 && t < 1.35, `${c.id}: a crawler takes ${t.toFixed(2)} s.`);
  return [`${c.id} ${c.name}`, sv(c.depth) + ' m', stepName(c.step), '× ' + sv(c.power, 1), '× ' + sv(today(c.depth), 1), '× ' + sv(next(c.depth), 1), sv(t, 1) + ' s', sv(ttk(hpOf('mech'), next(c.depth), c.power), 1) + ' s'];
});

const SECONDS = [45, 55, 60, 70, 75, 110];
const at = (d) => fights.find((c) => c.depth === d).power;
const bossRows = bosses.map((b, i) => {
  const hp = Math.round((BASE * at(b.depth) * 0.5 * SECONDS[i]) / 50) * 50;
  return [b.name, sv(b.depth) + ' m', sv(b.hp), sv(hp), SECONDS[i] + ' s'];
});
const best = strength(20) * 2.8 * 2.4;
let wall = 4000; while (next(wall) < best) wall += 50;

// ------------------------------------------------------------------ hours and gold
const home = 1.5;
let minutes = 20, gold = 0, dives = 0;
/** Measured with npm run balance: about a third of a coin per metre, and a normal dive gets two thirds of the way. */
const perDive = (depth) => 0.33 * 0.65 * depth;
const actEnd = { K6: 'Akt 1', K11: 'Akt 2', K19: 'Akt 3', K22: 'Akt 4', K24: 'Akt 5' };
let lastMin = 0, lastGold = 0, cart = 0;
const actRows = [['Akt 0', '20 min', '–', '40', 'lär dig fem rörelser, bygger Genlabbet']];
const about = { 'Akt 1': 'kliniken, smedjan, första bossen, vagnen', 'Akt 2': 'masten, raffinaderiet, två bossar', 'Akt 3': 'kapslarna, valvet, tre bossar', 'Akt 4': 'två rep, sången, underskrifterna', 'Akt 5': 'Mor, Elva, vägen upp' };
lastMin = 20;
CH.forEach((c) => {
  if (c.id === 'K6') cart = minutes;
  minutes += c.dives * (c.min + home) + c.beside; dives += c.dives; gold += c.dives * perDive(c.depth);
  const act = actEnd[c.id];
  if (act) { actRows.push([act, sv((minutes - lastMin) / 60, 1) + ' h', sv(dives - (actRows.at(-1).sum ?? 0)), sv(Math.round((gold - lastGold) / 50) * 50), about[act]]); actRows.at(-1).sum = dives; lastMin = minutes; lastGold = gold; }
});
minutes += 6;
must(cart > 60 && cart < 120, `The cart comes after ${cart} minutes.`);
const weapon = Array.from({ length: 17 }, (_, s) => starGold(s)).reduce((a, b) => a + b, 0);
const chrome = Math.round(weapon * 0.4);
const starSteps = Array.from({ length: 16 }, (_, k) => starGold(k + 1));
const steps = [...houses.flat(), ...geneSteps, ...starSteps, ...Array.from({ length: 5 }, () => starSteps.map((g) => Math.round(g * 0.4))).flat()].sort((a, b) => a - b);
const sinks = [
  ['Husen, nivå 1 (måste byggas i berättelsen)', level(0)],
  ['Husen, nivå 2', level(1)],
  ['Husen, nivå 3', level(2)],
  ['Hela skillträdet i Genlabbet', genePrice],
  ['Ett vapen från grå ★ till röd ★★★', weapon],
  ['Fem krom från grå ★ till röd ★★★', chrome * 5],
];
const all = sinks.reduce((s, r) => s + r[1], 0);
must(gold / all > 0.35 && gold / all < 0.75, `The story pays ${(100 * gold / all).toFixed(0)} % of everything there is to buy.`);
let purse = gold, bought = 0;
for (const price of steps) { if (price > purse) break; purse -= price; bought++; }

// ------------------------------------------------------------------ luck, and how long bad luck can last
const luck = (p0, add, sure) => { let left = 1, mean = 0; for (let n = 1; n <= sure; n++) { const p = n === sure ? 1 : Math.min(1, p0 + add * (n - 1)); mean += n * left * p; left *= 1 - p; } return mean; };
const CHESTS = [['Matlåda', 0.04, 0.02, 20], ['Verktygslåda', 0.08, 0.03, 15], ['Kassaskåp', 0.14, 0.04, 10], ['Urverkskista', 0.25, 0.06, 7], ['Hjärtkista (boss)', 1, 0, 1]];
const luckRows = CHESTS.map(([n, p, a, s]) => [n, sv(p * 100) + ' %', a ? `+${sv(a * 100)} % för varje kista utan` : '–', s === 1 ? 'alltid' : `senast kista nr ${s}`, s === 1 ? '1' : 'i snitt var ' + sv(luck(p, a, s), 1) + ':e']);

// ------------------------------------------------------------------ everything that feels too small today
const SMALL = [
  ['Fjädersenor', '+7 % hopphöjd, 6 steg', 0.07 * 6, 0.11, 4, '+11 % hopphöjd'],
  ['Aerogel-reflexer', '+6 % fart, 6 steg', 0.06 * 6, 0.10, 4, '+10 % fart och +18 % styrning'],
  ['Spänd fjäder', '+6 % kast, 4 steg', 0.06 * 4, 0.12, 2, '+12 % kast'],
  ['Tjockare sula', '+8 % fallhöjd, 5 steg', 0.08 * 5, 0.10, 4, '+10 % fallhöjd'],
  ['Längre lina', '+8 % räckvidd, 5 steg', 0.08 * 5, 0.10, 4, '+10 % räckvidd'],
  ['Kritiskt öga', '+4 % chans, 5 steg', 0.04 * 5, 0.07, 3, '+7 % chans, var 14:e skott'],
  ['Turnisse', '+6 % chans, 5 steg', 0.06 * 5, 0.10, 3, '+10 % chans, var tionde kista'],
  ['Guldnäsa', '+8 % guld, 6 steg', 0.08 * 6, 0.10, 5, '+10 % guld'],
];
const smallRows = SMALL.map(([n, was, sum, per, steps, now]) => { must(per * steps >= sum - 0.011, `${n} loses in total.`); return [n, was, `${now}, ${steps} steg`]; });

// ------------------------------------------------------------------ voices
let voice = '';
try {
  const lines = JSON.parse(read('docs/masterplan/repliker.json'));
  const said = lines.filter((l) => !['hr', 'text'].includes(l.who));
  const chars = (k) => said.reduce((s, l) => s + l[k].length, 0);
  voice = `Manuset har **${lines.length} nya repliker**, varav ${said.length} ska läsas in. Det är ${sv(chars('sv'))} tecken på svenska och ${sv(chars('en'))} på engelska, ungefär **${sv(Math.round((chars('sv') + chars('en')) / 2 / 500) * 500)} krediter** i ElevenLabs för båda språken. Personalavdelningen och skyltarna är bara text och kostar inget.`;
} catch { problems.push('docs/masterplan/repliker.json is missing.'); }

const LADDER = [
  ['Hopphöjd', [54, 63, 72, 82, 93], (v) => sv(v / 26, 1) + ' m'],
  ['Fart', [230, 259, 288, 322, 360], (v) => String(v)],
  ['Repets längd', [240, 288, 340, 390, 440], (v) => sv(v / 26, 0) + ' m'],
  ['Dash', [67, 75, 84, 94, 105], (v) => sv(v / 26, 1) + ' m'],
];
const ladderRows = LADDER.map(([n, v, f]) => { v.forEach((x, i) => i && must(x / v[i - 1] >= 1.1, `${n} step ${i + 1} is below 10 %.`)); return [n, ...v.map(f), '+' + sv((v[4] / v[0] - 1) * 100) + ' %']; });

const out = `# Siffrorna

![Raffinaderiet](../../src/assets/art/scenes/room-refinery.webp)

Den här filen räknas fram av ett skript som läser dagens värden direkt ur spelets kod och sedan kontrollerar att hela planen går ihop. Ändrar vi en trappa kör vi om skriptet, så syns det direkt om något annat går sönder.

\`\`\`bash
node tools/plan/numbers.mjs
\`\`\`

## Det viktigaste vi vet redan

Jag har låtit datorspelare spela dagens spel i 540 dyk. Tre saker sticker ut, och hela planen är byggd runt dem.

1. **Nybörjare dör efter 12–33 sekunder.** Oftast på en landning: den tar mellan fyra och tio dyk av tio. Därför är Landning det första man lär sig hemma, och därför är det där hjälpen i slowmotion kommer först.
2. **Efter 30 dyk når den duktiga 1 600 meter i ett vanligt dyk. Den nya når 250.** Därför får man öva utan att förlora något, och därför finns det alltid något att göra som inte kräver att man kommer djupare.
3. **Husen och skillträdet räcker långt.** Efter 30 dyk har den duktiga spelaren köpt mindre än hälften av allt. Det är bra. Men stegen är för små för att märkas, och det ändrar vi.

## Tio procent är minsta steget

Allt man köper, hittar eller smider ska antingen ge **minst 10 %** eller **en helt ny funktion**. Undantaget är gåvan i tanken när man dör, för den är gratis. Den får vara liten, men var femte gång gör den något nytt.

Åtta saker i dagens skillträd är för små. Så här blir de. Ingen förlorar något på bytet.

${table(['Uppgradering', 'I dag', 'Blir'], smallRows)}

## Rörelserna

${table(['', 'I', 'II', 'III', 'IV', 'V', 'Från först till sist'], ladderRows)}

## Färgerna

Varje färg har tre stjärnor och varje stjärna är 10 % starkare än den förra. **Från första till sista steget blir en sak ${sv(strength(20), 1)} gånger så stark.**

${table(['Färg', '★', '★★', '★★★', 'Kostar att gå igenom'], colourRows)}

## Fienderna följer med

I dag växer fienderna långsammare än du kommer att göra i den nya planen. Då skulle botten av gruvan bli lättare än toppen. Så här ser den nya kurvan ut om man bygger ungefär som berättelsen föreslår. **En vanlig krypare tar alltid runt en sekund att fälla.** Bygger man bättre går det fortare, bygger man slarvigt tar det dubbelt så lång tid.

${table(['Kapitel', 'Djup', 'Ditt vapen', 'Din styrka', 'Fiendens liv i dag', 'Fiendens liv sen', 'Krypare', 'Stor robot'], hpRows)}

Med allt på max, mytisk+ och hela skillträdet, räcker styrkan till ungefär **${sv(Math.round(wall / 500) * 500)} meter**. Efter det är det skicklighet och inget annat.

Djupjakten och Dagens schakt behåller dagens värden. De är tävlingar, och gamla resultat ska fortsätta att gälla.

## Bossarna

${table(['Boss', 'Djup', 'Liv i dag', 'Liv sen', 'Ska ta ungefär'], bossRows)}

Tiderna gäller den som bara skjuter. Den som använder fällorna i rummet ska klara det på halva tiden.

## Hur långt spelet blir

Det här är mål, inte löften. De mäts med datorspelarna när varje akt är byggd.

${table(['', 'Tid', 'Dyk', 'Guld in', 'Vad som händer'], actRows.map((r) => r.slice(0, 5)))}

Tillsammans ungefär **${sv(Math.round(minutes / 60))} timmar och ${sv(dives)} dyk** för den som följer berättelsen. Vagnen kommer efter ungefär ${sv(Math.round(cart / 5) * 5)} minuter. Sidouppdragen och Bottenlös är minst lika mycket till.

## Vad allt kostar

${table(['', 'Guld'], sinks.map(([n, v]) => [n, sv(v)]))}

Det blir ${sv(Math.round(all / 1000) * 1000)} guld. Berättelsen ger ungefär ${sv(Math.round(gold / 1000) * 1000)}. Tar man det billigaste först räcker det till **${sv(bought)} av ${sv(steps.length)} steg**. De sista stegen i varje gren är dyra med flit, för de är till för den som stannar kvar efter slutet.

## Tur och otur

Så ofta ger en kista den bästa färgen som går att få just nu. Otur kan aldrig pågå för länge, och räknaren syns i spelet.

${table(['Kista', 'Chans', 'Blir bättre', 'Garanti', 'Så ofta blir det'], luckRows)}

En av 125 kistor ger en färg **över** taket. Då låter det annorlunda.

## Tak, så att spelet inte går sönder

| Vad | Högst |
|---|---|
| Hopphöjd | 7,3 m |
| Fart i sidled | 520 |
| Tid mellan skott | 0,09 s |
| Kritisk chans | 75 % |
| Skydd mot skada | 60 % |
| Andel av tiden i slowmotion | 35 % |
| Saker som lever samtidigt | 60 skott, 22 ljud, 16 ljus, 1 200 droppar |

## Rösterna

${voice}
`;
writeFileSync(new URL('docs/masterplan/08-siffror.md', root), out);
if (problems.length) { console.error(problems.join('\n')); process.exitCode = 1; }
console.log(`${bought}/${steps.length} steps, ${Math.round(minutes)} min, ${dives} dives, cart after ${Math.round(cart)} min, gold ${Math.round(gold)} of ${all}, wall at ${wall} m`);
