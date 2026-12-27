# Siffrorna

![Raffinaderiet](../../src/assets/art/scenes/room-refinery.webp)

Den här filen räknas fram av ett skript som läser dagens värden direkt ur spelets kod och sedan kontrollerar att hela planen går ihop. Ändrar vi en trappa kör vi om skriptet, så syns det direkt om något annat går sönder.

```bash
node tools/plan/numbers.mjs
```

## Det viktigaste vi vet redan

Jag har låtit datorspelare spela dagens spel i 540 dyk. Tre saker sticker ut, och hela planen är byggd runt dem.

1. **Nybörjare dör efter 12–33 sekunder.** Oftast på en landning: den tar mellan fyra och tio dyk av tio. Därför är Landning det första man lär sig hemma, och därför är det där hjälpen i slowmotion kommer först.
2. **Efter 30 dyk når den duktiga 1 600 meter i ett vanligt dyk. Den nya når 250.** Därför får man öva utan att förlora något, och därför finns det alltid något att göra som inte kräver att man kommer djupare.
3. **Husen och skillträdet räcker långt.** Efter 30 dyk har den duktiga spelaren köpt mindre än hälften av allt. Det är bra. Men stegen är för små för att märkas, och det ändrar vi.

## Tio procent är minsta steget

Allt man köper, hittar eller smider ska antingen ge **minst 10 %** eller **en helt ny funktion**. Undantaget är gåvan i tanken när man dör, för den är gratis. Den får vara liten, men var femte gång gör den något nytt.

Åtta saker i dagens skillträd är för små. Så här blir de. Ingen förlorar något på bytet.

| Uppgradering | I dag | Blir |
|---|---|---|
| Fjädersenor | +7 % hopphöjd, 6 steg | +11 % hopphöjd, 4 steg |
| Aerogel-reflexer | +6 % fart, 6 steg | +10 % fart och +18 % styrning, 4 steg |
| Spänd fjäder | +6 % kast, 4 steg | +12 % kast, 2 steg |
| Tjockare sula | +8 % fallhöjd, 5 steg | +10 % fallhöjd, 4 steg |
| Längre lina | +8 % räckvidd, 5 steg | +10 % räckvidd, 4 steg |
| Kritiskt öga | +4 % chans, 5 steg | +7 % chans, var 14:e skott, 3 steg |
| Turnisse | +6 % chans, 5 steg | +10 % chans, var tionde kista, 3 steg |
| Guldnäsa | +8 % guld, 6 steg | +10 % guld, 5 steg |

## Rörelserna

|  | I | II | III | IV | V | Från först till sist |
|---|---|---|---|---|---|---|
| Hopphöjd | 2,1 m | 2,4 m | 2,8 m | 3,2 m | 3,6 m | +72 % |
| Fart | 230 | 259 | 288 | 322 | 360 | +57 % |
| Repets längd | 9 m | 11 m | 13 m | 15 m | 17 m | +83 % |
| Dash | 2,6 m | 2,9 m | 3,2 m | 3,6 m | 4,0 m | +57 % |

## Färgerna

Varje färg har tre stjärnor och varje stjärna är 10 % starkare än den förra. **Från första till sista steget blir en sak 6,7 gånger så stark.**

| Färg | ★ | ★★ | ★★★ | Kostar att gå igenom |
|---|---|---|---|---|
| Vanlig, grå | × 1,00 | × 1,10 | × 1,21 | 23 guld |
| Ovanlig, grön | × 1,33 | × 1,46 | × 1,61 | 64 guld |
| Sällsynt, blå | × 1,77 | × 1,95 | × 2,14 | 134 guld |
| Episk, lila | × 2,36 | × 2,59 | × 2,85 | 282 guld |
| Legendarisk, gulorange | × 3,14 | × 3,45 | × 3,80 | 592 guld |
| Mytisk, röd | × 4,18 | × 4,59 | × 5,05 | 1 242 guld |
| Mytisk+ | × 5,56 | × 6,12 | × 6,73 | 2 605 guld |

## Fienderna följer med

I dag växer fienderna långsammare än du kommer att göra i den nya planen. Då skulle botten av gruvan bli lättare än toppen. Så här ser den nya kurvan ut om man bygger ungefär som berättelsen föreslår. **En vanlig krypare tar alltid runt en sekund att fälla.** Bygger man bättre går det fortare, bygger man slarvigt tar det dubbelt så lång tid.

