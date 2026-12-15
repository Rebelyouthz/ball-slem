export type Lang = 'sv' | 'en';

const STRINGS: Record<Lang, Record<string, string>> = {
  sv: {
    startLab: 'DYK IN I LABB 9',
    dailyDive: '🌐 Daily Seeded Dive',
    resumeOutpost: '▶ FORTSÄTT UTPOST',
    chooseClass: 'VÄLJ SLEM-ART (SPAK / D-PAD + [A] ELLER MUS):',
    ripperClinic: '🦿 RIPPER-DOC KAELENS CYBER-KLINIK & DNA',
    tabRipper: '🦿 Slimeware Kirurgi',
    tabSkills: '🧬 DNA Skill Tree (20)',
    tabShop: '🔮 Reliker & Gruvbutik',
    tabBestiary: '📖 Bestiarium & 35 Troféer',
    tabSettings: '⚙ Telemetry & Inställningar',
    openHatch: 'Öppna Luckan!',
    riskDive: '🔥 Risk-Dyk (2X Ω)',
    paused: 'SPELET PAUSAT',
    crushed: 'VEX KROSSADES I SCHAKTET',
    victory: '🏆 OVERSEER-9 OMEGA FÖRINTAD — AVGRUNDENS KUNG! 🏆',
    endlessContinue: '⚡ Fortsätt i ENDLESS ABYSS!',
    newRunLab: 'Ny Run i Labb 9',
    relicDraftTitle: '🔮 RELIK-SMEDJA // VÄLJ 1 SYNERGI-RELIK',
    rerollRelics: '🎲 Rulla om (10 💎)',
    heatProtocol: '🔥 OVERDRIVE PROTOKOLL (HEAT)',
  },
  en: {
    startLab: 'DROP INTO LAB 9',
    dailyDive: '🌐 Daily Seeded Dive',
    resumeOutpost: '▶ RESUME OUTPOST',
    chooseClass: 'SELECT SLIME SPECIES (STICK / D-PAD + [A] OR MOUSE):',
    ripperClinic: '🦿 RIPPER-DOC KAELEN CYBER-CLINIC & DNA',
    tabRipper: '🦿 Slimeware Surgery',
    tabSkills: '🧬 DNA Skill Tree (20)',
    tabShop: '🔮 Relics & Mine Shop',
    tabBestiary: '📖 Bestiary & 35 Trophies',
    tabSettings: '⚙ Telemetry & Settings',
    openHatch: 'Open Blast Doors!',
    riskDive: '🔥 Risk Dive (2X Ω)',
    paused: 'GAME PAUSED',
    crushed: 'VEX WAS CRUSHED IN THE SHAFT',
    victory: '🏆 OVERSEER-9 OMEGA DESTROYED — KING OF THE ABYSS! 🏆',
    endlessContinue: '⚡ Continue into ENDLESS ABYSS!',
    newRunLab: 'New Run in Lab 9',
    relicDraftTitle: '🔮 RELIC FORGE // CHOOSE 1 SYNERGY RELIC',
    rerollRelics: '🎲 Reroll (10 💎)',
    heatProtocol: '🔥 OVERDRIVE PROTOCOL (HEAT)',
  },
};

export function tr(key: string, lang: Lang = 'sv'): string {
  return STRINGS[lang][key] || STRINGS.sv[key] || key;
}
