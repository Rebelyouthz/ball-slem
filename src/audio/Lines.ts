import type { LandingGrade, Slip } from '../game/Landing';
import { tr } from '../i18n';

export const feedback = {
  guide: tr`Upp strax före marken. Ner när du landar.`,
  fine: tr`Snyggt! Alla organ kvar.`,
  early: tr`Lite för tidigt. Vänta in marken.`,
  late: tr`Lite sent. Börja rörelsen tidigare.`,
  miss: tr`Bra början! Dra ner när du landar.`,
  jump: tr`Hopp räddar bara halva smällen.`,
};
export type Tip = keyof typeof feedback;
export type VoiceLine = Tip | 'up' | 'down' | `talk${number}` | import('../story/Act').ActLine;

export function landingTip(slip: Slip): Tip {
  switch (slip) {
    case 'none': return 'fine';
    case 'button': return 'jump';
    case 'uncaught': return 'miss';
    case 'untried': return 'guide';
    default: return slip;
  }
}

export const landingName = (g: LandingGrade): string =>
  ({
    dead: tr`Falldöd`,
    awful: tr`Kraschlandning`,
    bad: tr`Dålig landning`,
    okay: tr`Okej landning`,
    good: tr`Bra landning`,
    great: tr`Riktigt bra landning`,
    perfect: tr`Perfekt landning`,
    amazing: tr`Magisk landning`,
  })[g];
