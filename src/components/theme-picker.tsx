import { Text, View } from 'react-native';
import Svg, { ClipPath, Defs, G, Image, Path, Rect } from 'react-native-svg';
import { THEME_COLORS } from '../constants/bulsa';
import { useBulsaLook } from '../hooks/use-bulsa-theme';
import { useResponsive } from '../hooks/use-responsive';
import { estimateTextWidth } from '../lib/responsive';
import { THEME_STYLES, type ThemeStyle } from '../lib/preferences';
import { feedback } from '../services/feedback';
import { Press } from './overview-parts';

const LABELS: Record<ThemeStyle, string> = { stitched: 'Leather', denim: 'Denim', capiz: 'Capiz' };
const POCKET = 'M1 5 Q32 10 63 5 V31 Q63 47 47 47 H17 Q1 47 1 31 Z';
const SEAM = 'M5 9.5 V31 Q5 43 17 43 H47 Q59 43 59 31 V9.5 Q32 14 5 9.5 Z';
const GRAIN = { stitched: require('../../assets/images/grain-leather.png'), denim: require('../../assets/images/grain-denim.png'), capiz: null } as const;
// The shell squares of Capiz, from the left.
const SHELL = ['#F8DCCF', '#D6EFE4', '#F4EACB', '#CCE2F1'];

/** A small pocket in its own look's material, whatever look is on now. */
function Preview({ look, dark }: { look: ThemeStyle; dark: boolean }) {
  const P = THEME_COLORS[look][dark ? 'dark' : 'light'], grain = GRAIN[look];
  const clip = `pocket-${look}`; // On the web, IDs are shared by the whole page.
  return <Svg width={64} height={48} viewBox="0 0 64 48">
    <Defs><ClipPath id={clip}><Path d={POCKET} /></ClipPath></Defs>
    <Path d={POCKET} fill={P.summary} />
    <G clipPath={`url(#${clip})`}>
      {grain ? <Image href={grain} width={100} height={100} opacity={0.9} />
        : SHELL.map((color, at) => <Rect key={color} x={at * 16} width={16} height={48} fill={color} fillOpacity={dark ? 0.75 : 1} />)}
    </G>
    {grain && <Path d={SEAM} fill="none" stroke={P.thread} strokeWidth={1.4} strokeDasharray="4 3" strokeLinecap="round" />}
  </Svg>;
}

/** The looks side by side. dark: which color set the previews show. */
export function ThemePicker({ value, dark, disabled = false, onChange }: { value: ThemeStyle; dark: boolean; disabled?: boolean; onChange: (value: ThemeStyle) => void }) {
  const { colors: C } = useBulsaLook();
  const { contentWidth, fontScale } = useResponsive();
  // Inside a card, so its padding is not theirs. With large text each look takes a row.
  const sideBySide = (contentWidth - 36 - 20) / 3 >= estimateTextWidth('Leather', 14, fontScale, true) + 16;
  return <View accessibilityRole="radiogroup" accessibilityLabel="Theme" style={{ flexDirection: sideBySide ? 'row' : 'column', gap: 10 }}>
    {THEME_STYLES.map(look => {
      const selected = look === value;
      return <Press key={look} accessibilityRole="radio" accessibilityLabel={LABELS[look]} accessibilityState={{ checked: selected, disabled }} disabled={disabled}
        onPress={() => { if (!selected) feedback('selection'); onChange(look); }}
        style={{ flex: sideBySide ? 1 : undefined, minWidth: 0, minHeight: 48, paddingVertical: 12, paddingHorizontal: 6, gap: 8, alignItems: 'center', borderRadius: 20,
          backgroundColor: selected ? C.selected : C.soft, boxShadow: selected ? `inset 0px 0px 0px 2px ${C.accent}` : undefined }}>
        <View accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants"><Preview look={look} dark={dark} /></View>
        <Text style={{ fontSize: 14, lineHeight: 20, fontWeight: '600', color: C.text, textAlign: 'center' }}>{LABELS[look]}</Text>
      </Press>;
    })}
  </View>;
}
