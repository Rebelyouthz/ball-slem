# Byggordningen

![Kapslarna](../../src/assets/art/scenes/room-pods.webp)

Så här byggs allt, i vilken ordning och hur vi vet att det blev bra. När sista raden är klar är spelet klart, och då återstår bara en sista putsning.

**Varje paket slutar med ett spel som går att spela och som ligger ute.** Man kan alltså stanna efter vilket som helst, provspela, ändra sig och fortsätta en annan dag. Säg bara numret: *”kör 1.2”*.

S är ett litet paket, M är två till tre små och L är fyra till sex.

## Etapp 0. Det som redan är på gång

| Nr | Paket | Klart när | Var i koden | Storlek | Läge |
|---|---|---|---|---|---|
| **0.1** | Fem framsidor, tre ikoner | de rör sig, och man väljer i Inställningar | `ui/Cover.ts`, `rendering/living/` | M | Klar |
| **0.2** | Planen som sida på nätet | går att läsa på mobil, dator och med handkontroll | `plan/`, `src/plan/` | M | Klar |
| **0.3** | Samtalen: personen och Vex får miner som följer orden | varje replik i spelet har en min, och kläder och krom syns på Vex | `ui/screens/TalkScreen.ts`, `rendering/living/` | M | Pågår |
| **0.4** | Ljuden: flera tagningar av allt | ett test visar att samma tagning aldrig kommer två gånger i rad | `audio/AudioEngine.ts`, `public/audio/more/` | M | Klar |
| **0.5** | Musiken: 30 spår som byter på taktslaget | ingen skarv hörs i mätningen, och minnet håller på mobil | `audio/Score.ts` | L | Klar |
| **0.6** | Husen: levande rum, bygge del för del, folk som rör sig | alla sju hus, tre nivåer, 60 bilder i sekunden på mobil | `ui/screens/HouseScreen.ts`, `rendering/world/ConstructionArt.ts`, `game/home/` | L | Klar |
| **0.7** | Svenska röster på allt som redan finns i spelet | varje rad har ljud, och munnen följer orden | `public/audio/lines/sv/`, `audio/Timings.ts` | M | Klar |
| **0.8** | **Slemmet**: fler sätt att stänka, droppa och rinna över kanten, råare träffar och dödar | varje sätt att slå i ser olika ut, spelkänslan är exakt som förut, och bilden håller sin fart på mobil | `rendering/goo/`, `rendering/vex/`, `rendering/SlimeActor.ts`, `game/dive/Burst.ts` | L | Pågår |

## Etapp 1. Grunden

Det här syns inte så mycket, men allt annat står på det. Kistorna är med redan här, för de stör mest i dag.

| Nr | Paket | Klart när | Var i koden | Storlek | Läge |
|---|---|---|---|---|---|
| **1.1** | **En enda färgskala** på vapen, krom, kort, reliker och kistor | det finns en lista i koden, ett test letar efter andra, och ingen gammal sak har blivit svagare | ny `rpg/Rarity.ts`, `rpg/Grade.ts`, `slimeware/Implants.ts` | M | Klar |
| **1.2** | **Kistor i farten**, och påsen som packas upp hemma | ingen kista stoppar ett dyk, och dagens fyra kistor har varsin öppning | ny `game/dive/Chests.ts`, `dive/Props.ts`, `game/RunRewards.ts`, `ui/ceremony/ChestShow.ts` | M | Klar |
| **1.3** | **Rörelseboken**: vilken nivå du har på varje rörelse | med allt på nivå III spelar inspelade dyk exakt som i dag, på metern | ny `rpg/Moves.ts`, `dive/Player.ts`, `dive/Motion.ts`, `dive/Rope.ts`, `input/TouchLayout.ts` | M | Pågår |
| **1.4** | **Tiden och hjälpen**: slowmotion som väntar in dig med 1 – 2 – 3 | tre missar ger hjälp, två träffar tar bort den, och den går att stänga av | ny `game/Clock.ts`, ny `game/Helper.ts`, `game/PracticeDrop.ts` | M | Pågår |
| **1.5** | **Skolan** på startskärmen | dagens rörelser har alla tre stegen på 40–70 sekunder, och Inställningar har bara en länk | ny `game/school/`, ny `ui/screens/SchoolScreen.ts` | L | Klar |
| **1.6** | **Kapitelmotorn**: berättelsen som data | ett test går igenom hela berättelsen och visar att det alltid finns ett nästa steg som går att klara med det man har lärt sig | ny `story/`, `rpg/Story.ts` | M | Pågår |

## Etapp 2. Början

