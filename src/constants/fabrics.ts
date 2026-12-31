// What a pocket is made of. The fabric picks the face, the text on it and the picture; the theme
// keeps its own stitching (leather: one line, denim: two lines and rivets) on every fabric.
// checks/pocket-ui.cjs reads the pictures and proves that every text passes 4.5 to 1.
import type { ImageSourcePropType } from 'react-native';
import type { ThemeStyle } from '../lib/preferences';
import type { PocketFabric } from '../types/daily';
import { THEME_COLORS } from './bulsa';

export type PocketLook = {
  style: ThemeStyle; dark: boolean; fabric: PocketFabric; name: string;
  /** One flat color under the picture, so the light stays even and the pocket shows before the picture loads. */
  face: string;
  /** null: the look draws its own face of shell squares, without a repeating picture (Capiz). */
  image: ImageSourcePropType | null; imageSize: number; imageOpacity: number;
  /** Amounts, and labels. */
  text: string; muted: string;
  /** Small drawings on the face, such as the info mark. */
  icon: string;
  thread: string; threadLight: string;
  /** Sewn mark of a day marked as ₱0. */
  star: string;
  /** Soft shadow the pocket throws on the screen. */
  shadow: string;
  /** The eye button: its shine, its color, and the mark on it. */
  snap: readonly [string, string, string];
  /** The big amount. shift moves it, because some fonts sit low in their line. */
  amount: { size: number; lineHeight: number; centsSize: number; shift: number };
};

const leather = require('../../assets/images/grain-leather.png') as ImageSourcePropType;
const denim = require('../../assets/images/grain-denim.png') as ImageSourcePropType;
const canvas = require('../../assets/images/fabric-canvas.png') as ImageSourcePropType;
const banig = require('../../assets/images/fabric-banig.png') as ImageSourcePropType;

type Cloth = Omit<PocketLook, 'style' | 'dark' | 'fabric' | 'shadow' | 'snap' | 'amount' | 'thread' | 'threadLight' | 'star'>;

type Bill = { face: string; ink: string };
const CLOTH_INKS = ['#234F86', '#7D5A0C', '#5E3A8A'];
const billsOf = (faces: readonly string[], inks: readonly string[]) => faces.map((face, at) => ({ face, ink: inks[at] })) as unknown as readonly [Bill, Bill, Bill];
/** The three bills in the pocket. The last one lies in front, and is the one that moves. */
export const BILL_COLORS: Record<ThemeStyle, readonly [Bill, Bill, Bill]> = {
  stitched: billsOf(['#88B1E2', '#F0CA61', '#C09EE0'], CLOTH_INKS),
  denim: billsOf(['#96BCEB', '#F0CA61', '#C09EE0'], CLOTH_INKS),
  capiz: billsOf(['#F6CDBC', '#F4E0A4', '#BCE6D4'], ['#9C4A30', '#7F5F0C', '#23694F']),
};

// Pearl, brass and pale denim blue.
const SNAPS: Record<ThemeStyle, PocketLook['snap']> = {
  capiz: ['#FFFFFF', '#E3F1EC', '#0D201E'], stitched: ['#FFE9B8', '#D79B3E', '#24120A'], denim: ['#EAF2FD', '#8FB3E2', '#12203A'],
};
const AMOUNT = { size: 46, lineHeight: 52, centsSize: 27, shift: 0 };

function themeCloth(style: ThemeStyle, dark: boolean, card: boolean): Cloth {
  const colors = THEME_COLORS[style][dark ? 'dark' : 'light'];
  const ink = { face: colors.summary, text: colors.onSummary, muted: colors.summaryMuted, icon: colors.thread, imageSize: 100 };
  if (style === 'capiz') {
    const shell = { name: 'Capiz', ...ink, image: null, imageOpacity: 0 };
    // The card is dark sea green. The pocket is glass: its face is the drawing's tint over the page color.
    return card ? shell : dark ? { ...shell, face: '#0C1312', text: colors.text } : { ...shell, face: '#F0F6F4', text: colors.text, muted: colors.text, icon: colors.accent };
  }
  return style === 'denim'
    ? { name: 'Blue denim', image: denim, imageOpacity: 0.8, ...ink }
    : { name: 'Leather', image: leather, imageOpacity: dark ? 0.85 : 1, ...ink };
}

const CLOTHS: Record<Exclude<PocketFabric, 'theme'>, Cloth> = {
  // The only light fabric, so its text is dark.
  canvas: { name: 'Canvas', face: '#AA9875', image: canvas, imageSize: 100, imageOpacity: 1, text: '#24140C', muted: '#2E1D15', icon: '#4A1C0C' },
  'black-denim': { name: 'Black denim', face: '#202328', image: denim, imageSize: 100, imageOpacity: 0.92, text: '#FFF8EF', muted: '#F6DEC9', icon: '#F6BE73' },
  // The gold strips are deeper than in the drawing (#C8A661): no text color can be read on both that
  // gold and the red. White on this gold is just over 4.5 to 1, so every text is plain white.
  banig: { name: 'Banig', face: '#907230', image: banig, imageSize: 96, imageOpacity: 1, text: '#FFFFFF', muted: '#FFFFFF', icon: '#FFE0AE' },
};

function buildLook(fabric: PocketFabric, style: ThemeStyle, dark: boolean, card: boolean): PocketLook {
  const isDenim = style === 'denim', paleGlass = style === 'capiz' && fabric === 'theme' && !dark && !card;
  return {
    style, dark, fabric,
    ...(fabric === 'theme' ? themeCloth(style, dark, card) : CLOTHS[fabric]),
    // Capiz has no stitches of its own, so another fabric is sewn as on Leather.
    // On the pale glass the marks of the thread must be dark.
    thread: paleGlass ? THEME_COLORS.capiz.light.accent : THEME_COLORS[style === 'capiz' && fabric !== 'theme' ? 'stitched' : style][dark ? 'dark' : 'light'].thread,
    threadLight: isDenim ? (dark ? '#FFE0B8' : '#FFD6A3') : dark ? '#FFE9C4' : '#FFE0AE',
    star: paleGlass ? THEME_COLORS.capiz.light.income : '#BDDFA3',
    shadow: dark ? 'rgba(0,0,0,0.5)' : isDenim ? 'rgba(24,48,88,0.16)' : style === 'capiz' ? 'rgba(13,40,37,0.16)' : 'rgba(84,46,22,0.16)',
    snap: SNAPS[style],
    amount: style === 'stitched' ? { ...AMOUNT, size: 49, centsSize: 29, shift: -4 } : AMOUNT,
  };
}

const looks = new Map<string, PocketLook>();
/** The same object every time for the same choice, so a memoized pocket face never redraws for nothing. card: for the Total Budget card. */
export function pocketLook(fabric: PocketFabric, style: ThemeStyle, dark: boolean, card = false): PocketLook {
  const key = `${fabric}|${style}|${dark}|${card}`;
  let look = looks.get(key);
  if (!look) { look = buildLook(fabric, style, dark, card); looks.set(key, look); }
  return look;
}

/** Fill of a sewn progress bar on a plain card. Its empty stitches use the theme's `track` color. */
export const STITCH_FILL: Record<ThemeStyle, { light: string; dark: string }> = {
  stitched: { light: '#A34C26', dark: '#F2AE7C' },
  denim: { light: '#2F5B9C', dark: '#8DB4EE' },
  capiz: { light: '#0A5F57', dark: '#94E0D0' },
};
