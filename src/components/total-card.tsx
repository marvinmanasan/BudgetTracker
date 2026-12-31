import { useIsFocused } from 'expo-router';
import { memo, useMemo, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { ClipPath, Defs, G, LinearGradient, Path, Stop } from 'react-native-svg';
import { pocketLook, type PocketLook } from '../constants/fabrics';
import { useMoneyMoved, type MovedMoney } from '../hooks/money-moved';
import { toggleMoneyHidden, useMoneyHidden } from '../hooks/money-privacy';
import { useBulsaTheme } from '../hooks/use-bulsa-theme';
import { useLedger } from '../hooks/use-ledger';
import { useResponsive } from '../hooks/use-responsive';
import { walletShares } from '../lib/wallet-shares';
import { interactionSound } from '../services/feedback';
import { CapizFace } from './capiz-art';
import { MoneyText } from './money-text';
import { useAmountFont } from './overview-parts';
import { Cloth, idOf, PieceEdge, PocketEye, roundedRect, Stitching } from './pocket';
import { WalletBar } from './wallet-bar';

const RADIUS = 28, PADDING = 28;
/** The wallet bar and its names take 64 of it. */
export const CARD_HEIGHT = { bar: 224, plain: 160 } as const;

export type TotalProps = {
  totalCentavos: number; caption: string;
  /** Beside "Total Budget". Color a mark there with useTotalLook().icon. */
  beside?: ReactNode;
  /** At the end of the caption's line. */
  children?: ReactNode;
};

/** What Total Budget lies on now: the pocket or the card, with the chosen fabric. */
export function useTotalLook(): PocketLook {
  const { dark, preferences: { themeStyle, pocketFabrics, totalStyle } } = useBulsaTheme();
  return pocketLook(pocketFabrics?.[themeStyle] ?? 'theme', themeStyle, dark, totalStyle === 'card');
}

export const hideOrShow = () => { interactionSound('toggle'); toggleMoneyHidden(); };

/** The words of Total Budget, the same on the pocket and on the card. */
export function TotalWords({ look, totalCentavos, caption, moved, beside, bar, children, eyeTop }: TotalProps & { look: PocketLook; moved: MovedMoney; bar?: ReactNode; eyeTop?: number }) {
  const font = useAmountFont(), hidden = useMoneyHidden(), { contentWidth } = useResponsive();
  return <>
    <View style={styles.top}><Text style={[styles.label, { color: look.muted }]}>Total Budget</Text>{beside}</View>
    {bar}
    <View style={{ gap: children ? 4 : 2 }}>
      <MoneyText centavos={totalCentavos} hidden={hidden} moved={moved} font={font} color={look.text} {...look.amount} maxWidth={contentWidth - 2 * PADDING} />
      <View style={children ? styles.foot : null}>
        <Text style={[styles.caption, { color: look.muted }]}>{caption}</Text>
        {children}
      </View>
    </View>
    <PocketEye look={look} top={eyeTop} onPress={hideOrShow} />
  </>;
}

/** One sewn line around a card. It starts at the middle of the top, so its stitches mirror left and right. */
export function cardSeam(width: number, height: number, inset: number) {
  const round = RADIUS - inset, right = width - inset, bottom = height - inset;
  return {
    path: `M${width / 2} ${inset} H${width - RADIUS} A${round} ${round} 0 0 1 ${right} ${RADIUS} V${height - RADIUS} A${round} ${round} 0 0 1 ${width - RADIUS} ${bottom} H${RADIUS} A${round} ${round} 0 0 1 ${inset} ${height - RADIUS} V${RADIUS} A${round} ${round} 0 0 1 ${RADIUS} ${inset} Z`,
    length: 2 * (width - 2 * RADIUS) + 2 * (height - 2 * RADIUS) + 2 * Math.PI * round,
  };
}

/** Like the front of the pocket, its props are plain values, so an amount never redraws it. */
export const CardFace = memo(function CardFace({ width, height, look }: { width: number; height: number; look: PocketLook }) {
  const shape = roundedRect(width, height, RADIUS), cloth = `card-${idOf(look)}`, cut = `card-cut-${width}-${height}`;
  return <View pointerEvents="none" accessible={false} style={StyleSheet.absoluteFill}>
    <View style={[StyleSheet.absoluteFill, { borderRadius: RADIUS, boxShadow: look.dark ? '0px 0px 0px 1px rgba(255,255,255,0.1)' : `0px 6px 16px ${look.shadow}` }]} />
    <Svg width={width} height={height}>
      <Defs>
        <Cloth id={cloth} look={look} />
        <ClipPath id={cut}><Path d={shape} /></ClipPath>
        <LinearGradient id="card-light" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#FFFFFF" stopOpacity="0.08" /><Stop offset="0.46" stopColor="#FFFFFF" stopOpacity="0" /></LinearGradient>
      </Defs>
      <Path d={shape} fill={look.face} />
      {look.image && <><Path d={shape} fill={`url(#${cloth})`} fillOpacity={look.imageOpacity} /><Path d={shape} fill="url(#card-light)" /></>}
      <G clipPath={`url(#${cut})`}>
        {!look.image && <CapizFace width={width} height={height} kind="card" cover={look.face} />}
        <PieceEdge width={width} height={height} radius={RADIUS} light={look.image ? 0.34 : 0.22} dark={look.image ? 0.25 : 0} thick={1.5} />
      </G>
      {look.image && <Stitching seam={inset => cardSeam(width, height, inset)} look={look} />}
    </Svg>
  </View>;
});

/** Total Budget on a card, with a bar of the wallets. It counts a saved amount like the pocket, but has no bill to move and no note paper. */
export function TotalCard(props: TotalProps) {
  const look = useTotalLook(), hidden = useMoneyHidden(), { contentWidth: width } = useResponsive();
  const { balances } = useLedger(), moved = useMoneyMoved(useIsFocused());
  // One wallet with money is all of it: a bar would say nothing.
  const wallets = balances?.wallets, all = useMemo(() => walletShares(wallets ?? []), [wallets]), shares = all.length > 1 ? all : [];
  const minHeight = shares.length ? CARD_HEIGHT.bar : CARD_HEIGHT.plain;
  const [measured, setMeasured] = useState<number>(minHeight), height = Math.max(minHeight, measured);
  // accessible={false}: the eye is the named button, as on the pocket.
  return <Pressable accessible={false} onPress={hideOrShow} style={({ pressed }) => [{ width }, pressed && styles.pressed]}>
    <CardFace width={width} height={height} look={look} />
    <View onLayout={event => setMeasured(Math.ceil(event.nativeEvent.layout.height))} style={[styles.content, { minHeight }]}>
      <TotalWords {...props} look={look} moved={moved} eyeTop={15} bar={shares.length > 0 && <WalletBar shares={shares} hidden={hidden} look={look} />} />
    </View>
  </Pressable>;
}

const styles = StyleSheet.create({
  content: { padding: PADDING, gap: 8 },
  // Leaves the corner to the eye.
  top: { flexDirection: 'row', alignItems: 'center', marginRight: 48 },
  label: { flexShrink: 1, fontSize: 16, lineHeight: 22, fontWeight: '500' },
  caption: { flexShrink: 1, fontSize: 14, lineHeight: 20 },
  foot: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 12 },
  pressed: { transform: [{ scale: 0.985 }] },
});
