/** What somebody has read, answered and written. It never leaves the phone or computer it was written on. */
interface Saved {
  /** Where the reading stopped. */
  at: string;
  /** How far each part has been read, 0 to 1. */
  read: Record<string, number>;
  notes: Record<string, string>;
  asks: Record<string, string>;
  talk: string;
}

const KEY = 'abyssal_plan';

function load(): Partial<Saved> {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}');
  } catch {
    return {};
  }
}

export const saved: Saved = { at: '', read: {}, notes: {}, asks: {}, talk: 'sv', ...load() };

export function keep(): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(saved));
  } catch {
    // A private window may refuse. The page works all the same.
  }
}
