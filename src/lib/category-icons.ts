// Icons for categories. Preset categories have fixed icons; custom categories may use an emoji from
// the phone's keyboard (saved as typed in custom_choices.icon). No icon means the tag icon.
// Pure data so storage, backup and checks can use it without React Native.
import type { TileHue } from '../constants/bulsa';

/**
 * `emoji`, when set, is drawn instead of the named symbol (see BulsaSymbol). `hue` is the color of its
 * tile (see IconTile); an icon without one gets the pocket's color.
 */
export type SymbolName = { ios: string; android: string; web: string; emoji?: string; hue?: TileHue };
const symbol = (ios: string, android: string): SymbolName => ({ ios, android, web: android });

// The ready-made icons offered before emojis. No longer offered, but saved categories and backups
// may hold these ids, so they must keep working.
export const CUSTOM_CATEGORY_ICONS = [
  { id: 'groceries', symbol: symbol('cart', 'shopping_cart') },
  { id: 'coffee', symbol: symbol('cup.and.saucer', 'local_cafe') },
  { id: 'rent', symbol: symbol('house', 'home') },
  { id: 'electricity', symbol: symbol('bolt', 'bolt') },
  { id: 'water', symbol: symbol('drop', 'water_drop') },
  { id: 'load', symbol: symbol('iphone', 'smartphone') },
  { id: 'internet', symbol: symbol('wifi', 'wifi') },
  { id: 'fuel', symbol: symbol('fuelpump', 'local_gas_station') },
  { id: 'health', symbol: symbol('cross.case', 'medical_services') },
  { id: 'gym', symbol: symbol('dumbbell', 'fitness_center') },
  { id: 'sports', symbol: symbol('tennis.racket', 'sports_tennis') },
  { id: 'clothes', symbol: symbol('tshirt', 'checkroom') },
  { id: 'beauty', symbol: symbol('sparkles', 'spa') },
  { id: 'kids', symbol: symbol('figure.and.child.holdinghands', 'child_care') },
  { id: 'pets', symbol: symbol('pawprint', 'pets') },
  { id: 'travel', symbol: symbol('airplane', 'flight') },
  { id: 'movies', symbol: symbol('film', 'movie') },
  { id: 'games', symbol: symbol('gamecontroller', 'sports_esports') },
  { id: 'family', symbol: symbol('heart', 'favorite') },
  { id: 'repairs', symbol: symbol('wrench.and.screwdriver', 'build') },
] as const;
export type CategoryIconId = (typeof CUSTOM_CATEGORY_ICONS)[number]['id'];

const PRESET_SYMBOLS: Record<string, SymbolName> = {
  food: symbol('fork.knife', 'restaurant'),
  transport: symbol('car', 'commute'),
  bills: symbol('doc.text', 'receipt_long'),
  shopping: symbol('bag', 'shopping_bag'),
  school: symbol('book', 'school'),
  other: symbol('square.grid.2x2', 'category'),
  salary: symbol('dollarsign.circle', 'payments'),
  allowance: symbol('wallet.pass', 'account_balance_wallet'),
  freelance: symbol('laptopcomputer', 'laptop_mac'),
  business: symbol('building.2', 'storefront'),
  gift: symbol('gift', 'redeem'),
  'transfer fee': symbol('arrow.left.arrow.right', 'swap_horiz'),
};
export const TAG_SYMBOL = symbol('tag', 'sell');

// The colors of the approved drawings, by lower-case name.
const KNOWN_HUES: Record<string, TileHue> = {
  food: 'red', transport: 'blue', bills: 'gold', shopping: 'plum', school: 'teal', other: 'slate', health: 'green', coffee: 'orange',
  salary: 'green', allowance: 'teal', freelance: 'blue', business: 'orange', gift: 'plum', 'transfer fee': 'slate',
  'wallet-cash': 'green', 'wallet-gcash': 'blue', 'wallet-gotyme': 'teal', 'wallet-maribank': 'orange', 'wallet-maya': 'green',
};
const HUES: readonly TileHue[] = ['red', 'blue', 'gold', 'plum', 'green', 'teal', 'slate', 'orange'];

/** Tile color for a category name or a wallet id. Any other name always gets the same color, on every phone. */
export function tileHue(name: string): TileHue {
  const key = name.trim().toLowerCase();
  if (Object.hasOwn(KNOWN_HUES, key)) return KNOWN_HUES[key];
  let sum = 0;
  for (let at = 0; at < key.length; at++) sum = (sum * 31 + key.charCodeAt(at)) % 1_000_003;
  return HUES[sum % HUES.length];
}

export function isCategoryIconId(value: unknown): value is CategoryIconId {
  return typeof value === 'string' && CUSTOM_CATEGORY_ICONS.some(icon => icon.id === value);
}

