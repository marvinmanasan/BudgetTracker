import type { CategoryAllocation } from '../storage/categories';
import type { QuickAdd } from '../types/daily';
import type { Transaction } from '../types/transaction';
import type { Ledger, Wallet } from '../types/wallet';
import { periodSpending, type BudgetPeriod } from './budget-periods';
import { PRESET_CHOICES, categoryRenames, choiceKey, limitCategory, type CustomChoice } from './choices';
import { MAX_QUICK_ADDS, QUICK_ADD_NAME_MAX_LENGTH } from './daily-records';
import { monthlyTotals } from './ledger';
import { shortPesos } from './money';
import { limitAllocations, limitWindow, resolveSpendingLimit, type SpendingLimit } from './spending-limits';

export { MAX_QUICK_ADDS, QUICK_ADD_NAME_MAX_LENGTH, shortPesos };

/** The chip ready to save, with its name trimmed. `chips` are the saved ones, with or without this one. */
export function validateQuickAdd(chip: QuickAdd, chips: readonly QuickAdd[]): QuickAdd {
  const name = typeof chip.name === 'string' ? chip.name.trim().normalize('NFC') : '';
  if (!name) throw new Error('Enter a name.');
  // A backup may hold a longer name. It stays as it is, so its price can still be changed.
  const kept = chips.some(other => other.id === chip.id && other.name === name);
  if (name.length > QUICK_ADD_NAME_MAX_LENGTH && !kept) throw new Error(`Use ${QUICK_ADD_NAME_MAX_LENGTH} characters or fewer for the name.`);
  const others = chips.filter(other => other.id !== chip.id);
  if (others.some(other => choiceKey(other.name) === choiceKey(name))) throw new Error('You already have a quick add with that name.');
  if (others.length >= MAX_QUICK_ADDS) throw new Error(`You can have up to ${MAX_QUICK_ADDS} quick adds.`);
  if (!Number.isSafeInteger(chip.amountCentavos) || chip.amountCentavos <= 0) throw new Error('Enter a price above ₱0.');
  if (typeof chip.category !== 'string' || !chip.category.trim()) throw new Error('Choose a category.');
  return { ...chip, name };
}

type WalletBalance = Wallet & { configured: boolean; balanceCentavos: number };
export type QuickAddResult =
  | { kind: 'save'; record: Transaction; walletName: string }
  | { kind: 'ask-price'; suggestedCentavos: number }
  | { kind: 'set-up-wallet'; walletId: string | null }
  | { kind: 'choose-category' }
  | { kind: 'open-form'; reason: 'not-enough' | 'choose-wallet'; amountCentavos: number; category: string; note: string; walletId: string | null };

// The category's name today: its own, or the new one after a rename. undefined once it is deleted.
function currentCategory(category: string, choices: readonly CustomChoice[]): string | undefined {
  const expenses = choices.filter(choice => choice.kind === 'expense');
  const names = [...PRESET_CHOICES.expense, ...expenses.map(choice => choice.name)];
  return names.includes(category) ? category : categoryRenames(expenses).get(category);
}

/**
 * What one tap on a chip must do. Nothing is saved here. After the user answers (a wallet, a
 * category, a price), call it again with the new records or chip for the next step.
 */
export function quickAddTap({ chip, recordId, today, wallets, lastExpenseWalletId, choices }: {
  chip: QuickAdd; recordId: string; today: string; wallets: readonly WalletBalance[]; lastExpenseWalletId?: string; choices: readonly CustomChoice[];
}): QuickAddResult {
  const usable = wallets.filter(wallet => !wallet.hidden && wallet.configured);
  const isCash = (wallet: WalletBalance) => wallet.name.toLowerCase() === 'cash';
  if (!usable.length) {
    const visible = wallets.filter(wallet => !wallet.hidden);
    return { kind: 'set-up-wallet', walletId: (visible.find(isCash) ?? visible[0])?.id ?? null };
  }
  const category = currentCategory(chip.category, choices);
  if (!category) return { kind: 'choose-category' };
  const { amountCentavos, name: note } = chip;
  if (!chip.confirmed) return { kind: 'ask-price', suggestedCentavos: amountCentavos };
  const wallet = usable.find(item => item.id === lastExpenseWalletId) ?? usable.find(isCash);
  if (!wallet) return { kind: 'open-form', reason: 'choose-wallet', amountCentavos, category, note, walletId: null };
  if (wallet.balanceCentavos < amountCentavos) return { kind: 'open-form', reason: 'not-enough', amountCentavos, category, note, walletId: wallet.id };
  return {
    kind: 'save', walletName: wallet.name,
    record: { id: recordId, type: 'expense', amountCentavos, category, date: today, paymentMethod: 'Not specified', note, walletId: wallet.id },
  };
}

