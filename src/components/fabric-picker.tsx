import { memo, useEffect, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Defs, G, Image, Path, Pattern, Rect } from 'react-native-svg';
import { Motion } from '../constants/motion';
import { pocketLook, type PocketLook } from '../constants/fabrics';
import { CARD_PADDING } from '../constants/shape';
import { useBulsaLook, useBulsaTheme } from '../hooks/use-bulsa-theme';
import { useResponsive } from '../hooks/use-responsive';
import { BANIG_PATCHES } from '../lib/patches';
import { columnWidth, estimateTextWidth, fitColumns } from '../lib/responsive';
import { interactionSound } from '../services/feedback';
import { POCKET_FABRICS, type PocketFabric } from '../types/daily';
import { useUI } from './bulsa-form';
import { FABRIC_FADE } from './chosen-pocket';
import { SewIn } from './stitches';

// A small pocket: nearly square corners at the top, round ones below.
const HEIGHT = 58;
const pocketShape = (width: number) => `M6 0H${width - 6}Q${width} 0 ${width} 6V${HEIGHT - 20}Q${width} ${HEIGHT} ${width - 20} ${HEIGHT}H20Q0 ${HEIGHT} 0 ${HEIGHT - 20}V6Q0 0 6 0Z`;
const LOCK = 'M220-80q-24.75 0-42.37-17.63Q160-115.25 160-140v-434q0-24.75 17.63-42.38Q195.25-634 220-634h70v-96q0-78.85 55.61-134.42Q401.21-920 480.11-920q78.89 0 134.39 55.58Q670-808.85 670-730v96h70q24.75 0 42.38 17.62Q800-598.75 800-574v434q0 24.75-17.62 42.37Q764.75-80 740-80H220Zm314.5-222.03Q557-324.06 557-355q0-30-22.67-54.5t-54.5-24.5q-31.83 0-54.33 24.5t-22.5 55q0 30.5 22.67 52.5t54.5 22q31.83 0 54.33-22.03ZM350-634h260v-96q0-54.17-37.88-92.08-37.88-37.92-92-37.92T388-822.08q-38 37.91-38 92.08v96Z';

// The samples carry no text, so they keep the bright colors of the drawing. On the pocket the cloth
// is a little darker, and Banig's gold much deeper, or its text could not be read.
const WEAVE = 'M0 3H12M0 6H12M0 9H12M12 15H24M12 18H24M12 21H24M15 0V12M18 0V12M21 0V12M3 12V24M6 12V24M9 12V24';
function SampleCloth({ id, look }: { id: string; look: PocketLook }) {
  if (look.fabric === 'canvas') return <Pattern id={id} width={4} height={4} patternUnits="userSpaceOnUse"><Rect width={4} height={4} fill="#B9A57F" /><Rect width={2} height={2} fill="#C9B793" /><Rect x={2} y={2} width={2} height={2} fill="#A8946D" /></Pattern>;
  if (look.fabric === 'banig') return <Pattern id={id} width={24} height={24} patternUnits="userSpaceOnUse"><Rect width={24} height={24} fill="#D9B469" /><Rect width={12} height={12} fill="#A33B2B" /><Rect x={12} y={12} width={12} height={12} fill="#2F6B57" /><Path d={WEAVE} fill="none" stroke="#000000" strokeOpacity={0.16} strokeWidth={1} /></Pattern>;
  if (!look.image) return <Pattern id={id} width={36} height={36} patternUnits="userSpaceOnUse">{['#F8DCCF', '#D6EFE4', '#CCE2F1', '#F4EACB'].map((color, at) => <Rect key={color} x={at % 2 * 18} y={at > 1 ? 18 : 0} width={17} height={17} fill={color} />)}</Pattern>;
  return <Pattern id={id} width={look.imageSize} height={look.imageSize} patternUnits="userSpaceOnUse"><Image href={look.image} width={look.imageSize} height={look.imageSize} preserveAspectRatio="none" /></Pattern>;
}

/** A mark that fades in or out over the cloth. The first time it is just there. */
function Mark({ shown, motion, children }: { shown: boolean; motion: { duration: number }; children: ReactNode }) {
  const seen = useSharedValue(shown ? 1 : 0);
  useEffect(() => { seen.set(withTiming(shown ? 1 : 0, motion)); }, [shown, motion, seen]);
  const fade = useAnimatedStyle(() => ({ opacity: seen.get() }));
  return <Animated.View style={[StyleSheet.absoluteFill, fade]}>{children}</Animated.View>;
}

const Swatch = memo(function Swatch({ look, width, chosen, locked, veil, disc, ink, accent }: { look: PocketLook; width: number; chosen: boolean; locked: boolean; veil: string; disc: string; ink: string; accent: string }) {
  const cloth = `swatch-${look.fabric}-${look.style}-${look.dark ? 'dark' : 'light'}`;
  const shape = pocketShape(width), middle = `translate(${width / 2 - 36} ${HEIGHT / 2 - 36})`;
  return <View pointerEvents="none" accessible={false} style={{ width, height: HEIGHT }}>
    <Mark shown={chosen} motion={Motion.selection}><View style={[styles.ring, { boxShadow: `0px 0px 0px 3px ${disc}, 0px 0px 0px 5px ${accent}` }]} /></Mark>
    <Svg width={width} height={HEIGHT}>
      <Defs><SampleCloth id={cloth} look={look} /></Defs>
      <Path d={shape} fill={look.fabric === 'black-denim' ? '#23262C' : look.face} />
      <Path d={shape} fill={`url(#${cloth})`} stroke={ink} strokeOpacity={0.14} />
    </Svg>
    {look.fabric === 'banig' && <Mark shown={locked} motion={FABRIC_FADE}><Svg width={width} height={HEIGHT}><Path d={shape} fill={veil} fillOpacity={0.4} /><G transform={middle}><Circle cx={36} cy={36} r={16} fill={disc} /><G transform="translate(26 46) scale(0.0208)"><Path d={LOCK} fill={ink} /></G></G></Svg></Mark>}
  </View>;
});

