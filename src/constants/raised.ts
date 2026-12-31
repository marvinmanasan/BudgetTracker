import type { BulsaColors } from './bulsa';

// Everything that lies on the page is lit the same way: a 1 px ring and a soft shadow, and a light
// top line and a dark bottom line on solid colors. They are boxShadow, so they take no room in the
// layout. Android draws them from version 9 (inner lines: 10); older phones show flat shapes.
// In a long list, leave out the blurred part: give the rows `ring` or side borders, not `cardShadow`.

export const ring = (C: BulsaColors) => `0px 0px 0px 1px ${C.ring}`;
// Light writing means a dark look (#F… sorts after #8…).
const darkLook = (C: BulsaColors) => C.text > '#8';
/** Cards. A dark one also catches a little light on its top line. */
export const cardShadow = (C: BulsaColors) => `${ring(C)}, 0px 1px 2px ${C.shadow}, 0px 8px 16px -4px ${C.shadow}${darkLook(C) ? ', inset 0px 1px 0px rgba(255,255,255,0.05)' : ''}`;
/** The tiles of Budgets. Four cards side by side look heavy on a light page; a dark page hardly shows the shadow. */
export const tileShadow = (C: BulsaColors) => darkLook(C) ? cardShadow(C) : buttonShadow(C);
/** Second buttons and value chips. */
export const buttonShadow = (C: BulsaColors) => `${ring(C)}, 0px 1px 2px ${C.shadow}`;
/** The main button: thicker, as if it can be pushed in. */
export const primaryShadow = (C: BulsaColors) => `inset 0px 1px 0px rgba(255,255,255,0.25), inset 0px -3px 0px rgba(0,0,0,0.2), 0px 2px 4px ${C.shadow}`;
export const primaryFace = (C: BulsaColors) => `linear-gradient(${C.primaryTop}, ${C.primary})`;
/** Icon tiles. */
export const TILE_EDGE = 'inset 0px 1px 0px rgba(255,255,255,0.22), inset 0px -1px 0px rgba(0,0,0,0.18)';
/** Messages that float over a screen, and pop-ups. */
export const MESSAGE_SHADOW = '0px 4px 12px rgba(0,0,0,0.3)';
export const POPUP_SHADOW = '0px 12px 32px rgba(0,0,0,0.3)';
/** Dark message on a light screen, light message on a dark one. */
export const messageColors = (C: BulsaColors) => ({ face: C.message, ink: C.onMessage, muted: C.messageMuted });
