import type { MonthlyLimit } from '../storage/budgets';
import type { Savings } from '../storage/savings';
import type { EarnedPatch, PatchId } from '../types/daily';
import type { Ledger } from '../types/wallet';
import { monthName, shiftMonth } from './display-date';
import { monthlyTotalsByMonth } from './ledger';
import { percentLabel } from './money';
import { shortPesos } from './quick-adds';
import { limitWindow, recurringLimit, type SpendingLimit } from './spending-limits';
import { dayState, threadStreaks, type ThreadIndex } from './thread';

/** `months` (1 to 12) is set on seasonal patches only. */
export type Patch = { id: PatchId; name: string; rule: string; months?: readonly number[]; /** Replaced by another one. It stays only for those who earned it. */ old?: true };

// In the order of the collection.
export const PATCHES: readonly Patch[] = [
  { id: 'streak-7', name: '7-day streak', rule: 'Record 7 days in a row, with one free miss.' },
  { id: 'saved-10000', name: '₱10,000 saved', rule: 'Save ₱10,000 in all.' },
  { id: 'within-budget-7', name: '7 days within budget', rule: 'Finish 7 days within budget, in total.' },
  { id: 'alkansya-full', name: 'Alkansya full', rule: 'Reach one savings goal.' },
  { id: 'under-limit', name: 'Month under the limit', rule: 'Finish a month within its limit.' },
  { id: 'no-spend-3', name: '3 days at ₱0', rule: 'Mark 3 no-spend days.', old: true },
  { id: 'parol', name: 'Parol', rule: 'Record 7 days in December.', months: [12] },
  { id: 'saranggola', name: 'Saranggola', rule: 'Record 7 days, March to May.', months: [3, 4, 5] },
  { id: 'tag-ulan', name: 'Tag-ulan', rule: 'Record 7 days, June to August.', months: [6, 7, 8] },
];

const STREAK_DAYS = 7, SEASON_DAYS = 7, BUDGET_DAYS = 7, SAVED_CENTAVOS = 1000000;
export const BANIG_PATCHES = 5;

export type PatchRecords = {
  ledger: Ledger; thread: ThreadIndex; savings: Savings;
  rules: SpendingLimit[]; monthlyLimits: readonly MonthlyLimit[]; today: string;
};
export type PatchFacts = {
  streaks: { current: number; longest: number };
  savedCentavos: number;
  /** Finished days with a star. */
  budgetDays: number;
  /** The goal closest to full. */
  goal: { title: string; savedCentavos: number; targetCentavos: number } | null;
  finishedWithinLimit: boolean;
  /** This month against its monthly limit, or null without one. */
  thisMonth: 'within' | 'over' | null;
  /** Days recorded per season and year, such as "parol-2026". */
  seasons: ReadonlyMap<string, number>;
};

// The limit on the month's last day, in the order Budgets uses: a repeating limit before the month's own.
function monthlyLimitOf(month: string, rules: SpendingLimit[], monthlyLimits: ReadonlyMap<string, number>): number | null {
  const rule = recurringLimit(rules, limitWindow('Monthly', month + '-01').endDate);
  return rule?.cadence === 'Monthly' ? rule.limitCentavos : monthlyLimits.get(month) ?? null;
}

/** Everything the patches look at, in one go. Call it when the phone is idle and no Undo is waiting. */
export function patchFacts({ ledger, thread, savings, rules, monthlyLimits, today }: PatchRecords): PatchFacts {
  const month = today.slice(0, 7);
  const seasons = new Map<string, number>(), months = new Set<string>([month]);
  let budgetDays = 0;
  for (const date of thread.sewnDays) {
    if (date > today) continue;
    months.add(date.slice(0, 7));
    if (dayState(thread, date, today) === 'star') budgetDays++;
    const season = PATCHES.find(patch => patch.months?.includes(Number(date.slice(5, 7))));
    if (season) {
      const key = `${season.id}-${date.slice(0, 4)}`;
      seasons.set(key, (seasons.get(key) ?? 0) + 1);
    }
  }

  // Savings count the same records as the Savings screen, whatever their date.
  let savedCentavos = 0;
  const saved = new Map<string, number>();
  for (const { goalId, amountCentavos } of savings.contributions) {
    savedCentavos += amountCentavos;
    saved.set(goalId, (saved.get(goalId) ?? 0) + amountCentavos);
  }
  let goal: PatchFacts['goal'] = null;
  for (const { id, title, targetCentavos, plan } of savings.goals) {
    if (plan === 'any') continue; // It has no target to fill.
    const amount = saved.get(id) ?? 0;
    if (!goal || amount / targetCentavos > goal.savedCentavos / goal.targetCentavos) goal = { title, savedCentavos: amount, targetCentavos };
  }

  // The whole month counts, also when its limit was set halfway. A month without a recorded day was not used.
  let finishedWithinLimit = false, thisMonth: PatchFacts['thisMonth'] = null;
  if (rules.length || monthlyLimits.length) {
    const totals = monthlyTotalsByMonth(ledger), limits = new Map(monthlyLimits.map(limit => [limit.month, limit.limitCentavos]));
    for (const used of months) {
      const limit = monthlyLimitOf(used, rules, limits);
      if (limit === null) continue;
      const within = (totals.get(used)?.expenseCentavos ?? 0) <= limit;
      if (used === month) thisMonth = within ? 'within' : 'over';
      else if (within) finishedWithinLimit = true;
    }
  }
  return { streaks: threadStreaks(thread, today), savedCentavos, budgetDays, goal, finishedWithinLimit, thisMonth, seasons };
}

