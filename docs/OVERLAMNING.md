# Handover

Written 28 December 2026 for whoever goes on with the game. Rules and commands are in `AGENTS.md`.

## Where things stand

- Branch with everything: `claude/tricks-179839008111523` (draft pull request 13). `main` is older. Merge only when the owner asks.
- See [STATUS.md](STATUS.md) for verified versions, the active branch and release checklist. The former claim that 2.0.52 was live on all channels was incorrect.
- Acts one and two are playable from beginning to end. So is act three, with the last night before the machine. Acts four and five run on the older story: their chapters exist (`roots`, `song`, `mother` in `src/rpg/catalog/Story.ts`), but not the new scenes.
- 1 029 tests are green. Nobody has played the last exam, the ceiling grip, the bars or the splitting by hand yet: the difficulty is a guess.

## What was built last

| What | Where |
| --- | --- |
| Swallowing dizzy enemies and spitting them out | `src/game/dive/Swallow.ts` |
| The last night: a dance in three and two, then Kaelen on the steps | `src/game/detours/Polska.ts`, `src/ui/screens/NightScreen.ts` |
| A spare picture when the graphics card gives up (the world used to go black) | `src/rendering/Spare.ts` |
| Ceiling grip, crypt roof with irons | `src/game/dive/Cling.ts`, `CeilingRules.ts`, beat `rails` in `src/game/side/Beats.ts` |
| Dash through bars | `solid()` in `src/game/dive/Collide.ts`, beat `bars`, piece `bones` in `src/rpg/Mastery.ts` |
| Splitting in two: hold the shield, enemies and bosses hunt the other half | `src/game/dive/Split.ts`, `prey()` |
| Overseer-9: the exam, and letting go of the roof | `src/game/boss/Exam.ts`, `release()` in `Plea.ts` |
| End credits that are stopped by a knock | `src/ui/screens/CreditsScreen.ts`, `src/styles/credits.css` |
| Volcano Smith and Prism Seraph have last words | `src/game/boss/Plea.ts`, `Minds.ts` |
| The office where he stamps his own deaths, and Nova who copies him | `src/game/detours/Papers.ts`, `Echo.ts` and their screens |
| The Book of the Dead, 28 ends | `src/rpg/Ends.ts`, `src/ui/EndBook.ts` |
| Hurt faces, boss victory, falling out of love with the cart | `src/ui/face/Ouch.ts`, `src/ui/BossWin.ts`, `src/game/cart/` |

## Next, in this order

