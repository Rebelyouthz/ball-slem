/** Which language the game is in. Kept apart from the texts, because it is settled before the game is loaded. */

export type Lang = 'en' | 'sv';

const KEY = 'abyssal_lang';
const isLang = (v: unknown): v is Lang => v === 'en' || v === 'sv';

/** What was picked before, or null for whoever is here for the first time. */
export function chosenLang(): Lang | null {
  try {
    const v = localStorage.getItem(KEY);
    return isLang(v) ? v : null;
  } catch {
    return null;
  }
}

/** For whoever has not chosen, whatever the phone speaks. Swedish is something you pick. */
export const DEFAULT_LANG: Lang = 'en';

export function chooseLang(lang: Lang): void {
  try {
    localStorage.setItem(KEY, lang);
  } catch {
    // Storage is shut. The game then asks again next time.
  }
}
