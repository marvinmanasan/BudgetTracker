import { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, G, Path } from 'react-native-svg';
import { useBulsaLook } from '../hooks/use-bulsa-theme';
import { useResponsive } from '../hooks/use-responsive';
import { estimateTextWidth } from '../lib/responsive';
import type { WeekThreadProps } from './stitches';

const HEIGHT = 58, DROP = 24; // from the string to the middle of a pearl
const STAR = 'M0 -8l2.2 5.3 5.7 .4-4.4 3.7 1.4 5.6-4.9-3.1-4.9 3.1 1.4-5.6-4.4-3.7 5.7-.4Z';

/** The last seven days in Capiz: pearls on a string. The same days and words as WeekThread, as one still drawing. */
export const WeekPearls = memo(function WeekPearls({ days, width, accessibilityLabel }: Omit<WeekThreadProps, 'look'>) {
  const { colors: C } = useBulsaLook(), { fontScale } = useResponsive();
  const cell = width / days.length, radius = Math.min(16, cell / 2 - 2), scale = radius / 16;
  // Large text: only the first letter, still as large as asked for.
  const short = Math.max(...days.map(day => estimateTextWidth(day.label, 13, fontScale, true))) > cell + 8;
  return <View accessible accessibilityRole="image" accessibilityLabel={accessibilityLabel} style={{ width }}>
    {/* The string reaches 6 past the days on both sides. */}
    <Svg width={width + 12} height={HEIGHT} viewBox={`-6 0 ${width + 12} ${HEIGHT}`} style={styles.drawing}>
      <Path d={`M-6 6Q${width / 2} 26 ${width + 6} 6`} fill="none" stroke={C.muted} strokeWidth={1.6} />
      {days.map(({ mark }, at) => {
        const x = cell * (at + 0.5), along = (x + 6) / (width + 12), string = 6 + 40 * along * (1 - along);
        // Before the first record there is only the string.
        if (mark === 'blank') return null;
        const today = at === days.length - 1, pearl = mark === 'sewn' || mark === 'star';
        return <G key={at} transform={`translate(${x} ${string + DROP})`}>
          <Path d={`M0 ${-DROP}V${-radius}`} stroke={C.muted} strokeWidth={1.2} />
          {pearl ? <Circle cx={0} cy={0} r={radius} fill={C.tag} stroke={C.accent} strokeWidth={today ? 2.6 : 1.2} />
            : <Circle cx={0} cy={0} r={radius - 1} fill="none" stroke={today ? C.accent : C.muted} strokeWidth={today ? 2 : 1.4} strokeDasharray={[3, 4]} />}
          {pearl && <G transform={`scale(${scale})`}>
            <Path d="M-4.5 4a4.500 4.500 0 0 1 9 0M-9 4a9 9 0 0 1 18 0" fill="none" stroke="#FFFFFF" strokeWidth={1.3} />
            {mark === 'star' && <Path d={STAR} fill={C.tagIcon} />}
          </G>}
        </G>;
      })}
    </Svg>
    <View style={styles.names}>
      {days.map((day, at) => {
        const today = at === days.length - 1;
        return <Text key={at} accessible={false} numberOfLines={1} adjustsFontSizeToFit
          style={[styles.name, { width: cell + 8, color: today ? C.text : C.muted }, today && styles.today]}>{short ? day.label.slice(0, 1) : day.label}</Text>;
      })}
    </View>
  </View>;
});

const styles = StyleSheet.create({
  drawing: { marginLeft: -6 },
  names: { flexDirection: 'row', marginTop: 4 },
  // The day names follow the phone's text size, and may use the gap to the next day.
  name: { marginHorizontal: -4, fontSize: 13, lineHeight: 18, fontWeight: '500', textAlign: 'center' },
  today: { fontWeight: '700' },
});