// Written out because Hermes may lack \p{Emoji}. checks/category-icons.cjs compares this with Node's Unicode data.
const BASE = '[\\u00a9\\u00ae\\u203c\\u2049\\u2122\\u2139\\u2194-\\u2199\\u21a9\\u21aa\\u231a\\u231b\\u2328\\u23cf\\u23e9-\\u23f3\\u23f8-\\u23fa\\u24c2\\u25aa\\u25ab\\u25b6\\u25c0\\u25fb-\\u25fe\\u2600-\\u2604\\u260e\\u2611\\u2614\\u2615\\u2618\\u261d\\u2620\\u2622\\u2623\\u2626\\u262a\\u262e\\u262f\\u2638-\\u263a\\u2640\\u2642\\u2648-\\u2653\\u265f\\u2660\\u2663\\u2665\\u2666\\u2668\\u267b\\u267e\\u267f\\u2692-\\u2697\\u2699\\u269b\\u269c\\u26a0\\u26a1\\u26a7\\u26aa\\u26ab\\u26b0\\u26b1\\u26bd\\u26be\\u26c4\\u26c5\\u26c8\\u26ce\\u26cf\\u26d1\\u26d3\\u26d4\\u26e9\\u26ea\\u26f0-\\u26f5\\u26f7-\\u26fa\\u26fd\\u2702\\u2705\\u2708-\\u270d\\u270f\\u2712\\u2714\\u2716\\u271d\\u2721\\u2728\\u2733\\u2734\\u2744\\u2747\\u274c\\u274e\\u2753-\\u2755\\u2757\\u2763\\u2764\\u2795-\\u2797\\u27a1\\u27b0\\u27bf\\u2934\\u2935\\u2b05-\\u2b07\\u2b1b\\u2b1c\\u2b50\\u2b55\\u3030\\u303d\\u3297\\u3299\\u{1f004}\\u{1f0cf}\\u{1f170}\\u{1f171}\\u{1f17e}\\u{1f17f}\\u{1f18e}\\u{1f191}-\\u{1f19a}\\u{1f201}-\\u{1f251}\\u{1f300}-\\u{1faff}]';
const PART = `${BASE}(?:\\ufe0f|[\\u{1f3fb}-\\u{1f3ff}])?`;
const TONE = '[\\u{1f3fb}-\\u{1f3ff}]';
const EMOJI = [
  '[\\u{1f1e6}-\\u{1f1ff}]{2}', // country flags
  '\\u{1f3f4}[\\u{e0020}-\\u{e007e}]+\\u{e007f}', // region flags
  '[0-9#*]\\ufe0f?\\u20e3', // keycaps
  `(?!${TONE})${PART}(?:\\u200d${PART})*`, // one emoji, or several joined into one (families, jobs)
].join('|');
const ONE_EMOJI = new RegExp(`^(?:${EMOJI})$`, 'u');
const MAX_EMOJI_LENGTH = 40;

/** True for exactly one emoji and nothing else. */
export function isEmoji(value: unknown): value is string {
  return typeof value === 'string' && value.length <= MAX_EMOJI_LENGTH && ONE_EMOJI.test(value);
}

/**
 * The one emoji to keep after typing in the emoji box, which still holds `current`. A new emoji
 * replaces the old one, wherever the cursor was. `rejected` means something else was typed.
 */
export function pickEmoji(text: string, current: string | null): { emoji: string | null; rejected: boolean } {
  const pattern = new RegExp(EMOJI, 'gu');
  const found = (text.match(pattern) ?? []).filter(isEmoji);
  const rejected = text.replace(pattern, '').trim() !== '';
  const added = found.filter(item => item !== current);
  if (added.length) return { emoji: added[added.length - 1], rejected };
  // Letters alone never clear the emoji that is already there; emptying the box does.
  return { emoji: found.length || rejected ? current : null, rejected };
}

/** What custom_choices.icon may hold: an emoji, or the id of an earlier ready-made icon. */
export function isCategoryIcon(value: unknown): value is string {
  return isCategoryIconId(value) || isEmoji(value);
}

/** Symbol for a saved icon value; null or an unknown value gives the tag. */
export function savedIconSymbol(value: string | null | undefined): SymbolName {
  const saved = CUSTOM_CATEGORY_ICONS.find(item => item.id === value);
  if (saved) return saved.symbol;
  return isEmoji(value) ? { ...TAG_SYMBOL, emoji: value } : TAG_SYMBOL;
}

/** Icon and tile color for a category name: preset icon, else the custom category's own icon, else the tag. */
export function categorySymbol(name: string, customIcons?: ReadonlyMap<string, string | null | undefined>): SymbolName {
  const key = name.trim().toLowerCase();
  // Own keys only: a custom category named "constructor" or "toString" must not hit Object.prototype.
  if (Object.hasOwn(PRESET_SYMBOLS, key)) return { ...PRESET_SYMBOLS[key], hue: tileHue(key) };
  return { ...savedIconSymbol(customIcons?.get(key)), hue: tileHue(key) };
}
