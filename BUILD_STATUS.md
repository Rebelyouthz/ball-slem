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

- Starta ett dyk och välj ett kort som öppnar en gren. Vid nästa ordinarie val ska minst en tillgänglig fortsättning finnas med. Det finns 32 mutationer för dyket och 15 permanenta egenskaper med tio steg var i tanken.
- Jämför sågtaket med en dödlig kraschlandning. Ögon och slem ska flyga åt olika håll. Vänta in glorian.
- Håll inne hopp och vrid telefonen. Spelet ska pausa och släppa knappen. Fortsätt, byt riktning och välj ett kort i det andra skärmläget.
- Hämta alla belöningar dag sju. Öppna spelet igen och välj en bonus. Varje intjänat val ska fungera exakt en gång.
- Följ sidoberättelsen från Fönstret till Ljusfesten vid anslagstavlan. De tre sista uppdragen kräver att huvudberättelsen är klar.

Kör `npm test` och bygg med `npm run build`. Webbläsartesterna omfattar stående och liggande mobilformat samt 1920 × 1080. Fysisk iPhone 16 och ROG Ally X återstår att testa. Testversionen använder spelets tidigare ljudbank.
