// Screen-size rules shared by every screen. Pure functions so checks can run them under Node.
// Rule of thumb: text keeps its design size and follows the phone's font setting;
// the layout (padding, columns, stacking) adapts to the room that is really available.

/** Windows narrower than this use the compact side padding (Material's compact margin). */
export const COMPACT_WIDTH = 380;
/** Content never grows wider than this, matching BulsaScreen's maxWidth. */
export const MAX_CONTENT_WIDTH = 600;

export function screenPadding(windowWidth: number) {
  return windowWidth < COMPACT_WIDTH ? 16 : 20;
}

/** Width left for content inside BulsaScreen, after its side padding. */
export function contentWidth(windowWidth: number) {
  const width = Math.min(windowWidth, MAX_CONTENT_WIDTH);
  return Math.max(0, width - 2 * screenPadding(width));
}

/** A pop-up: never wider than this, with this much room inside its edge. */
export const POPUP_MAX_WIDTH = 520, POPUP_PADDING = 20;

/** Width left for content inside CenteredPopup. */
export function popupContentWidth(windowWidth: number) {
  return Math.max(0, Math.min(windowWidth - 2 * screenPadding(windowWidth), POPUP_MAX_WIDTH) - 2 * POPUP_PADDING);
}

/**
 * Rough width of a piece of text before it can be measured. Deliberately a little generous
 * (0.55 em per character, 0.6 em when bold) so an estimate never promises more room than exists.
 */
export function estimateTextWidth(text: string, fontSize: number, fontScale = 1, bold = false) {
  return Math.ceil(text.length * fontSize * (bold ? 0.6 : 0.55) * Math.max(1, fontScale || 1));
}

/** The longest single word across the given labels: the part that must never be split. */
export function longestWord(texts: readonly string[]) {
  let longest = '';
  for (const text of texts) {
    for (const word of text.split(/\s+/)) if (word.length > longest.length) longest = word;
  }
  return longest;
}

/** Most columns (from max down to 1) where each item is at least minItemWidth wide. */
export function fitColumns({ available, gap, minItemWidth, max }: { available: number; gap: number; minItemWidth: number; max: number }) {
  for (let columns = Math.max(1, Math.floor(max)); columns > 1; columns -= 1) {
    if ((available - gap * (columns - 1)) / columns >= minItemWidth) return columns;
  }
  return 1;
}

/** Equal item width for a wrapped grid, always a hair less than the row, so rounding never pushes an item to the next one. */
export function columnWidth(available: number, gap: number, columns: number) {
  return Math.max(0, Math.floor(((available - gap * (columns - 1)) / columns) * 100 - 0.1) / 100);
}

/**
 * Category chips: the most columns (up to 3) where the longest word fits on one line inside a chip.
 * overhead = border, side padding, icon and icon gap for that column count, plus a 2 dp safety margin.
 * icon is the icon box width, which grows with the phone font setting (see chipIconSize).
 */
export function chipColumns({ gridWidth, wordWidth, gap = 6, icon = 18 }: { gridWidth: number; wordWidth: number; gap?: number; icon?: number }) {
  const overhead = (columns: number) => (columns >= 3 ? 4 + 8 + icon + 2 : 4 + 12 + icon + 4) + 2;
  for (let columns = 3; columns > 1; columns -= 1) {
    if (columnWidth(gridWidth, gap, columns) - overhead(columns) >= wordWidth) return columns;
  }
  return 1;
}

/** Chip icon box: 18 dp at the default font setting, growing with it so the icon glyph (which scales with text) is never clipped. */
export function chipIconSize(fontScale = 1) {
  return Math.ceil(18 * Math.max(1, fontScale || 1));
}

/**
 * True when a record row must put its amount above the text: with large text, a long word such as
 * "Entertainment" and an amount no longer fit side by side. Normal text keeps one
 * line, except while selecting on a very narrow phone, where the checkbox takes the room.
 * amountLength: characters in the amount; from ₱100,000.00 with its sign it needs the room sooner.
 */
export function stackRecordRow(windowWidth: number, fontScale = 1, selecting = false, amountLength = 0) {
  const usualUpTo = selecting ? (windowWidth < 340 ? 0 : 1.15) : windowWidth < COMPACT_WIDTH || amountLength >= 12 ? 1.15 : 1.3;
  if (fontScale <= usualUpTo) return false;
  // The row's side padding (and checkbox), the icon tile (it grows up to 1.5 times) and its gap.
  const available = contentWidth(windowWidth) - (selecting ? 24 + 36 : 32) - 40 * Math.min(1.5, fontScale) - 12;
  return shouldStack({ available, gap: 12, itemWidths: [estimateTextWidth('Entertainment', 16, fontScale, true), estimateTextWidth('−₱1,234.56', 16, fontScale, true)] });
}

/** True when two items of the given content widths cannot sit side by side in the available width. */
export function shouldStack({ available, gap, itemWidths }: { available: number; gap: number; itemWidths: readonly number[] }) {
  const needed = itemWidths.reduce((sum, width) => sum + width, 0) + gap * Math.max(0, itemWidths.length - 1);
  return needed > available;
}
