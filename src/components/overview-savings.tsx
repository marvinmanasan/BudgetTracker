import { memo, useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { amountText, HIDDEN_LABEL, useMoneyHidden } from '../hooks/money-privacy';
import { useBulsaTheme } from '../hooks/use-bulsa-theme';
import { useResponsive } from '../hooks/use-responsive';
import { useSafeRouter } from '../hooks/use-safe-router';
import { useSavings } from '../hooks/use-savings';
import { overviewGoal } from '../lib/alkansya';
import { percentLabel } from '../lib/money';
import { estimateTextWidth, longestWord } from '../lib/responsive';
import { savingsSummary } from '../lib/savings-summary';
import { ReadState, useUI } from './bulsa-form';
import { Icons } from './bulsa-ui';
import { MoneyText } from './money-text';
import { cardLook, EndLink, HueTile, InfoLine, useAmountFont } from './overview-parts';
import { SavingsDeadline } from './savings-deadline';
import { SewnBar } from './stitches';

// The green thread of savings, on a plain card.
const SEWN = { light: '#2C6A46', dark: '#93D3A6' };

// The two fonts sit differently in their line.
const AMOUNT_LINE = { stitched: { lineHeight: 32, shift: 0 }, denim: { lineHeight: 34, shift: 2 } };

/** The unfinished goal with the newest savings record. */
export const OverviewSavings = memo(function OverviewSavings() {
  const router = useSafeRouter(), ui = useUI(), hidden = useMoneyHidden(), font = useAmountFont();
  const { colors: C, dark, preferences } = useBulsaTheme();
  const { contentWidth, fontScale } = useResponsive();
  const { data, loading, error, reload } = useSavings();
  const { goal, summary, failed } = useMemo(() => {
    const goal = data && overviewGoal(data.goals, data.contributions);
    try { return { goal, summary: goal && savingsSummary(goal, data.contributions), failed: '' }; }
    catch (cause) { return { goal, summary: null, failed: cause instanceof Error ? cause.message : 'Could not calculate savings.' }; }
  }, [data]);
  if (loading || error) return <ReadState loading={loading} error={error} retry={() => void reload()} />;
  const small = [styles.small, styles.beside, { color: C.muted }], saved = summary?.savedCentavos ?? 0;
  const title = goal ? goal.title : 'Savings goal';
  // The tile and the longest word stay whole; without room for the link beside them it goes under.
  const nameRoom = Math.min(contentWidth - 32, 40 * Math.min(1.5, fontScale) + 14 + estimateTextWidth(longestWord([title]), 16, fontScale, true));
  return <View style={[cardLook(C), styles.card]}>
    <View style={styles.top}>
      <View style={[styles.goal, { flexBasis: nameRoom }]}>
        <HueTile icon={Icons.target} hue="green" />
        <View style={styles.name}>
          <Text accessibilityRole="header" style={[styles.title, { color: C.text }]}>{title}</Text>
          {goal && summary && <SavingsDeadline deadline={goal.deadline} remaining={summary.remainingCentavos} />}
        </View>
      </View>
      <EndLink title={goal ? 'Savings' : 'Start'} accessibilityLabel={goal ? 'View Savings' : 'Start a savings goal'} onPress={() => router.push(goal || data?.goals.length ? '/savings' : '/savings-goal')} />
    </View>
    {!!failed && <Text style={ui.error}>{failed}</Text>}
    {goal && summary ? <View style={styles.progress}>
      <View style={styles.amounts}>
        <MoneyText centavos={saved} font={font} color={C.text} size={24} {...AMOUNT_LINE[preferences.themeStyle]} centsSize={16} centsOpacity={0.8} maxWidth={contentWidth - 32} />
        <Text accessibilityLabel={hidden ? HIDDEN_LABEL : undefined} style={small}>of {amountText(goal.targetCentavos, hidden)}</Text>
        <Text style={[styles.small, styles.beside, styles.percent, { color: C.text }]}>{percentLabel(saved, goal.targetCentavos)}</Text>
      </View>
      <SewnBar value={saved} whole={goal.targetCentavos} color={preferences.themeStyle === 'denim' ? C.progress : SEWN[dark ? 'dark' : 'light']} trackColor={C.track} label={`${goal.title} saved`} valueText={percentLabel(saved, goal.targetCentavos)} />
    </View> : !failed && <Text style={[styles.small, { color: C.muted }]}>Set a goal and record what you have saved.</Text>}
    <InfoLine text="Savings don't move wallet money" />
  </View>;
});

const styles = StyleSheet.create({
  card: { padding: 16, gap: 16 },
  top: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12 },
  goal: { flexGrow: 1, flexShrink: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  name: { flex: 1, minWidth: 0 },
  title: { fontSize: 16, lineHeight: 24, fontWeight: '600' },
  progress: { gap: 11, marginTop: -10 },
  amounts: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 8 },
  small: { fontSize: 14, lineHeight: 20 },
  // On the amount's own line of writing.
  beside: { top: 5 },
  percent: { marginLeft: 'auto', fontWeight: '600' },
});
