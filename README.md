# Abyssal Slime

You’re Vex, a little ball of slime with a very forgiving health plan. Dive below the Rim, rescue the missing villagers and rebuild their homes. If the saws catch you, Dr Kaelen can grow you back. Mostly.

[Play in English](https://rebelyouthz.github.io/ball-slem/?lang=en) · [Depth Rush](https://rebelyouthz.github.io/ball-slem/?lang=en&hunt=1) · [Five card pairs](https://rebelyouthz.github.io/ball-slem/card-pairs.mp4) · [Depth Rush gameplay](https://rebelyouthz.github.io/ball-slem/depth-rush.mp4) · [Watch the trailer](https://rebelyouthz.github.io/ball-slem/trailer.mp4) · [Watch four finishers](https://rebelyouthz.github.io/ball-slem/finishers.mp4) · [Meet the English cast](https://rebelyouthz.github.io/ball-slem/voices.mp4) · [Svenska](README.sv.md)

## Wild Builds

[Watch all six combinations](https://rebelyouthz.github.io/ball-slem/wild-builds.mp4) or select **Watch all six** on the shelf. This 19-second guide uses staged slow-motion gameplay with English labels. The movie downloads on demand.

- **Organs on Credit** works with a dash or rope hijack. Jump on green to send the courier to the crosshair.
- **Borrowed Future** repeats your saved shot after 0.7 seconds. A hit beyond the gold tick earns **Late Fee**.
- **Custody Battle** gives your clone a second off work. Catch the babysitting bill before landing for **Paid in Full**.
- **Last Will** gives you six seconds to spend the urn. Hit an enemy or boss in the final second for **Last Rites**.
- **Fear of Dentists** turns the saw trail gold on the way back. Move to pull the return arc across an enemy for **Return postage**.

Open **The Archive → Trophies → Wild Builds**. Each recipe separates what to equip before leaving from the card and optional relic to find on the way down. Try Hearse first. Fit the Scrap magnet, pick Tombstone and slam with eight scraps. Fire it towards a nearby wall for a bank shot. Each enemy takes damage once, even on the way back. Each of the six builds gives one profile point the first time you trigger it in a regular dive. Repeat activations count towards your personal tally.

**Track build** replaces the card goal. Look for stars on species, gear, level-up cards and outpost relics. The pause screen checks your loadout and shows the trigger. Tracking never buys or equips anything, changes a draw or reserves a reward.

[Watch Group Discount at half speed](https://rebelyouthz.github.io/ball-slem/group-discount.mp4). Select **The Archive → Tricks → Card stunts → Group Discount** and hit three different enemies with one wheel. A hit counts even if the customer walks away.

## Collect Vex’s outtakes

Tap Vex on the title screen, press E or use Y on an Xbox-style controller. Let each reaction play. All six together give one permanent profile level. Replay your collection under **The Archive → Trophies → Vex outtakes**.

## Try a landing

Choose **Settings → Practise**. Start in slow motion. When Kaelen calls “Up!”, slide the green stick up. Pull it down as Vex hits the platform. You can also use the left stick on a controller or W and S on a keyboard. A jump alone saves at most half the damage. Switch to full speed when you can land cleanly three times in a row.

**The Archive → Memories → Voices from the Rim** lets you replay the introduction and any recorded scenes you’ve unlocked. Select a chapter and choose **Play in sequence** to hear all its unlocked scenes. Toggle Auto to take over the pacing. Tap the speaker to repeat one line. The introduction and all eleven campaign chapters have English speech and captions across 29 scenes. Swedish recordings cover the first seven. Turn off spoken dialogue and tips in Settings to keep the subtitles.

In English, the villagers also speak during side conversations. In **Quests**, use **Read aloud** for the opening of a letter or **Listen to letter** for the conversation and the ending you've earned. Replays don't change your choice. **The Archive → Memories** includes Vex's recovered memories, the conversations you’ve had about them and a radio log for the zones you've reached.

## Hang under a ledge

Hop up beneath a low ledge and hold **Jump**. Steer sideways while Vex crawls along the underside. Watch his belly sag as he loses his grip. Release Jump to drop early. The three strands stretch and peel away one by one.

Try **Noise Complaint** in a regular dive. Hop into the underside directly below an upright enemy. Watch it roll over and see stars. One hop can flip several enemies, but earns just one completion. Wait until they get back up to earn another.

Select **Noise Complaint** in **The Archive → Tricks** and open **Stunt School**. Hold Jump when the brackets turn gold. They account for the time it takes Vex to reach the beam. Release Jump to drop. The streak counts practice hits only.

[Watch Eviction](https://rebelyouthz.github.io/ball-slem/eviction.mp4) · Finish the neighbour before it gets back up. The suitcase closes with a snap. It packs everything except the boots and eyeballs. A lethal reflected round still gets the Dead Letter finish.

## Try a stunt

[**Air Mail**](https://rebelyouthz.github.io/ball-slem/air-mail.mp4) is a special finish for chaining **Bank Shot** into **Dead Letter**. Kick off a wall or rebound after a rope launch. Parry an incoming round within one second, while the turquoise arrows frame it. A lethal return seals the enemy inside a flying envelope. Select Bank Shot in **Archive → Tricks** and open **Stunt School** to practise without spending plasma.

Bounce on three different heads without touching the ground for **Hat trick**. Watch Vex's cheeks on the second bounce. **The Archive → Tricks** lists stunts for regular dives and your best head streak. Earn Bronze, Silver and Gold at 1, 5 and 15 lifetime completions of each stunt. Each rank adds one profile point. Previous dives count. For **Head Office**, release the golden rope and bounce on a head before landing, taking a hit or latching on again. For **Hanging Jury**, parry a shot while swinging. Finish an enemy with a reflected shot for **Dead Letter**. You can earn both from a single parry. For **Yo-yo**, swing over an enemy, let go at the gold ring near the turn and steer back onto that same head. For **Negligent discharge**, hold up and perform two air tricks. Fire within 0.65 seconds of catching the gun and hit before landing.

English is the default for new players. Use `?lang=en` or `?lang=sv` to set the language of an existing profile. The game saves locally in the browser. Weekly Depth Rush rankings use a separate service. Training runs stay local.

## Run locally

```bash
npm install
npm run dev
```

| Command | Purpose |
|---|---|
| `npm run dev` | Start Vite with hot reload |
| `npm run build` | Check types and build the game into `dist/` |
| `npm test` | Run the automated tests |
| `npm run preview` | Serve the production build locally |

## Code map

| Location | Responsibility |
|---|---|
| `src/core` | 120 Hz game loop, events, random numbers and particle pool |
| `src/game` | Simulation order, rules, tricks and landing judgement |
| `src/game/dive` | Player movement, collisions, enemies, bosses, shots, items and rewards |
| `src/world` | Entity types, chunk generation and platform layouts |
| `src/rendering` | Dive and settlement scenes, lighting and glow |
| `src/rendering/vex` | Faces, idle motion, poses and trails |
| `src/rendering/world` | Cached scenery, creatures, bosses, hazards, slime and shots |
| `src/rpg` | Saves, run progression, buildings, quests and rewards |
| `src/rpg/catalog` | Species, relics, mutations, upgrades, contracts, chests and difficulty |
| `src/slimeware` | Implants and their effects on Vex |
| `src/race` and `server` | Depth Rush rules and score verification |
| `src/audio` and `public/audio` | Mixer, dialogue timing, audio files and generation credits |
| `src/i18n` | Language selection and the English translation table |
| `src/platform` | Settings, fullscreen and trophies |
| `src/ui` | Screens, HUD, navigation and live character previews |
| `src/ui/LabEconomy.ts` | Prices and purchases |
| `src/styles` | Screen styles and shared tokens |
| `src/assets/art` | Painted assets indexed by filename |
| `tests` | Gameplay, save, language, art and recording checks |

## Extend the game

- **Artwork** — Put a WebP in `src/assets/art/items`, `cards` or `world`. Use the filename without its extension in `art('my_id')` or `drawStamp(ctx, 'my_id', 48, x, y)`.
- **Enemies** — Add the type to `EnemyType` and `ENEMY_INFO` in `src/world/Entities.ts`. Add `en_<type>.webp` under `src/assets/art/world`. Set size and movement in `src/rendering/world/CreatureArt.ts` and behaviour in `src/game/dive/Enemies.ts`. The Archive and portraits pick it up automatically.
- **Tricks** — Add an entry in `src/game/Tricks.ts` with an ID, name, tier from 0 to 3, trigger, duration, rotation count, shape and tempo. Higher tiers need flow or a combo. The trick book reads the same data.
- **Dialogue** — Keep recording IDs stable. Match subtitle words to the timing data for each language. Recordings ship with the game and play without a speech service or API key.

## Performance

Reuse arrays and objects in the game loop. Cache gradients and painted layers at the scene’s resolution using `BAKE`. `WorldRenderer` reduces resolution when frame rates fall below 50 FPS. Use `saveStore.saveSoon()` for frequent changes because a synchronous save can stall a frame.

## Credits

Menu and shaft art was made for this game with FLUX.2-klein-4B by Black Forest Labs (Apache 2.0). Zone backgrounds and the base were created in Canva. Fonts are Barlow and Big Shoulders (SIL Open Font License). Rendering uses PixiJS (MIT). Music, effects and voices were generated for the game with ElevenLabs. See [audio credits](public/audio/credits.json), [English recordings](public/audio/lines/en/credits.json) and [Swedish recordings](public/audio/lines/sv/credits.json).

## Adjust the touch buttons

Open **Settings → Controls → Touch buttons → Move**. Drag a button, or tap it and then tap an empty spot. Rotate your phone to edit the other layout. Save keeps both orientations. Reset affects the one on screen. Depth Rush has its own fixed controls.

## Chase a rival

Depth Rush shows the next published depth above your weekly best. Match it to tie, then go one metre deeper to pass. The next marker comes from the weekly top 100. Switch off **Settings → Controls → Depth Rush rivals** to chase just your own record.

After a verified dive, select **Near me** for up to two results on either side of yours. Ties share the same rank. Scroll **Top 100** with touch, LB and RB, or Q and R. The course changes Monday at 00:00 UTC. Your local reset time appears below the title.

Use **Dive again** on the result screen to stay in practice or ranked play. Vex remembers the gap on your last ledge. If a ranked result needs another upload, choose **Resubmit** on the board before starting a new ranked dive.

### Depth pins

Open **The Archive → Trophies → Depth pin**. Your best verified Depth Rush result in this browser carries over from week to week under the same rules. Common unlocks at 1 m, Uncommon at 50 m, Rare at 150 m, Epic at 300 m, Legendary at 600 m and Mythical at 1,000 m. Pins are cosmetic. **Delete my results** also clears your pin.

For local verification of Depth Rush scores, run `node server/verify.mjs` with Node 24. It uses an in-memory database, including a 20-minute replay with continuous stick input.

In Depth Rush, gel sticks to ledges, drips off the edges and falls through broken glass. It leaves a trail without slowing you down. Green crystals restore one heart and recharge Dash.

## Try the slime buttons

Open **Settings → Controls → Touch buttons → Move** to try the painted buttons. The green spring arrow jumps, the orange chevrons dash, the brass hook throws your rope and the purple shield parries. Dash sits between Rope and Jump with a gap above the aim area. You can drag your aiming thumb across Dash without activating it. Tap it separately to dash while firing. Dash and Parry show their recharge rings while recovering. Your saved positions still apply. Reduced motion turns off the spray and bounce.

A red exclamation point warns of a dangerous fall. A lightning bolt signals that Dash has recharged. Release Rope on the gold star. A heart confirms a perfect swing. A gold exclamation point on Parry signals an incoming shot you can reflect. A check mark confirms the return.

Each touch button has two short wet sounds. A dull knock means the action is charging. Lift your finger after a longer hold to hear the gel peel away. Try them in the layout editor. The Effects slider controls their level, and the taps stay quiet during spoken lines.

For touch, controller and keyboard, hold Rope to swing. Release when the line turns gold and shows a star. Gold brackets mark the nearest incoming shot in Parry range when you can reflect it. One parry can send back a whole volley.

## Stunt School

Open **Settings → Controls → Stunt School** or **The Archive → Tricks → Stunt School**. Hold Rope and let go when the line turns gold. In **Rope + Parry**, keep holding Rope while you parry the bat's shot between the gold brackets, then let go on the gold swing. Try slow motion before switching to full speed. Hold Rope again to retry. Use two fingers, Q and F on a keyboard, or LB and X on an Xbox or Ally controller. This is practice. Earn the stunts and their profile points in a regular dive.

## Track a stunt

In **The Archive → Tricks**, select any stunt. Select it again to clear the goal, or pick another to replace it. Open **My stunt goal** on pause to see what to do. The goal stays selected between dives until you complete it in a regular dive. On pause or after the dive, expand **Stunts this dive** to see counts, the depth of the first success for each stunt in that dive and any new profile points. Check the next rank in the stunt log. You can earn several ranks in one dive.

### Four stunt mutations

Pick the first card in a branch to make its new follow-up eligible. All four last for one dive. A higher rarity improves the number printed on the card.

| Card | Trigger | Base to Mythical |
|---|---|---|
| Kickback | Kick off a wall while Dash is recharging, once per flight | 350–750 ms off cooldown |
| Skull Punch | Land on a third distinct head in one flight | +60–120% damage on that hit |
| Sling Slug | Release the rope in the gold window | One free ricochet at 90–150% weapon damage |
| Blood Refund | Reflect at least one enemy round | 3–7 HP per successful parry |

### Growth tank

The tank has 31 permanent traits and 310 ranks. Gut String adds 3 px of rope and hook reach per rank. Return Policy adds 2 px to both the parry cue and the reflection radius. Sleight of Slime adds 3% damage per rank to the first volley within 0.65 seconds of catching a tossed gun in midair. Brain Bubble adds 12 ms of protection per rank on a perfect head bounce. These four effects apply to regular dives. Existing tank offers stay in place until you choose.

Open **The Archive → Trophies → Tank favourite** to see each trait’s current rank and next bonus. **Grown** shows traits you already have. **On offer** shows your pending hand when there is one. Tap a card to star it, or tap again to clear the star. The favourite appears within three new offers. Pinning never changes a pending hand. Completed traits stay visible with a check mark.

### Four more ways to make a mess

| Mutation | How to use it |
|---|---|
| Snatch & Dash | Dash through a cloud of coins. Magnet range grows by 120–260 px for 0.7 seconds. |
| Loose Teeth | Slam a floor to fire a molar in each direction. Each deals 45–90% stomp damage. |
| Letter Bomb | Kill an enemy with a reflected shot. Six envelopes fly out at 30–50% weapon damage each. They cannot trigger another Letter Bomb. |
| Borrowed Clock | Land a long fall at Perfect or Amazing for one free parry within 3–5 seconds. Overdrive and scrap volleys preserve the charge while the timer runs. |

### Watch the buttons

The eight stunt cards light up small symbols on the rim of each button. Dash gets a coin or lightning, Jump a tooth or skull, Rope a slime shot, and Parry a watch, heart or sealed letter. The watch by Vex shows how long your free parry lasts. Its hand follows game time and the rim turns coral in the last second. Incoming shots, dangerous falls and the gold release window take priority.

After your first eye photo, open **Archive → Trophies → Both eyes home?** and pick a pose. The opening scene repeats on regular dives until you capture that pose or cancel. Jump, roll through the wreath or wait for two bounces. Collect all three for one profile level.

### Four more ways to survive the shaft

Each of these cards can appear after the first upgrade in its branch. The upper end of each range is Mythical.

| Card | How to use it |
|---|---|
| Tentacle Tax | Sweep the rope past loot within 32–64 px. Once hooked, the loot follows you even after you let go. |
| Aftershock | Land a perfect head stomp. A second pulse hits nearby enemies within 120 px for 45–90% of stomp damage. |
| Pressure Cooker | Do three different tricks to give your next weapon shot +65–115% damage. Bonus ring shots leave the charge intact. |
| Last Rind | Survive one lethal hit per dive with 8–14 HP. It breaks before a spare core is spent. |

The three lights under the weapon fill as you perform different tricks. The pink heart in the health bar means Last Rind can still save you. Open **Card grades and effects** while paused, at an outpost or in the dive report to see which tricks are stored, how many boosted shots you fired, how many pickups reached you on the rope and how many enemies the second pulse hit.

### New tank choices

These permanent effects apply to regular dives. Each has ten ranks and a new illustration. Choose a favourite in **Archive → Trophies → Tank favourite** to see it within three new offers.

- **Wall Spring** adds 1.5% sideways speed per rank to the first wall kick of a flight.
- **Bridge Toll** extends the pickup magnet by 24 px per rank while an outpost bridge is active.
- **Emergency Jam** heals 1 HP per rank after a perfect or better long landing, once per zone. The jar stays full if the normal landing heal tops you up.
- **Backfeed** increases the damage of reflected shots by 2% per rank.

### Track a build

Choose **Track this build** while paused or in the dive report. You can also track your last regular dive under **The Archive → Trophies**. A gold star marks matching cards during level-ups. The counter starts again in each dive and also works after resuming at an outpost. Tracking changes neither the odds nor the grade of a draw. It stays off in daily dives and Depth Rush.

### Mutation book

Open **The Archive → Trophies → Mutation book** to browse the 48 cards. A check mark means you have chosen that card. Pick a grade to preview its effects without changing your character. **Track card path** stars the selected card and its prerequisites during regular dives. Each complete branch gives one permanent profile point.

The book remembers the highest grade you actually pick in regular dives. Older saves kept only the last dive’s card IDs, so those cards enter the book at their base grade. Resuming an outpost restores any saved higher grades.

### Card stunts

Choose one under **The Archive → Tricks → Card stunts**. A diamond ◆ marks its card and any prerequisites at level-up in regular dives. The star ★ for your build stays active. One card can show both marks.

- **Net Profit** — Reel in two items with one Tentacle Tax cast. Let go early if you like. Both items still count when they reach you.
- **Grave Mates** — Land a perfect stomp so the delayed Aftershock wave hits two enemies together.
- **Hot Swing** — Charge Pressure Cooker with three different tricks and fire while swinging.
- **Second Opinion** — After Last Rind saves you, reflect a shot within five seconds.

### Card pairs

Open **The Archive → Trophies → Card pairs** to track a pair and its prerequisites. Look for its name on the second card at level-up. Your first hit or repair with each pair earns a profile point. Pause or check the dive report for hit counts. Pairs are exclusive to regular dives.

- **Acid Rain** — Combine Acid skin with Aftershock. A perfect stomp sprays three corrosive drops when the delayed pulse goes off. Catch enemies in midair or leave bubbling puddles on ledges for two seconds. Each wave deals 30% stomp damage at most once per enemy through its acid.
- **Loan Shark** — Combine Tentacle Tax with Pressure Cooker. Reel in an item to bait the shark. It swims beside Vex and grows when the three-trick charge is ready. Fire a charged shot to send it after an enemy for 75% weapon damage. Only one bait can be banked at a time.
- **Heart Stitch** — Combine Blood Refund with Last Rind. Reflect an enemy shot within five seconds of losing the shell to stitch the heart back together. The heart absorbs the next ordinary hit. Saws, falls and internal damage bypass it. Completing this repair also qualifies for Second Opinion.

### Profile progress

Open the profile row on pause or at the end of a regular dive. It shows where new points came from, progress toward your next rank and a preview of the next pose. Four points earn a level. Every fourth level unlocks a pose until the collection is complete. Change pose in **The Archive → Trophies**.

### Profile frames

Find **Profile frames** under **The Archive → Trophies**. Earn Acid Rain, Loan Shark and Heart Stitch by landing a hit or completing a repair with the corresponding card pair. Previously discovered pairs count. Preview all three with your current pose and helmet, then equip one for the Archive and regular dive reports. Choose Classic to remove it.

### The last look

After Vex bursts, watch the two eyes break their slime thread, bump together and bounce on the gel left on a ledge. A thick coating cushions each impact. The ghost has its own problems with the floor and the saws.

### Last Looks

When Vex loses the last life of a regular dive, check the report for a new expression. Collect six mishaps in **The Archive → Trophies → Last Looks**. Each has three rotating captions, a tally and the depth of its most recent appearance. Tap one to hear Vex react and pin its title to your profile. Tap again to remove it. The album starts with your first qualifying loss after this update. Favorites are cosmetic.

### Chatterbox

Find the Epic Chatterbox blueprint in a scan, a cyber chest or a boss drop. Equip it in **Ripperdoc → Wetware**. Release the rope when the strand turns gold. The brass dentures chase the closest regular enemy within 320 units. Watch for the mint trail after the bite and meet them on the way back. The bite scales from 70% to 110% of stomp damage and the catch restores 6 to 10 plasma from MK 1 to 5.

### Dental floss and Open Wide

For a guaranteed Chatterbox blueprint, pick **Track Dental floss** on its locked clinic card. Equip the Hook rope tip, aim at a regular enemy, throw and bounce on that same head. Tracking is optional. If you did this before the update you already have the blueprint. Installation still costs core shards.

With Chatterbox installed, try **Open Wide**. Get a perfect swing and catch the returning teeth in the same flight. You can earn the stunt with a full plasma tank. Find both goals in **The Archive → Tricks**.

### Try the bite at the clinic

Select Chatterbox in **Ripperdoc → Wetware** to see how the bite and return work, even before you have the blueprint. Tap Vex to replay with sound. The automatic loop stays silent and reduced motion gives a still preview.

### Genetics paths

Select a locked gene to see the order of the missing upgrades and the total remaining gold, including the selected gene. Solid gold numbers mark the steps you can start now. Follow the numbers or take either side of a fork first. Prices update after each purchase. With Dental floss tracked, opening Genetics takes you to **Rope → Hook** until you equip it. You still decide what to buy.

### Ghost Train

In a regular dive, hook three different shaft lanterns with Rope. Each lantern releases one small ghost. Aim for a gold release within 420 units of a regular enemy. The train chains to two more nearby enemies within 295 units per hop for 65% of stomp damage per enemy. Without a target your crew stays with you. The first successful trip earns a profile point. Track it in **The Archive → Tricks** or check passengers and hits in the pause report.

### Night Shift

After the first Ghost Train hit, look for Mint west of the forge, Pip between the lift and the tank and Wick east of the clinic. Jump under each ghost lantern or hook it with Rope. After all three introductions, choose a village companion in **The Archive → Trophies → Night Shift**. Pick the same ghost again to walk alone. The village companion is cosmetic and your next train always starts empty.

### Optional today

Open **Optional today** in a regular pause or dive report to see all three daily goals. Complete any two for the daily badge. You can swap one unfinished goal for free at the noticeboard.

* **Lights Out** enters the rotation at a personal best of 60 m. Pick up two ghosts with Rope in regular dives.
* **Return to Sender** requires Chatterbox equipped. Release Rope on gold near a foe and catch the teeth after they bite. A full plasma tank still counts.
* **Graveyard Shift** unlocks with Night Shift. You can greet an old friend.

### Practice the last lantern

In **Settings → Stunt School → Ghost Train**, hold Rope (LB on Ally, Q on keyboard) and release when it glows gold. Two passengers are already waiting. The third joins as you hook the lantern. Try slow motion or full speed. To go straight to this lesson from **The Archive → Tricks**, select Ghost Train as your stunt goal and open Stunt School. Only real dives count for rewards.

### Snapback

Track **Hooked + Sling Slug** under **The Archive → Trophies → Card pairs**. In a regular dive, release Rope on gold and dash within two seconds. A purple glob hangs back for 115 ms before shooting 360 units along the dash. Each of the first three regular enemies takes 75% of stomp damage. Your first hit earns a profile merit and a moving Snapback frame.

### Blood Money

Pick **Snatch & Dash + Grave robber** in a regular dive. Three gold coins drawn in by your dash magnet form a guard. It sends the next enemy shot that would hit you back for 100% weapon damage. Keep the gold and collect three more to reload. Your first return earns a profile merit and a gold skull frame. The guard stays ready through manual parries, invulnerability and ice bounces.

### Watch a card pair

Select a locked profile frame to jump to its pair. Or go to **The Archive → Trophies → Card pairs** and press **Demo**. Replay as often as you like. Each preview uses a practice target, your current Vex and the effect from the game. With reduced motion enabled, you get a still preview. Only **Track this pair** changes your build goal.

### The Window

Choose the jar in **The Window** and finish teaching it to jump. Jump near the lift or the tank to see your little understudy perform the last expression from a regular dive. Pin a favourite in **The Archive → Trophies → Last Looks** to change the act. The other ending gives you a moving spotlight over the shaft.

### Reunions

On a regular dive, look for a little ghost above the gold you left behind. Collect the lump to recover the gold and earn a profile point the first time you bring back each of the six faces. **Last Looks** shows your tally and the depth of any waiting gold. A smaller loss leaves the bigger stash and its original face in place.

### Wake Crasher

Dash through your lost gold to break nearby enemy shots and deal twice your stomp damage around the lump. Blink works too. Walking over it still returns your gold and health. You can track **Wake Crasher** in the stunt list.

### Rest in Pieces

Each reunion lights a gem on **Rest in Pieces**. Recover all six different faces to equip the animated ghost in **The Archive → Trophies → Profile frames**. Select the locked frame to see your progress. In **Last Looks**, play the [14-second guide](https://rebelyouthz.github.io/ball-slem/last-looks.mp4) for a close-up of every face and the dash stunt.

### Compound Interest

Combine **Kickback** and **Blood Refund**. Land a Bank Shot to fire two winged coins alongside the reflected round. Each deals half your weapon damage. No ammunition or money spent. The first volley earns a profile point and a frame. Watch it in **Archive → Trophies → Card pairs → Demo**.

### Tooth Fairy

Pick **Loose Teeth + Crystal magnet** in a regular dive. Slam a platform to send a winged molar after the farthest loose coin, gem or shard within 500 px. It brings the actual pickup to you and restores 5 extra plasma on delivery. Try the demo or track both cards in **The Archive → Trophies → Card pairs**.

### Four more permanent traits

Choose a favourite in **The Archive → Trophies → Tank favourite**. Each rank of **Cold Snap** vents 1 heat on a perfect rope release. **Skull Skates** takes 35 ms off an active dash cooldown on your second distinct head bounce per flight. **Lunch Box** adds 1 HP to wooden chest healing. **Ghost Skin** extends protection after reclaiming lost gold by 40 ms. All four have ten ranks in regular dives.

### Finding permanent cards

Filter **Tank favourite** by rarity, current offers or whether you have grown a trait. Tap the active rarity again to clear it. A star marks the favourite when it appears in the tank. Only new hands count towards its guarantee. Reopening or reloading a hand keeps the same choices.

### Full Shift

Complete two daily goals for the badge. Finish all three for **3 core shards** automatically. See today's progress in **Quests** or pause a regular dive. **Floor Inspector** can appear after 60 m, **Claim Denied** after 120 m and **Window Dressing** after completing either branch of The Window. The Archive counts completed shifts.

### Watch the Rim rise

Select **Replay build** at a completed building to see the crane in action. The pulley stays upright as the walls swing into place. A steel beam supports narrow loads like the radio mast. Each section waits for the payment that covers it.

### Radio echo

In Chapter 3, land six long falls without taking damage. Answer the letter in **Quests** and visit the ice tunnel. Depending on your reply, land on both plates in either order or stand still on the big plate. Look under the radio mast when you get home.

### The claw’s receipt

Find four memories in Chapter 6, answer the letter in **Quests** and select **Play scene**. In the starred room, use **Rope** on the green crate, then collect the second parcel. Your reply decides which home movie plays.

### Weight of the village

Reach 3,350 m in Chapter 8. Reply to the smith and play the scene from **Quests**. Land on the three roots in any order. Watch the last weight open, then visit the Forge back home.

### Perfect stomp

Tap **Jump** just before landing on an enemy. A perfect hit throws up a crown of gel. Fall faster for a taller splash or carry sideways speed to bend it in the direction of travel.

### Director’s Cut

Look under **Quests → Letters from the Rim**. Finish a starred scene for one profile point. Three different scenes unlock **Director’s Cut**. Equip the frame there or in **The Archive → Trophies → Profile frames**. Finish all six to turn the reel to gold. Older clears count, and replays keep your original choice.

### Crowning Glory

In **The Archive → Tricks**, track **Crowning Glory**. In a regular dive, tap **Jump** just before bouncing off a head. Do it again on a different head before you land. The crown is cosmetic. Bronze, silver and gold award one profile point each at 1, 5 and 15 successes.

### Two answers

Reach 4,100 m in Chapter 10. Answer Nova in **Quests**, choose **Play scene** and follow the star in a regular dive. Tap **Jump** on your two green beats. Whoever starts the duet decides how the mountain answers.

### Last shift

Reach 4,500 m in Chapter 11 and give the little scrap of Vex a job. Play the letter scene and use **Rope** when the moving recruit glows green. Hang around for the first shift. The exit stays open.

### Return postage

Collect eight memories in Chapter 11. Answer the letter, play the scene and reel the box in with **Rope**. Walk it to the clinic or Nova in the village. The box has something to say.

[Watch After Hours](https://rebelyouthz.github.io/ball-slem/after-hours.mp4) · Four short scenes in English with captions. Includes story spoilers.

### Story sound

Listen for the two little heartbeats and the much heavier third landing. The elevator, home movies and deliveries also follow your choices. The sound effects and voice sliders in **Settings** control the props and character reactions.
