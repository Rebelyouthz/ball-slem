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

/** For whoever has not chosen: the first language of the phone that the game can speak. Everybody else gets English. */
export function guessLang(wanted: readonly string[] = typeof navigator === 'undefined' ? [] : navigator.languages ?? [navigator.language]): Lang {
  for (const l of wanted) {
    const base = l.toLowerCase().split('-')[0];
    if (isLang(base)) return base;
  }
  return 'en';
}

export function chooseLang(lang: Lang): void {
  try {
    localStorage.setItem(KEY, lang);
  } catch {
    // Storage is shut. The game then asks again next time.
  }
}
