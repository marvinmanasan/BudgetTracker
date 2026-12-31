import { withInteractionSound } from '../services/feedback';
import { useState, type ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useBulsaLook } from '../hooks/use-bulsa-theme';
import { useCurrentDate } from '../hooks/use-current-date';
import { monthName, shiftMonth } from '../lib/display-date';
import { ChoicePill, RoundArrow } from './activity-parts';
import { ChipGrid, Icons, type SymbolName } from './bulsa-ui';
import type { ActivityFilters } from '../lib/activity';

export const ADJUSTMENT_ICON: SymbolName = { ios: 'plusminus', android: 'exposure', web: 'exposure' };
export const RECORD_TYPES: { value: NonNullable<ActivityFilters['type']>; label: string; icon: SymbolName }[] = [
  { value: 'expense', label: 'Expense', icon: Icons.expense },
  { value: 'income', label: 'Income', icon: Icons.income },
  { value: 'transfer', label: 'Transfer', icon: Icons.transfer },
  { value: 'opening', label: 'Starting Balance', icon: Icons.wallet },
  { value: 'adjustment', label: 'Adjustment', icon: ADJUSTMENT_ICON },
];
const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** A title and its choices, which wrap to as many lines as they need. */
function Choices({ label, children }: { label: string; children: ReactNode }) {
  const { colors: C } = useBulsaLook();
  return <View style={{ gap: 10 }}>
    <Text accessibilityRole="header" style={{ fontSize: 15, lineHeight: 20, fontWeight: '600', color: C.text }}>{label}</Text>
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{children}</View>
  </View>;
}

// "‹ December 2026 ›" stepper with an "All months" choice. Tapping the month opens a month grid for long jumps.
function MonthStepper({ value, onChange }: { value: string; onChange: (month: string) => void }) {
  const { colors: C } = useBulsaLook();
  const today = useCurrentDate();
  const base = value || today.slice(0, 7);
  const [choosing, setChoosing] = useState(false);
  const [year, setYear] = useState(Number(base.slice(0, 4)));
  const shown = value ? monthName(value) : 'All months';
  const row = { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 } as const;
  const name = { textAlign: 'center', fontSize: 17, lineHeight: 24, fontWeight: '600', color: C.text } as const;
  return <View style={{ gap: 10 }}>
    <View style={row}>
      <RoundArrow label="Previous month" disabled={base === '0001-01'} onPress={() => onChange(shiftMonth(base, -1))} />
      <Pressable accessibilityRole="button" accessibilityLabel={`Choose month, ${shown}`} accessibilityState={{ expanded: choosing }} onPress={withInteractionSound(() => { setYear(Number(base.slice(0, 4))); setChoosing(open => !open); }, 'toggle')}
        style={({ pressed }) => ({ flex: 1, minWidth: 0, minHeight: 48, justifyContent: 'center', opacity: pressed ? 0.75 : 1 })}>
        <Text accessibilityLiveRegion="polite" style={name}>{shown}</Text>
      </Pressable>
      <RoundArrow later label="Next month" disabled={base === '9999-12'} onPress={() => onChange(shiftMonth(base, 1))} />
    </View>
    {choosing && <View style={{ gap: 10 }}>
      <View style={row}>
        <RoundArrow label="Previous year" disabled={year <= 1} onPress={() => setYear(y => y - 1)} />
        <Text style={name}>{year}</Text>
        <RoundArrow later label="Next year" disabled={year >= 9999} onPress={() => setYear(y => y + 1)} />
      </View>
      <ChipGrid max={4} minItemWidth={64}>
        {SHORT_MONTHS.map((label, index) => {
          const month = `${String(year).padStart(4, '0')}-${String(index + 1).padStart(2, '0')}`;
          return <ChoicePill key={month} label={label} accessibilityLabel={monthName(month)} selected={month === value} onPress={() => { onChange(month); setChoosing(false); }} />;
        })}
      </ChipGrid>
    </View>}
    <View style={{ flexDirection: 'row' }}><ChoicePill label="All months" selected={!value} onPress={() => { onChange(''); setChoosing(false); }} /></View>
  </View>;
}

/** What is inside the Filters sheet. Its title and buttons belong to the screen. */
export function ActivityFilterPanel({ filters, month, monthError, expenseCategories, incomeSources, payments, onChange, onMonth }: {
  filters: ActivityFilters; month: string; monthError: string; expenseCategories: string[]; incomeSources: string[]; payments: string[];
  onChange: (filters: ActivityFilters) => void; onMonth: (month: string) => void;
}) {
  const { colors: C } = useBulsaLook();
  const allCategoryNames = [...new Set([...expenseCategories, ...incomeSources])].sort((a, b) => a.localeCompare(b));
  const categoryOptions = filters.type === 'expense' ? expenseCategories : filters.type === 'income' ? incomeSources : filters.type ? [] : allCategoryNames;
  const categoryLabel = filters.type === 'expense' ? 'Expense Category' : filters.type === 'income' ? 'Income Source' : 'Category or Source';
  function changeRecordType(value: string) {
    const type = value as ActivityFilters['type'] || undefined;
    const nextOptions = type === 'expense' ? expenseCategories : type === 'income' ? incomeSources : type ? [] : allCategoryNames;
    const category = filters.category && nextOptions.includes(filters.category) ? filters.category : undefined;
    onChange({ ...filters, type, category });
  }
  const showPayments = payments.some(payment => payment.trim().toLowerCase() !== 'not specified');
  return <View style={{ gap: 16 }}>
    <View style={{ gap: 8 }}>
      <MonthStepper value={month} onChange={onMonth} />
      {!!monthError && <Text style={{ fontSize: 16, lineHeight: 24, color: C.warning }}>{monthError}</Text>}
    </View>
    <Choices label="Type">
      {[{ value: '', label: 'All' }, ...RECORD_TYPES].map(option =>
        <ChoicePill key={option.value || 'all'} label={option.label} selected={(filters.type ?? '') === option.value} onPress={() => changeRecordType(option.value)} />)}
    </Choices>
    {categoryOptions.length > 0 && <Choices label={categoryLabel}>
      {['', ...categoryOptions].map(option =>
        <ChoicePill key={option || 'all'} label={option || 'All'} selected={(filters.category ?? '') === option} onPress={() => onChange({ ...filters, category: option || undefined })} />)}
    </Choices>}
    {showPayments && <Choices label="Payment method">
      {['', ...payments].map(option =>
        <ChoicePill key={option || 'all'} label={option || 'All'} selected={(filters.payment ?? '') === option} onPress={() => onChange({ ...filters, payment: option || undefined })} />)}
    </Choices>}
  </View>;
}
