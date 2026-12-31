import { withInteractionSound } from '../services/feedback';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { headingText, liftHeading } from '../constants/type';
import { useBulsaLook } from '../hooks/use-bulsa-theme';
import { useCategoryIcons } from '../hooks/use-category-icons';
import { useCurrentDate } from '../hooks/use-current-date';
import { monthName, shiftMonth } from '../lib/display-date';
import { BulsaSymbol } from './bulsa-symbol';
import { Chip, ChipGrid, Icons, walletIcon, type SymbolName } from './bulsa-ui';
import type { ActivityFilters } from '../lib/activity';
import { useResponsive } from '../hooks/use-responsive';
import { raised } from './flow-parts';

const chevronLeft: SymbolName = { ios: 'chevron.left', android: 'chevron_left', web: 'chevron_left' };

export const ADJUSTMENT_ICON: SymbolName = { ios: 'plusminus', android: 'exposure', web: 'exposure' };
export const RECORD_TYPES: { value: NonNullable<ActivityFilters['type']>; label: string; icon: SymbolName }[] = [
  { value: 'expense', label: 'Expense', icon: Icons.expense },
  { value: 'income', label: 'Income', icon: Icons.income },
  { value: 'transfer', label: 'Transfer', icon: Icons.transfer },
  { value: 'opening', label: 'Starting Balance', icon: Icons.wallet },
  { value: 'adjustment', label: 'Adjustment', icon: ADJUSTMENT_ICON },
];
const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function SectionTitle({ label }: { label: string }) {
  const { colors: C } = useBulsaLook();
  return <Text accessibilityRole="header" style={{ fontSize: 16, lineHeight: 24, fontWeight: '600', color: C.text }}>{label}</Text>;
}

// "‹ December 2026 ›" stepper with an "All months" chip. Tapping the month opens a month grid for long jumps.
function MonthStepper({ value, onChange }: { value: string; onChange: (month: string) => void }) {
  const { colors: C } = useBulsaLook();
  const today = useCurrentDate();
  const base = value || today.slice(0, 7);
  const [choosing, setChoosing] = useState(false);
  const [year, setYear] = useState(Number(base.slice(0, 4)));
  const arrow = (label: string, icon: SymbolName, disabled: boolean, onPress: () => void) => <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} disabled={disabled} onPress={withInteractionSound(onPress)}
    style={({ pressed }) => ({ width: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.45 : pressed ? 0.75 : 1 })}>
    <BulsaSymbol name={icon} size={20} tintColor={C.accent} accessible={false} />
  </Pressable>;
  const shown = value ? monthName(value) : 'All months';
  return <View style={{ gap: 8 }}>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'stretch', gap: 8 }}>
      <View style={{ flexGrow: 1, flexBasis: 200, minHeight: 48, flexDirection: 'row', alignItems: 'center', borderRadius: 16, ...raised(C) }}>
        {arrow('Previous month', chevronLeft, base === '0001-01', () => onChange(shiftMonth(base, -1)))}
        <Pressable accessibilityRole="button" accessibilityLabel={`Choose month, ${shown}`} accessibilityState={{ expanded: choosing }} onPress={withInteractionSound(() => { setYear(Number(base.slice(0, 4))); setChoosing(open => !open); }, 'toggle')}
          style={({ pressed }) => ({ flex: 1, minWidth: 0, minHeight: 48, justifyContent: 'center', opacity: pressed ? 0.75 : 1 })}>
          <Text accessibilityLiveRegion="polite" style={{ textAlign: 'center', fontSize: 16, fontWeight: '600', color: C.text }}>{shown}</Text>
        </Pressable>
        {arrow('Next month', Icons.chevron, base === '9999-12', () => onChange(shiftMonth(base, 1)))}
      </View>
      <Chip label="All months" selected={!value} onPress={() => { onChange(''); setChoosing(false); }} />
    </View>
    {choosing && <View style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
        {arrow('Previous year', chevronLeft, year <= 1, () => setYear(y => y - 1))}
        <Text style={{ fontSize: 16, fontWeight: '600', color: C.text }}>{year}</Text>
        {arrow('Next year', Icons.chevron, year >= 9999, () => setYear(y => y + 1))}
      </View>
      <ChipGrid max={4} minItemWidth={64}>
        {SHORT_MONTHS.map((label, index) => {
          const month = `${String(year).padStart(4, '0')}-${String(index + 1).padStart(2, '0')}`;
          return <Chip key={month} label={label} accessibilityLabel={monthName(month)} selected={month === value} onPress={() => { onChange(month); setChoosing(false); }} />;
        })}
      </ChipGrid>
    </View>}
  </View>;
}

export function ActivityFilterPanel({ filters, month, monthError, expenseCategories, incomeSources, payments, onChange, onMonth, onClear }: {
  filters: ActivityFilters; month: string; monthError: string; expenseCategories: string[]; incomeSources: string[]; payments: string[];
  onChange: (filters: ActivityFilters) => void; onMonth: (month: string) => void; onClear: () => void;
}) {
  const { colors: C } = useBulsaLook(), { fontScale } = useResponsive();
  const { symbolFor } = useCategoryIcons();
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
  return <View style={{ gap: 24 }}>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
      <Text accessibilityRole="header" style={{ color: C.text, ...headingText(C, fontScale), ...liftHeading(C) }}>Filters</Text>
      <Pressable accessibilityRole="button" onPress={withInteractionSound(onClear)} style={({ pressed }) => ({ minHeight: 48, paddingHorizontal: 4, justifyContent: 'center', opacity: pressed ? 0.75 : 1 })}>
        <Text style={{ fontSize: 16, fontWeight: '600', color: C.accent }}>Clear all</Text>
      </Pressable>
    </View>
    <View style={{ gap: 8 }}>
      <SectionTitle label="Month" />
      <MonthStepper value={month} onChange={onMonth} />
      {!!monthError && <Text style={{ fontSize: 16, lineHeight: 24, color: C.warning }}>{monthError}</Text>}
    </View>
    <View style={{ gap: 8 }}>
      <SectionTitle label="Type" />
      <ChipGrid>
        {[{ value: '', label: 'All', icon: Icons.category }, ...RECORD_TYPES].map(option =>
          <Chip key={option.value || 'all'} stacked label={option.label} icon={option.icon} selected={(filters.type ?? '') === option.value} onPress={() => changeRecordType(option.value)} />)}
      </ChipGrid>
    </View>
    {categoryOptions.length > 0 && <View style={{ gap: 8 }}>
      <SectionTitle label={categoryLabel} />
      <ChipGrid>
        {['', ...categoryOptions].map(option =>
          <Chip key={option || 'all'} stacked label={option || 'All'} icon={option ? symbolFor(option) : Icons.category} selected={(filters.category ?? '') === option} onPress={() => onChange({ ...filters, category: option || undefined })} />)}
      </ChipGrid>
    </View>}
    {showPayments && <View style={{ gap: 8 }}>
      <SectionTitle label="Payment method" />
      <ChipGrid>
        {['', ...payments].map(option =>
          <Chip key={option || 'all'} stacked label={option || 'All'} icon={option ? walletIcon(option) : Icons.category} selected={(filters.payment ?? '') === option} onPress={() => onChange({ ...filters, payment: option || undefined })} />)}
      </ChipGrid>
    </View>}
  </View>;
}
