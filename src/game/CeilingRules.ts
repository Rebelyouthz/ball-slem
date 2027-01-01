/** How long Vex can hold on under a ledge while the button is held. */
export const HOLD = 0.85;
/** With One's palms on: how much longer, how much faster, and how hard it is to be dropped on. */
export const PALM = { hold: 3, crawl: 1.5, drop: 3, seconds: 1.1 } as const;
/** The hands meet the rock this far before the body would, so Vex hangs a little squashed below them. */
export const ARMS = 0.7;
/** The shortest touch, in seconds: enough to be seen. */
export const TOUCH = 0.07;
export const KNOCK_RANGE = 34;
