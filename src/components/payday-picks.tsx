import { memo } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useBulsaTheme } from '../hooks/use-bulsa-theme';
import { useResponsive } from '../hooks/use-responsive';
import { interactionSound } from '../services/feedback';

/** "If you spend today": one amount can be picked, and a second tap takes it back. The answer shows at once, so nothing slides here. */
export const PaydayPicks = memo(function PaydayPicks({ label, amounts, picked, onPick }: { label: string; amounts: readonly string[]; picked: number | null; onPick: (at: number) => void }) {
  const { colors: C, dark } = useBulsaTheme(), { contentWidth, fontScale } = useResponsive();
  // Four in one row while the longest amount fits, otherwise two and two.
  const longest = Math.max(...amounts.map(amount => amount.length)) * 10 * fontScale;
  const wide = (contentWidth - 8 - 6 * (amounts.length - 1)) / amounts.length >= longest + 8;
  return <View accessibilityLabel={label} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, padding: 4, borderRadius: 16, backgroundColor: C.groove, boxShadow: `inset 0px 1px 3px rgba(0,0,0,${dark ? 0.5 : 0.14})` }}>
    {amounts.map((amount, at) => {
      const on = at === picked;
      return <Pressable key={amount} accessibilityRole="button" accessibilityLabel={`${label}, ${amount}`} accessibilityState={{ selected: on }} onPress={() => { interactionSound('selection'); onPick(at); }}
        style={({ pressed }) => ({ flexGrow: 1, flexShrink: 1, flexBasis: wide ? 0 : '40%', minHeight: 48, paddingVertical: 8, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? C.segment : 'transparent', opacity: pressed ? 0.75 : 1 })}>
        <Text numberOfLines={1} style={{ fontSize: 16, fontWeight: '600', color: on ? C.accent : C.muted }}>{amount}</Text>
      </Pressable>;
    })}
  </View>;
});
