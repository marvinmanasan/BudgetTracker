import { Text, View } from 'react-native';
import { useUI } from './bulsa-form';
import { MonthPicker } from './month-picker';
import { BulsaButton } from './bulsa-button';
import type { ActivityFilters } from '../lib/activity';

export function FilterChoices({ label, value, options, onChange }: { label: string; value: string; options: string[]; onChange: (value: string) => void }) {
  const ui = useUI();
  return <View style={{ gap: 8 }}><Text style={ui.caption}>{label}</Text><View style={ui.row}>
    {['', ...options].map(option => <BulsaButton key={option} selected={value === option} secondary={value !== option} title={option ? (label === 'Record Type' ? ({ expense: 'Expense', income: 'Income', transfer: 'Transfer', opening: 'Starting Balance', adjustment: 'Balance Adjustment' } as Record<string, string>)[option] : option) : 'All'} onPress={() => onChange(option)} />)}
  </View></View>;
}
export function ActivityFilterPanel({ filters, month, monthError, expenseCategories, incomeSources, payments, onChange, onMonth, onClear }: {
  filters: ActivityFilters; month: string; monthError: string; expenseCategories: string[]; incomeSources: string[]; payments: string[];
  onChange: (filters: ActivityFilters) => void; onMonth: (month: string) => void; onClear: () => void;
}) {
  const ui = useUI();
  const allCategoryNames = [...new Set([...expenseCategories, ...incomeSources])].sort((a, b) => a.localeCompare(b));
  const categoryOptions = filters.type === 'expense' ? expenseCategories : filters.type === 'income' ? incomeSources : filters.type ? [] : allCategoryNames;
  const categoryLabel = filters.type === 'expense' ? 'Expense Category' : filters.type === 'income' ? 'Income Source' : 'Category or Source';
  function changeRecordType(value: string) {
    const type = value as ActivityFilters['type'] || undefined;
    const nextOptions = type === 'expense' ? expenseCategories : type === 'income' ? incomeSources : type ? [] : allCategoryNames;
    const category = filters.category && nextOptions.includes(filters.category) ? filters.category : undefined;
    onChange({ ...filters, type, category });
  }
  return <View style={{ gap: 16 }}>
    <MonthPicker value={month} onChange={onMonth} allowAll />
    {!!monthError && <Text style={ui.error}>{monthError}</Text>}
    <FilterChoices label="Record Type" value={filters.type ?? ''} options={['expense','income','transfer','opening','adjustment']} onChange={changeRecordType} />
    {categoryOptions.length > 0 && <FilterChoices label={categoryLabel} value={filters.category ?? ''} options={categoryOptions} onChange={value => onChange({ ...filters, category: value || undefined })} />}
    {payments.some(payment => payment.trim().toLowerCase() !== 'not specified') && <FilterChoices label="Payment Method" value={filters.payment ?? ''} options={payments} onChange={value => onChange({ ...filters, payment: value || undefined })} />}
    <BulsaButton secondary title="Clear All Filters" onPress={onClear} />
  </View>;
}
