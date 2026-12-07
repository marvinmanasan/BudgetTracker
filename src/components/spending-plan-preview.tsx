import { useBudgetPeriods } from '../hooks/use-budget-periods';
import { useSpendingLimits } from '../hooks/use-spending-limits';
import { resolveSpendingLimit } from '../lib/spending-limits';
import { SpendingLimitCard } from './spending-limits-panel';
import { useCurrentDate } from '../hooks/use-current-date';
import type { Ledger } from '../types/wallet';
import { BudgetPeriodCard } from './budget-period-card';
import { MonthlyLimitNotice } from './monthly-limit-notice';
import { ReadState } from './bulsa-form';

export function SpendingPlanPreview({ data, month, spent }: { data: Ledger; month: string; spent: number }) {
  const schedules = useSpendingLimits();
  const today = useCurrentDate();
  const { periods, loading, error, reload } = useBudgetPeriods();
  if (loading || error) return <ReadState loading={loading} error={error} retry={() => void reload()} />;
  if (schedules.loading || schedules.error) return <ReadState loading={schedules.loading} error={schedules.error} retry={schedules.reload} />;
  const active = resolveSpendingLimit(schedules.rules, periods, today);
  const rule = schedules.rules.find(item => item.id === active?.id);
  if (active && rule) return <SpendingLimitCard compact data={data} period={active} rule={rule} />;
  return active ? <BudgetPeriodCard compact period={active} data={data} /> : <MonthlyLimitNotice compact month={month} spent={spent} />;
}
