# Råmaterial

Det här är originalen till bilder, musik och ljud som är betalda men inte inbyggda i spelet än. Spelet laddar aldrig den här mappen. När något har klippts till och hamnat i `src/assets/` eller `public/audio/` kan det tas bort härifrån.

| Mapp | Vad | Blir |
|---|---|---|
| `miner/` | tio ark med ansikten, fyra gånger fyra. Ordningen står i `src/ui/Faces.ts`. | pratbilderna (paket 0.3) |
| `kroppar/` | de fem i byn i lösa delar | folk som rör sig (paket 0.6) |
| `hus/` | sju hus i fyra steg, från tomt till färdigt | bygget del för del (paket 0.6) |
| `musik/` | 30 spår. `spar.json` har takt, första slag och var de går att loopa utan skarv. | musiken (paket 0.5) |
| `ljud/` | 240 tagningar av 128 ljud. `namn.json` är listan. | ljuden (paket 0.4) |

Skripten som mäter och klipper ljud ligger i `tools/sound/`.
