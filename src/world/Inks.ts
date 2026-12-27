/**
 * What the liquids of the shaft are coloured with. Number 0 is Vex's own gel, which takes its colour from the look he
 * wears. The others are what comes out of everybody else. They run, drip and mix like his.
 */
export const INKS = ['#ffffff', '#c8162a', '#17212c', '#84cc16', '#0f9f9a', '#b01fc4', '#1fb6a6', '#1d6fd1', '#b7791f', '#ff6a1a'] as const;
export type Ink = number;
export const GEL = 0;

const places = new Map<string, Ink>(INKS.map((c, i) => [c, i]));
/** Undefined for a colour that is no liquid. */
export const inkOf = (color: string | null): Ink | undefined => (color === null ? undefined : places.get(color));
