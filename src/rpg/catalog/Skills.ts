import { tr } from '../../i18n';

export interface SkillNodeDef {
  id: string;
  /** Cell in the 4 × 3 mutation atlas. */
  cell?: number;
  /** Vertical focal point when the illustration is cropped to landscape. */
  focusY?: number;
  branch: string;
  /** Not offered before the story has come this far. */
  act?: 1 | 2 | 3;
  name: string;
  cost: number;
  req: string[];
  x: number;
  y: number;
  color: string;
}

export const SKILL_NODES: readonly SkillNodeDef[] = [
  { id: 'k1', branch: tr`Rörelse`, name: tr`Kinetiskt slem`, cost: 1, req: [], x: 95, y: 72, color: '#38e8ff' },
  { id: 'k2', branch: tr`Rörelse`, name: tr`Luftakrobat`, cost: 1, req: ['k1'], x: 225, y: 72, color: '#38e8ff' },
  { id: 'k3', branch: tr`Rörelse`, name: tr`Extra tryck`, cost: 2, req: ['k2'], x: 355, y: 72, color: '#0ea5e9' },
  { id: 'k4', branch: tr`Rörelse`, name: tr`Vätskedynamik`, cost: 2, req: ['k3'], x: 485, y: 72, color: '#0284c7' },
  { id: 'k5', branch: tr`Rörelse`, name: tr`Fantomslem`, cost: 3, req: ['k4'], x: 595, y: 72, color: '#7dd3fc' },

  { id: 'e1', branch: tr`Studs`, name: tr`Gummikärna`, cost: 1, req: [], x: 95, y: 168, color: '#ffbe3b' },
  { id: 'e2', branch: tr`Studs`, name: tr`Dubbelhopp`, cost: 2, req: ['e1'], x: 225, y: 168, color: '#f59e0b' },
  { id: 'e3', branch: tr`Studs`, name: tr`Combomästare`, cost: 2, req: ['e2'], x: 355, y: 168, color: '#fb923c' },
  { id: 'e4', branch: tr`Studs`, name: tr`Stampvåg`, cost: 2, req: ['e3'], x: 485, y: 168, color: '#f97316' },
  { id: 'e5', branch: tr`Studs`, name: 'Supernova', cost: 3, req: ['e4'], x: 595, y: 168, color: '#fde047' },

  { id: 'b1', branch: tr`Vapen`, name: tr`Plasmainjektor`, cost: 1, req: [], x: 95, y: 266, color: '#2ef79f' },
  { id: 'b2', branch: tr`Vapen`, name: tr`Syrahud`, cost: 1, req: ['b1'], x: 225, y: 266, color: '#10b981' },
  { id: 'b3', branch: tr`Vapen`, name: tr`Golvbrytare`, cost: 2, req: ['b2'], x: 355, y: 266, color: '#059669' },
  { id: 'b4', branch: tr`Vapen`, name: tr`Kylflänsar`, cost: 2, req: ['b3'], x: 485, y: 266, color: '#34d399' },
  { id: 'b5', branch: tr`Vapen`, name: tr`Finkalibrering`, cost: 3, req: ['b4'], x: 595, y: 266, color: '#a7f3d0' },

  { id: 'v1', branch: tr`Kropp`, name: tr`Förstärkt membran`, cost: 1, req: [], x: 95, y: 364, color: '#ff3358' },
  { id: 'v2', branch: tr`Kropp`, name: tr`Kristallmagnet`, cost: 1, req: ['v1'], x: 225, y: 364, color: '#e879f9' },
  { id: 'v3', branch: tr`Kropp`, name: tr`Blodtörst`, cost: 2, req: ['v2'], x: 355, y: 364, color: '#c074ff' },
  { id: 'v4', branch: tr`Kropp`, name: tr`Gruvmästare`, cost: 2, req: ['v3'], x: 485, y: 364, color: '#a855f7' },
  { id: 'v5', branch: tr`Kropp`, name: tr`Odödlig kärna`, cost: 3, req: ['v4'], x: 595, y: 364, color: '#fda4af' },
  { id: 'k6', cell: 0, branch: tr`Rörelse`, name: tr`Krokben`, cost: 1, req: ['k1'], x: 720, y: 72, color: '#38e8ff' },
  { id: 'e6', cell: 1, branch: tr`Studs`, name: tr`Huvudjägare`, cost: 1, req: ['e1'], x: 720, y: 168, color: '#ffbe3b' },
  { id: 'b6', cell: 2, branch: tr`Vapen`, name: tr`Slaktaren`, cost: 1, req: ['b1'], x: 720, y: 264, color: '#2ef79f' },
  { id: 'v6', cell: 3, branch: tr`Kropp`, name: tr`Stålhjärta`, cost: 1, req: [], x: 720, y: 360, color: '#ff5574' },
  { id: 'k7', cell: 4, branch: tr`Rörelse`, name: tr`Likskutt`, cost: 1, req: [], x: 840, y: 72, color: '#38e8ff' },
  { id: 'e7', cell: 5, branch: tr`Studs`, name: tr`Gravsten`, cost: 1, req: [], x: 840, y: 168, color: '#ffbe3b' },
  { id: 'b7', cell: 6, branch: tr`Vapen`, name: tr`Dödsrossel`, cost: 1, req: ['b2'], x: 840, y: 264, color: '#2ef79f' },
  { id: 'v7', cell: 7, branch: tr`Kropp`, name: tr`Blodgivare`, cost: 1, req: ['v1'], x: 840, y: 360, color: '#ff5574' },
  { id: 'k8', cell: 8, branch: tr`Rörelse`, name: tr`Lånad tid`, cost: 1, req: ['k2'], x: 960, y: 72, color: '#38e8ff' },
  { id: 'e8', cell: 9, branch: tr`Studs`, name: tr`Köttkvarn`, cost: 1, req: ['e2'], x: 960, y: 168, color: '#ffbe3b' },
  { id: 'b8', cell: 10, branch: tr`Vapen`, name: tr`Kortslutning`, cost: 1, req: [], x: 960, y: 264, color: '#2ef79f' },
  { id: 'v8', cell: 11, branch: tr`Kropp`, name: tr`Gravplundrare`, cost: 1, req: ['v2'], x: 960, y: 360, color: '#ff5574' },
  { id: 'k9', branch: tr`Rörelse`, name: tr`Sista studsen`, cost: 1, req: ['k2'], x: 1080, y: 72, color: '#38e8ff' },
  { id: 'e9', branch: tr`Studs`, name: tr`Ögonmått`, cost: 1, req: ['e1'], x: 1080, y: 168, color: '#ffbe3b' },
  { id: 'b9', branch: tr`Vapen`, name: tr`Blyhicka`, cost: 1, req: ['b2'], x: 1080, y: 264, color: '#2ef79f' },
  { id: 'v9', branch: tr`Kropp`, name: tr`Reservlik`, cost: 1, req: ['v3'], x: 1080, y: 360, color: '#ff5574' },
  { id: 'k10', branch: tr`Rörelse`, name: tr`Bakslag`, cost: 1, req: ['k1'], x: 1200, y: 72, color: '#38e8ff' },
  { id: 'e10', focusY: 28, branch: tr`Studs`, name: tr`Skallknäck`, cost: 1, req: ['e1'], x: 1200, y: 168, color: '#ffbe3b' },
  { id: 'b10', focusY: 14, branch: tr`Vapen`, name: tr`Snorprojektil`, cost: 1, req: ['b1'], x: 1200, y: 264, color: '#2ef79f' },
  { id: 'v10', branch: tr`Kropp`, name: tr`Blodåterbäring`, cost: 1, req: ['v1'], x: 1200, y: 360, color: '#ff5574' },
  { id: 'k11', branch: tr`Rörelse`, name: tr`Ficktjuv`, cost: 1, req: ['k1'], x: 1320, y: 72, color: '#38e8ff' },
  { id: 'e11', focusY: 59, branch: tr`Studs`, name: tr`Tandlossning`, cost: 1, req: ['e1'], x: 1320, y: 168, color: '#ffbe3b' },
  { id: 'b11', branch: tr`Vapen`, name: tr`Brevbomb`, cost: 1, req: ['b1'], x: 1320, y: 264, color: '#2ef79f' },
  { id: 'v11', focusY: 28, branch: tr`Kropp`, name: tr`Låneklocka`, cost: 1, req: ['v1'], x: 1320, y: 360, color: '#ff5574' },
  { id: 'k12', focusY: 30, branch: tr`Rörelse`, name: tr`Bläckfisk`, cost: 1, req: ['k1'], x: 1440, y: 72, color: '#38e8ff' },
  { id: 'e12', focusY: 54, branch: tr`Studs`, name: tr`Efterskalv`, cost: 1, req: ['e1'], x: 1440, y: 168, color: '#ffbe3b' },
  { id: 'b12', focusY: 42, branch: tr`Vapen`, name: tr`Tryckkokare`, cost: 1, req: ['b1'], x: 1440, y: 264, color: '#2ef79f' },
  { id: 'v12', focusY: 45, branch: tr`Kropp`, name: tr`Nödhud`, cost: 1, req: ['v1'], x: 1440, y: 360, color: '#ff5574' },

  // Twelve more open up in each of the first three acts. What they do is in game/dive/Cards.ts.
  { id: 'k13', act: 1, focusY: 48, branch: tr`Rörelse`, name: tr`Halka`, cost: 1, req: [], x: 1560, y: 72, color: '#38e8ff' },
  { id: 'k14', act: 1, focusY: 48, branch: tr`Rörelse`, name: tr`Snurrskalle`, cost: 1, req: [], x: 1680, y: 72, color: '#38e8ff' },
  { id: 'k15', act: 1, focusY: 48, branch: tr`Rörelse`, name: tr`Taxameter`, cost: 1, req: [], x: 1800, y: 72, color: '#38e8ff' },
  { id: 'k16', act: 2, focusY: 48, branch: tr`Rörelse`, name: tr`Sista bussen`, cost: 1, req: [], x: 1920, y: 72, color: '#38e8ff' },
  { id: 'k17', act: 2, focusY: 48, branch: tr`Rörelse`, name: tr`Gummisula`, cost: 1, req: [], x: 2040, y: 72, color: '#38e8ff' },
  { id: 'k18', act: 2, focusY: 48, branch: tr`Rörelse`, name: tr`Blöta fötter`, cost: 1, req: [], x: 2160, y: 72, color: '#38e8ff' },
  { id: 'k19', act: 3, focusY: 48, branch: tr`Rörelse`, name: tr`Dansk skalle`, cost: 1, req: [], x: 2280, y: 72, color: '#38e8ff' },
  { id: 'k20', act: 3, focusY: 48, branch: tr`Rörelse`, name: tr`Andra andningen`, cost: 1, req: [], x: 2400, y: 72, color: '#38e8ff' },
  { id: 'k21', act: 3, focusY: 48, branch: tr`Rörelse`, name: tr`Osynlig hemgång`, cost: 1, req: [], x: 2520, y: 72, color: '#38e8ff' },
  { id: 'e13', act: 1, focusY: 48, branch: tr`Studs`, name: 'Domino', cost: 1, req: [], x: 1560, y: 168, color: '#ffbe3b' },
  { id: 'e14', act: 1, focusY: 48, branch: tr`Studs`, name: tr`Blåmärken`, cost: 1, req: [], x: 1680, y: 168, color: '#ffbe3b' },
  { id: 'e15', act: 1, focusY: 48, branch: tr`Studs`, name: tr`Kistlock`, cost: 1, req: [], x: 1800, y: 168, color: '#ffbe3b' },
  { id: 'e16', act: 2, focusY: 48, branch: tr`Studs`, name: tr`Tungsint`, cost: 1, req: [], x: 1920, y: 168, color: '#ffbe3b' },
  { id: 'e17', act: 2, focusY: 48, branch: tr`Studs`, name: tr`Ekotramp`, cost: 1, req: [], x: 2040, y: 168, color: '#ffbe3b' },
  { id: 'e18', act: 2, focusY: 48, branch: tr`Studs`, name: tr`Trampolin`, cost: 1, req: [], x: 2160, y: 168, color: '#ffbe3b' },
  { id: 'e19', act: 3, focusY: 48, branch: tr`Studs`, name: tr`Kyrkklocka`, cost: 1, req: [], x: 2280, y: 168, color: '#ffbe3b' },
  { id: 'e20', act: 3, focusY: 48, branch: tr`Studs`, name: tr`Hattbyte`, cost: 1, req: [], x: 2400, y: 168, color: '#ffbe3b' },
  { id: 'e21', act: 3, focusY: 48, branch: tr`Studs`, name: tr`Grannfejd`, cost: 1, req: [], x: 2520, y: 168, color: '#ffbe3b' },
  { id: 'b13', act: 1, focusY: 48, branch: tr`Vapen`, name: tr`Varmkorv`, cost: 1, req: [], x: 1560, y: 264, color: '#2ef79f' },
  { id: 'b14', act: 1, focusY: 48, branch: tr`Vapen`, name: tr`Dubbelmoral`, cost: 1, req: [], x: 1680, y: 264, color: '#2ef79f' },
  { id: 'b15', act: 1, focusY: 48, branch: tr`Vapen`, name: tr`Kvittens`, cost: 1, req: [], x: 1800, y: 264, color: '#2ef79f' },
  { id: 'b16', act: 2, focusY: 48, branch: tr`Vapen`, name: tr`Returskott`, cost: 1, req: [], x: 1920, y: 264, color: '#2ef79f' },
  { id: 'b17', act: 2, focusY: 48, branch: tr`Vapen`, name: tr`Gaffeltruck`, cost: 1, req: [], x: 2040, y: 264, color: '#2ef79f' },
  { id: 'b18', act: 2, focusY: 48, branch: tr`Vapen`, name: tr`Hostattack`, cost: 1, req: [], x: 2160, y: 264, color: '#2ef79f' },
  { id: 'b19', act: 3, focusY: 48, branch: tr`Vapen`, name: tr`Fel adress`, cost: 1, req: [], x: 2280, y: 264, color: '#2ef79f' },
  { id: 'b20', act: 3, focusY: 48, branch: tr`Vapen`, name: tr`Brandövning`, cost: 1, req: [], x: 2400, y: 264, color: '#2ef79f' },
  { id: 'b21', act: 3, focusY: 48, branch: tr`Vapen`, name: tr`Tack detsamma`, cost: 1, req: [], x: 2520, y: 264, color: '#2ef79f' },
  { id: 'v13', act: 1, focusY: 48, branch: tr`Kropp`, name: tr`Magsäck`, cost: 1, req: [], x: 1560, y: 360, color: '#ff5574' },
  { id: 'v14', act: 1, focusY: 48, branch: tr`Kropp`, name: tr`Smörgås`, cost: 1, req: [], x: 1680, y: 360, color: '#ff5574' },
  { id: 'v15', act: 1, focusY: 48, branch: tr`Kropp`, name: tr`Bihang`, cost: 1, req: [], x: 1800, y: 360, color: '#ff5574' },
  { id: 'v16', act: 2, focusY: 48, branch: tr`Kropp`, name: tr`Ärrvävnad`, cost: 1, req: [], x: 1920, y: 360, color: '#ff5574' },
  { id: 'v17', act: 2, focusY: 48, branch: tr`Kropp`, name: tr`Kallsvett`, cost: 1, req: [], x: 2040, y: 360, color: '#ff5574' },
  { id: 'v18', act: 2, focusY: 48, branch: tr`Kropp`, name: tr`Mjuka knän`, cost: 1, req: [], x: 2160, y: 360, color: '#ff5574' },
  { id: 'v19', act: 3, focusY: 48, branch: tr`Kropp`, name: tr`Nära döden-rabatt`, cost: 1, req: [], x: 2280, y: 360, color: '#ff5574' },
  { id: 'v20', act: 3, focusY: 48, branch: tr`Kropp`, name: tr`Hemförsäkring`, cost: 1, req: [], x: 2400, y: 360, color: '#ff5574' },
  { id: 'v21', act: 3, focusY: 48, branch: tr`Kropp`, name: tr`Arvtagaren`, cost: 1, req: [], x: 2520, y: 360, color: '#ff5574' },
  { id: 'k22', act: 1, focusY: 48, branch: tr`Rörelse`, name: tr`Luftficka`, cost: 1, req: [], x: 2640, y: 72, color: '#38e8ff' },
  { id: 'b22', act: 2, focusY: 48, branch: tr`Vapen`, name: tr`Kall pipa`, cost: 1, req: [], x: 2640, y: 264, color: '#2ef79f' },
  { id: 'v22', act: 3, focusY: 48, branch: tr`Kropp`, name: tr`Reservpuls`, cost: 1, req: [], x: 2640, y: 360, color: '#ff5574' },
];
/** Chapters behind him before the cards of each act are in the deck. */
export const CARDS_FROM = { 1: 2, 2: 5, 3: 8 } as const;