| Kapitel | Djup | Ditt vapen | Din styrka | Fiendens liv i dag | Fiendens liv sen | Krypare | Stor robot |
|---|---|---|---|---|---|---|---|
| K1 Klämman | 70 m | vanlig ★ | × 1,0 | × 1,1 | × 1,1 | 1,2 s | 2,5 s |
| K2 Nyckeln till kliniken | 130 m | vanlig ★★ | × 1,2 | × 1,2 | × 1,2 | 1,1 s | 2,3 s |
| K4 Hammaren som slår | 300 m | ovanlig ★ | × 1,6 | × 1,4 | × 1,6 | 1,1 s | 2,2 s |
| K5 Borrväktaren | 350 m | ovanlig ★★ | × 1,8 | × 1,5 | × 1,7 | 1,0 s | 2,1 s |
| K6 Malmbanan | 600 m | ovanlig ★★★ | × 2,1 | × 1,9 | × 2,3 | 1,2 s | 2,4 s |
| K7 Rösten i isen | 620 m | ovanlig ★★★ | × 2,2 | × 1,9 | × 2,3 | 1,1 s | 2,3 s |
| K8 Kryomatriarken | 800 m | sällsynt ★ | × 2,6 | × 2,2 | × 2,8 | 1,1 s | 2,3 s |
| K9 Ventilen | 1 000 m | sällsynt ★★ | × 3,1 | × 2,5 | × 3,3 | 1,1 s | 2,3 s |
| K10 Kvarnens gata | 1 200 m | sällsynt ★★★ | × 3,7 | × 2,8 | × 3,9 | 1,1 s | 2,3 s |
| K11 Alkemistkolossen | 1 350 m | sällsynt ★★★ | × 3,8 | × 3,0 | × 4,3 | 1,2 s | 2,5 s |
| K12 Den andra kapseln | 1 500 m | episk ★ | × 4,6 | × 3,3 | × 4,8 | 1,1 s | 2,3 s |
| K14 Vulkansmeden | 1 950 m | episk ★★ | × 5,6 | × 4,0 | × 6,3 | 1,2 s | 2,5 s |
| K15 Det han är rädd för | 2 050 m | episk ★★★ | × 6,4 | × 4,2 | × 6,7 | 1,1 s | 2,3 s |
| K16 Prismaserafen | 2 550 m | episk ★★★ | × 7,2 | × 5,0 | × 8,6 | 1,3 s | 2,7 s |
| K17 Kärnkoden | 2 650 m | legendarisk ★ | × 8,2 | × 5,2 | × 9,0 | 1,2 s | 2,4 s |
| K19 Maskinens hjärta | 3 000 m | legendarisk ★★ | × 9,8 | × 5,8 | × 10,5 | 1,2 s | 2,4 s |
| K20 Under kartan | 3 350 m | legendarisk ★★★ | × 11,7 | × 6,4 | × 12,1 | 1,1 s | 2,3 s |
| K21 Någon nynnar | 3 850 m | mytisk ★ | × 14,0 | × 7,2 | × 14,5 | 1,1 s | 2,3 s |
| K23 Den elfte droppen | 4 350 m | mytisk ★★ | × 16,8 | × 8,1 | × 17,1 | 1,1 s | 2,3 s |

Med allt på max, mytisk+ och hela skillträdet, räcker styrkan till ungefär **8 500 meter**. Efter det är det skicklighet och inget annat.

Djupjakten och Dagens schakt behåller dagens värden. De är tävlingar, och gamla resultat ska fortsätta att gälla.

## Bossarna

| Boss | Djup | Liv i dag | Liv sen | Ska ta ungefär |
|---|---|---|---|---|
| Borrväktaren | 350 m | 1 450 | 1 750 | 45 s |
| Kryomatriarken | 800 m | 1 900 | 3 200 | 55 s |
| Alkemistkolossen | 1 350 m | 3 000 | 5 100 | 60 s |
| Vulkansmeden | 1 950 m | 4 000 | 8 650 | 70 s |
| Prismaserafen | 2 550 m | 3 900 | 11 900 | 75 s |
| Overseer-9 | 3 000 m | 7 200 | 23 800 | 110 s |

Tiderna gäller den som bara skjuter. Den som använder fällorna i rummet ska klara det på halva tiden.

## Hur långt spelet blir

Det här är mål, inte löften. De mäts med datorspelarna när varje akt är byggd.

|  | Tid | Dyk | Guld in | Vad som händer |
|---|---|---|---|---|
| Akt 0 | 20 min | – | 40 | lär dig fem rörelser, bygger Genlabbet |
| Akt 1 | 1,3 h | 18 | 850 | kliniken, smedjan, första bossen, vagnen |
| Akt 2 | 2,8 h | 29 | 6 300 | masten, raffinaderiet, två bossar |
| Akt 3 | 5,2 h | 38 | 19 250 | kapslarna, valvet, tre bossar |
| Akt 4 | 2,0 h | 12 | 9 250 | två rep, sången, underskrifterna |
| Akt 5 | 1,1 h | 5 | 4 650 | Mor, Elva, vägen upp |

Tillsammans ungefär **13 timmar och 102 dyk** för den som följer berättelsen. Vagnen kommer efter ungefär 90 minuter. Sidouppdragen och Bottenlös är minst lika mycket till.

## Vad allt kostar

|  | Guld |
|---|---|
| Husen, nivå 1 (måste byggas i berättelsen) | 825 |
| Husen, nivå 2 | 3 580 |
| Husen, nivå 3 | 12 200 |
| Hela skillträdet i Genlabbet | 70 505 |
| Ett vapen från grå ★ till röd ★★★ | 2 337 |
| Fem krom från grå ★ till röd ★★★ | 4 675 |

Det blir 94 000 guld. Berättelsen ger ungefär 40 000. Tar man det billigaste först räcker det till **195 av 223 steg**. De sista stegen i varje gren är dyra med flit, för de är till för den som stannar kvar efter slutet.

## Tur och otur

Så ofta ger en kista den bästa färgen som går att få just nu. Otur kan aldrig pågå för länge, och räknaren syns i spelet.

| Kista | Chans | Blir bättre | Garanti | Så ofta blir det |
|---|---|---|---|---|
| Matlåda | 4 % | +2 % för varje kista utan | senast kista nr 20 | i snitt var 7,7:e |
| Verktygslåda | 8 % | +3 % för varje kista utan | senast kista nr 15 | i snitt var 5,6:e |
| Kassaskåp | 14 % | +4 % för varje kista utan | senast kista nr 10 | i snitt var 4,2:e |
| Urverkskista | 25 % | +6 % för varje kista utan | senast kista nr 7 | i snitt var 2,9:e |
| Hjärtkista (boss) | 100 % | – | alltid | 1 |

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

Manuset har **380 nya repliker**, varav 340 ska läsas in. Det är 12 721 tecken på svenska och 13 171 på engelska, ungefär **13 000 krediter** i ElevenLabs för båda språken. Personalavdelningen och skyltarna är bara text och kostar inget.
