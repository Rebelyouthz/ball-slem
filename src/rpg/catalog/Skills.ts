import { tr } from '../../i18n';

export interface SkillNodeDef {
  id: string;
  branch: string;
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
];
