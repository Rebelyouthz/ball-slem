# Polishing guide

For the agent that takes over the polishing. Read `AGENTS.md` and `docs/OVERLAMNING.md` first, then this. The owner plays on a phone, speaks Swedish, has no money to spend and wants every single thing to feel expensive.

## Prompten att klistra in (för dig som äger spelet)

> Läs `AGENTS.md`, `docs/OVERLAMNING.md` och `docs/POLERINGSGUIDE.md`. Du är spelets polerare. Ta passen i guiden uppifrån och ner, ett i taget. För varje pass: titta på spelet i en webbläsare i mobilstorlek, stående och liggande, skriv vad som skaver, laga det, titta igen, kör alla tester, spara. Lägg inte till nya system. Fråga mig bara om något kostar pengar eller ändrar berättelsen. Svara på enkel svenska: vad blev bättre, vad är kvar.

## How to work

1. **One pass, one branch, one saving.** Never mix a look change with a rule change in the same commit.
2. **Look before and after.** Take the same screenshot twice, at 390×780 and at 844×390, and compare. A change nobody can point at is not polish: take it back.
3. **Polish removes as often as it adds.** If two things shout at the same moment, make one of them quiet.
4. **The game must play the same** unless the pass says otherwise. The tests with recorded dives are the judge.
5. **Stop a pass when** three looks in a row give nothing worth writing down.

Driving the game from a script: `window.__abyss` has `sim` and `ui` in the dev server. `sim.mode`, `sim.player`, `sim.enemies` and `sim.platforms` can be set by hand. Replace `sim.fixedUpdate` with a function that only adds to `sim.time` and the picture stands still while everything keeps breathing. Set `sessionStorage.abyssal_no_ident = '1'` to skip the logo. A saved game goes in `localStorage.abyssal_slime_roguelite_v5` before the page loads.

## What was measured on 29 December 2026

Twelve seconds of a dive, 390×780, software rendering in a container. **Use the order of the numbers, not the numbers. Nobody has measured on a real phone.**

| Where | Cost |
|---|---|
| One step of the simulation | 0.18 ms on average, worst 11 ms |
| `texSubImage2D`, the painted canvas on its way to the graphics card | about 1,420 ms of 12,000, the biggest known cost by far |
| All drawing on the canvas (`drawImage`) | 63 ms |
| Garbage collection | 26 ms |
| Memory | 116 MB, no growth in twelve seconds |

So: do not spend time on making the simulation faster. The upload of the canvas is where the time is, and the single worst step (11 ms) is where the hitch is.

## The passes, in this order

### 1. The first five minutes
Most players never see minute six. Start with an empty save and play until the third death, in both languages.
- Count the seconds from tap to first control of Vex. Every second that is not a joke or a lesson goes.
- Only one thing to read at a time. Nothing important under a thumb.
- The first jump, first hit, first kill and first death each need one clear picture, one sound and one word.
- Done when somebody who has never seen it gets home, buys something and dives again without asking.

### 2. Fart and jämnhet (performance)
- Measure on the owner's phone first. Add a hidden counter behind a long press in the settings if needed: average, worst one percent, uploads per frame.
- Upload less: smaller canvas at low quality, only what changed, never two uploads of the same picture in a frame. Start in `src/rendering/WorldRenderer.ts` and `src/platform/Quality.ts`.
- Find the worst step: probably the making of new floor in `src/world/ChunkGenerator.ts`, or a picture that is decoded the first time it is needed. Spread it over several steps, or do it behind the dive cover.
- `warmCoins` in `src/rendering/Coin.ts` bakes the coins when the page is idle. Check on a slow phone that it is finished before the first dive.
- Done when the worst one percent is under 16.7 ms on the phone, and no picture pops in.

### 3. Weight in every hit
Play ten kills of each kind and rate them 1 to 5: stomp, slam, dash, shot, saw, bounce kill.
- The big ones must be bigger than the small ones in freeze, shake, sound and mess. If everything shakes, nothing does.
- Order inside a hit: freeze, flash, mess, number, gold. 30 to 60 ms apart, never all at once.
- The enemy poses (`posed` and `strikes` in `src/rendering/world/CreatureArt.ts`) change with a squash of 120 ms. Look at each one in a real fight and tune `SNAP`.