1. Act three is finished, the fusion of weapons too (`src/rpg/Fusion.ts` has the rules and names, `src/game/dive/Fused.ts` what each hit does, `src/ui/screens/lab/FusionView.ts` the shelf in the smithy). It opens when the Volcano Smith is beaten. A new weapon needs one line in `WEAPONS` and one in `HEARTS`.
2. From the pictures of act three two are not used to the full: `material/bilder/akt3/NOVA1.webp` has twelve poses of Nova for when she follows along, and `SERAF1.webp` has a torn page and a feather.
3. The voices: every line that somebody says is recorded in both languages. The owner let the last credits be used for the end of the story; about 300 are left. **Record nothing more** before the account is filled up on 26 January. The told lines (without a speaker) in `src/story/Tales.ts` are only text.
4. Every page of the Book of the Dead has its own way to come apart: `src/game/dive/Demise.ts` (which end gets which act, how long, sounds) and `src/rendering/world/DemiseArt.ts` (how it looks). Sixteen small things can happen afterwards: `src/game/dive/Aftermath.ts` and `src/rendering/world/AftermathArt.ts`. Still open from the plan: four variants of each death, and the choice All, A little or Confetti.
5. The endless fall is built (`src/game/FreeFall.ts`, `src/ui/screens/FallScreen.ts`), with a list of one's own. A list for everybody would need a server.
6. A landed trick is stamped in bronze, silver or gold (`src/rendering/world/Medals.ts`), and the school fetches whoever is deep down without having practised a move (`src/game/school/Truant.ts`).
7. Act four has begun. Done: the skin sail (`src/game/dive/Sail.ts`), and the paintings of the Root vault (from 3 350 m) and the Singing well (3 900 to 4 150 m) in `Backdrop.ts`. All eight originals are in `material/bilder/akt4/`. **Not used yet:** SIGN1 (K22, the signatures), MOR1 (K23, Mother with Elva) and ELVA1 (twelve poses). Their scenes have new lines, which cannot be recorded before 26 January.
8. All ten pictures of act five are in, the originals in `material/bilder/akt5/`. **The story can be played to its end:** `src/story/Tales.ts` has the four last scenes (recordings `tale-<scene>-<line>`), `src/ui/screens/TaleScreen.ts` shows them, `src/game/detours/Upward.ts` is the relay up with Elva. They start from `holdTalk` in `UIController.ts`. Eight new enemies: `src/game/dive/NewFoes.ts` and `Guests.ts` (who comes how deep). Every death has several looks: `pickFate` and `AFTER` in `Demise.ts`. Two new weapons, the harpoon and the snot gun: `reel` and `smear` in `Fused.ts`, 91 mixes in all. Below the Heart twelve miners wait with a lamp each (`src/story/Miners.ts`, `src/game/dive/Lamps.ts`, a gallery in the archive under Minnen). The plan names twenty-two; there are pictures of twelve. Swinging: `dive/Pump.ts` (pushes in time with the swing, the dotted flight path, the distance flown). Thrown guns: `dive/Toss.ts` (they fire by themselves, and the shot right after the catch is worth double). Wounds that stay, `rendering/vex/Wounds.ts`; blood on the glass, `rendering/LensGoo.ts`; which face follows a blow, `afterPain` in `dive/Damage.ts`. Lamps can be shot down (`dive/LampShots.ts`) and have moths (`PropArt.ts`). Buttons spray goo (`ui/GooPress.ts`). The story has to be heard before the next dive: `mustHear` in `rpg/Story.ts`, `comeBack` in `home/Home.ts`, `hearFirst` in `UIController.ts`. His temper: `dive/Temper.ts` (eight ladders, what he says and which face). The contract of employment: `rpg/Contract.ts` and `ui/screens/ContractScreen.ts`; everything asks `terms()` for the difficulty, never `DIFFICULTY_MODES` directly. The owner has the picture order `tools/bildjobb/chatgpt/akt6.py` (weapon parts, relics, attack and fright poses for the new enemies, ten miners, twelve cards, two scenes); the pictures come as `Abyssal-Slime-AKT6-DEL1.zip`. AKT6 has arrived (originals in `material/bilder/akt6/`). In the game: the twelve parts of DEL1 (`dive/Parts.ts`, drawn by `PAINTED` in `SlimeGear.ts`), attack and fright poses (`posed` in `CreatureArt.ts`), all 22 miners, the lamp tree and Mother's dream (`Tales.ts`). Also the 24 sights, magazines and charms (`dive/Trinkets.ts`, six slots in `WeaponMods.ts`) and the fifteen odd relics (`dive/Oddities.ts`). The thirty-six cards of the story are in `dive/Cards.ts` (twelve open with each act, `CARDS_FROM` in `Skills.ts`), and the eight old enemies have their poses. From `akt8.py`: every one of the first eight depths has a second painting halfway down (`SECOND` in `rendering/world/Backdrop.ts`), the last six enemies have poses (`WHOLE` in `CreatureArt.ts`), elites wear a crown, and things are left behind on the platforms (`LeftBehind.ts`). The 36 traits of the weapons are in `rpg/catalog/Traits.ts` and `dive/Traits.ts` (a seventh place in `Fit`, tab Drag in the forge); stars and the crucible of step 5.3 are left. Painted but not built yet, in `material/bilder/akt8/`: DROM2 (Mother's twelve dreams, step 9.6) and MYT1 (the eleven mythical things and their altar, step 9.7). From `akt9.py`: the eight super powers (`rpg/catalog/Powers.ts`, `dive/Powers.ts`, `ui/PowerButton.ts`, tab Krafter at the clinic; the outer rings of the tree and the six great branches are in `MetaUpgrades.ts` and `dive/Rings.ts`; five levels each are left) and the sixteen signs (`LeftBehind.ts`). Painted but not built, in `material/bilder/akt9/`: ART1 (three species, five courses), PROV1 (trials), SASONG1 (first season), STUNT1 (fifteen stunts). From `akt10.py`: every boss has a painted hall (`hall` in `ArenaArt.ts`), the roots and the heart change painting more often (`DEEP` in `Backdrop.ts`), the first eight backgrounds are painted again, and 32 more things are left behind. From `akt11.py`: all six bosses are painted again (sizes in `POSES`, `BossArt.ts`) and there are two new covers (`COVERS` in `rendering/living/pictures.ts`). Painted but not built, in `material/bilder/akt11/`: UTV1 (eight card evolutions) and KLISTER1 (sixteen stickers, cut for Discord already). From `akt12.py`: houses, machines, platforms and eight enemies painted again; cut in the same frames as the old ones with `tools/bildjobb/chatgpt/inpassa.py`. The twelve secret recipes are in `rpg/catalog/Recipes.ts` and `dive/Recipes.ts`. From `akt13.py`: villagers, weapons, chests and the nine walls painted again. From `akt14.py`: the village, the landslide, the side tunnels, the street, the roots, the heart, four film pictures and five cart pictures in high quality (originals in `material/bilder/akt14/`; the word LINGON was moved over from the old labels). No picture order is open. The studio intro (`src/ui/ident/`) is built from shards in the vertex shader (`SHARDS`), with lightning, light shafts and a slime bubble that bursts; the sound is mixed by `tools/sound/ident.py` from the cues in `Act.ts` (look at any moment with `?ident=film` and `__ident.to(seconds)`). **What to polish, and how: `docs/POLERINGSGUIDE.md`.**
9. **The black picture on the owner's ROG Ally** (AMD, Windows): the world went black only while shooting, and came back by itself, so it is not a lost context. It has never happened here. `src/rendering/Watchman.ts` looks at eight points while Vex shoots and goes over to a safer way of drawing if they are black, and remembers it. `?ljus=0` to `3` in the address chooses one by hand. The true cause is not proven.
10. The rest of act four, act five and the epilogue: K20 to K24 in `docs/masterplan/01-handlingen.md`.

