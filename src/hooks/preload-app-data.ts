import { localDate } from '../lib/validation';
import { budgetPeriodsResource } from './use-budget-periods';
import { choicesResource } from './use-choices';
import { billsResource, dayAmountsResource, lowAmountsResource, noSpendResource, patchesResource, paydayResource, quickAddsResource } from './daily-store';
import { ledgerResource } from './ledger-store';
import { monthlyLimitResource, monthlyLimitsResource } from './use-monthly-limit';
import { savingsResource } from './use-savings';
import { spendingLimitsResource } from './use-spending-limits';

// Read everything the four tabs and the entry form show, once, at app start.
// Each read is independent: one failing never blocks the others (that screen shows Try Again).
export function preloadAppData() {
  return Promise.allSettled([
    ledgerResource.preload(),
    savingsResource.preload(),
    spendingLimitsResource.preload(),
    budgetPeriodsResource.preload(),
    monthlyLimitsResource.preload(),
    monthlyLimitResource(localDate().slice(0, 7)).preload(),
    choicesResource('expense').preload(),
    choicesResource('income').preload(),
    quickAddsResource.preload(),
    noSpendResource.preload(),
    paydayResource.preload(),
    patchesResource.preload(),
    billsResource.preload(),
    lowAmountsResource.preload(),
    dayAmountsResource.preload(),
  ]);
}
