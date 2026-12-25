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
export type VoiceLine = Tip | 'up' | 'down' | `talk${number}`;