## Everything the build order still has open

- **0.3** Samtalen: personen och Vex får miner som följer orden. Done when: varje replik i spelet har en min, och kläder och krom syns på Vex. Files: `ui/screens/TalkScreen.ts`, `rendering/living/`. (started)
- **0.8** **Slemmet**: fler sätt att stänka, droppa och rinna över kanten, råare träffar och dödar. Done when: varje sätt att slå i ser olika ut, spelkänslan är exakt som förut, och bilden håller sin fart på mobil. Files: `rendering/goo/`, `rendering/vex/`, `rendering/SlimeActor.ts`, `game/dive/Burst.ts`. (started)
- **1.3** **Rörelseboken**: vilken nivå du har på varje rörelse. Done when: med allt på nivå III spelar inspelade dyk exakt som i dag, på metern. Files: ny `rpg/Moves.ts`, `dive/Player.ts`, `dive/Motion.ts`, `dive/Rope.ts`, `input/TouchLayout.ts`. (started)
- **1.4** **Tiden och hjälpen**: slowmotion som väntar in dig med 1 – 2 – 3. Done when: tre missar ger hjälp, två träffar tar bort den, och den går att stänga av. Files: ny `game/Clock.ts`, ny `game/Helper.ts`, `game/PracticeDrop.ts`. (started)
- **1.6** **Kapitelmotorn**: berättelsen som data. Done when: ett test går igenom hela berättelsen och visar att det alltid finns ett nästa steg som går att klara med det man har lärt sig. Files: ny `story/`, `rpg/Story.ts`. (started)
- **2.3** **Randen i ruiner**: knäna, Genlabbet, skolan öppnar. Done when: från hemkomst till första dyket finns alltid en tydlig sak att göra. Files: `game/home/`. (started)
- **2.4** **Välkommen tillbaka** för den som redan har spelat. Done when: gamla sparfiler fungerar, och man väljer: fortsätt, eller börja om med det gamla sparat för sig. Files: `rpg/SaveStore.ts`, `ui/screens/TitleScreen.ts`. (started)
- **3.3** **Hammaren som slår**: Markslag, smedjan, första delarna. Done when: man kan bygga om sitt vapen och prova det på tio sekunder. Files: `story/`, `ui/screens/lab/`. (started)
- **3.4** **Borrväktaren** och den nya svårighetskurvan. Done when: datorspelarna möter samma motstånd i varje kapitel, och Djupjakten är orörd. Files: `world/ChunkGenerator.ts`, `game/boss/`, `tools/balance/`. (started)
- **4.1** **Tjugotvå dödsorsaker**. Done when: varje orsak har fyra varianter, och inget skapas i farten, allt lånas ur en pool. Files: `game/dive/Burst.ts`, ny `rendering/gore/`. (started)
- **4.2** **Efterspelen och dödsalbumet**. Done when: 24 efterspel, 88 sidor, och valet Allt, Lite eller Konfetti. Files: `rpg/LastLooks.ts`, `ui/LookBook.ts`. (started)
- **4.3** **Avsluten** på fienderna. Done when: tolv sätt, fem material, och de syns i farten utan att bromsa. Files: `dive/Enemies.ts`, `rendering/gore/`. (not started)
- **4.4** **Humöret**: Vex minns hur det har gått. Done when: nio trappor, 270 reaktioner, aldrig samma två gånger i rad. Files: ny `rendering/vex/Temper.ts`, `vex/pickMood.ts`. (not started)
- **4.5** **Speglingar, genomskinlighet, skuggor**. Done when: två och en halv millisekund på mobil, annars skruvar den ner sig själv. Files: `rendering/WebGLPostFX.ts`, `rendering/LightRig.ts`, ny `rendering/Gloss.ts`. (not started)
- **5.1** **Vapen av två halvor**: mönster och träff. Done when: dagens åtta vapen känns exakt likadana efter bytet, och de två nya finns. Files: `dive/Weapons.ts`, `dive/Projectiles.ts`, `rpg/Salvo.ts`. (not started)
- **5.2** **Fyrtioåtta delar** på sex platser. Done when: varje del syns, låter och ändrar något man känner. Files: `rpg/catalog/WeaponMods.ts`, `rpg/Mods.ts`. (not started)
- **5.3** **Stjärnor, egenskaper och degeln** med tolv recept. Done when: degeln visar exakt vad som kommer ut, och 36 egenskaper fungerar i alla vapen. Files: `rpg/Rarity.ts`, ny `rpg/Traits.ts`, ny `rpg/Crucible.ts`. (not started)
- **5.4** **Kromet**: vägval, Siamesen, biverkningar. Done when: varje krom har två vägar, och alla par går att sy ihop. Files: `slimeware/`. (not started)
- **5.6** **Kroppen**: tankens stora steg, tre arter, åtta superkrafter. Done when: varje steg fem och tio syns, och superkraften laddas bara av stil. Files: `rpg/Growth.ts`, `rpg/catalog/Species.ts`, ny `game/dive/Powers.ts`. (not started)
- **5.7** **Skillträdets nya ringar, 36 kort, 15 reliker, 8 utvecklingar**. Done when: varje storgen ändrar hur man spelar, och datorspelarna väljer inte alltid samma kort. Files: `rpg/catalog/MetaUpgrades.ts`, `rpg/catalog/Skills.ts`, `rpg/CardPairs.ts`. (not started)
- **8.1** **Rötterna**: Hinnsegel, två rep, mörkret. Done when: man hittar i mörker med sitt eget sken. Files: `story/`, `dive/Rope.ts`. (not started)
- **8.2** **Sången**: Pulshopp och att sjunga tillbaka. Done when: takten känns i handen på mobil, med ljudfördröjningen uppmätt. Files: `game/detours/`, `audio/Score.ts`. (not started)
- **8.3** **Underskrifterna**. Done when: den bästa scenen i spelet, utan ett enda skott. Files: `story/`. (not started)
- **8.4** **Hjärtat**: Mor och Elva. Done when: alla rörelser och alla sju husens gåvor används en gång var. Files: `game/boss/`, `story/`. (not started)
- **8.5** **Uppåt, och frukosten**. Done when: alla dina döda kroppar bär dig, minst tolv, och man får le. Files: `game/detours/`, `story/film/`. (not started)
- **9.1** **Stämpelklockan, milstolparna, dagens och veckans**. Done when: ingen straffas för att ha varit borta. Files: `rpg/StoryAndRewards.ts`, `rpg/catalog/Chests.ts`. (not started)
- **9.2** **Säsongskortet** med Provanställning. Done when: 50 steg, inget köp, inget som försvinner. Files: ny `rpg/Season.ts`. (not started)
- **9.3** **Byns ärenden och Personalavdelningen**. Done when: arton ärenden och tolv dumma order, och Randen ändras av dem. Files: `rpg/catalog/Quests.ts`, `story/`. (not started)
- **9.4** **Överraskningarna och åtta nya fiender**. Done when: två dyk i rad liknar aldrig varandra. Files: `game/rooms/`, `world/Foes.ts`. (not started)
- **9.6** **Bottenlös**: lamporna, klausulerna, drömmarna. Done when: det finns alltid ett nästa mål efter slutet. Files: `story/`, `game/`. (not started)
- **9.7** **Mytisk+**: elva saker, elva mästarprov. Done when: varje prov passar bara den saken. Files: `rpg/Rarity.ts`, `game/school/`. (not started)
- **9.9** **Vexikon och kontrakt**. Done when: allt man har sett finns någonstans att titta på. Files: `ui/screens/CodexScreen.ts`. (not started)
- **10.1** **Inläsningen** av alla nya repliker, båda språken. Done when: görs en akt i taget, så fort texten är godkänd. Files: `public/audio/lines/`. (not started)
- **10.2** **Hela spelet på en gång**: datorspelarna går igenom berättelsen. Done when: tiderna i [siffrorna](08-siffror.md) stämmer på 20 % när. Files: `tools/balance/`. (not started)
- **10.3** **Farten och storleken**. Done when: spelbart på tio sekunder över 4G, och resten hämtas medan man spelar. Files: `vite.config.ts`, `assets/`. (not started)
- **10.4** **Du spelar igenom allt** och skriver upp varje sak som skaver. Done when: listan är tom. Files: överallt. (not started)