| Nr | Paket | Klart när | Var i koden | Storlek | Läge |
|---|---|---|---|---|---|
| **2.1** | **Filmen**: Natten då Schakt 9 brast | 84 sekunder, två språk, går att hoppa över och se igen i Arkivet. Gjord i kod av levande målningar | `story/film/`, `rendering/living/` | L | Klar |
| **2.2** | **Rasbranten**: burken, foten, handen, pannan och jakten | den som aldrig har spelat tar sig igenom på tio minuter utan att fråga någon | `game/side/`, ny `game/side/slope/` | L | Klar |
| **2.3** | **Randen i ruiner**: knäna, Genlabbet, skolan öppnar | från hemkomst till första dyket finns alltid en tydlig sak att göra | `game/home/` | M | Pågår |
| **2.4** | **Välkommen tillbaka** för den som redan har spelat | gamla sparfiler fungerar, och man väljer: fortsätt, eller börja om med det gamla sparat för sig | `rpg/SaveStore.ts`, `ui/screens/TitleScreen.ts` | S | Pågår |

## Etapp 3. Akt 1: Hem

| Nr | Paket | Klart när | Var i koden | Storlek | Läge |
|---|---|---|---|---|---|
| **3.1** | **Klämman och Nyckeln**: Dash I, Rep I, första döden | en nybörjare dör av grinden, skrattar och klarar den i andra dyket | `story/`, `game/dive/` | M | Klar |
| **3.2** | **Operationen**, och grunden som alla avstickare byggs på | spolar tillbaka vid miss, sparar ofta, har medaljer | ny `game/detours/` | M | Klar |
| **3.3** | **Hammaren som slår**: Markslag, smedjan, första delarna | man kan bygga om sitt vapen och prova det på tio sekunder | `story/`, `ui/screens/lab/` | M | Pågår |
| **3.4** | **Borrväktaren** och den nya svårighetskurvan | datorspelarna möter samma motstånd i varje kapitel, och Djupjakten är orörd | `world/ChunkGenerator.ts`, `game/boss/`, `tools/balance/` | M | Pågår |
| **3.5** | **Malmbanan från sidan** | vagnen hoppar, duckar, tappas och fångas, och banan är rolig utan fiender | ny `game/detours/cart/` | L | Klar |
| **3.6** | **Malmbanan framifrån**, bron, stupet och isväggen | sex till åtta minuter, tretton sparplatser, 60 bilder i sekunden på mobil | `game/detours/cart/` | L | Klar |

## Etapp 4. Kroppen

| Nr | Paket | Klart när | Var i koden | Storlek | Läge |
|---|---|---|---|---|---|
| **4.1** | **Tjugotvå dödsorsaker** | varje orsak har fyra varianter, och inget skapas i farten, allt lånas ur en pool | `game/dive/Burst.ts`, ny `rendering/gore/` | L | Pågår |
| **4.2** | **Efterspelen och dödsalbumet** | 24 efterspel, 88 sidor, och valet Allt, Lite eller Konfetti | `rpg/LastLooks.ts`, `ui/LookBook.ts` | M | Pågår |
| **4.3** | **Avsluten** på fienderna | tolv sätt, fem material, och de syns i farten utan att bromsa | `dive/Enemies.ts`, `rendering/gore/` | M | Väntar |
| **4.4** | **Humöret**: Vex minns hur det har gått | nio trappor, 270 reaktioner, aldrig samma två gånger i rad | ny `rendering/vex/Temper.ts`, `vex/pickMood.ts` | M | Väntar |
| **4.5** | **Speglingar, genomskinlighet, skuggor** | två och en halv millisekund på mobil, annars skruvar den ner sig själv | `rendering/WebGLPostFX.ts`, `rendering/LightRig.ts`, ny `rendering/Gloss.ts` | L | Väntar |

## Etapp 5. Verkstaden

| Nr | Paket | Klart när | Var i koden | Storlek | Läge |
|---|---|---|---|---|---|
| **5.1** | **Vapen av två halvor**: mönster och träff | dagens åtta vapen känns exakt likadana efter bytet, och de två nya finns | `dive/Weapons.ts`, `dive/Projectiles.ts`, `rpg/Salvo.ts` | L | Väntar |
| **5.2** | **Fyrtioåtta delar** på sex platser | varje del syns, låter och ändrar något man känner | `rpg/catalog/WeaponMods.ts`, `rpg/Mods.ts` | L | Väntar |
| **5.3** | **Stjärnor, egenskaper och degeln** med tolv recept | degeln visar exakt vad som kommer ut, och 36 egenskaper fungerar i alla vapen | `rpg/Rarity.ts`, ny `rpg/Traits.ts`, ny `rpg/Crucible.ts` | M | Väntar |
| **5.4** | **Kromet**: vägval, Siamesen, biverkningar | varje krom har två vägar, och alla par går att sy ihop | `slimeware/` | M | Väntar |
| **5.5** | **Sammanfoga**: 57 blandningar av de åtta vapen som finns, och fler av sig själva när nya vapen byggs | ett test skjuter med alla, och ingen är mer än 15 % bättre eller sämre än snittet för sitt vapen | `rpg/Fusion.ts`, `dive/Fused.ts`, `lab/FusionView.ts` | L | Klar |
| **5.6** | **Kroppen**: tankens stora steg, tre arter, åtta superkrafter | varje steg fem och tio syns, och superkraften laddas bara av stil | `rpg/Growth.ts`, `rpg/catalog/Species.ts`, ny `game/dive/Powers.ts` | L | Väntar |
| **5.7** | **Skillträdets nya ringar, 36 kort, 15 reliker, 8 utvecklingar** | varje storgen ändrar hur man spelar, och datorspelarna väljer inte alltid samma kort | `rpg/catalog/MetaUpgrades.ts`, `rpg/catalog/Skills.ts`, `rpg/CardPairs.ts` | L | Väntar |