export type PassedLimit = { name: string; overCentavos: number };
export type Limits = {
  rules: SpendingLimit[]; periods: BudgetPeriod[];
  /** The plan of the record's month. It counts only when no other spending limit covers the day. */
  monthlyLimitCentavos: number | null; monthlyAllocations: readonly CategoryAllocation[];
  renames?: ReadonlyMap<string, string>;
};

/** One limit that holds an expense, with what is spent of it. key changes when it repeats or its amount changes. */
export type LimitUse = { key: string; name: string; category: string | null; limitCentavos: number; spentCentavos: number };

/** The spending limit and the category limit that hold this expense. `data` holds the expense already. */
export function limitUses(data: Ledger, record: Transaction, { rules, periods, monthlyLimitCentavos, monthlyAllocations, renames }: Limits): LimitUse[] {
  const uses: LimitUse[] = [];
  // The expense is saved already, so a limit that cannot be worked out only leaves its part out.
  const attempt = (work: () => Omit<LimitUse, 'key'> | undefined) => {
    try {
      const use = work();
      if (use && Number.isSafeInteger(use.spentCentavos)) uses.push({ key: [period?.id ?? 'month', startDate, use.limitCentavos, use.category ?? ''].join('/'), ...use });
    } catch { /* The Budgets screen shows this error. */ }
  };
  const period = resolveSpendingLimit(rules, periods, record.date);
  const rule = rules.find(item => item.id === period?.id);
  const { startDate, endDate } = period ?? limitWindow('Monthly', record.date);
  attempt(() => {
    if (period) return { name: rule ? `your ${rule.cadence.toLowerCase()} limit` : period.title, category: null, limitCentavos: period.limitCentavos, spentCentavos: periodSpending(data, period) };
    if (monthlyLimitCentavos === null) return;
    return { name: 'your monthly limit', category: null, limitCentavos: monthlyLimitCentavos, spentCentavos: monthlyTotals(data, record.date.slice(0, 7)).expenseCentavos };
  });
  attempt(() => {
    const allocations = rule ? limitAllocations(rule) : monthlyAllocations;
    const names = new Set(allocations.map(item => item.category));
    const category = limitCategory(record.category, names, renames);
    const limit = allocations.find(item => item.category === category);
    if (!limit) return;
    // An older plan has no category limits of its own: the month's apply.
    const window = rule ? { startDate, endDate } : limitWindow('Monthly', record.date);
    let spent = 0;
    for (const row of data.transactions) {
      if (row.type === 'expense' && row.date >= window.startDate && row.date <= window.endDate && limitCategory(row.category, names, renames) === category) spent += row.amountCentavos;
    }
    return { name: category, category, limitCentavos: limit.limitCentavos, spentCentavos: spent };
  });
  return uses;
}

/** The limits that are over with this expense in them. */
export function limitsPassed(data: Ledger, record: Transaction, limits: Limits): PassedLimit[] {
  return limitUses(data, record, limits).filter(use => use.spentCentavos > use.limitCentavos).map(use => ({ name: use.name, overCentavos: use.spentCentavos - use.limitCentavos }));
}

/** What the message with Undo says after a quick add. With money hidden it holds no amount. */
export function quickAddMessage({ record, name, walletName, hidden, passed }: {
  record: Pick<Transaction, 'amountCentavos'>; name: string; walletName: string; hidden: boolean; passed: readonly PassedLimit[];
}): string {
  const saved = `${name}${hidden ? '' : ' ' + shortPesos(record.amountCentavos)} saved to ${walletName}.`;
  if (!passed.length) return saved;
  return `${saved} ${hidden ? `Over ${passed.map(limit => limit.name).join(' and ')}` : passed.map(limit => `${shortPesos(limit.overCentavos)} over ${limit.name}`).join(' and ')}.`;
}

export const UNDO_MS = 5000;
/** `recommendedMs` is AccessibilityInfo.getRecommendedTimeoutMillis(UNDO_MS), for people who need more time. */
export function undoDuration(recommendedMs?: number | null): number {
  return recommendedMs != null && Number.isFinite(recommendedMs) ? Math.max(UNDO_MS, recommendedMs) : UNDO_MS;
}