## How the parts hang together

- `src/game/GameSimulation.ts` steps everything. `src/game/dive/` is Vex, `boss/` the bosses, `side/` the sideways tunnels, `home/` the village, `school/` the lessons, `detours/` the small games in the story.
- `src/rpg/` holds progress and prices. The save is `src/rpg/SaveStore.ts`. `heard` is a list of things that have happened once (`hear`, `heard` in `src/game/Moments.ts`). `limbs` is the moves that have been found; a save from before has none, and then `knows()` says yes to everything.
- What is said in a dive: lines in `src/story/Act.ts`, when they are said in `Moments.ts`, queued by `sim.script.say(...)`. After new lines run `node tools/plan/manus.mjs` and `node tools/plan/moods.mjs`.
- What blocks the game (talk, cards, reports) goes through `src/ui/RunFlow.ts`. A new screen needs a `<section class="screen">` in `index.html`.
- Pictures: `src/assets/artFiles.ts` for menus (`artUrl('name')`), `src/rendering/world/WorldArt.ts` for the world. New files are found by name.

## Voices

Every line has a recording in both languages in `public/audio/lines/`. They were made in ElevenLabs with the model eleven_v4 on the owner's account, where almost nothing is left until 26 January. Record a whole speaker at once with `[long pause]` between the lines, cut at the pauses, name the files `sv-k12-01.mp3`, and run `python akt.py <folder>` in `tools/sound`. Without a recording the game shows the text for as long as it takes to read.