## Etapp 6. Akt 2: Rösten

| Nr | Paket | Klart när | Var i koden | Storlek | Läge |
|---|---|---|---|---|---|
| **6.1** | **Isen**: radion, Parering, Kryomatriarken | radion går att ratta in med bara vibrationen | `story/`, `game/detours/`, `game/boss/` | M | Klar |
| **6.2** | **Ventilen**: bli röret, Pöl, Rep II | tre rum, och syran känns farlig utan att vara orättvis | `game/detours/`, `dive/Motion.ts` | M | Klar |
| **6.3** | **Kvarnens gata**: smygandet | decibelmätaren stämmer med det man hör | `game/side/Street.ts`, `rendering/world/StreetArt.ts` | M | Klar |
| **6.4** | **Alkemistkolossen**, Virvel, det lila taket | bossen har tre lägen och ett slut som inte är ett skott | `game/boss/` | M | Klar |

## Etapp 7. Akt 3: Den andra droppen

| Nr | Paket | Klart när | Var i koden | Storlek | Läge |
|---|---|---|---|---|---|
| **7.1** | **Nova**: kapseln, Sluka, Två hopp, när hon härmar | hon går att lita på och är rolig att vänta in | `story/`, `rpg/Nova.ts`, `game/detours/` | L | Klar |
| **7.2** | **Vulkansmeden och Kryptan**: Takgrepp, Dash III, fusionen öppnar | taket går att spela på, inte bara hänga i | `game/boss/`, `dive/Cling.ts` | M | Klar |
| **7.3** | **Arkivet**: Prismaserafen, Personalakten, Klyvning | blanketterna bygger på dina riktiga dödar | `game/boss/`, `game/detours/` | L | Klar |
| **7.4** | **Sista natten** | inga strider, och man vill inte gå därifrån | `game/home/`, `game/detours/` | S | Klar |
| **7.5** | **Overseer-9** | tre faser som kräver allt, och eftertexterna som stannar | `game/boss/` | M | Klar |

## Etapp 8. Akt 4 och 5: Under kartan och hem igen

| Nr | Paket | Klart när | Var i koden | Storlek | Läge |
|---|---|---|---|---|---|
| **8.1** | **Rötterna**: Hinnsegel, två rep, mörkret | man hittar i mörker med sitt eget sken | `story/`, `dive/Rope.ts` | M | Väntar |
| **8.2** | **Sången**: Pulshopp och att sjunga tillbaka | takten känns i handen på mobil, med ljudfördröjningen uppmätt | `game/detours/`, `audio/Score.ts` | M | Väntar |
| **8.3** | **Underskrifterna** | den bästa scenen i spelet, utan ett enda skott | `story/` | M | Väntar |
| **8.4** | **Hjärtat**: Mor och Elva | alla rörelser och alla sju husens gåvor används en gång var | `game/boss/`, `story/` | L | Väntar |
| **8.5** | **Uppåt, och frukosten** | alla dina döda kroppar bär dig, minst tolv, och man får le | `game/detours/`, `story/film/` | L | Väntar |

## Etapp 9. Allt runt omkring

Går att bygga i vilken ordning som helst, och delar kan flyttas in mellan akterna om man vill ha omväxling.

