# Abyssal Slime

Ett vertikalt actionspel i 2D. Dyk ner i ett övergivet gruvschakt som slemmet Vex, studsa på fiender, håll dig undan sågtaket och bygg ut både Vex och basen mellan dyken.

**Spela:** https://rebelyouthz.github.io/ball-slem/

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
| `src/game` | Spelregler. `GameSimulation` räknar, men ritar ingenting |
| `src/world` | Hur schaktet byggs och hur plattformar läggs utan att krocka |
| `src/rendering` | `WorldRenderer` ritar ett dyk, `SurfaceScene` ritar basen, `WebGLPostFX` lägger ljus och glöd |
| `src/rendering/vex` | Vex ansikte, vilorörelser, poser och spår |
| `src/rendering/world` | Bakgrund, väggar, plattformar och föremål. Allt målas ihop en gång och kopieras sedan |
| `src/rpg`, `src/slimeware` | Uppgraderingar, hus, uppdrag, vapen och implantat |
| `src/ui` | Skärmar, HUD, navigering, live-vyn av Vex |
| `src/ui/LabEconomy.ts` | Alla priser och köp på ett ställe |
| `src/styles` | En stilfil per del av spelet, färger och mått i `tokens.css` |
| `src/assets/art` | Målade bilder. Filnamnet är bildens id i koden |

## Lägga till en bild

Lägg en `.webp` i `src/assets/art/items`, `cards` eller `world` och använd filnamnet som id: `art('mitt_id')` i menyer, `drawStamp(ctx, 'mitt_id', 48, x, y)` i schaktet.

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
