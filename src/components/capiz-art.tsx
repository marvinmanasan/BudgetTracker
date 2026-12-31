import { memo, useEffect } from 'react';
import { StyleSheet } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { ClipPath, Defs, Image, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { Motion } from '../constants/motion';

// Capiz: thin squares of shell, each with a few growth lines that fan out from one corner. Squares of
// one color and strength share one path, so a whole face is about twenty drawings and not hundreds.

export const PEARL = ['#F8DCCF', '#D6EFE4', '#CCE2F1', '#F4EACB', '#E9DCEC', '#F6F4EC'] as const;
/** panes: how strong a square may be. lines: its growth lines. light: the light that falls on it from above, and how far down. */
export const SHELL = {
  glassLight: { side: 35, panes: [0.14, 0.26, 0.38], lines: 0.75, lined: 0.62, light: 0.75, down: 0.35 },
  glassDark: { side: 35, panes: [0.03, 0.06, 0.09], lines: 0.1, lined: 0.62, light: 0.2, down: 0.35 },
  // Calm: small text and marks lie on it.
  panelLight: { side: 35, panes: [0.07, 0.13, 0.19], lines: 0, lined: 0, light: 0, down: 0 },
  panelDark: { side: 35, panes: [0.02, 0.04, 0.06], lines: 0, lined: 0, light: 0, down: 0 },
  card: { side: 39, panes: [0.39, 0.47, 0.54], lines: 0.5, lined: 1, light: 0.13, down: 0.45 },
} as const;
/** The card's shell shines at the top right and is gone at the bottom left: this much of it is covered there. */
export const CARD_COVER = 0.84, CARD_REACH = 0.64;

// Always the same number from 0 to 1 for the same square, so the shell never changes.
function chance(x: number, y: number, turn: number) {
  const value = Math.sin(x * 127.1 + y * 311.7 + turn * 74.7) * 43758.5453;
  return value - Math.floor(value);
}
const near = (value: number) => Math.round(value * 10) / 10;

export function shellSquares(width: number, height: number, side: number, lined: number) {
  const columns = Math.max(1, Math.round(width / side)), size = width / columns;
  const panes = new Map<string, { color: number; level: number; path: string }>();
  let lines = '';
  for (let row = 0; row * size < height; row++) for (let column = 0; column < columns; column++) {
    const x = column * size, y = row * size, inner = near(size - 1.4);
    const color = Math.floor(chance(column, row, 1) * PEARL.length), level = Math.floor(chance(column, row, 2) * 3), key = `${color}-${level}`;
    const pane = panes.get(key) ?? { color, level, path: '' };
    pane.path += `M${near(x + 0.7)} ${near(y + 0.7)}h${inner}v${inner}h${-inner}Z`;
    panes.set(key, pane);
    if (chance(column, row, 3) >= lined) continue;
    const corner = Math.floor(chance(column, row, 4) * 4), right = corner === 1 || corner === 2, low = corner > 1;
    const cx = right ? x + size : x, cy = low ? y + size : y;
    // A quarter circle around a corner always stays inside its own square.
    for (const share of [0.35, 0.62, 0.9]) {
      const r = near(size * share);
      lines += `M${near(right ? cx - r : cx + r)} ${near(cy)}A${r} ${r} 0 0 ${right === low ? 1 : 0} ${near(cx)} ${near(low ? cy - r : cy + r)}`;
    }
  }
  return { panes: [...panes.values()], lines };
}

/** The squares on a face. Goes inside an Svg, cut to the shape of the face, over its flat color. */
export function CapizFace({ width, height, kind, cover }: { width: number; height: number; kind: keyof typeof SHELL; /** The color of the face, on a card. */ cover?: string }) {
  const { side, panes: strengths, lines: lineStrength, lined, light, down } = SHELL[kind];
  const { panes, lines } = shellSquares(width, height, side, lined);
  return <>
    <Defs>
      <LinearGradient id="shell-light" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#FFFFFF" stopOpacity={light} /><Stop offset={down} stopColor="#FFFFFF" stopOpacity="0" /></LinearGradient>
      {cover && <RadialGradient id="shell-cover" cx="1" cy="0" r={CARD_REACH}><Stop offset="0" stopColor={cover} stopOpacity="0" /><Stop offset="1" stopColor={cover} stopOpacity={CARD_COVER} /></RadialGradient>}
    </Defs>
    {panes.map(({ color, level, path }) => <Path key={`${color}-${level}`} d={path} fill={PEARL[color]} fillOpacity={strengths[level]} />)}
    {!!lines && <Path d={lines} fill="none" stroke="#FFFFFF" strokeOpacity={lineStrength} strokeWidth={0.8} />}
    {cover && <Rect width={width} height={height} fill="url(#shell-cover)" />}
    {light > 0 && <Rect width={width} height={height} fill="url(#shell-light)" />}
  </>;
}

// The bills as they look through the glass. Made by scripts/generate-capiz.cjs from the bills of the
// pocket: a ready picture, because a live blur is slow on Android.
const GLOW = { light: require('../../assets/images/capiz-glow-light.png'), dark: require('../../assets/images/capiz-glow-dark.png') };
const GLOW_WIDTH = 350, GLOW_HEIGHT = 112;

/** Lies on the glass, and goes out while the bills are tucked in. shape is the outline of the pocket. */
export const CapizGlow = memo(function CapizGlow({ width, shape, dark, hidden }: { width: number; shape: string; dark: boolean; hidden: boolean }) {
  const seen = useSharedValue(hidden ? 0 : 1), scale = Math.min(1, width / GLOW_WIDTH);
  useEffect(() => { seen.set(withTiming(hidden ? 0 : 1, Motion.tuck)); }, [hidden, seen]);
  const fade = useAnimatedStyle(() => ({ opacity: seen.get() }));
  return <Animated.View pointerEvents="none" accessible={false} style={[StyleSheet.absoluteFill, fade]}>
    <Svg width={width} height={GLOW_HEIGHT * scale}>
      <Defs><ClipPath id="glass"><Path d={shape} /></ClipPath></Defs>
      <Image href={dark ? GLOW.dark : GLOW.light} x={(width - GLOW_WIDTH * scale) / 2} width={GLOW_WIDTH * scale} height={GLOW_HEIGHT * scale} preserveAspectRatio="none" clipPath="url(#glass)" />
    </Svg>
  </Animated.View>;
});
