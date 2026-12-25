import type { SymbolName } from '../lib/category-icons';
import { TILE_COLORS, type BulsaColors, type TileHue } from './bulsa';

// On a dark card the tile colors are too dark for a thin bar.
const BRIGHT: Record<TileHue, string> = {
  red: '#FFA68F', blue: '#9CC5F5', gold: '#F2C766', plum: '#F0A9D2', green: '#93D3A6', teal: '#86D3D3', slate: '#BFC3E6', orange: '#FFB37A',
};
/** A bar in the color of the icon's tile. An icon without a color of its own gets the look's main bar color. */
export function hueBar(icon: SymbolName & { hue?: TileHue }, C: BulsaColors, dark: boolean) {
  if (!icon.hue) return C.progress;
  return dark ? BRIGHT[icon.hue] : TILE_COLORS[icon.hue].light;
}
