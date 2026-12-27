# Status

Spelet är spelbart från början till slut i webbläsare, med tangentbord, handkontroll och pekskärm.

| Del | Läge |
|---|---|
| Tio zoner med egna bakgrunder och sex bossar | Klart |
| Basen vid schaktets topp med sju hus i tre nivåer | Klart |
| Live-vy av Vex i vapen, ripperdoc, genetik och arter | Klart |
| 58 trick styrda av flyt och combo, 47 ansiktsuttryck, svingande lina, trickbok i Arkivet | Klart |
| Målade bilder för föremål, kort, kistor, reliker, värld, elva fiender och sex bossar | Klart |
| Inställningar för ljudnivåer, helskärm, skärmskakning, blixtar och styrning | Klart |
| Automatisk publicering via GitHub Actions | Stoppad av ett faktureringslås på kontot. Publicering sker via grenen `gh-pages` |
| Skrivbordsversion (`src-tauri`, `steam`) | Konfiguration finns, inte byggd eller testad |

## Byggtest i Randen

- Gå till en öppen tomt och lägg in en del av kostnaden. Kontrollera återstående pris och att huset har kommit lika långt efter omladdning.
- Betala resten. Följ grund, balkar, väggar, tak och belysning. Vrid mobilen under bygget. Vex ska kunna stå på taket när det är monterat.
- Kontrollera att andra och tredje nivån lägger till utrustning, lampor och flaggor. Öppna husets meny och tryck på **Se bygget**. Reprisen av första nivån ska varken ändra saldot eller nivån.

## Speltest av Vex efter döden

- Starta ett dyk och välj ett kort som öppnar en gren. Vid nästa ordinarie val ska minst en tillgänglig fortsättning finnas med. Det finns 36 mutationer för dyket och 19 permanenta egenskaper med tio steg var i tanken.
- Jämför sågtaket med en dödlig kraschlandning. Ögon och slem ska flyga åt olika håll. Vänta in glorian.
- Håll inne hopp och vrid telefonen. Spelet ska pausa och släppa knappen. Fortsätt, byt riktning och välj ett kort i det andra skärmläget.
- Hämta alla belöningar dag sju. Öppna spelet igen och välj en bonus. Varje intjänat val ska fungera exakt en gång.
- Följ sidoberättelsen från Fönstret till Ljusfesten vid anslagstavlan. De tre sista uppdragen kräver att huvudberättelsen är klar.

Kör `npm test` och bygg med `npm run build`. Webbläsartesterna omfattar stående och liggande mobilformat samt 1920 × 1080. Fysisk iPhone 16 och ROG Ally X återstår att testa. Den nya ljudbanken och musikens ursprung dokumenteras i `public/audio/credits.json`.

## Speltest av nya funktioner

