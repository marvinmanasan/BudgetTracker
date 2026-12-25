import { categoryRenames } from '../lib/choices';
import { limitWarning, NO_WARNINGS, type Warning } from '../lib/limit-warnings';
import { MAX_SHOWN_WARNINGS, type Preferences } from '../lib/preferences';
import type { Limits } from '../lib/quick-adds';
import type { Transaction } from '../types/transaction';
import type { Ledger } from '../types/wallet';
import { lowAmountsResource } from './daily-store';
import { budgetPeriodsResource } from './use-budget-periods';
import { categoryPlanResource } from './use-category-plan';
import { choicesResource } from './use-choices';
import { monthlyLimitResource } from './use-monthly-limit';
import { spendingLimitsResource } from './use-spending-limits';

/** Every limit that can hold an expense of this month, from the copies in memory. */
export const limitsNow = (month: string): Limits => ({
  rules: spendingLimitsResource.get().data ?? [], periods: budgetPeriodsResource.get().data ?? [],
  monthlyLimitCentavos: monthlyLimitResource(month).get().data,
  monthlyAllocations: categoryPlanResource(month).get().data?.allocations ?? [],
  renames: categoryRenames(choicesResource('expense').get().data ?? []),
});

/** What to say after this expense was saved. The expense is safe already, so a limit that cannot be worked out says nothing. */
export function warningAfter(data: Ledger, record: Transaction, { limitWarnings, limitWarningsShown }: Preferences): Warning | null {
  try {
    return limitWarning({ data, record, limits: limitsNow(record.date.slice(0, 7)), settings: limitWarnings ?? NO_WARNINGS, shown: limitWarningsShown ?? [], lowAmounts: lowAmountsResource.get().data ?? [] });
  } catch { return null; }
}

/** The list to save once a warning is shown. */
export const shownAfter = (shown: readonly string[] | undefined, keys: readonly string[]) => [...(shown ?? []).filter(key => !keys.includes(key)), ...keys].slice(-MAX_SHOWN_WARNINGS);
