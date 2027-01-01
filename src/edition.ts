/**
 * Which game this is. The one on the web has everything, the demo ends in the middle of the third place, and the
 * program for a computer and the app for a phone are everything without the parts that need a page around it.
 */
export type Edition = 'web' | 'demo' | 'desktop' | 'android';
export const EDITION: Edition = (import.meta.env.VITE_EDITION as Edition | undefined) ?? 'web';
export const DEMO = EDITION === 'demo';
export const DESKTOP = EDITION === 'desktop';
export const ANDROID = EDITION === 'android';
/** The race of the week is checked by a server that only knows the web page. */
export const HAS_RACE = EDITION === 'web';

/** Metres where the demo is over. The mine cart and the first boss are above it. */
export const DEMO_END = 500;

interface Shell { core: { invoke(name: string, args?: object): Promise<unknown> } }
const shell = (): Shell | undefined => (window as unknown as { __TAURI__?: Shell }).__TAURI__;
export const quitGame = (): void => void shell()?.core.invoke('leave');
/** Turns the window over the whole screen on or off, and answers which it became. */
export const fillScreen = async (): Promise<boolean> => (await shell()?.core.invoke('fill', {})) === true;

/** The page of the whole game. Only the demo links to it. */
export const FULL_GAME = 'https://timmietooth.itch.io/abyssal-slime';