### 4. The thirty-six new cards
They work and are tested one by one in `tests/cards-of-the-story.test.ts`, but **nobody has played with them**. The rules are in `src/game/dive/Cards.ts`, all numbers at the top in `CARD`.
- Every card shows its face at the right edge when it works (`works` in `Cards.ts`, `cardWorks` in `Hud.ts`), at most every nine seconds. Play ten dives with each branch and see that it helps and does not nag.
- Watch for too strong together: k16 with b14 and b20, e14 with e16 and e18, and v16 in a long dive.
- The cards have one level only. Refining them (`src/rpg/Variants.ts`) is a later step.
- Let the balance bots choose among them: `npm run balance`. Median depth may move by ten percent, not more.

### 5. The forty-eight weapon parts and the sixty relics
- Try every part for ten seconds in the workshop. The part must be seen on the gun, heard and felt.
- Long barrel plus big sight on small guns: check that they do not cover Vex's eyes.
- Two parts that do nearly the same thing: change one of them.

### 6. Menus
- Everything that can be tapped is at least 44 px and answers within 100 ms with a sound and a push.
- Never more than one glowing thing per screen, and it is what the player should do next.
- Numbers count up. New things have a dot. The dot goes away when it has been seen.
- The longest English and Swedish names must fit at 360 px width.
- Cards when lying down: the picture is cropped by height. `focusY` in `src/rpg/catalog/Skills.ts` moves it.

### 7. Sound
The agent cannot hear. Let the owner listen, and ask about one thing at a time.
- Three takes of everything that is heard more than once a minute, and never the same twice in a row.
- Ten things at once must still be clear: the player's own sounds win over the enemies', and those over the surroundings.
- No new recordings before 26 January 2027.

### 8. The depth
- Every depth gets something of its own: colour, dust, one sound, one enemy that belongs there and one joke on the wall. The second paintings and the scrap on the platforms are in since 2.0.37 (`Backdrop.ts`, `LeftBehind.ts`): check that they never hide an enemy.
- Two dives in a row must not look the same in the first 200 metres.

### 9. The story
- Read every line aloud. Cut a third. The joke comes last in the sentence.
- After every talk it must be clear where to go next. Play the whole story once without skipping.

### 10. For everybody
- Less shaking, less flashing and less blood in the settings, and all three must really work everywhere, also for the newest effects.
- Colour is never the only sign. Rarity has a name and a number too.
- One hand, left hand, control pad and keyboard: finish the first story chapter with each.

### 11. Painted, but not built yet
The pictures are finished in `material/bilder/`. Build one at a time, each with tests, and only after passes 1 to 4.
- `akt11/UTV1.webp`, 4 x 2: eight card evolutions (two cards the player holds become something new). See `src/rpg/CardPairs.ts` for the seven that exist.
- `akt9/STUNT1.webp`, 5 x 3: fifteen stunts. The list is in `docs/masterplan/10-listorna.md`, "Stunts".
- `akt9/PROV1.webp`, 6 x 3: eighteen master trials, same file, "Mästarproven".
- `akt9/ART1.webp`, 4 x 2: three new species and five courses. `akt9/SASONG1.webp`, 4 x 4: the first season.
- `akt8/DROM2.webp`, 4 x 3: Mother's dreams. `akt8/MYT1.webp`, 4 x 3: the eleven mythical things and their altar.
- `akt11/KLISTER1.webp`, 4 x 4: sixteen stickers.
Cut sheets with `tools/bildjobb/chatgpt/inpassa.py` (same shapes as before) or by cell.

### 12. New since the last time somebody played
Nobody has played with these yet: super powers (`dive/Powers.ts`), great branches (`dive/Rings.ts`), traits (`dive/Traits.ts`), recipes (`dive/Recipes.ts`), the story cards (`dive/Cards.ts`). All numbers stand at the top of each file. Fight each boss once in its new hall, and check that every hit still lands where the painting shows it.

## Rules for juice in this code

- Particles, wounds, drops and texts come from pools. Nothing is created in a frame.
- The simulation never touches the page. Effects are asked for through `fx`, `sfx`, `bus` and `lens`.
- Slow motion goes through `sim.slowMoTimer` and never lasts more than half a second without a tap from the player.
- Text on screen: at most three words, at most one second, never two in the same place.
- A new picture must be under 15 kB in the demo or it costs one of its files. The demo may have at most 1000 files.

## Before you say that it is done

- [ ] `npx tsc --noEmit` and the three test shards are green.
- [ ] Before and after, upright and lying, looked at.
- [ ] Swedish and English, no text cut off.
- [ ] `npm run build:demo` has fewer than 1000 files.
- [ ] `docs/OVERLAMNING.md` says what is new and what is left.
- [ ] The owner has got three sentences in simple Swedish.
