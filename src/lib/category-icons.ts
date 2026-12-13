// Icons for categories. Preset categories have fixed icons; custom categories may pick one of
// CUSTOM_CATEGORY_ICONS (saved as its id in custom_choices.icon). No icon means the tag icon.
// Pure data so storage, backup and checks can use it without React Native.

export type SymbolName = { ios: string; android: string; web: string };
const symbol = (ios: string, android: string): SymbolName => ({ ios, android, web: android });

export const CUSTOM_CATEGORY_ICONS = [
  { id: 'groceries', label: 'Groceries', symbol: symbol('cart', 'shopping_cart') },
  { id: 'coffee', label: 'Coffee', symbol: symbol('cup.and.saucer', 'local_cafe') },
  { id: 'rent', label: 'Rent', symbol: symbol('house', 'home') },
  { id: 'electricity', label: 'Electricity', symbol: symbol('bolt', 'bolt') },
  { id: 'water', label: 'Water', symbol: symbol('drop', 'water_drop') },
  { id: 'load', label: 'Load', symbol: symbol('iphone', 'smartphone') },
  { id: 'internet', label: 'Internet', symbol: symbol('wifi', 'wifi') },
  { id: 'fuel', label: 'Fuel', symbol: symbol('fuelpump', 'local_gas_station') },
  { id: 'health', label: 'Health', symbol: symbol('cross.case', 'medical_services') },
  { id: 'gym', label: 'Gym', symbol: symbol('dumbbell', 'fitness_center') },
  { id: 'sports', label: 'Sports', symbol: symbol('tennis.racket', 'sports_tennis') },
  { id: 'clothes', label: 'Clothes', symbol: symbol('tshirt', 'checkroom') },
  { id: 'beauty', label: 'Beauty', symbol: symbol('sparkles', 'spa') },
  { id: 'kids', label: 'Kids', symbol: symbol('figure.and.child.holdinghands', 'child_care') },
  { id: 'pets', label: 'Pets', symbol: symbol('pawprint', 'pets') },
  { id: 'travel', label: 'Travel', symbol: symbol('airplane', 'flight') },
  { id: 'movies', label: 'Movies', symbol: symbol('film', 'movie') },
  { id: 'games', label: 'Games', symbol: symbol('gamecontroller', 'sports_esports') },
  { id: 'family', label: 'Family', symbol: symbol('heart', 'favorite') },
  { id: 'repairs', label: 'Repairs', symbol: symbol('wrench.and.screwdriver', 'build') },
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

export function isCategoryIconId(value: unknown): value is CategoryIconId {
  return typeof value === 'string' && CUSTOM_CATEGORY_ICONS.some(icon => icon.id === value);
}

/** Icon for a category name: preset icon, else the custom category's chosen icon, else the tag. */
export function categorySymbol(name: string, customIcons?: ReadonlyMap<string, string | null | undefined>): SymbolName {
  const key = name.trim().toLowerCase();
  // Own keys only: a custom category named "constructor" or "toString" must not hit Object.prototype.
  if (Object.hasOwn(PRESET_SYMBOLS, key)) return PRESET_SYMBOLS[key];
  const chosen = customIcons?.get(key);
  const icon = CUSTOM_CATEGORY_ICONS.find(item => item.id === chosen);
  return icon ? icon.symbol : TAG_SYMBOL;
}
