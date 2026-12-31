import type { BulsaColors } from './bulsa';

// One soft shadow for every card: pure black at 8%, straight down, because the light in Bulsa comes from
// above (the stitches and the pocket throw theirs the same way). On a dark page black cannot be seen, so
// a card gets a thin edge and a light top line there. They are boxShadow, so they take no room in the
// layout. Android draws them from version 9 (inner lines: 10); older phones show flat shapes.
// In a long list, leave out the blurred part: give the rows `ring` or side borders, not `cardShadow`.

/** The shadow of a card, also for a drawing that has no look of its own. */
export const SOFT_SHADOW = '0px 4px 12px rgba(0,0,0,0.08)';
export const ring = (C: BulsaColors) => `0px 0px 0px 1px ${C.ring}`;
// Light writing means a dark look (#F… sorts after #8…).
const darkLook = (C: BulsaColors) => C.text > '#8';
export const cardShadow = (C: BulsaColors) => darkLook(C) ? `${ring(C)}, inset 0px 1px 0px rgba(255,255,255,0.05)` : SOFT_SHADOW;
/** Second buttons and value chips. The ring keeps their edge where they lie on a card of the same color. */
export const buttonShadow = (C: BulsaColors) => darkLook(C) ? ring(C) : `${ring(C)}, ${SOFT_SHADOW}`;
/** What really floats: the tab bar, messages, pop-ups and a row that is being dragged. */
export const FLOAT_SHADOW = '0px 4px 16px rgba(0,0,0,0.16)';
export const floatShadow = (C: BulsaColors) => darkLook(C) ? `${ring(C)}, 0px 4px 16px rgba(0,0,0,0.5)` : FLOAT_SHADOW;
/** Icon tiles. */
export const TILE_EDGE = 'inset 0px 1px 0px rgba(255,255,255,0.22), inset 0px -1px 0px rgba(0,0,0,0.18)';
/** Dark message on a light screen, light message on a dark one. */
export const messageColors = (C: BulsaColors) => ({ face: C.message, ink: C.onMessage, muted: C.messageMuted });
