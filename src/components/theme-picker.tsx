import { Pressable, Text, View } from 'react-native';
import Svg, { Circle, ClipPath, Defs, G, Image, Path, Rect } from 'react-native-svg';
import { THEME_COLORS } from '../constants/bulsa';
import { Motion } from '../constants/motion';
import { cardShadow } from '../constants/raised';
import { useBulsaTheme } from '../hooks/use-bulsa-theme';
import { useResponsive } from '../hooks/use-responsive';
import { THEME_STYLES, type ThemeStyle } from '../lib/preferences';
import { feedback } from '../services/feedback';
import { SelectionFade } from './motion-views';

const LABELS: Record<ThemeStyle, string> = { stitched: 'Stitched leather', denim: 'Denim pocket' };
const POCKET = 'M22 34 Q72.5 42 123 34 Q126 34 126 37 V59 Q126 72 113 72 H32 Q19 72 19 59 V37 Q19 34 22 34 Z';
const LOOKS = {
  stitched: { grain: require('../../assets/images/grain-leather.png'), light: 1, dark: 0.85, stitch: 'M24 42 V59 Q24 67 32 67 H113 Q121 67 121 59 V42 Q72.5 49 24 42 Z', width: 1.6, dash: '5 4' },
  denim: { grain: require('../../assets/images/grain-denim.png'), light: 0.8, dark: 0.8, stitch: 'M23.5 41.5 V59 Q23.5 67.5 32 67.5 H113 Q121.5 67.5 121.5 59 V41.5 Q72.5 48 23.5 41.5 Z', width: 1.2, dash: '4 3' },
} as const;

/** A small drawing of Overview in its own look's colors, whatever look is on now. */
function Preview({ look, dark }: { look: ThemeStyle; dark: boolean }) {
  const P = THEME_COLORS[look][dark ? 'dark' : 'light'];
  const { grain, light, dark: inDark, stitch, width, dash } = LOOKS[look];
  const clip = `pocket-${look}`; // On the web, IDs are shared by the whole page.
  return <View accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ width: '100%', aspectRatio: 145 / 104, borderRadius: 12, overflow: 'hidden' }}>
    <Svg width="100%" height="100%" viewBox="0 0 145 104">
      <Defs><ClipPath id={clip}><Path d={POCKET} /></ClipPath></Defs>
      <Rect width={145} height={104} fill={P.background} />
      <Rect x={19} y={14} width={44} height={6} rx={3} fill={P.text} />
      <Rect x={46} y={28} width={52} height={20} rx={2} fill="#C3A5DB" />
      <Path d={POCKET} fill={P.summary} />
      {/* Two 100 x 100 grain tiles cover the pocket. */}
      <G clipPath={`url(#${clip})`} opacity={dark ? inDark : light}>
        <Image href={grain} width={100} height={100} />
        <Image href={grain} x={100} width={100} height={100} />
      </G>
      <Path d={stitch} fill="none" stroke={P.thread} strokeWidth={width} strokeDasharray={dash} strokeLinecap="round" />
      <Rect x={48} y={54} width={49} height={6} rx={3} fill={P.onSummary} />
      <Rect x={19} y={80} width={51} height={14} rx={5} fill={P.primary} />
      <Rect x={75} y={80} width={51} height={14} rx={5} fill={P.surface} stroke={P.ring} strokeWidth={1} />
    </Svg>
  </View>;
}

/** The two looks as cards. dark: which color set the previews show. */
export function ThemePicker({ value, dark, disabled = false, onChange }: { value: ThemeStyle; dark: boolean; disabled?: boolean; onChange: (value: ThemeStyle) => void }) {
  const { colors: C } = useBulsaTheme();
  const { contentWidth, fontScale } = useResponsive();
  // The longer label needs about 108 px at normal text size, beside the check (20) and its gap (8).
  const sideBySide = (contentWidth - 12) / 2 - 20 - 28 >= 108 * Math.max(1, fontScale);
  return <View accessibilityRole="radiogroup" accessibilityLabel="Theme" style={{ flexDirection: sideBySide ? 'row' : 'column', gap: 12 }}>
    {THEME_STYLES.map(look => {
      const selected = look === value;
      return <Pressable key={look} accessibilityRole="radio" accessibilityLabel={LABELS[look]} accessibilityState={{ checked: selected, disabled }} disabled={disabled}
        onPress={() => { if (!selected) feedback('selection'); onChange(look); }}
        style={({ pressed }) => ({ flex: sideBySide ? 1 : undefined, minWidth: 0, padding: 10, gap: 10, borderRadius: 20, backgroundColor: C.surface, boxShadow: cardShadow(C), ...(pressed && Motion.pressWide.look) })}>
        <Preview look={look} dark={dark} />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 24 }}>
          <Text style={{ flex: 1, minWidth: 0, fontSize: 14, lineHeight: 20, fontWeight: '600', color: C.text }}>{LABELS[look]}</Text>
          <SelectionFade visible={selected}>
            <Svg width={20} height={20} viewBox="0 0 24 24">
              <Circle cx={12} cy={12} r={10} fill={C.accent} />
              <Path d="M7 12.5 L10.5 16 L17 9" fill="none" stroke={C.surface} strokeWidth={2} />
            </Svg>
          </SelectionFade>
        </View>
        <SelectionFade visible={selected} style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, borderRadius: 20, borderWidth: 2, borderColor: C.accent }} />
      </Pressable>;
    })}
  </View>;
}