function isEarned(patch: Patch, facts: PatchFacts): boolean {
  switch (patch.id) {
    case 'streak-7': return facts.streaks.longest >= STREAK_DAYS;
    case 'saved-10000': return facts.savedCentavos >= SAVED_CENTAVOS;
    case 'within-budget-7': return facts.budgetDays >= BUDGET_DAYS;
    case 'no-spend-3': return false;
    case 'alkansya-full': return !!facts.goal && facts.goal.savedCentavos >= facts.goal.targetCentavos;
    case 'under-limit': return facts.finishedWithinLimit;
    // Seven days in total within one season of one year. They need not be in a row.
    default: return [...facts.seasons].some(([key, days]) => key.startsWith(patch.id + '-') && days >= SEASON_DAYS);
  }
}

/** The collection: an old patch only for those who earned it. */
export const shownPatches = (earned: readonly EarnedPatch[]) => PATCHES.filter(patch => !patch.old || earned.some(item => item.patchId === patch.id));

/** Patches earned now but not saved yet, dated today and lying loose. Earned ones are never taken away. */
export function newPatches(facts: PatchFacts, earned: readonly EarnedPatch[], today: string): EarnedPatch[] {
  const owned = new Set(earned.map(patch => patch.patchId));
  return PATCHES.filter(patch => !owned.has(patch.id) && isEarned(patch, facts))
    .map(patch => ({ patchId: patch.id, earnedOn: today, sewnOn: null }));
}

/** One line for a patch that is not earned yet. */
export function patchProgress(id: PatchId, facts: PatchFacts, today: string): string {
  const month = (value: string) => monthName(value).split(' ')[0];
  switch (id) {
    case 'streak-7': return `${Math.min(facts.streaks.current, STREAK_DAYS)} of ${STREAK_DAYS} days in a row`;
    case 'saved-10000': return `${shortPesos(Math.min(facts.savedCentavos, SAVED_CENTAVOS))} of ${shortPesos(SAVED_CENTAVOS)} saved`;
    case 'within-budget-7': return `${Math.min(facts.budgetDays, BUDGET_DAYS)} of ${BUDGET_DAYS} days within budget`;
    case 'no-spend-3': return '';
    case 'alkansya-full': return facts.goal ? `${facts.goal.title} is ${percentLabel(facts.goal.savedCentavos, facts.goal.targetCentavos)} full` : 'Start an alkansya first';
    case 'under-limit':
      if (!facts.thisMonth) return 'Set a monthly limit first';
      return facts.thisMonth === 'within' ? `${month(today)} is within its limit so far` : `Next chance: ${month(shiftMonth(today, 1))}`;
    default: {
      const months = PATCHES.find(patch => patch.id === id)!.months!;
      if (!months.includes(Number(today.slice(5, 7)))) return `Starts in ${month(`2000-${String(months[0]).padStart(2, '0')}`)}`;
      return `${Math.min(facts.seasons.get(`${id}-${today.slice(0, 4)}`) ?? 0, SEASON_DAYS)} of ${SEASON_DAYS} days recorded this season`;
    }
  }
}

/** When a seasonal patch can be earned: "9 days left" in its season, "March to May" outside it, or '' for the all-year ones. */
export function seasonText(id: PatchId, today: string): string {
  const months = PATCHES.find(patch => patch.id === id)!.months;
  if (!months) return '';
  const name = (month: number) => monthName(`2000-${String(month).padStart(2, '0')}`).split(' ')[0];
  const year = Number(today.slice(0, 4)), month = Number(today.slice(5, 7)), last = months[months.length - 1];
  if (!months.includes(month)) return months.length === 1 ? name(last) : `${name(months[0])} to ${name(last)}`;
  const left = (Date.UTC(year, last, 0) - Date.UTC(year, month - 1, Number(today.slice(8)))) / 86400000;
  return left ? `${left} ${left === 1 ? 'day' : 'days'} left` : 'Last day';
}

/** The seasonal patches, the one that can be earned first in front. */
export function nextSeasons(today: string): readonly PatchId[] {
  const month = Number(today.slice(5, 7));
  const wait = ({ months }: Patch) => months!.includes(month) ? -1 : (months![0] - month + 12) % 12;
  return PATCHES.filter(patch => patch.months).sort((a, b) => wait(a) - wait(b)).map(patch => patch.id);
}

/** How many more patches must be sewn before the Banig fabric opens. */
export function patchesToBanig(earned: readonly EarnedPatch[]): number {
  return Math.max(0, BANIG_PATCHES - earned.filter(patch => patch.sewnOn !== null).length);
}

/** What a tap on Banig says, or '' once it is open. */
export function banigText(earned: readonly EarnedPatch[]): string {
  const left = patchesToBanig(earned);
  return left ? `Sew ${left} more to use Banig` : '';
}
