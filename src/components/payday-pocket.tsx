import { memo } from 'react';
import { Text, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import { pocketLook } from '../constants/fabrics';
import { displayText } from '../constants/type';
import { useBulsaTheme } from '../hooks/use-bulsa-theme';
import { useResponsive } from '../hooks/use-responsive';
import { amountFont, fitAmount, POCKET_AMOUNT, POCKET_AMOUNT_SHIFT } from './money-text';
import { Pocket } from './pocket';

const ABOVE = 46;
/** The full envelope that sticks out of the pocket on payday. */
const SahodEnvelope = memo(function SahodEnvelope({ width }: { width: number }) {
  return <View pointerEvents="none" accessible={false} style={{ position: 'absolute', top: 0, left: width / 2 - 71 }}>
    <Svg width={142} height={88} viewBox="100 -46 142 88">
      <Rect x={113} y={-46} width={116} height={70} rx={3} fill="#8FB4DE" /><Rect x={117} y={-43} width={108} height={64} rx={1} fill="none" stroke="#2E5C93" strokeOpacity={0.55} />
      <Rect x={119} y={-40} width={104} height={64} rx={3} fill="#EFCB6A" /><Rect x={123} y={-37} width={96} height={58} rx={1} fill="none" stroke="#8A6410" strokeOpacity={0.55} />
      <Rect x={125} y={-34} width={92} height={58} rx={3} fill="#C3A5DB" /><Rect x={129} y={-31} width={84} height={52} rx={1} fill="none" stroke="#6A4691" strokeOpacity={0.55} />
      <Path d="M101 -29.5L171 -9.5L241 -29.5" fill="none" stroke="#000000" strokeOpacity={0.12} strokeWidth={2} />
      <Path d="M101 -28L171 -8L241 -28V40H101Z" fill="#F0E2C4" stroke="#C4AC7B" />
    </Svg>
  </View>;
});

// One bill behind the lip: the money of one day.
const DayBill = memo(function DayBill({ width }: { width: number }) {
  return <View pointerEvents="none" accessible={false} style={{ position: 'absolute', left: width / 2 - 71, top: 3, width: 140, height: 56, borderRadius: 3, backgroundColor: '#C3A5DB' }}>
    <View style={{ position: 'absolute', left: 3.5, top: 2.5, width: 133, height: 51, borderRadius: 1.5, borderWidth: 1, borderColor: 'rgba(106,70,145,0.55)' }} />
  </View>;
});

/** The pocket of the payday screen: one line, one big value, one line. The value here is real even when money is hidden on Overview. */
export function PaydayPocket({ label, value, word = '', line, empty = false, envelope = false, spoken }: {
  label: string; value: string; word?: string; line: string; /** No bill behind the lip. */ empty?: boolean; envelope?: boolean; spoken: string;
}) {
  const { colors: C, dark, preferences: { themeStyle, pocketFabrics } } = useBulsaTheme();
  const { contentWidth, fontScale } = useResponsive();
  const look = pocketLook(pocketFabrics?.[themeStyle] ?? 'theme', themeStyle, dark);
  // Sized here, so a long amount gets smaller on one line on every phone.
  const size = POCKET_AMOUNT.size * fontScale, scale = fitAmount(value, '', amountFont(themeStyle, C.font), size, size, contentWidth - 48);
  const text = { color: look.muted, fontSize: 16, lineHeight: 24 };
  return <View style={{ paddingTop: envelope ? ABOVE : 0 }}>
    {envelope && <SahodEnvelope width={contentWidth} />}
    {!empty && !envelope && <DayBill width={contentWidth} />}
    <Pocket look={look} width={contentWidth} hidden>
      <View accessible accessibilityLabel={spoken} style={{ gap: 8 }}>
        <Text style={text}>{label}</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 8, transform: [{ translateY: POCKET_AMOUNT_SHIFT[themeStyle].overview }] }}>
          <Text allowFontScaling={false} numberOfLines={1} style={{ ...displayText(C, size * scale, POCKET_AMOUNT.lineHeight * fontScale * scale), color: look.text, fontVariant: ['tabular-nums', 'lining-nums'] }}>{value}</Text>
          {!!word && <Text style={text}>{word}</Text>}
        </View>
        <Text style={text}>{line}</Text>
      </View>
    </Pocket>
  </View>;
}