## Publishing

Follow [the current checklist](STATUS.md) before publishing. The historical commands below are not evidence of live builds or access.

- **itch.io**: `butler push` to the channels `ny-html5` (demo page), `windows` and `android` (page of the whole game). The demo has to stay under 1 000 files: it has 960. Build with `build:demo`, `build:desktop` and `build:android`, then `tools/android/build.sh` and `cargo build` in `src-tauri`. The owner has the key and the Android signing key. Never ask for them in a chat. Itch often answers 403: wait and send again.
- **GitHub Pages**: the branch `gh-pages` holds the built game. The owner's son plays there, and the owner has asked for the whole game on it. `tools/publish.sh --preview "text"` does it. Put `<meta name="robots" content="noindex, nofollow">` back in its `index.html` afterwards. Actions on `main` cannot run: the account's billing is locked.

## Traps

- After an edit the dev server can load a module twice. Restart it before you trust what you see.
- A screen that is hidden but not switched off lies over the menu and swallows every press. That is what was wrong with the page before 28 December. `tests/screens.test.ts` guards it.
- `move` on a boss stays set while it is stunned. Look at `actionState` too.
- Things in the shaft move with `sim.travel`, and in a tunnel everything moves sideways in `src/game/side/Run.ts`. A new thing has to be moved in both.
- Daily dives and races must be alike for everybody: use `grown()` and `can()`.
