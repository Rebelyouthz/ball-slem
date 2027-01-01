# Abyssal Slime · arbetsläge 2027-01-01

Läs även AGENTS.md och OVERLAMNING.md. Senare observationer här har företräde framför äldre versionsuppgifter.

| Källa | Verifierat vid övertagandet |
| --- | --- |
| main | 27e6de1398b5263109ee2c8838d555939bd94364, PR-grenen ligger 79 commits före main |
| Utkast #13, claude/tricks-179839008111523 | fdbf3dc8d77c99ebdbb6244b471c1f6138842de0. Lade till kontroll av ny webbversion på startskärmen. |
| Pages, full | gh-pages 589a2ee29023caa5d59b10f7cdf474fd40728495, 2.0.51. Startfil och boot matchar byte för byte. Byggstämpel 117f083f645dd7011c33d5966a13c4b14e717a76. |
| itch Windows | 176 MB zip märkt 2.0.51. Setup och portable 39 MB omärkta. Binärer ej körda. |
| itch HTML5 | Demo, uppdaterad 15.03 UTC. Betyg 4/5 från ett betyg. Individuell text och spelad version okända. |
| Övrigt | Inga GitHub Releases. Äldre uppgift om 2.0.52 på samtliga kanaler och Android ej styrkt. |

## Etapper

1. codex/vex-shot utgår från utkastets spets. Före första vinkelfixen fanns c021cfdad67acd31662e69bd9f2b67d1329ac212. Återfall rapporterat efter fixen. Spåra inmatning, plasma, rekyl, startpunkt, bana, träff, borttagning och rendering. Projektilerna finns i en array, effekter har egen pool.
2. Notiser och emblem. Kontrollera kö, placering, nya och hämtade belöningar, dubbla händelser och omladdning.
3. Vex, bybor, byggsteg, fiender och bossar. Inventera befintliga bildrutor och animationer först.
4. Bossentréer med läsbar förvarning, utan tidig skada. Testa alla sex och omspel.
5. Vagnens vägdelare, djupritning och rörelse. Kontrollera båda vägar.
6. Jämför synlig kropp med träffyta och osårbarhet. Ingen ändrad svårighet utan beslut.
7. Mät bildtider inklusive p95, ritningar och minne per scen. Skilj simulerad mobil från fysisk hårdvara.

## Säker återgång

Lokala taggar checkpoint/claude-fdbf3dc, checkpoint/main-27e6de1 och checkpoint/pages-589a2ee. Behåll utkast och main. Ångra en kodändring med git revert på arbetsgrenen. För Pages återställ föregående byggträd i en ny commit och verifiera index, robots och boot. Inga omskrivningar av historiken.

Använd tom QA-profil och testkopior. SaveStore.startOver har bara en reservplats. Kör alla tre Vitest-delar, typkontroll och separata web/desktop/demo-byggen. Kontrollera mobil i båda lägen och bred skärm, svenska och engelska samt demoavslut vid 500 m. Publicera bara testat innehåll med befintliga kanalbehörigheter.