| Nr | Paket | Klart när | Var i koden | Storlek | Läge |
|---|---|---|---|---|---|
| **9.1** | **Stämpelklockan, milstolparna, dagens och veckans** | ingen straffas för att ha varit borta | `rpg/StoryAndRewards.ts`, `rpg/catalog/Chests.ts` | M | Väntar |
| **9.2** | **Säsongskortet** med Provanställning | 50 steg, inget köp, inget som försvinner | ny `rpg/Season.ts` | M | Väntar |
| **9.3** | **Byns ärenden och Personalavdelningen** | arton ärenden och tolv dumma order, och Randen ändras av dem | `rpg/catalog/Quests.ts`, `story/` | L | Väntar |
| **9.4** | **Överraskningarna och åtta nya fiender** | två dyk i rad liknar aldrig varandra | `game/rooms/`, `world/Foes.ts` | L | Väntar |
| **9.5** | **Tretton nya kistor** | varje sort har eget lock, eget ljud och tre varianter | `dive/Chests.ts`, `ui/ceremony/` | M | Klar |
| **9.6** | **Bottenlös**: lamporna, klausulerna, drömmarna | det finns alltid ett nästa mål efter slutet | `story/`, `game/` | L | Väntar |
| **9.7** | **Mytisk+**: elva saker, elva mästarprov | varje prov passar bara den saken | `rpg/Rarity.ts`, `game/school/` | L | Väntar |
| **9.8** | **Emblemen**: 72 i åtta set, Supreme, plattan, scenen för varje uppgradering och arkivet i hyllor | allt man vinner går att se, röra vid och hämta | `rpg/Emblems.ts`, `ui/screens/EmblemsView.ts` | M | Klar |
| **9.9** | **Vexikon och kontrakt** | allt man har sett finns någonstans att titta på | `ui/screens/CodexScreen.ts` | S | Väntar |

## Etapp 10. Sista putsningen

| Nr | Paket | Klart när | Var i koden | Storlek | Läge |
|---|---|---|---|---|---|
| **10.1** | **Inläsningen** av alla nya repliker, båda språken | görs en akt i taget, så fort texten är godkänd | `public/audio/lines/` | M | Väntar |
| **10.2** | **Hela spelet på en gång**: datorspelarna går igenom berättelsen | tiderna i [siffrorna](08-siffror.md) stämmer på 20 % när | `tools/balance/` | M | Väntar |
| **10.3** | **Farten och storleken** | spelbart på tio sekunder över 4G, och resten hämtas medan man spelar | `vite.config.ts`, `assets/` | M | Väntar |
| **10.4** | **Du spelar igenom allt** och skriver upp varje sak som skaver | listan är tom | överallt | L | Väntar |

## Så går varje paket till

1. **Läs** delen i planen som paketet gäller.
2. **Skriv testet** för det som inte får gå sönder.
3. **Bygg.** Målade bilder först, sen rörelse, sen ljud, sen saften.
4. **Låt datorspelarna dyka**, om paketet rör svårighet eller pengar.
5. **Titta**: mobil på höjden, mobil på bredden, dator, handkontroll.
6. **Publicera**, bocka av här och säg i tre meningar vad som är nytt.

Efter varje etapp ställer jag tre frågor till dig: *Vad var roligast? När blev det tråkigt? Vad fattade du inte?*

## Under huven

- **Allt är data.** Rörelser, vapen, delar, krom, kapitel, kistor, miner och dödar är listor i koden, inte specialfall. En ny del är en rad och en bild.
- **Styrkan är ett tal från 0 till 20.** Färg och stjärnor räknas ut från det. Alltså finns det bara ett ställe att balansera.
- **Egenskaper hakar i händelser**: vid skott, träff, död, landning, volt, dash, parering, smäll, svep och varje sekund. Listan räknas ut en gång när man byter utrustning, så att inget letas upp medan man spelar.
- **Vapen är mönster × träff.** Tio små moduler av varje ger alla hundra kombinationer utan en rad specialkod.
- **Inget skapas under ett dyk.** Skott, droppar, mynt, kistor, kroppsdelar och ljud lånas ur färdiga lager och lämnas tillbaka.
- **En klocka för all slowmotion**, så att två effekter aldrig bromsar varandra till stillastående.
- **Sparfilen är helig.** Ny version läser alla gamla, en kopia sparas innan den ändras, och inget tas någonsin bort.
- **Texten ligger på ett ställe** och testet säger ifrån om en översättning saknas.
- **Bilder och musik hämtas när de behövs**, ett område i förväg.

## Det som kan gå fel

| Risk | Vad vi gör åt det |
|---|---|
| Det blir för mycket på en gång | Ett nytt system per kapitel. Allt annat är gömt tills det öppnas. |
| Telefonen blir varm | Varje paket mäts. Det dyraste skruvas ner automatiskt. |
| Början känns seg för att man kan så lite | Rullen ska vara rolig i sig. Den provas med inget annat i en hel dag innan resten byggs. |
| Nittio vapen blir obalanserade | Ett test skjuter med alla, varje gång något ändras. |
| Skämten tar slut | Ingen replik upprepas inom tjugo dödar, och varje akt får egna. |
| Repliker ändras efter inläsning | Vi läser in en akt i taget, först när texten är godkänd. |
| Den som redan spelat känner sig bestulen | Allt man har blir kvar, minst lika starkt, och man väljer själv om man vill börja om. |
| Vi bygger åt fel håll | Du spelar efter varje paket. Säger du nej ändrar vi planen, inte dig. |
