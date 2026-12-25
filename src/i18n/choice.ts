/** Which language the player picked. Kept apart from the texts, because it is asked before the game is loaded. */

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

export function chooseLang(lang: Lang): void {
  try {
    localStorage.setItem(KEY, lang);
  } catch {
    // Storage is shut. The game then asks again next time.
  }
}
