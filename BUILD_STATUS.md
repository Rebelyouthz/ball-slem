# ABYSSAL SLIME // AAA Build Status & Architecture Checkpoint

Detta dokument spårar hela byggstatusen på disk så att noll arbete någonsin kan gå förlorat.

## Färdigbyggt, Kompilerat (`npm run build` ✓ 0 fel) & Säkrat i Git
1. **Fas 1 — 120Hz Modulär Motor & Zero-GC Pooler (`src/core/`):**
   - Låst `120 Hz` fixed-timestep med render-interpolering ([FixedLoop.ts](src/core/FixedLoop.ts)).
   - Zero-GC `Float32Array` Struct-of-Arrays för 6 000 partiklar, 384 gibs, 96 chockvågor, 96 slagblixtar & 96 stridstexter ([ParticlePool.ts](src/core/ParticlePool.ts)).
   - Perlin/fbm 1D kameraskakning + vertikal *Look-Ahead* ([Camera2D.ts](src/rendering/Camera2D.ts)) och alla 9 ursprungsbuggar åtgärdade (inkl. 8-raders 16-frame pickup-atlas i [AssetFactory.ts](src/rendering/AssetFactory.ts)).
2. **Fas 2 — 360° Vektor-Styrning, Active Form-Weaving & 100 % ROG Ally X UX (`src/input/`):**
   - Radiell analog deadzone, Dual-Motor Haptic Rumble, dynamiska Xbox/PS/KB/Touch-knappikoner och 100 % spak-/D-pad-navigering genom alla menyer ([InputManager.ts](src/input/InputManager.ts)).
   - Active Form-Weaving via Bio-Plasma: *Sticky Grapple-Whip* (`[LB / Q]`), *Heavy Meteor Slam* (`[B / S]`), *Chrono-Parry* (`[RB / F]`) och *360° Kurvad / Blink / Wave Vector-Dash* (`[X / LT / SHIFT]`).
3. **Fas 3 — ★ SLIMEWARE Cyberpunk Bio-Ripperdoc & 6 Inbäddade Rekyl-Vapen ★ (`src/slimeware/`, `src/ui/`):**
   - 6 kirurgiska kroppszoner med rariteter, `MK.I – MK.V`-uppgraderingar, live Röntgen-anatomi & 6-axlig fysikradar ([SlimewareSystem.ts](src/slimeware/SlimewareSystem.ts), [RipperAndMenus.ts](src/ui/RipperAndMenus.ts)).
   - 6 rekyl-drivna 360° Cyber-Vapen (*Puls-Hagelgevär*, *Kiroshi Smart-Needle Swarm*, *Abyssal Railgun*, *Termisk Monowire*, *Bio-Graviton Mörsare*, *Orbital Såg-Drönare*) + *Mitosis Klon-Delning*, *Parasite Mech-Kapning*, *Skrot-Katamari* och *Edgerunner Chrome Overclock (`101–150 MW`)*.
4. **Fas 4 — WebGL2 GPU Shader-Pipeline, XPBD Soft-Body Slem & Mjuka Skuggor (`src/rendering/`, `src/physics/`):**
   - 16-noders XPBD gelémembran med synlig inre kärnreaktor och rekylerande vapenpipa inuti slemmet ([SoftBodySlime.ts](src/physics/SoftBodySlime.ts)).
   - WebGL2 `#version 300 es` GPU-kompositor med Kawase HDR-Bloom, plattformsskuggor, Magma Heat-Haze UV-refraktion, Frost-vinjett, kromatisk aberration och Overclock Glitch-slices ([WebGLPostFX.ts](src/rendering/WebGLPostFX.ts)).
5. **Fas 5 & 6 — Seeded Chunk-Director, 6 Biomer, 11 Taktiska Fiender & 6 Flerfas-Bossar (`src/world/`, `src/game/`):**
   - Deterministisk `SeededRNG` (inkl. *Daily Seeded Dive*), Labb 9 Mezzanine-start, Grind-rails, Lasergaller, sprängbara hemliga Svartabörs-kliniker, 11 fiende-FSMs och samtliga 6 Flerfas-Bossar ända ner till Slutbossen **OVERSEER-9 OMEGA** på 3 000 m ([ChunkGenerator.ts](src/world/ChunkGenerator.ts), [GameSimulation.ts](src/game/GameSimulation.ts)).
6. **Fas 7 & 8 — 5 Slem-Arter, Synergi-Reliker, dB-Ljudbussar, Achievements & Mid-Run Suspend (`src/rpg/`, `src/audio/`, `src/platform/`, `steam/`):**
   - Sample-exakt WebAudio-sequencer med Master Limiter & Sidechain Ducking ([AudioEngine.ts](src/audio/AudioEngine.ts)).
   - Versionshanterat `.bak`-sparsystem, **Mid-Run Outpost Suspend/Resume**, **14 Steam-redo Achievements med live Toast-popup** ([Achievements.ts](src/platform/Achievements.ts)) och SteamPipe `.vdf`-mall ([app_build_template.vdf](steam/app_build_template.vdf)).

## Hur du kör spelet lokalt (PC / ROG Ally X)
- Utvecklingsserver med live-reload: `npm run dev` (öppna `http://localhost:5173`)
- Produktionsbygge (`dist/`): `npm run build` (eller `npm run preview`)

## Valbara Expansioner för Nästa Pass (Kan köras superbilligt med Neon eller Carbon!)
- Utöka innehållskatalogerna (fler handdesignade chunk-rum i `ChunkGenerator.ts`, 30+ extra reliker i `Progression.ts`, full EN/SV språkväxling i UI).
- Initiera `npx @tauri-apps/cli init` när Rust (`cargo`) är installerat på maskinen för att kompilera den fristående `.exe`-filen direkt från `dist/`.
