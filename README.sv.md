# Abyssal Slime

Ett vertikalt actionspel i 2D. Dyk ner i ett övergivet gruvschakt som slemmet Vex, studsa på fiender, håll dig undan sågtaket och bygg ut både Vex och basen mellan dyken.

[Spela på svenska](https://rebelyouthz.github.io/ball-slem/?lang=sv) · [Fem kortpar på 18 sekunder](https://rebelyouthz.github.io/ball-slem/card-pairs.mp4) · [Trailer](https://rebelyouthz.github.io/ball-slem/trailer-sv.mp4) · [Avslut](https://rebelyouthz.github.io/ball-slem/avslut.mp4) · [English](README.md)

## Köra lokalt

```bash
npm install
npm run dev
```

| Kommando | Gör |
|---|---|
| `npm run dev` | Startar spelet med omladdning vid ändringar |
| `npm run build` | Typkontroll och färdig version i `dist/` |
| `npm test` | Kör testerna |

## Så hänger koden ihop

| Mapp | Innehåll |
|---|---|
| `src/core` | Spelloop i 120 Hz, händelser, slumptal, partikelpool |
| `src/game` | Spelregler. `GameSimulation` håller läget och ordningen, men ritar ingenting |
| `src/game/dive` | Dykets regler, en fil per del: spelaren, rörelse, krockar, fiender, bossar, skott, föremål, belöningar |
| `src/world` | `Entities` beskriver allt som finns i schaktet, `ChunkGenerator` bygger det, `PlatformLayout` ser till att inget krockar |
| `src/rendering` | `WorldRenderer` ritar ett dyk, `SurfaceScene` ritar basen, `WebGLPostFX` lägger ljus och glöd |
| `src/rendering/vex` | Vex ansikte, vilorörelser, poser och spår |
| `src/rendering/world` | Bakgrund, väggar, plattformar, varelser, bossar, faror, slem och skott. Allt målas ihop en gång och kopieras sedan |
| `src/rpg` | Sparfilen (`SaveStore`), dykets utveckling (`Progression`), basens hus, uppdrag och belöningar |
| `src/rpg/catalog` | Ren data: arter, reliker, mutationer, uppgraderingar, uppdrag, kontrakt, kistor, svårighetsgrader |
| `src/slimeware` | Implantaten (`Implants`) och vad de gör med Vex (`SlimewareSystem`) |
| `src/platform` | Inställningar, helskärm, troféer |
| `src/ui` | Skärmar, HUD, navigering, live-vyn av Vex |
| `src/ui/LabEconomy.ts` | Alla priser och köp på ett ställe |
| `src/styles` | En stilfil per del av spelet, färger och mått i `tokens.css` |
| `src/assets/art` | Målade bilder. Filnamnet är bildens id i koden |
| `tests` | Regler som inte får gå sönder, bland annat att varje bild som koden ber om finns |

## Lägga till en bild

Lägg en `.webp` i `src/assets/art/items`, `cards` eller `world` och använd filnamnet som id: `art('mitt_id')` i menyer, `drawStamp(ctx, 'mitt_id', 48, x, y)` i schaktet.

## Lägga till en fiende

Lägg typen i `EnemyType` och `ENEMY_INFO` i `src/world/Entities.ts`, en målad bild som `en_<typ>.webp` i `src/assets/art/world`, storleken i `REST` och rörelsen i `src/rendering/world/CreatureArt.ts`, och beteendet i `src/game/dive/Enemies.ts`. Arkivet och porträtten hittar den själva.

## Lägga till ett trick

Lägg en rad i `src/game/Tricks.ts`: id, namn, nivå 0–3, vad som utlöser det, längd, antal hela varv, form och tempo. Det dyker upp i spelet och i trickboken i Arkivet av sig självt. Lägre nivåer kommer alltid, högre kräver flyt eller combo.

## Prestanda, att hålla fast vid

- Skapa inga listor, objekt eller gradienter per bildruta. Baka till en bitmap och kopiera.
- Bakade bilder följer scenens upplösning (`BAKE`), så att pixlar kopieras ett till ett.
- `WorldRenderer` sänker upplösningen själv om datorn inte hinner med 50 bilder i sekunden.
- Använd `saveStore.saveSoon()` för sådant som händer ofta. `save()` stoppar bildrutan.

## Tack till

- Bilder i menyer och schakt är skapade för spelet med FLUX.2-klein-4B (Black Forest Labs, Apache 2.0). Bakgrunderna i zonerna och basen är skapade i Canva.
- Typsnitt: Barlow och Big Shoulders (SIL Open Font License).
- Rendering: PixiJS (MIT).
