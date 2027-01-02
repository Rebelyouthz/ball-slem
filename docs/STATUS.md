# Abyssal Slime · arbetsläge 2027-01-02

## Butik och trailer, fortfarande 2.0.56

Utgångspunkt 94f9d8dce851fe4787e323f472e463fe2cab1d2f på codex/abyssal-slime. Checkpoint på codex/store-56-checkpoint. Inga ändrade spelregler eller nya publika spelbyggen.

- Pages 384636b5e1cac16710a3101725e016dcbf16a76c lade till [speltrailern](https://rebelyouthz.github.io/ball-slem/watch/) och stillbilder. c5f20f9b6f1943b5a7ff37b69863c9e1dc1ebae3 lade till enbart watch/stills/gamedemo.jpg och gamefull.jpg. Båda publicerade filerna överensstämde med de lokala kopiorna.
- [Profilen](https://timmietooth.itch.io/) länkar till båda spelen. Engelska texter och egna klickbara illustrationer i beskrivningarna. Båda trailerinläggen kontrollerade som publicerade för [demo](https://timmietooth.itch.io/abyssal-slime-demo/devlog/1956364/two-views-of-a-very-bad-commute-new-gameplay-trailer) och [Windows](https://timmietooth.itch.io/abyssal-slime/devlog/1956363/gameplay-trailer-from-laying-bricks-to-operating-on-yourself).
- På demot togs den dubblerade toppbilden bort. Run game ligger nu direkt på den befintliga bakgrunden i 1152 × 864. Kvar att byta Embed BG till borrbilden, titelbild till fullversionen och kontrollera på fysiska enheter. Chrome behöll 1280 px bredd i testet av butikssidorna. Kontrollera även att mobilen kan starta demot och växla till helskärm.
- Android 2.0.51 säkerhetskopierad, signatur verifierad, versionskod 20051. Lokalt osignerat bygge 20056 har samma paketnamn com.abyssalslime.overdrive. Zipalign och filjämförelse av 2611 spelfiler godkända. Originalnyckel saknas för signering. Kontrollera certifikat, installation över föregående version och sparfil i testprofil innan uppladdning. Äldre Android-fil fortsatt dold.
- Återgång sker först i itch. Återställ tidigare beskrivningar eller länka till watch/stills/watch.jpg i stället för de två nya bilderna. Föregående demoram var 1200 × 800 och bannern var samma bild som spelbakgrunden. Återställ sedan vid behov med git revert c5f20f9 på en ny gren från aktuell gh-pages. Behåll watch så att devloggarna fungerar.

Läs AGENTS.md och OVERLAMNING.md. Den här filen ersätter äldre versionsuppgifter. Kontrollera alltid fjärrgrenarna igen före nästa bygge.

## Publicerat 2.0.56

[Inställningar, Vex, vagn, tester och återgång](releases/2.0.56.md). Spelkod 60c8891fb3ac29e69343395cc5e6e4d9c02912fa. Pages 5b991cba78dbcbffeea0f53645dd215969cee8bd. Den publika webben levererade rätt startfil och samtliga nio svenska ljudfiler matchade bygget.

- [Windows 3032445](https://timmietooth.itch.io/abyssal-slime/devlog/1954003/2056-switch-controls-mid-dive) och [demo 3032446](https://timmietooth.itch.io/abyssal-slime-demo/devlog/1954002/2056-a-hand-with-the-first-jump) jämförda via Butler, inga skillnader i de två respektive 993 posterna. Demots gräns är 500 m. Spelknappen visades efter uppackning. Boot-filen hämtad från itch-sidans inbäddade spel, /html/22072493-3032446/index.html, matchade kontrollsumman i testprotokollet.
- Separat osignerad Windows x64-installation med SHA-256 22279e9fc15d283e592e14f7caaae41791bafa95f0375f8a1a1938bfd1a9045d. Innehåll kontrollerat via /CHECKONLY samt start med separat profil i WebView2. Webb för telefon, ingen ny APK.
- Kvar att testa på fysisk telefon och Ally X, följa upp sena banor och långa spelpass samt komplettera saknade röster med rätt originalröst efter godkänd budget.

## Publicerat 2.0.55

[Utpost, reliker, rörelse, tester och återgång](releases/2.0.55.md). Spelkod e0a6ec37baaea50f758110ddc8ef9538b7ecbd89. Pages 8d5f45b46dbe55b24b23cd0a04cecdbd4c9cf96a. [Windows 3030990](https://timmietooth.itch.io/abyssal-slime/devlog/1953663/2055-the-mine-keeps-the-relics) och [demo 3030987](https://timmietooth.itch.io/abyssal-slime-demo/devlog/1953664/2055-a-better-grip-on-the-edge) via Butler. Båda jämförda utan filskillnader. Webben och demots inbäddade startadress levererade testade boot-filer. Windows-installationens innehåll kontrollerat via /CHECKONLY och start i WebView2 med testprofil. SHA-256 för separat Setup är 4f9b535246b097af431aeb9c041fc386e100fce87ed2777f9eedf50af8362cbe. Ingen Android-ändring.

## Publicerat 2.0.54

[Spelkod, tester, publiceringskvitton, devloggar och återgång](releases/2.0.54.md). Spelkod ddd77b8, Pages 5979b07, itch Windows 3028961 och demo 3028963. Mobil via webben. Två gamla manuella Windows-uppladdningar är dolda. Versionerna nedan är historik, inklusive utkast som nu ingår i 2.0.54.

Återstår att spela igenom på fysisk telefon och Ally X, mäta långa spelpass, följa upp skott, göra fler egna animationer för personer och vagn, utöka berättelsens minispel och testa sen balans. Kontrollera alltid senaste versionen hos varje distributör före nästa uppdatering.

## Tidigare utgåva 2.0.53

[Aktiva byggen, ändringslogg, kontroller och återställning](releases/2.0.53.md). Windows 3026714, HTML5-demo 3026732 och gh-pages b0f8fb6. Spelkod 14a5ef3. Android och äldre manuella filer är orörda.

## Källor och läge före 2.0.53

| Kanal | Underlag |
| --- | --- |
| main | 27e6de1398b5263109ee2c8838d555939bd94364. Utkast #13 låg 79 commits före main vid övertagandet. |
| claude/tricks-179839008111523 | Utkast #13, fdbf3dc8d77c99ebdbb6244b471c1f6138842de0. 2.0.52 innehåller sökningen efter webbuppdateringar på startskärmen. |
| Pages vid övertagandet | gh-pages 589a2ee29023caa5d59b10f7cdf474fd40728495, 2.0.51. Startfil och boot matchade. Byggstämpel 117f083f645dd7011c33d5966a13c4b14e717a76. |
| Pages 2.0.52 | 56a4e1d6d07b37a637f16653e5f01be49adb289a från fdbf3dc. Verifierat index och båda JS-filerna byte för byte. 1 156 tester. |
| codex/abyssal-slime | 14a5ef3b2ca8835cf359e1bf63f5ac0e0e508c61. Webb, demo och skrivbordsgränssnitt byggs separat. |
| itch HTML5 | Demo 2.0.51. Spelfilen i den inbäddade sidan visade 117f083. Ett offentligt betyg 4/5. Recension läst, spelad version okänd. Se [Windows och itch](releases/windows-itch.md). |
| itch Windows | 176 MB zip märkt 2.0.51. Setup och portable 39 MB omärkta. Binärer ej körda. |
| Övrigt | Android 2.0.51 är dolt på itch. Inga GitHub Releases. Ingen uppladdning till itch utan befintlig inloggning och ett kontrollerat paket för rätt kanal. |

Versionsnumren är leveransnamn. Matcha SHA i Inställningar och innehållet på servern. Webbkontrollen görs bara i helversionen på webben. En kvarliggande flik från 2.0.51 eller tidigare behöver laddas om för hand. Vid lokalt versionsbyte i Chromium låg inställningar kvar tills titelvyn öppnades. En omladdning, testguld och reservplats kvar.

## Vad som har verifierats

- **Skott.** Kod före vinkelfixen c021cfdad67acd31662e69bd9f2b67d1329ac212. Efter flera varv motsols hamnade handen utanför geléns index. Rekyl och betalning skedde trots en ogiltig startposition. Vid ett tvåminutersprov före fixen var 300 av 320 skapade projektiler ogiltiga. Normalisering i JellyBody och SoftBodySlime fanns redan i 117f083. Testet i 5c2f72ff692746b13cc64563631dc7047327d38a följer även träff, paus, tom plasma, eldhastighet och utgång med full partikelpool. Projektilerna tas bort ur en array. De delar ingen pool med effekterna. En separat återkomst efter fixen är fortfarande obekräftad.
- **Notiser.** b72e5a5f4c29c5cb2abff0f5448821557052630e. Prioriterad kö, läst separat från hämtat, kvitto i Arkivet → Emblemen. Äldre sparfiler utan unread fungerar. Två upplåsningar och en dubblett gav två belöningar. 140 guld blev 160 plus en skärva, kvar efter omladdning. Tangentbordet hämtade den tredje. Provat på svenska och engelska.
- **Vagn.** 14a5ef3. Schaktets vägdelare och skyltar ritades ovanpå vagnen. Ett separat tomt rum under resan skyddar vägvalet i det sparade schaktet. Båda förgreningarna testade före och efter, inklusive återgång. Ingen ändring av kollisioner eller banor.

## Nästa etapper

1. Vid fler uteblivna skott, dokumentera byggstämpel, vapen, läge, bana och inmatning. Spåra köp, startpunkt, rörelse, ritning och träff var för sig. Vagnens egna skott har ett annat flöde.
2. Fler samtidiga priser, manuell handkontroll, lång session med äldre sparfil i testprofil. Behåll belopp och villkor.
3. Vex, bybor, byggsteg, fiender och bossar. Börja med HomeArt, Puppet, Paperdoll, CreatureArt, ConstructionArt och BossArt. Kontrollera vad som faktiskt visas med befintliga bildrutor. Akt 14 har 15 WebP, inklusive fyra stillbilder. Se material/bilder och tools/bildjobb/chatgpt. Behåll original, tabeller och transparens.
4. Bossentréer med läsbar förvarning. Kontrollera alla sex, omspel, avbrott, rotering och att första skadan inte kommer tidigare.
5. Vagnens rörelser och sidovy. Spela hela sträckan i båda lägen.
6. Jämför faktisk kontakt och osårbarhet med bilder för spelare, fiender och bossar innan balansändringar.
7. Mät bildtider inklusive p95, ritningar och minne per scen. Skilj simulerad mobil från fysisk iPhone och Ally.

## Säker återgång

Lokala taggar checkpoint/claude-fdbf3dc, checkpoint/main-27e6de1, checkpoint/pages-589a2ee, checkpoint/pages-56a4e1d och checkpoint/pre-boss. Behåll utkast och main. Använd git revert på arbetsgrenen för en enskild ändring. På gh-pages ångras den senaste leveransen i en ny commit. Verifiera föregående index, robots, JS och CSS före vanlig push. Inga omskrivningar av historiken.

Använd tom QA-profil och testkopior. SaveStore.startOver har bara en reservplats. Kör alla tre Vitest-delar, typkontroll och separata web/desktop/demo-byggen. Kontrollera mobil i båda lägen och bred skärm, svenska och engelska samt demoavslut vid 500 m. Ett desktop-bygge av gränssnittet behöver även Windows-paketering och startprov före leverans.

## Senaste kontrollen

- 2.0.53 är lokal. Källkod 14a5ef3b2ca8835cf359e1bf63f5ac0e0e508c61. Pages-kandidat b0f8fb6b9f8e6fe22535324ceee5bd725a2ddcd9 med föregående paket kvar. Omvänd patch kontrollerad med git apply -R --check. Enbart frontend för Windows, ingen verifierad Windows-binär.
- Tre Vitest-delar gav 353 + 467 + 341 = 1 161 godkända tester. Del 1 kördes om efter en tidsgräns i ett dörrtest. Vid omkörningen tog det 14,4 sekunder med 60 sekunders generell testgräns. Ingen kontroll togs bort. Tom QA-profil, lokal webbläsarkontroll av webb, demo och desktop-gränssnitt. Demoarkivet har 985 filer, SHA256 4ef4e9dab32d9c36a39e35f8f1b849e64806be0296046292d2f485bbfece7c1c.
- Simulerad handkontroll, 18 000 steg i 120 Hz med påfylld plasma. Två nivåval och två återkomster från vagnen. 386 avfyrningar, 929 projektiler med bonusar, 918 borttagna, 11 kvar, 0 ogiltiga. Separat touchprov med åtta varv, 62 projektiler, 0 ogiltiga. Inte ett bevis för alla vapen eller telefoner.
- Utanför kandidaten finns lokala grenar codex/boss-entry (6789c3b, sex entréer i två skärmlägen samt omspel, kontrollera nedre kanten) och codex/controls (eacef5c dörrar, 192eca4 spak, därefter köp i labbet). De ska granskas och testas separat innan de ingår i en leverans. Grenarna utgår båda från 14a5ef3.
- Planerade utökningar är berättelseanknutna minispel, fler sidovägar och parallella uppdrag, tydligare vägledning, en sen andra chans, minst 20 reliker med val av byte, nya permanenta och tillfälliga kort, stegvis två och tre delar och ett extra vapen. Testa svårighet även efter Kryomatriarken. Ingen av dessa utökningar ingår i 14a5ef3.

## Varje släpp

1. Granska samtliga ändringar och spara återgångspunkt. Bekräfta samma version och källkod på alla tre destinationerna. Se [utkasten](releases/2.0.53.md).
2. Kontrollera åtkomst, befintliga kanalnamn, sparfilskompatibilitet, Windows-paket, demoavslut och samtliga tester innan första publicering. Vid blockerad kanal hålls nästa samlade släpp. Ändra inte pris, åtkomst eller tidigare filer i andra kanaler.
3. Full webb hör till GitHub Pages. Den betalda itch-sidan timmietooth/abyssal-slime får enbart verifierad fullversion för sin befintliga plattform. timmietooth/abyssal-slime-demo får endast ett separat build:demo med 500-metersgräns. Kontrollera att inget fullpaket hamnar i demoarkivet.
4. Verifiera spelen via respektive startpunkt efter publiceringen. Lägg ett eget devlogginlägg på varje itch-sida med ändringar för just den utgåvan. Uppdatera ändringsloggen på GitHub. Anteckna versionsnummer, käll-SHA, Pages-SHA, uppladdningsstatus och länkar till de båda publicerade inläggen. Kontrollera befintliga inlägg före omförsök för att undvika dubbletter.

## Pågående på codex/guide, ej utgivet

Utgår från e1f290e236da72d50436179f92479fa944c379df, lokal återgång checkpoint/pre-guide-53. Två val före första berättelsestarten. Normal behåller reglerna. Nybörjare är ett valfritt stöd för berättelsen. Inga nya svårighetsgrader. Prov med enbart erbjuden hoppknapp, 35 % spak och full spak nådde hissen med tre riktiga låsträffar i tests/assistance.test.ts. Språktestet passerade. Fortsätt med skärmrotation, full genomspelning via knappar, röststöd på enheter, höga fall, vägledning hemma, belöning och gamla sparfiler. Granska aktivering av tips, återgång till Randen och kontroller i sena områden innan leverans. Kör om alla tre testgrupper, demo, Windows och webb före gemensam release. Utgåvan 2.0.53 är oförändrad.

## Skolans bredbild, lokal förhandsversion

På codex/school-edges efter 3a5fdb5, separat ändring 3ee62f7beb1a8873da6b93e6157be6a00a1629f8. Ångra med git revert 3ee62f7. Gymnastiksalen fyller breda skärmar med samma målning. Spelplanen förblir 1200 × 800 i liggande läge. Mattorna syns bara i Väggspark och instruktioner ligger ovanför tricktext och slem. Ändringen berör enbart skolan.

61 riktade tester godkända. Typkontroll och Chromium med simulerad Ally-profil, 1920 × 1080, RB/LB, 1620 × 1080 spelyta och målning ända till kanten. Även provat 1280 × 720, 852 × 393 och 393 × 852 för bakgrunden. Ingen fysisk Ally-verifiering. Ej publicerad. Fem tidsgränser i tidigare körning av hela testsviten på 3a5fdb5, kör om samtliga testgrupper med lägre samtidighet före leverans.

## Ettan, bredbild och byggplatser • lokal förhandsversion

Gren `codex/one` utgår från `3209afe21ff652c9dcac8b2fcec24a5ec7428f8a` (tagg `checkpoint/pre-one-53`). Innehåller även tidigare lokala skol- och nybörjarändringar. Inga nya utgåvor. Fortsatt 2.0.53 i publiceringsmatrisen ovan.

| Ändring | Lokal commit | Omfattning |
| --- | --- | --- |
| Ettan | d4a08d3e82c3ac44c842a5ec9d8e42de227b81e8 | 16 poser med gemensamt fotfäste i nb_one_v1.webp. Koordinater i docs/art/nb_one_v1.csv. Originalet ligger kvar och visas rättvänt under laddning. Reaktioner i skolan, blick efter hopp för fem bybor med befintliga ledade kroppar. |
| Bredbild | 8737326ff2b24bfa476acf129489a75ffd3f9d57 | Separat miljö utanför spelytan. Kameran följer de vågräta banorna. Schaktets sidogångar använder befintliga målningar och djup. Ingen ändring av träffytor eller styrning. |
| Byggen | 2404a82468d71c9db1fda6e35eeb3f08b22d84fa | Golv, inre väggar, rör, beslag, detaljer och landningsdamm i de sju grundbyggena. Oförändrade kostnader, sparformat, tider och regler för delbetalning. |
| Test | 43cab9427922e279560db65b9c62c24a1c27cbdd | Kontroll av sidobredd, skala och vändning. |

Ångra i omvänd ordning på en arbetsgren med `git revert 43cab94 2404a82 8737326 d4a08d3`. För enbart byggen räcker `git revert 2404a82`. Separata lokala taggar checkpoint/one-poses och checkpoint/panorama.

Typkontroll och 97 unika riktade tester godkända i 12 filer. Två omgångar med 56 respektive 43 tester där två tester för Ettan upprepades. Fyra av filerna kördes om efter detaljarbetet på husen. I Chromium användes isolerade testprofiler. Skolan öppnades via menyn och prologen via Normal. Byn och schaktet kontrollerades också med styrda scenbyten. Skärmbilder i 1920 × 1080, 1280 × 720, 1200 × 800, 852 × 393 och 393 × 852. Kontrollerade byte mellan bredbild och porträtt. 630 ritprov för byggen över sju hus, tre nivåer, tre betalningsandelar och tio tidpunkter. Kliniken kontrollerad i närbild. Repövningens demonstration gav rutorna 0, 4, 5, 6, 7, 6, 7, 12, 3, 0.

Prestandaprov med WebGL avstängt i molnets Chromium på 1200 × 800. 80 parade prov per variant, samma övning, tidigare stillbild mot ny animation, med pixelavläsning efter ritning. Median 25,1 respektive 25,0 ms, p95 38,6 respektive 38,9 ms. En separat bildinsamling under belastning gav p95 80,3 ms. Det här mäter inte fysisk enhet eller stabil bildfrekvens. Innan släpp återstår bland annat fysisk handkontroll, faktisk GPU, prestanda med sidoytor, vagnens alla perspektiv och fler sidobanor, hela testsviten och separata utgåveprov. Nästa animationsarbete för övriga bybor behöver egna poser.
