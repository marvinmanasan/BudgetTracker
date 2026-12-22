import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useBulsaTheme } from '../hooks/use-bulsa-theme';
import { useResponsive } from '../hooks/use-responsive';
import { formatCentavos } from '../lib/money';
import type { SpendingBucket, SpendingPeriod } from '../lib/spending-statistics';
import { withInteractionSound } from '../services/feedback';
import { briefRange } from './budget-period-card';
import { ChartColumn } from './motion-views';
import { TextLink } from './monthly-limit-notice';

const PLOT_HEIGHT = 88;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const STEP: Record<Exclude<SpendingPeriod, 'day'>, Exclude<SpendingPeriod, 'year'>> = { week: 'day', month: 'week', year: 'month' };

/**
 * Expenses of a week, month or year as columns (days, weeks, months). It opens on the highest
 * column; tapping another shows that one's dates and amount, with a link that opens it.
 */
export function SpendingTrend({ buckets, period, today, onOpen }: {
  buckets: SpendingBucket[]; period: Exclude<SpendingPeriod, 'day'>; today: string; onOpen: (period: SpendingPeriod, start: string) => void;
}) {
  const { colors: C } = useBulsaTheme();
  const { contentWidth, fontScale } = useResponsive();
  const [chosen, setChosen] = useState('');
  const highest = buckets.reduce<SpendingBucket | null>((top, item) => item.amountCentavos > (top?.amountCentavos ?? 0) ? item : top, null);
  // The cards above already say ₱0.00, so an empty period needs no chart.
  if (!highest) return null;
  // The choice remembers its period: Dec 1 starts both a week and a month, and one must not pick the other.
  const picked = buckets.find(item => chosen === `${period} ${item.start}`);
  const shown = picked ?? highest;
  const step = STEP[period];
  // Day and month names drop to one letter when the columns are too narrow for three.
  const tight = fontScale > 1.15 || (period === 'year' && contentWidth < 420);
  const tick = (item: SpendingBucket, index: number) => {
    if (period === 'month') { const first = Number(item.start.slice(8)), last = Number(item.end.slice(8)); return first === last ? `${first}` : `${first}–${last}`; }
    const name = (period === 'week' ? WEEKDAYS : MONTHS)[index];
    return tight ? name[0] : name;
  };
  const dates = (item: SpendingBucket) => period === 'week' ? `${WEEKDAYS[buckets.indexOf(item)]}, ${briefRange(item.start, item.end, today)}`
    : period === 'year' ? `${MONTHS[Number(item.start.slice(5, 7)) - 1]} ${item.start.slice(0, 4)}` : briefRange(item.start, item.end, today);
  return <View style={{ backgroundColor: C.surface, borderRadius: 20, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 12, gap: 12 }}>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 8 }}>
      <View accessible accessibilityLiveRegion="polite" style={{ flexShrink: 1 }}>
        <Text style={{ fontSize: 14, lineHeight: 21, color: C.muted }}>{picked ? dates(shown) : `Highest ${step} · ${dates(shown)}`}</Text>
        <Text style={{ fontSize: 20, lineHeight: 28, fontWeight: '700', color: C.text }}>{formatCentavos(shown.amountCentavos)}</Text>
      </View>
      <TextLink title={`Open ${step}`} accessibilityLabel={`Open ${step}, ${dates(shown)}`} onPress={() => onOpen(step, shown.start)} />
    </View>
    <View style={{ flexDirection: 'row' }}>
      {buckets.map((item, index) => {
        const active = item === shown, now = today >= item.start && today <= item.end;
        const height = item.amountCentavos ? Math.max(4, Math.round(item.amountCentavos / highest.amountCentavos * PLOT_HEIGHT)) : 0;
        // The whole column is the tap target, not just the drawn bar.
        return <Pressable key={index} accessibilityRole="button" accessibilityState={{ selected: active }} accessibilityLabel={`${dates(item)}, ${formatCentavos(item.amountCentavos)}${now ? ', current' : ''}`}
          onPress={withInteractionSound(() => setChosen(`${period} ${item.start}`), 'selection')}
          style={({ pressed }) => ({ flex: 1, minWidth: 0, gap: 6, opacity: pressed ? 0.75 : 1 })}>
          <View style={{ height: PLOT_HEIGHT, alignItems: 'center', justifyContent: 'flex-end', borderBottomWidth: 1, borderColor: C.track }}>
            <ChartColumn height={height} style={{ width: '64%', maxWidth: 24, borderTopLeftRadius: 4, borderTopRightRadius: 4, backgroundColor: active ? C.accent : C.outline }} />
          </View>
          <Text numberOfLines={1} style={{ textAlign: 'center', fontSize: 12, lineHeight: 18, fontWeight: active || now ? '700' : '500', color: active || now ? C.text : C.muted }}>{tick(item, index)}</Text>
        </Pressable>;
      })}
    </View>
  </View>;
}