/** The four fabrics, inside a card. banigLeft: patches still to sew before Banig opens. */
export function FabricPicker({ value, banigLeft, disabled, onChoose, onLocked }: {
  value: PocketFabric; banigLeft: number; disabled: boolean; onChoose: (fabric: PocketFabric) => void; onLocked: () => void;
}) {
  const { colors: C, dark, preferences } = useBulsaTheme();
  const { contentWidth, fontScale } = useResponsive(), available = contentWidth - 2 * CARD_PADDING;
  const four = fitColumns({ available, gap: 10, max: 4, minItemWidth: estimateTextWidth('Leather', 14, fontScale) }) === 4;
  const width = columnWidth(available, 10, four ? 4 : 2);
  return <View accessibilityRole="radiogroup" accessibilityLabel="Pocket fabric" style={[styles.row, !four && styles.wrap]}>
    {POCKET_FABRICS.map(fabric => {
      const look = pocketLook(fabric, preferences.themeStyle, dark), chosen = fabric === value;
      // A Banig that is on the pocket stays usable, whatever the patches say.
      const locked = fabric === 'banig' && banigLeft > 0 && !chosen;
      return <Pressable key={fabric} accessibilityRole="radio" accessibilityState={{ checked: chosen, disabled }} disabled={disabled}
        accessibilityLabel={locked ? `Banig, opens at ${BANIG_PATCHES} sewn patches, ${BANIG_PATCHES - banigLeft} sewn` : look.name}
        onPress={() => { interactionSound(locked ? 'tap' : 'selection'); if (locked) onLocked(); else if (!chosen) onChoose(fabric); }}
        style={({ pressed }) => [styles.choice, { width }, pressed && styles.pressed]}>
        <Swatch look={look} width={Math.floor(four ? width : Math.min(96, width))} chosen={chosen} locked={locked} veil={C.background} disc={C.surface} ink={C.text} accent={C.accent} />
        <View style={styles.words}>
          <Text style={[styles.name, chosen && styles.chosen, { color: C.text }]}>{look.name}</Text>
          {locked && <Text style={[styles.needs, { color: C.muted }]}>Needs {BANIG_PATCHES}</Text>}
        </View>
      </Pressable>;
    })}
  </View>;
}

/** How near Banig is, in stitches. */
export const BanigCard = memo(function BanigCard({ left }: { left: number }) {
  const { colors: C } = useBulsaLook(), ui = useUI();
  const sewn = BANIG_PATCHES - left;
  return <View accessible accessibilityRole="progressbar" accessibilityLabel={left ? `Banig opens at ${BANIG_PATCHES} sewn patches` : 'Banig is open'} accessibilityValue={{ min: 0, max: BANIG_PATCHES, now: sewn, text: `${sewn} of ${BANIG_PATCHES}` }}
    style={[ui.card, styles.card]}>
    <View style={styles.cardText}>
      <Text style={[styles.cardTitle, { color: C.text }]}>{left ? `Banig opens at ${BANIG_PATCHES} sewn patches` : 'Banig is open'}</Text>
      <Text style={[styles.cardCount, { color: C.muted }]}>{sewn} of {BANIG_PATCHES}</Text>
    </View>
    <View style={styles.stitches}>
      {Array.from({ length: BANIG_PATCHES }, (_, at) => <View key={at} style={[styles.stitch, { backgroundColor: C.track }]}>
        {/* The new stitch waits until the patch is sewn. */}
        <SewIn sewn={at < sewn} wait={900}><View style={[styles.fill, { backgroundColor: C.progress }]}><View style={styles.shine} /></View></SewIn>
      </View>)}
    </View>
  </View>;
});

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 10 },
  wrap: { flexWrap: 'wrap', rowGap: 16 },
  choice: { alignItems: 'center', gap: 10 },
  pressed: { transform: [{ scale: 0.97 }] },
  // The name may be a little wider than its cloth.
  words: { alignSelf: 'stretch', marginHorizontal: -4 },
  name: { fontSize: 14, lineHeight: 20, fontWeight: '500', textAlign: 'center' },
  chosen: { fontWeight: '600' },
  needs: { fontSize: 13, lineHeight: 18, textAlign: 'center' },
  ring: { flex: 1, borderTopLeftRadius: 6, borderTopRightRadius: 6, borderBottomLeftRadius: 20, borderBottomRightRadius: 20 },
  card: { gap: 12 },
  cardText: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 12 },
  cardTitle: { flexShrink: 1, fontSize: 16, lineHeight: 24, fontWeight: '600' },
  cardCount: { fontSize: 16, lineHeight: 24, fontVariant: ['tabular-nums'] },
  stitches: { flexDirection: 'row', gap: 5 },
  stitch: { flexGrow: 1, flexBasis: 0, height: 8, borderRadius: 4 },
  fill: { height: 8, borderRadius: 4 },
  shine: { position: 'absolute', left: 4, right: 4, top: 1.5, height: 1.5, borderRadius: 0.75, backgroundColor: 'rgba(255,255,255,0.28)' },
});