- [Spela på GitHub Pages](https://rebelyouthz.github.io/ball-slem/) eller [se trailern](https://rebelyouthz.github.io/ball-slem/trailer.mp4). Videon hämtas separat.
- I Arkivet under Troféer går det att fästa ett tankkort. Väntande val ligger kvar. Efter högst tre nya händer ska favoriten finnas med. Slemnivån kan nå 191.
- Vid nivåval kan ett grundkort för rörelse, studs, vapen eller Stålhjärta få en högre grad. Kontrollera grader och tal i pausen. Ett omdrag höjer aldrig graden på ett redan visat kort.
- Välj ett dagsmål att byta vid anslagstavlan. Två av tre mål ger ett märke i Arkivet. Sjudagarskistorna räknas separat.
- Hämta kistan i Fönstret. Prata med Skarv hemma och rikta lampan. Efter ett val går uppgiften att följa under Brev från Randen. En sparfil med ett redan avklarat samtal får svara från tavlan.
- I ett vanligt dyk kan Gravtal låsas upp med en ren långlandning, tre olika huvudstudsar och ett perfekt linsläpp. Pausen visar vilka mål som återstår. Sök sedan upp Skarv. Ritningen kräver varken skanning eller slump.
- Testa även Likbil, Vårdnadstvist, Lånad framtid, Tandläkarskräck, Organ på avbetalning och Sista viljan. Kraven finns på de berörda korten och implantaten.

## Djupjakten

[Veckans schakt](https://rebelyouthz.github.io/ball-slem/?hunt=1) är ett separat sprintläge. Det byts på måndagar klockan 00.00 UTC. Alla har tre hjärtan, samma bana och högst 20 minuter. Djup bestämmer plats och lika resultat delar placering. Pausen stoppar speltiden. Vid veckoskiftet finns en kort frist för att skicka föregående veckas färdiga lopp. Träning sparar personbästa i webbläsaren.

[Resultattjänsten](https://ball-slem-djupjakten.aquaticmulberry32.chatgpt.site) tar emot styrningen och räknar djupet genom att köra om loppet i 120 steg per sekund. Delade regler ligger i `src/race/Rules.ts`. Vid ändringar av reglerna behöver både klient och server en ny gemensam version. Kör `node server/verify.mjs` med Node 24 för databasprov och omspelningar. Lokala webbadresser har enbart träning.

Tjänsten lagrar ett pseudonymt spelar-ID, genererat visningsnamn, veckonummer, bästa djup och uppgifter om senaste försöket. Den sparar inte själva rörelselistan. Webbläsaren behåller en slumpnyckel samt ett eventuellt oskickat lopp. Radera resultaten från samma webbläsare innan du rensar lokal lagring. Omspelning kontrollerar att ett djup kan uppnås med skickade rörelser. Den utesluter inte automatiserade försök.

## Porträtt och styrning

I Arkivet under Troféer låser var fjärde profilnivå upp en ny pose. Tryck på porträttet för att byta. Gamla djuprekord ger direkt namnbricka vid 4 500 m, avtagbar hjälm vid 5 000 m, simmande tand vid 6 000 m och fyr över hissen vid 7 500 m. Djupjakten har en egen rekordlista.

I Inställningar under Styrning går det att ändra tumrörelsens längd, stänga av svephopp och justera spakarnas dödzon. Standardvärdena är 100 %, på och 17 %.

## Novas filmstudio

Svara på Två kapslar i Brev från Randen och gå genom den lila dörren i ett vanligt dyk. Huvuduppdraget har förtur. Studsa på ballongen eller ta linan förbi pendeln och landa på stoppknappen. Även en miss ger en film. Under Uppdrag går det att spela om och byta scen. Arkivet visar Stuntdubbel när båda är filmade. Tre poser återskapas från sparad art, färg och utfall. Ingen video laddas upp.

## Provskjut på dockan

Öppna ett känt vapen eller en del i smedjan. Jämför en salva och fem sekunder från full plasma med nuvarande utrustning och det markerade valet. Modellen räknar 600 steg med samma eldtakt, värme och plasma som i ett dyk på torr mark. Den utgår från en stillastående måltavla som tar alla direkta träffar utan kritiska träffar, överdrift eller kedjeeffekter. Provskjutningen ger inga belöningar.

## Sista viljan och sjunde dagens val

Spara 18 syraskada genom att hålla ned med Frätande sporsäck, Dödsrossel och Gravtal. Den gröna ringen räknar ner sex sekunder. Ett stamp mot golv, fiende eller boss tömmer urnan en gång. Bossar tar 9. Håll utkik efter prästen.

Dag 7 visar förbättringar som blir möjliga med varje bonus. Valet ger resurserna utan att spendera dem. När alla sju kistorna öppnats syns märket Sju liv senare bland Troféer. Missade dagar raderar inga kistor.

## Spelbara brev

När du svarat på Spraks eko, Byns tyngd eller Två svar kan du välja Spela scenen under Uppdrag → Brev från Randen. Nästa lediga sidogång får en stjärna i ett vanligt dyk. Huvuduppdraget har förtur. Du kan gå tillbaka i rummet, lämna åt höger och prova igen senare. I Spraks eko avgör svaret om du ska landa på två isplattor eller spela död. I Byns tyngd landar du på tre olika rötter. I Två svar turas du om med Nova. Hoppa två gånger på dina gröna slag. Varje slag ger en chans inom 130 ms åt vardera hållet.

Scenen är ett andra sätt att slutföra brevet. Den ursprungliga kistan kan hämtas en gång. Gamla avslutade brev går att spela om. Dagens dyk och Djupjakten har inga sådana dörrar.

## Gripens post

Välj Gripens kvitto, Returfrakt eller Sista skiftet i Brev från Randen. Kasta linan när ringen blir grön. I Gripens kvitto avgör ditt svar vilket paket du ska hämta först. Båda behövs för att spela upp de fyra saknade sekunderna. Returfrakt sparar leveransen till kliniken eller Nova också om du stänger spelet. Gå fram till mottagaren i Randen. I Sista skiftet får den nya klicken uniform eller postrunda.

## Fönstret och Ljusfesten

När ett brev är besvarat kan du välja Spela i Randen. Hoppa i de markerade ringarna. I Fönstret hämtar du glödlampan vid tanken och sätter upp den vid hissen. Klicken i burken minns hur ditt senaste vanliga dyk slutade. I Ljusfesten tänder du tre hus i valfri ordning och hoppar vid tavlan för ett extranummer. Vex upprepar sitt vanligaste trick medan tårtan flyr från skeden. Öppna Ljusfesten under Uppdrag för att läsa de personliga eftertexterna. När spelet sparas följer den pågående aktiviteten med.

## Slem på rörliga ytor

Droppar landar på den första ytan de korsar. På gungbrädor följer pölen, droppet och trådarnas fästen brädans lutning. Snabba väggträffar slungar tillbaka två små droppar. Trådarna hänger ned under sin egen tyngd och dras åt när Vex hoppar. I WebGL fångar den våta kanten ljus från omgivningen.

## Fånga ditt öga

Det första vanliga dyket från toppen efter uppdateringen börjar med ett öga på rymmen. Hoppa efter det, rulla genom gravkransen eller vänta två studsar. Alla tre vägar leder till samma kista och ger olika bilder i Arkivet → Troféer → Båda med hem? Där kan du boka en omspelning. Scenen förbrukar ingen resurs och ger inga extrapoäng. Hissen, sparade dyk vid utposter, Dagens dyk och Djupjakten påverkas inte.

## Fiendens sista ord

- Dela en fiende med närstridssågen eller en rakbladsskarp dash. Halvorna skiljs åt i olika vinklar med en tråd emellan. Ett hjärta eller en mutter flyger ut.
- Slå ut en fiende med ett markslag. Glorian kommer ner så hårt att den plattar till offret en gång till.
- Tajma ett hopp vid en dödande huvudstuds. Löständerna försöker ta en sista tugga.

Avsluten använder den befintliga tiden på 0,55 sekunder, med samma skada, poäng och fynd som tidigare. De använder ljud från spelets ElevenLabs-bank.

[Se ögat och de tre avsluten i slow motion](https://rebelyouthz.github.io/ball-slem/avslut.mp4). Stående klipp i 720 × 1280, renderat från spelmotorn. Fienderna placerades ut för filmen och de dödande träffarna utlöstes direkt. Ljudet är klippt till slow motion med musik och effekter ur spelet.

## English audio and assisted landings

English is the default on a fresh install. Settings keeps Swedish available. Open with `?lang=en` to select English on a previously Swedish profile. A saved language choice survives reopening.

Dr Kaelen calls “Up!” as the landing window opens, then “Down!” just before impact if you have raised the stick. The first three guided landings you survive get short spoken feedback with subtitles. Existing players can select Settings → Show all tips again. Turning off spoken dialogue keeps text and creature noises. Audio is generated for the game and served locally with no speech API at play time. Generation IDs are in the credits files under public/audio/lines.

## Voices from the Rim

The introduction and the first two rescues have 21 recorded lines across seven scenes, with English and Swedish audio. Tap the speaker to repeat a line. Subtitles work even when audio is unavailable. Reduced motion disables word highlighting. The Archive → Memories lets you replay unlocked conversations without changing your save or receiving rewards twice.

## Landing practice

In Settings, choose Practise. Drag the green stick, move the left stick or use W and S. Try slow motion first, then full speed. Results show the grade, the timing of the catch in simulation milliseconds and a clean streak for the selected speed. The drill uses a fixed ledge, base timing and the regular landing judge. It does not award XP, affect records or use tutorial attempts. Leaving cancels any pending spoken feedback.

## English trailers

[Main trailer](https://rebelyouthz.github.io/ball-slem/trailer.mp4) and [portrait finisher reel](https://rebelyouthz.github.io/ball-slem/finishers.mp4) use staged in-engine captures. The main trailer includes two recorded lines from the introduction. Gameplay does not download the videos. The previous Swedish versions remain available via README.sv.md.

## The mast and the refinery

Static and Lye join the voiced English cast. The Archive now offers thirteen English scenes, including the rescues and both stages of the return home. A saved game that already cleared these chapters can replay the recordings immediately. The Swedish version keeps its seven recorded scenes and uses text for the remaining ones.

## Through the Heart

All 95 lines of the main campaign now have English performances, with 29 scenes spanning the introduction, rescues, return visits, buildings and ending. Replay unlocks after each corresponding story event. The Archive never grants campaign rewards. The separate letters, optional conversations and ending afterthoughts are outside the main script.

## Chapter playback

The Archive groups recorded scenes by chapter, with character portraits and a control for playing unlocked scenes in sequence. Auto follows the audio clock and allows reading time for missing or muted lines. The toggle affects replay only. Switching from touch to controller no longer restarts a line.

## Warning sounds and reactions

The mixer has 84 original effect takes. Spikes click when armed and strike at the damaging threshold. Jellyfish signal their charge 450 ms before discharge at normal speed. The Heart, pools, waterfall curtains and bursting gel each have dedicated recordings. The mixer reserves space for warning cues in busy fights. Vex can snore, snicker, squeal, belch, blow a kiss or make a dazed grunt. These clips use the voice slider.

## Vex outtakes

Six title interactions combine character performances with spring motion, bouncing gel or floating hearts. Reduced motion keeps the expressions without the new bursts. Each new face goes into the Archive under Trophies. The first complete set is worth four profile merits, equivalent to one level. Replaying a face does not award more points.

## Side conversations and the recovery tank

69 new English performances cover all conversations triggered by memories, everyday village chats, the early Overseer encounter and Kaelen's 15 recovery lines. An intentional pause in the sample scene stays silent. The subtitles follow the recording and the village bubble stays up for the full reading. Only the last 12 decoded dialogue clips are retained alongside effects and landing cues.

## Letters from the Rim

The nine English letters now have 54 recordings, including the initial messages, conversations, questions and both possible endings. Use Read aloud on an active quest or Listen to letter on a returned letter. A replay only includes the ending you earned. It cannot change a choice or open a chest. Radio replies use the actual sender's portrait and voice.

## The recovered tape

Archive → Memories plays individual fragments or the complete collection in story order. Vex narrates 14 recovered memories. The seven conversations are attached to the relevant clues only after they happen at home. Auto playback gives Kaelen a moment of silence before he answers. The 40 new English takes also cover the twelve side-room routes, Nova's film shoots, deliveries, first encounters and returning saves.

## Field radio

The ten zone transmissions, eight Gripper chase calls, six individual boss entrances and two outpost messages have new English performances. Archive → Memories → Play radio log uses best depth, including on returning saves. The HUD uses the sender's color and a small playback line driven by the audio clock. The first transmission waits for the loose eye scene and leaves space for coaching.

## Six regular dive stunts

Archive → Tricks shows the best distinct-head streak, six stunt conditions and personal counts. The second distinct head puffs Vex's cheeks twice. The third earns Hat trick and a wink. Landing, taking damage and starting another dive reset the flight. Wall bug, Dental floss, Free haircut, Return postage and Defibrillator each use their own movement or weapon checks. Each first discovery contributes one point toward the profile. Repeats only increase the recorded count. Daily and ranked attempts are excluded.

## Voices from the Rim

[Watch the English cast reel](https://rebelyouthz.github.io/ball-slem/voices.mp4) · [Timed transcript](https://rebelyouthz.github.io/ball-slem/voices.vtt)

A 40-second portrait cut with nine characters, word highlighting and the game's own effects. The video is a separate download. Opening the game doesn't fetch it.

## The daily board and Splice's waiting room

Three additional goals rotate in when eligible. Floor is lava requires a 150 m best and three different heads in one flight. Second-hand body needs the Parasite hijacker equipped. Break out and connect to a rope before landing. Visiting hours unlocks after a run and a completed clinic. Talk to Splice by the patient with ticket 01. Removing the implant replaces an unfinished goal without spending the free swap. Completed jobs and earned badges stay earned.

## Your next dive

The regular pause and results screens show the next permanent depth reward and its distance from the saved best. Expand it for a daily objective, story lead and newly unlocked chest. Random blueprint icons disappear from previews once the pool is empty. The stunt-exclusive schematic stays exclusive. Beyond the last chest the tracker follows the remaining depth cosmetics.

## More mutations with variable rarity

Nine cards can now roll a variant. Reinforced membrane heals 5–10 HP per new 100 m mark. Air acrobat allows a late jump for 200–260 ms, Headhunter gives 10–18 plasma per bounce, Acid skin blocks 68–80% of hazard damage and Crystal magnet guarantees 250–350 px of reach. The last four start at Uncommon. Higher grades use the remaining relative weights. A redraw changes the selection without a second rarity roll. The first hand always includes a movement, weapon or health change you can feel immediately.

## Yo-yo

Swing above a real enemy. When the gold ring pulses at the turn, let go and steer onto that same head. Vex panics first, then looks smug. A fresh cast, damage, landing or another target clears the attempt. The Archive records each success in regular dives. No targeting assistance or extra damage.

## Negligent discharge

A completed airborne gun toss cues a blue flash and haptic tick. Fire within 0.65 seconds and hit before touching down. Only that volley qualifies. Direct hits with wire or rail, projectiles, clones and ricochets all share one credit. Holograms, blocked pellets and invulnerable bosses do not qualify.

## Construction, from the first slab to the lights

The crane brakes each load, the contact shadow tightens and the last bounce settles. Wet stone catches the moving torch and the nearest working lamps. The first power cable connects after the roof seats. Nearby talk buttons move above the work and the HUD names each step. Payment and roof timing are unchanged. Reloading after payment restores the finished, powered building.

## Repeatable boss patterns

Arena attack choices, surprise placements, healing drops and the real mirror image now use a separate stream per dive seed, boss and endless round. Attacks still track player movement. Extra cosmetic or shaft rolls cannot advance this stream. The active move belongs to the individual arena. The regression checks compare the two final bosses with and without unrelated random draws.

Repeated head bounces also respect the existing boss patience limit. Once it is reached, extra bounces still deal damage but cannot keep resetting the stagger clock. The telegraph still plays before the attack begins.

## Reading the Prism Seraph

At 2,550 m the warning ray now stops at the first ready mirror in its path. Mint arrows run back toward the Seraph. When the ring tightens and the line turns white, aim has locked. Step out of the way. Drawing the preview never triggers the mirror. Landscape radio captions now use only the space needed by the line. The skilled test pilot uses the same mirror tactic.

## Touch button layouts

Settings → Controls → Touch buttons → Move uses the real sizes and safe area. Drag Jump, Dash, Rope or Parry, or tap a button and then tap a free spot. Rotate to edit the other orientation. Save keeps both layouts on this browser. Reset only clears the current orientation and Cancel discards unsaved edits. The two sticks remain fixed. A layout that no longer fits uses the original positions. Depth Rush keeps its dedicated controls.

## Depth Rush rivals

Ranked dives take a snapshot of the next rival and the weekly top 100. Ties share one marker. The HUD counts down to a tie, then calls for one more metre. Vex glances toward nearby records and celebrates a pass. Pause and results show marks passed and the next target. Ranked records update only after verification. Rival display is optional and never affects replay inputs or scoring.

## Depth Rush standings

The public score service now returns a ranked player’s two neighbours on each side, even outside the first 100. Ties use depth alone, with stable row order for the neighbourhood. No additional identifiers or save data are public. The board updates at the weekly reset, displays local time and supports shoulder-button scrolling. Tested a shared 111th place and 100 replays in the local server verifier. No changes to the course, replay version or database schema.

## Depth Rush rematches

Dive again starts the same mode directly. Ranked rematches wait for verification and request a new ticket, with a return to the board if a pending score needs attention. Paused runs cannot resume while submitting. Vex reacts to the actual last frame, including a missed first gap, last steel ledge direction, breakable glass, blade or the full shift. Saw and crush splashes match the cause. Local browser tests used intercepted ranked requests and checked that a practice rematch, two ranked runs and a return to the title preserved the campaign balance.

## Depth pins

A verified personal result earns a cosmetic enamel pin in the Archive. Each rules version stores its best verified depth locally, separately from borrowed and campaign saves. A weaker week or offline practice cannot replace it. Delete my results clears the current pin as well. A warning appears in the final 20 minutes before the weekly reset. The server already allows 15 minutes for uploading dives completed before the cutoff.

## Full-length analogue replays

When a ranked run exceeds 25,000 input changes the client switches from step and command pairs to one command byte per simulation tick. The largest upload uses 192,000 base64 characters plus metadata. The verifier still checks command values, length, elapsed time and the terminal frame. Existing sparse runs and pending scores remain compatible. The local Worker test submits a simulated full shift with 144,000 input changes and compares the verified result with the original simulation. This test never submits to the public board.

## Wet ledges in Depth Rush

The course now lends the existing slime simulation a pair of contact surfaces per visible row. Landings throw a fan of droplets, moving feet smear the gel, and jumping or rolling off a lip pulls it into strands. Shattering glass releases its coating into the shaft. Splatters, particles, shadows and loose eyes follow the same ledges as Vex. Metal blades and healing gems have distinct silhouettes and local glows. The score verifier has no dependency on these surfaces. A 5,000-tick comparison checks that the rendered run and the scoring rules end in the same state.

## Depth Rush gameplay clip

An eleven-second English gameplay trailer follows one simulated practice run from the first drop into the next zones. Captured from the game at 30 fps with an automated pilot, a trailer title and depth readout, plus a separate mix of the game's original dive music and effects. The footage is not a submitted score. The MP4 loads only when opened.

## Original gel sticks in the touch editor

The two static stand-ins introduced in the layout editor have been replaced with the game's green and orange GelStick controls. Both previews stretch, tear, shed drops and settle like the originals. Preview touches stay local to Settings. The game keeps its existing stick artwork, pointer handling, travel and flick detection. Checked simultaneous long drags in both orientations, including pressing action buttons during the drags.

## Four living action buttons

Jump, Dash, Rope and Parry have distinct shapes, colours, English and Swedish names and matching tutorial pictures. Eleven faces cover idle blinks, alternating taps, holds, release and tired attempts during recharge. Brief taps leave a visible response after release. Each key reuses nine drops, skips the splash for reduced motion and holds its original hit area throughout. The Dash rim shows cooldown, and Parry shows available plasma including free casts. The editor uses the same keys without issuing gameplay input.

## Stretching gel strands

Loose threads bow slightly under their own weight, straighten under tension and shed two linked beads when they snap. Reduced motion skips the extra drops. Input travel, tether, stick art and both tear and return thresholds are unchanged. Replayed the same four-finger sequence before and after the button work at 393 × 852 and 852 × 393. Both sets of stick centres, movement and aim values, fire, Jump and Rope states and release values matched exactly.

## Action button expressions

Nine new expressions bring the total to twenty. Rope checks the same angle, speed and timing upgrades as the swing itself. Parry shares its range and cost with the ability and checks for incoming shots. The two success faces come from confirmed actions. Jump reacts to tricks and the upgraded fall threshold. Dash celebrates recharging. Idle glances and bubble gum also work in the editor. Reduced motion keeps gameplay signals and skips idle antics and facial bounce. Tests cover both swing directions, fall thresholds, incoming shots and the short idle sequences.

## Gel button sounds

Twelve original edits from the game's ElevenLabs recordings share a single 42 KiB file. Jump, Dash, Rope, Parry, a blocked tap and peeling away after a hold each have two takes. Gameplay sounds retain independent cooldowns. Silent during speech, mute and heavy action. Verified the decoded slices in Chromium and tested all four keys and a long release in the touch layout editor.

## Timing cues on the rope and incoming shots

The gel strand turns gold and gains a small star during the perfect release window. Its beads accelerate downhill along the rope, slow on a level strand and reverse with a short lag. Gold brackets highlight just the closest approaching projectile when Parry can send it back. The ability still reflects every nearby hostile shot. Tests cover direction changes at 30, 60 and 120 Hz, interpolated player positions, plasma limits, fever, scrap volleys, hijacking and the bridge.

## Head Office, Hanging Jury and Dead Letter

Three new discoveries in The Archive → Tricks. A perfect swing sets up a head bounce. Reflect a shot while swinging, then let that round land the killing blow for a two-stunt combination. Dead Letter folds the defeated creature into an envelope with a skull seal. Its eyes miss the post. Each new discovery grants one profile point in regular dives. No extra damage or change to competitive scoring. Tests cover a complete parry and kill, missed attempts, repeat credit, flight resets, dummies and daily dives.

## Stunt School

Two repeatable drills use the 120 Hz swing solver, release test, projectile range and real player art. The second drill puts a live parry window before the release window and previews the Dead Letter finish. The school has separate actors and input, a session streak, quarter speed and full speed. It never writes to the stunt record or spends plasma. Tested a two-finger double in both orientations and the keyboard sequence from the archive, including returning to the stunt book.

## Stunt goals and dive report

The stunt book lets you track one optional goal. The profile stores it across sessions and clears it on a qualifying success. The dive keeps a separate record of stunt counts, first depth and discoveries, including across outpost suspends. The report reads the log without awarding anything. Daily dives, Stunt School and Depth Rush leave the goal untouched. Verified the portrait map with five upcoming targets including four separated by just one metre. Pins and metre labels stay separate.

## Stunt mutations

Forty mutations now enter the draft. Kickback, Skull Punch, Sling Slug and Blood Refund have painted illustrations and scaling stats. The chosen tier survives checkpoint saves. Tested repeated targets, daily isolation, missed releases, a three-shot parry, cooldown limits and checkpoint recovery. Checked the English card layouts at 393×852, 852×393 and 1280×720.

## Permanent stunt traits

Added four illustrated traits with ten ranks each. Growth cards show the offered rank and compare current and next values in the same line. The four bonuses are fixed when a regular dive starts and excluded from daily and competitive dives. Verified the rope preview against the throw, the parry cue against reflection, catch damage against a second volley, and perfect flip protection against ordinary bounces and longer immunity.

## Tank catalogue

Expanded the existing favourite selector in Trophies. It now shows artwork, rarity, current rank, the next stat change and completed traits. Filtering and pinning preserve the open panel, focus and pending hand. Tested all 23 traits, a rank-ten trait, switching filters and toggling a favourite in portrait, landscape and handheld layouts.

## Dash, slam, reflection and landing cards

The draft now contains 44 mutations. Four new cards have scaling rarities and original paintings. Teeth, letters and the Sling Slug shot use dedicated animated art on the normal projectile path. Tests cover a physical slam, timed pickup attraction, reflection kills, immunity to dummy targets and free parries with zero plasma.

## Reactive card faces

Added six new expressions and linked eight mutation effects to the four gel buttons. The buttons use simulation events, including actual healing and confirmed kills. The small watch beside Vex works with the touch controls hidden. Checked the clock, the priority of a live incoming shot, a touch parry at zero plasma and its return to empty in portrait and landscape. No changes to stick rendering, input ownership, thresholds or release behaviour.

## Painted touch controls

Jump uses a spring, Dash uses paired chevrons, Rope uses a grappling hook and Parry uses a shield. The four WebP icons also appear in touch prompts, the editor and Stunt School. Short event badges sit on the rim so that the action icon and label remain visible. Recharge progress uses the circumference of the new ring. The saved layout, touch zones, pointer handling and both sticks are unchanged.

Tested both mobile orientations with the two sticks stretched until the strands broke, then with Jump and Rope held together. Releasing all four contacts cleared every input. Also verified the parry and release timing in Stunt School, the charge at zero plasma and bonus indicators in play.

## Both eyes home?

The first ledge's eye prompt and result now share the objective strip. This keeps the zone name clear in landscape and restores the previous objective even when Vex stays on the ledge. Selecting a pose in the Archive repeats the scene on regular dives until you get the photo or cancel. A full set is worth one profile level, including for existing collections. Checked target selection, a missed pose and the return to the outpost objective on a simulated phone.

## Brass and gel buttons

Four new paintings replace the framed symbols and nameplates. The wet centre reacts to pressure inside a stationary brass rim. The high-contrast names, timing cues and recharge rings stay legible during the press. Dash is between Rope and Jump in both orientations. Jump moved up slightly to keep the arc clear of the aim area. A 12 CSS pixel gap above the aim zone prevents the browser from redirecting near-edge touches to Dash. Old custom layouts keep their saved positions. Stick art, physics and pointer handling are unchanged.

Checked six touch viewport sizes from 320 × 568 to 1280 × 720, including both orientations at 393 × 852. Dragging from the stick across Dash and starting at the edge did not trigger a dash. A second finger activated Dash during sustained fire.

## Tentacle Tax, Aftershock, Pressure Cooker and Last Rind

The four illustrated additions bring the dive catalogue to 48 mutations. Their rarity rolls, stat lines and effects use the same formulas. Suspended runs retain the three-trick charge and whether the protective rind has broken. Older checkpoints start with empty pressure and an unused rind. Tested rope range and release, delayed damage while scrolling, partial charges, failed and bonus shots, and protection order across a checkpoint. Reviewed the English draft at 393 × 852, 852 × 393 and 1280 × 720.

## Seeing card effects during a dive

Added a three-light weapon gauge and a Last Rind indicator within the existing HUD. Hooked pickups trail teal droplets, a contracting ring marks an impending aftershock, and two pieces of the heart fly apart when Last Rind saves Vex. The pulse follows both shaft scroll and sideways travel. A change of room cancels it.

Card details in pause, outposts and reports now show the illustration and rarity together with actual dive counts, stored trick names and protection status. Outpost saves retain the counts. Checked four screen sizes, including 320 × 568, and tested both chamber transitions and save restoration.

## Four new tank traits

Wall Spring, Bridge Toll, Emergency Jam and Backfeed bring the tank to 27 permanent traits and 270 ranks. The four bonuses use the existing regular-dive snapshot and stay at zero in daily dives and Depth Rush. Added tests for wall kick direction and reset, bridge magnet range, reflected versus friendly shots and the jar's zone limit across a save. Checked English choices in portrait, landscape and handheld layouts and picked the tenth rank of Emergency Jam.

## Build goals

A regular dive's mutation list can be saved as a goal from the report or the Archive. Tracking follows card IDs across languages, includes prerequisite cards, skips obsolete IDs and survives reloads. The level-up screen shows count and stars, with a short message on the last pick. Tested in portrait down to 320 × 568, landscape and a 1280 × 720 layout. The controller and touch inputs are unchanged.

## Mutation book

Four branch tabs cover all 48 mutations. The book displays artwork, base and best grades, stat previews and prerequisite order. A path can replace the tracked build and can be cleared. Each completed branch contributes one profile point. Verified regular versus daily picks, old saves, every refinable card, profile points and the five-step Supernova path. Tested the book at 320 × 568, 393 × 852, 852 × 393 and 1280 × 720.

## Card stunts

Four illustrated medals bring the Archive to 15 stunts. Level-up diamonds follow the tracked stunt and coexist with build stars. Tests cover loot arriving after release, targets in one wave, paid shots on the rope and parrying just inside or outside the five-second window. Verified the Archive, overlapping goals and daily exclusions in the browser.

## Acid Rain and card pairs

The Archive can track both halves of a combination. Regular dives record a discovery on contact and preserve hit counts through checkpoints. Acid Rain follows scroll, ledge motion and tilt. Tests cover activation, expiry, room changes, damage limits, targets below the floor, suspended runs and profile credit. Checked card markers with both stunt and build goals at four display sizes.

## Loan Shark

Reeled loot banks one bait for Pressure Cooker. The shark launches with a charged shot, turns toward a target and can retarget if it dies. Lethal hits use the bite finisher. Unspent bait survives a checkpoint. Only first contact earns profile credit and triggers the discovery toast for either pair. Tests cover protected targets, spending, reloading, expiry, turning and changing rooms. Verified both Archive entries and draft markers in portrait and landscape.

## Heart Stitch

A countdown beside Vex shows the parry window. The two halves close and pick up three stitches on a successful reflection. The shield absorbs one ordinary hit, after scrap and mirror protection. Pause and the dive report show the current state. Tests cover late, empty and multiple reflections, the damage exclusions, the saved time window and carrying an intact shield through a checkpoint. The three pairs fit together in the 393 × 852 phone layout.

## Archive navigation on handhelds

Switching to a gamepad keeps Archive shelves open, including the selected mutation and grade preview. Navigation ignores buttons in collapsed panels even in browsers that expose their geometry. Verified switching from mouse to D-pad, tracking successive pairs, reloading the saved goal and changing a Mythical preview to Legendary on a simulated Ally layout.

## Profile progress in dive reports

The expandable profile row uses the same sources as the Archive. It distinguishes the equipped title from actual rank gains, previews the next portrait and keeps per-source gains across suspended dives. Village progress while suspended stays out of the dive totals. Checked a level-up with five points, the zero-point hint, 320 × 568 and 393 × 852 portraits, 852 × 393 landscape and 1280 × 720.

## Three animated portrait frames

Card pair discoveries unlock a dripping acid frame, chomping shark teeth or a beating stitched heart. The frames follow the player's pose and helmet and support reduced motion. Tested locking, switching, saving and removal, a reload into the pause report, all four viewport sizes and the swimming tooth accessory.

## The last look

The existing 1.45-second death sequence now samples actual slime thickness and platform tilt, with a damped bounce, an elastic strand that snaps into beads, eye contact and distinct ghost reactions to saws and falls. Verified with fixed-step collision tests and in-engine captures of all three endings.

## Last Looks

Six illustrated reactions and 18 captions cover the final hit in regular dives. The album records the latest depth and count per cause from this release onward. It excludes the lab introduction, daily runs, races and saves by extra lives or Last Rind. Selecting an unlocked print plays an existing Vex vocal reaction and toggles a favorite on the profile. Checked the report after a fatal bullet hit, selection across four screen sizes and persistence through reload.

## Chatterbox

Added a 24 MW wetware implant with a rendered inventory portrait, articulated plates and a wet metallic bite using the game's sound bank. Gold releases launch a single set of teeth. A missed catch gives no plasma. Tested the rope release, MK scaling, excluded targets, target loss and room transitions. Verified purchase in the clinic and inspected four viewport sizes.

## Dental floss and Open Wide

Dental floss awards a Chatterbox blueprint once. Old stunt records qualify when loaded. Tracking can be toggled in the clinic and survives a reload. Open Wide uses a separate flight flag so it can share a flight with a head bounce. Tested interruptions, full plasma, earlier saves and repeat awards.

## The clinic's glass eye

The Chatterbox demo uses the in-game articulated teeth against a spring-mounted glass eye. Vex watches it, bites and catches the teeth. Replay on tap uses the game effects bus. Checked the implant selection through screen rotation, a 320 × 568 meter layout, both tracking states, replay and reduced motion.

## Genetics paths

Numbered the missing pods in each branch. The path accounts for shared prerequisites and rank pricing. Verified the full purchase sequence for all 18 specializations against the actual shop. Checked the five steps to Hook through rotation and at 320 × 568, 393 × 852, 852 × 393 and 1280 × 720.

## Ghost Train

Three passengers follow Vex on damped springs. Each shaft lantern empties once and a gold release sends the crew after up to three distinct enemies. Waiting ghosts and hits survive suspension. Verified actual attachment versus aim, bare hooks, interrupted attacks, profile credit, resumed dives and competitive exclusions.

## Night Shift

Three residents move in after a Ghost Train hit. Their portraits and replies temporarily use the village goal panel so a nearby doorway cannot hide the text. Verified the first meeting by jump and rope, repeat visits, saved selection, dismissal and camera motion. Checked the Archive on simulated 320 × 568, 393 × 852, 852 × 393 and 1280 × 720 displays and after reload.

## Optional today

Appended three jobs to the existing daily pools, retaining saved slot numbers. The regular pause and dive reports show all three jobs, targets, hints and badge progress. Tested eligibility, repeats, full plasma, an implant change and competitive exclusions. Checked the panel at 320 × 568, 393 × 852, 852 × 393 and 1280 × 720.

## Ghost Train practice

The new Stunt School exercise uses the swing physics and gold window from normal play, with a staged three-bat chain. A tracked Ghost Train goal selects the exercise from the Archive. Verified release timing at 30, 60 and 120 Hz, slow and full speed, plus touch and a simulated Ally LB release. The drill does not record a stunt. Separated the daily and stunt report selectors so they can be opened and tested independently.

## Snapback

A perfect swing with Hooked and Sling Slug primes the next dash. The glob sweeps for hits in travel order and the original slug still fires. Tested at 30 and 120 Hz and in a single long step. Verified timeout, a room transition, suspending the charge, first-hit credit and frame selection after reload. Field-tested the animation in a staged three-drone encounter.

## Blood Money

Tracked coins from the dash magnet through pickup, including late arrivals. Verified damage on the return, no manual parry credit, reload after spending one guard, partial charge at an outpost and no charge from other pickups or daily dives. Tested the returning shot in the renderer and all six profile frame choices across the four display sizes.

## Pair previews

All five pairs share one on-demand canvas in the Archive. A locked frame opens the matching preview. The stage uses a separate actor, the in-game effect drawings and the effects bus. Verified switching demos and tracking pairs after rotation without writing unlocks, gamepad navigation and refocusing, plus the compact layout at 320 × 568.

## Card pair showcase and focus

Published an 18-second English showcase drawn with the Archive previews and original game sound effects. Only the direct video link downloads the clip. When opening a pair from a locked frame, hover now waits for an actual pointer move or press before it can replace the selected target. Reproduced and verified the mouse-to-gamepad switch with Blood Money, including moving left to track, confirming, moving right and replaying with reduced motion.

## Wild Builds

Six cross-system recipes live under Archive → Trophies. The first activation of each in an ordinary dive earns one profile point. Previous saves have no activation history and start at zero. Tested all six triggers, duplicate use, exclusions and reload. Checked the English shelf at 320 × 568, 393 × 852, 852 × 393 and 1280 × 720.

## Wild Build tracking

One shared card goal powers the Archive, level-up offers and the pause checklist. A recipe also marks species, implants and outpost relics. Verified switching all six builds by touch, replacing a goal with Blood Money, gamepad selection and stop, the Last Will checklist with and without equipment, the urn timer and clearing from pause. Only regular dives get hints.

## Hearse

An eight-piece scrap wheel can bank once in a regular dive. It keeps spinning in flight, rolls on tilted platforms, stamps a wet trail and blooms into a wreath. Vex waves with the spring-driven free hand. The grapple, landing and stunt poses retain priority. Checked a three-target bank in the game renderer, a broken slope, one hit per target, room changes, scroll and cleanup. Daily challenges keep the original trajectory.

## Group Discount

One Hearse hitting three distinct enemies earns a fifth card stunt medal. Training dummies do not count. Verified nonlethal hits, goal completion, the new medal and touch selection in four layouts. The 5.5-second clip uses a staged three-spider encounter from the game renderer at half speed with the game's own effects mixed for the replay. It loads only via its direct link.

## Organs on Credit

Myco can now defer Death rattle on a rope takeover as well as a dash in a regular dive. Follow the trajectory marker and jump on the lime signal during the last 0.45 seconds. The courier takes four wet steps to deliver 18 acid damage. Verified both entry paths, a missed window, no double payment, room changes and the exit animation on a portrait stage.

## Borrowed Future and Late Fee

Chrono-Zero's echo now winds up on a pocket watch. The guide shows the saved direction, gold range threshold and the time until firing. In ordinary dives hits use the first contact along the path and only the part of a step after 0.7s. Late Fee rewards hits beyond the gold mark. Checked at 30, 60 and 120 Hz, on a room change, on a miss and against two targets in reverse order.

## Custody Battle and Paid in Full

The sitter gets its own squash, wince, glare and weary expression while the player keeps control. A bouncing clone holds up a bill and throws it into the air. Catch it before landing for Paid in Full. Observed the delivery and stamped receipt in the game renderer. Tests cover no XP, plasma or gems, the full firing penalty, one credit, ground contact and Nova.

## Last Rites

Last Will now carries an animated urn, a six-second clock and an audible final-second cue. A hit during that second earns Last Rites. The priest loses his prayer book in the blast. Tested a full slam in the renderer, an early hit, empty release, half damage against a boss and cleanup on room changes.

## Fear of Dentists

The detached orbital saw now has an enamel tooth and changes trail colour from mint to gold at turnaround. During ordinary dives its return bends towards the moving player, with path checks for contacts between frames. Verified one hit per direction, one Return postage credit even after a dummy, camera adjustments, a bounded trail and the missing blade returning after 0.8 seconds.

## Wild Builds replay

The Archive plays all six combinations on demand in a 19.2-second English reel. The footage uses staged encounters, the game renderer, slow motion and a custom mix of the game's own effects. Verified no video request before pressing play, inline playback, rotation, pause and resume, stopping on shelf collapse and removing the player when leaving the tab. Tested 320 × 568, 393 × 852, 852 × 393 and 1280 × 720.

## The Window

The Rim remembers all six final expressions. The specimen watches Vex, hops in its brass and glass tank and performs a pinned or recent Last Look after training. The shaft route lights the jump instead. Both paths use the existing letter progress and jump event. Verified saved lives, daily exclusions, switching favourites, distance and replay timing.

## Reunions

Gold from a final hit remembers its own Last Look and plays a miniature scene above the ledge. Each distinct recovered face earns a permanent merit. Tested saving, resuming, repeated pickups, daily isolation, older unmarked lumps, preservation of a larger stash and the album on four viewport sizes. The recovery text now reports actual healing.

## Wake Crasher

A dash through lost gold releases a blast with a radius of 175 game units. Tested path crossings, blink, rope reels, near misses, subsequent pickups, friendly fire, dummies and the stunt goal. A staged encounter with two enemies and two incoming shots produced two kills and one recovery. Movement and input settings are unchanged.

## Rest in Pieces

The frame tracks six unique recoveries, persists across sessions and respects reduced motion. Last Looks and Wild Builds share a single inline video player. The new English 13.6-second reel combines the six rendered jar performances and a staged Wake Crasher encounter with a fresh mix of the game's original sounds. Tested on-demand loading, rotation, switching reels, closing the shelf, frame selection, reload and pause portrait.

## Tooth Fairy

The sixth card pair adds a flying courier to a slam without replacing either of the original projectiles. Tested reach, pickup filters, real landings, one payout per delivery, the first-use frame and profile merit, and a non-paying Archive demo. Daily and ranked runs are excluded.

## Cold Snap, Skull Skates, Lunch Box and Ghost Skin

The tank now offers 31 permanent traits with 310 ranks. Four new illustrated cards use the existing hand, favourite guarantee and rarity system. Verified clamping, actual rope releases, distinct heads, one chest payout, protection duration and daily exclusions. Tested offer selection and favourite persistence on mobile layouts.

## Tank presentation

Permanent cards have rarity-coloured glass, progress lights, a favourite star and a distinct sound at max rank. Filters and the favourite countdown stay in sync after a redraw. The dive report and Archive recognise pending choices and a full tank. Tested all 31 entries, a guaranteed third hand across reloads, a pending favourite, final-rank selection and layouts from 320 × 568 to 1280 × 720.

## Full Shift

Three additional daily jobs check real slam impacts, manual parries and the lamp at the lift. The third completed task awards three permanent shards. Preserved previous slot numbers, unfinished goals, swaps and the two-goal badge. Tested payout across reloads, upgrading a completed board, unlock conditions, daily exclusion, rollover and four viewport sizes in the quest log and pause report.

## Moving splashes

Landing fans follow the deck normal and carry the actual lateral and angular motion of the hit surface. A bead can skim into a slope or get picked up by a rising edge. Secondary droplets now start on the same tick even across the end of the particle pool. Added coverage for both slope directions, moving edges, rocking decks and pool wrap.

## Sticky takeoff

Beads slide along the curved gel between Vex and the rock. They keep moving through reversals and split at the tear, with a shorter recoil on the shorter half. Takeoff spray follows tilted ledges. Tested gravity, reversal, scrolling, cleanup and release position at 30, 60 and 120 physics steps per second. No changes to touch controls.

## Gravity and drips

The pool at Vex's feet matches the slope. Hanging beads swing on rail acceleration, settle towards world down and launch from the same tip used by the liquid mask and Canvas fallback. Tested both slopes, braking, pool reuse, release position and lateral velocity.

## Balance and skid

Two more full-body recoveries use the existing stance and face rigs. Vex leans downhill on a sloped landing, or lags the deck on a fast rail catch. Six expression sequences play through the impact, overcorrection and recovery. Jump and dash interrupt the pose. Existing graded falls and rolls keep priority. Checked both directions, a slow rail, interruption and every pose curve.

## Wall runoff

Wall impacts fan into the shaft and carry Vex's vertical momentum. Sliding can feed an existing trail even when the opposite wall is splashed. A wet tip grows, narrows and sheds linked drops from the same position in both renderers. Tests cover mirrored spray, the 60-trail limit, fixed roots, finite runoff and matched release positions and speeds at 30, 60 and 120 Hz.

## Wall peel

The wet side of the membrane lags a wall slide, then springs free. Vex flinches and looks back after a collision. Firing, damage and tricks retain their own reactions. Wall vaults after a rope launch now draw strands too. Only the centre strand cues the tear sound and only under tension. Covered both directions, slide reversal, contact speeds, expression priorities and the silent timeout.

## Bank Shot

A wall kick or rebound from a rope throw opens a one-second window for an airborne parry. Aqua arrows mark a shot inside the existing gold brackets. A successful volley counts once, can chain into Dead Letter and supports the regular stunt target, profile and dive report. Landing, damage or attaching a new rope cancels the setup. Excluded from daily and competitive dives.

## Bank Shot practice

Stunt School now has a fourth lesson. Select Bank Shot in the Archive for direct entry. Practise a wall jump, read the incoming brackets and reflect the shot into the bat. Uses the same wall impulse and projectile range as the dive. Practice has its own gel and counters and awards no merit. Tested both speeds at 30, 60 and 120 Hz, early and missed attempts, touch rotation and RB + X on a simulated handheld.

## Air Mail

A lethal Bank Shot packages the enemy in a turquoise envelope. The wax seal snaps down, bat wings unfold and the envelope flies off in the direction of the returned shot. The projectile carries its own flag so a later impact still plays the correct animation. The stamp uses the existing death timer and never pays out twice. Checked ordinary reflections and the full wall kick, parry and kill in the game renderer.

## Compound Interest

Kickback and Blood Refund give Bank Shot two winged coins. One fan per successful parry, even if the player sends several shots back. The Archive includes a replay, a reduced-motion still, tracking and an animated frame. The draft can show both Heart Stitch and Compound Interest on one card. Checked the pair demo and the double unlock at 320, 393, 852 and 1280 pixels.

## Stunt mastery

Each of the 23 stunts earns Bronze, Silver and Gold at 1, 5 and 15 lifetime completions. Existing counts qualify automatically. Each step adds one profile point. The Archive, pause menu and dive report show progress. Checked a dive crossing two milestones, resume from an older checkpoint and both phone orientations with the game fonts loaded. The Air Mail clip shows the Bank Shot and Compound Interest chain at quarter speed.

## Ceiling grip

A hop splashes gel along the underside of a deck. Vex braces against its slope and moves his hands in turn as he crawls. The membrane sags as the grip runs out. Three strands anchored to the deck peel at different lengths. Checked the release in the renderer on a tilted platform, along with interruptions by Dash, Rope and a broken platform. Grip duration, jump timing and touch geometry are unchanged.

## Noise Complaint

The 24th stunt rewards a hop that knocks a standing enemy over from below. A crowded platform counts once. Hitting a creature already on its back refreshes the normal stun without awarding another point. The flip follows the size of the creature and the angle of the board. Tested a full jump and recovery, a two-enemy hit, medal thresholds and daily exclusion. No additional damage.

## Construction rigging

All seven building sites use a suspended beam, rotating pulley and a pair of slings that go slack as the load settles. Heavier sections bounce less and compress their supports more. Partial payments no longer show an unfunded lift that disappears as the animation ends. Checked 28 rendered frames across the seven sites and tested payment boundaries and corner clearance. The existing build clock, roof collisions and power thresholds stay in place.

## Eviction

A kill during the stun caused by Noise Complaint packs the enemy in a suitcase with kicking boots and eyes on springs. The case snaps in sync with the clasp sound. The score floats to the side. Ordinary flips do not qualify. Dead Letter and Air Mail retain priority on lethal reflections. Verified single payout and unchanged death duration. The quarter-speed clip uses a staged hit in the game renderer.

## Radio echo

The two ice tunnel replies have separate animated endings. A laced boot with a blinking passenger bursts out of the last plate, clears the ice and bounces. Playing dead earns Vex a pillow and a breathing quilt. The covers slide off when he leaves. The keepsake by the mast matches the reply. Tested both branches, reverse landings, scrolling, staying asleep and waking up on jump.

## Noise Complaint practice

A fifth Stunt School lesson teaches the timing of the hop. The beetle patrols both ways. Gold brackets predict its position at contact. A short tap cuts the jump and a mistimed hop can still stick to the beam. The grip and gel live only in practice. Tested both speeds at 30, 60 and 120 Hz, touchscreen rotation, the jump button on a simulated handheld and switching back to rope and parry.

## The claw’s receipt

Hauling both parcels in the requested order projects four seconds of Vex’s childhood above the trolley. Kaelen remembers the microphone. Nova remembers a scream that ended a relationship between balloons. The film uses the room clock and leaves the exit open. Checked both haul orders, timing, captions and the end of the reel.

## Weight of the village

Each landing sends a pulse down the roots. Weights accelerate, rebound and sound on contact, including the final weight when collecting the roots out of order. Muffle the hammer to put it to sleep or forge a singing saw-tooth fork. The matching keepsake hangs on the completed Forge. Both replies checked in the room and impact timing covered by tests.

## Perfect stomp splash

A grade-three stomp curls Vex’s own gel into a crown. It carries the approach speed into the rebound. The edges thin and tear into physical drops. Perfect hits spend the existing drop budget and use fewer sparks to keep the silhouette visible. Checked crest separation, recycled particle slots and the unchanged critical hit multiplier.

## Director’s Cut

Each of the six letter scenes now contributes one profile point on its first successful play. Existing scene clears count automatically. Answering by other means, rebooking or replaying never creates a second point. The third distinct clear unlocks an animated slate frame. A film window lights up for each scene. The sixth changes the reel to gold. Equippable directly from Letters from the Rim or the Archive. Checked legacy saves, resume, replay, unlock messages, reduced motion and four viewport sizes.

## Crowning Glory

The 25th stunt rewards two consecutive perfect stomps on different heads in one flight. A gold crown drops onto Vex, rocks and flashes. The Archive uses the same crown for his portrait. Taking damage, hitting a dummy, landing or a lower grade breaks the attempt. Multiple hits on the same boss cannot earn the crown. The stunt contributes at most once per flight and stays out of daily, tutorial and competitive results.

## Two answers

The final heartbeat in the starred room now reveals Mother. Start the duet and she copies the two little hearts, landing hard enough to throw them into the air. Let Nova start and the two names appear in separate pulses. The room clock drives both endings. Checked both sets of jump windows, the last answering beat, animation timing and the exit prompt.

## Last shift

The recruit takes over a temporary work platform when the rope retracts. The lift attendant presses eight buttons and loses their cap in the short circuit. The postie catches a shipment with a sweating stamp. At home the courier carries a satchel. Checked both routes with the real rope haul and the button, parcel and droplet timing.

## Return postage

A delivered parcel gets a physical landing at its destination. The clinic tucks it in and Nova gets a spring-loaded lid. The parcel rests there across reloads. Tested both addresses, a wrong address, the one-time hand-off and reloading. The separate After Hours trailer stages four performances from the actual game renderers, with the game's English voices and captions. It is not downloaded at game startup.

## Story sound

Four playable letters now have separate sound cues for each reply. A button run builds to an electrical snap. A stamp sheds a bead, a microphone gets eaten and two little landings lead into one huge one. The parcel only sounds on the delivery visit. Props use the game's own recordings, follow the animation clock, pan with the action and play more quietly during dialogue. Tested crossings at 30, 60 and 120 Hz, dropped frames, replay and off-screen delivery.

## Film and lighting budget

Integrated the masterplan branch through 2bcfb8d, including the school, ore line, opening film and living rooms. The title scene now sleeps behind the film and resumes on exit. In a 24-frame browser sample, hidden title draws went from 24 to zero. With post-processing disabled the light rig also skipped all 24 unused updates. One visibility rule now controls both saw art and saw warning lights.

## Platform materials

Landing edges catch the colour of the mine. Acid and lava spill over the lip, polished metal and ice catch a split reflection, and a raised launch mark flexes with the spring. All are part of the existing cached sprite. The cache keeps 72 entries at most, refreshes a missing picture when it arrives and no longer discards other platforms when unrelated pictures finish loading. The moving track now restores the previous paint colour. A 20-platform browser fixture used the same 25 image draws before and after.

## The ore line

One tunnel image sets the vanishing point. In portrait the sleepers and rails now extend below the cart to the bottom of the screen. The cart lamp catches the rails, wheels roll with distance and the track follows each gap to its edge. Timber is cached and the same sampled line supplies the steel and its highlights. Checked nine scenes, including ice, gaps and an airborne cart. Physics and controls are unchanged.

## Acting and conversation scenes

Integrated the masterplan story paintings and moving portraits through fb7becb. Vex has 47 directed lines, including 28 changes of expression cued to English and Swedish word marks. Radio portraits reuse the current outfit. Replays rewind the acting cue, and muted or reduced-motion playback can show the final expression. A full-screen conversation pauses the obscured scene, with the original background retained for ordinary dialogues. The still yields to the live painting after its fade. Removed duplicate preload hints for shared startup modules.

Archive replays follow the original locations as each chapter unfolds. Letters appear at the sender's house when built and at the Rim otherwise. Both share the same scene and face renderer. Bilingual vocabulary for detecting the tone of unrecorded lines lives with the other language resources.

## The people in Randen

Integrated village movement through 9a4293a. Each resident now has one position for the animated figure, speech, arrows and interaction, including immediately after a house refresh. The puppet reuses the cut pieces until the actual source sprite changes. A seeded village simulation checks walks, gestures, greetings and moving interaction points.

## School timing help

Settings → Help → School timing help now saves Always, When needed or Never. The default guides the player after three consecutive misses. Two guided successes return to full speed, where two clean attempts are required for everyone. The existing spotlight reuses its gradient and the active control lights on cue changes. Tested the touch prompt and saved settings in narrow portrait and landscape layouts.
